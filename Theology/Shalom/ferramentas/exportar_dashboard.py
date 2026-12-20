"""Gera os dados do painel shalom_at a partir do JSON do compilador. Derivado do exportador do shalom_at.

Uso (na pasta do projeto):
    synesis compile shalom_at.synp --json shalom_at.json
    python ferramentas/exportar_dashboard.py [shalom_at.json]

Saídas em web/: dados.json (tudo o que o painel mostra), relacoes.csv, relacoes.json e o template.
Tudo o que o painel apresenta como resultado é calculado aqui; o painel só desenha.
Contagem: uma relação é um par (ocorrência, de, relação, para) distinto.
Aborta se o template ganhou uma relação sem rótulo ou se uma cadeia usa um lema sem ONTOLOGY.
"""

from __future__ import annotations

import csv
import json
import re
import shutil
import sys
import tomllib
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

from hebraico import transliterar
from recortes import LIVROS as TABELA

PROJETO = Path(__file__).resolve().parent.parent
WEB = PROJETO / "web"
FAMILIA = ["shalom", "shalam", "shalem", "shelem", "shillum", "shillem", "shillumah", "shalmonim", "shelam", "shelem_ar"]
POLARIDADES = ["afirmada", "negada", "interrogada", "ordenada", "desejada"]
CONTESTAR_URL = "https://github.com/synesis-lang/case-studies/issues/new"

ROTULOS = {
    "CONCEDE": "dá", "REMOVE": "tira", "EXERCE": "tem ou pratica", "DESEJA": "deseja", "ANUNCIA": "anuncia",
    "INCIDE_SOBRE": "tem por objeto", "DIRIGE_SE_A": "dirige-se a", "RESIDE_EM": "está em", "QUALIFICA": "qualifica",
    "ASSOCIA_SE_A": "associa-se a", "OPOE_SE_A": "opõe-se a", "PROCEDE_DE": "procede de", "RESULTA_EM": "resulta em",
    "IMPEDIDO_POR": "é impedido por", "MEIO_DE": "é modo ou meio de",
}
SIMETRICAS = {"ASSOCIA_SE_A", "OPOE_SE_A"}
FRASE_FAMILIA = {"shalom": "a paz", "shalam": "completar ou pagar", "shalem": "o que é inteiro", "shelem": "a oferta pacífica", "shillum": "a retribuição",
                 "shillem": "a recompensa", "shillumah": "a paga", "shalmonim": "os presentes", "shelam": "a paz (aramaico)", "shelem_ar": "completar (aramaico)"}
CLASSES = {f["lema"]: f["classe"] for f in tomllib.loads((PROJETO / "fontes.toml").read_text(encoding="utf-8"))["familia"]}

ASPECTOS = [tuple(l.split("|")) for l in """quantitativo|Quantitativo|número e quantidade
espacial|Espacial|extensão e lugar
cinematico|Cinemático|movimento
fisico|Físico|matéria e energia
biotico|Biótico|vida do corpo
sensitivo|Sensitivo|sentir e perceber
analitico|Analítico|distinguir e pensar
formativo|Formativo|dar forma, construir, exercer poder
lingual|Lingual|dizer e significar
social|Social|convívio e trato
economico|Econômico|bens e seu bom uso
estetico|Estético|harmonia e beleza
juridico|Jurídico|o que é devido a cada um
etico|Ético|amor e lealdade
fiducial|Fiducial|fé e compromisso último""".splitlines()]

