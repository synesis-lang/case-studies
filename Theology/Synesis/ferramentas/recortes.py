"""Recortes do projeto synesis_nt: um arquivo TOML por recorte.

Uso:
    python ferramentas/recortes.py inicializar   # varre o NT e cria os recortes que faltam
    python ferramentas/recortes.py atualizar     # regenera os textos de todos os recortes
    python ferramentas/recortes.py atualizar recortes/mt13_51.toml

O pesquisador edita apenas a seção [recorte] de cada arquivo (versos, contexto,
observacao). Todo o resto é regenerado a partir do servidor de textos:
Almeida Original (PORAO) e Textus Receptus com Strong/Robinson (GRCTR).

Variável de ambiente opcional: BIBLIA_URL (padrão http://192.168.1.47:8780).
"""

from __future__ import annotations

import json
import os
import re
import sys
import tomllib
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

BASE = os.environ.get("BIBLIA_URL", "http://192.168.1.47:8780") + "/content/texts"
PROJETO = Path(__file__).resolve().parent.parent
RECORTES = PROJETO / "recortes"
CACHE = PROJETO / ".cache_textos"

FAMILIA = {"G4907": "synesis", "G4920": "syniemi", "G4908": "synetos", "G801": "asynetos"}

# Código do servidor -> abreviação brasileira
LIVROS = {
    "MT": "Mt", "MK": "Mc", "LK": "Lc", "JN": "Jo", "AC": "At", "RM": "Rm",
    "C1": "1Co", "C2": "2Co", "GL": "Gl", "EP": "Ef", "PP": "Fp", "CL": "Cl",
    "H1": "1Ts", "H2": "2Ts", "T1": "1Tm", "T2": "2Tm", "TT": "Tt", "PM": "Fm",
    "HB": "Hb", "JM": "Tg", "P1": "1Pe", "P2": "2Pe", "J1": "1Jo", "J2": "2Jo",
    "J3": "3Jo", "JD": "Jd", "RV": "Ap",
}
CODIGO = {v.lower(): k for k, v in LIVROS.items()}
CONTEXTO_PADRAO = 3  # versículos antes e depois, dentro do capítulo


# ---------------------------------------------------------------------------
# Leitura dos capítulos
# ---------------------------------------------------------------------------

class _Capitulo(HTMLParser):
    """Separa os versículos de um capítulo, descartando numeração e notas.

    Guarda o texto principal e, no TR, a lista de palavras com Strong e
    morfologia. As notas de variante (Scrivener 1894) são descartadas.
    """

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.versos: dict[str, dict] = {}
        self._atual: str | None = None
        self._pilha: list[str] = []      # classes dos spans abertos
        self._descartar = 0              # profundidade dentro de v-num/nota
        self._palavra: dict | None = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        classes = (a.get("class") or "").split()
        if tag == "span" and "v" in classes and a.get("data-id"):
            # Um versículo partido entre parágrafos repete o data-id: acumula.
            self._atual = a["data-id"]
            self.versos.setdefault(self._atual, {"texto": [], "palavras": []})
            self._pilha.append("VERSO")
            return
        if tag in ("span", "sup"):
            self._pilha.append(" ".join(classes))
            if "note" in classes or "v-num" in classes or self._descartar:
                self._descartar += 1
        if tag == "l" and a.get("s") and not self._descartar:
            self._palavra = {"strong": a["s"], "morf": a.get("m", ""), "gr": ""}

    def handle_endtag(self, tag):
        if tag in ("span", "sup") and self._pilha:
            classes = self._pilha.pop().split()
            if classes == ["VERSO"]:
                self._atual = None
                return
            if self._descartar:
                self._descartar -= 1
        if tag == "l" and self._palavra is not None:
            if self._atual and self._palavra["gr"]:
                self.versos[self._atual]["palavras"].append(self._palavra)
            self._palavra = None

    def handle_data(self, data):
        if not self._atual:
            return
        if self._descartar:
            return
        self.versos[self._atual]["texto"].append(data)
        if self._palavra is not None:
            self._palavra["gr"] += data.strip()


