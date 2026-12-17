"""Corpus aristotélico do projeto synesis_ar: download, índice e ocorrências.

Uso:
    python ferramentas/corpus.py baixar        # análises de todas as obras + livros com ocorrência
    python ferramentas/corpus.py ocorrencias   # lista as ocorrências e confere com o site

Fonte: The Aristotle Reader (John H. Boyer), https://aristotle.johnhboyer.com/.
Os dados vêm do mesmo servidor que o leitor usa (aristotle-data.johnhboyer.com):

    <obra>/analyses.json    forma (beta code) -> análises Morpheus (lema, parse)
    <obra>/book-NN.json     grego por coluna e linha de Bekker; inglês da
                            tradução padrão com âncoras de Bekker
    lemmata.json            lema -> slug, forma de citação, contagem

A identificação é morfológica: uma palavra é ocorrência quando alguma análise
da forma aponta para um dos quatro lemas. Formas com análise ambígua (ex.:
συνιέναι, de συνίημι ou de σύνειμι) são listadas para decisão do pesquisador
em DECISOES. A contagem final é conferida com as páginas de lema do site.

Tudo fica em .cache_textos/ (fora do git); cada arquivo é baixado uma vez.
"""

from __future__ import annotations

import html
import json
import re
import sys
import time
import unicodedata
import urllib.request
from pathlib import Path

PROJETO = Path(__file__).resolve().parent.parent
CACHE = PROJETO / ".cache_textos"
SITE = "https://aristotle.johnhboyer.com"
DADOS = "https://aristotle-data.johnhboyer.com"
AGENTE = "synesis-research-client/1.0"

# Lema Morpheus (beta code) -> lema do projeto
FAMILIA = {
    "su/nesis": "synesis",
    "suni/hmi": "syniemi",
    "suneto/s": "synetos",
    "a)su/netos": "asynetos",
}

