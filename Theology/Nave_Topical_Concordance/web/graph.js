/* Illustrated graph: composes only the nodes of a scene, grouped and legible, and routes every
 * edge around the nodes it does not belong to. An edge drawn across a third theme would give that
 * theme a relation nobody stated, so crossing is never accepted.
 *
 * Graph.draw(el, { nodes, edges, centres, groups, onTap, onOpen })
 *   nodes   [{ id, label, icon, group, size }]
 *   edges   [{ from, to, kind: 'see' | 'both' | 'shared', label }]
 *   centres ids of the themes in focus, drawn in the middle row
 *   groups  [{ id, title }] in page order; the first half stands above the centre
 */
'use strict';

const Graph = (() => {
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const narrow = () => matchMedia('(max-width: 860px)').matches;
  const CELL = 136, ROW = 134;

  /* ---------------------------------------------------------------- routing */

  const inflate = (r, m) => ({ x1: r.x1 - m, y1: r.y1 - m, x2: r.x2 + m, y2: r.y2 + m });
  const overlap = (a, b) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;

  function boxes(cy) {
    return cy.nodes().map((n) => {
      const b = n.boundingBox({ includeLabels: true, includeOverlays: false, includeEdges: false });
      return { id: n.id(), title: !!n.data('region'), x1: b.x1, y1: b.y1, x2: b.x2, y2: b.y2 };
    });
  }

  function makeGrid(bs, g) {
    const x0 = Math.min(...bs.map((b) => b.x1)) - 60, y0 = Math.min(...bs.map((b) => b.y1)) - 40;
    const cols = Math.ceil((Math.max(...bs.map((b) => b.x2)) + 60 - x0) / g);
    const rows = Math.ceil((Math.max(...bs.map((b) => b.y2)) + 40 - y0) / g);
    const owner = new Int16Array(cols * rows), title = new Uint8Array(cols * rows), used = new Uint8Array(cols * rows), printed = new Uint8Array(cols * rows);
    bs.forEach((b, i) => {
      const r = b.title ? b : inflate(b, 3);
      for (let y = Math.max(0, Math.floor((r.y1 - y0) / g)); y <= Math.min(rows - 1, Math.floor((r.y2 - y0) / g)); y++) {
        for (let x = Math.max(0, Math.floor((r.x1 - x0) / g)); x <= Math.min(cols - 1, Math.floor((r.x2 - x0) / g)); x++) {
          owner[y * cols + x] = i + 1; if (b.title) title[y * cols + x] = 1;
        }
      }
    });
    const cell = (p) => Math.min(rows - 1, Math.max(0, Math.floor((p.y - y0) / g))) * cols
      + Math.min(cols - 1, Math.max(0, Math.floor((p.x - x0) / g)));
    const point = (k) => ({ x: x0 + ((k % cols) + 0.5) * g, y: y0 + (Math.floor(k / cols) + 0.5) * g });
    return { g, cols, rows, owner, title, used, printed, cell, point };
  }

  function clear(a, b, gr, own) {
    const steps = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (gr.g / 2)));
    for (let i = 0; i <= steps; i++) {
      const o = gr.owner[gr.cell({ x: a.x + ((b.x - a.x) * i) / steps, y: a.y + ((b.y - a.y) * i) / steps })];
      if (o && !own.has(o)) return false;
    }
    return true;
  }

  /* A link of ours may cross a printed one, never run along it: the two would read as one. */
  function apart(a, b, gr, near) {
    const steps = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3));
    for (let i = 0, run = 0; i <= steps; i++) {
      const p = { x: a.x + ((b.x - a.x) * i) / steps, y: a.y + ((b.y - a.y) * i) / steps };
      run = gr.printed[gr.cell(p)] && !near(p) ? run + 1 : 0;
      if (run > 12) return false;
    }
    return true;
  }

  function search(gr, start, goal, own, ours) {      // A* on the grid
    const { cols, rows, owner, title, used, printed } = gr;
    const n = cols * rows, cost = new Float32Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), done = new Uint8Array(n);
    const gx = goal % cols, gy = Math.floor(goal / cols);
    const h = (k) => 1.25 * Math.hypot((k % cols) - gx, Math.floor(k / cols) - gy);
    const heap = [[h(start), start]];
    const push = (f, k) => {
      heap.push([f, k]);
      let i = heap.length - 1;
      while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ;) {
          let m = i; const l = 2 * i + 1, r = l + 1;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i], heap[m]]; i = m;
        }
      }
      return top[1];
    };
    cost[start] = 0;
    const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [-1, 1, 1.414], [1, -1, 1.414], [-1, -1, 1.414]];
    while (heap.length) {
      const k = pop();
      if (k === goal) break;
      if (done[k]) continue;
      done[k] = 1;
      const x = k % cols, y = Math.floor(k / cols), prev = from[k];
      for (const [dx, dy, d] of DIRS) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const v = ny * cols + nx;
        if (done[v] || (owner[v] && !own.has(owner[v]))) continue;
        const turn = prev >= 0 && (x - (prev % cols) !== dx || y - Math.floor(prev / cols) !== dy) ? 0.35 : 0;
        const c = cost[k] + d * (1 + 0.7 * Math.min(used[v], 3) + (title[v] ? 1.5 : 0) + (ours && printed[v] ? 5 : 0)) + turn;
        if (c < cost[v]) { cost[v] = c; from[v] = k; push(c + h(v), v); }
      }
    }
    if (from[goal] < 0) return null;
    const path = [];
    for (let k = goal; k >= 0; k = from[k]) path.push(k);
    return path.reverse();
  }

  function route(cy, g) {
    const bs = boxes(cy);
    if (!bs.length) return;
    const gr = makeGrid(bs, g), index = new Map(bs.map((b, i) => [b.id, i + 1]));
    const length = (e) => Math.hypot(e.target().position().x - e.source().position().x, e.target().position().y - e.source().position().y);
    const drawn = [];
    cy.batch(() => cy.edges().toArray().sort((a, b) => (a.data('kind') === 'shared') - (b.data('kind') === 'shared') || length(a) - length(b)).forEach((e) => {
      const s = { ...e.source().position() }, t = { ...e.target().position() };
      const own = new Set([index.get(e.source().id()), index.get(e.target().id())]);
      const ours = e.data('kind') === 'shared', rim = [...own].map((i) => inflate(bs[i - 1], 34));
      const close = (p) => rim.some((r) => p.x > r.x1 && p.x < r.x2 && p.y > r.y1 && p.y < r.y2);
      const free = (a, b) => clear(a, b, gr, own) && (!ours || apart(a, b, gr, close));
      let pts = [s, t];
      if (!free(s, t)) {
        const path = search(gr, gr.cell(s), gr.cell(t), own, ours);
        if (path) {
          const near = [...own].map((i) => inflate(bs[i - 1], 6));
          const outside = (p) => !near.some((r) => p.x >= r.x1 && p.x <= r.x2 && p.y >= r.y1 && p.y <= r.y2);
          const raw = [s, ...path.slice(1, -1).map(gr.point).filter(outside), t];
          pts = [s];
          for (let i = 0; i < raw.length - 1;) {
            let j = i + 1;
            while (j + 1 < raw.length && free(raw[i], raw[j + 1])) j++;
            pts.push(raw[j]); i = j;
          }
        }
      }
      // The line stops at the edge of the figure and its name, so the arrow head stays in sight.
      const ends = (from, to, i) => {
        const r = inflate(bs[i - 1], 3), dx = to.x - from.x, dy = to.y - from.y;
        const f = Math.min(dx ? (dx > 0 ? r.x2 - from.x : r.x1 - from.x) / dx : Infinity, dy ? (dy > 0 ? r.y2 - from.y : r.y1 - from.y) / dy : Infinity, pts.length > 2 ? 0.95 : 0.48);
        return `${(dx * f).toFixed(2)}px ${(dy * f).toFixed(2)}px`;
      };
      const apply = () => {
        const mid = pts.slice(1, -1);
        e.style({ 'source-endpoint': ends(s, pts[1], index.get(e.source().id())), 'target-endpoint': ends(t, pts[pts.length - 2], index.get(e.target().id())) });
        if (!mid.length) { e.style({ 'curve-style': 'straight' }); return; }
        const dx = t.x - s.x, dy = t.y - s.y, l = Math.hypot(dx, dy) || 1;
        e.style({ 'curve-style': 'segments', 'edge-distances': 'node-position',
          'segment-weights': mid.map((p) => ((p.x - s.x) * dx + (p.y - s.y) * dy) / (l * l)),
          'segment-distances': mid.map((p) => ((p.x - s.x) * -dy + (p.y - s.y) * dx) / l) });
      };
      const ok = (q) => Number.isFinite(q.x) && Number.isFinite(q.y);
      apply();
      while (pts.length > 2 && !(ok(e.sourceEndpoint()) && ok(e.targetEndpoint()))) {
        pts.splice(ok(e.targetEndpoint()) ? 1 : pts.length - 2, 1);
        apply();
      }
      pts.slice(1).forEach((b, i) => {
        const a = pts[i], steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / gr.g) || 1;
        for (let k = 0; k <= steps; k++) gr.used[gr.cell({ x: a.x + ((b.x - a.x) * k) / steps, y: a.y + ((b.y - a.y) * k) / steps })]++;
        if (ours) return;
        for (let k = 0; k <= steps * 2; k++) {
          const c = gr.cell({ x: a.x + ((b.x - a.x) * k) / (steps * 2), y: a.y + ((b.y - a.y) * k) / (steps * 2) });
          [0, 1, -1, gr.cols, -gr.cols].forEach((d) => { if (c + d >= 0 && c + d < gr.printed.length) gr.printed[c + d] = 1; });
        }
      });
      drawn.push({ e, pts });
    }));
    label(drawn, bs);
  }

  /* Edge labels sit on a free stretch of their own path; one that does not fit is left to the panel. */
  function label(drawn, bs) {
    const m = document.createElement('canvas').getContext('2d');
    m.font = '12px "Public Sans", sans-serif';
    const placed = [], x1 = Math.min(...bs.map((b) => b.x1)) - 30, x2 = Math.max(...bs.map((b) => b.x2)) + 30;
    const onLine = (r, pts) => pts.slice(1).some((b, i) => {
      const a = pts[i], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3) || 1;
      for (let k = 0; k <= n; k++) {
        const x = a.x + ((b.x - a.x) * k) / n, y = a.y + ((b.y - a.y) * k) / n;
        if (x > r.x1 && x < r.x2 && y > r.y1 && y < r.y2) return true;
      }
      return false;
    });
    drawn.forEach(({ e, pts }) => {
      if (!e.data('label')) return;
      const w = m.measureText(e.data('label')).width + 8, h = 16;
      const legs = pts.slice(1).map((b, i) => ({ a: pts[i], b, l: Math.hypot(b.x - pts[i].x, b.y - pts[i].y) }));
      const total = legs.reduce((s, x) => s + x.l, 0);
      const at = (f) => {
        let rest = total * f;
        for (const g of legs) {
          if (rest <= g.l) return { x: g.a.x + ((g.b.x - g.a.x) * rest) / g.l, y: g.a.y + ((g.b.y - g.a.y) * rest) / g.l };
          rest -= g.l;
        }
        return pts[pts.length - 1];
      };
      for (const off of [0, 10, -10, 20, -20]) {
        for (const f of [0.5, 0.4, 0.6, 0.32, 0.68, 0.25, 0.75]) {
          const p = at(f), c = { x: p.x + off * 2, y: p.y + off };
          const r = { x1: c.x - w / 2, x2: c.x + w / 2, y1: c.y - h / 2, y2: c.y + h / 2 };
          if (r.x1 < x1 || r.x2 > x2 || bs.some((b) => overlap(r, b)) || placed.some((q) => overlap(r, q)) || drawn.some((o) => o.e !== e && onLine(r, o.pts))) continue;
          placed.push(r);
          const mid = e.midpoint();
          e.addClass('labelled');
          e.style({ 'text-margin-x': c.x - mid.x, 'text-margin-y': c.y - mid.y });
          return;
        }
      }
    });
  }

  /* ---------------------------------------------------------------- composing */

  function compose(nodes, centres, groups, width, scale) {
    const usable = (width - 24) / scale, pos = {};
    const m = document.createElement('canvas').getContext('2d');
    m.font = '500 17px "Old Standard TT", Georgia, serif';
    const middle = centres.filter((c) => nodes.some((n) => n.id === c));
    const blocks = groups.map((g) => {
      const list = nodes.filter((n) => n.group === g.id && !middle.includes(n.id)).sort((a, b) => b.size - a.size || a.label.localeCompare(b.label));
      if (!list.length) return null;
      let cols = Math.min(list.length, Math.max(1, Math.floor(usable / CELL)));
      if (cols > 2 && list.length % cols === 1) cols -= 1;
      return { id: g.id, list, cols, w: Math.max(cols * CELL, m.measureText(g.title).width + 24), h: 62 + Math.ceil(list.length / cols) * ROW };
    }).filter(Boolean);
    const total = blocks.reduce((s, b) => s + b.list.length, 0);
    let half = 0, cut = 0;
    while (cut < blocks.length && half + blocks[cut].list.length / 2 < total / 2) half += blocks[cut++].list.length;
    let y = 0;
    const rows = (list) => {
      let line = [], sum = 0;
      const flush = () => {
        if (!line.length) return;
        let x = -(sum - 28) / 2;
        line.forEach((b) => {
          const mid = x + b.w / 2;
          pos[`rg-${b.id}`] = { x: mid, y: y + 12 };
          b.list.forEach((n, i) => {
            const r = Math.floor(i / b.cols), c = i % b.cols, inRow = Math.min(b.cols, b.list.length - r * b.cols);
            pos[n.id] = { x: mid + (c - (inRow - 1) / 2) * CELL, y: y + 82 + r * ROW };
          });
          x += b.w + 28;
        });
        y += Math.max(...line.map((b) => b.h)) + 18;
        line = []; sum = 0;
      };
      list.forEach((b) => { if (line.length && sum + b.w > usable) flush(); line.push(b); sum += b.w + 28; });
      flush();
    };
    rows(blocks.slice(0, cut));
    const cols = Math.min(middle.length, Math.max(1, Math.floor(usable / 170)));
    const step = Math.min(240, usable / cols);
    y += y ? 44 : 0;
    middle.forEach((id, i) => {
      const r = Math.floor(i / cols), c = i % cols, inRow = Math.min(cols, middle.length - r * cols);
      pos[id] = { x: (c - (inRow - 1) / 2) * step, y: y + 46 + r * 186 };
    });
    y += Math.ceil(middle.length / cols) * 186 + (cut < blocks.length ? 40 : 0);
    rows(blocks.slice(cut));
    return { pos, height: y, below: cut < blocks.length, shown: blocks.map((b) => b.id) };
  }

  function draw(el, spec) {
    if (!el) return null;
    el._cy?.destroy();
    el.innerHTML = '';
    if (typeof cytoscape === 'undefined') { el.innerHTML = '<p class="empty">The graph library did not load.</p>'; return null; }
    const ink = css('--ink'), paper = css('--paper'), cover = css('--cover');
    const scale = narrow() ? Math.min(0.92, (el.clientWidth - 16) / 315) : 1;
    const c = compose(spec.nodes, spec.centres, spec.groups, el.clientWidth, scale);
    const titles = new Map(spec.groups.map((g) => [g.id, g.title]));
    const m = document.createElement('canvas').getContext('2d');
    m.font = '500 17px "Old Standard TT", Georgia, serif';
    const dots = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="2"><path d="M1 1H400" stroke="${css('--ours-line')}" stroke-width="1.600" stroke-dasharray="1.600 2.400"/></svg>`)}`;
    const elements = spec.nodes.map((n) => ({ data: { ...n, label: n.label.length > 14 ? n.label.replace(/-(?=\S{5,})/g, '-\n') : n.label, region: 0, centre: spec.centres.includes(n.id) ? 1 : 0, image: `icons/${n.icon}.svg`,
      box: spec.centres.includes(n.id) ? 92 : 54 + Math.min(12, Math.sqrt(n.size)) }, position: c.pos[n.id] }))
      .concat(c.shown.map((id) => ({ data: { id: `rg-${id}`, label: titles.get(id), region: 1, w: Math.ceil(m.measureText(titles.get(id)).width), dots }, position: c.pos[`rg-${id}`], selectable: false })))
      .concat(spec.edges.map((e, i) => ({ data: { id: `e${i}`, source: e.from, target: e.to, kind: e.kind, label: e.label || '', i } })));
    const height = Math.ceil((c.height - (c.below ? 34 : 60)) * scale + 48);
    el.style.height = `${height}px`;
    const cy = cytoscape({
      container: el, elements, layout: { name: 'preset', fit: false }, minZoom: 0.1, maxZoom: 2,
      pixelRatio: Math.max(1.5, window.devicePixelRatio), userZoomingEnabled: false, userPanningEnabled: false, boxSelectionEnabled: false, autoungrabify: true,
      style: [
        { selector: 'node[region = 0]', style: { width: 'data(box)', height: 'data(box)', shape: 'ellipse', 'background-opacity': 0,
          'border-width': 0, 'background-image': 'data(image)', 'background-fit': 'none', 'background-clip': 'none',
          'background-width': '100%', 'background-height': '100%', label: 'data(label)', 'text-wrap': 'wrap', 'text-max-width': 122,
          'font-family': '"Public Sans", sans-serif', 'font-size': 14, 'font-weight': 500, color: ink, 'text-valign': 'bottom', 'text-margin-y': 7, 'line-height': 1.14,
          'text-background-color': paper, 'text-background-opacity': 0.9, 'text-background-padding': 1 } },
        { selector: 'node[centre = 1]', style: { 'font-family': '"Old Standard TT", Georgia, serif',
          'font-size': 18, 'font-weight': 700, color: cover, 'text-max-width': 158, 'text-margin-y': 10 } },
        { selector: 'node[region = 1]', style: { width: 'data(w)', height: 27, shape: 'rectangle', 'background-opacity': 0, 'border-width': 0, label: 'data(label)',
          'background-image': 'data(dots)', 'background-fit': 'none', 'background-width': 400, 'background-height': 2, 'background-position-x': 0, 'background-position-y': '100%', 'background-clip': 'node',
          'font-family': '"Old Standard TT", Georgia, serif', 'font-size': 17, 'font-weight': 700, color: css('--ours'), 'text-valign': 'center',
          'text-halign': 'center', 'text-background-color': paper, 'text-background-opacity': 0.92, 'text-background-padding': 1, events: 'no' } },
        { selector: 'edge', style: { width: 1.5, 'line-opacity': 0.72, 'line-color': cover, 'target-arrow-color': cover, 'source-arrow-color': cover, 'target-arrow-shape': 'triangle',
          'arrow-scale': 1, 'curve-style': 'straight', 'segment-radii': 8, 'radius-type': 'arc-radius', 'font-family': '"Public Sans", sans-serif',
          'font-size': 12, color: css('--ink-2'), 'text-background-color': paper, 'text-background-opacity': 0.92, 'text-background-padding': 2 } },
        { selector: 'edge[kind = "both"]', style: { width: 2.6, 'source-arrow-shape': 'triangle' } },
        { selector: 'edge[kind = "shared"]', style: { width: 1.8, 'line-style': 'dashed', 'line-color': css('--ours'), color: css('--ours'), 'target-arrow-shape': 'none' } },
        { selector: 'edge.labelled', style: { label: 'data(label)' } },
        { selector: '.faded', style: { opacity: 0.14 } },
        { selector: 'edge.near', style: { 'line-opacity': 1, 'z-index': 2 } },
        { selector: 'node.picked', style: { 'text-background-color': cover, 'text-background-opacity': 1, 'text-background-padding': 3, color: paper } },
        { selector: 'node.near', style: { color: cover, 'font-weight': 700 } },
      ],
    });
    cy.zoom(scale);
    cy.pan({ x: el.clientWidth / 2, y: 24 });
    route(cy, 6);
    const show = (n) => {
      cy.elements().removeClass('faded near picked');
      if (!n) return;
      const near = n.closedNeighborhood();
      cy.elements().not(near).not('[region = 1]').addClass('faded');
      n.addClass('picked');
      near.edges().addClass('near');
      near.nodes().not(n).addClass('near');
    };
    let fixed = null;
    cy.on('mouseover', 'node[region = 0]', (e) => { show(e.target); el.style.cursor = 'pointer'; });
    cy.on('mouseout', 'node[region = 0]', () => { show(fixed); el.style.cursor = ''; });
    cy.on('tap', 'node[region = 0]', (e) => { fixed = fixed?.same(e.target) ? null : e.target; show(fixed); spec.onTap?.(e.target.id()); });
    cy.on('tap', (e) => { if (e.target === cy) { fixed = null; show(null); } });
    if (!el._touch) {                // a finger over the graph scrolls the page
      el._touch = true;
      el.addEventListener('touchmove', (e) => e.stopPropagation(), { capture: true, passive: true });
    }
    el._cy = cy;
    el._spec = spec;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 350, easing: 'cubic-bezier(.16,1,.3,1)' });
    return cy;
  }

  let width = innerWidth, timer = null;
  addEventListener('resize', () => {
    if (innerWidth === width) return;
    width = innerWidth;
    clearTimeout(timer);
    timer = setTimeout(() => document.querySelectorAll('.graph').forEach((el) => { if (el.offsetParent && el._spec) draw(el, el._spec); }), 200);
  });

  return { draw };
})();
