"""Reads the CrossWire Nave module (Nave's Topical Bible, public domain).

The module lives in .cache/ (not versioned); `python tools/nave_source.py` downloads it,
parses it and prints a report without writing anything else.

An entry is an outline:  entry > line (numbered sense or heading) > sub-line.
The parser reads the VISIBLE TEXT of each line, not the reference markup: the markup of the
module has mechanical slips ("Son of Micah 2Ch 34:20" tagged as Micah 2) that the text does
not have. Book names, the KJV and the printing helpers come from the Thompson project.
"""

from __future__ import annotations

import html
import importlib.util
import re
import struct
import sys
import urllib.request
import zipfile
import zlib
from collections import Counter
from pathlib import Path

PROJECT = Path(__file__).resolve().parent.parent
CACHE = PROJECT / ".cache"
URL = "https://crosswire.org/ftpmirror/pub/sword/packages/rawzip/Nave.zip"

_spec = importlib.util.spec_from_file_location("thompson_source", PROJECT.parent / "Thompson_Chain_Reference" / "tools" / "source.py")
bible = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(bible)

BOOKS, NAME, ORDER, SINGLE, fmt = bible.BOOKS, bible.NAME, bible.ORDER, bible.SINGLE, bible.fmt
ABBR = dict(bible.ABBR, Num="Num", Neh="Neh", Hos="Hos", **{"1Joh": "1Jn"})   # Nave also writes these
BOOK_RX = "|".join(sorted((re.sub(r"^([1-3])", r"\1\\s?", a) for a in ABBR), key=len, reverse=True))
START = re.compile(rf"(?<![A-Za-z0-9])({BOOK_RX})\.?\s+(?=\d+(?![A-Za-z0-9]))")
NUM = re.compile(r"(?:(\d+):)?(\d+)(?:\s*-\s*(?:(\d+):)?(\d+))?(?![A-Za-z0-9])")

# See targets whose wording differs from the entry they mean.
ALIASES: dict[str, str] = {
    "JESUS": "JESUS, THE CHRIST",
    "JESUS THE CHRIST": "JESUS, THE CHRIST",
    "CHRIST": "JESUS, THE CHRIST",
    "AFFLICTION": "AFFLICTIONS AND ADVERSITIES",
    "AFFLICTIONS": "AFFLICTIONS AND ADVERSITIES",
    "MINISTER": "MINISTER, Christian",
    "MINISTERS": "MINISTER, Christian",
    "METEOROLOGY": "METEOROLOGY AND CELESTIAL PHENOMENA",
    "FALSE WITNESS": "WITNESS",
    "THEFT": "THEFT AND THIEVES",
    "DEPRAVITY": "DEPRAVITY OF MAN",
    "ADJUDICATION": "ADJUDICATION AT LAW",
    "SYMBOLS": "SYMBOLS AND SIMILITUDES",
    "LAW OF MOSES": "LAW",
    "RIGHTEOUS, UNION OF": "RIGHTEOUS",
    "ANGER OF GOD": "ANGER",
    "DAMAGES": "DAMAGES AND COMPENSATION",
    "WOMAN": "WOMEN",
    "COMMUNION OF SAINTS": "COMMUNION",
    "SELF-CRIMINATION": "CRIMINATION",
    "PSALMS OF DAVID": "PSALMS",
    "FAITH IN CHRIST": "FAITH",
    "ALTAR OF INCENSE": "ALTAR",
    "BACKSLIDING": "BACKSLIDERS",
    "MARINER": "MARINERS (SAILORS)",
    "SPEAKING EVIL": "SPEAKING",
    "JOHN THE BAPTIST": "JOHN",
}


def norm(s: str) -> str:
    return re.sub(r"[^A-Z0-9]", "", s.upper())


def fetch() -> None:
    CACHE.mkdir(exist_ok=True)
    bible.fetch()
    if not (CACHE / "Nave.zip").exists():
        print("downloading Nave.zip")
        urllib.request.urlretrieve(URL, CACHE / "Nave.zip")


