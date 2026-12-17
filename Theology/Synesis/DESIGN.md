---
name: Synesis NT
description: Exegetical map of the σύνεσις word family in the New Testament, laid out as a glossed Bible.
colors:
  lapis: "#1d2b57"
  lapis-2: "#2a3c72"
  lapis-3: "#3b5090"
  lapis-tinta: "#dfe4f2"
  lapis-tinta-2: "#aab5d6"
  rubrica: "#c23b22"
  rubrica-fundo: "#f8e6e1"
  tinta: "#1a1712"
  tinta-2: "#4a453c"
  tinta-3: "#6e685c"
  papel: "#f6f5f1"
  folha: "#fffefb"
  filete: "#dcd8ce"
  filete-2: "#ebe8e0"
  realce: "#fbe9a8"
  pol-afirmada: "#3466b0"
  pol-afirmada-tinta: "#24508f"
  pol-negada: "#c2700f"
  pol-negada-tinta: "#8f4f06"
  pol-interrogada: "#1a9a7d"
  pol-interrogada-tinta: "#0f6e59"
  pol-ordenada: "#8d877b"
  seq-1: "#eef0f6"
  seq-2: "#d3d9ea"
  seq-3: "#a9b5d4"
  seq-4: "#6f80b4"
  seq-5: "#3b5090"
  seq-6: "#1d2b57"
  marca-synesis: "#ef3b24"
  marca-tinta: "#0b0b0b"
typography:
  display:
    fontFamily: "Cardo, Gentium Book Plus, Georgia, serif"
    fontSize: "clamp(1.9rem, 2.9vw, 2.6rem)"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "0em"
  lemma-head:
    fontFamily: "Cardo, Gentium Book Plus, Georgia, serif"
    fontSize: "2.3rem"
    fontWeight: 400
    lineHeight: 1.1
  headline:
    fontFamily: "Fira Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "1.85rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Fira Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "1.15rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  scripture:
    fontFamily: "Cardo, Gentium Book Plus, Georgia, serif"
    fontSize: "1.22rem"
    fontWeight: 400
    lineHeight: 1.6
  reading:
    fontFamily: "Cardo, Gentium Book Plus, Georgia, serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.55
  body:
    fontFamily: "Fira Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 400
    lineHeight: 1.55
    fontFeature: "tnum"
  gloss:
    fontFamily: "Fira Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "0.86rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Fira Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "0.78rem"
    fontWeight: 400
    lineHeight: 1.4
  rail-group:
    fontFamily: "Fira Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "0.72rem"
    fontWeight: 600
    letterSpacing: "0.06em"
  scene-title:
    fontFamily: "Cardo, Gentium Book Plus, Georgia, serif"
    fontSize: "1.5rem"
    fontWeight: 700
    letterSpacing: "0em"
  region-title:
    fontFamily: "Cardo, Georgia, serif"
    fontSize: "26px"
    fontWeight: 400
  badge-prefix:
    fontFamily: "Fira Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "0.7rem"
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: "0.02em"
  badge-name:
    fontFamily: "Synesis Selo, Fira Sans, sans-serif"
    fontSize: "0.98rem"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "0.01em"
rounded:
  mark: "1px"
  tag: "2px"
  control: "3px"
spacing:
  rail: "15.5rem"
  content-max: "76rem"
  main-inline: "clamp(1.2rem, 3.5vw, 3.2rem)"
  gloss-margin: "minmax(13rem, 17rem)"
  gloss-gap: "1.6rem"
  column-gap: "2.5rem"
  section: "2.2rem"
