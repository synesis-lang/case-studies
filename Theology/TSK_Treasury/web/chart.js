// The two charts. Both are drawn on one circle: the canon as a coast, books in order, clockwise from
// the top, each with room by the 0.6 power of its length. A line that ends on the coast ends at a verse.
import { S, book, label, locate, isOT } from "./data.js";

const TAU = Math.PI * 2;
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export const colors = () => ({ ink: css("--ink"), ot: css("--ot"), nt: css("--nt"), by: css("--by"), gold: css("--sun"), vellum: css("--ground") });
const SVGNS = "http://www.w3.org/2000/svg";

export function geometry(size) {
  const compact = size < 520;
  const Rc = Math.min(size * 0.345, size / 2 - (compact ? 74 : 128));
  return { S: size, cx: size / 2, cy: size / 2, Rc, R0: Rc - 7, compact };
}
const at = (g, r, th) => [g.cx + r * Math.sin(th), g.cy - r * Math.cos(th)];
const f = (n) => n.toFixed(1);
function arc(g, r, a0, a1) {
  const [x0, y0] = at(g, r, a0), [x1, y1] = at(g, r, a1);
  return `M${f(x0)},${f(y0)}A${f(r)},${f(r)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${f(x1)},${f(y1)}`;
}
const modAngle = (x) => ((x % TAU) + TAU) % TAU;

// The coast: a double line, the books as a band alternating ink and sun-gold (as ports on the old charts),
// chapter ticks, the names of the books standing out from the coast and the sections along an outer arc.
export function coastSVG(g, { names = true } = {}) {
  const { Rc } = g, bks = S.meta.books;
  let out = `<circle cx="${g.cx}" cy="${g.cy}" r="${f(Rc + 11)}" class="ring-fine"/><circle cx="${g.cx}" cy="${g.cy}" r="${f(Rc - 14)}" class="ring-fine"/>`;
  bks.forEach((b, i) => {
    out += `<path d="${arc(g, Rc + 5, b.a0, b.a0 + b.span)}" class="band ${i % 2 ? "alt" : ""}"/>`;
    let ticks = "";
    b.chapterStart.forEach((s, c) => {
      if (!c) return;
      const th = S.angle[s] - (b.span / b.total) / 2;
      const [x0, y0] = at(g, Rc + 11, th), [x1, y1] = at(g, Rc + 14.5, th);
      ticks += `M${f(x0)},${f(y0)}L${f(x1)},${f(y1)}`;
    });
    if (ticks && !g.compact) out += `<path d="${ticks}" class="tick"/>`;
  });
  if (!names) return out;
  // names: radial, readable from outside; stagger on a second level when the coast is crowded
  const lvl = [[], []];
  bks.forEach((b, i) => {
    const th = b.a0 + b.span / 2, base = Rc + 20;
    const px = (base * b.span);
    const long = b.name.length > 11 || g.compact;
    let level = -1;
    for (const l of [0, 1]) {
      const r = base + l * (g.compact ? 24 : 52);
      const need = 12 / r;
      if (lvl[l].every((t) => Math.abs(t - th) > need) && (l === 0 ? px >= 11 : true)) { level = l; lvl[l].push(th); break; }
    }
    if (level < 0) return;
    const text = level === 1 || long ? b.code : b.name;
    const r = base + level * (g.compact ? 24 : 52);
    const deg = (th * 180) / Math.PI - 90, left = th > Math.PI;
    const [x, y] = at(g, r, th);
    out += `<text class="book ${i % 2 ? "alt" : ""}" transform="translate(${f(x)} ${f(y)}) rotate(${f(left ? deg + 180 : deg)})" text-anchor="${left ? "end" : "start"}" dominant-baseline="central" data-book="${i}">${text}</text>`;
  });
  if (!g.compact) {
    const rs = Rc + 112;
    const SHORT = { law: "The Law", history: "History", wisdom: "Wisdom and poetry", major: "Major prophets", minor: "Minor prophets", gospels: "Gospels and Acts", paul: "Paul’s letters", general: "General letters", rev: "" };
    S.meta.sections.forEach((s, k) => {
      const mine = bks.filter((b) => b.section === s.id);
      const a0 = mine[0].a0, a1 = mine[mine.length - 1].a0 + mine[mine.length - 1].span;
      const mid = (a0 + a1) / 2, flip = mid > Math.PI / 2 && mid < (3 * Math.PI) / 2;
      const id = `sec-${s.id}`;
      const [p0, p1] = flip ? [a1, a0] : [a0, a1];
      const d = flip
        ? (() => { const [x0, y0] = at(g, rs, p0), [x1, y1] = at(g, rs, p1); return `M${f(x0)},${f(y0)}A${f(rs)},${f(rs)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 0 ${f(x1)},${f(y1)}`; })()
        : arc(g, rs, p0, p1);
      out += `<path id="${id}" d="${d}" fill="none"/><text class="section"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${SHORT[s.id]}</textPath></text>`;
      if (k) { const [x0, y0] = at(g, Rc + 102, a0 - 0.004), [x1, y1] = at(g, Rc + 122, a0 - 0.004); out += `<path d="M${f(x0)},${f(y0)}L${f(x1)},${f(y1)}" class="tick"/>`; }
    });
  }
  return out;
}

