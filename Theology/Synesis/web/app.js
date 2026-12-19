/* Painel synesis_nt — a família σύνεσις no Novo Testamento.
 *
 * Os dados vêm de dados.json, gerado por ferramentas/exportar_dashboard.py a partir
 * do JSON do compilador Synesis. Perguntas, proposições, configurações e
 * transversalidade já vêm calculadas; este arquivo só desenha e navega.
 * Rotas: #/<tela>/<argumento>.
 */
'use strict';

const POLARIDADES = ['afirmada', 'negada', 'interrogada', 'ordenada'];
const TRACO = { negada: 'dashed', ordenada: 'dotted' };
let D = null;
const ix = { item: new Map(), hop: new Map(), recorte: new Map(), hopsLema: new Map(), ocorrencias: [] };

/* Seções do perfil: relação e lado em que está o lema em foco. */
const SECOES = [
  ['CONCEDE', 'para', 'Quem o concede'], ['REMOVE', 'para', 'Quem o remove ou oculta'],
  ['EXERCE', 'para', 'Quem o exerce'], ['APREENDE', 'de', 'O que apreende'],
  ['RESIDE_EM', 'de', 'Onde reside'], ['QUALIFICA', 'para', 'Como é qualificado'],
  ['ASSOCIA_SE_A', '*', 'A que se associa'], ['OPOE_SE_A', '*', 'A que se opõe'],
  ['PROCEDE_DE', 'de', 'De onde procede'], ['PROCEDE_DE', 'para', 'O que procede dele'],
  ['RESULTA_EM', 'de', 'O que produz'], ['RESULTA_EM', 'para', 'De onde resulta'],
  ['IMPEDIDO_POR', 'de', 'O que o impede'], ['IMPEDIDO_POR', 'para', 'O que ele impede'],
  ['MEIO_DE', 'de', 'De que é meio'], ['MEIO_DE', 'para', 'O que lhe serve de meio'],
  ['CONCEDE', 'de', 'O que concede'], ['REMOVE', 'de', 'O que remove'],
  ['EXERCE', 'de', 'O que exerce'], ['APREENDE', 'para', 'Quem o apreende'],
  ['RESIDE_EM', 'para', 'O que reside nele'], ['QUALIFICA', 'de', 'O que qualifica'],
];

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const plural = (n, s, p) => `${n} ${n === 1 ? s : (p || s + 's')}`;
const cmpOrdem = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || (a[3] || 0) - (b[3] || 0);
const isFam = (n) => D.familia.includes(n);
const relRotulo = (r) => D.template.relacoes[r]?.rotulo || r.toLowerCase();
const relDef = (r) => D.template.relacoes[r]?.definicao || '';
const polDef = (p) => D.template.polaridades[p] || '';
const glosaCurta = (n) => (D.lemas[n]?.glosa || n).split(',')[0].trim();
const unicos = (a) => [...new Set(a)];

/* ------------------------------------------------------------ índices */

function indexar() {
  D.itens.forEach((i) => ix.item.set(i.id, i));
  D.recortes.forEach((r) => ix.recorte.set(r.id, r));
  D.hops.forEach((h) => {
    ix.hop.set(h.id, h);
    for (const n of [h.de, h.para]) {
      if (!ix.hopsLema.has(n)) ix.hopsLema.set(n, []);
      ix.hopsLema.get(n).push(h);
    }
  });
  const vistos = new Set();
  D.itens.forEach((i) => {
    const k = `${i.recorte}|${i.ref}|${i.forma_gr}`;
    if (!vistos.has(k)) { vistos.add(k); ix.ocorrencias.push(i); }
  });
}

const itensDeHops = (ids) => unicos(ids.flatMap((id) => ix.hop.get(id).itens)).map((id) => ix.item.get(id))
  .sort((a, b) => cmpOrdem(a.ordem, b.ordem));
const refsDeHops = (hs) => unicos(hs.slice().sort((a, b) => cmpOrdem(ordemRef(a.ref), ordemRef(b.ref))).map((h) => h.ref));
function ordemRef(ref) {
  const [livro, cv] = [ref.slice(0, ref.lastIndexOf(' ')), ref.slice(ref.lastIndexOf(' ') + 1)];
  const [c, v] = cv.split('.').map(Number);
  return [D.livros.findIndex((l) => l.id === livro), c, v, 0];
}

/* Em que lado da relação está o lema da família (relações de primeira ordem). */
function ladoFamilia(h) {
  const a = isFam(h.de), b = isFam(h.para);
  if (a && b) return h.lema === h.de ? 'de' : 'para';
  return a ? 'de' : 'para';
}

/* ------------------------------------------------------------ peças */

function lemaLink(n, opts = {}) {
  const l = D.lemas[n];
  if (!l) return esc(n);
  const dica = `${n}${l.codigo ? ' · ' + l.codigo : ''}${l.glosa ? ' — ' + l.glosa : ''}`;
  return `<a class="lema-ref${l.familia ? ' fam' : ''}" href="#/lemas/${encodeURIComponent(n)}" data-dica="${esc(dica)}">`
    + `<span class="grego" lang="grc">${esc(l.lema_gr || n)}</span>`
    + (opts.semGlosa ? '' : ` <span class="t">${esc(glosaCurta(n))}</span>`) + '</a>';
}

const selo = (p, texto) => `<span class="selo ${esc(p)}" data-dica="${esc(polDef(p))}">${esc(texto || p)}</span>`;
const linkPassagem = (it) => `<a href="#/passagens/${encodeURIComponent(it.recorte)}">${esc(it.ref)}</a>`;
const ESTADO = {
  proposed: ['proposta', 'A relação como o modelo a propôs. Nenhuma alteração está registrada; a 5ª revisão leu todas, com ajuda de IA, e isso não é confirmação do pesquisador.'],
  revised: ['revisada', 'Alterada depois da proposta do modelo; a alteração e o motivo estão no histórico abaixo.'],
  to_confirm: ['a confirmar', 'A decisão é interpretativa e fica para o pesquisador confirmar.'],
  confirmed: ['confirmada', 'Lida e aceita pelo pesquisador, relação por relação.'],
};
const marcaEstado = (e) => ESTADO[e] ? `<span class="estado ${e}" tabindex="0" data-dica="${esc(ESTADO[e][1])}">${ESTADO[e][0]}</span>` : '';
const marcaImpl = '<span class="marca-impl" tabindex="0" data-dica="Um dos termos não está escrito no trecho: vem do sujeito oculto, do agente do passivo divino ou do referente de um pronome.">termo implícito</span>';

function cadeiaHtml(cadeia) {
  const partes = [lemaLink(cadeia[0][0])];
  cadeia.forEach(([, rel, para]) => {
    partes.push(`<span class="rel" data-rel="${rel}" tabindex="0" data-dica="${esc(relDef(rel))}">${esc(relRotulo(rel))}</span>`, lemaLink(para));
  });
  return `<div class="cadeia">${partes.join('')}</div>`;
}

function urlContestar(it) {
  const cadeia = [it.cadeia[0][0], ...it.cadeia.flatMap(([, r, p]) => [r, p])].join(' -> ');
  const corpo = `Relação: ${it.id}\nPassagem: ${it.ref} (${it.forma_gr})\nCadeia: ${cadeia}\nEvidência anotada: ${it.evidencia}\n\nO que está errado e por quê (com o grego):\n`;
  return `${D.contestar_url}?title=${encodeURIComponent(`synesis_nt: contestação de ${it.ref} — ${cadeia}`)}&body=${encodeURIComponent(corpo)}`;
}

/** Uma glosa de margem: a relação, a evidência, o histórico e a contestação. */
function entrada(it) {
  const hist = it.historico?.length
    ? `<p class="historico">Corrigida: ${it.historico.map((h) => `${esc(h.rodada)} (${esc(h.motivo)})`).join('; ')}.</p>` : '';
  return `<div class="glosa-entrada" data-item="${esc(it.id)}">
      <div class="glosa-ref">${linkPassagem(it)} ${selo(it.polaridade)} <span lang="grc" class="rubrica">${esc(it.forma_gr)}</span>
        <span class="meta">“${esc(it.termo)}”</span> ${it.implicito ? marcaImpl : ''} ${marcaEstado(it.estado)}</div>
      ${cadeiaHtml(it.cadeia)}
      <details><summary>Evidência gramatical</summary>
        <div>${esc(it.evidencia)}</div>
        ${it.nota ? `<div class="nota">${esc(it.nota)}</div>` : ''}
      </details>
      ${hist}
      <a class="contestar" href="${esc(urlContestar(it))}" target="_blank" rel="noopener">Contestar esta relação</a>
    </div>`;
}

/** Glosas: cada trecho (português e grego lado a lado) aparece uma vez, com as suas relações na margem.
 *  semTexto: só as glosas, para a página da passagem, onde o texto inteiro já está no centro. */
function glosas(itens, opts = {}) {
  if (!itens.length) return '<p class="vazio">Nenhuma relação.</p>';
  if (opts.semTexto) return `<div class="glosas-margem">${itens.map(entrada).join('')}</div>`;
  const grupos = new Map();
  itens.forEach((it) => {
    const k = `${it.recorte}|${it.trecho_leitura}|${it.trecho_gr}`;
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(it);
  });
  return [...grupos.values()].map((g) => `<article class="glosa">
    <div class="glosa-texto">
      <p lang="pt">${esc(g[0].trecho_leitura)}</p>
      <p lang="grc">${marcarForma(g[0].trecho_gr, unicos(g.map((i) => i.forma_gr)))}</p>
    </div>
    <div class="glosa-margem">${g.map(entrada).join('')}</div>
  </article>`).join('');
}

