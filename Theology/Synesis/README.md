# synesis_nt — a família σύνεσις no Novo Testamento

Estudo exegético exaustivo de σύνεσις (*synesis*), συνίημι (*syniemi*), συνετός
(*synetos*) e ἀσύνετος (*asynetos*) no Novo Testamento. O objetivo é um mapa de
como a Escritura relaciona o entendimento a outras realidades, construído só a
partir do texto, para servir depois de grade de leitura de Platão e Aristóteles
— da Bíblia para a filosofia, nunca o contrário.

## Corpus

São 42 ocorrências em 40 versículos, levantadas pelos números de Strong do
Textus Receptus:

| Lema | Strong | Ocorrências |
|---|---|---|
| συνίημι (*syniemi*) | G4920 | 26 |
| σύνεσις (*synesis*) | G4907 | 7 |
| ἀσύνετος (*asynetos*) | G801 | 5 |
| συνετός (*synetos*) | G4908 | 4 |

Versículos contíguos formam um só recorte (Mt 13.13-15 e At 28.26-27), o que dá
37 recortes.

O português da Almeida Original é a referência de leitura e o grego é a âncora.
A âncora é necessária porque a tradução não é unívoca nos dois sentidos:

- A família synesis aparece em português como "entendimento", "inteligência",
  "entendidos", "prudente" (At 13.7), "néscio" (Rm 1.21) e "ignorante"
  (Rm 10.19).
- "Entender" na Almeida também traduz γινώσκω (Mc 8.17; Lc 18.34) e νοέω
  (Mc 7.18), que não são da família.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `synesis_nt.synp` | Projeto |
| `synesis_nt.synt` | Template: campos, relações e instruções ao synesis-coder |
| `synesis_nt.syno` | Ontologia: um bloco por lema grego |
| `recortes/*.toml` | Um arquivo por recorte (não versionado, ver Direitos) |
| `anotacoes/*.syn` | Anotações geradas pelo synesis-coder |
| `ferramentas/recortes.py` | Cria e atualiza os recortes a partir do servidor de textos |
| `ferramentas/verificar.py` | Verifica as regras que o compilador não cobre |
| `ferramentas/trechos.py` | Preenche `trecho_pt`/`trecho_gr` em ITEMs anotados antes desses campos existirem, sem refazer a anotação |
| `ferramentas/referencias.py` | Acrescenta às definições da ontologia os versículos em que cada lema aparece |
| `revisoes.md` | Registro das correções manuais, com o motivo de cada uma |
| `ferramentas/revisao5.py` | Quinta revisão (2026-12-13): aplicação estrita das regras do template, registrada em `revisoes.md` |
| `ferramentas/categorias.py` | Escreve na ontologia `categoria` e `icone`: camada de apresentação do mapa (12 categorias de leitura), proposta em 2026-12-13, a confirmar |
| `web/icones/` | Desenhos dos nós (um por categoria, mais `ouvido`, `olho-fechado`, `pao`, `mao`, `ave`) |
| `configuracoes.toml` | Critérios de seleção de passagens e relações dos estudos dirigidos |
| `ferramentas/exportar_dashboard.py` | Gera `web/dados.json` (com perguntas, proposições, configurações e transversalidade já calculadas), `web/relacoes.csv`/`.json` (sem a Almeida) e copia o template |
| `web/` | Painel: https://synesis-nt.srv1940185.hstgr.cloud (fontes e cytoscape servidos pelo próprio site) |
| `PRODUCT.md`, `.impeccable/` | Leitor, propósito e direção visual do painel (Impeccable) |
| `deploy/` | Publicação no VPS (ver `deploy/README.md`) |

## Decisões de método

**Os nós do mapa são lemas gregos do próprio recorte.** Conceitos teológicos
(endurecimento judicial, iluminação) não são nós: se existirem no texto, vão
aparecer como padrões de relações. Isso fecha o vocabulário pela Escritura e
torna possível a comparação com Platão e Aristóteles, que usam os mesmos lemas
(σοφία, φρόνησις, ἐπιστήμη, νοῦς).

