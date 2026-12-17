# Revisão manual das anotações — 2026-10-11

Correções feitas após a rodada do DeepSeek V4 Pro, a partir dos apontamentos de `ferramentas/verificar.py`.
Decisão do pesquisador: relações de segunda ordem são reconectadas pelo lema da ocorrência.

| Recorte | Antes | Depois | Motivo |
|---|---|---|---|
| 2co10_12 | `autos -> EXERCE -> syniemi` | `synistemi -> EXERCE -> syniemi` | pronome como nó: substituído pelo referente nomeado no próprio versículo |
| at7_25 | `theos -> CONCEDE -> soteria` | `syniemi -> APREENDE -> theos -> CONCEDE -> soteria` | reconexão pelo lema: o dar de Deus é o conteúdo do entender |
| at7_25 | `cheir -> MEIO_DE -> soteria` | `syniemi -> APREENDE -> cheir -> MEIO_DE -> soteria` | reconexão pelo lema: o instrumento (a mão de Moisés) faz parte do conteúdo do entender |
| ef3_4 | `anaginosko -> MEIO_DE -> noeo` | `anaginosko -> MEIO_DE -> noeo -> APREENDE -> synesis` | reconexão pelo lema: synesis é o objeto do entender que a leitura possibilita |
| ef3_4 | `hymeis -> EXERCE -> noeo` | `ethnos -> EXERCE -> noeo -> APREENDE -> synesis` | pronome como nó + reconexão pelo lema |
| ef5_17 | `kyrios -> QUALIFICA -> thelema` | `syniemi -> APREENDE -> thelema -> PROCEDE_DE -> kyrios` | reconexão pelo lema; QUALIFICA não se aplica ao possuidor |
| lc10_21 | `synetos -> EXERCE -> synesis` | (excluído) | excluído: σύνεσις não ocorre no recorte; a relação foi inferida do adjetivo |
| lc24_45 | `autos -> EXERCE -> syniemi` | `mathetes -> EXERCE -> syniemi` | pronome como nó: substituído pelo referente |
| mc4_12 | `ekeinos -> EXERCE -> syniemi` | `exo -> EXERCE -> syniemi` | pronome como nó: substituído pelo referente nomeado no v.11 |
| mc7_18 | `hymeis -> EXERCE -> asynetos` | `mathetes -> EXERCE -> asynetos` | pronome como nó: substituído pelo referente nomeado no v.17 |
| mt13_13-15 | `epistrepho -> RESULTA_EM -> iaomai` | `syniemi -> RESULTA_EM -> epistrepho -> RESULTA_EM -> iaomai` | reconexão pelo lema (decisão do pesquisador: sequência dependente é RESULTA_EM) |
| mt15_16 | `hymeis -> EXERCE -> asynetos` | `mathetes -> EXERCE -> asynetos` | pronome como nó: substituído pelo referente |
| mt15_16 | `asynetos -> QUALIFICA -> hymeis` | (excluído) | excluído: repetia a relação anterior com o pronome como nó |
| mt16_12 | `zyme -> OPOE_SE_A -> didache` | `syniemi -> APREENDE -> didache -> OPOE_SE_A -> zyme` | reconexão pelo lema |
| mt16_12 | `pharisaios -> ASSOCIA_SE_A -> saddoukaios` | `syniemi -> APREENDE -> didache -> PROCEDE_DE -> pharisaios -> ASSOCIA_SE_A -> saddoukaios` | reconexão pelo lema |
| rm15_21 | `syniemi -> APREENDE -> autos` | `syniemi -> APREENDE -> christos` | pronome como nó: substituído pelo referente nomeado no v.20 |
| rm15_21 | `hostis -> EXERCE -> syniemi` | `ethnos -> EXERCE -> syniemi` | pronome relativo como nó: substituído pelo referente |
| rm3_11 | `syniemi -> EXERCE -> syniemi` | (excluído) | excluído: cadeia de um termo para si mesmo; o particípio substantivado não tem referente nomeado ("ninguém") |
| 2tm2_7 | `synesis -> APREENDE -> pas` | (excluído) | excluído: quantificador (εν πασιν) não é nó pelo template; o alcance "em tudo" foi acrescentado à evidência de `kyrios -> CONCEDE -> synesis` |
| at28_26-27 | `syniemi -> IMPEDIDO_POR -> kammuo` | `syniemi -> IMPEDIDO_POR -> kammyo` | grafia: υ -> y, uniformizado com o outro uso de kammyo |
| lc18_34 | `syniemi -> APREENDE -> touton` | `syniemi -> APREENDE -> rhema` | pronome demonstrativo como nó: substituído pelo referente |
| rm10_19 | `asynetos -> ASSOCIA_SE_A -> ouk_ethnos` | `asynetos -> ASSOCIA_SE_A -> ethnos` | grafia: a negação (ουκ) é marcador, não parte do nó |

