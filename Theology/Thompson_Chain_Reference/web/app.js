/* Chain Topics, after F. C. Thompson (1934).
 *
 * Data comes from tools/export.py, which computes every count and answer from the compiled
 * Synesis project. This file draws and navigates; the only thing it works out is the path
 * between two themes, because the reader chooses them.
 *
 * Thompson's hand and ours are never mixed: categories, headings of theology and links by
 * shared verse are this project's and carry the .ours mark.
 */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n) => n.toLocaleString('en-US');
const count = (n, one, many) => `${num(n)} ${n === 1 ? one : many || `${one}s`}`;
const pct = (a, b) => `${Math.round((100 * a) / b)}%`;

let D = null;
const ix = { id: new Map(), book: new Map(), out: new Map(), in: new Map(), chapterStart: new Map() };
const files = new Map();
let shared = null;

async function load(path) {
  if (!files.has(path)) {
    files.set(path, fetch(`data/${path}`, { cache: 'no-cache' }).then((r) => {
      if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
      return r.json();
    }).catch((e) => { files.delete(path); throw e; }));
  }
  return files.get(path);
}

function index() {
  D.topics.forEach((t, i) => { t.i = i; ix.id.set(t.id, t); });
  let at = 0;
  D.books.forEach((b) => {
    b.start = at;
    b.chapters.forEach((n, c) => { ix.chapterStart.set(`${b.id} ${c + 1}`, at); at += n; });
    ix.book.set(b.id, b);
  });
  D.total = at;
  D.see.forEach(([a, b, words]) => {
    (ix.out.get(a) || ix.out.set(a, []).get(a)).push({ to: b, words });
    (ix.in.get(b) || ix.in.set(b, []).get(b)).push({ from: a, words });
  });
  D.topics.forEach((t) => { t.linked = new Set([...(ix.out.get(t.i) || []).map((e) => e.to), ...(ix.in.get(t.i) || []).map((e) => e.from)].filter((i) => i !== t.i)); });
}

/* ---------------------------------------------------------------- pieces */

const chainUrl = (t, n) => `#/chain/${encodeURIComponent(t.id)}${n ? `/${n}` : ''}`;
const topicLink = (t) => (t.n ? `<a href="${chainUrl(t)}">${esc(t.title)}</a>` : `<a href="#/map/${encodeURIComponent(t.id)}">${esc(t.title)}</a>`);
const ours = (text, tip) => `<span class="ours" tabindex="0" data-tip="${esc(tip || 'Added by this project, not by Thompson.')}">${esc(text)}</span>`;
const added = (html) => `<span class="ours">${html}</span>`;   // the same mark, where a heading already explains it
/* A reference that opens its text in place. */
const verseRef = (p) => `<button class="ref" type="button" data-verse="${esc(p)}" aria-expanded="false">${esc(full(p))}</button>`;
const category = (id) => D.categories.find((c) => c.id === id);
const locus = (id) => D.loci.find((c) => c.id === id);

function parse(p) {
  const m = /^(\S+) (\d+):(\d+)(?:-(?:(\d+):)?(\d+))?$/.exec(p);
  return { book: m[1], c1: +m[2], v1: +m[3], c2: +(m[4] || m[2]), v2: +(m[5] || m[3]) };
}
const full = (p) => `${ix.book.get(p.slice(0, p.indexOf(' '))).name} ${p.slice(p.indexOf(' ') + 1).replace('-', '–')}`;
const ground = (p) => { const r = parse(p); return ix.chapterStart.get(`${r.book} ${r.c1}`) + r.v1 - 0.5; };
/* The KJV marks words supplied by the translators; they are printed in italics. */
const scripture = (s) => esc(s).replace(/\[([^\]]*)\]/g, '<i>$1</i>');

async function verses(p, limit = 4) {
  const r = parse(p), book = await load(`verses/${r.book}.json`), list = [], chapters = ix.book.get(r.book).chapters;
  for (let c = r.c1; c <= r.c2; c++) {
    for (let v = c === r.c1 ? r.v1 : 1; v <= (c === r.c2 ? r.v2 : chapters[c - 1]); v++) list.push([c, v, ...(book[`${c}:${v}`] || ['', []])]);
  }
  const line = ([c, v, text]) => `<p>${list.length > 1 ? `<sup>${r.c1 === r.c2 ? v : `${c}:${v}`}</sup>` : ''}${scripture(text)}</p>`;
  const rest = list.length > limit + 1 ? list.slice(limit) : [];
  return {
    html: list.slice(0, rest.length ? limit : list.length).map(line).join('')
      + (rest.length ? `<details><summary>Read the other ${rest.length} verses</summary>${rest.map(line).join('')}</details>` : ''),
    topics: [...new Set(list.flatMap((x) => x[3]))],
  };
}

function tips() {
  const tip = $('#tip');
  const show = (el, x, y) => {
    tip.textContent = el.getAttribute('data-tip');
    tip.hidden = false;
    tip.style.left = `${Math.max(8, Math.min(x + 12, innerWidth - tip.offsetWidth - 8))}px`;
    tip.style.top = `${y + 18 + tip.offsetHeight > innerHeight ? y - tip.offsetHeight - 10 : y + 18}px`;
  };
  document.addEventListener('mouseover', (e) => { const el = e.target.closest?.('[data-tip]'); if (el) show(el, e.clientX, e.clientY); else tip.hidden = true; });
  document.addEventListener('focusin', (e) => { const el = e.target.closest?.('[data-tip]'); if (el) { const r = el.getBoundingClientRect(); show(el, r.left, r.bottom - 10); } });
  document.addEventListener('focusout', () => { tip.hidden = true; });
  document.addEventListener('scroll', () => { tip.hidden = true; }, { passive: true, capture: true });
}

/* ---------------------------------------------------------------- the ground */

/** The plat: 66 books as lots, each as wide as its number of verses, with a chain staked on them. */
const SLIM = { poetry: 'Poetry', gospels: 'Gospels, Acts' };

