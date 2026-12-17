/* Dashboard comparado — família σύνεσις no Novo Testamento e em Aristóteles.
 *
 * Duas fontes com o mesmo formato: dados_nt.json e dados_ar.json, geradas por
 * ferramentas/exportar.py a partir dos JSON do compilador Synesis de cada
 * projeto. Os projetos são independentes (cada um com a sua ontologia); o
 * painel só os põe lado a lado.
 *
 * Rotas: #/<perfil>/<tela>/<arg>, com perfil nt ou ar; #/comparacao/<lema>.
 * O que muda de um corpus para o outro (rótulos, fontes, textos) vem do bloco
 * "corpus" dos dados; nada aqui é vocabulário inventado pelo painel.
 */
'use strict';

const PERFIS = ['nt', 'ar'];
const cache = {};          // perfil -> {D, idx}
let perfil = 'nt';
let D = null;              // dados do perfil atual
let idx = null;            // índice do perfil atual

const POLARIDADES = ['afirmada', 'negada', 'interrogada', 'ordenada'];

/* Título de cada seção do perfil, pela posição do lema em foco na relação. */
const SECOES = [
  ['CONCEDE', 'para', 'Quem o concede'],
  ['REMOVE', 'para', 'Quem o remove'],
  ['EXERCE', 'para', 'Quem o exerce'],
  ['APREENDE', 'de', 'O que apreende'],
  ['RESIDE_EM', 'de', 'Onde reside'],
  ['QUALIFICA', 'para', 'Como é qualificado'],
  ['ASSOCIA_SE_A', '*', 'A que se associa'],
  ['OPOE_SE_A', '*', 'A que se opõe'],
  ['PROCEDE_DE', 'de', 'De onde procede'],
  ['RESULTA_EM', 'de', 'O que produz'],
  ['RESULTA_EM', 'para', 'De onde resulta'],
  ['IMPEDIDO_POR', 'de', 'O que o impede'],
  ['MEIO_DE', 'de', 'De que é meio'],
  ['MEIO_DE', 'para', 'O que lhe serve de meio'],
  ['CONCEDE', 'de', 'O que concede'],
  ['REMOVE', 'de', 'O que remove'],
  ['EXERCE', 'de', 'O que exerce'],
  ['APREENDE', 'para', 'Quem o apreende'],
  ['RESIDE_EM', 'para', 'O que reside nele'],
  ['QUALIFICA', 'de', 'O que qualifica'],
  ['PROCEDE_DE', 'para', 'O que procede dele'],
  ['IMPEDIDO_POR', 'para', 'O que ele impede'],
];

const $ = (s) => document.querySelector(s);
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const plural = (n, s, p) => `${n} ${n === 1 ? s : (p || s + 's')}`;
const cmpOrdem = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || (a[3] || 0) - (b[3] || 0);
const unidade = (n, C = D) => plural(n, C.corpus.ref_unidade[0], C.corpus.ref_unidade[1]);

/* ------------------------------------------------------------ dados */

function indexar(dados) {
  const ix = {
    lemas: dados.lemas, itens: dados.itens, hops: [], porLema: new Map(),
    recortes: new Map(), ocorrencias: [],
  };
  dados.recortes.forEach((r) => ix.recortes.set(r.id, r));
  const vistos = new Set();
  for (const it of dados.itens) {
    for (const [de, rel, para] of it.cadeia) {
      ix.hops.push({ de, rel, para, item: it });
      for (const n of [de, para]) {
        if (!ix.porLema.has(n)) ix.porLema.set(n, new Set());
        ix.porLema.get(n).add(it);
      }
    }
    const chave = `${it.recorte}|${it.ref}|${it.forma_gr}`;
    if (!vistos.has(chave)) {
      vistos.add(chave);
      ix.ocorrencias.push({ chave, recorte: it.recorte, ref: it.ref, ordem: it.ordem,
        forma_gr: it.forma_gr, lema: it.lema, polaridade: it.polaridade, termo: it.termo });
    }
  }
  ix.ocorrencias.sort((a, b) => cmpOrdem(a.ordem, b.ordem));
  return ix;
}

async function carregar(p) {
  if (cache[p]) return cache[p];
  const r = await fetch(`dados_${p}.json`, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`dados_${p}.json: HTTP ${r.status}`);
  const dados = await r.json();
  cache[p] = { D: dados, idx: indexar(dados) };
  return cache[p];
}

function usarPerfil(p) {
  if (perfil !== p || !D) {
    perfil = p;
    D = cache[p].D;
    idx = cache[p].idx;
    renderizadas.clear();
    lemaAtual = null;
    passagemAtual = null;
    aplicarCabecalho();
  }
}

function glosaCurta(n, ix = idx) {
  const g = ix.lemas[n]?.glosa || '';
  return g.split(',')[0].trim();
}

/** Lema como link (no perfil indicado): grego + tradução curta. */
function lemaLink(n, opts = {}) {
  const p = opts.perfil || perfil;
  const ix = cache[p].idx;
  const l = ix.lemas[n];
  if (!l) return esc(n);
  const dica = `${n}${l.codigo ? ' · ' + l.codigo : ''}${l.glosa ? ' — ' + l.glosa : ''}`;
  return `<a class="lema-ref" href="#/${p}/lema/${encodeURIComponent(n)}" data-dica="${esc(dica)}">`
    + `<span class="grego" lang="grc">${esc(l.lema_gr || n)}</span>`
    + (opts.semGlosa ? '' : ` <span class="t">${esc(glosaCurta(n, ix))}</span>`) + '</a>';
}

const relRotulo = (rel, d = D) => d.template.relacoes[rel]?.rotulo || rel.toLowerCase();
const relDef = (rel, d = D) => d.template.relacoes[rel]?.definicao || '';
const selo = (p) => `<span class="selo ${esc(p)}" data-dica="${esc(D.template.polaridades[p] || '')}">${esc(p)}</span>`;
const linkPassagem = (it, p = perfil) => `<a href="#/${p}/passagem/${encodeURIComponent(it.recorte)}">${esc(it.ref)}</a>`;

function cadeiaHtml(cadeia, p = perfil) {
  const d = cache[p].D;
  const partes = [lemaLink(cadeia[0][0], { perfil: p })];
  cadeia.forEach(([, rel, para]) => {
    partes.push(`<span class="rel" data-dica="${esc(relDef(rel, d))}">— ${esc(relRotulo(rel, d))} →</span>`, lemaLink(para, { perfil: p }));
  });
  return `<div class="cadeia">${partes.join('')}</div>`;
}

/** Cartão de evidência: trecho na língua de leitura e em grego, cadeia, evidência gramatical. */
function cartao(it, opts = {}) {
  const p = opts.perfil || perfil;
  const d = cache[p].D;
  const implicito = (it.evidencia || '').startsWith('[implícito]');
  return `<article class="ev">
    <div class="ev-topo">
      <span class="ev-verso">${linkPassagem(it, p)}</span>
      <span class="selo ${esc(it.polaridade)}" data-dica="${esc(d.template.polaridades[it.polaridade] || '')}">${esc(it.polaridade)}</span>
      <span class="forma" lang="grc">${esc(it.forma_gr)}</span>
      <span class="meta">“${esc(it.termo)}”</span>
      ${implicito ? '<span class="implicito" data-dica="Um dos nós não está escrito no trecho: vem de sujeito oculto, do passivo divino ou do referente de um pronome.">nó implícito</span>' : ''}
    </div>
    ${opts.semCadeia ? '' : cadeiaHtml(it.cadeia, p)}
    <blockquote>
      <div class="pt" lang="${esc(d.corpus.lingua_leitura)}">${esc(it.trecho_leitura)}</div>
      <div class="gr" lang="grc">${esc(it.trecho_gr)}</div>
    </blockquote>
    <details><summary>Evidência gramatical</summary>
      <div>${esc(it.evidencia)}</div>
      ${it.nota ? `<div class="nota">${esc(it.nota)}</div>` : ''}
    </details>
  </article>`;
}

/* ------------------------------------------------------------ cabeçalho */

