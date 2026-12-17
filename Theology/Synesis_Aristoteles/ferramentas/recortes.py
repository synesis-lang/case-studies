"""Recortes do projeto synesis_ar: um arquivo TOML por recorte.

Uso:
    python ferramentas/recortes.py inicializar   # cria os recortes que faltam, a partir das ocorrências
    python ferramentas/recortes.py atualizar     # regenera os textos de todos os recortes
    python ferramentas/recortes.py atualizar recortes/en1142b34.toml

O recorte é a frase grega que contém a ocorrência (até o ponto final ou o
ponto de interrogação). Ocorrências na mesma frase formam um só recorte. O
contexto são as duas frases antes e depois, dentro do mesmo livro.

O pesquisador edita apenas a seção [recorte] de cada arquivo:
    inicio, fim   linhas de Bekker da primeira e da última linha do recorte.
                  Entram as frases que começam entre elas (inclusive).
    contexto      número de frases de contexto antes e depois.
    deslocar_en   (opcional) desloca o inglês N frases, quando as âncoras de Bekker
                  interpoladas pelo site erram a passagem (positivo = adiante).
    observacao    orientação do pesquisador; chega ao modelo.
Todo o resto é regenerado a partir do cache do leitor de Boyer (ver corpus.py).

O inglês é a tradução padrão do leitor para aquele livro, recortada pelas
âncoras de Bekker e ajustada a frases inteiras (ver textos.py).
"""

from __future__ import annotations

import json
import re
import sys
import tomllib
from pathlib import Path

import corpus
import textos

PROJETO = Path(__file__).resolve().parent.parent
RECORTES = PROJETO / "recortes"
CONTEXTO_PADRAO = 2

# Ordem das obras: a do leitor (lógica, física, biologia, metafísica, ética, política, retórica)
ORDEM_OBRAS = [
    "Cat", "Int", "APr", "APo", "Top", "SE", "Phys", "Cael", "GC", "Mete", "DM", "DA",
    "Sens", "Mem", "Somn", "Insomn", "DivSomn", "Long", "Juv", "Spir", "HA", "PA", "MA",
    "IA", "GA", "Col", "Aud", "Phgn", "Plant", "Mirab", "Mech", "Prob", "Lin", "Vent",
    "MXG", "Meta", "EN", "MM", "EE", "VV", "Pol", "Oec", "AthPol", "Rhet", "RhetAl", "Poet",
]

# Obras que a tradição considera espúrias ou de autoria discutida (rótulo do leitor).
AUTENTICIDADE = {
    "MM": "discutida", "Prob": "espúria", "RhetAl": "espúria", "Aud": "espúria",
    "Mirab": "espúria", "AthPol": "discutida", "Col": "espúria", "Phgn": "espúria",
    "Plant": "espúria", "Mech": "espúria", "Lin": "espúria", "Vent": "espúria",
    "MXG": "espúria", "DM": "espúria", "Spir": "espúria", "VV": "espúria",
    "Oec": "espúria",
}

ROMANOS = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X",
           "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX",
           "XXI", "XXII", "XXIII", "XXIV", "XXV", "XXVI", "XXVII", "XXVIII", "XXIX", "XXX",
           "XXXI", "XXXII", "XXXIII", "XXXIV", "XXXV", "XXXVI", "XXXVII", "XXXVIII"]

_REF = re.compile(r"^(\d+[ab]?)(\d+)$")


def separar_ref(bekker: str) -> tuple[str, int]:
    """'1142b34' -> ('1142b', 34). Colunas sem a/b (obras fora de Bekker) também servem."""
    m = re.match(r"^(.*?[a-z])(\d+)$", bekker) or _REF.match(bekker)
    if not m:
        raise ValueError(f"referência de Bekker inválida: {bekker}")
    return m.group(1), int(m.group(2))


def livros_da_obra(obra: str) -> list[int]:
    return corpus.obras_e_livros()[obra]


def referencia(obra: str, num: int, cap: str, faixa: str) -> str:
    unico = len(livros_da_obra(obra)) == 1
    livro = "" if unico else ROMANOS[num]
    lugar = ".".join(p for p in (livro, cap) if p)
    return f"{obra} {lugar}, {faixa}" if lugar else f"{obra} {faixa}"


def ordem(obra: str, num: int, bekker: str) -> list:
    col, linha = separar_ref(bekker)
    lv = textos.carregar(obra, num)
    return [ORDEM_OBRAS.index(obra) if obra in ORDEM_OBRAS else 99, num, lv.ordem.index(col), linha]