**As definições vêm só do uso no corpus.** O campo `definicao` da ontologia
proíbe léxicos (BDAG, Louw-Nida, Strong), o grego clássico e vocabulário
filosófico. O estudo da Apologetics 2.1 que motivou o projeto parte do uso
clássico ("In classical Greek usage...") e define com categorias externas
(faculdade integrativa, τέλος). Ele serviu como lista de passagens e fonte de
hipóteses, não de definições.

**As relações são gramaticais, não teológicas.** As 12 relações descrevem como
o texto liga as palavras: agente (CONCEDE, REMOVE), sujeito (EXERCE), objeto
(APREENDE), sede (RESIDE_EM), qualificação (QUALIFICA), coordenação
(ASSOCIA_SE_A), antítese (OPOE_SE_A), origem (PROCEDE_DE), finalidade
(RESULTA_EM), bloqueio (IMPEDIDO_POR) e instrumento (MEIO_DE). Cada relação
tem um marcador verificável no grego. O mesmo conjunto deve ser usado nos
projetos de Platão e Aristóteles, ou os grafos não serão comparáveis.

**Categorias de leitura.** Os campos `categoria` e `icone` da ontologia orientam o desenho dos lemas. Os agrupamentos visuais preservam as relações, as definições e as contagens do corpus.

**Um ITEM é uma relação de uma ocorrência.** Cada ITEM traz a ocorrência
(versículo, forma grega, lema, palavra portuguesa, polaridade), uma evidência
e uma cadeia. Uma ocorrência com cinco relações tem cinco ITEMs.

A primeira versão usava um ITEM por ocorrência com `BUNDLE evidencia, chain`.
O synesis-coder 0.13.0, porém, só gera um par evidência + cadeia por ITEM: com
várias relações, escreve uma evidência e várias cadeias, e o BUNDLE falha.

**A polaridade separa entender de não entender.** Sem ela, "ouvindo, não
entendem" e "ouve e entende" gerariam as mesmas arestas. A polaridade é
gramatical (afirmada, negada, interrogada, ordenada). Pergunta retórica se
classifica pela resposta que pressupõe.

**O contexto resolve referentes, mas não cria nós.** Cada recorte traz três
versículos antes e depois. Esse contexto serve para identificar pronomes,
sujeitos ocultos e o agente do passivo divino. Esses nós são marcados
`[implícito]` na evidência.

**A unidade de análise é o próprio recorte.** Só se relaciona o que está no
texto citado. Para incluir uma palavra vizinha, amplie o recorte.

## Fluxo de trabalho

Comandos executados na pasta do projeto.