def _capitulo(versao: str, secao: str) -> dict[str, dict]:
    destino = CACHE / versao / f"{secao}.html"
    if not destino.exists():
        destino.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(f"{BASE}/{versao}/{secao}.html", timeout=30) as r:
            destino.write_bytes(r.read())
    parser = _Capitulo()
    parser.feed(destino.read_text(encoding="utf-8"))
    for v in parser.versos.values():
        v["texto"] = " ".join("".join(v["texto"]).split())
    return parser.versos


# ---------------------------------------------------------------------------
# Referências
# ---------------------------------------------------------------------------

def _ler_faixa(ref: str) -> tuple[str, int, int, int]:
    """'Mt 13.13-15' -> ('MT', 13, 13, 15)."""
    m = re.fullmatch(r"\s*(\d?\s?[A-Za-z]+)\s+(\d+)\.(\d+)(?:-(\d+))?\s*", ref)
    if not m:
        raise ValueError(f"Referência inválida: {ref!r} (use 'Mt 13.13-15')")
    livro = CODIGO.get(m.group(1).replace(" ", "").lower())
    if not livro:
        raise ValueError(f"Livro desconhecido em {ref!r}")
    inicio = int(m.group(3))
    return livro, int(m.group(2)), inicio, int(m.group(4) or inicio)


def _ref(livro: str, cap: int, ini: int, fim: int) -> str:
    return f"{LIVROS[livro]} {cap}.{ini}" + (f"-{fim}" if fim != ini else "")


def _id(livro: str, cap: int, ini: int, fim: int) -> str:
    return f"{LIVROS[livro].lower()}{cap}_{ini}" + (f"-{fim}" if fim != ini else "")


def strongs(versos: str) -> set[str]:
    """Números de Strong das palavras do TR em uma faixa ('Mt 13.13-15')."""
    livro, cap, ini, fim = _ler_faixa(versos)
    gr = _capitulo("GRCTR", f"{livro}{cap}")
    return {
        p["strong"]
        for n in range(ini, fim + 1)
        for p in gr.get(f"{livro}{cap}_{n}", {}).get("palavras", [])
    }


def _juntar(versos: dict, livro: str, cap: int, ini: int, fim: int, numerar: bool) -> str:
    partes = []
    for n in range(ini, fim + 1):
        v = versos.get(f"{livro}{cap}_{n}")
        if v:
            partes.append(f"({n}) {v['texto']}" if numerar else v["texto"])
    return " ".join(partes)


# ---------------------------------------------------------------------------
# Escrita do TOML
# ---------------------------------------------------------------------------

def _s(valor: str) -> str:
    return json.dumps(valor, ensure_ascii=False)


