/* Telas próprias do shalom_at: contextos, ensaio, leitura por aspectos e método. */
'use strict';

const ctxNome = (id) => D.contextos.find((c) => c.id === id)?.nome || id;
const ocDe = (id) => ix.ocorrencias.filter((o) => o.contextos.includes(id));
const aspNome = (a) => D.aspectos.find((x) => x.id === a)?.nome || a;

/** A oração em que a palavra está, recortada do versículo na pontuação mais próxima. */
function oracao(texto, termo, max = 190) {
  const t = String(texto || '');
  if (t.length <= max) return t;
  const i = Math.max(0, t.toLowerCase().indexOf(String(termo || '').toLowerCase()));
  let a = Math.max(t.lastIndexOf(';', i), t.lastIndexOf(':', i), t.lastIndexOf('.', i)) + 1;
  const fins = [';', ':', '.'].map((c) => t.indexOf(c, i)).filter((x) => x > 0);
  let b = fins.length ? Math.min(...fins) + 1 : t.length;
  if (b - a < 45) { a = Math.max(0, t.lastIndexOf(',', Math.max(0, a - 2)) + 1); }
  return (a > 0 ? '… ' : '') + t.slice(a, b).trim() + (b < t.length ? ' …' : '');
}

function cartaoOcorrencia(o) {
  const r = ix.recorte.get(o.recorte);
  const texto = ['shalom', 'shalam'].includes(o.lema) || r.leitura.length < 320 ? r.leitura : oracao(r.leitura, o.termo, 320);
  return `<article class="oc">
    <div class="oc-cab">${linkPassagem(o)} ${he(o.forma_gr, o.translit)} <span class="meta">“${esc(o.termo)}”</span> ${selo(o.polaridade)}
      ${o.alcance === 'aberto' ? '<span class="selo" data-dica="A frase não restringe a palavra a uma área: ela vale para o todo da vida ou da pessoa.">sem restrição de área</span>' : ''}</div>
    <p class="kjv" lang="en">${marcarPalavra(texto, o.termo)}</p>
    <p class="sit">${esc(o.situacao)}.</p>
  </article>`;
}

/* ------------------------------------------------------------ contextos */

const filtroCtx = { lema: '', limite: 25 };

