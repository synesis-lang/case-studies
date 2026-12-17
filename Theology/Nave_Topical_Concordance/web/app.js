/* Nave's Outline: the Topical Bible as a numbered field manual.
 *
 * Data comes from tools/export.py, built from the compiled Synesis project. This file draws
 * and navigates. Entries, outline, references and "See" links are Nave's; categories,
 * headings of theology, drawings and the comparison with Thompson are this project's and
 * carry the .ours mark.
 */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n) => n.toLocaleString('en-US');
const count = (n, one, many) => `${num(n)} ${n === 1 ? one : many || `${one}s`}`;
const pct = (a, b) => `${Math.round((100 * a) / b)}%`;
const view = () => $('#view');

let D = null;
const ix = { id: new Map(), book: new Map(), out: new Map(), in: new Map() };
const files = new Map();

function load(path) {
  if (!files.has(path)) {
    files.set(path, fetch(`data/${path}`, { cache: 'no-cache' }).then((r) => {
      if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
      return r.json();
    }).catch((e) => { files.delete(path); throw e; }));
  }
  return files.get(path);
}

function index() {
  D.entries.forEach((e, i) => { e.i = i; ix.id.set(e.id, e); });
  D.books.forEach((b) => ix.book.set(b.id, b));
  D.see.forEach(([a, b]) => {
    (ix.out.get(a) || ix.out.set(a, []).get(a)).push(b);
    (ix.in.get(b) || ix.in.set(b, []).get(b)).push(a);
  });
}

/* ---------------------------------------------------------------- pieces */

const url = (e) => `#/entry/${encodeURIComponent(e.id)}`;
const link = (e) => `<a href="${url(e)}">${esc(e.title)}</a>`;
const ours = (text, tip) => `<span class="ours" tabindex="0" data-tip="${esc(tip || 'Added by this project, not by Nave.')}">${esc(text)}</span>`;
const added = (html) => `<span class="ours">${html}</span>`;
const category = (id) => D.categories.find((c) => c.id === id);
const catName = (id) => category(id).name.split(':')[0];

function parse(p) {
  const at = p.indexOf(' '), m = /^(\d+)(?::(\d+))?(?:-(?:(\d+):)?(\d+))?$/.exec(p.slice(at + 1));
  const book = p.slice(0, at), c1 = +m[1];
  if (m[2] === undefined) return { book, c1, v1: null, c2: +(m[4] || c1), v2: null };
  return { book, c1, v1: +m[2], c2: +(m[3] || c1), v2: +(m[4] || m[2]) };
}
const full = (p) => `${ix.book.get(p.slice(0, p.indexOf(' '))).name} ${p.slice(p.indexOf(' ') + 1).replace('-', '–')}`;
const short = (p) => p.replace('-', '–');
const covers = (p, book, c, v) => {
  const r = parse(p);
  return r.book === book && r.v1 !== null && (c > r.c1 || (c === r.c1 && v >= r.v1)) && (c < r.c2 || (c === r.c2 && v <= r.v2));
};
/* The KJV marks words supplied by the translators; they are printed in italics. */
const scripture = (s) => esc(s).replace(/\[([^\]]*)\]/g, '<i>$1</i>');
const verseRef = (p, label) => `<button class="ref" type="button" data-verse="${esc(p)}" aria-expanded="false">${esc(label || short(p))}</button>`;

async function verses(p, limit = 6) {
  const r = parse(p), book = await load(`verses/${r.book}.json`), list = [], chapters = ix.book.get(r.book).chapters;
  for (let c = r.c1; c <= r.c2; c++) {
    for (let v = r.v1 !== null && c === r.c1 ? r.v1 : 1; v <= (r.v1 !== null && c === r.c2 ? r.v2 : chapters[c - 1]); v++) list.push([c, v, book[`${c}:${v}`][0]]);
  }
  const line = ([c, v, text]) => `<p>${list.length > 1 ? `<sup>${r.c1 === r.c2 ? v : `${c}:${v}`}</sup>` : ''}${scripture(text)}</p>`;
  const rest = list.length > limit + 2 ? list.slice(limit) : [];
  return list.slice(0, rest.length ? limit : list.length).map(line).join('')
    + (rest.length ? `<details class="more"><summary>Read the other ${rest.length} verses</summary>${rest.map(line).join('')}</details>` : '');
}

