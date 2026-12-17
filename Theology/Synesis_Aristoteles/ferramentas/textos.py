"""Texto de um livro de Aristóteles: frases gregas e inglês alinhado por Bekker.

O grego vem por coluna e linha de Bekker. A frase grega termina em ponto final
ou ponto de interrogação (; grego). A tradução inglesa padrão do leitor traz
âncoras de Bekker a cada cinco linhas (exatas ou interpoladas pelo site); a
posição de uma linha no inglês é interpolada entre as âncoras e depois
ajustada às fronteiras de frase do inglês. O alinhamento é aproximado: o
recorte em inglês cobre a frase grega, às vezes com uma frase a mais.
"""

from __future__ import annotations

import bisect
import re
from dataclasses import dataclass, field
from functools import lru_cache

import corpus

FIM_GR = re.compile(r"[.;;](?=\s|$)")
FIM_EN = re.compile(r"(?<=[.?!])[\"'”’)\]]*\s+(?=[\"'“‘(\[]?[A-Z0-9])")


@dataclass
class Livro:
    obra: str
    num: int
    gr: str = ""
    linhas: list[tuple[int, str, int]] = field(default_factory=list)   # (offset no grego, coluna, linha)
    tokens: list[tuple[int, int, str, str]] = field(default_factory=list)  # (offset, fim, forma, beta)
    frases: list[tuple[int, int]] = field(default_factory=list)          # (início, fim) no grego
    en: str = ""
    ancoras: dict[str, list[tuple[float, int]]] = field(default_factory=dict)  # coluna -> [(linha, offset no inglês)]
    ordem: list[str] = field(default_factory=list)                       # colunas na ordem do livro
    capitulos: list[tuple[int, int, str]] = field(default_factory=list)  # (índice da coluna, linha, capítulo)


@lru_cache(maxsize=None)
def carregar(obra: str, num: int) -> Livro:
    b = corpus.livro(obra, num)
    lv = Livro(obra, num)
    partes_gr: list[str] = []
    pos = 0
    partes_en: list[str] = []
    pos_en = 0
    for seg in b["segments"]:
        col = seg["column"]
        lv.ordem.append(col)
        for cs in seg.get("chapterStarts") or []:
            lv.capitulos.append((len(lv.ordem) - 1, int(cs.get("beforeLine") or 0), str(cs["chapter"])))
        for ln in seg["greek"]:
            texto = ln["text"]
            lv.linhas.append((pos, col, ln["n"]))
            for tk in ln.get("tokens", []):
                ini = pos + tk["o"]
                lv.tokens.append((ini, ini + len(tk["t"]), tk["t"], tk["k"]))
            partes_gr.append(texto)
            pos += len(texto) + 1
        en = seg.get("english") or {}
        texto_en = en.get("text", "") if isinstance(en, dict) else ""
        anc = []
        primeira = seg["greek"][0]["n"] if seg["greek"] else 1
        ultima = seg["greek"][-1]["n"] if seg["greek"] else primeira
        for a in (en.get("bekker", []) if isinstance(en, dict) else []):
            anc.append((float(a["n"]), pos_en + a["offset"]))
        if not anc or anc[0][0] > primeira:
            anc.insert(0, (float(primeira), pos_en))
        anc.append((ultima + 1.0, pos_en + len(texto_en)))
        lv.ancoras[col] = anc
        partes_en.append(texto_en)
        pos_en += len(texto_en) + 1
    lv.gr = " ".join(partes_gr)
    lv.en = " ".join(partes_en)
    ini = 0
    for m in FIM_GR.finditer(lv.gr):
        lv.frases.append((ini, m.end()))
        ini = m.end() + 1
    if ini < len(lv.gr):
        lv.frases.append((ini, len(lv.gr)))
    return lv


def posicao(lv: Livro, col: str, linha: int) -> tuple[int, int]:
    """Offset do início e do fim da linha no grego."""
    for i, (off, c, n) in enumerate(lv.linhas):
        if c == col and n == linha:
            fim = lv.linhas[i + 1][0] - 1 if i + 1 < len(lv.linhas) else len(lv.gr)
            return off, fim
    raise KeyError(f"{lv.obra} {col}{linha}")