LIVROS = {s: n for _, s, _, n in TABELA}
ORDEM = list(LIVROS)
GRUPOS = [
    ("lei", "Pentateuco", ["Gn", "Ex", "Lv", "Nm", "Dt"]),
    ("historia", "Livros históricos", ["Js", "Jz", "Rt", "1Sm", "2Sm", "1Rs", "2Rs", "1Cr", "2Cr", "Ed", "Ne", "Et"]),
    ("poesia", "Poesia e sabedoria", ["Jó", "Sl", "Pv", "Ec", "Ct"]),
    ("maiores", "Profetas maiores", ["Is", "Jr", "Lm", "Ez", "Dn"]),
    ("menores", "Profetas menores", ["Os", "Jl", "Am", "Ob", "Jn", "Mq", "Na", "Hc", "Sf", "Ag", "Zc", "Ml"]),
]
GRUPO_DE = {livro: g for g, _, livros in GRUPOS for livro in livros}


def um(valor):
    return valor[0] if isinstance(valor, list) else valor


def livro_de(ref: str) -> str:
    return ref.rsplit(" ", 1)[0]


def ordem_verso(verso: str) -> list:
    livro, cv = verso.rsplit(" ", 1)
    cap, ver = cv.split(".")
    return [ORDEM.index(livro), int(cap), int(ver), 0]


def ler_recortes() -> list[dict]:
    saida = []
    for arq in sorted((PROJETO / "recortes").glob("*.toml")):
        with arq.open("rb") as f:
            r = tomllib.load(f)
        t = r["texto"]
        livro = t["referencia"].split(" ")[0]
        palavras, he = [], {int(n): x for n, x in (f.split(" ", 1) for f in r["analise"]["formas"])}
        for l in r["palavras"]["lista"]:
            p = [x.strip() for x in l.split("|")]
            if p[2].startswith("NÓ "):
                palavras.append([he[int(p[0])].strip("־׃"), p[1], p[2][3:], p[4]])
        saida.append({
            "id": r["recorte"]["id"], "referencia": t["referencia"],
            "livro": livro, "livro_nome": LIVROS.get(livro, livro), "grupo": GRUPO_DE.get(livro, ""),
            "leitura": t["kjv"], "gr": t["he"], "translit": t["translit"], "verso_he": r["recorte"]["verso_hebraico"].replace(".", ":"),
            "contexto_referencia": t["contexto_referencia"], "contexto_leitura": t["contexto_kjv"], "palavras": palavras,
            "ocorrencias": [{"ref": o["verso"], "palavra": o["palavra"], "forma_gr": o["forma_he"], "translit": o["translit"], "lema": o["lema"],
                             "codigo": o["strong"], "morfologia": o["morfologia"]} for o in r["ocorrencias"]],
            "ordem": ordem_verso(r["ocorrencias"][0]["verso"]),
        })
    return sorted(saida, key=lambda r: r["ordem"])


def maiuscula(s: str) -> str:
    return s[:1].upper() + s[1:]


def translit_trecho(s: str | None) -> str:
    return " ".join(w if w == "[...]" else transliterar(w) for w in (s or "").replace("־", " ").split())


def cadeia_txt(cadeia) -> str:
    return " -> ".join([cadeia[0][0]] + [x for h in cadeia for x in h[1:]])


