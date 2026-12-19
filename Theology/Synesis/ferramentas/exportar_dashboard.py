"""Gera os dados do painel synesis_nt a partir do JSON do compilador.

Uso (na pasta do projeto):
    synesis compile synesis_nt.synp --json synesis_nt.json
    python ferramentas/exportar_dashboard.py [synesis_nt.json]

Saídas em web/:
    dados.json     tudo o que o painel mostra (inclui a Almeida dos recortes: ver Direitos no README)
    relacoes.csv   relações para baixar: referência, grego, cadeia, evidência; sem o texto da Almeida
    relacoes.json  o mesmo, em JSON
    synesis_nt.synt  o template (protocolo de anotação)

Tudo o que o painel apresenta como resultado (perguntas, proposições, configurações,
transversalidade) é calculado aqui, a partir das relações anotadas, para que a regra
fique legível e reprodutível. O painel só desenha.

Contagem: uma relação é um par (ocorrência, de, relação, para) distinto. As cadeias de três
nós repetem de propósito o primeiro trecho (reconexão pelo lema, 1ª revisão); a repetição não
conta duas vezes. Relação de primeira ordem toca um lema da família; as de segunda ordem
estão dentro do conteúdo ou da circunstância (por exemplo, o endurecimento reside no coração).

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

PROJETO = Path(__file__).resolve().parent.parent
WEB = PROJETO / "web"
FAMILIA = ["synesis", "syniemi", "synetos", "asynetos"]
MARCA_REFS = " Relações em: "
POLARIDADES = ["afirmada", "negada", "interrogada", "ordenada"]
CONTESTAR_URL = "https://github.com/synesis-lang/case-studies/issues/new"

ROTULOS = {
    "CONCEDE": "concede", "REMOVE": "remove", "EXERCE": "exerce",
    "APREENDE": "apreende", "RESIDE_EM": "reside em", "QUALIFICA": "qualifica",
    "ASSOCIA_SE_A": "associa-se a", "OPOE_SE_A": "opõe-se a",
    "PROCEDE_DE": "procede de", "RESULTA_EM": "resulta em",
    "IMPEDIDO_POR": "é impedido por", "MEIO_DE": "é meio de",
}
SIMETRICAS = {"ASSOCIA_SE_A", "OPOE_SE_A"}

# Expressão de cada lema da família nas proposições (com artigo, para a frase ler bem).
FRASE_FAMILIA = {
    "synesis": "o entendimento", "syniemi": "o entender",
    "synetos": "o entendido", "asynetos": "a falta de entendimento",
}

LIVROS = {
    "Mt": "Mateus", "Mc": "Marcos", "Lc": "Lucas", "Jo": "João", "At": "Atos", "Rm": "Romanos",
    "1Co": "1 Coríntios", "2Co": "2 Coríntios", "Gl": "Gálatas", "Ef": "Efésios",
    "Fp": "Filipenses", "Cl": "Colossenses", "1Ts": "1 Tessalonicenses", "2Ts": "2 Tessalonicenses",
    "1Tm": "1 Timóteo", "2Tm": "2 Timóteo", "Tt": "Tito", "Fm": "Filemom", "Hb": "Hebreus",
    "Tg": "Tiago", "1Pe": "1 Pedro", "2Pe": "2 Pedro", "1Jo": "1 João", "2Jo": "2 João",
    "3Jo": "3 João", "Jd": "Judas", "Ap": "Apocalipse",
}
ORDEM = list(LIVROS)
# Conjuntos literários usados na matriz. A atribuição a Paulo segue o próprio texto das cartas.
GRUPOS = [
    ("sinoticos", "Evangelhos sinóticos", ["Mt", "Mc", "Lc"]),
    ("joaninos", "Escritos joaninos", ["Jo", "1Jo", "2Jo", "3Jo", "Ap"]),
    ("atos", "Atos", ["At"]),
    ("paulo", "Cartas de Paulo", ["Rm", "1Co", "2Co", "Gl", "Ef", "Fp", "Cl", "1Ts", "2Ts", "1Tm", "2Tm", "Tt", "Fm"]),
    ("gerais", "Hebreus e cartas gerais", ["Hb", "Tg", "1Pe", "2Pe", "Jd"]),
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


# ---------------------------------------------------------------------------
# Revisões: histórico de cada relação
# ---------------------------------------------------------------------------

def ler_revisoes() -> tuple[int, dict]:
    """Conta as correções e devolve, por (recorte, cadeia final), as revisões que a tocaram."""
    arq = PROJETO / "revisoes.md"
    total, contando, rodada = 0, False, ""
    historico: dict[tuple, list] = defaultdict(list)
    for linha in arq.read_text(encoding="utf-8").splitlines():
        if linha.startswith("#"):
            rodada = linha.lstrip("# ").split(" — ")[0].strip()
        if not linha.startswith("|"):
            contando = False
            continue
        if re.match(r"\| (Recorte \| Antes|Lema \| Trecho)", linha):
            contando = True
            continue
        if not contando or linha.startswith("|---"):
            continue
        total += 1
        celulas = [c.strip() for c in linha.strip("|").split("|")]
        if len(celulas) < 4:
            continue
        recorte, antes, depois, motivo = celulas[:4]
        cadeias = re.findall(r"`([^`]+)`", depois) or re.findall(r"`([^`]+)`", antes)
        if "(excluído)" in depois:
            continue
        mv = re.search(r"\((\d?[A-Z][a-z]+ \d+\.\d+):", antes)
        for c in cadeias[:1]:
            historico[(recorte, c)].append({"rodada": rodada, "antes": antes.replace("`", ""), "motivo": motivo,
                                            "verso": mv.group(1) if mv else None})
    return total, historico


# ---------------------------------------------------------------------------

def ler_recortes() -> list[dict]:
    saida = []
    for arq in sorted((PROJETO / "recortes").glob("*.toml")):
        with arq.open("rb") as f:
            r = tomllib.load(f)
        t = r["texto"]
        livro = t["referencia"].split(" ")[0]
        saida.append({
            "id": r["recorte"]["id"], "referencia": t["referencia"],
            "livro": livro, "livro_nome": LIVROS.get(livro, livro), "grupo": GRUPO_DE.get(livro, ""),
            "leitura": t["pt"], "gr": t["gr"],
            "contexto_referencia": t["contexto_referencia"],
            "contexto_leitura": t["contexto_pt"], "contexto_gr": t["contexto_gr"],
            "ocorrencias": [{"ref": o["verso"], "forma_gr": o["forma_gr"], "lema": o["lema"],
                             "codigo": o["strong"], "morfologia": o["morfologia"]}
                            for o in r["ocorrencias"]],
            "ordem": ordem_verso(r["ocorrencias"][0]["verso"]),
        })
    return sorted(saida, key=lambda r: r["ordem"])


def cadeia_txt(cadeia) -> str:
    return " -> ".join([cadeia[0][0]] + [x for h in cadeia for x in h[1:]])


def montar(d: dict) -> dict:
    specs = d["template"]["field_specs"]
    relacoes = specs["chain"]["relations"]
    faltando = set(relacoes) - set(ROTULOS)
    if faltando:
        raise SystemExit(f"ERRO: relação sem rótulo no exportador: {', '.join(sorted(faltando))}")
    n_revisoes, historico = ler_revisoes()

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
            "forma_gr": um(x["forma_gr"]), "lema": um(x["lema"]), "termo": um(x["termo_pt"]),
            "polaridade": um(x["polaridade"]),
            "trecho_leitura": um(x.get("trecho_pt")), "trecho_gr": um(x.get("trecho_gr")),
            "evidencia": ev, "nota": um(x.get("nota")), "implicito": ev.startswith("[implícito]"),
            "passage": um(x.get("passage")), "estado": um(x.get("estado")), "revisao": um(x.get("revisao")),
            "cadeia": cadeia, "historico": [h for h in historico.get((rid, cadeia_txt(cadeia)), [])
                                            if not h["verso"] or h["verso"] == um(x["verso"])],
        })
    itens.sort(key=lambda i: (i["ordem"], i["id"]))

    lemas = {}
    for nome, o in d["ontology"].items():
        definicao = (o.get("definicao") or "").partition(MARCA_REFS)[0].strip()
        lemas[nome] = {"lema_gr": o.get("lema_gr"), "codigo": o.get("strong"),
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
            chave = (it["recorte"], it["ref"], it["forma_gr"], de, rel, para)
            if chave not in hops:
                hops[chave] = {
                    "id": f"h{len(hops) + 1}", "de": de, "rel": rel, "para": para,
                    "ordem": 1 if (de in FAMILIA or para in FAMILIA) else 2,
                    "recorte": it["recorte"], "ref": it["ref"], "lema": it["lema"],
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
    ocorrencias = {(i["recorte"], i["ref"], i["forma_gr"]): i for i in itens}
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
            "lemas": len(lemas), "revisoes": n_revisoes,
            "por_lema": Counter(o["lema"] for o in ocorrencias.values()),
            "livros": len({r["livro"] for r in recortes}),
        },
        "familia": FAMILIA,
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
        partes = [f"{glosa1(l['lema'])} ({lemas[l['lema']]['lema_gr']}, {l['n_passagens']})" for l in linhas[:k]]
        resto = len(linhas) - k
        return ", ".join(partes) + (f" e mais {resto}" if resto > 0 else "")

    def relacional(pid, titulo, rel, familia_em, explicacao):
        hs = [h for h in primeira if h["rel"] == rel and h[familia_em] in FAMILIA]
        lado = "de" if familia_em == "para" else "para"
        linhas = lista(hs, lado)
        n_pass = len({h["recorte"] for h in hs})
        impl = sum(1 for l in linhas if l["so_implicito"])
        resposta = (f"Em {n_pass} passagens: {nomes(linhas)}." if linhas else "Nenhuma relação deste tipo no corpus.")
        if impl:
            resposta += f" Em {impl} {'caso' if impl == 1 else 'casos'}, o termo não está escrito: vem do sujeito oculto, do passivo divino ou de um pronome."
        # segunda ordem: a mesma relação dentro de cadeias que partem da família
        segunda = [h for h in hops if h["ordem"] == 2 and h["rel"] == rel]
        perguntas.append({"id": pid, "titulo": titulo, "explicacao": explicacao, "resposta": resposta,
                          "tipo": "relacao", "rel": rel, "lado_vizinho": lado,
                          "linhas": linhas, "segunda_ordem": [h["id"] for h in segunda]})

    relacional("concede", "Quem concede o entendimento?", "CONCEDE", "para",
               "Agentes que dão, abrem ou revelam o entender.")
    relacional("remove", "Quem o remove ou oculta?", "REMOVE", "para",
               "Agentes que anulam o entendimento ou ocultam algo dos que entendem.")
    relacional("exerce", "Quem entende, ou deveria entender?", "EXERCE", "para",
               "Sujeitos do entender, inclusive quando a oração o nega ou o ordena.")
    relacional("apreende", "O que se entende?", "APREENDE", "de",
               "Objetos do entender: o que se entende ou não se entende.")
    relacional("reside", "Onde o entender se dá?", "RESIDE_EM", "de",
               "Órgão interior em que o texto situa o entender. Em segunda ordem, onde está o que o impede.")
    relacional("impede", "O que impede o entender?", "IMPEDIDO_POR", "de",
               "O que o texto apresenta como bloqueio do entender.")
    relacional("produz", "O que o entender produz?", "RESULTA_EM", "de",
               "Consequências ou finalidades ligadas ao entender por ινα, μηποτε, εις ou por ações em sequência.")

    # polaridade
    por_lema = defaultdict(Counter)
    for o in ocorrencias.values():
        por_lema[o["lema"]][o["polaridade"]] += 1
    tot = Counter(o["polaridade"] for o in ocorrencias.values())
    falta = sum(1 for o in ocorrencias.values() if o["polaridade"] == "negada" or o["lema"] == "asynetos")
    perguntas.append({
        "id": "polaridade", "tipo": "polaridade",
        "titulo": "O texto fala mais do entender ou da falta dele?",
        "explicacao": "Polaridade gramatical de cada ocorrência: a oração afirma, nega, pergunta ou ordena o entender. ἀσύνετος já é a falta de entendimento, mesmo em oração afirmada.",
        "resposta": (f"Das {sum(tot.values())} ocorrências, {tot['negada']} estão em orações que negam o entender, "
                     f"{tot['afirmada']} em orações que o afirmam, {tot['ordenada']} em ordens e "
                     f"{tot['interrogada']} em pergunta aberta. Com as {sum(por_lema['asynetos'].values())} de ἀσύνετος "
                     f"(o próprio adjetivo é a falta), {falta} das {sum(tot.values())} ocorrências falam da falta de entendimento."),
        "por_lema": {l: dict(c) for l, c in por_lema.items()},
    })

    # transversalidade
    trans = sorted((n for n in lemas if not lemas[n]["familia"]),
                   key=lambda n: (-lemas[n]["n_passagens"], -len(lemas[n]["livros"]), n))
    top = [n for n in trans if lemas[n]["n_passagens"] >= 3]
    perguntas.append({
        "id": "transversais", "tipo": "transversalidade",
        "titulo": "Que palavras atravessam o corpus?",
        "explicacao": "Lemas fora da família ordenados pelo número de passagens em que se ligam a ela. A rede é uma estrela em torno da família; por isso a centralidade calculada só apontaria a própria família. O que se mede aqui é a recorrência: em quantas passagens, livros e conjuntos literários a palavra reaparece.",
        "resposta": (f"{len(top)} lemas aparecem em 3 passagens ou mais: "
                     + ", ".join(f"{glosa1(n)} ({lemas[n]['lema_gr']}, {lemas[n]['n_passagens']})" for n in top[:8])
                     + f". {sum(1 for n in trans if lemas[n]['n_passagens'] == 1)} dos {len(trans)} lemas aparecem numa passagem só."),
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
        "titulo": "Onde a família não aparece?",
        "explicacao": "O levantamento é exaustivo pelos números de Strong no Textus Receptus; a ausência é um dado do corpus, não uma lacuna da amostra. Ausência de uma palavra não é ausência do tema: outros termos (γινώσκω, νοῦς, διάνοια) não fazem parte deste estudo.",
        "resposta": (f"A família não ocorre em {len(sem)} dos 27 livros do Novo Testamento."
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
                      "elementos": elementos, "passagens": passagens})
    return saida


# ---------------------------------------------------------------------------

def exportar_relacoes(dados: dict) -> None:
    """Relações para baixar, sem o texto da Almeida (não redistribuível)."""
    linhas = []
    for it in dados["itens"]:
        linhas.append({
            "id": it["id"], "recorte": it["recorte"], "verso": it["ref"], "forma_gr": it["forma_gr"],
            "lema": it["lema"], "polaridade": it["polaridade"], "trecho_gr": it["trecho_gr"],
            "cadeia": cadeia_txt(it["cadeia"]), "evidencia": it["evidencia"], "nota": it["nota"] or "",
            "implicito": it["implicito"], "passage": it["passage"], "estado": it["estado"], "revisao": it["revisao"] or "",
        })
    with (WEB / "relacoes.csv").open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(linhas[0]))
        w.writeheader()
        w.writerows(linhas)
    meta = {"projeto": dados["projeto"], "gerado_em": dados["gerado_em"],
            "licenca_grego": "Textus Receptus, CrossWire TR 3.2, CC BY-NC-SA 4.0",
            "observacao": "Sem o texto da Almeida Original (não redistribuível). Evidências citam palavras portuguesas isoladas.",
            "relacoes": linhas}
    (WEB / "relacoes.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")


def main() -> int:
    caminho = Path(sys.argv[1]) if len(sys.argv) > 1 else PROJETO / "synesis_nt.json"
    if not caminho.exists():
        print(f"ERRO: {caminho} não existe; compile o projeto antes.")
        return 1
    dados = montar(json.loads(caminho.read_text(encoding="utf-8")))
    WEB.mkdir(exist_ok=True)
    saida = WEB / "dados.json"
    saida.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    exportar_relacoes(dados)
    shutil.copyfile(PROJETO / "synesis_nt.synt", WEB / "synesis_nt.synt")
    c = dados["contagens"]
    print(f"{saida.name}: {c['relacoes']} relações distintas ({c['relacoes_1']} de 1ª ordem) em {c['itens']} ITEMs, "
          f"{c['ocorrencias']} ocorrências, {c['recortes']} recortes, {c['lemas']} lemas, "
          f"{len(dados['proposicoes'])} proposições, {len(dados['configuracoes'])} configurações "
          f"({saida.stat().st_size / 1024:.0f} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
