"""Builds the dashboard data from the compiled Synesis project.

    synesis compile thompson_bible.synp --json .cache/thompson.json
    python tools/export.py

Output in web/data/:
    core.json            topics, SEE links, counts per book, questions, pairs, crossroads
    chains/<n>.json      one file per topic: the references in Thompson's order
    verses/<Book>.json   KJV text of the verses the chains use
and in web/: references.csv, see_links.csv and the template, for download.

Everything presented as a result is computed here, so that the rule can be read.

Two kinds of connection are never mixed:
    SEE       printed by Thompson: "for this, see also that topic"
    shared    two topics hold the same passage; the connection is the reader's inference

Sides of a paired topic. The title names two sides (FAITH-UNBELIEF) and the lettered parts
usually follow that order: a part belongs to the second side from the first part that names
the second word onward. Thompson does not always keep the order (under JOY-SORROW, "Sorrow
Banished" opens a run of parts about joy), so every pair was read and the exceptions are in
SECOND_SIDE. Topics whose two names are not sides of one theme (ISRAEL-THE JEWS) are no pair.
"""

from __future__ import annotations

import csv
import json
import re
import shutil
import sys
from collections import Counter, defaultdict
from datetime import date

import source

PROJECT, WEB = source.PROJECT, source.PROJECT / "web"
OT = {b[0] for b in source.BOOKS[:39]}
GROUPS = [
    ("law", "Law", ["Gen", "Exo", "Lev", "Num", "Deu"]),
    ("history", "History", ["Jos", "Jdg", "Rut", "1Sa", "2Sa", "1Ki", "2Ki", "1Ch", "2Ch", "Ezr", "Neh", "Est"]),
    ("poetry", "Poetry and wisdom", ["Job", "Psa", "Pro", "Ecc", "Sng"]),
    ("prophets", "Prophets", [b[0] for b in source.BOOKS[22:39]]),
    ("gospels", "Gospels and Acts", ["Mat", "Mrk", "Luk", "Jhn", "Act"]),
    ("letters", "Letters", [b[0] for b in source.BOOKS[44:65]]),
    ("revelation", "Revelation", ["Rev"]),
]
GROUP_OF = {b: g for g, _, bs in GROUPS for b in bs}


# Letters of the parts that stand on the second side, where the title order does not tell.
SECOND_SIDE = {
    "CONFESSION-DENIAL": "B", "COURAGE-FEAR": "DEFGH", "DETERIORATION-DEVELOPMENT": "DEFGI", "FAVOUR-DISFAVOUR": "C",
    "FRIENDSHIP-FRIENDLESSNESS": "DEF", "HASTE-DELAY": "BC", "HEALTH-DISEASE": "BCDEFI", "HONOUR-DISHONOUR": "GH",
    "HOPE-DESPAIR": "DEFG", "INNOCENCE-GUILT": "EFGH", "JOY-SORROW": "LMNO", "REVERENCE-IRREVERENCE": "CD",
    "RIGHTEOUS-WICKED": "CD", "SALVATION-CONDEMNATION": "FGH", "SELF-ABASEMENT-SELF-EXALTATION": "BC",
    "SELF-INDULGENCE-SELF-DENIAL": "FGH", "SELF-JUSTIFICATION-SELF-CONDEMNATION": "D", "SELFISHNESS-UNSELFISHNESS": "BC",
    "TEMPERANCE-INTEMPERANCE": "CD",
}
NOT_PAIRS = {"ISRAEL-THE JEWS", "SATAN-EVIL SPIRITS"}


def one(v):
    return v[0] if isinstance(v, list) else v


def stem(word: str) -> str:
    return re.sub(r"[^A-Z]", "", word.upper())[:6]


def split_title(title: str) -> list[str]:
    """Two sides of FAITH-UNBELIEF, SELF-WILL-SUBMISSION or MIND, CARNAL-SPIRITUAL; [] otherwise."""
    if title in NOT_PAIRS:
        return []
    if title.startswith("SELF-"):
        m = re.match(r"^(SELF-.+?)-((?:SELF-)?.+)$", title)
        return [m[1], m[2]] if m else []
    m = re.match(r"^(?:([A-Z' ]+), )?([A-Z' ]+)-([A-Z' ]+)$", title)
    if not m:
        return []
    return [f"{m[1]}, {m[2]}", f"{m[1]}, {m[3]}"] if m[1] else [m[2], m[3]]


def parse_passage(p: str) -> tuple:
    b, rest = p.split(" ", 1)
    m = re.fullmatch(r"(\d+):(\d+)(?:-(?:(\d+):)?(\d+))?", rest)
    c1, v1 = int(m[1]), int(m[2])
    return b, c1, v1, int(m[3] or c1), int(m[4] or v1)