function bookAtAngle(th) {
  const bks = S.meta.books;
  let best = null, dist = 9;
  for (const b of bks) {
    const mid = b.a0 + b.span / 2, d = Math.min(Math.abs(th - mid), TAU - Math.abs(th - mid));
    if (d <= b.span / 2 + 0.0031) return b;
    if (d < dist) { dist = d; best = b; }
  }
  return best;
}
function verseAtAngle(th) {
  const b = bookAtAngle(th);
  const k = Math.round(((th - b.a0) / b.span) * b.total - 0.5);
  return b.start + Math.min(Math.max(k, 0), b.total - 1);
}

// ------------------------------------------------------------------ the whole canon
export function canonChart(host, { size, onVerse, onBook, only = null, hint }) {
  const g = geometry(size), dpr = Math.min(window.devicePixelRatio || 1, 2);
  const C = colors();
  host.style.width = host.style.height = `${size}px`;
  host.style.setProperty("--disc", `${(((g.Rc + 12) / (size / 2)) * 100).toFixed(1)}%`);
  host.innerHTML = `<canvas class="c-base"></canvas><canvas class="c-over"></canvas><svg class="c-coast" viewBox="0 0 ${size} ${size}" aria-hidden="true">${coastSVG(g)}</svg>`;
  const [base, over] = host.querySelectorAll("canvas");
  for (const c of [base, over]) { c.width = c.height = Math.round(size * dpr); c.style.width = c.style.height = `${size}px`; }
  const bx = base.getContext("2d"), ox = over.getContext("2d");
  for (const c of [bx, ox]) c.scale(dpr, dpr);
  const E = S.edges;
  let stop = false;

  function path(ctx, th0, th1) {
    let d = th1 - th0;
    if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU;
    const ad = Math.abs(d), rc = g.R0 * (1 - ad / Math.PI) * 0.86, tm = th0 + d / 2;
    ctx.moveTo(g.cx + g.R0 * Math.sin(th0), g.cy - g.R0 * Math.cos(th0));
    ctx.quadraticCurveTo(g.cx + rc * Math.sin(tm), g.cy - rc * Math.cos(tm), g.cx + g.R0 * Math.sin(th1), g.cy - g.R0 * Math.cos(th1));
  }
  const keep = (s, a, z) => !only || S.bookOf[s] === only || S.bookOf[a] === only;

  // Inked in clockwise from Genesis. One book is drawn line by line; the whole canon is a density map
  // (every line counted in floating point, then turned into ink) because 381,000 translucent strokes
  // fill the disc solid in an 8-bit canvas.
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function strokeInk() {
    bx.clearRect(0, 0, size, size);
    bx.lineWidth = 0.9;
    const classes = [[C.ot, (t, s) => isOT(S.bookOf[t]) && S.bookOf[s] !== S.bookOf[t]], [C.nt, (t, s) => !isOT(S.bookOf[t]) && S.bookOf[s] !== S.bookOf[t]], [C.ink, (t, s) => S.bookOf[s] === S.bookOf[t]]];
    for (const [col, test] of classes) {
      bx.strokeStyle = col; bx.globalAlpha = col === C.ink ? 0.26 : 0.16;
      for (let k = 0; k < E.length; k += 3) {
        const s = E[k], a = E[k + 1], z = E[k + 2], t = (a + z) >> 1;
        if (!keep(s, a, z) || !test(t, s)) continue;
        bx.beginPath(); path(bx, S.angle[s], S.angle[t]); bx.stroke();
      }
    }
  }
  function densityInk() {
    const res = 1.25, W = Math.round(size * res), N = W * W;
    const cx = g.cx * res, cy = g.cy * res, R0 = g.R0 * res, R2 = (g.Rc - 12) * res;
    const mk = () => [new Float32Array(N), new Float32Array(N), new Float32Array(N)];
    let buf = mk();
    const off = document.createElement("canvas"); off.width = off.height = W;
    const octx = off.getContext("2d"), img = octx.createImageData(W, W), px = img.data;
    const tint = [[15, 127, 144], [226, 130, 10], [29, 43, 58]];
    function add(b, s, t) {
      const th0 = S.angle[s], th1 = S.angle[t];
      let d = th1 - th0;
      if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU;
      const rc = R0 * (1 - Math.abs(d) / Math.PI) * 0.86, tm = th0 + d / 2;
      const x0 = cx + R0 * Math.sin(th0), y0 = cy - R0 * Math.cos(th0), x1 = cx + R0 * Math.sin(th1), y1 = cy - R0 * Math.cos(th1);
      const qx = cx + rc * Math.sin(tm), qy = cy - rc * Math.cos(tm);
      const n = Math.max(6, Math.ceil((Math.hypot(qx - x0, qy - y0) + Math.hypot(x1 - qx, y1 - qy)) / 1.1));
      const cls = S.bookOf[s] === S.bookOf[t] ? 2 : isOT(S.bookOf[t]) ? 0 : 1, a = b[cls];
      for (let k = 0; k <= n; k++) {
        const u = k / n, v = 1 - u, x = v * v * x0 + 2 * u * v * qx + u * u * x1, y = v * v * y0 + 2 * u * v * qy + u * u * y1;
        a[((y | 0) * W) + (x | 0)] += 1;
      }
    }
    // the scale of the ink: the 98th percentile of a sample of one line in eight
    for (let k = 0; k < E.length; k += 24) add(buf, E[k], (E[k + 1] + E[k + 2]) >> 1);
    const sample = [];
    for (let i = 0; i < N; i += 11) { const d = buf[0][i] + buf[1][i] + buf[2][i]; if (d > 0) sample.push(d); }
    sample.sort((p, q) => p - q);
    const scale = (sample[Math.floor(sample.length * 0.985)] || 1) * 5.4;
    buf = mk();
    function tone() {
      const [b0, b1, b2] = buf;
      for (let i = 0, j = 0; i < N; i++, j += 4) {
        const d0 = b0[i], d1 = b1[i], d2 = b2[i], D = d0 + d1 + d2;
        if (D <= 0) { px[j + 3] = 0; continue; }
        const r = (d0 * tint[0][0] + d1 * tint[1][0] + d2 * tint[2][0]) / D, gg = (d0 * tint[0][1] + d1 * tint[1][1] + d2 * tint[2][1]) / D, bb = (d0 * tint[0][2] + d1 * tint[1][2] + d2 * tint[2][2]) / D;
        px[j] = r; px[j + 1] = gg; px[j + 2] = bb;
        px[j + 3] = Math.pow(Math.min(D / scale, 1), 0.6) * 225;
      }
      octx.putImageData(img, 0, 0);
      bx.clearRect(0, 0, size, size);
      bx.globalAlpha = 1;
      bx.imageSmoothingQuality = "high";
      bx.drawImage(off, 0, 0, size, size);
    }
    let i = 0;
    function frame() {
      if (stop) return;
      const t0 = performance.now();
      while (i < E.length && performance.now() - t0 < 9) {
        for (let n = 0; n < 150 && i < E.length; n++, i += 3) add(buf, E[i], (E[i + 1] + E[i + 2]) >> 1);
      }
      tone();
      if (i < E.length) requestAnimationFrame(frame);
    }
    if (reduce) { while (i < E.length) { add(buf, E[i], (E[i + 1] + E[i + 2]) >> 1); i += 3; } tone(); }
    else requestAnimationFrame(frame);
  }
  only ? strokeInk() : densityInk();

  // The cursor along the coast lights the verse's own lines; beyond the names, the book's.
  let hovered = null;
  function paintVerse(v, bookIndex) {
    ox.clearRect(0, 0, size, size);
    if (v == null && bookIndex == null) return;
    ox.lineCap = "round";
    if (bookIndex != null) {
      const b = book(bookIndex);
      ox.lineWidth = 0.9; ox.globalAlpha = 0.32;
      for (let k = 0; k < E.length; k += 3) {
        const s = E[k], t = (E[k + 1] + E[k + 2]) >> 1;
        const mine = S.bookOf[s] === bookIndex, other = S.bookOf[t] === bookIndex;
        if (!mine && !other) continue;
        ox.strokeStyle = mine ? (isOT(S.bookOf[t]) ? C.ot : C.nt) : C.by;
        ox.beginPath(); path(ox, S.angle[s], S.angle[t]); ox.stroke();
      }
      return;
    }
    ox.lineWidth = 1.5; ox.globalAlpha = 0.9;
    for (let k = 0; k < E.length; k += 3) {
      if (E[k] !== v) continue;
      const t = (E[k + 1] + E[k + 2]) >> 1;
      ox.strokeStyle = S.bookOf[t] === S.bookOf[v] ? C.ink : isOT(S.bookOf[t]) ? C.ot : C.nt;
      ox.beginPath(); path(ox, S.angle[v], S.angle[t]); ox.stroke();
    }
    ox.globalAlpha = 0.55; ox.lineWidth = 1.1; ox.strokeStyle = C.by;
    for (let k = 0; k < E.length; k += 3) {
      if (E[k + 1] <= v && v <= E[k + 2] && E[k] !== v) { ox.beginPath(); path(ox, S.angle[v], S.angle[E[k]]); ox.stroke(); }
    }
    ox.globalAlpha = 1; ox.fillStyle = C.gold;
    ox.beginPath(); ox.arc(g.cx + g.R0 * Math.sin(S.angle[v]), g.cy - g.R0 * Math.cos(S.angle[v]), 3.4, 0, TAU); ox.fill();
  }

  function where(ev) {
    const r = host.getBoundingClientRect(), x = ev.clientX - r.left - g.cx, y = ev.clientY - r.top - g.cy;
    const rad = Math.hypot(x, y), th = modAngle(Math.atan2(x, -y));
    if (rad > g.Rc - 16 && rad < g.Rc + 14) return { verse: verseAtAngle(th) };
    if (rad >= g.Rc + 14 && rad < g.Rc + (g.compact ? 60 : 125)) return { bookIndex: bookAtAngle(th).index, exact: th >= bookAtAngle(th).a0 - 0.004 && th <= bookAtAngle(th).a0 + bookAtAngle(th).span + 0.004 };
    return {};
  }
  host.addEventListener("pointermove", (ev) => {
    const w = where(ev);
    const key = w.verse != null ? `v${w.verse}` : w.bookIndex != null && w.exact ? `b${w.bookIndex}` : "";
    host.style.cursor = key ? "pointer" : "default";
    if (key === hovered) return;
    hovered = key;
    if (w.verse != null) { paintVerse(w.verse, null); hint?.({ verse: w.verse }); }
    else if (key) { paintVerse(null, w.bookIndex); hint?.({ bookIndex: w.bookIndex }); }
    else { paintVerse(null, null); hint?.({}); }
  });
  host.addEventListener("pointerleave", () => { hovered = null; paintVerse(null, null); hint?.({}); });
  host.addEventListener("click", (ev) => {
    const w = where(ev);
    if (w.verse != null) onVerse?.(w.verse);
    else if (w.bookIndex != null && w.exact) onBook?.(w.bookIndex);
  });
  return { destroy() { stop = true; } };
}

