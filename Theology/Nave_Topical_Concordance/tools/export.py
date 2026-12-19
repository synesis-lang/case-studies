"""Builds the dashboard data from the compiled Synesis project.

    synesis compile nave.synp --json .cache/nave.json
    python tools/export.py

Output in web/data/:
    core.json            entries, "See" links, counts per book, questions
    entries/<n>.json     one file per entry: its lines in Nave's order
    verses/<Book>.json   the King James text, and which entries cite each verse or chapter
    compare.json         entries that share a name with a Thompson chain, and the verses both hold
and in web/: references.csv, see_links.csv and the template, for download.

Rules that shape the numbers:
  - a verse "is filed under" an entry when a reference names it or a range that contains it;
    a reference to a whole chapter is kept apart and counts for no single verse;
  - the comparison with Thompson counts only references of up to MAX_RANGE verses, so that
    a long reading does not make two subjects share everything.
"""

from __future__ import annotations

import csv
import json
import re
import shutil
import sys
from collections import Counter, defaultdict
from datetime import date

import nave_source as source

PROJECT, WEB = source.PROJECT, source.PROJECT / "web"
SIBLINGS = PROJECT.parent
CODE = [b[0] for b in source.BOOKS]
GROUPS = [("law", "Law", CODE[:5]), ("history", "History", CODE[5:17]), ("poetry", "Poetry and wisdom", CODE[17:22]),
          ("prophets", "Prophets", CODE[22:39]), ("gospels", "Gospels and Acts", CODE[39:44]),
          ("letters", "Letters", CODE[44:65]), ("revelation", "Revelation", CODE[65:])]
GROUP_OF = {b: g for g, _, bs in GROUPS for b in bs}
MAX_RANGE = 5


def one(v):
    return v[0] if isinstance(v, list) else v


