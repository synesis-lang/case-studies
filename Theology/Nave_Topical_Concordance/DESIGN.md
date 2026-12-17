---
name: Nave's Outline
description: Orville Nave's Topical Bible as a numbered outline, set like an army chaplain's field manual.
colors:
  cover: "#4a1c22"
  cover-2: "#62282f"
  on-cover: "#f4e9e6"
  on-cover-2: "#d3b3ae"
  signal: "#8c2f27"
  signal-wash: "#f6e8e5"
  ref-rule: "#c9a5a0"
  tab: "#e8d9b5"
  tab-hover: "#dcc68f"
  tab-ink: "#4a3a10"
  ours: "#1d6a74"
  ink: "#1c1a19"
  ink-2: "#4b4744"
  ink-3: "#6a6560"
  paper: "#fbfbf8"
  sheet: "#ffffff"
  rule: "#dcd9d3"
  rule-2: "#ebe9e4"
  rule-dark: "#9d978e"
  only-nave: "#8c2f27"
  both: "#2a2725"
  only-thompson: "#b8860b"
  synesis-red: "#ef3b24"
  synesis-black: "#0b0b0b"
typography:
  headline:
    fontFamily: "Old Standard TT, Century Schoolbook, Georgia, serif"
    fontSize: "2.15rem"
    fontWeight: 700
    lineHeight: 1.15
  entry-name:
    fontFamily: "Old Standard TT, Century Schoolbook, Georgia, serif"
    fontSize: "1.6rem"
    fontWeight: 700
  brand:
    fontFamily: "Old Standard TT, Century Schoolbook, Georgia, serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.1
  title:
    fontFamily: "Old Standard TT, Century Schoolbook, Georgia, serif"
    fontSize: "1.3rem"
    fontWeight: 700
    lineHeight: 1.3
  subtitle:
    fontFamily: "Old Standard TT, Century Schoolbook, Georgia, serif"
    fontSize: "1.1rem"
    fontWeight: 700
  branch:
    fontFamily: "Old Standard TT, Century Schoolbook, Georgia, serif"
    fontSize: "1.08rem"
    fontWeight: 700
    lineHeight: 1.35
  sense-number:
    fontFamily: "Old Standard TT, Century Schoolbook, Georgia, serif"
    fontSize: "1rem"
    fontWeight: 700
  added-number:
    fontFamily: "Public Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "0.82rem"
    fontWeight: 500
  scripture:
    fontFamily: "Old Standard TT, Century Schoolbook, Georgia, serif"
    fontSize: "1.18rem"
    fontWeight: 400
    lineHeight: 1.62
  scripture-large:
    fontFamily: "Old Standard TT, Century Schoolbook, Georgia, serif"
    fontSize: "1.4rem"
    fontWeight: 400
    lineHeight: 1.62
  lead:
    fontFamily: "Public Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "1.05rem"
    fontWeight: 400
    lineHeight: 1.55
  body:
    fontFamily: "Public Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 400
    lineHeight: 1.55
    fontFeature: "tnum"
  control:
    fontFamily: "Public Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "0.88rem"
    fontWeight: 500
    lineHeight: 1.2
  label:
    fontFamily: "Public Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "0.82rem"
    fontWeight: 400
    lineHeight: 1.55
  thumb-letter:
    fontFamily: "Old Standard TT, Century Schoolbook, Georgia, serif"
    fontSize: "0.9rem"
    fontWeight: 700
  badge-name:
    fontFamily: "Synesis Selo, Public Sans, sans-serif"
    fontSize: "0.98rem"
    fontWeight: 800
    lineHeight: 1.05
rounded:
  r: "2px"
  badge: "3px"
  tab: "0.9rem"
spacing:
  page-max: "76rem"
  column-gap: "2.6rem"
  side: "minmax(15rem, 20rem)"
  number-gutter: "3.1rem"
  nest-indent: "3.6rem"
  nest-indent-narrow: "0.9rem"
  section: "2.2rem"
