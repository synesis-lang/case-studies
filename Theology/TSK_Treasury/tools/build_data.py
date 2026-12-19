"""Reads the CrossWire TSK module and the KJV and writes the data of the site to web/data/.

    python tools/build_data.py

Nothing is interpreted: each verse keeps the catchwords of Bagster's compilers, the references under
each, his marginal notes and the chapter outlines, as the module gives them. Verses are numbered
0..31101 in canonical order; a reference is that number, or [first, last] for a passage.

Outputs (web/data/):
  meta.json          books, sections, chapter lengths, totals
  kjv/<Book>.json    [chapter][verse] text
  tsk/<Book>.json    {"v": {"c:v": {"g": [[catchword, [refs]]], "n": [[catchword, note]]}}, "o": {"c": [[verse, heading]]}}
  edges.bin          uint16 triples (verse, first, last), little endian, one per reference
"""
from __future__ import annotations

import bisect
import json
import re
import struct
import sys
from collections import Counter, defaultdict
from pathlib import Path

import source

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "web" / "data"

SECTIONS = [
    ("law", "The Law", "Gen", "Deu"), ("history", "History", "Jos", "Est"), ("wisdom", "Wisdom and poetry", "Job", "Sng"),
    ("major", "The major prophets", "Isa", "Dan"), ("minor", "The minor prophets", "Hos", "Mal"),
    ("gospels", "Gospels and Acts", "Mat", "Act"), ("paul", "The letters of Paul", "Rom", "Phm"),
    ("general", "Hebrews and the general letters", "Heb", "Jud"), ("rev", "Revelation", "Rev", "Rev"),
]
NOTE = re.compile(r"^(?:Heb|Gr|Or|Chald|Syr|Lat)[.,]\s")
OUTLINE = re.compile(r'<scripRef passage="([^"]+)">(\d+)</scripRef>\s*([^<]*)')


def section_of(code: str) -> str:
    i = source.ORDER[code]
    for sid, _, a, b in SECTIONS:
        if source.ORDER[a] <= i <= source.ORDER[b]:
            return sid
    raise KeyError(code)


def split_entry(body: str, book: str, chapter: int):
    """-> outline [(verse, heading)], groups [(catchword, [ref])], notes [(catchword, note)], problems."""
    outline = []
    for passage, v, text in OUTLINE.findall(body):
        text = source.plain(text).rstrip(";.").strip()
        if text:
            outline.append((int(v), text))
    rest = OUTLINE.sub("", body)
    refs, bad = source.parse_entry(rest, book, chapter)
    groups: dict[str, list] = {}
    for r in refs:
        groups.setdefault(r["keyword"], []).append(r["ref"])
    notes, prev = [], ""
    for token in re.split(r"(<scripRef[^>]*>.*?</scripRef>)", rest, flags=re.S):
        if token.startswith("<scripRef"):
            continue
        for line in (source.plain(x) for x in re.split(r"<br />|\n\s*\n|\s{2,}", token)):
            if not line:
                continue
            if NOTE.match(line):
                notes.append((prev.rstrip("."), line))
            else:
                prev = line
    return outline, list(groups.items()), notes, bad


def main() -> int:
    source.fetch()
    kjv = source.load_kjv()
    entries = source.load_entries(kjv)
    keys = sorted(kjv, key=lambda k: (source.ORDER[k[0]], k[1], k[2]))
    index = {k: i for i, k in enumerate(keys)}
    per_book = defaultdict(list)
    for i, k in enumerate(keys):
        per_book[k[0]].append((k[1], k[2], i))
    chapters = source.chapters(kjv)

    def locate(b, c, v, side):
        """Verse number of (b,c,v); when the module cites a verse the KJV lacks, the nearest on `side`."""
        if (b, c, v) in index:
            return index[(b, c, v)]
        rows = per_book[b]
        pos = bisect.bisect_left([(r[0], r[1]) for r in rows], (c, v))
        pos = pos if side == "first" else pos - 1
        return rows[pos][2] if 0 <= pos < len(rows) else None

    books_meta, edges, problems = [], [], Counter()
    total_refs = 0
    tsk_dir, kjv_dir = OUT / "tsk", OUT / "kjv"
    tsk_dir.mkdir(parents=True, exist_ok=True)
    kjv_dir.mkdir(parents=True, exist_ok=True)
    for code, name, _ in source.BOOKS:
        lengths = chapters[code]
        books_meta.append({"code": code, "name": name, "section": section_of(code), "verses": lengths,
                           "start": per_book[code][0][2]})
        (kjv_dir / f"{code}.json").write_text(json.dumps(
            [[kjv.get((code, c, v), "") for v in range(1, n + 1)] for c, n in enumerate(lengths, 1)],
            ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        verses, outlines = {}, {}
        for c, n in enumerate(lengths, 1):
            for v in range(1, n + 1):
                body = entries.get((code, c, v))
                if not body:
                    continue
                outline, groups, notes, bad = split_entry(body, code, c)
                problems["unparsed reference"] += len(bad)
                if outline:
                    outlines[str(c)] = [[a, t] for a, t in outline]
                out_groups = []
                for kw, refs in groups:
                    coded = []
                    for b, c1, v1, c2, v2 in refs:
                        first, last = locate(b, c1, v1, "first"), locate(b, c2, v2, "last")
                        if first is None or last is None or first > last:
                            problems["reference outside the KJV"] += 1
                            continue
                        coded.append(first if first == last else [first, last])
                        edges.append((index[(code, c, v)], first, last))
                    if coded:
                        out_groups.append([kw, coded])
                total_refs += sum(len(g[1]) for g in out_groups)
                if out_groups or notes:
                    verses[f"{c}:{v}"] = {"g": out_groups, "n": [list(x) for x in notes]}
        (tsk_dir / f"{code}.json").write_text(json.dumps({"v": verses, "o": outlines}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    (OUT / "edges.bin").write_bytes(b"".join(struct.pack("<HHH", *e) for e in edges))
    meta = {"books": books_meta, "sections": [{"id": s, "name": n} for s, n, _, _ in SECTIONS],
            "verses": len(keys), "references": len(edges),
            "sources": {"tsk": "Treasury of Scripture Knowledge, Samuel Bagster, c. 1830; digitised in the CrossWire SWORD module TSK",
                        "kjv": "King James Version, 2006 text from eBible.org"}}
    (OUT / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    sizes = {p.name: sum(f.stat().st_size for f in p.glob("*.json")) for p in (kjv_dir, tsk_dir)}
    print(f"{len(keys)} verses, {len(entries)} entries, {len(edges)} references, {len(edges) * 6} bytes of edges")
    print("problems:", dict(problems), "| sizes:", sizes)
    return 0


if __name__ == "__main__":
    sys.exit(main())
