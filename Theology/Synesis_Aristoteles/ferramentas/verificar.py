"""Verifica as regras do synesis_ar que o compilador não cobre.

Uso:
    synesis compile synesis_ar.synp --json synesis_ar.json
    python ferramentas/verificar.py synesis_ar.json

Regras (as mesmas do synesis_nt; a regra 5 usa a morfologia em vez do Strong):
    1. Toda ocorrência dos recortes tem ao menos um ITEM.
    2. Todo ITEM corresponde a uma ocorrência (bekker + forma_gr) e copia o lema certo.
    3. Todo ITEM tem uma só cadeia, que liga duas palavras diferentes e passa
       pelo lema da ocorrência; nenhum pronome nem quantificador é nó.
    4. trecho_en e trecho_gr são cópia literal do recorte, e o grego contém a forma.
    5. Todo nó é o lema de uma palavra do recorte, ou a evidência começa com
       [implícito]. Os lemas do recorte vêm da análise morfológica (Morpheus) de
       cada palavra, transliterados pela regra do template.
"""

from __future__ import annotations

import json
import re
import sys
import tomllib
import unicodedata
from functools import lru_cache
from pathlib import Path

import corpus

PROJETO = Path(__file__).resolve().parent.parent
SEP = "[...]"
PRONOMES = {
    "autos", "ego", "sy", "hemeis", "hymeis", "houtos", "ekeinos", "hos", "hostis",
    "tis", "heautou", "allelon", "hode", "toioutos", "tosoutos",
}
QUANTIFICADORES = {"pas", "holos", "hapas", "pan"}
# Lema do Morpheus -> nó usado nos dois projetos (forma contraída ou lema do NT).
# proupolambano: o Morpheus grava προϋπολαμβάνω sem a diérese; pela regra do template é proy-.
EQUIVALENTES = {"noos": "nous", "eidon": "horao", "proupolambano": "proypolambano"}

_BETA = {
    "a": "a", "b": "b", "g": "g", "d": "d", "e": "e", "z": "z", "h": "e", "q": "th",
    "i": "i", "k": "k", "l": "l", "m": "m", "n": "n", "c": "x", "o": "o", "p": "p",
    "r": "r", "s": "s", "t": "t", "u": "y", "f": "ph", "x": "ch", "y": "ps", "w": "o",
}


def translitera(beta: str) -> str:
    """Lema em beta code -> transliteração do template (υ -> y, ου -> ou, espírito áspero -> h)."""
    b = re.sub(r"\d+$", "", beta.lower().replace("*", ""))
    aspero = "(" in b
    # Diérese (+ depois da letra) separa a vogal: προϋ- é pro-y-, não pro-u-.
    b = re.sub(r"u\+", "U", b)
    b = re.sub(r"[)(/\\=|+']", "", b)
    out = []
    i = 0
    while i < len(b):
        c = b[i]
        if c == "U":
            out.append("y")
        elif c == "u" and i > 0 and b[i - 1] in "aeoh":
            out.append("u")
        elif c == "g" and i + 1 < len(b) and b[i + 1] in "gkxc":
            out.append("n")
        else:
            out.append(_BETA.get(c, c))
        i += 1
    s = "".join(out)
    if aspero:
        s = "rh" + s[1:] if s.startswith("r") else "h" + s
    return s


@lru_cache(maxsize=None)
def _slugs() -> dict[str, str]:
    return {k: v["slug"] for k, v in corpus.lemmata().items()}


@lru_cache(maxsize=None)
def _analises(obra: str) -> dict:
    return corpus.analises(obra)


def lemas_do_texto(obra: str, texto_gr: str) -> set[str]:
    """Lemas transliterados de todas as palavras do texto grego (todas as análises)."""
    an = _analises(obra)
    por_forma: dict[str, list] = {}
    for forma_beta, lista in an.items():
        por_forma.setdefault(_sem_acento_beta(forma_beta), []).append(lista)
    lemas: set[str] = set()
    for palavra in re.findall(r"[\wͰ-Ͽἀ-῿]+", texto_gr):
        for lista in por_forma.get(_grego_para_chave(palavra), []):
            for a in lista:
                slug = _slugs().get(a["lemma"])
                lemas.add(re.sub(r"-\d+$", "", slug) if slug else translitera(a["lemma"]))
                lemas.add(translitera(a["lemma"]))
    lemas |= {EQUIVALENTES[x] for x in lemas if x in EQUIVALENTES}
    return lemas


def _sem_acento_beta(beta: str) -> str:
    return re.sub(r"[)(/\\=|+'*\d]", "", beta.lower())


_GR2BETA = dict(zip("αβγδεζηθικλμνξοπρσςτυφχψω", "abgdezhqiklmncoprsstufxyw"))


def _grego_para_chave(palavra: str) -> str:
    s = unicodedata.normalize("NFD", palavra.lower())
    s = "".join(c for c in s if not unicodedata.combining(c))
    return "".join(_GR2BETA.get(c, "") for c in s)


