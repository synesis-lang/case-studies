/* Social Acceptance Evidence Map — DGT.7 Hu-Tech Lab (OTIC/USP).
 *
 * Single source: data.json, produced by tools/export_dashboard.py from the
 * Synesis compiler output and the .syn annotations. Relation types, statuses,
 * zones, aspects and dimensions come from the coding template; nothing here is
 * vocabulary invented by the dashboard.
 *
 * Filters of Studies, Concepts, Evidence and Network live in the URL hash
 * query (#/studies?tec=…), so a view can be shared and survives a refresh.
 */
'use strict';

let D = null;
const idx = {
  study: new Map(),       // id -> study
  itemsOf: new Map(),     // study id -> items
  hops: [],               // {from, rel, to, b (bundle), it (item)}
  hopsOf: new Map(),      // concept -> hops touching it
  studiesOf: new Map(),   // concept -> Set(study ids)
  tpl: {},                // field -> Map(label -> desc)
};
const RELS = ['ENABLES', 'INFLUENCES', 'CONSTRAINS', 'CONTESTED-BY', 'SUPPORTED-BY', 'RELATES-TO'];
const STATUS = ['Affirmed', 'Hypothetical', 'Investigated', 'Negated', 'Inconclusive'];
const ACRONYMS = { ccs: 'CCS', pv: 'PV', re: 'RE', ev: 'EV', ccus: 'CCUS', nimby: 'NIMBY', co2: 'CO₂', ghg: 'GHG', eu: 'EU', vr: 'VR', ict: 'ICT', des: 'DES', mre: 'MRE' };
const NARROW = () => matchMedia('(max-width: 860px)').matches;

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const plural = (n, s, p) => `${n.toLocaleString('en')} ${n === 1 ? s : (p || s + 's')}`;
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const cor = (v) => getComputedStyle(document.body).getPropertyValue(v).trim();

/* ------------------------------------------------------------ URL state */

function parseHash() {
  const h = (location.hash || '#/overview').slice(1);
  const [path, qs = ''] = h.split('?');
  const [, tela = 'overview', arg = ''] = path.split('/');
  return { tela, arg: arg ? decodeURIComponent(arg) : '', params: new URLSearchParams(qs) };
}
/** Rewrites the query of the current hash without firing hashchange. */
function syncUrl(obj) {
  const { tela, arg } = parseHash();
  const p = new URLSearchParams();
  Object.entries(obj).forEach(([k, v]) => { if (v) p.set(k, v === true ? '1' : v); });
  const qs = p.toString();
  history.replaceState(null, '', `#/${tela}${arg ? `/${encodeURIComponent(arg)}` : ''}${qs ? `?${qs}` : ''}`);
}
const hasParams = (params, keys) => keys.some((k) => params.has(k));
const qhref = (tela, obj) => `#/${tela}?${new URLSearchParams(Object.entries(obj).filter(([, v]) => v)).toString()}`;

/* ------------------------------------------------------------ data */

