# pipeline_staged: teste do *Estudo_Pipeline_por_Tipo_de_Campo*

Protótipo de teste da proposta de
`synesis-planning/synesis-coder/Estudo_Pipeline_por_Tipo_de_Campo.md` (Rev. 2),
sobre o Social Acceptance v2.9. O protótipo **só lê** o template, o projeto e o
código do `synesis-coder`, e grava tudo em `saida/`.

## Configurações (§8.3 do estudo)

| config | o que roda |
|---|---|
| A | a campanha Sonnet 5.5 já gravada em `annotations/` (só leitura) |
| A0 | chamada única com o prompt e o schema **reais** do coder (`build_abstract_values_prompt` + `build_abstract_schema`) |
| A1 | A0 + roteiro explícito na mesma chamada, derivado das etapas do plano |
| B | sete etapas do `plano_sa29.json`, todas com o LLM |
| C | B + decisor (Clef) em `zone` e `sign`; as outras chamadas são as **mesmas** de B na mesma rodada (cache) |

Etapas de B e C:

| etapa | faz | recebe |
|---|---|---|
| S0 | SOURCE | — |
| S1 | seleção por número de frase (o Python recorta a citação do texto original) | — |
| S2 | zone | resultado da S1 |
| S3 | termos com evidência, ou nenhum | resultado da S1 |
| S4 | relações, com o qualificador de cada bundle, ou nenhuma | resultados da S1 e da S3 |
| S5 | status e sign | resultado da S4 |
| S6 | condition, note e observation, com `keep=false` para descartar a chain sem nota | resultados da S0, S2, S4 e S5 |

Cada etapa recebe o texto **original** das regras dos campos listados no plano,
montado por `_field_instruction` do coder. Entre as etapas, o Python confere:

- ids de frase válidos, consecutivos e no máximo três;
- a evidência dos termos dentro do excerto;
- os conceitos da S4 entre os termos da S3;
- a cobertura de todas as ocorrências. Se faltar alguma, a etapa é repetida
  uma vez com feedback específico.

A montagem usa o `block_assembler` do coder, e a compilação usa o `synesis.load`
com o mesmo critério de erro estrutural do `validator`.

## Diferenças em relação à campanha A, iguais em A0/A1/B/C

- **Sem lista `EXISTING PROJECT CONCEPTS`.** As anotações atuais já contêm os
  conceitos das próprias refs sorteadas, e a decisão de 2026-10-12 sobre a
  etapa axial põe essa lista em dúvida.
- **Sem o laço de correção do coder:** o teste mede o que a geração produz.
- **Conceitos de A em outra forma:** os nomes de A passaram por etapas
  posteriores do projeto, então triplas e pares contra A são uma referência
  fraca.

## Uso

```bash
python rodar.py --amostra      # sorteia 10 refs (semente fixa) → saida/amostra.json
python rodar.py --plano        # valida o plano, grava os prompts de cada etapa em saida/plano/ (sem custo)
python rodar.py --configs A0 B --rodadas 1 --refs 2      # teste curto
python rodar.py                # A0, A1, B, C × 3 rodadas (orçamento padrão US$ 3)
python analisar.py             # saida/relatorio.md, metricas.json, revisao_relacoes.csv
```

- **Modelos:** `deepseek/deepseek-v4-flash` (sem raciocínio, temperatura 0, que
  é o padrão de geração do coder) e `cloudflare/clef-flash` pelo OpenRouter.
- **Chave:** `OPENROUTER_API_KEY` ou a do bloco OpenRouter do `.env` do coder.
  Ela não é impressa.
- **Cache:** o cache em disco (`saida/cache/`) torna as reexecuções gratuitas.

## Amostra

São 10 refs sorteadas com a semente 20261013, entre as 452 que têm abstract e
SOURCE na campanha. Uma ref foi excluída porque o seu abstract contém um exemplo
citado no template.

## O que a Fase 1 mede, e o que não mede

**Mede:**
- custo, chamadas, tokens e latência;
- compilação;
- citação literal e citação de frase inteira;
- estabilidade entre as três rodadas;
- regras verificáveis: `sign` × tipo de relação, `condition` que repete o
  SOURCE, moderador replicado e CONTESTED-BY/SUPPORTED-BY para revisar;
- concordância do decisor com o LLM por faixa de probabilidade.

**Não mede** precisão, cobertura nem acerto de direção, status e sign. Isso
depende do gabarito humano do §8, e `revisao_relacoes.csv` serve à inspeção,
não como gabarito.