def dump(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def parse(p: str):
    """'Exo 6:16-20' | 'Gen 3:8-4:2' | 'Num 17' | '1Ch 23-26' -> (book, c1, v1, c2, v2); v1 None for chapters."""
    book, rest = p.split(" ", 1)
    m = re.fullmatch(r"(\d+)(?::(\d+))?(?:-(?:(\d+):)?(\d+))?", rest)
    c1 = int(m[1])
    if m[2] is None:
        return book, c1, None, int(m[4] or c1), None
    return book, c1, int(m[2]), int(m[3] or c1), int(m[4] or m[2])


def enum_labels(template: str, field: str) -> dict:
    block = template[template.index(f"FIELD {field} TYPE ENUMERATED"):]
    block = block[block.index("VALUES"):block.index("END VALUES")]
    return {k: v.strip() for k, v in re.findall(r"^\s+(\w+):\s*(.+)$", block, re.M)}


def main() -> int:
    data = json.loads((source.CACHE / "nave.json").read_text(encoding="utf-8"))
    onto = data["ontology"]
    kjv = source.bible.load_kjv()
    size = defaultdict(int)
    for b, c, v in kjv:
        size[b, c] = max(size[b, c], v)
    chapters = {b: [size[b, c] for c in range(1, max(x for bb, x in size if bb == b) + 1)] for b in CODE}

    rows = defaultdict(list)
    for item in data["corpus"]:
        f = item["data"]
        rows[one(f["entry"])].append((int(one(f["position"])), one(f.get("passage")) or "", one(f.get("sense")) or "",
                                      one(f.get("heading")) or "", one(f.get("subheading")) or "", one(f.get("facet")) or ""))
    ids = sorted(onto, key=lambda k: (one(onto[k]["title"]).lower(), k))
    at = {k: i for i, k in enumerate(ids)}

    see, see_out = [], defaultdict(list)
    for k in ids:
        for label in filter(None, (one(onto[k].get("see_labels")) or "").split(" | ")):
            path, to = label.rsplit(" => ", 1)
            path = "" if path == "See" else path
            see_out[at[k]].append([path, at[to]])
            see.append((at[k], at[to]))
    pairs = sorted(set(see))
    see_in = Counter(b for _, b in pairs)
    out_n = Counter(a for a, _ in pairs)

    topics = {one(onto[k]["title"]).upper(): k for k in ids}
    thompson_icons = {}
    tcore = json.loads((SIBLINGS / "Thompson_Chain_Reference" / "web" / "data" / "core.json").read_text(encoding="utf-8"))
    for t in tcore["topics"]:
        for name in (t["title"], *(t.get("sides") or [])):
            thompson_icons.setdefault(source.norm(name), t["icon"])

    (WEB / "data" / "entries").mkdir(parents=True, exist_ok=True)      # files are overwritten: the set of names is fixed
    (WEB / "data" / "verses").mkdir(exist_ok=True)

    facet_rows = defaultdict(Counter)
    entries, verse_in, chapter_in, short = [], defaultdict(set), defaultdict(set), defaultdict(set)
    book_refs, total, csv_rows, verse_count = Counter(), 0, [], Counter()
    for i, k in enumerate(ids):
        lines = sorted(rows.get(k, []))
        books, n, senses, branches = Counter(), 0, set(), set()
        for _, p, sense, heading, sub, facet in lines:
            if facet:
                facet_rows[facet][i] += 1
            if sense and p:
                senses.add(sense)
            if heading or sense:
                branches.add((sense, heading, sub))
            if not p:
                continue
            b, c1, v1, c2, v2 = parse(p)
            n += 1
            books[b] += 1
            book_refs[b] += 1
            csv_rows.append([one(onto[k]["title"]), sense, heading, sub, p])
            if v1 is None:
                for c in range(c1, c2 + 1):
                    chapter_in[b, c].add(i)
                continue
            span = [(b, c, v) for c in range(c1, c2 + 1) for v in range(v1 if c == c1 else 1, (v2 if c == c2 else size[b, c]) + 1)]
            for key in span:
                verse_in[key].add(i)
            if len(span) <= MAX_RANGE:
                short[i].update(span)
        total += n
        t = one(onto[k]["title"])
        cat = one(onto[k]["category"])
        names = (source.norm(t), source.norm(re.sub(r"\([^)]*\)", "", t)))
        entry = {"id": k, "title": t, "cat": cat, "n": n, "senses": len(senses), "books": len(books),
                 "out": out_n[i], "in": see_in[i], "gloss": (one(onto[k].get("description")) or "")[:110],
                 "icon": next((thompson_icons[x] for x in names if x in thompson_icons), cat)}
        if one(onto[k].get("locus")):
            entry["locus"] = one(onto[k]["locus"])
        entries.append(entry)
        dump(WEB / "data" / "entries" / f"{i}.json", {"rows": [list(x[1:]) for x in lines], "see": see_out.get(i, []), "books": books})

    for b in CODE:
        out = {}
        for c, nv in enumerate(chapters[b], 1):
            if (b, c) in chapter_in:
                out[str(c)] = sorted(chapter_in[b, c])
            for v in range(1, nv + 1):
                out[f"{c}:{v}"] = [kjv[b, c, v], sorted(verse_in.get((b, c, v), []))]
        dump(WEB / "data" / "verses" / f"{b}.json", out)

    # --- the same names in Thompson
    by_name = {}
    for i, e in enumerate(entries):
        for x in (source.norm(e["title"]), source.norm(re.sub(r"\([^)]*\)", "", e["title"]))):
            by_name.setdefault(x, i)
    compare = []
    for ti, t in enumerate(tcore["topics"]):
        if not t["n"]:
            continue
        sides = [t["title"], *(t.get("sides") or [])]
        hits = sorted({by_name[source.norm(s)] for s in sides if source.norm(s) in by_name})
        if not hits:
            continue
        chain = json.loads((SIBLINGS / "Thompson_Chain_Reference" / "web" / "data" / "chains" / f"{ti}.json").read_text(encoding="utf-8"))
        held = set()
        for r in chain:
            b, c1, v1, c2, v2 = parse(r[0])
            span = [(b, c, v) for c in range(c1, c2 + 1) for v in range(v1 if c == c1 else 1, (v2 if c == c2 else size[b, c]) + 1)]
            if len(span) <= MAX_RANGE:
                held.update(span)
        mine = set().union(*(short[i] for i in hits))
        both = sorted(mine & held, key=lambda x: (source.ORDER[x[0]], x[1], x[2]))
        compare.append({"t": t["id"], "title": t["title"], "entries": hits, "nave": len(mine), "th": len(held), "both": len(both),
                        "verses": [f"{b} {c}:{v}" for b, c, v in both]})
    dump(WEB / "data" / "compare.json", compare)

    template = (PROJECT / "nave.synt").read_text(encoding="utf-8")
    cats = enum_labels(template, "category")
    loci = enum_labels(template, "locus")
    facet_names = enum_labels(template, "facet")
    facets = sorted(({"id": f, "label": facet_names[f], "entries": len(facet_rows[f]), "lines": sum(facet_rows[f].values())}
                     for f in facet_names if facet_rows[f]), key=lambda x: (-x["entries"], x["id"]))
    dump(WEB / "data" / "facets.json", {f["id"]: sorted(([i, n] for i, n in facet_rows[f["id"]].items()), key=lambda x: (-x[1], entries[x[0]]["title"])) for f in facets})
    cat_n = Counter(e["cat"] for e in entries)
    top = lambda key, n=15: sorted(range(len(entries)), key=lambda i: (-entries[i][key], entries[i]["title"]))[:n]
    crossroads = sorted(verse_in, key=lambda x: (-len(verse_in[x]), source.ORDER[x[0]], x[1], x[2]))[:40]
    counts = {
        "entries": len(entries), "refs": total, "lines": sum(len(v) for v in rows.values()),
        "see": len(pairs), "homonyms": sum(e["senses"] > 1 for e in entries), "pointers": sum(not e["n"] for e in entries),
        "verses": len(verse_in), "kjv": len(kjv), "matched": len(compare), "in_locus": sum("locus" in e for e in entries),
        "facets": len(facets), "faceted": sum(f["lines"] for f in facets),
    }
    core = {
        "generated": date.today().isoformat(), "counts": counts,
        "books": [{"id": b, "name": source.NAME[b], "group": GROUP_OF[b], "chapters": chapters[b], "refs": book_refs[b]} for b in CODE],
        "groups": [{"id": g, "name": n} for g, n, _ in GROUPS],
        "categories": [{"id": c, "name": cats[c], "n": cat_n[c]} for c in cats if cat_n[c]],
        "loci": [{"id": c, "name": loci[c], "n": sum(e.get("locus") == c for e in entries),
                  "refs": sum(e["n"] for e in entries if e.get("locus") == c)} for c in loci],
        "entries": entries, "see": pairs, "facets": facets,
        "top": {"long": top("n"), "senses": top("senses"), "linked": top("in")},
        "crossroads": [[f"{b} {c}:{v}", len(verse_in[b, c, v])] for b, c, v in crossroads],
    }
    dump(WEB / "data" / "core.json", core)

    with open(WEB / "references.csv", "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(["entry", "sense", "heading", "subheading", "passage"])
        w.writerows(csv_rows)
    with open(WEB / "see_links.csv", "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(["from", "to"])
        w.writerows([entries[a]["title"], entries[b]["title"]] for a, b in pairs)
    shutil.copy(PROJECT / "nave.synt", WEB / "nave.synt")
    print(counts)
    print("core.json", (WEB / "data" / "core.json").stat().st_size // 1024, "KB; compare", len(compare), "matched;",
          sum(c["both"] for c in compare), "shared verses")
    print([(entries[i]["title"], entries[i]["senses"]) for i in core["top"]["senses"][:8]])
    return 0


if __name__ == "__main__":
    sys.exit(main())
