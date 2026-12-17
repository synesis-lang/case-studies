---
name: Chain Topics
description: Thompson's chain topics surveyed across the 66 books of Scripture, drawn like a county-atlas plat.
colors:
  cover: "#143d33"
  cover-2: "#1d5145"
  cover-3: "#2b6a5b"
  on-cover: "#e6efe9"
  on-cover-2: "#a9c4ba"
  survey: "#b3261e"
  survey-wash: "#f9e7e4"
  ours: "#8a5a0c"
  ours-line: "#b7791f"
  ink: "#1c211e"
  ink-2: "#47504b"
  ink-3: "#656f69"
  paper: "#f7f8f3"
  sheet: "#ffffff"
  rule: "#d9ded5"
  rule-2: "#e9ece5"
  rule-dark: "#9aa79d"
  lot-law: "#dcead0"
  lot-history: "#f3e2b8"
  lot-poetry: "#f5d5cc"
  lot-prophets: "#d2e0ee"
  lot-gospels: "#e4d8ec"
  lot-letters: "#cde6df"
  lot-revelation: "#ead9c6"
  side-a: "#4a8cc2"
  side-b: "#93406f"
  s1: "#eef3ee"
  s2: "#cfdfd6"
  s3: "#a3c2b4"
  s4: "#6b9a88"
  s5: "#34705f"
  s6: "#143d33"
  synesis-red: "#ef3b24"
  synesis-black: "#0b0b0b"
typography:
  headline:
    fontFamily: "Besley, Rockwell, Georgia, serif"
    fontSize: "2rem"
    fontWeight: 500
    lineHeight: 1.18
  title:
    fontFamily: "Besley, Rockwell, Georgia, serif"
    fontSize: "1.3rem"
    fontWeight: 500
    lineHeight: 1.3
  subtitle:
    fontFamily: "Besley, Rockwell, Georgia, serif"
    fontSize: "1.05rem"
    fontWeight: 500
    lineHeight: 1.35
  station:
    fontFamily: "Besley, Rockwell, Georgia, serif"
    fontSize: "1.2rem"
    fontWeight: 700
  brand:
    fontFamily: "Besley, Rockwell, Georgia, serif"
    fontSize: "1.45rem"
    fontWeight: 700
    lineHeight: 1.1
  scripture:
    fontFamily: "Libre Caslon Text, Georgia, serif"
    fontSize: "1.35rem"
    fontWeight: 400
    lineHeight: 1.6
  reading:
    fontFamily: "Libre Caslon Text, Georgia, serif"
    fontSize: "1.08rem"
    fontWeight: 400
    lineHeight: 1.55
  answer:
    fontFamily: "Libre Caslon Text, Georgia, serif"
    fontSize: "1.2rem"
    fontWeight: 400
    lineHeight: 1.55
  lead:
    fontFamily: "Libre Franklin, Segoe UI, system-ui, sans-serif"
    fontSize: "1.05rem"
    fontWeight: 400
    lineHeight: 1.55
  body:
    fontFamily: "Libre Franklin, Segoe UI, system-ui, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 400
    lineHeight: 1.55
    fontFeature: "tnum"
  control:
    fontFamily: "Libre Franklin, Segoe UI, system-ui, sans-serif"
    fontSize: "0.88rem"
    fontWeight: 500
    lineHeight: 1.2
  label:
    fontFamily: "Libre Franklin, Segoe UI, system-ui, sans-serif"
    fontSize: "0.82rem"
    fontWeight: 400
    lineHeight: 1.55
  rail-group:
    fontFamily: "Besley, Rockwell, Georgia, serif"
    fontSize: "0.84rem"
    fontWeight: 500
  badge-prefix:
    fontFamily: "Libre Franklin, Segoe UI, system-ui, sans-serif"
    fontSize: "0.7rem"
    fontWeight: 500
    lineHeight: 1.1
  badge-name:
    fontFamily: "Synesis Selo, Libre Franklin, sans-serif"
    fontSize: "0.98rem"
    fontWeight: 800
    lineHeight: 1.05
