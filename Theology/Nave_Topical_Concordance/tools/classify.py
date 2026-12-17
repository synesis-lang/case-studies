"""Reading layers added to Nave's entries: `category` (drawing and grouping) and `locus`.

Neither comes from Nave. Both are proposals (assisted by Claude, 2026-12-13) to be confirmed by
the researcher, and neither changes a reference or a "See" link. In order of precedence:
an explicit list; the classification of the Thompson topic of the same name; Nave's own gloss
("A city of Judah", "Son of Aaron"); otherwise "other".
"""

from __future__ import annotations

import importlib.util
import re
import sys
from collections import Counter

import nave_source

_dir = nave_source.PROJECT.parent / "Thompson_Chain_Reference" / "tools"
sys.path.insert(0, str(_dir))
_spec = importlib.util.spec_from_file_location("thompson_classify", _dir / "classify.py")
thompson = importlib.util.module_from_spec(_spec)
sys.modules["source"] = nave_source.bible
_spec.loader.exec_module(thompson)

LISTS = {
    "god": """GOD|JESUS, THE CHRIST|HOLY SPIRIT|HOLY TRINITY|TRINITY|ANTHROPOMORPHISMS|GLORY|GIFTS FROM GOD|HAND""",
    "salvation": """FAITH|SIN|RIGHTEOUSNESS|RIGHTEOUS|REPENTANCE|REGENERATION|SALVATION|ADOPTION|GRACE OF GOD|PENITENT|CALL|CONVICTION|IMMORTALITY""",
    "life": """AFFLICTIONS AND ADVERSITIES|BLESSING|PRAYER|WISDOM|ZEAL, RELIGIOUS|LOVE|OBEDIENCE|HUMILITY|LIBERALITY|FAITHFULNESS|CHARACTER|AFFLICTED|JOY|PATIENCE|DUTY|THANKFULNESS|HEART|REVERENCE|DECISION|COMMANDMENTS|SPEAKING|LIFE|CONFIDENCE|REPROOF|TRUTH|PEACE|PERSEVERANCE|SEEKERS|INTEGRITY|PRUDENCE|MEEKNESS|SELF-DENIAL|MOURNING|FASTING|HOPE|INFLUENCE|HAPPINESS|HOSPITALITY|WAITING|RESIGNATION|SUFFERING|FRIENDSHIP|PERFECTION|COURAGE|KINDNESS|BENEFICENCE|AFFECTIONS|UNSELFISHNESS|POWER|VISION|WORKS|COMPANY|REWARD|LONGEVITY""",
    "church": """CHURCH|MINISTER, Christian|PRAISE|WORSHIP|COMMUNION|FELLOWSHIP|ZEAL|TESTIMONY|APOSTLES|BAPTISM|PREACHING|RELIGION""",
    "scripture": """WORD OF GOD|QUOTATIONS AND ALLUSIONS|PROPHECY|SYMBOLS AND SIMILITUDES|TYPES|PSALMS|LAW|READINGS, SELECT""",
    "future": """DEATH|HEAVEN|HELL|JUDGMENT|WICKED (ALSO PEOPLE)|JUDGMENTS|RESURRECTION""",
    "evil": """WICKED (ALSO PEOPLE)|HYPOCRISY|IDOLATRY|PRIDE|FALSEHOOD|HATRED|DRUNKENNESS|APOSTASY|BACKSLIDERS|ADULTERY|TEMPTATION|WICKED (PEOPLE)|PERSECUTION|MALICE|UNBELIEF|IMPENITENCE|BLASPHEMY|INFIDELITY|COVETOUSNESS|HOMICIDE|SELF-RIGHTEOUSNESS|PRESUMPTION|SLANDER|MURMURING|SCOFFING|SORCERY|OPPRESSION|DECEIT|COWARDICE|DISOBEDIENCE TO GOD|BIGOTRY|DISHONESTY|REPROBACY|WORLDLINESS|STRIFE|DOUBTING|IGNORANCE|BLINDNESS|ANGER|THEFT AND THIEVES|ACCUSATION, FALSE|INSTABILITY|POLYGAMY|DEPRAVITY OF MAN""",
    "angels": """ANGEL (a spirit)|ANGEL (Holy Trinity)|ANGEL OF THE CHURCHES|SATAN|DEMONS|CHERUBIM|SERAPHIM""",
    "peoples": """ISRAEL|ISRAEL, PROPHECIES CONCERNING|GENTILES|JEWS|HEATHEN|EDOMITES""",
    "home": """CHILDREN|WOMEN|MARRIAGE|FAMILY|PARENTS|MAN|YOUNG MEN|SERVANT|RICHES|POOR|SANITATION|HOUSE|WIFE|BURIAL|FOOD|FAMINE|WINE""",
    "rule": """WAR|RULERS|GOVERNMENT|ARMIES|KING|COURT|PUNISHMENT|PRISONERS|JUDGE|CITIZENS|NATION|CHARIOT""",
    "temple": """TEMPLE|PRIEST|OFFERINGS|TABERNACLE|ALTAR|SABBATH|LEVITES|COVENANT|FEASTS|OATH|ABLUTION|PURIFICATION|VOWS""",
    "creatures": """ANIMALS|HORSE|SHEEP""",
    "plants": """AGRICULTURE|VINE""",
    "nature": """METEOROLOGY AND CELESTIAL PHENOMENA|WATER|STONES|SUN|DARKNESS""",
    "objects": """CITIES|SHIP|MEASURE|COMMERCE|TRUMPET|MONTH|ART|HARP|COLORS""",
    "people": """MOSES|DAVID|PAUL|PETER|SOLOMON|SAUL|ABRAHAM|JACOB|JOSEPH|ELIJAH|ELISHA|JOHN|JOSHUA|SAMUEL|JEREMIAH|AARON""",
    "places": """JERUSALEM|EGYPT|BABYLON|CANAAN|ZION""",
}
LOCI = {
    "scripture": "WORD OF GOD|PROPHECY|TYPES|SYMBOLS AND SIMILITUDES|LAW",
    "god": "GOD|HOLY TRINITY", "christ": "JESUS, THE CHRIST", "spirit": "HOLY SPIRIT",
    "angels": "ANGEL (a spirit)|SATAN|DEMONS|CHERUBIM", "humanity": "MAN|CONSCIENCE",
    "sin": "SIN|TEMPTATION|IDOLATRY|DEPRAVITY OF MAN|APOSTASY",
    "salvation": "FAITH|REPENTANCE|REGENERATION|RIGHTEOUSNESS|ADOPTION|SALVATION",
    "christian_life": "PRAYER|AFFLICTIONS AND ADVERSITIES|WISDOM|LOVE|OBEDIENCE|HUMILITY|LIBERALITY",
    "church": "CHURCH|MINISTER, Christian|SABBATH", "last_things": "DEATH|HEAVEN|HELL|JUDGMENT|RESURRECTION",
}
PLACES = r"^(an?|the)? ?(\w+ ){0,3}(city|cities|town|village|country|province|district|region|river|mount|mountain|valley|brook|island|seaport|plain|cave|wilderness|hill|garden|well|pool|fountain|gate|tower|rock|forest|spring|lake|sea|station|camping)\b|\bcity\b.*\btribe\b"
PEOPLES = r"^(a |an |the )?(tribe|nation|race|clan|family|families|descendants|inhabitants|people)\b|^a tribe|descendants of \w+,? (who|that)"
PEOPLE = (r"\b(sons?|daughters?|father|mother|wife|husband|brother|sister|king|queen|prince|prophet|prophetess|apostle|priest|levite|judge|captain|"
          r"chief|ancestor|disciple|friend|servant|officer|governor|scribe|exile|porter|singer|musician|leader|ruler|woman|man|person|nethinim|warrior|companion|chamberlain|eunuch)\b"
          r"|^(a |an |the )?[A-Z]\w+ite\b")


