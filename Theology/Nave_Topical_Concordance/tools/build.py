"""Writes annotations/*.syn and nave.syno from the outline of the source module.

    python tools/build.py

One ITEM per reference, with its place in the outline (sense, heading, subheading, position).
A line with no reference and no "See" link still becomes an ITEM, so that nothing is lost.
The ontology gains the display title, the "See" links and the two reading layers of classify.py.
The KJV text is not repeated in the items: the dashboard joins it by reference.
"""

from __future__ import annotations

import re
import sys
from collections import defaultdict

import classify
import nave_source as source

PROJECT = source.PROJECT


def entry_id(key: str) -> str:
    return re.sub(r"[^A-Z0-9-]+", "_", key.upper()).strip("_")


def title(key: str) -> str:
    """'MINISTER, Christian' -> 'Minister, Christian'; names keep their capitals after a hyphen."""
    small = {"of", "the", "and", "or", "a", "an", "in", "to", "for", "at", "by", "on", "with", "from"}

    def word(w: str, first: bool) -> str:
        if not w.isupper() and w != w.lower():
            return w
        low = w.lower()
        if not first and low in small:
            return low
        return re.sub(r"(^|[-(\"“])([a-z])", lambda m: m[1] + m[2].upper(), low)

    return " ".join(word(w, i == 0) for i, w in enumerate(key.split()))


def value(s: str) -> str:
    """A TEXT value on one line that does not open like a field or a number followed by a colon."""
    s = re.sub(r"\s+", " ", s).strip(" ;,")
    s = re.sub(r"^(\d+):", r"\1 :", s).lstrip(": ")
    return s


def gloss(entry: dict) -> str:
    out = []
    for r in entry["rows"]:
        text = r["sense"] if r["sense"] and not r["heading"] and not r["sub"] else r["heading"] if not r["sub"] else ""
        if text and not re.fullmatch(r"(See( also)?|Also called)?", text) and text not in out:
            out.append(text)
    return " / ".join(out)


def main() -> int:
    source.fetch()
    entries, report = source.load_entries()
    ids = {k: entry_id(k) for k in entries}
    if len(set(ids.values())) != len(ids):
        raise SystemExit("ERROR: two entries share an identifier")
    cat, locus = classify.classify(entries)
    find = source.resolver(list(entries))

    items = defaultdict(list)
    for key, e in entries.items():
        position = 0
        for row in e["rows"]:
            if not row["refs"] and (row["see"] or not (row["sub"] or row["heading"] or row["sense"])):
                continue
            for ref in row["refs"] or [None]:
                position += 1
                lines = [f"    entry: {ids[key]}"]
                if ref:
                    lines.insert(0, f"    passage: {source.text_of(ref)}")
                for field, src in (("sense", "sense"), ("heading", "heading"), ("subheading", "sub")):
                    if value(row[src]):
                        lines.append(f"    {field}: {value(row[src])}")
                lines.append(f"    position: {position}")
                letter = ids[key][0] if ids[key][0].isalpha() else "A"
                items[letter].append("ITEM @nave1905\n" + "\n".join(lines) + "\nEND ITEM\n")

    for letter, blocks in sorted(items.items()):
        (PROJECT / "annotations" / f"nave_{letter}.syn").write_text("\n".join(blocks), encoding="utf-8", newline="\n")

    blocks, links = [], 0
    for key in sorted(entries, key=lambda k: ids[k]):
        lines = [f"ONTOLOGY {ids[key]}", f"    title: {value(title(key))}"]
        if value(gloss(entries[key])):
            lines.append(f"    description: {value(gloss(entries[key]))}")
        targets, labels = [], []
        for row in entries[key]["rows"]:
            where = " > ".join(value(x).replace("|", "/").replace(">", "-") for x in (row["sense"], row["heading"], row["sub"])
                               if value(x) and not re.fullmatch(r"See( also)?", x))
            for name in row["see"]:
                to = find(name)
                if not to or to == key:
                    continue
                labels.append(f"{where or 'See'} => {ids[to]}")
                if ids[to] not in targets:
                    targets.append(ids[to])
        links += len(targets)
        if targets:
            lines.append(f"    see: {', '.join(targets)}")
        if labels:
            lines.append(f"    see_labels: {' | '.join(labels)}")
        lines.append(f"    category: {cat[key]}")
        if key in locus:
            lines.append(f"    locus: {locus[key]}")
        blocks.append("\n".join(lines) + "\nEND ONTOLOGY\n")
    (PROJECT / "nave.syno").write_text("\n".join(blocks), encoding="utf-8", newline="\n")
    print(f"{sum(map(len, items.values()))} items; {len(blocks)} entries; {links} see links; {len(report['invalid'])} references not in the KJV left out")
    return 0


if __name__ == "__main__":
    sys.exit(main())
