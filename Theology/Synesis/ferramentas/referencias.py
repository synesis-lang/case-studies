"""Acrescenta à definição de cada lema os versículos das cadeias em que ele aparece.

Uso:
    synesis compile synesis_nt.synp --json synesis_nt.json
    python ferramentas/referencias.py synesis_nt.json

O modelo define o lema sem citar referências. Este script lê as cadeias do JSON
compilado e escreve, ao fim de cada `definicao`, "Relações em: ..." com a lista
exata dos versículos. Pode ser rodado de novo: a lista anterior é substituída.
"""

from __future__ import annotations

import json
import re
import sys
from collections import defaultdict
from pathlib import Path

import recortes

PROJETO = Path(__file__).resolve().parent.parent
ONTOLOGIA = PROJETO / "synesis_nt.syno"
MARCA = " Relações em: "
ORDEM = {abrev: i for i, abrev in enumerate(recortes.LIVROS.values())}


def _chave(verso: str) -> tuple:
    livro, cv = verso.rsplit(" ", 1)
    cap, ver = cv.split(".")
    return ORDEM.get(livro, 99), int(cap), int(ver)


def main(caminho_json: str) -> int:
    dados = json.loads(Path(caminho_json).read_text(encoding="utf-8"))
    versos: dict[str, set] = defaultdict(set)
    for item in dados.get("corpus", []):
        d = item["data"]
        for c in d.get("chain") or []:
            versos[c["from"]].add(d["verso"])
            versos[c["to"]].add(d["verso"])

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
            refs = sorted(versos.get(atual, ()), key=_chave)
            if not refs:
                sem_uso.append(atual)
            else:
                texto = texto.rstrip(".") + "." + MARCA + "; ".join(refs) + "."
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