def _index(lists: dict, known: dict) -> dict:
    out = {}
    for label, text in lists.items():
        for name in text.split("|"):
            k = known.get(name.upper())
            if k and k not in out:
                out[k] = label
    return out


def gloss(entry: dict) -> str:
    return " / ".join(x for x in (r["sense"] and not r["heading"] and re.sub(r"^\d+\.\s*", "", r["sense"]) or r["heading"] for r in entry["rows"][:3]) if x)


def classify(entries: dict) -> tuple[dict, dict]:
    known = {k.upper(): k for k in entries}
    cat, locus = _index(LISTS, known), _index(LOCI, known)
    norm = nave_source.norm
    th_cat = {norm(n): c for c, names in thompson.LISTS.items() for n in names.split("|")}
    th_loc = {norm(n): c for c, names in thompson.LOCI.items() for n in names.split("|")}
    for k, e in entries.items():
        names = (norm(k), norm(re.sub(r"\([^)]*\)", "", k)))
        hit = next((n for n in names if n in th_cat), None)
        if k not in locus:
            found = next((n for n in names if n in th_loc), None)
            if found:
                locus[k] = th_loc[found]
        if k in cat:
            continue
        if hit:
            cat[k] = th_cat[hit]
            continue
        g = gloss(e)
        for label, rx in (("places", PLACES), ("peoples", PEOPLES), ("people", PEOPLE)):
            if re.search(rx, g, re.I):
                cat[k] = label
                break
        else:
            cat[k] = "other"
    # An entry that only sends the reader elsewhere is grouped with where it sends.
    find = nave_source.resolver(list(entries))
    for k, e in entries.items():
        if cat[k] == "other" and not any(r["refs"] for r in e["rows"]):
            to = next((x for x in (find(t) for r in e["rows"] for t in r["see"]) if x), None)
            if to and cat[to] != "other":
                cat[k] = cat[to]
    return cat, locus


if __name__ == "__main__":
    nave_source.fetch()
    entries, _ = nave_source.load_entries()
    cat, locus = classify(entries)
    print(Counter(cat.values()))
    big = sorted((k for k in entries if cat[k] == "other"), key=lambda k: -sum(len(r["refs"]) for r in entries[k]["rows"]))
    print(len(locus), [(k, sum(len(r["refs"]) for r in entries[k]["rows"])) for k in big[:120]])
    print([(k, gloss(entries[k])[:50]) for k in big[-60:]])
