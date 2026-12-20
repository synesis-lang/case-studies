"""Transforma as anotações brutas do modelo em anotacoes/, aplicando só regras mecânicas.

    python ferramentas/completar.py            # brutas/ -> anotacoes/
    python ferramentas/completar.py --relatorio

O que faz, sempre a partir do recorte e nunca por julgamento:
  - preenche passage, forma_he, translit, termo_kjv e trecho_he;
  - separa em dois ITEMs a cadeia A -> R -> lema -> S -> B;
  - troca o nome do nó quando o modelo escreveu a forma do texto em vez do lema;
  - põe na ordem da definição a cadeia que veio invertida (o agente antes, o destinatário depois);
  - ordena INCIDE_SOBRE a partir do verbo, e o genitivo pelo estado construto: em "caminho da paz", paz qualifica
    caminho; em "a paz dos ímpios", os ímpios a têm (EXERCE);
  - acrescenta as relações de complementos.json, escritas na revisão assistida para ocorrências que ficaram sem nenhuma;
  - marca [implícito] quando o nó não está escrito no versículo, e só nesse caso;
  - corrige o trecho da KJV que difere do texto por maiúscula, apóstrofo ou pontuação;
  - descarta, e lista em descartes.json, a relação cujo nó não existe no recorte ou que não passa pelo lema.
Atenção: reescreve anotacoes/. Depois que a revisão começar, edite anotacoes/ e não rode de novo.
"""
import collections
import json
import re
import sys

from syn import PROJETO, gravar, ler, recorte

AGENTE_ANTES = {"CONCEDE", "REMOVE", "EXERCE", "DESEJA", "ANUNCIA"}        # A é o agente; B, a palavra da raiz
LEMA_ANTES = {"DIRIGE_SE_A", "ASSOCIA_SE_A", "OPOE_SE_A"}  # A é a palavra da raiz
COMPLEMENTOS = json.loads((PROJETO / "complementos.json").read_text(encoding="utf-8")) if (PROJETO / "complementos.json").exists() else {}
ENUMS = {"polaridade": {"afirmada", "negada", "interrogada", "ordenada", "desejada"}, "alcance": {"aberto", "delimitado"}}


def trecho_kjv(q: str, texto: str, termo: str):
    q = q.strip().strip('"“”').strip()
    segs, saida, pos = [s.strip() for s in q.split("[...]") if s.strip()], [], 0
    for s in segs:
        s = s.replace("’", "'")
        m = re.search(r"\s+".join(map(re.escape, re.sub(r"[.,;:!?]+$", "", s).split())), texto[pos:], re.I)
        if not m:
            return None
        saida.append(texto[pos + m.start():pos + m.end()])
        pos += m.end()
    return " [...] ".join(saida) if saida else None


def clausula(texto: str, termo: str) -> str:
    m = re.search(rf"\b{re.escape(termo)}\b", texto, re.I) if termo else None
    if not m:
        return texto
    e = max(texto.rfind(c, 0, m.start()) for c in ";:.") + 1
    d = min([i for i in (texto.find(c, m.end()) for c in ";:.") if i >= 0] or [len(texto)])
    return texto[e:d].strip()


def trecho_he(r: dict, n: int, nos: list[str]) -> str:
    """Da ocorrência à palavra ligada; se a distância passa de oito palavras, só os dois pontos."""
    ws, pontos = r["palavras_he"], {n}
    for x in nos:
        if x in r["nos"]:
            pontos.add(min(r["nos"][x], key=lambda p: abs(p - n)))
    a, b = min(pontos), max(pontos)
    junta = lambda i, j: re.sub("־ ", "־", " ".join(x for k, x in ws.items() if i <= k <= j)).rstrip("׃ ־")
    if b - a <= 8:
        return junta(a, b)
    return " [...] ".join(junta(p, p) for p in sorted(pontos))


def pela_morfologia(r: dict, lema: str, n: int, c: list[str]) -> list[str]:
    a, rel, b = c
    outro = b if a == lema else a
    eu = next((m for m in r["morf"].get(lema, []) if m[0] == n), (n, "", False))
    perto = min(r["morf"].get(outro, []), key=lambda m: abs(m[0] - n), default=None)
    if perto is None:
        return c
    p, morf, suf = perto
    if rel == "INCIDE_SOBRE" and eu[1].startswith("N") and morf.startswith("V"):
        return [outro, rel, lema]
    if rel == "QUALIFICA" and eu[1].startswith("N") and morf.startswith("N"):
        if morf.endswith("c") and not suf and 0 < n - p <= 2:
            return [lema, rel, outro]
        if eu[1].endswith("c") and not eu[2] and 0 < p - n <= 2:
            return [outro, "EXERCE", lema]
    return c


