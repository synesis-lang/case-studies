"""Acrescenta à definição de cada lema as passagens das cadeias em que ele aparece.

Uso:
    synesis compile synesis_ar.synp --json synesis_ar.json
    python ferramentas/referencias.py synesis_ar.json

O modelo define o lema sem citar referências. Este script lê as cadeias do JSON
compilado e escreve, ao fim de cada `definicao`, "Relações em: ..." com a lista
exata das passagens (obra + linha de Bekker). Pode ser rodado de novo: a lista
anterior é substituída.
"""

from __future__ import annotations

import json
import re
import sys
import tomllib
from collections import defaultdict
from pathlib import Path

import recortes as R

PROJETO = Path(__file__).resolve().parent.parent
ONTOLOGIA = PROJETO / "synesis_ar.syno"
MARCA = " Relações em: "


def _um(v):
    return v[0] if isinstance(v, list) else v


def main(caminho_json: str) -> int:
    dados = json.loads(Path(caminho_json).read_text(encoding="utf-8"))
    obra_livro = {}
    for arq in (PROJETO / "recortes").glob("*.toml"):
        with arq.open("rb") as f:
            r = tomllib.load(f)["recorte"]
        obra_livro[r["id"]] = (r["obra"], r["livro"])

    passagens: dict[str, set] = defaultdict(set)
    for item in dados.get("corpus", []):
        d = item["data"]
        obra, livro = obra_livro[item["source_ref"].lstrip("@")]
        chave = (obra, livro, _um(d["bekker"]))
        for c in d.get("chain") or []:
            passagens[c["from"]].add(chave)
            passagens[c["to"]].add(chave)

    linhas = ONTOLOGIA.read_text(encoding="utf-8").splitlines()
    atual, alterados, sem_uso = None, 0, []
    for i, linha in enumerate(linhas):
        m = re.match(r"ONTOLOGY\s+(\S+)", linha)
        if m:
            atual = m.group(1)
            continue
        m = re.match(r"(\s*definicao:\s*)(.*)$", linha)
        if m and atual:
            texto = m.group(2).split(MARCA)[0].rstrip()
            refs = sorted(passagens.get(atual, ()), key=lambda k: R.ordem(*k))
            if not refs:
                sem_uso.append(atual)
            else:
                texto = texto.rstrip(".") + "." + MARCA + "; ".join(f"{o} {b}" for o, _, b in refs) + "."
            linhas[i] = m.group(1) + texto
            alterados += 1
    ONTOLOGIA.write_text("\n".join(linhas) + "\n", encoding="utf-8", newline="\n")
    print(f"{alterados} definições atualizadas.")
    if sem_uso:
        print(f"Sem uso nas cadeias (conferir): {', '.join(sem_uso)}")
    return 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(2)
    sys.exit(main(sys.argv[1]))
