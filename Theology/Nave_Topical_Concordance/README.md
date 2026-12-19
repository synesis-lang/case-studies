# Nave's Outline

Orville J. Nave's *Topical Bible* as a Synesis project, with a dashboard that keeps the outline of the work. Content and interface are in English.

Site: https://synesis-nave.srv1940185.hstgr.cloud · portfolio: https://synesis-theology.srv1940185.hstgr.cloud

## What it holds

5,320 entries (649 of which only send the reader elsewhere), 78,128 references, 4,005 "See" links. Each reference keeps its place: entry, numbered sense, heading, subheading and position.

| Nave's | Added by this project |
|---|---|
| entries, outline, references, "See" links, sense numbers | category and theological heading of each entry, drawings, the comparison with Thompson, the letters and bracketed numbers that order headings on screen |

The categories and theological headings were proposed with AI assistance and are **not yet confirmed by the researcher**. 2,211 entries fall under "Other entries".

## The conversion was redone (2026-12-13)

The first conversion had lost *Minister, Christian* and *Angel*, kept 12 of the 623 references of *Sin*, flattened the outline and misread books ("2Co" as Colossians). `tools/nave_source.py` reads the visible text of the source module again. Five references that do not exist in the KJV (under Miracles and Music) are left out, and about ninety "See" names match no entry.

## Files

| Path | Content |
|---|---|
| `nave.synp`, `.synt`, `.syno`, `.bib`, `annotations/` | the Synesis project |
| `tools/nave_source.py` | downloads and parses the CrossWire module (into `.cache/`, not versioned) |
| `tools/classify.py`, `tools/build.py` | reading layers; writes annotations and ontology |
| `tools/export.py` | writes `web/data/` |
| `web/`, `deploy/` | the dashboard and its publication |

The tools reuse the book table, the KJV text and the classification of `../Thompson_Chain_Reference`.

## Rebuild and publish

```bash
export PYTHONIOENCODING=utf-8
python tools/build.py
synesis compile nave.synp --json .cache/nave.json
python tools/export.py
python -m http.server 8768 --directory web
bash deploy/publish.sh
```

Then `python ../Portfolio/build.py`, which takes its figures from here.

## Facets of the headings (2026-12-19)

Nave repeats some headings under many subjects. `tools/facets.py` gives each item a `facet` when the text of its heading (lower case, spaces collapsed,
closing punctuation removed) is the heading of at least five different subjects: 97 facets, on 25,620 of the 80,881 items (35% of the headings). There is no
judgement in it and variants are not merged (*Death of* and *Death and burial of* are two facets). `facets.tsv` lists every facet with its counts, for the
researcher to review; the template (`nave.synt`) carries the values. The dashboard has a view **Same heading** and a link on each heading that is a facet.
Four generic headings carry most of it (*General scriptures concerning*, *Figurative*, *Instances of*, *Unclassified scriptures relating to*); the rest is short.