def _norm(t: str) -> str:
    # NFC une variantes canônicas (o ponto alto U+0387 vira U+00B7).
    return " ".join(unicodedata.normalize("NFC", t).split())


def conferir(trecho: str, texto: str, exigido: str | None = None) -> str | None:
    """Devolve o problema encontrado, ou None se o trecho é cópia literal."""
    if not trecho or trecho.startswith('"') or "->" in trecho:
        return "trecho vazio, entre aspas ou com ->"
    base = _norm(texto)
    for parte in trecho.split(SEP):
        parte = _norm(parte.strip(" .;,·"))
        if parte and parte not in base:
            return f"não é cópia literal: {parte[:60]!r}"
    if exigido and _norm(exigido) not in _norm(trecho):
        return f"não contém a forma {exigido}"
    return None


def _um(v):
    return v[0] if isinstance(v, list) else v


def main(caminho_json: str) -> int:
    dados = json.loads(Path(caminho_json).read_text(encoding="utf-8"))
    recortes = {}
    for arquivo in sorted((PROJETO / "recortes").glob("*.toml")):
        with arquivo.open("rb") as f:
            r = tomllib.load(f)
        recortes[r["recorte"]["id"]] = r

    ontologia = set((dados.get("ontology") or {}).keys())
    problemas: list[str] = []
    cobertas: set[tuple] = set()
    lemas_cache: dict[str, set[str]] = {}
    for item in dados.get("corpus", []):
        rid = item["source_ref"].lstrip("@")
        d = item["data"]
        arquivo = item["traceability"]["file"].replace("\\", "/").split("/")[-1]
        onde = f"{rid} ({arquivo}:{item['traceability']['line']})"
        r = recortes.get(rid)
        if r is None:
            problemas.append(f"{onde}: recorte inexistente")
            continue

        ocorr = {(o["bekker"], o["forma_gr"]): o for o in r.get("ocorrencias", [])}
        chave = (_um(d.get("bekker")), _um(d.get("forma_gr")))
        o = ocorr.get(chave)
        if o is None:
            problemas.append(f"{onde}: {chave} não é uma ocorrência do recorte")
        else:
            cobertas.add((rid, *chave))
            if _um(d.get("lema")) != o["lema"]:
                problemas.append(f"{onde}: lema {_um(d.get('lema'))} difere de {o['lema']}")

        for campo, lingua, exigido in (("trecho_en", "en", None), ("trecho_gr", "gr", chave[1])):
            erro = conferir(_um(d.get(campo)) or "", r["texto"][lingua], exigido)
            if erro:
                problemas.append(f"{onde}: {campo} {erro}")

        cadeias = d.get("chain") or []
        n_cadeias = sum(1 for i, c in enumerate(cadeias) if i == 0 or cadeias[i - 1]["to"] != c["from"])
        if n_cadeias != 1:
            problemas.append(f"{onde}: {n_cadeias} cadeias; o ITEM deve ter uma")
        if any(c["from"] == c["to"] for c in cadeias):
            problemas.append(f"{onde}: cadeia liga {cadeias[0]['from']} a si mesmo")
        nos = {c["from"] for c in cadeias} | {c["to"] for c in cadeias}
        for no in sorted(nos & PRONOMES):
            problemas.append(f"{onde}: pronome {no} como nó; use o referente marcado [implícito]")
        for no in sorted(nos & QUANTIFICADORES):
            problemas.append(f"{onde}: quantificador {no} como nó; cite-o na evidência")
        if _um(d.get("lema")) not in nos:
            problemas.append(f"{onde}: a cadeia não passa por {_um(d.get('lema'))}")

        evid = _um(d.get("evidencia")) or ""
        if rid not in lemas_cache:
            lemas_cache[rid] = lemas_do_texto(r["recorte"]["obra"], r["texto"]["gr"])
        for no in sorted(nos):
            if no not in lemas_cache[rid] and not evid.startswith("[implícito]"):
                problemas.append(f"{onde}: {no} não é lema de palavra do recorte e não foi marcado [implícito]")

    for rid, r in recortes.items():
        for o in r.get("ocorrencias", []):
            if (rid, o["bekker"], o["forma_gr"]) not in cobertas:
                problemas.append(f"{rid}: ocorrência {o['bekker']} {o['forma_gr']} sem ITEM")

    sem_ontologia = sorted({
        n for item in dados.get("corpus", []) for c in item["data"].get("chain") or []
        for n in (c["from"], c["to"]) if n not in ontologia
    })
    total = sum(len(r.get("ocorrencias", [])) for r in recortes.values())
    print(f"{len(dados.get('corpus', []))} ITEMs; {len(cobertas)} de {total} ocorrências cobertas.")
    if sem_ontologia:
        print(f"{len(sem_ontologia)} nó(s) sem ONTOLOGY: {', '.join(sem_ontologia)}")
    for p in problemas:
        print("  -", p)
    return 1 if problemas else 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(2)
    sys.exit(main(sys.argv[1]))