function aplicarCabecalho() {
  const c = D.corpus;
  document.title = `${c.titulo} — mapa da família do entendimento`;
  $('#marca-texto').innerHTML = `${esc(c.titulo)} <small>${esc(c.subtitulo)}</small>`;
  $('#marca').setAttribute('href', `#/${perfil}/panorama`);
  document.querySelectorAll('.seletor-perfil [data-perfil]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.perfil === perfil));
  });
  document.querySelectorAll('.abas a[data-tela]').forEach((a) => {
    if (a.dataset.tela !== 'comparacao') a.setAttribute('href', `#/${perfil}/${a.dataset.tela}`);
  });
  const n = D.contagens;
  $('#estado').innerHTML = `Anotação assistida por IA (DeepSeek V4 Pro), conferida por programa
    ${n.revisoes ? `e com ${n.revisoes} correções manuais` : 'e ainda sem revisão manual'}.
    Definições dos lemas sem revisão do pesquisador.`;
  $('#rodape-fontes').innerHTML = c.fontes.map(esc).join(' ')
    + ' Anotação feita na linguagem <a href="https://github.com/synesis-lang">Synesis</a>.';
  $('#rodape-versao').textContent = `${c.nome}: dados de ${D.gerado_em} · ${n.relacoes} relações · ${n.lemas} lemas.`;
}

/* ------------------------------------------------------------ dica flutuante */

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
  document.addEventListener('mousemove', (e) => {
    if (!dica.hidden) {
      const alvo = e.target.closest('[data-dica]');
      if (alvo) mostrar(alvo, e.clientX, e.clientY);
    }
  });
  document.addEventListener('focusin', (e) => {
    const alvo = e.target.closest('[data-dica]');
    if (alvo) { const r = alvo.getBoundingClientRect(); mostrar(alvo, r.left, r.bottom - 10); }
  });
  document.addEventListener('focusout', () => { dica.hidden = true; });
  document.addEventListener('scroll', () => { dica.hidden = true; }, { passive: true });
}

/* ------------------------------------------------------------ panorama */

function legendaPolaridade() {
  return POLARIDADES.map((p) => `<span data-dica="${esc(D.template.polaridades[p])}"><span class="amostra pol-${p}"></span>${p}</span>`).join('');
}

function barrasSimples(destino, linhas) {
  const max = Math.max(...linhas.map((l) => l.n), 1);
  destino.innerHTML = linhas.map((l) => `
    <div class="barra-item">
      <span class="nome" data-dica="${esc(l.dica || l.nome)}">${l.html || esc(l.nome)}</span>
      <div class="barra-medida">
        <div class="barra-trilho" data-dica="${esc(`${l.nome}: ${l.n}`)}">
          <div class="seg barra-unica" style="width:${(l.n / max) * 100}%"></div></div>
        <span class="n">${l.n}</span>
      </div>
    </div>`).join('');
}

/** Barras de polaridade por lema da família (contagem por ocorrência). */
function htmlPolaridadePorLema(p, max) {
  const { D: d, idx: ix } = cache[p];
  return d.familia.map((f) => {
    const occ = ix.ocorrencias.filter((o) => o.lema === f);
    const segs = POLARIDADES.map((q) => [q, occ.filter((o) => o.polaridade === q).length]).filter(([, n]) => n);
    return `<div class="barra-item">
      <span class="nome">${lemaLink(f, { perfil: p })}</span>
      <div class="barra-medida">
        <a class="barra-trilho clicavel" href="#/${p}/perfil/${f}" style="max-width:${max ? (occ.length / max) * 100 : 0}%">
          ${segs.map(([q, n]) => `<div class="seg pol-${q}" style="flex:${n}" data-dica="${esc(`${f}: ${n} ${q}${n > 1 ? 's' : ''}`)}"></div>`).join('')}
        </a>
        <span class="n">${occ.length}</span>
      </div></div>`;
  }).join('');
}