def montar(d: dict) -> dict:
    specs = d["template"]["field_specs"]
    relacoes = specs["chain"]["relations"]
    faltando = set(relacoes) - set(ROTULOS)
    if faltando:
        raise SystemExit(f"ERRO: relação sem rótulo no exportador: {', '.join(sorted(faltando))}")
    recortes = ler_recortes()
    por_recorte = {r["id"]: r for r in recortes}

    itens = []
    for item in d["corpus"]:
        x = item["data"]
        rid = item["source_ref"].lstrip("@")
        cadeia = [[h["from"], h["relation"], h["to"]] for h in (x.get("chain") or [])]
        ev = um(x.get("evidencia")) or ""
        itens.append({
            "id": item["id"], "recorte": rid, "ref": um(x["verso"]), "ordem": ordem_verso(um(x["verso"])),
            "palavra": int(um(x["palavra"])), "forma_gr": um(x["forma_he"]), "translit": um(x["translit"]),
            "lema": um(x["lema"]), "termo": um(x["termo_kjv"]), "alcance": um(x["alcance"]), "situacao": maiuscula(um(x["situacao"])),
            "contextos": [c.strip() for c in (um(x.get("contexto")) or "").split(";") if c.strip()],
            "polaridade": um(x["polaridade"]),
            "trecho_leitura": um(x.get("trecho_kjv")), "trecho_gr": um(x.get("trecho_he")), "trecho_tr": translit_trecho(um(x.get("trecho_he"))),
            "evidencia": ev, "nota": um(x.get("nota")), "implicito": ev.startswith("[implícito]"),
            "passage": um(x.get("passage")), "estado": um(x.get("estado")), "revisao": um(x.get("revisao")),
            "cadeia": cadeia, "historico": [],
        })
    itens.sort(key=lambda i: (i["ordem"], i["palavra"], i["id"]))

    lemas, proprios = {}, json.loads((PROJETO / "glosas.json").read_text(encoding="utf-8"))
    for nome, o in d["ontology"].items():
        definicao = (o.get("definicao") or "").strip()
        lemas[nome] = {"lema_gr": o.get("lema_he"), "tr": transliterar(o.get("lema_he")), "proprio": proprios.get(nome, {}).get("proprio", False) or nome == "yhwh",
                       "classe": CLASSES.get(nome, ""), "codigo": o.get("strong"),
                       "glosa": o.get("glosa_pt"), "definicao": definicao, "familia": nome in FAMILIA,
                       "categoria": um(o.get("categoria")) or ("familia" if nome in FAMILIA else ""),
                       "icone": um(o.get("icone")) or um(o.get("categoria")) or ""}
    usados = {n for i in itens for h in i["cadeia"] for n in (h[0], h[2])}
    sem_ontologia = sorted(usados - set(lemas))
    if sem_ontologia:
        raise SystemExit(f"ERRO: nós sem ONTOLOGY: {', '.join(sem_ontologia)}")
    lemas = {n: l for n, l in lemas.items() if n in usados}

    # Camada de apresentação do mapa: categorias do template e desenhos em web/icones/.
    categorias = [{"id": v["label"], "descricao": v["description"]}
                  for v in (specs.get("categoria") or {}).get("values", [])]
    faltam = sorted({l["icone"] for l in lemas.values() if l["icone"] and l["categoria"] != "familia"
                     and not (WEB / "icones" / f"{l['icone']}.svg").exists()})
    if faltam:
        raise SystemExit(f"ERRO: desenhos inexistentes em web/icones/: {', '.join(faltam)}")

    # --- relações distintas por ocorrência
    hops: dict[tuple, dict] = {}
    for it in itens:
        for de, rel, para in it["cadeia"]:
            if rel in SIMETRICAS and para in FAMILIA and de not in FAMILIA:
                de, para = para, de
            chave = (it["recorte"], it["palavra"], de, rel, para)
            if chave not in hops:
                hops[chave] = {
                    "id": f"h{len(hops) + 1}", "de": de, "rel": rel, "para": para,
                    "ordem": 1 if (de in FAMILIA or para in FAMILIA) else 2,
                    "recorte": it["recorte"], "ref": it["ref"], "palavra": it["palavra"], "lema": it["lema"],
                    "polaridade": it["polaridade"], "livro": livro_de(it["ref"]),
                    "grupo": GRUPO_DE.get(livro_de(it["ref"]), ""), "itens": [], "implicito": True,
                }
            h = hops[chave]
            h["itens"].append(it["id"])
            h["implicito"] = h["implicito"] and it["implicito"]
    hops_l = list(hops.values())
    primeira = [h for h in hops_l if h["ordem"] == 1]

    def glosa1(n):
        return FRASE_FAMILIA.get(n) or (lemas[n]["glosa"] or n).split(",")[0].strip()

    def refs_de(hs):
        return sorted({h["ref"] for h in hs}, key=ordem_verso)

    def pol_de(hs):
        c = Counter(h["polaridade"] for h in hs)
        return {p: c[p] for p in POLARIDADES if c[p]}

    # --- proposições: relações de primeira ordem agrupadas por (de, relação, para)
    grupos_prop: dict[tuple, list] = defaultdict(list)
    for h in primeira:
        grupos_prop[(h["de"], h["rel"], h["para"])].append(h)
    proposicoes = []
    for (de, rel, para), hs in grupos_prop.items():
        refs = refs_de(hs)
        frase_de = glosa1(de)
        proposicoes.append({
            "id": f"{de}.{rel}.{para}", "de": de, "rel": rel, "para": para,
            "frase": [frase_de[:1].upper() + frase_de[1:], ROTULOS[rel], glosa1(para)],
            "hops": [h["id"] for h in hs], "refs": refs, "n_passagens": len({h["recorte"] for h in hs}),
            "polaridades": pol_de(hs), "so_implicito": all(h["implicito"] for h in hs),
        })
    proposicoes.sort(key=lambda p: (-p["n_passagens"], list(ROTULOS).index(p["rel"]), p["id"]))

    # --- transversalidade de cada lema
    for n, l in lemas.items():
        hs = [h for h in hops_l if n in (h["de"], h["para"])]
        l["n_relacoes"] = len(hs)
        l["n_passagens"] = len({h["recorte"] for h in hs})
        l["livros"] = sorted({h["livro"] for h in hs}, key=ORDEM.index)
        l["grupos"] = sorted({h["grupo"] for h in hs})
        l["familia_ligada"] = sorted({m for h in hs for m in (h["de"], h["para"]) if m in FAMILIA and m != n})

    # --- perguntas de pesquisa
    ocorrencias = {(i["recorte"], i["palavra"]): i for i in itens}
    perguntas = montar_perguntas(lemas, hops_l, primeira, ocorrencias, recortes, glosa1)

    # --- configurações
    configuracoes = montar_configuracoes(hops_l, itens)

    return {
        "gerado_em": date.today().isoformat(),
        "projeto": {
            "nome": d["project"]["name"],
            "descricao": " ".join(d["project"]["description"].split()),
            "versao": d["project"]["metadata"].get("version"),
            "autor": d["project"]["metadata"].get("author"),
        },
        "template": {
            "relacoes": {k: {"rotulo": ROTULOS[k], "definicao": v, "simetrica": k in SIMETRICAS}
                         for k, v in relacoes.items()},
            "polaridades": {v["label"]: v["description"] for v in specs["polaridade"]["values"]},
            "familia": {v["label"]: v["description"] for v in specs["lema"]["values"]},
        },
        "contagens": {
            "ocorrencias": len(ocorrencias), "recortes": len(recortes),
            "itens": len(itens), "relacoes": len(hops_l), "relacoes_1": len(primeira),
            "lemas": len(lemas), "a_confirmar": sum(i["estado"] == "to_confirm" for i in itens),
            "revisadas": sum(i["estado"] == "revised" for i in itens),
            "excluidas": (PROJETO / "revisoes.md").read_text(encoding="utf-8").count("| (excluído) |") if (PROJETO / "revisoes.md").exists() else 0,
            "descartes": sum("cadeia" in x for x in json.loads((PROJETO / "descartes.json").read_text(encoding="utf-8"))),
            "por_lema": Counter(o["lema"] for o in ocorrencias.values()),
            "livros": len({r["livro"] for r in recortes}),
        },
        "familia": FAMILIA,
        "modelo": tomllib.loads((PROJETO / "modelo.toml").read_text(encoding="utf-8"))["anotacao"]["modelo"],
        "contextos": tomllib.loads((PROJETO / "contextos.toml").read_text(encoding="utf-8"))["contexto"],
        "aspectos": [{"id": a, "nome": n, "sentido": s} for a, n, s in ASPECTOS],
        "categorias": categorias,
        "livros": [{"id": k, "nome": v, "grupo": GRUPO_DE.get(k, "")} for k, v in LIVROS.items()],
        "grupos": [{"id": g, "nome": n, "livros": ls} for g, n, ls in GRUPOS],
        "contestar_url": CONTESTAR_URL,
        "recortes": recortes,
        "itens": itens,
        "hops": hops_l,
        "lemas": lemas,
        "proposicoes": proposicoes,
        "perguntas": perguntas,
        "configuracoes": configuracoes,
    }


