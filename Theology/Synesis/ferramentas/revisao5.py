"""Quinta revisão das anotações: aplicação estrita das regras do template.

Uso (na pasta do projeto):
    python ferramentas/revisao5.py          # aplica e acrescenta o registro a revisoes.md

Feita na leitura integral das 186 relações (2026-12-13), antes de publicar o painel.
Cada correção casa o ITEM pelo recorte e pela cadeia, nunca pela linha, e cita a
regra do template que a motiva. Rodar de novo não repete correções já aplicadas.
As decisões marcadas "a confirmar" são interpretativas e ficam para o pesquisador.

Ações:
  excluir      remove todos os ITEMs do recorte com essa cadeia
  trocar       substitui campos do ITEM com essa cadeia (None apaga o campo)
  verso        altera campos de todos os ITEMs do recorte com esse verso
  renomear     troca um nó em todas as cadeias do recorte
  acrescentar  acrescenta o ITEM dado se o recorte ainda não tem a cadeia
"""

from __future__ import annotations

import re
import sys
from datetime import date
from pathlib import Path

PROJETO = Path(__file__).resolve().parent.parent
ANOTACOES = PROJETO / "anotacoes"
REVISOES = PROJETO / "revisoes.md"

R_CONTEXTO = "a palavra está só no contexto e não é referente de pronome, sujeito oculto nem agente de passivo divino; o template não admite nó tirado do contexto (mesma regra da 2ª revisão)"
R_OUTRO_VERBO = "o nó é objeto de outro verbo, não do termo da família; APREENDE exige que B seja objeto do entender"
R_MARCADOR = "não há marcador gramatical para a relação; a ligação era interpretativa"