rounded:
  swatch: "2px"
  control: "3px"
spacing:
  rail: "15.5rem"
  content-max: "76rem"
  main-inline: "clamp(1.1rem, 3.4vw, 3.2rem)"
  outline: "minmax(16rem, 20rem)"
  index: "minmax(13rem, 18rem)"
  map-panel: "19rem"
  column-gap: "2.6rem"
  section: "2.2rem"
components:
  button-primary:
    backgroundColor: "{colors.cover}"
    textColor: "{colors.sheet}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0.6rem 1.05rem"
  button-primary-hover:
    backgroundColor: "{colors.cover-3}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.cover}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0.6rem 1.05rem"
  button-secondary-hover:
    backgroundColor: "{colors.s1}"
  chip:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink-2}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0.32rem 0.65rem"
  chip-active:
    backgroundColor: "{colors.cover}"
    textColor: "{colors.sheet}"
  input:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0.48rem 0.6rem"
  rail:
    backgroundColor: "{colors.cover}"
    textColor: "{colors.on-cover}"
    width: "{spacing.rail}"
  rail-link-hover:
    backgroundColor: "{colors.cover-2}"
    textColor: "{colors.sheet}"
  rail-link-active:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.cover}"
  index-item-active:
    backgroundColor: "{colors.cover}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.control}"
    padding: "0.45rem 0.55rem"
  ours-mark:
    backgroundColor: "transparent"
    textColor: "{colors.ours}"
  tooltip:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.control}"
    padding: "0.5rem 0.7rem"
  badge-synesis:
    backgroundColor: "{colors.synesis-red}"
    textColor: "{colors.synesis-black}"
    rounded: "{rounded.control}"
    padding: "0.5rem 0.75rem 0.5rem 0.55rem"
---

# Design System: Chain Topics

## Overview

**Creative North Star: "The Surveyor's Chain"**

Scripture is the ground. Its 66 books are lots on a survey plat, each as wide as its number of verses, and a theme is a chain stretched across them with one stake per verse. The reader walks that chain: a red flag stands at the current verse, the links arc from stake to stake, and the text is read below. The look is that of a nineteenth-century county atlas: a bottle-green cover, cold white plat paper, thin ruled lines, pale lot tints and a Clarendon map letter.

The second subject is authorship. Frank Thompson's hand (the verses, their order, the headings, the "see also" links) is set in the plain ink and green of the plat. Whatever this project added (categories, headings of theology, links inferred from shared verses) carries an ochre dotted mark wherever it is named. A reader can tell the two apart without opening the Method page.

Density is that of a research tool: compact sans-serif tables and controls, with generous measure and size only where Scripture is read. It refuses the concordance page, a search box over a list of references.

**Key Characteristics:**
- The strip of 66 lots with the chain staked on it is the signature.
- Bottle-green rail, cold white paper, near-black green ink.
- Survey red belongs to the chain being walked; ochre dotted belongs to this project's additions.
- Every colour has one job: lots, sides, magnitude, brand.
- Three voices: Besley names, Libre Franklin operates, Libre Caslon Text is read.
- Hairline rules instead of cards; flat at rest.
- Light mode only.

## Colors

A green, ink and paper ground on which each remaining colour carries a single fixed meaning.

### Primary
- **Atlas Cover Green** (`cover`): the navigation rail, primary buttons, pressed chips, the active index item, the names of the themes in focus on the map, and Thompson's printed links between themes. **Cover Mid** (`cover-2`) is the rail hover. **Cover Light** (`cover-3`) is text links, primary-button hover, chip-hover border, single-series bars and the focus ring. **Cover Lettering** (`on-cover`) and **Cover Lettering Muted** (`on-cover-2`) are the resting text colours on the rail; white is used for the name, hover and the focus ring there.