## Segunda revisão — após a ontologia (regra 4 do verificador)

| Recorte | Antes | Depois | Motivo |
|---|---|---|---|
| mc4_12 | `syniemi -> ASSOCIA_SE_A -> eidon` | `syniemi -> ASSOCIA_SE_A -> horao` | ιδωσιν é G3708 no TR; uniformizado com os demais usos de horao |
| rm1_21 | `asynetos -> IMPEDIDO_POR -> skotoo` | `asynetos -> IMPEDIDO_POR -> skotizo` | εσκοτισθη é σκοτίζω (G4654), não σκοτόω |
| rm1_21 | `asynetos -> RESULTA_EM -> skotoo` | `asynetos -> RESULTA_EM -> skotizo` | εσκοτισθη é σκοτίζω (G4654), não σκοτόω |
| mc8_17 | `syniemi -> APREENDE -> diakrino` | `syniemi -> APREENDE -> dialogizomai` | o texto tem διαλογιζεσθε (G1260) |
| lc10_21 | `theos -> REMOVE -> synetos` | `pater -> REMOVE -> synetos` | o texto nomeia o agente: Pai (πατερ) |
| mt11_25 | `theos -> REMOVE -> synetos` | `pater -> REMOVE -> synetos` | o texto nomeia o agente: Pai (πατερ) |
| ef3_4 | `paulos -> EXERCE -> synesis` | (marca [implícito]) | μου refere-se a Paulo, que não é nomeado no recorte |
| lc2_47 | `iesous -> EXERCE -> synesis` | (marca [implícito]) | αυτου refere-se a Jesus, nomeado no contexto |
| lc2_47 | `synesis -> RESIDE_EM -> iesous` | (excluído) | RESIDE_EM é só para órgão interior; a relação correta já existe (iesous -> EXERCE -> synesis) |
| lc2_50 | `syniemi -> APREENDE -> rhema -> PROCEDE_DE -> iesous` | (marca [implícito] no início) | a marca estava no meio da evidência |
| mt17_13 | `syniemi -> PROCEDE_DE -> iesous` | (marca [implícito]) | sujeito oculto de ειπεν; Jesus é nomeado no contexto |
| mc4_12 | `syniemi -> IMPEDIDO_POR -> parabole` | (excluído) | a palavra está só no contexto (Mc 4.11); o template não admite nó tirado do contexto |
| mt15_16 | `asynetos -> OPOE_SE_A -> noeo` | (excluído) | a palavra está só no contexto (Mt 15.17); o template não admite nó tirado do contexto |
| mt15_16 | `asynetos -> IMPEDIDO_POR -> parabole` | (excluído) | a palavra está só no contexto (Mt 15.15); o template não admite nó tirado do contexto |
| mc8_21 | `syniemi -> ASSOCIA_SE_A -> akouo` | (excluído) | a palavra está só no contexto (Mc 8.18); o template não admite nó tirado do contexto |
| mc8_21 | `syniemi -> ASSOCIA_SE_A -> blepo` | (excluído) | a palavra está só no contexto (Mc 8.18); o template não admite nó tirado do contexto |
| mc8_21 | `syniemi -> ASSOCIA_SE_A -> mnemoneuo` | (excluído) | a palavra está só no contexto (Mc 8.18); o template não admite nó tirado do contexto |

