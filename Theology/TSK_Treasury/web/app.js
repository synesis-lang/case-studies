// Views and routing: the chart of the canon, a verse with its rose, a book.
import * as D from "./data.js";
import { canonChart, roseChart } from "./chart.js";
import { renderBible, initPeek, marginMode, setMarginMode } from "./bible.js";

const $ = (s, r = document) => r.querySelector(s);
const main = $("#main");
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const nf = new Intl.NumberFormat("en");
let live = null;                       // what the current view must clean up

// ---------------------------------------------------------------- shared
function snippet(text, n = 190) {
  return text.length > n ? text.slice(0, text.lastIndexOf(" ", n)) + "…" : text;
}
async function passageText(a, z, n = 190) {
  const rows = await D.passage(a, Math.min(z, a + 1), 2);
  return snippet(rows.map((r) => r.text).join(" "), n);
}
function chartSize(box, max = 860) {
  const w = box.clientWidth || window.innerWidth;
  const h = window.innerHeight - 150;
  return Math.round(Math.max(320, Math.min(w, max, window.innerWidth > 960 ? Math.max(h, 520) : w)));
}
function onResize(fn) {
  let t;
  const h = () => { clearTimeout(t); t = setTimeout(fn, 180); };
  window.addEventListener("resize", h);
  return () => window.removeEventListener("resize", h);
}

function controls() {
  const m = marginMode();
  return `<div class="mctl" role="group" aria-label="References in the margin"><span>References in the margin</span><button type="button" data-m="quiet" aria-pressed="${m === "quiet"}">Quiet</button><button type="button" data-m="full" aria-pressed="${m === "full"}">Full</button></div>`;
}
function wireControls(root, bible, redo) {
  root.querySelectorAll(".mctl button").forEach((btn) => btn.addEventListener("click", () => {
    setMarginMode(btn.dataset.m);
    bible.classList.toggle("full", btn.dataset.m === "full");
    root.querySelectorAll(".mctl button").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    redo();
  }));
}
function neighbours(code, c) {
  const bks = D.S.meta.books, i = D.bookByCode(code).index, b = bks[i];
  const prev = c > 1 ? [code, c - 1] : i > 0 ? [bks[i - 1].code, bks[i - 1].verses.length] : null;
  const next = c < b.verses.length ? [code, c + 1] : i < bks.length - 1 ? [bks[i + 1].code, 1] : null;
  return { prev, next };
}

