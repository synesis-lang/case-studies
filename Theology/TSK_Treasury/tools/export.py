"""Feeds the site from the compiled Synesis project (the module is not read here).

    synesis compile tsk.synp --csv .cache/tsk_csv
    python tools/export.py            # .cache/tsk_csv -> web/data/

The books, the entries (catchword groups, marginal notes), the chapter headings and every
reference come from the compiled items. Only the Bible text still comes from the KJV file,
because the Treasury does not hold it. Verses are numbered 0..31101 in canonical order.
"""
from __future__ import annotations

import csv
import json
import re
import struct
import sys
from collections import defaultdict
from pathlib import Path

import source

ROOT = Path(__file__).resolve().parent.parent
CSV = ROOT / ".cache" / "tsk_csv"
OUT = ROOT / "web" / "data"
SECTION_ID = {"The Law": "law", "History": "history", "Wisdom and poetry": "wisdom", "The major prophets": "major", "The minor prophets": "minor",
              "Gospels and Acts": "gospels", "The letters of Paul": "paul", "Hebrews and the general letters": "general", "Revelation": "rev"}
PLACE = re.compile(r"^(\w+) (\d+):(\d+)(?:-(?:(\d+):)?(\d+))?$")


def dump(path: Path, obj) -> None:
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def main() -> int:
    with open(CSV / "ontologies.csv", encoding="utf-8", newline="") as f:
        books = [r for r in csv.DictReader(f)]
    meta_books, start = [], 0
    for r in books:
        lengths = [int(x) for x in r["chapters"].split(",")]
        meta_books.append({"code": r["book"], "name": r["title"], "section": SECTION_ID[r["section"]], "verses": lengths, "start": start})
        start += sum(lengths)
    total_verses = start
    by_code = {b["code"]: b for b in meta_books}

    def number(code: str, c: int, v: int) -> int:
        b = by_code[code]
        return b["start"] + sum(b["verses"][: c - 1]) + v - 1

    def place(text: str) -> tuple[int, int]:
        m = PLACE.match(text)
        code, c1, v1 = m[1], int(m[2]), int(m[3])
        c2 = int(m[4]) if m[4] else c1
        v2 = int(m[5]) if m[5] else v1
        return number(code, c1, v1), number(code, c2, v2)

    verses, heads = defaultdict(lambda: defaultdict(dict)), defaultdict(lambda: defaultdict(list))
    edges, kinds, recip = [], defaultdict(int), 0
    with open(CSV / "items.csv", encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            kind, book = r["kind"], r["book"]
            m = PLACE.match(r["verse"])
            c, v = int(m[2]), int(m[3])
            kinds[kind] += 1
            if kind == "heading":
                heads[book][c].append([v, r["text"]])
            elif kind == "note":
                verses[book].setdefault((c, v), {"g": {}, "n": []})["n"].append([r["catchword"], r["text"]])
            else:
                entry = verses[book].setdefault((c, v), {"g": {}, "n": []})
                first, last = place(r["target"])
                ref = first if first == last else [first, last]
                entry["g"].setdefault(r["catchword"], []).append((ref, r["reciprocal"] == "yes"))
                edges.append((number(book, c, v), first, last))
                recip += r["reciprocal"] == "yes"

    kjv = source.load_kjv()
    chapters = source.chapters(kjv)
    (OUT / "tsk").mkdir(parents=True, exist_ok=True)
    (OUT / "kjv").mkdir(parents=True, exist_ok=True)
    for b in meta_books:
        code = b["code"]
        assert chapters[code] == b["verses"], f"{code}: the chapters of the project differ from the KJV"
        dump(OUT / "kjv" / f"{code}.json", [[kjv.get((code, c, v), "") for v in range(1, n + 1)] for c, n in enumerate(b["verses"], 1)])
        body = {}
        for c, n in enumerate(b["verses"], 1):
            for v in range(1, n + 1):
                e = verses[code].get((c, v))
                if e:
                    body[f"{c}:{v}"] = {"g": [[kw, [r for r, _ in refs], "".join("1" if y else "0" for _, y in refs)] for kw, refs in e["g"].items()], "n": e["n"]}
        dump(OUT / "tsk" / f"{code}.json", {"v": body, "o": {str(c): h for c, h in heads[code].items()}})
    (OUT / "edges.bin").write_bytes(b"".join(struct.pack("<HHH", *e) for e in edges))
    sections = list(dict.fromkeys(b["section"] for b in meta_books))
    names = {v: k for k, v in SECTION_ID.items()}
    meta = {"books": meta_books, "sections": [{"id": s, "name": names[s]} for s in sections], "verses": total_verses, "references": len(edges),
            "items": sum(kinds.values()), "kinds": dict(kinds), "reciprocal": recip,
            "sources": {"tsk": "Treasury of Scripture Knowledge, Samuel Bagster, c. 1830; digitised in the CrossWire SWORD module TSK",
                        "kjv": "King James Version, 2006 text from eBible.org"},
            "compiled_from": "tsk.synp (Synesis)"}
    dump(OUT / "meta.json", meta)
    print(f"{total_verses} verses, {len(edges)} references ({recip} reciprocal), {sum(kinds.values())} items compiled {dict(kinds)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