# ---------------------------------------------------------------------------

def _frases_do_recorte(lv: textos.Livro, inicio: str, fim: str, pular: int = 0) -> tuple[int, int]:
    """Índices da primeira e da última frase do recorte.

    Entram as frases que começam na linha `inicio` ou depois e terminam na
    linha `fim` ou antes. Se nenhuma couber (frase mais longa que a faixa),
    entram as frases que tocam a faixa. `pular` descarta as primeiras frases
    que começam na linha `inicio` (quando duas frases dividem a linha).
    """
    c1, n1 = separar_ref(inicio)
    c2, n2 = separar_ref(fim)
    a, _ = textos.posicao(lv, c1, n1)
    _, b = textos.posicao(lv, c2, n2)
    dentro = [i for i, (ini, fim_f) in enumerate(lv.frases) if ini >= a and fim_f <= b + 1]
    if not dentro:
        dentro = [i for i, (ini, fim_f) in enumerate(lv.frases) if fim_f > a and ini <= b]
    dentro = dentro[pular:] or dentro[-1:]
    return dentro[0], dentro[-1]


def montar(obra: str, num: int, inicio: str, fim: str, contexto: int, pular: int = 0,
           deslocar_en: int = 0) -> dict:
    lv = textos.carregar(obra, num)
    meta = corpus.metadados(obra, num)
    f1, f2 = _frases_do_recorte(lv, inicio, fim, pular)
    ini, fim_off = lv.frases[f1][0], lv.frases[f2][1]
    k1, k2 = max(0, f1 - contexto), min(len(lv.frases) - 1, f2 + contexto)
    cini, cfim = lv.frases[k1][0], lv.frases[k2][1]

    c1, n1 = textos.linha_de(lv, ini)
    cap = textos.capitulo(lv, c1, n1)
    faixa = textos.faixa(lv, ini, fim_off)
    cfaixa = textos.faixa(lv, cini, cfim)

    ocorrencias = []
    for o in corpus.ocorrencias_da_obra(obra, [num]):
        a, b = textos.posicao(lv, o["coluna"], o["linha"])
        da_linha = [t for t in lv.tokens if a <= t[0] <= b]
        alvo = da_linha[o["token"]]  # o índice do token desempata formas repetidas na linha
        assert alvo[2] == o["forma_gr"], (obra, o["bekker"], alvo, o["forma_gr"])
        if ini <= alvo[0] < fim_off:
            ocorrencias.append({
                "bekker": o["bekker"], "forma_gr": o["forma_gr"], "lema": o["lema"],
                "morfologia": o["morfologia"],
            })

    contexto_gr = " ".join(
        f"({textos.faixa(lv, a, a + 1)}) {lv.gr[a:b].strip()}" for a, b in lv.frases[k1:k2 + 1]
    )
    url = f"{corpus.SITE}/{obra}/book/{num}/" + (f"#ch-{num}-{cap}" if cap else "")
    return {
        "texto": {
            "referencia": referencia(obra, num, cap, faixa),
            "obra": meta["titulo"].split(",")[0] if meta["titulo"] else obra,
            "obra_gr": meta["titulo_gr"],
            "autenticidade": AUTENTICIDADE.get(obra, "autêntica"),
            "edicao_gr": meta["edicao_gr"],
            "tradutor": meta["tradutor"],
            "url": url,
            "gr": lv.gr[ini:fim_off].strip(),
            "en": textos.ingles(lv, ini, fim_off, deslocar_en),
            "contexto_referencia": referencia(obra, num, cap, cfaixa),
            "contexto_gr": contexto_gr,
            "contexto_en": textos.ingles(lv, cini, cfim, deslocar_en),
        },
        "ocorrencias": ocorrencias,
        "_limites": (textos.faixa(lv, ini, ini + 1), textos.faixa(lv, fim_off - 1, fim_off)),
    }


def _s(valor) -> str:
    if isinstance(valor, int):
        return str(valor)
    return json.dumps(valor, ensure_ascii=False)