### Secondary
- **Survey Red** (`survey`): the chain being walked. It colours the flag and its label, the links, the stakes of the current section, the outline of the current lot, the 2px rule that opens the current station, and the current reference in the chain's outline.
- **Survey Wash** (`survey-wash`): ground of the load-failure notice. This is the one use outside the chain, and it is a pale wash with ink text, never the full red.

### Tertiary
- **Field-Note Ochre** (`ours`): text of everything this project added, and the dashed links it inferred. **Ochre Dotting** (`ours-line`) is the 1px dotted underline beneath that text, the dotted line under group titles on the map, and the dashed sample in the legend.

### Neutral
- **Plat Ink** (`ink`): body text, Scripture, headings, the drawings, the neat line around the lots, the rule under a table head and the rule that opens a node note.
- **Ink Secondary** (`ink-2`): leads, table heads, the heading path above a verse, lot names.
- **Ink Tertiary** (`ink-3`): counts, field labels, verse numbers, notes, footer.
- **Plat Paper** (`paper`): the page, the graph field and the seams between lots and matrix cells. Cold white, not yellowed.
- **Sheet** (`sheet`): inputs and resting chips; also white text on green.
- **Rule** (`rule`), **Rule Faint** (`rule-2`), **Rule Dark** (`rule-dark`): hairlines between blocks; table rows and hover fills; input and graph borders, leaders and scrollbars.

### Data
- **Lot Tints** (`lot-law`, `lot-history`, `lot-poetry`, `lot-prophets`, `lot-gospels`, `lot-letters`, `lot-revelation`): one per group of books, used as fills of the lots. The group is also always named in text below the strip.
- **Side Colours** (`side-a`, `side-b`): blue for the side a paired theme names first, plum for the side it names second. A validated pair; both clear 3:1 on Plat Paper (3.4 and 6.1). Bars and swatches only, with the two counts printed beside them.
- **Cover Ramp** (`s1` to `s6`): one-hue magnitude ramp for the matrix. Text turns white on `s5` and `s6`. The bars that split a chain by Testament borrow two steps: `s4` Old, `s6` New.

### Brand exception
- **Synesis Signal Red** (`synesis-red`) and **Synesis Mark Black** (`synesis-black`): the "Made with Synesis" badge and nothing else. They belong to the Synesis language brand, not to this palette.

### Named Rules
**The Survey Red Rule.** Full-strength survey red marks the chain being walked and nothing else. It never colours a button, a heading, a link, a data series or an alert's text. If no chain is being walked on the screen, there is no survey red on it.

**The Two Hands Rule.** Ochre with a dotted underline marks everything this project added, and never anything of Thompson's. Where a category, a heading of theology or an inferred link is named, it carries the mark, inside tables, lists, filters and the map alike.

**The Lot Rule.** The seven lot tints mean the seven groups of books. They are never used as category colours, section backgrounds or decoration, and a group of books never takes another colour on the strip.

**The Two Reds Rule.** Synesis Signal Red is not Survey Red. The badge keeps its brand colours, and neither red stands in for the other.

**The Validated Pair Rule.** The two side colours encode the two sides of a paired theme only. Change either one only by validating the pair again on Plat Paper.

## Typography

**Title Font:** Besley (with Rockwell, Georgia, serif), weights 500 and 700
**Interface Font:** Libre Franklin (with Segoe UI, system-ui, sans-serif), weights 400, 500 and 600, tabular figures throughout
**Reading Font:** Libre Caslon Text (with Georgia, serif), weight 400 and italic

**Character:** Besley is a Clarendon, the letter of engraved maps and atlas covers, sturdy without shouting. Libre Franklin stays quiet in tables and controls. Libre Caslon Text gives Scripture the colour of a printed Bible page. All are self-hosted under the SIL OFL.