function renderContextos(arg) {
  const alvo = $('#contextos');
  const c = D.contextos.find((x) => x.id === arg);
  if (!c) {
    const n = D.contagens;
    const usados = D.contextos.filter((x) => ocDe(x.id).length);
    const abertas = ix.ocorrencias.filter((o) => o.lema === 'shalom' && o.alcance === 'aberto').length;
    const deShalom = ix.ocorrencias.filter((o) => o.lema === 'shalom').length;
    alvo.innerHTML = `<div class="ctx-topo"><div>
        <h1>Onde a Bíblia Hebraica diz shalom</h1>
        <p class="lead">Costumamos traduzir por “paz”. No Antigo Testamento, porém, a palavra aparece quando alguém se despede, quando um exército se rende, quando se paga um boi perdido, quando se pergunta por um filho doente, quando se põe uma oferta no altar. Este estudo percorre as ${n.ocorrencias} ocorrências de <i>shalom</i> e das palavras da mesma raiz e mostra em que contextos elas são ditas.</p>
        <div class="atalhos"><a class="botao" href="#/shalom">O que é shalom</a><a class="botao secundario" href="#/mapa">Abrir mapa semântico</a></div>
      </div>
      <div class="ctx-palavra"><span lang="he" dir="rtl">שָׁלוֹם</span><i class="tr">shalom</i>
        <p>completo, inteiro, sem falta</p></div></div>
      <h2>${usados.length} contextos</h2>
      <p class="lead">Eles foram agrupados a partir das cenas descritas em cada versículo, não de uma lista feita antes. Uma mesma ocorrência pode estar em mais de um.</p>
      <div class="ctx-grade">${usados.map((x) => {
        const os = ocDe(x.id), o = os.find((q) => q.recorte === x.exemplo) || os[0], r = ix.recorte.get(o.recorte);
        return `<a class="ctx-cartao" href="#/contextos/${x.id}"><h2>${esc(x.nome)}</h2><span class="conta">${plural(os.length, 'ocorrência')}</span>
          <p>${esc(x.descricao)}</p><blockquote lang="en">${marcarPalavra(oracao(r.leitura, o.termo, 130), o.termo)}<cite>${esc(r.referencia)} · ${esc(o.translit)}</cite></blockquote></a>`;
      }).join('')}</div>
      <section class="destaque"><h2>Quando a frase não diz de que paz se trata</h2>
        <p class="resposta">Em ${abertas} das ${deShalom} ocorrências do substantivo, nada na frase limita <i>shalom</i> a uma área. “Vai em paz” é assim: um voto de que tudo vá bem, sem dizer só a saúde, só a viagem ou só a guerra.</p>
        <p class="acao"><a class="botao secundario" href="#/aspectos">Ler os contextos pelos aspectos de Dooyeweerd</a></p></section>`;
    return;
  }
  const todas = ocDe(c.id), os = todas.filter((o) => !filtroCtx.lema || o.lema === filtroCtx.lema);
  const lemas = D.familia.filter((f) => todas.some((o) => o.lema === f));
  const vizinhos = new Map();
  D.hops.filter((h) => todas.some((o) => o.recorte === h.recorte && o.palavra === h.palavra)).forEach((h) => {
    const n = isFam(h.de) ? h.para : h.de;
    if (!isFam(n)) vizinhos.set(n, (vizinhos.get(n) || new Set()).add(h.recorte));
  });
  const perto = [...vizinhos].map(([n, s]) => [n, s.size]).filter(([, k]) => k > 1).sort((a, b) => b[1] - a[1]).slice(0, 12);
  alvo.innerHTML = `<p class="meta"><a href="#/contextos">← Todos os contextos</a></p><h1>${esc(c.nome)}</h1><p class="lead">${esc(c.descricao)}</p>
    ${c.leitura ? `<p class="lead">${esc(c.leitura)}</p>` : ''}
    ${c.aspectos.length ? `<p class="meta">Aspectos que este contexto ilumina (<a href="#/aspectos">proposta de leitura</a>):</p><div class="aspectos">${c.aspectos.map((a) => `<span>${esc(aspNome(a))}</span>`).join('')}</div>` : ''}
    ${perto.length ? `<h2>Palavras que o texto liga a ele</h2><p>${perto.map(([n, k]) => `${lemaLink(n)} <small>${k}</small>`).join(' &nbsp; ')}</p>` : ''}
    <h2>${plural(os.length, 'ocorrência')}</h2>
    ${lemas.length > 1 ? `<div class="filtros"><div class="grupo-filtro"><span>Palavra</span><button class="chip" data-l="" aria-pressed="${!filtroCtx.lema}">todas</button>${lemas.map((f) => `<button class="chip" data-l="${f}" aria-pressed="${filtroCtx.lema === f}">${esc(D.lemas[f].tr)} ${todas.filter((o) => o.lema === f).length}</button>`).join('')}</div></div>` : ''}
    <div class="oc-lista">${os.slice(0, filtroCtx.limite).map(cartaoOcorrencia).join('')}</div>
    ${os.length > filtroCtx.limite ? `<p class="acao"><button class="botao secundario" id="ctx-mais">Mostrar mais ${os.length - filtroCtx.limite}</button></p>` : ''}`;
  $$('[data-l]', alvo).forEach((b) => b.addEventListener('click', () => { filtroCtx.lema = b.dataset.l; filtroCtx.limite = 25; renderContextos(c.id); }));
  $('#ctx-mais')?.addEventListener('click', () => { filtroCtx.limite += 50; renderContextos(c.id); });
}
addEventListener('hashchange', () => { filtroCtx.lema = ''; filtroCtx.limite = 25; });

/* ------------------------------------------------------------ ensaio */

const passagem = (id, rotulo) => ix.recorte.has(id) ? `<a href="#/passagens/${id}">${esc(rotulo)}</a>` : esc(rotulo);

