"""Execução das configurações por referência.

A0  chamada única com o prompt e o schema REAIS do coder (caminho JSON do modo abstract)
A1  A0 + roteiro explícito derivado do plano (mesma chamada)
B   etapas do plano, todas com o LLM
C   B + decisor (Clef) em zone e sign; as demais chamadas são as MESMAS de B na mesma
    rodada (cache), então a diferença entre B e C vem só do decisor e do que dele depende

Nenhuma configuração usa o laço de correção do coder (validate_and_fix): o teste
mede o que sai da geração. Falha de compilação fica registrada.
"""

from __future__ import annotations

import json
import threading
from pathlib import Path

from .cliente import Chat, Decisor
from .plano import roteiro, texto_regras
from .projeto import Segmento, normalizar, segmentar, texto_marcado

_TRAVA_COMPILADOR = threading.Lock()

CABECALHO = ("You are a specialized qualitative research coder working on ONE step of a staged "
             "annotation pipeline for a scientific abstract. Earlier steps already ran; later steps will "
             "do the rest. Do only this step, following the project template rules below, and return "
             "only the JSON requested.")


def _obj(props: dict) -> dict:
    return {"type": "object", "properties": props, "required": list(props), "additionalProperties": False}


def _lista(item: dict) -> dict:
    return {"type": "array", "items": item}


# ---------------------------------------------------------------------------
# Montagem e compilação (funções do coder)
# ---------------------------------------------------------------------------

def compilar(ctx: dict, syn: str) -> tuple[bool, str]:
    import synesis
    from synesis_coder.project_loader import bibliography_kwargs
    from synesis_coder.validator import _has_structural_errors

    with _TRAVA_COMPILADOR:
        try:
            res = synesis.load(project_content=ctx["project_content"], template_content=ctx["template_content"],
                               annotation_contents={"teste.syn": syn}, **bibliography_kwargs(ctx),
                               dataset_index=ctx.get("dataset_index"))
        except Exception as exc:  # noqa: BLE001 — erro de parse é resultado do teste
            return False, f"parse: {exc}"
        if _has_structural_errors(res):
            return False, res.get_diagnostics()
        return True, ""


def montar(ctx: dict, ref: str, source: dict | None, items: list[dict]) -> str:
    from synesis_coder.block_assembler import assemble_items, assemble_source

    partes = [assemble_source(ctx, ref, source or {})]
    if items:
        partes.append(assemble_items(ctx, ref, {"items": items}))
    return "\n\n".join(partes) + "\n"


# ---------------------------------------------------------------------------
# A0 / A1 — chamada única
# ---------------------------------------------------------------------------

def rodar_unica(ctx: dict, plano: dict, chat: Chat, ref: str, abstract: str, rodada: int, config: str) -> dict:
    from synesis_coder.prompt_builder import build_abstract_values_prompt
    from synesis_coder.schema_builder import build_abstract_schema

    msgs = build_abstract_values_prompt(ctx, ref, abstract)
    sistema = msgs[0]["content"] + ("\n\n" + roteiro(plano) if config == "A1" else "")
    contexto = {"config": config, "rodada": rodada, "ref": ref, "etapa": "unica"}
    dado = chat.json(sistema, msgs[1]["content"], build_abstract_schema(ctx), "synesis_abstract",
                     rodada=rodada, contexto=contexto, max_tokens=12000)
    estado = {"config": config, "rodada": rodada, "ref": ref, "chars_system": len(sistema)}
    if dado is None:
        estado.update(falha="geração falhou", syn="", compilou=False)
        return estado
    syn = montar(ctx, ref, dado.get("source"), dado.get("items") or [])
    ok, diag = compilar(ctx, syn)
    estado.update(saida=dado, syn=syn, compilou=ok, diagnostico=diag)
    return estado


# ---------------------------------------------------------------------------
# B / C — etapas
# ---------------------------------------------------------------------------

