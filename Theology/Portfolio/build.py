"""Gera web/index.html a partir dos dados dos cinco painéis. Nenhum número é digitado à mão.

    python build.py
"""
import html
import json
import re
from pathlib import Path

HERE = Path(__file__).parent
NT, CT, NV, TK, SH = (HERE.parent / d / "web" for d in ("Synesis", "Thompson_Chain_Reference", "Nave_Topical_Concordance", "TSK_Treasury", "Shalom"))
HOST = "https://synesis-{}.srv1940185.hstgr.cloud/"
NT_URL, CT_URL, NV_URL, TK_URL, SH_URL = (HOST.format(x) for x in ("nt", "thompson", "nave", "tsk", "shalom"))
OFICIAL = "https://synesis-lang.org/landing/pt/"
esc = html.escape


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def num(n):
    return f"{n:,}".replace(",", ".")


sh = read(SH / "dados.json")
nt, ct, nv, tk = read(NT / "dados.json"), read(CT / "data" / "core.json"), read(NV / "data" / "core.json"), read(TK / "data" / "meta.json")
LIVRO = {"Eph": "Efésios", "Jhn": "João", "Jas": "Tiago", "Col": "Colossenses"}


def ref(p):
    return f"{LIVRO[p.split()[0]]} {p.split()[1].replace(':', '.')}"


def icon(folder, name, x, y, size):
    body = re.search(r"<svg[^>]*>(.*)</svg>", (folder / f"{name}.svg").read_text(encoding="utf-8"), re.S)[1]
    body = re.sub(r"#1a1712|#1c211e|#1d6a74", "currentColor", body)
    if folder == NT / "icones":
        body = body.replace("#c23b22", "#ff9c8c")
    return (f'<svg x="{x - size / 2}" y="{y}" width="{size}" height="{size}" viewBox="0 0 48 48" class="pic" fill="none" '
            f'stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">{body}</svg>')


GH = "https://github.com/synesis-lang/case-studies/"


def synline(folder, annotations, template, n, what):
    """Where the project is written in Synesis, on GitHub: the annotations, the template and what compiled."""
    return (f'<p class="synlinha">Escrito em Synesis · <a href="{GH}tree/main/Theology/{folder}/{annotations}">anotações no GitHub</a> · '
            f'<a href="{GH}blob/main/Theology/{folder}/{template}">template</a> · {num(n)} {what}</p>')


def item(path, *needles, skip=()):
    """Um bloco ITEM real do projeto; os campos em `skip` são omitidos e a omissão aparece como reticências."""
    for block in re.findall(r"^ITEM .*?^END ITEM", path.read_text(encoding="utf-8"), re.S | re.M):
        if not all(n in block for n in needles):
            continue
        lines, cut = [], False
        for line in block.splitlines():
            m = re.match(r"\s+(\w+): (.*)", line)
            if m and m[1] in skip:
                cut = True
            elif m:
                value = esc(m[2])
                if m[1] == "chain":
                    value = re.sub(r"\b[A-Z]{2,}(?:_[A-Z]+)*\b", r"<b>\g<0></b>", value)
                lines.append(f"  <i>{m[1]}:</i> {value}")
            else:
                lines.append(f"<u>{esc(line)}</u>")
        if cut:
            lines.insert(-1, "  …")
        return "\n".join(lines)
    raise SystemExit(f"ERRO: nenhum ITEM em {path.name} com {needles}")


def ponta(id_):
    return (f'<defs><marker id="{id_}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">'
            '<path d="M0 0l8 4-8 4z" fill="currentColor"/></marker></defs>')


# ---------------------------------------------------------------- Cl 1.9 no Synesis NT
PT = {"theos": "Deus", "sophia": "sabedoria", "pneumatikos": "espiritual", "epignosis": "conhecimento"}
REL = {"CONCEDE": "concede", "QUALIFICA": "qualifica", "ASSOCIA_SE_A": "anda com", "MEIO_DE": "é meio para"}
SEAT = {"theos": (84, 8), "pneumatikos": (436, 8), "sophia": (84, 250), "epignosis": (436, 250)}
hops = [h for h in nt["hops"] if h["recorte"] == "cl1_9"]
assert {h["de"] for h in hops} | {h["para"] for h in hops} == {*SEAT, "synesis"}
parts = []
for h in hops:
    o = h["de"] if h["para"] == "synesis" else h["para"]
    x, y = SEAT[o]
    left, up = x < 260, y < 100
    a, b = (x + (62 if left else -62), 100 if up else 268), (182 if left else 338, 156 if up else 212)
    if h["de"] == "synesis":
        a, b = b, a
    mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
    parts.append(
        f'<path class="rel{" implied" if h["implicito"] else ""}" d="M{a[0]} {a[1]}L{b[0]} {b[1]}" marker-end="url(#t1)"/>'
        f'<text x="{mx + (18 if left else -18)}" y="{my + (-4 if up else 4 if left else 28)}" text-anchor="{"start" if left else "end"}">{REL[h["rel"]]}</text>'
        f'{icon(NT / "icones", nt["lemas"][o]["icone"], x, y, 48)}'
        f'<text class="gr" x="{x}" y="{y + 74}" text-anchor="middle" lang="grc">{nt["lemas"][o]["lema_gr"]}</text>'
        f'<text x="{x}" y="{y + 95}" text-anchor="middle">{PT[o]}</text>')