components:
  button-primary:
    backgroundColor: "{colors.lapis}"
    textColor: "#ffffff"
    rounded: "{rounded.control}"
    padding: "0.55rem 1rem"
  button-primary-hover:
    backgroundColor: "{colors.lapis-3}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.lapis}"
    rounded: "{rounded.control}"
    padding: "0.55rem 1rem"
  button-secondary-hover:
    backgroundColor: "{colors.seq-1}"
  chip:
    backgroundColor: "{colors.folha}"
    textColor: "{colors.tinta-2}"
    rounded: "{rounded.control}"
    padding: "0.3rem 0.65rem"
  chip-active:
    backgroundColor: "{colors.lapis}"
    textColor: "#ffffff"
  input:
    backgroundColor: "{colors.folha}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.control}"
    padding: "0.45rem 0.6rem"
  rail:
    backgroundColor: "{colors.lapis}"
    textColor: "{colors.lapis-tinta}"
    width: "{spacing.rail}"
  rail-link-hover:
    backgroundColor: "{colors.lapis-2}"
    textColor: "#ffffff"
  rail-link-active:
    backgroundColor: "{colors.folha}"
    textColor: "{colors.lapis}"
  index-item-active:
    backgroundColor: "{colors.lapis}"
    textColor: "#ffffff"
    rounded: "{rounded.control}"
  tag:
    backgroundColor: "transparent"
    rounded: "{rounded.tag}"
    padding: "0 0.4rem"
  tooltip:
    backgroundColor: "{colors.tinta}"
    textColor: "{colors.papel}"
    rounded: "{rounded.control}"
    padding: "0.45rem 0.65rem"
  scene-list-item:
    backgroundColor: "transparent"
    textColor: "{colors.tinta-2}"
    padding: "0.4rem 0.2rem"
  scene-list-item-current:
    textColor: "{colors.lapis}"
  badge-synesis:
    backgroundColor: "{colors.marca-synesis}"
    textColor: "{colors.marca-tinta}"
    rounded: "{rounded.control}"
    padding: "0.5rem 0.75rem 0.5rem 0.55rem"
---

# Design System: Synesis NT

## Overview

**Creative North Star: "The Glossed Page"**

The panel is laid out like a medieval *Glossa*: the text sits in the centre, the grammar that comments on it sits in the margin, and the σύνεσις family is rubricated in vermilion as a scribe would mark the words a page is about. Every relation the method found is a margin gloss keyed to the line it comments on, so the reader never has to leave the text to see the evidence. Portuguese and Greek share the centre at the same size, in the same face, in the same ink.

The world is cool and paper-like rather than antique: a cold white page (never parchment), near-black ink, a deep lapis-blue rail that holds the navigation, and hairline rules in place of boxes. Density is that of a scholarly edition: generous reading measure for scripture and answers, compact sans-serif for counts, filters and tables. Data colours are a separate, validated set used only where they encode polarity or magnitude.

What it refuses: the lexical-tool dashboard of cards and KPI tiles where the text becomes a footnote to the numbers. Figures appear as a ruled list beside the thesis, never as tiles.

**Key Characteristics:**
- Text in the centre, grammar in the margin, family rubricated.
- Greek and Portuguese equal in face, size and colour.
- Lapis rail, cold white page, near-black ink; vermilion is rare.
- Depth by hairline rules, not by shadows or card boxes.
- Two voices: Cardo for anything read, Fira Sans for anything operated.
- The map is drawn like an illustrated page: ink line drawings on paper medallions, read scene by scene.
- Light mode only.

## Colors

A three-ink scribal palette (lapis, black, vermilion) on cold white paper, plus a separate validated data set.

### Primary
- **Lapis Rail Blue** (`lapis`): the navigation rail background, primary buttons, active chips and active index items, the "you are here" marker in graphs, and the darkest step of the matrix ramp. **Lapis Mid** (`lapis-2`) is the rail hover; **Lapis Light** (`lapis-3`) is links, primary-button hover, single-series bars and disclosure summaries. **Rail Ink** (`lapis-tinta`) and **Rail Ink Muted** (`lapis-tinta-2`) are the only text colours on the rail.

