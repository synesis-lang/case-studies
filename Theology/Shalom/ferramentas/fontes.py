"""Baixa as fontes de fontes.toml para .cache/ e confere a soma SHA-256.

    python ferramentas/fontes.py            # baixa o que falta e confere
    python ferramentas/fontes.py --fixar    # escreve em fontes.toml as somas do que está em .cache/
"""
import hashlib
import re
import sys
import tomllib
import urllib.request
from pathlib import Path

PROJETO = Path(__file__).resolve().parent.parent
CACHE = PROJETO / ".cache"
CONFIG = PROJETO / "fontes.toml"
FONTES = ("macula", "versos", "kjv")


def soma(caminho: Path) -> str:
    h = hashlib.sha256()
    with caminho.open("rb") as f:
        while bloco := f.read(1 << 20):
            h.update(bloco)
    return h.hexdigest()


def main() -> int:
    CACHE.mkdir(exist_ok=True)
    texto, erros = CONFIG.read_text(encoding="utf-8"), 0
    for nome in FONTES:
        f = tomllib.loads(texto)[nome]
        destino = CACHE / f["arquivo"]
        if not destino.exists():
            print("baixando", f["url"])
            pedido = urllib.request.Request(f["url"], headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(pedido, timeout=600) as r:
                destino.write_bytes(r.read())
        s = soma(destino)
        if "--fixar" in sys.argv:
            texto = re.sub(rf'(\[{nome}\].*?sha256 = )"[^"]*"', rf'\g<1>"{s}"', texto, count=1, flags=re.S)
        elif s != f["sha256"]:
            erros += 1
            print(f"ERRO: {destino.name} difere da versão usada no estudo ({s})")
            continue
        print("ok", destino.name)
    if "--fixar" in sys.argv:
        CONFIG.write_text(texto, encoding="utf-8", newline="\n")
    return 1 if erros else 0


if __name__ == "__main__":
    sys.exit(main())