1. **Recortes.** Para ajustar um recorte, edite `versos`, `contexto` ou
   `observacao` na seção `[recorte]` do TOML e regenere os textos:

   ```bash
   python ferramentas/recortes.py atualizar                      # todos
   python ferramentas/recortes.py atualizar recortes/mt13_51.toml
   ```

   `observacao` chega ao modelo. Use-a para orientações do pesquisador sobre
   aquele recorte. `inicializar` só cria recortes que ainda não existem.

   Um recorte também pode ser escrito à mão. O nome do arquivo deve ser igual
   ao `id`. Não rode `atualizar` nesse arquivo, porque o comando sobrescreve os
   textos.

   ```toml
   [recorte]
   id = "lc2_47"
   versos = "Lc 2.47"
   contexto = "Lc 2.44-50"
   observacao = ""

   [texto]
   referencia = "Lc 2.47"
   pt = "E todos os que o ouviam ficavam fora de si, por seu entendimento e respostas."
   gr = "..."
   contexto_referencia = "Lc 2.44-50"
   contexto_pt = "(44) ... (50) ..."
   contexto_gr = "(44) ... (50) ..."

   [[ocorrencias]]          # um bloco por ocorrência da família synesis
   verso = "Lc 2.47"
   forma_gr = "συνεσει"
   lema = "synesis"         # synesis | syniemi | synetos | asynetos
   strong = "G4907"
   morfologia = "N-DSF"
   ```

   O verificador lê as palavras do recorte no TR a partir de `versos`. Se a
   faixa não puder ser lida, ele avisa e pula só a checagem de nós fora do
   recorte.

   **Modelo.** O piloto de 2026-10-11 comparou 10 configurações em Mt 13.13-15,
   1Co 1.19 e Lc 24.45. O DeepSeek V4 Pro, via OpenRouter e sem raciocínio, fez
   14 de 15 relações centrais. Custa cerca de US$ 0,05 para o corpus inteiro e
   é estável. O raciocínio não melhorou os acertos e multiplicou a saída por
   sete. Os modelos abertos de 24 a 31B, que caberiam no HomeLab, ficaram entre
   4 e 11 acertos e entraram em laço. Localmente, o Qwen3.8-27B levou mais de
   30 minutos sem concluir um recorte.

   ```bash
   export SYNESIS_CODER_BACKEND=openai
   export SYNESIS_CODER_API_URL=https://openrouter.ai/api
   export SYNESIS_CODER_API_KEY=...   # chave do OpenRouter, só no .env do coder
   export SYNESIS_CODER_MODEL=deepseek/deepseek-v4-pro
   ```

   O DeepSeek V4 Flash (`deepseek/deepseek-v4-flash`) é a alternativa. Também
   fez 14 de 15, com saída mais enxuta, mas entrou em laço uma vez no piloto.

2. **Piloto com um recorte**, conferindo antes de gastar o corpus inteiro:

   ```bash
   synesis-coder dataset --project synesis_nt.synp --dataset recortes/mt13_13-15.toml --output-dir _piloto/ --language pt-BR
   ```

3. **Corpus inteiro:**

   ```bash
   synesis-coder dataset --project synesis_nt.synp --output-dir anotacoes/ --language pt-BR
   ```

4. **Ontologia** dos lemas que aparecem nas cadeias:

   ```bash
   synesis-coder ontology --project synesis_nt.synp --output synesis_nt.syno --update --backup --language pt-BR
   ```

   O prompt do modo `ontology` mostra as relações e três exemplos de cada
   lema, mas não diz em que versículo cada um está. Por isso o modelo define o
   lema sem citar referências, e as referências são acrescentadas depois pelo
   script:

   ```bash
   synesis compile synesis_nt.synp --json synesis_nt.json
   python ferramentas/referencias.py synesis_nt.json
   ```

   Ele escreve "Relações em: ..." com a lista exata dos versículos ao fim de
   cada `definicao`. Rodá-lo de novo substitui a lista. Lemas sem uso nas
   cadeias são listados para remoção.

   As correções manuais feitas depois de cada rodada ficam em `revisoes.md`.

5. **Compilação e verificação:**

   ```bash
   synesis compile synesis_nt.synp --json synesis_nt.json
   python ferramentas/verificar.py synesis_nt.json
   ```

6. **Painel:**

   ```bash
   python ferramentas/exportar_dashboard.py      # lê synesis_nt.json e configuracoes.toml
   bash deploy/publicar.sh                       # ver deploy/README.md
   ```

   O painel abre no Mapa semântico. Em Explorar, alterne entre Por lema e Rede livre.
   Comparar, Evidências e Panorama completam a navegação principal. O menu de
   seções reúne Perguntas, Proposições, Estudos dirigidos, Matriz, Caminhos,
   Perfil, Lemas, Passagens e Método.

   **Estudos dirigidos** (`#/estudos`) usa as hipóteses de `configuracoes.toml`.
   Cada recorte atende a pelo menos um critério do núcleo. A comparação conta
   relações anotadas por critério dentro de cada recorte. As sugestões de
   leitura em `web/estudos.js` são editoriais e independentes das contagens.
   Links antigos para configurações e cenas são redirecionados pelo painel.

   Uma relação conta uma vez por ocorrência. As de primeira ordem tocam
   um lema da família. Cada glosa mostra o histórico de correção e um link para
   contestar a relação (registro público no repositório).

   `verificar.py` confere estas regras:
   - toda ocorrência tem ITEM;
   - todo ITEM corresponde a uma ocorrência e copia o lema certo;
   - toda cadeia passa pelo lema da ocorrência e liga duas palavras diferentes;
   - nenhum pronome é nó;
   - todo nó está no recorte ou vem marcado `[implícito]`.