### Secondary
- **Rubric Vermilion** (`rubrica`): the four family lemmas wherever they appear (text, propositions, lemma heads, graph nodes), the square gloss marker, occurrence marks inside scripture, constructed-path markers, link hover, focus rings and the selected matrix cell outline. **Rubric Wash** (`rubrica-fundo`) fills family nodes in the graph and the notice box.

### Tertiary
- **Gloss Highlight** (`realce`): a pale yellow wash laid on a scripture excerpt while its gloss is hovered or focused, and on text selection. Nowhere else.

### Neutral
- **Ink** (`tinta`): body text, scripture, headings, and the 1px rule that opens a major section or a table head.
- **Ink Secondary** (`tinta-2`): ledes, meta, relation verbs in italics, table headers.
- **Ink Tertiary** (`tinta-3`): notes, counts, transliteration, captions.
- **Cold Paper** (`papel`): page ground.
- **Leaf** (`folha`): raised surfaces that must read as paper on paper: inputs, chips, graph canvas, definition boxes, hovered gloss.
- **Rule** (`filete`) and **Rule Faint** (`filete-2`): hairline dividers between glosses, rows and sections; faint for table rows and hover fills.

### Data
- **Polarity** (`pol-afirmada`, `pol-negada`, `pol-interrogada`, `pol-ordenada`): validated on Cold Paper. Used for bar segments, graph edges and tag borders. Text inside tags uses the deeper ink of the same hue (`pol-afirmada-tinta`, `pol-negada-tinta`, `pol-interrogada-tinta`) for legibility.
- **Lapis Sequential Ramp** (`seq-1` to `seq-6`): single-hue magnitude ramp for the matrix; cells on the two darkest steps switch to white text.

### Brand exception (outside the Glossa palette)
- **Synesis Signal Red** (`marca-synesis`): the ground of the "Made with Synesis" badge, and nothing else. It belongs to the Synesis language brand, not to this panel.
- **Synesis Mark Black** (`marca-tinta`): the badge's mark and lettering. The square at the centre of the mark is Cold Paper (`papel`).

### Named Rules
**The Rubric Rule.** Vermilion marks the σύνεσις family, the gloss key, and the reader's own focus (including the current scene's number in the scene list). It never decorates headings, buttons, numbers or backgrounds of sections. The single illustrative use is the flame of the lamp drawing (`mente`), the one spot of colour in the line icons.

**The One Badge Rule.** Synesis Signal Red appears in exactly one place: the "Made with Synesis" badge. It is never used for any other element, and it is never a substitute for, or confused with, Rubric Vermilion; the two reds have different jobs and must not meet in one component.

**The Validated Data Rule.** Polarity colours encode polarity and nothing else. "Ordenada" is always the neutral with a secondary encoding (hatched fill in bars, dotted edge in graphs, dashed tag border), never a fourth hue. Negated is dashed in graphs. Change a data colour only by re-running the validator.

**The One Ramp Rule.** Magnitudes use the lapis ramp `seq-1` to `seq-6` only; empty cells are hatched, not tinted.

## Typography

**Reading Font:** Cardo (with Gentium Book Plus, Georgia, serif), weights 400, 400 italic, 700, self-hosted with Greek and Greek Extended subsets.
**Interface Font:** Fira Sans (with Segoe UI, system-ui, sans-serif), weights 400, 500, 600, tabular figures on by default.

**Character:** a book face with a full polytonic Greek next to a humanist sans that stays quiet. Cardo carries everything that is read as text; Fira Sans carries everything that is operated, counted or labelled.

