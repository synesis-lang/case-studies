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

async function verses(p, limit = 6, focus = null) {
  const r = parse(p), book = await load(`verses/${r.book}.json`), list = [], chapters = ix.book.get(r.book).chapters;
  for (let c = r.c1; c <= r.c2; c++) {
    for (let v = r.v1 !== null && c === r.c1 ? r.v1 : 1; v <= (r.v1 !== null && c === r.c2 ? r.v2 : chapters[c - 1]); v++) list.push([c, v, book[`${c}:${v}`][0]]);
  }
  const line = ([c, v, text]) => `<p${focus===`${c}:${v}`?' class="shared-verse" tabindex="-1"':''}>${list.length > 1 ? `<sup>${r.c1 === r.c2 ? v : `${c}:${v}`}</sup>` : ''}${scripture(text)}</p>`;
  const rest = !focus && list.length > limit + 2 ? list.slice(limit) : [];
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

 const paths = {
  home:'M3 3h7v7H3z M14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  index:'M3 4h4v4H3zM3 16h4v4H3zM17 4h4v4h-4zM17 16h4v4h-4z',
  entry:'M5 3v17M5 7h5M5 17h5M11 5h9v4h-9zM11 15h9v4h-9z',
  verse:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10 1V5q-5-2-10 1v15',
  chart:'M3 20h18M5 16V9m5 7V3m5 13V7m5 9v-5',
  map:'M8 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0M13 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0M8 6l8 1M6 8l3 8m3 1 5-6',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  next:'m9 5 7 7-7 7',prev:'m15 5-7 7 7 7',down:'m5 9 7 7 7-7',close:'M5 5l14 14M19 5 5 19',
  book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
  list:'M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1',
  right:'M3 12h18m-7-7 7 7-7 7',info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10h.01',
  cross:'M3 6h3c5 0 7 12 12 12h3m-4-4 4 4-4 4M3 18h3c2 0 3-2 4-3m4-6q2-3 4-3h3m-4-4 4 4-4 4',
  share:'M9 9h11v12H9zM15 6V3H4v12h2',check:'m4 12 5 5L20 6',
 };
 const icon=(name,s=18)=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
 const round=(action,label,svg,disabled=false)=>`<button type="button" class="round" data-cmd="${action}" title="${esc(label)}" aria-label="${esc(label)}" ${disabled?'disabled':''}>${icon(svg)}</button>`;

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
  let position=0;
  data.rows.forEach(([p, sense, heading, sub, facet]) => {
    const node = walk([sense, heading, sub]);
    if (facet && heading) walk([sense, heading]).facet = facet;
    if (p) { node.refs.push(p); (node.positions ||= []).push(position++); }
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

const refList = node => node.refs.length ? `<span class="refs">${node.refs.map((p,i)=>`<button type="button" class="ref" data-pos="${node.positions[i]}">${esc(short(p))}</button>`).join(' ')}</span>` : '';
const seeList = (ids) => (ids.length ? `<span class="see">See ${ids.map((i) => link(D.entries[i])).join(', ')}</span>` : '');

function branch(node, depth, i, senses, open) {
  const isSense = senses && depth === 0 && /^\d+\./.test(node.label);
  const m = isSense ? `${/^\d+\./.exec(node.label)[0]}` : mark(depth, i, false);
  const label = isSense ? node.label.replace(/^\d+\.\s*/, '') : node.label;
  const fc = node.facet && D.facets.find((f) => f.id === node.facet);
  const same = fc ? `<a class="facetlink" href="#/heading/${fc.id}" title="Nave uses this heading in ${num(fc.entries)} subjects">↔ ${num(fc.entries)}</a>` : '';
  const head = `<span class="mark${isSense ? '' : ' added'}">${m}</span><span class="label">${esc(label)}</span>${same}<span class="n">${node.total || ''}</span>`;
  const body = `${refList(node)}${seeList(node.see)}${node.kids.length ? `<ol>${node.kids.map((k, j) => branch(k, depth + 1, j, senses, open)).join('')}</ol>` : ''}`;
  if (!body) return `<li class="leaf d${depth}"><div class="row">${head}</div></li>`;
  return `<li class="d${depth}"><details${open(node) ? ' open' : ''}><summary class="row">${head}</summary><div class="body">${body}</div></details></li>`;
}

/** The numbered outline of one entry. `open(node)` says which branches start unfolded. */
function outline(t, open = () => false) {
  const senses = t.kids.some((k) => /^\d+\./.test(k.label));
  return `<div class="outline">${refList(t)}${seeList(t.see)}<ol>${t.kids.map((k, i) => branch(k, 0, i, senses, open)).join('')}</ol></div>`;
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

/* Subject navigation. Positions refer to non-empty reference rows, including
   repeated citations that Nave places under different headings. */
const colours = ['#39746c','#a47435','#974154','#5b709a','#795793','#26748b','#aa542f'];
const groupName = ['Law','History','Poetry & wisdom','Prophets','Gospels & Acts','Letters','Revelation'];
const mapUrl = e => '#/map/'+encodeURIComponent(e.id);
const atVerse = (e,b,c,v) => `${url(e)}/${b}/${c}/${v}`;
const labelOf = row => row.slice(1,4).filter(Boolean).join(' › ');
let reading=null, networkLayout;
function popup(title,body){
  const d=$('#picker');
  d.innerHTML=`<div class="picker-inner"><header><h2 id="picker-title">${esc(title)}</h2>${round('dismiss','Close','close')}</header>${body}</div>`;
  d.onkeydown=null;
  d.onclick=ev=>{if(ev.target===d||ev.target.closest('[data-cmd=dismiss],a'))d.close()};
  if(!d.open)d.showModal();
  return d;
}
function find(mode='entry'){
  const d=popup(mode==='map'?'Centre a subject':'Find a subject',`<label class="searchbox">${icon('search')}<input type="search" id="lookup" placeholder="Search ${num(D.entries.length)} subjects…" aria-label="Subject name"></label><div class="matches"></div>`);
  const q=$('#lookup'),box=$('.matches');
  let limit=60;
  function draw(){
    const query=q.value.trim().toLowerCase();
    const hits=D.entries.filter(e=>e.title.toLowerCase().includes(query));
    if(query)hits.sort((a,b)=>Number(!a.title.toLowerCase().startsWith(query))-Number(!b.title.toLowerCase().startsWith(query))||a.title.length-b.title.length);
    box.innerHTML=hits.slice(0,limit).map(e=>`<a href="#/${mode}/${encodeURIComponent(e.id)}"><img alt="" loading="lazy" src="icons/${esc(e.icon)}.svg"><span>${esc(e.title)}</span><small>${e.n?count(e.n,'reference'):'See another subject'}</small>${icon('next',14)}</a>`).join('')||'<p class="empty">No subjects found. Try a shorter name.</p>';
    if(hits.length>limit)box.insertAdjacentHTML('beforeend','<button class="btn alt">Show more</button>');
  }
  q.oninput=()=>{limit=60;draw();box.scrollTop=0};
  box.onclick=ev=>{if(ev.target.matches('button')){limit+=60;draw();box.children[limit-60]?.focus()}};
  d.onkeydown=ev=>{
    const el=ev.target;
    if(el===q&&ev.key==='Enter'){ev.preventDefault();$('a',box)?.click()}
    if(['ArrowUp','ArrowDown'].includes(ev.key)){
      ev.preventDefault();
      (el===q?$('a',box):ev.key==='ArrowDown'?el.nextElementSibling:el.previousElementSibling||q)?.focus();
    }
  };
  draw();q.focus();
}
function setup(){
  for(const a of $$('.primary a'))a.insertAdjacentHTML('afterbegin',icon(a.dataset.view,16));
  $('#menu').insertAdjacentHTML('beforeend',icon('down',14));
  $('#search').insertAdjacentHTML('afterbegin',icon('search'));
  $('#search').disabled=false;
  $('#search').onclick=()=>find();
  function closeMenu(){
    $('.binding').classList.remove('open');
    $('#menu').setAttribute('aria-expanded','false');
  }
  document.addEventListener('click',ev=>{if(!ev.target.closest('#menu'))closeMenu()});
  document.addEventListener('keydown',ev=>{
    if(ev.key==='Escape'&&$('.binding').classList.contains('open')){closeMenu();$('#menu').focus()}
    if(ev.ctrlKey||ev.altKey||ev.metaKey||$('#picker').open||ev.target.closest('input,textarea,select'))return;
    if(ev.key==='/'){ev.preventDefault();find();return}
    if(reading?.rows.length&&$('.sequence')&&!ev.target.closest('.fan,.outline')&&['ArrowLeft','ArrowRight'].includes(ev.key)){
      ev.preventDefault();move(reading,reading.at+(ev.key==='ArrowLeft'?-1:1));
    }
  });
}
function header(e,featured,linked,source){
  const prev=D.entries[source.i-1],next=D.entries[source.i+1];
  const redirected=source!==e;
  return `<div class="topic-head">
    <div class="emblem"><img src="icons/${esc(e.icon)}.svg" alt=""></div>
    <div class="title"><div class="kicker">${redirected?'Nave’s cross-reference':featured?'Featured subject':'Subject outline'}</div>
      <h1>${redirected?`${esc(source.title)} <span class="see-arrow">${icon('right',25)} <span>See</span></span> ${link(e)}`:esc(e.title)}</h1><div class="metadata">
      ${e.n?`${count(e.n,'reference')} <i></i> ${count(e.books,'book')}`:e.out?'Cross-reference':'No direct references'}
      ${e.senses>1?`<i></i><a href="#/which/${encodeURIComponent(e.id)}">${e.senses} senses</a>`:''}
      <i></i>${ours(catName(e.cat))}${e.locus?`<i></i>${ours(D.loci.find(l=>l.id===e.locus).name)}`:''}</div>
    </div>
    <div class="actions">
    ${linked?`<a class="btn alt" href="${mapUrl(e)}">${icon('map',16)} “See” map <b>${linked}</b></a>`:''}
    ${round('prev-entry',prev?'Previous subject · '+prev.title:'First subject','prev',!prev)}
    <button type="button" class="btn" data-cmd="find">Switch subject ${icon('down',15)}</button>
    ${round('next-entry',next?'Next subject · '+next.title:'Last subject','next',!next)}</div>
  </div>`;
}
function atlas(s){
  const {rows}=s;
  return `<section class="atlas" aria-label="Reference navigator">
    <header class="panel-bar"><h2>${icon('chart')} ${s.e===s.source?'Scripture references':esc(s.e.title)+' · Scripture references'}</h2>
    <div class="controls"><div class="segment"><button data-tab="books" aria-pressed="true">By book</button><button data-tab="branches" aria-pressed="false">By heading</button></div>${round('help','How to use this chart','info')}</div></header>
    <div class="fan"><div class="group-strip"></div><div class="book-scroll"><div class="book-plot"></div></div>
    <div class="hint" hidden></div></div>
    <div class="branch-bars" hidden></div>
    <div class="sequence"><div class="counter" aria-live="polite"></div><input type="range" value="${s.at+1}" min="1" max="${rows.length}" aria-label="Reference in the outline" ${rows.length<2?'disabled':''}>
    <button class="plain" data-cmd="all">${icon('list',17)} All references</button>
    <div class="stops">${round('prev','Previous reference','prev')}<div class="stop-list"></div>${round('next','Next reference','next')}</div></div>
  </section>`;
}
function plotBooks(s){
  const {books}=s, plot=$('.book-plot'),narrow=matchMedia('(max-width: 1020px)').matches;
  const max=Math.max(...books.map(b=>b.hits.length),1);
  const groups=D.groups.map((g,i)=>({i,g,total:books.filter(b=>b.g===i).reduce((n,b)=>n+b.hits.length,0)}));
  const activeBook=parse(s.rows[s.at][0]).book;
  const current=books.find(b=>b.id===activeBook);
  if(s.group==null||!narrow)s.group=current.g;
  const visible=narrow?books.filter(b=>b.g===s.group):books;
  $('.group-strip').innerHTML=groups.map(({i,g,total})=>`<button data-group="${i}" style="--inked:${colours[i]}" aria-label="${esc(g.name)}, ${count(total,'reference')}" aria-pressed="${s.group===i}" ${!total?'disabled':''}><span>${groupName[i]}</span> <b>${num(total)}</b></button>`).join('');
  const width=visible.length,paths=[];
  plot.style.setProperty('--books',width);
  plot.style.minWidth=narrow?visible.length*15+'px':'';
  const top=64,base=125;
  plot.innerHTML=visible.map((b,i)=>{
    const n=b.hits.length,x=(i+.5)*1000/width,a=narrow?500:(b.g+.5)*1000/7;
    const h=n?4+Math.round(55*n/max):0;
    if(n)paths.push(`<path pathLength="1" data-line="${b.id}" data-g="${b.g}" d="M${a} 2 C${a} ${top*.51} ${x} ${top*.35} ${x} ${top} V${base-h}" stroke="${colours[b.g]}"/>`);
    return `<button style="--inked:${colours[b.g]};--bar:${h}px" data-book="${b.id}" data-g="${b.g}" aria-label="${esc(b.name)}, ${count(n,'reference')}" tabindex="-1" ${n?'':'aria-disabled="true"'}>
      <span class="bar-pin"></span><span class="book-name">${esc(b.name)}</span></button>`;
  }).join('')+`<svg viewBox="0 0 1000 125" preserveAspectRatio="none" aria-hidden="true">${paths.join('')}</svg>`;
  updatePlot(s);
}
function updatePlot(s){
  const id=parse(s.rows[s.at][0]).book, plot=$('.book-plot');
  for(const el of $$('[aria-current],.lit',plot)){el.removeAttribute('aria-current');el.classList.remove('lit')}
  const b=$('[data-book="'+id+'"]',plot);
  if(b){
    b.setAttribute('aria-current','location');
    $('[data-line="'+id+'"]',plot)?.classList.add('lit');
    const scroll=$('.book-scroll');
    if(scroll.scrollWidth>scroll.clientWidth)scroll.scrollLeft=b.offsetLeft+b.offsetWidth/2-scroll.clientWidth/2;
  }
  const first=b||$('[data-book]:not([aria-disabled])',plot);
  $('[tabindex="0"]',plot)?.setAttribute('tabindex','-1');
  if(first)first.tabIndex=0;
  for(const el of $$('[data-group]'))el.setAttribute('aria-pressed',String(+el.dataset.group===s.group));
}
function showHint(s,el){
  const tip=$('.hint'),fan=$('.fan');
  if(reading!==s||!tip)return;
  tip.hidden=!el;
  const g=el?.dataset.group, id=el?.dataset.book;
  for(const p of $$('[data-line]')){
    const match=id?p.dataset.line===id:p.dataset.g===g;
    p.classList.toggle('muted',!!el&&!match);
    p.classList.toggle('highlight',!!el&&match);
  }
  if(!el||!id){tip.hidden=true;return}
  const b=s.books.find(x=>x.id===id);
  tip.innerHTML=`<b>${esc(b.name)}</b> · ${count(b.hits.length,'reference')}`;
  const r=el.getBoundingClientRect(),f=fan.getBoundingClientRect();
  tip.style.left=Math.max(3,Math.min(f.width-tip.offsetWidth-3,r.left-f.left+(r.width-tip.offsetWidth)/2))+'px';
  tip.style.top=r.top-f.top-tip.offsetHeight-6+'px';
}
function branches(s){
  const ids=n=>[...(n.positions||[]),...n.kids.flatMap(ids)];
  const items=s.root.kids.map(n=>({label:n.label,hits:ids(n)}));
  if(s.root.refs.length)items.unshift({label:s.e.title,hits:s.root.positions});
  s.branches=items;
  const max=Math.max(1,...items.map(x=>x.hits.length));
  $('.branch-bars').innerHTML=items.map(({label,hits},i)=>`<button data-branch="${i}" ${hits.length?'':'disabled'}>
    <span>${esc(label)}</span><i><b style="width:${hits.length*100/max}%"></b></i><strong>${hits.length}</strong></button>`).join('');
}
function choose(s,title,indices){
  const d=popup(title,'<div class="choices"></div>'),box=$('.choices');
  let last=null;
  box.innerHTML=indices.map(i=>{
    const r=s.rows[i],label=labelOf(r);
    const heading=label!==last&&label?`<h3>${esc(label)}</h3>`:'';
    last=label;
    return heading+`<button data-select="${i}" ${s.at===i?'aria-current="step"':''}><small>${i+1}</small>${esc(full(r[0]))}</button>`;
  }).join('');
  box.onclick=ev=>{
    const b=ev.target.closest('[data-select]');
    if(b){d.close();move(s,+b.dataset.select)}
  };
  $('[aria-current]',box)?.scrollIntoView({block:'center'});
}

function stops(s){
  const {at,rows}=s,total=rows.length,track=$('.stop-list');
  const n=Math.min(total,Math.max(3,Math.min(9,2*Math.floor(track.clientWidth/245)+1)));
  const start=Math.min(total-n,Math.max(0,at-Math.floor(n/2)));
  track.innerHTML=rows.slice(start,start+n).map(([p],i)=>`<button data-stop="${start+i}" ${at===start+i?'aria-current="step"':''} aria-label="Reference ${start+i+1}, ${esc(full(p))}"><i></i><span>${esc(short(p))}</span></button>`).join('');
  $('.counter').innerHTML=`<b>${at+1}</b> of ${num(total)}`;
  const slider=$('.sequence input');
  slider.value=at+1;
  slider.setAttribute('aria-valuetext',`${at+1} of ${total}, ${full(rows[at][0])}`);
  slider.style.setProperty('--progress',100*at/Math.max(total-1,1)+'%');
  $('[data-cmd=prev]').disabled=!at;
  $('[data-cmd=next]').disabled=at===total-1;
}
function reveal(s){
  const box=$('.outline'),ref=$('[data-pos="'+s.at+'"]',box);
  $('[aria-current]',box)?.removeAttribute('aria-current');
  ref.setAttribute('aria-current','step');
  let node=ref.closest('details');
  while(node){node.open=true;node=node.parentElement.closest('details')}
  pin();
  requestAnimationFrame(()=>{
    if(reading!==s)return;
    const a=ref.getBoundingClientRect(),r=box.getBoundingClientRect();
    if(a.top<r.top+125||a.bottom>r.bottom-20)box.scrollTop+=a.top-r.top-r.height*.56;
  });
}
async function renderText(s){
  const {at,rows,e,focus}=s,body=$('.reading'),token=++s.token;
  const row=rows[at],p=row[0],r=parse(p);
  body.setAttribute('aria-busy','true');
  try{
    const [html,book]=await Promise.all([verses(p,5,focus),load('verses/'+r.book+'.json')]);
    if(reading!==s||s.token!==token)return;
    const chosen=focus||r.c1+':'+(r.v1||1), [c,v]=chosen.split(':');
    const ids=book[chosen][1].filter(i=>i!==e.i);
    const path=row.slice(1,4).filter(Boolean);
    body.innerHTML=`<div class="kicker">${icon('book',16)} King James Version</div>
      <div class="verse-head"><h2 aria-live="polite">${esc(full(p))}</h2>${round('copy','Copy this reference link','share')}</div>
      <div class="trail">${path.map(x=>`<span>${esc(x)}</span>`).join(icon('next',12))||esc(e.title)}</div>
      ${focus?`<button class="plain" data-cmd="focus">Go to ${esc(ix.book.get(r.book).name)} ${focus} ${icon('down',15)}</button>`:''}
      <blockquote class="verse">${html}</blockquote>
      <div class="related"><div class="relation-title">${icon('cross',17)} Other subjects at ${esc(ix.book.get(r.book).name)} ${chosen}</div>
      <div class="tags">${ids.map(i=>`<a href="${atVerse(D.entries[i],r.book,c,v)}">${esc(D.entries[i].title)}</a>`).join('')||'<span class="meta">No other direct citations.</span>'}</div>
      <a class="plain" href="#/verse/${r.book}/${c}/${v}">View all branches for this verse ${icon('right',15)}</a></div>`;
  }catch{if(reading===s&&s.token===token)body.innerHTML='<p class="warn">This passage could not load. <button data-cmd="retry">Try again</button></p>'}
  finally{if(s.token===token)body.removeAttribute('aria-busy')}
}
const readingUrl=s=>url(s.source)+'/'+(s.at+1)+(s.focus?'/'+s.focus:'');
function remember(s){
  history.replaceState({pos:s.at},'',s.featured?location.href:readingUrl(s));
}
function move(s,index){
  if(s!==reading||index<0||index>=s.rows.length)return;
  const keep=document.activeElement.dataset.stop!=null;
  if($('.preview')){$('.preview').classList.remove('preview');showHint(s,null)}
  if(index!==s.at)s.focus=null;
  s.at=index;
  if(!s.drag)remember(s);
  const book=parse(s.rows[index][0]).book;
  const g=s.books.find(b=>b.id===book).g;
  const changed=g!==s.group;
  s.group=g;
  if(changed&&matchMedia('(max-width:1020px)').matches)plotBooks(s);else updatePlot(s);
  stops(s);reveal(s);
  if(keep)$('.stop-list [aria-current]').focus({preventScroll:true});
  for(const b of $$('[data-branch]'))b.setAttribute('aria-pressed',String(s.branches[+b.dataset.branch].hits.includes(index)));
  return renderText(s);
}
function bindReader(s){
  const {e,rows}=s;
  const actions={
    'prev-entry':()=>location.hash=url(D.entries[s.source.i-1]),
    'next-entry':()=>location.hash=url(D.entries[s.source.i+1]),
    find:()=>find(),prev:()=>move(s,s.at-1),next:()=>move(s,s.at+1),
    all:()=>choose(s,e.title+' · All references',rows.map((_,i)=>i)),
    retry:()=>renderText(s),focus:()=>$('.shared-verse')?.focus(),
    help:()=>popup('Reading the chart',`<div class="instructions"><p>Each line connects a group of books to a book cited under this subject. Taller bars mean more references. Choose a book or group to read its passages.</p><p>By heading shows the first level of Nave’s outline. The numbers count citations, including those under subheadings.</p><p>Use the slider or arrow keys to follow the references in order. Press / to find a subject.</p><p>For a passage spanning several verses, related subjects start at the first verse or the verse you followed here.</p></div>`),
    copy:async b=>{
      const href=new URL(readingUrl(s),location.href).href;
      try{await navigator.clipboard.writeText(href);b.innerHTML=icon('check');setTimeout(()=>b.innerHTML=icon('share'),1500)}
      catch{const d=popup('Copy link',`<input type="text" aria-label="Reference URL" readonly value="${esc(href)}">`);$('input',d).select()}
    }
  };
  $('#study').onclick=ev=>{
    const b=ev.target.closest('button');
    if(!b||b.disabled||s!==reading)return;
    const d=b.dataset;
    if(d.cmd)return actions[d.cmd](b);
    if(d.all!=null){for(const a of $$('.outline details'))a.open=d.all==='1';return}
    if(d.pos!=null||d.stop!=null){
      move(s,+(d.pos??d.stop));
      if(d.pos!=null){
        const reader=$('.reading');
        if(matchMedia('(max-width:820px)').matches||reader.getBoundingClientRect().top<0)reader.scrollIntoView({block:'start'});
      }
    }
    if(d.tab){
      $('.fan').hidden=d.tab!=='books';$('.branch-bars').hidden=d.tab==='books';
      for(const a of $$('[data-tab]'))a.setAttribute('aria-pressed',String(a===b));
      if(d.tab==='books')plotBooks(s);
      else{
        const bars=$('.branch-bars'),active=$('[aria-pressed=true]',bars);
        if(active)bars.scrollTop+=active.getBoundingClientRect().top-bars.getBoundingClientRect().top-bars.clientHeight/2;
      }
    }
    if(d.branch!=null){
      const {label,hits}=s.branches[+d.branch];
      if(hits.length===1)move(s,hits[0]);else choose(s,label,hits);
    }
    if(d.group!=null){
      const g=+d.group;
      if(matchMedia('(max-width:1020px)').matches){
        s.group=g;plotBooks(s);$('[data-group="'+g+'"]').focus({preventScroll:true});
      }else choose(s,D.groups[g].name,s.books.filter(x=>x.g===g).flatMap(x=>x.hits).sort((a,b)=>a-b));
    }
    if(d.book){
      const {hits,name}=s.books.find(x=>x.id===d.book);
      showHint(s,null);
      if(hits.length===1)move(s,hits[0]);else if(hits.length)choose(s,name+' · '+e.title,hits);
    }
  };
  if(!rows.length)return;
  const fan=$('.fan'),range=$('.sequence input');
  fan.onpointerover=ev=>{if(ev.pointerType!=='touch')showHint(s,ev.target.closest('[data-group],[data-book]'))};
  fan.onpointerleave=()=>showHint(s,null);
  fan.onfocusin=ev=>showHint(s,ev.target.closest('[data-book]'));
  fan.onfocusout=()=>showHint(s,null);
  fan.onkeydown=ev=>{
    if(!ev.target.dataset.book||!['ArrowLeft','ArrowRight','Home','End'].includes(ev.key))return;
    ev.preventDefault();
    const buttons=$$('[data-book]:not([aria-disabled])'),i=buttons.indexOf(ev.target);
    const next=buttons[ev.key==='Home'?0:ev.key==='End'?buttons.length-1:i+(ev.key==='ArrowLeft'?-1:1)];
    if(next){ev.target.tabIndex=-1;next.tabIndex=0;next.focus()}
  };
  range.oninput=()=>{
    s.drag=true;cancelAnimationFrame(s.frame);
    s.frame=requestAnimationFrame(()=>move(s,+range.value-1));
  };
  range.onchange=()=>{
    s.drag=false;cancelAnimationFrame(s.frame);
    if(s.at!==+range.value-1)move(s,+range.value-1);else remember(s);
  };
  const track=$('.stop-list');
  track.onpointerover=ev=>{
    const stop=ev.target.closest('[data-stop]');
    if(!stop||ev.pointerType==='touch')return;
    const id=parse(rows[+stop.dataset.stop][0]).book;
    if($('[data-book="'+id+'"]')){
      for(const item of $$('[data-line]')){
        item.classList.toggle('muted',item.dataset.line!==id);
        item.classList.toggle('highlight',item.dataset.line===id);
      }
      for(const b of $$('[data-book]'))b.classList.toggle('preview',b.dataset.book===id);
    }
  };
  track.onpointerleave=()=>{
    showHint(s,null);
    $('.preview')?.classList.remove('preview');
  };
  let touch;
  track.onpointerdown=ev=>{touch=ev.pointerType==='touch'?ev.clientX:null};
  track.onpointerup=ev=>{if(touch!=null&&Math.abs(touch-ev.clientX)>40)move(s,s.at+(touch>ev.clientX?1:-1));touch=null};
  s.observer=new ResizeObserver(()=>{
    if(s===reading){plotBooks(s);stops(s)}
  });
  s.observer.observe($('.panel-bar'));
}
async function home(){return entry('WISDOM',true)}
async function entry(arg,featured=false){
  const [id,position,chapter,verseNo]=arg.split('/'),request=ticket;
  const source=ix.id.get(id)||ix.id.get('FAITH');
  const [original,comparisons]=await Promise.all([load('entries/'+source.i+'.json'),load('compare.json')]);
  // Only a bare, unambiguous See can supply a reading without hiding an outline.
  const target=!source.n&&!original.rows.length&&original.see.length===1&&!original.see[0][0]
    ?D.entries[original.see[0][1]]:null;
  const e=target?.n?target:source;
  const data=e===source?original:await load('entries/'+e.i+'.json');
  if(request!==ticket)return;
  const root=tree(data),rows=data.rows.filter(row=>row[0]);
  const books=D.books.map(b=>({...b,g:D.groups.findIndex(g=>g.id===b.group),hits:[]}));
  const byId=new Map(books.map(b=>[b.id,b]));
  rows.forEach(([p],i)=>byId.get(parse(p).book).hits.push(i));
  const linked=new Set([...(ix.in.get(e.i)||[]),...(ix.out.get(e.i)||[])]);
  linked.delete(e.i);
  const cmp=comparisons.filter(x=>x.entries.includes(e.i));
  let at=featured?(history.state?.pos??rows.findIndex(r=>r[0]==='Pro 1:7')):(parseInt(position,10)||1)-1;
  let focus=chapter;
  if(ix.book.has(position)){
    at=rows.findIndex(([p])=>covers(p,position,+chapter,+verseNo));
    focus=chapter+':'+verseNo;
  }
  if(at<0)focus=null;
  at=Math.max(0,Math.min(rows.length-1,at));
  if(!rows.length||!/^\d+:\d+$/.test(focus)||!covers(rows[at][0],parse(rows[at][0]).book,...focus.split(':').map(Number)))focus=null;
  const s=reading={e,source,rows,books,root,at,featured,focus,token:0};
  const c=D.counts,inn=[...new Set(ix.in.get(e.i)||[])];
  const empty=!rows.length&&!root.kids.length&&!root.see.length;
  view().innerHTML=`<div id="study">${header(e,featured,linked.size,source)}
    ${e.n?atlas(s):''}
    <section class="desk ${e.n?'':'pointer'}">
      <section class="sheet"><div class="tools"><h2>${icon('entry',17)} Subject outline</h2>
      ${root.kids.length?'<button class="plain" data-all="1">Unfold all</button><button class="plain" data-all="0">Fold all</button>':''}</div>
      ${empty?'<p class="empty">This entry has no resolved references. Try another subject in the <a href="#/index">index</a>.</p>':outline(root,()=>!e.n)}</section>
      ${e.n?'<article class="reading"></article>':''}
    </section></div>
    <div class="notes">
    ${inn.length?`<section><h2>Subjects pointing here</h2><div class="tags">${inn.map(i=>link(D.entries[i])).join('')}</div></section>`:''}
    ${cmp.length?`<section><h2>${ours('Beside Thompson','Compared by this project on the subject name.')}</h2>${cmp.map(x=>`<a href="#/compare/${encodeURIComponent(x.t)}">${esc(x.title)} · ${count(x.both,'shared verse')} ${icon('right',15)}</a>`).join(' ')}</section>`:''}
    </div>
    ${featured?`<section class="about"><h2>Nave’s Topical Bible</h2><p>Orville J. Nave arranged ${num(c.refs)} Scripture references under <a href="#/index">${num(c.entries)} subjects</a>. His references cover ${num(c.verses)} of the ${num(c.kjv)} verses in the King James Version. <a href="#/which">${num(c.homonyms)} names</a> have more than one meaning. The outline preserves Nave’s headings, numbered senses and “See” links.</p><p>Small grey numbers and letters guide you through the outline. The drawings and the ${ours('underlined classifications')} were added by this project.</p></section>`:''}`;
  bindReader(s);
  if(rows.length){branches(s);plotBooks(s);await move(s,at)}
  else pin();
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
      <ul class="index-list">${hit.slice(0, browse.max).map((e) => `<li><a href="${url(e)}"><img alt="" src="icons/${esc(e.icon)}.svg" loading="lazy"><span class="name">${esc(e.title)}</span><span class="dots" aria-hidden="true"></span><span class="n">${e.n || 'see'}</span></a></li>`).join('')}</ul>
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
  const request=ticket;
  const [b0, c0, v0] = (arg || 'Col/1/9').split('/');
  const b = ix.book.get(b0) || ix.book.get('Col'), c = Math.max(1, Math.min(b.chapters.length, +c0 || 1)), v = Math.max(1, Math.min(b.chapters[c - 1], +v0 || 1));
  const book = await load(`verses/${b.id}.json`), [text, ids] = book[`${c}:${v}`], whole = book[c] || [];
  if(request!==ticket)return;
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
      const found=data.rows.filter(([p])=>p).map((row,j)=>({row,j})).filter(({row})=>covers(row[0],b.id,c,v));
      return `<li><p><a class="name" href="${atVerse(e,b.id,c,v)}">${esc(e.title)}</a></p><ul>${found.map(({row,j})=>`<li><a class="path-link" href="${url(e)}/${j+1}/${c}:${v}">${esc(labelOf(row)||'Directly under the subject')} <span class="meta">${esc(short(row[0]))}</span> ${icon('right',14)}</a></li>`).join('')}</ul></li>`;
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
  const request=ticket;
  const e = ix.id.get(arg) || ix.id.get('ZECHARIAH_ZECHARIAS') || D.entries[D.top.senses[0]];
  const data = await load(`entries/${e.i}.json`), t = tree(data), numbered = t.kids.filter((k) => /^\d+\./.test(k.label));
  if(request!==ticket)return;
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
function map(arg){
  const t=ix.id.get(arg)||ix.id.get('FAITH');
  const out=new Set(ix.out.get(t.i)),incoming=new Set(ix.in.get(t.i));
  const edges=[...new Set([...out,...incoming])].filter(i=>i!==t.i)
    .map(i=>({i,kind:out.has(i)?incoming.has(i)?'both':'out':'in'}));
  const sets=[['All links',edges],['Points to',edges.filter(x=>x.kind!=='in')],['Cited by',edges.filter(x=>x.kind!=='out')],['Both ways',edges.filter(x=>x.kind==='both')]];
  const relation=e=>({both:'Both ways',in:'Cited by',out:'Points to'})[e.kind];
  let filter=0,page=0,selection=0;
  const size=8;
  view().innerHTML=`<div class="topic-head"><div class="title"><div class="kicker">${icon('map',16)} Nave’s “See” map</div>
    <h1>${esc(t.title)}</h1><div class="metadata">${count(t.n,'reference')} <i></i> ${count(edges.length,'linked subject')}</div></div>
    <div class="actions"><button class="btn alt" id="switch">Switch subject ${icon('down',15)}</button><a class="btn" href="${url(t)}">${icon('entry',17)} Open outline</a></div></div>
    <section class="atlas network"><div class="panel-bar"><div class="net-filters">
      ${sets.map(([label,items],i)=>`<button type="button" class="chip" data-filter="${i}" ${items.length?'':'disabled'}>${label} <b>${items.length}</b></button>`).join('')}</div>
      <div class="net-pages"><button class="round" aria-label="Previous subjects">${icon('prev')}</button><span></span><button class="round" aria-label="Next subjects">${icon('next')}</button></div></div>
      <div class="net-body"><div class="net-plot"></div><aside id="note" aria-live="polite"></aside></div>
    </section><p class="meta net-guide">Arrows follow Nave’s “See” references. Select a subject to inspect the headings where the link appears. The illustrations were added by this project.</p>`;
  $('#switch').onclick=()=>find('map');
  const plot=$('.net-plot'),note=$('#note'),[prev,next]=$$('.net-pages button');
  async function select(e){
    const other=D.entries[e.i],token=++selection;
    for(const b of $$('.net-node'))b.setAttribute('aria-pressed',String(+b.dataset.node===e.i));
    for(const line of $$('.net-wire'))line.classList.toggle('selected',+line.dataset.edge===e.i);
    note.innerHTML=`<div class="kicker">Linked subject</div><h2>${esc(other.title)}</h2>
      <p class="meta">${count(other.n,'reference')} · ${ours(catName(other.cat))}</p>
      <div class="evidence">Loading headings…</div>
      <div class="steps"><a class="btn" href="${url(other)}">${icon('entry',16)} Open outline</a><a class="plain" href="${mapUrl(other)}">Centre this subject ${icon('right',15)}</a></div>`;
    async function citation(a,b){
      const data=await load('entries/'+a.i+'.json');
      const labels=[...new Set(data.see.filter(x=>x[1]===b.i).map(x=>x[0]||'Directly under the subject'))];
      return `<div class="citation"><b>${esc(a.title)}</b> ${icon('right',16)} <b>${esc(b.title)}</b>
      ${labels.map(l=>`<p>${esc(l.split(' > ').join(' › '))}</p>`).join('')}</div>`;
    }
    const sources=[];
    if(e.kind!=='in')sources.push(citation(t,other));
    if(e.kind!=='out')sources.push(citation(other,t));
    const html=await Promise.all(sources).then(x=>x.join('')).catch(()=>'<p>Headings unavailable. Try selecting this subject again.</p>');
    if(selection===token&&note.isConnected)$('.evidence',note).innerHTML=html;
  }
  function lines(){
    const origin=plot.getBoundingClientRect(), hub=$('.net-hub',plot).getBoundingClientRect();
    const svg=$('svg',plot);
    if(!svg||!svg.clientWidth)return;
    const centreY=hub.top-origin.top+hub.height/2;
    svg.innerHTML=$$('.net-node',plot).map(button=>{
      const r=button.getBoundingClientRect(), left=r.left<hub.left, d=left?-1:1;
      const x=(left?hub.left:hub.right)-origin.left, x2=(left?r.right:r.left)-origin.left-d*5;
      const y=r.top-origin.top+r.height/2, mid=(x+x2)/2, split=mid+d*9;
      const {node,kind}=button.dataset;
      const cy=centreY+(y-centreY)*.26;
      const arrow=(x,y,sign)=>`<path d="M${x-sign*6} ${y-4}l${sign*6} 4 -${sign*6} 4"/>`;
      return `<g data-edge="${node}" class="net-wire ${kind} ${button.matches('[aria-pressed=true]')?'selected':''}">
       <path d="M${x} ${cy} C${mid} ${cy} ${x+12*d} ${y} ${split} ${y} H${x2}"/>
       ${kind==='in'||kind==='both'?arrow(x,cy,-d):''}${kind==='out'||kind==='both'?arrow(x2,y,d):''}
       <text x="${split}" y="${y-8}" text-anchor="middle">${button.dataset.relation}</text></g>`;
    }).join('');
  }
  function draw(){
    const rows=sets[filter][1], start=page*size, shown=rows.slice(start,start+size);
    $$('.net-filters button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===filter&&!!rows.length)));
    prev.disabled=!page;
    next.disabled=start+size>=rows.length;
    $('.net-pages span').textContent=rows.length?`${start+1}–${start+shown.length} of ${rows.length}`:'';
    $('.net-pages').hidden=rows.length<=size;
    const side=items=>`<div class="net-column">${items.map(e=>{
      const other=D.entries[e.i];
      return `<button class="net-node" data-node="${e.i}" data-kind="${e.kind}" data-relation="${relation(e)}" aria-label="${relation(e)}, ${esc(other.title)}" aria-controls="note">
       <img src="icons/${esc(other.icon)}.svg" alt="">
       <span>${esc(other.title)}<small>${other.n?count(other.n,'reference'):e.out?'Cross-reference':'No direct references'}</small></span></button>`;
    }).join('')}</div>`;
    const cut=Math.ceil(shown.length/2);
    plot.innerHTML=`<svg aria-hidden="true"></svg>${side(shown.slice(0,cut))}
      <div class="net-hub"><img src="icons/${esc(t.icon)}.svg" alt=""><strong>${esc(t.title)}</strong><small>${count(t.n,'reference')}</small></div>
      ${side(shown.slice(cut))}`;
    if(shown.length)select(shown[0]);
    else note.innerHTML='<p class="meta">Nave gives no “See” links to or from this subject.</p>';
    plot.onclick=event=>{
      const b=event.target.closest('[data-node]');
      if(!b)return;
      select(shown.find(e=>e.i===+b.dataset.node));
      if(note.getBoundingClientRect().top>innerHeight-140)note.scrollIntoView({block:'nearest'});
    };
    lines();
  }
  $$('.net-filters button').forEach((b,i)=>{b.onclick=()=>{filter=i;page=0;draw()}});
  prev.onclick=()=>{page--;draw()};
  next.onclick=()=>{page++;draw()};
  draw();
  networkLayout=new ResizeObserver(()=>{if(plot.isConnected)lines()});
  networkLayout.observe(plot);
}
/* Nave beside Thompson: the same name, what each one gathers. */
const beside = { sort: 'both', q: '', max: 40 };

const split = (x) => {
  const all = Math.max(1,x.nave + x.th - x.both), w = (n) => (100 * n) / all;
  return `<span class="split" role="img" aria-label="${x.nave - x.both} only in Nave, ${x.both} in both, ${x.th - x.both} only in Thompson"><i class="nv" style="width:${w(x.nave - x.both)}%"></i><i class="bt" style="width:${w(x.both)}%"></i><i class="th" style="width:${w(x.th - x.both)}%"></i></span>`;
};
const splitKey = `<p class="key"><span><i class="swatch nv"></i>only Nave</span><span><i class="swatch bt"></i>both</span><span><i class="swatch th"></i>only Thompson</span></p>`;

async function compare(arg) {
  const base=location.hostname==='127.0.0.1'&&location.port==='8767'?'http://127.0.0.1:8766':'https://synesis-thompson.srv1940185.hstgr.cloud';
  const request=ticket;
  const data = await load('compare.json'), one = data.find((x) => x.t === arg);
  if(request!==ticket)return;
  if (one) {
    view().innerHTML = `
      <h1>${added(esc(one.title))}</h1>
      <p class="lead">Thompson’s chain holds ${count(one.th, 'verse')}; Nave’s ${one.entries.map((i) => link(D.entries[i])).join(' and ')} ${one.entries.length > 1 ? 'hold' : 'holds'} ${num(one.nave)}. ${num(one.both)} are in both.</p>
      ${splitKey}<p class="big-split">${split(one)}</p>
      <p class="steps"><a class="btn" href="${base}/#/chain/${encodeURIComponent(one.t)}">Walk Thompson’s chain</a><a class="btn alt" href="#/compare">All shared names</a></p>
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

/* ---------------------------------------------------------------- the same heading, in many subjects */

async function heading(arg) {
  const intro = `<p class="lead">Nave repeats some headings under many subjects: <i>Prophecies concerning</i>, <i>Instances of</i>, <i>Death of</i>. Here each one is gathered, so that the same kind of verse can be read across subjects.</p>`;
  const rule = `<p class="meta">A heading counts when at least five subjects use it, in the same words (case, spaces and closing punctuation aside). Nothing is merged: <i>Death of</i> and <i>Death and burial of</i> are two headings. ${ours('The grouping', 'Derived by this project from the text of the headings, by a fixed rule. It reads nothing into them.')} covers ${num(D.counts.faceted)} of ${num(D.counts.lines)} lines.</p>`;
  if (!arg) {
    view().innerHTML = `<h1>The same heading</h1>${intro}${rule}
      <div class="scroll"><table class="facets"><thead><tr><th>Heading</th><th class="n">Subjects</th><th class="n">Lines</th></tr></thead><tbody>${D.facets.map((f) =>
        `<tr><th scope="row"><a href="#/heading/${f.id}">${esc(f.label)}</a></th><td class="n">${num(f.entries)}</td><td class="n">${num(f.lines)}</td></tr>`).join('')}</tbody></table></div>`;
    return;
  }
  const f = D.facets.find((x) => x.id === arg);
  if (!f) { location.replace('#/heading'); return; }
  const rows = (await load('facets.json'))[f.id];
  view().innerHTML = `<p class="meta"><a href="#/heading">‹ All headings</a></p><h1>${esc(f.label)}</h1>
    <p class="lead">${num(f.entries)} subjects use this heading, with ${num(f.lines)} lines of verses under it.</p>${rule}
    <ol class="facetlist">${rows.map(([i, n]) => `<li>${link(D.entries[i])} <span class="n">${num(n)} ${n === 1 ? 'line' : 'lines'}</span></li>`).join('')}</ol>`;
}

/* ---------------------------------------------------------------- navigation */

let ticket = 0;
const VIEWS = { home, entry, index: indexView, verse, which, map, compare, theology, method, heading };

async function router() {
  const [name, ...rest] = location.hash.replace(/^#\/?/, '').split('/');
  const key = name || 'home', mine = ++ticket;
  let arg;
  try {arg=rest.map(decodeURIComponent).join('/')}catch{location.replace('#/');return}
  if (!Object.hasOwn(VIEWS,key)) { location.replace('#/'); return; }
  networkLayout?.disconnect();
  reading?.observer?.disconnect();
  if(reading)cancelAnimationFrame(reading.frame);
  reading=null;
  $('#picker').close();
  $('#tip').hidden=true;
  view().dataset.view=key;
  view().setAttribute('aria-live',key==='home'||key==='entry'?'off':'polite');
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
  document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-verse]'); if (b) openVerse(b).catch(()=>{b.setAttribute('aria-expanded','false');popup('Reading unavailable','<p>Try opening this verse again.</p>')}); });
  try { D = await load('core.json'); } catch (e) { view().innerHTML = `<p class="warn">The data could not be loaded (${esc(e.message)}). Reload the page.</p>`; return; }
  index();
  setup();
  $('#foot-version').textContent = `Christian De Britto · data of ${D.generated}.`;
  addEventListener('hashchange', router);
  router();
}

start();