fig_nt = f'''<svg class="fig" viewBox="0 0 520 356" role="img" aria-label="Em Colossenses 1.9, Deus concede o entendimento, espiritual o qualifica, ele anda com a sabedoria e é meio para o conhecimento.">
  {ponta("t1")}{"".join(parts)}<rect x="168" y="156" width="184" height="56" fill="#c23b22"/><text class="gr big" x="260" y="184" text-anchor="middle" lang="grc">{nt["lemas"]["synesis"]["lema_gr"]}</text><text class="claro" x="260" y="203" text-anchor="middle">entendimento</text></svg>'''

# ---------------------------------------------------------------- Cl 1.9 em Thompson
TEMA = {"EMPTINESS-FULNESS": ("Vazio e plenitude", "plenitude de sabedoria"), "WISDOM-FOLLY": ("Sabedoria e insensatez", "oração por sabedoria")}
parts = []
for k, i in enumerate(read(CT / "data" / "verses" / "Col.json")["1:9"][1]):
    t, rows = ct["topics"][i], read(CT / "data" / "chains" / f"{i}.json")
    n = next(j for j, r in enumerate(rows) if r[0] == "Col 1:9")
    y, mid, ty, dy = (118, 170, 2, -16) if k == 0 else (238, 186, 296, 30)
    nome, sob = TEMA[t["id"]]
    d = f"M36 {y}L260 {mid}L468 {y}"
    parts.append(
        f'<path class="ring" d="{d}"/><path class="ring in" d="{d}"/><path class="rel" d="M36 {y}L260 {mid}L490 {y - 5 if k == 0 else y + 5}" marker-end="url(#t2)"/>'
        f'{icon(CT / "icons", t["icon"], 30, ty, 50)}<text class="name" x="68" y="{ty + 22}">{nome}</text><text x="68" y="{ty + 44}">{sob}, elo {n + 1} de {len(rows)}</text>'
        f'<text x="26" y="{y + dy}">{ref(rows[n - 1][0])}</text><text x="494" y="{y + dy}" text-anchor="end">{ref(rows[n + 1][0])}</text>')
fig_ct = f'''<svg class="fig" viewBox="0 0 520 356" role="img" aria-label="Duas cadeias de Thompson passam por Colossenses 1.9: Vazio e plenitude, e Sabedoria e insensatez.">
  {ponta("t2")}{"".join(parts)}<circle class="stake" cx="260" cy="178" r="15"/><text class="here" x="260" y="142" text-anchor="middle">Colossenses 1.9</text></svg>'''

# ---------------------------------------------------------------- Cl 1.9 em Nave
ASSUNTO = {"Intercession": "Intercessão", "Prayerfulness": "Vida de oração", "Righteous": "Justos", "Wisdom": "Sabedoria"}
TOPICO = {"EXEMPLIFIED": "exemplos", "General scriptures concerning": "textos gerais", "DESCRIBED": "descrição", "PRAYER FOR SPIRITUAL": "oração por sabedoria espiritual"}
cited = read(NV / "data" / "verses" / "Col.json")["1:9"][1]
parts, step = [], 340 / len(cited)
for k, i in enumerate(cited):
    rows = read(NV / "data" / "entries" / f"{i}.json")["rows"]
    row = next(r for r in rows if re.match(r"Col 1:(9$|9-|[1-8]-(9|1\d|2\d)$)", r[0]))
    y = 8 + step * k + step / 2
    parts.append(
        f'<path class="rel" d="M148 178C205 178 180 {y:.0f} 232 {y:.0f}"/><text class="mark" x="242" y="{y - 1:.0f}">{k + 1}.</text>'
        f'<text class="name" x="268" y="{y - 1:.0f}">{ASSUNTO[nv["entries"][i]["title"]]}</text><text x="268" y="{y + 21:.0f}">{TOPICO[row[3] or row[2]]}</text>')
fig_nv = f'''<svg class="fig" viewBox="0 0 520 356" role="img" aria-label="Nave registra Colossenses 1.9 sob {", ".join(ASSUNTO[nv["entries"][i]["title"]] for i in cited)}.">
  {"".join(parts)}<circle class="stake" cx="148" cy="178" r="7"/><text class="here" x="132" y="174" text-anchor="end">Colossenses</text><text class="here" x="132" y="196" text-anchor="end">1.9</text></svg>'''

code_nt = item(HERE.parent / "Synesis" / "anotacoes" / "cl1_9.syn", "pneumatikos -> QUALIFICA", skip=("trecho_pt", "termo_pt", "polaridade"))
code_ct = item(HERE.parent / "Thompson_Chain_Reference" / "annotations" / "51_Colossians.syn", "passage: Col 1:9\n", "WISDOM-FOLLY")
code_nv = item(HERE.parent / "Nave_Topical_Concordance" / "annotations" / "nave_W.syn", "passage: Col 1:9\n", "entry: WISDOM\n")