async function load() {
  const r = await fetch('data.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error(`data.json: HTTP ${r.status}`);
  D = await r.json();
  D.studies.forEach((s) => idx.study.set(s.id, s));
  for (const f of ['zone', 'status', 'sign', 'aspect', 'dimension', 'location_type', 'scale', 'confidence']) {
    idx.tpl[f] = new Map(D.template[f].map((v) => [v.label, v.desc]));
  }
  for (const it of D.items) {
    if (!idx.itemsOf.has(it.study)) idx.itemsOf.set(it.study, []);
    idx.itemsOf.get(it.study).push(it);
    for (const b of it.b) {
      for (let i = 0; i < b.rels.length; i++) {
        const h = { from: b.path[i], rel: b.rels[i], to: b.path[i + 1], b, it };
        idx.hops.push(h);
        for (const n of [h.from, h.to]) {
          if (!idx.hopsOf.has(n)) idx.hopsOf.set(n, []);
          idx.hopsOf.get(n).push(h);
          if (!idx.studiesOf.has(n)) idx.studiesOf.set(n, new Set());
          idx.studiesOf.get(n).add(it.study);
        }
      }
    }
  }
}

/* ------------------------------------------------------------ helpers */

function pretty(n) {
  const s = String(n).split('_').map((w) => ACRONYMS[w] || w).join(' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
const nStudies = (n) => idx.studiesOf.get(n)?.size || 0;
const relLabel = (r) => D.template.relations[r]?.label || r.toLowerCase();
const relDesc = (r) => D.template.relations[r]?.desc || '';
const tplDesc = (f, v) => idx.tpl[f]?.get(v) || '';
const valLabel = (v) => String(v ?? '').replace(/_/g, ' ');

function factor(n) {
  const c = D.concepts[n];
  const tip = c?.def ? `${pretty(n)}: ${c.def}` : pretty(n);
  return `<a class="fator" href="#/concept/${encodeURIComponent(n)}" data-dica="${esc(tip)}">${esc(pretty(n))}</a>`;
}
function relSpan(r) {
  return `<span class="rel r-${r}" data-dica="${esc(`${r}: ${relDesc(r)}`)}">${esc(relLabel(r))} →</span>`;
}
function chainHtml(b) {
  const parts = [factor(b.path[0])];
  b.rels.forEach((r, i) => parts.push(relSpan(r), factor(b.path[i + 1])));
  return `<div class="cadeia">${parts.join('')}</div>`;
}
const statusSelo = (s) => `<span class="selo status status-${esc(s)}" data-dica="${esc(`${s}: ${tplDesc('status', s)}`)}">${esc(s)}</span>`;
const zoneSelo = (z) => `<span class="selo zona" data-dica="${esc(`Rhetorical zone · ${z}: ${tplDesc('zone', z)}`)}">${esc(z)}</span>`;
const IA_TIP = 'Coded by AI (Claude Sonnet 5.5) from the abstract. Under review: about seven in ten relations were fully correct in a 20-excerpt sample check.';
const iaSelo = `<span class="selo ia" data-dica="${esc(IA_TIP)}">AI-coded</span>`;
function signHtml(s) {
  if (s === 'Positive') return `<span class="sinal pos" data-dica="${esc(`Positive: ${tplDesc('sign', s)}`)}">＋ positive</span>`;
  if (s === 'Negative') return `<span class="sinal neg" data-dica="${esc(`Negative: ${tplDesc('sign', s)}`)}">− negative</span>`;
  if (s === 'Unspecified') return `<span class="meta" data-dica="${esc(tplDesc('sign', s))}">direction not stated</span>`;
  return '';
}
function authorsShort(a) {
  if (!a?.length) return '';
  const last = (x) => x.split(',')[0].trim();
  return a.length === 1 ? last(a[0]) : a.length === 2 ? `${last(a[0])} & ${last(a[1])}` : `${last(a[0])} et al.`;
}
function studyRef(id) {
  const s = idx.study.get(id);
  return `<a href="#/study/${encodeURIComponent(id)}" data-dica="${esc(s?.title || id)}">${esc(authorsShort(s?.authors))} (${esc(s?.year ?? 'n.d.')})</a>`;
}
/** Highlights the query on the raw text and escapes each piece, so entities are never split. */
function highlight(text, q) {
  const s = String(text ?? '');
  if (!q) return esc(s);
  const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
  let out = '', last = 0, m;
  while ((m = re.exec(s))) {
    if (!m[0]) { re.lastIndex++; continue; }
    out += `${esc(s.slice(last, m.index))}<mark>${esc(m[0])}</mark>`;
    last = m.index + m[0].length;
  }
  return out + esc(s.slice(last));
}

/** One line telling where the AI coding stands, shown where claims are read. */
function iaNote() {
  return `<p class="nota-ia" role="note"><b>AI-coded, under review.</b> Every relation here was coded by AI from the abstract.
    In a 20-excerpt sample check, about seven in ten relations were fully correct; the errors were inverted directions,
    co-occurrences read as relations and factors inferred from context. Read each claim with its excerpt.
    <a href="#/about">Limitations</a></p>`;
}

/** Plain-language key to the labels used on cards, chips and the graph. */
function glossary() {
  const dl = (rows) => `<dl>${rows.map(([t, d]) => `<dt>${t}</dt><dd>${esc(d)}</dd>`).join('')}</dl>`;
  return `<details class="glossario"><summary>How to read the labels</summary>
    <h3>Relation types</h3>${dl(RELS.map((r) => [`<span class="rel r-${r}">${esc(relLabel(r))}</span>`, relDesc(r)]))}
    <h3>Epistemic status</h3>${dl(STATUS.map((s) => [statusSelo(s), tplDesc('status', s)]))}
    <h3>Direction</h3>${dl(['Positive', 'Negative', 'Unspecified'].map((s) => [esc(s), tplDesc('sign', s)]))}
    <h3>Rhetorical zone</h3>${dl(D.template.zone.map((z) => [esc(z.label), z.desc]))}
  </details>`;
}

/** Evidence card: one excerpt with all its bundles. */
function card(it, opts = {}) {
  const bundles = it.b.filter((b) => !opts.only || opts.only(b));
  return `<article class="ev" tabindex="-1">
    <div class="ev-topo"><span class="ev-ref">${studyRef(it.study)}</span>${zoneSelo(it.zone)}${iaSelo}</div>
    <blockquote>${highlight(it.text, opts.q)}</blockquote>
    ${bundles.map((b) => `<div class="bundle">
      <div class="linha-b">${chainHtml(b)} ${statusSelo(b.status)} ${signHtml(b.sign)}</div>
      ${b.cond ? `<p class="cond"><b>Condition:</b> ${esc(b.cond)}</p>` : ''}
      ${b.note?.insight ? `<p class="insight">${esc(b.note.insight)}</p>` : ''}
      <details><summary>Evidence and reading</summary>
        ${b.note?.evidence ? `<div><b>Evidence:</b> “${esc(b.note.evidence)}”</div>` : ''}
        ${b.note?.reading ? `<div><b>Reading:</b> ${esc(b.note.reading)}</div>` : ''}
        ${b.note?.mechanism ? `<div><b>Mechanism:</b> ${esc(b.note.mechanism)}</div>` : ''}
      </details>
    </div>`).join('')}
    ${it.obs ? `<p class="meta">Note: ${esc(it.obs)}</p>` : ''}
  </article>`;
}

/* ------------------------------------------------------------ tooltip (hover, focus and tap) */

function bindTooltips() {
  const tip = $('#dica');
  let current = null;
  const hide = () => { tip.hidden = true; current?.removeAttribute('aria-describedby'); current = null; };
  const show = (t, x, y) => {
    if (current !== t) { current?.removeAttribute('aria-describedby'); current = t; t.setAttribute('aria-describedby', 'dica'); }
    tip.textContent = t.getAttribute('data-dica');
    tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = `${Math.max(8, Math.min(x + 14, innerWidth - w - 8))}px`;
    tip.style.top = `${y + 18 + h > innerHeight ? y - h - 10 : y + 18}px`;
  };
  document.addEventListener('mouseover', (e) => {
    if (e.target.closest?.('#dica')) return;
    const t = e.target.closest('[data-dica]');
    if (t && t.getAttribute('data-dica')) show(t, e.clientX, e.clientY); else hide();
  });
  document.addEventListener('mousemove', (e) => {
    if (!tip.hidden) { const t = e.target.closest('[data-dica]'); if (t) show(t, e.clientX, e.clientY); }
  });
  document.addEventListener('focusin', (e) => {
    const t = e.target.closest('[data-dica]');
    if (t) { const r = t.getBoundingClientRect(); show(t, r.left, r.bottom - 10); }
  });
  document.addEventListener('focusout', hide);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  document.addEventListener('scroll', hide, { passive: true });
  // Touch: tapping a label that is not a link or button pins its definition; tapping elsewhere dismisses it.
  document.addEventListener('click', (e) => {
    if (!matchMedia('(pointer: coarse)').matches) return;
    const t = e.target.closest('[data-dica]');
    if (t && !t.closest('a, button') && t.getAttribute('data-dica')) {
      if (current === t && !tip.hidden) hide(); else show(t, e.clientX, e.clientY);
    } else hide();
  });
}

/* ------------------------------------------------------------ bars */

function bars(target, rows, opts = {}) {
  const max = Math.max(...rows.map((r) => r.n), 1);
  target.innerHTML = rows.map((r) => {
    const name = r.href
      ? `<a class="nome" href="${r.href}" data-dica="${esc(r.tip || r.name)}">${esc(r.name)}</a>`
      : r.click ? `<button class="nome" data-click="${esc(r.click)}" data-dica="${esc(r.tip || r.name)}">${esc(r.name)}</button>`
        : `<span class="nome" data-dica="${esc(r.tip || r.name)}">${esc(r.name)}</span>`;
    const segs = r.segs
      ? r.segs.filter((s) => s.n).map((s) => `<div class="seg ${s.cls}" style="flex:${s.n};${s.style || ''}" data-dica="${esc(s.tip)}"></div>`).join('')
      : `<div class="seg barra-unica" style="width:100%;${r.style || ''}"></div>`;
    return `<div class="barra-item">${name}<div class="barra-medida">
      <div class="barra-trilho" style="max-width:${(r.n / max) * 100}%">${segs}</div>
      <span class="n">${r.n.toLocaleString('en')}${opts.suffix || ''}</span></div></div>`;
  }).join('');
  if (opts.onClick) target.querySelectorAll('[data-click]').forEach((b) => b.addEventListener('click', () => opts.onClick(b.dataset.click)));
}

/** Time series, oldest to newest. Not interactive: columns carry no link styling. */
function columns(target, rows) {
  if (!rows.length) { target.innerHTML = ''; return; }
  const max = Math.max(1, ...rows.map(([, n]) => n));
  target.innerHTML = `<div class="colunas-anos" role="img" aria-label="Studies by publication year, ${rows[0][0]} to ${rows[rows.length - 1][0]}">
    ${rows.map(([y, n]) => `<div class="col" style="height:${Math.max(3, (n / max) * 100)}%" data-dica="${esc(`${y}: ${plural(n, 'study', 'studies')}`)}"></div>`).join('')}</div>
    <div class="eixo-anos"><span>${rows[0][0]}</span><span>peak ${max} studies in a year</span><span>${rows[rows.length - 1][0]}</span></div>`;
}

/* ------------------------------------------------------------ overview */

function renderOverview() {
  const c = D.counts;
  const withGeo = D.studies.filter((s) => s.geo.length).length;
  const countries = new Set(D.studies.flatMap((s) => s.geo));
  $('#kpis').innerHTML = [
    [c.studies, 'studies (abstracts)'], [c.items, 'annotated excerpts'], [c.relations, 'coded relations'],
    [c.concepts, 'factors'], [countries.size, `territories named, in ${withGeo} of ${c.studies} studies`],
  ].map(([n, t]) => `<div class="kpi"><b>${n.toLocaleString('en')}</b><span>${t}</span></div>`).join('');

  const porRel = new Map(RELS.map((r) => [r, 0]));
  idx.hops.forEach((h) => porRel.set(h.rel, porRel.get(h.rel) + 1));
  const bundles = D.items.flatMap((i) => i.b);

  const centrais = Object.keys(D.concepts).sort((a, b) => nStudies(b) - nStudies(a)).slice(0, 15);
  const topRel = [...porRel.entries()].sort((a, b) => b[1] - a[1])[0];
  const aff = bundles.filter((b) => b.status === 'Affirmed').length;
  $('#achado').innerHTML = `The factors that appear in most studies are <b>${esc(pretty(centrais[0]))}</b> (${nStudies(centrais[0])} studies),
    <b>${esc(pretty(centrais[1]))}</b> (${nStudies(centrais[1])}) and <b>${esc(pretty(centrais[2]))}</b> (${nStudies(centrais[2])}).
    The most common relation is <b>${esc(relLabel(topRel[0]))}</b> (${topRel[1].toLocaleString('en')} of ${idx.hops.length.toLocaleString('en')} links between factors),
    and ${Math.round((aff / bundles.length) * 100)}% of the claims are asserted rather than hypothesised, investigated, denied or inconclusive.`;

  bars($('#graf-centrais'), centrais.map((n) => ({ name: pretty(n), n: nStudies(n), href: `#/concept/${encodeURIComponent(n)}`,
    tip: D.concepts[n].def })), { suffix: ' studies' });
  bars($('#graf-relacoes'), RELS.map((r) => ({ name: relLabel(r), n: porRel.get(r), tip: `${r}: ${relDesc(r)}`,
    href: qhref('evidence', { rel: r }), style: `background:var(--r-${r.toLowerCase()})` })));
  bars($('#graf-status'), STATUS.map((s) => {
    const n = bundles.filter((b) => b.status === s).length;
    return { name: s, n, tip: `${s}: ${tplDesc('status', s)}`, href: qhref('evidence', { status: s }), segs: [{ cls: `st-${s}`, n, tip: `${s}: ${n}` }] };
  }));

  const anos = new Map();
  D.studies.forEach((s) => s.year && anos.set(s.year, (anos.get(s.year) || 0) + 1));
  columns($('#graf-anos'), [...anos.entries()].sort((a, b) => a[0] - b[0]));

  // Study context: SOURCE fields of the template.
  const campos = [
    ['technology', 'Technology', 'tec'], ['geo', 'Territory', 'geo'], ['stakeholders', 'Stakeholders', null],
    ['location_type', 'Siting', 'loc'], ['scale', 'Scale', 'escala'], ['method', 'Method', 'metodo'],
  ];
  $('#graf-contexto').innerHTML = campos.map(([k, t, filtro]) => {
    const cont = new Map();
    let informam = 0;
    D.studies.forEach((s) => {
      const v = Array.isArray(s[k]) ? s[k] : s[k] ? [s[k]] : [];
      if (v.length) informam++;
      v.forEach((x) => cont.set(x, (cont.get(x) || 0) + 1));
    });
    const top = [...cont.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8);
    return `<div><h3>${esc(t)} <small>· stated in ${informam} of ${D.studies.length}</small></h3>
      ${top.map(([v, n]) => filtro
        ? `<a class="chip" href="${qhref('studies', { [filtro]: v })}" data-dica="${esc(tplDesc(k, v) || v)}">${esc(valLabel(v))} <b>${n}</b></a>`
        : `<span class="chip">${esc(valLabel(v))} <b>${n}</b></span>`).join('')}</div>`;
  }).join('');

  const zonas = D.template.zone.map((z) => [z.label, D.items.filter((i) => i.zone === z.label).length]).filter(([, n]) => n);
  bars($('#graf-zonas'), zonas.sort((a, b) => b[1] - a[1]).map(([z, n]) => ({ name: z, n, tip: `${z}: ${tplDesc('zone', z)}`, href: qhref('evidence', { zona: z }) })));

  const dims = new Map();
  Object.values(D.concepts).forEach((c) => dims.set(c.dimension, (dims.get(c.dimension) || 0) + 1));
  bars($('#graf-dimensoes'), D.template.dimension.map((d) => ({ name: valLabel(d.label), n: dims.get(d.label) || 0, tip: d.desc,
    href: qhref('concepts', { dim: d.label }) })).filter((r) => r.n).sort((a, b) => b.n - a.n));
}

/* ------------------------------------------------------------ graph */

function waitCytoscape(target, redo) {
  if (typeof cytoscape !== 'undefined') return true;
  if (document.readyState !== 'complete') {
    target.innerHTML = '<div class="vazio">Preparing the visualisation…</div>';
    window.addEventListener('load', redo, { once: true });
  } else {
    target.innerHTML = '<div class="vazio">The graph could not be loaded (library unavailable). Use the factor list below or the Concepts tab.</div>';
  }
  return false;
}

/** Distinct edges (from, rel, to) with the hops and studies behind them. */
function edgesOf(hops) {
  const m = new Map();
  hops.forEach((h) => {
    const k = `${h.from}|${h.rel}|${h.to}`;
    if (!m.has(k)) m.set(k, { from: h.from, to: h.to, rel: h.rel, hops: [], studies: new Set() });
    const e = m.get(k);
    e.hops.push(h);
    e.studies.add(h.it.study);
  });
  for (const e of m.values()) {
    const st = new Set(e.hops.map((h) => h.b.status));
    e.style = st.has('Affirmed') ? 'solid' : st.has('Hypothetical') ? 'dashed' : 'dotted';
  }
  return [...m.values()];
}

function drawGraph(target, hops, opts = {}) {
  if (!waitCytoscape(target, () => drawGraph(target, hops, opts))) return null;
  if (!hops.length) { target.innerHTML = '<div class="vazio">No relations with these filters.</div>'; return null; }
  const es = edgesOf(hops);
  const deg = new Map();
  es.forEach((e) => { [e.from, e.to].forEach((n) => deg.set(n, (deg.get(n) || 0) + e.studies.size)); });
  const nodes = [...deg.keys()].map((n) => ({ data: {
    id: n, label: pretty(n), size: 14 + Math.sqrt(nStudies(n)) * 3.2, focus: n === opts.focus ? 1 : 0,
  } }));
  const edges = es.map((e, i) => ({ data: {
    id: `e${i}`, source: e.from, target: e.to, rel: e.rel, ls: e.style, n: e.studies.size,
    w: Math.min(1 + Math.log2(e.studies.size + 1) * 1.3, 6),
  } }));
  target.innerHTML = '';
  const layout = opts.focus
    ? { name: 'concentric', concentric: (n) => (n.id() === opts.focus ? 10 : 1), levelWidth: () => 1,
        minNodeSpacing: 22, avoidOverlap: true, nodeDimensionsIncludeLabels: true, animate: false }
    : { name: 'cose', animate: false, randomize: false, nodeDimensionsIncludeLabels: true,
        nodeRepulsion: () => 520000, idealEdgeLength: () => 140, nodeOverlap: 24, gravity: 0.6, numIter: 2500,
        componentSpacing: 70,
        // Box with the panel's proportions: without it cose spreads vertically and labels shrink.
        boundingBox: { x1: 0, y1: 0, w: Math.max(target.clientWidth, 600) * 2.4, h: Math.max(target.clientHeight, 400) * 2.4 } };
  const cy = cytoscape({
    container: target, elements: nodes.concat(edges), minZoom: 0.08, maxZoom: 2.5,
    style: [
      { selector: 'node', style: {
        width: 'data(size)', height: 'data(size)', 'background-color': cor('--surface'),
        'border-color': cor('--navy'), 'border-width': 2, label: 'data(label)', 'text-wrap': 'wrap', 'text-max-width': 120,
        'font-family': 'Open Sans, sans-serif', 'font-size': opts.focus ? 13 : 11, color: cor('--ink'), 'text-valign': 'bottom', 'text-margin-y': 3,
        'text-background-color': cor('--bg'), 'text-background-opacity': 0.75, 'text-background-padding': 1,
      } },
      { selector: 'node[focus = 1]', style: { 'background-color': cor('--yellow'), 'border-color': cor('--navy'), 'border-width': 3, 'font-weight': 'bold', 'font-size': 13 } },
      { selector: 'node:selected', style: { 'border-color': cor('--yellow'), 'border-width': 4 } },
      { selector: 'edge', style: {
        width: 'data(w)', 'curve-style': 'bezier', 'target-arrow-shape': 'triangle', 'arrow-scale': 0.8, opacity: 0.8,
      } },
      ...RELS.map((r) => ({ selector: `edge[rel = "${r}"]`, style: { 'line-color': cor(`--r-${r.toLowerCase()}`), 'target-arrow-color': cor(`--r-${r.toLowerCase()}`) } })),
      { selector: 'edge[ls = "dashed"]', style: { 'line-style': 'dashed' } },
      { selector: 'edge[ls = "dotted"]', style: { 'line-style': 'dotted' } },
      { selector: '.apagado', style: { opacity: 0.08 } },
    ],
    layout,
  });
  const fit = () => { cy.fit(undefined, 30); if (cy.zoom() > 1.3) { cy.zoom(1.3); cy.center(); } };
  fit();
  target._cy = cy;
  cy.on('mouseover', 'node', (e) => cy.elements().not(e.target.closedNeighborhood()).addClass('apagado'));
  cy.on('mouseout', 'node', () => cy.elements().removeClass('apagado'));
  cy.on('mouseover', 'edge', (e) => {
    const d = e.target.data();
    target.title = `${pretty(d.source)} ${relLabel(d.rel)} ${pretty(d.target)} · ${plural(d.n, 'study', 'studies')}\n\n${d.rel}: ${relDesc(d.rel)}`;
  });
  cy.on('mouseout', 'edge', () => { target.title = ''; });
  // Tapping an edge shows the same text in the side panel (touch has no hover).
  if (opts.onEdge) cy.on('tap', 'edge', (e) => opts.onEdge(e.target.data()));
  cy.on('dbltap', 'node', (e) => { location.hash = `#/concept/${encodeURIComponent(e.target.id())}`; });
  if (opts.onTap) cy.on('tap', 'node', (e) => opts.onTap(e.target.id()));
  else cy.on('tap', 'node', (e) => { if (e.target.id() !== opts.focus) location.hash = `#/concept/${encodeURIComponent(e.target.id())}`; });

  const prev = target.previousElementSibling;
  if (prev?.classList.contains('grafo-controles')) prev.remove();
  target.insertAdjacentHTML('beforebegin', `<div class="grafo-controles">
    <button type="button" data-a="fit">Fit to view</button><button type="button" data-a="relayout">Re-arrange</button></div>`);
  const ctl = target.previousElementSibling;
  ctl.querySelector('[data-a="fit"]').onclick = fit;
  ctl.querySelector('[data-a="relayout"]').onclick = () => { const l = cy.layout(layout); l.one('layoutstop', fit); l.run(); };
  return cy;
}

function graphLegend() {
  return RELS.map((r) => `<span data-dica="${esc(`${r}: ${relDesc(r)}`)}"><span class="traco" style="border-top-color:var(--r-${r.toLowerCase()})"></span>${esc(relLabel(r))}</span>`).join('')
    + '<span><span class="traco" style="border-top-color:var(--faint);border-top-style:dashed"></span>only hypothesised</span>'
    + '<span><span class="traco" style="border-top-color:var(--faint);border-top-style:dotted"></span>only investigated / unresolved</span>';
}

/* ------------------------------------------------------------ network */

const REDE_PADRAO = () => ({ rels: new Set(RELS), status: new Set(STATUS), min: 2, topic: '' });
let filtroRede = REDE_PADRAO();

function redeParams() {
  const f = filtroRede, d = REDE_PADRAO();
  return {
    rels: f.rels.size === RELS.length ? '' : [...f.rels].join(','),
    st: f.status.size === STATUS.length ? '' : [...f.status].join(','),
    min: f.min === d.min ? '' : String(f.min),
    theme: f.topic,
  };
}
function applyRedeParams(p) {
  const f = REDE_PADRAO();
  const rs = (p.get('rels') || '').split(',').filter((x) => RELS.includes(x));
  const ss = (p.get('st') || '').split(',').filter((x) => STATUS.includes(x));
  if (rs.length) f.rels = new Set(rs);
  if (ss.length) f.status = new Set(ss);
  if (p.has('min') && [1, 2, 3, 5, 8].includes(Number(p.get('min')))) f.min = Number(p.get('min'));
  f.topic = p.get('theme') || '';
  filtroRede = f;
}

function renderNetwork() {
  const topics = [...new Set(Object.values(D.concepts).map((c) => c.topic))].filter(Boolean).sort();
  const alterado = JSON.stringify(redeParams()) !== JSON.stringify({ rels: '', st: '', min: '', theme: '' });
  $('#filtros-rede').innerHTML = `
    <div class="grupo-filtro"><span>Relation</span>${RELS.map((r) => `<button class="chip" data-rel="${r}" aria-pressed="${filtroRede.rels.has(r)}" data-dica="${esc(relDesc(r))}">${esc(relLabel(r))}</button>`).join('')}</div>
    <div class="grupo-filtro"><span>Status</span>${STATUS.map((s) => `<button class="chip" data-st="${s}" aria-pressed="${filtroRede.status.has(s)}" data-dica="${esc(tplDesc('status', s))}">${s}</button>`).join('')}</div>
    <div class="grupo-filtro"><span>Support</span><select id="rede-min" aria-label="Minimum number of studies">
      ${[1, 2, 3, 5, 8].map((k) => `<option value="${k}"${filtroRede.min === k ? ' selected' : ''}>${k === 1 ? 'any relation' : `in ${k}+ studies`}</option>`).join('')}</select></div>
    <div class="grupo-filtro"><span>Theme</span><select id="rede-topic" aria-label="Theme">
      <option value="">all themes</option>${topics.map((t) => `<option${filtroRede.topic === t ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
    ${alterado ? '<button type="button" class="limpar" id="limpar-rede">Reset filters</button>' : ''}`;
  $$('#filtros-rede [data-rel]').forEach((b) => b.addEventListener('click', () => {
    const r = b.dataset.rel;
    if (filtroRede.rels.has(r) && filtroRede.rels.size > 1) filtroRede.rels.delete(r); else filtroRede.rels.add(r);
    renderNetwork();
  }));
  $$('#filtros-rede [data-st]').forEach((b) => b.addEventListener('click', () => {
    const s = b.dataset.st;
    if (filtroRede.status.has(s) && filtroRede.status.size > 1) filtroRede.status.delete(s); else filtroRede.status.add(s);
    renderNetwork();
  }));
  $('#rede-min').addEventListener('change', (e) => { filtroRede.min = Number(e.target.value); renderNetwork(); });
  $('#rede-topic').addEventListener('change', (e) => { filtroRede.topic = e.target.value; renderNetwork(); });
  $('#limpar-rede')?.addEventListener('click', () => { filtroRede = REDE_PADRAO(); renderNetwork(); });
  syncUrl(redeParams());

  let hops = idx.hops.filter((h) => filtroRede.rels.has(h.rel) && filtroRede.status.has(h.b.status));
  if (filtroRede.topic) hops = hops.filter((h) => D.concepts[h.from]?.topic === filtroRede.topic || D.concepts[h.to]?.topic === filtroRede.topic);
  const todas = edgesOf(hops);
  const keep = new Set(todas.filter((e) => e.studies.size >= filtroRede.min).map((e) => `${e.from}|${e.rel}|${e.to}`));
  hops = hops.filter((h) => keep.has(`${h.from}|${h.rel}|${h.to}`));
  const cy = drawGraph($('#grafo-rede'), hops, {
    onTap: sideNetwork,
    onEdge: (d) => { $('#rede-lado').innerHTML = `<h2 style="margin-top:0">${esc(pretty(d.source))} ${esc(relLabel(d.rel))} ${esc(pretty(d.target))}</h2>
      <p class="meta">${plural(d.n, 'study', 'studies')}</p><p><b>${esc(relLabel(d.rel))}:</b> ${esc(relDesc(d.rel))}</p>
      <p><a href="${qhref('evidence', { rel: d.rel, q: pretty(d.source) })}">Read the excerpts →</a></p>`; },
  });
  const nodes = [...new Set(hops.flatMap((h) => [h.from, h.to]))];
  const ocultas = todas.length - keep.size;
  $('#rede-resumo').innerHTML = `Showing ${plural(nodes.length, 'factor')} and ${plural(keep.size, 'distinct relation')}.`
    + (ocultas > 0 ? ` <b>${ocultas.toLocaleString('en')} more ${ocultas === 1 ? 'relation is' : 'relations are'} hidden</b> because they appear in fewer than ${filtroRede.min} studies.
      <button type="button" class="limpar limpar-inline" id="rede-todas">Show all</button>` : '');
  $('#rede-todas')?.addEventListener('click', () => { filtroRede.min = 1; renderNetwork(); });
  $('#legenda-rede').innerHTML = graphLegend();

  // Keyboard- and screen-reader-friendly twin of the graph.
  $('#rede-lista').innerHTML = nodes.sort((a, b) => nStudies(b) - nStudies(a) || a.localeCompare(b))
    .map((n) => `<button type="button" class="chip" data-n="${esc(n)}">${esc(pretty(n))} <b>${nStudies(n)}</b></button>`).join('')
    || '<p class="vazio">No factors with these filters.</p>';
  $$('#rede-lista [data-n]').forEach((b) => b.addEventListener('click', () => sideNetwork(b.dataset.n)));
  if (!cy) $('#rede-lista-det').open = true;
}

function relationSummary(n, limit = 6) {
  const es = edgesOf(idx.hopsOf.get(n) || []);
  const out = es.filter((e) => e.from === n).sort((a, b) => b.studies.size - a.studies.size).slice(0, limit);
  const inn = es.filter((e) => e.to === n).sort((a, b) => b.studies.size - a.studies.size).slice(0, limit);
  const li = (e, other) => `<li>${relSpan(e.rel)} ${factor(other)} <small class="meta">${e.studies.size}</small></li>`;
  return `${inn.length ? `<h3 class="rotulo" style="margin:.6rem 0 .2rem">What acts on it</h3><ul class="mini">${inn.map((e) => `<li>${factor(e.from)} ${relSpan(e.rel)} <small class="meta">${e.studies.size}</small></li>`).join('')}</ul>` : ''}
    ${out.length ? `<h3 class="rotulo" style="margin:.6rem 0 .2rem">What it acts on</h3><ul class="mini">${out.map((e) => li(e, e.to)).join('')}</ul>` : ''}`;
}

function sideNetwork(n) {
  const c = D.concepts[n];
  $('#rede-lado').innerHTML = `
    <h2 style="margin-top:0">${esc(pretty(n))}</h2>
    <p class="meta">${esc(c.topic || '')} · ${esc(valLabel(c.dimension))} · ${plural(nStudies(n), 'study', 'studies')}</p>
    <p>${esc(c.def || '')}</p>
    <p><a href="#/concept/${encodeURIComponent(n)}"><b>Open the factor →</b></a></p>
    ${relationSummary(n)}`;
}

/* ------------------------------------------------------------ concepts */

let conceitoAtual = null;
const filtroConceitos = { q: '', topic: '', dim: '' };

function conceitosParams() { return { ...filtroConceitos }; }

function renderConceptList() {
  filtroConceitos.q = $('#busca-conceito').value;
  filtroConceitos.topic = $('#filtro-topico-conceito').value;
  filtroConceitos.dim = $('#filtro-dim-conceito').value;
  const q = norm(filtroConceitos.q);
  const t = filtroConceitos.topic, dm = filtroConceitos.dim;
  $('#limpar-conceitos').hidden = !(q || t || dm);
  const nomes = Object.keys(D.concepts).filter((n) => {
    const c = D.concepts[n];
    return (!q || norm(n.replace(/_/g, ' ')).includes(q) || norm(c.def).includes(q))
      && (!t || c.topic === t) && (!dm || c.dimension === dm);
  }).sort((a, b) => nStudies(b) - nStudies(a) || a.localeCompare(b));
  $('#lista-conceitos').innerHTML = nomes.map((n) => `<li><button data-c="${esc(n)}" ${n === conceitoAtual ? 'aria-current="true"' : ''}>
      <span>${esc(pretty(n))}<span class="t2">${esc(D.concepts[n].topic || '')}</span></span><small>${nStudies(n)} studies</small></button></li>`).join('')
    || '<li class="vazio">No factor found. <button type="button" class="limpar" data-limpar="conceitos">Clear filters</button></li>';
  $$('#lista-conceitos [data-c]').forEach((b) => b.addEventListener('click', () => { location.hash = `#/concept/${encodeURIComponent(b.dataset.c)}`; }));
  $('#lista-conceitos [aria-current]')?.scrollIntoView({ block: 'nearest' });
  syncUrl(conceitosParams());
}

function renderConcept(n) {
  if (!n || !D.concepts[n]) n = Object.keys(D.concepts).sort((a, b) => nStudies(b) - nStudies(a))[0];
  conceitoAtual = n;
  renderConceptList();
  const c = D.concepts[n];
  const hops = idx.hopsOf.get(n) || [];
  const es = edgesOf(hops);
  const grupo = (titulo, lista, lado) => {
    if (!lista.length) return '';
    const porRel = RELS.map((r) => [r, lista.filter((e) => e.rel === r).sort((a, b) => b.studies.size - a.studies.size)]).filter(([, l]) => l.length);
    return `<div class="painel"><h2 class="rotulo">${titulo}</h2>
      ${porRel.map(([r, l]) => l.map((e) => {
        const other = lado === 'in' ? e.from : e.to;
        const its = [...new Set(e.hops.map((h) => h.it))];
        const st = STATUS.map((s) => [s, e.hops.filter((h) => h.b.status === s).length]).filter(([, k]) => k);
        return `<details class="grupo-rel"><summary>
          ${lado === 'in' ? `${factor(other)} ${relSpan(r)} <span class="meta">this factor</span>` : `<span class="meta">this factor</span> ${relSpan(r)} ${factor(other)}`}
          <span class="meta">${plural(e.studies.size, 'study', 'studies')}</span>
          ${st.map(([s, k]) => `<span class="selo status status-${s}" data-dica="${esc(tplDesc('status', s))}">${k} ${s.toLowerCase()}</span>`).join(' ')}
        </summary><div class="corpo">${its.map((it) => card(it, { only: (b) => e.hops.some((h) => h.b === b) })).join('')}</div></details>`;
      }).join('')).join('')}</div>`;
  };
  const estudos = [...(idx.studiesOf.get(n) || [])].map((id) => idx.study.get(id)).sort((a, b) => (b.year || 0) - (a.year || 0));
  $('#detalhe-conceito').innerHTML = `
    <a class="voltar" href="#/concepts" data-voltar="lista-conceitos-caixa">↑ Back to the list</a>
    <div class="painel">
      <div class="cabeca"><h1>${esc(pretty(n))}</h1>
        <span class="meta">${plural(nStudies(n), 'study', 'studies')} · ${plural(hops.length, 'relation')}</span></div>
      <p class="definicao">${esc(c.def || '')}</p>
      <p><span class="selo ia" data-dica="Definition and classifications written by AI from the excerpts of the corpus (synesis-coder ontology mode). Under review: the research team is reviewing the definitions and refining the processing instructions.">AI-generated definition · under review</span></p>
      <dl class="ficha">
        <dt>Theme</dt><dd>${c.topic ? `<a href="#/theme/${encodeURIComponent(c.topic)}">${esc(c.topic)}</a>` : '—'}</dd>
        <dt>Modal aspect</dt><dd data-dica="${esc(tplDesc('aspect', c.aspect_label))}">${esc(c.aspect_label || '—')}
          <span class="gloss">The kind of reality the factor belongs to, from the most material to the most normative (Dooyeweerd).</span></dd>
        <dt>Acceptance dimension</dt><dd data-dica="${esc(tplDesc('dimension', c.dimension))}">${esc(valLabel(c.dimension) || '—')}</dd>
        ${c.rgt?.[0] ? `<dt data-dica="Repertory-grid poles: a bipolar construct proposed by the analyst; the first pole is the desirable one from the standpoint of an accepted energy transition.">Bipolar construct</dt>
          <dd><span class="polos"><span class="pa">${esc(valLabel(c.rgt[0]))}</span> ↔ <span>${esc(valLabel(c.rgt[1]))}</span></span>
          <span class="gloss">Two opposite poles that frame the factor; the first is the one favourable to an accepted energy transition.</span></dd>` : ''}
        ${c.significance != null ? `<dt>Theoretical significance</dt><dd><span aria-label="${c.significance} out of 5">${'●'.repeat(c.significance)}${'○'.repeat(5 - c.significance)}</span> <span class="meta">${c.significance}/5, assigned by the AI</span></dd>` : ''}
        <dt>Interpretive confidence</dt><dd data-dica="${esc(tplDesc('confidence', c.confidence))}">${esc(c.confidence || '—')}</dd>
      </dl>
      ${c.reasoning ? `<details style="margin-top:.6rem"><summary class="meta">Why these classifications</summary><p class="meta">${esc(c.reasoning)}</p></details>` : ''}
    </div>
    <div class="painel"><h2 class="rotulo">Relations around this factor</h2>
      <div class="grafo" id="grafo-conceito" role="img" aria-label="Relations around ${esc(pretty(n))}. The same relations are listed below."></div><div class="legenda">${graphLegend()}</div></div>
    ${grupo('What acts on this factor', es.filter((e) => e.to === n && e.from !== n), 'in')}
    ${grupo('What this factor acts on', es.filter((e) => e.from === n), 'out')}
    <div class="painel"><h2 class="rotulo">Studies (${estudos.length})</h2>
      ${estudos.map((s) => `<div style="margin:.25rem 0">${studyRef(s.id)}: ${esc(s.title)}</div>`).join('')}</div>`;
  drawGraph($('#grafo-conceito'), hops, { focus: n });
}

/* ------------------------------------------------------------ studies */

const filtroEstudos = { tec: '', geo: '', loc: '', escala: '', metodo: '', q: '', sort: 'new' };
const CAMPO_FILTRO = { tec: 'technology', geo: 'geo', loc: 'location_type', escala: 'scale', metodo: 'method' };
const SELECT_ESTUDOS = [['tec', '#filtro-tec'], ['geo', '#filtro-geo'], ['loc', '#filtro-loc'], ['escala', '#filtro-escala'], ['metodo', '#filtro-metodo']];
let estudoAtual = null;

function fillSelect(sel, values, label = (v) => v) {
  const cur = sel.value;
  sel.querySelectorAll('option:not(:first-child)').forEach((o) => o.remove());
  values.forEach((v) => sel.insertAdjacentHTML('beforeend', `<option value="${esc(v)}">${esc(label(v))}</option>`));
  sel.value = cur;
}
/** A filter value that is not in the dropdown (e.g. from a shared link) must still be selectable. */
function ensureOption(sel, v) {
  if (v && ![...sel.options].some((o) => o.value === v)) sel.insertAdjacentHTML('beforeend', `<option value="${esc(v)}">${esc(valLabel(v))}</option>`);
}

function valoresCampo(campo, min = 1) {
  const cont = new Map();
  D.studies.forEach((s) => { const v = Array.isArray(s[campo]) ? s[campo] : s[campo] ? [s[campo]] : []; v.forEach((x) => cont.set(x, (cont.get(x) || 0) + 1)); });
  return [...cont.entries()].filter(([, n]) => n >= min).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([v]) => v);
}

function studyFilter() {
  const q = norm(filtroEstudos.q);
  const ord = {
    new: (a, b) => (b.year || 0) - (a.year || 0) || a.id.localeCompare(b.id),
    old: (a, b) => (a.year || 9999) - (b.year || 9999) || a.id.localeCompare(b.id),
    az: (a, b) => a.title.localeCompare(b.title),
  }[filtroEstudos.sort] || ((a, b) => 0);
  return D.studies.filter((s) => {
    for (const [k, campo] of Object.entries(CAMPO_FILTRO)) {
      const f = filtroEstudos[k];
      if (!f) continue;
      const v = Array.isArray(s[campo]) ? s[campo] : [s[campo]];
      if (!v.includes(f)) return false;
    }
    return !q || norm(`${s.title} ${s.authors.join(' ')} ${s.geo.join(' ')} ${s.technology.join(' ')} ${s.year}`).includes(q);
  }).sort(ord);
}

function renderStudyList(lista = studyFilter()) {
  SELECT_ESTUDOS.forEach(([k, id]) => { ensureOption($(id), filtroEstudos[k]); $(id).value = filtroEstudos[k]; });
  $('#busca-estudo').value = filtroEstudos.q;
  $('#ordem-estudos').value = filtroEstudos.sort;
  const ativos = SELECT_ESTUDOS.some(([k]) => filtroEstudos[k]) || filtroEstudos.q;
  $('#limpar-estudos').hidden = !ativos;
  $('#contagem-estudos').textContent = `${lista.length} of ${D.studies.length} studies`;
  $('#lista-estudos').innerHTML = lista.map((s) => `<li><button data-s="${esc(s.id)}" ${s.id === estudoAtual ? 'aria-current="true"' : ''}>
    <span>${esc(s.title)}<span class="t2">${esc(authorsShort(s.authors))} · ${esc(s.year ?? '')}</span></span></button></li>`).join('')
    || '<li class="vazio">No study with these filters. <button type="button" class="limpar" data-limpar="estudos">Clear filters</button></li>';
  $$('#lista-estudos [data-s]').forEach((b) => b.addEventListener('click', () => { location.hash = `#/study/${encodeURIComponent(b.dataset.s)}`; }));
  $('#lista-estudos [aria-current]')?.scrollIntoView({ block: 'nearest' });
  syncUrl({ ...filtroEstudos, sort: filtroEstudos.sort === 'new' ? '' : filtroEstudos.sort });
  return lista;
}

function renderStudy(id) {
  const lista = studyFilter();
  if (!id || !idx.study.has(id)) id = estudoAtual && idx.study.has(estudoAtual) ? estudoAtual : lista[0]?.id;
  if (!id) { renderStudyList(lista); $('#detalhe-estudo').innerHTML = '<div class="vazio">No study selected.</div>'; return; }
  estudoAtual = id;
  renderStudyList(lista);
  const s = idx.study.get(id);
  const its = idx.itemsOf.get(id) || [];
  const fatores = new Set(its.flatMap((i) => i.b.flatMap((b) => b.path)));
  // Related studies: most factors in common.
  const comum = new Map();
  fatores.forEach((f) => (idx.studiesOf.get(f) || []).forEach((o) => { if (o !== id) comum.set(o, (comum.get(o) || 0) + 1); }));
  const proximos = [...comum.entries()].filter(([, k]) => k >= 2).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const linha = (t, v, f) => (v && (!Array.isArray(v) || v.length)) ? `<dt>${t}</dt><dd>${(Array.isArray(v) ? v : [v]).map((x) => `<span${f ? ` data-dica="${esc(tplDesc(f, x))}"` : ''}>${esc(valLabel(x))}</span>`).join('; ')}</dd>` : '';
  $('#detalhe-estudo').innerHTML = `
    <a class="voltar" href="#/studies" data-voltar="lista-estudos-caixa">↑ Back to the list</a>
    <div class="painel">
      <h1>${esc(s.title)}</h1>
      <p class="meta">${esc(s.authors.join('; '))} · ${esc(s.year ?? '')} · <i>${esc(s.journal)}</i>
        ${s.doi ? ` · <a href="https://doi.org/${encodeURI(s.doi)}" target="_blank" rel="noopener">DOI ${esc(s.doi)}</a>` : ''}</p>
      ${s.description ? `<p class="definicao">${esc(s.description)}</p>` : ''}
      <dl class="ficha">
        ${linha('Knowledge area', s.epistemic_model)}${linha('Method', s.method)}${linha('Technology', s.technology)}
        ${linha('Siting', s.location_type, 'location_type')}${linha('Territory', s.geo)}${linha('Stakeholders', s.stakeholders)}
        ${linha('Scale', s.scale, 'scale')}${linha('Period', s.period)}
      </dl>
      <p class="meta" style="margin-top:.6rem">The full abstract is not reproduced here; follow the DOI to read it.</p>
    </div>
    ${iaNote()}
    <h2>Annotated excerpts (${its.length})</h2>
    ${its.map((it) => card(it)).join('') || '<div class="vazio">No excerpt annotated.</div>'}
    ${proximos.length ? `<div class="painel"><h2 class="rotulo">Studies that share factors with this one</h2>
      ${proximos.map(([o, k]) => `<div style="margin:.25rem 0">${studyRef(o)}: ${esc(idx.study.get(o).title)} <span class="meta">· ${k} factors in common</span></div>`).join('')}</div>` : ''}`;
}

/* ------------------------------------------------------------ themes */

function topicsData() {
  const m = new Map();
  for (const [n, c] of Object.entries(D.concepts)) {
    if (!c.topic) continue;
    if (!m.has(c.topic)) m.set(c.topic, { name: c.topic, concepts: [], studies: new Set() });
    const t = m.get(c.topic);
    t.concepts.push(n);
    (idx.studiesOf.get(n) || []).forEach((s) => t.studies.add(s));
  }
  return [...m.values()].sort((a, b) => b.studies.size - a.studies.size);
}

/** Heat-map cell: picks white or ink text by the real contrast against the blended background. */
function heatCell(alpha) {
  const [r, g, b] = cor('--calor').split(',').map(Number);
  const hex = (v) => { const h = cor(v).replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
  const sf = hex('--surface');
  const lum = (rgb) => { const f = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
  // White, the ink colour, the page background or navy: whichever contrasts most with the cell.
  const cands = [['#fff', [255, 255, 255]], [cor('--ink'), hex('--ink')], [cor('--bg'), hex('--bg')], ['#001c46', [0, 28, 70]]];
  const pick = (a) => {
    const L = lum([r, g, b].map((c, i) => c * a + sf[i] * (1 - a)));
    const ct = (x) => (Math.max(L, x) + 0.05) / (Math.min(L, x) + 0.05);
    const best = cands.reduce((m, c) => (ct(lum(c[1])) > ct(lum(m[1])) ? c : m));
    return [best[0], ct(lum(best[1]))];
  };
  // A mid-tone cell fails with any text colour: lighten it (towards the surface) until the text reads at 4.5:1.
  let a = alpha, [ink, ratio] = pick(a);
  while (ratio < 4.5 && a > 0.06) { a -= 0.02; [ink, ratio] = pick(a); }
  return `background:rgba(${r},${g},${b},${a.toFixed(2)});color:${ink}`;
}

function renderThemes(aberto) {
  const ts = topicsData();
  const max = Math.max(1, ...ts.map((t) => t.studies.size));
  $('#lista-temas').innerHTML = ts.map((t) => `<div class="tema-linha">
      <button data-t="${esc(t.name)}">${esc(t.name)}</button>
      <div class="barra-trilho"><div class="seg barra-unica" style="width:${(t.studies.size / max) * 100}%"></div></div>
      <span class="meta">${t.studies.size} studies · ${t.concepts.length} factors</span></div>`).join('');
  $$('#lista-temas [data-t]').forEach((b) => b.addEventListener('click', () => { location.hash = `#/theme/${encodeURIComponent(b.dataset.t)}`; }));

  // Theme x theme matrix of relations.
  const nomes = ts.map((t) => t.name);
  const mat = new Map();
  idx.hops.forEach((h) => {
    const a = D.concepts[h.from]?.topic, b = D.concepts[h.to]?.topic;
    if (!a || !b) return;
    const k = `${a}|${b}`;
    mat.set(k, (mat.get(k) || 0) + 1);
  });
  const mx = Math.max(1, ...mat.values());
  $('#matriz-temas').innerHTML = `<div class="calor-rolagem"><table class="calor"><thead><tr><th scope="col"><span class="sr">Acting theme</span></th>${nomes.map((n) => `<th scope="col" class="vert">${esc(n)}</th>`).join('')}</tr></thead><tbody>
    ${nomes.map((a) => `<tr><th scope="row">${esc(a)}</th>${nomes.map((b) => {
      const v = mat.get(`${a}|${b}`) || 0;
      return v ? `<td class="c"><button type="button" class="cel" data-par="${esc(a)}|${esc(b)}" style="${heatCell(0.08 + 0.85 * Math.sqrt(v / mx))}" data-dica="${esc(`${a} → ${b}: ${v} relations`)}" aria-label="${esc(`${a} acting on ${b}: ${v} relations`)}">${v}</button></td>` : '<td class="c zero" aria-label="0"><span aria-hidden="true">·</span></td>';
    }).join('')}</tr>`).join('')}</tbody></table></div>`;
  $$('#matriz-temas [data-par]').forEach((td) => td.addEventListener('click', () => {
    $$('#matriz-temas .ativa').forEach((x) => x.classList.remove('ativa'));
    td.classList.add('ativa');
    const [a, b] = td.dataset.par.split('|');
    const hops = idx.hops.filter((h) => D.concepts[h.from]?.topic === a && D.concepts[h.to]?.topic === b);
    const es = edgesOf(hops).sort((x, y) => y.studies.size - x.studies.size);
    $('#detalhe-tema').innerHTML = `<div class="painel"><h2 style="margin-top:0">${esc(a)} → ${esc(b)} <span class="meta">${plural(hops.length, 'relation')}</span></h2>
      ${es.map((e) => `<div class="cadeia" style="margin:.3rem 0">${factor(e.from)} ${relSpan(e.rel)} ${factor(e.to)} <span class="meta">${plural(e.studies.size, 'study', 'studies')}</span></div>`).join('')}</div>`;
    $('#detalhe-tema').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));

  if (aberto) {
    const t = ts.find((x) => x.name === aberto);
    if (!t) return;
    const cs = t.concepts.sort((a, b) => nStudies(b) - nStudies(a));
    const estudos = [...t.studies].map((id) => idx.study.get(id)).sort((a, b) => (b.year || 0) - (a.year || 0));
    $('#detalhe-tema').innerHTML = `<div class="painel"><h2 style="margin-top:0">${esc(t.name)}</h2>
      <p class="meta">${plural(t.concepts.length, 'factor')} · ${plural(t.studies.size, 'study', 'studies')}</p>
      <h3 class="rotulo">Factors</h3>
      <div>${cs.map((n) => `<a class="chip" href="#/concept/${encodeURIComponent(n)}" data-dica="${esc(D.concepts[n].def || '')}">${esc(pretty(n))} <b>${nStudies(n)}</b></a>`).join('')}</div>
      <details style="margin-top:.8rem"><summary class="rotulo" style="cursor:pointer">Studies (${estudos.length})</summary>
        ${estudos.map((s) => `<div style="margin:.25rem 0">${studyRef(s.id)}: ${esc(s.title)}</div>`).join('')}</details></div>`;
  } else {
    $('#detalhe-tema').innerHTML = '';
  }
}

/* ------------------------------------------------------------ evidence */

const EV_PAGE = 40;
let evLimite = EV_PAGE;
const EV_CAMPOS = [['zona', '#ev-zona'], ['rel', '#ev-rel'], ['status', '#ev-status'], ['sinal', '#ev-sinal'], ['tec', '#ev-tec'], ['ordem', '#ev-ordem']];

function evidenceState() {
  const o = { q: $('#busca-evidencia').value.trim(), cond: $('#ev-cond').checked };
  EV_CAMPOS.forEach(([k, id]) => { o[k] = $(id).value; });
  return o;
}
function applyEvidenceParams(p) {
  $('#busca-evidencia').value = p.get('q') || '';
  $('#ev-cond').checked = p.get('cond') === '1';
  EV_CAMPOS.forEach(([k, id]) => { ensureOption($(id), p.get(k) || ''); $(id).value = p.get(k) || ''; });
}
function evidenceList(s = evidenceState()) {
  const qn = norm(s.q);
  const okB = (b) => (!s.rel || b.rels.includes(s.rel)) && (!s.status || b.status === s.status) && (!s.sinal || b.sign === s.sinal) && (!s.cond || b.cond);
  let lista = D.items.filter((it) => (!s.zona || it.zone === s.zona)
    && (!s.tec || idx.study.get(it.study)?.technology.includes(s.tec))
    && it.b.some(okB)
    && (!qn || norm(it.text).includes(qn) || it.b.some((b) => norm(b.path.join(' ').replace(/_/g, ' ')).includes(qn))));
  const st = (it) => idx.study.get(it.study);
  if (s.ordem === 'new') lista = [...lista].sort((a, b) => (st(b)?.year || 0) - (st(a)?.year || 0));
  else if (s.ordem === 'az') lista = [...lista].sort((a, b) => (st(a)?.title || '').localeCompare(st(b)?.title || ''));
  else if (s.ordem === 'zone') lista = [...lista].sort((a, b) => a.zone.localeCompare(b.zone));
  return { lista, okB };
}

function renderEvidence(reset = true) {
  if (reset) evLimite = EV_PAGE;
  const s = evidenceState();
  const { lista, okB } = evidenceList(s);
  const ativos = s.q || s.zona || s.rel || s.status || s.sinal || s.tec || s.cond;
  $('#limpar-evidencia').hidden = !ativos;
  $('#contagem-evidencias').textContent = `${lista.length.toLocaleString('en')} of ${D.items.length.toLocaleString('en')} excerpts`;
  const antes = reset ? 0 : $$('#lista-evidencias .ev').length;
  const pag = lista.slice(0, evLimite);
  $('#lista-evidencias').innerHTML = (pag.map((it) => card(it, { q: s.q, only: okB })).join('')
    || '<div class="vazio">No excerpt with these filters. <button type="button" class="limpar" data-limpar="evidencia">Clear filters</button></div>')
    + (lista.length > pag.length ? `<button class="mais" id="ev-mais">Show ${Math.min(EV_PAGE, lista.length - pag.length)} more of ${lista.length - pag.length}</button>` : '');
  const mais = $('#ev-mais');
  if (mais) mais.onclick = () => { evLimite += EV_PAGE; renderEvidence(false); };
  if (!reset) $$('#lista-evidencias .ev')[antes]?.focus();
  syncUrl({ q: s.q, cond: s.cond, zona: s.zona, rel: s.rel, status: s.status, sinal: s.sinal, tec: s.tec, ordem: s.ordem });
}

function exportEvidence() {
  const { lista, okB } = evidenceList();
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/\s+/g, ' ')}"`;
  const rows = [['study', 'year', 'zone', 'excerpt', 'chain', 'status', 'sign', 'condition']];
  lista.forEach((it) => it.b.filter(okB).forEach((b) => rows.push([it.study, idx.study.get(it.study)?.year ?? '', it.zone, it.text,
    b.path.map((p, i) => (i ? `${relLabel(b.rels[i - 1])} → ${pretty(p)}` : pretty(p))).join(' '), b.status, b.sign, b.cond || ''])));
  const blob = new Blob(['﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'social-acceptance-evidence.csv';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ------------------------------------------------------------ aspects */

let linhasCalor = 'topic';

function renderAspects() {
  $$('[data-linhas]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.linhas === linhasCalor)));
  const cols = D.template.aspect.filter((a) => a.index > 0);
  const linhas = linhasCalor === 'topic'
    ? topicsData().map((t) => t.name)
    : D.template.dimension.map((d) => d.label);
  const cont = (row, ai) => Object.entries(D.concepts).filter(([, c]) => c[linhasCalor] === row && c.aspect === ai);
  $('#legenda-calor').innerHTML = 'share of the row: <span style="background:rgba(var(--calor),.12)"></span><span style="background:rgba(var(--calor),.4)"></span><span style="background:rgba(var(--calor),.7)"></span><span style="background:rgba(var(--calor),.93)"></span> more';
  $('#tabela-calor').innerHTML = `<thead><tr><th scope="col"><span class="sr">Row</span></th>${cols.map((a) => `<th scope="col" class="vert" data-dica="${esc(`${a.index} · ${a.label}: ${a.desc}`)}">${esc(a.label)}</th>`).join('')}<th scope="col">Total</th></tr></thead>
    <tbody>${linhas.map((row) => {
      const tot = Object.values(D.concepts).filter((c) => c[linhasCalor] === row).length;
      if (!tot) return '';
      return `<tr><th scope="row" data-dica="${esc(linhasCalor === 'dimension' ? tplDesc('dimension', row) : row)}">${esc(valLabel(row))}</th>${cols.map((a) => {
        const v = cont(row, a.index).length;
        const p = v / tot;
        return v ? `<td class="c"><button type="button" class="cel" data-row="${esc(row)}" data-a="${a.index}" style="${heatCell(0.1 + 0.83 * p)}" data-dica="${esc(`${valLabel(row)} · ${a.label}: ${v} factor(s), ${Math.round(p * 100)}% of the row`)}" aria-label="${esc(`${valLabel(row)}, ${a.label}: ${v} factors`)}">${v}</button></td>` : '<td class="c zero" aria-label="0"><span aria-hidden="true">·</span></td>';
      }).join('')}<td class="meta">${tot}</td></tr>`;
    }).join('')}</tbody>`;
  $$('#tabela-calor [data-row]').forEach((td) => td.addEventListener('click', () => {
    $$('#tabela-calor .ativa').forEach((x) => x.classList.remove('ativa'));
    td.classList.add('ativa');
    const a = D.template.aspect.find((x) => x.index === Number(td.dataset.a));
    const fs = cont(td.dataset.row, a.index).map(([n]) => n).sort((x, y) => nStudies(y) - nStudies(x));
    $('#detalhe-aspecto').innerHTML = `<div class="painel"><h2 style="margin-top:0">${esc(valLabel(td.dataset.row))} · ${esc(a.label)}</h2>
      <p class="meta">${esc(a.desc)}</p>
      ${fs.map((n) => `<a class="chip" href="#/concept/${encodeURIComponent(n)}" data-dica="${esc(D.concepts[n].def || '')}">${esc(pretty(n))} <b>${nStudies(n)}</b></a>`).join('')}</div>`;
  }));
}

/* ------------------------------------------------------------ map */

/* Country-level choropleth of the SOURCE field "territory". geo/countries-110m.json is Natural Earth
   (via world-atlas, TopoJSON); geo/territories.json assigns each free-text territory to one country
   (tools/build_territories.py). Names that are not one country are listed under the map. */

/** TopoJSON arcs -> arrays of [lon, lat]. */
function topoArcs(t) {
  const [sx, sy] = t.transform.scale, [tx, ty] = t.transform.translate;
  return t.arcs.map((arc) => { let x = 0, y = 0; return arc.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty]; }); });
}
/** Equal Earth projection (Savric et al. 2018). */
function equalEarth([lon, lat]) {
  const l = (lon * Math.PI) / 180, p = (lat * Math.PI) / 180;
  const th = Math.asin((Math.sqrt(3) / 2) * Math.sin(p)), t2 = th * th, t6 = t2 ** 3;
  const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796;
  return [(2 * Math.sqrt(3) * l * Math.cos(th)) / (3 * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2))),
    th * (A1 + A2 * t2 + t6 * (A3 + A4 * t2))];
}

async function renderMap() {
  const alvo = $('#mapa-geo');
  alvo.innerHTML = '<p class="vazio">Loading the map…</p>';
  let topo, terr;
  try {
    [topo, terr] = await Promise.all(['geo/countries-110m.json', 'geo/territories.json'].map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json(); })));
  } catch (e) {
    feitas.delete('map');
    alvo.innerHTML = '<p class="vazio">The map could not be loaded. Reload the page to try again; the Overview context chips still list studies by territory.</p>';
    return;
  }
  // studies per country (a study counts once per country) and the territory names behind each country
  const porPais = new Map(), nomes = new Map(), sem = new Map();
  D.studies.forEach((s) => {
    const vistos = new Set();
    s.geo.forEach((g) => {
      const c = terr[g];
      if (!c) { sem.set(g, (sem.get(g) || 0) + 1); return; }
      if (!nomes.has(c)) nomes.set(c, new Map());
      nomes.get(c).set(g, (nomes.get(c).get(g) || 0) + 1);
      if (!vistos.has(c)) { vistos.add(c); if (!porPais.has(c)) porPais.set(c, new Set()); porPais.get(c).add(s.id); }
    });
  });
  const max = Math.max(1, ...[...porPais.values()].map((v) => v.size));
  const passo = (n) => Math.min(4, Math.floor(Math.sqrt(n / max) * 4.0));   // sqrt keeps small counts visible
  const alfa = [0.3, 0.45, 0.62, 0.8, 0.96];

  const arcs = topoArcs(topo);
  const ring = (ids) => { const pts = []; ids.forEach((i) => { const ar = i < 0 ? [...arcs[~i]].reverse() : arcs[i]; pts.push(...(pts.length ? ar.slice(1) : ar)); }); return pts; };
  const geos = topo.objects.countries.geometries.filter((g) => g.properties.name !== 'Antarctica');
  const px = (lon, lat) => equalEarth([lon, lat]);
  // Rings that cross the antimeridian (Russia, Fiji) are unwrapped to be continuous and drawn again shifted by 360 degrees.
  const unwrap = (pts) => { let prev = pts[0][0]; return pts.map(([lo, la]) => { while (lo - prev > 180) lo -= 360; while (lo - prev < -180) lo += 360; prev = lo; return [lo, la]; }); };
  const draw = (pts, shift) => 'M' + pts.map(([lo, la]) => { const [x, y] = px(lo + shift, la); return `${x.toFixed(4)},${(-y).toFixed(4)}`; }).join('L') + 'Z';
  const paths = geos.map((g) => {
    const polys = g.type === 'Polygon' ? [g.arcs] : g.arcs;
    const d = polys.map((poly) => poly.map((r) => {
      const pts = unwrap(ring(r));
      const los = pts.map((p) => p[0]);
      let s = draw(pts, 0);
      if (Math.max(...los) > 180) s += draw(pts, -360);
      if (Math.min(...los) < -180) s += draw(pts, 360);
      return s;
    }).join('')).join('');
    return { name: g.properties.name, d };
  });
  // Frame: the whole world between the southernmost land (not Antarctica) and the far north.
  const x1 = px(180, 0)[0], x0 = -x1, y1 = px(0, 84)[1], y0 = px(0, -57)[1];
  const pad = 0.03;
  const vb = `${(x0 - pad).toFixed(3)} ${(-y1 - pad).toFixed(3)} ${(x1 - x0 + 2 * pad).toFixed(3)} ${(y1 - y0 + 2 * pad).toFixed(3)}`;
  alvo.innerHTML = `<svg viewBox="${vb}" role="group" aria-label="Map of studies per country. Countries with studies are buttons; the ranked list has the same countries." preserveAspectRatio="xMidYMid meet">
    ${paths.map((p) => {
    const n = porPais.get(p.name)?.size || 0;
    if (!n) return `<path class="pais" d="${p.d}"></path>`;
    const rot = `${p.name}: ${plural(n, 'study', 'studies')}`;
    return `<path class="pais com-estudos" d="${p.d}" data-pais="${esc(p.name)}" tabindex="0" role="button" style="--a:${alfa[passo(n)]}"
        aria-label="${esc(rot)}" data-dica="${esc(rot)}"></path>`;
  }).join('')}</svg>`;
  $('#legenda-mapa').innerHTML = `studies per country: ${alfa.map((a) => `<span style="background:rgba(var(--calor),${a})"></span>`).join('')} up to ${max}`;

  const ordem = [...porPais.entries()].sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0]));
  const curto = (c) => (c === 'United States of America' ? 'United States' : c);
  $('#rank-paises').innerHTML = ordem.map(([c, set]) => `<li><button type="button" data-pais="${esc(c)}"><span>${esc(curto(c))}</span><b>${set.size}</b></button></li>`).join('');

  const semLista = [...sem.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  $('#sem-mapa').innerHTML = `<h2 class="rotulo">Territories not placed on the map (${semLista.length})</h2>
    <div>${semLista.map(([g, n]) => `<a class="chip" href="${qhref('studies', { geo: g })}">${esc(g)} <b>${n}</b></a>`).join('')}</div>
    <p class="dica">Seas, continents, unions of countries, islands too small for the map and place names that could not be assigned to a single country with confidence. Click one to list its studies.</p>`;
  $('#nota-mapa').textContent = `Territory names are free text in the abstracts. ${nomes.size} countries are shaded after assigning ${[...nomes.values()].reduce((s, m) => s + m.size, 0)} names (countries, states, cities, project sites) to the country that contains them. The assignment is made by the dashboard and is open to review. Map: Natural Earth, public domain.`;

  const escolher = (c) => {
    // Highlight with an overlay path instead of moving the clicked node (moving it dropped focus and repainted the ring).
    $('#mapa-geo .destaque')?.remove();
    const el = $$('#mapa-geo [data-pais]').find((p) => p.dataset.pais === c);
    if (el) {
      const ov = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      ov.setAttribute('class', 'destaque');
      ov.setAttribute('d', el.getAttribute('d'));
      ov.setAttribute('aria-hidden', 'true');
      el.ownerSVGElement.append(ov);
    }
    $$('#rank-paises button').forEach((b) => b.setAttribute('aria-current', String(b.dataset.pais === c)));
    const estudos = [...(porPais.get(c) || [])].map((id) => idx.study.get(id)).sort((x, y) => (y.year || 0) - (x.year || 0));
    const ns = [...(nomes.get(c) || new Map()).entries()].sort((x, y) => y[1] - x[1]);
    $('#detalhe-pais').innerHTML = `<div class="painel"><h2 style="margin-top:0">${esc(curto(c))} <span class="meta">${plural(estudos.length, 'study', 'studies')}</span></h2>
      <p class="meta">Territory names in the abstracts: ${ns.map(([g, n]) => `<a href="${qhref('studies', { geo: g })}">${esc(g)}</a> (${n})`).join(', ')}.</p>
      ${estudos.map((s) => `<div style="margin:.25rem 0">${studyRef(s.id)}: ${esc(s.title)}</div>`).join('')}</div>`;
    if (NARROW()) $('#detalhe-pais').scrollIntoView({ block: 'start' });
  };
  alvo.addEventListener('click', (e) => { const p = e.target.closest('[data-pais]'); if (p) escolher(p.dataset.pais); });
  alvo.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset?.pais) { e.preventDefault(); escolher(e.target.dataset.pais); } });
  $('#rank-paises').addEventListener('click', (e) => { const b = e.target.closest('[data-pais]'); if (b) escolher(b.dataset.pais); });
}