## Limitações conhecidas

- **Grego sem acentos.** O módulo CrossWire do Textus Receptus vem sem acentos e
  em minúsculas. `forma_gr` segue o módulo; `lema_gr` da ontologia tem acentos.
- **Negação e relações.** A polaridade é da ocorrência, não da relação. Em
  Mt 13.19 ("não a entendendo, vem o maligno"), a relação vale para a falta de
  entendimento; em Mt 13.15 ("para que não... entendam e se convertam"), a
  negação alcança os dois termos. A evidência registra a diferença, mas o grafo
  sozinho não. Avaliar no piloto se é preciso uma polaridade por relação.
- **Septuaginta (fase 2).** As Bíblias em português traduzem o Antigo
  Testamento do hebraico, não da LXX. Antes da fase 2 é preciso decidir como
  obter o português das passagens da LXX.

## Direitos

- **Almeida Original:** © 2026 Sociedade Bíblica do Brasil e Luiz Henrique
  Menezes Fernandes. O servidor de textos a marca como não redistribuível.
  - No repositório, que é público, `recortes/`, o cache de textos e os JSON
    compilados ficam fora.
  - No dashboard, o pesquisador autorizou publicar o português dos recortes e dos
    contextos (37 passagens, para estudo, com atribuição). A decisão é de
    2026-10-16 e se apoia no direito de citação da lei brasileira (Lei 9.610/98).
- **Textus Receptus:** CrossWire TR 3.2, CC BY-NC-SA 4.0.

## Estado de revisão e passagem (2026-12-19)

Cada ITEM ganhou três campos (template `synesis_nt.synt`, anotações em `anotacoes/`):

| Campo | O que registra |
|---|---|
| `passage` | o versículo no formato USX (`Mt 13.15` → `Mat 13:15`), o mesmo do Nave, do Thompson e do Treasury; permite ligar os projetos pelo versículo |
| `estado` | `proposed` (como o modelo propôs, sem alteração registrada), `revised` (alterada depois; ver `revisao`), `to_confirm` (o registro diz "a confirmar"), `confirmed` (aceita pelo pesquisador, item a item) |
| `revisao` | a rodada e o motivo, copiados de `revisoes.md` |

Hoje: 103 `proposed`, 40 `revised`, 2 `to_confirm` (2Tm 2.7, `noeo -> PROCEDE_DE -> synesis`, e Rm 1.21, `asynetos -> IMPEDIDO_POR -> skotizo`) e **nenhum `confirmed`**: nada no registro diz que o pesquisador aceitou uma relação item a item.
`proposed` não significa que ninguém olhou: a 5ª revisão leu as 186 relações com ajuda de IA e alterou só as que registrou, e isso não é confirmação do pesquisador. Um item cuja evidência foi editada como efeito de excluir outro (ex.: `kyrios -> CONCEDE -> synesis` em 2Tm 2.7) pode constar como `proposed`, porque o registro não o nomeia.

`ferramentas/estado.py` deriva os três campos de `revisoes.md` (`--gravar` grava). O painel mostra o estado de cada relação no painel de evidência, e `relacoes.csv`/`relacoes.json` trazem as colunas novas. Para o pesquisador mudar uma relação para `confirmed`, basta editar o `estado` no `.syn` e recompilar.
O modelo do `synesis-coder` passa a receber `passage` e `estado` (obrigatórios) no prompt: deve escrever `estado: proposed` e `passage` pela regra do template.