### Hierarchy
- **Display** (Cardo 700, clamp(1.9rem, 2.9vw, 2.6rem), 1.15): the Panorama thesis only, max 22ch.
- **Lemma Head** (Cardo 400, 2.3rem, 1.1): the Greek lemma at the top of a lemma page; vermilion when it is a family member.
- **Headline** (Fira Sans 600, 1.85rem, 1.2, -0.01em): screen titles of tool screens.
- **Title** (Fira Sans 600, 1.15rem, 1.3): section heads; 1.35rem for the featured question, 1.5rem for a question page head.
- **Scripture** (Cardo 400, 1.22rem, 1.6): the bilingual passage columns.
- **Reading** (Cardo 400, 1.125rem, 1.55): scripture inside glosses; the same face at 1.15–1.2rem carries answers (max 64ch), propositions and definitions (max 66ch).
- **Body** (Fira Sans 400, 0.95rem, 1.55): interface prose, ledes (1.05rem, max 70ch), running method text (0.98rem, max 74ch).
- **Gloss** (Fira Sans 400, 0.86rem, 1.5): margin glosses; relation verbs in italic Ink Secondary.
- **Label** (Fira Sans 400, 0.72–0.82rem): field labels, tags, notes, captions.
- **Rail Group** (Fira Sans 600, 0.72rem, 0.06em, uppercase): the three group labels in the navigation rail, and nowhere else.
- **Scene Title** (Cardo 700, 1.5rem): the caption head of a scene in the illustrated route; the caption text beside it is Reading at 1.125rem (1rem at 1100px and below), and the position "N / 9" beside the previous/next buttons is Label in Ink Tertiary.
- **Region Title** (Cardo 400 italic, 26px at graph scale, Ink Secondary): the titles of category regions drawn on the map page. Graph node labels are Cardo 15px (family lemmas 21px bold vermilion).

**Badge Face:** 'Synesis Selo', a self-hosted 2KB subset of Archivo 800 at 125% width (SIL OFL) holding only the badge's letters. It sets "SYNESIS" in the badge (0.98rem) and nothing else; "Made with" above it is Fira Sans 500 0.7rem.

### Named Rules
**The Equal Standing Rule.** Greek is set in Cardo at the same size and in the same ink as the Portuguese beside it. Never smaller, never grey, never uppercased (accented Greek uppercase drops its accents). Transliteration may be grey; Greek may not.

**The Two Voices Rule.** If it is read, it is Cardo; if it is operated, counted or labelled, it is Fira Sans. Screen headings of tool screens stay sans; the Panorama thesis, lemma heads, scene captions and map region titles are the serif exceptions because they are text. The badge face belongs to the brand, not to either voice.

## Layout

A two-column shell: a sticky lapis rail of 15.5rem on the left, and a main column padded clamp(1.2rem, 3.5vw, 3.2rem) inline, content capped at 76rem. The Panorama opens with a 1.7fr / 1fr split: thesis and caveat on the left, a ruled list of figures on the right. Tool screens use a list–detail split (a 13–17rem sticky index with a hairline right edge, then the detail). Free blocks flow in auto-fit columns of at least 22rem with a 2.5rem gap.

The gloss is the core grid: text (two equal columns, Portuguese and Greek, 1.2rem gap) and a 13–17rem margin separated by a 1.6rem gap and a hairline.

The Map screen is the graph on a Leaf canvas beside a 20rem side panel, 1.2rem gap. Its default view is the illustrated route. Each scene composes only its active lemmas: the family in a centre row (2×2 when narrow), the other lemmas grouped by reading category above and below in a fixed order (family, divine names, seeing and hearing, word and teaching, people, other thinking / interior seats, consequences, closing, qualities, conduct, things), in cells of 116 × 112 graph units (168 for family blocks). Scale is fixed (1 on desktop, 0.85 at 860px and below) and the frame grows to the content, so nothing is cut and the page scrolls over it; pan and zoom are off. The last scene is the whole fixed category page seen at once. The free network ("Rede livre") is the secondary mode and keeps the force layout with pan and zoom. The same composer draws the lemma and configuration graphs.