function renderPanorama() {
  const c = D.contagens;
  $('#hero-titulo').textContent = D.corpus.hero_titulo;
  $('#hero-texto').textContent = D.corpus.hero_texto;
  $('#kpis').innerHTML = [
    [c.ocorrencias, 'ocorrências da família'],
    [c.recortes, 'passagens (recortes)'],
    [c.relacoes, 'relações anotadas'],
    [c.lemas, 'lemas gregos no mapa'],
  ].map(([n, t]) => `<div class="kpi"><b>${n}</b><span>${t}</span></div>`).join('');

  const max = Math.max(...D.familia.map((f) => idx.ocorrencias.filter((o) => o.lema === f).length));
  $('#graf-polaridade').innerHTML = htmlPolaridadePorLema(perfil, max);
  $('#legenda-polaridade').innerHTML = legendaPolaridade();

  $('#traducoes-titulo').textContent = D.corpus.traducoes_titulo;
  $('#traducoes-dica').textContent = D.corpus.traducoes_dica;
  $('#traducoes').innerHTML = D.familia.map((f) => {
    const cont = new Map();
    idx.ocorrencias.filter((o) => o.lema === f).forEach((o) => {
      const t = (o.termo || '').toLowerCase();
      cont.set(t, (cont.get(t) || 0) + 1);
    });
    const chips = [...cont.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt'))
      .map(([t, n]) => `<span class="chip">${esc(t)} <b>${n}</b></span>`).join('');
    return `<div class="traducao-linha"><span class="lema-tit">${lemaLink(f, { semGlosa: true })}</span>${chips || '<span class="meta">sem ocorrência</span>'}</div>`;
  }).join('');

  const porRel = new Map();
  idx.hops.forEach((h) => porRel.set(h.rel, (porRel.get(h.rel) || 0) + 1));
  barrasSimples($('#graf-relacoes'), [...porRel.entries()].sort((a, b) => b[1] - a[1])
    .map(([rel, n]) => ({ nome: relRotulo(rel), n, dica: `${relRotulo(rel)} — ${relDef(rel)}` })));

  $('#grupos-titulo').textContent = `Ocorrências por ${D.corpus.grupo_rotulo}`;
  const nomeGrupo = new Map(D.recortes.map((r) => [r.id, r.grupo_nome]));
  const porGrupo = new Map();
  idx.ocorrencias.forEach((o) => {
    const g = nomeGrupo.get(o.recorte);
    porGrupo.set(g, (porGrupo.get(g) || 0) + 1);
  });
  barrasSimples($('#graf-livros'), [...porGrupo.entries()].map(([g, n]) => ({ nome: g, n })));
}

/* ------------------------------------------------------------ grafo */

function corVar(v) { return getComputedStyle(document.body).getPropertyValue(v).trim(); }

function esperarCytoscape(destino, refazer) {
  if (typeof cytoscape !== 'undefined') return true;
  if (document.readyState !== 'complete') {
    destino.innerHTML = '<div class="vazio">Preparando a visualização…</div>';
    window.addEventListener('load', refazer, { once: true });
  } else {
    destino.innerHTML = '<div class="vazio">Visualização de rede indisponível (biblioteca não carregada).</div>';
  }
  return false;
}

/** Arestas distintas: (de, relação, para, polaridade), com os itens que as sustentam. */
function arestas(hops) {
  const m = new Map();
  hops.forEach((h) => {
    const sim = D.template.relacoes[h.rel]?.simetrica;
    const [a, b] = sim && h.de > h.para ? [h.para, h.de] : [h.de, h.para];
    const k = `${a}|${h.rel}|${b}|${h.item.polaridade}`;
    if (!m.has(k)) m.set(k, { de: a, para: b, rel: h.rel, pol: h.item.polaridade, sim, itens: [] });
    m.get(k).itens.push(h.item);
  });
  return [...m.values()];
}

const FONTE_GREGA = '"Gentium Book Plus", Georgia, serif';

function estiloBase(opts) {
  return [
    { selector: 'node', style: {
      width: 'data(tam)', height: 'data(tam)', 'background-color': corVar('--surface'),
      'border-color': corVar('--acc'), 'border-width': 1.5,
      label: 'data(rotulo)', 'text-wrap': 'wrap', 'font-family': FONTE_GREGA, 'font-size': opts.foco ? 12 : 14,
      color: corVar('--ink'), 'text-valign': 'bottom', 'text-margin-y': 4,
      'text-background-color': corVar('--bg'), 'text-background-opacity': 0.7, 'text-background-padding': 1,
    } },
    { selector: 'node[familia = 1]', style: {
      'background-color': corVar('--ouro-s'), 'border-color': corVar('--ouro'), 'border-width': 3,
      'font-size': opts.foco ? 15 : 22, 'font-weight': 'bold', color: corVar('--ouro'),
    } },
    { selector: 'node[foco = 1]', style: { 'border-width': 4, 'border-color': corVar('--acc') } },
    { selector: 'node:selected', style: { 'border-color': corVar('--acc'), 'border-width': 4 } },
    { selector: 'edge', style: {
      width: 'data(peso)', 'curve-style': 'bezier', 'target-arrow-shape': 'triangle', 'arrow-scale': 0.8,
      label: 'data(rotulo)', 'font-size': 9, 'font-family': 'Source Sans 3, sans-serif', color: corVar('--faint'),
      'min-zoomed-font-size': 8, 'text-rotation': 'autorotate',
      'text-background-color': corVar('--bg'), 'text-background-opacity': 0.85, 'text-background-padding': 1,
    } },
    { selector: 'edge[sim = 1]', style: { 'target-arrow-shape': 'none' } },
    { selector: '.apagado', style: { opacity: 0.12 } },
  ];
}

function layoutGrafo(destino, opts, familiaDe) {
  return opts.foco
    ? { name: 'concentric', concentric: (n) => (n.id() === opts.foco ? 10 : familiaDe(n.id()) ? 5 : 1),
        levelWidth: () => 1, minNodeSpacing: 30, avoidOverlap: true, nodeDimensionsIncludeLabels: true, animate: false }
    : { name: 'cose', animate: false, randomize: false, nodeDimensionsIncludeLabels: true,
        nodeRepulsion: () => 600000, idealEdgeLength: () => 150, nodeOverlap: 30, gravity: 0.5, numIter: 3000, componentSpacing: 80,
        // Caixa com a proporção do painel: sem ela o cose se espalha na vertical e a
        // tela larga fica vazia dos lados, com rótulos minúsculos.
        boundingBox: { x1: 0, y1: 0, w: Math.max(destino.clientWidth, 600) * 2.2, h: Math.max(destino.clientHeight, 400) * 2.2 } };
}

/** Destaque da vizinhança: com mouse segue o ponteiro; o toque fixa (tablet e celular). */
function ligarDestaque(cy, opts, rotaLema) {
  cy.fit(undefined, 30);
  if (cy.zoom() > 1.3) { cy.zoom(1.3); cy.center(); }
  let fixo = null;
  const destacar = (no) => {
    cy.elements().removeClass('apagado');
    if (no) cy.elements().not(no.closedNeighborhood()).addClass('apagado');
  };
  cy.on('mouseover', 'node', (e) => destacar(e.target));
  cy.on('mouseout', 'node', () => destacar(fixo));
  cy.on('tap', 'node', (e) => {
    fixo = fixo && fixo.same(e.target) ? null : e.target;
    destacar(fixo);
    if (opts.aoTocar) opts.aoTocar(e.target.id());
  });
  cy.on('tap', (e) => { if (e.target === cy) { fixo = null; destacar(null); } });
  cy.on('dbltap', 'node', (e) => { location.hash = rotaLema(e.target.id()); });
}

function montarGrafo(destino, hops, opts = {}) {
  if (!esperarCytoscape(destino, () => montarGrafo(destino, hops, opts))) return null;
  if (!hops.length) { destino.innerHTML = '<div class="vazio">Nenhuma relação com estes filtros.</div>'; return null; }
  const as = arestas(hops);
  const grau = new Map();
  as.forEach((a) => { grau.set(a.de, (grau.get(a.de) || 0) + a.itens.length); grau.set(a.para, (grau.get(a.para) || 0) + a.itens.length); });
  const nos = [...grau.keys()].map((n) => ({ data: {
    id: n, rotulo: `${idx.lemas[n]?.lema_gr || n}\n${glosaCurta(n)}`,
    tam: 14 + Math.sqrt(grau.get(n)) * 5, familia: idx.lemas[n]?.familia ? 1 : 0, foco: n === opts.foco ? 1 : 0,
  } }));
  const els = nos.concat(as.map((a, i) => ({ data: {
    id: `e${i}`, source: a.de, target: a.para, rotulo: relRotulo(a.rel) + (a.itens.length > 1 ? ` ×${a.itens.length}` : ''),
    pol: a.pol, sim: a.sim ? 1 : 0, peso: Math.min(1.2 + Math.log2(a.itens.length) * 1.2, 5),
  } })));
  destino.innerHTML = '';
  const estilo = estiloBase(opts);
  estilo.splice(5, 0, ...POLARIDADES.map((p) => ({ selector: `edge[pol = "${p}"]`, style: {
    'line-color': corVar(`--pol-${p}`), 'target-arrow-color': corVar(`--pol-${p}`),
    'line-style': { negada: 'dashed', ordenada: 'dotted' }[p] || 'solid',
  } })));
  const cy = cytoscape({
    container: destino, elements: els, minZoom: 0.1, maxZoom: 2.5, style: estilo,
    layout: layoutGrafo(destino, opts, (n) => idx.lemas[n]?.familia),
  });
  destino._cy = cy;
  const p = perfil;
  ligarDestaque(cy, opts, (n) => `#/${p}/lema/${encodeURIComponent(n)}`);
  return cy;
}

function legendaGrafo() {
  return POLARIDADES.map((p) => `<span data-dica="${esc(D.template.polaridades[p])}"><span class="traco" style="border-top-color:var(--pol-${p});border-top-style:${{ negada: 'dashed', ordenada: 'dotted' }[p] || 'solid'}"></span>${p}</span>`).join('')
    + '<span>Nós dourados: os quatro lemas da família. Relações simétricas sem seta.</span>';
}

/* ------------------------------------------------------------ mapa */

const filtroMapa = { pols: new Set(POLARIDADES), rel: '' };

function renderMapa() {
  const rels = Object.keys(D.template.relacoes);
  $('#filtros-mapa').innerHTML = `
    <div class="grupo-filtro"><span>Polaridade</span>${POLARIDADES.map((p) => `<button class="chip" data-pol="${p}" aria-pressed="${filtroMapa.pols.has(p)}">${p}</button>`).join('')}</div>
    <div class="grupo-filtro"><span>Relação</span><select id="filtro-rel" aria-label="Relação">
      <option value="">todas</option>${rels.map((r) => `<option value="${r}"${filtroMapa.rel === r ? ' selected' : ''}>${esc(relRotulo(r))}</option>`).join('')}
    </select></div>`;
  $('#filtros-mapa').querySelectorAll('[data-pol]').forEach((b) => b.addEventListener('click', () => {
    const p = b.dataset.pol;
    if (filtroMapa.pols.has(p) && filtroMapa.pols.size > 1) filtroMapa.pols.delete(p); else filtroMapa.pols.add(p);
    renderMapa();
  }));
  $('#filtro-rel').addEventListener('change', (e) => { filtroMapa.rel = e.target.value; renderMapa(); });
  const hops = idx.hops.filter((h) => filtroMapa.pols.has(h.item.polaridade) && (!filtroMapa.rel || h.rel === filtroMapa.rel));
  $('#mapa-lado').innerHTML = '<p class="vazio">Selecione um nó.</p>';
  montarGrafo($('#grafo-mapa'), hops, { aoTocar: ladoMapa });
  $('#legenda-mapa').innerHTML = legendaGrafo();
}

function ladoMapa(n) {
  const l = idx.lemas[n];
  const itens = [...(idx.porLema.get(n) || [])];
  const refs = [...new Set(itens.sort((a, b) => cmpOrdem(a.ordem, b.ordem)).map((i) => i.ref))];
  $('#mapa-lado').innerHTML = `
    <div class="cabeca-lema"><span class="grande" lang="grc" style="font-size:1.6rem">${esc(l.lema_gr)}</span>
      <span class="translit">${esc(n)}</span></div>
    <p class="meta">${l.codigo ? esc(l.codigo) + ' · ' : ''}${esc(l.glosa)}</p>
    <p>${esc(l.definicao)}</p>
    <p class="meta">${plural(itens.length, 'relação', 'relações')} em ${esc(refs.join('; '))}</p>
    <p><a href="#/${perfil}/lema/${encodeURIComponent(n)}">Abrir o lema →</a></p>`;
}

/* ------------------------------------------------------------ perfil */

/** Agrupa as relações que tocam `centros` por seção (relação + posição) e por lema vizinho. */
function perfilDe(hops, rels, centros, pols) {
  const secoes = new Map();
  hops.forEach((h) => {
    if (!pols.has(h.item.polaridade)) return;
    const naDe = centros.has(h.de), naPara = centros.has(h.para);
    if (!naDe && !naPara) return;
    let lado, outro;
    if (naDe && naPara) {   // relação entre dois lemas em foco: o outro é o que não é a ocorrência
      if (h.de === h.para) return;
      lado = h.item.lema === h.de ? 'de' : 'para';
      outro = lado === 'de' ? h.para : h.de;
    } else {
      lado = naDe ? 'de' : 'para';
      outro = naDe ? h.para : h.de;
    }
    const sim = rels[h.rel]?.simetrica;
    const k = `${h.rel}|${sim ? '*' : lado}`;
    if (!secoes.has(k)) secoes.set(k, new Map());
    const s = secoes.get(k);
    if (!s.has(outro)) s.set(outro, []);
    if (!s.get(outro).includes(h.item)) s.get(outro).push(h.item);
  });
  return secoes;
}

function htmlPerfil(centros, pols) {
  const secoes = perfilDe(idx.hops, D.template.relacoes, centros, pols);
  const partes = [];
  for (const [rel, lado, titulo] of SECOES) {
    const s = secoes.get(`${rel}|${lado}`);
    if (!s) continue;
    const linhas = [...s.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
    const total = linhas.reduce((t, [, its]) => t + its.length, 0);
    partes.push(`<section class="painel perfil-secao">
      <h2>${esc(titulo)} <small data-dica="${esc(relDef(rel))}">${esc(relRotulo(rel))} · ${plural(total, 'relação', 'relações')}</small></h2>
      ${linhas.map(([outro, its]) => {
        its.sort((a, b) => cmpOrdem(a.ordem, b.ordem));
        const contPol = POLARIDADES.map((p) => [p, its.filter((i) => i.polaridade === p).length]).filter(([, n]) => n);
        return `<details class="perfil-linha">
          <summary>${lemaLink(outro)}
            <span class="perfil-refs">${esc([...new Set(its.map((i) => i.ref))].join('; '))}</span>
            <span class="perfil-pols">${contPol.map(([p, n]) => `<span class="selo ${p}" data-dica="${esc(D.template.polaridades[p])}">${n} ${p}</span>`).join('')}</span>
          </summary>
          <div class="perfil-corpo">${its.map((i) => cartao(i)).join('')}</div>
        </details>`;
      }).join('')}
    </section>`);
  }
  return partes.join('') || '<div class="vazio">Nenhuma relação com estes filtros.</div>';
}

const filtroPerfil = { alvo: 'familia', pols: new Set(POLARIDADES) };

function renderPerfil(alvo) {
  if (alvo) filtroPerfil.alvo = alvo;
  const opcoes = [['familia', 'toda a família'], ...D.familia.filter((f) => idx.lemas[f]).map((f) => [f, idx.lemas[f].lema_gr])];
  $('#filtros-perfil').innerHTML = `
    <div class="grupo-filtro"><span>Lema</span>${opcoes.map(([v, t]) => `<a class="chip" href="#/${perfil}/perfil/${v}" ${filtroPerfil.alvo === v ? 'aria-current="true" style="border-color:var(--acc);color:var(--acc)"' : ''}><span ${v === 'familia' ? '' : 'lang="grc" class="grego"'}>${esc(t)}</span></a>`).join('')}</div>
    <div class="grupo-filtro"><span>Polaridade</span>${POLARIDADES.map((p) => `<button class="chip" data-pol="${p}" aria-pressed="${filtroPerfil.pols.has(p)}">${p}</button>`).join('')}</div>`;
  $('#filtros-perfil').querySelectorAll('[data-pol]').forEach((b) => b.addEventListener('click', () => {
    const p = b.dataset.pol;
    if (filtroPerfil.pols.has(p) && filtroPerfil.pols.size > 1) filtroPerfil.pols.delete(p); else filtroPerfil.pols.add(p);
    renderPerfil();
  }));
  const centros = new Set(filtroPerfil.alvo === 'familia' ? D.familia : [filtroPerfil.alvo]);
  $('#perfil').innerHTML = htmlPerfil(centros, filtroPerfil.pols);
}

/* ------------------------------------------------------------ lemas */

let lemaAtual = null;
const normTxt = (s) => (s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

function renderListaLemas() {
  const termo = normTxt($('#busca-lemas').value);
  const nomes = Object.keys(idx.lemas).filter((n) => !termo
    || normTxt(n).includes(termo) || normTxt(idx.lemas[n].lema_gr).includes(termo) || normTxt(idx.lemas[n].glosa).includes(termo));
  const freq = (n) => idx.porLema.get(n)?.size || 0;
  const item = (n) => `<li><button data-lema="${esc(n)}" ${n === lemaAtual ? 'aria-current="true"' : ''}>
      <span><span class="grego" lang="grc">${esc(idx.lemas[n].lema_gr)}</span> <small>${esc(glosaCurta(n))}</small></span>
      <small>${freq(n)}</small></button></li>`;
  const fam = nomes.filter((n) => idx.lemas[n].familia);
  const resto = nomes.filter((n) => !idx.lemas[n].familia).sort((a, b) => freq(b) - freq(a) || a.localeCompare(b));
  $('#lista-lemas').innerHTML = (fam.length ? `<li class="grupo">Família synesis</li>${fam.map(item).join('')}` : '')
    + (resto.length ? `<li class="grupo">Lemas relacionados · por nº de relações</li>${resto.map(item).join('')}` : '')
    || '<li class="vazio">Nenhum lema encontrado.</li>';
  $('#lista-lemas').querySelectorAll('[data-lema]').forEach((b) => b.addEventListener('click', () => {
    location.hash = `#/${perfil}/lema/${encodeURIComponent(b.dataset.lema)}`;
  }));
}

function outroPerfil(p = perfil) { return p === 'nt' ? 'ar' : 'nt'; }

function renderLema(n) {
  if (!n || !idx.lemas[n]) n = idx.lemas.syniemi ? 'syniemi' : Object.keys(idx.lemas)[0];
  lemaAtual = n;
  renderListaLemas();
  const l = idx.lemas[n];
  const itens = [...(idx.porLema.get(n) || [])].sort((a, b) => cmpOrdem(a.ordem, b.ordem));
  const refs = [...new Set(itens.map((i) => i.ref))];
  const hops = idx.hops.filter((h) => h.de === n || h.para === n);
  const o = outroPerfil();
  const noOutro = cache[o]?.idx.lemas[n];
  $('#detalhe-lema').innerHTML = `
    <div class="painel">
      <div class="cabeca-lema">
        <span class="grande" lang="grc">${esc(l.lema_gr)}</span>
        <span class="translit">${esc(n)}</span>
        ${l.codigo ? `<span class="meta">${esc(l.codigo)}</span>` : ''}
      </div>
      <p class="meta">Na ${esc(D.corpus.leitura_nome)}: ${esc(l.glosa)}</p>
      <p class="definicao">${esc(l.definicao)}</p>
      <p><span class="selo selo-ia" data-dica="Definição escrita por IA a partir das relações do corpus, sem referência a léxicos. Ainda não revisada pelo pesquisador.">definição gerada por IA · a revisar</span></p>
      <p class="meta">${plural(hops.length, 'relação', 'relações')} em ${unidade(refs.length)}: ${refs.map((v) => {
        const it = itens.find((i) => i.ref === v); return `<a href="#/${perfil}/passagem/${encodeURIComponent(it.recorte)}">${esc(v)}</a>`;
      }).join('; ')}</p>
      ${l.familia ? `<p><a href="#/${perfil}/perfil/${n}">Ver o perfil completo deste lema →</a></p>` : ''}
      ${noOutro ? `<p class="meta">Este lema também está no mapa de ${esc(cache[o].D.corpus.nome_curto)}:
        <a href="#/comparacao/${encodeURIComponent(n)}">comparar as duas definições →</a></p>` : ''}
    </div>
    <h2>Relações em volta</h2>
    <div class="grafo" id="grafo-lema"></div>
    <div class="legenda">${legendaGrafo()}</div>
    <h2>Relações por tipo</h2>
    ${htmlPerfil(new Set([n]), new Set(POLARIDADES))}`;
  montarGrafo($('#grafo-lema'), hops, { foco: n });
}

/* ------------------------------------------------------------ passagens */

let passagemAtual = null;

function renderListaPassagens() {
  let grupo = '';
  $('#lista-passagens').innerHTML = D.recortes.map((r) => {
    const cab = r.grupo !== grupo ? `<li class="grupo">${esc(r.grupo_nome)}${r.autenticidade && r.autenticidade !== 'autêntica' ? ` <small>(${esc(r.autenticidade)})</small>` : ''}</li>` : '';
    grupo = r.grupo;
    return `${cab}<li><button data-recorte="${esc(r.id)}" ${r.id === passagemAtual ? 'aria-current="true"' : ''}>
      <span>${esc(r.referencia)}</span>
      <span class="grego" lang="grc">${esc(r.ocorrencias.map((o) => o.forma_gr).join(' · '))}</span></button></li>`;
  }).join('');
  $('#lista-passagens').querySelectorAll('[data-recorte]').forEach((b) => b.addEventListener('click', () => {
    location.hash = `#/${perfil}/passagem/${encodeURIComponent(b.dataset.recorte)}`;
  }));
}

/** Língua de leitura e grego lado a lado, na mesma proporção. */
function bilingue(r, leitura, gr, formas) {
  return `<div class="bilingue">
    <div><p class="rotulo">${esc(r.leitura_rotulo)}</p><p class="texto-pt" lang="${esc(D.corpus.lingua_leitura)}">${esc(leitura)}</p></div>
    <div><p class="rotulo">${esc(r.gr_rotulo)}</p><p class="texto-grego" lang="grc">${gregoMarcado(gr, formas)}</p></div>
  </div>`;
}

/** Grego com as formas da família marcadas. Compara palavra a palavra, sem a pontuação colada. */
function gregoMarcado(texto, formas) {
  const alvo = new Set(formas.map((f) => f.normalize('NFC')));
  return texto.split(/(\s+)/).map((p) => {
    const nucleo = p.normalize('NFC').replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
    return alvo.has(nucleo) ? `<mark class="ocorrencia">${esc(p)}</mark>` : esc(p);
  }).join('');
}

function renderPassagem(id) {
  if (!id || !idx.recortes.has(id)) id = D.recortes[0].id;
  passagemAtual = id;
  renderListaPassagens();
  const r = idx.recortes.get(id);
  const itens = idx.itens.filter((i) => i.recorte === id);
  const formas = r.ocorrencias.map((o) => o.forma_gr);
  const blocos = r.ocorrencias.map((o) => {
    const its = itens.filter((i) => i.ref === o.ref && i.forma_gr === o.forma_gr);
    const p = its[0];
    return `<h2>${esc(o.ref)} · <span class="forma" lang="grc">${esc(o.forma_gr)}</span> · “${esc(p?.termo || '')}” ${p ? selo(p.polaridade) : ''}</h2>
      <p class="meta">Lema ${lemaLink(o.lema)}${o.codigo ? ' · ' + esc(o.codigo) : ''} · morfologia ${esc(o.morfologia)} · ${plural(its.length, 'relação', 'relações')}</p>
      ${its.map((i) => cartao(i)).join('') || '<p class="vazio">Ocorrência ainda sem relação anotada.</p>'}`;
  }).join('');
  $('#detalhe-passagem').innerHTML = `
    <div class="painel">
      <h1>${esc(r.referencia)}</h1>
      ${r.autenticidade && r.autenticidade !== 'autêntica' ? `<p class="meta">Obra de autoria ${esc(r.autenticidade)} segundo o leitor de Boyer.</p>` : ''}
      ${bilingue(r, r.leitura, r.gr, formas)}
      <p class="meta">${esc(D.corpus.nota_grego)}${r.url ? ` <a href="${esc(r.url)}" target="_blank" rel="noopener">Abrir no leitor de Boyer ↗</a>` : ''}</p>
      <details><summary>Contexto (${esc(r.contexto_referencia)})</summary>
        ${bilingue(r, r.contexto_leitura, r.contexto_gr, formas)}</details>
    </div>
    ${blocos}`;
}

/* ------------------------------------------------------------ método */

function renderMetodo() {
  const c = D.contagens;
  const porRel = new Map();
  idx.hops.forEach((h) => porRel.set(h.rel, (porRel.get(h.rel) || 0) + 1));
  $('#metodo').innerHTML = `
    <p>${esc(D.projeto.descricao)}</p>
    <h2>Decisões que sustentam o mapa</h2>
    <ul>
      ${D.corpus.decisoes.map((t) => `<li>${t}</li>`).join('')}
      <li><b>As relações são gramaticais.</b> Cada uma tem um marcador verificável no grego:
        caso, preposição, conjunção, oração final, paralelismo. O conjunto de relações e de
        polaridades é o mesmo nos dois projetos, para que os mapas sejam comparáveis.</li>
      <li><b>Cada relação guarda o trecho</b> na língua de leitura e em grego que a fundamenta,
        copiado literalmente e conferido por programa.</li>
      <li><b>A polaridade separa entender de não entender.</b> É gramatical: a oração afirma,
        nega, pergunta ou ordena.</li>
      <li><b>Unidade de análise:</b> o recorte. Palavras que estão só no contexto servem para
        identificar referentes e não viram nós.</li>
    </ul>
    <h2>Relações</h2>
    <table><thead><tr><th>Relação</th><th>Definição no template</th><th>Nº</th></tr></thead><tbody>
      ${Object.entries(D.template.relacoes).map(([k, r]) => `<tr><td><b>${esc(r.rotulo)}</b><br><span class="meta">${esc(k)}</span></td><td>${esc(r.definicao)}</td><td>${porRel.get(k) || 0}</td></tr>`).join('')}
    </tbody></table>
    <h2>Polaridade</h2>
    <table><tbody>${POLARIDADES.map((p) => `<tr><td>${selo(p)}</td><td>${esc(D.template.polaridades[p])}</td></tr>`).join('')}</tbody></table>
    <h2>Como as anotações foram feitas</h2>
    <p>${esc(D.corpus.anotacao)} ${c.revisoes ? `${c.revisoes} correções manuais foram registradas, cada uma com o motivo.` : ''}
      As definições dos ${c.lemas} lemas foram geradas a partir das relações e ainda não foram
      revisadas pelo pesquisador.</p>
    <h2>Fontes e direitos</h2>
    <ul>${D.corpus.fontes.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
    <p class="meta">Projeto ${esc(D.projeto.nome)} · versão ${esc(D.projeto.versao)} · ${esc(D.projeto.autor)} · dados de ${esc(D.gerado_em)}.</p>`;
}

/* ------------------------------------------------------------ comparação */

const COR_CORPUS = { nt: '--corpus-nt', ar: '--corpus-ar' };
const filtroComp = { alvo: 'familia', rel: '', escopo: 'familia' };

function nomeCorpus(p) { return cache[p].D.corpus.nome_curto; }

function seloCorpus(p) {
  return `<span class="selo-corpus corpus-${p}">${esc(nomeCorpus(p))}</span>`;
}

/** Relações que tocam os centros, contadas por relação, em cada corpus. */
function contarRelacoes(p, centros) {
  const m = new Map();
  cache[p].idx.hops.forEach((h) => {
    if (centros.has(h.de) || centros.has(h.para)) m.set(h.rel, (m.get(h.rel) || 0) + 1);
  });
  return m;
}

function ocorrenciasDe(p, centros) {
  return cache[p].idx.ocorrencias.filter((o) => centros.has(o.lema)).length;
}

function htmlDefinicoes() {
  return D.familia.map((f) => {
    const col = (p) => {
      const l = cache[p].idx.lemas[f];
      const n = cache[p].idx.ocorrencias.filter((o) => o.lema === f).length;
      if (!l) return `<div class="comp-col"><p class="rotulo">${seloCorpus(p)}</p><p class="vazio">Sem ocorrência neste corpus.</p></div>`;
      return `<div class="comp-col">
        <p class="rotulo">${seloCorpus(p)} · ${plural(n, 'ocorrência')}</p>
        <p class="meta">${esc(cache[p].D.corpus.leitura_nome)}: ${esc(l.glosa)}</p>
        <p class="definicao">${esc(l.definicao)}</p>
        <p><a href="#/${p}/lema/${f}">Abrir no mapa ${p === 'nt' ? 'da Bíblia' : 'de Aristóteles'} →</a></p>
      </div>`;
    };
    const gr = cache.nt.idx.lemas[f]?.lema_gr || cache.ar.idx.lemas[f]?.lema_gr || f;
    return `<section class="painel comp-lema">
      <h3><span class="grego" lang="grc">${esc(gr)}</span> <span class="translit">${esc(f)}</span></h3>
      <div class="comp-duas">${col('nt')}${col('ar')}</div>
    </section>`;
  }).join('');
}

/** Barras pareadas por relação: proporção das relações de cada corpus, com a contagem. */
function htmlTiposDeRelacao(centros) {
  const cont = { nt: contarRelacoes('nt', centros), ar: contarRelacoes('ar', centros) };
  const tot = { nt: [...cont.nt.values()].reduce((a, b) => a + b, 0), ar: [...cont.ar.values()].reduce((a, b) => a + b, 0) };
  const occ = { nt: ocorrenciasDe('nt', centros), ar: ocorrenciasDe('ar', centros) };
  const rels = Object.keys(D.template.relacoes);
  const frac = (p, r) => (tot[p] ? (cont[p].get(r) || 0) / tot[p] : 0);
  const max = Math.max(...rels.flatMap((r) => [frac('nt', r), frac('ar', r)]), 0.01);
  const linhas = rels
    .filter((r) => cont.nt.get(r) || cont.ar.get(r))
    .sort((a, b) => (frac('ar', b) - frac('nt', b)) - (frac('ar', a) - frac('nt', a)))
    .map((r) => {
      const barra = (p) => {
        const n = cont[p].get(r) || 0, f = frac(p, r);
        const por = occ[p] ? (n / occ[p]).toFixed(2).replace('.', ',') : '0';
        return `<div class="par-barra">
          <div class="barra-trilho" data-dica="${esc(`${nomeCorpus(p)} · ${relRotulo(r)}: ${n} de ${tot[p]} relações (${Math.round(f * 100)}%)${occ[p] ? `, ${por} por ocorrência` : ''}`)}">
            <div class="seg corpus-${p}" style="width:${(f / max) * 100}%"></div></div>
          <span class="n">${Math.round(f * 100)}% <small>(${n})</small></span>
        </div>`;
      };
      return `<div class="par-item">
        <span class="nome" data-dica="${esc(relDef(r))}">${esc(relRotulo(r))}</span>
        <div class="par-barras">${barra('nt')}${barra('ar')}</div>
      </div>`;
    }).join('');
  const tabela = `<details class="tabela-dados"><summary>Ver como tabela</summary>
    <table><thead><tr><th>Relação</th><th>${esc(nomeCorpus('nt'))}</th><th>%</th><th>${esc(nomeCorpus('ar'))}</th><th>%</th></tr></thead><tbody>
    ${rels.map((r) => `<tr><td>${esc(relRotulo(r))}</td><td>${cont.nt.get(r) || 0}</td><td>${Math.round(frac('nt', r) * 100)}</td><td>${cont.ar.get(r) || 0}</td><td>${Math.round(frac('ar', r) * 100)}</td></tr>`).join('')}
    <tr><td><b>Total</b></td><td>${tot.nt}</td><td>100</td><td>${tot.ar}</td><td>100</td></tr>
    </tbody></table></details>`;
  return `<div class="legenda">${['nt', 'ar'].map((p) => `<span><span class="amostra corpus-${p}"></span>${esc(nomeCorpus(p))}: ${plural(tot[p], 'relação', 'relações')}${occ[p] ? ` em ${plural(occ[p], 'ocorrência')}` : ''}</span>`).join('')}</div>
    <div class="pares">${linhas || '<div class="vazio">Nenhuma relação.</div>'}</div>
    <p class="dica">Barras em proporção das relações de cada corpus, porque os totais diferem;
      a contagem absoluta vai entre parênteses. Ordenadas da relação mais típica de Aristóteles
      à mais típica da Bíblia.</p>
    ${tabela}`;
}

/** Perfil lado a lado: para cada tipo de relação e posição, os vizinhos em cada corpus. */
function htmlPerfisLadoALado(centros) {
  const todas = new Set(POLARIDADES);
  const sec = {
    nt: perfilDe(cache.nt.idx.hops, cache.nt.D.template.relacoes, centros, todas),
    ar: perfilDe(cache.ar.idx.hops, cache.ar.D.template.relacoes, centros, todas),
  };
  const partes = [];
  for (const [rel, lado, titulo] of SECOES) {
    const k = `${rel}|${lado}`;
    if (!sec.nt.get(k) && !sec.ar.get(k)) continue;
    const comum = new Set([...(sec.nt.get(k)?.keys() || [])].filter((n) => sec.ar.get(k)?.has(n)));
    const col = (p) => {
      const s = sec[p].get(k);
      if (!s) return `<div class="comp-col"><p class="vazio">—</p></div>`;
      const linhas = [...s.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
      return `<div class="comp-col"><ul class="vizinhos">${linhas.map(([n, its]) => `<li${comum.has(n) ? ' class="em-comum" data-dica="Vizinho presente nos dois corpora nesta mesma relação"' : ''}>
        ${lemaLink(n, { perfil: p })} <small>${its.length}×</small></li>`).join('')}</ul></div>`;
    };
    partes.push(`<section class="painel perfil-secao">
      <h3>${esc(titulo)} <small data-dica="${esc(relDef(rel))}">${esc(relRotulo(rel))}</small></h3>
      <div class="comp-duas">${col('nt')}${col('ar')}</div>
    </section>`);
  }
  return `<div class="comp-duas comp-cab"><p class="rotulo">${seloCorpus('nt')}</p><p class="rotulo">${seloCorpus('ar')}</p></div>`
    + (partes.join('') || '<div class="vazio">Nenhuma relação.</div>');
}

function htmlLemasEmComum() {
  const nt = new Set(Object.keys(cache.nt.idx.lemas));
  const ar = new Set(Object.keys(cache.ar.idx.lemas));
  const comuns = [...nt].filter((n) => ar.has(n) && !D.familia.includes(n))
    .sort((a, b) => ((cache.nt.idx.porLema.get(b)?.size || 0) + (cache.ar.idx.porLema.get(b)?.size || 0))
      - ((cache.nt.idx.porLema.get(a)?.size || 0) + (cache.ar.idx.porLema.get(a)?.size || 0)) || a.localeCompare(b));
  const soNt = [...nt].filter((n) => !ar.has(n)).length;
  const soAr = [...ar].filter((n) => !nt.has(n)).length;
  const cab = `<div class="kpis kpis-comp">
    <div class="kpi"><b>${soNt}</b><span>lemas só no mapa da Bíblia</span></div>
    <div class="kpi"><b>${comuns.length + D.familia.filter((f) => nt.has(f) && ar.has(f)).length}</b><span>lemas nos dois mapas (com a família)</span></div>
    <div class="kpi"><b>${soAr}</b><span>lemas só no mapa de Aristóteles</span></div>
  </div>`;
  if (!comuns.length) return cab + '<p class="vazio">Fora da família, nenhum lema aparece nos dois mapas.</p>';
  return cab + comuns.map((n) => {
    const col = (p) => {
      const l = cache[p].idx.lemas[n];
      const k = cache[p].idx.porLema.get(n)?.size || 0;
      return `<div class="comp-col"><p class="rotulo">${seloCorpus(p)} · ${plural(k, 'relação', 'relações')}</p>
        <p class="meta">${esc(l.glosa)}</p><p>${esc(l.definicao)}</p></div>`;
    };
    return `<details class="painel comp-lema">
      <summary><span class="grego" lang="grc">${esc(cache.nt.idx.lemas[n].lema_gr)}</span> <span class="translit">${esc(n)}</span></summary>
      <div class="comp-duas">${col('nt')}${col('ar')}</div>
      <p><a href="#/comparacao/${encodeURIComponent(n)}">Comparar os tipos de relação deste lema →</a></p>
    </details>`;
  }).join('');
}

/** Rede comparada: nós e arestas dos dois corpora; cor e traço da aresta indicam o corpus. */
function montarRedeComparada(destino, centros) {
  if (!esperarCytoscape(destino, () => montarRedeComparada(destino, centros))) return;
  const m = new Map();
  const grau = new Map();
  const nosCorpus = new Map();
  for (const p of PERFIS) {
    const rels = cache[p].D.template.relacoes;
    cache[p].idx.hops.forEach((h) => {
      if (filtroComp.rel && h.rel !== filtroComp.rel) return;
      if (filtroComp.escopo === 'familia' && !(centros.has(h.de) || centros.has(h.para))) return;
      const sim = rels[h.rel]?.simetrica;
      const [a, b] = sim && h.de > h.para ? [h.para, h.de] : [h.de, h.para];
      const k = `${p}|${a}|${h.rel}|${b}`;
      if (!m.has(k)) m.set(k, { p, de: a, para: b, rel: h.rel, sim, n: 0 });
      m.get(k).n += 1;
      for (const n of [a, b]) {
        grau.set(n, (grau.get(n) || 0) + 1);
        if (!nosCorpus.has(n)) nosCorpus.set(n, new Set());
        nosCorpus.get(n).add(p);
      }
    });
  }
  if (!m.size) { destino.innerHTML = '<div class="vazio">Nenhuma relação com estes filtros.</div>'; return; }
  const lemaDe = (n) => cache.nt.idx.lemas[n] || cache.ar.idx.lemas[n];
  const glosaDe = (n) => (cache.ar.idx.lemas[n] && cache.nt.idx.lemas[n])
    ? `${glosaCurta(n, cache.nt.idx)} / ${glosaCurta(n, cache.ar.idx)}`
    : glosaCurta(n, cache.nt.idx.lemas[n] ? cache.nt.idx : cache.ar.idx);
  const els = [...grau.keys()].map((n) => {
    const s = nosCorpus.get(n);
    return { data: {
      id: n, rotulo: `${lemaDe(n)?.lema_gr || n}\n${glosaDe(n)}`,
      tam: 14 + Math.sqrt(grau.get(n)) * 5, familia: D.familia.includes(n) ? 1 : 0, foco: 0,
      corpus: s.size === 2 ? 'ambos' : [...s][0],
    } };
  }).concat([...m.values()].map((a, i) => ({ data: {
    id: `e${i}`, source: a.de, target: a.para, corpus: a.p, sim: a.sim ? 1 : 0,
    rotulo: relRotulo(a.rel) + (a.n > 1 ? ` ×${a.n}` : ''), peso: Math.min(1.2 + Math.log2(a.n) * 1.2, 5),
  } })));
  destino.innerHTML = '';
  const estilo = estiloBase({});
  estilo.splice(3, 0,
    { selector: 'node[corpus = "nt"]', style: { 'border-color': corVar('--corpus-nt'), 'border-width': 3 } },
    { selector: 'node[corpus = "ar"]', style: { 'border-color': corVar('--corpus-ar'), 'border-width': 3, shape: 'round-rectangle' } },
    { selector: 'node[corpus = "ambos"]', style: { 'border-color': corVar('--ink'), 'border-width': 3, shape: 'diamond' } });
  estilo.splice(estilo.length - 2, 0,
    { selector: 'edge[corpus = "nt"]', style: { 'line-color': corVar('--corpus-nt'), 'target-arrow-color': corVar('--corpus-nt') } },
    { selector: 'edge[corpus = "ar"]', style: { 'line-color': corVar('--corpus-ar'), 'target-arrow-color': corVar('--corpus-ar'), 'line-style': 'dashed' } });
  const cy = cytoscape({
    container: destino, elements: els, minZoom: 0.1, maxZoom: 2.5, style: estilo,
    layout: layoutGrafo(destino, {}, () => false),
  });
  ligarDestaque(cy, { aoTocar: ladoComparado }, (n) => `#/comparacao/${encodeURIComponent(n)}`);
}

function ladoComparado(n) {
  const col = (p) => {
    const l = cache[p].idx.lemas[n];
    if (!l) return `<p class="rotulo">${seloCorpus(p)}</p><p class="vazio">Ausente deste mapa.</p>`;
    return `<p class="rotulo">${seloCorpus(p)} · ${esc(l.glosa)}</p><p>${esc(l.definicao)}</p>
      <p><a href="#/${p}/lema/${encodeURIComponent(n)}">Abrir no mapa →</a></p>`;
  };
  const gr = (cache.nt.idx.lemas[n] || cache.ar.idx.lemas[n]).lema_gr;
  $('#comp-lado').innerHTML = `<div class="cabeca-lema"><span class="grande" lang="grc" style="font-size:1.6rem">${esc(gr)}</span>
    <span class="translit">${esc(n)}</span></div>${col('nt')}${col('ar')}`;
}

function renderComparacao(alvo) {
  if (alvo) filtroComp.alvo = alvo;
  const presentes = (n) => cache.nt.idx.lemas[n] || cache.ar.idx.lemas[n];
  if (filtroComp.alvo !== 'familia' && !presentes(filtroComp.alvo)) filtroComp.alvo = 'familia';
  const centros = new Set(filtroComp.alvo === 'familia' ? D.familia : [filtroComp.alvo]);
  const nome = filtroComp.alvo === 'familia' ? 'toda a família' : (presentes(filtroComp.alvo).lema_gr);
  const opcoes = [['familia', 'toda a família'], ...D.familia.map((f) => [f, presentes(f)?.lema_gr || f])];
  if (!opcoes.some(([v]) => v === filtroComp.alvo)) opcoes.push([filtroComp.alvo, nome]);
  const rels = Object.keys(D.template.relacoes);
  const cN = cache.nt.D.contagens, cA = cache.ar.D.contagens;
  const linhaNum = (t, a, b) => `<tr><td>${t}</td><td>${a}</td><td>${b}</td></tr>`;
  const razao = (c) => (c.relacoes / c.ocorrencias).toFixed(1).replace('.', ',');

  $('#comparacao').innerHTML = `
    <div class="filtros">
      <div class="grupo-filtro"><span>Lema</span>${opcoes.map(([v, t]) => `<a class="chip" href="#/comparacao/${encodeURIComponent(v)}" ${filtroComp.alvo === v ? 'aria-current="true" style="border-color:var(--acc);color:var(--acc)"' : ''}><span ${v === 'familia' ? '' : 'lang="grc" class="grego"'}>${esc(t)}</span></a>`).join('')}</div>
    </div>

    <section class="painel">
      <h2 class="rotulo">Os dois corpora em números</h2>
      <table class="tabela-comp"><thead><tr><th></th><th>${seloCorpus('nt')}</th><th>${seloCorpus('ar')}</th></tr></thead><tbody>
        ${linhaNum('Ocorrências da família', cN.ocorrencias, cA.ocorrencias)}
        ${D.familia.map((f) => linhaNum(`<span class="grego" lang="grc">${esc(presentes(f)?.lema_gr || f)}</span>`, cN.por_lema[f] || 0, cA.por_lema[f] || 0)).join('')}
        ${linhaNum('Recortes', cN.recortes, cA.recortes)}
        ${linhaNum('Relações anotadas', cN.relacoes, cA.relacoes)}
        ${linhaNum('Relações por ocorrência', razao(cN), razao(cA))}
        ${linhaNum('Lemas no mapa', cN.lemas, cA.lemas)}
      </tbody></table>
      <div class="colunas">
        ${PERFIS.map((p) => `<div><p class="rotulo">${seloCorpus(p)} · ocorrências por lema e polaridade</p>
          ${htmlPolaridadePorLema(p, Math.max(...PERFIS.flatMap((q) => D.familia.map((f) => cache[q].idx.ocorrencias.filter((o) => o.lema === f).length))))}</div>`).join('')}
      </div>
      <div class="legenda">${legendaPolaridade()}</div>
      <p class="dica">As barras dos dois corpora estão na mesma escala.</p>
    </section>

    <h2>Definições lado a lado</h2>
    <p class="sub">Cada projeto definiu os lemas só pelo uso no próprio corpus, sem ontologia
      compartilhada. As definições foram escritas por IA a partir das relações e ainda não foram
      revisadas.</p>
    ${filtroComp.alvo === 'familia' ? htmlDefinicoes() : (() => {
      const n = filtroComp.alvo;
      const col = (p) => { const l = cache[p].idx.lemas[n]; return `<div class="comp-col"><p class="rotulo">${seloCorpus(p)}</p>${l ? `<p class="meta">${esc(l.glosa)}</p><p class="definicao">${esc(l.definicao)}</p>` : '<p class="vazio">Ausente deste mapa.</p>'}</div>`; };
      return `<section class="painel comp-lema"><div class="comp-duas">${col('nt')}${col('ar')}</div></section>`;
    })()}

    <h2>Tipos de inter-relação · <span ${filtroComp.alvo === 'familia' ? '' : 'lang="grc" class="grego"'}>${esc(nome)}</span></h2>
    <section class="painel">${htmlTiposDeRelacao(centros)}</section>

    <h2>Com que palavras cada corpus liga o entendimento</h2>
    <p class="sub">Para cada tipo de relação e posição, os lemas vizinhos em cada corpus. Vizinhos
      em destaque aparecem nos dois corpora na mesma relação.</p>
    ${htmlPerfisLadoALado(centros)}

    <h2>Rede comparada</h2>
    <p class="sub">Os dois mapas sobrepostos pelo lema grego. Um mesmo lema nos dois corpora é o
      mesmo nó, mas não necessariamente o mesmo conceito: toque num nó para ler as duas definições.</p>
    <div class="filtros">
      <div class="grupo-filtro"><span>Alcance</span>
        <button class="chip" data-escopo="familia" aria-pressed="${filtroComp.escopo === 'familia'}">relações de ${esc(nome)}</button>
        <button class="chip" data-escopo="tudo" aria-pressed="${filtroComp.escopo === 'tudo'}">as duas redes inteiras</button></div>
      <div class="grupo-filtro"><span>Relação</span><select id="filtro-rel-comp" aria-label="Relação">
        <option value="">todas</option>${rels.map((r) => `<option value="${r}"${filtroComp.rel === r ? ' selected' : ''}>${esc(relRotulo(r))}</option>`).join('')}
      </select></div>
    </div>
    <div class="mapa-area">
      <div class="grafo grafo-grande" id="grafo-comp" aria-label="Rede comparada dos dois corpora"></div>
      <aside class="mapa-lado" id="comp-lado" aria-live="polite"><p class="vazio">Selecione um nó.</p></aside>
    </div>
    <div class="legenda">
      <span><span class="traco" style="border-top-color:var(--corpus-nt)"></span>relação na Bíblia</span>
      <span><span class="traco" style="border-top-color:var(--corpus-ar);border-top-style:dashed"></span>relação em Aristóteles</span>
      <span><span class="no-amostra corpus-nt"></span>lema só na Bíblia</span>
      <span><span class="no-amostra corpus-ar quadrado"></span>lema só em Aristóteles</span>
      <span><span class="no-amostra ambos losango"></span>lema nos dois</span>
      <span>Nós dourados: os quatro lemas da família.</span>
    </div>

    <h2>Lemas presentes nos dois mapas</h2>
    ${htmlLemasEmComum()}`;

  $('#comparacao').querySelectorAll('[data-escopo]').forEach((b) => b.addEventListener('click', () => {
    filtroComp.escopo = b.dataset.escopo; renderComparacao();
  }));
  $('#filtro-rel-comp').addEventListener('change', (e) => { filtroComp.rel = e.target.value; renderComparacao(); });
  montarRedeComparada($('#grafo-comp'), centros);
}

/* ------------------------------------------------------------ navegação */

const renderizadas = new Set();

async function rota() {
  let partes = (location.hash || '#/nt/panorama').split('/').slice(1);
  if (partes[0] === 'comparacao') {
    await Promise.all(PERFIS.map(carregar));
    if (!D) usarPerfil('nt');
    mostrarTela('comparacao');
    document.title = 'Synesis — Bíblia e Aristóteles';
    $('#marca-texto').innerHTML = 'Synesis — Bíblia e Aristóteles <small>A família do entendimento nos dois corpora</small>';
    $('#estado').innerHTML = `Dois projetos independentes, anotados por IA (DeepSeek V4 Pro), conferidos por programa e
      com correções manuais (${PERFIS.map((q) => `${cache[q].D.corpus.nome_curto}: ${cache[q].D.contagens.revisoes}`).join('; ')}).
      Definições dos lemas sem revisão do pesquisador.`;
    $('#rodape-fontes').innerHTML = PERFIS.flatMap((p) => cache[p].D.corpus.fontes).map(esc).join(' ')
      + ' Anotação feita na linguagem <a href="https://github.com/synesis-lang">Synesis</a>.';
    $('#rodape-versao').textContent = PERFIS.map((p) => `${cache[p].D.corpus.nome}: dados de ${cache[p].D.gerado_em}`).join(' · ');
    renderComparacao(partes[1] ? decodeURIComponent(partes[1]) : undefined);
    return;
  }
  if (!PERFIS.includes(partes[0])) {   // endereços antigos (#/mapa) caem no NT
    partes = ['nt', ...partes];
  }
  const [p, tela = 'panorama', arg] = partes;
  await carregar(p);
  usarPerfil(p);
  aplicarCabecalho();   // a aba Comparação troca o rodapé; volta ao do perfil
  carregar(outroPerfil(p)).catch(() => {});   // o outro corpus, para os links de comparação
  const telaReal = { lema: 'lemas', passagem: 'passagens' }[tela] || tela;
  if (!document.getElementById(`tela-${telaReal}`) || telaReal === 'comparacao') { location.hash = `#/${p}/panorama`; return; }
  mostrarTela(telaReal);
  const param = arg ? decodeURIComponent(arg) : '';
  if (telaReal === 'panorama' && !renderizadas.has('panorama')) renderPanorama();
  if (telaReal === 'mapa' && !renderizadas.has('mapa')) renderMapa();
  if (telaReal === 'perfil') renderPerfil(param || undefined);
  if (telaReal === 'lemas') renderLema(param || lemaAtual);
  if (telaReal === 'passagens') renderPassagem(param || passagemAtual);
  if (telaReal === 'metodo' && !renderizadas.has('metodo')) renderMetodo();
  renderizadas.add(telaReal);
  if (tela === 'lema' || tela === 'passagem') window.scrollTo(0, 0);
}

function mostrarTela(telaReal) {
  document.querySelectorAll('.tela').forEach((s) => { s.hidden = s.id !== `tela-${telaReal}`; });
  document.querySelectorAll('.abas a').forEach((a) => a.setAttribute('aria-selected', String(a.dataset.tela === telaReal)));
  document.body.dataset.comparacao = String(telaReal === 'comparacao');
}

async function iniciar() {
  ligarDicas();
  $('#busca-lemas').addEventListener('input', renderListaLemas);
  document.querySelectorAll('.seletor-perfil [data-perfil]').forEach((b) => b.addEventListener('click', () => {
    const [, , tela = 'panorama'] = (location.hash || '').split('/');
    const destino = ['comparacao', 'lema', 'passagem'].includes(tela) || !tela ? 'panorama' : tela;
    location.hash = `#/${b.dataset.perfil}/${destino}`;
  }));
  addEventListener('hashchange', () => rota().catch(falhar));
  try {
    await rota();
  } catch (e) {
    falhar(e);
  }
}

function falhar(e) {
  $('#principal').innerHTML = `<p class="aviso">Não foi possível carregar os dados (${esc(e.message)}).</p>`;
}

iniciar();