## Terceira revisão — definições da ontologia

| Lema | Trecho retirado | Motivo |
|---|---|---|
| aner | "Homem adulto do sexo masculino" (trocado por "Varão") | definição de dicionário |
| anthypatos | "governador romano" | dado histórico de fora do corpus |
| astorgos | "que descrevem a conduta humana nos últimos dias" | "últimos dias" vem de 2Tm 3.3; a relação é de Rm 1.31 |
| christos | "o ungido de Deus" | etimologia de fora do corpus |
| ekzeteo | "na condição humana decaída" | vocabulário de teologia sistemática |
| sergios_paulos | "romano em Pafos" | dados de fora do recorte |

## Quarta revisão — trechos do segmento analítico

O template ganhou `trecho_pt` e `trecho_gr` (QUOTATION, obrigatórios): o trecho que fundamenta a relação de cada ITEM, copiado literalmente da Almeida e do Textus Receptus. As anotações existentes não foram refeitas. `ferramentas/trechos.py` pediu ao modelo só os dois trechos de cada ITEM, a partir da evidência e da cadeia já anotadas, e conferiu cada um contra o texto antes de gravar. 184 de 186 passaram na conferência; os dois restantes foram preenchidos à mão:

| Recorte | Cadeia | Motivo |
|---|---|---|
| mc12_33 | `synesis -> ASSOCIA_SE_A -> ischys` | o modelo escreveu "de todo o entendimento"; a Almeida diz "de todo entendimento" |
| mt13_13-15 (Mt 13.14) | `syniemi -> ASSOCIA_SE_A -> blepo` | o modelo inverteu as orações ("e vendo vereis, e não entendereis"); o texto diz "e não entendereis; e vendo vereis" |

## Quinta revisão — regras do template (2026-12-13)

Leitura integral das 186 relações antes de publicar o painel, feita na revisão assistida (Claude) e aplicada por `ferramentas/revisao5.py`. Cada linha cita a regra do template que motiva a correção. As marcadas "a confirmar" são interpretativas e ficam para o pesquisador.