# Formas ambíguas decididas pela leitura em contexto: (obra, bekker, forma) -> lema ou None.
# None exclui a palavra: a leitura correta é σύνειμι (εἰμί, "estar com, conviver")
# ou σύνειμι (εἶμι, "ir junto, reunir-se, contrair-se"), não a família synesis.
# A justificativa de cada uma está em revisoes.md.
DECISOES: dict[tuple[str, str, str], str | None] = {
    ("APo", "71a13", "ξυνιέναι"): "syniemi",    # τί τὸ λεγόμενόν ἐστι, ξυνιέναι δεῖ
    ("APo", "71b32", "ξυνιέναι"): "syniemi",    # τῷ ξυνιέναι ... τῷ εἰδέναι ὅτι ἔστιν
    ("APr", "68b4", "συνεῖναι"): None,           # ἔρως ... τοῦ συνεῖναι: convívio
    ("APr", "68b5", "συνεῖναι"): None,           # idem
    ("AthPol", "32a2", "συνέσει"): "synesis",   # συνέσει καὶ γνώμῃ δοκούντων διαφέρειν
    ("DA", "432a8", "ξυνείη"): "syniemi",       # οὐθὲν ἂν μάθοι οὐδὲ ξυνείη
    ("EE", "1244b7", "συνεῖναι"): None,          # αὐτὸς αὑτῷ ἱκανὸς συνεῖναι: convívio
    ("EN", "1137a11", "συνιέναι"): "syniemi",   # περὶ ὧν οἱ νόμοι λέγουσιν οὐ χαλεπὸν συνιέναι
    ("EN", "1143a13", "συνιέναι"): "syniemi",   # τὸ μανθάνειν λέγεται συνιέναι
    ("EN", "1143a18", "συνιέναι"): "syniemi",   # λέγομεν γὰρ τὸ μανθάνειν συνιέναι
    ("EN", "1179b27", "συνείη"): "syniemi",     # οὐδ' αὖ συνείη ὁ κατὰ πάθος ζῶν
    ("HA", "630b19", "ξυνίησιν"): "syniemi",    # παιδεύεται καὶ ξυνίησιν (o elefante)
    ("HA", "630b21", "συνέσει"): "synesis",     # τῇ συνέσει τῇ ἄλλῃ ὑπερβάλλον
    ("Meta", "985a27", "συνίωσιν"): None,        # ὑπὸ τῆς φιλίας συνίωσιν εἰς τὸ ἕν: reunir-se
    ("Meta", "1062a12", "συνιέναι"): "syniemi", # δεῖ τι συνιέναι αὑτῶν
    ("Mete", "342a19", "συνιέναι"): None,        # συνιέναι καὶ ψύχεσθαι; συνιοῦσα na mesma frase
    ("Mete", "370a4", "συνίῃ"): None,            # συνίῃ καὶ ψύχηται τὸ ὕδωρ: contrair-se
    ("Mete", "386a30", "συνιέναι"): None,        # πιεστὰ ... εἰς αὑτὰ συνιέναι: contrair-se
    ("Mete", "386b3", "συνιέναι"): None,         # idem
    ("Mete", "386b7", "συνιέναι"): None,         # idem
    ("Mete", "386b8", "συνιέναι"): None,         # idem
    ("Mete", "387a14", "συνιέναι"): None,        # ἐκτείνεσθαι καὶ συνιέναι
    ("Mirab", "830b15", "συνῇ"): None,           # μεθ' ὧν ἂν οὗτος συνῇ: conviver
    ("PA", "689a30", "συνιέναι"): None,          # συνιέναι ... καὶ ἔκτασιν ἔχειν
    ("Phys", "216b24", "συνιέναι"): None,        # συνιέναι καὶ πιλεῖσθαι
    ("Pol", "1262a33", "συνεῖναι"): None,        # τὸ συνεῖναι ... τῶν ἐρώντων: convívio
    ("Pol", "1298a17", "συνιέναι"): None,        # reunir-se em assembleia (συνιοῦσαι antes)
    ("Pol", "1298a20", "συνιέναι"): None,        # idem
    ("Prob", "902a13", "ξυνίησι"): "syniemi",   # ξυνίησι κατὰ τὴν ἀκοήν
    ("Prob", "902a15", "ξυνίησι"): "syniemi",   # τὰ μὲν ξυνίησι πρότερον
    ("Prob", "905b17", "συνιέναι"): None,        # δυνάμενον εἰς αὑτὸ συνιέναι: contrair-se
    ("Prob", "947a35", "συνιέναι"): None,        # τὸν ἀέρα συνιέναι πρὸς τὴν γῆν
    ("Rhet", "1400a26", "συνεῖναι"): None,       # ἐδόκει συνεῖναι τῷ μειρακίῳ: convívio
    ("RhetAl", "1428a23", "συνιέναι"): "syniemi",  # αὐτήν τε συνιέναι, ποία τίς ἐστι
    ("SE", "165b33", "ξυνιέναι"): "syniemi",    # τό τε ξυνιέναι χρώμενον τῇ ἐπιστήμῃ
    ("Top", "160a22", "συνιέναι"): "syniemi",   # τὸ φάναι μὴ συνιέναι
}

# Obras fora de Aristóteles que o leitor também traz.
NAO_ARISTOTELES = {"Isa"}


# ---------------------------------------------------------------------------
# Download com cache
# ---------------------------------------------------------------------------

def _baixar(url: str, destino: Path) -> Path:
    if destino.exists():
        return destino
    destino.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": AGENTE})
    with urllib.request.urlopen(req, timeout=60) as r:
        dados = r.read()
    destino.write_bytes(dados)
    time.sleep(0.5)
    return destino


def _json(url: str, destino: Path):
    return json.loads(_baixar(url, destino).read_text(encoding="utf-8"))


def obras_e_livros() -> dict[str, list[int]]:
    """Obras e livros a partir do sitemap do leitor."""
    xml = _baixar(f"{SITE}/sitemap-0.xml", CACHE / "sitemap-0.xml").read_text(encoding="utf-8")
    livros: dict[str, set[int]] = {}
    for obra, num in re.findall(r"<loc>https://[^/]+/([^/<]+)/book/(\d+)/?</loc>", xml):
        livros.setdefault(obra, set()).add(int(num))
    return {o: sorted(n) for o, n in sorted(livros.items()) if o not in NAO_ARISTOTELES}


