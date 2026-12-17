# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Theologians, biblical scholars and research institutions, in Brazil and abroad, who open the panel from a shared link to judge whether the Synesis method is a serious scientific contribution to biblical studies. The panel is the proof of concept: they read it to see what questions the method lets them ask, and whether every answer can be traced back to the Greek text. Some are unfamiliar with graphs or computational methods.

## Product Purpose

An exegetical map of the σύνεσις word family (σύνεσις, συνίημι, συνετός, ἀσύνετος) in the New Testament: all 42 occurrences in 37 passages, each word the grammar links to them, and the passage that grounds each link. Success is a reader who formulates a question about how Scripture relates understanding to other realities, finds the answer, and can check every step of it in the Greek and Portuguese text.

## Positioning

Not a lexical concordance or a word-frequency tool. Every relation is grammatical, carries a verifiable Greek marker, is copied from the text, and is traceable to the passage; the nodes are Greek lemmas of the text itself, defined only by their use in the corpus, never by lexicons or systematic theology. The panel shows the structure of relations (who grants understanding, what blocks it, where it resides, what it produces), not just where words occur. The map is an analytical representation produced by declared method decisions, not the structure of Scripture itself.

## Operating Context

- Annotation: synesis-coder (DeepSeek V4 Pro) under a template with written guidelines, checked by program (`ferramentas/verificar.py`), then manually corrected in five documented rounds (`revisoes.md`).
- Data flow: `synesis compile` → `ferramentas/exportar_dashboard.py` → `web/dados.json`; static site on the Hostinger VPS (nginx behind Traefik), `noindex`.
- Readers arrive by link; the panel must stand alone without explanation from the researcher.

## Capabilities and Constraints

- Tabs: Panorama, Perguntas (research questions with computed answers), Proposições, Configurações (researcher-declared patterns, marked as hypotheses), Matriz (relation × literary corpus), Mapa with Caminhos, Perfil do entendimento, Lemas, Passagens, Método (protocol, downloads, contest link).
- Language: Portuguese only for now. An English version is an open future decision.
- Reading text: Almeida Original (Portuguese) and Textus Receptus (Greek, unaccented, CrossWire TR 3.2). The Greek has the same visual standing as the Portuguese: it is the anchor of the method, never a footnote.
- Rights: Almeida is published in full only in the panel (researcher's decision of 2026-10-16, citation for study); downloads exclude it. TR is CC BY-NC-SA 4.0.
- Static site, vanilla JS, cytoscape for graphs.

## Brand Commitments

Project name Synesis; the Greek σύνεσις may serve as mark. Author: Christian De Britto.

## Evidence on Hand

145 annotated relations (148 distinct per occurrence), 80 lemmas, 42 occurrences, 37 passages, 4 proposed configurations, revision log with every correction and its reason. Ontology definitions were written by AI from the relations and partly corrected; the researcher has not yet reviewed them. No external endorsements, partnerships or users exist; do not imply any.

## Product Principles

1. Every claim on screen opens to its evidence: the passage, the Greek, the grammatical marker.
2. Show the questions the method makes possible, not only the data it holds.
3. Distinguish what the text says from what the reading constructs (implicit nodes, second-order relations, configurations, paths across passages).
4. State the method's limits next to its results: AI annotation, revision status, small counts.
5. Greek and Portuguese are equals on the page.