/* One open verse per list of references; a second press closes it. */
async function openVerse(b) {
  const box = b.closest('.refs, li, p'), same = b.getAttribute('aria-expanded') === 'true';
  if (box.nextElementSibling?.classList.contains('opened')) box.nextElementSibling.remove();
  $$('[data-verse]', box).forEach((x) => x.setAttribute('aria-expanded', 'false'));
  if (same) return;
  b.setAttribute('aria-expanded', 'true');
  const s = document.createElement('div');
  s.className = 'verse opened';
  s.innerHTML = `<p class="verse-ref">${esc(full(b.dataset.verse))}</p>${await verses(b.dataset.verse)}`;
  if (b.getAttribute('aria-expanded') === 'true' && !box.nextElementSibling?.classList.contains('opened')) box.after(s);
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

/** Text field that completes over the entry names. */
function entryInput(el, pick) {
  if (!$('#all-entries')) {
    const list = document.createElement('datalist');
    list.id = 'all-entries';
    list.innerHTML = D.entries.map((e) => `<option value="${esc(e.title)}">`).join('');
    document.body.append(list);
  }
  const names = new Map(D.entries.map((e) => [e.title.toLowerCase(), e]));
  el.addEventListener('input', () => { const e = names.get(el.value.trim().toLowerCase()); if (e) pick(e); });
  el.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter') return;
    const v = el.value.trim().toLowerCase();
    const e = names.get(v) || (v && D.entries.filter((x) => x.title.toLowerCase().startsWith(v)).sort((a, b) => b.n - a.n)[0])
      || (v && D.entries.filter((x) => x.title.toLowerCase().includes(v)).sort((a, b) => b.n - a.n)[0]);
    if (e) pick(e);
  });
}

/* ---------------------------------------------------------------- the outline */

/** Rows [passage, sense, heading, sub] -> the tree sense > heading > sub. */
function tree(data) {
  const root = { label: '', path: '', refs: [], see: [], kids: [], map: new Map() };
  const child = (node, label, path) => {
    let k = node.map.get(label);
    if (!k) { k = { label, path, refs: [], see: [], kids: [], map: new Map() }; node.map.set(label, k); node.kids.push(k); }
    return k;
  };
  const walk = (labels) => labels.reduce((n, l) => (l && !/^See( also)?$/.test(l) ? child(n, l, n.path ? `${n.path} > ${l}` : l) : n), root);
  data.rows.forEach(([p, sense, heading, sub]) => {
    const node = walk([sense, heading, sub]);
    if (p) node.refs.push(p);
  });
  data.see.forEach(([path, to]) => {
    const node = path ? walk(path.split(' > ')) : root;
    if (!node.see.includes(to)) node.see.push(to);
  });
  const total = (n) => { n.total = n.refs.length + n.kids.reduce((s, k) => s + total(k), 0); return n.total; };
  total(root);
  return root;
}

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const letter = (i) => (i < 26 ? LETTERS[i] : LETTERS[Math.floor(i / 26) - 1] + LETTERS[i % 26]);
/* Nave numbers the senses himself; headings take 1., then a., then (1). */
function mark(depth, i, senses) {
  if (depth === 0) return senses ? '' : `${i + 1}.`;
  return depth === 1 ? `${letter(i)}.` : `(${i + 1})`;
}

const refList = (refs) => (refs.length ? `<span class="refs">${refs.map((p) => verseRef(p)).join(' ')}</span>` : '');
const seeList = (ids) => (ids.length ? `<span class="see">See ${ids.map((i) => link(D.entries[i])).join(', ')}</span>` : '');

function branch(node, depth, i, senses, open) {
  const isSense = senses && depth === 0 && /^\d+\./.test(node.label);
  const m = isSense ? `${/^\d+\./.exec(node.label)[0]}` : mark(depth, i, false);
  const label = isSense ? node.label.replace(/^\d+\.\s*/, '') : node.label;
  const head = `<span class="mark${isSense ? '' : ' added'}">${m}</span><span class="label">${esc(label)}</span><span class="n">${node.total || ''}</span>`;
  const body = `${refList(node.refs)}${seeList(node.see)}${node.kids.length ? `<ol>${node.kids.map((k, j) => branch(k, depth + 1, j, senses, open)).join('')}</ol>` : ''}`;
  if (!body) return `<li class="leaf d${depth}"><div class="row">${head}</div></li>`;
  return `<li class="d${depth}"><details${open(node) ? ' open' : ''}><summary class="row">${head}</summary><div class="body">${body}</div></details></li>`;
}

/** The numbered outline of one entry. `open(node)` says which branches start unfolded. */
function outline(data, open = () => false) {
  const t = tree(data);
  data.first = t.kids[0];
  const senses = t.kids.some((k) => /^\d+\./.test(k.label));
  return `<div class="outline">${refList(t.refs)}${seeList(t.see)}<ol>${t.kids.map((k, i) => branch(k, 0, i, senses, open)).join('')}</ol></div>`;
}

/* The running head: every open row stays in view, stacked under the rows that hold it. */
let pinning = 0;
function pin() {
  cancelAnimationFrame(pinning);
  pinning = requestAnimationFrame(() => {
    const below = new Map();
    $$('.outline details[open] > summary').forEach((s) => {
      const up = s.parentElement.parentElement.closest('details');
      const top = up ? below.get(up) || 0 : 0;
      s.style.top = `${top}px`;
      s.style.zIndex = up ? 2 : 3;
      below.set(s.parentElement, top + s.offsetHeight);
    });
  });
}

