"""Writes annotations/*.syn and thompson.syno from Thompson's own structure.

    python tools/build.py

One ITEM per reference, with its place in the chain (part, section, heading, position).
The ontology keeps the topic names and descriptions already in the project and gains the
SEE cross-references and the two reading layers of classify.py. The KJV text is not
repeated in the 27 thousand items: the dashboard joins it by reference.
"""

from __future__ import annotations

import re
import sys
from collections import defaultdict

import classify
import source

PROJECT = source.PROJECT
# Own drawing of a topic (web/icons/<name>.svg), when the category drawing does not serve.
ICON_LISTS = {
    "cross": "CROSS OF CHRIST|CALVARY, MOUNT|SUFFERINGS OF CHRIST|CHRIST JESUS|ATONEMENT|CROSS-BEARING|GOLGOTHA|SIN-SAVIOUR|RANSOM, CHRIST AS|CHRIST'S DIVINITY-HUMANITY",
    "dove": "HOLY SPIRIT|PEACE INVOKED|DISCIPLES EMPOWERED|BIRDS|SIMPLICITY-DUPLICITY",
    "flame": "PENTECOST, DAY OF|FIRE|EARNESTNESS-INDIFFERENCE|WRATH-ANGER|AWAKENINGS AND RELIGIOUS REFORMS|BURNING BUSH|HELL|SOURCE OF SPIRITUAL POWER|WEAKNESS-POWER|CONFLAGRATIONS|FUTURE STATE OF THE WICKED",
    "scroll": "PROPHECY|DOCTRINE|ROLLS|LAW, PURPOSE OF|DECALOGUE, THE|LAW INSUFFICIENT|PROMISES, DIVINE|COVENANTS AND VOWS|PROPHETS, VOICE OF|GOSPEL|TITLES AND NAMES|SCRIBES|WRITING|LETTERS, THE WRITING OF|TESTIMONIES|ORDINANCES|COMMANDS, DIVINE",
    "lamp": "WISDOM-FOLLY|KNOWLEDGE-IGNORANCE|LIGHT-DARKNESS|GUIDANCE|INSTRUCTION|LAMP|CANDLE|CANDLESTICK|TEACHER, DIVINE|TEACHERS, CHRISTIAN|WATCHFULNESS|READINESS-UNREADINESS|LIGHT UNIVERSAL|MIND, CARNAL-SPIRITUAL|PRUDENCE-RASHNESS|COUNSEL",
    "heart": "LOVE-HATRED|HEART, THE HUMAN|KINDNESS-CRUELTY|MERCIFULNESS-UNMERCIFULNESS|SYMPATHY-PITILESSNESS|LOVINGKINDNESS|UNIVERSAL LOVE|JOY-SORROW|COMFORT-MISERY|GRATITUDE-INGRATITUDE|CHARITABLENESS-UNCHARITABLENESS|LOVE GROWN COLD|DESIRE|PENITENCE-IMPENITENCE|GOODNESS OF GOD|FORGIVENESS",
    "eye": "BLINDNESS-VISION|IN GOD'S SIGHT|DISCERNMENT-DULLNESS|EYES|EYES OPENED|MYSTERIES-REVELATIONS|SEEING GOD|APPEARANCES|CONCEALMENT-EXPOSURE|LUST OF THE EYE|CURIOSITY|DREAMS|SELF-EXAMINATION, PROFITABLE|FOREKNOWLEDGE",
    "ear": "DEAFNESS-HEARING|OBEDIENCE-DISOBEDIENCE|EMOTIONAL HEARERS|RECEPTION-REJECTION OF GOD AND TRUTH|CALLING, THE CHRISTIAN",
    "scales": "JUSTICE-INJUSTICE|JUDGMENTS, GOD'S|UNIVERSAL JUDGMENT|REWARD-PUNISHMENT|JUSTIFICATION|RIGHTEOUSNESS-UNRIGHTEOUSNESS|RIGHTEOUS-WICKED|SALVATION-CONDEMNATION|BALANCES, DIVINE|INNOCENCE-GUILT|CONSCIENCE|PROFIT AND LOSS|TRUTH-FALSEHOOD|TEMPERANCE-INTEMPERANCE|WEIGHING, OF MONEY|DAY OF THE LORD|LAST DAY, THE",
    "hand": "HAND, DIVINE|HANDS, LAYING ON OF|HELPS-HINDRANCES|ARM, DIVINE|EVERLASTING ARMS|PROVIDENCE DIVINE|HEALTH-DISEASE|MIRACLES|DELIVERER, DIVINE|DELIVERANCE|FINGER OF GOD|WORKS OF CHRIST, MIGHTY|WORK AND WORKERS, RELIGIOUS|CREATOR|INVITATIONS-WARNINGS|TOKENS, DIVINE",
    "bread": "FOOD, PHYSICAL-SPIRITUAL|BREAD|MANNA|LOAVES, MIRACLES OF|MIRACLE OF LOAVES|MULTITUDE FED, MIRACULOUSLY|ABUNDANCE-WANT|SHEWBREAD|LEAVEN|HUNGER, PHYSICAL|CAKES|DOUGH|FLOUR",
    "key": "KEYS|ADMISSION-EXCLUSION|MYSTERIES|LIBERTY, LIMITATIONS OF|OPPORTUNITY|PRIVILEGES, SPECIAL, OF BELIEVERS|KINGDOM OF HEAVEN, SIMILITUDES OF",
    "sword": "WAR-PEACE|SWORD OF THE SPIRIT|SWORD OF THE LORD|MURDER|UNITY-STRIFE|MIGHTY MEN|WARRIORS|ENEMIES|CONQUESTS|MEEKNESS-RETALIATION|DESTRUCTION OF THE WICKED",
    "shield": "SHIELDS|ARMOUR|SECURITY-INSECURITY|SAFETY|BATTLE OF LIFE|COURAGE-FEAR|FAITH-UNBELIEF|ASSURANCE|FAITH DEFENDED|STEADFASTNESS-INSTABILITY|BREASTPLATE|TRUSTING IN WORKS|FAITHFULNESS-UNFAITHFULNESS",
    "star": "STARS|MORNING STAR|ORION|PLEIADES|HEAVENS, THE NATURAL|GLORY OF GOD|GLORIFYING GOD|HONOUR-DISHONOUR",
    "sun": "SUN, THE|HEAVEN|HEAVENS, NEW|HEAVEN OPENED|FUTURE, THE|DAY|SKY|SUMMER",
    "anchor": "HOPE-DESPAIR|ANCHORS|REST-UNREST|PATIENCE-IMPATIENCE|WAITING UPON GOD",
    "ship": "SHIPS|MARINERS|TRAVELLERS|SEA, GREAT OR MEDITERRANEAN|DELUGE, THE|NOAH",
    "staff": "SHEPHERD, CHRIST AS|SHEPHERDS|LEADERS, RELIGIOUS|MINISTERS, GOOD|STAFF|HERDSMEN|ROD OF MOSES|RODS|PILGRIMAGE, LIFE AS A|DISCIPLESHIP|SEEKING SAVIOUR, THE",
    "tree": "TREES|TREE OF LIFE|FORESTS|CEDAR|EDEN|LONG LIFE|DETERIORATION-DEVELOPMENT",
    "coins": "LIBERALITY-PARSIMONY-COVETOUSNESS|POVERTY-RICHES|MONEY|BUSINESS LIFE|TALENTS|SHEKELS|PENNY|FARTHING|STEWARDSHIP-OWNERSHIP|LUCRE|MITE, THE WIDOW'S|TALENTS, PARABLE OF|FRUGALITY-WASTE|MORTGAGES|WORLDLINESS-UNWORLDLINESS|PURSES|GOLD|SILVER",
    "harp": "MUSIC|DAVID|ASAPH|HEMAN|JEDUTHUN|WORSHIP, TRUE AND FALSE",
    "wheat": "AGRICULTURE-HORTICULTURE|WHEAT|SOWING AND REAPING|FRUITFULNESS-UNFRUITFULNESS|SHEAVES|MISSIONS, WORLD-WIDE|DEGREES OF FRUITFULNESS|INFLUENCE, GOOD",
    "chain": "LIBERTY-BONDAGE|FETTERS|CAPTIVES|REDEMPTION|REDEEMED, THE|CHRIST, LIBERATOR|REDEEMER, THE LORD OUR|FELLOWSHIP-ESTRANGEMENT|ASSOCIATION-SEPARATION",
    "rings": "MARRIAGE|MONOGAMY|ADULTERY|BRIDEGROOM|CHASTITY-IMPURITY|FRIENDSHIP-FRIENDLESSNESS",
    "cup": "CUPS|WINE, NEW|PASSOVER|SOCIAL LIFE|SELF-INDULGENCE-SELF-DENIAL|AMUSEMENTS|SOCIAL FELLOWSHIP",
    "wall": "FORTRESSES|CITIES|SELF-WILL-SUBMISSION|TOWERS|CASTLES OR FORTS|BIGOTRY-CATHOLICITY|JERUSALEM|JERICHO",
    "drop": "WATER|WATER OF LIFE|TEARS|WEEPING|BLESSINGS-AFFLICTIONS|DEFILEMENT-CLEANSING|SANCTIFICATION|HOLINESS|BLOOD|CLEANLINESS|DROUGHT-SHOWERS|FOUNTAIN OF LIFE|ENABLING GRACE|GRACE, DIVINE",
    "trumpet": "SILENCE-SPEECH|TESTIMONY, RELIGIOUS|TIDINGS, GOOD|EVANGELISTS|EXHORTATIONS|THREATENINGS, OF GOD AGAINST THE WICKED|WITNESSES|CONFESSION-DENIAL|PROCLAMATIONS|COMMENDATION-REPROOF|BOASTING IN GOD",
    "tomb": "MORTALITY-IMMORTALITY|LIFE-DEATH|GRAVE, THE|DEAD, THE|LAZARUS|LIFE OUT OF DEATH",
    "praying": "PRAYER|INTERCESSION|LORD'S PRAYER|DEVOTIONAL LIFE|REVERENCE-IRREVERENCE|PRAYER FOR ENEMIES|CLOSET|CRYING TO JESUS|HUMILITY-PRIDE|SURRENDERED LIFE, THE|SEARCH FOR GOD",
    "globe": "EARTH|NATION, THE|HEATHEN|KINGDOM OF CHRIST|KINGDOM, SPIRITUAL|SOVEREIGNTY OF GOD|UNIVERSAL WORSHIP",
    "yoke": "BURDENS|DUTY|SUFFERING FOR RIGHTEOUSNESS SAKE|RESPONSIBILITY|EXAMPLE",
}
# The themes that meet in the illustrated scenes have a drawing of their own, so that no scene
# shows the same figure under two names.
OWN_ICON = {
    "PROMISES, DIVINE": "seal", "TITLES AND NAMES": "nametag", "GOSPEL": "goodnews", "KNOWLEDGE-IGNORANCE": "inkwell",
    "LIGHT-DARKNESS": "halfsun", "INSPIRATION, DIVINE": "quill", "WORDS OF CHRIST": "speech", "MUTABILITY-IMMUTABILITY": "hourglass",
    "LIVING GOD": "flame", "CHRIST'S DIVINITY-HUMANITY": "crown", "SIN-SAVIOUR": "lamb", "SUFFERINGS OF CHRIST": "thorns",
    "BATTLE OF LIFE": "helmet", "SECURITY-INSECURITY": "wall", "ASSURANCE": "rock", "FAITHFULNESS-UNFAITHFULNESS": "signet",
    "STEADFASTNESS-INSTABILITY": "column", "MIRACLES": "jars", "CREATOR": "globe", "HEALTH-DISEASE": "bed",
    "INVITATIONS-WARNINGS": "door", "WORK AND WORKERS, RELIGIOUS": "plough", "LIFE-DEATH": "seedling", "DEMONIACS": "brokenchain",
    "EVIL SPIRITS, MANY": "storm", "SATAN'S PRINCEHOOD": "throne", "SATANIC WILES": "snare", "REASON DETHRONED": "brokenjar",
    "SERAPHIM": "seraph", "RIGHTEOUS-WICKED": "fork", "SALVATION-CONDEMNATION": "gate", "REWARD-PUNISHMENT": "wreath",
    "RIGHTEOUSNESS-UNRIGHTEOUSNESS": "plumb", "JUSTIFICATION": "robe", "TRUTH-FALSEHOOD": "mask", "DEFILEMENT-CLEANSING": "basin",
    "BLESSINGS-AFFLICTIONS": "raincloud", "HEREDITY": "roots", "FELLOWSHIP-ESTRANGEMENT": "table", "ASSOCIATION-SEPARATION": "fence",
    "COMMENDATION-REPROOF": "twospeech", "SYMPATHY-PITILESSNESS": "embrace", "MERCIFULNESS-UNMERCIFULNESS": "jug",
    "RELIGION, TRUE-FALSE": "altar", "LEADERS, RELIGIOUS": "signpost", "EXALTATION-ABASEMENT": "stairs",
    "UPRIGHTNESS, REWARD OF": "palm", "STRANGERS": "tent", "COURAGE-FEAR": "helmet", "REST-UNREST": "tree", "PERFECTION-IMPERFECTION": "stairs",
}