# ---------------------------------------------------------------- a linhagem: cada obra e a forma que ela criou
def traco(d):
    return f'<path pathLength="1" d="{d}"/>'


colunas = "".join(traco(f"M{6 + 19 * c} {10 + 11 * r}h{[12, 11, 12, 9, 12, 10, 12, 8][(c * 3 + r) % 8]}") for c in range(6) for r in range(10))
tabelas = ("".join(traco(f"M{10 + 25 * c} 108V38a12.5 12.5 0 0 1 25 0V108") for c in range(4))
           + "".join(traco(f"M{17 + 25 * c} {50 + 11 * r}h11") for c in range(4) for r in range(5) if (c + r) % 4 != 3))
indice = traco("M4 60h26") + "".join(traco(f"M34 60L70 {12 + 12 * r}h{[40, 30, 44, 34, 42, 28, 44, 32, 38][r]}") for r in range(9))
endereco = "".join(f'<text x="6" y="{22 + 22 * r}">{r + 8}</text>'
                   + traco(f"M28 {16 + 22 * r}h{[84, 76, 88, 70, 82][r]}M28 {24 + 22 * r}h{[64, 88, 54, 78, 44][r]}") for r in range(5))
remissoes = ("".join(traco(f"M6 {14 + 18 * r}h{[52, 44, 56, 40, 50, 46][r]}") for r in range(6))
             + traco("M64 50C100 50 100 14 64 14") + traco("M64 50C112 50 112 104 64 104") + traco("M64 50C90 50 90 68 64 68")
             + '<circle cx="64" cy="50" r="4"/>')
numero = nt["lemas"]["synesis"]["codigo"].lstrip("G")
identificador = (f'<text class="w" x="60" y="54" text-anchor="middle" lang="grc">σύνεσις</text>' + traco("M10 68h100M60 68v14")
                 + f'<text class="n" x="60" y="106" text-anchor="middle">{numero}</text>')
arvore = (traco("M6 60h22M28 14v92M28 14h20M28 60h20M28 106h20M56 14h24M80 4v22M80 4h32M80 26h32M56 60h56M56 106h24M80 94v22M80 94h32M80 116h32")
          + "".join(f'<circle cx="52" cy="{y}" r="4"/>' for y in (14, 60, 106)))
cadeia = "".join(f'<rect pathLength="1" x="{x}" y="{y}" width="32" height="16" rx="8" transform="rotate({a} {x + 16} {y + 8})"/>'
                 for x, y, a in ((0, 84, -40), (21, 66, -40), (43, 51, -18), (66, 50, 18), (87, 63, 42)))
LINHA = [
    ("c. 240", "Hexapla", "Orígenes põe seis versões do Antigo Testamento lado a lado.", "Colunas", colunas),
    ("século IV", "Cânones de Eusébio", "Dez tabelas ligam as passagens paralelas dos Evangelhos.", "Tabelas", tabelas),
    ("c. 1239", "Concordância de Saint-Jacques", "Frades dominicanos indexam as palavras da Vulgata.", "Índice", indice),
    ("1551", "Versículos de Estienne", "O Novo Testamento grego é impresso com versículos numerados.", "Endereço", endereco),
    ("c. 1830", "Treasury of Scripture Knowledge", f"Samuel Bagster reúne {num(tk['references'])} referências cruzadas, de versículo a versículo.", "Remissão", remissoes),
    ("1890", "Strong", "As palavras hebraicas e gregas recebem um número.", "Identificador", identificador),
    ("1896", "Nave", "Um capelão divide a Bíblia em assuntos e subtópicos.", "Árvore", arvore),
    ("1934", "Thompson", "Cada tema vira um caminho de versículo em versículo.", "Cadeia", cadeia),
]
linha = "".join(f'<li style="--i:{k}"><svg viewBox="0 0 120 120" aria-hidden="true">{g}</svg><p class="ano">{a}</p><h2>{n}</h2><p class="o">{o}</p><p class="forma">{f}</p></li>'
                for k, (a, n, o, f, g) in enumerate(LINHA))

# ---------------------------------------------------------------- sistemática: a Sabedoria em Nave
sab = next(i for i, e in enumerate(nv["entries"]) if e["id"] == "WISDOM")
topicos = {}
for r in read(NV / "data" / "entries" / f"{sab}.json")["rows"]:
    if r[0]:
        topicos[r[2]] = topicos.get(r[2], 0) + 1
MOSTRA = {"Of Joseph": "De José", "Of Solomon": "De Salomão", "SPIRITUAL": "Espiritual", "SPIRITUAL, FROM GOD": "Espiritual, dada por Deus",
          "PRAYER FOR SPIRITUAL": "Oração pela espiritual", "WORLDLY": "Mundana"}