// ------------------------------------------------------------------ one verse: the rose
function roseSVG(r) {
  const pts = [];
  for (let k = 0; k < 16; k++) pts.push({ th: (k * TAU) / 16, len: k % 4 === 0 ? 1 : k % 2 === 0 ? 0.7 : 0.46, w: k % 4 === 0 ? 0.17 : k % 2 === 0 ? 0.13 : 0.09 });
  pts.sort((a, b) => a.len - b.len);
  let out = "";
  for (const p of pts) {
    const tip = [r * p.len * Math.sin(p.th), -r * p.len * Math.cos(p.th)];
    const l = [r * p.w * Math.sin(p.th - Math.PI / 2), -r * p.w * Math.cos(p.th - Math.PI / 2)];
    const rt = [-l[0], -l[1]];
    out += `<path d="M0,0L${f(l[0])},${f(l[1])}L${f(tip[0])},${f(tip[1])}Z" class="rose-a"/><path d="M0,0L${f(rt[0])},${f(rt[1])}L${f(tip[0])},${f(tip[1])}Z" class="rose-b"/>`;
  }
  return `<g class="rose">${out}<circle r="${f(r * 0.2)}" class="rose-ring"/><circle r="${f(r * 0.09)}" class="rose-eye"/></g>`;
}

export function roseChart(host, { size, idx, groups, inbound, onHover, onPick }) {
  const g = geometry(size), C = colors();
  const lines = [];
  groups.forEach(([kw, refs, flags], gi) => refs.forEach((r, ri) => {
    const a = Array.isArray(r) ? r[0] : r, z = Array.isArray(r) ? r[1] : r;
    lines.push({ key: `${gi}.${ri}`, a, z, th: S.angle[(a + z) >> 1], dir: "out", back: (flags || "")[ri] === "1" });
  }));
  inbound.forEach(([s, a, z], i) => lines.push({ key: `in.${i}`, a: s, z: s, th: S.angle[s], dir: "in" }));
  lines.sort((p, q) => p.th - q.th);
  const home = S.bookOf[idx];
  let body = "";
  lines.forEach((l, i) => {
    const [x, y] = at(g, g.R0, l.th), b = S.bookOf[l.a];
    const cls = (l.dir === "in" ? "by" : b === home ? "same" : isOT(b) ? "ot" : "nt") + (l.back ? " recip" : "");
    const d = Math.round(i * (900 / Math.max(lines.length, 1)));
    body += `<g class="rl ${cls}" data-key="${l.key}" style="--len:${f(g.R0)};--d:${d}ms"><line x1="${g.cx}" y1="${g.cy}" x2="${f(x)}" y2="${f(y)}"/>`
      + `<circle cx="${f(x)}" cy="${f(y)}" r="${l.dir === "in" ? 2 : 2.6}"/>`
      + (l.z > l.a ? `<path class="span" d="${arc(g, g.Rc + 8, S.angle[l.a], S.angle[l.z])}"/>` : "")
      + `<line class="hit" x1="${g.cx}" y1="${g.cy}" x2="${f(x)}" y2="${f(y)}"/></g>`;
  });
  const [hx, hy] = at(g, g.Rc + 5, S.angle[idx]);
  host.style.width = host.style.height = `${size}px`;
  host.style.setProperty("--disc", `${(((g.Rc + 12) / (size / 2)) * 100).toFixed(1)}%`);
  host.innerHTML = `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${label(idx)} and the ${groups.reduce((n, x) => n + x[1].length, 0)} places its Treasury entry points to, drawn as lines from a compass rose to their place on the coast of the canon. The same places are listed beside the chart.">`
    + coastSVG(g) + `<g class="lines">${body}</g>`
    + `<path class="home" d="M${f(hx)},${f(hy - 7)}L${f(hx + 5)},${f(hy)}L${f(hx)},${f(hy + 7)}L${f(hx - 5)},${f(hy)}Z" transform="rotate(${f((S.angle[idx] * 180) / Math.PI)} ${f(hx)} ${f(hy)})"/>`
    + `<g transform="translate(${g.cx} ${g.cy})">${roseSVG(Math.min(52, size * 0.095))}</g></svg>`;
  const svg = host.querySelector("svg");
  const set = (keys) => {
    const on = keys ? new Set([].concat(keys)) : null;
    svg.classList.toggle("dim", !!on);
    svg.querySelectorAll(".rl").forEach((n) => n.classList.toggle("on", !!on && on.has(n.dataset.key)));
  };
  svg.addEventListener("pointerover", (e) => { const n = e.target.closest(".rl"); if (n) { set(n.dataset.key); onHover?.(n.dataset.key); } });
  svg.addEventListener("pointerout", (e) => { if (e.target.closest(".rl")) { set(null); onHover?.(null); } });
  svg.addEventListener("click", (e) => { const n = e.target.closest(".rl"); if (n) onPick?.(n.dataset.key); });
  return { highlight: set, lines, svg };
}
