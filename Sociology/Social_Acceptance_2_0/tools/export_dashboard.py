"""Build web/data.json for the Social Acceptance 2.0 dashboard.

Usage (from the project folder):
    synesis compile social_acceptance_2_0.synp --json social_acceptance_2_0.json
    python tools/export_dashboard.py

Sources:
- the compiler JSON: bibliography (with the SOURCE fields), ontology and template;
- the .syn files: ITEM bundles. The compiler JSON flattens every hop of every
  bundle into one `chain` list, so a multi-hop bundle would misalign `status`,
  `sign` and `condition`. Reading the bundles from the .syn keeps them paired.

Full abstracts are NOT exported: the dashboard shows the annotated excerpts and
links each study to its DOI.
"""

from __future__ import annotations

import json
import re
import sys
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

PROJECT = Path(__file__).resolve().parent.parent
OUT = PROJECT / "web" / "data.json"
BUNDLE = ("chain", "status", "sign", "condition", "note")
MULTI = ("epistemic_model", "method", "technology", "geographic_context", "stakeholders")
NOT_SPECIFIED = {"not specified", "not_specified", ""}

# Reading labels for the relation types of the template.
LABELS = {
    "ENABLES": "enables", "INFLUENCES": "influences", "CONSTRAINS": "constrains",
    "CONTESTED-BY": "is contested by", "SUPPORTED-BY": "is supported by",
    "RELATES-TO": "relates to",
}


SUB = str.maketrans("0123456789", "₀₁₂₃₄₅₆₇₈₉")


def clean_title(t: str) -> str:
    """Undo HTML tags mangled by the Web of Science export (<sub>2</sub>, <i>…</i>)."""
    t = re.sub(r"[{}]", "", t)
    t = re.sub(r"\\textexclamdownsub¿?(\d+)¡?/Sub¿?", lambda m: m.group(1).translate(SUB), t)
    t = re.sub(r"\\textexclamdown/?[A-Za-z]*\\textquestiondown", " ", t)
    t = re.sub(r"\\text[a-z]+", "", t)
    t = re.sub(r"[¿¡]", "", t)
    return " ".join(t.split())


def split_multi(value: str | None) -> list[str]:
    if not value or value.strip().lower() in NOT_SPECIFIED:
        return []
    return [v.strip() for v in value.split(";") if v.strip() and v.strip().lower() not in NOT_SPECIFIED]


def single(value):
    if value is None:
        return None
    v = str(value).strip()
    return None if v.lower() in NOT_SPECIFIED else v


def parse_note(note: str) -> dict:
    """`evidence: "..."; reading: ...; insight: ...; mechanism: ...` -> dict."""
    parts: dict = {}
    for key in ("evidence", "reading", "insight", "mechanism"):
        m = re.search(rf"{key}:\s*(.*?)(?=;\s*(?:evidence|reading|insight|mechanism):|;?\s*$)", note, re.S)
        if m:
            parts[key] = m.group(1).strip().strip(";").strip()
    if "evidence" in parts:
        parts["evidence"] = parts["evidence"].strip('"').strip()
    if not parts:
        parts["insight"] = note.strip()
    return parts


def read_items() -> list[dict]:
    items = []
    for f in sorted((PROJECT / "annotations").glob("*.syn")):
        kind = None
        for line in f.read_text(encoding="utf-8").splitlines():
            m = re.match(r"^(SOURCE|ITEM) @(\S+)", line)
            if m:
                kind = m.group(1)
                cur = {"study": m.group(2), "fields": []}
                continue
            if line.startswith("END "):
                if kind == "ITEM":
                    items.append(cur)
                kind = None
                continue
            if kind != "ITEM":
                continue
            m = re.match(r"^    ([a-z_]+): ?(.*)$", line)
            if m:
                cur["fields"].append([m.group(1), m.group(2)])
            elif cur["fields"] and line.startswith("        "):
                cur["fields"][-1][1] += " " + line.strip()
    out = []
    counters: Counter = Counter()
    for it in items:
        counters[it["study"]] += 1
        rec = {"id": f'{it["study"]}#{counters[it["study"]]}', "study": it["study"],
               "text": "", "zone": "", "obs": None, "b": []}
        bundle = None
        for name, value in it["fields"]:
            if name == "text":
                rec["text"] = value
            elif name == "zone":
                rec["zone"] = value
            elif name == "observation":
                rec["obs"] = value
            elif name == "chain":
                parts = [p.strip().lower() for p in re.split(r"\s*->\s*", value)]
                bundle = {"path": parts[0::2], "rels": parts[1::2]}
                bundle["rels"] = [r.upper() for r in bundle["rels"]]
                rec["b"].append(bundle)
            elif name in BUNDLE and bundle is not None:
                if name == "note":
                    bundle["note"] = parse_note(value)
                elif name == "condition":
                    bundle["cond"] = None if value.strip().lower() == "study scope" else value.strip()
                else:
                    bundle[name] = value.strip()
        out.append(rec)
    return out