galhos = [(MOSTRA[t], n) for t, n in topicos.items() if t in MOSTRA]
assert len(galhos) == len(MOSTRA)
galhos.append((f"e mais {len(topicos) - len(galhos)} tópicos", None))
ys = [34 + 47 * j for j in range(len(galhos))]
meio = (ys[0] + ys[-1]) / 2
fig_ordem = (f'<svg class="fig" viewBox="0 0 520 350" role="img" aria-label="Árvore do assunto Sabedoria em Nave, com os seus tópicos."><path class="fio" d="M150 {meio}h38M188 {ys[0]}V{ys[-1]}"/>'
             + "".join(f'<path class="fio" d="M188 {y}h30"/><text class="{"name" if n else "resto"}" x="228" y="{y + 6}">{t}</text>' + (f'<text class="n" x="512" y="{y + 6}" text-anchor="end">{n}</text>' if n else "")
                       for (t, n), y in zip(galhos, ys))
             + f'<rect class="raiz" x="4" y="{meio - 27}" width="146" height="54"/><text class="name claro" x="77" y="{meio + 6}" text-anchor="middle">Sabedoria</text></svg>')

# ---------------------------------------------------------------- sistêmica: o entender no Synesis NT
# nó: (lemas, rótulo, x, y); ligação: (de, relações, para, rótulo, x e y do rótulo, âncora)
NOS = {"E": ({"syniemi"}, "entender", 260, 176), "ouvir": ({"akouo"}, "ouvir", 84, 60), "ver": ({"blepo", "horao"}, "ver", 84, 176), "palavra": ({"logos", "rhema"}, "palavra", 260, 32),
       "coracao": ({"kardia"}, "coração", 84, 312), "duro": ({"poroo"}, "endurecer", 290, 312), "volta": ({"epistrepho"}, "converter-se", 436, 176), "cura": ({"iaomai"}, "ser curado", 436, 312)}
LIGA = [("E", "ASSOCIA_SE_A", "ouvir", "anda com", 186, 104, "start"), ("E", "ASSOCIA_SE_A", "ver", "anda com", 160, 166, "middle"), ("E", "APREENDE", "palavra", "apreende", 270, 104, "start"),
        ("E", "RESIDE_EM", "coracao", "reside em", 160, 236, "end"), ("E", "IMPEDIDO_POR", "duro", "impedido por", 288, 256, "start"), ("duro", "RESIDE_EM", "coracao", "reside em", 186, 303, "middle"),
        ("E", "RESULTA_EM", "volta", "leva a", 347, 166, "middle"), ("volta", "RESULTA_EM", "cura", "leva a", 446, 250, "start")]