function renderEnsaio() {
  $('#ensaio').innerHTML = `
  <h1>O que é shalom</h1>
  <p class="lead">A palavra “paz” é comum a quase todas as línguas. Falamos de tratados de paz e de tempos de paz, e queremos dizer que não há guerra. Na Bíblia, “paz” pode ser isso. Mas aponta também para a presença de algo melhor no lugar do conflito.</p>
  <p>No Antigo Testamento a palavra é ${he('שָׁלוֹם', 'shalom')}; no Novo, escrito em grego, é <i>eirene</i>. O sentido mais básico de <i>shalom</i> é “completo”, “inteiro”.</p>
  <h2>Algo inteiro, sem nada faltando</h2>
  <p>A raiz descreve uma pedra inteira, que nenhum ferro lascou: é com pedras assim, ${he('שְׁלֵמוֹת', 'shelemot')}, que Josué levanta o altar (${passagem('js_8_31', 'Js 8.31')}). Descreve também aquilo que tem muitas partes e está com todas no lugar. Jó ouve que sua tenda estará em <i>shalom</i> e que, ao contar o que é seu, nada lhe faltará (${passagem('jo_5_24', 'Jó 5.24')}).</p>
  <p>Por isso a palavra serve para perguntar como alguém está. Davi vai ao campo de batalha e pergunta pelo <i>shalom</i> dos irmãos (${passagem('1sm_17_22', '1Sm 17.22')}). A vida é complexa, cheia de partes, relações e situações. Quando uma delas sai do lugar, o <i>shalom</i> se desfaz, e é preciso restaurá-lo.</p>
  <h2>O verbo: completar, restituir</h2>
  <p>O verbo da mesma raiz, ${he('שָׁלַם', 'shalam')}, diz “completar” ou “restituir”. Quando a obra do templo termina, ela está completa (${passagem('1rs_7_51', '1Rs 7.51')}). Se o animal de alguém estraga o campo do vizinho, o dono paga o que se perdeu (${passagem('ex_22_5', 'Êx 22.5')}): repõe o que falta, e o que estava quebrado volta a ficar inteiro.</p>
  <p>O mesmo vale entre pessoas. Em Provérbios, até os inimigos podem ser postos em paz (${passagem('pv_16_7', 'Pv 16.7')}). E quando dois reinos fazem <i>shalom</i>, como Salomão e Hirão, não apenas deixam de lutar: firmam aliança e passam a trabalhar juntos (${passagem('1rs_5_12', '1Rs 5.12')}).</p>
  <h2>“Vai em paz”</h2>
  <p>Na despedida, nada limita a palavra. “Vai em paz” (${passagem('1sm_1_17', '1Sm 1.17')}) não fala só da viagem, nem só da saúde, nem só da ausência de perigo: é o desejo de que tudo vá bem com a pessoa.</p>
  <h2>O príncipe da paz</h2>
  <p>Cultivar o <i>shalom</i> era tarefa dos reis de Israel, e poucos a cumpriram. Isaías olha para um rei futuro, o príncipe da paz (${passagem('is_9_6', 'Is 9.6')}), cujo reino traria paz sem fim (${passagem('is_9_7', 'Is 9.7')}), e para uma aliança de paz de Deus com o seu povo (${passagem('is_54_10', 'Is 54.10')}).</p>
  <h2>Eirene, no Novo Testamento</h2>
  <p>O nascimento de Jesus é anunciado como chegada da paz (Lc 2.14). Ele a oferece aos seus: “a minha paz vos dou” (Jo 14.27). Os apóstolos dizem que ele fez a paz entre os homens e Deus por sua morte e ressurreição (Rm 5.1; Cl 1.20), e Paulo afirma que ele mesmo é a nossa paz (Ef 2.14). Aos seus discípulos cabe promovê-la, guardando a unidade “no vínculo da paz”, com humildade, paciência e amor (Ef 4.2-3).</p>
  <p>A paz dá trabalho, porque não é só ausência de conflito. É tomar o que está quebrado e restaurá-lo por inteiro, na vida, nas relações e no mundo.</p>
  <p class="atalhos"><a class="botao" href="#/contextos">Ver os contextos no texto</a></p>`;
}

/* ------------------------------------------------------------ aspectos */