# ---------------------------------------------------------------------------
# Perguntas
# ---------------------------------------------------------------------------

def vizinhos(hs, lado):
    """Agrupa relações pelo lema do outro lado. lado: 'de' ou 'para' (onde está o vizinho)."""
    g = defaultdict(list)
    for h in hs:
        g[h[lado]].append(h)
    return sorted(g.items(), key=lambda kv: (-len({h["recorte"] for h in kv[1]}), kv[0]))


def montar_perguntas(lemas, hops, primeira, ocorrencias, recortes, glosa1):
    perguntas = []

    def lista(hs, lado):
        return [{"lema": n, "hops": [h["id"] for h in g], "n_passagens": len({h["recorte"] for h in g}),
                 "so_implicito": all(h["implicito"] for h in g)}
                for n, g in vizinhos(hs, lado)]

    def nomes(linhas, k=6):
        partes = [f"{glosa1(l['lema'])} ({lemas[l['lema']]['tr']}, {l['n_passagens']})" for l in linhas[:k]]
        resto = len(linhas) - k
        return ", ".join(partes) + (f" e mais {resto}" if resto > 0 else "")

    def relacional(pid, titulo, rel, familia_em, explicacao):
        hs = [h for h in primeira if h["rel"] == rel and h[familia_em] in FAMILIA]
        lado = "de" if familia_em == "para" else "para"
        linhas = lista(hs, lado)
        n_pass = len({h["recorte"] for h in hs})
        impl = sum(1 for l in linhas if l["so_implicito"])
        resposta = (f"Em {n_pass} versículos: {nomes(linhas)}." if linhas else "Nenhuma relação deste tipo no corpus.")
        if impl:
            resposta += f" Em {impl} {'caso' if impl == 1 else 'casos'}, o termo não está escrito: vem de um pronome, do sujeito oculto ou do contexto."
        # segunda ordem: a mesma relação dentro de cadeias que partem da família
        segunda = [h for h in hops if h["ordem"] == 2 and h["rel"] == rel]
        perguntas.append({"id": pid, "titulo": titulo, "explicacao": explicacao, "resposta": resposta,
                          "tipo": "relacao", "rel": rel, "lado_vizinho": lado,
                          "linhas": linhas, "segunda_ordem": [h["id"] for h in segunda]})

    relacional("concede", "Quem dá a paz?", "CONCEDE", "para", "Quem dá, faz, envia ou estabelece o que a palavra diz.")
    relacional("deseja", "Quem a deseja ou pergunta por ela?", "DESEJA", "para", "Quem saúda, abençoa, pede ou pergunta.")
    relacional("recebe", "A quem ela se dirige?", "DIRIGE_SE_A", "de", "Quem recebe o voto, o pagamento, a oferta ou o acordo.")
    relacional("acompanha", "O que vem junto dela?", "ASSOCIA_SE_A", "de", "Palavras coordenadas ou em paralelismo com a raiz.")
    relacional("opoe", "O que se opõe a ela?", "OPOE_SE_A", "de", "Palavras em antítese explícita com a raiz.")
    relacional("objeto", "O que se paga, cumpre ou completa?", "INCIDE_SOBRE", "de", "O objeto do verbo shalam.")
    relacional("impede", "O que a impede?", "IMPEDIDO_POR", "de", "O que o texto apresenta como causa da falta.")
    relacional("procede", "De onde ela vem?", "PROCEDE_DE", "de", "Origem, causa ou condição.")
    relacional("onde", "Onde ela está?", "RESIDE_EM", "de", "Lugares, casas, cidades e partes do corpo.")

    # polaridade
    por_lema = defaultdict(Counter)
    for o in ocorrencias.values():
        por_lema[o["lema"]][o["polaridade"]] += 1
    tot = Counter(o["polaridade"] for o in ocorrencias.values())
    perguntas.append({
        "id": "polaridade", "tipo": "polaridade",
        "titulo": "Ela é afirmada, negada, perguntada ou desejada?",
        "explicacao": "Modalidade gramatical da oração em que cada ocorrência está.",
        "resposta": ", ".join(f"{tot[p]} {p}s" for p in POLARIDADES if tot[p]).capitalize() + f", num total de {sum(tot.values())} ocorrências.",
        "por_lema": {l: dict(c) for l, c in por_lema.items()},
    })

    # transversalidade
    trans = sorted((n for n in lemas if not lemas[n]["familia"]),
                   key=lambda n: (-lemas[n]["n_passagens"], -len(lemas[n]["livros"]), n))
    top = [n for n in trans if lemas[n]["n_passagens"] >= 3]
    perguntas.append({
        "id": "transversais", "tipo": "transversalidade",
        "titulo": "Que palavras atravessam o corpus?",
        "explicacao": "Lemas fora da raiz, ordenados pelo número de versículos em que se ligam a ela.",
        "resposta": (f"{len(top)} lemas aparecem em 3 versículos ou mais: "
                     + ", ".join(f"{glosa1(n)} ({lemas[n]['tr']}, {lemas[n]['n_passagens']})" for n in top[:8])
                     + f". {sum(1 for n in trans if lemas[n]['n_passagens'] == 1)} dos {len(trans)} lemas aparecem num versículo só."),
        "lemas": top,
    })

    # ausências
    presentes = {r["livro"] for r in recortes}
    sem = [l for l in ORDEM if l not in presentes]
    grupos_sem = [nome for g, nome, ls in GRUPOS if not any(l in presentes for l in ls)]
    combos = []
    for rel in ("CONCEDE", "REMOVE", "RESIDE_EM", "IMPEDIDO_POR"):
        for f in FAMILIA:
            if not any(h["rel"] == rel and f in (h["de"], h["para"]) for h in primeira) and any(
                    o["lema"] == f for o in ocorrencias.values()):
                combos.append({"rel": rel, "lema": f})
    perguntas.append({
        "id": "ausencias", "tipo": "ausencias",
        "titulo": "Onde a raiz não aparece?",
        "explicacao": "O levantamento é exaustivo no texto hebraico; a ausência da palavra não é ausência do tema.",
        "resposta": (f"A raiz não ocorre em {len(sem)} dos 39 livros do Antigo Testamento: {', '.join(LIVROS[l] for l in sem)}."
                     + (f" Nenhuma ocorrência nestes conjuntos: {'; '.join(grupos_sem)}." if grupos_sem else "")),
        "livros_sem": sem, "grupos_sem": grupos_sem, "combinacoes_sem": combos,
    })
    return perguntas


