"""Métricas da Fase 1 (sem gabarito) e relatório.

    python analisar.py

Lê saida/<config>/r<k>/*.syn e *.estado.json, a campanha A em annotations/ e o
registro de chamadas. Grava saida/relatorio.md, saida/metricas.json e
saida/revisao_relacoes.csv (para inspeção humana; NÃO é gabarito).

O que estas métricas dizem e o que não dizem:
- custo, chamadas, compilação, citação literal, estabilidade entre rodadas e
  checagens das regras verificáveis: medidos;
- concordância com A: só referência — A não é gabarito;
- precisão, cobertura e acerto de direção/status/sign: dependem do gabarito (§8).
"""

from __future__ import annotations

import csv
import json
import re
import statistics as st
import sys
from collections import Counter, defaultdict
from itertools import combinations
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))

from pst import projeto as pj  # noqa: E402

SAIDA = AQUI / "saida"
N_CORPUS = 453
REL_COM_DIRECAO = {"ENABLES", "CONSTRAINS", "CONTESTED-BY", "SUPPORTED-BY"}  # regra do sign no v2.9
REL_SEM_DIRECAO = {"INFLUENCES", "RELATES-TO"}


def _jaccard(a: set, b: set) -> float | None:
    if not a and not b:
        return None  # ambos vazios: nada a comparar (registrado à parte)
    return len(a & b) / len(a | b)


def _media(xs) -> float | None:
    xs = [x for x in xs if x is not None]
    return round(st.mean(xs), 3) if xs else None


def _palavras(s: str) -> set[str]:
    return set(re.findall(r"[a-z0-9]+", pj.normalizar(s).lower()))


class Ref:
    """Uma referência: abstract, segmentos e utilitários de alinhamento."""

    def __init__(self, abstract: str) -> None:
        self.abstract = abstract
        self.norm = pj.normalizar(abstract).lower()
        self.segs = pj.segmentar(abstract)

    def frases(self, texto: str) -> frozenset[int]:
        # primeiro, frases contidas por inteiro (exato); a sobreposição de palavras só serve a citações cortadas,
        # porque uma frase vizinha curta pode partilhar 60% das palavras e alargar o intervalo
        alvo = pj.normalizar(texto).lower()
        exatas = {s.id for s in self.segs if pj.normalizar(s.texto).lower() in alvo}
        if exatas:
            return frozenset(exatas)
        w = _palavras(texto)
        out = set()
        for s in self.segs:
            ws = _palavras(s.texto)
            if ws and len(ws & w) / len(ws) >= 0.6:
                out.add(s.id)
        return frozenset(out)

    def literal(self, texto: str) -> bool:
        return pj.normalizar(texto).lower() in self.norm

    def frase_inteira(self, texto: str) -> bool:
        ids = sorted(self.frases(texto))
        if not ids:
            return False
        a, b = self.segs[ids[0] - 1], self.segs[ids[-1] - 1]
        return pj.normalizar(self.abstract[a.ini:b.fim]) == pj.normalizar(texto)


def triplas(an: pj.Anotacao) -> set[tuple]:
    return {(s.lower(), r, t.lower()) for it in an.items for b in it.bundles for s, r, t in b.hops}


def pares(an: pj.Anotacao) -> set[frozenset]:
    return {frozenset((s.lower(), t.lower())) for it in an.items for b in it.bundles for s, _, t in b.hops}