/** Grego com as formas da família rubricadas (palavra a palavra, sem a pontuação). */
function marcarForma(texto, formas) {
  const alvo = new Set(formas.map((f) => f.normalize('NFC')));
  return String(texto || '').split(/(\s+)/).map((p) => {
    const nucleo = p.normalize('NFC').replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
    return alvo.has(nucleo) ? `<mark class="ocorrencia">${esc(p)}</mark>` : esc(p);
  }).join('');
}

/** Texto com os segmentos do trecho marcados (o trecho usa [...] entre segmentos). */
function marcarTrecho(texto, trecho, formas = []) {
  const segs = String(trecho || '').split('[...]').map((s) => s.trim().replace(/[.;,]+$/, '')).filter((s) => s.length > 2);
  const faixas = [];
  let desde = 0;
  for (const s of segs) {
    const p = texto.indexOf(s, desde);
    if (p >= 0) { faixas.push([p, p + s.length]); desde = p + s.length; }
  }
  if (!faixas.length) return formas.length ? marcarForma(texto, formas) : esc(texto);
  let html = '', pos = 0;
  for (const [a, b] of faixas) {
    html += (formas.length ? marcarForma(texto.slice(pos, a), formas) : esc(texto.slice(pos, a)))
      + `<mark class="trecho">${formas.length ? marcarForma(texto.slice(a, b), formas) : esc(texto.slice(a, b))}</mark>`;
    pos = b;
  }
  return html + (formas.length ? marcarForma(texto.slice(pos), formas) : esc(texto.slice(pos)));
}

/* ------------------------------------------------------------ dicas */

function ligarDicas() {
  const dica = $('#dica');
  const mostrar = (alvo, x, y) => {
    dica.textContent = alvo.getAttribute('data-dica');
    dica.hidden = false;
    const w = dica.offsetWidth, h = dica.offsetHeight;
    dica.style.left = `${Math.max(8, Math.min(x + 14, innerWidth - w - 8))}px`;
    dica.style.top = `${y + 18 + h > innerHeight ? y - h - 10 : y + 18}px`;
  };
  document.addEventListener('mouseover', (e) => {
    const alvo = e.target.closest('[data-dica]');
    if (alvo && alvo.getAttribute('data-dica')) mostrar(alvo, e.clientX, e.clientY); else dica.hidden = true;
  });
  document.addEventListener('focusin', (e) => {
    const alvo = e.target.closest('[data-dica]');
    if (alvo && alvo.getAttribute('data-dica')) { const r = alvo.getBoundingClientRect(); mostrar(alvo, r.left, r.bottom - 10); }
  });
  document.addEventListener('focusout', () => { dica.hidden = true; });
  document.addEventListener('scroll', () => { dica.hidden = true; }, { passive: true, capture: true });
}

/* ------------------------------------------------------------ barras */

function barras(linhas, opts = {}) {
  const max = Math.max(...linhas.map((l) => l.n), 1);
  return `<div class="barras">` + linhas.map((l) => `<div class="barra-item">
      <span class="nome">${l.html || esc(l.nome)}</span>
      <div class="barra-medida">
        <span class="barra-base"><span class="barra-trilho" style="width:${(l.n / max) * 100}%" data-dica="${esc(l.dica || `${l.nome}: ${l.n}`)}">
          ${(l.segs || [{ cls: 'barra-unica', n: l.n }]).map((s) => `<span class="seg ${s.cls}" style="flex:${s.n}"></span>`).join('')}
        </span></span>
        <span class="n">${l.n}</span>
      </div></div>`).join('') + '</div>';
}

const legendaPol = () => POLARIDADES.map((p) => `<span data-dica="${esc(polDef(p))}"><span class="amostra pol-${p}"></span>${p}</span>`).join('');

/* ------------------------------------------------------------ panorama */

