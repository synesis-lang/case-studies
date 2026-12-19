"""Escreve `passage`, `estado` e `revisao` nos ITEMs de anotacoes/ (2026-12-19).

    python ferramentas/estado.py            # mostra o que faria
    python ferramentas/estado.py --gravar   # grava (faça cópia antes: anotacoes.bak-estado)

passage  versículo no formato USX, o mesmo do Nave, do Thompson e do TSK (Mt 13.15 -> Mat 13:15). Regra mecânica sobre `verso`.
estado   proposed       a relação como o modelo a propôs, sem alteração registrada
         revised        alterada depois da proposta; a alteração e o motivo estão em revisoes.md e em `revisao`
         to_confirm     o registro marca "a confirmar": a decisão é interpretativa e fica para o pesquisador
         confirmed      lida e aceita pelo pesquisador. Nenhum item está aqui: nada no registro diz isso.
O estado é derivado de revisoes.md: uma linha do registro vale para o ITEM que hoje tem a cadeia que ela registra
(e o mesmo versículo, quando a linha o nomeia). Linhas que excluíram uma relação não deixam marca em nenhum item.
"""
from __future__ import annotations

import re
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
USX = {"Mt": "Mat", "Mc": "Mrk", "Lc": "Luk", "Jo": "Jhn", "At": "Act", "Rm": "Rom", "1Co": "1Co", "2Co": "2Co", "Gl": "Gal", "Ef": "Eph",
       "Fp": "Php", "Cl": "Col", "1Ts": "1Th", "2Ts": "2Th", "1Tm": "1Ti", "2Tm": "2Ti", "Tt": "Tit", "Fm": "Phm", "Hb": "Heb", "Tg": "Jas",
       "1Pe": "1Pe", "2Pe": "2Pe", "1Jo": "1Jn", "2Jo": "2Jn", "3Jo": "3Jn", "Jd": "Jud", "Ap": "Rev"}
ROUNDS = [("Revisão manual", "1ª revisão (2026-10-11)"), ("Segunda revisão", "2ª revisão (após a ontologia)"),
          ("Terceira revisão", None), ("Quarta revisão", "4ª revisão (trechos do segmento analítico)"),
          ("Quinta revisão", "5ª revisão (regras do template, 2026-12-13)")]
# O par de rm1_21: a linha que excluiu uma das duas diz "a confirmar qual das duas fica"; a que ficou é a marcada.
SURVIVOR = {("rm1_21", "asynetos -> IMPEDIDO_POR -> skotizo"): "a confirmar qual das duas relações do par fica (5ª revisão)"}


def passage(verso: str) -> str:
    m = re.fullmatch(r"(\S+) (\d+)\.(\d+)(?:-(\d+))?", verso.strip())
    if not m or m[1] not in USX:
        raise ValueError(f"verso não reconhecido: {verso!r}")
    return f"{USX[m[1]]} {m[2]}:{m[3]}" + (f"-{m[4]}" if m[4] else "")


def chain_of(cell: str) -> str | None:
    m = re.search(r"`([^`]*->[^`]*)`", cell)
    return re.sub(r"\s+", " ", m[1]).strip() if m else None


def verse_of(*cells: str) -> str | None:
    for c in cells:
        m = re.search(r"\((\d?\s?[A-Za-zçãõ]+ \d+\.\d+)(?::[^)]*)?\)", c)
        if m:
            return m[1]
    return None


def read_log():
    """-> [(recorte, chain, verso or None, round label, motive)] for every row that left a mark on a surviving item."""
    rows, round_label = [], None
    for line in (ROOT / "revisoes.md").read_text(encoding="utf-8").splitlines():
        if line.startswith("#"):
            round_label = None if "Ontologia" in line else next((lab for key, lab in ROUNDS if key in line), round_label)
            continue
        if not line.startswith("|") or line.startswith("|---") or round_label is None:
            continue
        cells = [c.strip() for c in line.strip("|").split("|")]
        if cells[0] in ("Recorte", "Lema") or len(cells) < 3:
            continue
        recorte = re.sub(r"\s*\(.*\)$", "", cells[0]).strip()
        if len(cells) == 3:                           # 4ª revisão: recorte | cadeia | motivo
            chain, motive = chain_of(cells[1]), cells[2]
            rows.append((recorte, chain, verse_of(cells[0]), round_label, motive))
            continue
        antes, depois, motive = cells[1], cells[2], cells[3]
        if depois.startswith("(excluído)"):
            continue
        new = chain_of(depois)
        chain = new or chain_of(antes)                # (marca [implícito]), nota ou polaridade: a cadeia continua a de antes
        rows.append((recorte, chain, verse_of(antes, cells[0]) if not new else None, round_label, motive))
    return rows


def main() -> int:
    gravar = "--gravar" in sys.argv
    log = read_log()
    by_key = defaultdict(list)
    for recorte, chain, verso, label, motive in log:
        by_key[(recorte, chain)].append((verso, label, motive))
    used, counts, out = set(), defaultdict(int), {}
    for path in sorted((ROOT / "anotacoes").glob("*.syn")):
        text = path.read_text(encoding="utf-8")
        blocks = re.findall(r"^ITEM .*?^END ITEM", text, re.S | re.M)
        new_text = text
        for block in blocks:
            verso = re.search(r"^    verso: (.*)$", block, re.M)[1].strip()
            chain = re.sub(r"\s+", " ", re.search(r"^    chain: (.*)$", block, re.M)[1]).strip()
            hits = [h for h in by_key.get((path.stem, chain), []) if h[0] in (None, verso)]
            for h in hits:
                used.add((path.stem, chain, h))
            notes = [f"{label}: {motive}" for _, label, motive in hits]
            state = "to_confirm" if any("a confirmar" in m for _, _, m in hits) or (path.stem, chain) in SURVIVOR else "revised" if hits else "proposed"
            if (path.stem, chain) in SURVIVOR:
                notes.append(SURVIVOR[(path.stem, chain)])
            counts[state] += 1
            lines = block.split("\n")
            i = next(k for k, l in enumerate(lines) if l.startswith("    verso:"))
            lines.insert(i + 1, f"    passage: {passage(verso)}")
            tail = [f"    estado: {state}"] + ([f"    revisao: {' | '.join(dict.fromkeys(notes))}"] if notes else [])
            lines[-1:] = tail + [lines[-1]]
            new_text = new_text.replace(block, "\n".join(lines), 1)
        out[path] = new_text
    lost = [r for r in log if not any((r[0], r[1], (r[2], r[3], r[4])) in used for _ in [0])]
    print("itens por estado:", dict(counts), "| linhas do registro que marcaram um item:", len(used), "de", len(log))
    for recorte, chain, verso, label, motive in lost:
        print("  relação que revisão posterior excluiu:", recorte, chain, verso or "", "|", label)
    if gravar:
        for path, text in out.items():
            path.write_text(text, encoding="utf-8", newline="\n")
        print("gravado em", len(out), "arquivos")
    return 0


if __name__ == "__main__":
    sys.exit(main())
