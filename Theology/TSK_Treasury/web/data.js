// Data layer: the Treasury as the module gives it, numbered 0..31101 in canonical order.
// Nothing here interprets a reference; it only locates, labels and fetches.

const cache = { kjv: {}, tsk: {} };
export const S = { meta: null, edges: null, angle: null, bookOf: null, inCount: null, outCount: null, ready: null };

const GAP = 0.0062, TESTAMENT_GAP = 0.034;
const ALIAS = {
  gen: "Gen", ge: "Gen", exo: "Exo", ex: "Exo", exod: "Exo", lev: "Lev", le: "Lev", num: "Num", nu: "Num", deu: "Deu", de: "Deu", dt: "Deu", deut: "Deu",
  jos: "Jos", josh: "Jos", jdg: "Jdg", judg: "Jdg", jg: "Jdg", judges: "Jdg", rut: "Rut", ru: "Rut", "1sa": "1Sa", "1sam": "1Sa", "2sa": "2Sa", "2sam": "2Sa",
  "1ki": "1Ki", "1kgs": "1Ki", "2ki": "2Ki", "2kgs": "2Ki", "1ch": "1Ch", "1chr": "1Ch", "2ch": "2Ch", "2chr": "2Ch", ezr: "Ezr", neh: "Neh", ne: "Neh",
  est: "Est", esth: "Est", job: "Job", psa: "Psa", ps: "Psa", psalm: "Psa", psalms: "Psa", pro: "Pro", prov: "Pro", pr: "Pro", ecc: "Ecc", eccl: "Ecc", ec: "Ecc",
  sng: "Sng", song: "Sng", sos: "Sng", songofsolomon: "Sng", songofsongs: "Sng", canticles: "Sng", isa: "Isa", is: "Isa", jer: "Jer", lam: "Lam", ezk: "Ezk", eze: "Ezk", ezek: "Ezk",
  dan: "Dan", da: "Dan", hos: "Hos", ho: "Hos", jol: "Jol", joe: "Jol", joel: "Jol", amo: "Amo", am: "Amo", oba: "Oba", ob: "Oba", obad: "Oba", jon: "Jon", jonah: "Jon",
  mic: "Mic", mi: "Mic", nam: "Nam", nah: "Nam", na: "Nam", hab: "Hab", zep: "Zep", zeph: "Zep", hag: "Hag", zec: "Zec", zech: "Zec", mal: "Mal",
  mat: "Mat", mt: "Mat", matt: "Mat", mrk: "Mrk", mar: "Mrk", mk: "Mrk", mark: "Mrk", luk: "Luk", lk: "Luk", lu: "Luk", jhn: "Jhn", joh: "Jhn", jn: "Jhn", john: "Jhn",
  act: "Act", ac: "Act", acts: "Act", rom: "Rom", ro: "Rom", rm: "Rom", "1co": "1Co", "1cor": "1Co", "2co": "2Co", "2cor": "2Co", gal: "Gal", ga: "Gal", eph: "Eph",
  php: "Php", phil: "Php", pp: "Php", philippians: "Php", col: "Col", "1th": "1Th", "1thess": "1Th", "2th": "2Th", "2thess": "2Th", "1ti": "1Ti", "1tim": "1Ti", "2ti": "2Ti", "2tim": "2Ti",
  tit: "Tit", phm: "Phm", philem: "Phm", heb: "Heb", jas: "Jas", jam: "Jas", "1pe": "1Pe", "1pet": "1Pe", "2pe": "2Pe", "2pet": "2Pe", "1jn": "1Jn", "1jo": "1Jn", "1john": "1Jn",
  "2jn": "2Jn", "2jo": "2Jn", "2john": "2Jn", "3jn": "3Jn", "3jo": "3Jn", "3john": "3Jn", jud: "Jud", jude: "Jud", rev: "Rev", re: "Rev", revelation: "Rev", revelations: "Rev",
};

export async function init() {
  if (S.ready) return S.ready;
  S.ready = (async () => {
    const [meta, buf] = await Promise.all([
      fetch("data/meta.json").then((r) => r.json()),
      fetch("data/edges.bin").then((r) => r.arrayBuffer()),
    ]);
    S.meta = meta;
    S.edges = new Uint16Array(buf);
    const n = meta.verses;
    S.bookOf = new Uint8Array(n);
    meta.books.forEach((b, i) => {
      b.index = i;
      b.total = b.verses.reduce((x, y) => x + y, 0);
      b.chapterStart = [];
      let at = b.start;
      b.verses.forEach((len) => { b.chapterStart.push(at); at += len; });
      for (let k = 0; k < b.total; k++) S.bookOf[b.start + k] = i;
    });
    // Angles: each book gets room by the 0.6 power of its length, so short books stay visible.
    const weight = meta.books.map((b) => Math.pow(b.total, 0.6));
    const gaps = meta.books.length * GAP + 2 * TESTAMENT_GAP;
    const unit = (2 * Math.PI - gaps) / weight.reduce((x, y) => x + y, 0);
    let a = TESTAMENT_GAP / 2;
    meta.books.forEach((b, i) => {
      if (i === 39) a += TESTAMENT_GAP;
      b.a0 = a;
      b.span = weight[i] * unit;
      a += b.span + GAP;
    });
    S.angle = new Float32Array(n);
    meta.books.forEach((b) => { for (let k = 0; k < b.total; k++) S.angle[b.start + k] = b.a0 + ((k + 0.5) / b.total) * b.span; });
    S.inCount = new Uint16Array(n);
    S.outCount = new Uint16Array(n);
    const diff = new Int32Array(n + 1);
    for (let i = 0; i < S.edges.length; i += 3) {
      S.outCount[S.edges[i]]++;
      diff[S.edges[i + 1]]++;
      diff[S.edges[i + 2] + 1]--;
    }
    let run = 0;
    for (let i = 0; i < n; i++) { run += diff[i]; S.inCount[i] = Math.min(run, 65535); }
    return S;
  })();
  return S.ready;
}