def linha_de(lv: Livro, offset: int) -> tuple[str, int]:
    offs = [o for o, _, _ in lv.linhas]
    i = max(0, bisect.bisect_right(offs, offset) - 1)
    _, c, n = lv.linhas[i]
    return c, n


def frase_de(lv: Livro, offset: int) -> int:
    for i, (a, b) in enumerate(lv.frases):
        if a <= offset < b + 1:
            return i
    return len(lv.frases) - 1


def capitulo(lv: Livro, col: str, linha: int) -> str:
    """Capítulo em que está a linha (o último capítulo iniciado antes dela)."""
    alvo = (lv.ordem.index(col), linha)
    atual = ""
    for ci, li, cap in lv.capitulos:
        if (ci, li) <= alvo:
            atual = cap
    return atual


def ref(col: str, linha: int) -> str:
    return f"{col}{linha}"


def faixa(lv: Livro, ini: int, fim: int) -> str:
    """Faixa de Bekker de um trecho grego: 1142b34-1143a5, 1143a7-12 ou 1143a7."""
    c1, n1 = linha_de(lv, ini)
    c2, n2 = linha_de(lv, max(ini, fim - 1))
    if (c1, n1) == (c2, n2):
        return ref(c1, n1)
    if c1 == c2:
        return f"{ref(c1, n1)}-{n2}"
    return f"{ref(c1, n1)}-{ref(c2, n2)}"


def _en_offset(lv: Livro, col: str, linha: float) -> int:
    anc = lv.ancoras.get(col) or []
    if not anc:
        return 0
    for (l1, o1), (l2, o2) in zip(anc, anc[1:]):
        if l1 <= linha <= l2:
            if l2 == l1:
                return o1
            return int(o1 + (o2 - o1) * (linha - l1) / (l2 - l1))
    return anc[-1][1] if linha > anc[-1][0] else anc[0][1]


def _fronteiras_en(lv: Livro) -> list[int]:
    return [0] + [m.end() for m in FIM_EN.finditer(lv.en)] + [len(lv.en)]


def ingles(lv: Livro, ini: int, fim: int, deslocar: int = 0) -> str:
    """Inglês correspondente ao trecho grego [ini, fim), ajustado a frases inteiras.

    `deslocar` move a janela N frases inglesas para a frente (positivo) ou para
    trás (negativo), quando as âncoras interpoladas do site erram a passagem.
    """
    if not lv.en:
        return ""
    c1, n1 = linha_de(lv, ini)
    c2, n2 = linha_de(lv, max(ini, fim - 1))
    # fração da linha em que o trecho começa e termina
    l_ini, l_fim = posicao(lv, c1, n1), posicao(lv, c2, n2)
    f1 = (ini - l_ini[0]) / max(1, l_ini[1] - l_ini[0])
    f2 = (fim - l_fim[0]) / max(1, l_fim[1] - l_fim[0])
    e1 = _en_offset(lv, c1, n1 + min(1.0, f1))
    e2 = _en_offset(lv, c2, n2 + min(1.0, f2))
    fr = _fronteiras_en(lv)
    i = max(0, bisect.bisect_right(fr, e1) - 1)
    j = bisect.bisect_left(fr, max(e2, fr[i] + 1))
    i = min(max(0, i + deslocar), len(fr) - 2)
    j = min(max(i + 1, j + deslocar), len(fr) - 1)
    return lv.en[fr[i]:fr[j]].strip()


def texto_numerado(lv: Livro, ini: int, fim: int) -> str:
    """Grego com a referência de Bekker no início de cada linha: (1143a5) ..."""
    partes = []
    for i, (off, col, n) in enumerate(lv.linhas):
        prox = lv.linhas[i + 1][0] if i + 1 < len(lv.linhas) else len(lv.gr) + 1
        if prox <= ini or off >= fim:
            continue
        a, b = max(off, ini), min(prox - 1, fim)
        trecho = lv.gr[a:b].strip()
        if trecho:
            partes.append(f"({ref(col, n)}) {trecho}")
    return " ".join(partes)