components:
  button-primary:
    backgroundColor: "{colors.cover}"
    textColor: "{colors.sheet}"
    typography: "{typography.control}"
    rounded: "{rounded.r}"
    padding: "0.6rem 1.05rem"
  button-primary-hover:
    backgroundColor: "{colors.signal}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.cover}"
    typography: "{typography.control}"
    rounded: "{rounded.r}"
    padding: "0.6rem 1.05rem"
  button-secondary-hover:
    backgroundColor: "{colors.signal-wash}"
  chip:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink-2}"
    typography: "{typography.control}"
    rounded: "{rounded.r}"
    padding: "0.3rem 0.65rem"
  chip-hover:
    textColor: "{colors.signal}"
  input:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.r}"
    padding: "0.48rem 0.6rem"
  nav-link:
    backgroundColor: "{colors.cover}"
    textColor: "{colors.on-cover}"
    padding: "0.55rem 0.7rem"
  nav-link-hover:
    backgroundColor: "{colors.cover-2}"
    textColor: "{colors.sheet}"
  nav-link-current:
    backgroundColor: "{colors.tab}"
    textColor: "{colors.tab-ink}"
  thumb-tab:
    backgroundColor: "{colors.tab}"
    textColor: "{colors.tab-ink}"
    typography: "{typography.thumb-letter}"
    padding: "0.12rem 0.5rem"
  thumb-tab-hover:
    backgroundColor: "{colors.tab-hover}"
  thumb-tab-current:
    backgroundColor: "{colors.cover}"
    textColor: "{colors.sheet}"
  verse-reference:
    backgroundColor: "transparent"
    textColor: "{colors.signal}"
    padding: "0 1px"
  verse-reference-open:
    backgroundColor: "{colors.signal}"
    textColor: "{colors.sheet}"
  open-verse:
    backgroundColor: "{colors.signal-wash}"
    typography: "{typography.scripture}"
    padding: "0.7rem 1rem"
  ours-mark:
    backgroundColor: "transparent"
    textColor: "{colors.ours}"
  tooltip:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.r}"
    padding: "0.5rem 0.7rem"
  badge-synesis:
    backgroundColor: "{colors.synesis-red}"
    textColor: "{colors.synesis-black}"
    rounded: "{rounded.badge}"
    padding: "0.5rem 0.75rem 0.5rem 0.55rem"
---

# Design System: Nave's Outline

## Overview

**Creative North Star: "The Chaplain's Field Manual"**

Orville Nave was an army chaplain, and the site is set like a numbered manual of his trade: an oxblood cloth binding across the top, flat white stock under it, black letterpress ink, and buff thumb tabs cut into the edge for the alphabet. A subject is a numbered outline, and the outline is the page. The reader sees the whole skeleton, unfolds a branch, and reads the verse where it is cited.

The second subject is authorship. The subjects, the outline, the references and the "See" links are Nave's. The categories, the headings of theology, the drawings and the comparison with Thompson are this project's, and they are set in blue-green, the named text over a dotted line. The numbering follows the same division: black serif numbers are Nave's sense numbers, and muted sans numbers and letters are added by the site.

The density is that of a reference book: compact rows, hairlines between them, small counts at the right, and a larger serif only where a name or Scripture is read. It refuses the search box over a flat list of references, the dashboard of stat cards, and the parchment "old Bible" costume.

**Key Characteristics:**
- The numbered outline, with its open rows held at the top of the screen, is the signature.
- Oxblood binding, white stock, near-black ink, buff thumb tabs.
- Old Standard TT names and is read; Public Sans operates and counts.
- Blue-green belongs to this project's additions and never to Nave's text.
- Hairline rules instead of cards; flat at rest.
- Light mode only.

## Colors

An oxblood, ink and white-stock book in which buff marks the place in the alphabet and blue-green marks what was added.

### Primary
- **Binding Oxblood** (`cover`): the top bar, primary buttons, secondary button text and border, the current letter tab, the "See" lines on the map and the names of the themes in focus there, and the favicon. **Binding Cloth** (`cover-2`) is the bar's hover and the fill of single-series bars. **Cover Lettering** (`on-cover`) and **Cover Lettering Muted** (`on-cover-2`) are the resting link text and the subtitle on the bar; the name and hover text are white.

