"""Leva cenas.txt (cena e contextos de cada ocorrência) para as anotações.

    python ferramentas/contextos.py

Confere que toda ocorrência tem cena e que todo contexto existe em contextos.toml. Pode ser rodado de novo.
"""
import collections
import sys
import tomllib

from syn import PROJETO, gravar, ler, recorte


def main() -> int:
    ctx = {c["id"]: c for c in tomllib.loads((PROJETO / "contextos.toml").read_text(encoding="utf-8"))["contexto"]}
    cenas, conta, erros = {}, collections.Counter(), []
    for l in (PROJETO / "cenas.txt").read_text(encoding="utf-8").splitlines():
        if l.strip() and not l.startswith("#"):
            k, cs, cena = l.split("|")
            cenas[k] = (cs.split(","), cena)
            erros += [f"{k}: contexto inexistente {c}" for c in cs.split(",") if c not in ctx]
    for p in sorted((PROJETO / "anotacoes").glob("*.syn")):
        r, itens = recorte(p.stem), ler(p)
        for k, o in enumerate(r["ocorrencias"], 1):
            c = cenas.get(f"{o['verso']}#{k}") or cenas.get(o["verso"])
            if not c:
                erros.append(f"{o['verso']}#{k}: sem cena")
                continue
            conta.update(c[0])
            for i in itens:
                if int(i["palavra"]) == o["palavra"]:
                    i["contexto"], i["situacao"] = "; ".join(c[0]), c[1]
        gravar(p, p.stem, itens)
    for c in ctx:
        if not (PROJETO / "recortes" / f"{ctx[c]['exemplo']}.toml").exists():
            erros.append(f"{c}: exemplo inexistente")
    print(*[f"{n:4} {c}" for c, n in conta.most_common()], *erros, sep="\n")
    return 1 if erros else 0


if __name__ == "__main__":
    sys.exit(main())
