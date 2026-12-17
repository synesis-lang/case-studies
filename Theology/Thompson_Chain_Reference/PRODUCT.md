# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Theologians, biblical scholars and research institutions, in Brazil and abroad, who arrive from a portfolio page or a shared link to judge what the Synesis language can do with a whole reference work. Also readers who know the printed chain-reference Bible and want to follow its chains. Most are not used to graphs or computational methods.

## Product Purpose

An English dashboard of the chain topics of Frank C. Thompson's *New Chain-Reference Bible* (1934, public domain text): 1,704 chains, 27,434 references across the 66 books, in the order Thompson printed them, with his parts, sections, headings and SEE cross-references. Success is a reader who walks a chain from verse to verse, sees which themes Thompson connected, asks where a theme is dense or absent in Scripture, and can tell at every point what is Thompson's and what this project added.

## Positioning

Not a digital copy of the printed Bible and not a search box over topics. It recovers the structure the flat topic lists lose: the order of the chain, the side of a paired theme on which a verse stands, the heading that says why the verse is there, and the network of 2,292 SEE links drawn by Thompson himself. It is topical theology: an ordered inventory of passages by theme. Its companion, Synesis NT, does the opposite, one word family in depth.

## Operating Context

- Data: CrossWire TCR module → `tools/build.py` → Synesis project (`thompson_bible.synp`) → `synesis compile` → `tools/export.py` → static files in `web/`.
- Verse text: King James Version (eBible.org, 1769 standardized text, public domain outside the UK), joined by reference.
- Static site on the Hostinger VPS (nginx behind Traefik), `noindex`.

## Capabilities and Constraints

- Views: Overview, Questions, Walk a chain, Themes and their SEE network (illustrated), Paired themes, Crossroad verses, Books × themes, Paths between themes, Map of the loci, Method.
- Language: English only.
- Scale: 1,704 chains cannot be drawn at once; a graph shows one theme and its neighbours, or a guided scene.
- `category` and `locus` are reading layers added by this project, marked as such wherever they appear.
- A path between themes separates links printed by Thompson from links that only come from a shared verse.
- Name: the dashboard is "Chain Topics, after F. C. Thompson (1934)". "Thompson Chain-Reference" is a trademark of B. B. Kirkbride; do not use it as the product name nor imply any affiliation.
- 89 SEE notes point to tables or titles the module does not carry, or name no target, and stay unresolved.

## Brand Commitments

"Made with Synesis" badge at the foot of the navigation, same as Synesis NT. Author: Christian De Britto. Its visual identity must be distinct from Synesis NT (the Glossa world: lapis rail, vermilion rubric, Cardo).

## Evidence on Hand

27,434 references, all validated against the KJV; 1,728 topics (24 are pointers without references); 2,292 SEE links between topics; 156 topics with lettered parts. Classification by category and locus was proposed with AI assistance and is not yet confirmed by the researcher. No endorsements, partners or users exist; do not imply any.

## Product Principles

1. The chain is walked, not listed: order and next step are always at hand.
2. Thompson's hand and ours never look the same.
3. Every count opens to its verses, and every verse to its text.
4. Show what the work privileges and what it leaves out, with the numbers.
5. A large work is entered by one theme at a time.
