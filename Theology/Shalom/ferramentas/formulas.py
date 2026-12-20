"""Textos idênticos recebem anotação idêntica, e nenhuma evidência fica vazia.

    python ferramentas/formulas.py      # depois de revisar.py aplicar

Em Números 7 o mesmo versículo se repete para doze ofertantes. O modelo anotou cada um de um jeito; aqui os doze
recebem as mesmas relações: o tipo de sacrifício, quem oferta e os quatro animais listados.
"""
from completar import trecho_he
from syn import PROJETO, gravar, ler, recorte

OFERTANTES = dict(zip(range(17, 84, 6), "nachshon netanel eliav elitsur shelumiel elyasaf elishama gamliel avidan achiezer pagiel achira".split()))
ANIMAIS = {"baqar": ("baqar shenayim", "dois bois"), "ayil": ("elim chamishah", "cinco carneiros"),
           "atud": ("atudim chamishah", "cinco bodes"), "keves": ("kevasim bene shanah chamishah", "cinco cordeiros de um ano")}
EVIDENCIAS = {  # correções da revisão automática que vieram sem motivo
    ("1rs_15_14", "levav"): "«levav asa hayah shalem»: shalem é dito do coração de Asa.",
    ("1rs_2_6", "yarad"): "«velo tored sevato beshalom»: em paz é o modo de descer ao sheol, aqui negado.",
    ("2cr_7_7", "chelev"): "«chelve hashelamim»: genitivo; a gordura é a das ofertas pacíficas.",
    ("am_5_22", "navat"): "«veshelem meriekhem lo abit»: a oferta é o objeto de olhar, aqui negado.",
    ("jr_38_22", "ish"): "«anshe shelomekha»: genitivo; são os homens da tua paz, os amigos.",
    ("lv_3_6", "zevach"): "«lezevach shelamim»: genitivo; diz o tipo de sacrifício.",
    ("ml_2_6", "halakh_v"): "«beshalom uvemishor halakh iti»: em paz é o modo de andar com Deus.",
}


def main() -> None:
    for v, nome in OFERTANTES.items():
        rid = f"nm_7_{v}"
        r, arq = recorte(rid), PROJETO / "anotacoes" / f"nm_7_{v}.syn"
        base = {k: x for k, x in ler(arq)[0].items() if k not in ("nota", "revisao")}
        rel = [(["shelem", "QUALIFICA", "zevach"], "«zevach hashelamim»: genitivo; diz o tipo de sacrifício."),
               ([nome, "EXERCE", "shelem"], "«zeh qarban»: o versículo termina dizendo de quem é a oferta.")]
        rel += [(["shelem", "ASSOCIA_SE_A", a], f"«{he}»: {pt}, na lista do que compõe a oferta.") for a, (he, pt) in ANIMAIS.items()]
        itens = []
        for c, ev in rel:
            outro = c[2] if c[0] == "shelem" else c[0]
            assert outro in r["nos"], (rid, outro)
            itens.append({**base, "chain": [c], "trecho_kjv": r["texto"]["kjv"], "trecho_he": trecho_he(r, int(base["palavra"]), [outro]), "evidencia": ev,
                          "estado": "revised", "revisao": "Fórmula repetida em Números 7.17-83: mesma anotação nos doze versículos"})
        gravar(arq, rid, itens)
    vazias = 0
    for p in sorted((PROJETO / "anotacoes").glob("*.syn")):
        itens = ler(p)
        for i in itens:
            if not i.get("evidencia"):
                a, _, b = i["chain"][0]
                i["evidencia"] = EVIDENCIAS[(p.stem, b if a == i["lema"] else a)]
                vazias += 1
        if any(i.get("evidencia") for i in itens):
            gravar(p, p.stem, itens)
    rev, titulo = PROJETO / "revisoes.md", "## Números 7.17-83"
    texto = rev.read_text(encoding="utf-8")
    if titulo not in texto:
        rev.write_text(texto + f"\n{titulo}\n\nO mesmo versículo se repete para doze ofertantes. As relações da tabela acima foram trocadas por seis iguais em "
                       "todos: tipo de sacrifício, quem oferta e os quatro animais (`ferramentas/formulas.py`).\n", encoding="utf-8", newline="\n")
    print(len(OFERTANTES), "versículos de Números 7 iguais;", vazias, "evidências preenchidas")


if __name__ == "__main__":
    main()
