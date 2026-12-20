"""Anota os recortes com o synesis-coder, no modelo de modelo.toml.

    python ferramentas/anotar.py --piloto is_32_17 nm_6_26     # só estes, em _piloto/
    python ferramentas/anotar.py                               # o que falta em brutas/

Só roda o que falta; um recorte cuja anotação quebrou é lido de novo (temperatura 0.3), até três vezes.
"""
import datetime
import json
import os
import shutil
import subprocess
import sys
import tomllib
from pathlib import Path

PROJETO = Path(__file__).resolve().parent.parent
CFG = tomllib.loads((PROJETO / "modelo.toml").read_text(encoding="utf-8"))["anotacao"]


def faltam(destino: Path, ids) -> list[str]:
    def pronto(i):
        f = destino / f"{i}.syn"
        return f.exists() and "END ITEM" in f.read_text(encoding="utf-8")
    return [i for i in ids if not pronto(i)]


def rodar(ids, destino: Path, temperatura: str) -> None:
    t = PROJETO / ".trabalho"
    shutil.rmtree(t, ignore_errors=True)
    (t / "recortes").mkdir(parents=True)
    for i in ids:
        shutil.copy(PROJETO / "recortes" / f"{i}.toml", t / "recortes")
    shutil.copy(PROJETO / "shalom_at.synt", t)
    synp = (PROJETO / "shalom_at.synp").read_text(encoding="utf-8")
    (t / "shalom_at.synp").write_text("\n".join(l for l in synp.splitlines() if not l.startswith(("INCLUDE ANNOT", "INCLUDE ONTO"))) + "\n", encoding="utf-8")
    # Nenhuma variável SYNESIS_CODER_* herdada: só o que modelo.toml diz.
    env = {k: v for k, v in os.environ.items() if not k.startswith("SYNESIS_CODER_")}
    env.update(SYNESIS_CODER_BACKEND="openai", SYNESIS_CODER_API_URL=CFG["url"],
               SYNESIS_CODER_API_KEY=os.environ[CFG["chave_em"]] if CFG["chave_em"] else "local",
               SYNESIS_CODER_MODEL=CFG["modelo"], SYNESIS_CODER_REASONING_EFFORT=CFG["raciocinio"],
               SYNESIS_CODER_MAX_TOKENS="8000", PYTHONIOENCODING="utf-8")
    subprocess.run(["synesis-coder", "dataset", "--project", str(t / "shalom_at.synp"), "--output-dir", str(destino),
                    "--concurrent", str(CFG["paralelo"]), "--temperature", temperatura, "--language", "pt-BR"], env=env, check=False)
    shutil.rmtree(t, ignore_errors=True)


def main() -> int:
    piloto = "--piloto" in sys.argv
    destino = PROJETO / ("_piloto" if piloto else "brutas")
    destino.mkdir(exist_ok=True)
    ids = [a for a in sys.argv[1:] if not a.startswith("--")] or sorted(p.stem for p in (PROJETO / "recortes").glob("*.toml"))
    for n, temp in enumerate((CFG["temperatura"], "0.3", "0.3"), 1):
        f = faltam(destino, ids)
        if not f:
            break
        print(f"rodada {n}: {len(f)} recorte(s)", flush=True)
        rodar(f, destino, temp)
    f = faltam(destino, ids)
    (destino / "rodada.json").write_text(json.dumps({**{k: CFG[k] for k in ("modelo", "raciocinio", "temperatura")},
        "concluida": datetime.date.today().isoformat(), "sem_anotacao": f}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(ids) - len(f)} anotados, {len(f)} sem anotação")
    return 1 if f else 0


if __name__ == "__main__":
    sys.exit(main())