// ---------------------------------------------------------------- home
function home() {
  document.title = "The Treasury of Scripture Knowledge";
  const M = D.S.meta;
  main.innerHTML = `
  <section class="stage">
    <div class="cartouche">
      <h1>The Treasury of Scripture Knowledge</h1>
      <p class="byline">Compiled by Samuel Bagster, c. 1830</p>
      <p class="lede">${nf.format(M.verses)} verses of the King James Bible and the ${nf.format(M.references)} places that Bagster’s compilers set beside them. Each line is one of those references, drawn from the verse that holds it to the verse it names.</p>
      <ul class="key" aria-label="How to read the lines">
        <li><i class="k nt"></i>reaches the New Testament</li>
        <li><i class="k ot"></i>reaches the Old Testament</li>
        <li><i class="k same"></i>stays in its own book</li>
      </ul>
      <div id="probe" class="probe" aria-live="polite"><p class="idle">Run the cursor along the coast to see where a verse reaches, or past the names to see a whole book. Click to open it.</p></div>
    </div>
    <div class="chart-wrap"><div id="canon" class="canon"></div></div>
  </section>
  <section class="shelf" id="books"><h2>The books</h2>
    ${M.sections.map((s) => `<div class="sec"><h3>${esc(s.name)}</h3><p>${M.books.filter((b) => b.section === s.id).map((b) => `<a href="#/b/${b.code}">${esc(b.name)}</a>`).join(" · ")}</p></div>`).join("")}
  </section>
  <section class="about"><h2>About the Treasury</h2>
    <p>Samuel Bagster published the <i>Treasury of Scripture Knowledge</i> in London about 1830, as a companion to his Bibles. It gives each verse of the Authorized Version a short list of catchwords from its own text and, under each catchword, the other places in Scripture that illuminate it. Bagster’s compilers also added marginal notes where the Hebrew or Greek differs, and gave each chapter a heading for its parts.</p>
    <p>The text here is that of the CrossWire module, a careful digitisation of Bagster’s work; the Bible is the King James Version from eBible.org. A reference is a place the compilers put beside a verse. It says that two texts were set side by side, and nothing about why. On the chart the books keep their order, clockwise from Genesis, and each gets room by the 0.6 power of its length so that the short ones do not vanish.</p>
  </section>`;
  const host = $("#canon"), probe = $("#probe");
  host.setAttribute("role", "img");
  host.setAttribute("aria-label", `A circle of the ${nf.format(M.references)} references of the Treasury: the books of the Bible in order round the coast, and a faint line for each reference between the two verses. The books are listed below the chart.`);
  let chart, token = 0;
  const idle = probe.innerHTML;
  async function hint(h) {
    const mine = ++token;
    if (h.verse != null) {
      const t = D.refTotals(h.verse);
      probe.innerHTML = `<p class="ref">${esc(D.label(h.verse))}</p><p class="vt">…</p><p class="n">${t.out} references from it, ${t.in} to it</p>`;
      const text = await D.verseText(h.verse);
      if (mine === token) $(".vt", probe).textContent = snippet(text, 240);
    } else if (h.bookIndex != null) {
      const b = D.book(h.bookIndex);
      let out = 0, inn = 0;
      for (let i = 0; i < b.total; i++) { out += D.S.outCount[b.start + i]; inn += D.S.inCount[b.start + i]; }
      probe.innerHTML = `<p class="ref">${esc(b.name)}</p><p class="n">${nf.format(b.total)} verses · ${nf.format(out)} references from it, ${nf.format(inn)} to it</p><p class="vt">Open the book.</p>`;
    } else probe.innerHTML = idle;
  }
  function draw() {
    chart?.destroy();
    chart = canonChart(host, { size: chartSize($(".chart-wrap")), hint, onVerse: (v) => (location.hash = D.hashOf(v)), onBook: (i) => (location.hash = `#/b/${D.book(i).code}`) });
  }
  draw();
  const off = onResize(draw);
  live = () => { chart?.destroy(); off(); };
}

// ---------------------------------------------------------------- one verse
function markCatchwords(text, groups) {
  const spots = [], lower = text.toLowerCase();
  groups.forEach(([kw], gi) => {
    const w = kw.trim().toLowerCase();
    if (!w || w === "see") return;
    let from = 0, at;
    while ((at = lower.indexOf(w, from)) >= 0) {
      const edge = (c) => !c || !/[a-z]/i.test(c);
      if (edge(lower[at - 1]) && edge(lower[at + w.length]) && !spots.some((s) => at < s.end && at + w.length > s.at)) { spots.push({ at, end: at + w.length, gi }); break; }
      from = at + 1;
    }
  });
  spots.sort((a, b) => a.at - b.at);
  let out = "", p = 0;
  for (const s of spots) { out += esc(text.slice(p, s.at)) + `<mark data-g="${s.gi}" tabindex="0">${esc(text.slice(s.at, s.end))}</mark>`; p = s.end; }
  return out + esc(text.slice(p));
}