def analises(obra: str) -> dict:
    return _json(f"{DADOS}/{obra}/analyses.json", CACHE / obra / "analyses.json")


def livro(obra: str, num: int) -> dict:
    return _json(f"{DADOS}/{obra}/book-{num:02d}.json", CACHE / obra / f"book-{num:02d}.json")


def lemmata() -> dict:
    return _json(f"{DADOS}/lemmata.json", CACHE / "lemmata.json")


def metadados(obra: str, num: int) -> dict:
    """Título, tradutor e edição grega, do JSON-LD da página do livro."""
    destino = CACHE / obra / f"book-{num:02d}.meta.json"
    if destino.exists():
        return json.loads(destino.read_text(encoding="utf-8"))
    req = urllib.request.Request(f"{SITE}/{obra}/book/{num}/", headers={"User-Agent": AGENTE})
    with urllib.request.urlopen(req, timeout=60) as r:
        pagina = r.read().decode("utf-8")
    time.sleep(0.5)
    meta = {"obra": obra, "livro": num, "titulo": "", "titulo_gr": "", "tradutor": "", "edicao_gr": ""}
    for bloco in re.findall(r'<script type="application/ld\+json">(.*?)</script>', pagina, re.S):
        try:
            d = json.loads(bloco)
        except json.JSONDecodeError:
            continue
        if d.get("@type") != "Book":
            continue
        meta["titulo"] = d.get("name", "")
        meta["titulo_gr"] = d.get("alternateName", "")
        meta["tradutor"] = (d.get("translator") or {}).get("name", "")
        m = re.search(r"original Greek \((.*?)\) side by side", d.get("description", ""))
        meta["edicao_gr"] = m.group(1) if m else ""
    # Rótulos dos capítulos da tradução padrão
    m = re.search(r'component-url="/_astro/Reader[^"]*"[^>]*?props="([^"]*)"', pagina)
    meta["capitulos"] = {}
    if m:
        props = json.loads(html.unescape(m.group(1)))
        titulos = _devalue(props.get("chapterTitles", [0, {}]))
        meta["capitulos"] = (titulos.get(obra) or {}).get(str(num), {})
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    return meta


def _devalue(v):
    """Desfaz a serialização [tipo, valor] das props do Astro."""
    if isinstance(v, list) and len(v) == 2 and isinstance(v[0], int):
        tipo, x = v
        if tipo == 1:
            return [_devalue(i) for i in x]
        return _devalue(x) if isinstance(x, (dict, list)) else x
    if isinstance(v, dict):
        return {k: _devalue(w) for k, w in v.items()}
    return v


# ---------------------------------------------------------------------------
# Ocorrências
# ---------------------------------------------------------------------------

def sem_acento(s: str) -> str:
    s = unicodedata.normalize("NFD", s)
    return unicodedata.normalize("NFC", "".join(c for c in s if not unicodedata.combining(c))).lower()


def bekker(coluna: str, linha: int) -> str:
    return f"{coluna}{linha}"


def ocorrencias_da_obra(obra: str, livros: list[int]) -> list[dict]:
    an = analises(obra)
    alvo = {f for f, lista in an.items() if any(a["lemma"] in FAMILIA for a in lista)}
    if not alvo:
        return []
    achadas = []
    for num in livros:
        b = livro(obra, num)
        for seg in b["segments"]:
            for ln in seg["greek"]:
                for i, tk in enumerate(ln.get("tokens", [])):
                    if tk["k"] not in alvo:
                        continue
                    lista = an[tk["k"]]
                    lemas = sorted({FAMILIA.get(a["lemma"], a["lemma"]) for a in lista})
                    da_familia = sorted({FAMILIA[a["lemma"]] for a in lista if a["lemma"] in FAMILIA})
                    parse = "; ".join(sorted({a["parse"] for a in lista if a["lemma"] in FAMILIA}))
                    ref = bekker(seg["column"], ln["n"])
                    chave = (obra, ref, tk["t"])
                    ambigua = len(lemas) > 1
                    decidida = False
                    if chave in DECISOES:
                        decidido = DECISOES[chave]
                        if decidido is None:
                            continue
                        da_familia, ambigua, decidida = [decidido], False, True
                    achadas.append({
                        "obra": obra, "livro": num, "coluna": seg["column"], "linha": ln["n"],
                        "token": i, "bekker": ref, "forma_gr": tk["t"], "beta": tk["k"],
                        "lema": da_familia[0], "morfologia": parse,
                        "ambigua": ambigua, "decidida": decidida, "leituras": lemas,
                    })
    return achadas


