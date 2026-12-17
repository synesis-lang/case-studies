"""Aplica às anotações as correções manuais e completa os trechos sem a ocorrência.

Uso:
    python ferramentas/revisar.py            # aplica e acrescenta o registro a revisoes.md

Duas partes, ambas registradas em revisoes.md com o motivo:

1. CORRECOES: lista explícita, decidida pela leitura de cada apontamento do
   verificador (mesmo procedimento do synesis_nt). Cada correção casa o ITEM
   pelo recorte e pela cadeia, nunca pela linha.
2. Trechos sem a ocorrência: quando trecho_gr não contém forma_gr (ou trecho_en
   não contém termo_en), o segmento da ocorrência (entre sinais de pontuação) é
   juntado ao trecho com [...], na ordem do texto. É determinístico: só copia
   texto do recorte.

Rodar de novo não repete correções já aplicadas.
"""

from __future__ import annotations

import re
import sys
import tomllib
import unicodedata
from pathlib import Path

PROJETO = Path(__file__).resolve().parent.parent
ANOTACOES = PROJETO / "anotacoes"
REVISOES = PROJETO / "revisoes.md"
SEP = " [...] "

# (recorte, ação, cadeia de antes ou nó, argumento, motivo)
#   renomear: troca o nó em todas as cadeias do recorte
#   implicito: põe [implícito] no início da evidência dos ITEMs do recorte que têm o nó
#   excluir: remove o ITEM com essa cadeia
#   trecho_en: substitui o trecho_en do ITEM com essa cadeia
#   acrescentar: acrescenta o ITEM dado (texto completo) se o recorte ainda não tem essa cadeia
CORRECOES = [
    ("apo71a5", "excluir", "akroates -> EXERCE -> syniemi", None,
     "o nó (ouvinte) vem da tradução (audience); o texto não nomeia quem entende"),
    ("apo71a5", "renomear", "proginosko", "progignosko", "lema de προγινώσκω na forma de dicionário (Morpheus), como nos demais usos"),
    ("apo71a11", "renomear", "proginosko", "progignosko", "lema de προγινώσκω na forma de dicionário (Morpheus)"),
    ("apo71b29", "renomear", "proginosko", "progignosko", "lema de προγινώσκω na forma de dicionário (Morpheus)"),
    ("apo71b29", "renomear", "eidenai", "oida", "εἰδέναι é infinitivo de οἶδα; o nó é o lema, não a forma"),
    ("divsomn462b22", "implicito", "anthropos", None, "referente do possessivo ἡμετέραν; não está escrito no recorte"),
    ("en1142b34", "renomear", "iatrike", "iatrikos", "ἰατρικὴ é o adjetivo substantivado ἰατρικός"),
    ("en1142b34", "implicito", "anthropos", None, "objeto implícito de λέγομεν συνετοὺς; não está escrito no recorte"),
    ("en1142b34", "excluir", "synetos -> QUALIFICA -> pas", None, "quantificador (πάντες) não é nó pelo template"),
    ("en1143a25", "renomear", "prakton", "praktos", "τὰ πρακτά é o adjetivo substantivado πρακτός"),
    ("en1143a25", "implicito", "anthropos", None, "sujeito implícito de ἔχειν e dos predicados; não está escrito no recorte"),
    ("en1151a5", "renomear", "drino", "drao", "δρῶσιν é de δράω"),
    ("en1161b24", "renomear", "goneis", "goneus", "o nó é o lema γονεύς, não a forma do plural"),
    ("en1172b3", "implicito", "anthropos", None, "referente do particípio substantivado τοὺς συνιέντας"),
    ("ha630b18", "implicito", "therion", None, "referente de τῇ ἄλλῃ (os outros animais), nomeado no contexto"),
    ("meta1005b15", "excluir", "hostis -> EXERCE -> syniemi", None,
     "pronome como nó; o particípio substantivado (τὸν ξυνιέντα) não tem referente nomeado"),
    ("meta1005b15", "renomear", "on", "eimi", "τῶν ὄντων é particípio de εἰμί; o nó é o lema"),
    ("meta1062a11", "renomear", "autos", "koinoneo",
     "pronome como nó: substituído pelo referente nomeado no recorte (τοὺς μέλλοντας ... κοινωνήσειν)"),
    ("meta1062a11", "implicito", "koinoneo", None, "referente do reflexivo αὑτῶν"),
    ("mm1197b11", "renomear", "prakton", "praktos", "τὰ πρακτά é o adjetivo substantivado πρακτός"),
    ("mm1197b11", "renomear", "eido", "horao", "ἰδεῖν é aoristo de ὁράω; uniformizado com o projeto do NT"),
    ("pa650b24", "excluir", "synetos -> PROCEDE_DE -> aisthesis", None,
     "a palavra está só no contexto; o template não admite nó tirado do contexto"),
    ("pol1291a24", "renomear", "bouleuomai", "bouleuo", "lema βουλεύω, como nos demais usos"),
    ("prob902a9", "renomear", "dialegomai", "dialego", "lema de διαλέγεται na forma de dicionário (Morpheus)"),
    ("rhetal1420b11", "renomear", "alypo", "alypos", "ἄλυπος é adjetivo"),
    ("rhetal1428a23", "implicito", "pistis", None, "referente de τούτων ἑκάστην, nomeado no contexto (πίστεις)"),
    ("rhetal1428a23", "excluir", "syniemi -> APREENDE -> physis", None,
     "o nó vem da tradução (nature); o grego tem a interrogativa ποία τίς ἐστι"),
    ("rhetal1445a39", "renomear", "pratto", "prasso", "lema πράσσω (πράττω é a grafia ática da forma)"),
    ("top102b10", "renomear", "proeido", "prooida", "προειδέναι é de πρόοιδα"),
    ("top102b10", "renomear", "idion", "idios", "ἴδιον é o adjetivo ἴδιος substantivado"),
    ("top102b10", "renomear", "tis", "anthropos", "pronome indefinido como nó: substituído pelo referente genérico, marcado [implícito]"),
    ("top103a32", "implicito", "anthropos", None, "referente do relativo ᾧ, nomeado no contexto"),
    ("top103a32", "renomear", "symbebekos", "symbaino", "συμβεβηκότος é particípio de συμβαίνω"),
    ("top160a18", "renomear", "apokrinomenos", "apokrino", "o nó é o lema ἀποκρίνω, não o particípio"),
    ("da432a7", "trecho_en", "syniemi -> PROCEDE_DE -> aisthanomai",
     "no one can learn or understand anything in the absence of sense",
     "o trecho omitia o “(1)” do texto; reduzido ao segmento literal, como nos outros ITEMs da ocorrência"),
    ("en1142b34", "acrescentar", "synetos -> PROCEDE_DE -> doxa", """ITEM @en1142b34
    bekker: 1143a2
    forma_gr: συνετοί
    lema: synetos
    termo_en: would have understanding
    polaridade: negada
    trecho_en: nor yet is it the same as Opinion, for in that case everybody would have understanding
    trecho_gr: οὔθ' ὅλως τὸ αὐτὸ ἐπιστήμῃ ἢ δόξῃ (πάντες γὰρ ἂν ἦσαν συνετοί)
    evidencia: oração irreal (ἂν + imperfeito ἦσαν), explicativa por γάρ: se o entendimento fosse o mesmo que a opinião (δόξῃ), todos seriam entendidos (συνετοί). A relação vale só na hipótese que o texto rejeita; a oração pressupõe que nem todos são entendidos.
    chain: synetos -> PROCEDE_DE -> doxa
END ITEM
""", "a ocorrência ficou sem ITEM após a exclusão do quantificador; relação escrita na revisão assistida (Claude) a partir do texto; a conferir pelo pesquisador"),
]