async function verse(idx) {
  const P = D.locate(idx);
  document.title = `${D.label(idx)} · The Treasury of Scripture Knowledge`;
  const [entry, text] = await Promise.all([D.entry(idx), D.verseText(idx)]);
  const groups = entry.g, total = groups.reduce((n, g) => n + g[1].length, 0);
  const pointBack = groups.reduce((n, g) => n + (g[2] || "").split("1").length - 1, 0);
  const inbound = D.citedBy(idx);
  const section = [...entry.outline].reverse().find(([v]) => v <= P.v);
  const sectionEnd = entry.outline.find(([v]) => v > P.v);
  main.innerHTML = `
  <article class="vhead">
    <nav class="step" aria-label="Neighbouring verses">
      ${idx > 0 ? `<a href="${D.hashOf(idx - 1)}" rel="prev" aria-label="Previous verse: ${esc(D.label(idx - 1))}">‹ ${esc(D.label(idx - 1, idx - 1, true))}</a>` : "<span></span>"}
      <a href="#/b/${P.book}" class="bk">${esc(P.b.name)}</a>
      ${idx < D.S.meta.verses - 1 ? `<a href="${D.hashOf(idx + 1)}" rel="next" aria-label="Next verse: ${esc(D.label(idx + 1))}">${esc(D.label(idx + 1, idx + 1, true))} ›</a>` : "<span></span>"}
    </nav>
    <h1 tabindex="-1">${esc(D.label(idx))}</h1>
    <p class="text" id="vtext">${markCatchwords(text, groups)}</p>
    ${entry.n.length ? `<p class="notes">${entry.n.map(([kw, n]) => `<span><b>${esc(kw)}</b> ${esc(n)}</span>`).join(" ")}</p>` : ""}
    ${section ? `<p class="section-line">In Bagster’s outline of the chapter, verses ${section[0]}–${sectionEnd ? sectionEnd[0] - 1 : P.b.verses[P.c - 1]}: <i>${esc(section[1])}</i>.</p>` : ""}
  </article>
  <div class="grid">
    <div class="rose-col">
      <div id="rose" class="rose-host"></div>
      <ul class="key" aria-label="How to read the lines">
        <li><i class="k nt"></i>reaches the New Testament</li><li><i class="k ot"></i>reaches the Old Testament</li>
        <li><i class="k same"></i>in the same book</li>
        <li><label><input type="checkbox" id="showin" checked><i class="k by"></i>cites this verse (${inbound.length})</label></li>
      </ul>
    </div>
    <div class="refs-col">
      <h2>${total ? `What the Treasury gives <span class="count">${total} ${total === 1 ? "reference" : "references"}</span>` : "The Treasury gives no reference for this verse"}</h2>
      ${total ? `<p class="recip-line"><span class="back" aria-hidden="true">↔</span> <b>${pointBack}</b> of ${total} ${pointBack === 1 ? "points" : "point"} back: another verse of the place it names has an entry that names this verse. Across the whole Treasury, ${((D.S.meta.reciprocal / D.S.meta.references) * 100).toFixed(0)}% do. <label><input type="checkbox" id="onlyback"> Only those</label></p>` : ""}
      ${groups.map(([kw, refs, flags], gi) => `<section class="group" data-g="${gi}"><h3>${kw ? esc(kw) : "<i>without a catchword</i>"}</h3><ol>${refs.map((r, ri) => {
        const a = Array.isArray(r) ? r[0] : r, z = Array.isArray(r) ? r[1] : r, back = (flags || "")[ri] === "1";
        return `<li data-key="${gi}.${ri}" data-a="${a}" data-z="${z}"${back ? ' class="back"' : ""}><a href="${D.hashOf(a)}">${esc(D.label(a, z))}</a>${back ? ' <span class="back" title="Its entry names this verse" aria-label="points back">↔</span>' : ""}<span class="snip"></span></li>`;
      }).join("")}</ol></section>`).join("")}
    </div>
  </div>
  ${inbound.length ? `<section class="cited"><details id="citedby"><summary>Cited by ${nf.format(inbound.length)} ${inbound.length === 1 ? "verse" : "verses"}</summary><p class="small">Verses whose entries name this one.</p><ol class="inlist"></ol></details></section>` : ""}
  <section class="chapter" id="chapter"><div class="chap-top"><h2><span class="cn">${P.c}</span>${esc(P.b.name)}</h2><a class="readall" href="${D.chapterHash(P.book, P.c)}">Read the whole chapter ›</a>${controls()}</div><div class="bible ${marginMode()}" id="bible"></div></section>`;

  main.querySelector("h1").focus({ preventScroll: true });
  const rose = roseChart($("#rose"), {
    size: chartSize($(".rose-col"), 680), idx, groups, inbound,
    onHover: (key) => lit(key), onPick: (key) => { const li = main.querySelector(`li[data-key="${key}"]`); if (li) location.hash = D.hashOf(+li.dataset.a); },
  });
  function lit(key) {
    main.querySelectorAll("li.on").forEach((n) => n.classList.remove("on"));
    if (!key) return;
    const li = main.querySelector(`li[data-key="${key}"]`);
    if (li) { li.classList.add("on"); li.scrollIntoView({ block: "nearest" }); }
  }
  main.querySelectorAll(".refs-col li").forEach((li) => {
    li.addEventListener("pointerenter", () => rose.highlight(li.dataset.key));
    li.addEventListener("pointerleave", () => rose.highlight(null));
    li.addEventListener("focusin", () => rose.highlight(li.dataset.key));
    li.addEventListener("focusout", () => rose.highlight(null));
  });
  const keysOf = (gi) => groups[gi][1].map((_, ri) => `${gi}.${ri}`);
  main.querySelectorAll("mark").forEach((m) => {
    const on = () => { rose.highlight(keysOf(+m.dataset.g)); main.querySelector(`.group[data-g="${m.dataset.g}"]`)?.classList.add("on"); };
    const off = () => { rose.highlight(null); main.querySelectorAll(".group.on").forEach((g) => g.classList.remove("on")); };
    m.addEventListener("pointerenter", on); m.addEventListener("pointerleave", off);
    m.addEventListener("focus", on); m.addEventListener("blur", off);
    m.addEventListener("click", () => main.querySelector(`.group[data-g="${m.dataset.g}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }));
  });
  $("#showin")?.addEventListener("change", (e) => rose.svg.classList.toggle("no-in", !e.target.checked));
  $("#onlyback")?.addEventListener("change", (e) => { main.querySelector(".refs-col").classList.toggle("only-back", e.target.checked); rose.svg.classList.toggle("only-back", e.target.checked); });

  // the text of each place, as the books arrive
  main.querySelectorAll(".refs-col li").forEach(async (li) => { li.querySelector(".snip").textContent = await passageText(+li.dataset.a, +li.dataset.z); });
  $("#citedby")?.addEventListener("toggle", async (e) => {
    const ol = $(".inlist");
    if (!e.target.open || ol.dataset.done) return;
    ol.dataset.done = 1;
    ol.innerHTML = inbound.map(([s]) => `<li><a href="${D.hashOf(s)}">${esc(D.label(s))}</a><span class="snip"></span></li>`).join("");
    const items = [...ol.children];
    for (let i = 0; i < items.length; i++) items[i].querySelector(".snip").textContent = snippet(await D.verseText(inbound[i][0]));
  });

  // the chapter, as a reference Bible
  const bibleEl = $("#bible");
  await renderBible(bibleEl, { code: P.book, c: P.c, cur: P.v });
  wireControls($(".chapter"), bibleEl, () => renderBible(bibleEl, { code: P.book, c: P.c, cur: P.v }));
  live = () => {};
}

// ---------------------------------------------------------------- one book
function bookView(code) {
  const b = D.bookByCode(code), M = D.S.meta;
  document.title = `${b.name} · The Treasury of Scripture Knowledge`;
  let out = 0, inn = 0;
  const per = b.verses.map((len, c) => {
    let o = 0;
    for (let v = 0; v < len; v++) { const i = b.chapterStart[c] + v; o += D.S.outCount[i]; inn += D.S.inCount[i]; }
    out += o; return o / len;
  });
  const top = Math.max(...per);
  main.innerHTML = `
  <article class="bhead"><nav class="step"><a href="#/">‹ The chart</a><span></span><span></span></nav>
    <h1 tabindex="-1">${esc(b.name)}</h1>
    <p class="byline">${esc(M.sections.find((s) => s.id === b.section).name)} · ${b.verses.length} ${b.verses.length === 1 ? "chapter" : "chapters"} · ${nf.format(b.total)} verses · ${nf.format(out)} references from it, ${nf.format(inn)} to it</p></article>
  <section class="stage book"><div class="chart-wrap"><div id="canon" class="canon"></div></div>
    <div class="chapters"><h2>Chapters</h2><p class="small">Darker where the Treasury gives more references to each verse.</p>
    <ol>${b.verses.map((len, c) => `<li><a href="${D.chapterHash(b.code, c + 1)}" style="--heat:${(per[c] / top).toFixed(2)}" aria-label="${esc(b.name)} chapter ${c + 1}, ${per[c].toFixed(1)} references to a verse on average"><span>${c + 1}</span></a></li>`).join("")}</ol></div></section>`;
  main.querySelector("h1").focus({ preventScroll: true });
  let chart;
  const host = $("#canon");
  const draw = () => {
    chart?.destroy();
    chart = canonChart(host, { size: chartSize($(".chart-wrap"), 620), only: b.index, onVerse: (v) => (location.hash = D.hashOf(v)), onBook: (i) => (location.hash = `#/b/${D.book(i).code}`) });
  };
  draw();
  const off = onResize(draw);
  live = () => { chart?.destroy(); off(); };
}

// ---------------------------------------------------------------- one chapter, to read
async function chapterView(code, c) {
  const b = D.bookByCode(code), nb = neighbours(code, c);
  document.title = `${b.name} ${c} · The Treasury of Scripture Knowledge`;
  const link = (p, dir) => p ? `<a href="${D.chapterHash(p[0], p[1])}" rel="${dir}">${dir === "prev" ? "‹ " : ""}${esc(D.bookByCode(p[0]).name)} ${p[1]}${dir === "next" ? " ›" : ""}</a>` : "<span></span>";
  main.innerHTML = `
  <article class="chhead"><nav class="step" aria-label="Neighbouring chapters">${link(nb.prev, "prev")}<a href="#/b/${code}" class="bk">${esc(b.name)}</a>${link(nb.next, "next")}</nav>
    <h1 tabindex="-1"><span class="cn">${c}</span>${esc(b.name)}</h1>
    <p class="byline">${b.verses[c - 1]} verses. In the margin of each verse, the places Bagster’s compilers set beside it; a number opens the verse with its chart.</p>${controls()}</article>
  <section class="chapter reader"><div class="bible ${marginMode()}" id="bible"></div></section>`;
  main.querySelector("h1").focus({ preventScroll: true });
  const el = $("#bible");
  await renderBible(el, { code, c });
  wireControls(main, el, () => renderBible(el, { code, c }));
  live = () => {};
}

// ---------------------------------------------------------------- router and search
async function route() {
  live?.(); live = null;
  await D.init();
  initPeek();
  const r = D.parseHash(location.hash);
  if (r.view === "verse") await verse(r.idx);
  else if (r.view === "chapter") await chapterView(r.code, r.c);
  else if (r.view === "book") bookView(r.code);
  else home();
  const here = $("#here");
  window.scrollTo(0, 0);
  if (here && false) here.scrollIntoView();
}
window.addEventListener("hashchange", route);
route();

$("#go").addEventListener("submit", async (e) => {
  e.preventDefault();
  await D.init();
  const q = $("#q").value, msg = $("#go-msg");
  const idx = D.parseQuery(q);
  if (idx == null) { msg.textContent = `No book matches “${q}”. Try “John 3:16” or “1 Cor 15”.`; return; }
  msg.textContent = "";
  $("#q").value = "";
  location.hash = D.hashOf(idx);
});
document.addEventListener("keydown", (e) => {
  if (e.target.closest("input, textarea")) return;
  if (e.key === "/") { e.preventDefault(); $("#q").focus(); return; }
  const r = D.S.meta && D.parseHash(location.hash);
  if (r?.view !== "verse") return;
  if (e.key === "ArrowLeft" && r.idx > 0) location.hash = D.hashOf(r.idx - 1);
  if (e.key === "ArrowRight" && r.idx < D.S.meta.verses - 1) location.hash = D.hashOf(r.idx + 1);
});
