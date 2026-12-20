"""Verifica as regras do shalom_at que o compilador não cobre.

    synesis compile shalom_at.synp --json shalom_at.json
    python ferramentas/verificar.py shalom_at.json

 1. Toda ocorrência dos recortes tem ITEM, e todo ITEM é de uma ocorrência, com o lema, a forma e o termo certos.
 2. Todo ITEM tem uma cadeia de dois nós diferentes, e um deles é o lema da ocorrência.
 3. Todo nó está no versículo, ou é referente registrado no recorte e a evidência começa com [implícito].
 4. trecho_kjv e trecho_he são cópia literal do recorte (segmentos separados por [...]), e o hebraico contém a forma.
 5. Todo nó tem ONTOLOGY, com o Strong de nos.json; toda ocorrência tem contexto de contextos.toml.
 6. Os agentes vêm antes em CONCEDE, REMOVE, EXERCE, DESEJA e ANUNCIA; INCIDE_SOBRE parte de um verbo.
"""
import json
import sys
import tomllib
from pathlib import Path

from syn import PROJETO, recorte


def um(v):
    return v[0] if isinstance(v, list) else v


def literal(trecho: str, texto: str) -> bool:
    pos = 0
    for s in trecho.split("[...]"):
        i = texto.find(s.strip(), pos)
        if i < 0:
            return False
        pos = i + len(s.strip())
    return True


def main(caminho: str) -> int:
    d = json.loads(Path(caminho).read_text(encoding="utf-8"))
    nos = json.loads((PROJETO / "nos.json").read_text(encoding="utf-8"))
    ctx = {c["id"] for c in tomllib.loads((PROJETO / "contextos.toml").read_text(encoding="utf-8"))["contexto"]}
    rs = {p.stem: recorte(p.stem) for p in (PROJETO / "recortes").glob("*.toml")}
    erros, cobertas = [], set()
    for it in d["corpus"]:
        rid, x = it["source_ref"].lstrip("@"), {k: um(v) if k != "chain" else v for k, v in it["data"].items()}
        r = rs[rid]
        o = next((o for o in r["ocorrencias"] if str(o["palavra"]) == str(x["palavra"])), None)
        e = lambda m: erros.append(f"{rid} ({x['palavra']}): {m}")
        if not o:
            e("não é ocorrência"); continue
        cobertas.add((rid, o["palavra"]))
        if (x["lema"], x["forma_he"]) != (o["lema"], o["forma_he"]) or (o["termo_kjv"] and x["termo_kjv"] != o["termo_kjv"]):
            e("lema, forma ou termo difere do recorte")
        if len(x["chain"]) != 1:
            e("deve ter uma só cadeia de dois nós"); continue
        a, rel, b = (x["chain"][0][k] for k in ("from", "relation", "to"))
        if a == b or o["lema"] not in (a, b):
            e(f"cadeia {a} {rel} {b}")
        outro = b if a == o["lema"] else a
        impl = x["evidencia"].startswith("[implícito]")
        if outro not in r["nos"] and not (outro in r["fora"] and impl):
            e(f"{outro} não está no recorte ou falta [implícito]")
        if outro in r["nos"] and impl:
            e(f"{outro} está no versículo e foi marcado [implícito]")
        if not literal(x["trecho_kjv"], r["texto"]["kjv"]):
            e("trecho_kjv não é literal")
        if not literal(x["trecho_he"], r["texto"]["he"]) or o["forma_he"].strip("׃־ ") not in x["trecho_he"]:
            e("trecho_he não é literal ou não tem a forma")
        if rel in ("CONCEDE", "REMOVE", "EXERCE", "DESEJA", "ANUNCIA") and b != o["lema"]:
            e(f"{rel} com o agente depois")
        if rel == "INCIDE_SOBRE" and nos[a]["classe"] not in ("verb", "verbo", "verbo aramaico"):
            e(f"INCIDE_SOBRE parte de {a}, que não é verbo")
        cs = [c.strip() for c in (x.get("contexto") or "").split(";") if c.strip()]
        if not cs or set(cs) - ctx:
            e("sem contexto ou contexto inexistente")
        for n in (a, b):
            if d["ontology"].get(n, {}).get("strong") != nos[n]["strong"]:
                e(f"{n} sem ONTOLOGY ou com Strong diferente")
    total = {(rid, o["palavra"]) for rid, r in rs.items() for o in r["ocorrencias"]}
    erros += [f"{a} ({b}): ocorrência sem ITEM" for a, b in sorted(total - cobertas)]
    print(f"{len(d['corpus'])} ITEMs; {len(cobertas)} de {len(total)} ocorrências cobertas; {len(erros)} problemas.")
    print(*erros[:60], sep="\n")
    return 1 if erros else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else str(PROJETO / "shalom_at.json")))