### Secondary
- **Signal Red-Brown** (`signal`): what can be pressed or is open. Links, verse references (solid when their verse is open), the focus ring, primary-button and chip hover, the number of an open branch, and the reference printed above an opened verse. **Signal Wash** (`signal-wash`) is the ground of an opened verse, of secondary-button hover and of the load-failure notice. **Reference Rule** (`ref-rule`) is the solid 1px line under a verse reference at rest.
- **Thumb-Tab Buff** (`tab`): the letter tabs, the current section tab on the binding, the 4px edge under the binding and the text selection. **Tab Pressed Buff** (`tab-hover`) is the letter hover; **Tab Ink** (`tab-ink`) is the lettering on buff.

### Tertiary
- **Project Blue-Green** (`ours`): text of everything this project added, its 1px dotted underline, the group titles on the map and every drawing.

### Neutral
- **Letterpress Ink** (`ink`): body text, headings, Nave's sense numbers, the heavy rules and the tooltip ground.
- **Ink Secondary** (`ink-2`): leads, table heads, chip text, keys.
- **Ink Tertiary** (`ink-3`): counts, added numbers and letters, disclosure marks, field labels, verse numbers, footer.
- **White Stock** (`paper`): the page, the map field and the ground of a held row. **Sheet** (`sheet`) is inputs and resting chips.
- **Rule** (`rule`), **Rule Faint** (`rule-2`), **Rule Dark** (`rule-dark`): hairlines between blocks; between outline, list and table rows; input, chip and map borders and the index leaders.

### Data
- **Only Nave** (`only-nave`), **Both** (`both`, a near-ink) and **Only Thompson** (`only-thompson`, dark gold): the three parts of a comparison bar, always in that order, with a key and, in lists, the three counts in the same order.

### Brand exception
- **Synesis Signal Red** (`synesis-red`) and **Synesis Mark Black** (`synesis-black`): the "Made with Synesis" badge and nothing else.

### Named Rules
**The Added Hand Rule.** Blue-green marks what this project added and nothing of Nave's. Added words carry the colour and the dotted underline together; added drawings and map group titles are blue-green. Nave's headings, numbers, references and "See" links are never blue-green.

**The Three Sources Rule.** Red-brown, near-ink and dark gold mean only Nave, both, and only Thompson. A comparison bar is read with its key, and no other bar borrows the gold.

**The Buff Is Place Rule.** Buff says where the reader is: the letter, the section, the edge of the binding, the selection. It is not a panel fill or an alert.

## Typography

**Title and Scripture Font:** Old Standard TT (with Century Schoolbook, Georgia, serif), 400, 400 italic and 700
**Interface Font:** Public Sans (with Segoe UI, system-ui, sans-serif), 400 to 700, tabular figures throughout

**Character:** Old Standard TT is a scotch modern, the letter of manuals and schoolbooks of Nave's time: it names the subjects, numbers the senses and carries the verses. Public Sans is the plain government-issue sans for controls, counts and prose. Both are self-hosted under the SIL OFL.

### Hierarchy
- **Headline** (Old Standard 700, 2.15rem, 1.15; 1.65rem at 820px and below): one per screen, balanced.
- **Entry Name** (700, 1.6rem) over a 2px ink rule, with its drawing at 40px. On the entry page the name is the headline, with the drawing at 62px.
- **Title** (700, 1.3rem, 1.3): sections. Side-column and sense-card titles drop to 1.08–1.1rem.
- **Branch** (700, 1.08rem, 1.35): first-level outline labels. Deeper labels are body type.
- **Sense Number** (700, 1rem, ink, right-aligned in the gutter; 1.3rem on the sense cards).
- **Added Number** (Public Sans 500, 0.82rem, Ink Tertiary): 1., a., (1) supplied by the site.
- **Scripture** (Old Standard 400, 1.18rem, 1.62, max 60ch): a verse opened in place; 1.02rem on the sense cards.
- **Scripture Large** (1.4rem, max 62ch; 1.2rem at 820px and below): the verse asked about, between a 2px and a 1px ink rule.
- **Lead** (Public Sans 400, 1.05rem, Ink Secondary, max 68ch).
- **Body** (400, 0.95rem, 1.55; prose max 72ch). Tables 0.9rem, heads 600 at 0.84rem.
- **Control** (500, 0.88rem) and **Label** (0.8–0.85rem): buttons and chips; field labels, counts and notes.

