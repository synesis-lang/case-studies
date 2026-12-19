"""Reads the CrossWire TSK module (public domain) and the KJV text.

Both files live in .cache/ (not versioned). `python tools/source.py` downloads what is
missing and prints a report for the corpus of this study.

The module is a SWORD zCom commentary: one entry per verse. Each entry is a list of
catchwords ("a living soul.") followed by their references, mixed with marginal notes.
"""

from __future__ import annotations

import html
import re
import struct
import sys
import urllib.request
import zipfile
import zlib
from pathlib import Path

PROJECT = Path(__file__).resolve().parent.parent
CACHE = PROJECT / ".cache"
URLS = {
    "TSK.zip": "https://crosswire.org/ftpmirror/pub/sword/packages/rawzip/TSK.zip",
    "eng-kjv2006_vpl.zip": "https://ebible.org/Scriptures/eng-kjv2006_vpl.zip",
}

# (code, English name, abbreviations used by the module)
BOOKS = [
    ("Gen", "Genesis", "Ge"), ("Exo", "Exodus", "Ex EX"), ("Lev", "Leviticus", "Le"), ("Num", "Numbers", "Nu"),
    ("Deu", "Deuteronomy", "De"), ("Jos", "Joshua", "Jos"), ("Jdg", "Judges", "Jud Jg"), ("Rut", "Ruth", "Ru"),
    ("1Sa", "1 Samuel", "1Sa"), ("2Sa", "2 Samuel", "2Sa"), ("1Ki", "1 Kings", "1Ki"), ("2Ki", "2 Kings", "2Ki 2KI"),
    ("1Ch", "1 Chronicles", "1Ch"), ("2Ch", "2 Chronicles", "2Ch"), ("Ezr", "Ezra", "Ezr"), ("Neh", "Nehemiah", "Ne"),
    ("Est", "Esther", "Es"), ("Job", "Job", "Job"), ("Psa", "Psalms", "Ps"), ("Pro", "Proverbs", "Pr"),
    ("Ecc", "Ecclesiastes", "Ec"), ("Sng", "Song of Songs", "So"), ("Isa", "Isaiah", "Isa"), ("Jer", "Jeremiah", "Jer"),
    ("Lam", "Lamentations", "La Lam"), ("Ezk", "Ezekiel", "Eze"), ("Dan", "Daniel", "Da Dan"), ("Hos", "Hosea", "Ho"),
    ("Jol", "Joel", "Joe"), ("Amo", "Amos", "Am"), ("Oba", "Obadiah", "Ob"), ("Jon", "Jonah", "Jon"),
    ("Mic", "Micah", "Mic Mi"), ("Nam", "Nahum", "Na"), ("Hab", "Habakkuk", "Hab"), ("Zep", "Zephaniah", "Zep"),
    ("Hag", "Haggai", "Hag"), ("Zec", "Zechariah", "Zec"), ("Mal", "Malachi", "Mal"), ("Mat", "Matthew", "Mt MT"),
    ("Mrk", "Mark", "Mr"), ("Luk", "Luke", "Lu"), ("Jhn", "John", "Joh"), ("Act", "Acts", "Ac"), ("Rom", "Romans", "Ro"),
    ("1Co", "1 Corinthians", "1Co"), ("2Co", "2 Corinthians", "2Co"), ("Gal", "Galatians", "Ga Gal"),
    ("Eph", "Ephesians", "Eph"), ("Php", "Philippians", "Php"), ("Col", "Colossians", "Col"),
    ("1Th", "1 Thessalonians", "1Th"), ("2Th", "2 Thessalonians", "2Th"), ("1Ti", "1 Timothy", "1Ti"),
    ("2Ti", "2 Timothy", "2Ti"), ("Tit", "Titus", "Tit"), ("Phm", "Philemon", "Phm"), ("Heb", "Hebrews", "Heb He"),
    ("Jas", "James", "Jas"), ("1Pe", "1 Peter", "1Pe"), ("2Pe", "2 Peter", "2Pe"), ("1Jn", "1 John", "1Jo"),
    ("2Jn", "2 John", "2Jo"), ("3Jn", "3 John", "3Jo"), ("Jud", "Jude", "Jude"), ("Rev", "Revelation", "Re"),
]
CODES = [b[0] for b in BOOKS]
ORDER = {c: i for i, c in enumerate(CODES)}
NAME = {b[0]: b[1] for b in BOOKS}
ABBR = {a: b[0] for b in BOOKS for a in b[2].split()}
SINGLE = {"Oba", "Phm", "2Jn", "3Jn", "Jud"}
OT_BOOKS = 39