_PONT = re.compile(r"[,··.;:()\[\]]")


def _n(s: str) -> str:
    return unicodedata.normalize("NFC", s)


def blocos(texto: str) -> list[str]:
    return re.split(r"(?=^ITEM @)", texto, flags=re.M)


def campo(bloco: str, nome: str) -> str:
    m = re.search(rf"^\s+{nome}:\s*(.*)$", bloco, re.M)
    return m.group(1).strip() if m else ""


def trocar(bloco: str, nome: str, valor: str) -> str:
    return re.sub(rf"^(\s+{nome}:\s*).*$", lambda m: m.group(1) + valor, bloco, count=1, flags=re.M)


def segmento(texto: str, alvo: str, perto: int) -> tuple[int, str] | None:
    """Segmento entre pontuações que contém `alvo`; se houver vários, o mais próximo de `perto`."""
    t, a = _n(texto), _n(alvo)
    achados = [m.start() for m in re.finditer(re.escape(a), t, flags=re.I)]
    if not achados:
        return None
    pos = min(achados, key=lambda p: abs(p - perto))
    ini = max([m.end() for m in _PONT.finditer(t, 0, pos)] or [0])
    m = _PONT.search(t, pos + len(a))
    fim = m.start() if m else len(t)
    return ini, t[ini:fim].strip()


