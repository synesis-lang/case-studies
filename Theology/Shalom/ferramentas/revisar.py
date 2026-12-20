"""Revisão automática: o modelo, agora com raciocínio, confere cada relação e corrige a que não se sustenta.

    python ferramentas/revisar.py            # pergunta o que falta; respostas em revisao_auto.json
    python ferramentas/revisar.py aplicar    # leva as respostas para anotacoes/ e escreve revisoes.md

Regras de aplicação:
  sustenta                      a relação fica como está (proposed)
  duvida                        fica, marcada to_confirm, com o motivo
  nao_sustenta, com correção    é trocada pela corrigida (revised), com o motivo
  nao_sustenta, sem correção    sai das anotações e fica em revisoes.md, com o motivo
  nova                          relação direta que faltava (revised)
Uma ocorrência nunca fica sem relação: se todas cairiam, elas ficam, marcadas to_confirm.
É o mesmo modelo da anotação: a revisão melhora o resultado, mas não substitui a do pesquisador.
"""
import collections
import json
import sys

from completar import pela_morfologia, trecho_he
from modelo import em_paralelo, perguntar
from syn import PROJETO, gravar, ler, recorte

ARQ = PROJETO / "revisao_auto.json"
SINT = (PROJETO / "shalom_at.synt").read_text(encoding="utf-8")
DEFS = SINT[SINT.index("RELATIONS\n") + 10:SINT.index("END RELATIONS")]
RELS = [l.split(":")[0].strip() for l in DEFS.splitlines() if ":" in l]
SISTEMA = f"""Você revisa relações gramaticais anotadas num versículo da Bíblia Hebraica. Cada relação é A -> RELAÇÃO -> B, entre lemas hebraicos, e um dos dois é sempre o lema da ocorrência estudada.
Definições:
{DEFS}
Para cada relação, dê o veredito:
- sustenta: a frase liga A e B desse modo e nessa direção, segundo a definição, entendida com largueza razoável;
- duvida: depende de interpretação;
- nao_sustenta: a relação está errada (outra relação, direção trocada, sem vínculo, ou o que se diz é de outra palavra).
Quando nao_sustenta, escreva em `correcao` a relação certa ENTRE O LEMA DA OCORRÊNCIA e a palavra que a gramática de fato liga a ele, se houver; senão, null. Quando sustenta ou duvida, `correcao` é null.
Em `novas`, acrescente no máximo duas relações diretas e evidentes que faltem (quem dá, deseja, tem ou paga; a quem; o que é pago; o que vem coordenado). Cada nova tem o lema da ocorrência como um dos dois nós, e `palavra` é o número dessa ocorrência. Se nada falta, lista vazia. Nunca repita relação já listada.
Regras: CONCEDE, REMOVE, DESEJA e ANUNCIA têm o agente primeiro e o lema da ocorrência depois. INCIDE_SOBRE parte de um verbo. "X da paz": paz QUALIFICA X. "A paz de X": X EXERCE paz. Saudar, perguntar por alguém e despedir são DESEJA, com DIRIGE_SE_A para quem recebe. "Íntegro com Deus" é DIRIGE_SE_A.
Use só nomes marcados com NÓ ou os referentes. A negação não invalida a relação. Não use doutrina. `motivo`: uma frase curta em português citando as palavras do texto; vazio quando sustenta."""


def esquema(nos, pals):
    cad = {"type": "object", "required": ["de", "rel", "para"], "properties": {"de": {"enum": nos}, "rel": {"enum": RELS}, "para": {"enum": nos}}}
    return {"type": "object", "required": ["relacoes", "novas"], "properties": {
        "relacoes": {"type": "array", "items": {"type": "object", "required": ["n", "veredito", "motivo", "correcao"], "properties": {
            "n": {"type": "integer"}, "veredito": {"enum": ["sustenta", "duvida", "nao_sustenta"]}, "motivo": {"type": "string"},
            "correcao": {"anyOf": [cad, {"type": "null"}]}}}},
        "novas": {"type": "array", "maxItems": 2, "items": {"type": "object", "required": ["palavra", "cadeia", "motivo"], "properties": {
            "palavra": {"enum": pals}, "cadeia": cad, "motivo": {"type": "string"}}}}}}


def chave(i) -> str:
    return f"{i['palavra']}|{' -> '.join(i['chain'][0])}"


def revisar(rid):
    r, itens = recorte(rid), ler(PROJETO / "anotacoes" / f"{rid}.syn")
    ocs = "\n".join(f"palavra {o['palavra']}: {o['translit']}, lema {o['lema']}, na KJV '{o['termo_kjv']}'" for o in r["ocorrencias"])
    t = (f"{r['texto']['referencia']}\nKJV: {r['texto']['kjv']}\nTransliteração: {r['texto']['translit']}\nContexto: {r['texto']['contexto_kjv']}\n\nPalavras:\n"
         + "\n".join(r["palavras"]["lista"]) + f"\nReferentes fora do versículo: {', '.join(sorted(r['fora'])) or 'nenhum'}\n\nOcorrências estudadas:\n{ocs}"
         + "\n\nRelações:\n" + "\n".join(f"{n}. (palavra {i['palavra']}) {' -> '.join(i['chain'][0])}" for n, i in enumerate(itens, 1)))
    resp = perguntar(SISTEMA, t, esquema(sorted({*r["nos"], *r["fora"]}), [o["palavra"] for o in r["ocorrencias"]]), "low", 9000)
    if not resp:
        return rid, None
    v = {x["n"]: x for x in resp["relacoes"]}
    return rid, {"relacoes": {chave(i): {k: v[n][k] for k in ("veredito", "motivo", "correcao")} for n, i in enumerate(itens, 1) if n in v}, "novas": resp["novas"]}


