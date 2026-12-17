"""Reads the CrossWire TCR module (Thompson 1934, public domain) and the KJV text.

Both files live in .cache/ (not versioned). `python tools/source.py` downloads what is
missing, parses the module and prints a report, without writing anything else.

What the parser recovers for each reference, in the author's order:
    topic, part ("A FAITH"), section ("2 Faith Enjoined"), heading ("Assures Success")
and, for each topic, its SEE cross-references (label, target, where it appears).
"""

from __future__ import annotations

import html
import re
import struct
import sys
import urllib.request
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

PROJECT = Path(__file__).resolve().parent.parent
CACHE = PROJECT / ".cache"
URLS = {
    "TCR.zip": "https://crosswire.org/ftpmirror/pub/sword/packages/rawzip/TCR.zip",
    "eng-kjv2006_vpl.zip": "https://ebible.org/Scriptures/eng-kjv2006_vpl.zip",
}

# (USX code used by the project, English name, abbreviations in the module, code in the KJV file)
BOOKS = [
    ("Gen", "Genesis", "Ge"), ("Exo", "Exodus", "Ex EX"), ("Lev", "Leviticus", "Le"), ("Num", "Numbers", "Nu"),
    ("Deu", "Deuteronomy", "De"), ("Jos", "Joshua", "Jos"), ("Jdg", "Judges", "Jud"), ("Rut", "Ruth", "Ru"),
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
ORDER = {b[0]: i for i, b in enumerate(BOOKS)}
NAME = {b[0]: b[1] for b in BOOKS}
ABBR = {a: b[0] for b in BOOKS for a in b[2].split()}
KJV_CODE = {b[0].upper(): b[0] for b in BOOKS} | {"JOL": "Jol", "SOL": "Sng", "EZE": "Ezk", "JOE": "Jol", "NAH": "Nam",
                                                 "MAR": "Mrk", "JOH": "Jhn", "PHI": "Php", "JAM": "Jas", "1JO": "1Jn",
                                                 "2JO": "2Jn", "3JO": "3Jn", "JDE": "Jud", "SNG": "Sng", "PRO": "Pro"}
SINGLE = {"Oba", "Phm", "2Jn", "3Jn", "Jud"}

# Typing slips in the module, repaired one by one (topic, text in the module, repaired text).
REPAIRS = [
    ("HOPE-DESPAIR", "De 28:,34", "De 28:34"),
    ("REDEMPTION", "Le 25:27; 49: 27:19", "Le 25:27,49; 27:19"),
    ("WORLDLINESS-UNWORLDLINESS", "Ro 12:2; Co 3:2", "Ro 12:2; Col 3:2"),
]

# SEE targets that abbreviate or misquote a title. Codes 3531-3543 point to the printed
# tables, which the module does not carry: they stay unresolved.
ALIASES = {
    "LEADERS": "LEADERS, RELIGIOUS", "SUFFERING": "SUFFERING FOR RIGHTEOUSNESS SAKE",
    "FOR RIGHTEOUSNESS SAKE": "SUFFERING FOR RIGHTEOUSNESS SAKE", "WORLD-WIDE": "MISSIONS, WORLD-WIDE",
    "MISSIONS": "MISSIONS, WORLD-WIDE", "RELIGION": "RELIGION, TRUE-FALSE", "CHRIST'S": "CHRIST'S DIVINITY-HUMANITY",
    "EXALTATION": "EXALTATION-ABASEMENT", "ABASEMENT": "EXALTATION-ABASEMENT", "SOVEREIGNTY": "SOVEREIGNTY OF GOD",
    "WORSHIP, TRUE": "WORSHIP, TRUE AND FALSE", "MIND": "MIND, CARNAL-SPIRITUAL",
    "SURRENDERED LIFE": "SURRENDERED LIFE, THE", "THREATENINGS": "THREATENINGS, OF GOD AGAINST THE WICKED",
    "TEMPLES, SPIRITUAL": "TEMPLES, SPIRITUAL, BELIEVERS AS", "SPECIAL": "EXHORTATIONS, SPECIAL",
    "CONDEMNATION": "SALVATION-CONDEMNATION", "CONDUCT": "CONDUCT, CHRISTIAN",
    "AWAKENINGS": "AWAKENINGS AND RELIGIOUS REFORMS", "RELIGIOUS REFORMS": "AWAKENINGS AND RELIGIOUS REFORMS",
    "LOSS": "PROFIT AND LOSS", "WORSHIPPERS": "WORSHIPPERS, EXAMPLES OF", "FOOD": "FOOD, PHYSICAL-SPIRITUAL",
    "REAPING": "SOWING AND REAPING", "SOWING": "SOWING AND REAPING", "CURSING": "BLASPHEMY, PROFANITY, CURSING",
    "PROFANITY": "BLASPHEMY, PROFANITY, CURSING", "BLASPHEMY": "BLASPHEMY, PROFANITY, CURSING",
    "LAYING ON OF": "HANDS, LAYING ON OF", "SCORNERS": "SCORNERS, WARNINGS CONCERNING",
    "SECTS AND PARTIES": "SECTS AND PARTIES, JEWISH", "PHILOSOPHY": "PHILOSOPHY, VANITY OF HUMAN",
    "JESUS CHRIST SEE": "CHRIST JESUS", "SNARES LAID": "SNARES LAID BY THE WICKED", "PLANS": "PLANS AND DEVICES OF MEN",
    "GOOD": "INFLUENCE, GOOD", "GOD'S": "BOOKS, GOD'S", "MULTITUDE FED": "MULTITUDE FED, MIRACULOUSLY",
    "DESTRUCTION": "DESTRUCTION OF THE WICKED", "HEAVENS": "HEAVENS, THE NATURAL", "PILGRIMAGE": "PILGRIMAGE, LIFE AS A",
    "UPRIGHTNESS": "UPRIGHTNESS, REWARD OF", "STUBBLE": "STUBBLE, WICKED COMPARED TO",
    "REDEEMER": "REDEEMER, THE LORD OUR", "DEVOTED THINGS": "DEVOTED THINGS, THOSE DEVOTED TO UTTER DESTRUCTION",
    "COVENANTS": "COVENANTS AND VOWS", "VOWS": "COVENANTS AND VOWS", "JEHOVAH CHOSEN": "JEHOVAH CHOSEN, AS GOD",
    "PLAN DIVINE": "PLAN DIVINE, OF THE TABERNACLE AND TEMPLE", "WORKS OF GOD": "WORKS OF GOD, WONDERFUL",
    "HANDS WASHED": "HANDS WASHED, IN TOKEN OF INNOCENCE", "REVERSALS": "REVERSALS OF MEN'S POSITION BY THE LORD",
    "FORSAKEN": "FORSAKEN, THE RIGHTEOUS APPARENTLY", "WORKS, EVIL": "WORKS, EVIL, CONDEMNED",
    "UNBLEMISHED": "UNBLEMISHED, OFFERINGS MUST BE", "HOPHNI": "HOPHNI AND PHINEHAS", "PILLARS": "PILLARS, MEMORIAL",
    "WASTE PLACES": "WASTE PLACES, RESTORED", "NO NEUTRALITY": "NO NEUTRALITY POSSIBLE IN RELATION TO SPIRITUAL THINGS",
    "ORACLES": "ORACLES, THE SCRIPTURES CALLED", "HINNOM, VALLEY": "HINNOM, VALLEY OF", "MARTHA": "MARTHA OF BETHANY",
    "1356": "FUTURE, THE", "3840": "WISDOM-FOLLY", "1539": "HEALTH-DISEASE", "1540": "HEALTH-DISEASE", "1541": "HEALTH-DISEASE",
}


def norm(s: str) -> str:
    return re.sub(r"[^A-Z0-9]", "", s.upper())


def fetch() -> None:
    CACHE.mkdir(exist_ok=True)
    for name, url in URLS.items():
        if not (CACHE / name).exists():
            print(f"downloading {name}")
            urllib.request.urlretrieve(url, CACHE / name)


def load_kjv() -> dict[tuple, str]:
    z = zipfile.ZipFile(CACHE / "eng-kjv2006_vpl.zip")
    kjv = {}
    for line in z.read("eng-kjv2006_vpl.txt").decode("utf-8-sig").splitlines():
        m = re.match(r"(\S+) (\d+):(\d+) (.*)", line)
        kjv[(KJV_CODE[m[1]], int(m[2]), int(m[3]))] = m[4].replace("\u00b6", "").strip()
    return kjv


def load_entries() -> dict[str, str]:
    z = zipfile.ZipFile(CACHE / "TCR.zip")
    idx, dat = z.read("modules/lexdict/rawld/tcr/tcr.idx"), z.read("modules/lexdict/rawld/tcr/tcr.dat")
    out = {}
    for i in range(0, len(idx), 6):
        off, size = struct.unpack("<IH", idx[i:i + 6])
        key, _, body = dat[off:off + size].decode("utf-8", "replace").partition("\n")
        out[key.strip("\r\\ ")] = body
    return out


# ---------------------------------------------------------------------------

def parse_refs(raw: str, state: dict, problems: list, where: str) -> list[tuple]:
    """'Ge 3:6; 4:1,3-5; Ro 1:2' -> [(book, c1, v1, c2, v2)]. `state` carries book and chapter."""
    out = []
    raw = re.sub(r",\s*((?:[1-3]\s?)?[A-Z][A-Za-z]+\s+\d)", r"; \1", raw)   # a comma before a new book
    for seg in raw.split(";"):
        seg = seg.strip()
        if not seg:
            continue
        m = re.match(r"((?:[1-3]\s?)?[A-Za-z]+)\.?\s+(.*)", seg)
        if m:
            code = ABBR.get(m[1].replace(" ", ""))
            if not code:
                problems.append((where, seg, "unknown book"))
                continue
            state["book"], state["ch"], seg = code, (1 if code in SINGLE else None), m[2]
        for part in seg.split(","):
            part = part.strip()
            m = re.fullmatch(r"(?:(\d+):)?(\d+)(?:-(?:(\d+):)?(\d+))?", part)
            if not m or not state.get("book") or (not m[1] and state.get("ch") is None):
                problems.append((where, f"{state.get('book')} {part}", "malformed"))
                continue
            c1 = int(m[1]) if m[1] else state["ch"]
            v1 = int(m[2])
            c2 = int(m[3]) if m[3] else c1
            v2 = int(m[4]) if m[4] else v1
            state["ch"] = c2
            out.append((state["book"], c1, v1, c2, v2))
    return out


def clean(s: str) -> str:
    s = html.unescape(re.sub(r"<[^>]+>", "", s))
    s = re.sub(r"^\s*-+\s*(-+\s*,?\s*)?", "", s)
    if len(s) > 14 and not re.match(r"\(?\s*Select Reading", s):                 # a pointer to a reading, not part of the title
        s = re.sub(r"\s*\(\s*Select Readings?\b[^()]*\)|,?\s+Select Readings?\b.*$", "", s)
    return re.sub(r"\s+", " ", s).strip(" ,;")


def parse_topic(key: str, body: str, problems: list) -> dict:
    """Sequential reading of the entry, line by line."""
    for topic, wrong, right in REPAIRS:
        if topic == key:
            assert wrong in body, f"repair no longer applies: {key}"
            body = body.replace(wrong, right)
    t = {"key": key, "description": "", "parts": [], "refs": [], "see": []}
    part, section, heading, label = ("", ""), ("", ""), "", ""
    fresh = False            # references were read since the last heading
    started = False
    state: dict = {}
    for raw in re.split(r"<br />", body):
        line = raw.strip()
        if not line:
            label = ""
            continue
        if "<term>" in line or re.match(r"(<b>)?-*\s*SEE\b", line):
            for m in re.finditer(r"(.*?)<term>(.*?)</term>", line):
                text = re.sub(r"^\s*-*\s*SEE\b|^\(\d+\)\s*|\bSEE\.?\s*$", "", clean(m[1]), flags=re.I).strip(" ,;&.\\")
                label = text or label
                t["see"].append({"label": label, "target": html.unescape(m[2]).strip(),
                                 "part": part[0], "section": section[0], "section_title": section[1]})
            continue
        refs = re.findall(r"<scripRef>(.*?)</scripRef>", line)
        text = re.sub(r"<scripRef>.*?</scripRef>", "", line)
        plain = clean(text)
        m = re.match(r"\(([A-Z])\)\s*(.*)", plain)
        n = re.match(r"\((\d+)\)\s*(.*)", plain)
        if m:
            part, section, heading, started = (m[1], m[2].strip(" .")), ("", ""), "", True
            t["parts"].append(part)
        elif n:
            section, heading, started = (n[1], n[2].strip(" .")), "", True
        elif plain and not re.match(r"\(?\s*Select Reading", plain, re.I):
            if not started and not t["refs"] and not heading and "<b>" not in line and not line.startswith("--"):
                if not t["description"] and not refs:
                    t["description"] = plain
                else:
                    heading = plain
            else:
                heading = plain if fresh or not heading or line.startswith("--") or "<b>" in line else f"{heading} {plain}"
                started = True
        fresh = False
        for r in refs:
            for ref in parse_refs(r, state, problems, key):
                t["refs"].append({"ref": ref, "part": part, "section": section, "heading": heading})
            fresh = True
    return t


def fmt(ref: tuple) -> str:
    b, c1, v1, c2, v2 = ref
    if (c1, v1) == (c2, v2):
        return f"{b} {c1}:{v1}"
    return f"{b} {c1}:{v1}-{v2}" if c1 == c2 else f"{b} {c1}:{v1}-{c2}:{v2}"


def load_topics() -> tuple[dict, list]:
    problems: list = []
    return {k: parse_topic(k, b, problems) for k, b in load_entries().items()}, problems


def resolver(keys):
    """SEE -> topic key: exact title, alias table, one side of a paired title, then the label."""
    exact, side = {norm(k): k for k in keys}, defaultdict(set)
    for k in keys:
        for chunk in re.split(r" OR |;", k):
            w = chunk.split("-")
            for i in range(len(w)):
                for j in range(i + 1, len(w) + 1):
                    side[norm("-".join(w[i:j]))].add(k)
    alias = {norm(a): b for a, b in ALIASES.items()}
    assert not (bad := [b for b in ALIASES.values() if norm(b) not in exact]), bad

    def one(text):
        n = norm(text)
        if not n:
            return None
        if n in exact:
            return exact[n]
        if n in alias:
            return exact[norm(alias[n])]
        return next(iter(side[n])) if len(side.get(n, ())) == 1 else None

    return lambda see: one(see["target"]) or (one(re.sub(r"\s*\(.*?\)", "", see["label"])) if not see["target"] else None)


def main() -> int:
    fetch()
    kjv = load_kjv()
    topics, problems = load_topics()
    refs = [(k, r) for k, t in topics.items() for r in t["refs"]]
    missing = [(k, fmt(r["ref"])) for k, r in refs if r["ref"][:3] not in kjv or (r["ref"][0], *r["ref"][3:]) not in kjv]
    print(f"{len(topics)} topics, {len(refs)} references, {len(kjv)} KJV verses")
    print(f"with part {sum(bool(r['part'][0]) for _, r in refs)}, section {sum(bool(r['section'][0]) for _, r in refs)}, "
          f"heading {sum(bool(r['heading']) for _, r in refs)}")
    print(f"malformed: {len(problems)}"); [print("  ", p) for p in problems]
    print(f"not in KJV: {len(missing)}"); [print("  ", p) for p in missing]
    res = resolver(topics)
    un = Counter(s["target"] for t in topics.values() for s in t["see"] if not res(s))
    print(f"SEE {sum(len(t['see']) for t in topics.values())}, unresolved {sum(un.values())} in {len(un)} targets")
    print(un.most_common(400))
    return 0


if __name__ == "__main__":
    sys.exit(main())