# ---------------------------------------------------------------------------
# Configurações
# ---------------------------------------------------------------------------

def casa(h, el) -> bool:
    if h["rel"] != el["rel"]:
        return False
    for lado in ("de", "para"):
        alvo = el.get(lado)
        if alvo is None:
            continue
        conjunto = set(FAMILIA) if alvo == "familia" else set(alvo)
        if h[lado] not in conjunto:
            return False
    pols = el.get("polaridade")
    return not pols or h["polaridade"] in pols


def montar_configuracoes(hops, itens):
    arq = PROJETO / "configuracoes.toml"
    if not arq.exists():
        return []
    with arq.open("rb") as f:
        dados = tomllib.load(f)
    saida = []
    ordem_rec = {}
    for i in itens:
        ordem_rec.setdefault(i["recorte"], (i["ordem"], i["ref"]))
    for c in dados.get("configuracao", []):
        elementos = []
        for k, el in enumerate(c.get("elemento", [])):
            if el["rel"] not in ROTULOS:
                raise SystemExit(f"ERRO: configuração {c['id']}: relação desconhecida {el['rel']}")
            hs = [h for h in hops if casa(h, el)]
            elementos.append({"id": f"e{k + 1}", "rotulo": el["rotulo"], "rel": el["rel"],
                              "nucleo": el.get("nucleo", False),
                              "de": el.get("de"), "para": el.get("para"), "polaridade": el.get("polaridade"),
                              "hops": [h["id"] for h in hs]})
        if not any(e["nucleo"] for e in elementos):
            for e in elementos:
                e["nucleo"] = True
        por_rec = defaultdict(dict)
        for el in elementos:
            for hid in el["hops"]:
                h = next(x for x in hops if x["id"] == hid)
                por_rec[h["recorte"]].setdefault(el["id"], []).append(hid)
        nucleo = {e["id"] for e in elementos if e["nucleo"]}
        passagens = sorted(({"recorte": r, "elementos": els} for r, els in por_rec.items() if nucleo & set(els)),
                           key=lambda p: (-len(p["elementos"]), ordem_rec[p["recorte"]][0]))
        saida.append({"id": c["id"], "nome": c["nome"], "pergunta": c["pergunta"], "status": c.get("status", ""),
                      "pista": c.get("pista", ""), "elementos": elementos, "passagens": passagens})
    return saida