def _escrever(caminho: Path, recorte: dict, dados: dict) -> None:
    t = dados["texto"]
    linhas = [
        f"# Recorte {t['referencia']} — projeto synesis_ar",
        "# [texto] e [[ocorrencias]] são regenerados do cache do leitor de Boyer por:",
        "#   python ferramentas/recortes.py atualizar",
        "",
        "[recorte]",
    ]
    for chave in ("id", "obra", "livro", "inicio", "fim", "pular", "deslocar_en", "contexto", "observacao"):
        if chave in ("pular", "deslocar_en") and not recorte.get(chave):
            continue
        linhas.append(f"{chave} = {_s(recorte[chave])}")
    linhas += ["", "[texto]"]
    for chave, valor in t.items():
        linhas.append(f"{chave} = {_s(valor)}")
    for o in dados["ocorrencias"]:
        linhas += ["", "[[ocorrencias]]"]
        for chave in ("bekker", "forma_gr", "lema", "morfologia"):
            linhas.append(f"{chave} = {_s(o[chave])}")
    caminho.write_text("\n".join(linhas) + "\n", encoding="utf-8")





def inicializar() -> None:
    RECORTES.mkdir(exist_ok=True)
    existentes = set()
    for arq in RECORTES.glob("*.toml"):
        with arq.open("rb") as f:
            r = tomllib.load(f)
        for o in r.get("ocorrencias", []):
            existentes.add((r["recorte"]["obra"], o["bekker"], o["forma_gr"]))
    # O recorte é a frase que contém a palavra; frases contíguas com ocorrência
    # formam um só recorte, como os versículos contíguos no projeto do NT.
    grupos: list[tuple[str, int, list[int]]] = []
    for o in corpus.todas_ocorrencias():
        if (o["obra"], o["bekker"], o["forma_gr"]) in existentes:
            continue
        lv = textos.carregar(o["obra"], o["livro"])
        a, b = textos.posicao(lv, o["coluna"], o["linha"])
        token = [t for t in lv.tokens if a <= t[0] <= b][o["token"]]
        fi = textos.frase_de(lv, token[0])
        if grupos and grupos[-1][:2] == (o["obra"], o["livro"]) and fi - grupos[-1][2][-1] <= 1:
            if fi != grupos[-1][2][-1]:
                grupos[-1][2].append(fi)
        else:
            grupos.append((o["obra"], o["livro"], [fi]))

    criados = 0
    for obra, num, frases in grupos:
        lv = textos.carregar(obra, num)
        f_ini, f_fim = lv.frases[frases[0]][0], lv.frases[frases[-1]][1]
        inicio = textos.ref(*textos.linha_de(lv, f_ini))
        fim = textos.ref(*textos.linha_de(lv, f_fim - 1))
        linha_ini, _ = textos.posicao(lv, *textos.linha_de(lv, f_ini))
        pular = sum(1 for a2, _ in lv.frases if linha_ini <= a2 < f_ini)
        o = {"obra": obra, "livro": num}
        dados = montar(obra, num, inicio, fim, CONTEXTO_PADRAO, pular)
        rid = f"{o['obra'].lower()}{inicio}"
        sufixo = ord("b")
        while (RECORTES / f"{rid}.toml").exists():
            rid = f"{o['obra'].lower()}{inicio}{chr(sufixo)}"
            sufixo += 1
        recorte = {"id": rid, "obra": o["obra"], "livro": o["livro"], "inicio": inicio,
                   "fim": fim, "pular": pular, "contexto": CONTEXTO_PADRAO, "observacao": ""}
        _escrever(RECORTES / f"{rid}.toml", recorte, dados)
        for oc in dados["ocorrencias"]:
            existentes.add((o["obra"], oc["bekker"], oc["forma_gr"]))
        criados += 1
        print(f"  {rid}: {dados['texto']['referencia']} ({len(dados['ocorrencias'])} ocorrência(s))")
    print(f"{criados} recorte(s) criado(s)")


def atualizar(arquivos: list[str]) -> None:
    caminhos = [Path(a) for a in arquivos] or sorted(RECORTES.glob("*.toml"))
    for caminho in caminhos:
        with caminho.open("rb") as f:
            recorte = tomllib.load(f)["recorte"]
        if caminho.stem != recorte["id"]:
            print(f"  {caminho.name}: o nome do arquivo difere do id {recorte['id']!r}")
        dados = montar(recorte["obra"], recorte["livro"], recorte["inicio"], recorte["fim"],
                       recorte.get("contexto", CONTEXTO_PADRAO), recorte.get("pular", 0),
                       recorte.get("deslocar_en", 0))
        _escrever(caminho, recorte, dados)
        print(f"  {caminho.name}: {dados['texto']['referencia']} ({len(dados['ocorrencias'])} ocorrência(s))")


if __name__ == "__main__":
    comando = sys.argv[1] if len(sys.argv) > 1 else ""
    if comando == "inicializar":
        inicializar()
    elif comando == "atualizar":
        atualizar(sys.argv[2:])
    else:
        print(__doc__)
        sys.exit(2)
