"""Escreve shalom_at.syno: um bloco por lema que aparece nas cadeias.

    python ferramentas/ontologia.py

Lema e Strong vêm do hebraico. A definição é a soma das relações anotadas, escrita por regra, sem modelo e sem
léxico. O modelo só traduz o sentido para o português e escolhe a categoria de desenho; o resultado fica em
glosas.json, que pode ser corrigido à mão: o que está lá não é perguntado de novo.
"""
import collections
import csv
import json
import re
import tomllib

from modelo import em_paralelo, perguntar
from recortes import CACHE, CFG, strong_de
from syn import PROJETO, ler

ROTULOS = {"CONCEDE": ("dá ou faz", "é dado ou feito por"), "REMOVE": ("tira ou desfaz", "é tirado ou desfeito por"), "EXERCE": ("tem ou pratica", "é de ou é praticado por"),
           "DESEJA": ("deseja ou pergunta por", "é desejado ou perguntado por"), "ANUNCIA": ("anuncia", "é anunciado por"),
           "INCIDE_SOBRE": ("incide sobre", "é pago, completado ou oferecido em"), "DIRIGE_SE_A": ("dirige-se a", "recebe"), "RESIDE_EM": ("está em", "é lugar de"),
           "QUALIFICA": ("qualifica", "é qualificado por"), "ASSOCIA_SE_A": ("associa-se a", "associa-se a"), "OPOE_SE_A": ("opõe-se a", "opõe-se a"),
           "PROCEDE_DE": ("procede de", "é origem de"), "RESULTA_EM": ("resulta em", "resulta de"), "IMPEDIDO_POR": ("é impedido por", "impede"), "MEIO_DE": ("é modo ou meio de", "dá-se em")}
FAMILIA = {"shalom": "paz, bem-estar", "shalam": "completar, pagar", "shalem": "inteiro, íntegro", "shelem": "oferta pacífica", "shillum": "retribuição",
           "shillem": "recompensa", "shillumah": "paga, castigo", "shalmonim": "presentes, suborno", "shelam": "paz (aramaico)", "shelem_ar": "completar (aramaico)"}


def categorias() -> dict:
    s = (PROJETO / "shalom_at.synt").read_text(encoding="utf-8")
    b = s[s.index("FIELD categoria"):]
    return {m[1]: m[2].strip() for m in re.finditer(r"^ {8}(\w+):\s+(.*)$", b[b.index("VALUES"):b.index("END VALUES")], re.M)}


def main() -> None:
    nos = json.loads((PROJETO / "nos.json").read_text(encoding="utf-8"))
    uso = collections.defaultdict(lambda: collections.defaultdict(lambda: collections.defaultdict(set)))
    for p in sorted((PROJETO / "anotacoes").glob("*.syn")):
        for i in ler(p):
            a, rel, b = i["chain"][0]
            if i["estado"] == "to_confirm":
                uso[a], uso[b]
                continue
            uso[a][(rel, 0)][b].add(i["verso"])
            uso[b][(rel, 1)][a].add(i["verso"])
    # sentidos em inglês, para traduzir
    quero, sent = {nos[n]["strong"].lstrip("H") for n in uso}, collections.defaultdict(collections.Counter)
    nomes_n = collections.Counter()
    with (CACHE / CFG["macula"]["arquivo"]).open(encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f, delimiter="\t", quoting=csv.QUOTE_NONE):
            s = strong_de(r)
            if s in quero:
                sent[s][re.sub(r"[\[\](){}]", "", r["english"] or r["gloss"]).replace(".", " ")] += 1
                nomes_n[s] += 1 if r["type"] == "proper" else -1
    nomes = {s for s, n in nomes_n.items() if n > 0}
    arq = PROJETO / "glosas.json"
    gl = json.loads(arq.read_text(encoding="utf-8")) if arq.exists() else {}
    cats = categorias()
    falta = [n for n in sorted(uso) if n not in gl and n not in FAMILIA]
    esq = {"type": "object", "required": ["lemas"], "properties": {"lemas": {"type": "array", "items": {"type": "object", "required": ["n", "glosa", "categoria"],
           "properties": {"n": {"type": "integer"}, "glosa": {"type": "string"}, "categoria": {"enum": [c for c in cats if c != "familia"]}}}}}}
    sis = ("Traduza para o português do Brasil o sentido de lemas da Bíblia Hebraica e escolha a categoria de cada um. `glosa`: forma de dicionário, uma a três palavras, minúscula "
           "(verbo no infinitivo, substantivo no singular); nome próprio de pessoa ou lugar na forma usual das Bíblias em português, com maiúscula (Davi, Jerusalém, Hirão). "
           "YHWH é 'Senhor'. Categorias:\n" + "\n".join(f"- {k}: {v}" for k, v in cats.items() if k != "familia"))

    def lote(ns):
        t = "\n".join(f"{k}. {nos[n]['he']} ({n}), {nos[n]['classe']}{', nome próprio' if nos[n]['strong'].lstrip('H') in nomes else ''}: "
                      + "; ".join(g for g, _ in sent[nos[n]["strong"].lstrip("H")].most_common(5)) for k, n in enumerate(ns, 1))
        r = perguntar(sis, t, esq) or {"lemas": []}
        return {ns[x["n"] - 1]: {"glosa": x["glosa"].strip(), "categoria": x["categoria"]} for x in r["lemas"] if 0 < x["n"] <= len(ns)}
    for r in em_paralelo(lote, [falta[k:k + 20] for k in range(0, len(falta), 20)]):
        gl.update(r)
    for n in gl:
        if n in nos:
            gl[n]["proprio"] = nos[n]["strong"].lstrip("H") in nomes
            if gl[n]["proprio"]:
                gl[n]["glosa"] = gl[n]["glosa"][:1].upper() + gl[n]["glosa"][1:]
    arq.write_text(json.dumps(dict(sorted(gl.items())), ensure_ascii=False, indent=0) + "\n", encoding="utf-8", newline="\n")

    def rot(n):
        return FAMILIA.get(n, gl.get(n, {}).get("glosa", n)).split(",")[0]
    blocos = []
    for n in sorted(uso):
        partes = []
        for (rel, lado), outros in sorted(uso[n].items(), key=lambda kv: -sum(map(len, kv[1].values()))):
            top = sorted(outros.items(), key=lambda kv: (-len(kv[1]), kv[0]))
            lista = ", ".join(f"{rot(o)}" + (f" ({len(v)})" if len(v) > 1 else "") for o, v in top[:6]) + (f" e mais {len(top) - 6}" if len(top) > 6 else "")
            partes.append(f"{ROTULOS[rel][lado]} {lista}")
        d = ("; ".join(partes) + ".") if partes else "Só aparece em relações ainda a confirmar."
        g = FAMILIA.get(n) or gl.get(n, {}).get("glosa") or n
        blocos.append(f"ONTOLOGY {n}\n    lema_he: {nos[n]['he']}\n    strong: {nos[n]['strong']}\n    glosa_pt: {g}\n    definicao: {d[0].upper() + d[1:]}\n"
                      f"    categoria: {'familia' if n in FAMILIA else gl.get(n, {}).get('categoria', 'obra')}\nEND ONTOLOGY\n")
    (PROJETO / "shalom_at.syno").write_text("\n".join(blocos), encoding="utf-8", newline="\n")
    print(len(blocos), "lemas;", sum(n not in gl and n not in FAMILIA for n in uso), "sem glosa")


if __name__ == "__main__":
    main()