CORRECOES = [
    # --- 2Tm 2.7
    ("2tm2_7", "excluir", "kyrios -> EXERCE -> synesis", None,
     "o Senhor é quem dá o entendimento (CONCEDE, já anotado), não quem entende; EXERCE é o sujeito do entender"),
    ("2tm2_7", "excluir", "synesis -> RESULTA_EM -> noeo", None,
     "duplicava o mesmo par com relação contraditória; γάρ não é marcador de RESULTA_EM (ινα, εις, ωστε, του + infinitivo)"),
    ("2tm2_7", "trocar", "synesis -> ASSOCIA_SE_A -> noeo", {
        "chain": "noeo -> PROCEDE_DE -> synesis",
        "trecho_pt": "Considera o que digo; dê-te, pois, o Senhor entendimento",
        "trecho_gr": "νοει α λεγω δωη γαρ σοι ο κυριος συνεσιν",
        "evidencia": "considera (νοει) é seguido por γαρ (pois), que apresenta o entendimento (συνεσιν) dado pelo Senhor como fundamento do considerar",
        "nota": None},
     "os dois termos não estão coordenados; γάρ apresenta o dom como fundamento do imperativo (a confirmar)"),
    # --- Lc 8.10: γνῶναι é γινώσκω
    ("lc8_10", "excluir", "theos -> CONCEDE -> syniemi", None,
     "o dom (δεδοται) é γνωναι, de γινώσκω, que não é da família; a Almeida traduz os dois verbos por 'entender'"),
    ("lc8_10", "excluir", "syniemi -> APREENDE -> mysterion", None,
     "os mistérios são objeto de γνωναι (γινώσκω), não de συνιωσιν (três ITEMs iguais)"),
    ("lc8_10", "excluir", "syniemi -> RESULTA_EM -> blepo", None,
     "duplicava o par já anotado como ASSOCIA_SE_A; ver e entender são paralelos sob o mesmo ινα μη"),
    ("lc8_10", "trocar", "syniemi -> OPOE_SE_A -> loipos", {
        "chain": "loipos -> EXERCE -> syniemi",
        "trecho_pt": "aos outros, falo por parábolas, para que vendo, não vejam, e ouvindo, não entendam",
        "trecho_gr": "τοις δε λοιποις εν παραβολαις ινα βλεποντες μη βλεπωσιν και ακουοντες μη συνιωσιν",
        "evidencia": "os outros (τοις λοιποις) são o sujeito de não entendam (μη συνιωσιν) na oração final com ινα"},
     "a antítese (υμιν δε … τοις δε λοιποις) é entre os destinatários; dos outros, o texto diz que não entendem"),
    ("lc8_10", "acrescentar", "parabole -> RESULTA_EM -> syniemi", """ITEM @lc8_10
    verso: Lc 8.10
    forma_gr: συνιωσιν
    lema: syniemi
    termo_pt: entendam
    polaridade: negada
    trecho_pt: falo por parábolas, para que vendo, não vejam, e ouvindo, não entendam
    trecho_gr: εν παραβολαις ινα βλεποντες μη βλεπωσιν και ακουοντες μη συνιωσιν
    evidencia: o falar por parábolas (εν παραβολαις) tem como finalidade, pela oração com ινα μη, que não entendam (μη συνιωσιν); a relação vale para a falta de entendimento
    chain: parabole -> RESULTA_EM -> syniemi
END ITEM
""", "relação exigida pela regra de exaustividade: parábola está no recorte e ligada ao termo por ινα"),
    ("lc8_10", "verso", "Lc 8.10", {"polaridade": "negada", "termo_pt": "entendam", "nota": None},
     "συνιωσιν está em oração final negativa (ινα μη): negada; o termo é 'entendam', não 'entender' (γνωναι)"),
    # --- Mt 13.15: oração final negativa
    ("mt13_13-15", "verso", "Mt 13.15", {"polaridade": "negada"},
     "μηποτε é oração final negativa: negada pela regra do template; a mesma oração em At 28.27 já estava negada"),
    # --- coordenação, duplicatas e contradições
    ("mc12_33", "excluir", "synesis -> RESIDE_EM -> kardia", None,
     "inteligência e coração estão em série sob εξ (ASSOCIA_SE_A, já anotado); o texto não põe um como sede do outro"),
    ("rm1_21", "excluir", "asynetos -> RESULTA_EM -> skotizo", None,
     "contradizia IMPEDIDO_POR no mesmo par; não há marcador de RESULTA_EM (a confirmar qual das duas fica)"),
    ("rm1_21", "excluir", "asynetos -> PROCEDE_DE -> dialogismos", None, R_MARCADOR + " (και coordena as orações; ASSOCIA_SE_A com mataioo já anotado)"),
    ("rm10_19", "excluir", "asynetos -> ASSOCIA_SE_A -> ethnos", None,
     "o paralelo é entre ουκ εθνει e εθνει ασυνετω; depois da 1ª revisão virou o mesmo par já anotado como QUALIFICA"),
    ("rm10_19", "excluir", "asynetos -> OPOE_SE_A -> israel", None, R_MARCADOR + " (não há antítese explícita)"),
    ("rm10_19", "renomear", "parazeloo", "parorgizo",
     "επι εθνει ασυνετω rege παροργιω (G3949), não παραζηλωσω"),
    ("2co10_12", "excluir", "syniemi -> IMPEDIDO_POR -> synistemi", None,
     R_MARCADOR + "; o par já está anotado como EXERCE (os que se louvam são o sujeito)"),
    ("1co1_19", "excluir", "theos -> REMOVE -> synetos", None,
     "Deus aniquila a inteligência dos entendidos (theos -> REMOVE -> synesis, já anotado); remover os entendidos é inferência"),
    # --- agentes divinos sem base gramatical
    ("rm15_21", "excluir", "theos -> CONCEDE -> syniemi", None,
     "συνησουσιν é futuro ativo, não passivo divino; o texto não nomeia nem exige um agente que conceda"),
    ("rm15_21", "excluir", "syniemi -> PROCEDE_DE -> anangello", None, R_MARCADOR + " (as relativas são paralelas)"),
    ("rm1_31", "excluir", "theos -> REMOVE -> asynetos", None, "o agente (παρεδωκεν) está no v.28, fora do recorte, e não é exigido pela gramática do v.31"),
    ("rm1_31", "excluir", "asynetos -> PROCEDE_DE -> adokimos", None, R_CONTEXTO),
    # --- nós do contexto
    ("mc8_21", "excluir", "syniemi -> APREENDE -> artos", None, R_CONTEXTO),
    ("mc8_21", "excluir", "syniemi -> IMPEDIDO_POR -> poroo", None, R_CONTEXTO),
    ("mc8_21", "excluir", "syniemi -> RESIDE_EM -> kardia", None, R_CONTEXTO),
    ("mt15_10", "excluir", "syniemi -> APREENDE -> logos", None, R_CONTEXTO + " (συνιετε não tem objeto; λογον não está no recorte)"),
    ("mc7_14", "excluir", "syniemi -> APREENDE -> parabole", None, R_CONTEXTO),
    ("mc7_18", "excluir", "asynetos -> APREENDE -> parabole", None, R_CONTEXTO),
    ("mc7_18", "excluir", "asynetos -> OPOE_SE_A -> syniemi", None, "συνίημι não ocorre no recorte; ligava dois lemas da família sem base no texto"),
    # --- objeto de outro verbo
    ("lc18_34", "excluir", "syniemi -> APREENDE -> lego", None, R_OUTRO_VERBO + " (τα λεγομενα é objeto de εγινωσκον)"),
    ("rm3_11", "excluir", "syniemi -> APREENDE -> theos", None, R_OUTRO_VERBO + " (τον θεον é objeto de ο εκζητων)"),
    ("at13_7", "excluir", "synetos -> APREENDE -> logos", None, R_OUTRO_VERBO + " (τον λογον é objeto de ακουσαι)"),
    ("at13_7", "excluir", "synetos -> APREENDE -> theos", None, R_OUTRO_VERBO + " (του θεου qualifica a palavra que ele quer ouvir)"),
    ("at13_7", "excluir", "synetos -> RESULTA_EM -> epizeteo", None, R_MARCADOR + " (o adjetivo qualifica o varão; ουτος retoma o varão, sujeito de επεζητησεν)"),
    ("at13_7", "excluir", "synetos -> RESULTA_EM -> akouo", None, R_MARCADOR),
    ("mc8_17", "excluir", "syniemi -> APREENDE -> artos", None, R_OUTRO_VERBO + " (αρτους é objeto de εχετε, na oração de διαλογιζεσθε)"),
    ("mc8_17", "trocar", "syniemi -> RESIDE_EM -> kardia", {
        "chain": "syniemi -> IMPEDIDO_POR -> poroo -> RESIDE_EM -> kardia",
        "evidencia": "a pergunta não entendeis? (ουδε συνιετε) é seguida de ainda tendes vosso coração endurecido? (ετι πεπωρωμενην εχετε την καρδιαν υμων): o endurecimento (πεπωρωμενην) é predicado do coração (καρδιαν)",
        "nota": None},
     "o texto põe no coração o endurecimento, não o entender; cadeia de três nós como em Mc 6.52 (exemplo do template)"),
    # --- outras regras de nó
    ("mt13_19", "excluir", "syniemi -> RESIDE_EM -> kardia", None,
     "o que está no coração é o que foi semeado (το εσπαρμενον εν τη καρδια), não o entender"),
    ("mt13_19", "excluir", "syniemi -> IMPEDIDO_POR -> poneros", None,
     "o maligno vem depois da falta de entendimento (RESULTA_EM harpazo, já anotado); não a impede"),
    ("mt13_19", "excluir", "anthropos -> EXERCE -> syniemi", None,
     "o particípio substantivado (παντος ακουοντος … μη συνιεντος) não tem referente nomeado; mesma decisão de Rm 3.11 na 1ª revisão"),
    ("mt15_10", "excluir", "iesous -> EXERCE -> syniemi", None, "Jesus dá a ordem; quem deve entender é a multidão (ochlos -> EXERCE, já anotado)"),
    ("mt15_16", "excluir", "asynetos -> ASSOCIA_SE_A -> akmen", None, "advérbio (ακμην) não é nó pelo template"),
    ("lc2_47", "excluir", "synesis -> ASSOCIA_SE_A -> akouo", None, "os que ouviam são o sujeito de εξισταντο, não estão coordenados ao entendimento"),
    ("mt13_51", "excluir", "lego -> PROCEDE_DE -> syniemi", None, R_MARCADOR + " (a resposta 'Sim, Senhor' não tem vínculo sintático com συνηκατε)"),
    ("lc24_45", "excluir", "dianoigo -> RESULTA_EM -> syniemi", None,
     "verbos de abrir viram a relação (CONCEDE), não nós; iesous -> CONCEDE -> syniemi já anotado"),
    ("cl2_2", "excluir", "synesis -> APREENDE -> theos", None,
     "Deus está a duas palavras de distância (επιγνωσιν → μυστηριου → θεου); o template admite uma só intermediária"),
    ("cl2_2", "excluir", "synesis -> APREENDE -> christos", None,
     "Cristo está a duas palavras de distância (επιγνωσιν → μυστηριου → χριστου); o template admite uma só intermediária"),
]