def checagens(an: pj.Anotacao, ref: Ref) -> dict:
    """Regras verificáveis por Python (sinais de revisão, não acerto)."""
    c = Counter()
    fonte = an.source
    escopo = [x.strip().lower() for k in ("geographic_context", "technology")
              for x in (fonte.get(k) or "").split(";") if len(x.strip()) >= 4 and "not specified" not in x.lower()]
    for it in an.items:
        c["items"] += 1
        c["citacao_literal"] += ref.literal(it.text)
        c["citacao_frase_inteira"] += ref.frase_inteira(it.text)
        c["bundles"] += len(it.bundles)
        conds = [b.condition for b in it.bundles]
        if len(it.bundles) >= 2 and len(set(conds)) == 1 and "moderator" in conds[0].lower():
            c["moderador_identico_em_todos_bundles"] += 1
        alvo = pj.normalizar(it.text).lower()
        for b in it.bundles:
            for s, r, t in b.hops:
                c["hops"] += 1
                if r in REL_COM_DIRECAO and b.sign != "Not_applicable":
                    c["sign_viola_regra"] += 1
                if r in REL_SEM_DIRECAO and b.sign == "Not_applicable":
                    c["sign_viola_regra"] += 1
                if r in ("CONTESTED-BY", "SUPPORTED-BY"):
                    c["contested_supported"] += 1
                for n in (s, t):
                    c["conceitos"] += 1
                    toks = [x for x in n.lower().split("_") if len(x) >= 4]
                    if not toks or any(x[:5] in alvo for x in toks):
                        c["conceito_com_apoio_lexical"] += 1
            if len(b.hops) > 1:
                c["chain_multi_hop"] += 1
            if any(e in b.condition.lower() for e in escopo):
                c["condition_repete_source"] += 1
    c["ref_sem_item"] = int(not an.items)
    return dict(c)


def carregar_saidas() -> dict:
    """{config: {rodada: {ref: (Anotacao, estado)}}}"""
    out: dict = defaultdict(lambda: defaultdict(dict))
    for pasta in sorted(SAIDA.glob("*/r*")):
        if pasta.parent.name not in ("A0", "A1", "B", "C"):
            continue
        rodada = int(pasta.name[1:])
        for syn in pasta.glob("*.syn"):
            ref = syn.stem
            estado_p = pasta / f"{ref}.estado.json"
            estado = json.loads(estado_p.read_text(encoding="utf-8")) if estado_p.exists() else {}
            an = pj.ler_syn(syn.read_text(encoding="utf-8")).get(ref, pj.Anotacao())
            out[pasta.parent.name][rodada][ref] = (an, estado)
    return out


def comparar(a: pj.Anotacao, b: pj.Anotacao, ref: Ref) -> dict:
    fa = {ref.frases(i.text): i for i in a.items}
    fb = {ref.frases(i.text): i for i in b.items}
    comuns = set(fa) & set(fb)
    zona = [fa[k].zone == fb[k].zone for k in comuns]
    ba = {(s.lower(), r, t.lower()): x for it in a.items for x in it.bundles for s, r, t in x.hops}
    bb = {(s.lower(), r, t.lower()): x for it in b.items for x in it.bundles for s, r, t in x.hops}
    tc = set(ba) & set(bb)
    return {"selecao": _jaccard(set(fa), set(fb)), "triplas": _jaccard(set(ba), set(bb)),
            "pares": _jaccard(pares(a), pares(b)),
            "zona": _media([float(z) for z in zona]) if zona else None,
            "status": _media([float(ba[k].status == bb[k].status) for k in tc]) if tc else None,
            "sign": _media([float(ba[k].sign == bb[k].sign) for k in tc]) if tc else None}


def custos() -> dict:
    p = SAIDA / "chamadas.jsonl"
    if not p.exists():
        return {}
    por: dict = defaultdict(lambda: {"custo": 0.0, "chamadas": 0, "falhas": 0, "entrada": 0, "saida": 0, "cache": 0,
                                     "decisor_chamadas": 0, "decisor_custo": 0.0,
                                     "latencia": defaultdict(float), "por_etapa": defaultdict(float)})
    for linha in p.read_text(encoding="utf-8").splitlines():
        r = json.loads(linha)
        c = por[r["config"]]
        custo = float(r.get("custo_usd") or 0)
        c["custo"] += custo
        c["chamadas"] += 1
        c["falhas"] += bool(r.get("falhou"))
        c["entrada"] += int(r.get("tokens_entrada") or 0)
        c["saida"] += int(r.get("tokens_saida") or 0)
        c["cache"] += int(r.get("tokens_cache") or 0)
        c["por_etapa"][r["etapa"]] += custo
        if r.get("etapa_nome") == "decisao":
            c["decisor_chamadas"] += 1
            c["decisor_custo"] += custo
        c["latencia"][(r["rodada"], r["ref"])] += float(r.get("latencia_s") or 0)
    return por