function renderAspectos() {
  const cs = D.contextos.filter((c) => ocDe(c.id).length);
  const com = new Set(cs.flatMap((c) => c.aspectos));
  $('#aspectos').innerHTML = `
  <h1>Uma leitura pelos aspectos</h1>
  <p class="lead">Herman Dooyeweerd (1894–1977), filósofo e jurista holandês, professor na Universidade Livre de Amsterdã, propôs que tudo o que existe funciona em quinze aspectos: do número e do espaço à vida, ao sentimento, à linguagem, à justiça, ao amor e à fé. Nenhum se reduz a outro, e nenhuma coisa vive num só.</p>
  <p>Ele também observou que certos aspectos <i>qualificam</i> um tipo de coisa, isto é, dizem melhor para que ela serve: o tribunal pelo jurídico, o culto pela fé. Nem sempre há um só. O hospital é da vida ou do cuidado? Estudiosos da sua filosofia discordam, e alguns admitem mais de um.</p>
  <p>Por isso os aspectos entram aqui depois do texto, e sobre os contextos, não sobre os versículos. Cada contexto recebe os aspectos que ele ilumina, quantos forem. <b>É uma proposta de leitura, ainda a confirmar pelo pesquisador</b>; não altera relações nem contagens.</p>
  <table class="asp-tab"><thead><tr><th>Contexto</th><th>Aspectos que ilumina</th></tr></thead><tbody>
  ${cs.map((c) => `<tr><td><a href="#/contextos/${c.id}">${esc(c.nome)}</a></td><td><div class="aspectos">${c.aspectos.map((a) => `<span>${esc(aspNome(a))}</span>`).join('') || '<small>sem aspecto em destaque: a palavra fica aberta ao todo</small>'}</div></td></tr>`).join('')}</tbody></table>
  <h2>Os quinze aspectos</h2>
  <table class="asp-tab"><tbody>${D.aspectos.map((a) => `<tr><td><b>${esc(a.nome)}</b></td><td>${esc(a.sentido)}</td><td>${cs.filter((c) => c.aspectos.includes(a.id)).map((c) => `<a href="#/contextos/${c.id}">${esc(c.nome)}</a>`).join(' · ') || '<small>nenhum contexto</small>'}</td></tr>`).join('')}</tbody></table>
  <p class="nota-bloco">${15 - com.size} aspectos não são destacados por nenhum contexto. Isso não é falha: <i>shalom</i> atravessa a vida inteira, mas o texto não a usa para falar de tudo. Sobre a noção de aspecto qualificador e suas dificuldades, ver <a href="https://dooy.info/qualasp.html" target="_blank" rel="noopener">The Dooyeweerd Pages</a>.</p>`;
}

/* ------------------------------------------------------------ método */