export const book = (i) => S.meta.books[i];
export const bookByCode = (code) => S.meta.books.find((b) => b.code === code);
export const isOT = (bookIndex) => bookIndex < 39;

export function locate(idx) {
  const b = book(S.bookOf[idx]);
  let c = b.chapterStart.length - 1;
  while (b.chapterStart[c] > idx) c--;
  return { b, book: b.code, c: c + 1, v: idx - b.chapterStart[c] + 1 };
}
export const indexOf = (code, c, v) => { const b = bookByCode(code); return b.chapterStart[c - 1] + v - 1; };

export function label(a, z = a, short = false) {
  const x = locate(a), y = locate(z);
  const name = short ? x.b.code : x.b.name;
  if (a === z) return `${name} ${x.c}:${x.v}`;
  if (x.book !== y.book) return `${name} ${x.c}:${x.v} – ${short ? y.b.code : y.b.name} ${y.c}:${y.v}`;
  return x.c === y.c ? `${name} ${x.c}:${x.v}–${y.v}` : `${name} ${x.c}:${x.v}–${y.c}:${y.v}`;
}
export const chapterHash = (code, c) => `#/c/${code}.${c}`;
export const hashOf = (idx) => { const p = locate(idx); return `#/v/${p.book}.${p.c}.${p.v}`; };

export function parseHash(h) {
  const m = /^#\/v\/([0-9A-Za-z]+)\.(\d+)\.(\d+)$/.exec(h);
  if (m) {
    const b = bookByCode(m[1]);
    if (b && +m[2] >= 1 && +m[2] <= b.verses.length && +m[3] >= 1 && +m[3] <= b.verses[+m[2] - 1]) return { view: "verse", idx: indexOf(m[1], +m[2], +m[3]) };
  }
  const ch = /^#\/c\/([0-9A-Za-z]+)\.(\d+)$/.exec(h);
  if (ch) {
    const b = bookByCode(ch[1]);
    if (b && +ch[2] >= 1 && +ch[2] <= b.verses.length) return { view: "chapter", code: ch[1], c: +ch[2] };
  }
  const bk = /^#\/b\/([0-9A-Za-z]+)$/.exec(h);
  if (bk && bookByCode(bk[1])) return { view: "book", code: bk[1] };
  return { view: "home" };
}

// "Col 1:9", "colossians 1 9", "1co 15.12", "Psalm 23" -> verse index, or null.
export function parseQuery(q) {
  const m = /^\s*((?:[1-3]\s*)?[a-zA-Z][a-zA-Z .]*?)\s*\.?\s*(\d+)?\s*(?:[:.,\s]\s*(\d+))?\s*$/.exec(q);
  if (!m) return null;
  const key = m[1].toLowerCase().replace(/[\s.]/g, "");
  let b = bookByCode(ALIAS[key]);
  if (!b) {
    const names = S.meta.books.filter((x) => x.name.toLowerCase().replace(/\s/g, "").startsWith(key));
    if (key.length >= 3 && names.length) b = names[0];
  }
  if (!b) return null;
  const c = Math.min(Math.max(+m[2] || 1, 1), b.verses.length);
  const v = Math.min(Math.max(+m[3] || 1, 1), b.verses[c - 1]);
  return indexOf(b.code, c, v);
}

export async function kjv(code) {
  return (cache.kjv[code] ||= fetch(`data/kjv/${code}.json`).then((r) => r.json()));
}
export async function tsk(code) {
  return (cache.tsk[code] ||= fetch(`data/tsk/${code}.json`).then((r) => r.json()));
}
export async function verseText(idx) {
  const p = locate(idx);
  return (await kjv(p.book))[p.c - 1][p.v - 1];
}
export async function passage(a, z, limit = 40) {
  const out = [];
  for (let i = a; i <= Math.min(z, a + limit - 1); i++) {
    const p = locate(i);
    out.push({ idx: i, v: p.v, c: p.c, text: (await kjv(p.book))[p.c - 1][p.v - 1] });
  }
  return out;
}
export const entry = async (idx) => {
  const p = locate(idx);
  const data = await tsk(p.book);
  return { ...(data.v[`${p.c}:${p.v}`] || { g: [], n: [] }), outline: data.o[String(p.c)] || [] };
};

// Verses whose entries point at `idx`, in canonical order (scans the edge list once).
export function citedBy(idx) {
  const e = S.edges, out = [];
  for (let i = 0; i < e.length; i += 3) if (e[i + 1] <= idx && idx <= e[i + 2] && e[i] !== idx) out.push([e[i], e[i + 1], e[i + 2]]);
  const seen = new Set();
  return out.filter((x) => (seen.has(x[0]) ? false : seen.add(x[0]))).sort((x, y) => x[0] - y[0]);
}
export const refTotals = (idx) => ({ out: S.outCount[idx], in: S.inCount[idx] });