# ---------------------------------------------------------------------------

def exportar_relacoes(dados: dict) -> None:
    """Relações para baixar: KJV em domínio público, hebraico do MACULA (CC BY 4.0)."""
    campos = ("id", "recorte", "ref", "passage", "palavra", "forma_gr", "translit", "lema", "termo", "polaridade", "alcance", "situacao",
              "trecho_leitura", "trecho_gr", "evidencia", "implicito", "estado")
    nomes = {"ref": "verso", "forma_gr": "forma_he", "termo": "termo_kjv", "trecho_leitura": "trecho_kjv", "trecho_gr": "trecho_he"}
    linhas = [{**{nomes.get(c, c): it[c] for c in campos}, "contextos": "; ".join(it["contextos"]), "cadeia": cadeia_txt(it["cadeia"]),
               "nota": it["nota"] or "", "revisao": it["revisao"] or ""} for it in dados["itens"]]
    with (WEB / "relacoes.csv").open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(linhas[0]))
        w.writeheader()
        w.writerows(linhas)
    meta = {"projeto": dados["projeto"], "gerado_em": dados["gerado_em"],
            "licenca_hebraico": "MACULA Hebrew Linguistic Datasets, https://github.com/Clear-Bible/macula-hebrew/, CC BY 4.0",
            "licenca_ingles": "King James Version, domínio público",
            "relacoes": linhas}
    (WEB / "relacoes.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")


def main() -> int:
    caminho = Path(sys.argv[1]) if len(sys.argv) > 1 else PROJETO / "shalom_at.json"
    if not caminho.exists():
        print(f"ERRO: {caminho} não existe; compile o projeto antes.")
        return 1
    dados = montar(json.loads(caminho.read_text(encoding="utf-8")))
    WEB.mkdir(exist_ok=True)
    saida = WEB / "dados.json"
    saida.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    exportar_relacoes(dados)
    shutil.copyfile(PROJETO / "shalom_at.synt", WEB / "shalom_at.synt")
    c = dados["contagens"]
    print(f"{saida.name}: {c['relacoes']} relações distintas ({c['relacoes_1']} de 1ª ordem) em {c['itens']} ITEMs, "
          f"{c['ocorrencias']} ocorrências, {c['recortes']} recortes, {c['lemas']} lemas, "
          f"{len(dados['proposicoes'])} proposições, {len(dados['configuracoes'])} configurações "
          f"({saida.stat().st_size / 1024:.0f} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