function renderMetodo() {
  const c = D.contagens, porRel = new Map();
  D.hops.forEach((h) => porRel.set(h.rel, (porRel.get(h.rel) || 0) + 1));
  $('#metodo').innerHTML = `
    <h1>Método e protocolo</h1>
    <p class="lead">O método é o do <a href="https://synesis-nt.srv1940185.hstgr.cloud/">Synesis NT</a>, aplicado à raiz ${he('שׁלם')}: cada ocorrência é ligada, por relações gramaticais, às palavras que o próprio texto põe junto dela.</p>
    <h2>Corpus</h2>
    <p>A contagem foi feita no hebraico (aramaico em Esdras e Daniel), pelo número de Strong de cada palavra: ${c.ocorrencias} ocorrências em ${c.recortes} versículos. Nomes próprios da mesma raiz, como Salomão e Salém, ficam fora. A King James Version é só o texto de leitura; os versículos que as duas Bíblias numeram de modo diferente foram alinhados.</p>
    <table><thead><tr><th>Palavra</th><th>Classe</th><th>Strong</th><th class="num">Ocorrências</th></tr></thead><tbody>
      ${D.familia.map((f) => `<tr><td>${lemaLink(f)}</td><td>${esc(D.lemas[f].classe || '')}</td><td>${esc(D.lemas[f].codigo)}</td><td class="num">${c.por_lema[f] || 0}</td></tr>`).join('')}</tbody></table>
    <h2>Decisões que sustentam o mapa</h2>
    <ul>
      <li><b>Os nós são lemas hebraicos do próprio versículo</b>, escritos em transliteração. O modelo escolhe numa lista fechada; um nó fora dela é descartado por programa.</li>
      <li><b>As relações são gramaticais.</b> Onze das quinze são as do Synesis NT. Quatro são próprias deste estudo, porque <i>shalom</i> é desejado, anunciado, dirigido a alguém, e o verbo tem objeto: deseja, anuncia, dirige-se a, incide sobre.</li>
      <li><b>Os contextos vieram depois.</b> Primeiro cada cena foi descrita em poucas palavras, sem categorias; das descrições saiu a lista de contextos. Uma ocorrência pode estar em mais de um.</li>
      <li><b>Sem restrição de área.</b> Quando a frase não diz de que bem se trata, isso fica registrado, em vez de se escolher uma área por ela.</li>
      <li><b>Os aspectos de Dooyeweerd não classificam versículos.</b> São uma <a href="#/aspectos">leitura dos contextos</a>, feita ao fim.</li>
      <li><b>Termo implícito</b> quando a palavra ligada não está escrita no versículo: referente de pronome, sujeito oculto ou nome do contexto. Os referentes vêm do MACULA Hebrew.</li>
    </ul>
    <h2>Protocolo</h2>
    <ol>
      <li><b>Anotação.</b> O synesis-coder anotou cada versículo com o modelo ${esc(D.modelo)}, em servidor próprio, seguindo o template. Os exemplos das instruções são de versículos fora do corpus.</li>
      <li><b>Regras mecânicas.</b> Um programa preenche forma hebraica, transliteração e trecho, confere o trecho inglês e descarta o que não está no versículo (${c.descartes} relações descartadas).</li>
      <li><b>Revisão automática.</b> O mesmo modelo, agora com raciocínio, conferiu cada relação contra a gramática do versículo. ${c.revisadas} relações foram corrigidas ou acrescentadas, ${c.excluidas} saíram e ${c.a_confirmar} duvidosas ficaram marcadas “a confirmar”. O registro, com os motivos, está em <code>revisoes.md</code>. Nesses números entra também Números 7, em que o mesmo versículo se repete para doze ofertantes e recebeu a mesma anotação.</li>
      <li><b>Cenas e contextos.</b> As descrições das cenas foram reescritas uma a uma numa revisão assistida por IA (Claude), de onde saíram os contextos.</li>
      <li><b>Revisão do pesquisador.</b> Ainda não feita.</li>
    </ol>
    <h2>Relações</h2>
    <table><thead><tr><th>Relação</th><th>Definição no template</th><th class="num">Nº</th></tr></thead><tbody>
      ${Object.entries(D.template.relacoes).map(([k, r]) => `<tr><td><a href="#/mapa/${k}"><b>${esc(r.rotulo)}</b></a></td><td>${esc(r.definicao)}</td><td class="num">${porRel.get(k) || 0}</td></tr>`).join('')}</tbody></table>
    <h2>Polaridade</h2>
    <table><tbody>${POLARIDADES.map((p) => `<tr><td>${selo(p)}</td><td>${esc(polDef(p))}</td></tr>`).join('')}</tbody></table>
    <h2>Limites</h2>
    <ul>
      <li><b>O mapa não é a Escritura.</b> Outra unidade, outras relações ou outra regra de nó dariam outro mapa.</li>
      <li><b>A revisão automática é do mesmo modelo que anotou.</b> Ela melhora o resultado, mas não garante acerto.</li>
      <li><b>O estudo mostra que a palavra aparece em muitos contextos.</b> Não mede se ela é mais variada que outras.</li>
      <li><b>O modelo leu o versículo com três versículos de cada lado.</b> O argumento do livro inteiro não entra.</li>
      <li><b>A transliteração é para leitura</b>, não reproduz todos os sinais do hebraico.</li>
    </ul>
    <h2>Reaplicar e conferir</h2>
    <div class="downloads">
      <a class="botao secundario" href="relacoes.csv" download>Relações (CSV)</a>
      <a class="botao secundario" href="relacoes.json" download>Relações (JSON)</a>
      <a class="botao secundario" href="shalom_at.synt" download>Template de anotação (.synt)</a>
    </div>
    <h2>Fontes</h2>
    <ul>
      <li>Hebraico, transliterado por regra do projeto; sentidos, sintaxe e referentes: MACULA Hebrew Linguistic Datasets, <a href="https://github.com/Clear-Bible/macula-hebrew/">github.com/Clear-Bible/macula-hebrew</a>, CC BY 4.0.</li>
      <li>Alinhamento dos versículos: Open Scriptures Hebrew Bible, CC BY 4.0.</li>
      <li>Inglês: King James Version (eBible.org), domínio público.</li>
    </ul>
    <p class="meta">Projeto ${esc(D.projeto.nome)} · versão ${esc(D.projeto.versao)} · ${esc(D.projeto.autor)} · dados de ${esc(D.gerado_em)}.</p>`;
}