def verses_of(ref: tuple, chapters: dict) -> list[tuple]:
    b, c1, v1, c2, v2 = ref
    out = []
    for c in range(c1, c2 + 1):
        for v in range(v1 if c == c1 else 1, (v2 if c == c2 else chapters[(b, c)]) + 1):
            out.append((b, c, v))
    return out


def pretty(ident: str, title: str) -> str:
    """CHRIST'S DIVINITY-HUMANITY -> Christ's Divinity – Humanity."""
    small = {"of", "the", "and", "or", "to", "in", "a", "on", "from", "for", "with", "as", "by", "their", "who"}
    words = re.split(r"([ \-,;()/])", title.lower())
    out, first = [], True
    for w in words:
        if not w or w in " -,;()/":
            out.append(w)
            if w in ("-", ",", ";", "("):
                first = True
            continue
        out.append(w if (w in small and not first) else w[:1].upper() + w[1:])
        first = False
    s = "".join(out)
    return re.sub(r"\bGod's\b", "God's", s).replace("The; the Word", "The; The Word")


def main() -> int:
    d = json.loads((source.CACHE / "thompson.json").read_text(encoding="utf-8"))
    kjv = source.load_kjv()
    chapters: dict = Counter()
    for b, c, v in kjv:
        chapters[(b, c)] = max(chapters[(b, c)], v)
    titles = {}
    raw_topics, _ = source.load_topics()
    by_norm = {source.norm(k): k for k in raw_topics}
    for tid in d["ontology"]:
        titles[tid] = by_norm[source.norm(tid)]

    # --- chains, in Thompson's order
    chains = defaultdict(list)
    for it in d["corpus"]:
        x = it["data"]
        chains[one(x["topic"])].append({"n": int(one(x["position"])), "p": one(x["passage"]), "part": one(x.get("part")) or "",
                                        "section": one(x.get("section")) or "", "heading": one(x.get("heading")) or ""})
    for c in chains.values():
        c.sort(key=lambda r: r["n"])
        assert [r["n"] for r in c] == list(range(1, len(c) + 1))

    order = sorted(d["ontology"], key=lambda t: titles[t])
    index = {t: i for i, t in enumerate(order)}
    verse_topics: dict = defaultdict(set)
    used_verses: set = set()
    held: dict = defaultdict(set)          # every reading, long ones included
    topics, see = [], []
    for t in order:
        o = d["ontology"][t]
        refs = chains.get(t, [])
        for r in refs:
            r["ref"] = parse_passage(r["p"])
            r["verses"] = verses_of(r["ref"], chapters)
            used_verses.update(r["verses"])
            for v in r["verses"]:
                held[v].add(index[t])
            if len(r["verses"]) <= 3:              # long readings do not make a crossroad
                for v in r["verses"]:
                    verse_topics[v].add(index[t])
        books = Counter(r["ref"][0] for r in refs)
        parts = list(dict.fromkeys(r["part"] for r in refs if r["part"]))
        sides = split_title(titles[t])
        side_of = {}
        if sides and parts:
            word = stem(sides[1].split(", ")[-1])
            second = next((i for i, p in enumerate(parts) if word in {stem(w) for w in re.findall(r"[A-Za-z']+", p[2:])}), None)
            if titles[t] in SECOND_SIDE:
                side_of = {p: int(p[0] in SECOND_SIDE[titles[t]]) for p in parts}
            elif second:
                side_of = {p: int(i >= second) for i, p in enumerate(parts)}
        topics.append({
            "id": t, "title": pretty(t, titles[t]), "desc": one(o.get("description")) or "",
            "n": len(refs), "cat": one(o["category"]), "locus": one(o.get("locus")) or "", "icon": one(o.get("icon")) or one(o["category"]),
            "books": dict(books), "parts": parts,
            "sides": [pretty("", s) for s in sides] if side_of else [],
            "balance": [sum(side_of.get(r["part"]) == k for r in refs) for k in (0, 1)] if side_of else [],
            "side_books": [dict(Counter(r["ref"][0] for r in refs if side_of.get(r["part"]) == k)) for k in (0, 1)] if side_of else [],
        })
        topics[-1]["_side"] = side_of
        for item in filter(None, (one(o.get("see")) or "").split(", ")):
            labels = [m[1] for m in re.finditer(r"(?:^| \| )([^|>]*?)(?: \[[^\]]*\])? > " + re.escape(item) + r"(?= \| |$)", one(o.get("see_labels")) or "")]
            see.append([index[t], index[item], list(dict.fromkeys(labels))])

    # --- files per chain and per book
    data = WEB / "data"
    if data.exists():
        shutil.rmtree(data)
    (data / "chains").mkdir(parents=True)
    (data / "verses").mkdir()
    for t in order:
        refs, side = chains.get(t, []), topics[index[t]]["_side"]
        rows = [[r["p"], r["part"], r["section"], r["heading"], side.get(r["part"], -1) if side else -1] for r in refs]
        (data / "chains" / f"{index[t]}.json").write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    text = defaultdict(dict)
    for b, c, v in sorted(used_verses, key=lambda x: (source.ORDER[x[0]], x[1], x[2])):
        text[b][f"{c}:{v}"] = [kjv[(b, c, v)], sorted(held.get((b, c, v), []))]
    for b, vs in text.items():
        (data / "verses" / f"{b}.json").write_text(json.dumps(vs, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # --- shared passages between topics (same verse, short references)
    shared, example = Counter(), {}
    for v in sorted(verse_topics, key=lambda x: (source.ORDER[x[0]], x[1], x[2])):
        ts = sorted(verse_topics[v])
        for i, a in enumerate(ts):
            for b in ts[i + 1:]:
                shared[(a, b)] += 1
                example.setdefault((a, b), []).append(f"{v[0]} {v[1]}:{v[2]}")
    see_pairs = {(min(a, b), max(a, b)) for a, b, _ in see}
    crossroads = sorted(((v, sorted(ts)) for v, ts in verse_topics.items() if len(ts) >= 5),
                        key=lambda x: (-len(x[1]), source.ORDER[x[0][0]], x[0][1], x[0][2]))

    for t in topics:
        t.pop("_side")
        t["see_in"] = 0
        t["see_out"] = 0
    for a, b, _ in see:
        topics[a]["see_out"] += 1
        topics[b]["see_in"] += 1

    with_refs = [t for t in topics if t["n"]]
    bridges = [t for t in with_refs if any(b in OT for b in t["books"]) and any(b not in OT for b in t["books"])]
    total = sum(t["n"] for t in topics)
    per_book = Counter()
    for t in topics:
        per_book.update(t["books"])
    verses_in = Counter(b for b, _, _ in kjv)
    touched = Counter(b for b, _, _ in verse_topics)
    loci = [{"id": v["label"], "name": v["description"]} for v in d["template"]["field_specs"]["locus"]["values"]]
    cats = [{"id": v["label"], "name": v["description"]} for v in d["template"]["field_specs"]["category"]["values"]]
    for x in loci:
        ts = [t for t in with_refs if t["locus"] == x["id"]]
        x["topics"], x["refs"] = len(ts), sum(t["n"] for t in ts)
    for x in cats:
        ts = [t for t in with_refs if t["cat"] == x["id"]]
        x["topics"], x["refs"] = len(ts), sum(t["n"] for t in ts)

    core = {
        "generated": date.today().isoformat(),
        "counts": {"topics": len(with_refs), "pointers": len(topics) - len(with_refs), "refs": total, "see": len(see),
                   "see_topics": len({x for a, b, _ in see for x in (a, b)}), "bridges": len(bridges),
                   "ot_only": sum(all(b in OT for b in t["books"]) for t in with_refs),
                   "nt_only": sum(not any(b in OT for b in t["books"]) for t in with_refs),
                   "verses": len(used_verses), "verses_short": len(verse_topics), "kjv": len(kjv), "pairs": sum(bool(t["balance"]) for t in topics),
                   "crossroads": len(crossroads), "shared": len(shared), "shared_no_see": sum(p not in see_pairs for p in shared),
                   "single": sum(t["n"] == 1 for t in with_refs), "in_locus": sum(bool(t["locus"]) for t in with_refs),
                   "refs_locus": sum(t["n"] for t in with_refs if t["locus"])},
        "books": [{"id": b, "name": source.NAME[b], "group": GROUP_OF[b], "refs": per_book[b], "verses": verses_in[b], "touched": touched[b],
                   "chapters": [chapters[(b, c)] for c in range(1, max(x for y, x in chapters if y == b) + 1)]}
                  for b, *_ in source.BOOKS],
        "groups": [{"id": g, "name": n} for g, n, _ in GROUPS],
        "categories": cats, "loci": loci, "topics": topics, "see": see,
        "crossroads": [[f"{b} {c}:{v}", ts] for (b, c, v), ts in crossroads],
        "nt_bridge": nt_bridge(held, verse_topics),
    }
    core["questions"] = questions(core, shared, see_pairs, example)
    (data / "shared.json").write_text(json.dumps([[a, b, n, example[(a, b)][:6]] for (a, b), n in sorted(shared.items())],
                                                 separators=(",", ":")), encoding="utf-8")
    (data / "core.json").write_text(json.dumps(core, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    with (WEB / "references.csv").open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(["topic", "position", "passage", "part", "section", "heading"])
        for t in order:
            for r in chains.get(t, []):
                w.writerow([t, r["n"], r["p"], r["part"], r["section"], r["heading"]])
    with (WEB / "see_links.csv").open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(["from", "to", "wording"])
        w.writerows([order[a], order[b], " / ".join(ls)] for a, b, ls in see)
    shutil.copyfile(PROJECT / "thompson_bible.synt", WEB / "thompson_bible.synt")
    print(json.dumps(core["counts"], indent=0).replace("\n", " "))
    print(f"core.json {(data / 'core.json').stat().st_size / 1024:.0f} KB; pairs: {[(t['title'], t['balance']) for t in topics if t['balance']][:12]}")
    print("pairs not split:", [titles[t['id']] for t in topics if split_title(titles[t["id"]]) and not t["balance"]])
    return 0


def questions(core: dict, shared: Counter, see_pairs: set, example: dict) -> list:
    """Questions the structure lets one ask. The answers are counts of this data, nothing else."""
    T, c = core["topics"], core["counts"]
    with_refs = [(i, t) for i, t in enumerate(T) if t["n"]]
    name = lambda i: T[i]["title"]
    full = lambda p: f"{source.NAME[p.split()[0]]} {p.split()[1]}"
    out = []

    def q(qid, title, note, answer, kind, rows):
        out.append({"id": qid, "title": title, "note": note, "answer": answer, "kind": kind, "rows": rows})

    far = sorted(with_refs, key=lambda x: (-len(x[1]["books"]), -x[1]["n"]))[:15]
    q("reach", "Which themes does Thompson stretch farthest?",
      "Number of books a chain touches, out of 66. A long chain is not always a wide one.",
      f"{name(far[0][0])} reaches {len(far[0][1]['books'])} of the 66 books, then {name(far[1][0])} ({len(far[1][1]['books'])}) and "
      f"{name(far[2][0])} ({len(far[2][1]['books'])}). Half of all chains stay within {sorted(len(t['books']) for _, t in with_refs)[len(with_refs) // 2]} books or fewer.",
      "topics", [[i, len(t["books"]), "books"] for i, t in far])
    br = [(i, t, sum(n for b, n in t["books"].items() if b in OT)) for i, t in with_refs]
    br = sorted(((i, t, o) for i, t, o in br if 0 < o < t["n"]), key=lambda x: -min(x[2], x[1]["n"] - x[2]))[:15]
    q("bridges", "Which chains join the two Testaments?",
      "Ordered by the smaller side, so that a chain must be strong in both to come first.",
      f"{c['bridges']} of the {c['topics']:,} chains hold verses from both Testaments; {c['ot_only']} stay in the Old and {c['nt_only']} in the New. "
      f"The strongest bridge is {name(br[0][0])}: {br[0][2]} references in the Old, {br[0][1]['n'] - br[0][2]} in the New.",
      "split", [[i, o, t["n"] - o] for i, t, o in br])
    cited = sorted(with_refs, key=lambda x: (-x[1]["see_in"], -x[1]["n"]))[:15]
    q("hubs", "To which themes does he keep sending the reader?",
      "SEE cross-references received from other topics. This is Thompson's own network, not a computation over verses.",
      f"{name(cited[0][0])} is named by {cited[0][1]['see_in']} other topics, {name(cited[1][0])} by {cited[1][1]['see_in']} and "
      f"{name(cited[2][0])} by {cited[2][1]['see_in']}. In all, {c['see']:,} links join {c['see_topics']} topics; the other "
      f"{len(T) - c['see_topics']:,} stand alone.", "topics", [[i, t["see_in"], "links in"] for i, t in cited])
    loci = sorted(core["loci"], key=lambda x: -x["refs"])
    out_l = sorted(((i, t) for i, t in with_refs if not t["locus"]), key=lambda x: -x[1]["n"])[:15]
    q("outside", "What does the work hold that a systematic theology would not?",
      "The headings of systematic theology are a reading layer added by this project, still to be confirmed. Thompson does not use them.",
      f"{c['in_locus']} chains, with {round(100 * c['refs_locus'] / c['refs'])}% of the references, would stand under a heading of systematic theology; "
      f"{loci[0]['name']} is the largest. The rest is persons, places, things and daily life: {name(out_l[0][0])} alone has {out_l[0][1]['n']} references.",
      "topics", [[i, t["n"], "references"] for i, t in out_l])
    dens = sorted(core["books"], key=lambda b: -b["touched"] / b["verses"])
    q("density", "Where is Scripture thick with chains, and where is it silent?",
      "Share of the verses of each book that stand in at least one chain. Readings of more than three verses are left out: they would fill whole chapters at once.",
      f"Thompson picks out {c['verses_short']:,} of the {c['kjv']:,} verses ({round(100 * c['verses_short'] / c['kjv'])}%). The densest book is {dens[0]['name']} "
      f"({round(100 * dens[0]['touched'] / dens[0]['verses'])}%); the thinnest is {dens[-1]['name']} ({round(100 * dens[-1]['touched'] / dens[-1]['verses'])}%).",
      "books", [[b["id"], round(100 * b["touched"] / b["verses"], 1)] for b in core["books"]])
    pr = [(i, t) for i, t in with_refs if t["balance"]]
    first = sum(t["balance"][0] > t["balance"][1] for _, t in pr)
    tilt = sorted((x for x in pr if x[1]["n"] >= 40), key=lambda x: -max(x[1]["balance"]) / sum(x[1]["balance"]))[:15]
    q("sides", "In the paired themes, which side does he fill?",
      "Only topics whose title names two sides. The list keeps pairs with 40 references or more.",
      f"Of {len(pr)} paired themes, {first} give more verses to the side named first. The most uneven is {name(tilt[0][0])}: "
      f"{tilt[0][1]['balance'][0]} against {tilt[0][1]['balance'][1]}.", "pairs", [[i, *t["balance"]] for i, t in tilt])
    un = sorted(((p, n) for p, n in shared.items() if p not in see_pairs), key=lambda x: (-x[1], x[0]))[:15]
    q("unlinked", "Which themes share verses that he never linked?",
      "Two topics that hold the same verses with no SEE between them, in either direction. The connection is the reader's, not Thompson's.",
      f"{c['shared_no_see']:,} pairs of topics share at least one verse with no printed link. The closest are {name(un[0][0][0])} and "
      f"{name(un[0][0][1])}, with {un[0][1]} verses in common.", "shared", [[a, b, n, example[(a, b)][:8]] for (a, b), n in un])
    cr = core["crossroads"]
    q("crossroads", "Which verses carry the most themes?",
      "Verses held by five chains or more, counting only readings of up to three verses.",
      f"{c['crossroads']} verses stand in five chains or more. {full(cr[0][0])} stands in {len(cr[0][1])}.", "verses", [[v, ts] for v, ts in cr[:12]])
    nb = core["nt_bridge"]
    if nb:
        hit = Counter(t for _, ts, _ in nb for t in ts)
        alone, inside = sum(bool(ts) for _, ts, _ in nb), sum(not ts and h > 0 for _, ts, h in nb)
        top = hit.most_common(1)[0]
        q("synesis", "How does Thompson read the verses on understanding?",
          "The companion study, Synesis NT, follows the Greek words for understanding (σύνεσις and its family) through 40 verses. These are the chains in which Thompson placed the same verses.",
          f"He picks out {alone} of the {len(nb)} verses, most often under {name(top[0])} ({top[1]}); the others are spread over {len(hit) - 1} more themes. "
          f"Another {inside} only fall inside longer readings, and {len(nb) - alone - inside} are in no chain.", "verses", [[v, ts] for v, ts, _ in nb])
    return out


def nt_bridge(held, picked) -> list:
    """The 40 verses of the companion study (Synesis NT) and the chains that hold them."""
    path = PROJECT.parent / "Synesis" / "web" / "dados.json"
    if not path.exists():
        return []
    code = {"Mt": "Mat", "Mc": "Mrk", "Lc": "Luk", "At": "Act", "Rm": "Rom", "Ef": "Eph", "Cl": "Col", "2Tm": "2Ti"}
    seen, out = set(), []
    for i in json.loads(path.read_text(encoding="utf-8"))["itens"]:
        if i["ref"] in seen:
            continue
        seen.add(i["ref"])
        b, cv = i["ref"].rsplit(" ", 1)
        b = code.get(b, b)
        c, v = map(int, cv.split("."))
        out.append([f"{b} {c}:{v}", sorted(picked.get((b, c, v), [])), len(held.get((b, c, v), []))])
    return sorted(out, key=lambda x: (source.ORDER[x[0].split()[0]], int(x[0].split()[1].split(":")[0]), int(x[0].split(":")[1])))


if __name__ == "__main__":
    sys.exit(main())