def main() -> None:
    meta = json.loads((SAIDA / "execucao.json").read_text(encoding="utf-8"))
    resumos = pj.abstracts()
    refs = {r: Ref(resumos[r]) for r in meta["refs"]}
    campanha = pj.anotacoes_campanha()
    saidas = carregar_saidas()
    configs = ["A"] + [c for c in ("A0", "A1", "B", "C") if c in saidas]
    gastos = custos()
    met: dict = {"execucao": meta, "configs": {}}

    for cfg in configs:
        if cfg == "A":
            rodadas = {1: {r: (campanha.get(r, pj.Anotacao()), {"compilou": True}) for r in refs}}
        else:
            rodadas = saidas[cfg]
        m: dict = {"rodadas": len(rodadas)}
        ch = Counter()
        compilou, verif, recusas, chars = [], Counter(), Counter(), defaultdict(list)
        for rd, por_ref in rodadas.items():
            for r, (an, est) in por_ref.items():
                if r not in refs:
                    continue
                ch.update(checagens(an, refs[r]))
                compilou.append(bool(est.get("compilou")))
                verif.update(v["tipo"] for v in est.get("verificacoes", []))
                recusas.update(f"{x['etapa']}: {x['motivo'].split(':')[0]}" for x in est.get("recusas", []))
                cs = est.get("chars_system")
                if isinstance(cs, dict):
                    for k, v in cs.items():
                        chars[k].append(v)
                elif cs:
                    chars["unica"].append(cs)
        n = max(len(compilou), 1)
        m["execucoes_ref"] = len(compilou)
        m["compilou"] = f"{sum(compilou)}/{len(compilou)}"
        m["items_por_ref"] = round(ch["items"] / n, 2)
        m["bundles_por_ref"] = round(ch["bundles"] / n, 2)
        m["refs_sem_item"] = ch["ref_sem_item"]
        m["citacao_literal"] = f"{ch['citacao_literal']}/{ch['items']}"
        m["citacao_frase_inteira"] = f"{ch['citacao_frase_inteira']}/{ch['items']}"
        m["sign_viola_regra"] = f"{ch['sign_viola_regra']}/{ch['hops']}"
        m["chain_multi_hop"] = ch["chain_multi_hop"]
        m["moderador_identico_em_todos_bundles"] = ch["moderador_identico_em_todos_bundles"]
        m["condition_repete_source"] = ch["condition_repete_source"]
        m["contested_supported"] = ch["contested_supported"]
        m["conceito_com_apoio_lexical"] = f"{ch['conceito_com_apoio_lexical']}/{ch['conceitos']}"
        m["verificacoes"] = dict(verif)
        m["recusas"] = dict(recusas)
        m["chars_system_medio"] = {k: int(st.mean(v)) for k, v in chars.items()}

        # estabilidade entre rodadas
        if len(rodadas) > 1:
            comps = [comparar(rodadas[i][r][0], rodadas[j][r][0], refs[r])
                     for i, j in combinations(sorted(rodadas), 2) for r in refs
                     if r in rodadas[i] and r in rodadas[j]]
            m["estabilidade"] = {k: _media([c[k] for c in comps]) for k in comps[0]} if comps else {}
        # concordância com A (referência, não acerto)
        if cfg != "A":
            comps = [comparar(campanha.get(r, pj.Anotacao()), por_ref[r][0], refs[r])
                     for por_ref in rodadas.values() for r in refs if r in por_ref]
            m["concordancia_com_A"] = {k: _media([c[k] for c in comps]) for k in comps[0]} if comps else {}
            g = gastos.get(cfg)
            if g:
                execs = len(g["latencia"]) or 1
                m["custo_total_usd"] = round(g["custo"], 4)
                m["custo_por_ref_usd"] = round(g["custo"] / execs, 5)
                m["custo_453_refs_usd"] = round(g["custo"] / execs * N_CORPUS, 2)
                m["chamadas_por_ref"] = round(g["chamadas"] / execs, 1)
                m["falhas_de_chamada"] = g["falhas"]
                m["tokens_por_ref"] = {"entrada": int(g["entrada"] / execs), "saida": int(g["saida"] / execs),
                                       "cache": int(g["cache"] / execs)}
                m["latencia_sequencial_por_ref_s"] = round(st.mean(g["latencia"].values()), 1)
                m["custo_por_etapa_usd"] = {k: round(v, 4) for k, v in sorted(g["por_etapa"].items())}
                m["decisor"] = {"chamadas": g["decisor_chamadas"], "custo_usd": round(g["decisor_custo"], 5)}
        met["configs"][cfg] = m

    # decisor × LLM (C contra B da mesma rodada; mesmas seleções pelo cache)
    if "C" in saidas and "B" in saidas:
        zona, sign = [], []
        for rd, por_ref in saidas["C"].items():
            for r, (_, est_c) in por_ref.items():
                est_b = saidas["B"].get(rd, {}).get(r, (None, {}))[1]
                zb = {x["id"]: x.get("zone") for x in est_b.get("excertos", [])}
                for x in est_c.get("excertos", []):
                    if x.get("zone_p") is not None and zb.get(x["id"]):
                        zona.append((x["zone_p"], x["zone"] == zb[x["id"]]))
                    for b in x.get("bundles", []):
                        if b.get("sign_p") is not None and b.get("sign_llm"):
                            sign.append((b["sign_p"], b["sign"] == b["sign_llm"]))

        def faixas(xs):
            out = {}
            for nome, f in (("p>=0.8", lambda p: p >= 0.8), ("p<0.8", lambda p: p < 0.8), ("todas", lambda p: True)):
                sel = [ok for p, ok in xs if f(p)]
                out[nome] = {"n": len(sel), "concorda_com_llm": round(sum(sel) / len(sel), 3) if sel else None}
            return out
        met["decisor_vs_llm"] = {"zone": faixas(zona), "sign": faixas(sign)}

    (SAIDA / "metricas.json").write_text(json.dumps(met, ensure_ascii=False, indent=1), encoding="utf-8")
    escrever_csv(saidas, campanha, refs)
    escrever_relatorio(met, configs)
    print(f"relatório: {SAIDA / 'relatorio.md'}")


