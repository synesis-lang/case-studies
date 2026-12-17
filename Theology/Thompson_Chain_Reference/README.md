# Chain Topics, after F. C. Thompson (1934)

The chain topics of Frank C. Thompson's 1934 reference Bible as a Synesis project, with a dashboard that walks, maps and questions them. The content and the interface are in English.

Site: https://synesis-thompson.srv1940185.hstgr.cloud · portfolio: https://synesis-theology.srv1940185.hstgr.cloud

## What it holds

1,704 chains (plus 24 entries that only send the reader elsewhere), 27,434 references and 2,292 "see also" links between themes. Each reference keeps its lettered part, numbered section, heading and position in the chain.

| Thompson's | Added by this project |
|---|---|
| themes, references, order, headings, "see also" links | category and theological heading of each theme, drawings, links by shared verse, sides of the paired themes |

The categories and theological headings were proposed with AI assistance and are **not yet confirmed by the researcher**. On the site, everything in the right-hand column is marked in ochre.

## Files

| Path | Content |
|---|---|
| `thompson_bible.synp`, `.synt`, `thompson.syno`, `annotations/` | the Synesis project |
| `tools/source.py` | downloads and parses the CrossWire TCR module and the eBible KJV (into `.cache/`, not versioned) |
| `tools/classify.py` | categories and theological headings |
| `tools/build.py` | writes `annotations/` and `thompson.syno` |
| `tools/export.py` | writes `web/data/` and the downloads |
| `web/` | the dashboard, static, no external requests |
| `deploy/` | nginx, compose and `publish.sh` |
| `PRODUCT.md`, `DESIGN.md` | who it is for and how it looks |

## Rebuild and publish

```bash
export PYTHONIOENCODING=utf-8
python tools/build.py
synesis compile thompson_bible.synp --json .cache/thompson.json
python tools/export.py
python -m http.server 8767 --directory web   # local preview
bash deploy/publish.sh                       # needs the VPS key and deploy/.env (TRAEFIK_HOST)
```

After a change here, run `python ../Portfolio/build.py` too: the landing page takes its figures from this project.

## Rights

Topics: public domain, see `README.txt`. Scripture: King James Version, eBible.org. "Thompson Chain-Reference" is a trademark of B. B. Kirkbride Bible Company; this study is independent of it and does not use the name as its title.