def main(json_path: str) -> int:
    d = json.loads(Path(json_path).read_text(encoding="utf-8"))
    specs = d["template"]["field_specs"]

    relations = specs["chain"]["relations"]
    missing = set(relations) - set(LABELS)
    if missing:
        print(f"ERROR: relation without a reading label: {', '.join(sorted(missing))}")
        return 1

    def values(field):
        return [{"label": v["label"], "index": v.get("index"), "desc": v["description"]}
                for v in specs[field]["values"]]

    studies = []
    for key, b in sorted(d["bibliography"].items()):
        authors = [a.strip() for a in (b.get("author") or "").split(" and ") if a.strip()]
        studies.append({
            "id": key,
            "title": clean_title(b.get("title") or key),
            "authors": authors,
            "year": int(b["year"]) if str(b.get("year", "")).isdigit() else None,
            "journal": (b.get("journal") or "").title(),
            "doi": b.get("doi"),
            "description": b.get("description"),
            "epistemic_model": split_multi(b.get("epistemic_model")),
            "method": split_multi(b.get("method")),
            "technology": split_multi(b.get("technology")),
            "location_type": single(b.get("location_type")),
            "geo": split_multi(b.get("geographic_context")),
            "stakeholders": split_multi(b.get("stakeholders")),
            "scale": single(b.get("scale")),
            "period": single(b.get("period")),
        })

    items = read_items()
    known = {s["id"] for s in studies}
    orphan = sorted({i["study"] for i in items} - known)
    if orphan:
        print(f"ERROR: ITEMs whose study is not in the bibliography: {', '.join(orphan[:10])}")
        return 1

    concepts = {}
    for name, o in d["ontology"].items():
        concepts[name.lower()] = {
            "def": o.get("ontology_description"),
            "topic": o.get("topic"),
            "aspect": o.get("aspect"),
            "aspect_label": o.get("aspect_label"),
            "dimension": o.get("dimension"),
            "confidence": o.get("confidence"),
            "reasoning": o.get("reasoning"),
            "rgt": [o.get("rgt_element_a"), o.get("rgt_element_b")],
            "significance": o.get("theoretical_significance"),
        }
    used = {n for it in items for b in it["b"] for n in b["path"]}
    undefined = sorted(used - set(concepts))
    if undefined:
        print(f"ERROR: concepts without an ONTOLOGY entry: {', '.join(undefined[:20])}")
        return 1

    # Frequency per concept: bundles and distinct studies.
    occ: Counter = Counter()
    refs: dict = defaultdict(set)
    for it in items:
        for b in it["b"]:
            for n in set(b["path"]):
                occ[n] += 1
                refs[n].add(it["study"])
    for n, c in concepts.items():
        c["n"] = occ.get(n, 0)
        c["studies"] = len(refs.get(n, ()))

    n_bundles = sum(len(i["b"]) for i in items)
    payload = {
        "generated": date.today().isoformat(),
        "project": {
            "name": d["project"]["name"],
            "description": " ".join((d["project"].get("description") or "").split()),
        },
        "template": {
            "relations": {k: {"label": LABELS[k], "desc": v} for k, v in relations.items()},
            "zone": values("zone"), "status": values("status"), "sign": values("sign"),
            "aspect": values("aspect"), "dimension": values("dimension"),
            "location_type": values("location_type"), "scale": values("scale"),
            "confidence": values("confidence"),
        },
        "counts": {
            "studies": len(studies),
            "annotated": len({i["study"] for i in items}),
            "items": len(items),
            "relations": n_bundles,
            "concepts": len(concepts),
        },
        "studies": studies,
        "items": items,
        "concepts": concepts,
    }
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    kb = OUT.stat().st_size / 1024
    print(f"{OUT.relative_to(PROJECT)}: {len(studies)} studies, {len(items)} excerpts, "
          f"{n_bundles} relations, {len(concepts)} concepts ({kb:.0f} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else str(PROJECT / "social_acceptance_2_0.json")))