function drawGround(el, rows, current) {
  const W = Math.max(300, el.clientWidth), slim = W < 620, top = 78, lotH = slim ? 80 : 108, floor = top + lotH;
  const x = (v) => (v / D.total) * W;
  const key = (r) => `${r[1]}|${r[2]}`;
  const at = rows.map((r) => x(ground(r[0])));
  const sec = rows.map((r, i) => i).filter((i) => key(rows[i]) === key(rows[current]));
  const arc = (a, b) => `M${a.toFixed(1)} ${top}Q${((a + b) / 2).toFixed(1)} ${(top - Math.min(76, 12 + Math.abs(b - a) * 0.42)).toFixed(1)} ${b.toFixed(1)} ${top}`;
  const here = parse(rows[current][0]).book, held = new Map();
  rows.forEach((r) => { const b = parse(r[0]).book; held.set(b, (held.get(b) || 0) + 1); });
  const measure = document.createElement('canvas').getContext('2d');
  const ui = getComputedStyle(el).fontFamily;
  measure.font = '500 12px ' + ui;
  const lots = D.books.map((b) => {
    const n = held.get(b.id) || 0, a = x(b.start), w = Math.max(0.8, x(b.verses)), mid = a + w / 2;
    return `<rect class="lot lot-${b.group}" x="${a.toFixed(2)}" y="${top}" width="${w.toFixed(2)}" height="${lotH}" data-tip="${esc(`${b.name}: ${n ? count(n, 'reference') : 'none in this chain'}`)}"${n ? ` data-book="${b.id}" style="cursor:pointer"` : ''}/>`
      + (w >= 13 ? `<text class="lot-name" transform="translate(${(mid + 4).toFixed(1)} ${floor - 6}) rotate(-90)">${esc(measure.measureText(b.name).width <= lotH - 38 ? b.name : b.id)}</text>` : '');
  }).join('');
  // Every part of the Bible is named; a name too wide for its ground drops a line and keeps a leader.
  measure.font = '500 13px ' + ui;
  const ends = [], names = D.groups.map((g) => {
    const bs = D.books.filter((b) => b.group === g.id), a = x(bs[0].start), z = x(bs[bs.length - 1].start + bs[bs.length - 1].verses);
    const text = (slim && SLIM[g.id]) || g.name, w = Math.ceil(measure.measureText(text).width) + 6, mid = (a + z) / 2, c = Math.max(w / 2, Math.min(W - w / 2, mid));
    let row = 0;
    while (ends[row] !== undefined && ends[row] + 8 > c - w / 2) row++;
    ends[row] = c + w / 2;
    const y = floor + 19 + row * 20;
    return `${a > 0 ? `<line class="bound" x1="${a.toFixed(1)}" x2="${a.toFixed(1)}" y1="${top - 5}" y2="${floor + 5}"/>` : ''}${row ? `<line class="leader" x1="${mid.toFixed(1)}" x2="${mid.toFixed(1)}" y1="${floor + 3}" y2="${y - 11}"/>` : ''}<text class="lot-label" x="${c.toFixed(1)}" y="${y}" text-anchor="middle">${esc(text)}</text>`;
  }).join('');
  const foot = floor + 19 + (ends.length - 1) * 20, unit = slim ? 5000 : 1000, bar = x(unit), H = foot + 32;
  const scale = `<g class="scale"><path d="M1 ${foot + 17}v7h${bar.toFixed(1)}v-7M${(1 + bar / 2).toFixed(1)} ${foot + 20}v4"/><text x="${(bar + 9).toFixed(1)}" y="${foot + 25}">${num(unit)} verses</text></g>`;
  const links = sec.slice(1).map((i, k) => (i === current ? '' : `<path class="link" d="${arc(at[sec[k]], at[i])}"/>`)).join('');
  const d = current > 0 ? arc(at[current - 1], at[current]) : '';
  const now = d ? `<mask id="laid" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><path class="laid" d="${d}" fill="none" stroke="#fff" stroke-width="16"/></mask>
    <g mask="url(#laid)"><path class="link now" d="${d}"/><path class="ring" d="${d}"/><path class="ring-in" d="${d}"/></g>` : '';
  measure.font = '600 14px ' + ui;
  const fx = at[current], name = full(rows[current][0]), right = fx + measure.measureText(name).width + 24 < W;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`The 66 books as a strip of ground. ${count(rows.length, 'reference')} staked; now at ${name}.`)}">
    ${lots}<rect class="neat" x="0.5" y="${top}" width="${W - 1}" height="${lotH}"/>${names}${scale}
    <rect class="lot on" x="${x(ix.book.get(here).start).toFixed(2)}" y="${top}" width="${Math.max(2, x(ix.book.get(here).verses)).toFixed(2)}" height="${lotH}" fill="none" pointer-events="none"/>
    ${at.map((a, i) => `<line class="stake${sec.includes(i) ? ' sec' : ''}" x1="${a.toFixed(1)}" x2="${a.toFixed(1)}" y1="${top}" y2="${top + (sec.includes(i) ? 26 : 12)}"/>`).join('')}
    ${links}${now}
    <line class="flag-line" x1="${fx}" x2="${fx}" y1="${top - 62}" y2="${top + 30}"/>
    <circle class="pin" cx="${fx}" cy="${top}" r="4"/>
    <path class="flag" d="M${fx} ${top - 64}l${right ? 14 : -14} 6l${right ? -14 : 14} 6z"/>
    <text class="flag-label" x="${fx + (right ? 19 : -19)}" y="${top - 53}" text-anchor="${right ? 'start' : 'end'}">${esc(name)}</text>
  </svg>`;
  const path = $('.laid', el);
  if (path && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const l = path.getTotalLength();
    path.animate([{ strokeDasharray: l, strokeDashoffset: l }, { strokeDasharray: l, strokeDashoffset: 0 }], { duration: 480, easing: 'cubic-bezier(.16,1,.3,1)' });
  }
}

const readings = (r) => [r[1] && r[1].slice(2), r[2] && r[2].replace(/^\d+\s*/, '')].filter(Boolean);

/** One stop of the walk: the ground, the verse, why it is there, and the steps. */
async function station(box, topic, rows, n, go) {
  const r = rows[n - 1];
  const v = await verses(r[0]);
  const others = v.topics.filter((i) => i !== topic.i).map((i) => D.topics[i]).sort((a, b) => b.n - a.n);
  $('.station', box).innerHTML = `
    <div class="where"><b>${esc(full(r[0]))}</b><span class="meta">Link ${n} of ${rows.length}</span></div>
    <p class="why">${readings(r).map(esc).join(' › ')}${readings(r).length && r[3] ? ' › ' : ''}${r[3] ? `<strong>${esc(r[3])}</strong>` : ''}</p>
    <blockquote class="verse">${v.html}</blockquote>
    <div class="steps">
      <button class="btn" type="button" data-step="1" ${n === rows.length ? 'disabled' : ''}>Next link</button>
      <button class="btn alt" type="button" data-step="-1" ${n === 1 ? 'disabled' : ''}>Previous</button>
    </div>
    <div class="also"><h3>${others.length ? `Other chains through this ${parse(r[0]).v1 === parse(r[0]).v2 ? 'verse' : 'reading'}` : 'No other chain passes here'}</h3>
      <ul class="topic-list">${others.slice(0, 14).map((t) => `<li>${topicLink(t)}</li>`).join('')}${others.length > 14 ? `<li class="meta">and ${others.length - 14} more</li>` : ''}</ul></div>`;
  $$('[data-step]', box).forEach((b) => b.addEventListener('click', () => go(n + +b.dataset.step)));
  const g = $('.ground', box);
  g._draw = () => drawGround(g, rows, n - 1);
  g._draw();
  $$('[data-book]', g).forEach((lot) => lot.addEventListener('click', () => go(rows.findIndex((x) => parse(x[0]).book === lot.dataset.book) + 1)));
}

/* ---------------------------------------------------------------- views */

const view = () => $('#view');

async function home() {
  const t = ix.id.get('FAITH-UNBELIEF'), rows = await load(`chains/${t.i}.json`), c = D.counts;
  view().innerHTML = `
    <h1>One theme, followed through the whole Bible</h1>
    <p class="lead">Frank Thompson laid chains across Scripture: start at one verse, and each link sends you to the next on the same theme. Here is one of them, <a href="${chainUrl(t)}">${esc(t.title)}</a>, staked on the 66 books. Take the next link.</p>
    <div id="walk"><div class="ground"></div><div class="station"></div></div>
    <h2>What the work holds</h2>
    <p class="lead">${num(c.topics)} chains and ${num(c.refs)} references, in the order he printed them, with his headings. ${num(c.bridges)} chains join the Old and the New Testament. Between the themes he left ${num(c.see)} notes that say “see also”: a network of his own making.</p>
    <p class="steps"><a class="btn" href="#/questions">See what can be asked</a><a class="btn alt" href="#/map">Open the illustrated map</a></p>
    <h2>Whose hand is it?</h2>
    <p class="prose">The choice of verses, their order, the headings and the “see also” links are Thompson’s. What this project added is marked ${ours('like this')}: the grouping of themes by category, their place in theology, and any connection inferred from a shared verse.</p>`;
  const box = $('#walk');
  const go = (n) => station(box, t, rows, Math.max(1, Math.min(rows.length, n)), go);
  // Opens inside the gallery of victorious faith, where the headings show what a chain is.
  await go(rows.findIndex((r) => r[0] === 'Rom 10:17') + 1 || 1);
}

async function chain(arg) {
  const [id, at] = (arg || '').split('/');
  const t = ix.id.get(id) || ix.id.get('PRAYER');
  if (!t.n) { location.replace(`#/map/${encodeURIComponent(t.id)}`); return; }
  const rows = await load(`chains/${t.i}.json`);
  let n = Math.max(1, Math.min(rows.length, +at || 1));
  const blocks = [];
  rows.forEach((r, i) => {
    let part = blocks[blocks.length - 1];
    if (!part || part.name !== r[1]) blocks.push(part = { name: r[1], secs: [] });
    let s = part.secs[part.secs.length - 1];
    if (!s || s.name !== r[2]) part.secs.push(s = { name: r[2], heads: [] });
    let h = s.heads[s.heads.length - 1];
    if (!h || h.name !== r[3]) s.heads.push(h = { name: r[3], refs: [] });
    h.refs.push(i + 1);
  });
  const refs = (h) => `${h.name ? `<p class="head">${esc(h.name)}</p>` : ''}<div class="refs">${h.refs.map((k) => `<a href="${chainUrl(t, k)}" data-n="${k}">${esc(rows[k - 1][0])}</a>`).join('')}</div>`;
  view().innerHTML = `
    <div class="theme-head"><img src="icons/${esc(t.icon)}.svg" alt=""><div><h1>${esc(t.title)}</h1>
      <p class="meta">${t.desc ? `${esc(t.desc)}. ` : ''}${count(rows.length, 'reference')} in ${count(Object.keys(t.books).length, 'book')} · ${ours(category(t.cat).name)}${t.locus ? ` · ${ours(locus(t.locus).name)}` : ''}</p></div></div>
    <div class="filters"><label class="field"><span>Walk another chain</span><input type="text" id="jump" list="all-topics" placeholder="Type a theme"></label>
      ${t.linked.size ? `<a class="btn alt" href="#/map/${encodeURIComponent(t.id)}">See its ${count(t.linked.size, 'linked theme')}</a>` : ''}</div>
    <div class="ground"></div>
    <div class="walk"><div class="station"></div>
      <div class="outline"><h2>The whole chain</h2>${blocks.map((b) => `${b.name ? `<p class="part">${esc(b.name.slice(2))}</p>` : ''}${b.secs.map((s) => (s.name || blocks.length > 1 || b.secs.length > 1
        ? `<details data-from="${s.heads[0].refs[0]}" data-to="${s.heads[s.heads.length - 1].refs.slice(-1)[0]}"><summary>${esc(s.name.replace(/^\d+\s*/, '') || 'General references')}</summary>${s.heads.map(refs).join('')}</details>`
        : s.heads.map(refs).join(''))).join('')}`).join('')}</div></div>`;
  topicInput($('#jump'), (x) => { location.hash = chainUrl(x); });
  const go = async (k) => {
    n = Math.max(1, Math.min(rows.length, k));
    history.replaceState(null, '', chainUrl(t, n));
    await station(view(), t, rows, n, go);
    $$('.outline [data-n]').forEach((a) => (+a.dataset.n === n ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    const d = $$('.outline details').find((x) => +x.dataset.from <= n && +x.dataset.to >= n);
    if (d) d.open = true;
    const a = $('.outline [aria-current]'), o = $('.outline');
    if (a && o.scrollHeight > o.clientHeight) o.scrollTop = a.offsetTop - o.clientHeight / 2;
  };
  $$('.outline [data-n]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); go(+a.dataset.n); }));
  step = (d) => go(n + d);
  await go(n);
}

/** Text field that completes over the titles. */
function topicInput(el, pick) {
  if (!$('#all-topics')) {
    const list = document.createElement('datalist');
    list.id = 'all-topics';
    list.innerHTML = D.topics.map((t) => `<option value="${esc(t.title)}">`).join('');
    document.body.append(list);
  }
  const find = () => {
    const v = el.value.trim().toLowerCase();
    return v && (D.topics.find((t) => t.title.toLowerCase() === v));
  };
  el.addEventListener('input', () => { const t = find(); if (t && el.dataset.wait === undefined) pick(t); });
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || el.dataset.wait !== undefined) return;
    const v = el.value.trim().toLowerCase(), t = find() || (v && D.topics.filter((x) => x.title.toLowerCase().includes(v)).sort((a, b) => b.n - a.n)[0]);
    if (t) pick(t);
  });
  return find;
}