def escrever_csv(saidas, campanha, refs) -> None:
    linhas = []
    fontes = [("A", 1, {r: campanha.get(r, pj.Anotacao()) for r in refs})]
    for cfg, rds in saidas.items():
        for rd, por_ref in rds.items():
            fontes.append((cfg, rd, {r: v[0] for r, v in por_ref.items()}))
    for cfg, rd, por_ref in fontes:
        for r, an in sorted(por_ref.items()):
            for k, it in enumerate(an.items, 1):
                for b in it.bundles:
                    linhas.append({"config": cfg, "rodada": rd, "ref": r, "item": k, "zone": it.zone,
                                   "frases": ",".join(f"S{i}" for i in sorted(refs[r].frases(it.text))),
                                   "chain": b.chain, "status": b.status, "sign": b.sign,
                                   "condition": b.condition, "text": it.text})
    with open(SAIDA / "revisao_relacoes.csv", "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(linhas[0]) if linhas else ["config"])
        w.writeheader()
        w.writerows(linhas)


def escrever_relatorio(met: dict, configs: list[str]) -> None:
    ex = met["execucao"]
    cf = met["configs"]
    L = [f"# Pipeline por tipo de campo — Fase 1 (sem gabarito)", "",
         f"Modelo: `{ex['modelo']}` · decisor: `{ex['decisor']}` · temperatura {ex['temperatura']} · "
         f"{len(ex['refs'])} refs × {ex['rodadas']} rodadas · template {ex['assinatura_template']}", "",
         "A = campanha Sonnet 5.5 já gravada (com a lista de conceitos do projeto e o laço de correção do coder). "
         "As demais rodam SEM lista de conceitos e SEM laço de correção. A não é gabarito: concordância com A "
         "não mede acerto. Os nomes de conceito de A passaram por etapas posteriores do projeto (há nomes que "
         "não aparecem no excerto, como regulators → local_authorities): triplas e pares contra A medem também "
         "essa renomeação; seleção e zone são a comparação mais limpa.", ""]

    def tabela(titulo, linhas_def):
        L.extend([f"## {titulo}", "", "| métrica | " + " | ".join(configs) + " |",
                  "|---|" + "---|" * len(configs)])
        for rot, chave in linhas_def:
            vals = []
            for c in configs:
                v = cf.get(c, {})
                for k in chave.split("."):
                    v = v.get(k) if isinstance(v, dict) else None
                vals.append("—" if v is None else str(v))
            L.append(f"| {rot} | " + " | ".join(vals) + " |")
        L.append("")

    tabela("Operação", [("compilou", "compilou"), ("custo por ref (US$)", "custo_por_ref_usd"),
                        ("custo estimado 453 refs (US$)", "custo_453_refs_usd"),
                        ("chamadas por ref", "chamadas_por_ref"), ("falhas de chamada", "falhas_de_chamada"),
                        ("tokens entrada/ref", "tokens_por_ref.entrada"), ("tokens saída/ref", "tokens_por_ref.saida"),
                        ("tokens em cache/ref", "tokens_por_ref.cache"),
                        ("latência sequencial/ref (s)", "latencia_sequencial_por_ref_s")])
    tabela("Saída", [("ITEMs por ref", "items_por_ref"), ("bundles por ref", "bundles_por_ref"),
                     ("refs sem ITEM (execuções)", "refs_sem_item"), ("citação literal", "citacao_literal"),
                     ("citação = frase(s) inteira(s)", "citacao_frase_inteira"),
                     ("sign × relação fora da regra", "sign_viola_regra"),
                     ("chain com mais de um salto", "chain_multi_hop"),
                     ("mesmo moderador em todos os bundles", "moderador_identico_em_todos_bundles"),
                     ("condition repete SOURCE", "condition_repete_source"),
                     ("CONTESTED-BY / SUPPORTED-BY (revisar direção)", "contested_supported"),
                     ("conceito com apoio lexical no excerto", "conceito_com_apoio_lexical")])
    tabela("Estabilidade entre rodadas (Jaccard / concordância)",
           [("seleção de frases", "estabilidade.selecao"), ("triplas", "estabilidade.triplas"),
            ("pares de conceitos", "estabilidade.pares"), ("zone (mesmo excerto)", "estabilidade.zona"),
            ("status (mesma tripla)", "estabilidade.status"), ("sign (mesma tripla)", "estabilidade.sign")])
    tabela("Concordância com A (referência, não acerto)",
           [("seleção de frases", "concordancia_com_A.selecao"), ("triplas", "concordancia_com_A.triplas"),
            ("pares de conceitos", "concordancia_com_A.pares"), ("zone", "concordancia_com_A.zona"),
            ("status", "concordancia_com_A.status"), ("sign", "concordancia_com_A.sign")])
    if "decisor_vs_llm" in met:
        L.extend(["## Decisor (C) × LLM (B) nas mesmas decisões", "", "| campo | faixa | n | concorda |",
                  "|---|---|---|---|"])
        for campo, fx in met["decisor_vs_llm"].items():
            for nome, v in fx.items():
                L.append(f"| {campo} | {nome} | {v['n']} | {v['concorda_com_llm']} |")
        L.append("")
    L.extend(["## Verificações, recusas e tamanho dos prompts", ""])
    for c in configs:
        m = cf.get(c, {})
        if c == "A":
            continue
        L.append(f"- **{c}**: verificações {m.get('verificacoes')}; recusas {m.get('recusas')}; "
                 f"system médio (caracteres) {m.get('chars_system_medio')}; custo por etapa {m.get('custo_por_etapa_usd')}")
    L.extend(["", "Arquivos: `metricas.json`, `revisao_relacoes.csv` (todas as relações, para inspeção), "
              "`<config>/r<k>/<ref>.estado.json` (resultados intermediários de cada etapa).", ""])
    (SAIDA / "relatorio.md").write_text("\n".join(L), encoding="utf-8")


if __name__ == "__main__":
    main()
