# Synesis comparado — a família σύνεσις na Bíblia e em Aristóteles

Dashboard que põe lado a lado dois projetos Synesis **independentes**:

- [`../Synesis`](../Synesis/README.md) — synesis_nt, Novo Testamento (42 ocorrências);
- [`../Synesis_Aristoteles`](../Synesis_Aristoteles/README.md) — synesis_ar, corpus aristotélico (71 ocorrências).

Os dois usam o mesmo conjunto de 12 relações gramaticais e de 4 polaridades, e
os mesmos identificadores de nó (lema grego transliterado pela mesma regra).
Cada um tem a sua ontologia, com definições escritas só pelo uso no próprio
corpus. Não há ontologia compartilhada: a diferença entre as definições é
parte do que se quer ver.

## O painel

- **Seletor de corpus** (Bíblia | Aristóteles) no cabeçalho. Panorama, Mapa,
  Perfil do entendimento, Lemas, Passagens e Método mostram o corpus escolhido.
  Endereços: `#/nt/<aba>` e `#/ar/<aba>`.
- **Comparação** (`#/comparacao` ou `#/comparacao/<lema>`), fora do filtro:
  - os dois corpora em números (ocorrências por lema, relações por ocorrência);
  - definições lado a lado dos quatro lemas da família;
  - tipos de inter-relação em barras pareadas (proporção das relações de cada
    corpus, com a contagem absoluta e uma tabela);
  - perfil lado a lado: para cada relação e posição, os lemas vizinhos em cada
    corpus, com destaque nos que aparecem nos dois;
  - rede comparada: os dois mapas sobrepostos pelo lema; aresta magenta e
    contínua na Bíblia, verde e tracejada em Aristóteles; nó circular só na
    Bíblia, quadrado só em Aristóteles, losango nos dois; o toque num nó mostra
    as duas definições;
  - lemas presentes nos dois mapas, com as duas definições.

As cores de corpus (magenta e verde) foram validadas juntas, nos modos claro e
escuro, e não se confundem com as cores de polaridade usadas nas outras abas.

## Fluxo

```bash
# 1. compilar os dois projetos (cada um na sua pasta)
cd ../Synesis && synesis compile synesis_nt.synp --json synesis_nt.json
cd ../Synesis_Aristoteles && synesis compile synesis_ar.synp --json synesis_ar.json
# 2. exportar (na pasta Synesis_Comparado/)
python ferramentas/exportar.py         # -> web/dados_nt.json, web/dados_ar.json
# 3. ver localmente
cd web && python -m http.server 8765    # http://127.0.0.1:8765/#/comparacao
# 4. publicar (ver deploy/publicar.sh): o nome da pasta no VPS é o subdomínio
NOME=synesis-comparado bash deploy/publicar.sh
```

O exportador aborta se o template ganhar uma relação sem rótulo ou se uma
cadeia usar um lema sem bloco ONTOLOGY. Tudo o que muda de um corpus para o
outro (rótulos, textos do Método, fontes) está nos adaptadores de
`ferramentas/exportar.py`; o `app.js` não tem texto próprio de nenhum dos dois.

## Leitura cuidadosa da comparação

- **Gênero textual.** O NT é narrativa e exortação; Aristóteles, tratado. O
  tratado gera menos relações por ocorrência (3,1 contra 4,4) e mais
  definições. Por isso as barras de relação estão em proporção.
- **Relações em definições.** Em Aristóteles, identidade negada em contraste
  ("a σύνεσις não é a φρόνησις") foi anotada como *opõe-se a*, e mesmo domínio
  ou equiparação como *associa-se a*. Parte da diferença nessas duas relações
  vem dessa regra, documentada no template de synesis_ar.
- **Mesmo nó, não o mesmo conceito.** A rede junta os dois mapas pelo lema; as
  definições mostram se o conceito é o mesmo.
- **Definições por IA**, ainda sem revisão do pesquisador nos dois projetos.

## Direitos

Os `dados_*.json` trazem o texto integral dos recortes e do contexto: Almeida
Original (autorizado pelo pesquisador para o painel do NT, em 2026-10-16) e as
traduções inglesas do leitor de Boyer (mesma estratégia de citação para
estudo). Ficam fora do repositório; `noindex` no HTML e no cabeçalho.
