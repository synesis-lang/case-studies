// A reference Bible for the screen: the chapter in two columns of easy reading, and in the margin
// of each verse the places Bagster's compilers set beside it. The margin is quiet by default (a
// density bar, three references and the number still to come) and full when asked.
import * as D from "./data.js";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const KEY = "tsk-margin";
export const marginMode = () => { try { return localStorage.getItem(KEY) === "full" ? "full" : "quiet"; } catch { return "quiet"; } };
export const setMarginMode = (m) => { try { localStorage.setItem(KEY, m); } catch { /* private mode */ } };

function chip(a, z, kind) {
  return `<a class="chip ${kind}" href="${D.hashOf(a)}" data-a="${a}" data-z="${z}">${esc(D.label(a, z, true))}</a>`;
}
const kindOf = (a, home) => (D.S.bookOf[a] === home ? "same" : D.S.bookOf[a] < 39 ? "ot" : "nt");

function margin(entry, home, at, full) {
  const flat = [];
  entry.g.forEach(([kw, refs]) => refs.forEach((r) => flat.push({ kw, a: Array.isArray(r) ? r[0] : r, z: Array.isArray(r) ? r[1] : r })));
  if (!flat.length) return `<div class="marg empty" aria-hidden="true"></div>`;
  const ot = flat.filter((x) => D.S.bookOf[x.a] < 39).length, nt = flat.length - ot;
  const w = Math.min(64, 12 + 6 * Math.sqrt(flat.length));
  const bar = `<span class="dens" aria-hidden="true" style="width:${w.toFixed(0)}px"><i class="o" style="flex:${ot}"></i><i class="n" style="flex:${nt}"></i></span>`;
  const head = `<a class="open" href="${D.hashOf(at)}" aria-label="${flat.length} references. Open this verse with its chart">${bar}<b>${flat.length}</b></a>`;
  if (!full) {
    const few = flat.slice(0, 3).map((x) => chip(x.a, x.z, kindOf(x.a, home))).join("");
    const rest = flat.length - 3;
    return `<div class="marg">${head}<div class="few">${few}</div>${rest > 0 ? `<a class="more" href="${D.hashOf(at)}">+${rest} more</a>` : ""}</div>`;
  }
  const groups = entry.g.map(([kw, refs]) => `<p><i>${esc(kw || "—")}</i> ${refs.map((r) => { const a = Array.isArray(r) ? r[0] : r, z = Array.isArray(r) ? r[1] : r; return chip(a, z, kindOf(a, home)); }).join("")}</p>`).join("");
  return `<div class="marg">${head}${groups}</div>`;
}

export async function renderBible(host, { code, c, cur = 0 }) {
  const b = D.bookByCode(code);
  const [text, data] = await Promise.all([D.kjv(code), D.tsk(code)]);
  const verses = text[c - 1], heads = new Map((data.o[String(c)] || []));
  const full = host.classList.contains("full");
  const home = b.index;
  host.innerHTML = verses.map((t, k) => {
    const v = k + 1, at = D.indexOf(code, c, v), entry = data.v[`${c}:${v}`] || { g: [], n: [] };
    return (heads.has(v) ? `<h3 class="head">${esc(heads.get(v))}</h3>` : "")
      + `<div class="vs ${v === cur ? "cur" : ""}" ${v === cur ? 'id="here"' : ""}><p class="vt"><a class="vn" href="${D.hashOf(at)}" aria-label="Verse ${v}">${v}</a>${esc(t)}</p>${margin(entry, home, at, full)}</div>`;
  }).join("");
}

// One floating card shows the text of the place a margin reference names.
let peek, shown = null, token = 0;
export function initPeek() {
  if (peek) return;
  peek = document.createElement("div");
  peek.id = "peek"; peek.setAttribute("role", "tooltip"); peek.hidden = true;
  document.body.appendChild(peek);
  const hide = () => { peek.hidden = true; shown = null; token++; };
  async function show(el) {
    if (shown === el) return;
    shown = el;
    const a = +el.dataset.a, z = +el.dataset.z, mine = ++token;
    peek.innerHTML = `<b>${esc(D.label(a, z))}</b><span>…</span>`;
    peek.hidden = false;
    place(el);
    const rows = await D.passage(a, Math.min(z, a + 2), 3);
    if (mine !== token) return;
    const text = rows.map((r) => r.text).join(" ");
    peek.innerHTML = `<b>${esc(D.label(a, z))}</b><span>${esc(text.length > 300 ? text.slice(0, text.lastIndexOf(" ", 300)) + "…" : text)}</span>`;
    place(el);
  }
  function place(el) {
    const r = el.getBoundingClientRect(), w = peek.offsetWidth, h = peek.offsetHeight;
    let x = Math.min(Math.max(8, r.left + window.scrollX), window.scrollX + document.documentElement.clientWidth - w - 8);
    let y = r.bottom + window.scrollY + 6;
    if (r.bottom + h + 12 > window.innerHeight && r.top > h + 12) y = r.top + window.scrollY - h - 6;
    peek.style.left = `${x}px`; peek.style.top = `${y}px`;
  }
  document.addEventListener("pointerover", (e) => { const c = e.target.closest?.(".chip"); if (c) show(c); else if (!e.target.closest?.("#peek")) hide(); });
  document.addEventListener("focusin", (e) => { const c = e.target.closest?.(".chip"); if (c) show(c); else hide(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") hide(); });
  window.addEventListener("scroll", hide, { passive: true });
  window.addEventListener("hashchange", hide);
}