def topic_ids(topics: dict) -> dict:
    """Keeps the identifiers the project already uses."""
    text = (PROJECT / "thompson.syno").read_text(encoding="utf-8")
    by_norm = {source.norm(i): i for i in re.findall(r"^ONTOLOGY (\S+)", text, re.M)}
    missing = [k for k in topics if source.norm(k) not in by_norm]
    if missing or len(by_norm) != len(topics):
        raise SystemExit(f"ERROR: topics without identifier: {missing[:10]}")
    return {k: by_norm[source.norm(k)] for k in topics}


def descriptions() -> dict:
    text = (PROJECT / "thompson.syno").read_text(encoding="utf-8")
    out = {}
    for block in re.split(r"(?=^ONTOLOGY )", text, flags=re.M):
        m, d = re.match(r"ONTOLOGY (\S+)", block), re.search(r"^\s+description:\s*(.*)$", block, re.M)
        if m and d:
            out[m[1]] = d[1].strip()
    return out


def one_line(s: str) -> str:
    return re.sub(r"\s+", " ", s).strip()


def main() -> int:
    source.fetch()
    topics, problems = source.load_topics()
    kjv = source.load_kjv()
    if problems:
        raise SystemExit(f"ERROR: unread references: {problems}")
    ids, desc = topic_ids(topics), descriptions()
    cat, locus, missing = classify.classify(topics)
    if missing:
        raise SystemExit(f"ERROR: topics without category: {missing}")
    known = {source.norm(k): k for k in topics}
    icons = {known[source.norm(n)]: i for i, ns in ICON_LISTS.items() for n in ns.split("|") if source.norm(n) in known}
    lost = [n for n in OWN_ICON if source.norm(n) not in known]
    if lost:
        raise SystemExit(f"ERROR: drawings for unknown topics: {lost}")
    icons.update({known[source.norm(n)]: i for n, i in OWN_ICON.items()})
    resolve = source.resolver(topics)

    items = defaultdict(list)
    for key, t in topics.items():
        for n, r in enumerate(t["refs"], 1):
            ref = r["ref"]
            if ref[:3] not in kjv or (ref[0], *ref[3:]) not in kjv:
                raise SystemExit(f"ERROR: not in the KJV: {key} {source.fmt(ref)}")
            lines = [f"    passage: {source.fmt(ref)}", f"    topic: {ids[key]}"]
            for name in ("part", "section"):
                if r[name][0]:
                    lines.append(f"    {name}: {one_line(' '.join(r[name]))}")
            if r["heading"]:
                lines.append(f"    heading: {one_line(r['heading'])}")
            lines.append(f"    position: {n}")
            items[ref[0]].append((ref[1:], ids[key], n, "ITEM @thompson1934\n" + "\n".join(lines) + "\nEND ITEM\n"))

    for i, (code, name, _) in enumerate(source.BOOKS, 1):
        path = PROJECT / "annotations" / f"{i:02d}_{name.replace(' ', '')}.syn"
        if not path.exists():
            raise SystemExit(f"ERROR: unexpected file name {path.name}")
        path.write_text("\n".join(x[3] for x in sorted(items[code])), encoding="utf-8", newline="\n")

    blocks, links = [], 0
    for key in sorted(topics, key=lambda k: ids[k]):
        lines = [f"ONTOLOGY {ids[key]}"]
        if desc.get(ids[key]):
            lines.append(f"    description: {desc[ids[key]]}")
        targets, labels = [], []
        for s in topics[key]["see"]:
            to = resolve(s)
            if not to:
                continue
            where = ".".join(x for x in (s["part"], s["section"]) if x)
            wording = re.sub(r",?\s*\bSEE\b.*$", "", one_line(s["label"]), flags=re.I).replace("|", "/").replace(">", "").strip()
            labels.append(f"{wording or 'See'}{f' [{where}]' if where else ''} > {ids[to]}")
            if to != key and ids[to] not in targets:
                targets.append(ids[to])
        links += len(targets)
        if targets:
            lines.append(f"    see: {', '.join(targets)}")
        if labels:
            lines.append(f"    see_labels: {' | '.join(labels)}")
        lines.append(f"    category: {cat[key]}")
        if key in locus:
            lines.append(f"    locus: {locus[key]}")
        if key in icons:
            lines.append(f"    icon: {icons[key]}")
        blocks.append("\n".join(lines) + "\nEND ONTOLOGY\n")
    (PROJECT / "thompson.syno").write_text("\n".join(blocks), encoding="utf-8", newline="\n")
    print(f"{sum(map(len, items.values()))} items in {len(items)} books; {len(blocks)} topics; {links} SEE links")
    return 0


if __name__ == "__main__":
    sys.exit(main())
