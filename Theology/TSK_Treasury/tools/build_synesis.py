"""Writes the Synesis project of the Treasury from the CrossWire TSK module and the KJV.

    python tools/build_synesis.py                 # annotations/, tsk.syno, tsk.synp, tsk.bib
    synesis compile tsk.synp --csv .cache/tsk_csv # compile
    python tools/export.py                        # compiled project -> web/data/

One ITEM per reference, per marginal note and per chapter heading, in the order of the work.
Nothing is interpreted. A reference to a verse the KJV lacks is moved to the nearest verse that
exists, as the site always did; the ones the module writes in a way that cannot be read are left out
(see the report).
"""
from __future__ import annotations

import bisect
import sys
from collections import Counter, defaultdict
from pathlib import Path

import build_data as bd
import source

ROOT = Path(__file__).resolve().parent.parent
ANN = ROOT / "annotations"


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
        if (b, c, v) in index:
            return index[(b, c, v)]
        rows = per_book[b]
        pos = bisect.bisect_left([(r[0], r[1]) for r in rows], (c, v))
        pos = pos if side == "first" else pos - 1
        return rows[pos][2] if 0 <= pos < len(rows) else None

    def place(i):
        b, c, v = keys[i]
        return f"{b} {c}:{v}"

    def span(a, z):
        (b, c1, v1), (_, c2, v2) = keys[a], keys[z]
        if a == z:
            return f"{b} {c1}:{v1}"
        return f"{b} {c1}:{v1}-{v2}" if c1 == c2 else f"{b} {c1}:{v1}-{c2}:{v2}"

    cache, out_ranges, problems = {}, defaultdict(list), Counter()

    def resolve(code, c, v):
        """Parsed entry of a verse with its references already placed on KJV verses (first, last)."""
        if (code, c, v) not in cache:
            raw = entries.get((code, c, v))
            if not raw:
                cache[(code, c, v)] = None
            else:
                outline, groups, notes, bad = bd.split_entry(raw, code, c)
                placed = []
                for kw, refs in groups:
                    for b, c1, v1, c2, v2 in refs:
                        first, last = locate(b, c1, v1, "first"), locate(b, c2, v2, "last")
                        if first is None or last is None or first > last:
                            problems["reference outside the KJV"] += 1
                            continue
                        placed.append((kw, first, last))
                        out_ranges[index[(code, c, v)]].append((first, last))
                problems["reference that could not be read"] += len(bad)
                cache[(code, c, v)] = (outline, placed, notes)
        return cache[(code, c, v)]

    for code, _, _ in source.BOOKS:
        for c, size in enumerate(chapters[code], 1):
            for v in range(1, size + 1):
                resolve(code, c, v)

    def back(s, first, last):
        """Another verse of the target passage whose entry points to verse s, or None."""
        for v in range(first, last + 1):
            if v != s and any(a <= s <= z for a, z in out_ranges.get(v, ())):
                return v
        return None

    ANN.mkdir(exist_ok=True)
    for old in ANN.glob("*.syn"):
        old.unlink()
    files, counts = [], Counter()
    for n, (code, name, _) in enumerate(source.BOOKS, 1):
        out = []
        for c, size in enumerate(chapters[code], 1):
            heads, body = [], []
            for v in range(1, size + 1):
                got = resolve(code, c, v)
                if not got:
                    continue
                outline, placed, notes = got
                if outline:
                    heads = outline                      # the last verse that carries an outline wins, as on the site
                k = 0
                for kw, first, last in placed:
                    k += 1
                    s_idx = index[(code, c, v)]
                    item = ["ITEM @tsk1830", "    kind: reference", f"    book: {code}", f"    verse: {place(s_idx)}"]
                    if kw:
                        item.append(f"    catchword: {kw}")
                    item.append(f"    target: {span(first, last)}")
                    b = back(s_idx, first, last)
                    item.append(f"    reciprocal: {'yes' if b is not None else 'no'}")
                    if b is not None:
                        item.append(f"    back: {place(b)}")
                        counts["reciprocal"] += 1
                    item += [f"    position: {k}", "END ITEM", ""]
                    body += item
                    counts["reference"] += 1
                for kw, text in notes:
                    k += 1
                    item = ["ITEM @tsk1830", "    kind: note", f"    book: {code}", f"    verse: {place(index[(code, c, v)])}"]
                    if kw:
                        item.append(f"    catchword: {kw}")
                    item += [f"    text: {text}", f"    position: {k}", "END ITEM", ""]
                    body += item
                    counts["note"] += 1
            for k, (v0, t) in enumerate(heads, 1):
                out += ["ITEM @tsk1830", "    kind: heading", f"    book: {code}", f"    verse: {code} {c}:{v0}", f"    text: {t}", f"    position: {k}", "END ITEM", ""]
                counts["heading"] += 1
            out += body
        fname = f"tsk_{n:02d}_{code}.syn"
        (ANN / fname).write_text("\n".join(out) + "\n", encoding="utf-8", newline="\n")
        files.append(fname)

    sections = {s: n for s, n, _, _ in bd.SECTIONS}
    onto = []
    for code, name, _ in source.BOOKS:
        onto += [f"ONTOLOGY {code}", f"    title: {name}", f"    testament: {'Old' if source.ORDER[code] < 39 else 'New'}",
                 f"    section: {sections[bd.section_of(code)]}", f"    chapters: {', '.join(map(str, chapters[code]))}", "END ONTOLOGY", ""]
    (ROOT / "tsk.syno").write_text("\n".join(onto), encoding="utf-8", newline="\n")
    (ROOT / "tsk.syn").write_text("SOURCE @tsk1830\n    reference: Treasury of Scripture Knowledge, Samuel Bagster, c. 1830\nEND SOURCE\n", encoding="utf-8", newline="\n")
    (ROOT / "tsk.bib").write_text("""@Book{tsk1830,
  author    = {Bagster, Samuel},
  publisher = {Samuel Bagster and Sons},
  title     = {The Treasury of Scripture Knowledge},
  year      = {c. 1830},
  note      = {Text of the CrossWire SWORD module TSK, a digitisation of Bagster's work (public domain). Bible text: King James Version, eBible.org.},
  url       = {https://crosswire.org/sword/modules/ModInfo.jsp?modName=TSK},
}
""", encoding="utf-8", newline="\n")
    (ROOT / "tsk.synp").write_text(
        'PROJECT tsk\n\nTEMPLATE "tsk.synt"\nINCLUDE BIBLIOGRAPHY "tsk.bib"\nINCLUDE ANNOTATIONS "tsk.syn"\n'
        + "".join(f'INCLUDE ANNOTATIONS "annotations/{f}"\n' for f in files) + 'INCLUDE ONTOLOGY "tsk.syno"\n\nEND PROJECT\n',
        encoding="utf-8", newline="\n")
    print(dict(counts), "| left out:", dict(problems), "|", len(files), "files,", sum(f.stat().st_size for f in ANN.glob("*.syn")) // 1024, "KB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