# KJV file codes that differ from ours
KJV_CODE = {c.upper(): c for c in CODES} | {
    "JOL": "Jol", "SOL": "Sng", "EZE": "Ezk", "JOE": "Jol", "NAH": "Nam", "MAR": "Mrk", "JOH": "Jhn",
    "PHI": "Php", "JAM": "Jas", "1JO": "1Jn", "2JO": "2Jn", "3JO": "3Jn", "JDE": "Jud",
}

# The corpus of the study: (book, chapter, first verse, last verse)
PERICOPES = [
    ("gen2", "The man, the garden, the woman", "Gen", 2, 4, 25),
    ("gen3", "The transgression and the sentence", "Gen", 3, 1, 24),
    ("luk3", "The genealogy that ends in Adam", "Luk", 3, 38, 38),
    ("rom5", "One man and the many", "Rom", 5, 12, 19),
    ("1co15a", "Death by man, resurrection by man", "1Co", 15, 21, 22),
    ("1co15b", "The first Adam and the last Adam", "1Co", 15, 45, 49),
    ("1ti2", "Formed first, deceived first", "1Ti", 2, 13, 14),
]


def fetch() -> None:
    CACHE.mkdir(exist_ok=True)
    for name, url in URLS.items():
        if not (CACHE / name).exists():
            print(f"downloading {name}")
            urllib.request.urlretrieve(url, CACHE / name)


def load_kjv() -> dict[tuple, str]:
    z = zipfile.ZipFile(CACHE / "eng-kjv2006_vpl.zip")
    out = {}
    for line in z.read("eng-kjv2006_vpl.txt").decode("utf-8-sig").splitlines():
        m = re.match(r"(\S+) (\d+):(\d+) (.*)", line)
        code = KJV_CODE.get(m[1])
        if code:                                   # the Apocrypha is not part of this study
            out[(code, int(m[2]), int(m[3]))] = re.sub(r"\s+", " ", m[4].replace("¶", "")).strip()
    return out


def chapters(kjv: dict) -> dict[str, list[int]]:
    """book -> number of verses of each chapter."""
    top: dict = {}
    for b, c, v in kjv:
        top.setdefault(b, {})
        top[b][c] = max(v, top[b].get(c, 0))
    return {b: [top[b][c] for c in sorted(top[b])] for b in CODES}


def load_entries(kjv: dict) -> dict[tuple, str]:
    """(book, chapter, verse) -> raw entry. Layout per testament: two headers, then for
    each book an introduction, and for each chapter an introduction and its verses."""
    z = zipfile.ZipFile(CACHE / "TSK.zip")
    shape = chapters(kjv)
    out = {}
    for testament, books in (("ot", CODES[:OT_BOOKS]), ("nt", CODES[OT_BOOKS:])):
        base = f"modules/comments/zcom/tsk/{testament}.bz"
        index, verses, data = z.read(base + "s"), z.read(base + "v"), z.read(base + "z")
        blocks = []
        for i in range(0, len(index), 12):
            off, size, _ = struct.unpack("<III", index[i:i + 12])
            blocks.append(zlib.decompress(data[off:off + size]) if size else b"")
        entries = []
        for i in range(0, len(verses), 10):
            block, off, size = struct.unpack("<IIH", verses[i:i + 10])
            entries.append(blocks[block][off:off + size].decode("utf-8", "replace") if size else "")
        pos = 2
        for book in books:
            pos += 1
            for chapter, last in enumerate(shape[book], 1):
                pos += 1
                for verse in range(1, last + 1):
                    if pos < len(entries) and entries[pos]:
                        out[(book, chapter, verse)] = entries[pos]
                    pos += 1
    return out


def parse_refs(raw: str, state: dict) -> tuple[list[tuple], list[str]]:
    """'Ge 3:6; 4:1,3-5; 10' -> [(book, c1, v1, c2, v2)]. `state` carries book and chapter."""
    out, bad = [], []
    raw = raw.replace("*marg:", "")
    raw = re.sub(r",\s*((?:[1-3]\s?)?[A-Z][A-Za-z]+\s+\d)", r"; \1", raw)    # a comma before a new book
    for seg in raw.split(";"):
        seg = seg.strip(" .\n")
        if not seg:
            continue
        m = re.match(r"((?:[1-3]\s?)?[A-Za-z]+)\.?\s+(.*)", seg, re.S)
        if m:
            code = ABBR.get(m[1].replace(" ", ""))
            if not code:
                bad.append(seg)
                state["book"] = None
                continue
            state["book"], state["ch"], seg = code, (1 if code in SINGLE else None), m[2]
        for part in seg.split(","):
            part = part.strip(" .\n")
            if not part:
                continue
            m = re.fullmatch(r"(?:(\d+):)?(\d+)(?:\s*-\s*(?:(\d+):)?(\d+))?", part)
            if not m or not state.get("book") or (not m[1] and state.get("ch") is None):
                bad.append(f"{state.get('book')} {part}")
                continue
            c1 = int(m[1]) if m[1] else state["ch"]
            v1 = int(m[2])
            c2 = int(m[3]) if m[3] else c1
            v2 = int(m[4]) if m[4] else v1
            state["ch"] = c2
            out.append((state["book"], c1, v1, c2, v2))
    return out, bad