/* Where in the Bible the entry gathers its references: the seven parts, to scale. */
function spread(books) {
  const by = D.groups.map((g) => ({ g, n: D.books.filter((b) => b.group === g.id).reduce((s, b) => s + (books[b.id] || 0), 0) }));
  const max = Math.max(...by.map((x) => x.n), 1);
  return `<dl class="spread">${by.map(({ g, n }) => `<div><dt>${esc(g.name)}</dt><dd><span style="width:${(100 * n) / max}%"></span><b>${n}</b></dd></div>`).join('')}</dl>`;
}

/* ---------------------------------------------------------------- views */

async function home() {
  const e = ix.id.get('WISDOM'), data = await load(`entries/${e.i}.json`), c = D.counts;
  view().innerHTML = `
    <h1>A subject, divided until you reach the verse</h1>
    <p class="lead">Orville Nave, an army chaplain, filed Scripture as an outline: a subject, its senses and headings, and under each the verses. Here is <a href="${url(e)}">${esc(e.title)}</a>. Unfold a branch, press a reference, read.</p>
    <label class="field wide"><span>Open another subject</span><input type="text" id="jump" list="all-entries" placeholder="Faith, Jerusalem, Zechariah…"></label>
    <div class="sheet"><h2 class="entry-name"><img src="icons/${esc(e.icon)}.svg" alt="">${esc(e.title)}</h2>${outline(data, (n) => n === data.first)}</div>
    <h2>What the work holds</h2>
    <p class="lead">${num(c.entries)} subjects and ${num(c.refs)} references. ${num(c.verses)} of the ${num(c.kjv)} verses of the King James Version are filed somewhere. ${num(c.homonyms)} names cover more than one person, place or meaning.</p>
    <p class="steps"><a class="btn" href="#/verse/Col/1/9">Ask from a verse</a><a class="btn alt" href="#/which">Tell the homonyms apart</a><a class="btn alt" href="#/index">Browse the index</a></p>
    <h2>Whose hand is it?</h2>
    <p class="prose">The subjects, the outline, the references and the “See” links are Nave’s. Of the numbering, only Nave’s sense numbers (the large serif ones) are his; the small grey numbers and letters are added by this site. What the project adds as a reading is marked ${ours('like this')}: the categories, their place in theology and the comparison with Thompson.</p>`;
  entryInput($('#jump'), (x) => { location.hash = url(x); });
  const first = $('.sheet details[open] [data-verse]');
  if (first) await openVerse(first);
  pin();
}

async function entry(arg) {
  const e = ix.id.get(arg) || ix.id.get('FAITH'), data = await load(`entries/${e.i}.json`);
  const out = ix.out.get(e.i) || [], inn = ix.in.get(e.i) || [], linked = new Set([...out, ...inn]);
  const cmp = (await load('compare.json')).filter((x) => x.entries.includes(e.i));
  const big = e.n > 60;
  view().innerHTML = `
    <div class="entry-head"><img src="icons/${esc(e.icon)}.svg" alt=""><div><h1>${esc(e.title)}</h1>
      <p class="meta">${e.n ? `${count(e.n, 'reference')} in ${count(e.books, 'book')}` : 'Sends the reader elsewhere'}${e.senses > 1 ? ` · ${e.senses} senses` : ''} · ${ours(catName(e.cat))}${e.locus ? ` · ${ours(D.loci.find((l) => l.id === e.locus).name)}` : ''}</p></div></div>
    <div class="filters"><label class="field"><span>Open another subject</span><input type="text" id="jump" list="all-entries" placeholder="Type a subject"></label>
      ${e.senses > 1 ? `<a class="btn alt" href="#/which/${encodeURIComponent(e.id)}">Compare its ${e.senses} senses</a>` : ''}
      ${linked.size ? `<a class="btn alt" href="#/map/${encodeURIComponent(e.id)}">Its “See” map (${linked.size})</a>` : ''}</div>
    <div class="columns"><section class="sheet" aria-label="Outline">
        <div class="tools"><button class="chip" type="button" data-all="1">Unfold all</button><button class="chip" type="button" data-all="0">Fold all</button></div>
        ${outline(data, () => !big)}</section>
      <aside class="side">
        ${e.n ? `<h2>Where it stands</h2>${spread(data.books)}` : ''}
        ${inn.length ? `<h2>Sent here from</h2><ul class="tags">${inn.slice(0, 40).map((i) => `<li>${link(D.entries[i])}</li>`).join('')}${inn.length > 40 ? `<li class="meta">and ${inn.length - 40} more</li>` : ''}</ul>` : ''}
        ${cmp.length ? `<h2>${ours('In Thompson too', 'Matched by this project on the name alone.')}</h2><ul class="tags">${cmp.map((x) => `<li><a href="#/compare/${encodeURIComponent(x.t)}">${esc(x.title)}</a> <span class="meta">${count(x.both, 'verse')} in both</span></li>`).join('')}</ul>` : ''}
      </aside></div>`;
  entryInput($('#jump'), (x) => { location.hash = url(x); });
  $$('[data-all]').forEach((b) => b.addEventListener('click', () => $$('.outline details').forEach((d) => { d.open = b.dataset.all === '1'; })));
  pin();
}

