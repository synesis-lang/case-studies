"""Facets of Nave's headings: the same heading, in different subjects (2026-12-19).

    python tools/facets.py            # report only
    python tools/facets.py --write    # facets.tsv, the template and the annotations (back them up first)

A facet is a heading that Nave himself repeats under many subjects ("Prophecies concerning", "Instances of",
"Death of"). The rule is mechanical and has no judgement in it:
  - the heading is lower-cased, its spaces collapsed and its closing punctuation removed;
  - if that text is the heading of at least MIN_ENTRIES different entries, it is a facet;
  - every item whose heading has that text gets `facet: <slug>`. Items whose heading is rarer, or written
    differently, get no facet. Variants are NOT merged ("Death of" and "Death and burial of" are two facets).
Nothing is read into the heading. facets.tsv lists every facet with its counts, for the researcher to review.
"""
from __future__ import annotations

import collections
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MIN_ENTRIES = 5
BEGIN, END = "# facet:begin", "# facet:end"


def norm(heading: str) -> str:
    return re.sub(r"\s+", " ", heading.strip().lower()).rstrip(" .;:,")


def slug(text: str, taken: set[str]) -> str:
    base = re.sub(r"[^a-z0-9]+", "_", text).strip("_")[:48] or "facet"
    name, n = base, 2
    while name in taken:
        name, n = f"{base}_{n}", n + 1
    taken.add(name)
    return name


def read_items():
    for path in sorted((ROOT / "annotations").glob("nave_*.syn")):
        text = path.read_text(encoding="utf-8")
        yield path, text, re.findall(r"^ITEM .*?^END ITEM", text, re.S | re.M)


def main() -> int:
    write = "--write" in sys.argv
    entries, lines, raw = collections.defaultdict(set), collections.Counter(), collections.defaultdict(collections.Counter)
    total = with_heading = 0
    for _, _, items in read_items():
        for block in items:
            total += 1
            h = re.search(r"^    heading: (.*)$", block, re.M)
            if not h:
                continue
            with_heading += 1
            k = norm(h[1])
            entries[k].add(re.search(r"^    entry: (.*)$", block, re.M)[1])
            lines[k] += 1
            raw[k][h[1].strip()] += 1
    keep = sorted((k for k in entries if len(entries[k]) >= MIN_ENTRIES), key=lambda k: (-len(entries[k]), k))
    taken: set[str] = set()
    slugs = {k: slug(k, taken) for k in keep}
    def pretty(t):
        t = t.rstrip(" .;:,")
        return t.capitalize() if t.isupper() else t
    label = {k: pretty(raw[k].most_common(1)[0][0]) for k in keep}
    covered = sum(lines[k] for k in keep)
    print(f"{total} items, {with_heading} with a heading; {len(keep)} facets (heading in >= {MIN_ENTRIES} entries) cover {covered} items "
          f"({100 * covered / total:.0f}% of the items, {100 * covered / with_heading:.0f}% of the headings)")
    for k in keep[:12]:
        print(f"  {len(entries[k]):4d} entries {lines[k]:6d} lines  {label[k]}")
    if not write:
        return 0

    (ROOT / "facets.tsv").write_text("facet\tlabel\tentries\tlines\tvariants\n" + "".join(
        f"{slugs[k]}\t{label[k]}\t{len(entries[k])}\t{lines[k]}\t{len(raw[k])}\n" for k in keep), encoding="utf-8", newline="\n")

    # the template: the field and its values, between markers so the script can run again
    template = (ROOT / "nave.synt").read_text(encoding="utf-8")
    template = re.sub(rf"{BEGIN}.*?{END}\n\n?", "", template, flags=re.S)
    if "    OPTIONAL facet\n" not in template:
        template = template.replace("    OPTIONAL subheading\n", "    OPTIONAL subheading\n    OPTIONAL facet\n", 1)
    block = (f"{BEGIN}\nFIELD facet TYPE ENUMERATED\n    SCOPE ITEM\n"
             "    DESCRIPTION Faceta do tópico: o mesmo tópico (heading) que Nave repete sob vários verbetes\n    VALUES\n"
             + "".join(f"        {slugs[k]}: {label[k]}\n" for k in keep) + "    END VALUES\n    GUIDELINES\n"
             f"        É derivado do campo heading por regra mecânica, sem interpretação: o texto do tópico, em minúsculas, sem espaços repetidos nem pontuação final,\n"
             f"        igual ao tópico de pelo menos {MIN_ENTRIES} verbetes diferentes.\n"
             "        Não junte variantes: Death of e Death and burial of são facetas diferentes.\n"
             "        Deixe vazio quando o tópico é mais raro ou está escrito de outro modo. Nem todo item tem faceta.\n"
             "        A lista completa, com as contagens, está em facets.tsv.\n"
             "        Correto: heading Prophecies concerning -> facet prophecies_concerning\n"
             "        Errado: dar facet a um tópico só porque o assunto lembra outro\n"
             f"    END GUIDELINES\nEND FIELD\n{END}\n\n")
    marker = "# ============================================\n# CAMPOS DE ONTOLOGY"
    template = template.replace(marker, block + marker, 1)
    (ROOT / "nave.synt").write_text(template, encoding="utf-8", newline="\n")

    by_text = {k: slugs[k] for k in keep}
    n_set = 0
    for path, text, items in read_items():
        new = text
        for block_ in items:
            lines_ = [l for l in block_.split("\n") if not l.startswith("    facet:")]
            h = next((l for l in lines_ if l.startswith("    heading: ")), None)
            if h and norm(h[len("    heading: "):]) in by_text:
                lines_.insert(lines_.index(h) + 1, f"    facet: {by_text[norm(h[len('    heading: '):])]}")
                n_set += 1
            new = new.replace(block_, "\n".join(lines_), 1)
        path.write_text(new, encoding="utf-8", newline="\n")
    print("facet written on", n_set, "items; facets.tsv and nave.synt updated")
    return 0


if __name__ == "__main__":
    sys.exit(main())