### Hierarchy
- **Headline** (Besley 500, 2rem, 1.18; 1.6rem at 860px and below): one per screen.
- **Title** (Besley 500, 1.3rem, 1.3): sections; 1.45rem for a map scene, 1.5rem for a question.
- **Subtitle** (Besley 500, 1.05rem, 1.35): sub-blocks, node notes and parts of a chain.
- **Station** (Besley 700, 1.2rem): the reference of the verse where the reader stands.
- **Scripture** (Libre Caslon Text 400, 1.35rem, 1.6; 1.2rem at 860px and below; max 60ch): the verse at the current station. It drops to 1.05–1.08rem where verses are listed or opened in place.
- **Answer** (Libre Caslon Text 400, 1.2rem, 1.55, max 62ch) and **Reading** (1.08rem, 1.55): the sentence that answers a question, and the text of a map scene.
- **Lead** (Libre Franklin 400, 1.05rem, Ink Secondary, max 68ch): the paragraph under a headline.
- **Body** (Libre Franklin 400, 0.95rem, 1.55): interface prose, max 72ch in running text. Tables 0.9rem with 600 heads at 0.84rem.
- **Control** (Libre Franklin 500, 0.88rem) and **Label** (400, 0.82–0.85rem): buttons and chips; field labels, counts and notes.
- **Rail Group** (Besley 500, 0.84rem, sentence case): the three group names in the rail.
- **Plat lettering** (Libre Franklin, in drawing units): 10.5 for book names set upright in their lots, 12 for groups, 13 at weight 600 for the flag.

**Badge Face:** "Synesis Selo", a subset of Archivo 800 wide, sets the word SYNESIS in the badge and nothing else.

### Named Rules
**The Supplied Words Rule.** Words the KJV translators supplied are set in Caslon italic, as the printed Bible does. Italic inside Scripture means that and nothing else.

**The Three Voices Rule.** If it names, it is Besley; if it is operated or counted, it is Libre Franklin; if it is Scripture or the sentence a reader came for, it is Libre Caslon Text. Verse references in lists stay in Libre Franklin.

**The Printed Case Rule.** Capitals inside Thompson's headings are his and are kept. The interface adds no uppercase labels of its own.

## Layout

A two-column shell: a sticky green rail of 15.5rem and a main column padded clamp(1.1rem, 3.4vw, 3.2rem), with content capped at 76rem. Content starts at the left edge of that column; nothing is centred. Sections open with 2.2rem above a title, and paragraphs sit 0.8rem apart.

Three splits carry the working screens. Walking a chain puts the station beside the outline of the whole chain (16–20rem, sticky, hairline on its left, 2.6rem gap), with the strip of lots full width above both. Questions put a sticky index (13–18rem, hairline on its right) before the answer. The map puts the graph beside a 19rem panel.

At 1100px the outline drops under the station, and on the scene map the scene text moves above the graph while the list of scenes hides; previous and next remain. At 860px the rail becomes a sticky green top bar with a "Sections" button, the splits stack, controls take full width, and tables of headings turn into stacked rows with their units spelled out. The seven-column matrix fits by abbreviating its heads; the 66-book matrix scrolls sideways with its first column fixed.

The strip of lots is drawn to the width it gets. Below 620 units it shortens book and group names, lowers the lots from 84 to 72 and changes the scale bar from 1,000 to 5,000 verses. Names that do not fit drop a line and keep a leader.

## Elevation & Depth

The system is flat. Depth is carried by rules: a 1px Rule hairline between siblings, a 1px Ink line under a table head or above a node note, a 2px Survey Red line above the current station. White Sheet on Plat Paper is enough to show a field or a chip. The current rail item is filled with Plat Paper, so it reads as a tab opening onto the page.

### Shadow Vocabulary
- **Tooltip lift** (`box-shadow: 0 6px 18px rgba(28, 33, 30, .18)`): the floating hint, the only element that really sits above the page.
- **Badge hover** (`box-shadow: 0 4px 12px rgba(0, 0, 0, .25)` with a 1px lift): the Synesis badge on hover, part of the brand exception.