def blocos(texto: str) -> list[str]:
    return re.split(r"(?=^ITEM @)", texto, flags=re.M)


def campo(bloco: str, nome: str) -> str:
    m = re.search(rf"^\s+{nome}:\s*(.*)$", bloco, re.M)
    return m.group(1).strip() if m else ""


def definir(bloco: str, nome: str, valor: str | None) -> str:
    if valor is None:
        return re.sub(rf"^\s+{nome}:.*\n", "", bloco, flags=re.M)
    if re.search(rf"^\s+{nome}:", bloco, re.M):
        return re.sub(rf"^(\s+{nome}:\s*).*$", lambda m: m.group(1) + valor, bloco, count=1, flags=re.M)
    return bloco.replace("END ITEM", f"    {nome}: {valor}\nEND ITEM", 1)


def main() -> int:
    registro = []
    for arq in sorted(ANOTACOES.glob("*.syn")):
        rid = arq.stem
        original = arq.read_text(encoding="utf-8")
        novas = []
        for b in blocos(original):
            if not b.startswith("ITEM @"):
                novas.append(b)
                continue
            excluir = False
            for (r_id, acao, chave, arg, motivo) in CORRECOES:
                if r_id != rid:
                    continue
                cadeia = campo(b, "chain")
                if acao == "excluir" and cadeia == chave:
                    registro.append((rid, f"`{cadeia}`", "(excluído)", motivo))
                    excluir = True
                    break
                if acao == "trocar" and cadeia == chave:
                    for nome, valor in arg.items():
                        b = definir(b, nome, valor)
                    registro.append((rid, f"`{cadeia}`", f"`{arg['chain']}`", motivo))
                elif acao == "renomear" and chave in [p.strip() for p in cadeia.split("->")][::2]:
                    nova = " -> ".join(arg if i % 2 == 0 and p.strip() == chave else p.strip()
                                       for i, p in enumerate(cadeia.split("->")))
                    b = definir(b, "chain", nova)
                    registro.append((rid, f"`{cadeia}`", f"`{nova}`", motivo))
                elif acao == "verso" and campo(b, "verso") == chave:
                    mudou = [n for n, v in arg.items() if (campo(b, n) or None) != v]
                    for nome, valor in arg.items():
                        b = definir(b, nome, valor)
                    if mudou:
                        registro.append((rid, f"`{cadeia}` ({', '.join(mudou)})",
                                         ", ".join(f"{n}: {arg[n] or '(apagado)'}" for n in mudou), motivo))
            if not excluir:
                novas.append(b)
        for (r_id, acao, chave, arg, motivo) in CORRECOES:
            if r_id == rid and acao == "acrescentar" and not any(
                    b.startswith("ITEM @") and campo(b, "chain") == chave for b in novas):
                novas[-1] = novas[-1].rstrip("\n") + "\n\n"
                novas.append(arg)
                registro.append((rid, "(sem ITEM)", f"`{chave}`", motivo))
        novo = "".join(novas)
        if novo != original:
            arq.write_text(novo, encoding="utf-8", newline="\n")

    if not registro:
        print("nada a aplicar (revisão já aplicada)")
        return 0
    linhas = [
        "", f"## Quinta revisão — regras do template ({date.today().isoformat()})", "",
        "Leitura integral das 186 relações antes de publicar o painel, feita na revisão assistida (Claude) "
        "e aplicada por `ferramentas/revisao5.py`. Cada linha cita a regra do template que motiva a "
        "correção. As marcadas \"a confirmar\" são interpretativas e ficam para o pesquisador.",
        "", "| Recorte | Antes | Depois | Motivo |", "|---|---|---|---|",
    ]
    linhas += [f"| {r} | {a} | {d} | {m} |" for r, a, d, m in registro]
    REVISOES.write_text(REVISOES.read_text(encoding="utf-8").rstrip("\n") + "\n" + "\n".join(linhas) + "\n",
                        encoding="utf-8", newline="\n")
    print(f"{len(registro)} correções aplicadas e registradas em revisoes.md")
    return 0


if __name__ == "__main__":
    sys.exit(main())