def todas_ocorrencias() -> list[dict]:
    resultado = []
    for obra, livros in obras_e_livros().items():
        resultado.extend(ocorrencias_da_obra(obra, livros))
    return resultado


def contagens_do_site() -> dict[str, dict[str, int]]:
    """Contagem por obra em cada página de lema (/lemma/<slug>/)."""
    resultado = {}
    for lema in FAMILIA.values():
        pagina = _baixar(f"{SITE}/lemma/{lema}/", CACHE / "lemas" / f"{lema}.html").read_text(encoding="utf-8")
        resultado[lema] = {
            w: int(n)
            for w, n in re.findall(r'[?&](?:amp;)?w=([A-Za-z]+)"><span>[^<]*</span><b>(\d+)</b>', pagina)
        }
    return resultado


# ---------------------------------------------------------------------------

def baixar() -> None:
    obras = obras_e_livros()
    print(f"{len(obras)} obras no sitemap")
    lemmata()
    com_ocorrencia = 0
    for obra, livros in obras.items():
        an = analises(obra)
        if not any(a["lemma"] in FAMILIA for lista in an.values() for a in lista):
            continue
        com_ocorrencia += 1
        for num in livros:
            livro(obra, num)
        print(f"  {obra}: {len(livros)} livro(s)")
    print(f"{com_ocorrencia} obras com a família synesis")
    contagens_do_site()


def listar() -> int:
    occ = todas_ocorrencias()
    for o in occ:
        marca = "  AMBÍGUA " + "/".join(o["leituras"]) if o["ambigua"] else ""
        marca += "  (decidida)" if o["decidida"] else ""
        print(f"{o['obra']:>6} {o['bekker']:>9}  {o['forma_gr']:<14} {o['lema']:<9} {o['morfologia']}{marca}")
    print()
    # O site conta só as formas de análise única; as decididas aqui ficam de fora da conferência.
    site = contagens_do_site()
    divergencias = 0
    for lema, por_obra in site.items():
        nossos: dict[str, int] = {}
        for o in occ:
            if o["lema"] == lema and not o["decidida"]:
                nossos[o["obra"]] = nossos.get(o["obra"], 0) + 1
        total_site, total_nosso = sum(por_obra.values()), sum(nossos.values())
        decididas = sum(1 for o in occ if o["lema"] == lema and o["decidida"])
        print(f"{lema}: site {total_site}, projeto {total_nosso} de análise única + {decididas} decididas")
        for obra in sorted(set(por_obra) | set(nossos)):
            if por_obra.get(obra, 0) != nossos.get(obra, 0):
                divergencias += 1
                print(f"   {obra}: site {por_obra.get(obra, 0)}, projeto {nossos.get(obra, 0)}")
    ambiguas = sum(o["ambigua"] for o in occ)
    print(f"\n{len(occ)} ocorrências; {ambiguas} ambíguas; {divergencias} divergência(s) por obra")
    return 1 if divergencias or ambiguas else 0


if __name__ == "__main__":
    comando = sys.argv[1] if len(sys.argv) > 1 else ""
    if comando == "baixar":
        baixar()
    elif comando == "ocorrencias":
        sys.exit(listar())
    else:
        print(__doc__)
        sys.exit(2)