### Named Rules
**The Ruled Plat Rule.** Separate with a line, never with a card. No panel, list or figure gets a shadow or a filled box to hold it.

## Shapes

Near-square. Controls, the tooltip, the badge and the active index item have 3px corners; swatches 2px. Bars are 14px high, square at the baseline and 3px at the end that shows the value. The graph field and the lots have square corners.

Lines are the main material and their weight has meaning: the neat line and the group bounds at 1.2, stakes at 1 in half-strength ink, the current section's stakes at 1.4 in red, the flag pole at 2. The chain link itself is an oval, drawn as a 7-unit red dash with a 3.6-unit paper core. Disclosure marks are two 1.5px borders rotated, not glyphs.

The drawings share one hand: a 48 × 48 view box, Plat Ink strokes of 2.2 with round caps and joins, no fill except small solid details. They are never coloured.

## Components

### Buttons
Solid and plain, like a label stamped on the cover.
- **Shape:** near-square (3px).
- **Primary:** Atlas Cover Green with white text, padding 0.6rem 1.05rem, 1px border of the same green. One forward action per group: "Next link", "Next scene", "Walk this chain".
- **Hover / Focus:** lightens to Cover Light over 0.2s; focus is a 2px Cover Light outline, 2px offset (white on the rail).
- **Secondary:** transparent with green text and border; hover fills with the palest ramp step.
- **Disabled:** 0.4 opacity.

### Chips
- **Style:** Sheet fill, Ink Secondary text, 1px Rule border, padding 0.32rem 0.65rem. They sit in labelled sets that filter or re-cut a view.
- **State:** hover turns border and text green; pressed is solid green with white text.

### Inputs / Fields
- **Style:** Sheet fill, 1px Rule Dark border, 3px corners, 0.95rem text, at least 14rem wide; label above in Ink Tertiary. Theme fields complete over the theme titles.
- **Focus:** the global green outline.
- **Error:** a plain sentence that names what was not found and what to do; no red.

### Navigation
- **Rail:** the name in Besley 700, a muted subtitle, then three groups (Walk, Examine, Understand) with links at 0.92rem. Hover fills Cover Mid; the current page is a Plat Paper fill with green 600 text. At its foot, a note says whose hand is whose, then the badge.
- **Mobile:** a sticky top bar with the name and a bordered "Sections" button; note and badge appear only in the open menu.

### The ground (signature)
The strip of 66 lots with a chain staked on it. Lots are as wide as their books are long, tinted by group, seamed in paper and bounded by a neat line, with group names below and a scale bar in verses.
- **Stakes:** one per reference, hanging from the top edge; short half-strength ink for the whole chain, longer and red for the section being read.
- **Links:** faint red arcs join the stakes of the section. The link just taken is drawn as real chain, oval by oval, from the last stake to the current one.
- **Flag:** a red pennant on a pole at the current verse, its reference beside it, turning to the side that has room.
- **Motion:** the link lays itself from stake to stake in 480ms on the out-expo curve. Under reduced motion it is simply there.
- **Use:** a lot that holds references is clickable and goes to the chain's first verse in that book; every lot gives its name and count as a hint. Left and right arrow keys walk the chain.

### The station
The stop on the walk, opened by a 2px Survey Red rule: reference and position ("Link 4 of 234"), Thompson's headings as a path with the nearest one in 600 ink, the verse, then Next link and Previous, then the other chains that pass through the same verse. Beside it, the outline lists the whole chain by part and section, with the current reference in red.

### The ochre mark
Inline text in Field-Note Ochre over a 1px dotted line. On its own it carries a hint that says what was added and is reachable by keyboard; under a heading that already explains it, the hint is left off. It can wrap a word, a heading, a table cell or a field label.