| Recorte | Antes | Depois | Motivo |
|---|---|---|---|
| 1co1_19 | `theos -> REMOVE -> synetos` | (excluído) | Deus aniquila a inteligência dos entendidos (theos -> REMOVE -> synesis, já anotado); remover os entendidos é inferência |
| 2co10_12 | `syniemi -> IMPEDIDO_POR -> synistemi` | (excluído) | não há marcador gramatical para a relação; a ligação era interpretativa; o par já está anotado como EXERCE (os que se louvam são o sujeito) |
| 2tm2_7 | `kyrios -> EXERCE -> synesis` | (excluído) | o Senhor é quem dá o entendimento (CONCEDE, já anotado), não quem entende; EXERCE é o sujeito do entender |
| 2tm2_7 | `synesis -> ASSOCIA_SE_A -> noeo` | `noeo -> PROCEDE_DE -> synesis` | os dois termos não estão coordenados; γάρ apresenta o dom como fundamento do imperativo (a confirmar) |
| 2tm2_7 | `synesis -> RESULTA_EM -> noeo` | (excluído) | duplicava o mesmo par com relação contraditória; γάρ não é marcador de RESULTA_EM (ινα, εις, ωστε, του + infinitivo) |
| at13_7 | `synetos -> RESULTA_EM -> epizeteo` | (excluído) | não há marcador gramatical para a relação; a ligação era interpretativa (o adjetivo qualifica o varão; ουτος retoma o varão, sujeito de επεζητησεν) |
| at13_7 | `synetos -> RESULTA_EM -> akouo` | (excluído) | não há marcador gramatical para a relação; a ligação era interpretativa |
| at13_7 | `synetos -> APREENDE -> logos` | (excluído) | o nó é objeto de outro verbo, não do termo da família; APREENDE exige que B seja objeto do entender (τον λογον é objeto de ακουσαι) |
| at13_7 | `synetos -> APREENDE -> theos` | (excluído) | o nó é objeto de outro verbo, não do termo da família; APREENDE exige que B seja objeto do entender (του θεου qualifica a palavra que ele quer ouvir) |
| cl2_2 | `synesis -> APREENDE -> theos` | (excluído) | Deus está a duas palavras de distância (επιγνωσιν → μυστηριου → θεου); o template admite uma só intermediária |
| cl2_2 | `synesis -> APREENDE -> christos` | (excluído) | Cristo está a duas palavras de distância (επιγνωσιν → μυστηριου → χριστου); o template admite uma só intermediária |
| lc18_34 | `syniemi -> APREENDE -> lego` | (excluído) | o nó é objeto de outro verbo, não do termo da família; APREENDE exige que B seja objeto do entender (τα λεγομενα é objeto de εγινωσκον) |
| lc24_45 | `dianoigo -> RESULTA_EM -> syniemi` | (excluído) | verbos de abrir viram a relação (CONCEDE), não nós; iesous -> CONCEDE -> syniemi já anotado |
| lc2_47 | `synesis -> ASSOCIA_SE_A -> akouo` | (excluído) | os que ouviam são o sujeito de εξισταντο, não estão coordenados ao entendimento |
| lc8_10 | `theos -> CONCEDE -> syniemi` | (excluído) | o dom (δεδοται) é γνωναι, de γινώσκω, que não é da família; a Almeida traduz os dois verbos por 'entender' |
| lc8_10 | `syniemi -> APREENDE -> mysterion` | (excluído) | os mistérios são objeto de γνωναι (γινώσκω), não de συνιωσιν (três ITEMs iguais) |
| lc8_10 | `syniemi -> APREENDE -> mysterion` | (excluído) | os mistérios são objeto de γνωναι (γινώσκω), não de συνιωσιν (três ITEMs iguais) |
| lc8_10 | `syniemi -> APREENDE -> mysterion` | (excluído) | os mistérios são objeto de γνωναι (γινώσκω), não de συνιωσιν (três ITEMs iguais) |
| lc8_10 | `syniemi -> ASSOCIA_SE_A -> blepo` (Lc 8.10: nota) | nota: (apagado) | συνιωσιν está em oração final negativa (ινα μη): negada; o termo é 'entendam', não 'entender' (γνωναι) |
| lc8_10 | `syniemi -> ASSOCIA_SE_A -> akouo` (Lc 8.10: nota) | nota: (apagado) | συνιωσιν está em oração final negativa (ινα μη): negada; o termo é 'entendam', não 'entender' (γνωναι) |
| lc8_10 | `syniemi -> RESULTA_EM -> blepo` | (excluído) | duplicava o par já anotado como ASSOCIA_SE_A; ver e entender são paralelos sob o mesmo ινα μη |
| lc8_10 | `syniemi -> OPOE_SE_A -> loipos` | `loipos -> EXERCE -> syniemi` | a antítese (υμιν δε … τοις δε λοιποις) é entre os destinatários; dos outros, o texto diz que não entendem |
| lc8_10 | `loipos -> EXERCE -> syniemi` (Lc 8.10: nota) | nota: (apagado) | συνιωσιν está em oração final negativa (ινα μη): negada; o termo é 'entendam', não 'entender' (γνωναι) |
| lc8_10 | (sem ITEM) | `parabole -> RESULTA_EM -> syniemi` | relação exigida pela regra de exaustividade: parábola está no recorte e ligada ao termo por ινα |
| mc12_33 | `synesis -> RESIDE_EM -> kardia` | (excluído) | inteligência e coração estão em série sob εξ (ASSOCIA_SE_A, já anotado); o texto não põe um como sede do outro |
| mc7_14 | `syniemi -> APREENDE -> parabole` | (excluído) | a palavra está só no contexto e não é referente de pronome, sujeito oculto nem agente de passivo divino; o template não admite nó tirado do contexto (mesma regra da 2ª revisão) |
| mc7_18 | `asynetos -> APREENDE -> parabole` | (excluído) | a palavra está só no contexto e não é referente de pronome, sujeito oculto nem agente de passivo divino; o template não admite nó tirado do contexto (mesma regra da 2ª revisão) |
| mc7_18 | `asynetos -> OPOE_SE_A -> syniemi` | (excluído) | συνίημι não ocorre no recorte; ligava dois lemas da família sem base no texto |
| mc8_17 | `syniemi -> RESIDE_EM -> kardia` | `syniemi -> IMPEDIDO_POR -> poroo -> RESIDE_EM -> kardia` | o texto põe no coração o endurecimento, não o entender; cadeia de três nós como em Mc 6.52 (exemplo do template) |
| mc8_17 | `syniemi -> APREENDE -> artos` | (excluído) | o nó é objeto de outro verbo, não do termo da família; APREENDE exige que B seja objeto do entender (αρτους é objeto de εχετε, na oração de διαλογιζεσθε) |
| mc8_21 | `syniemi -> APREENDE -> artos` | (excluído) | a palavra está só no contexto e não é referente de pronome, sujeito oculto nem agente de passivo divino; o template não admite nó tirado do contexto (mesma regra da 2ª revisão) |
| mc8_21 | `syniemi -> IMPEDIDO_POR -> poroo` | (excluído) | a palavra está só no contexto e não é referente de pronome, sujeito oculto nem agente de passivo divino; o template não admite nó tirado do contexto (mesma regra da 2ª revisão) |
| mc8_21 | `syniemi -> RESIDE_EM -> kardia` | (excluído) | a palavra está só no contexto e não é referente de pronome, sujeito oculto nem agente de passivo divino; o template não admite nó tirado do contexto (mesma regra da 2ª revisão) |
| mt13_13-15 | `syniemi -> RESIDE_EM -> kardia` (Mt 13.15: polaridade) | polaridade: negada | μηποτε é oração final negativa: negada pela regra do template; a mesma oração em At 28.27 já estava negada |
| mt13_13-15 | `syniemi -> ASSOCIA_SE_A -> blepo` (Mt 13.15: polaridade) | polaridade: negada | μηποτε é oração final negativa: negada pela regra do template; a mesma oração em At 28.27 já estava negada |
| mt13_13-15 | `syniemi -> ASSOCIA_SE_A -> akouo` (Mt 13.15: polaridade) | polaridade: negada | μηποτε é oração final negativa: negada pela regra do template; a mesma oração em At 28.27 já estava negada |
| mt13_13-15 | `syniemi -> RESULTA_EM -> epistrepho` (Mt 13.15: polaridade) | polaridade: negada | μηποτε é oração final negativa: negada pela regra do template; a mesma oração em At 28.27 já estava negada |
| mt13_13-15 | `syniemi -> RESULTA_EM -> epistrepho -> RESULTA_EM -> iaomai` (Mt 13.15: polaridade) | polaridade: negada | μηποτε é oração final negativa: negada pela regra do template; a mesma oração em At 28.27 já estava negada |
| mt13_13-15 | `syniemi -> IMPEDIDO_POR -> pachyno` (Mt 13.15: polaridade) | polaridade: negada | μηποτε é oração final negativa: negada pela regra do template; a mesma oração em At 28.27 já estava negada |
| mt13_13-15 | `syniemi -> IMPEDIDO_POR -> kammyo` (Mt 13.15: polaridade) | polaridade: negada | μηποτε é oração final negativa: negada pela regra do template; a mesma oração em At 28.27 já estava negada |
| mt13_13-15 | `laos -> EXERCE -> syniemi` (Mt 13.15: polaridade) | polaridade: negada | μηποτε é oração final negativa: negada pela regra do template; a mesma oração em At 28.27 já estava negada |
| mt13_19 | `anthropos -> EXERCE -> syniemi` | (excluído) | o particípio substantivado (παντος ακουοντος … μη συνιεντος) não tem referente nomeado; mesma decisão de Rm 3.11 na 1ª revisão |
| mt13_19 | `syniemi -> RESIDE_EM -> kardia` | (excluído) | o que está no coração é o que foi semeado (το εσπαρμενον εν τη καρδια), não o entender |
| mt13_19 | `syniemi -> IMPEDIDO_POR -> poneros` | (excluído) | o maligno vem depois da falta de entendimento (RESULTA_EM harpazo, já anotado); não a impede |
| mt13_51 | `lego -> PROCEDE_DE -> syniemi` | (excluído) | não há marcador gramatical para a relação; a ligação era interpretativa (a resposta 'Sim, Senhor' não tem vínculo sintático com συνηκατε) |
| mt15_10 | `syniemi -> APREENDE -> logos` | (excluído) | a palavra está só no contexto e não é referente de pronome, sujeito oculto nem agente de passivo divino; o template não admite nó tirado do contexto (mesma regra da 2ª revisão) (συνιετε não tem objeto; λογον não está no recorte) |
| mt15_10 | `iesous -> EXERCE -> syniemi` | (excluído) | Jesus dá a ordem; quem deve entender é a multidão (ochlos -> EXERCE, já anotado) |
| mt15_16 | `asynetos -> ASSOCIA_SE_A -> akmen` | (excluído) | advérbio (ακμην) não é nó pelo template |
| rm10_19 | `asynetos -> ASSOCIA_SE_A -> ethnos` | (excluído) | o paralelo é entre ουκ εθνει e εθνει ασυνετω; depois da 1ª revisão virou o mesmo par já anotado como QUALIFICA |
| rm10_19 | `asynetos -> MEIO_DE -> parazeloo` | `asynetos -> MEIO_DE -> parorgizo` | επι εθνει ασυνετω rege παροργιω (G3949), não παραζηλωσω |
| rm10_19 | `asynetos -> OPOE_SE_A -> israel` | (excluído) | não há marcador gramatical para a relação; a ligação era interpretativa (não há antítese explícita) |
| rm15_21 | `syniemi -> PROCEDE_DE -> anangello` | (excluído) | não há marcador gramatical para a relação; a ligação era interpretativa (as relativas são paralelas) |
| rm15_21 | `theos -> CONCEDE -> syniemi` | (excluído) | συνησουσιν é futuro ativo, não passivo divino; o texto não nomeia nem exige um agente que conceda |
| rm1_21 | `asynetos -> RESULTA_EM -> skotizo` | (excluído) | contradizia IMPEDIDO_POR no mesmo par; não há marcador de RESULTA_EM (a confirmar qual das duas fica) |
| rm1_21 | `asynetos -> PROCEDE_DE -> dialogismos` | (excluído) | não há marcador gramatical para a relação; a ligação era interpretativa (και coordena as orações; ASSOCIA_SE_A com mataioo já anotado) |
| rm1_31 | `asynetos -> PROCEDE_DE -> adokimos` | (excluído) | a palavra está só no contexto e não é referente de pronome, sujeito oculto nem agente de passivo divino; o template não admite nó tirado do contexto (mesma regra da 2ª revisão) |
| rm1_31 | `theos -> REMOVE -> asynetos` | (excluído) | o agente (παρεδωκεν) está no v.28, fora do recorte, e não é exigido pela gramática do v.31 |
| rm3_11 | `syniemi -> APREENDE -> theos` | (excluído) | o nó é objeto de outro verbo, não do termo da família; APREENDE exige que B seja objeto do entender (τον θεον é objeto de ο εκζητων) |

### Ontologia após a quinta revisão

- `parazeloo` (G3863) trocado por `parorgizo` (παροργίζω, G3949), o verbo que επι εθνει ασυνετω rege em Rm 10.19.
- Retirados os blocos que nenhuma cadeia usa mais: adokimos, akmen, anangello, anthropos, dialogismos, dianoigo, epizeteo, israel, lego, poneros.
- Reescritas à mão, só com as relações que restaram, as definições de akouo, asynetos, blepo, christos, ethnos, iesous, kyrios, logos, loipos, mysterion, noeo, parabole, skotizo, synesis, synetos, syniemi, synistemi e theos. Elas afirmavam relações excluídas (por exemplo, "o Senhor exerce o entendimento", "Deus é apreendido pelo prudente"). Listas "Relações em" refeitas por `ferramentas/referencias.py`.
- Resultado: 145 relações (eram 186), 80 lemas (eram 90), 42 de 42 ocorrências cobertas.