**Badge Face:** "Synesis Selo", a subset of Archivo 800 wide, sets the word SYNESIS in the badge and nothing else.

### Named Rules
**The Two Numberings Rule.** A serif bold number in ink is Nave's sense number. A muted sans number, letter or bracketed number was added by the site. Never set an added number in the serif or in ink. While its branch is open a sense number turns signal red-brown; added numbers stay muted.

**The Supplied Words Rule.** Words the KJV translators supplied are set in italic, as the printed Bible does.

**The Printed Case Rule.** Capitals inside Nave's headings are his and are kept. The interface adds no uppercase labels of its own.

## Layout

One centred page of min(76rem, 100% − 2.4rem) under a full-width binding. The binding holds the name at the left and the sections at the right, aligned to its bottom edge so the current tab sits on the buff line. The scrollbar gutter is always reserved. Sections open 2.2rem above a title and paragraphs sit 0.8rem apart. Text blocks stay at their reading measure and start at the left edge; outlines, lists and tables take the width.

The outline row is a three-column grid: a 3.1rem number gutter, the label, and the count at the right, with 0.42rem above and below. A branch body is indented 3.6rem. The entry page and the map put a side column of 15–20rem beside the main column with a 2.6rem gap. The index runs in 18rem text columns with dot leaders, with the letter tabs sticky at its right. Sense cards form a grid of at least 17rem, each opened by a 2px ink rule.

At 960px and below the side column drops under the main one. At 820px and below the binding becomes the name and a bordered "Sections" button, the nest indent narrows to 0.9rem and the gutter to 2.8rem, controls take full width, the letter tabs move above the list and hang downward, comparison bars take their own line, and wide tables turn into stacked rows with units spelled out.

## Elevation & Depth

The system is flat. Depth is carried by rules: Rule Faint between rows, Rule under a held row and above the footer, a 2px ink line under an entry name and over a sense card, a 1px ink line under a table head and under a node note. The only filled block inside the text is the wash behind an opened verse.

A held row is given White Stock ground and a 1px Rule line beneath it so that the outline scrolls under it. The line is drawn as `box-shadow: 0 1px 0`, a rule and not a shadow.

### Shadow Vocabulary
- **Badge hover** (`box-shadow: 0 4px 12px rgba(0, 0, 0, .2)` with a 1px lift): the Synesis badge only, part of the brand exception.

### Named Rules
**The Ruled Page Rule.** Separate with a line, never with a card. No panel, list, figure or tooltip casts a shadow.

## Shapes

Near-square: controls and the tooltip have 2px corners, the badge 3px. The one curved form is the thumb tab, square where it joins the page and rounded 0.9rem on its outer edge (0.6rem on the lower corners when the tabs move above the list). The current section on the binding is a tab rounded 2px at the top only. Bars are square: 11px in the side column, 13px in tables and comparisons, 24px for a single comparison, with 2px gaps between parts.

Disclosure marks are two 1.5px borders rotated, not glyphs. The drawings share one hand: a 48 × 48 view box, blue-green strokes of 2.2 with round caps and joins, no fill except small solid details.

## Components

### Buttons
Solid and plain, like a stamp on the cover.
- **Shape:** near-square (2px).
- **Primary:** Binding Oxblood with white text, 1px border of the same colour, 0.6rem 1.05rem. One forward action in a group.
- **Secondary:** transparent with oxblood text and border; hover fills with Signal Wash.
- **Hover / Focus:** primary turns signal red-brown over 0.2s; focus is a 2px signal outline at 2px offset (buff on the binding).