def aplicar() -> int:
    feito, conta, reg = json.loads(ARQ.read_text(encoding="utf-8")), collections.Counter(), []
    for p in sorted((PROJETO / "anotacoes").glob("*.syn")):
        rid, r, itens = p.stem, recorte(p.stem), ler(p)
        resp = feito.get(rid)
        if not resp:
            conta["recorte sem revisão"] += 1
            continue
        lemas = {str(o["palavra"]): o["lema"] for o in r["ocorrencias"]}

        def valida(c, pal):
            c, lema = [c["de"], c["rel"], c["para"]], lemas.get(str(pal))
            if lema not in (c[0], c[2]) or c[0] == c[2]:
                return None
            if c[1] in ("CONCEDE", "REMOVE", "DESEJA", "ANUNCIA", "EXERCE") and c[2] != lema:
                return None
            if c[1] == "INCIDE_SOBRE" and not any(m[1].startswith("V") for m in r["morf"].get(c[0], [])):
                return None
            return pela_morfologia(r, lema, int(pal), c)

        def novo(base, c, motivo, marca):
            outro = c[2] if c[0] == base["lema"] else c[0]
            return {**base, "chain": [c], "trecho_he": trecho_he(r, int(base["palavra"]), [outro]), "nota": None, "estado": "revised",
                    "trecho_kjv": r["texto"]["kjv"] if len(r["texto"]["kjv"]) < 160 else base["trecho_kjv"],
                    "evidencia": ("" if outro in r["nos"] else "[implícito] ") + motivo.strip(), "revisao": marca}
        saida, quedas = [], collections.defaultdict(list)
        for i in itens:
            x, c = resp["relacoes"].get(chave(i)), " -> ".join(i["chain"][0])
            if i["estado"] != "proposed" or not x or x["veredito"] == "sustenta":
                conta["sustentada" if x else "não conferida"] += 1
                saida.append(i)
            elif x["veredito"] == "duvida":
                conta["duvidosa"] += 1
                saida.append({**i, "estado": "to_confirm", "revisao": "Revisão automática: " + x["motivo"]})
            else:
                n = valida(x["correcao"], i["palavra"]) if x["correcao"] else None
                if n and " -> ".join(n) != c:
                    conta["corrigida"] += 1
                    saida.append(novo(i, n, x["motivo"], f"Revisão automática: antes, {c.replace(' -> ', ' ')}"))
                    reg.append((rid, i["verso"], c, " -> ".join(n), x["motivo"]))
                else:
                    quedas[i["palavra"]].append((i, x["motivo"]))
        for nv in resp["novas"]:
            base = next((i for i in itens if i["palavra"] == str(nv["palavra"])), None)
            n = valida(nv["cadeia"], nv["palavra"]) if base else None
            if n:
                conta["acrescentada"] += 1
                saida.append(novo(base, n, nv["motivo"], "Revisão automática: relação acrescentada"))
        vistos, final = set(), []
        for i in saida:
            if chave(i) not in vistos:
                vistos.add(chave(i)); final.append(i)
        for pal, qs in quedas.items():
            if any(i["palavra"] == pal for i in final):
                for i, m in qs:
                    conta["excluída"] += 1
                    reg.append((rid, i["verso"], " -> ".join(i["chain"][0]), "(excluído)", m))
            else:
                for i, m in qs:
                    conta["mantida a confirmar (seria a última da ocorrência)"] += 1
                    final.append({**i, "estado": "to_confirm", "revisao": "Revisão automática: " + m})
        final.sort(key=lambda i: int(i["palavra"]))
        gravar(p, rid, final)
    limpa = lambda s: s.replace("|", "/").replace("\n", " ")
    (PROJETO / "revisoes.md").write_text("# Registro de revisões\n\n## Revisão automática (2026-12-20)\n\nFeita pelo mesmo modelo da anotação, com raciocínio ligado. "
        "Não é revisão do pesquisador.\n\n| Recorte | Antes | Depois | Motivo |\n|---|---|---|---|\n"
        + "\n".join(f"| {a} ({v}) | `{b}` | {'(excluído)' if d == '(excluído)' else f'`{d}`'} | {limpa(m)} |" for a, v, b, d, m in reg) + "\n", encoding="utf-8", newline="\n")
    print(*[f"{n:5} {k}" for k, n in conta.most_common()], sep="\n")
    return 0


def main() -> int:
    if "aplicar" in sys.argv:
        return aplicar()
    feito = json.loads(ARQ.read_text(encoding="utf-8")) if ARQ.exists() else {}
    ids = [a for a in sys.argv[1:]] or [p.stem for p in sorted((PROJETO / "anotacoes").glob("*.syn"))]
    falta = [i for i in ids if i not in feito]
    for k in range(0, len(falta), 12):
        for rid, v in em_paralelo(revisar, falta[k:k + 12]):
            if v is not None:
                feito[rid] = v
        ARQ.write_text(json.dumps(dict(sorted(feito.items())), ensure_ascii=False, indent=0) + "\n", encoding="utf-8", newline="\n")
        print(min(k + 12, len(falta)), "/", len(falta), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
