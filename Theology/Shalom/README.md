# shalom_at: a raiz שׁלם no Antigo Testamento

Estudo exegético exaustivo de שָׁלוֹם (*shalom*) e das palavras da mesma raiz na Bíblia Hebraica, com o método do
[`synesis_nt`](../Synesis/README.md): cada ocorrência é ligada, por relações gramaticais, às palavras que o próprio
texto põe junto dela. O objetivo é mostrar em que contextos a palavra aparece. Não é medir se ela é mais variada que
outras, nem encaixá-la numa grade de categorias.

## Corpus

A contagem é do texto hebraico (aramaico em Esdras e Daniel), pelo número de Strong de cada palavra no
[MACULA Hebrew](https://github.com/Clear-Bible/macula-hebrew/):

| Palavra | Classe | Strong | Ocorrências |
|---|---|---|---|
| שָׁלוֹם *shalom* | substantivo | H7965 | 237 |
| שָׁלַם *shalam* | verbo | H7999 | 116 |
| שֶׁלֶם *shelem* | oferta pacífica | H8002 | 87 |
| שָׁלֵם *shalem* | adjetivo | H8003 | 28 |
| שְׁלָם *shelam* | aramaico | H8001 | 4 |
| שִׁלּוּם *shillum* | substantivo | H7966 | 3 |
| שְׁלֵם *shelem_ar* | verbo aramaico | H8000 | 3 |
| *shillem*, *shillumah*, *shalmonim* | substantivos | H8005, H8011, H8021 | 1 cada |

São 481 ocorrências em 435 versículos. Nomes próprios (Salomão, Salém, Salum...) ficam de fora. A King James Version é
o texto de leitura; a numeração dos versículos é a dela, e o alinhamento com a hebraica vem do VerseMap do Open Scriptures.

## Refazer em outra máquina

Precisa de Python 3.11+, `synesis` e, para anotar de novo, `synesis-coder` e um servidor compatível com a API da OpenAI
(`modelo.toml`; a chave, se houver, vem de uma variável de ambiente). Na pasta do projeto:

```bash
python ferramentas/fontes.py                 # baixa as fontes fixadas em fontes.toml e confere o SHA-256
python ferramentas/recortes.py gravar        # recortes/*.toml e nos.json
synesis compile shalom_at.synp --strict --json shalom_at.json
python ferramentas/verificar.py              # regras que o compilador não cobre
python ferramentas/exportar_dashboard.py     # web/dados.json, relacoes.csv e relacoes.json
cd web && python -m http.server 8774         # http://localhost:8774
```

Isso reproduz o estudo a partir das anotações versionadas. No Windows, use `python -X utf8`. Para **anotar de novo**, antes do `compile`:

```bash
python ferramentas/anotar.py                 # synesis-coder -> brutas/
python ferramentas/completar.py              # brutas/ + complementos.json -> anotacoes/ (regras mecânicas)
python ferramentas/contextos.py              # cenas.txt -> situacao e contexto
python ferramentas/revisar.py                # revisão automática -> revisao_auto.json
python ferramentas/revisar.py aplicar        # corrige, exclui ou marca, e escreve revisoes.md
python ferramentas/formulas.py               # textos idênticos (Números 7) com anotação idêntica
python ferramentas/ontologia.py              # shalom_at.syno
```

`completar.py` reescreve `anotacoes/`. Depois que a revisão do pesquisador começar, edite `anotacoes/` e não o rode de novo.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `shalom_at.synp`, `.synt`, `.syno` | projeto, template e ontologia Synesis |
| `fontes.toml` | fontes com versão e soma, e a lista das palavras estudadas |
| `recortes/` | um TOML por versículo: KJV, hebraico, transliteração, palavra por palavra, referentes dos pronomes |
| `brutas/` | o que o modelo escreveu, sem retoque |
| `anotacoes/` | as relações, uma por ITEM |
| `cenas.txt` | cena e contextos de cada ocorrência |
| `contextos.toml` | os 25 contextos e a proposta de leitura pelos aspectos de Dooyeweerd |
| `complementos.json` | relações escritas na revisão assistida para 11 ocorrências que o modelo deixou sem nenhuma |
| `revisao_auto.json`, `revisoes.md`, `descartes.json` | o que a revisão automática respondeu, o que mudou e o que saiu, com o motivo |
| `glosas.json` | tradução curta e categoria de desenho de cada lema (corrigível à mão) |
| `configuracoes.toml` | estudos dirigidos |
| `web/` | o painel |

## Decisões de método

- **Nós em lista fechada.** O modelo só pode usar lemas do próprio versículo ou referentes que o MACULA registra.
- **Relações gramaticais.** Onze das quinze são as do `synesis_nt`, o que permite comparar os dois mapas. Quatro são próprias:
  `DESEJA`, `ANUNCIA`, `DIRIGE_SE_A` e `INCIDE_SOBRE` (no lugar de `APREENDE`).
- **Alcance.** "Vai em paz" não diz de que bem se trata. O campo `alcance` registra isso (`aberto`), em vez de escolher uma área.
- **Contextos emergentes.** Primeiro cada cena foi descrita; das descrições saiu a lista. Uma ocorrência pode ter vários.
- **Aspectos de Dooyeweerd no fim, sobre os contextos.** A noção de aspecto qualificador vale para tipos de coisa ou de
  situação, não para versículos, e nem sempre há um só. Cada contexto recebe nenhum, um ou vários, como proposta a confirmar.
- **Exemplos das instruções fora do corpus.**

## Limites

- Nenhuma relação foi revista pelo pesquisador. Anotação e revisão automática são do mesmo modelo (Qwen4); cenas, contextos,
  complementos, parte das glosas e a proposta de aspectos são de revisão assistida por Claude.
- O modelo leu cada versículo com três de cada lado.
- A transliteração é de leitura, não reproduz todos os sinais.

## Direitos

Hebraico, sentidos, sintaxe e referentes: MACULA Hebrew Linguistic Datasets, https://github.com/Clear-Bible/macula-hebrew/, CC BY 4.0.
Alinhamento: Open Scriptures Hebrew Bible, CC BY 4.0. Inglês: King James Version (eBible.org), domínio público.