def borda(a, b, w, h):
    """Ponto em que a linha de a para b sai da caixa w x h centrada em a."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    f = min(w / abs(dx) if dx else 9, h / abs(dy) if dy else 9)
    return a[0] + dx * f, a[1] + dy * f


def caixa(no):
    return (62, 30) if no == "E" else (len(NOS[no][1]) * 5 + 11, 17)


linhas = []
for de, rel, para, rot, lx, ly, anc in LIGA:
    achadas = [h for h in nt["hops"] if h["de"] in NOS[de][0] and h["para"] in NOS[para][0] and h["rel"] == rel]
    assert achadas, f"relação sem dado: {de} {rel} {para}"
    negada = all(h["polaridade"] == "negada" for h in achadas)
    a, z = NOS[de][2:], NOS[para][2:]
    (x1, y1), (x2, y2) = borda(a, z, *caixa(de)), borda(z, a, *caixa(para))
    linhas.append(f'<path class="fio{" negada" if negada else ""}" d="M{x1:.0f} {y1:.0f}L{x2:.0f} {y2:.0f}" marker-end="url(#t3)"/><text class="lig" x="{lx}" y="{ly}" text-anchor="{anc}">{rot}</text>')
fig_rede = (f'<svg class="fig" viewBox="0 0 520 350" role="img" aria-label="Rede do verbo entender: anda com ouvir e ver, apreende a palavra, reside no coração, é impedido pelo endurecer e leva a converter-se e a ser curado.">{ponta("t3")}{"".join(linhas)}'
            + "".join(f'<text class="name" x="{x}" y="{y + 6}" text-anchor="middle">{r}</text>' for n, (_, r, x, y) in NOS.items() if n != "E")
            + '<rect class="raiz" x="198" y="146" width="124" height="60"/><text class="name claro" x="260" y="172" text-anchor="middle">entender</text><text class="gr claro" x="260" y="195" text-anchor="middle" lang="grc">συνίημι</text></svg>')

# ---------------------------------------------------------------- a tese de Davi Brescia (UFMG, 2026), p. 119 e quadro 21
TESE = "https://repositorio.ufmg.br/items/d48a4ffc-0a9d-467d-81f9-4bfa8a65cc65"
GESTORES, ENTREVISTAS, CITACOES, CONCEITOS, DIMENSOES = 50, 61, 30157, 291, 17


def pontos(n, colunas):
    """Um quadradinho de 1 px por unidade, a cada 2 px: todas as figuras na mesma escala."""
    cheias, resto = divmod(n, colunas)
    w, h = colunas * 2, (cheias + bool(resto)) * 2
    id_ = f"p{n}"
    return (f'<svg class="pontos" width="{w}" height="{h}" viewBox="0 0 {w} {h}" aria-hidden="true"><defs><pattern id="{id_}" width="2" height="2" patternUnits="userSpaceOnUse">'
            f'<rect width="1" height="1"/></pattern></defs><rect width="{w}" height="{cheias * 2}" fill="url(#{id_})"/>'
            + (f'<rect y="{cheias * 2}" width="{resto * 2}" height="2" fill="url(#{id_})"/>' if resto else "") + "</svg>")


def passo(cls, n, nome, colunas):
    return f'<li class="{cls}"><b>{num(n)}</b><span>{nome}</span>{pontos(n, colunas)}</li>'


escala = (passo("a", GESTORES, "gestores", 10) + passo("b", ENTREVISTAS, "entrevistas", 10) + passo("c", CITACOES, "citações", 170)
          + passo("d", CONCEITOS, "conceitos", 20) + passo("e", DIMENSOES, "dimensões", 6))

# ---------------------------------------------------------------- Treasury of Scripture Knowledge
tk_ref, tk_v = tk["references"], tk["verses"]

# ---------------------------------------------------------------- números e página
versiculo = next(r["leitura"] for r in nt["recortes"] if r["id"] == "cl1_9")       # Almeida Original, como no painel
sc = sh["contagens"]
c, k, v = nt["contagens"], ct["counts"], nv["counts"]
compara = read(NV / "data" / "compare.json")
comum = round(100 * sum(x["both"] for x in compara) / sum(x["th"] for x in compara))
zacarias = next(e["senses"] for e in nv["entries"] if e["id"] == "ZECHARIAH_ZECHARIAS")
seta = '<svg class="seta" viewBox="0 0 24 12" aria-hidden="true"><path d="M0 6h22M17 1l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>'


def marca(a, b):
    return (f'<svg viewBox="323 236 377 377" aria-hidden="true"><path fill="{a}" d="M323 236H498V311H398V538H498V612H323Z"/>'
            f'<path fill="{a}" d="M525 236H700V612H525V538H625V311H525Z"/><rect x="458" y="371" width="108" height="108" fill="{b}"/></svg>')


def leitura(id_, cor, titulo, texto, fig, code, url, rotulo):
    return f'''<div class="leitura {cor}" id="{id_}" role="tabpanel" aria-labelledby="aba-{id_}">
        <div class="desenho">{fig}</div>
        <div class="escrita"><h3>{titulo}</h3><p>{texto}</p><pre tabindex="0" aria-label="Anotação em Synesis"><code>{code}</code></pre><a class="link" href="{url}">{rotulo}{seta}</a></div></div>'''


colecao_pt = (HERE / "colecao.html").read_text(encoding="utf-8")  # a mesma barra dos painéis
page = f'''<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Synesis para a pesquisa cristã</title>
<meta name="description" content="Cinco projetos mostram como a linguagem Synesis estrutura textos: três obras clássicas de referência bíblica em nova forma e duas pesquisas novas, a partir do grego e do hebraico.">
<link rel="icon" href="img/favicon.svg" type="image/svg+xml">
<link rel="preload" href="fonts/archivo-wdth-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="fonts.css">
<link rel="stylesheet" href="style.css">
<script defer src="app.js"></script>
</head>
<body>
<a class="pular" href="#conteudo">Ir para o conteúdo</a>
{colecao_pt}<header class="abertura">
  <nav class="topo" aria-label="Principal"><a class="marca" href="#">{marca("#f6f5f1", "#ef3b24")}<span>SYNESIS</span></a>
    <div><a href="#leituras">Um versículo</a><a href="#projetos">Projetos</a><a href="#formas">Ordem e relação</a><a href="#frentes">Pesquisa com pessoas</a></div></nav>
  <div class="tese">
    <h1>A igreja sempre criou ferramentas para ler melhor.</h1>
    <div><p>Colunas, tabelas, índices, cadeias: cada época deu uma forma nova ao texto. A Synesis continua essa história. É uma linguagem para estruturar textos, do grego do Novo Testamento à entrevista gravada ontem, com o caminho de volta à fonte sempre aberto.</p>
      <a class="botao" href="#projetos">Ver os cinco projetos{seta}</a></div>
  </div>
  <ol class="linha">{linha}
    <li class="hoje" style="--i:{len(LINHA)}">{marca("#0b0b0b", "#f6f5f1")}<p class="ano">hoje</p><h2>Synesis</h2><p class="o">O projeto declara a forma que a sua pergunta pede.</p><p class="forma">A sua forma</p></li></ol>
</header>
<main id="conteudo">
  <section class="leituras" id="leituras">
    <div class="versiculo"><h2>Um versículo, três perguntas</h2>
      <blockquote>{esc(versiculo)}<cite>Colossenses 1.9, Almeida Original. “Inteligência” traduz o grego <span lang="grc" class="grego">σύνεσις</span>, o entendimento.</cite></blockquote></div>
    <div class="abas" role="tablist" aria-label="Três perguntas ao mesmo versículo">
      <button role="tab" id="aba-arvore" aria-controls="arvore" aria-selected="true" type="button"><span>Nave, 1896</span>A que assunto ele pertence?</button>
      <button role="tab" id="aba-cadeia" aria-controls="cadeia" aria-selected="false" tabindex="-1" type="button"><span>Thompson, 1934</span>Para onde ele leva?</button>
      <button role="tab" id="aba-frase" aria-controls="frase" aria-selected="false" tabindex="-1" type="button"><span>Synesis NT, hoje</span>O que a frase diz?</button></div>
    <div class="paineis">
      {leitura("arvore", "nv", "O versículo está em quatro ramos", "Sob que assuntos esta passagem foi guardada? Nave dividiu a Bíblia em ramos, e aqui se pode percorrê‑los de volta.", fig_nv, code_nv, NV_URL + "#/verse/Col/1/9", "Ver em Nave’s Outline")}
      {leitura("cadeia", "ct", "O versículo é um elo", "Que passagem vem antes, e qual vem depois? Thompson respondeu com cadeias, e a posição de cada elo foi preservada.", fig_ct, code_ct, CT_URL + "#/chain/WISDOM-FOLLY/34", "Ver em Chain Topics")}
      {leitura("frase", "nt", "A gramática vira um mapa", "Cada relação nasce de uma construção do grego, e a evidência fica escrita ao lado. A linha pontilhada marca o que o texto deixa implícito.", fig_nt, code_nt, NT_URL + "#/passagens/cl1_9", "Ver no Synesis NT")}
    </div>
    <p class="nota">O texto é o mesmo. Mudam a pergunta e os campos que cada projeto declarou. As anotações são recortes reais.</p>
  </section>

  <section class="projetos" id="projetos">
    <h2>Três clássicos em nova forma e duas pesquisas novas</h2>
    <div class="dupla">
      <article class="projeto nv"><a class="tela" href="{NV_URL}" tabindex="-1" aria-hidden="true"><img loading="lazy" src="img/n-entry.webp" width="1440" height="990" alt=""></a>
        <h3>Nave’s Outline</h3><p class="sub">A Bíblia Temática de Orville J. Nave, 1896</p>
        <p>{num(v["entries"])} assuntos e {num(v["refs"])} referências, com a árvore original preservada. Entra-se pelo assunto, pelo versículo ou pelo nome: só de Zacarias, Nave distingue {zacarias} sentidos.</p>
        <a class="botao" href="{NV_URL}">Abrir Nave’s Outline{seta}</a><p class="lingua">Em inglês, com a King James. Categorias propostas com IA, em revisão.</p>{synline("Nave_Topical_Concordance", "annotations", "nave.synt", v["lines"], "itens compilados")}</article>
      <article class="projeto ct"><a class="tela" href="{CT_URL}" tabindex="-1" aria-hidden="true"><img loading="lazy" src="img/t-home.webp" width="1440" height="990" alt=""></a>
        <h3>Chain Topics</h3><p class="sub">As cadeias temáticas de Frank C. Thompson, 1934</p>
        <p>{num(k["topics"])} cadeias e {num(k["refs"])} referências que, no papel, se seguem uma a uma. Agora se vê a cadeia inteira sobre os 66 livros e o caminho que liga um tema a outro.</p>
        <a class="botao" href="{CT_URL}">Abrir Chain Topics{seta}</a><p class="lingua">Em inglês, com a King James. Categorias propostas com IA, em revisão.</p>{synline("Thompson_Chain_Reference", "annotations", "thompson_bible.synt", k["refs"], "itens compilados")}</article></div>
    <div class="achado"><p class="porcento">{comum}%</p><p><b>Estruturadas, as duas obras passam a conversar.</b> Thompson e Nave têm {num(len(compara))} temas com o mesmo nome. Sob esses nomes, só {comum}% dos versículos escolhidos por Thompson estão também em Nave.</p><a class="link" href="{NV_URL}#/compare">Ver a comparação{seta}</a></div>
    <article class="projeto grande nt">
      <a class="tela" href="{NT_URL}" tabindex="-1" aria-hidden="true"><img loading="lazy" src="img/nt-mapa.webp" width="1440" height="990" alt=""></a>
      <div><h3>Synesis NT</h3><p class="sub">O entendimento no Novo Testamento, a partir do grego</p>
        <p>Quem concede o entendimento? O que o impede? O que se segue a ele? O projeto examinou as {c["ocorrencias"]} ocorrências da família <span lang="grc" class="grego">σύνεσις</span> e leu na gramática {c["relacoes"]} relações com outras palavras do texto.</p>
        <a class="botao" href="{NT_URL}">Abrir o Synesis NT{seta}</a><p class="lingua">Em português, com o texto grego</p>{synline("Synesis", "anotacoes", "synesis_nt.synt", c["itens"], "itens compilados")}</div></article>
    <div class="vozes"><h3>No Synesis NT, três vozes sem confusão</h3>
      <dl>
        <div><dt>O texto</dt><dd>O grego e o português aparecem lado a lado, e cada relação abre o trecho que a sustenta.</dd></div>
        <div><dt>A IA</dt><dd>Propôs as anotações sob as regras escritas no projeto. O que o texto deixa implícito vem marcado.</dd></div>
        <div><dt>O pesquisador</dt><dd>Definiu as regras e responde pela interpretação. São {c["revisoes"]} correções registradas, com o motivo de cada uma.</dd></div></dl>
      <p class="limite">A ferramenta confere se as regras foram cumpridas. Pela fidelidade da interpretação respondem pessoas.</p></div>
    <article class="projeto grande sh">
      <div><h3>Shalom</h3><p class="sub">A paz no Antigo Testamento, a partir do hebraico</p>
        <p>Alguém se despede, um exército se rende, um boi perdido é pago, um pai pergunta pelo filho: em hebraico, tudo isso se diz com <span lang="he" dir="rtl" class="hebraico">שָׁלוֹם</span> e as palavras da mesma raiz. O projeto percorreu as {sc["ocorrencias"]} ocorrências e as reuniu em {len(sh["contextos"])} contextos, cada um com os seus versículos.</p>
        <a class="botao" href="{SH_URL}">Abrir Shalom{seta}</a><p class="lingua">Em português, com a King James, o hebraico e a transliteração. Anotação feita com IA, ainda em revisão.</p>{synline("Shalom", "anotacoes", "shalom_at.synt", sc["itens"], "itens compilados")}</div>
      <a class="tela" href="{SH_URL}" tabindex="-1" aria-hidden="true"><img loading="lazy" src="img/sh-contextos.webp" width="1440" height="990" alt=""></a></article>
    <article class="projeto grande tk">
      <div><h3>The Treasury of Scripture Knowledge</h3><p class="sub">A obra de Samuel Bagster (c. 1830), inteira, com as referências desenhadas sobre o cânon</p>
        <p>São {num(tk_v)} versículos da Bíblia King James e as {num(tk_ref)} referências que os compiladores de Bagster puseram ao lado deles. Cada referência é uma linha. No gráfico do cânon veem-se os feixes que ligam os livros; em cada versículo, uma rosa-dos-ventos traça uma linha até cada lugar a que a sua entrada remete, com o texto desse lugar ao lado.</p>
        <a class="botao" href="{TK_URL}">Abrir o Treasury{seta}</a><p class="lingua">Em inglês, com a King James. As referências são as de Bagster, sem interpretação acrescentada.</p>{synline("TSK_Treasury", "annotations", "tsk.synt", tk.get("items", tk["references"]), "itens compilados")}</div>
      <a class="tela" href="{TK_URL}" tabindex="-1" aria-hidden="true"><img loading="lazy" src="img/tsk-carta.webp" width="1440" height="990" alt=""></a></article>
  </section>

  <section class="formas" id="formas">
    <div class="formas-topo"><h2>Ordenar e relacionar</h2>
      <p class="intro">O conhecimento pode ser organizado de duas maneiras, e a Synesis representa as duas. Quem estuda teologia conhece a diferença: uma coisa é pôr as doutrinas em ordem, outra é ver como uma depende da outra.</p></div>
    <div class="par">
      <article class="ordem"><h3>Sistemática</h3><p class="sub">Cada coisa no seu lugar</p>
        {fig_ordem}
        <p>Conceitos em classes e subclasses, como em taxonomias, tesauros e vocabulários SKOS. Responde à pergunta: <em>onde isto se encaixa?</em></p>
        <p class="fonte">O assunto Sabedoria em Nave: {len(topicos)} tópicos e {num(sum(topicos.values()))} referências.</p></article>
      <article class="rede"><h3>Sistêmica</h3><p class="sub">Cada coisa pelas suas relações</p>
        {fig_rede}
        <p>Conceitos em rede, em que um concede, impede ou leva a outro. Responde à pergunta: <em>de que isto depende, e a que conduz?</em></p>
        <p class="fonte">O verbo entender no piloto Synesis NT. Tracejado: relação que só aparece negada no texto, como em “para que não entendam”.</p></article></div>
    <p class="lema">Thompson fica entre as duas: classifica por temas e deixa {num(k["see"])} remissões de um tema a outro. Um mesmo projeto pode reunir ordem e relação.</p>
  </section>

  <section class="frentes" id="frentes">
    <h2>A mesma linguagem, para entender pessoas</h2>
    <p class="intro">Visões de mundo, valores e modos de viver também estão em textos: entrevistas, testemunhos, respostas abertas. Com outras regras, a Synesis ajuda a mapeá-los.</p>
    <article class="tese-caso">
      <div><h3>Um exemplo: a fé na gestão de empresas</h3>
        <p>Em <cite>Administrar pela graça</cite>, tese de doutorado em Administração na UFMG (2026), o Dr. Davi Brescia pergunta se e como a experiência da graça chega à gestão e à responsabilidade social das empresas. Ele entrevistou gestores e proprietários cristãos.</p>
        <h4>Como a Synesis ajudou</h4>
        <ul><li>A IA codificou as entrevistas, e o pesquisador auditou o resultado.</li>
          <li>A linguagem manteve os conceitos consistentes em toda a base.</li>
          <li>A base foi ligada a um grafo, consultado em linguagem natural.</li></ul>
        <a class="botao" href="{TESE}">Ler a tese no repositório da UFMG{seta}</a></div>
      <figure class="escala"><ol>{escala}</ol><figcaption>Cada ponto é uma unidade, na mesma escala. Passe o cursor ou o dedo pelas citações: a rede que aparece ilustra como um grafo as liga.</figcaption></figure></article>
    <h3 class="saidas-t">Outras perguntas, a mesma linguagem</h3>
    <ul class="perguntas">
      <li><b>Bíblia e teologia</b><span>Como autores, confissões e traduções tratam uma mesma doutrina?</span></li>
      <li><b>Sociologia</b><span>Como as comunidades de fé formam redes de apoio?</span></li>
      <li><b>Antropologia</b><span>Que sentido as pessoas dão a ritos, símbolos e testemunhos?</span></li>
      <li><b>Mercado</b><span>O que pesa quando cristãos compram, doam ou escolhem?</span></li>
      <li><b>Gestão e liderança</b><span>Como a fé orienta decisões dentro de uma organização?</span></li></ul>
    <p class="lema">Muda a pergunta. A exigência é a mesma: toda conclusão volta ao texto.</p>
    <h3 class="saidas-t">O que se recebe no fim</h3>
    <div class="saidas">
      <figure><img loading="lazy" src="img/grafo.webp" alt="Mapa de relações do Synesis NT, com desenhos e setas entre palavras gregas"><figcaption><b>Grafos</b> mostram como os conceitos se ligam.</figcaption></figure>
      <figure><img loading="lazy" src="img/painel.webp" alt="Matriz de temas por parte da Bíblia em Chain Topics"><figcaption><b>Painéis</b> deixam qualquer líder explorar os dados por conta própria.</figcaption></figure>
      <figure><img loading="lazy" src="img/qualitativa.webp" alt="Lista de proposições do Synesis NT com as passagens que as sustentam"><figcaption><b>Pesquisas qualitativas</b> reúnem cada afirmação e os trechos que a sustentam.</figcaption></figure></div>
    <p class="nota">As três telas são dos projetos bíblicos desta página. Pesquisas com pessoas pedem consentimento e anonimização: convicção religiosa é dado pessoal sensível na LGPD.</p>
  </section>
</main>
<footer class="fecho">
  <h2>Que texto a sua comunidade precisa ler melhor?</h2>
  <div class="acoes"><a class="botao" href="{OFICIAL}">Conhecer a linguagem Synesis{seta}</a><a class="botao vazado" href="#projetos">Voltar aos projetos{seta}</a></div>
  <div class="rodape">
    <p>Christian De Britto. Chain Topics, Nave’s Outline e o Treasury of Scripture Knowledge são estudos independentes de textos em domínio público, sem vínculo com as editoras das obras impressas.</p>
    <details><summary>Fontes das datas históricas</summary><ul>
      <li>Hexapla: <a href="https://septuaginta.uni-goettingen.de/blog/the-hexapla-of-psalms">Universidade de Göttingen</a></li>
      <li>Cânones de Eusébio: <a href="https://academic.oup.com/book/34983">Oxford University Press</a></li>
      <li>Concordância de Saint-Jacques: <a href="https://historyofinformation.com/detail.php?entryid=2310">History of Information, com citação de Rouse e Rouse</a></li>
      <li>Versículos de 1551: <a href="https://pitts.emory.edu/?p=6027">Pitts Theology Library, Emory</a></li>
      <li>Treasury of Scripture Knowledge: <a href="https://scriptoriumdaily.com/what-was-the-treasury-of-scripture-knowledge/">Scriptorium Daily, sobre a edição de Samuel Bagster</a>; texto digital do <a href="https://crosswire.org/sword/modules/ModInfo.jsp?modName=TSK">módulo da CrossWire</a></li>
      <li>Strong: <a href="https://archive.org/details/exhaustiveconcor1890stro">edição de 1890, Internet Archive</a></li>
      <li>Nave: <a href="https://en.wikipedia.org/wiki/Nave%27s_Topical_Bible">Wikipedia, em inglês</a></li>
      <li>Thompson: <a href="https://crosswire.org/sword/modules/ModInfo.jsp?modName=TCR">CrossWire, edição de 1934</a></li></ul></details>
  </div>
</footer>
</body>
</html>
'''
(HERE / "web" / "index.html").write_text(page, encoding="utf-8", newline="\n")
print("bytes", len(page), "| em comum", comum, "| nomes", len(compara), "| Zacarias", zacarias, "| revisões", c["revisoes"])