def load_raw() -> dict[str, str]:
    """Decodes the zLD dictionary: index -> block number and entry number -> zlib block."""
    z = zipfile.ZipFile(CACHE / "Nave.zip")
    idx, dat, zdx, zdt = (z.read("modules/lexdict/zld/nave/dict" + e) for e in (".idx", ".dat", ".zdx", ".zdt"))
    blocks: dict[int, list] = {}

    def block(n):
        if n not in blocks:
            off, size = struct.unpack_from("<II", zdx, n * 8)
            data = zlib.decompress(zdt[off:off + size])
            count = struct.unpack_from("<I", data)[0]
            blocks[n] = [data[a:a + ln] for a, ln in (struct.unpack_from("<II", data, 4 + i * 8) for i in range(count))]
        return blocks[n]

    out = {}
    for i in range(0, len(idx), 8):
        off, size = struct.unpack_from("<II", idx, i)
        _, _, rest = dat[off:off + size].partition(b"\r\n")
        b, e = struct.unpack_from("<II", rest)
        body = block(b)[e].rstrip(b"\0").decode("utf-8", "replace")
        out[html.unescape(re.search(r'<entryFree n="([^"]*)"', body)[1]).strip()] = body
    return out


# ---------------------------------------------------------------------------

def split_line(text: str, where: str, problems: list, leftovers: list) -> tuple[str, list]:
    """'History of Ge 4:1-15,25; with 6:1' -> ('History of', [(book, c1, v1, c2, v2), ...]).

    v1 is None for a whole chapter."""
    first = START.search(text)
    if not first:
        return text.strip(" ;,.:"), []
    head, pos = text[:first.start()], first.start()
    refs, book, chapter, extra = [], None, None, []
    while pos < len(text):
        m = START.match(text, pos)
        if m:
            book, chapter, pos = ABBR[m[1].replace(" ", "")], None, m.end()
            continue
        m = re.compile(r"[\s;,.]+|with(?![A-Za-z])").match(text, pos)
        if m:
            pos = m.end()
            continue
        m = re.compile(r":\s*").match(text, pos)            # "Ps 5 :3" after a chapter
        if m and refs and refs[-1][2] is None and NUM.match(text, m.end()):
            b, c = refs.pop()[:2]
            n = NUM.match(text, m.end())
            refs.append((b, c, int(n[2]), c, int(n[4] or n[2])))
            pos = n.end()
            continue
        m = NUM.match(text, pos)
        if m:
            a, b_, c_, d = m.groups()
            if a:                                            # chapter:verse[-[chapter:]verse]
                c1, v1 = int(a), int(b_)
                c2, v2 = int(c_ or a), int(d or b_)
                chapter = c2
            elif book in SINGLE:
                c1 = c2 = 1
                v1, v2 = int(b_), int(d or b_)
                chapter = 1
            elif chapter is not None and text[max(0, pos - 3):pos].strip().endswith(","):   # "4:1,3"
                c1 = c2 = chapter
                v1, v2 = int(b_), int(d or b_)
            else:                                            # whole chapter or chapters
                c1, c2, v1, v2 = int(b_), int(d or b_), None, None
                if c_:
                    c2, v1, v2 = int(c_), 1, int(d)
                chapter = None
            refs.append((book, c1, v1, c2, v2))
            pos = m.end()
            continue
        m = re.compile(r"[^\s;,]+").match(text, pos)
        extra.append(m[0])
        pos = m.end()
    words = " ".join(extra).strip(" ;,.:()")
    if words:
        leftovers.append((where, words, text[-90:]))
    head = head.strip(" ;,.:")
    return (f"{head} ({words})" if words and re.search(r"[A-Za-z]{3}", words) else head), refs