/* ------------------------------------------------------------ about */

function renderAbout() {
  const c = D.counts;
  const porRel = new Map();
  idx.hops.forEach((h) => porRel.set(h.rel, (porRel.get(h.rel) || 0) + 1));
  const bundles = D.items.flatMap((i) => i.b);
  $('#sobre').innerHTML = `
    <p>This map organises what the abstracts of ${c.studies} studies on the social acceptance of energy
      technologies say about the factors of acceptance. It supports DGT.7 — Hu-Tech Lab at the Offshore
      Technology Innovation Centre (OTIC, Universidade de São Paulo), which studies public perception and
      human-technology interaction in the development of offshore exploration.</p>
    <h2>Unit of analysis: the claim</h2>
    <p>An excerpt of an abstract is annotated only when it names at least two factors and states a relation
      between them. Each relation is recorded with:</p>
    <ul>
      <li><b>its type</b> (enables, influences, constrains, is contested by, is supported by, relates to);</li>
      <li><b>its epistemic status</b>: whether the abstract asserts, hypothesises, investigates, denies the
        relation or reports inconclusive evidence;</li>
      <li><b>its sign</b>: whether more of one factor goes with more or less of the other;</li>
      <li><b>its condition</b>: subgroup, moderator, phase or setting under which it holds;</li>
      <li><b>a note</b> with the shortest supporting quote, the reading that justifies the coding and an
        analytical insight.</li>
    </ul>
    <p>Studies are described by their context (technology, siting, territory, stakeholders, scale, method,
      period), taken only from what each abstract states.</p>
    <h2>Relation types</h2>
    <table><thead><tr><th scope="col">Type</th><th scope="col">Definition in the coding template</th><th scope="col">N</th></tr></thead><tbody>
      ${RELS.map((r) => `<tr><td><span class="selo rel-${r}">${esc(relLabel(r))}</span></td><td>${esc(relDesc(r))}</td><td>${porRel.get(r) || 0}</td></tr>`).join('')}
    </tbody></table>
    <h2>Epistemic status</h2>
    <table><tbody>${STATUS.map((s) => `<tr><td>${statusSelo(s)}</td><td>${esc(tplDesc('status', s))}</td><td>${bundles.filter((b) => b.status === s).length}</td></tr>`).join('')}</tbody></table>
    <h2>Factors and their classification</h2>
    <p>Each of the ${c.concepts} factors has a definition grounded in the excerpts where it appears, a
      broad theme, a modal aspect (Dooyeweerd), an acceptance dimension (Wüstenhagen, Wolsink and Bürer’s
      triangle, with a technical-scientific context added for this project) and a bipolar construct in the
      style of the repertory grid, whose first pole is the desirable one from the standpoint of an accepted
      energy transition.</p>
    <h2>How the annotations were made</h2>
    <p>The abstracts were coded with <i>synesis-coder</i> 0.14 and the Claude Sonnet 5.5 model, following
      the instructions of the coding template (Social Acceptance 2.0, version 2.9) written in the Synesis
      language. Every excerpt was checked by program against its abstract, and every annotation compiles
      under the template. The factor definitions were generated in a second pass from the excerpts of
      the whole corpus.</p>
    <h2 id="limitations">Known limitations</h2>
    <ul>
      <li><b>Under review.</b> Annotations and definitions are AI-generated and are being reviewed, while the
        processing instructions are refined in successive rounds. A sample check of 20
        excerpts found about seven in ten relations fully correct; the errors were inverted directions,
        co-occurrences read as relations and factors inferred from context.</li>
      <li><b>Compact vocabulary.</b> The coding favoured general factors (${c.concepts} in total). Some
        outcomes, notably <i>deployment</i>, absorb more specific ones (a project, market uptake, exports);
        the consolidation of synonyms (acceptance, public acceptance, social acceptance) is still to be done.</li>
      <li><b>Abstracts only.</b> The map covers what abstracts state, not the full papers. The full
        abstracts are not reproduced: the excerpts shown cover on average about 30% of each abstract, and each
        study links to its DOI.</li>
    </ul>
    <p class="meta">${esc(D.project.description)} · data of ${esc(D.generated)}.</p>`;
}