def completar(trecho: str, texto: str, alvo: str) -> str | None:
    """Junta o segmento de `alvo` ao trecho, na ordem do texto. None se não precisa ou não dá."""
    if not alvo or _n(alvo).lower() in _n(trecho).lower():
        return None
    base = _n(texto)
    primeira = _n(trecho.split("[...]")[0]).strip(" .;,·")
    pos_trecho = base.find(primeira) if primeira else -1
    seg = segmento(base, alvo, max(pos_trecho, 0))
    if seg is None:
        return None
    pos_seg, txt = seg
    if pos_trecho >= 0 and pos_seg > pos_trecho:
        return f"{trecho.rstrip()}{SEP}{txt}"
    return f"{txt}{SEP}{trecho.lstrip()}"


def main() -> int:
    textos = {}
    for arq in (PROJETO / "recortes").glob("*.toml"):
        with arq.open("rb") as f:
            r = tomllib.load(f)
        textos[r["recorte"]["id"]] = r["texto"]

    registro_manual, registro_trechos = [], []
    for arq in sorted(ANOTACOES.glob("*.syn")):
        rid = arq.stem
        original = arq.read_text(encoding="utf-8")
        partes = blocos(original)
        novas = []
        for b in partes:
            if not b.startswith("ITEM @"):
                novas.append(b)
                continue
            cadeia = campo(b, "chain")
            excluir = False
            for (r_id, acao, chave, arg, motivo) in CORRECOES:
                if r_id != rid:
                    continue
                nos = [p.strip() for p in cadeia.split("->")][::2]
                if acao == "excluir" and cadeia == chave:
                    registro_manual.append((rid, f"`{cadeia}`", "(excluído)", motivo))
                    excluir = True
                elif acao == "renomear" and chave in nos:
                    nova = " -> ".join(arg if i % 2 == 0 and p.strip() == chave else p.strip()
                                       for i, p in enumerate(cadeia.split("->")))
                    registro_manual.append((rid, f"`{cadeia}`", f"`{nova}`", motivo))
                    b = trocar(b, "chain", nova)
                    cadeia = nova
                elif acao == "trecho_en" and cadeia == chave and campo(b, "trecho_en") != arg:
                    b = trocar(b, "trecho_en", arg)
                    registro_manual.append((rid, f"`{cadeia}` (trecho_en)", f"“{arg}”", motivo))
                elif acao == "implicito" and chave in nos:
                    ev = campo(b, "evidencia")
                    if not ev.startswith("[implícito]"):
                        b = trocar(b, "evidencia", "[implícito] " + ev)
                        registro_manual.append((rid, f"`{cadeia}`", "(marca [implícito])", motivo))
            if excluir:
                continue
            t = textos[rid]
            for nome, lingua, alvo in (("trecho_gr", "gr", campo(b, "forma_gr")),
                                       ("trecho_en", "en", campo(b, "termo_en"))):
                novo = completar(campo(b, nome), t[lingua], alvo)
                if novo:
                    b = trocar(b, nome, novo)
                    registro_trechos.append((rid, campo(b, "bekker"), cadeia, nome))
            novas.append(b)
        for (r_id, acao, chave, arg, motivo) in CORRECOES:
            if r_id == rid and acao == "acrescentar" and not any(
                    b.startswith("ITEM @") and campo(b, "chain") == chave for b in novas):
                novas[-1] = novas[-1].rstrip("\n") + "\n\n"
                novas.append(arg)
                registro_manual.append((rid, "(sem ITEM)", f"`{chave}`", motivo))
        novo_texto = "".join(novas)
        if novo_texto != original:
            arq.write_text(novo_texto, encoding="utf-8", newline="\n")

    if registro_manual or registro_trechos:
        linhas = []
        if registro_manual:
            linhas += ["", "## Correções após a rodada do corpus (apontamentos do verificador)", "",
                       "| Recorte | Antes | Depois | Motivo |", "|---|---|---|---|"]
            linhas += [f"| {r} | {a} | {d} | {m} |" for r, a, d, m in registro_manual]
        if registro_trechos:
            linhas += ["", "## Trechos completados com o segmento da ocorrência", "",
                       "O trecho não continha a forma (ou a tradução) da ocorrência do ITEM; o segmento "
                       "dela, entre sinais de pontuação, foi juntado com [...] na ordem do texto.", "",
                       "| Recorte | Bekker | Cadeia | Campo |", "|---|---|---|---|"]
            linhas += [f"| {r} | {b} | `{c}` | {n} |" for r, b, c, n in registro_trechos]
        with REVISOES.open("a", encoding="utf-8", newline="\n") as f:
            f.write("\n".join(linhas) + "\n")
    print(f"{len(registro_manual)} correções manuais, {len(registro_trechos)} trechos completados.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
