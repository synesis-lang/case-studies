# The Treasury of Scripture Knowledge

The complete *Treasury of Scripture Knowledge* (Samuel Bagster, c. 1830) as a site: 31,102 verses of the King James
Bible, 381,713 references, Bagster's catchwords, marginal notes and chapter headings. The centre is the presentation
of the connections: a chart of the canon (each line a reference), for each verse a compass rose with a line to
every place its entry points to, and a reference Bible to read: the chapter in two columns with the references in the
margin of each verse, quiet or full. Nothing is interpreted or classified.

The experimental *Living Treasury* (references read for form and function) is a separate project, local only, in
`../Living_Treasury_Adam` and `../Scripture_Network`.

## The Synesis project

The Treasury is written in Synesis: `tsk.synp`, the template `tsk.synt`, the ontology of the 66 books `tsk.syno` and the
annotations in `annotations/` (one file per book). One ITEM per reference, per marginal note and per chapter heading
(391,187 items), in the order of the work. The compiler checks the structure (0 errors, 0 warnings) and writes the
items with the file and line of each one; the site is built from that output.

`reciprocal` and `back` are derived, not read: a reference A -> B is reciprocal when the entry of *another* verse of the place B names points back to A (`back` is that verse, so it can be checked in the work itself). 104,671 of the 381,713 references (27.4%) are. The test is easier to pass for a long target than for a single verse; `no` does not mean the relation is one-way in any theological sense, only that the work did not record the return.

## Rebuild

```bash
python tools/build_synesis.py                  # CrossWire module + KJV -> annotations/, tsk.syno, tsk.synp, tsk.bib
synesis compile tsk.synp --csv .cache/tsk_csv  # about two minutes
python tools/export.py                         # compiled project -> web/data/ (the Bible text comes from the KJV file)
python -m http.server 8772 --directory web
bash deploy/publish.sh                         # VPS /docker/synesis-tsk -> https://synesis-tsk.srv1940185.hstgr.cloud
```

`tools/build_data.py` is the reader of the module (the same entries as the annotations); `tools/source.py` is a copy of the
module reader of the Living Treasury and downloads the two sources into `.cache/`. Checked: the files that `export.py` writes
from the compiled project are byte for byte the ones written straight from the module.

## Data (`web/data/`)

- `meta.json` books, sections, chapter lengths. Verses are numbered 0..31101 in canonical order.
- `kjv/<Book>.json` text. `tsk/<Book>.json` the entry of each verse (`g` catchword groups of references, `n` marginal notes) and the chapter outlines (`o`). A reference is a verse number, or `[first, last]`.
- `edges.bin` every reference as three little-endian uint16 (verse, first, last), for the chart of the canon.

Parsing notes: 488 reference strings in the module could not be parsed and 17 name verses the KJV lacks; they are left out.

## Sources and rights

Treasury of Scripture Knowledge: Samuel Bagster, London, c. 1830; digital text from the CrossWire SWORD module `TSK` (public
domain). King James Version: eBible.org, 2006 text (public domain). Fonts: IM Fell (Igino Marini), EB Garamond, Alegreya Sans, all SIL OFL.