const browse = { letter: 'A', cat: '', q: '', max: 150 };

function indexView(arg) {
  if (arg) { browse.letter = arg; browse.q = ''; browse.max = 150; }
  const letters = [...new Set(D.entries.map((e) => e.title[0].toUpperCase()))].sort();
  view().innerHTML = `
    <h1>Index of subjects</h1>
    <p class="lead">${num(D.counts.entries)} subjects, ${num(D.counts.pointers)} of which only send the reader to another name.</p>
    <div class="filters"><label class="field"><span>Find a subject</span><input type="search" id="q" value="${esc(browse.q)}" placeholder="bread, mount, Zech…"></label>
      <label class="field"><span>${ours('Category')}</span><select id="cat"><option value="">all</option>${D.categories.map((c) => `<option value="${c.id}"${browse.cat === c.id ? ' selected' : ''}>${esc(c.name)} (${c.n})</option>`).join('')}</select></label></div>
    <div class="thumbed"><div id="found"></div>
      <nav class="thumbs" aria-label="Letters">${letters.map((l) => `<a href="#/index/${l}" data-l="${l}">${l}</a>`).join('')}</nav></div>`;
  const draw = () => {
    const q = browse.q.toLowerCase();
    const hit = D.entries.filter((e) => (!browse.cat || e.cat === browse.cat) && (q ? e.title.toLowerCase().includes(q) : e.title[0].toUpperCase() === browse.letter));
    $$('.thumbs a').forEach((a) => (!q && a.dataset.l === browse.letter ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    $('#found').innerHTML = `<p class="meta">${count(hit.length, 'subject')}${q ? ` matching “${esc(browse.q)}”` : ` under ${browse.letter}`}.</p>
      <ul class="index-list">${hit.slice(0, browse.max).map((e) => `<li><a href="${url(e)}"><span class="name">${esc(e.title)}</span><span class="dots" aria-hidden="true"></span><span class="n">${e.n || 'see'}</span></a></li>`).join('')}</ul>
      ${hit.length ? '' : '<p class="empty">No subject matches. Try a shorter word, or clear the category.</p>'}
      ${hit.length > browse.max ? `<p><button class="btn alt" type="button" id="more">Show ${Math.min(150, hit.length - browse.max)} more</button></p>` : ''}`;
    $('#more')?.addEventListener('click', () => { browse.max += 150; draw(); });
  };
  $('#q').addEventListener('input', (ev) => { browse.q = ev.target.value.trim(); browse.max = 150; draw(); });
  $('#cat').addEventListener('change', (ev) => { browse.cat = ev.target.value; browse.max = 150; draw(); });
  draw();
}

/* The other direction: from a verse to every branch that holds it. */
const lookup = { max: 30 };

async function verse(arg) {
  const [b0, c0, v0] = (arg || 'Col/1/9').split('/');
  const b = ix.book.get(b0) || ix.book.get('Col'), c = Math.max(1, Math.min(b.chapters.length, +c0 || 1)), v = Math.max(1, Math.min(b.chapters[c - 1], +v0 || 1));
  const book = await load(`verses/${b.id}.json`), [text, ids] = book[`${c}:${v}`], whole = book[c] || [];
  const top = D.crossroads.slice(0, 8);
  view().innerHTML = `
    <h1>From a verse to its branches</h1>
    <p class="lead">A topical Bible is usually entered by the subject. Enter it here by the verse: every branch under which Nave filed it.</p>
    <div class="filters">
      <label class="field"><span>Book</span><select id="vb">${D.books.map((x) => `<option value="${x.id}"${x.id === b.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
      <label class="field narrow"><span>Chapter</span><select id="vc">${b.chapters.map((_, i) => `<option${i + 1 === c ? ' selected' : ''}>${i + 1}</option>`).join('')}</select></label>
      <label class="field narrow"><span>Verse</span><select id="vv">${Array.from({ length: b.chapters[c - 1] }, (_, i) => `<option${i + 1 === v ? ' selected' : ''}>${i + 1}</option>`).join('')}</select></label></div>
    <blockquote class="verse big"><p class="verse-ref">${esc(b.name)} ${c}:${v}</p><p>${scripture(text)}</p></blockquote>
    <h2>${ids.length ? `Filed under ${count(ids.length, 'subject')}` : 'No branch cites this verse by itself'}</h2>
    <ul class="paths" id="paths"></ul><p id="more-wrap"></p>
    ${whole.length ? `<h2>Its chapter is cited as a whole under</h2><ul class="tags">${whole.map((i) => `<li>${link(D.entries[i])}</li>`).join('')}</ul>` : ''}
    <h2>Verses filed in the most places</h2><ul class="tags">${top.map(([p, n]) => { const r = parse(p); return `<li><a href="#/verse/${r.book}/${r.c1}/${r.v1}">${esc(full(p))}</a> <span class="meta">${n}</span></li>`; }).join('')}</ul>`;
  const go = (bb, cc, vv) => { location.hash = `#/verse/${bb}/${cc}/${vv}`; };
  $('#vb').addEventListener('change', (ev) => go(ev.target.value, 1, 1));
  $('#vc').addEventListener('change', (ev) => go(b.id, ev.target.value, 1));
  $('#vv').addEventListener('change', (ev) => go(b.id, c, ev.target.value));
  lookup.max = 30;
  const box = $('#paths');
  const draw = async (from) => {
    const part = ids.slice(from, lookup.max);
    const items = await Promise.all(part.map(async (i) => {
      const e = D.entries[i], data = await load(`entries/${i}.json`);
      const found = [...new Set(data.rows.filter(([p]) => p && covers(p, b.id, c, v)).map(([p, sense, heading, sub]) => `${[sense, heading, sub].filter(Boolean).join(' › ')}\u0000${p}`))];
      return `<li><p><a class="name" href="${url(e)}">${esc(e.title)}</a></p><ul>${found.map((f) => { const [path, p] = f.split('\u0000'); return `<li><span>${esc(path || 'directly under the subject')}</span> <span class="meta">${esc(short(p))}</span></li>`; }).join('')}</ul></li>`;
    }));
    if (!box.isConnected) return;
    box.insertAdjacentHTML('beforeend', items.join(''));
    $('#more-wrap').innerHTML = ids.length > lookup.max ? `<button class="btn alt" type="button" id="more">Show ${Math.min(30, ids.length - lookup.max)} more</button>` : '';
    $('#more')?.addEventListener('click', () => { const was = lookup.max; lookup.max += 30; draw(was); });
  };
  await draw(0);
}

/* Homonyms and senses side by side. */
async function which(arg) {
  const e = ix.id.get(arg) || ix.id.get('ZECHARIAH_ZECHARIAS') || D.entries[D.top.senses[0]];
  const data = await load(`entries/${e.i}.json`), t = tree(data), numbered = t.kids.filter((k) => /^\d+\./.test(k.label));
  const leaves = (n) => [...n.refs, ...n.kids.flatMap(leaves)];
  const sees = (n) => [...n.see, ...n.kids.flatMap(sees)];
  const senses = numbered.filter((s) => leaves(s).length);                 // a bare “See” is not one more person
  const also = [...new Set(numbered.filter((s) => !leaves(s).length).flatMap(sees))];
  view().innerHTML = `
    <h1>Which ${esc(e.title.replace(/\s*\(.*$/, ''))}?</h1>
    <p class="lead">${senses.length ? `Nave tells ${senses.length} apart under this name.` : 'Nave gives this name a single sense.'} Each card below is one of them, with its own verses.</p>
    <div class="filters"><label class="field"><span>Another name</span><input type="text" id="jump" list="all-entries" placeholder="Azariah, Shemaiah, Ramah…"></label>
      <a class="btn alt" href="${url(e)}">Open as an outline</a></div>
    <p class="meta">Names with the most senses: ${D.top.senses.slice(0, 10).map((i) => `<a href="#/which/${encodeURIComponent(D.entries[i].id)}">${esc(D.entries[i].title)}</a> (${D.entries[i].senses})`).join(', ')}.</p>
    <ol class="senses">${senses.map((s) => {
    const refs = leaves(s), books = [...new Set(refs.map((p) => ix.book.get(parse(p).book).name))];
    return `<li><span class="mark">${/^\d+/.exec(s.label)[0]}.</span><div><h2>${esc(s.label.replace(/^\d+\.\s*/, '') || 'Unnamed sense')}</h2>
        <p class="meta">${refs.length ? `${count(refs.length, 'reference')} in ${books.length > 4 ? `${books.length} books` : books.join(', ')}` : 'No references of its own'}</p>
        <p class="refs">${refs.slice(0, 8).map((p) => verseRef(p)).join(' ')}${refs.length > 8 ? ` <span class="meta">and ${refs.length - 8} more in the outline</span>` : ''}</p>${seeList([...new Set(sees(s))])}</div></li>`;
  }).join('')}</ol>${also.length ? `<p>See also ${also.map((i) => link(D.entries[i])).join(', ')}.</p>` : ''}`;
  entryInput($('#jump'), (x) => { location.hash = `#/which/${encodeURIComponent(x.id)}`; });
}

/* The web of "See". */
async function map(arg) {
  const e = ix.id.get(arg) || ix.id.get('FAITH');
  const out = [...new Set(ix.out.get(e.i) || [])].filter((i) => i !== e.i), inn = [...new Set(ix.in.get(e.i) || [])].filter((i) => i !== e.i);
  const all = [...new Set([...out, ...inn])].sort((a, b) => D.entries[b].n - D.entries[a].n);
  const drawn = all.slice(0, 20), set = new Set(drawn);
  const edges = drawn.map((i) => (out.includes(i) ? { from: String(e.i), to: String(i), kind: inn.includes(i) ? 'both' : 'see' } : { from: String(i), to: String(e.i), kind: 'see' }));
  const node = (i) => { const x = D.entries[i]; return { id: String(i), label: x.title, icon: x.icon, group: x.cat, size: x.n }; };
  const nodes = [e.i, ...drawn].map(node);
  const groups = D.categories.filter((c) => nodes.slice(1).some((n) => n.group === c.id)).map((c) => ({ id: c.id, title: c.name.split(':')[0] }));
  view().innerHTML = `
    <h1>${esc(e.title)} and the subjects tied to it</h1>
    <p class="lead">${all.length ? `Nave ties it to ${count(all.length, 'other subject')}: it sends the reader to ${out.length} and is named by ${inn.length}.${all.length > drawn.length ? ` The ${drawn.length} largest are drawn; all are listed.` : ''}` : 'Nave printed no “See” link to or from this subject.'}</p>
    <div class="filters"><label class="field"><span>Put another subject in the centre</span><input type="text" id="jump" list="all-entries" placeholder="Type a subject"></label><a class="btn alt" href="${url(e)}">Open its outline</a></div>
    <div class="columns"><div><div class="graph" role="img" aria-label="${esc(`${e.title} and the subjects linked to it: ${drawn.map((i) => D.entries[i].title).join('; ')}`)}"></div>
        <p class="key"><span><span class="line"></span>Nave’s “See”</span><span><span class="line both"></span>in both directions</span></p>
        <p class="key"><span>The drawings and the ${ours('titles over each group', 'Categories added by this project to guide the eye.')} are this project’s.</span></p></div>
      <aside class="side"><div id="note"><p class="meta">Select a drawing to read about it.</p></div>
        ${out.length ? `<h2>Sends to</h2><ul class="tags">${out.map((i) => `<li>${link(D.entries[i])}</li>`).join('')}</ul>` : ''}
        ${inn.length ? `<h2>Sent here from</h2><ul class="tags">${inn.map((i) => `<li>${link(D.entries[i])}</li>`).join('')}</ul>` : ''}</aside></div>`;
  entryInput($('#jump'), (x) => { location.hash = `#/map/${encodeURIComponent(x.id)}`; });
  Graph.draw($('.graph'), { nodes, edges, centres: [String(e.i)], groups, onTap: (id) => {
    const x = D.entries[+id];
    $('#note').innerHTML = `<div class="node-note"><h3>${esc(x.title)}</h3><p class="meta">${esc(x.gloss)}${x.n ? ` · ${count(x.n, 'reference')}` : ''}</p><p><a href="${url(x)}">Open its outline</a> · <a href="#/map/${encodeURIComponent(x.id)}">Put it in the centre</a></p></div>`;
  } });
}

/* Nave beside Thompson: the same name, what each one gathers. */
const beside = { sort: 'both', q: '', max: 40 };

const split = (x) => {
  const all = x.nave + x.th - x.both, w = (n) => (100 * n) / all;
  return `<span class="split" role="img" aria-label="${x.nave - x.both} only in Nave, ${x.both} in both, ${x.th - x.both} only in Thompson"><i class="nv" style="width:${w(x.nave - x.both)}%"></i><i class="bt" style="width:${w(x.both)}%"></i><i class="th" style="width:${w(x.th - x.both)}%"></i></span>`;
};
const splitKey = `<p class="key"><span><i class="swatch nv"></i>only Nave</span><span><i class="swatch bt"></i>both</span><span><i class="swatch th"></i>only Thompson</span></p>`;

async function compare(arg) {
  const data = await load('compare.json'), one = data.find((x) => x.t === arg);
  if (one) {
    view().innerHTML = `
      <h1>${added(esc(one.title))}</h1>
      <p class="lead">Thompson’s chain holds ${count(one.th, 'verse')}; Nave’s ${one.entries.map((i) => link(D.entries[i])).join(' and ')} ${one.entries.length > 1 ? 'hold' : 'holds'} ${num(one.nave)}. ${num(one.both)} are in both.</p>
      ${splitKey}<p class="big-split">${split(one)}</p>
      <p class="steps"><a class="btn" href="https://synesis-thompson.srv1940185.hstgr.cloud/#/chain/${encodeURIComponent(one.t)}">Walk Thompson’s chain</a><a class="btn alt" href="#/compare">All shared names</a></p>
      <h2>${ours('The verses both chose', 'A comparison made by this project; neither author made it.')}</h2>
      ${one.verses.length ? `<p class="refs">${one.verses.map((p) => verseRef(p)).join(' ')}</p>` : '<p class="empty">None: under the same name they gathered different passages.</p>'}
      <p class="meta">${ours('Matched by name', 'This project joined the two on the name alone; the two authors may not mean the same thing by it.')}. Readings longer than five verses are not counted.</p>`;
    return;
  }
  const total = data.reduce((s, x) => ({ nave: s.nave + x.nave, th: s.th + x.th, both: s.both + x.both }), { nave: 0, th: 0, both: 0 });
  view().innerHTML = `
    <h1>${ours('Beside Thompson', 'A comparison made by this project; neither author made it.')}</h1>
    <p class="lead">${num(data.length)} of Thompson’s chains share a name with a subject of Nave. Under those names, ${pct(total.both, total.th)} of Thompson’s verses are also in Nave, and ${pct(total.both, total.nave)} of Nave’s are in Thompson: the two men chose largely on their own.</p>
    ${splitKey}
    <div class="filters"><label class="field"><span>Find a name</span><input type="search" id="q" value="${esc(beside.q)}" placeholder="faith, prayer, home…"></label>
      <label class="field"><span>Order</span><select id="sort">${[['both', 'most shared verses'], ['share', 'closest agreement'], ['apart', 'furthest apart'], ['az', 'alphabetical']].map(([k, t]) => `<option value="${k}"${beside.sort === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div>
    <div id="found"></div>`;
  const share = (x) => x.both / Math.max(1, x.nave + x.th - x.both);
  const draw = () => {
    const q = beside.q.toLowerCase();
    const by = { both: (a, b) => b.both - a.both, share: (a, b) => share(b) - share(a) || b.both - a.both, apart: (a, b) => share(a) - share(b) || b.nave + b.th - a.nave - a.th, az: (a, b) => a.title.localeCompare(b.title) }[beside.sort];
    const hit = data.filter((x) => (!q || x.title.toLowerCase().includes(q)) && (beside.sort === 'az' || (x.nave >= 8 && x.th >= 8))).sort(by);
    $('#found').innerHTML = `<p class="meta">${count(hit.length, 'name')}${beside.sort === 'az' ? '' : ' with at least eight verses on each side'}.</p>
      <ul class="compare">${hit.slice(0, beside.max).map((x) => `<li><a href="#/compare/${encodeURIComponent(x.t)}">${esc(x.title)}</a>${split(x)}<span class="meta">${x.nave - x.both} · <b>${x.both}</b> · ${x.th - x.both}</span></li>`).join('')}</ul>
      ${hit.length > beside.max ? `<p><button class="btn alt" type="button" id="more">Show ${Math.min(40, hit.length - beside.max)} more</button></p>` : ''}`;
    $('#more')?.addEventListener('click', () => { beside.max += 40; draw(); });
  };
  $('#q').addEventListener('input', (ev) => { beside.q = ev.target.value.trim(); beside.max = 40; draw(); });
  $('#sort').addEventListener('change', (ev) => { beside.sort = ev.target.value; draw(); });
  draw();
}

function theology() {
  const max = Math.max(...D.loci.map((l) => l.refs), 1);
  const top = (f, n = 5) => D.entries.filter(f).sort((a, b) => b.n - a.n).slice(0, n).map(link).join(', ');
  view().innerHTML = `
    <h1>Where this work stands in theology</h1>
    <div class="prose"><p class="lead">It is topical theology, between a concordance and a dictionary of the Bible. It classifies; it does not argue.</p>
      <p>A systematic theology sets doctrines in order and reasons from one to the next. Nave sets names in alphabetical order and divides each one: senses, then headings, then the verses. Division of this kind is a real theological act, since a heading decides what a verse is about, but no branch explains another.</p>
      <p>The three studies of this portfolio read the same Scripture at three grains. Synesis NT stays inside the sentence. Thompson leads from one passage to the next. Nave opens a subject into its parts. The risk of the last is the widest: a verse under a heading has left its context behind.</p></div>
    <h2>${ours('Subjects under the headings of systematic theology', 'Placement proposed by this project with AI assistance, mostly by matching names with Thompson’s themes; still to be confirmed.')}</h2>
    <p class="prose">${num(D.counts.in_locus)} subjects were placed. The rest, most of them persons, places and things, are what makes this work a dictionary as much as a theology.</p>
    <table class="stack"><thead><tr><th>Heading</th><th class="num">Subjects</th><th>References</th><th>Largest</th></tr></thead><tbody>${D.loci.map((l) => `<tr><td>${added(esc(l.name))}</td><td class="num">${l.n}<span class="unit"> subjects</span></td><td><span class="bar-cell"><span class="bar" style="width:${(6 * l.refs) / max}rem"></span><span class="meta">${num(l.refs)}<span class="unit"> references</span></span></span></td><td>${top((e) => e.locus === l.id)}</td></tr>`).join('')}</tbody></table>
    <h2>${ours('All subjects by category')}</h2>
    <table class="stack"><thead><tr><th>Category</th><th class="num">Subjects</th><th class="num">References</th><th>Largest</th></tr></thead><tbody>${D.categories.map((c) => ({ c, refs: D.entries.filter((e) => e.cat === c.id).reduce((s, e) => s + e.n, 0) })).sort((a, b) => b.refs - a.refs).map(({ c, refs }) => `<tr><td>${added(esc(catName(c.id)))}</td><td class="num">${num(c.n)}<span class="unit"> subjects</span></td><td class="num">${num(refs)}<span class="unit"> references</span></td><td>${top((e) => e.cat === c.id, 4)}</td></tr>`).join('')}</tbody></table>`;
}

function method() {
  const c = D.counts;
  view().innerHTML = `<div class="prose"><h1>Method</h1>
    <p class="lead">The work was read again from its source, so that its outline could be kept: subject, sense or heading, subheading, verse.</p>
    <h2>From the source to the screen</h2><ol>
      <li><b>Source.</b> The Nave module of CrossWire, version 3.0, made from the electronic text of the Christian Classics Ethereal Library.</li>
      <li><b>Outline.</b> Each line of an entry is read with its place. The visible text is parsed, not its link markup, which in several places took a person’s name for a book (“Son of Micah, 2 Chronicles 34:20” tagged as Micah 2).</li>
      <li><b>References.</b> ${num(c.refs)} references, checked against the King James Version. Five point to verses that do not exist (under Miracles and Music) and are left out.</li>
      <li><b>Cross-references.</b> ${num(c.see)} “See” and “Also called” links between subjects. About ninety names in the source match no entry and are left out.</li>
      <li><b>Synesis.</b> The result is a project in the <a href="https://synesis-lang.org">Synesis</a> language, with a template that states each field. The compiler checks it, and the numbers here are counted from what it compiles.</li></ol>
    <h2>What this project added</h2><ul>
      <li>${ours('Categories')} group the subjects and choose their drawings. They come from the matching Thompson theme, from Nave’s own gloss (“a city of Judah”), or from a written list.</li>
      <li>${ours('Headings of theology')} place ${num(c.in_locus)} subjects.</li>
      <li>${ours('The comparison with Thompson')} joins ${num(c.matched)} chains to subjects of the same name.</li>
      <li>The letters and bracketed numbers of the outline order the headings on screen. Only the sense numbers are Nave’s.</li>
      <li>The classifications were proposed with AI assistance and wait for the researcher’s confirmation. They change no reference and no link.</li></ul>
    <h2>Limits</h2><ul>
      <li><b>Size is not importance.</b> A large subject shows how much Nave filed there.</li>
      <li><b>A heading is an interpretation,</b> and the verse under it has left its context.</li>
      <li><b>The text has its slips.</b> It is an electronic transcription, and not every misprint can be detected.</li>
      <li><b>It is a work of its time,</b> in vocabulary and in choice of subjects.</li></ul>
    <h2>Check it and reuse it</h2>
    <p class="steps"><a class="btn alt" href="references.csv" download>References (CSV)</a><a class="btn alt" href="see_links.csv" download>“See” links (CSV)</a><a class="btn alt" href="nave.synt" download>Template (.synt)</a></p></div>`;
}

/* ---------------------------------------------------------------- navigation */

let ticket = 0;
const VIEWS = { home, entry, index: indexView, verse, which, map, compare, theology, method };

async function router() {
  const [name, ...rest] = location.hash.replace(/^#\/?/, '').split('/');
  const key = name || 'home', arg = rest.map(decodeURIComponent).join('/'), mine = ++ticket;
  if (!VIEWS[key]) { location.replace('#/'); return; }
  $$('#nav a').forEach((a) => (a.dataset.view === key ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  document.querySelector('.binding').classList.remove('open');
  $('#menu').setAttribute('aria-expanded', 'false');
  document.title = `${key === 'home' ? '' : `${$(`#nav a[data-view="${key}"]`).textContent} · `}Nave’s Outline`;
  try {
    await VIEWS[key](arg);
    if (mine === ticket) scrollTo(0, 0);
  } catch (e) {
    if (mine === ticket) view().innerHTML = `<p class="warn">This page could not load its data (${esc(e.message)}). Check the connection and reload.</p>`;
  }
}

async function start() {
  tips();
  $('#menu').addEventListener('click', () => $('#menu').setAttribute('aria-expanded', String(document.querySelector('.binding').classList.toggle('open'))));
  document.addEventListener('toggle', (e) => { if (e.target.closest?.('.outline')) pin(); }, true);
  addEventListener('resize', pin);
  document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-verse]'); if (b) openVerse(b); });
  try { D = await load('core.json'); } catch (e) { view().innerHTML = `<p class="warn">The data could not be loaded (${esc(e.message)}). Reload the page.</p>`; return; }
  index();
  $('#foot-version').textContent = `Christian De Britto · data of ${D.generated}.`;
  addEventListener('hashchange', router);
  router();
}

start();