Responsive behaviour: at 1100px the margin drops under the text with a dotted top rule, and the map side panel stacks above the graph so the scene caption comes first; the numbered scene list hides there and prev/next remain. At 860px the rail becomes a sticky top bar with a "Seções" menu button, the bilingual columns stack (Portuguese first, Greek directly under at the same size), list–detail stacks with a fading, height-capped index, and the Panorama reorders to thesis, featured question, figures, then charts. Rhythm is rem-based and loose: about 0.8rem between paragraphs, 1.6–2.2rem between screen sections.

## Elevation & Depth

The page is flat. Depth is carried by rules and by paper-on-paper: Leaf surfaces on Cold Paper, 1px hairlines between glosses and rows, a 1px Ink rule to open a major block, and dotted rules for secondary separations (gloss to gloss, margin under text on narrow screens). The only shadow inside the Glossa world is the floating tooltip, because it genuinely sits above the page. The brand badge carries its own hover shadow as part of the brand exception.

### Shadow Vocabulary
- **Tooltip lift** (`box-shadow: 0 6px 18px rgba(26, 23, 18, .18)`): the floating hint box only.
- **Badge hover** (`box-shadow: 0 4px 12px rgba(0, 0, 0, .25)` with a 1px upward lift, 0.25s out-expo): the "Made with Synesis" badge on hover only; never reused.

### Named Rules
**The Ruled Page Rule.** Separate with a hairline, never with a card. A 1px Ink rule announces a major block; a 1px Rule hairline divides siblings; a dotted rule divides items within one gloss margin.

## Shapes

Near-square. Controls (buttons, chips, inputs, index items, tooltip, brand badge) use 3px; tags and swatches 2px; the rubric gloss marker is a 7px square with 1px corners. Disclosure chevrons are drawn with two 1.5px borders rotated, not glyphs.

On the map, ordinary lemmas are paper round-rectangle medallions (corner 9 at graph scale, Leaf fill, 1.2 hairline in Ink Tertiary); the legend repeats them in miniature (28px, Leaf, 1px Rule border, 4px corners). Ellipses belong to the family alone: the four σύνεσις lemmas are vermilion double-ring ellipses, and the legend swatch for them is a circle. A shape therefore reads as a role: medallion for a lemma, double ring for the family.

Line drawings share one hand: 48 × 48 viewBox, no fill, stroke Ink (`tinta`) at 2.2, round caps and joins, small solid dots in Ink where an eye or centre needs weight. The lamp's flame is the only coloured stroke.

## Components

### Buttons
Quiet and solid, lapis on paper.
- **Shape:** near-square (3px).
- **Primary:** Lapis fill, white text, Fira Sans 500 0.85rem, padding 0.55rem 1rem, 1px Lapis border.
- **Hover / Focus:** fill shifts to Lapis Light over 0.2s on the out-expo curve; focus is a 2px vermilion outline, 2px offset.
- **Secondary:** transparent with Lapis text and border; hover fills with `seq-1`.

### Chips
- **Style:** Leaf fill, Ink Secondary text, 1px Rule border, 3px corners, padding 0.3rem 0.65rem.
- **State:** hover turns the border Lapis Light and text Lapis; pressed or current is a solid Lapis fill with white text.

### Tags (selos)
- **Style:** transparent, 1px border in the polarity colour, text in the polarity's deeper ink, Fira Sans 500 0.72rem, 2px corners. "Ordenada" uses a dashed neutral border. Constructed paths use a dashed vermilion border; AI-generated content a dashed Ink Tertiary border.

### Inputs / Fields
- **Style:** Leaf fill, 1px Rule border, 3px corners, Fira Sans 0.9rem, label above in 0.78rem Ink Tertiary.
- **Focus:** the global 2px vermilion outline; hover darkens the border to Ink Tertiary.

