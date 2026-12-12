# Synesis case studies

**Example projects in the Synesis language: templates, annotations, ontologies and their outputs.**

[Synesis](https://synesis-lang.org) is an open declarative language for knowledge produced by
people or by AI: you declare your project's rules, and the compiler checks every representation
against them and produces traceable structures for analysis, graphs and AI applications.

Each folder is a complete project you can open, compile and change. Together they show the same
language carrying different methods: the method lives in each project's template (`.synt`), not in
the language. Every project below compiles with `synesis` 0.17.0.

| Project | Domain | What it shows | Size |
|---|---|---|---|
| [Basic](Basic/) | Starter | The smallest complete project: one source, one item, an ontology, graph and JSON outputs | 1 source, 1 item |
| [Causation Coding (oratory)](Education/Causation_Coding_Oratoria/) | Education | A didactic replication of Saldaña's (2013) causation coding example: causal attributions in open answers, with a notebook | 8 sources, 16 items |
| [Social Acceptance](Sociology/Social_Acceptance/) | Sociology, energy transition | A systematic literature review of social-acceptance factors, coded with Grounded Theory | 452 sources, 1,505 items |
| [Socioenvironmental diagnosis](Sociology/Socioenvironmental/DSAP_Vila_dos_Coqueiros/) | Sociology | A participatory socioenvironmental diagnosis | 3 sources, 6 items |
| [IRaMuTeQ AIDS corpus](Sociology/iramuteq_aids_corpus/) | Sociology, lexical analysis | Answers of 312 secondary-school students to "What do you think about AIDS?", alongside a descending hierarchical classification | 5 sources, 5 items |
| [Biblical epistemology](Theology/Biblical_Epistemology/) | Theology, exegesis | The occurrences of σύνεσις, συνίημι and συνετός in the New Testament | 1 source, 19 items |
| [Nave's Topical Concordance](Theology/Nave_Topical_Concordance/) | Theology, topical index | A classic topical index as a Synesis knowledge base | 82,826 items |
| [Thompson Chain Reference](Theology/Thompson_Chain_Reference/) | Theology, chain references | A chain-reference system as linked concepts | 15,757 items |

`Tests/` holds small projects that exercise one rule of the language each (links between
bibliography and ontology, chains, bundles, field scopes, template and project structure); they
include projects that are meant to fail.

## Try one

```bash
pip install synesis
cd Basic
synesis compile project.synp --json out.json --xls out.xlsx
```

Open the folder in VS Code with [Synesis Explorer](https://github.com/synesis-lang/synesis-vscode)
to browse references, codes and relations, or ask the
[assistant](https://github.com/synesis-lang/synesis-skill) to explain a project.

Several projects keep their text in Portuguese, the language of the research they come from.

## Synesis ecosystem

| Module | Role | Repository |
|---|---|---|
| Compiler | Validates a project against its template and exports the knowledge | [synesis](https://github.com/synesis-lang/synesis) |
| Coder | Method-guided AI extraction; agents drive it over MCP | [synesis-coder](https://github.com/synesis-lang/synesis-coder) |
| Skill | The assistant: teaches the language and runs a project with you, in Claude or OpenCode | [synesis-skill](https://github.com/synesis-lang/synesis-skill) |
| Graph | Materializes the knowledge in graph databases for queries, metrics and AI agents | [synesis-graph](https://github.com/synesis-lang/synesis-graph) |
| Explorer | VS Code extension: editing, validation, conceptual navigation, relation views | [synesis-vscode](https://github.com/synesis-lang/synesis-vscode) |
| LSP | Language server: the compiler's diagnostics in any editor | [synesis-lsp](https://github.com/synesis-lang/synesis-lsp) |
| Help | Offline language reference for people and agents | [synesis-help](https://github.com/synesis-lang/synesis-help) |
| Zotero | Sources, highlights and notes enter the project | [zotero-synesis-export](https://github.com/synesis-lang/zotero-synesis-export) |

Website: [synesis-lang.org](https://synesis-lang.org) · Documentation:
[English](https://synesis-lang.org/en/) · [Português](https://synesis-lang.org/pt/)