/* ------------------------------------------------------------ navigation */

const ROTAS = { concept: 'concepts', study: 'studies', theme: 'themes' };
const feitas = new Set();

function route() {
  const { tela, arg: p, params } = parseHash();
  const real = ROTAS[tela] || tela;
  if (!document.getElementById(`tela-${real}`)) { location.hash = '#/overview'; return; }
  $$('.tela').forEach((s) => { s.hidden = s.id !== `tela-${real}`; });
  $$('.abas a').forEach((a) => { if (a.dataset.tela === real) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.title = `${real.charAt(0).toUpperCase() + real.slice(1)} · Social Acceptance Evidence Map — DGT.7 Hu-Tech Lab`;

  if (real === 'overview' && !feitas.has(real)) renderOverview();
  if (real === 'network') {
    const comParams = hasParams(params, ['rels', 'st', 'min', 'theme']);
    if (comParams || !feitas.has(real)) { applyRedeParams(params); renderNetwork(); }
  }
  if (real === 'concepts') {
    if (hasParams(params, ['q', 'topic', 'dim'])) {
      filtroConceitos.q = params.get('q') || ''; filtroConceitos.topic = params.get('topic') || ''; filtroConceitos.dim = params.get('dim') || '';
    }
    $('#busca-conceito').value = filtroConceitos.q;
    ensureOption($('#filtro-topico-conceito'), filtroConceitos.topic); $('#filtro-topico-conceito').value = filtroConceitos.topic;
    ensureOption($('#filtro-dim-conceito'), filtroConceitos.dim); $('#filtro-dim-conceito').value = filtroConceitos.dim;
    renderConcept(p || conceitoAtual);
  }
  if (real === 'studies') {
    if (hasParams(params, [...Object.keys(filtroEstudos), 'sort'])) {
      Object.keys(filtroEstudos).forEach((k) => { filtroEstudos[k] = params.get(k) || ''; });
      filtroEstudos.sort = params.get('sort') || 'new';
    }
    renderStudy(p || null);
  }
  if (real === 'themes') renderThemes(p || null);
  if (real === 'evidence') {
    if (hasParams(params, ['q', 'cond', ...EV_CAMPOS.map(([k]) => k)])) applyEvidenceParams(params);
    if (!feitas.has(real) || hasParams(params, ['q', 'cond', ...EV_CAMPOS.map(([k]) => k)])) renderEvidence();
  }
  if (real === 'aspects' && !feitas.has(real)) renderAspects();
  if (real === 'map' && !feitas.has(real)) renderMap();
  if (real === 'about' && !feitas.has(real)) renderAbout();
  feitas.add(real);
  if (ROTAS[tela] && p) {
    if (NARROW()) $(`#detalhe-${real === 'concepts' ? 'conceito' : real === 'studies' ? 'estudo' : 'tema'}`)?.scrollIntoView({ block: 'start' });
    else window.scrollTo(0, 0);
  } else if (!params.toString()) window.scrollTo(0, 0);
}

function clearFilters(which) {
  if (which === 'conceitos') { Object.assign(filtroConceitos, { q: '', topic: '', dim: '' }); $('#busca-conceito').value = ''; $('#filtro-topico-conceito').value = ''; $('#filtro-dim-conceito').value = ''; renderConceptList(); }
  if (which === 'estudos') { Object.keys(filtroEstudos).forEach((k) => { filtroEstudos[k] = ''; }); filtroEstudos.sort = 'new'; renderStudy(estudoAtual); }
  if (which === 'evidencia') {
    EV_CAMPOS.forEach(([, id]) => { $(id).value = ''; });
    $('#busca-evidencia').value = ''; $('#ev-cond').checked = false;
    renderEvidence();
  }
}

function bindControls() {
  $('#busca-conceito').addEventListener('input', renderConceptList);
  const topics = [...new Set(Object.values(D.concepts).map((c) => c.topic))].filter(Boolean).sort();
  fillSelect($('#filtro-topico-conceito'), topics);
  fillSelect($('#filtro-dim-conceito'), D.template.dimension.map((d) => d.label), valLabel);
  $('#filtro-topico-conceito').addEventListener('change', renderConceptList);
  $('#filtro-dim-conceito').addEventListener('change', renderConceptList);

  fillSelect($('#filtro-tec'), valoresCampo('technology', 2));
  fillSelect($('#filtro-geo'), valoresCampo('geo', 2));
  fillSelect($('#filtro-loc'), valoresCampo('location_type'), valLabel);
  fillSelect($('#filtro-escala'), valoresCampo('scale'), valLabel);
  fillSelect($('#filtro-metodo'), valoresCampo('method', 2));
  SELECT_ESTUDOS.forEach(([k, id]) => {
    $(id).addEventListener('change', (e) => { filtroEstudos[k] = e.target.value; renderStudyList(); });
  });
  $('#ordem-estudos').addEventListener('change', (e) => { filtroEstudos.sort = e.target.value; renderStudyList(); });
  $('#busca-estudo').addEventListener('input', (e) => { filtroEstudos.q = e.target.value; renderStudyList(); });

  fillSelect($('#ev-zona'), D.template.zone.map((z) => z.label));
  fillSelect($('#ev-rel'), RELS, relLabel);
  fillSelect($('#ev-status'), STATUS);
  fillSelect($('#ev-sinal'), ['Positive', 'Negative', 'Unspecified']);
  fillSelect($('#ev-tec'), valoresCampo('technology', 3));
  ['#ev-zona', '#ev-rel', '#ev-status', '#ev-sinal', '#ev-tec', '#ev-ordem', '#ev-cond'].forEach((s) => $(s).addEventListener('change', () => renderEvidence()));
  let t;
  $('#busca-evidencia').addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => renderEvidence(), 200); });
  $('#exportar-evidencia').addEventListener('click', exportEvidence);
  $$('[data-linhas]').forEach((b) => b.addEventListener('click', () => { linhasCalor = b.dataset.linhas; $('#detalhe-aspecto').innerHTML = ''; renderAspects(); }));

  $$('[data-nota-ia]').forEach((el) => { el.innerHTML = iaNote(); });
  $$('[data-glossario]').forEach((el) => { el.innerHTML = glossary(); });
  $('#det-filtros-rede').open = !NARROW();

  // Delegated: "Clear filters" in empty states and the resets of each list; "Back to the list" on narrow screens.
  document.addEventListener('click', (e) => {
    const l = e.target.closest('[data-limpar]');
    if (l) clearFilters(l.dataset.limpar);
    const v = e.target.closest('[data-voltar]');
    if (v) { e.preventDefault(); document.getElementById(v.dataset.voltar)?.scrollIntoView({ block: 'start' }); }
  });
  $('#limpar-conceitos').dataset.limpar = 'conceitos';
  $('#limpar-estudos').dataset.limpar = 'estudos';
  $('#limpar-evidencia').dataset.limpar = 'evidencia';
}

async function start() {
  try {
    await load();
  } catch (e) {
    $('#carga').outerHTML = `<p class="aviso" role="alert">The data could not be loaded. Check your connection and try again.
      <button type="button" class="limpar" id="tentar">Try again</button></p>`;
    $('#tentar').addEventListener('click', () => location.reload());
    console.error(e);
    return;
  }
  $('#carga').remove();
  const c = D.counts;
  $('#cobertura').innerHTML = `<b>${c.annotated} of ${c.studies}</b> abstracts annotated by AI (Claude Sonnet 5.5):
    <b>under review</b>, with the processing instructions being refined. Data of ${esc(D.generated)}.`;
  $('#rodape-versao').textContent = `Data of ${D.generated} · ${c.relations.toLocaleString('en')} relations · ${c.concepts} factors.`;
  bindTooltips();
  bindControls();
  addEventListener('hashchange', route);
  route();
}

start();