def main() -> int:
    conta, descartes = collections.Counter(), []
    destino = PROJETO / "anotacoes"
    destino.mkdir(exist_ok=True)
    total = 0
    for arq in sorted((PROJETO / "recortes").glob("*.toml")):
        rid = arq.stem
        r = recorte(rid)
        bruto = PROJETO / "brutas" / f"{rid}.syn"
        itens = ler(bruto) if bruto.exists() else []
        ocs = {o["palavra"]: o for o in r["ocorrencias"]}
        saida, vistos, cabeca = [], set(), {}
        def jogar(i, c, motivo):
            descartes.append({"recorte": rid, "cadeia": " -> ".join(c), "motivo": motivo, "evidencia": i.get("evidencia", "")})
            conta["descartada: " + motivo] += 1
        for i in itens:
            num = re.sub(r"\D", "", i.get("palavra", ""))
            o = ocs.get(int(num)) if num else None
            if o is None:
                mesmos = [x for x in ocs.values() if x["lema"] == i.get("lema")]
                if len(mesmos) != 1:
                    for c in i["chain"]:
                        jogar(i, c, "ocorrência não identificada")
                    continue
                o = mesmos[0]
                conta["ocorrência corrigida pelo lema"] += 1
            lema, n = o["lema"], o["palavra"]
            cadeias = []
            for c in i["chain"]:
                if len(c) % 2 == 0 or len(c) < 3:
                    jogar(i, c, "cadeia malformada")
                elif len(c) > 3 and lema in c[2:-2:2]:
                    cadeias += [c[k:k + 3] for k in range(0, len(c) - 2, 2)]
                    conta["cadeia separada"] += 1
                elif len(c) > 3:
                    cadeias += [c[:3]] if c[0] == lema else [c[-3:]]
                    conta["cadeia longa reduzida ao passo que toca o lema"] += 1
                else:
                    cadeias.append(c)
            for a, rel, b in cadeias:
                par = []
                for x in (a, b):
                    if x != lema and x not in r["nos"] and x not in r["fora"]:
                        pos = r["formas"].get(x) or r["formas"].get(x.replace("yhvh", "YHWH"))
                        alvo = next((k for k, ps in r["nos"].items() if pos in ps), None)
                        alvo = alvo or next((k for k in [*r["nos"], *r["fora"]] if k.split("_")[0] == x.split("_")[0].lower()), None)
                        if alvo:
                            conta["nó corrigido da forma para o lema"] += 1
                            x = alvo
                    par.append(x)
                a, b = par
                c = [a, rel, b]
                if lema not in (a, b):
                    jogar(i, c, "não passa pelo lema"); continue
                if a == b:
                    jogar(i, c, "liga a palavra a si mesma"); continue
                ruim = [x for x in (a, b) if x != lema and x not in r["nos"] and x not in r["fora"]]
                if ruim:
                    jogar(i, c, "nó fora do recorte"); continue
                if (rel in AGENTE_ANTES and a == lema) or (rel in LEMA_ANTES and b == lema):
                    c = [b, rel, a]
                    conta["direção posta na ordem da definição"] += 1
                novo_c = pela_morfologia(r, lema, n, c)
                if novo_c != c:
                    conta["genitivo ou objeto posto pela morfologia"] += 1
                    c = novo_c
                if (n, *c) in vistos:
                    conta["repetida"] += 1; continue
                vistos.add((n, *c))
                outro = c[2] if c[0] == lema else c[0]
                termo = o["termo_kjv"] or i.get("termo_kjv", "")
                t = trecho_kjv(i.get("trecho_kjv", ""), r["texto"]["kjv"], termo)
                if t is None:
                    t = clausula(r["texto"]["kjv"], termo); conta["trecho refeito"] += 1
                ev = re.sub(r"^\W*\[?impl[íi]cito\]?\W*", "", i.get("evidencia", ""), flags=re.I)
                if outro not in r["nos"]:
                    ev = "[implícito] " + ev
                base = cabeca.setdefault(n, i)          # os campos da ocorrência são os do primeiro ITEM dela
                novo = {"verso": o["verso"], "passage": r["recorte"]["passage"], "palavra": n, "forma_he": o["forma_he"], "translit": o["translit"],
                        "lema": lema, "termo_kjv": termo or "[sem correspondente]", "polaridade": base.get("polaridade"), "alcance": base.get("alcance"),
                        "situacao": base.get("situacao", "").rstrip("."), "trecho_kjv": t, "trecho_he": trecho_he(r, n, [outro]),
                        "evidencia": ev, "chain": [c], "nota": i.get("nota"), "estado": "proposed"}
                for k, v in ENUMS.items():
                    if novo[k] not in v:
                        conta[f"{k} inválida"] += 1
                        novo[k] = "afirmada" if k == "polaridade" else "aberto"
                saida.append(novo)
        for x in COMPLEMENTOS.get(rid, []):
            o = ocs[x["palavra"]]
            for rel in x["cadeias"]:
                c = rel["cadeia"].split(" -> ")
                outro = c[2] if c[0] == o["lema"] else c[0]
                assert o["lema"] in c and (outro in r["nos"] or outro in r["fora"]), (rid, c)
                saida.append({"verso": o["verso"], "passage": r["recorte"]["passage"], "palavra": o["palavra"], "forma_he": o["forma_he"], "translit": o["translit"],
                              "lema": o["lema"], "termo_kjv": o["termo_kjv"] or x.get("termo_kjv") or "[sem correspondente]", "polaridade": x["polaridade"], "alcance": x["alcance"],
                              "situacao": x["situacao"], "trecho_kjv": x["trecho_kjv"], "trecho_he": trecho_he(r, o["palavra"], [outro]),
                              "evidencia": ("" if outro in r["nos"] else "[implícito] ") + rel["evidencia"], "chain": [c], "nota": x.get("nota"),
                              "estado": "revised", "revisao": "Revisão assistida (Claude, 2026-12-20): relação acrescentada; o modelo deixou a ocorrência sem nenhuma"})
                assert x["trecho_kjv"] in r["texto"]["kjv"], rid
                conta["acrescentada de complementos.json"] += 1
        saida.sort(key=lambda i: i["palavra"])
        falta = [n for n in ocs if n not in {i["palavra"] for i in saida}]
        if falta:
            conta["ocorrência sem relação"] += len(falta)
            descartes.append({"recorte": rid, "motivo": "ocorrência sem relação", "palavras": falta})
        total += len(saida)
        if "--relatorio" not in sys.argv:
            gravar(destino / f"{rid}.syn", rid, saida)
    (PROJETO / "descartes.json").write_text(json.dumps(descartes, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{total} relações")
    for k, v in conta.most_common():
        print(f"  {v:5} {k}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