function renderPanorama() {
  const c = D.contagens;
  $('#medidas').innerHTML = [
    [c.ocorrencias, 'ocorrências da família'], [c.recortes, 'passagens'],
    [c.relacoes, 'relações gramaticais'], [c.lemas, 'lemas gregos no mapa'],
  ].map(([n, t]) => `<dt>${n}</dt><dd>${t}</dd>`).join('')
    + `<dd class="sep"></dd><dd class="nota">Em ${c.livros} dos 27 livros. Anotação por IA, conferida por programa e corrigida à mão em ${c.revisoes} pontos registrados.</dd>`;

  const p = D.perguntas.find((q) => q.id === 'concede');
  const hs = p.linhas.flatMap((l) => l.hops);
  $('#pergunta-destaque').innerHTML = `<section class="destaque">
      <h2>${esc(p.titulo)}</h2>
      <p class="resposta">${esc(p.resposta)}</p>
      <p class="acao"><a class="botao" href="#/perguntas">Ver todas as perguntas</a>
        <a class="botao secundario" href="#/proposicoes">Ler as proposições</a></p>
      <div class="glosas-lista">${glosas(itensDeHops(hs).filter((i) => i.cadeia.some(([, r]) => r === 'CONCEDE')))}</div>
    </section>`;

  const porLema = (f) => ix.ocorrencias.filter((o) => o.lema === f);
  $('#graf-polaridade').innerHTML = barras(D.familia.map((f) => {
    const occ = porLema(f);
    return { nome: f, n: occ.length, html: lemaLink(f),
      dica: `${D.lemas[f].lema_gr}: ` + POLARIDADES.map((q) => `${occ.filter((o) => o.polaridade === q).length} ${q}`).join(', '),
      segs: POLARIDADES.map((q) => ({ cls: `pol-${q}`, n: occ.filter((o) => o.polaridade === q).length })).filter((s) => s.n) };
  }));
  $('#legenda-polaridade').innerHTML = legendaPol();
  $('#tab-polaridade').innerHTML = `<table><thead><tr><th>Lema</th>${POLARIDADES.map((q) => `<th class="num">${q}</th>`).join('')}<th class="num">total</th></tr></thead><tbody>
    ${D.familia.map((f) => `<tr><td lang="grc">${esc(D.lemas[f].lema_gr)}</td>${POLARIDADES.map((q) => `<td class="num">${porLema(f).filter((o) => o.polaridade === q).length}</td>`).join('')}<td class="num">${porLema(f).length}</td></tr>`).join('')}
    </tbody></table>`;

  $('#traducoes').innerHTML = D.familia.map((f) => {
    const cont = new Map();
    porLema(f).forEach((o) => { const t = (o.termo || '').toLowerCase(); cont.set(t, (cont.get(t) || 0) + 1); });
    const termos = [...cont.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt'))
      .map(([t, n]) => `<span class="termo">${esc(t)}<b>${n}</b></span>`).join('');
    return `<div class="traducao-linha"><span class="lema-tit">${lemaLink(f, { semGlosa: true })}</span><span class="termos">${termos}</span></div>`;
  }).join('');

  const porLivro = new Map();
  ix.ocorrencias.forEach((o) => { const r = ix.recorte.get(o.recorte); porLivro.set(r.livro_nome, (porLivro.get(r.livro_nome) || 0) + 1); });
  const ausentes = D.grupos.filter((g) => !g.livros.some((l) => D.recortes.some((r) => r.livro === l))).map((g) => g.nome);
  $('#graf-livros').innerHTML = barras([...porLivro.entries()].map(([nome, n]) => {
    const livro = D.recortes.find(r => r.livro_nome === nome).livro;
    return { nome, n, html:`<a href="#/evidencias/livro/${encodeURIComponent(livro)}">${esc(nome)}</a>` };
  }))
    + `<p class="nota-bloco">Nenhuma ocorrência: ${esc(ausentes.join('; '))}. Ver <a href="#/perguntas/ausencias">Onde a família não aparece?</a></p>`;
}

/* ------------------------------------------------------------ perguntas */

function renderPerguntas(id) {
  const p = D.perguntas.find((q) => q.id === id) || D.perguntas[0];
  $('#lista-perguntas').innerHTML = D.perguntas.map((q) => `<li><a class="item" href="#/perguntas/${q.id}" ${q.id === p.id ? 'aria-current="true"' : ''}>${esc(q.titulo)}</a></li>`).join('');
  let corpo = '';
  if (p.tipo === 'relacao') {
    corpo = p.linhas.map((l) => {
      const hs = l.hops.map((h) => ix.hop.get(h));
      return `<details class="vizinho"><summary>${lemaLink(l.lema)}
          <span class="refs">${esc(refsDeHops(hs).join('; '))}</span>
          ${l.so_implicito ? marcaImpl : ''}
          <span class="conta">${plural(l.n_passagens, 'passagem', 'passagens')}</span></summary>
        <div class="glosas-lista">${glosas(itensDeHops(l.hops))}</div></details>`;
    }).join('') || '<p class="vazio">Nenhuma relação deste tipo.</p>';
    if (p.segunda_ordem.length) {
      corpo += `<section class="segunda-ordem"><h3>Em segunda ordem</h3>
        <p class="explicacao">A mesma relação dentro de uma cadeia de três termos, quando não toca a família: por exemplo, o endurecimento que impede o entender reside no coração.</p>
        <div class="glosas-lista">${glosas(itensDeHops(p.segunda_ordem))}</div></section>`;
    }
  } else if (p.tipo === 'polaridade') {
    corpo = `<div class="bloco">${barras(D.familia.map((f) => {
      const c = p.por_lema[f] || {};
      const n = POLARIDADES.reduce((t, q) => t + (c[q] || 0), 0);
      return { nome: f, n, html: lemaLink(f), dica: POLARIDADES.map((q) => `${c[q] || 0} ${q}`).join(', '),
        segs: POLARIDADES.map((q) => ({ cls: `pol-${q}`, n: c[q] || 0 })).filter((s) => s.n) };
    }))}<div class="legenda">${legendaPol()}</div></div>
    <table><thead><tr><th>Lema</th>${POLARIDADES.map((q) => `<th class="num">${q}</th>`).join('')}</tr></thead><tbody>
    ${D.familia.map((f) => `<tr><td>${lemaLink(f)}</td>${POLARIDADES.map((q) => `<td class="num">${p.por_lema[f]?.[q] || 0}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  } else if (p.tipo === 'transversalidade') {
    const nomes = Object.keys(D.lemas).filter((n) => !isFam(n) && D.lemas[n].n_passagens >= 2)
      .sort((a, b) => D.lemas[b].n_passagens - D.lemas[a].n_passagens || D.lemas[b].livros.length - D.lemas[a].livros.length || a.localeCompare(b));
    const nomeGrupo = (g) => D.grupos.find((x) => x.id === g)?.nome || g;
    corpo = `<table><thead><tr><th>Lema</th><th class="num">Passagens</th><th>Livros</th><th>Conjuntos</th><th>Liga-se a</th></tr></thead><tbody>
      ${nomes.map((n) => { const l = D.lemas[n]; return `<tr><td>${lemaLink(n)}</td><td class="num">${l.n_passagens}</td>
        <td>${esc(l.livros.join(', '))}</td><td>${esc(l.grupos.map(nomeGrupo).join('; '))}</td>
        <td>${l.familia_ligada.map((f) => lemaLink(f, { semGlosa: true })).join(' ')}</td></tr>`; }).join('')}</tbody></table>
      <p class="nota-bloco">Lemas em duas passagens ou mais. Os demais aparecem numa passagem só.</p>`;
  } else if (p.tipo === 'ausencias') {
    corpo = `<h3>Livros sem nenhuma ocorrência</h3>
      ${D.grupos.map((g) => { const sem = g.livros.filter((l) => p.livros_sem.includes(l)); return sem.length ? `<p><b>${esc(g.nome)}:</b> ${esc(sem.map((l) => D.livros.find((x) => x.id === l).nome).join(', '))}</p>` : ''; }).join('')}
      <h3>Combinações que o corpus não tem</h3>
      <p class="explicacao">Lemas da família que ocorrem, mas nunca nesta relação.</p>
      <ul>${p.combinacoes_sem.map((c) => `<li>${lemaLink(c.lema)}: nenhuma relação <i>${esc(relRotulo(c.rel))}</i></li>`).join('')}</ul>`;
  }
  $('#detalhe-pergunta').innerHTML = `<div class="pergunta-cab"><h2>${esc(p.titulo)}</h2></div>
    <p class="resposta">${esc(p.resposta)}</p><p class="explicacao">${esc(p.explicacao)}</p>
    ${p.rel ? `<a class="botao secundario no-mapa" href="#/mapa/${p.rel}">Ver no mapa semântico →</a>` : ''}${corpo}`;
}

/* ------------------------------------------------------------ proposições */

const filtroProp = { min: 1, lema: '', rel: '' };

function renderProposicoes() {
  const rels = unicos(D.proposicoes.map((p) => p.rel));
  $('#filtros-proposicoes').innerHTML = `
    <div class="grupo-filtro"><span>Passagens</span>${[[1, 'todas'], [2, '2 ou mais'], [3, '3 ou mais']].map(([v, t]) => `<button class="chip" data-min="${v}" aria-pressed="${filtroProp.min === v}">${t}</button>`).join('')}</div>
    <div class="grupo-filtro"><span>Lema da família</span><button class="chip" data-lema="" aria-pressed="${!filtroProp.lema}">todos</button>${D.familia.map((f) => `<button class="chip" data-lema="${f}" aria-pressed="${filtroProp.lema === f}"><span lang="grc">${esc(D.lemas[f].lema_gr)}</span></button>`).join('')}</div>
    <label class="campo"><span>Relação</span><select id="prop-rel"><option value="">todas</option>${rels.map((r) => `<option value="${r}"${filtroProp.rel === r ? ' selected' : ''}>${esc(relRotulo(r))}</option>`).join('')}</select></label>`;
  $$('[data-min]', $('#filtros-proposicoes')).forEach((b) => b.addEventListener('click', () => { filtroProp.min = +b.dataset.min; renderProposicoes(); }));
  $$('[data-lema]', $('#filtros-proposicoes')).forEach((b) => b.addEventListener('click', () => { filtroProp.lema = b.dataset.lema; renderProposicoes(); }));
  $('#prop-rel').addEventListener('change', (e) => { filtroProp.rel = e.target.value; renderProposicoes(); });
  const lista = D.proposicoes.filter((p) => p.n_passagens >= filtroProp.min
    && (!filtroProp.lema || p.de === filtroProp.lema || p.para === filtroProp.lema) && (!filtroProp.rel || p.rel === filtroProp.rel));
  const termo = (n, txt) => `<a href="#/lemas/${encodeURIComponent(n)}" class="${isFam(n) ? 'fam' : ''}" style="color:inherit;text-decoration:none">${esc(txt)}</a> <span class="gr" lang="grc">${esc(D.lemas[n].lema_gr)}</span>`;
  $('#lista-proposicoes').innerHTML = `<p class="meta">${plural(lista.length, 'proposição', 'proposições')}.</p>` + lista.map((p) => `
    <details class="prop" data-rel="${p.rel}"><summary>
      <span class="prop-frase"><span class="${isFam(p.de) ? 'fam' : ''}">${termo(p.de, p.frase[0])}</span>
        <span class="rel" data-dica="${esc(relDef(p.rel))}">${esc(p.frase[1])}</span>
        <span class="${isFam(p.para) ? 'fam' : ''}">${termo(p.para, p.frase[2])}</span></span>
      <span class="prop-meta">${plural(p.n_passagens, 'passagem', 'passagens')}: ${esc(p.refs.join('; '))}
        ${Object.entries(p.polaridades).map(([q, n]) => selo(q, `${n} ${q}`)).join('')}
        ${p.so_implicito ? marcaImpl : ''}</span>
    </summary><div class="glosas-lista">${glosas(itensDeHops(p.hops))}</div></details>`).join('');
}

/* ------------------------------------------------------------ configurações */

function descreverElemento(e) {
  const alvo = (v) => (v === 'familia' ? 'a família <span lang="grc" class="rubrica">σύνεσις</span>'
    : v ? v.map((n) => `<span lang="grc">${esc(D.lemas[n]?.lema_gr || n)}</span>`).join(', ') : 'qualquer lema');
  return `<b>${esc(e.rotulo)}</b>${e.nucleo ? ' <span class="meta">(núcleo)</span>' : ''}: ${alvo(e.de)} <i>${esc(relRotulo(e.rel))}</i> ${alvo(e.para)}${e.polaridade ? `; polaridade ${esc(e.polaridade.join(' ou '))}` : ''}`;
}

/* ------------------------------------------------------------ matriz */

const filtroMatriz = { colunas: 'grupos', celula: null };

function linhasMatriz() {
  const prim = D.hops.filter((h) => h.ordem === 1);
  const chave = (h) => `${h.rel}|${D.template.relacoes[h.rel].simetrica ? '*' : ladoFamilia(h)}`;
  return SECOES.filter(([r, l]) => prim.some((h) => chave(h) === `${r}|${l}`)).map(([r, l, t]) => ({ k: `${r}|${l}`, rel: r, titulo: t, hops: prim.filter((h) => chave(h) === `${r}|${l}`) }));
}

function renderMatriz() {
  const modos = [['grupos', 'Conjuntos de escritos'], ['livros', 'Livros'], ['familia', 'Lemas da família']];
  $('#filtros-matriz').innerHTML = `<a class="botao secundario" href="#/comparar/dupla">Comparar dois livros →</a><div class="grupo-filtro"><span>Colunas</span>${modos.map(([v, t]) => `<button class="chip" data-col="${v}" aria-pressed="${filtroMatriz.colunas === v}">${t}</button>`).join('')}</div>`;
  $$('[data-col]', $('#filtros-matriz')).forEach((b) => b.addEventListener('click', () => { filtroMatriz.colunas = b.dataset.col; filtroMatriz.celula = null; renderMatriz(); }));
  const presentes = new Set(D.recortes.map((r) => r.livro));
  let cols;
  if (filtroMatriz.colunas === 'grupos') cols = D.grupos.map((g) => ({ id: g.id, nome: g.nome, casa: (h) => h.grupo === g.id, occ: ix.ocorrencias.filter((o) => ix.recorte.get(o.recorte).grupo === g.id).length }));
  else if (filtroMatriz.colunas === 'livros') cols = D.livros.filter((l) => presentes.has(l.id)).map((l) => ({ id: l.id, nome: l.id, dica: l.nome, casa: (h) => h.livro === l.id, occ: ix.ocorrencias.filter((o) => ix.recorte.get(o.recorte).livro === l.id).length }));
  else cols = D.familia.map((f) => ({ id: f, nome: D.lemas[f].lema_gr, grego: true, casa: (h) => h.lema === f, occ: ix.ocorrencias.filter((o) => o.lema === f).length }));
  const linhas = linhasMatriz();
  const conta = (l, c) => l.hops.filter(c.casa);
  const max = Math.max(1, ...linhas.flatMap((l) => cols.map((c) => conta(l, c).length)));
  const rampa = (n) => `var(--seq-${Math.min(6, 1 + Math.ceil((n / max) * 5))})`;
  $('#matriz').innerHTML = `<thead><tr><th>Relação do entendimento</th>${cols.map((c) => `<th${c.dica ? ` data-dica="${esc(c.dica)}"` : ''}>${c.grego ? `<span lang="grc">${esc(c.nome)}</span>` : esc(c.nome)}<small>${plural(c.occ, 'ocorrência')}</small></th>`).join('')}</tr></thead>
    <tbody>${linhas.map((l) => `<tr><th class="linha" scope="row" data-dica="${esc(relDef(l.rel))}">${esc(l.titulo)}<small>${esc(relRotulo(l.rel))}</small></th>
      ${cols.map((c) => { const n = conta(l, c).length; const k = `${l.k}#${c.id}`;
        if (!c.occ) return '<td class="zero zero-col" aria-label="sem ocorrência"></td>';
        if (!n) return '<td class="zero">·</td>';
        const nivel = Math.min(6, 1 + Math.ceil((n / max) * 5));
        return `<td class="celula"><button type="button" data-k="${esc(k)}" style="background:${rampa(n)}" ${nivel >= 4 ? 'data-escuro' : ''} aria-pressed="${filtroMatriz.celula === k}" aria-label="${esc(`${l.titulo}, ${c.dica || c.nome}: ${n}`)}">${n}</button></td>`; }).join('')}</tr>`).join('')}</tbody>`;
  const vazias = cols.filter((c) => !c.occ).map((c) => c.nome);
  $('#matriz-nota').textContent = `Relações de primeira ordem (que tocam um lema da família), contadas uma vez por ocorrência. Tom mais escuro, mais relações.${vazias.length ? ` Colunas hachuradas não têm nenhuma ocorrência da família: ${vazias.join('; ')}.` : ''}${filtroMatriz.colunas === 'grupos' ? ' Efésios, Colossenses e 2 Timóteo seguem a atribuição a Paulo do próprio texto.' : ''}`;
  const abrir = (k) => {
    filtroMatriz.celula = k;
    $$('#matriz [data-k]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === k)));
    if (!k) { $('#matriz-detalhe').innerHTML = ''; return; }
    const [lk, cid] = k.split('#');
    const l = linhas.find((x) => x.k === lk), c = cols.find((x) => x.id === cid);
    if (!l || !c) return;
    const hs = conta(l, c);
    $('#matriz-detalhe').innerHTML = `<h2>${esc(l.titulo)} · ${c.grego ? `<span lang="grc">${esc(c.nome)}</span>` : esc(c.dica || c.nome)}</h2><div class="glosas-lista">${glosas(itensDeHops(hs.map((h) => h.id)))}</div>`;
  };
  $$('#matriz [data-k]').forEach((b) => b.addEventListener('click', () => abrir(filtroMatriz.celula === b.dataset.k ? null : b.dataset.k)));
  abrir(filtroMatriz.celula);
}

/* ------------------------------------------------------------ caminhos */

function grafoNaoDirigido() {
  const viz = new Map();
  const arestas = new Map();
  D.hops.forEach((h) => {
    if (h.de === h.para) return;
    const k = [h.de, h.para].sort().join('|');
    if (!arestas.has(k)) arestas.set(k, []);
    arestas.get(k).push(h);
    for (const [a, b] of [[h.de, h.para], [h.para, h.de]]) {
      if (!viz.has(a)) viz.set(a, new Set());
      viz.get(a).add(b);
    }
  });
  return { viz, arestas };
}

function caminhosMaisCurtos(de, ate, limite = 12) {
  const { viz, arestas } = grafoNaoDirigido();
  const dist = new Map([[de, 0]]);
  const pais = new Map([[de, []]]);
  const fila = [de];
  while (fila.length) {
    const u = fila.shift();
    if (u === ate) break;
    for (const v of viz.get(u) || []) {
      if (!dist.has(v)) { dist.set(v, dist.get(u) + 1); pais.set(v, [u]); fila.push(v); }
      else if (dist.get(v) === dist.get(u) + 1) pais.get(v).push(u);
    }
  }
  if (!dist.has(ate)) return { caminhos: [], arestas };
  const caminhos = [];
  const voltar = (n, rota) => {
    if (caminhos.length >= limite) return;
    if (n === de) { caminhos.push([de, ...rota]); return; }
    for (const p of pais.get(n)) voltar(p, [n, ...rota]);
  };
  voltar(ate, []);
  return { caminhos, arestas };
}

function renderCaminhos(arg) {
  const nomes = Object.keys(D.lemas).sort((a, b) => (isFam(b) - isFam(a)) || glosaCurta(a).localeCompare(glosaCurta(b), 'pt'));
  const opcao = (n, sel) => `<option value="${n}"${n === sel ? ' selected' : ''}>${esc(glosaCurta(n))} · ${esc(D.lemas[n].lema_gr)}</option>`;
  const [a0, b0] = arg ? arg.split('..') : ['theos', 'kardia'];
  const de = D.lemas[a0] ? a0 : 'theos', ate = D.lemas[b0] ? b0 : 'kardia';
  $('#caminho-de').innerHTML = nomes.map((n) => opcao(n, de)).join('');
  $('#caminho-ate').innerHTML = nomes.map((n) => opcao(n, ate)).join('');
  if (de === ate) { $('#caminhos').innerHTML = '<p class="vazio">Escolha dois lemas diferentes.</p>'; return; }
  const { caminhos, arestas } = caminhosMaisCurtos(de, ate);
  if (!caminhos.length) { $('#caminhos').innerHTML = `<p class="vazio">Nenhum caminho liga ${esc(glosaCurta(de))} a ${esc(glosaCurta(ate))} no mapa.</p>`; return; }
  const passos = caminhos[0].length - 1;
  $('#caminhos').innerHTML = `<p class="resposta">${plural(caminhos.length, 'caminho mais curto', 'caminhos mais curtos')}, de ${plural(passos, 'passo')}${caminhos.length >= 12 ? ' (mostrando os 12 primeiros)' : ''}.</p>`
    + caminhos.map((cam, i) => {
      const etapas = cam.slice(1).map((n, k) => arestas.get([cam[k], n].sort().join('|')));
      const recsDe = (hs) => unicos(hs.map((h) => h.recorte));
      const comuns = etapas.reduce((acc, hs) => acc.filter((r) => recsDe(hs).includes(r)), recsDe(etapas[0]));
      const refRec = (rs) => rs.map((r) => ix.recorte.get(r).referencia).join('; ');
      const tipo = comuns.length
        ? `<span class="tipo-caminho escrito">escrito numa só passagem: ${esc(refRec(comuns))}</span>`
        : '<span class="tipo-caminho construido" tabindex="0" data-dica="Nenhuma passagem sustenta o caminho inteiro. Cada passo é uma relação do texto; a junção entre passagens diferentes é construída pela leitura.">ligação construída entre passagens</span>';
      const frase = (h) => `${lemaLink(h.de)} <i class="rel" data-rel="${h.rel}" data-dica="${esc(relDef(h.rel))}">${esc(relRotulo(h.rel))}</i> ${lemaLink(h.para)}`;
      const passosHtml = etapas.map((hs, k) => {
        const porRel = new Map();
        hs.forEach((h) => { const kk = `${h.de}|${h.rel}|${h.para}`; if (!porRel.has(kk)) porRel.set(kk, []); porRel.get(kk).push(h); });
        const linhas = [...porRel.values()].map((g) => `<li>${frase(g[0])} <span class="meta">${esc(refsDeHops(g).join('; '))}</span></li>`).join('');
        let juncao = '';
        if (k > 0) {
          const juntos = recsDe(etapas[k - 1]).filter((r) => recsDe(hs).includes(r));
          juncao = juntos.length
            ? `<li class="juncao">mesma passagem (${esc(refRec(juntos))})</li>`
            : '<li class="juncao construida">junção construída: este passo vem de outra passagem</li>';
        }
        return `${juncao}<li class="passo"><span class="passo-n">${k + 1}</span><ul>${linhas}</ul></li>`;
      }).join('');
      // The shortest path is undirected. Display every verb in its annotated direction.
      const resumo = cam.map((n, k) => {
        const termo = `<span class="no-caminho ${isFam(n) ? 'central' : ''}">${esc(glosaCurta(n))}<span lang="grc">${esc(D.lemas[n].lema_gr)}</span></span>`;
        if (!k) return termo;
        const ligacoes = unicos(etapas[k-1].map(h => {
          const direcao = D.template.relacoes[h.rel].simetrica ? 'mutua' : h.de === cam[k-1] ? 'ida' : 'volta';
          return `<span class="arco ${direcao}" data-rel="${h.rel}">${esc(relRotulo(h.rel))}<i aria-hidden="true"></i><span class="so-leitor">${direcao==='ida'?'para a direita':direcao==='volta'?'para a esquerda':'simétrica'}</span></span>`;
        }));
        return `<span class="arcos">${ligacoes.join('')}</span>${termo}`;
      }).join('');
      return `<details class="caminho"${i === 0 ? ' open' : ''}><summary class="caminho-cab"><span class="passos-resumo">${resumo}</span><span class="status-caminho">${tipo}<span class="seta-caminho" aria-hidden="true"></span></span></summary>
        <ol class="passos">${passosHtml}</ol>
        <div class="glosas-lista">${glosas(itensDeHops(etapas.flat().map((h) => h.id)))}</div></details>`;
    }).join('');
}

/* ------------------------------------------------------------ grafo */

const corVar = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

function esperarCytoscape(destino, refazer) {
  if (typeof cytoscape !== 'undefined') return true;
  if (document.readyState !== 'complete') {
    destino.innerHTML = '<p class="vazio">Preparando a visualização…</p>';
    window.addEventListener('load', refazer, { once: true });
  } else destino.innerHTML = '<p class="vazio">Visualização de rede indisponível.</p>';
  return false;
}

function montarGrafo(destino, hops, opts = {}) {
  if (!destino) return null;
  if (!esperarCytoscape(destino, () => montarGrafo(destino, hops, opts))) return null;
  destino._cy?.destroy();
  destino._cy = null;
  if (!hops.length) { destino.innerHTML = '<p class="vazio">Nenhuma relação com estes filtros.</p>'; return null; }
  const m = new Map();
  hops.forEach((h) => {
    const sim = D.template.relacoes[h.rel]?.simetrica;
    const k = `${h.de}|${h.rel}|${h.para}|${h.polaridade}`;
    if (!m.has(k)) m.set(k, { de: h.de, para: h.para, rel: h.rel, pol: h.polaridade, sim, n: 0 });
    m.get(k).n += 1;
  });
  const as = [...m.values()];
  const grau = new Map();
  as.forEach((a) => { grau.set(a.de, (grau.get(a.de) || 0) + a.n); grau.set(a.para, (grau.get(a.para) || 0) + a.n); });
  const todos = [...grau.keys()];
  const els = todos.map((n) => ({ data: {
    id: n, rotulo: `${D.lemas[n]?.lema_gr || n}\n${glosaCurta(n)}`,
    tam: isFam(n) ? 44 + Math.sqrt(grau.get(n) || 1) * 4 : 40 + Math.min(Math.sqrt(grau.get(n) || 1) * 3, 12),
    icone: isFam(n) ? `icones/${n === 'asynetos' ? 'familia-negada' : 'familia'}.svg` : D.lemas[n]?.icone ? `icones/${D.lemas[n].icone}.svg` : '',
    familia: isFam(n) ? 1 : 0 } }))
    .concat(as.map((a, i) => ({ data: { id: `e${i}`, source: a.de, target: a.para, pol: a.pol, rel: a.rel, sim: a.sim ? 1 : 0,
      rotulo: relRotulo(a.rel) + (a.n > 1 ? ` ×${a.n}` : ''), peso: Math.min(1.4 + Math.log2(a.n) * 1.2, 5) } })));
  destino.innerHTML = '';
  destino.style.height = '';
  const fonte = '"Cardo", Georgia, serif';
  const estilo = [
    { selector: 'node', style: { width: 'data(tam)', height: 'data(tam)', 'background-color': corVar('--folha'),
      shape: 'round-rectangle', 'corner-radius': 9,
      'border-color': corVar('--tinta-3'), 'border-width': 1.2, label: 'data(rotulo)', 'text-wrap': 'wrap', 'text-max-width': 104,
      'font-family': fonte, 'font-size': 15, color: corVar('--tinta'), 'text-valign': 'bottom', 'text-margin-y': 8, 'line-height': 1.12, 'min-zoomed-font-size': 9,
      'text-background-color': corVar('--folha'), 'text-background-opacity': 0.8, 'text-background-padding': 1 } },
    { selector: 'node[icone != ""]', style: { 'background-image': 'data(icone)', 'background-fit': 'none',
      'background-width': '70%', 'background-height': '70%', 'background-clip': 'none' } },
    { selector: 'node[familia = 1][icone != ""]', style: { 'background-width': '58%', 'background-height': '58%' } },
    { selector: 'node[familia = 1]', style: { shape: 'ellipse', 'border-style': 'double',  'background-color': corVar('--rubrica-fundo'), 'border-color': corVar('--rubrica'),
      'border-width': 5, 'font-size': 20, 'font-weight': 'bold', color: corVar('--rubrica'), 'min-zoomed-font-size': 0 } },
    { selector: 'edge', style: { width: 'data(peso)', 'curve-style': 'bezier', 'target-arrow-shape': 'triangle', 'arrow-scale': 0.95,
      label: 'data(rotulo)', 'font-size': 11, 'font-family': '"Fira Sans", sans-serif', color: corVar('--tinta-2'),
      'text-opacity': 0, 'text-rotation': 'autorotate', 'min-zoomed-font-size': 9,
      'text-background-color': corVar('--folha'), 'text-background-opacity': 0.85, 'text-background-padding': 1 } },
    ...POLARIDADES.map((p) => ({ selector: `edge[pol = "${p}"]`, style: { 'line-color': corVar(`--pol-${p}`),
      'target-arrow-color': corVar(`--pol-${p}`), 'line-style': TRACO[p] || 'solid' } })),
    { selector: 'edge[sim = 1]', style: { 'target-arrow-shape': 'none' } },
    { selector: '.apagado', style: { opacity: 0.12 } },
    { selector: 'edge.rotulada', style: { 'text-opacity': 1 } },
  ];
  const cy = cytoscape({
    container: destino, pixelRatio: Math.max(1.5, window.devicePixelRatio), elements: els, minZoom: 0.1, maxZoom: 2.5, style: estilo,
    layout: { name: 'cose', animate: false, randomize: false, nodeDimensionsIncludeLabels: true, nodeRepulsion: () => 900000,
          idealEdgeLength: () => 120, nodeOverlap: 30, gravity: 0.5, numIter: 2500, componentSpacing: 80,
          boundingBox: { x1: 0, y1: 0, w: Math.max(destino.clientWidth, 600) * 1.35, h: Math.max(destino.clientHeight, 400) * 1.35 } },
  });
  cy.fit(undefined, 44);
  if (cy.zoom() > 1.3) { cy.zoom(1.3); cy.center(); }
  if (cy.edges().length <= 24) cy.edges().addClass('rotulada');
  let fixo = null;
  const destacar = (no) => {
    cy.elements().removeClass('apagado');
    if (cy.edges().length > 24) cy.edges().removeClass('rotulada');
    if (no) { cy.elements().not(no.closedNeighborhood()).addClass('apagado'); no.connectedEdges().addClass('rotulada'); }
  };
  cy.on('mouseover', 'node', (e) => destacar(e.target));
  cy.on('mouseout', 'node', () => destacar(fixo));
  cy.on('tap', 'node', (e) => { fixo = fixo && fixo.same(e.target) ? null : e.target; destacar(fixo); opts.aoTocar?.(fixo?.id()); });
  cy.on('tap', (e) => { if (e.target === cy) { fixo = null; destacar(null); opts.aoTocar?.(null); } });
  cy.on('dbltap', 'node', (e) => { location.hash = `#/lemas/${encodeURIComponent(e.target.id())}`; });
  destino._cy = cy;
  return cy;
}

function legendaCategorias() {
  return '<span class="leg-titulo">Categorias de leitura (não são resultados do texto):</span>' + (D.categorias || []).filter((c) => c.id !== 'familia').map((c) => `<span data-dica="${esc(c.descricao)}"><img class="icone-leg" src="icones/${esc(c.id)}.svg" alt="">${esc(c.descricao.split('(')[0].trim())}</span>`).join('');
}

function legendaGrafo() {
  return POLARIDADES.map((p) => `<span data-dica="${esc(polDef(p))}"><span class="traco" style="border-top-color:var(--pol-${p});border-top-style:${TRACO[p] || 'solid'}"></span>${p}</span>`).join('')
    + '<span><span class="no-amostra" style="border-color:var(--rubrica);background:var(--rubrica-fundo)"></span>lema da família</span><span>Relações simétricas sem seta.</span>';
}

/* ------------------------------------------------------------ mapa */

const filtroMapa = { pols: new Set(POLARIDADES), rel: '' };
function renderRede() {
  const hs = D.hops.filter(h => filtroMapa.pols.has(h.polaridade) && (!filtroMapa.rel || h.rel === filtroMapa.rel));
  const nos = unicos(hs.flatMap(h=>[h.de,h.para])).sort((a,b)=>glosaCurta(a).localeCompare(glosaCurta(b),'pt'));
  $('#filtros-mapa').innerHTML = `
    <div class="grupo-filtro"><span>Polaridade</span>${POLARIDADES.map(p => `<button class="chip" data-pol="${p}" aria-pressed="${filtroMapa.pols.has(p)}">${p}</button>`).join('')}</div>
    <label class="campo"><span>Relação</span><select id="filtro-rel"><option value="">Todas as relações</option>${Object.keys(D.template.relacoes).map(r => `<option value="${r}" ${filtroMapa.rel===r?'selected':''}>${esc(relRotulo(r))}</option>`).join('')}</select></label>
    <label class="campo"><span>Localizar na rede</span><select id="filtro-no"><option value="">Escolha um lema</option>${nos.map(n=>`<option value="${n}">${esc(glosaCurta(n))} · ${esc(D.lemas[n].lema_gr)}</option>`).join('')}</select></label>
    <button class="botao secundario" id="rede-limpar">Restaurar</button>`;
  for (const b of $$('#filtros-mapa [data-pol]')) b.onclick=()=>{
    const p=b.dataset.pol;
    if(filtroMapa.pols.has(p)&&filtroMapa.pols.size>1) filtroMapa.pols.delete(p);
    else filtroMapa.pols.add(p);
    renderRede();
  };
  $('#filtro-rel').onchange=e=>{filtroMapa.rel=e.target.value;renderRede()};
  $('#rede-limpar').onclick=()=>{filtroMapa.rel='';filtroMapa.pols=new Set(POLARIDADES);renderRede()};
  $('#legenda-mapa').innerHTML = legendaGrafo() + '<span class="leg-quebra"></span>' + legendaCategorias();
  const total=`<h2>${plural(nos.length,'lema')} · ${plural(hs.length,'relação','relações')}</h2>`;
  const mostrar=n=>{
    $('#filtro-no').value=n||'';
    $('#mapa-lado').innerHTML=total+(n?noResumo(n)+`<a class="botao" href="#/explorar/${n}">Explorar por lema →</a>`:'<p>Selecione um lema na rede ou na lista para ver suas conexões.</p>');
  };
  mostrar(null);
  const cy=montarGrafo($('#grafo-mapa'),hs,{aoTocar:mostrar});
  for(const b of $$('.rede-zoom button')){
    b.disabled=!cy;
    b.onclick=()=>{
      const fator=Number(b.dataset.zoom);
      if(!fator)cy.fit(cy.elements(),44);
      else cy.zoom({level:cy.zoom()*fator,renderedPosition:{x:cy.width()/2,y:cy.height()/2}});
    };
  }
  if(!cy)return;
  $('#filtro-no').onchange=e=>{
    const n=e.target.value;
    if(!n){cy.emit('tap');cy.fit(cy.elements(),44);return}
    const no=cy.getElementById(n);
    no.emit('tap');
    cy.zoom(1.15);cy.center(no);
  };
}

function noResumo(n) {
  const l = D.lemas[n];
  if (!l) return '';
  const hs = ix.hopsLema.get(n) || [];
  const cat = (D.categorias || []).find((c) => c.id === l.categoria);
  return `<div class="no-resumo"><div class="cabeca-lema"><span class="grande${l.familia ? ' fam' : ''}" lang="grc" style="font-size:1.5rem">${esc(l.lema_gr)}</span><span class="translit">${esc(glosaCurta(n))}</span></div>
    ${cat && !l.familia ? `<p class="meta">Categoria de leitura: ${esc(cat.descricao.split('(')[0].trim())}</p>` : ''}
    <p class="definicao" style="font-size:1rem">${esc(l.definicao)}</p>
    <p class="meta">No corpus inteiro · ${plural(hs.length, 'relação', 'relações')} em ${esc(refsDeHops(hs).join('; '))} · <a href="#/lemas/${encodeURIComponent(n)}">Abrir o lema</a></p></div>`;
}

/* ------------------------------------------------------------ perfil */

function perfilDe(centros, pols) {
  const secoes = new Map();
  D.hops.forEach((h) => {
    if (!pols.has(h.polaridade)) return;
    const naDe = centros.has(h.de), naPara = centros.has(h.para);
    if (!naDe && !naPara) return;
    let lado;
    if (naDe && naPara) { if (h.de === h.para) return; lado = h.lema === h.de ? 'de' : 'para'; } else lado = naDe ? 'de' : 'para';
    const outro = lado === 'de' ? h.para : h.de;
    const k = `${h.rel}|${D.template.relacoes[h.rel]?.simetrica ? '*' : lado}`;
    if (!secoes.has(k)) secoes.set(k, new Map());
    const s = secoes.get(k);
    if (!s.has(outro)) s.set(outro, []);
    s.get(outro).push(h);
  });
  return secoes;
}

function htmlPerfil(centros, pols) {
  const secoes = perfilDe(centros, pols);
  const partes = [];
  for (const [rel, lado, titulo] of SECOES) {
    const s = secoes.get(`${rel}|${lado}`);
    if (!s) continue;
    const linhas = [...s.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
    const total = linhas.reduce((t, [, hs]) => t + hs.length, 0);
    partes.push(`<section class="perfil-secao" data-rel="${rel}"><h2>${esc(titulo)} <small data-dica="${esc(relDef(rel))}">${esc(relRotulo(rel))} · ${plural(total, 'relação', 'relações')}</small></h2>
      ${linhas.map(([outro, hs]) => {
        const cont = POLARIDADES.map((p) => [p, hs.filter((h) => h.polaridade === p).length]).filter(([, n]) => n);
        return `<details class="vizinho"><summary>${lemaLink(outro)} <span class="refs">${esc(refsDeHops(hs).join('; '))}</span>
            <span class="conta">${cont.map(([p, n]) => selo(p, `${n} ${p}`)).join(' ')}</span></summary>
          <div class="glosas-lista">${glosas(itensDeHops(hs.map((h) => h.id)))}</div></details>`;
      }).join('')}</section>`);
  }
  return partes.join('') || '<p class="vazio">Nenhuma relação com estes filtros.</p>';
}

const filtroPerfil = { alvo: 'familia', pols: new Set(POLARIDADES) };

function renderPerfil(alvo) {
  if (alvo && (alvo === 'familia' || isFam(alvo))) filtroPerfil.alvo = alvo;
  const opcoes = [['familia', 'toda a família'], ...D.familia.map((f) => [f, D.lemas[f].lema_gr])];
  $('#filtros-perfil').innerHTML = `
    <div class="grupo-filtro"><span>Lema</span>${opcoes.map(([v, t]) => `<a class="chip" href="#/perfil/${v}" aria-current="${filtroPerfil.alvo === v}"><span ${v === 'familia' ? '' : 'lang="grc"'}>${esc(t)}</span></a>`).join('')}</div>
    <div class="grupo-filtro"><span>Polaridade</span>${POLARIDADES.map((p) => `<button class="chip" data-pol="${p}" aria-pressed="${filtroPerfil.pols.has(p)}">${p}</button>`).join('')}</div>`;
  $$('[data-pol]', $('#filtros-perfil')).forEach((b) => b.addEventListener('click', () => {
    const p = b.dataset.pol;
    if (filtroPerfil.pols.has(p) && filtroPerfil.pols.size > 1) filtroPerfil.pols.delete(p); else filtroPerfil.pols.add(p);
    renderPerfil();
  }));
  const painel = $('#perfil');
  painel.innerHTML = htmlPerfil(new Set(filtroPerfil.alvo === 'familia' ? D.familia : [filtroPerfil.alvo]), filtroPerfil.pols);
  const secoes = $$('.perfil-secao', painel);
  if (!secoes.length) return;
  const seletor = document.createElement('label');
  seletor.className = 'campo';
  seletor.innerHTML = '<span>Relação</span><select><option value="">Todas as relações</option>'
    + secoes.map((s,i) => `<option value="${i}">${esc($('h2',s).firstChild.textContent.trim())}</option>`).join('') + '</select>';
  seletor.addEventListener('change', e => {
    secoes.forEach((s,i) => { s.hidden = e.target.value !== '' && i !== +e.target.value; });
  });
  $('#filtros-perfil').append(seletor);
}

/* ------------------------------------------------------------ lemas */

let lemaAtual = null;
const normTxt = (s) => (s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

function renderListaLemas() {
  const termo = normTxt($('#busca-lemas').value);
  const nomes = Object.keys(D.lemas).filter((n) => !termo || [n, D.lemas[n].lema_gr, D.lemas[n].glosa].some((x) => normTxt(x).includes(termo)));
  const item = (n) => `<li><button data-lema="${esc(n)}" ${n === lemaAtual ? 'aria-current="true"' : ''}>
      <span><span class="grego" lang="grc">${esc(D.lemas[n].lema_gr)}</span> <small>${esc(glosaCurta(n))}</small></span>
      <small>${D.lemas[n].n_passagens}</small></button></li>`;
  const fam = nomes.filter(isFam);
  const resto = nomes.filter((n) => !isFam(n)).sort((a, b) => D.lemas[b].n_passagens - D.lemas[a].n_passagens || a.localeCompare(b));
  $('#lista-lemas').innerHTML = (fam.length ? `<li class="grupo">Família <span lang="grc">σύνεσις</span></li>${fam.map(item).join('')}` : '')
    + (resto.length ? `<li class="grupo">Por nº de passagens</li>${resto.map(item).join('')}` : '') || '<li class="vazio">Nenhum lema encontrado.</li>';
  $$('[data-lema]', $('#lista-lemas')).forEach((b) => b.addEventListener('click', () => { location.hash = `#/lemas/${encodeURIComponent(b.dataset.lema)}`; }));
}

function renderLema(n) {
  if (!n || !D.lemas[n]) n = 'syniemi';
  lemaAtual = n;
  renderListaLemas();
  const l = D.lemas[n];
  const hs = ix.hopsLema.get(n) || [];
  const nomeGrupo = (g) => D.grupos.find((x) => x.id === g)?.nome || g;
  $('#ficha-lema').innerHTML = `
    <div class="ficha-topo">
      <div class="cabeca-lema"><span class="grande${l.familia ? ' fam' : ''}" lang="grc">${esc(l.lema_gr)}</span>
        <span class="translit">${esc(n)}</span>${l.codigo ? `<span class="meta">Strong ${esc(l.codigo)}</span>` : ''}</div>
      <div class="atalhos">
        ${l.familia ? `<a class="botao secundario" href="#/perfil/${n}">Perfil completo</a>` : ''}
        <a class="botao secundario" href="#/caminhos/${n}..${n==='synesis'?'kardia':'synesis'}">Traçar caminhos</a>
      </div>
    </div>
    <div class="trans-linha"><span>Na Almeida: ${esc(l.glosa)}</span><span>${plural(l.n_passagens,'passagem','passagens')}</span><span>${plural(hs.length,'relação','relações')}</span></div>
    <details class="lema-definicao"><summary>Definição e distribuição por livro</summary>
      <p class="definicao">${esc(l.definicao)}</p>
      <p><span class="selo-ia" tabindex="0" data-dica="Definição escrita por IA só a partir das relações do corpus, sem léxicos; corrigida em parte na revisão; ainda sem revisão do pesquisador.">definição gerada por IA · a revisar</span></p>
      <p class="meta">Livros: ${esc(l.livros.join(', '))} · ${esc(l.grupos.map(nomeGrupo).join('; '))}</p>
    </details>`;
  mapaLema.abrirFicha(n);
  $('#perfil-lema').innerHTML = htmlPerfil(new Set([n]), new Set(POLARIDADES));
}

/* ------------------------------------------------------------ passagens */

let passagemAtual = null;

function renderListaPassagens() {
  const livros = unicos(D.recortes.map((r) => r.livro));
  const i = D.recortes.findIndex((r) => r.id === passagemAtual);
  const ant = D.recortes[i - 1], prox = D.recortes[i + 1];
  $('#lista-passagens').innerHTML = `<label class="campo"><span>Passagem</span><select id="sel-passagem">
    ${livros.map((l) => `<optgroup label="${esc(D.recortes.find((r) => r.livro === l).livro_nome)}">${D.recortes.filter((r) => r.livro === l).map((r) => `<option value="${esc(r.id)}"${r.id === passagemAtual ? ' selected' : ''}>${esc(r.referencia)} · ${esc(r.ocorrencias.map((o) => o.forma_gr).join(' · '))}</option>`).join('')}</optgroup>`).join('')}
    </select></label>
    <span class="vizinhas">${ant ? `<a class="chip" href="#/passagens/${encodeURIComponent(ant.id)}">← ${esc(ant.referencia)}</a>` : ''}
      ${prox ? `<a class="chip" href="#/passagens/${encodeURIComponent(prox.id)}">${esc(prox.referencia)} →</a>` : ''}</span>`;
  $('#sel-passagem').addEventListener('change', (e) => { location.hash = `#/passagens/${encodeURIComponent(e.target.value)}`; });
}

function renderPassagem(id) {
  if (!id || !ix.recorte.has(id)) id = D.recortes[0].id;
  passagemAtual = id;
  renderListaPassagens();
  const r = ix.recorte.get(id);
  const itens = D.itens.filter((i) => i.recorte === id);
  const formas = r.ocorrencias.map((o) => o.forma_gr);
  const blocos = r.ocorrencias.map((o) => {
    const its = itens.filter((i) => i.ref === o.ref && i.forma_gr === o.forma_gr);
    const p = its[0];
    return `<div class="ocorrencia-cab"><h2>${esc(o.ref)} · <span lang="grc" class="rubrica">${esc(o.forma_gr)}</span> · “${esc(p?.termo || '')}”</h2> ${p ? selo(p.polaridade) : ''}</div>
      <p class="meta">Lema ${lemaLink(o.lema)} · Strong ${esc(o.codigo)} · morfologia ${esc(o.morfologia)} · ${plural(its.length, 'relação', 'relações')}</p>
      ${glosas(its, { semTexto: true })}`;
  }).join('');
  $('#detalhe-passagem').innerHTML = `
    <div class="passagem-cab"><h2>${esc(r.referencia)}</h2><p class="meta">${esc(r.livro_nome)} · toque numa glosa, ou passe o ponteiro, para ver no texto o trecho que a sustenta.</p></div>
    <div class="passagem-corpo"><div class="passagem-texto">
    <div class="texto-fixo" id="texto-passagem">
      <div class="bilingue">
        <div><p class="rotulo">Almeida Original</p><p class="texto" lang="pt" id="txt-pt">${esc(r.leitura)}</p></div>
        <div><p class="rotulo">Textus Receptus</p><p class="texto" lang="grc" id="txt-gr">${marcarForma(r.gr, formas)}</p></div>
      </div>
    </div>
    <details><summary>Contexto (${esc(r.contexto_referencia)})</summary>
      <div class="bilingue"><div><p class="texto" lang="pt">${esc(r.contexto_leitura)}</p></div>
      <div><p class="texto" lang="grc">${marcarForma(r.contexto_gr, formas)}</p></div></div></details>
    <p class="meta">Grego do Textus Receptus sem acentos, como no módulo CrossWire. As formas da família aparecem em destaque.</p>
    <a class="botao secundario" href="#/evidencias/${encodeURIComponent(id)}">Ver relações desta passagem →</a>
    </div><aside class="passagem-margem" aria-label="Glosas: as relações de cada ocorrência">${blocos}</aside></div>`;
  const texto = $('#texto-passagem');
  const focar = (it) => {
    if (!it) {
      $('#txt-pt').innerHTML = esc(r.leitura); $('#txt-gr').innerHTML = marcarForma(r.gr, formas);
      texto.classList.remove('foco-trecho'); return;
    }
    $('#txt-pt').innerHTML = marcarTrecho(r.leitura, it.trecho_leitura);
    $('#txt-gr').innerHTML = marcarTrecho(r.gr, it.trecho_gr, formas);
    requestAnimationFrame(() => texto.classList.add('foco-trecho'));
    if (matchMedia('(max-width: 860px)').matches) {
      const r0 = texto.getBoundingClientRect();
      if (r0.bottom < 60 || r0.top > innerHeight) texto.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  };
  $$('.glosa-entrada', $('#detalhe-passagem')).forEach((g) => {
    const it = ix.item.get(g.dataset.item);
    g.addEventListener('mouseenter', () => focar(it));
    g.addEventListener('mouseleave', () => focar(null));
    g.addEventListener('focusin', () => focar(it));
    g.addEventListener('click', (e) => { if (!e.target.closest('a, summary')) focar(it); });
  });
}

/* ------------------------------------------------------------ método */

function renderMetodo() {
  const c = D.contagens;
  const porRel = new Map();
  D.hops.forEach((h) => porRel.set(h.rel, (porRel.get(h.rel) || 0) + 1));
  $('#metodo').innerHTML = `
    <h1>Método e protocolo</h1>
    <p class="lead">${esc(D.projeto.descricao)}</p>
    <h2>Como ler as visualizações</h2>
    <p>O <a href="#/mapa">mapa semântico</a> agrupa os lemas por relação. As setas indicam a direção de leitura, e as linhas sem seta ligam termos em relação simétrica. Para facilitar a leitura, “é impedido por” aparece no mapa com os termos invertidos e o verbo “impede”.</p>
    <p>Em <a href="#/comparar">Comparar</a>, cada célula conta recortes distintos. A <a href="#/matriz">Matriz</a> conta relações anotadas. Um mesmo recorte pode conter mais de uma relação. Em <a href="#/caminhos">Caminhos</a>, as setas mostram a direção de cada relação, mesmo quando o percurso a atravessa em sentido contrário.</p>
    <p>Os símbolos e as categorias da <a href="#/explorar/rede">rede livre</a> orientam a leitura. As contagens e as relações provêm das anotações do corpus.</p>
    <h2>Decisões que sustentam o mapa</h2>
    <ul>
      <li><b>Os nós são lemas gregos do próprio texto.</b> Conceitos teológicos (iluminação, endurecimento judicial) não são nós: quando existem, aparecem como padrões de relações, e podem ser examinados em <a href="#/estudos">Estudos dirigidos</a>.</li>
      <li><b>As definições vêm só do uso no corpus</b>, sem léxicos (BDAG, Louw-Nida, Strong), grego clássico, filosofia ou teologia sistemática.</li>
      <li><b>As relações são gramaticais.</b> Cada uma tem um marcador verificável no grego: caso, preposição, conjunção, oração final, paralelismo.</li>
      <li><b>Cada relação guarda o trecho</b> português e grego que a fundamenta, copiado literalmente e conferido por programa.</li>
      <li><b>A polaridade separa entender de não entender.</b> É gramatical: a oração afirma, nega, pergunta ou ordena. É da ocorrência, não da relação.</li>
      <li><b>Termo implícito</b> só quando a gramática o exige: agente do passivo divino, sujeito oculto, referente de pronome.</li>
      <li><b>Unidade de análise:</b> o recorte. Palavras que estão só no contexto servem para identificar referentes e não viram nós.</li>
      <li><b>Primeira e segunda ordem.</b> A relação de primeira ordem toca um lema da família; a de segunda ordem está dentro do conteúdo ou da circunstância do entender (o endurecimento reside no coração). Cada relação conta uma vez por ocorrência.</li>
    </ul>
    <h2>Relações</h2>
    <table><thead><tr><th>Relação</th><th>Definição no template</th><th class="num">Nº</th></tr></thead><tbody>
      ${Object.entries(D.template.relacoes).map(([k, r]) => `<tr><td><a href="#/mapa/${k}"><b>${esc(r.rotulo)}</b></a><br><span class="meta">${esc(k)}</span></td><td>${esc(r.definicao)}</td><td class="num">${porRel.get(k) || 0}</td></tr>`).join('')}
    </tbody></table>
    <h2>Polaridade</h2>
    <table><tbody>${POLARIDADES.map((p) => `<tr><td>${selo(p)}</td><td>${esc(polDef(p))}</td></tr>`).join('')}</tbody></table>

    <h2>Protocolo</h2>
    <ol>
      <li><b>Corpus.</b> Os termos foram localizados pelos números de Strong no Textus Receptus (<span lang="grc">σύνεσις</span> G4907, <span lang="grc">συνίημι</span> G4920, <span lang="grc">συνετός</span> G4908, <span lang="grc">ἀσύνετος</span> G801): ${c.ocorrencias} ocorrências em ${c.recortes} recortes. Versículos contíguos formam um só recorte; cada recorte traz três versículos de contexto.</li>
      <li><b>Anotação.</b> O synesis-coder anotou cada recorte com o modelo DeepSeek V4 Pro, seguindo as instruções escritas no template (campo por campo, com exemplos certos e errados).</li>
      <li><b>Conferência por programa.</b> Toda ocorrência tem relação; toda relação passa pelo lema da ocorrência; nenhum pronome é nó; todo nó está no recorte ou é marcado implícito; todo trecho é cópia literal.</li>
      <li><b>Revisão manual em cinco rodadas</b>, com ${c.revisoes} correções registradas, cada uma com o motivo. A quinta leu todas as relações contra as regras do template; com ela, as relações anotadas passaram de 186 para 145. Cada glosa mostra se foi corrigida e por quê.</li>
      <li><b>Ontologia.</b> As definições dos ${c.lemas} lemas foram escritas por IA a partir das relações e corrigidas onde afirmavam relação inexistente. Ainda não foram revisadas pelo pesquisador.</li>
    </ol>

    <h2>Reaplicar e conferir</h2>
    <p>O protocolo de anotação está inteiro no template. As relações podem ser baixadas com a referência, o grego, a cadeia e a evidência; o texto da Almeida fica fora, porque não é redistribuível.</p>
    <div class="downloads">
      <a class="botao secundario" href="relacoes.csv" download>Relações (CSV)</a>
      <a class="botao secundario" href="relacoes.json" download>Relações (JSON)</a>
      <a class="botao secundario" href="synesis_nt.synt" download>Template de anotação (.synt)</a>
    </div>
    <h2>Contestar uma relação</h2>
    <p>Toda glosa tem o link <i>Contestar esta relação</i>. Ele abre um registro público no repositório do projeto, já preenchido com a passagem, a cadeia e a evidência; basta dizer o que está errado e por quê, com o grego. A contestação aceita entra na próxima rodada de revisão, com o motivo.</p>

    <h2>Limites</h2>
    <ul>
      <li><b>O mapa não é a Escritura.</b> É uma representação analítica: outra unidade de recorte, outro conjunto de relações ou outra regra de nó dariam outro mapa.</li>
      <li><b>Contagens pequenas.</b> ${c.ocorrencias} ocorrências em ${c.livros} livros. Diferenças entre conjuntos de escritos descrevem o corpus; não são tendência.</li>
      <li><b>Uma família de palavras.</b> <span lang="grc">γινώσκω</span>, <span lang="grc">νοῦς</span>, <span lang="grc">διάνοια</span> e outros termos do conhecer ficam fora. Ausência da família não é ausência do tema.</li>
      <li><b>Polaridade por ocorrência.</b> Em “para que não entendam e se convertam”, a negação alcança os dois termos; o grafo sozinho não registra isso, a evidência sim.</li>
      <li><b>Grego sem acentos</b>, como no módulo CrossWire do Textus Receptus.</li>
      <li><b>Septuaginta</b> fica para uma fase seguinte.</li>
    </ul>
    <h2>Fontes e direitos</h2>
    <ul>
      <li>Grego: Textus Receptus (1550/1894), módulo CrossWire TR 3.2, CC BY-NC-SA 4.0. Números de Strong e morfologia de Robinson do mesmo módulo.</li>
      <li>Português: Almeida Original, © 2026 Sociedade Bíblica do Brasil e Luiz Henrique Menezes Fernandes. Citada em poucas passagens, para estudo.</li>
    </ul>
    <p class="meta">Projeto ${esc(D.projeto.nome)} · versão ${esc(D.projeto.versao)} · ${esc(D.projeto.autor)} · dados de ${esc(D.gerado_em)}.</p>`;
}

/* ------------------------------------------------------------ navegação */

const renderizadas = new Set();

let atlas, mapaLema;
const vistasAtlas = ['mapa', 'explorar', 'comparar', 'evidencias'];

function prepararAtlas() {
  const lemas = Object.fromEntries(Object.entries(D.lemas).map(([n,l]) => [n, { ...l, gr:l.lema_gr }]));
  const dados = { ...D, lemas, relacoes:D.template.relacoes, polaridades:D.template.polaridades,
    itens:Object.fromEntries(ix.item) };
  function montar(seletor, opcoes) {
    const raiz = $(seletor).attachShadow({ mode:'open' });
    raiz.append($('#modelo-atlas').content.cloneNode(true));
    return criarAtlas(dados, raiz, opcoes);
  }
  atlas = montar('#tela-atlas');
  mapaLema = montar('#grafo-lema', { ficha:true });
  for (const a of $$('#primaria a')) a.insertAdjacentHTML('afterbegin', atlas.icon(a.dataset.icon));
  $('#guia').insertAdjacentHTML('afterbegin',atlas.icon('help'));
  $('#guia').addEventListener('click',atlas.guide);
}

function rota() {
  let partes = (location.hash || '#/mapa').replace(/^#\/?/, '').split('/');
  if (partes[0] === 'nt') partes = partes.slice(1);                       // endereços antigos
  const mapa = new Map([['lema','lemas'], ['passagem','passagens']]);
  // Preserve os endereços antigos, levando cada cena à pergunta equivalente.
  const cenasAntigas = ['perfil','estudos/dom','mapa/EXERCE','estudos/ouvir_sem_entender',
    'mapa/APREENDE','mapa/RESIDE_EM','mapa/IMPEDIDO_POR','mapa/RESULTA_EM','explorar/rede'];
  if (partes[0] === 'percurso' || (partes[0] === 'mapa' && /^cena-/.test(partes[1]))) {
    const indice = Number((partes[1] || '').replace('cena-','')) - 1;
    partes = (cenasAntigas[indice] || 'estudos').split('/');
    history.replaceState(null,'','#/'+partes.join('/'));
  }
  if (partes[0] === 'configuracoes') {
    partes[0]='estudos';
    history.replaceState(null,'','#/'+partes.join('/'));
  }
  const tela = mapa.get(partes[0]) || partes[0] || 'mapa';
  const rede = tela === 'explorar' && partes[1] === 'rede';
  const destino = rede ? 'rede' : vistasAtlas.includes(tela) ? 'atlas' : tela;
  $('#modos-explorar').hidden = tela !== 'explorar';
  $$('#modos-explorar a').forEach((a,i) => {
    if (i === Number(rede)) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  let arg = '';
  try { arg = decodeURIComponent(partes.slice(1).join('/')); }
  catch { location.hash = '#/mapa'; return; }
  if (!document.getElementById(`tela-${destino}`) || tela === 'atlas' || tela === 'rede') { location.hash = '#/panorama'; return; }
  $$('.tela').forEach((s) => { s.hidden = s.id !== `tela-${destino}`; });
  $$('#trilho a[data-tela]').forEach((a) => (a.dataset.tela === tela ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  $('#trilho').classList.remove('aberto');
  $('#menu-botao').setAttribute('aria-expanded', 'false');
  const titulo = $(`#trilho a[data-tela="${tela}"]`)?.textContent || '';
  document.title = `${titulo ? titulo + ' — ' : ''}Synesis · o entendimento no Novo Testamento`;
  const uma = (nome, f) => { if (!renderizadas.has(nome)) { f(); renderizadas.add(nome); } };
  atlas.close();
  mapaLema.close();
  $('#guia').hidden = destino !== 'atlas';
  if (destino === 'atlas') atlas.route(tela,arg);
  if (tela === 'panorama') uma('panorama', renderPanorama);
  if (tela === 'perguntas') renderPerguntas(arg);
  if (tela === 'proposicoes') uma('proposicoes', renderProposicoes);
  if (tela === 'estudos') renderEstudo(arg);
  if (tela === 'matriz') uma('matriz', renderMatriz);
  if (tela === 'caminhos') renderCaminhos(arg);
  if (rede) renderRede();
  if (tela === 'perfil') renderPerfil(arg || undefined);
  if (tela === 'lemas') renderLema(arg || lemaAtual);
  if (tela === 'passagens') renderPassagem(arg || passagemAtual);
  if (tela === 'metodo') uma('metodo', renderMetodo);
  window.scrollTo(0, 0);
}

async function iniciar() {
  ligarDicas();
  $('#busca-lemas').addEventListener('input', renderListaLemas);
  $('#menu-botao').addEventListener('click', () => {
    const aberto = $('#trilho').classList.toggle('aberto');
    $('#menu-botao').setAttribute('aria-expanded', String(aberto));
  });
  $('#navegacao').addEventListener('click', () => {
    $('#trilho').classList.remove('aberto');
    $('#menu-botao').setAttribute('aria-expanded','false');
  });
  $('#form-caminhos').addEventListener('submit', (e) => {
    e.preventDefault();
    location.hash = `#/caminhos/${$('#caminho-de').value}..${$('#caminho-ate').value}`;
  });
  try {
    const r = await fetch('dados.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error(`dados.json: HTTP ${r.status}`);
    D = await r.json();
  } catch (e) {
    $('#principal').innerHTML = `<p class="aviso">Não foi possível carregar os dados (${esc(e.message)}). Recarregue a página.</p>`;
    return;
  }
  indexar();
  prepararAtlas();
  const c = D.contagens;
  $('#estado').textContent = `Anotação por IA (DeepSeek V4 Pro), conferida por programa e corrigida à mão em cinco revisões (${c.revisoes} correções). Definições dos lemas por IA, sem revisão do pesquisador. Dados de ${D.gerado_em}.`;
  $('#rodape-fontes').innerHTML = 'Grego: Textus Receptus, CrossWire TR 3.2 (CC BY-NC-SA 4.0). Português: Almeida Original, © 2026 Sociedade Bíblica do Brasil e Luiz Henrique Menezes Fernandes, citada para estudo. Anotação na linguagem <a href="https://synesis-lang.org">Synesis</a>.';
  $('#rodape-versao').textContent = `${D.projeto.nome} · versão ${D.projeto.versao} · ${D.projeto.autor} · ${c.relacoes} relações · ${c.lemas} lemas · dados de ${D.gerado_em}.`;
  addEventListener('hashchange', rota);
  rota();
}

iniciar();
