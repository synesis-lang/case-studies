"""Hebraico do estudo: limpeza do texto massorético, transliteração de leitura e nomes dos nós.

A transliteração é para ler em português, não para reconstruir a grafia: שָׁלוֹם → shalom. Regras:
ח ch, כ sem daguesh kh, צ ts, שׁ sh, שׂ s, ב sem daguesh v, פ sem daguesh f, ו v; א e ע não se escrevem;
o sheva soa "e" só no começo da palavra, depois de outro sheva ou sob daguesh forte.
"""
import re
import unicodedata

CONS = dict(zip("אבגדהוזחטיכךלמםנןסעפףצץקרשת",
                ["", "v", "g", "d", "h", "v", "z", "ch", "t", "y", "kh", "kh", "l", "m", "m", "n", "n", "s", "", "f", "f", "ts", "ts", "q", "r", "sh", "t"]))
DURO = {"ב": "b", "כ": "k", "ך": "k", "פ": "p", "ף": "p"}
VOG = {"\u05b0": "sheva", "\u05b1": "e", "\u05b2": "a", "\u05b3": "o", "\u05b4": "i", "\u05b5": "e", "\u05b6": "e",
       "\u05b7": "a", "\u05b8": "a", "\u05b9": "o", "\u05ba": "o", "\u05bb": "u", "\u05c7": "o"}
DAGUESH, SHIN, SIN = "\u05bc", "\u05c1", "\u05c2"


def limpar(s: str) -> str:
    """Tira os acentos de cantilação; ficam consoantes, vogais, daguesh e maqqef."""
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if not ("\u0591" <= c <= "\u05af" or c in "\u05bd\u05bf\u05c0\u05c4\u05c5\u034f\u2060\u200d"))
    return unicodedata.normalize("NFC", s)


def _letras(palavra: str):
    out = []
    for c in unicodedata.normalize("NFD", limpar(palavra)):
        if "\u05d0" <= c <= "\u05ea":
            out.append([c, []])
        elif out:
            out[-1][1].append(c)
    return out


def transliterar(palavra: str) -> str:
    if limpar(palavra).strip("־׃ ") in ("יְהוָה", "יְהוִה", "יהוה", "יְהֹוָה", "יהוִה"):
        return "YHWH"
    ls, saida, sheva_antes = _letras(palavra), "", False
    for i, (c, m) in enumerate(ls):
        vs = [VOG[x] for x in m if x in VOG]
        vogal = "ai" if set(vs) == {"a", "i"} else vs[0] if vs else None      # yerushalaim: duas vogais numa letra
        ant = ls[i - 1] if i else None
        ultimo = i == len(ls) - 1
        if c == "ו" and not vogal and DAGUESH in m and (not ant or not any(x in VOG for x in ant[1])):
            saida += "u"; sheva_antes = False; continue                              # shureq
        if c == "ו" and vogal == "o" and ant and not any(x in VOG for x in ant[1]):
            saida += "o"; sheva_antes = False; continue                              # holam male
        if c == "ו" and not vogal and DAGUESH not in m and saida.endswith("o"):
            continue
        if c == "י" and not vogal and DAGUESH not in m and saida[-1:] in ("i", "e"):
            sheva_antes = False; continue                                            # yod mudo
        if c == "ה" and ultimo and not vogal and DAGUESH not in m and saida[-1:] in "aeo":
            saida += "h"; continue
        cons = "s" if SIN in m else DURO[c] if c in DURO and DAGUESH in m else CONS[c]
        if c in "חע" and ultimo and vogal == "a" and saida[-1:] in ("u", "i", "o", "e"):
            saida += "a" + cons; continue                                            # patah furtivo
        saida += cons
        if vogal == "sheva":
            forte = DAGUESH in m and c not in DURO and c not in "גדת"
            if not ultimo and (i == 0 or sheva_antes or forte):
                saida += "e"; sheva_antes = False
            else:
                sheva_antes = True
        else:
            saida += vogal or ""
            sheva_antes = False
    return saida


def no(lema: str) -> str:
    """Nome do nó: o lema transliterado, em minúsculas, só com letras."""
    return re.sub(r"[^a-z]", "", transliterar(lema.split(" ")[0]).lower())
