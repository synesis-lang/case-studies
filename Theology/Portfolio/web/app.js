/* Abas das três leituras. Sem este arquivo, as três aparecem uma abaixo da outra. */
'use strict';

const abas = [...document.querySelectorAll('[role="tab"]')];

function escolher(aba, foco) {
  abas.forEach((b) => {
    const on = b === aba;
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
    document.getElementById(b.getAttribute('aria-controls')).hidden = !on;
  });
  if (foco) aba.focus();
}

abas.forEach((a, i) => {
  a.addEventListener('click', () => escolher(a));
  a.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d) { e.preventDefault(); escolher(abas[(i + d + abas.length) % abas.length], true); }
  });
});
document.documentElement.classList.add('js');
escolher(abas[0]);

/* ------------------------------------------------------------------------------------------
 * A rede das citações. O desenho parado é o mesmo do SVG: um ponto por citação. O cursor age
 * como um peso sobre uma malha: puxa os pontos e revela as ligações de um banco em grafo.
 * As ligações são ilustrativas (sorteio com semente fixa); não são dados da tese.
 */
(function rede() {
  const svg = document.querySelector('.escala .c .pontos');
  if (!svg || !window.PointerEvent) return;
  const TOTAL = 30157, COLUNAS = 170, PASSO = 2;
  const W = svg.width.baseVal.value, H = svg.height.baseVal.value;
  const RAIO = 92, ALCANCE = 150;                        // alcance do peso e da rede revelada
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cor = getComputedStyle(svg).fill;

  const tela = document.createElement('canvas'), k = Math.min(3, Math.max(1, devicePixelRatio || 1));
  tela.width = Math.round(W * k); tela.height = Math.round(H * k);
  tela.style.width = `${W}px`;
  tela.className = 'pontos malha';
  tela.setAttribute('aria-hidden', 'true');
  const g = tela.getContext('2d');
  const fundo = document.createElement('canvas');
  fundo.width = tela.width; fundo.height = tela.height;
  const f = fundo.getContext('2d');
  f.scale(k, k); f.fillStyle = cor;
  for (let i = 0; i < TOTAL; i++) f.fillRect((i % COLUNAS) * PASSO, Math.floor(i / COLUNAS) * PASSO, 1, 1);

  // nós e ligações: cada nó se liga aos três mais próximos, e alguns também a um distante
  let semente = 4907;
  const sorte = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
  const nos = [];
  for (let t = 0; nos.length < 460 && t < 9000; t++) {
    const n = { x: 3 + sorte() * (W - 6), y: 3 + sorte() * (H - 8) };
    if (nos.every((m) => (m.x - n.x) ** 2 + (m.y - n.y) ** 2 > 90)) { n.r = 0.8 + sorte() ** 4 * 2.4; nos.push(n); }
  }
  const vistas = new Set(), ligas = [];
  const ligar = (a, b, longe) => {
    const id = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (a !== b && !vistas.has(id)) { vistas.add(id); ligas.push({ a: nos[a], b: nos[b], longe }); }
  };
  nos.forEach((n, i) => {
    const perto = nos.map((m, j) => [(m.x - n.x) ** 2 + (m.y - n.y) ** 2, j]).sort((p, q) => p[0] - q[0]);
    for (let j = 1; j <= 3; j++) ligar(i, perto[j][1], false);
    if (n.r > 1.1 || sorte() < 0.22) ligar(i, perto[18 + Math.floor(sorte() * 90)][1], true);
  });

  const peso = { x: W / 2, y: H / 2, vx: 0, vy: 0, f: 0, vf: 0 }, alvo = { x: W / 2, y: H / 2, f: 0 };
  const cai = (d, r) => (d < r ? (1 - d / r) ** 2 : 0);
  const puxa = (x, y, r, a) => {                          // gravidade: mais forte perto do peso, sem dobrar a malha
    const dx = peso.x - x, dy = peso.y - y, q = cai(Math.hypot(dx, dy), r) * a * peso.f;
    return [x + dx * q, y + dy * q];
  };

  function desenhar() {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, tela.width, tela.height);
    g.drawImage(fundo, 0, 0);
    if (peso.f < 0.004 && !alvo.f) return;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.save();
    g.beginPath(); g.arc(peso.x, peso.y, RAIO, 0, 7); g.clip();
    g.clearRect(0, 0, W, H);
    const FAIXAS = 9, faixas = Array.from({ length: FAIXAS }, () => new Path2D());   // o ponto escurece aos poucos, sem borda
    const c0 = Math.max(0, Math.floor((peso.x - RAIO) / PASSO)), c1 = Math.min(COLUNAS - 1, Math.ceil((peso.x + RAIO) / PASSO));
    const l0 = Math.max(0, Math.floor((peso.y - RAIO) / PASSO)), l1 = Math.ceil((peso.y + RAIO) / PASSO);
    for (let l = l0; l <= l1; l++) {
      for (let c = c0; c <= c1 && l * COLUNAS + c < TOTAL; c++) {
        const [x, y] = puxa(c * PASSO, l * PASSO, RAIO, 0.62);
        const d = Math.hypot(c * PASSO - peso.x, l * PASSO - peso.y) / RAIO;
        if (d < 1.03) faixas[Math.min(FAIXAS - 1, Math.floor(d * FAIXAS))].rect(x, y, 1, 1);
      }
    }
    g.fillStyle = cor;
    faixas.forEach((p, i) => { g.globalAlpha = 1 - 0.62 * Math.min(1, Math.max(0, peso.f)) * (1 - (i + 0.5) / FAIXAS) ** 0.8; g.fill(p); });
    g.restore();

    g.lineCap = 'round';
    const acesas = [];
    for (const e of ligas) {
      const d = Math.min(Math.hypot(e.a.x - peso.x, e.a.y - peso.y), Math.hypot(e.b.x - peso.x, e.b.y - peso.y));
      const luz = cai(d, ALCANCE) * Math.min(1, Math.max(0, peso.f));
      if (luz > 0.012) acesas.push([e, luz, puxa(e.a.x, e.a.y, ALCANCE, 0.42), puxa(e.b.x, e.b.y, ALCANCE, 0.42)]);
    }
    const traco = (a, b, longe) => {                      // as ligações longas cedem na direção do peso
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, q = longe ? 0.3 * peso.f : 0;
      g.beginPath(); g.moveTo(a[0], a[1]);
      g.quadraticCurveTo(mx + (peso.x - mx) * q, my + (peso.y - my) * q, b[0], b[1]);
      g.stroke();
    };
    g.strokeStyle = '#0b0b0b'; g.lineWidth = 3.2;         // a sombra separa a rede da trama de pontos
    for (const [e, luz, a, b] of acesas) { g.globalAlpha = Math.min(0.75, luz * 1.3); traco([a[0] + 0.8, a[1] + 1.2], [b[0] + 0.8, b[1] + 1.2], e.longe); }
    g.lineWidth = 0.9;
    for (const [e, luz, a, b] of acesas) { g.strokeStyle = e.longe ? '#ff8473' : '#f6f5f1'; g.globalAlpha = Math.min(1, luz * (e.longe ? 1.1 : 1.5) + 0.05); traco(a, b, e.longe); }
    const feitos = new Map();
    for (const [e, luz, a, b] of acesas) {
      for (const [n, p] of [[e.a, a], [e.b, b]]) if ((feitos.get(n)?.[0] || 0) < luz) feitos.set(n, [luz, p]);
    }
    g.fillStyle = '#fff';
    for (const [n, [luz, p]] of feitos) { g.globalAlpha = Math.min(1, luz * 2 + 0.1); g.beginPath(); g.arc(p[0], p[1], n.r * (0.8 + 0.7 * luz), 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }

  let rodando = 0;
  function quadro() {
    const mola = (p, v, para, rigidez, atrito) => { v = (v + (para - p) * rigidez) * atrito; return [p + v, v]; };
    if (calmo) Object.assign(peso, { x: alvo.x, y: alvo.y, f: alvo.f });
    else {
      [peso.x, peso.vx] = mola(peso.x, peso.vx, alvo.x, 0.14, 0.7);
      [peso.y, peso.vy] = mola(peso.y, peso.vy, alvo.y, 0.14, 0.7);
      [peso.f, peso.vf] = mola(peso.f, peso.vf, alvo.f, 0.07, 0.8);   // solta com um leve balanço, como malha tensa
    }
    desenhar();
    const parado = Math.abs(peso.f - alvo.f) + Math.abs(peso.vf) < 0.003 && Math.hypot(peso.x - alvo.x, peso.y - alvo.y) < 0.2;
    rodando = parado ? 0 : requestAnimationFrame(quadro);
    if (parado && !alvo.f) { peso.f = 0; desenhar(); }
  }
  const acordar = () => { if (!rodando) rodando = requestAnimationFrame(quadro); };

  let tocado = false;
  const mover = (e) => {
    const r = tela.getBoundingClientRect(), x = ((e.clientX - r.left) * W) / r.width, y = ((e.clientY - r.top) * H) / r.height;
    if (!alvo.f && peso.f < 0.05) Object.assign(peso, { x, y, vx: 0, vy: 0 });
    Object.assign(alvo, { x, y, f: 1 });
    tocado = true;
    acordar();
  };
  const soltar = () => { alvo.f = 0; acordar(); };
  tela.addEventListener('pointerenter', mover);
  tela.addEventListener('pointermove', mover);
  tela.addEventListener('pointerdown', mover);
  tela.addEventListener('pointerleave', soltar);
  tela.addEventListener('pointercancel', soltar);
  svg.replaceWith(tela);
  desenhar();

  // uma passagem breve quando o quadro aparece, para mostrar que ele responde
  if (!calmo && window.IntersectionObserver) {
    new IntersectionObserver(([v], ob) => {
      if (!v.isIntersecting) return;
      ob.disconnect();
      const t0 = performance.now();
      const passeio = (t) => {
        const u = (t - t0) / 2600;
        if (tocado) return;
        if (u >= 1) { soltar(); return; }
        Object.assign(alvo, { x: W * (0.2 + 0.6 * u), y: H * (0.62 - 0.3 * Math.sin(u * Math.PI)), f: 1 });
        acordar();
        requestAnimationFrame(passeio);
      };
      Object.assign(peso, { x: W * 0.2, y: H * 0.62 });
      requestAnimationFrame(passeio);
    }, { threshold: 0.6 }).observe(tela);
  }
})();