class Etapas:
    def __init__(self, ctx: dict, plano: dict, chat: Chat, decisor: Decisor | None, config: str) -> None:
        self.ctx, self.plano, self.chat, self.decisor, self.config = ctx, plano, chat, decisor, config
        self.et = {e["id"]: e for e in plano["etapas"]}
        from synesis_coder.schema_builder import bundle_groups, field_to_schema
        self.chave_bundle = bundle_groups(ctx)[0][0]
        self.f = ctx["item_fields"]
        self.schema_chain = field_to_schema(self.f["chain"])

    # -- utilidades ---------------------------------------------------------

    def _sis(self, etapa: str, tarefa: str) -> str:
        return f"{CABECALHO}\n\nSTEP: {tarefa}\n\n{texto_regras(self.ctx, self.et[etapa]['regras'])}"

    def _chamar(self, etapa: str, sistema: str, usuario: str, schema: dict, est: dict, max_tokens: int = 6000):
        ctxo = {"config": self.config, "rodada": est["rodada"], "ref": est["ref"], "etapa": etapa}
        est["chars_system"][etapa] = len(sistema)
        return self.chat.json(sistema, usuario, schema, f"etapa_{etapa.lower()}", rodada=est["rodada"],
                              contexto=ctxo, max_tokens=max_tokens)

    def _com_cobertura(self, etapa, sistema, usuario, schema, est, lista, chave_id, esperados, max_tokens=6000):
        """Chama; se faltar alguma ocorrência, repete UMA vez com feedback específico (§4.7.5)."""
        dado = self._chamar(etapa, sistema, usuario, schema, est, max_tokens)
        recebidos = {tuple(x[k] for k in chave_id) for x in (dado or {}).get(lista, [])}
        faltam = [e for e in esperados if e not in recebidos]
        if dado is not None and faltam:
            rotulos = ", ".join(_rotulo(e) for e in faltam)
            est["verificacoes"].append({"etapa": etapa, "tipo": "cobertura", "faltavam": rotulos})
            usuario2 = (usuario + f"\n\nYour previous answer omitted: {rotulos}. Answer for EVERY entry listed above.")
            dado = self._chamar(etapa, sistema, usuario2, schema, est, max_tokens)
            recebidos = {tuple(x[k] for k in chave_id) for x in (dado or {}).get(lista, [])}
            faltam = [e for e in esperados if e not in recebidos]
            if faltam:
                est["verificacoes"].append({"etapa": etapa, "tipo": "cobertura_persistente",
                                            "faltavam": ", ".join(_rotulo(e) for e in faltam)})
        return dado

    # -- S0 -----------------------------------------------------------------

    def s0_source(self, est: dict, abstract: str) -> dict | None:
        from synesis_coder.schema_builder import build_source_schema
        sis = self._sis("S0", "SOURCE. Fill the SOURCE fields of the abstract.")
        usu = f"BIBREF: @{est['ref']}\n<abstract>{abstract}</abstract>"
        return self._chamar("S0", sis, usu, build_source_schema(self.ctx), est)

    # -- S1 -----------------------------------------------------------------

    def s1_selecao(self, est: dict, segs: list[Segmento], abstract: str) -> list[dict]:
        sis = self._sis("S1", (
            "SELECTION. The abstract is split into numbered sentences [S1], [S2], ... Select the excerpts to "
            "annotate as ITEMs, following the rules of the `text` field. An excerpt is one sentence, or up to "
            "three CONSECUTIVE sentences when the rules allow it. Return sentence NUMBERS only: the system copies "
            "the exact text. For each excerpt, `relation_hint` names in at most 15 words the concepts and the "
            "relation the excerpt states. Return an empty list when no sentence passes the selection test. Do not "
            "name final concepts, decide relations or classify anything here."))
        usu = f"BIBREF: @{est['ref']}\n<abstract>\n{texto_marcado(segs)}\n</abstract>"
        schema = _obj({"items": _lista(_obj({"sentences": _lista({"type": "integer"}),
                                             "relation_hint": {"type": "string"}}))})
        dado = self._chamar("S1", sis, usu, schema, est) or {"items": []}
        n, usados, out = len(segs), set(), []
        for it in dado["items"]:
            ids = sorted(set(it["sentences"]))
            prob = None
            if not ids or any(i < 1 or i > n for i in ids):
                prob = "id de frase inválido"
            elif ids != list(range(ids[0], ids[-1] + 1)):
                prob = "frases não consecutivas"
            elif len(ids) > 3:
                prob = "mais de três frases"
            elif usados & set(ids):
                prob = "frase repetida entre excertos"
            if prob:
                est["verificacoes"].append({"etapa": "S1", "tipo": "selecao_rejeitada", "ids": it["sentences"],
                                            "motivo": prob})
                continue
            usados |= set(ids)
            a, b = segs[ids[0] - 1], segs[ids[-1] - 1]
            out.append({"sentences": ids, "text": abstract[a.ini:b.fim], "hint": it["relation_hint"]})
        out.sort(key=lambda x: x["sentences"][0])
        for k, x in enumerate(out, 1):
            x["id"] = k
        return out

    def _bloco_excertos(self, exc: list[dict], extra=None) -> str:
        linhas = []
        for x in exc:
            ss = ",".join(f"S{i}" for i in x["sentences"])
            linhas.append(f"E{x['id']} [{ss}]: {x['text']}")
            if extra:
                linhas.extend(extra(x))
        return "\n".join(linhas)

    # -- S2 -----------------------------------------------------------------

    def s2_zona(self, est: dict, segs, exc: list[dict]) -> None:
        if self.config == "C":
            return self._s2_decisor(est, segs, exc)
        sis = self._sis("S2", "ZONE. Classify the zone of each excerpt E1, E2, ... within the abstract's argument.")
        usu = (f"<abstract>\n{texto_marcado(segs)}\n</abstract>\n\nEXCERPTS:\n{self._bloco_excertos(exc)}")
        from synesis_coder.schema_builder import field_to_schema
        schema = _obj({"items": _lista(_obj({"excerpt": {"type": "integer"},
                                             "zone": field_to_schema(self.f["zone"])}))})
        dado = self._com_cobertura("S2", sis, usu, schema, est, "items", ("excerpt",), [(x["id"],) for x in exc])
        zonas = {d["excerpt"]: d["zone"] for d in (dado or {}).get("items", [])}
        for x in exc:
            x["zone"] = zonas.get(x["id"])

    def _questao_escolha(self, spec, instrucao: str, inverter: bool) -> dict:
        crit = {v.label: v.description for v in spec.values}
        if inverter:
            crit = dict(reversed(list(crit.items())))
        return {"type": "choice", "instructions": instrucao, "criteria": crit}

    def _decidir(self, est, etapa, state, perguntas: dict[str, tuple]) -> dict[str, dict[str, float]]:
        """Duas ordens dos critérios (viés de posição), probabilidades promediadas."""
        ctxo = {"config": self.config, "rodada": est["rodada"], "ref": est["ref"], "etapa": etapa}
        media: dict[str, dict[str, float]] = {}
        for inverter in (False, True):
            qs = {q: self._questao_escolha(spec, instr, inverter) for q, (spec, instr) in perguntas.items()}
            r = self.decisor.decidir(state[:7000], qs, rodada=est["rodada"], contexto=ctxo)
            if not r:
                est["verificacoes"].append({"etapa": etapa, "tipo": "decisor_falhou"})
                return {}
            for q in perguntas:
                probs = (r.get(q) or {}).get("probabilities") or {}
                for k, p in probs.items():
                    media.setdefault(q, {}).setdefault(k, 0.0)
                    media[q][k] += float(p) / 2
        return media

    def _s2_decisor(self, est, segs, exc) -> None:
        spec = self.f["zone"]
        perguntas = {f"e{x['id']}": (spec, f"{spec.description} Excerpt E{x['id']}: \"{x['text']}\"") for x in exc}
        media = self._decidir(est, "S2", f"ABSTRACT:\n{texto_marcado(segs)}", perguntas)
        for x in exc:
            probs = media.get(f"e{x['id']}", {})
            if probs:
                x["zone"] = max(probs, key=probs.get)
                x["zone_p"] = round(probs[x["zone"]], 4)
                x["zone_probs"] = {k: round(v, 4) for k, v in probs.items()}
            else:
                x["zone"] = None

    # -- S3 -----------------------------------------------------------------

    def s3_termos(self, est, segs, exc) -> None:
        sis = self._sis("S3", (
            "TERMS. For each excerpt, list the substantive concepts that the excerpt ITSELF names and that take "
            "part in a relation the excerpt states, named as the chain rules require (FACTOR NAMING, GRANULARITY). "
            "`evidence`: the exact words of the excerpt that name the concept. Return an empty list for an excerpt "
            "that names fewer than two such concepts. Do not decide relation types or directions here."))
        usu = (f"<abstract>\n{texto_marcado(segs)}\n</abstract>\n\nEXCERPTS:\n"
               + self._bloco_excertos(exc, lambda x: [f"   hint from selection: {x['hint']}"]))
        schema = _obj({"items": _lista(_obj({"excerpt": {"type": "integer"},
                                             "concepts": _lista(_obj({"name": {"type": "string"},
                                                                      "evidence": {"type": "string"}}))}))})
        dado = self._com_cobertura("S3", sis, usu, schema, est, "items", ("excerpt",), [(x["id"],) for x in exc])
        por = {d["excerpt"]: d["concepts"] for d in (dado or {}).get("items", [])}
        for x in exc:
            x["concepts"] = por.get(x["id"], [])
            alvo = normalizar(x["text"]).lower()
            for c in x["concepts"]:
                if normalizar(c["evidence"]).lower() not in alvo:
                    est["verificacoes"].append({"etapa": "S3", "tipo": "evidencia_fora_do_excerto",
                                                "excerpt": x["id"], "conceito": c["name"], "evidencia": c["evidence"]})

    # -- S4 -----------------------------------------------------------------

    def s4_relacoes(self, est, segs, exc) -> None:
        sis = self._sis("S4", (
            "RELATIONS. For each excerpt you receive its candidate concepts. Decide the relations the excerpt states "
            "between them, following the chain rules: relation type by the selection tests, direction, sequential "
            "vs parallel, moderation. One object per relation (one bundle). `qualifier`: the excerpt's own words "
            "for a moderator, subgroup, phase, joint factors or a qualifier shared by several relations ('as long "
            "as', 'only when') that limits THIS relation, or \"\" when none. Use the candidate concept names; add "
            "a concept only when the candidates miss one the excerpt names. Return an empty list when the excerpt "
            "states no relation among them; never stretch RELATES-TO to fit."))
        usu = (f"<abstract>\n{texto_marcado(segs)}\n</abstract>\n\nEXCERPTS:\n"
               + self._bloco_excertos(exc, lambda x: [
                   "   candidate concepts: " + ", ".join(c["name"] for c in x["concepts"])]))
        schema = _obj({"items": _lista(_obj({"excerpt": {"type": "integer"},
                                             "bundles": _lista(_obj({"chain": self.schema_chain,
                                                                     "qualifier": {"type": "string"}}))}))})
        dado = self._com_cobertura("S4", sis, usu, schema, est, "items", ("excerpt",), [(x["id"],) for x in exc])
        por = {d["excerpt"]: d["bundles"] for d in (dado or {}).get("items", [])}
        for x in exc:
            x["bundles"] = [b for b in por.get(x["id"], []) if b["chain"]]
            nomes = {c["name"] for c in x["concepts"]}
            for b in x["bundles"]:
                for h in b["chain"]:
                    for n in (h["source"], h["target"]):
                        if n not in nomes:
                            est["verificacoes"].append({"etapa": "S4", "tipo": "conceito_fora_dos_termos",
                                                        "excerpt": x["id"], "conceito": n})

    # -- S5 -----------------------------------------------------------------

    def s5_classificacao(self, est, exc) -> None:
        from synesis_coder.schema_builder import field_to_schema
        sis = self._sis("S5", (
            "CLASSIFICATION. For each bundle (E<excerpt>.b<bundle>) decide `status` and `sign` of its chain, "
            "from the proposition in the excerpt and the relation already chosen. Do not change the relation."))
        linhas, esperados = [], []
        for x in exc:
            linhas.append(f"E{x['id']}: {x['text']}")
            for j, b in enumerate(x["bundles"], 1):
                linhas.append(f"   E{x['id']}.b{j}: {_cadeia(b['chain'])}"
                              + (f"   (qualifier: {b['qualifier']})" if b["qualifier"] else ""))
                esperados.append((x["id"], j))
        schema = _obj({"bundles": _lista(_obj({"excerpt": {"type": "integer"}, "bundle": {"type": "integer"},
                                               "status": field_to_schema(self.f["status"]),
                                               "sign": field_to_schema(self.f["sign"])}))})
        dado = self._com_cobertura("S5", sis, "BUNDLES:\n" + "\n".join(linhas), schema, est, "bundles",
                                   ("excerpt", "bundle"), esperados)
        por = {(d["excerpt"], d["bundle"]): d for d in (dado or {}).get("bundles", [])}
        for x in exc:
            for j, b in enumerate(x["bundles"], 1):
                d = por.get((x["id"], j), {})
                b["status"], b["sign"] = d.get("status"), d.get("sign")
                b["sign_llm"] = b["sign"]
        if self.config == "C":
            self._s5_sign_decisor(est, exc)

    def _s5_sign_decisor(self, est, exc) -> None:
        spec = self.f["sign"]
        for x in exc:
            if not x["bundles"]:
                continue
            perguntas = {f"b{j}": (spec, f"{spec.description} Relation: {_cadeia(b['chain'])}")
                         for j, b in enumerate(x["bundles"], 1)}
            media = self._decidir(est, "S5", f"EXCERPT: {x['text']}", perguntas)
            for j, b in enumerate(x["bundles"], 1):
                probs = media.get(f"b{j}", {})
                if probs:
                    b["sign"] = max(probs, key=probs.get)
                    b["sign_p"] = round(probs[b["sign"]], 4)
                    b["sign_probs"] = {k: round(v, 4) for k, v in probs.items()}

    # -- S6 -----------------------------------------------------------------

    def s6_textos(self, est, exc, source: dict | None) -> None:
        sis = self._sis("S6", (
            "TEXTS. Write `condition` and `note` for every bundle, and `observation` for each excerpt (null when "
            "none of its circumstances applies). Relation, direction, status and sign are ALREADY decided: explain "
            "them, do not change them. Use the bundle's qualifier, when given, for its condition. Set `keep` to "
            "false only when the note cannot justify the chain from the excerpt (the chain is then dropped)."))
        fonte = "\n".join(f"  {k}: {v}" for k, v in (source or {}).items() if v)
        linhas, esperados = [], []
        for x in exc:
            linhas.append(f"E{x['id']} (zone {x.get('zone')}): {x['text']}")
            for j, b in enumerate(x["bundles"], 1):
                linhas.append(f"   E{x['id']}.b{j}: {_cadeia(b['chain'])} | status {b['status']} | sign {b['sign']}"
                              + (f" | qualifier: {b['qualifier']}" if b["qualifier"] else ""))
                esperados.append((x["id"],))
        usu = f"SOURCE (study scope, already recorded):\n{fonte}\n\nEXCERPTS AND BUNDLES:\n" + "\n".join(linhas)
        schema = _obj({"items": _lista(_obj({
            "excerpt": {"type": "integer"}, "observation": {"type": ["string", "null"]},
            "bundles": _lista(_obj({"bundle": {"type": "integer"}, "condition": {"type": "string"},
                                    "note": {"type": "string"}, "keep": {"type": "boolean"}}))}))})
        dado = self._com_cobertura("S6", sis, usu, schema, est, "items", ("excerpt",), sorted(set(esperados)),
                                   max_tokens=8000)
        por = {d["excerpt"]: d for d in (dado or {}).get("items", [])}
        for x in exc:
            d = por.get(x["id"], {})
            x["observation"] = d.get("observation")
            tb = {t["bundle"]: t for t in d.get("bundles", [])}
            for j, b in enumerate(x["bundles"], 1):
                t = tb.get(j)
                if t is None:
                    est["verificacoes"].append({"etapa": "S6", "tipo": "bundle_sem_texto", "excerpt": x["id"],
                                                "bundle": j})
                b["condition"] = (t or {}).get("condition")
                b["note"] = (t or {}).get("note")
                b["keep"] = (t or {}).get("keep", True)

    # -- orquestração -------------------------------------------------------

    def rodar(self, ref: str, abstract: str, rodada: int) -> dict:
        segs = segmentar(abstract)
        est = {"config": self.config, "rodada": rodada, "ref": ref, "chars_system": {}, "verificacoes": [],
               "recusas": [], "segmentos": [[s.id, s.ini, s.fim] for s in segs]}
        source = self.s0_source(est, abstract)
        exc = self.s1_selecao(est, segs, abstract)
        if exc:
            self.s2_zona(est, segs, exc)
            self.s3_termos(est, segs, exc)
            vivos = [x for x in exc if len(x["concepts"]) >= 2]
            for x in exc:
                if len(x["concepts"]) < 2:
                    est["recusas"].append({"etapa": "S3", "excerpt": x["id"], "motivo": "menos de dois conceitos"})
            if vivos:
                self.s4_relacoes(est, segs, vivos)
            for x in vivos:
                if not x["bundles"]:
                    est["recusas"].append({"etapa": "S4", "excerpt": x["id"], "motivo": "nenhuma relação"})
            vivos = [x for x in vivos if x["bundles"]]
            if vivos:
                self.s5_classificacao(est, vivos)
                self.s6_textos(est, vivos, source)
        est["excertos"] = exc
        items = []
        for x in exc:
            bundles = [b for b in x.get("bundles", []) if b.get("keep", True)]
            descartados = len(x.get("bundles", [])) - len(bundles)
            if descartados:
                est["recusas"].append({"etapa": "S6", "excerpt": x["id"], "motivo": f"{descartados} chain sem nota"})
            pend = [b for b in bundles if not (b.get("status") and b.get("sign") and b.get("note"))]
            if pend:
                est["recusas"].append({"etapa": "montagem", "excerpt": x["id"],
                                       "motivo": f"{len(pend)} bundle(s) incompleto(s): decisão pendente"})
            bundles = [b for b in bundles if b not in pend]
            if not bundles or not x.get("zone"):
                continue
            item = {"text": x["text"], "zone": x["zone"],
                    self.chave_bundle: [{"chain": b["chain"], "status": b["status"], "sign": b["sign"],
                                         "condition": b["condition"] or "study scope", "note": b["note"]}
                                        for b in bundles]}
            if x.get("observation"):
                item["observation"] = x["observation"]
            items.append(item)
        if source is None:
            est["falha"] = "S0 falhou"
        syn = montar(self.ctx, ref, source, items)
        ok, diag = compilar(self.ctx, syn)
        est.update(source=source, syn=syn, compilou=ok, diagnostico=diag)
        return est


def _cadeia(hops: list[dict]) -> str:
    if not hops:
        return ""
    partes = [hops[0]["source"]]
    for h in hops:
        partes += [h["relation"], h["target"]]
    return " -> ".join(partes)


def _rotulo(chave: tuple) -> str:
    return f"E{chave[0]}" + (f".b{chave[1]}" if len(chave) > 1 else "")


def gravar(est: dict, pasta: Path) -> None:
    pasta.mkdir(parents=True, exist_ok=True)
    (pasta / f"{est['ref']}.syn").write_text(est.get("syn", ""), encoding="utf-8")
    (pasta / f"{est['ref']}.estado.json").write_text(json.dumps(est, ensure_ascii=False, indent=1),
                                                    encoding="utf-8")