### Navigation
- **Rail:** Lapis background, the Greek mark σύνεσις in Cardo 1.9rem white, a subtitle in Rail Ink Muted, then three uppercase group labels with plain links (0.92rem, padding 0.38rem 1.25rem). Hover fills Lapis Mid; the current page is a Leaf fill with Lapis 600 text, so it reads as a page tab cut out of the rail.
- **Mobile:** the rail becomes a sticky top bar; the mark shrinks to 1.45rem, the subtitle hides, and a bordered "Seções" button with an inline SVG menu icon opens the list.
- **Rail foot:** the "Made with Synesis" badge sits at the foot of the rail, under the status note. On mobile it appears only inside the open menu.

### Made with Synesis badge (brand exception)
The one element that speaks for the Synesis language rather than for this panel, so it keeps the brand's colours instead of the Glossa palette.
- **Shape:** inline-flex lockup, 3px corners, padding 0.5rem 0.75rem 0.5rem 0.55rem, 0.6rem gap, aligned to the start of the rail.
- **Colour:** Synesis Signal Red ground, Synesis Mark Black mark and lettering.
- **Mark:** an inline SVG (1.55rem) using the avatar's geometry: two black bracket halves facing each other around a Cold Paper square.
- **Lettering:** "Made with" in Fira Sans 500 0.7rem over "SYNESIS" in the badge face at 0.98rem.
- **Hover / Focus:** lifts 1px and gains the soft badge shadow over 0.25s on the out-expo curve; the focus outline turns white so it reads on lapis. Under reduced motion the transition is removed and the lift is instant.
- **Placement:** rail foot only; links out to synesis-lang.org.

### Index (list–detail)
Full-width rows in Fira Sans 0.9rem with a right-aligned count; hover fills Rule Faint; current is a Lapis fill with white text (Greek inside turns white too).

### Glosa (signature)
The page unit. A hairline-topped row: Portuguese and Greek side by side in Cardo 1.125rem, and to the right a margin column separated by a hairline. Each margin entry carries a 7px vermilion square at the hairline, the relation as a chain (lemma, italic relation verb, lemma), its tags, and collapsible detail. Hovering or focusing an entry lays the Gloss Highlight wash over its excerpt in the text (0.25s). Family occurrences inside the text are bold vermilion with no background. In grouped contexts the entries flow as a grid of margin notes, each with its own hairline and marker. On the passage page the whole recorte is the page's single text: a grouped select with previous/next chips sits above; the Portuguese|Greek text is a sticky left column; the right column (`aside.passagem-margem`, 17–21rem, hairline on its left) holds each occurrence's header and its glosses stacked as margin entries, never repeating the excerpt. At 860px the margin drops below and the text stays sticky under the top bar (max 42vh).

### Figures list (medidas)
A two-column definition list under a 1px Ink rule: right-aligned Fira Sans 600 1.35rem figure in Lapis, label beside it in Ink Secondary. This is how counts appear; there are no stat tiles.

### Matrix
A table with 1px faint row rules; each cell is a full-bleed button filled from the lapis ramp with a 1px inset paper seam, a vermilion inner outline on hover or press, and hatched fill for empty columns.