const list = { q: '', cat: '', sort: 'n', max: 60 };

function themes() {
  view().innerHTML = `<h1>All themes</h1>
    <p class="lead">${num(D.counts.topics)} chains, from a single verse to ${num(Math.max(...D.topics.map((t) => t.n)))}. ${D.counts.pointers} more entries only send the reader elsewhere.</p>
    <div class="filters"><label class="field"><span>Find a theme</span><input type="search" id="q" value="${esc(list.q)}" placeholder="faith, Moses, bread…"></label>
      <label class="field"><span>${ours('Category')}</span><select id="cat"><option value="">all</option>${D.categories.map((c) => `<option value="${c.id}"${list.cat === c.id ? ' selected' : ''}>${esc(c.name)} (${c.topics})</option>`).join('')}</select></label>
      <label class="field"><span>Order</span><select id="sort">${[['n', 'longest first'], ['books', 'most books'], ['see', 'most linked themes'], ['az', 'alphabetical']].map(([v, t]) => `<option value="${v}"${list.sort === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div>
    <div id="found"></div>`;
  const draw = () => {
    const q = list.q.toLowerCase();
    const by = { n: (a, b) => b.n - a.n, books: (a, b) => Object.keys(b.books).length - Object.keys(a.books).length || b.n - a.n, see: (a, b) => b.linked.size - a.linked.size || b.n - a.n, az: () => 0 }[list.sort];
    const hit = D.topics.filter((t) => (!list.cat || t.cat === list.cat) && (!q || t.title.toLowerCase().includes(q) || t.desc.toLowerCase().includes(q))).sort(by);
    $('#found').innerHTML = `<p class="meta">${count(hit.length, 'theme')}.</p><div class="scroll"><table><thead><tr><th>Theme</th><th class="num">References</th><th class="num">Books</th><th class="num">Themes linked by “see also”</th></tr></thead><tbody>
      ${hit.slice(0, list.max).map((t) => `<tr><td>${topicLink(t)}${t.desc ? ` <span class="meta">${esc(t.desc)}</span>` : ''}</td><td class="num">${t.n || '–'}</td><td class="num">${Object.keys(t.books).length || '–'}</td><td class="num">${t.linked.size ? `<a href="#/map/${encodeURIComponent(t.id)}">${t.linked.size}</a>` : '–'}</td></tr>`).join('')}</tbody></table></div>
      ${hit.length ? '' : '<p class="empty">No theme matches. Try a shorter word, or clear the category.</p>'}
      ${hit.length > list.max ? `<p><button class="btn alt" type="button" id="more">Show ${Math.min(60, hit.length - list.max)} more</button></p>` : ''}`;
    $('#more')?.addEventListener('click', () => { list.max += 60; draw(); });
  };
  $('#q').addEventListener('input', (e) => { list.q = e.target.value.trim(); list.max = 60; draw(); });
  $('#cat').addEventListener('change', (e) => { list.cat = e.target.value; list.max = 60; draw(); });
  $('#sort').addEventListener('change', (e) => { list.sort = e.target.value; draw(); });
  draw();
}

/* --- questions */

const barRow = (t, value, max, unit) => `<div class="bar-row"><span>${topicLink(t)}</span><span><span class="bar" style="display:block;width:${(100 * value) / max}%"></span></span><span class="num meta">${value} ${unit}</span></div>`;

async function verseRows(rows) {
  return (await Promise.all(rows.map(async ([p, ts]) => `<li class="verse-row"><b>${esc(full(p))}</b><div class="verse">${(await verses(p)).html}</div>
    <ul class="topic-list">${ts.map((i) => `<li>${topicLink(D.topics[i])}</li>`).join('') || '<li class="empty">In no chain.</li>'}</ul></li>`))).join('');
}

async function questions(arg) {
  const q = D.questions.find((x) => x.id === arg) || D.questions[0];
  let body = '';
  if (q.kind === 'topics') body = q.rows.map(([i, v, u]) => barRow(D.topics[i], v, Math.max(...q.rows.map((r) => r[1])), u)).join('');
  if (q.kind === 'split') {
    const max = Math.max(...q.rows.map((r) => r[1] + r[2]));
    body = `<p class="key"><span><span class="swatch old"></span>Old Testament</span><span><span class="swatch new"></span>New Testament</span></p>${q.rows.map(([i, o, n]) => `<div class="bar-row"><span>${topicLink(D.topics[i])}</span><span class="bars2"><span class="old" style="width:${(100 * o) / max}%"></span><span class="new" style="width:${(100 * n) / max}%"></span></span><span class="num meta">${o} + ${n}</span></div>`).join('')}`;
  }
  if (q.kind === 'books') {
    body = D.groups.map((g) => `<h3>${esc(g.name)}</h3>${q.rows.filter(([b]) => ix.book.get(b).group === g.id).map(([b, v]) => `<div class="bar-row"><span>${esc(ix.book.get(b).name)}</span><span><span class="bar" style="display:block;width:${v}%"></span></span><span class="num meta">${Math.round(v)}%</span></div>`).join('')}`).join('');
  }
  if (q.kind === 'pairs') body = q.rows.map(([i]) => pairRow(D.topics[i])).join('') + '<p><a class="btn alt" href="#/pairs">See every pair</a></p>';
  if (q.kind === 'shared') {
    body = `<ul class="rows">${q.rows.map(([a, b, n, ex]) => `<li>${topicLink(D.topics[a])} and ${topicLink(D.topics[b])} · ${ours(count(n, 'shared verse'), 'Inferred from the verses. Thompson printed no “see also” between these themes.')}<br><span class="meta">${ex.map(verseRef).join('; ')}${n > ex.length ? '…' : ''}</span></li>`).join('')}</ul>`;
  }
  if (q.kind === 'verses') body = `<ul class="rows">${await verseRows(q.rows)}</ul>`;
  view().innerHTML = `<h1>Questions the chains can answer</h1>
    <p class="lead">A topical Bible is made to be consulted. With its structure recovered it can also be questioned. Every answer is a count over the chains, and opens to them.</p>
    <div class="split"><ol class="index">${D.questions.map((x) => `<li><a href="#/questions/${x.id}" ${x.id === q.id ? 'aria-current="true"' : ''}>${esc(x.title)}</a></li>`).join('')}</ol>
      <div class="question"><h2>${esc(q.title)}</h2><p class="answer">${esc(q.answer)}</p><p class="meta">${esc(q.note)}</p>${body}</div></div>`;
}

/* --- illustrated map */

const groupsFor = (nodes) => D.categories.filter((c) => nodes.some((n) => n.group === c.id)).map((c) => ({ id: c.id, title: c.name.split(':')[0] }));

function seeEdges(ids, centres) {
  const pairs = new Map();
  D.see.forEach(([a, b]) => {
    if (a === b || !ids.has(a) || !ids.has(b) || !(centres.has(a) || centres.has(b))) return;
    const k = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (pairs.has(k)) pairs.get(k).kind = pairs.get(k).from === String(a) ? pairs.get(k).kind : 'both';
    else pairs.set(k, { from: String(a), to: String(b), kind: 'see' });
  });
  return [...pairs.values()];
}
const node = (i) => { const t = D.topics[i]; return { id: String(i), label: t.title, icon: t.icon, group: t.cat, size: t.n }; };

/** The tour: the headings of theology in their usual order, then what lies outside them. */
function scenes() {
  const links = (i) => [...(ix.out.get(i) || []).map((e) => e.to), ...(ix.in.get(i) || []).map((e) => e.from)].filter((x) => x !== i);
  const make = (title, topics, text) => {
    const centres = topics.filter((t) => t.see_in + t.see_out).sort((a, b) => (b.see_in + b.see_out) - (a.see_in + a.see_out) || b.n - a.n).slice(0, 3).map((t) => t.i);
    const tally = new Map();
    centres.forEach((c) => new Set(links(c)).forEach((x) => { if (!centres.includes(x)) tally.set(x, (tally.get(x) || 0) + 1); }));
    const near = [...tally].sort((a, b) => b[1] - a[1] || D.topics[b[0]].see_in - D.topics[a[0]].see_in).slice(0, 14).map(([x]) => x);
    return { title, centres, near, text: text(centres.map((c) => D.topics[c]), tally.size) };
  };
  const names = (ts) => ts.map((t) => t.title).join(', ').replace(/, ([^,]*)$/, ' and $1');
  return [...D.loci.map((l) => make(l.name, D.topics.filter((t) => t.locus === l.id), (cs, n) => `${count(l.topics, 'chain')} and ${num(l.refs)} references stand under this heading. Thompson ties ${names(cs)} to ${count(n, 'other theme')}${n > 14 ? '; the 14 closest are drawn' : ''}.`)),
    make('Outside the headings', D.topics.filter((t) => !t.locus), (cs, n) => `Home, nation and daily work have no chapter in most systematic theologies. Here they are among the largest chains, tied to ${count(n, 'other theme')}${n > 14 ? '; the 14 closest are drawn' : ''}.`)];
}

const legend = (hasShared) => `<p class="key"><span><span class="line"></span>Thompson’s “see also”</span><span><span class="line both"></span>in both directions</span>${hasShared ? `<span><span class="line shared"></span>${ours('shared verses', 'Inferred from the verses. Thompson printed no link here.')}</span>` : ''}</p>
  <p class="key"><span>The drawings and the ${ours('titles over each group', 'Reading categories added by this project to guide the eye. They state nothing about the text.')} are this project’s. A drawing only helps to recognise its theme.</span></p>`;

function nodeNote(i, from, centre) {
  const t = D.topics[i];
  const words = (list, key) => list.filter((e) => from.has(e[key]) && e[key] !== i).map((e) => `<li>${key === 'from' ? `${topicLink(D.topics[e.from])} sends here` : `sends to ${topicLink(D.topics[e.to])}`}${e.words.length ? `: “${esc(e.words.join('”, “'))}”` : ''}</li>`).join('');
  return `<div class="node-note"><h3>${esc(t.title)}</h3><p class="meta">${t.desc ? `${esc(t.desc)}. ` : ''}${t.n ? count(t.n, 'reference') : 'Sends the reader elsewhere; no references of its own'}</p>
    <ul class="prose meta">${words(ix.in.get(i) || [], 'from')}${words(ix.out.get(i) || [], 'to')}</ul>
    <p>${t.n ? `<a href="${chainUrl(t)}">Walk this chain</a>${centre ? '' : ' · '}` : ''}${centre ? '' : `<a href="#/map/${encodeURIComponent(t.id)}">Put it in the centre</a>`}</p></div>`;
}

async function map(arg) {
  const m = /^scene-(\d+)$/.exec(arg || 'scene-1');
  if (!m) return themeMap(arg);
  const all = scenes(), k = Math.max(0, Math.min(all.length - 1, +m[1] - 1)), s = all[k];
  const ids = [...s.centres, ...s.near], nodes = ids.map(node);
  view().innerHTML = `<h1>Illustrated map</h1>
    <p class="lead">The themes as Thompson tied them together, one scene at a time, in ${ours('the order of a systematic theology', 'Thompson did not arrange his book this way. The order is a reading aid of this project.')}. Only his own “see also” links are drawn.</p>
    <div class="filters"><label class="field"><span>Put one theme in the centre</span><input type="text" id="centre" list="all-topics" placeholder="Type a theme"></label></div>
    <div class="map-grid"><div><div class="graph" role="img" aria-label="${esc(`${s.title}: ${ids.map((i) => D.topics[i].title).join('; ')}`)}"></div>${legend()}</div>
      <div class="scene"><h2>${added(esc(s.title))}</h2><p class="scene-text">${esc(s.text)}</p>
        <div class="steps"><a class="btn alt" ${k ? `href="#/map/scene-${k}"` : 'aria-disabled="true" style="opacity:.4;pointer-events:none"'}>Previous</a><a class="btn" ${k < all.length - 1 ? `href="#/map/scene-${k + 2}"` : 'aria-disabled="true" style="opacity:.4;pointer-events:none"'}>Next scene</a><span class="meta">${k + 1} / ${all.length}</span></div>
        <div id="note"><p class="meta">Select a theme to read the wording of its links.</p></div>
        <ol class="scene-list">${all.map((x, i) => `<li><a href="#/map/scene-${i + 1}" ${i === k ? 'aria-current="true"' : ''}><span>${i + 1}</span><b class="ours">${esc(x.title)}</b></a></li>`).join('')}</ol></div></div>`;
  topicInput($('#centre'), (t) => { location.hash = `#/map/${encodeURIComponent(t.id)}`; });
  const set = new Set(ids);
  Graph.draw($('.graph'), { nodes, edges: seeEdges(set, new Set(s.centres)), centres: s.centres.map(String), groups: groupsFor(nodes), onTap: (id) => { $('#note').innerHTML = nodeNote(+id, set); } });
}

let withShared = false;

async function themeMap(id) {
  const t = ix.id.get(id);
  if (!t) { location.replace('#/map/scene-1'); return; }
  const linked = t.linked;
  const pairs = t.n ? (await load('shared.json')).filter(([a, b]) => (a === t.i || b === t.i)) : [];
  const extra = pairs.map(([a, b, n, ex]) => ({ i: a === t.i ? b : a, n, ex })).filter((x) => !linked.has(x.i)).sort((a, b) => b.n - a.n).slice(0, 12);
  const on = withShared || !linked.size, ids = [t.i, ...linked, ...(on ? extra.map((x) => x.i) : [])], nodes = ids.map(node);
  const edges = seeEdges(new Set(ids), new Set([t.i])).concat(on ? extra.map((x) => ({ from: String(t.i), to: String(x.i), kind: 'shared', label: count(x.n, 'verse') })) : []);
  view().innerHTML = `<h1>${esc(t.title)}</h1>
    <p class="lead">${linked.size ? `Thompson ties this theme to ${count(linked.size, 'other')}: it sends the reader to ${t.see_out} and is named by ${t.see_in}.` : 'Thompson printed no “see also” for this theme.'} ${!linked.size && extra.length ? 'The links below come only from shared verses.' : ''}</p>
    <div class="filters"><label class="field"><span>Put another theme in the centre</span><input type="text" id="centre" list="all-topics" placeholder="Type a theme"></label>
      ${linked.size && extra.length ? `<button class="chip" id="toggle" type="button" aria-pressed="${on}">Add themes that only share verses</button>` : ''}
      ${t.n ? `<a class="btn alt" href="${chainUrl(t)}">Walk this chain</a>` : ''}<a class="btn alt" href="#/map/scene-1">Back to the scenes</a></div>
    <div class="map-grid one"><div><div class="graph" role="img" aria-label="${esc(`${t.title} and its linked themes: ${ids.slice(1).map((i) => D.topics[i].title).join('; ')}`)}"></div>${legend(on && extra.length)}</div>
      <div class="scene"><div id="note">${ids.length > 1 ? nodeNote(t.i, linked, true) : '<p class="empty">This theme stands alone: no printed link and no shared verse.</p>'}</div></div></div>`;
  topicInput($('#centre'), (x) => { location.hash = `#/map/${encodeURIComponent(x.id)}`; });
  $('#toggle')?.addEventListener('click', () => { withShared = !withShared; themeMap(id); });
  Graph.draw($('.graph'), { nodes, edges, centres: [String(t.i)], groups: groupsFor(nodes.slice(1)), onTap: (x) => {
    const e = extra.find((y) => y.i === +x && on);
    $('#note').innerHTML = (+x === t.i ? nodeNote(t.i, linked, true) : nodeNote(+x, new Set([t.i]))) + (e ? `<p class="meta">${ours(`Shares ${count(e.n, 'verse')} with ${t.title}`, 'Inferred from the verses, not printed by Thompson.')}: ${e.ex.map(verseRef).join('; ')}${e.n > e.ex.length ? '…' : ''}</p>` : '');
  } });
}

/* --- paired themes */

const pairRow = (t, max) => {
  const [a, b] = t.balance, m = max || Math.max(a, b);
  return `<a class="bar-row" href="#/pairs/${encodeURIComponent(t.id)}" style="text-decoration:none;color:inherit"><span style="text-decoration:underline;text-underline-offset:3px;color:var(--cover-3)">${esc(t.title)}</span>
    <span class="balance"><span class="l side-a" style="width:${(100 * a) / m}%"></span><span class="r side-b" style="width:${(100 * b) / m}%"></span></span><span class="num meta">${a} | ${b}</span></a>`;
};

async function pairs(arg) {
  const all = D.topics.filter((t) => t.balance.length), t = ix.id.get(arg);
  if (t?.balance.length) {
    const rows = await load(`chains/${t.i}.json`), [A, B] = t.side_books;
    const sum = (o, g) => D.books.filter((b) => b.group === g).reduce((s, b) => s + (o[b.id] || 0), 0);
    const max = Math.max(...D.groups.flatMap((g) => [sum(A, g.id), sum(B, g.id)]), 1);
    const part = (k) => [...new Set(rows.filter((r) => r[4] === k).map((r) => r[1]))].map((p) => {
      const n = rows.findIndex((r) => r[1] === p) + 1, c = rows.filter((r) => r[1] === p).length;
      return `<li><a href="${chainUrl(t, n)}">${esc(p.slice(2))}</a> <span class="meta">${c}</span></li>`;
    }).join('');
    view().innerHTML = `<h1>${esc(t.title)}</h1><p class="lead">${t.balance[0]} references stand under ${esc(t.sides[0])} and ${t.balance[1]} under ${esc(t.sides[1])}.</p>
      <p><a class="btn" href="${chainUrl(t)}">Walk this chain</a> <a class="btn alt" href="#/pairs">All pairs</a></p>
      <h2>Where each side stands in Scripture</h2><p class="key"><span><span class="swatch side-a"></span>${esc(t.sides[0])}</span><span><span class="swatch side-b"></span>${esc(t.sides[1])}</span></p>
      ${D.groups.map((g) => { const a = sum(A, g.id), b = sum(B, g.id); return `<div class="bar-row"><span>${esc(g.name)}</span><span class="balance"><span class="l side-a" style="width:${(100 * a) / max}%"></span><span class="r side-b" style="width:${(100 * b) / max}%"></span></span><span class="num meta">${a} | ${b}</span></div>`; }).join('')}
      <h2>The parts Thompson gives to each side</h2><div class="split" style="grid-template-columns:repeat(auto-fit,minmax(16rem,1fr))"><div><h3>${esc(t.sides[0])}</h3><ul class="rows">${part(0)}</ul></div><div><h3>${esc(t.sides[1])}</h3><ul class="rows">${part(1)}</ul></div></div>`;
    return;
  }
  view().innerHTML = `<h1>Paired themes</h1>
    <p class="lead">Thompson often binds two sides into one chain: faith and unbelief, light and darkness. In ${all.length} themes his lettered parts tell which side each verse is on. The bars show how much Scripture he gave to each.</p>
    <p class="key"><span><span class="swatch side-a"></span>side named first</span><span><span class="swatch side-b"></span>side named second</span></p>
    ${all.sort((a, b) => b.n - a.n).map((x) => pairRow(x, Math.max(...all.flatMap((y) => y.balance)))).join('')}
    <p class="meta">Parts were assigned to sides from their titles, and the doubtful ones were read one by one; the rule is in <a href="#/method">Method</a>.</p>`;
}

/* --- crossroads */

const cross = { min: 5, group: '', max: 20 };

async function crossroads() {
  const hit = D.crossroads.filter(([p, ts]) => ts.length >= cross.min && (!cross.group || ix.book.get(p.split(' ')[0]).group === cross.group));
  const body = await verseRows(hit.slice(0, cross.max));
  view().innerHTML = `<h1>Crossroad verses</h1>
    <p class="lead">Some verses carry many themes at once. ${num(D.crossroads.length)} of them stand in five chains or more: follow any one out of the crossing.</p>
    <div class="filters"><div class="set"><span>Chains</span>${[5, 6, 7, 8].map((n) => `<button class="chip" type="button" data-min="${n}" aria-pressed="${cross.min === n}">${n} or more</button>`).join('')}</div>
      <label class="field"><span>Part of the Bible</span><select id="grp"><option value="">all</option>${D.groups.map((g) => `<option value="${g.id}"${cross.group === g.id ? ' selected' : ''}>${esc(g.name)}</option>`).join('')}</select></label></div>
    <p class="meta">${count(hit.length, 'verse')}.</p><ul class="rows">${body || '<li class="empty">No verse here has that many chains. Lower the number or widen the choice.</li>'}</ul>
    ${hit.length > cross.max ? `<button class="btn alt" type="button" id="more">Show ${Math.min(20, hit.length - cross.max)} more</button>` : ''}`;
  $$('[data-min]').forEach((b) => b.addEventListener('click', () => { cross.min = +b.dataset.min; cross.max = 20; crossroads(); }));
  $('#grp').addEventListener('change', (e) => { cross.group = e.target.value; cross.max = 20; crossroads(); });
  $('#more')?.addEventListener('click', () => { cross.max += 20; crossroads(); });
}

/* --- matrix */

const mx = { rows: 'top', cols: 'groups', how: 'share', cell: '' };

function matrix() {
  const rows = mx.rows === 'top' ? D.topics.slice().sort((a, b) => b.n - a.n).slice(0, 25).map((t) => ({ id: t.id, name: t.title, topics: [t], url: chainUrl(t) }))
    : (mx.rows === 'loci' ? D.loci : D.categories).map((x) => ({ id: x.id, name: x.name, topics: D.topics.filter((t) => t[mx.rows === 'loci' ? 'locus' : 'cat'] === x.id) }));
  const cols = mx.cols === 'groups' ? D.groups.map((g) => ({ id: g.id, name: g.name, slim: { law: 'Law', history: 'Hist', poetry: 'Poet', prophets: 'Pro', gospels: 'Gos', letters: 'Let', revelation: 'Rev' }[g.id], books: D.books.filter((b) => b.group === g.id) })) : D.books.map((b) => ({ id: b.id, name: b.id, tip: b.name, books: [b] }));
  const val = (r, c) => r.topics.reduce((s, t) => s + c.books.reduce((x, b) => x + (t.books[b.id] || 0), 0), 0);
  const size = (c) => c.books.reduce((s, b) => s + b.verses, 0);
  const cells = rows.map((r) => { const v = cols.map((c) => val(r, c)), d = v.map((n, i) => n / size(cols[i])); return { v, d, sum: v.reduce((a, b) => a + b, 0), top: Math.max(...(mx.how === 'share' ? v : d), 1e-9) }; });
  view().innerHTML = `<h1>Books and themes</h1>
    <p class="lead">Where in the Bible each theme gathers its verses. Every cell opens the chains it counts.</p>
    <div class="filters"><div class="set"><span>Rows</span>${[['top', '25 longest chains'], ['loci', 'Headings of theology'], ['cat', 'Categories']].map(([v, t]) => `<button class="chip" type="button" data-rows="${v}" aria-pressed="${mx.rows === v}">${t}</button>`).join('')}</div>
      <div class="set"><span>Columns</span>${[['groups', 'Parts of the Bible'], ['books', '66 books']].map(([v, t]) => `<button class="chip" type="button" data-cols="${v}" aria-pressed="${mx.cols === v}">${t}</button>`).join('')}</div>
      <div class="set"><span>Shade by</span>${[['share', 'references'], ['density', 'references per verse']].map(([v, t]) => `<button class="chip" type="button" data-how="${v}" aria-pressed="${mx.how === v}">${t}</button>`).join('')}</div></div>
    ${mx.cols === 'books' ? '<p class="meta">The table runs on to the right, from Genesis to Revelation.</p>' : ''}<div class="scroll"><table class="matrix ${mx.cols}"><thead><tr><th>${mx.rows === 'top' ? 'Theme' : ours(mx.rows === 'loci' ? 'Heading' : 'Category')}</th>${cols.map((c) => `<th${c.tip ? ` data-tip="${esc(c.tip)}"` : ''}${c.slim ? ` aria-label="${esc(c.name)}"` : ''}>${c.slim ? `<span class="wide">${esc(c.name)}</span><span class="slim">${c.slim}</span>` : esc(c.name)}${mx.cols === 'groups' ? `<small>${num(size(c))} verses</small>` : ''}</th>`).join('')}</tr></thead><tbody>
      ${rows.map((r, i) => `<tr><th scope="row">${r.url ? `<a href="${r.url}">${esc(r.name)}</a>` : added(esc(r.name))}</th>${cols.map((c, j) => { const n = cells[i].v[j]; if (!n) return '<td class="zero">·</td>';
        const lv = 1 + Math.min(5, Math.floor(((mx.how === 'share' ? n : cells[i].d[j]) / cells[i].top) * 5.001)), k = `${r.id}#${c.id}`;
        return `<td><button type="button" class="${lv >= 5 ? 'dark' : ''}" style="background:var(--s${lv})" data-k="${esc(k)}" aria-pressed="${mx.cell === k}" aria-label="${esc(`${r.name}, ${c.tip || c.name}: ${n}`)}">${n}</button></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="meta">Each row is shaded against its own darkest cell. ${mx.how === 'density' ? 'Shade follows references divided by the number of verses in the column, so short books are not hidden by long ones.' : 'Shade follows the number of references; long parts of the Bible naturally hold more.'}</p><div id="cell"></div>`;
  [['rows', 'data-rows'], ['cols', 'data-cols'], ['how', 'data-how']].forEach(([k, a]) => $$(`[${a}]`).forEach((b) => b.addEventListener('click', () => { mx[k] = b.getAttribute(a); mx.cell = ''; matrix(); })));
  const open = async (k) => {
    mx.cell = k;
    $$('.matrix [data-k]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === k)));
    if (!k) { $('#cell').innerHTML = ''; return; }
    const [ri, ci] = k.split('#'), r = rows.find((x) => x.id === ri), c = cols.find((x) => x.id === ci), set = new Set(c.books.map((b) => b.id));
    const ts = r.topics.map((t) => ({ t, n: c.books.reduce((s, b) => s + (t.books[b.id] || 0), 0) })).filter((x) => x.n).sort((a, b) => b.n - a.n);
    let html;
    if (ts.length === 1) {
      const ch = await load(`chains/${ts[0].t.i}.json`);
      html = `<div class="refs">${ch.map((x, i) => [x, i + 1]).filter(([x]) => set.has(x[0].split(' ')[0])).map(([x, i]) => `<a href="${chainUrl(ts[0].t, i)}" data-tip="${esc(x[3] || readings(x).join(' › '))}">${esc(x[0])}</a>`).join('')}</div>`;
    } else html = `<ul class="topic-list">${ts.slice(0, 40).map((x) => `<li>${topicLink(x.t)} <span class="meta">${x.n}</span></li>`).join('')}${ts.length > 40 ? `<li class="meta">and ${ts.length - 40} more</li>` : ''}</ul>`;
    $('#cell').innerHTML = `<h2>${esc(r.name)} in ${esc(c.tip || c.name)}</h2>${html}`;
  };
  $$('.matrix [data-k]').forEach((b) => b.addEventListener('click', () => open(mx.cell === b.dataset.k ? '' : b.dataset.k)));
}

/* --- paths */

function shortest(adj, a, b, limit = 4) {
  const dist = new Map([[a, 0]]), from = new Map([[a, []]]), queue = [a];
  for (let q = 0; q < queue.length; q++) {
    const u = queue[q];
    if (u === b) break;
    for (const v of adj.get(u) || []) {
      if (!dist.has(v)) { dist.set(v, dist.get(u) + 1); from.set(v, [u]); queue.push(v); } else if (dist.get(v) === dist.get(u) + 1) from.get(v).push(u);
    }
  }
  if (!dist.has(b)) return [];
  const out = [];
  const back = (x, path) => {
    if (out.length >= limit) return;
    if (x === a) { out.push([a, ...path]); return; }
    from.get(x).sort((m, n) => D.topics[n].n - D.topics[m].n).forEach((p) => back(p, [x, ...path]));
  };
  back(b, []);
  return out;
}

async function paths(arg) {
  const [x, y] = (arg || 'FAITH-UNBELIEF..MUSIC').split('..'), a = ix.id.get(x) || ix.id.get('FAITH-UNBELIEF'), b = ix.id.get(y) || ix.id.get('MUSIC');
  view().innerHTML = `<h1>Paths between themes</h1>
    <p class="lead">How does one theme lead to another? First by Thompson’s own “see also” links. Then, if you allow it, by verses that two chains share: a connection the reader makes, and marked as such.</p>
    <form class="filters" id="f"><label class="field"><span>From</span><input type="text" id="a" list="all-topics" data-wait value="${esc(a.title)}"></label>
      <label class="field"><span>To</span><input type="text" id="b" list="all-topics" data-wait value="${esc(b.title)}"></label><button class="btn" type="submit">Find the path</button></form>
    <p class="meta" id="msg" role="status"></p><div id="out"></div>`;
  const fa = topicInput($('#a')), fb = topicInput($('#b'));
  $('#f').addEventListener('submit', (e) => {
    e.preventDefault();
    const p = fa(), q = fb();
    if (!p || !q) { $('#msg').textContent = `No theme is called “${(!p ? $('#a') : $('#b')).value}”. Choose one from the list.`; return; }
    location.hash = `#/paths/${encodeURIComponent(p.id)}..${encodeURIComponent(q.id)}`;
  });
  if (a === b) { $('#out').innerHTML = '<p class="empty">Choose two different themes.</p>'; return; }
  const adj = new Map(), word = new Map();
  const join = (m, p, q) => { (m.get(p) || m.set(p, new Set()).get(p)).add(q); (m.get(q) || m.set(q, new Set()).get(q)).add(p); };
  D.see.forEach(([p, q, w]) => { if (p !== q) { join(adj, p, q); word.set(`${p}|${q}`, w); } });
  const sh = new Map(), wide = new Map([...adj].map(([k, v]) => [k, new Set(v)]));
  (await load('shared.json')).forEach(([p, q, n, ex]) => { sh.set(`${p}|${q}`, [n, ex]); join(wide, p, q); });
  const printed = (p, q) => [[p, q], [q, p]].filter(([m, n]) => word.has(`${m}|${n}`)).map(([m, n]) => { const w = word.get(`${m}|${n}`)[0]; return `Under ${topicLink(D.topics[m])}, Thompson’s note${w ? ` “${esc(w)}”` : ''} sends the reader to ${topicLink(D.topics[n])}.`; });
  const share = (p, q) => { const s = sh.get(p < q ? `${p}|${q}` : `${q}|${p}`); return `${topicLink(D.topics[p])} and ${topicLink(D.topics[q])} ${ours(`share ${count(s[0], 'verse')}`, 'Inferred from the verses, not printed by Thompson.')}: ${s[1].slice(0, 4).map(verseRef).join('; ')}${s[0] > 4 ? '…' : ''}.`; };
  const show = (p) => `<div class="path"><p class="path-title">${p.map((i) => esc(D.topics[i].title)).join(' › ')}</p><ol>${p.slice(1).map((q, k) => `<li><span>${k + 1}</span><span>${printed(p[k], q).join(' ') || share(p[k], q)}</span></li>`).join('')}</ol></div>`;
  const own = shortest(adj, a.i, b.i), any = shortest(wide, a.i, b.i, 3);
  $('#out').innerHTML = `<h2>By Thompson’s own links</h2>${own.length ? `<p>${count(own[0].length - 1, 'step')}.${own.length > 1 ? ` ${own.length === 4 ? 'Four of the' : `${own.length}`} shortest ways:` : ''}</p>${own.map(show).join('')}` : '<p class="empty">His cross-references never lead from one to the other.</p>'}
    ${any.length && (!own.length || any[0].length < own[0].length) ? `<h2>Shorter, allowing shared verses</h2><p>${count(any[0].length - 1, 'step')}. At least one of them is ours, not Thompson’s.</p>${any.map(show).join('')}` : ''}`;
}

/* --- place in theology */

function loci() {
  const c = D.counts, max = Math.max(...D.loci.map((l) => l.refs)), top = (ts, n = 5) => ts.sort((a, b) => b.n - a.n).slice(0, n).map(topicLink).join(', ');
  const out = D.categories.map((k) => ({ k, ts: D.topics.filter((t) => t.n && !t.locus && t.cat === k.id) })).filter((x) => x.ts.length).map((x) => ({ ...x, n: x.ts.reduce((s, t) => s + t.n, 0) })).sort((a, b) => b.n - a.n);
  view().innerHTML = `<h1>Where this work stands in theology</h1>
    <div class="prose"><p class="lead">It is topical theology: an inventory of passages by theme. It supplies the material of a systematic theology without being one.</p>
      <p>A systematic theology sets its headings in order and argues from one to the next. Thompson lists his themes from A to Z and lets the verses speak in sequence. He gives no thesis about how sin relates to salvation; under Sin he writes “see Pardon” and sends the reader there.</p>
      <p>That note is the interesting part. The chains classify, and classifying is the systematic gesture. The cross-references connect, and connecting is a step toward a <em>systemic</em> reading, where what matters is how one theme depends on another.</p>
      <p>The risk is known: a verse in a chain is a verse out of its context. The order of the chain is the editor’s, not the text’s.</p></div>
    <h2>${ours('The chains under the headings of systematic theology', 'This placement was proposed by this project with AI assistance and is still to be confirmed by the researcher. Thompson does not use these headings.')}</h2>
    <p>${num(c.in_locus)} of the ${num(c.topics)} chains fit under a heading. They are a fifth of the chains and hold ${pct(c.refs_locus, c.refs)} of the references.</p>
    <div class="scroll"><table class="stack"><thead><tr><th>Heading</th><th class="num">Chains</th><th style="min-width:11rem">References</th><th>Longest chains</th></tr></thead><tbody>${D.loci.map((l, i) => `<tr><td>${added(`<a href="#/map/scene-${i + 1}">${esc(l.name)}</a>`)}</td><td class="num">${l.topics}<span class="unit"> chains</span></td><td><div style="display:flex;gap:.5rem;align-items:center"><span class="bar" style="width:${(70 * l.refs) / max}%"></span><span class="meta">${num(l.refs)}<span class="unit"> references</span></span></div></td><td>${top(D.topics.filter((t) => t.locus === l.id))}</td></tr>`).join('')}</tbody></table></div>
    <h2>What no heading receives</h2><p class="prose">More than half of the references lie elsewhere, and they show what the work was for: the home, the nation, work, persons and places.</p>
    <div class="scroll"><table class="stack"><thead><tr><th>${ours('Category')}</th><th class="num">Chains</th><th class="num">References</th><th>Longest chains</th></tr></thead><tbody>${out.slice(0, 12).map((x) => `<tr><td>${added(esc(x.k.name))}</td><td class="num">${x.ts.length}<span class="unit"> chains</span></td><td class="num">${num(x.n)}<span class="unit"> references</span></td><td>${top(x.ts, 4)}</td></tr>`).join('')}</tbody></table></div>`;
}

/* --- method */

function method() {
  const c = D.counts;
  view().innerHTML = `<div class="prose"><h1>Method</h1>
    <p class="lead">The text of Thompson’s topics was read again from its source, so that the structure the flat lists lose could be recovered and counted.</p>
    <h2>From the source to the screen</h2><ol>
      <li><b>Source.</b> The TCR module of CrossWire, a transcription of the topics of the 1934 edition, distributed as public domain because its copyright was not renewed. The numbers of the printed chains are not in it.</li>
      <li><b>Structure.</b> For each reference the parser keeps the theme, the lettered part, the numbered section, the heading above the verse and its position in the chain.</li>
      <li><b>References.</b> All ${num(c.refs)} exist in the King James Version. Three typing slips in the module were repaired by hand, each one recorded in the code.</li>
      <li><b>Cross-references.</b> ${num(c.see)} “see also” links between themes. Titles he shortened were matched through a written table. Eighty-nine notes stay out: some point to the printed tables, others give a name that is no theme in the module.</li>
      <li><b>Synesis.</b> The result is a project in the <a href="https://synesis-lang.org">Synesis</a> language, with a template that states each field. The compiler checks it, and every number on this site is counted from what it compiles.</li></ol>
    <h2>What this project added</h2><ul>
      <li>${ours('Categories')} group the themes. The drawings follow them, and the themes that meet in the illustrated scenes have a drawing each. Names of persons and places follow Thompson’s own descriptions; the rest was assigned theme by theme.</li>
      <li>${ours('Headings of theology')} place ${num(c.in_locus)} chains under twelve traditional headings, one heading each.</li>
      <li>${ours('Shared verses')} connect two themes that hold the same passage. Only readings of up to three verses count; a whole chapter would connect everything.</li>
      <li>Both classifications were proposed with AI assistance and wait for the researcher’s confirmation. They change no reference and no link.</li></ul>
    <h2>The two sides of a pair</h2><p>In ${c.pairs} themes the title names two sides and the lettered parts follow them. A part goes to the second side from the point where a part first names it. Where Thompson breaks that order (after “Sorrow Banished” he returns to rejoicing and gladness), the parts were read and assigned one by one.</p>
    <h2>Limits</h2><ul>
      <li><b>Frequency is not importance.</b> A long chain shows what Thompson gathered, not what Scripture stresses.</li>
      <li><b>A chain takes verses out of context.</b> The heading is his reading of the verse.</li>
      <li><b>It is a work of its time,</b> in its vocabulary and in its choice of themes about home, nation and women.</li>
      <li><b>Order between sections is editorial.</b> Inside a section, verses usually follow the order of the Bible.</li></ul>
    <h2>Check it and reuse it</h2>
    <div class="downloads"><a class="btn alt" href="references.csv" download>References (CSV)</a><a class="btn alt" href="see_links.csv" download>See-also links (CSV)</a><a class="btn alt" href="thompson_bible.synt" download>Template (.synt)</a></div>
    <h2>Sources and rights</h2><ul><li>Topics: Frank C. Thompson, 1934; keyed and proofed by Paul Houghton for CrossWire; public domain.</li>
      <li>Scripture: King James Version, standardized text of 1769, from eBible.org. Public domain, except for printing in the United Kingdom, where the Crown’s letters patent apply. Words in italics were supplied by the translators.</li>
      <li>“Thompson Chain-Reference” is a trademark of B. B. Kirkbride Bible Company. This study is independent of it.</li></ul></div>`;
}

/* ---------------------------------------------------------------- navigation */

let step = null, ticket = 0;
const VIEWS = { home, chain, themes, questions, map, pairs, crossroads, matrix, paths, loci, method };

async function router() {
  const [name, ...rest] = location.hash.replace(/^#\/?/, '').split('/');
  const key = name || 'home', arg = rest.map(decodeURIComponent).join('/'), mine = ++ticket;
  if (!VIEWS[key]) { location.replace('#/'); return; }
  step = null;
  $$('#nav a').forEach((a) => (a.dataset.view === key ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  $('#rail').classList.remove('open');
  $('#menu').setAttribute('aria-expanded', 'false');
  document.title = `${key === 'home' ? '' : `${$(`#nav a[data-view="${key}"]`).textContent} · `}Chain Topics, after F. C. Thompson (1934)`;
  try {
    await VIEWS[key](arg);
    if (mine === ticket) scrollTo(0, 0);
  } catch (e) {
    if (mine === ticket) view().innerHTML = `<p class="warn">This page could not load its data (${esc(e.message)}). Check the connection and reload.</p>`;
  }
}

async function start() {
  tips();
  $('#menu').addEventListener('click', () => $('#menu').setAttribute('aria-expanded', String($('#rail').classList.toggle('open'))));
  document.addEventListener('click', async (e) => {
    const b = e.target.closest?.('[data-verse]');
    if (!b) return;
    const box = b.closest('li, p'), was = $('.opened', box), same = b.getAttribute('aria-expanded') === 'true';
    was?.remove();
    $$('[data-verse]', box).forEach((x) => x.setAttribute('aria-expanded', 'false'));
    if (same) return;
    b.setAttribute('aria-expanded', 'true');
    const s = document.createElement('div');
    s.className = 'verse opened';
    s.innerHTML = (await verses(b.dataset.verse)).html;
    if (b.getAttribute('aria-expanded') === 'true') (b.closest('.path li > span, .rows > li') || box).append(s);
  });
  document.addEventListener('keydown', (e) => {
    if (!step || e.target.closest('input, select, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
  });
  let w = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; $$('.ground').forEach((g) => g._draw?.()); } });
  try { D = await load('core.json'); } catch (e) { view().innerHTML = `<p class="warn">The data could not be loaded (${esc(e.message)}). Reload the page.</p>`; return; }
  index();
  $('#rail-note').textContent = 'Chains, headings and cross-references are Thompson’s. Categories and headings of theology are ours, proposed with AI assistance and not yet confirmed.';
  $('#foot-version').textContent = `Christian De Britto · data of ${D.generated} · ${num(D.counts.refs)} references, ${num(D.counts.see)} links.`;
  addEventListener('hashchange', router);
  router();
}

start();