def parse_entry(key: str, body: str, problems: list, leftovers: list) -> dict:
    """One row per line of the outline, in the author's order."""
    text = re.search(r"<def>(.*)</def>", body, re.S)[1]
    rows, sense, heading, inside = [], "", "", False
    arrowed, child = "", ""                      # the last heading marked with the arrow, and the line under it
    for token in re.split(r"(<lb\s*/>|<item>|</item>|<list>|</list>)", text):
        if token == "<list>":
            inside = True
        elif token == "</list>":
            inside = False
        if token.startswith("<") and token.rstrip(">").strip("</ ") in ("lb", "item", "list"):
            continue
        targets = [html.unescape(t).strip() for t in re.findall(r'target="Nave:([^"]+)"', token)]
        line = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", token))).strip()
        if not line:
            continue
        marked = line.startswith("→")
        line = re.sub(r"^→\s*", "", line)
        numbered = None if inside else re.match(r"(\d+)\.\s*(.*)", line)
        label, refs = split_line(numbered[2] if numbered else line, key, problems, leftovers)
        if targets and not refs:                              # "See X": the names are the links, not a heading
            label = "See also" if label.lower().startswith("see also") else "See" if label.lower().startswith("see") else label
        if numbered:
            sense, heading = f"{numbered[1]}. {label}".strip(), ""
            arrowed, child = "", ""
            rows.append({"sense": sense, "heading": "", "sub": "", "refs": refs, "see": targets})
        elif inside:
            rows.append({"sense": sense, "heading": heading, "sub": f"{child}: {label}" if child else label, "refs": refs, "see": targets})
        elif arrowed and not marked:
            heading, child = arrowed, label
            rows.append({"sense": sense, "heading": arrowed, "sub": label, "refs": refs, "see": targets})
        else:
            heading, child = label, ""
            arrowed = label if marked else ""
            rows.append({"sense": sense, "heading": label, "sub": "", "refs": refs, "see": targets})
    return {"key": key, "rows": rows}


def resolver(keys):
    table = {norm(k): k for k in keys}
    loose: dict[str, list] = {}
    for k in keys:
        loose.setdefault(norm(re.sub(r"\([^)]*\)", "", k)), []).append(k)

    def find(target: str):
        t = ALIASES.get(target.upper(), target)
        for cand in (t, re.sub(r"\([^)]*\)", "", t)):
            n = norm(cand)
            for v in (n, n + "S", n.rstrip("S"), n + "ES"):
                if v in table:
                    return table[v]
            if len(loose.get(n, [])) == 1:
                return loose[n][0]
        head = [k for k in keys if norm(k.split(",")[0]) == norm(t)]
        return head[0] if len(head) == 1 else None

    cache: dict[str, str | None] = {}
    return lambda t: cache[t] if t in cache else cache.setdefault(t, find(t))


def load_entries():
    """(entries, report). References that the King James Version does not have are dropped and listed."""
    raw = load_raw()
    kjv = bible.load_kjv()
    chapters: dict = {}
    for b, c, v in kjv:
        chapters[b, c] = max(v, chapters.get((b, c), 0))
    problems, leftovers, invalid, entries = [], [], [], {}
    for key, body in raw.items():
        e = parse_entry(key, body, problems, leftovers)
        for row in e["rows"]:
            good = []
            for r in row["refs"]:
                b, c1, v1, c2, v2 = r
                ok = (b, c1) in chapters and (b, c2) in chapters and c2 >= c1
                if ok and v1 is not None:
                    ok = (b, c1, v1) in kjv and (b, c2, v2) in kjv and (c2, v2) >= (c1, v1)
                (good if ok else invalid).append(r if ok else (key, b, c1, v1, c2, v2))
            row["refs"] = good
        entries[key] = e
    return entries, {"problems": problems, "leftovers": leftovers, "invalid": invalid}


def text_of(r: tuple) -> str:
    b, c1, v1, c2, v2 = r
    if v1 is None:
        return f"{b} {c1}" if c1 == c2 else f"{b} {c1}-{c2}"
    return fmt(r)


def main() -> int:
    fetch()
    entries, rep = load_entries()
    rows = [r for e in entries.values() for r in e["rows"]]
    refs = [r for row in rows for r in row["refs"]]
    find = resolver(list(entries))
    see = [(e["key"], t) for e in entries.values() for row in e["rows"] for t in row["see"]]
    lost = Counter(t for _, t in see if not find(t))
    print(f"entries {len(entries)}; lines {len(rows)}; references {len(refs)}; whole-chapter {sum(r[2] is None for r in refs)}")
    print(f"see links {len(see)}; unresolved {sum(lost.values())} ({len(lost)} names): {lost.most_common(25)}")
    print(f"not in the KJV {len(rep['invalid'])}: {rep['invalid'][:30]}")
    print(f"words among references {len(rep['leftovers'])}: {Counter(w for _, w, _ in rep['leftovers']).most_common(20)}")
    print(f"all unresolved names: {sorted(lost)}")
    for k in ("MINISTER, Christian", "SIN", "ANGEL (a spirit)"):
        print(k, sum(len(r["refs"]) for r in entries[k]["rows"]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