### The illustrated map
Themes drawn and tied together, one scene or one theme at a time. Pan and zoom are off; the frame grows to its content and the page scrolls over it.
- **Nodes:** the node is the drawing itself with its name beneath (Libre Franklin 500, 14). There is no ring, medallion, disc or frame, and no colour. The themes in focus stand in the middle row, larger (92 against 54–66), named in green Besley 700 at 18.
- **Groups:** category titles in ochre Besley with the dotted line, because the categories are this project's.
- **Printed links:** solid Atlas Cover Green, 1.6 wide with an arrow in the direction Thompson sends the reader; 2.6 with arrows at both ends when both themes name each other.
- **Inferred links:** dashed ochre, 1.8, no arrow, labelled with the number of shared verses. They appear only when asked for, or when a theme has no printed link.
- **Routing:** a link is led around every theme it does not join. Printed links are laid first; inferred links are then kept off them and may cross one but not run along it. Labels sit on a free stretch of their own line or are left to the panel.
- **State:** pointing at or selecting a theme fades what it is not tied to (0.14) and turns its neighbours green; the panel gives the wording of each link. A scene fades in over 350ms, none under reduced motion.
- **Legend:** line samples for the links in use, and a sentence saying that drawings and group titles are this project's.

**The Drawing Is the Node Rule.** Nothing is drawn around a figure, and within a guided scene no figure appears twice: a theme that would repeat one gets its own drawing. The drawing helps to recognise a theme and states nothing about it.

**The Two Lines Rule.** Solid green is a link Thompson printed; dashed ochre is one inferred from shared verses. Colour, dash and arrow all change together, the two may cross, and they never run along each other, because they would read as one.

### Balance bars
Two bars growing out from a shared centre with a 2px gap, side-a to the left and side-b to the right, both counts printed at the end of the row. The key names the actual sides when a single pair is shown.

### Matrix
A table whose cells are buttons filled from the Cover Ramp with a paper seam, each row shaded against its own darkest cell. Hover and press draw a 2px ink inner outline; an empty cell is a dot on paper. Pressing a cell opens the references or chains it counts under the table.

### Verse references
Underlined green. Where the reader should not lose their place, the reference is a button that opens the verse text under it in Caslon and closes on a second press.

### Made with Synesis badge (brand exception)
A red lockup with the black bracket mark and black lettering, 3px corners, at the foot of the rail. It lifts 1px on hover. Its colours are the Synesis brand's and do not adapt to this palette.

## Do's and Don'ts

### Do:
- **Do** keep survey red (#b3261e) for the chain being walked: flag, links, current stakes, current lot, station rule, current reference.
- **Do** mark every category, heading of theology and inferred connection with the ochre dotted mark, and give it a hint when nothing nearby explains it.
- **Do** name the group of books in text wherever a lot tint appears.
- **Do** print both numbers beside a pair of side-coloured bars.
- **Do** draw new figures on a 48 view box with a 2.2 ink stroke, round caps and joins, and check that the scene does not already use the same figure.
- **Do** keep printed links solid green with arrows and inferred links dashed ochre without them.
- **Do** set the KJV's supplied words in italics.
- **Do** let a count open the chains or verses behind it.
- **Do** keep the Synesis badge in its own brand colours at the foot of the rail.

### Don't:
- **Don't** use ochre or the dotted underline on anything of Thompson's: his headings, his order, his "see also" links.
- **Don't** use survey red for buttons, alerts, emphasis or a data series.
- **Don't** use a lot tint for anything but a group of books.
- **Don't** put a ring, disc, medallion or frame around a map figure, and don't colour a drawing.
- **Don't** let an inferred link run along a printed one, or any link pass through a theme it does not join.
- **Don't** draw all the chains at once; show a scene, or one theme and its neighbours.
- **Don't** hold content in cards or shadows; use hairlines.
- **Don't** yellow the paper or add a parchment texture.
- **Don't** swap the badge red (#ef3b24) for survey red, or use either in the other's place.