### Chips
- **Style:** Sheet fill, Ink Secondary text, 1px Rule Dark border, 0.3rem 0.65rem. Used for "Unfold all" and "Fold all".
- **State:** hover turns border and text signal.

### Inputs / Fields
- **Style:** Sheet fill, 1px Rule Dark border, 2px corners, at least 15rem wide, label above in Ink Tertiary. Subject fields complete over the entry names.
- **Focus:** the global signal outline.
- **Empty and error:** a plain sentence saying what was not found and what to do; italic Ink Tertiary for empty, Signal Wash for a load failure.

### Navigation
- **Binding:** name in Old Standard 700 white with a muted subtitle; section links at 0.88rem. Hover fills Binding Cloth; the current section is a buff tab with 600 text.
- **Letter tabs:** buff, Old Standard 700, stacked 2px apart and sticky; the current letter is oxblood with white.

### The numbered outline (signature)
The whole entry as sense, heading and subheading, each row carrying its number, label and count of references.
- **Rows:** hairline between them. A row with something inside has a small chevron before its number that turns down on open; hover turns the label signal and underlines it.
- **Held rows:** every open row stays in view while its branch scrolls, stacked under the rows that hold it, so the numbering stays with the reader.
- **Body:** the row's own verse references, its "See" links, then its sub-rows, indented.
- **Motion:** a branch unfolds in 200ms from 4px above, on the out-expo curve; none under reduced motion.

### Verse references and the opened verse
A reference is a button in signal red-brown over a solid line. Pressing it fills it and opens the verse below the list on the Signal Wash, headed by the full reference; a second press closes it, and one verse is open per list. Long passages show six verses and fold the rest.

### The added mark
Inline text in blue-green over a 1px dotted line. Where nothing nearby explains it, it carries a hint saying what was added and is reachable by keyboard. It wraps a word, a section title, a table cell or a field label.

### "See" map
The subject in the centre and the subjects tied to it, grouped by category.
- **Nodes:** the drawing itself with its name beneath, with no ring, disc or frame; the centre is larger and named in oxblood serif. Drawings repeat within a category.
- **Groups:** category titles in blue-green serif over a dotted line.
- **Links:** solid oxblood with an arrow in the direction Nave sends the reader, heavier with two arrows when both name each other, routed around every node they do not join.
- **State:** pointing or selecting fades what is not tied and names the neighbours in oxblood. Pan and zoom are off. A scene fades in over 350ms, none under reduced motion.
- **Frame:** 1px Rule Dark on White Stock, with a line key and a sentence saying that drawings and group titles are this project's.

### Comparison bar
One bar in three parts: only Nave, both, only Thompson, with 2px gaps. A key names the parts.

### Made with Synesis badge (brand exception)
A red lockup with the black bracket mark and black lettering, at the right of the footer. Its colours are the Synesis brand's and do not adapt to this palette.

## Do's and Don'ts

### Do:
- **Do** keep the author's order and outline; open and fold branches, never rearrange them.
- **Do** set Nave's sense numbers in the bold serif and every supplied number or letter in muted Public Sans.
- **Do** mark every category, heading of theology and comparison with the blue-green dotted mark.
- **Do** keep open rows held at the top of the screen.
- **Do** let a reference open its verse where the reader is.
- **Do** draw new figures on a 48 view box with a 2.2 blue-green stroke and round caps and joins.
- **Do** keep the three comparison colours in the order only Nave, both, only Thompson, with key and counts.
- **Do** separate with hairlines.

### Don't:
- **Don't** put blue-green or a blue-green dotted line on anything of Nave's.
- **Don't** number in the serif what Nave did not number.
- **Don't** hold content in cards or give it a shadow.
- **Don't** yellow the paper or add parchment textures, ornament or insignia.
- **Don't** borrow the sibling projects' looks: lapis, vermilion and Cardo; or bottle green, survey red and a plat map.
- **Don't** lead a screen with stat cards.
- **Don't** let a map line pass through a subject it does not join.