### Map nodes (node illustration)
Each lemma is drawn, not dotted. Its drawing comes from its reading category (the template field `categoria`, twelve values: the family plus eleven drawn categories), and a lemma may override it with its own drawing (`icone`, for instance the ear for "to hear" inside the eye's category). The set has eleven category drawings and seven lemma-specific drawings, plus two versions of the family emblem. The open book with rays represents wisdom and the descending dove represents spiritual as visual aids within the qualities category.
- **Lemma node:** the paper medallion (Shapes) with its drawing centred at 70% of the node, the Greek lemma and a short gloss under it in Cardo on a translucent Leaf label ground. Size grows gently with degree (40–52 units).
- **Family node:** a Rubric Wash ellipse with a 6-unit double vermilion ring and a drawn vermilion Σ (struck through in ink for ἀσύνετος), the lemma in bold vermilion Cardo 21px. Larger than any lemma node.
- **Focused node:** a 4-unit Lapis border.
- **Edges:** polarity colour and dash as in the Validated Data Rule; symmetric relations have no arrowhead. On composed frames an edge never crosses a lemma it does not connect: it is routed around other nodes and rounded at the bends, parallel edges are offset apart, and each label (Fira Sans 11px, horizontal) sits on a free stretch of its own path. Labels show when the scene has 40 or fewer relations (24 on lemma graphs).
- **Legend:** the polarity strokes and the family swatch, a line break, then each drawn category as its miniature medallion with its name; the full category description is the hint.

**The Reading Aid Rule.** Categories and their drawings are reading aids chosen to guide the eye. They are never analytic concepts: they do not change relations, definitions or counts, and the interface says so in the Map lead and in the final scene. A lemma's side summary may name its "Categoria de leitura"; nothing else may treat a category as a finding.

### Illustrated route (percurso ilustrado)
The Map's default view, read in nine scenes. Each of the first eight shows one relation type: only its lemmas and the four family emblems are on the page; the ninth shows the whole category page. Changing scene fades the frame in (450ms, ease-out; none under reduced motion).
- **Caption panel** (side panel): Scene Title, caption text in Reading 1.125rem, one link onward to the evidence, then a Secondary "Anterior", a Primary "Próxima cena" (disabled at the ends, 0.4 opacity) and the position "N / 9".
- **Scene list:** a numbered list under a hairline, each row Fira Sans 0.86rem Ink Secondary on a faint row rule, numbers in tabular Ink Tertiary; hover Lapis on Rule Faint; the current scene is Lapis 600 with its number in vermilion.
- **Routes:** each scene has its own address (`#/mapa/cena-N`), so a scene can be linked and the back button works.
- **Tapping a node** shows the lemma summary under the scene list without leaving the scene.

## Do's and Don'ts

### Do:
- **Do** put the text in the centre and the grammar in a margin column (13–17rem) keyed by the 7px vermilion square.
- **Do** set Greek in Cardo at the same size and ink as the adjacent Portuguese.
- **Do** keep vermilion (#c23b22) for the four family lemmas, the gloss marker, occurrence marks, constructed paths and focus.
- **Do** separate blocks with 1px hairlines (`filete`) and open major blocks with a 1px Ink rule.
- **Do** encode "ordenada" with the neutral plus a hatch, dot or dash, and use the deeper polarity inks for text in tags.
- **Do** render magnitudes with the lapis ramp `seq-1` to `seq-6`.
- **Do** draw new map icons on a 48 viewBox with a 2.2 Ink stroke, round caps and joins, no fill, and place them at 70% inside the paper medallion.
- **Do** derive a lemma's drawing from its `categoria` in the template, with `icone` only as a per-lemma override; name categories as reading aids wherever they surface.
- **Do** keep the "Made with Synesis" badge at the rail foot in its own brand colours, and inside the open menu only on mobile.

### Don't:
- **Don't** build cards, KPI tiles or boxed panels; figures are a ruled list.
- **Don't** add card shadows; the tooltip is the only lifted element of the panel (the brand badge's hover lift belongs to the brand exception).
- **Don't** make Greek smaller, grey, italic-as-secondary or uppercase.
- **Don't** use parchment or warm cream grounds; the page is cold white (`papel`).
- **Don't** use vermilion for headings, buttons, numbers or decoration (the lamp's flame is the single drawn exception).
- **Don't** introduce new data hues outside the validated polarity set and the lapis ramp.
- **Don't** put small uppercase labels above content headings; uppercase tracking belongs to the rail group labels only.
- **Don't** add a dark mode; the system is light only.
- **Don't** use the brand red (#ef3b24) anywhere but the badge, and never in place of the rubric vermilion (#c23b22).
- **Don't** present a reading category as an analytic result: no counts, filters or findings by category.
- **Don't** give ordinary lemmas the ellipse or the double ring; those mark the family alone.
