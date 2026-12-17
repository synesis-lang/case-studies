# synesis_ar — a família σύνεσις no corpus aristotélico

Estudo exaustivo de σύνεσις (*synesis*), συνίημι (*syniemi*), συνετός (*synetos*)
e ἀσύνετος (*asynetos*) no corpus aristotélico. O projeto espelha o
[synesis_nt](../Synesis/README.md): o mesmo método, os mesmos campos, as mesmas
12 relações gramaticais e as mesmas polaridades. O objetivo é comparar como o
mesmo léxico é definido e relacionado na Bíblia e em Aristóteles.

O projeto é **independente** do synesis_nt. Não há ontologia compartilhada:
cada corpus define os seus lemas só pelo próprio uso, e é nessa diferença que a
comparação se apoia. A comparação fica no dashboard de
[Synesis_Comparado](../Synesis_Comparado/README.md).

## Corpus

São 71 ocorrências em 43 recortes, no corpus inteiro, inclusive nas obras de
autoria discutida ou espúria (marcadas em cada recorte):

| Lema | Ocorrências | De análise única | Decididas em contexto |
|---|---|---|---|
| σύνεσις (*synesis*) | 25 | 23 | 2 |
| συνίημι (*syniemi*) | 28 | 14 | 14 |
| συνετός (*synetos*) | 15 | 15 | 0 |
| ἀσύνετος (*asynetos*) | 3 | 3 | 0 |

**Como as ocorrências foram achadas.** Cada palavra do leitor de Boyer traz a
forma em beta code, e o servidor de dados do leitor traz a análise morfológica
(Morpheus) de cada forma. É ocorrência a palavra que tem alguma análise
apontando para um dos quatro lemas. As contagens de análise única batem, obra a
obra, com as páginas de lema do site (`/lemma/synesis/` etc.), que é a
conferência de `corpus.py ocorrencias`.

**Formas ambíguas.** 36 formas (quase todas συνιέναι e συνεῖναι) podem vir da
família ou de σύνειμι ("estar com", "ir junto"). O site não as conta. Cada uma
foi lida em contexto: 16 ficaram na família, 20 saíram (contrair-se, reunir-se,
conviver). A lista, com o indício de cada decisão, está em `DECISOES`
(`ferramentas/corpus.py`) e em `revisoes.md`.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `synesis_ar.synp` | Projeto |
| `synesis_ar.synt` | Template: campos, relações e instruções ao synesis-coder |
| `synesis_ar.syno` | Ontologia: um bloco por lema grego |
| `recortes/*.toml` | Um arquivo por recorte (não versionado, ver Direitos) |
| `anotacoes/*.syn` | Anotações geradas pelo synesis-coder e revisadas |
| `ferramentas/corpus.py` | Baixa os dados do leitor (com cache), acha e confere as ocorrências |
| `ferramentas/textos.py` | Frases gregas e inglês alinhado pelas âncoras de Bekker |
| `ferramentas/recortes.py` | Cria e atualiza os recortes |
| `ferramentas/verificar.py` | Verifica as regras que o compilador não cobre |
| `ferramentas/revisar.py` | Aplica as correções manuais e completa trechos sem a ocorrência |
| `ferramentas/referencias.py` | Acrescenta às definições as passagens em que cada lema aparece |
| `revisoes.md` | Registro das decisões e correções, com o motivo de cada uma |

## Diferenças em relação ao synesis_nt

O método é o mesmo; mudam a fonte e o sistema de referência.

| synesis_nt | synesis_ar | Motivo |
|---|---|---|
| `verso` | `bekker` (+ `obra` no recorte) | sistema de citação |
| `termo_pt`, `trecho_pt` | `termo_en`, `trecho_en` | língua de leitura: a tradução inglesa padrão do leitor, livro a livro |
| recorte = versículos contíguos; contexto ±3 versículos | recorte = frase grega da ocorrência (frases contíguas com ocorrência juntas); contexto ±2 frases | não há versículo; a frase é a unidade equivalente |
| grego do TR, sem acentos | grego da edição crítica de cada obra, com acentos | fonte |
| ontologia: `strong`, `glosa_pt` | `glosa_en` | o verificador confere os nós pela morfologia, sem número de Strong |
| definições sem vocabulário de fora da Bíblia | definições sem léxicos, Bíblia, teologia ou comentadores | a mesma regra, no outro sentido |