def _escrever(caminho: Path, recorte: dict) -> None:
    livro, cap, ini, fim = _ler_faixa(recorte["versos"])
    _, ccap, cini, cfim = _ler_faixa(recorte["contexto"])
    if ccap != cap or cini > ini or cfim < fim:
        raise ValueError(f"{caminho.name}: o contexto precisa conter os versos, no mesmo capítulo")

    pt = _capitulo("PORAO", f"{livro}{cap}")
    gr = _capitulo("GRCTR", f"{livro}{cap}")
    numerar = fim != ini

    ocorrencias = []
    for n in range(ini, fim + 1):
        v = gr.get(f"{livro}{cap}_{n}")
        if not v:
            raise ValueError(f"{caminho.name}: {LIVROS[livro]} {cap}.{n} não existe no TR")
        verso = f"{LIVROS[livro]} {cap}.{n}"
        for p in v["palavras"]:
            if p["strong"] in FAMILIA:
                ocorrencias.append({
                    "verso": verso, "forma_gr": p["gr"], "lema": FAMILIA[p["strong"]],
                    "strong": p["strong"], "morfologia": p["morf"],
                })
    if not ocorrencias:
        raise ValueError(f"{caminho.name}: o recorte não contém nenhum termo da família synesis")

    linhas = [
        f"# Recorte {_ref(livro, cap, ini, fim)} — projeto synesis_nt",
        "# [texto] e [[ocorrencias]] são regenerados do servidor por:",
        "#   python ferramentas/recortes.py atualizar",
        "# Num recorte escrito à mão, não rode atualizar: ele sobrescreve os textos.",
        "",
        "[recorte]",
        f"id = {_s(recorte['id'])}",
        f"versos = {_s(recorte['versos'])}",
        f"contexto = {_s(recorte['contexto'])}",
        f"observacao = {_s(recorte.get('observacao', ''))}",
        "",
        "[texto]",
        f"referencia = {_s(_ref(livro, cap, ini, fim))}",
        f"pt = {_s(_juntar(pt, livro, cap, ini, fim, numerar))}",
        f"gr = {_s(_juntar(gr, livro, cap, ini, fim, numerar))}",
        f"contexto_referencia = {_s(_ref(livro, cap, cini, cfim))}",
        f"contexto_pt = {_s(_juntar(pt, livro, cap, cini, cfim, True))}",
        f"contexto_gr = {_s(_juntar(gr, livro, cap, cini, cfim, True))}",
        "",
    ]
    for o in ocorrencias:
        linhas += ["[[ocorrencias]]", *[f"{k} = {_s(v)}" for k, v in o.items()], ""]
    caminho.write_text("\n".join(linhas), encoding="utf-8", newline="\n")


# ---------------------------------------------------------------------------
# Comandos
# ---------------------------------------------------------------------------

def inicializar() -> None:
    """Varre o TR inteiro e cria um recorte por grupo de versículos contíguos."""
    with urllib.request.urlopen(f"{BASE}/GRCTR/info.json", timeout=30) as r:
        secoes = json.load(r)["sections"]
    achados: list[tuple[str, int, int]] = []
    for secao in secoes:
        livro, cap = re.fullmatch(r"([A-Z0-9]{2})(\d+)", secao).groups()
        for vid, v in _capitulo("GRCTR", secao).items():
            if any(p["strong"] in FAMILIA for p in v["palavras"]):
                achados.append((livro, int(cap), int(vid.split("_")[1])))

    grupos: list[list] = []
    for livro, cap, n in achados:
        g = grupos[-1] if grupos else None
        if g and g[0] == livro and g[1] == cap and n == g[3] + 1:
            g[3] = n
        else:
            grupos.append([livro, cap, n, n])

    RECORTES.mkdir(exist_ok=True)
    criados = 0
    for livro, cap, ini, fim in grupos:
        rid = _id(livro, cap, ini, fim)
        caminho = RECORTES / f"{rid}.toml"
        if caminho.exists():
            continue
        total = len(_capitulo("GRCTR", f"{livro}{cap}"))
        recorte = {
            "id": rid,
            "versos": _ref(livro, cap, ini, fim),
            "contexto": _ref(livro, cap, max(1, ini - CONTEXTO_PADRAO), min(total, fim + CONTEXTO_PADRAO)),
        }
        _escrever(caminho, recorte)
        criados += 1
    print(f"{len(achados)} versículos com a família synesis; {len(grupos)} recortes; {criados} criados.")


def atualizar(arquivos: list[str]) -> None:
    caminhos = [Path(a) for a in arquivos] or sorted(RECORTES.glob("*.toml"))
    for caminho in caminhos:
        with caminho.open("rb") as f:
            recorte = tomllib.load(f)["recorte"]
        if recorte["id"] != caminho.stem:
            raise ValueError(f"{caminho.name}: id {recorte['id']!r} difere do nome do arquivo")
        _escrever(caminho, recorte)
    print(f"{len(caminhos)} recorte(s) atualizado(s).")


if __name__ == "__main__":
    comando, *resto = sys.argv[1:] or ["?"]
    if comando == "inicializar":
        inicializar()
    elif comando == "atualizar":
        atualizar(resto)
    else:
        print(__doc__)
        sys.exit(1)
