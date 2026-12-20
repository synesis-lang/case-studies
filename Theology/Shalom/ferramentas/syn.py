"""Leitura e escrita dos .syn do projeto (um arquivo por recorte, um SOURCE e vários ITEM)."""
import re
import tomllib
from pathlib import Path

PROJETO = Path(__file__).resolve().parent.parent
ORDEM = ["verso", "passage", "palavra", "forma_he", "translit", "lema", "termo_kjv", "polaridade", "alcance", "situacao",
         "contexto", "trecho_kjv", "trecho_he", "evidencia", "chain", "nota", "estado", "revisao"]


def ler(caminho: Path) -> list[dict]:
    itens = []
    for bloco in re.findall(r"^ITEM .*?^END ITEM", caminho.read_text(encoding="utf-8"), re.S | re.M):
        item = {"chain": []}
        for m in re.finditer(r"^ {4}(\w+):[ \t]*(.*(?:\n {8}.*)*)", bloco, re.M):
            v = re.sub(r"\s*\n\s+", " ", m[2]).strip()
            if m[1] == "chain":
                item["chain"].append([p.strip() for p in v.split("->")])
            else:
                item[m[1]] = v
        itens.append(item)
    return itens


def gravar(caminho: Path, rid: str, itens: list[dict]) -> None:
    t = [f"SOURCE @{rid}", "END SOURCE", ""]
    for i in itens:
        t.append(f"ITEM @{rid}")
        for c in ORDEM:
            v = i.get(c)
            if not v:
                continue
            t.append(f"    {c}: " + (" -> ".join(v[0]) if c == "chain" else str(v)))
        t += ["END ITEM", ""]
    caminho.write_text("\n".join(t), encoding="utf-8", newline="\n")


def recorte(rid: str) -> dict:
    r = tomllib.loads((PROJETO / "recortes" / f"{rid}.toml").read_text(encoding="utf-8"))
    nos, formas = {}, {}
    for l in r["palavras"]["lista"]:
        p = [x.strip() for x in l.split("|")]
        formas.setdefault(p[1], int(p[0]))
        if p[2].startswith("NÓ "):
            nos.setdefault(p[2][3:], []).append(int(p[0]))
    r["nos"], r["formas"] = nos, formas
    r["morf"] = {}
    for m in r["analise"]["morfologia"]:
        n, no, morf, *suf = m.split()
        r["morf"].setdefault(no, []).append((int(n), morf, bool(suf)))
    r["fora"] = set(r["palavras"]["referentes_fora_do_verso"]) | set(r["palavras"]["nomes_no_contexto"])
    r["palavras_he"] = {int(n): x for n, x in (f.split(" ", 1) for f in r["analise"]["formas"])}
    return r