def plain(s: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", s))).strip()


def parse_entry(body: str, book: str, chapter: int) -> tuple[list[dict], list[str]]:
    """References of one verse, in the compilers' order, each with the catchword above it."""
    refs, bad, seen = [], [], set()
    keyword, state, in_group = "", {"book": book, "ch": chapter}, False
    for token in re.split(r"(<scripRef[^>]*>.*?</scripRef>)", body, flags=re.S):
        m = re.fullmatch(r"<scripRef[^>]*>(.*?)</scripRef>", token, re.S)
        if m:
            if not in_group:
                state = {"book": book, "ch": chapter}
            found, problems = parse_refs(m[1], state)
            bad += problems
            in_group = True
            for ref in found:
                if (keyword, ref) not in seen:
                    seen.add((keyword, ref))
                    refs.append({"keyword": keyword, "ref": ref})
            continue
        lines = [plain(x) for x in re.split(r"<br />|\n\s*\n|\s{2,}", token)]
        lines = [x for x in lines if x]
        if not lines:
            continue
        in_group = False
        last = lines[-1]
        # A catchword is a short line ending in a period, right above its references.
        if len(last) <= 60 and last.endswith(".") and not re.match(r"(Heb|Gr|Or)[.,]", last):
            keyword = last.rstrip(".")
        elif last == "See":
            keyword = "see"
    return refs, bad


def label(ref: tuple) -> str:
    b, c1, v1, c2, v2 = ref
    if (c1, v1) == (c2, v2):
        return f"{NAME[b]} {c1}:{v1}"
    return f"{NAME[b]} {c1}:{v1}–{v2}" if c1 == c2 else f"{NAME[b]} {c1}:{v1}–{c2}:{v2}"


def key(ref: tuple) -> str:
    b, c1, v1, c2, v2 = ref
    base = f"{b}_{c1}_{v1}"
    if (c1, v1) != (c2, v2):
        base += f"-{v2}" if c1 == c2 else f"-{c2}_{v2}"
    return base


def span(ref: tuple, kjv: dict) -> list[tuple]:
    b, c1, v1, c2, v2 = ref
    return [k for k in sorted(k for k in kjv if k[0] == b and c1 <= k[1] <= c2) if (c1, v1) <= k[1:] <= (c2, v2)]


def anchors() -> list[tuple[str, tuple]]:
    """(pericope id, (book, chapter, verse)) in corpus order."""
    return [(p, (b, c, v)) for p, _, b, c, v1, v2 in PERICOPES for v in range(v1, v2 + 1)]


def load() -> tuple[dict, dict, list]:
    """kjv, {anchor verse: [links]}, problems."""
    fetch()
    kjv = load_kjv()
    entries = load_entries(kjv)
    links, problems = {}, []
    for _, verse in anchors():
        refs, bad = parse_entry(entries.get(verse, ""), verse[0], verse[1])
        problems += [(verse, b) for b in bad]
        kept = []
        for r in refs:
            b, c1, v1, c2, v2 = r["ref"]
            if (b, c1, v1) in kjv and (b, c2, v2) in kjv:
                kept.append(r)
            else:
                problems.append((verse, f"not in KJV: {r['ref']}"))
        links[verse] = kept
    return kjv, links, problems


def main() -> int:
    kjv, links, problems = load()
    total = sum(map(len, links.values()))
    print(f"{len(kjv)} KJV verses; {len(links)} anchor verses; {total} references")
    for pid, title, b, c, v1, v2 in PERICOPES:
        print(f"  {pid:7} {sum(len(links[(b, c, v)]) for v in range(v1, v2 + 1)):4}  {title}")
    print(f"verses without reference: {[v for v, r in links.items() if not r]}")
    print(f"unparsed: {len(problems)}")
    for p in problems[:30]:
        print("  ", p)
    for r in links[("Gen", 2, 7)][:12]:
        print("  ", r["keyword"], "->", label(r["ref"]), "|", kjv[r["ref"][:3]][:60])
    return 0


if __name__ == "__main__":
    sys.exit(main())