As definições continuam **em português**, para que a comparação lado a lado
seja possível.

**Definições aristotélicas e as 12 relações.** O texto de Aristóteles define e
distingue ("a σύνεσις não é a φρόνησις; esta ordena, aquela só julga"). O
template orienta: identidade negada em contraste explícito → OPOE_SE_A; mesmo
domínio ou equiparação → ASSOCIA_SE_A; predicado adjetivo → QUALIFICA; domínio
introduzido por περί → APREENDE. É uma extensão do uso dessas relações em
relação ao NT e deve ser levada em conta ao comparar as proporções de
OPOE_SE_A e ASSOCIA_SE_A.

## Fluxo de trabalho

Comandos executados na pasta do projeto.

1. **Corpus e recortes.**

   ```bash
   python ferramentas/corpus.py baixar          # uma vez; tudo fica em .cache_textos/
   python ferramentas/corpus.py ocorrencias     # lista e confere com o site
   python ferramentas/recortes.py inicializar   # cria os recortes que faltam
   python ferramentas/recortes.py atualizar     # regenera os textos a partir de [recorte]
   ```

   O pesquisador edita só a seção `[recorte]`: `inicio` e `fim` (linhas de
   Bekker), `pular` (quando duas frases começam na mesma linha), `contexto`,
   `deslocar_en` (quando as âncoras interpoladas do site erram a passagem
   inglesa; usado em APr 46a37 e Meta 1062a31) e `observacao`, que chega ao
   modelo.

2. **Anotação**, com o mesmo modelo do synesis_nt (DeepSeek V4 Pro via
   OpenRouter, sem raciocínio). O `.env` do projeto não tem chave; ela vem do
   `.env` de padrões indicado por `SYNESIS_CODER_ENV_FILE`:

   ```bash
   export SYNESIS_CODER_ENV_FILE=D:/GitHub/synesis-coder/.env
   synesis-coder dataset --project synesis_ar.synp --output-dir anotacoes/ --language pt-BR --concurrent 4
   ```

3. **Verificação e revisão.**

   ```bash
   synesis compile synesis_ar.synp --json synesis_ar.json
   python ferramentas/verificar.py synesis_ar.json
   python ferramentas/revisar.py                 # correções registradas em revisoes.md
   ```

   `verificar.py` confere as regras do synesis_nt: toda ocorrência tem ITEM;
   todo ITEM corresponde a uma ocorrência e copia o lema; uma cadeia por ITEM,
   passando pelo lema; nenhum pronome ou quantificador é nó; trechos são cópia
   literal e o grego contém a forma; todo nó é o lema de uma palavra do recorte
   (pela análise morfológica) ou vem marcado `[implícito]`.

4. **Ontologia** dos lemas que aparecem nas cadeias:

   ```bash
   synesis-coder ontology --project synesis_ar.synp --output synesis_ar.syno --update --backup --language pt-BR
   synesis compile synesis_ar.synp --json synesis_ar.json
   python ferramentas/referencias.py synesis_ar.json
   ```

## Limitações conhecidas

- **Alinhamento do inglês.** A tradução não está alinhada linha a linha com o
  grego. O recorte em inglês é obtido pelas âncoras de Bekker do site (a cada
  cinco linhas, várias interpoladas) e ajustado a frases inteiras; às vezes
  traz uma frase a mais. Dois recortes precisaram de `deslocar_en`.
- **Lemas do Morpheus e lemas do NT.** O nó é o lema na forma de dicionário.
  Onde o Morpheus diverge do uso do synesis_nt, o verificador aceita a
  equivalência (νόος → `nous`, εἶδον → `horao`).
- **Polaridade por ocorrência**, como no synesis_nt.
- **Uma relação acrescentada à mão** (EN 1143a2), registrada em `revisoes.md`.

## Direitos

- **Grego:** edições críticas indicadas em cada recorte (Bywater, Ross, Bekker…),
  como servidas pelo leitor de John H. Boyer. Morfologia: Morpheus (Diogenes).
- **Inglês:** traduções indicadas em cada recorte (Rackham, Ross, Smith,
  Jowett…). Algumas podem estar protegidas em algumas jurisdições. São citadas
  em poucas passagens, para estudo, com atribuição — a mesma estratégia do
  synesis_nt. Como no synesis_nt, `recortes/`, o cache e os JSON compilados
  ficam fora do repositório público.
