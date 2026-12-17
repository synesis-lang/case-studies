/* Painel synesis_nt — a família σύνεσις no Novo Testamento.
 *
 * Os dados vêm de dados.json, gerado por ferramentas/exportar_dashboard.py a partir
 * do JSON do compilador Synesis. Perguntas, proposições, configurações e
 * transversalidade já vêm calculadas; este arquivo só desenha e navega.
 * Rotas: #/<tela>/<argumento>.
 */
'use strict';

const POLARIDADES = ['afirmada', 'negada', 'interrogada', 'ordenada'];
const TRACO = { negada: 'dashed', ordenada: 'dotted' };
let D = null;
const ix = { item: new Map(), hop: new Map(), recorte: new Map(), hopsLema: new Map(), ocorrencias: [] };

/* Seções do perfil: relação e lado em que está o lema em foco. */
const SECOES = [
  ['CONCEDE', 'para', 'Quem o concede'], ['REMOVE', 'para', 'Quem o remove ou oculta'],
  ['EXERCE', 'para', 'Quem o exerce'], ['APREENDE', 'de', 'O que apreende'],
  ['RESIDE_EM', 'de', 'Onde reside'], ['QUALIFICA', 'para', 'Como é qualificado'],
  ['ASSOCIA_SE_A', '*', 'A que se associa'], ['OPOE_SE_A', '*', 'A que se opõe'],
  ['PROCEDE_DE', 'de', 'De onde procede'], ['PROCEDE_DE', 'para', 'O que procede dele'],
  ['RESULTA_EM', 'de', 'O que produz'], ['RESULTA_EM', 'para', 'De onde resulta'],
  ['IMPEDIDO_POR', 'de', 'O que o impede'], ['IMPEDIDO_POR', 'para', 'O que ele impede'],
  ['MEIO_DE', 'de', 'De que é meio'], ['MEIO_DE', 'para', 'O que lhe serve de meio'],
  ['CONCEDE', 'de', 'O que concede'], ['REMOVE', 'de', 'O que remove'],
  ['EXERCE', 'de', 'O que exerce'], ['APREENDE', 'para', 'Quem o apreende'],
  ['RESIDE_EM', 'para', 'O que reside nele'], ['QUALIFICA', 'de', 'O que qualifica'],
];

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const plural = (n, s, p) => `${n} ${n === 1 ? s : (p || s + 's')}`;
const cmpOrdem = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || (a[3] || 0) - (b[3] || 0);
const isFam = (n) => D.familia.includes(n);
const relRotulo = (r) => D.template.relacoes[r]?.rotulo || r.toLowerCase();
const relDef = (r) => D.template.relacoes[r]?.definicao || '';
const polDef = (p) => D.template.polaridades[p] || '';
const glosaCurta = (n) => (D.lemas[n]?.glosa || n).split(',')[0].trim();
const unicos = (a) => [...new Set(a)];

/* ------------------------------------------------------------ índices */

function indexar() {
  D.itens.forEach((i) => ix.item.set(i.id, i));
  D.recortes.forEach((r) => ix.recorte.set(r.id, r));
  D.hops.forEach((h) => {
    ix.hop.set(h.id, h);
    for (const n of [h.de, h.para]) {
      if (!ix.hopsLema.has(n)) ix.hopsLema.set(n, []);
      ix.hopsLema.get(n).push(h);
    }
  });
  const vistos = new Set();
  D.itens.forEach((i) => {
    const k = `${i.recorte}|${i.ref}|${i.forma_gr}`;
    if (!vistos.has(k)) { vistos.add(k); ix.ocorrencias.push(i); }
  });
}

const itensDeHops = (ids) => unicos(ids.flatMap((id) => ix.hop.get(id).itens)).map((id) => ix.item.get(id))
  .sort((a, b) => cmpOrdem(a.ordem, b.ordem));
const refsDeHops = (hs) => unicos(hs.slice().sort((a, b) => cmpOrdem(ordemRef(a.ref), ordemRef(b.ref))).map((h) => h.ref));
function ordemRef(ref) {
  const [livro, cv] = [ref.slice(0, ref.lastIndexOf(' ')), ref.slice(ref.lastIndexOf(' ') + 1)];
  const [c, v] = cv.split('.').map(Number);
  return [D.livros.findIndex((l) => l.id === livro), c, v, 0];
}

/* Em que lado da relação está o lema da família (relações de primeira ordem). */
function ladoFamilia(h) {
  const a = isFam(h.de), b = isFam(h.para);
  if (a && b) return h.lema === h.de ? 'de' : 'para';
  return a ? 'de' : 'para';
}

/* ------------------------------------------------------------ peças */

function lemaLink(n, opts = {}) {
  const l = D.lemas[n];
  if (!l) return esc(n);
  const dica = `${n}${l.codigo ? ' · ' + l.codigo : ''}${l.glosa ? ' — ' + l.glosa : ''}`;
  return `<a class="lema-ref${l.familia ? ' fam' : ''}" href="#/lemas/${encodeURIComponent(n)}" data-dica="${esc(dica)}">`
    + `<span class="grego" lang="grc">${esc(l.lema_gr || n)}</span>`
    + (opts.semGlosa ? '' : ` <span class="t">${esc(glosaCurta(n))}</span>`) + '</a>';
}

const selo = (p, texto) => `<span class="selo ${esc(p)}" data-dica="${esc(polDef(p))}">${esc(texto || p)}</span>`;
const linkPassagem = (it) => `<a href="#/passagens/${encodeURIComponent(it.recorte)}">${esc(it.ref)}</a>`;
const marcaImpl = '<span class="marca-impl" tabindex="0" data-dica="Um dos termos não está escrito no trecho: vem do sujeito oculto, do agente do passivo divino ou do referente de um pronome.">termo implícito</span>';

function cadeiaHtml(cadeia) {
  const partes = [lemaLink(cadeia[0][0])];
  cadeia.forEach(([, rel, para]) => {
    partes.push(`<span class="rel" tabindex="0" data-dica="${esc(relDef(rel))}">${esc(relRotulo(rel))}</span>`, lemaLink(para));
  });
  return `<div class="cadeia">${partes.join('')}</div>`;
}

function urlContestar(it) {
  const cadeia = [it.cadeia[0][0], ...it.cadeia.flatMap(([, r, p]) => [r, p])].join(' -> ');
  const corpo = `Relação: ${it.id}\nPassagem: ${it.ref} (${it.forma_gr})\nCadeia: ${cadeia}\nEvidência anotada: ${it.evidencia}\n\nO que está errado e por quê (com o grego):\n`;
  return `${D.contestar_url}?title=${encodeURIComponent(`synesis_nt: contestação de ${it.ref} — ${cadeia}`)}&body=${encodeURIComponent(corpo)}`;
}

/** Uma glosa de margem: a relação, a evidência, o histórico e a contestação. */
function entrada(it) {
  const hist = it.historico?.length
    ? `<p class="historico">Corrigida: ${it.historico.map((h) => `${esc(h.rodada)} (${esc(h.motivo)})`).join('; ')}.</p>` : '';
  return `<div class="glosa-entrada" data-item="${esc(it.id)}">
      <div class="glosa-ref">${linkPassagem(it)} ${selo(it.polaridade)} <span lang="grc" class="rubrica">${esc(it.forma_gr)}</span>
        <span class="meta">“${esc(it.termo)}”</span> ${it.implicito ? marcaImpl : ''}</div>
      ${cadeiaHtml(it.cadeia)}
      <details><summary>Evidência gramatical</summary>
        <div>${esc(it.evidencia)}</div>
        ${it.nota ? `<div class="nota">${esc(it.nota)}</div>` : ''}
      </details>
      ${hist}
      <a class="contestar" href="${esc(urlContestar(it))}" target="_blank" rel="noopener">Contestar esta relação</a>
    </div>`;
}

/** Glosas: cada trecho (português e grego lado a lado) aparece uma vez, com as suas relações na margem.
 *  semTexto: só as glosas, para a página da passagem, onde o texto inteiro já está no centro. */
function glosas(itens, opts = {}) {
  if (!itens.length) return '<p class="vazio">Nenhuma relação.</p>';
  if (opts.semTexto) return `<div class="glosas-margem">${itens.map(entrada).join('')}</div>`;
  const grupos = new Map();
  itens.forEach((it) => {
    const k = `${it.recorte}|${it.trecho_leitura}|${it.trecho_gr}`;
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(it);
  });
  return [...grupos.values()].map((g) => `<article class="glosa">
    <div class="glosa-texto">
      <p lang="pt">${esc(g[0].trecho_leitura)}</p>
      <p lang="grc">${marcarForma(g[0].trecho_gr, unicos(g.map((i) => i.forma_gr)))}</p>
    </div>
    <div class="glosa-margem">${g.map(entrada).join('')}</div>
  </article>`).join('');
}

/** Grego com as formas da família rubricadas (palavra a palavra, sem a pontuação). */
function marcarForma(texto, formas) {
  const alvo = new Set(formas.map((f) => f.normalize('NFC')));
  return String(texto || '').split(/(\s+)/).map((p) => {
    const nucleo = p.normalize('NFC').replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
    return alvo.has(nucleo) ? `<mark class="ocorrencia">${esc(p)}</mark>` : esc(p);
  }).join('');
}

/** Texto com os segmentos do trecho marcados (o trecho usa [...] entre segmentos). */
function marcarTrecho(texto, trecho, formas = []) {
  const segs = String(trecho || '').split('[...]').map((s) => s.trim().replace(/[.;,]+$/, '')).filter((s) => s.length > 2);
  const faixas = [];
  let desde = 0;
  for (const s of segs) {
    const p = texto.indexOf(s, desde);
    if (p >= 0) { faixas.push([p, p + s.length]); desde = p + s.length; }
  }
  if (!faixas.length) return formas.length ? marcarForma(texto, formas) : esc(texto);
  let html = '', pos = 0;
  for (const [a, b] of faixas) {
    html += (formas.length ? marcarForma(texto.slice(pos, a), formas) : esc(texto.slice(pos, a)))
      + `<mark class="trecho">${formas.length ? marcarForma(texto.slice(a, b), formas) : esc(texto.slice(a, b))}</mark>`;
    pos = b;
  }
  return html + (formas.length ? marcarForma(texto.slice(pos), formas) : esc(texto.slice(pos)));
}

/* ------------------------------------------------------------ dicas */

function ligarDicas() {
  const dica = $('#dica');
  const mostrar = (alvo, x, y) => {
    dica.textContent = alvo.getAttribute('data-dica');
    dica.hidden = false;
    const w = dica.offsetWidth, h = dica.offsetHeight;
    dica.style.left = `${Math.max(8, Math.min(x + 14, innerWidth - w - 8))}px`;
    dica.style.top = `${y + 18 + h > innerHeight ? y - h - 10 : y + 18}px`;
  };
  document.addEventListener('mouseover', (e) => {
    const alvo = e.target.closest('[data-dica]');
    if (alvo && alvo.getAttribute('data-dica')) mostrar(alvo, e.clientX, e.clientY); else dica.hidden = true;
  });
  document.addEventListener('focusin', (e) => {
    const alvo = e.target.closest('[data-dica]');
    if (alvo && alvo.getAttribute('data-dica')) { const r = alvo.getBoundingClientRect(); mostrar(alvo, r.left, r.bottom - 10); }
  });
  document.addEventListener('focusout', () => { dica.hidden = true; });
  document.addEventListener('scroll', () => { dica.hidden = true; }, { passive: true, capture: true });
}

/* ------------------------------------------------------------ barras */

function barras(linhas, opts = {}) {
  const max = Math.max(...linhas.map((l) => l.n), 1);
  return `<div class="barras">` + linhas.map((l) => `<div class="barra-item">
      <span class="nome">${l.html || esc(l.nome)}</span>
      <div class="barra-medida">
        <span class="barra-base"><span class="barra-trilho" style="width:${(l.n / max) * 100}%" data-dica="${esc(l.dica || `${l.nome}: ${l.n}`)}">
          ${(l.segs || [{ cls: 'barra-unica', n: l.n }]).map((s) => `<span class="seg ${s.cls}" style="flex:${s.n}"></span>`).join('')}
        </span></span>
        <span class="n">${l.n}</span>
      </div></div>`).join('') + '</div>';
}

const legendaPol = () => POLARIDADES.map((p) => `<span data-dica="${esc(polDef(p))}"><span class="amostra pol-${p}"></span>${p}</span>`).join('');

/* ------------------------------------------------------------ panorama */

function renderPanorama() {
  const c = D.contagens;
  $('#medidas').innerHTML = [
    [c.ocorrencias, 'ocorrências da família'], [c.recortes, 'passagens'],
    [c.relacoes, 'relações gramaticais'], [c.lemas, 'lemas gregos no mapa'],
  ].map(([n, t]) => `<dt>${n}</dt><dd>${t}</dd>`).join('')
    + `<dd class="sep"></dd><dd class="nota">Em ${c.livros} dos 27 livros. Anotação por IA, conferida por programa e corrigida à mão em ${c.revisoes} pontos registrados.</dd>`;

  const p = D.perguntas.find((q) => q.id === 'concede');
  const hs = p.linhas.flatMap((l) => l.hops);
  $('#pergunta-destaque').innerHTML = `<section class="destaque">
      <h2>${esc(p.titulo)}</h2>
      <p class="resposta">${esc(p.resposta)}</p>
      <p class="acao"><a class="botao" href="#/perguntas">Ver todas as perguntas</a>
        <a class="botao secundario" href="#/proposicoes">Ler as proposições</a></p>
      <div class="glosas-lista">${glosas(itensDeHops(hs).filter((i) => i.cadeia.some(([, r]) => r === 'CONCEDE')))}</div>
    </section>`;

  const porLema = (f) => ix.ocorrencias.filter((o) => o.lema === f);
  $('#graf-polaridade').innerHTML = barras(D.familia.map((f) => {
    const occ = porLema(f);
    return { nome: f, n: occ.length, html: lemaLink(f),
      dica: `${D.lemas[f].lema_gr}: ` + POLARIDADES.map((q) => `${occ.filter((o) => o.polaridade === q).length} ${q}`).join(', '),
      segs: POLARIDADES.map((q) => ({ cls: `pol-${q}`, n: occ.filter((o) => o.polaridade === q).length })).filter((s) => s.n) };
  }));
  $('#legenda-polaridade').innerHTML = legendaPol();
  $('#tab-polaridade').innerHTML = `<table><thead><tr><th>Lema</th>${POLARIDADES.map((q) => `<th class="num">${q}</th>`).join('')}<th class="num">total</th></tr></thead><tbody>
    ${D.familia.map((f) => `<tr><td lang="grc">${esc(D.lemas[f].lema_gr)}</td>${POLARIDADES.map((q) => `<td class="num">${porLema(f).filter((o) => o.polaridade === q).length}</td>`).join('')}<td class="num">${porLema(f).length}</td></tr>`).join('')}
    </tbody></table>`;

  $('#traducoes').innerHTML = D.familia.map((f) => {
    const cont = new Map();
    porLema(f).forEach((o) => { const t = (o.termo || '').toLowerCase(); cont.set(t, (cont.get(t) || 0) + 1); });
    const termos = [...cont.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt'))
      .map(([t, n]) => `<span class="termo">${esc(t)}<b>${n}</b></span>`).join('');
    return `<div class="traducao-linha"><span class="lema-tit">${lemaLink(f, { semGlosa: true })}</span><span class="termos">${termos}</span></div>`;
  }).join('');

  const porLivro = new Map();
  ix.ocorrencias.forEach((o) => { const r = ix.recorte.get(o.recorte); porLivro.set(r.livro_nome, (porLivro.get(r.livro_nome) || 0) + 1); });
  const ausentes = D.grupos.filter((g) => !g.livros.some((l) => D.recortes.some((r) => r.livro === l))).map((g) => g.nome);
  $('#graf-livros').innerHTML = barras([...porLivro.entries()].map(([nome, n]) => ({ nome, n })))
    + `<p class="nota-bloco">Nenhuma ocorrência: ${esc(ausentes.join('; '))}. Ver <a href="#/perguntas/ausencias">Onde a família não aparece?</a></p>`;
}

/* ------------------------------------------------------------ perguntas */

function renderPerguntas(id) {
  const p = D.perguntas.find((q) => q.id === id) || D.perguntas[0];
  $('#lista-perguntas').innerHTML = D.perguntas.map((q) => `<li><a class="item" href="#/perguntas/${q.id}" ${q.id === p.id ? 'aria-current="true"' : ''}>${esc(q.titulo)}</a></li>`).join('');
  let corpo = '';
  if (p.tipo === 'relacao') {
    corpo = p.linhas.map((l) => {
      const hs = l.hops.map((h) => ix.hop.get(h));
      return `<details class="vizinho"><summary>${lemaLink(l.lema)}
          <span class="refs">${esc(refsDeHops(hs).join('; '))}</span>
          ${l.so_implicito ? marcaImpl : ''}
          <span class="conta">${plural(l.n_passagens, 'passagem', 'passagens')}</span></summary>
        <div class="glosas-lista">${glosas(itensDeHops(l.hops))}</div></details>`;
    }).join('') || '<p class="vazio">Nenhuma relação deste tipo.</p>';
    if (p.segunda_ordem.length) {
      corpo += `<section class="segunda-ordem"><h3>Em segunda ordem</h3>
        <p class="explicacao">A mesma relação dentro de uma cadeia de três termos, quando não toca a família: por exemplo, o endurecimento que impede o entender reside no coração.</p>
        <div class="glosas-lista">${glosas(itensDeHops(p.segunda_ordem))}</div></section>`;
    }
  } else if (p.tipo === 'polaridade') {
    corpo = `<div class="bloco">${barras(D.familia.map((f) => {
      const c = p.por_lema[f] || {};
      const n = POLARIDADES.reduce((t, q) => t + (c[q] || 0), 0);
      return { nome: f, n, html: lemaLink(f), dica: POLARIDADES.map((q) => `${c[q] || 0} ${q}`).join(', '),
        segs: POLARIDADES.map((q) => ({ cls: `pol-${q}`, n: c[q] || 0 })).filter((s) => s.n) };
    }))}<div class="legenda">${legendaPol()}</div></div>
    <table><thead><tr><th>Lema</th>${POLARIDADES.map((q) => `<th class="num">${q}</th>`).join('')}</tr></thead><tbody>
    ${D.familia.map((f) => `<tr><td>${lemaLink(f)}</td>${POLARIDADES.map((q) => `<td class="num">${p.por_lema[f]?.[q] || 0}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  } else if (p.tipo === 'transversalidade') {
    const nomes = Object.keys(D.lemas).filter((n) => !isFam(n) && D.lemas[n].n_passagens >= 2)
      .sort((a, b) => D.lemas[b].n_passagens - D.lemas[a].n_passagens || D.lemas[b].livros.length - D.lemas[a].livros.length || a.localeCompare(b));
    const nomeGrupo = (g) => D.grupos.find((x) => x.id === g)?.nome || g;
    corpo = `<table><thead><tr><th>Lema</th><th class="num">Passagens</th><th>Livros</th><th>Conjuntos</th><th>Liga-se a</th></tr></thead><tbody>
      ${nomes.map((n) => { const l = D.lemas[n]; return `<tr><td>${lemaLink(n)}</td><td class="num">${l.n_passagens}</td>
        <td>${esc(l.livros.join(', '))}</td><td>${esc(l.grupos.map(nomeGrupo).join('; '))}</td>
        <td>${l.familia_ligada.map((f) => lemaLink(f, { semGlosa: true })).join(' ')}</td></tr>`; }).join('')}</tbody></table>
      <p class="nota-bloco">Lemas em duas passagens ou mais. Os demais aparecem numa passagem só.</p>`;
  } else if (p.tipo === 'ausencias') {
    corpo = `<h3>Livros sem nenhuma ocorrência</h3>
      ${D.grupos.map((g) => { const sem = g.livros.filter((l) => p.livros_sem.includes(l)); return sem.length ? `<p><b>${esc(g.nome)}:</b> ${esc(sem.map((l) => D.livros.find((x) => x.id === l).nome).join(', '))}</p>` : ''; }).join('')}
      <h3>Combinações que o corpus não tem</h3>
      <p class="explicacao">Lemas da família que ocorrem, mas nunca nesta relação.</p>
      <ul>${p.combinacoes_sem.map((c) => `<li>${lemaLink(c.lema)}: nenhuma relação <i>${esc(relRotulo(c.rel))}</i></li>`).join('')}</ul>`;
  }
  $('#detalhe-pergunta').innerHTML = `<div class="pergunta-cab"><h2>${esc(p.titulo)}</h2></div>
    <p class="resposta">${esc(p.resposta)}</p><p class="explicacao">${esc(p.explicacao)}</p>${corpo}`;
}

/* ------------------------------------------------------------ proposições */

const filtroProp = { min: 1, lema: '', rel: '' };

function renderProposicoes() {
  const rels = unicos(D.proposicoes.map((p) => p.rel));
  $('#filtros-proposicoes').innerHTML = `
    <div class="grupo-filtro"><span>Passagens</span>${[[1, 'todas'], [2, '2 ou mais'], [3, '3 ou mais']].map(([v, t]) => `<button class="chip" data-min="${v}" aria-pressed="${filtroProp.min === v}">${t}</button>`).join('')}</div>
    <div class="grupo-filtro"><span>Lema da família</span><button class="chip" data-lema="" aria-pressed="${!filtroProp.lema}">todos</button>${D.familia.map((f) => `<button class="chip" data-lema="${f}" aria-pressed="${filtroProp.lema === f}"><span lang="grc">${esc(D.lemas[f].lema_gr)}</span></button>`).join('')}</div>
    <label class="campo"><span>Relação</span><select id="prop-rel"><option value="">todas</option>${rels.map((r) => `<option value="${r}"${filtroProp.rel === r ? ' selected' : ''}>${esc(relRotulo(r))}</option>`).join('')}</select></label>`;
  $$('[data-min]', $('#filtros-proposicoes')).forEach((b) => b.addEventListener('click', () => { filtroProp.min = +b.dataset.min; renderProposicoes(); }));
  $$('[data-lema]', $('#filtros-proposicoes')).forEach((b) => b.addEventListener('click', () => { filtroProp.lema = b.dataset.lema; renderProposicoes(); }));
  $('#prop-rel').addEventListener('change', (e) => { filtroProp.rel = e.target.value; renderProposicoes(); });
  const lista = D.proposicoes.filter((p) => p.n_passagens >= filtroProp.min
    && (!filtroProp.lema || p.de === filtroProp.lema || p.para === filtroProp.lema) && (!filtroProp.rel || p.rel === filtroProp.rel));
  const termo = (n, txt) => `<a href="#/lemas/${encodeURIComponent(n)}" class="${isFam(n) ? 'fam' : ''}" style="color:inherit;text-decoration:none">${esc(txt)}</a> <span class="gr" lang="grc">${esc(D.lemas[n].lema_gr)}</span>`;
  $('#lista-proposicoes').innerHTML = `<p class="meta">${plural(lista.length, 'proposição', 'proposições')}.</p>` + lista.map((p) => `
    <details class="prop"><summary>
      <span class="prop-frase"><span class="${isFam(p.de) ? 'fam' : ''}">${termo(p.de, p.frase[0])}</span>
        <span class="rel" data-dica="${esc(relDef(p.rel))}">${esc(p.frase[1])}</span>
        <span class="${isFam(p.para) ? 'fam' : ''}">${termo(p.para, p.frase[2])}</span></span>
      <span class="prop-meta">${plural(p.n_passagens, 'passagem', 'passagens')}: ${esc(p.refs.join('; '))}
        ${Object.entries(p.polaridades).map(([q, n]) => selo(q, `${n} ${q}`)).join('')}
        ${p.so_implicito ? marcaImpl : ''}</span>
    </summary><div class="glosas-lista">${glosas(itensDeHops(p.hops))}</div></details>`).join('');
}

/* ------------------------------------------------------------ configurações */

let configLinha = null;

function descreverElemento(e) {
  const alvo = (v) => (v === 'familia' ? 'a família <span lang="grc" class="rubrica">σύνεσις</span>'
    : v ? v.map((n) => `<span lang="grc">${esc(D.lemas[n]?.lema_gr || n)}</span>`).join(', ') : 'qualquer lema');
  return `<b>${esc(e.rotulo)}</b>${e.nucleo ? ' <span class="meta">(núcleo)</span>' : ''}: ${alvo(e.de)} <i>${esc(relRotulo(e.rel))}</i> ${alvo(e.para)}${e.polaridade ? `; polaridade ${esc(e.polaridade.join(' ou '))}` : ''}`;
}

function renderConfiguracoes(id) {
  if (!D.configuracoes.length) { $('#detalhe-configuracao').innerHTML = '<p class="vazio">Nenhuma configuração declarada em configuracoes.toml.</p>'; return; }
  const c = D.configuracoes.find((x) => x.id === id) || D.configuracoes[0];
  $('#lista-configuracoes').innerHTML = D.configuracoes.map((x) => `<li><a class="item" href="#/configuracoes/${x.id}" ${x.id === c.id ? 'aria-current="true"' : ''}>${esc(x.nome)}<small>${x.passagens.length}</small></a></li>`).join('');
  const els = c.elementos.slice().sort((a, b) => b.nucleo - a.nucleo);
  $('#detalhe-configuracao').innerHTML = `<h2 style="margin-top:0;font-size:1.5rem">${esc(c.nome)}</h2>
    <p class="resposta">${esc(c.pergunta)}</p>
    <div class="config-def"><b>Definição</b>
      <ol>${els.map((e) => `<li>${descreverElemento(e)}</li>`).join('')}</ol>
      <p class="config-status" style="margin:.6rem 0 0">Hipótese de leitura, não resultado. Estado: ${esc(c.status)}. Entram as passagens com ao menos um elemento do núcleo; os outros elementos são procurados dentro delas.</p></div>
    ${c.passagens.length ? `<h3>${plural(c.passagens.length, 'passagem', 'passagens')}</h3>
    <div class="matriz-rolagem"><table class="tabela-config"><thead><tr><th>Passagem</th>${els.map((e) => `<th class="num${e.nucleo ? ' nucleo-col' : ''}">${esc(e.rotulo)}</th>`).join('')}</tr></thead><tbody>
      ${c.passagens.map((p) => `<tr tabindex="0" data-recorte="${esc(p.recorte)}" aria-selected="${configLinha === p.recorte}"><td style="white-space:nowrap"><a href="#/passagens/${encodeURIComponent(p.recorte)}">${esc(ix.recorte.get(p.recorte).referencia)}</a></td>
        ${els.map((e) => `<td class="tem">${p.elementos[e.id] ? `<span class="ponto" role="img" aria-label="sim" data-dica="${esc(e.rotulo)}: ${p.elementos[e.id].length}"></span>` : ''}</td>`).join('')}</tr>`).join('')}
    </tbody></table></div>
    <p class="nota-bloco">Escolha uma linha para ler, abaixo, as relações dessa passagem que entram na configuração.</p>
    <h3>Relações da configuração</h3>
    <div class="grafo" id="grafo-config" role="img" aria-label="Relações da configuração"></div>
    <div class="legenda">${legendaGrafo()}</div>
    <div id="config-glosas" aria-live="polite"></div>` : '<p class="vazio">O texto anotado não sustenta nenhum elemento do núcleo.</p>'}`;
  const todos = c.passagens.flatMap((p) => Object.values(p.elementos).flat());
  montarGrafo($('#grafo-config'), unicos(todos).map((h) => ix.hop.get(h)), { composto: true });
  const mostrar = (rec) => {
    configLinha = rec;
    $$('.tabela-config tbody tr').forEach((tr) => tr.setAttribute('aria-selected', String(tr.dataset.recorte === rec)));
    const p = c.passagens.find((x) => x.recorte === rec);
    $('#config-glosas').innerHTML = p ? `<h3>${esc(ix.recorte.get(rec).referencia)}</h3><div class="glosas-lista">${glosas(itensDeHops(Object.values(p.elementos).flat()))}</div>` : '';
  };
  $$('.tabela-config tbody tr').forEach((tr) => {
    tr.addEventListener('click', (e) => { if (!e.target.closest('a')) mostrar(tr.dataset.recorte); });
    tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); mostrar(tr.dataset.recorte); } });
  });
  mostrar(c.passagens.some((p) => p.recorte === configLinha) ? configLinha : c.passagens[0]?.recorte);
}

/* ------------------------------------------------------------ matriz */

const filtroMatriz = { colunas: 'grupos', celula: null };

function linhasMatriz() {
  const prim = D.hops.filter((h) => h.ordem === 1);
  const chave = (h) => `${h.rel}|${D.template.relacoes[h.rel].simetrica ? '*' : ladoFamilia(h)}`;
  return SECOES.filter(([r, l]) => prim.some((h) => chave(h) === `${r}|${l}`)).map(([r, l, t]) => ({ k: `${r}|${l}`, rel: r, titulo: t, hops: prim.filter((h) => chave(h) === `${r}|${l}`) }));
}

function renderMatriz() {
  const modos = [['grupos', 'Conjuntos de escritos'], ['livros', 'Livros'], ['familia', 'Lemas da família']];
  $('#filtros-matriz').innerHTML = `<div class="grupo-filtro"><span>Colunas</span>${modos.map(([v, t]) => `<button class="chip" data-col="${v}" aria-pressed="${filtroMatriz.colunas === v}">${t}</button>`).join('')}</div>`;
  $$('[data-col]', $('#filtros-matriz')).forEach((b) => b.addEventListener('click', () => { filtroMatriz.colunas = b.dataset.col; filtroMatriz.celula = null; renderMatriz(); }));
  const presentes = new Set(D.recortes.map((r) => r.livro));
  let cols;
  if (filtroMatriz.colunas === 'grupos') cols = D.grupos.map((g) => ({ id: g.id, nome: g.nome, casa: (h) => h.grupo === g.id, occ: ix.ocorrencias.filter((o) => ix.recorte.get(o.recorte).grupo === g.id).length }));
  else if (filtroMatriz.colunas === 'livros') cols = D.livros.filter((l) => presentes.has(l.id)).map((l) => ({ id: l.id, nome: l.id, dica: l.nome, casa: (h) => h.livro === l.id, occ: ix.ocorrencias.filter((o) => ix.recorte.get(o.recorte).livro === l.id).length }));
  else cols = D.familia.map((f) => ({ id: f, nome: D.lemas[f].lema_gr, grego: true, casa: (h) => h.lema === f, occ: ix.ocorrencias.filter((o) => o.lema === f).length }));
  const linhas = linhasMatriz();
  const conta = (l, c) => l.hops.filter(c.casa);
  const max = Math.max(1, ...linhas.flatMap((l) => cols.map((c) => conta(l, c).length)));
  const rampa = (n) => `var(--seq-${Math.min(6, 1 + Math.ceil((n / max) * 5))})`;
  $('#matriz').innerHTML = `<thead><tr><th>Relação do entendimento</th>${cols.map((c) => `<th${c.dica ? ` data-dica="${esc(c.dica)}"` : ''}>${c.grego ? `<span lang="grc">${esc(c.nome)}</span>` : esc(c.nome)}<small>${plural(c.occ, 'ocorrência')}</small></th>`).join('')}</tr></thead>
    <tbody>${linhas.map((l) => `<tr><th class="linha" scope="row" data-dica="${esc(relDef(l.rel))}">${esc(l.titulo)}<small>${esc(relRotulo(l.rel))}</small></th>
      ${cols.map((c) => { const n = conta(l, c).length; const k = `${l.k}#${c.id}`;
        if (!c.occ) return '<td class="zero zero-col" aria-label="sem ocorrência"></td>';
        if (!n) return '<td class="zero">·</td>';
        const nivel = Math.min(6, 1 + Math.ceil((n / max) * 5));
        return `<td class="celula"><button type="button" data-k="${esc(k)}" style="background:${rampa(n)}" ${nivel >= 4 ? 'data-escuro' : ''} aria-pressed="${filtroMatriz.celula === k}" aria-label="${esc(`${l.titulo}, ${c.dica || c.nome}: ${n}`)}">${n}</button></td>`; }).join('')}</tr>`).join('')}</tbody>`;
  const vazias = cols.filter((c) => !c.occ).map((c) => c.nome);
  $('#matriz-nota').textContent = `Relações de primeira ordem (que tocam um lema da família), contadas uma vez por ocorrência. Tom mais escuro, mais relações.${vazias.length ? ` Colunas hachuradas não têm nenhuma ocorrência da família: ${vazias.join('; ')}.` : ''}${filtroMatriz.colunas === 'grupos' ? ' Efésios, Colossenses e 2 Timóteo seguem a atribuição a Paulo do próprio texto.' : ''}`;
  const abrir = (k) => {
    filtroMatriz.celula = k;
    $$('#matriz [data-k]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === k)));
    if (!k) { $('#matriz-detalhe').innerHTML = ''; return; }
    const [lk, cid] = k.split('#');
    const l = linhas.find((x) => x.k === lk), c = cols.find((x) => x.id === cid);
    if (!l || !c) return;
    const hs = conta(l, c);
    $('#matriz-detalhe').innerHTML = `<h2>${esc(l.titulo)} · ${c.grego ? `<span lang="grc">${esc(c.nome)}</span>` : esc(c.dica || c.nome)}</h2><div class="glosas-lista">${glosas(itensDeHops(hs.map((h) => h.id)))}</div>`;
  };
  $$('#matriz [data-k]').forEach((b) => b.addEventListener('click', () => abrir(filtroMatriz.celula === b.dataset.k ? null : b.dataset.k)));
  abrir(filtroMatriz.celula);
}

/* ------------------------------------------------------------ caminhos */

function grafoNaoDirigido() {
  const viz = new Map();
  const arestas = new Map();
  D.hops.forEach((h) => {
    if (h.de === h.para) return;
    const k = [h.de, h.para].sort().join('|');
    if (!arestas.has(k)) arestas.set(k, []);
    arestas.get(k).push(h);
    for (const [a, b] of [[h.de, h.para], [h.para, h.de]]) {
      if (!viz.has(a)) viz.set(a, new Set());
      viz.get(a).add(b);
    }
  });
  return { viz, arestas };
}

function caminhosMaisCurtos(de, ate, limite = 12) {
  const { viz, arestas } = grafoNaoDirigido();
  const dist = new Map([[de, 0]]);
  const pais = new Map([[de, []]]);
  const fila = [de];
  while (fila.length) {
    const u = fila.shift();
    if (u === ate) break;
    for (const v of viz.get(u) || []) {
      if (!dist.has(v)) { dist.set(v, dist.get(u) + 1); pais.set(v, [u]); fila.push(v); }
      else if (dist.get(v) === dist.get(u) + 1) pais.get(v).push(u);
    }
  }
  if (!dist.has(ate)) return { caminhos: [], arestas };
  const caminhos = [];
  const voltar = (n, rota) => {
    if (caminhos.length >= limite) return;
    if (n === de) { caminhos.push([de, ...rota]); return; }
    for (const p of pais.get(n)) voltar(p, [n, ...rota]);
  };
  voltar(ate, []);
  return { caminhos, arestas };
}

function renderCaminhos(arg) {
  const nomes = Object.keys(D.lemas).sort((a, b) => (isFam(b) - isFam(a)) || glosaCurta(a).localeCompare(glosaCurta(b), 'pt'));
  const opcao = (n, sel) => `<option value="${n}"${n === sel ? ' selected' : ''}>${esc(glosaCurta(n))} · ${esc(D.lemas[n].lema_gr)}</option>`;
  const [a0, b0] = arg ? arg.split('..') : ['theos', 'kardia'];
  const de = D.lemas[a0] ? a0 : 'theos', ate = D.lemas[b0] ? b0 : 'kardia';
  $('#caminho-de').innerHTML = nomes.map((n) => opcao(n, de)).join('');
  $('#caminho-ate').innerHTML = nomes.map((n) => opcao(n, ate)).join('');
  if (de === ate) { $('#caminhos').innerHTML = '<p class="vazio">Escolha dois lemas diferentes.</p>'; return; }
  const { caminhos, arestas } = caminhosMaisCurtos(de, ate);
  if (!caminhos.length) { $('#caminhos').innerHTML = `<p class="vazio">Nenhum caminho liga ${esc(glosaCurta(de))} a ${esc(glosaCurta(ate))} no mapa.</p>`; return; }
  const passos = caminhos[0].length - 1;
  $('#caminhos').innerHTML = `<p class="resposta">${plural(caminhos.length, 'caminho mais curto', 'caminhos mais curtos')}, de ${plural(passos, 'passo')}${caminhos.length >= 12 ? ' (mostrando os 12 primeiros)' : ''}.</p>`
    + caminhos.map((cam, i) => {
      const etapas = cam.slice(1).map((n, k) => arestas.get([cam[k], n].sort().join('|')));
      const recsDe = (hs) => unicos(hs.map((h) => h.recorte));
      const comuns = etapas.reduce((acc, hs) => acc.filter((r) => recsDe(hs).includes(r)), recsDe(etapas[0]));
      const refRec = (rs) => rs.map((r) => ix.recorte.get(r).referencia).join('; ');
      const tipo = comuns.length
        ? `<span class="tipo-caminho escrito">escrito numa só passagem: ${esc(refRec(comuns))}</span>`
        : '<span class="tipo-caminho construido" tabindex="0" data-dica="Nenhuma passagem sustenta o caminho inteiro. Cada passo é uma relação do texto; a junção entre passagens diferentes é construída pela leitura.">ligação construída entre passagens</span>';
      const frase = (h) => `${lemaLink(h.de)} <i class="rel" data-dica="${esc(relDef(h.rel))}">${esc(relRotulo(h.rel))}</i> ${lemaLink(h.para)}`;
      const passosHtml = etapas.map((hs, k) => {
        const porRel = new Map();
        hs.forEach((h) => { const kk = `${h.de}|${h.rel}|${h.para}`; if (!porRel.has(kk)) porRel.set(kk, []); porRel.get(kk).push(h); });
        const linhas = [...porRel.values()].map((g) => `<li>${frase(g[0])} <span class="meta">${esc(refsDeHops(g).join('; '))}</span></li>`).join('');
        let juncao = '';
        if (k > 0) {
          const juntos = recsDe(etapas[k - 1]).filter((r) => recsDe(hs).includes(r));
          juncao = juntos.length
            ? `<li class="juncao">mesma passagem (${esc(refRec(juntos))})</li>`
            : '<li class="juncao construida">junção construída: este passo vem de outra passagem</li>';
        }
        return `${juncao}<li class="passo"><span class="passo-n">${k + 1}</span><ul>${linhas}</ul></li>`;
      }).join('');
      const resumo = cam.map((n) => `<span lang="grc"${isFam(n) ? ' class="rubrica"' : ''}>${esc(D.lemas[n].lema_gr)}</span>`).join(' · ');
      return `<details class="caminho"${i === 0 ? ' open' : ''}><summary class="caminho-cab"><span class="passos-resumo">${resumo}</span> ${tipo}</summary>
        <ol class="passos">${passosHtml}</ol>
        <div class="glosas-lista">${glosas(itensDeHops(etapas.flat().map((h) => h.id)))}</div></details>`;
    }).join('');
}

/* ------------------------------------------------------------ grafo */

const corVar = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

function esperarCytoscape(destino, refazer) {
  if (typeof cytoscape !== 'undefined') return true;
  if (document.readyState !== 'complete') {
    destino.innerHTML = '<p class="vazio">Preparando a visualização…</p>';
    window.addEventListener('load', refazer, { once: true });
  } else destino.innerHTML = '<p class="vazio">Visualização de rede indisponível.</p>';
  return false;
}

/* ------------------------------------------------------------ roteamento de arestas */

/* Uma aresta que passa por cima de um lema que não é dela atribui a ele uma relação que o texto
   não faz. Nos quadros compostos cada aresta contorna os outros nós (A* numa grade), arestas
   paralelas se separam e cada rótulo vai para um trecho livre do próprio traçado. */

const cruza = (a, b) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
const inflar = (r, m) => ({ x1: r.x1 - m, y1: r.y1 - m, x2: r.x2 + m, y2: r.y2 + m });

function caixasDosNos(cy) {
  const z = cy.zoom();
  return cy.nodes().not('.oculto').map((n) => {
    const comRotulo = parseFloat(n.style('font-size')) * z >= parseFloat(n.style('min-zoomed-font-size'));
    const b = n.boundingBox({ includeLabels: comRotulo, includeOverlays: false, includeEdges: false });
    return { id: n.id(), titulo: !!n.data('regiao'), x1: b.x1, y1: b.y1, x2: b.x2, y2: b.y2 };
  });
}

function grade(caixas, g) {
  const x0 = Math.min(...caixas.map((c) => c.x1)) - 60, y0 = Math.min(...caixas.map((c) => c.y1)) - 40;
  const cols = Math.ceil((Math.max(...caixas.map((c) => c.x2)) + 60 - x0) / g);
  const rows = Math.ceil((Math.max(...caixas.map((c) => c.y2)) + 40 - y0) / g);
  const dono = new Int16Array(cols * rows), titulo = new Uint8Array(cols * rows), uso = new Uint8Array(cols * rows);
  caixas.forEach((c, i) => {
    const r = c.titulo ? c : inflar(c, 3);
    for (let y = Math.max(0, Math.floor((r.y1 - y0) / g)); y <= Math.min(rows - 1, Math.floor((r.y2 - y0) / g)); y++) {
      for (let x = Math.max(0, Math.floor((r.x1 - x0) / g)); x <= Math.min(cols - 1, Math.floor((r.x2 - x0) / g)); x++) {
        if (c.titulo) titulo[y * cols + x] = 1; else dono[y * cols + x] = i + 1;
      }
    }
  });
  const celula = (p) => Math.min(rows - 1, Math.max(0, Math.floor((p.y - y0) / g))) * cols
    + Math.min(cols - 1, Math.max(0, Math.floor((p.x - x0) / g)));
  const ponto = (k) => ({ x: x0 + ((k % cols) + 0.5) * g, y: y0 + (Math.floor(k / cols) + 0.5) * g });
  return { g, cols, rows, dono, titulo, uso, celula, ponto };
}

/* Segmento livre: não entra em célula de nenhum nó que não seja ponta. */
function livre(a, b, gr, livres) {
  const passos = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (gr.g / 2)));
  for (let i = 0; i <= passos; i++) {
    const d = gr.dono[gr.celula({ x: a.x + ((b.x - a.x) * i) / passos, y: a.y + ((b.y - a.y) * i) / passos })];
    if (d && !livres.has(d)) return false;
  }
  return true;
}

function caminho(gr, inicio, fim, livres) {
  const { cols, rows, dono, titulo, uso } = gr;
  const n = cols * rows, custo = new Float32Array(n).fill(Infinity), veio = new Int32Array(n).fill(-1);
  const fx = fim % cols, fy = Math.floor(fim / cols);
  const h = (k) => 1.25 * Math.hypot((k % cols) - fx, Math.floor(k / cols) - fy);
  const fechado = new Uint8Array(n);
  const fila = [[h(inicio), inicio]];
  const por = (f, k) => { fila.push([f, k]); let i = fila.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (fila[p][0] <= fila[i][0]) break; [fila[p], fila[i]] = [fila[i], fila[p]]; i = p; } };
  const tirar = () => { const topo = fila[0], ult = fila.pop(); if (fila.length) { fila[0] = ult; let i = 0; for (;;) { let m = i; const e = 2 * i + 1, d = e + 1; if (e < fila.length && fila[e][0] < fila[m][0]) m = e; if (d < fila.length && fila[d][0] < fila[m][0]) m = d; if (m === i) break; [fila[m], fila[i]] = [fila[i], fila[m]]; i = m; } } return topo[1]; };
  custo[inicio] = 0;
  const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [-1, 1, 1.414], [1, -1, 1.414], [-1, -1, 1.414]];
  while (fila.length) {
    const k = tirar();
    if (k === fim) break;
    if (fechado[k]) continue;
    fechado[k] = 1;
    const x = k % cols, y = Math.floor(k / cols), ant = veio[k];
    for (const [dx, dy, passo] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const v = ny * cols + nx;
      if (fechado[v] || (dono[v] && !livres.has(dono[v]))) continue;
      const virada = ant >= 0 && (x - (ant % cols) !== dx || y - Math.floor(ant / cols) !== dy) ? 0.35 : 0;
      const c = custo[k] + passo * (1 + 0.7 * Math.min(uso[v], 3) + (titulo[v] ? 1.5 : 0)) + virada;
      if (c < custo[v]) { custo[v] = c; veio[v] = k; por(c + h(v), v); }
    }
  }
  if (veio[fim] < 0) return null;
  const rota = [];
  for (let k = fim; k >= 0; k = veio[k]) rota.push(k);
  return rota.reverse();
}

function rotear(cy, g) {
  const caixas = caixasDosNos(cy);
  if (!caixas.length) return;
  const gr = grade(caixas, g);
  const indice = new Map(caixas.map((c, i) => [c.id, i + 1]));
  const arestas = cy.edges().filter((e) => !e.hasClass('fora') && !e.source().hasClass('oculto') && !e.target().hasClass('oculto'));
  const pares = new Map();
  arestas.forEach((e) => { const k = [e.source().id(), e.target().id()].sort().join('|'); if (!pares.has(k)) pares.set(k, []); pares.get(k).push(e.id()); });
  // As curtas primeiro: ficam retas, e as longas se desviam delas.
  const ordem = arestas.toArray().sort((a, b) => {
    const d = (e) => Math.hypot(e.target().position().x - e.source().position().x, e.target().position().y - e.source().position().y);
    return d(a) - d(b);
  });
  const tracados = [];
  cy.batch(() => {
    ordem.forEach((e) => {
      const de = e.source().id(), para = e.target().id();
      const s = { ...e.source().position() }, f = { ...e.target().position() };
      const grupo = pares.get([de, para].sort().join('|'));
      const desloc = (grupo.indexOf(e.id()) - (grupo.length - 1) / 2) * 22;
      let pontos = [s, f];
      const livres = new Set([indice.get(de), indice.get(para)]);
      if (!livre(s, f, gr, livres)) {
        const rota = caminho(gr, gr.celula(s), gr.celula(f), livres);
        if (rota) {
          // Pontos dentro dos nós das pontas saem antes da simplificação: um desvio ali deixa o
          // cytoscape sem onde terminar a aresta, e assim todo segmento final passa pelo teste.
          const pontas = [indice.get(de), indice.get(para)].map((i) => inflar(caixas[i - 1], 6));
          const fora = (p) => !pontas.some((r) => p.x >= r.x1 && p.x <= r.x2 && p.y >= r.y1 && p.y <= r.y2);
          const brutos = [s, ...rota.slice(1, -1).map(gr.ponto).filter(fora), f];
          pontos = [s];
          let i = 0;
          while (i < brutos.length - 1) {
            let j = i + 1;   // avança enquanto o próximo ponto ainda for visível
            while (j + 1 < brutos.length && livre(brutos[i], brutos[j + 1], gr, livres)) j++;
            pontos.push(brutos[j]); i = j;
          }
        }
      }
      if (desloc) {   // paralelas: cada uma se afasta para um lado
        const [a, b] = de < para ? [s, f] : [f, s];
        const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l;
        const m = Math.floor((pontos.length - 1) / 2), p0 = pontos[m], p1 = pontos[m + 1];
        const meio = { x: (p0.x + p1.x) / 2 + nx * desloc, y: (p0.y + p1.y) / 2 + ny * desloc };
        if (livre(p0, meio, gr, livres) && livre(meio, p1, gr, livres)) pontos.splice(m + 1, 0, meio);
      }
      pontos.slice(1).forEach((b, i) => {
        const a = pontos[i], passos = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / gr.g);
        for (let k = 0; k <= passos; k++) gr.uso[gr.celula({ x: a.x + ((b.x - a.x) * k) / passos, y: a.y + ((b.y - a.y) * k) / passos })]++;
      });
      // Um desvio colado no nó de origem ou destino deixa o cytoscape sem onde terminar a aresta
      // (ela some). Só nesse caso o ponto da ponta afetada sai, um de cada vez.
      const desenhar = () => {
        const meios = pontos.slice(1, -1);
        if (!meios.length) { e.style({ 'curve-style': 'straight' }); return; }
        const dx = f.x - s.x, dy = f.y - s.y, l = Math.hypot(dx, dy) || 1;
        e.style({ 'curve-style': 'segments', 'edge-distances': 'node-position',
          'segment-weights': meios.map((p) => ((p.x - s.x) * dx + (p.y - s.y) * dy) / (l * l)),
          'segment-distances': meios.map((p) => ((p.x - s.x) * -dy + (p.y - s.y) * dx) / l) });
      };
      const valido = (q) => Number.isFinite(q.x) && Number.isFinite(q.y);
      desenhar();
      while (pontos.length > 2 && !(valido(e.sourceEndpoint()) && valido(e.targetEndpoint()))) {
        pontos.splice(valido(e.targetEndpoint()) ? 1 : pontos.length - 2, 1);
        desenhar();
      }
      tracados.push({ e, pontos, de, para });
    });
  });
  rotular(cy, tracados, caixas);
}

/* Cada rótulo num ponto livre do traçado; o que não couber fica para o ponteiro e para os trechos. */
function rotular(cy, tracados, caixas) {
  const medir = document.createElement('canvas').getContext('2d');
  medir.font = '11px "Fira Sans", sans-serif';
  const postos = [];
  const x1 = Math.min(...caixas.map((c) => c.x1)) - 40, x2 = Math.max(...caixas.map((c) => c.x2)) + 40;
  tracados.forEach(({ e, pontos }) => {
    if (!e.hasClass('rotulada')) return;
    const w = medir.measureText(e.data('rotulo')).width + 8, h = 18;
    const trechos = pontos.slice(1).map((b, i) => ({ a: pontos[i], b, l: Math.hypot(b.x - pontos[i].x, b.y - pontos[i].y) }));
    const total = trechos.reduce((s, x) => s + x.l, 0);
    const em = (fr) => {
      let resto = total * fr;
      for (const x of trechos) {
        if (resto <= x.l) return { x: x.a.x + (x.b.x - x.a.x) * (resto / x.l), y: x.a.y + (x.b.y - x.a.y) * (resto / x.l) };
        resto -= x.l;
      }
      return pontos[pontos.length - 1];
    };
    let achado = null;
    for (const lado of [0, 9, -9, 18, -18, 28, -28, 40, -40]) {
      for (const fr of [0.5, 0.4, 0.6, 0.32, 0.68, 0.25, 0.75, 0.18, 0.82, 0.55, 0.45]) {
        const p = em(fr);
        const r = { x1: p.x + lado * 2 - w / 2, x2: p.x + lado * 2 + w / 2, y1: p.y + lado - h / 2, y2: p.y + lado + h / 2 };
        if (r.x1 < x1 || r.x2 > x2) continue;
        if (caixas.some((c) => cruza(r, c)) || postos.some((q) => cruza(r, q))) continue;
        achado = { p: { x: p.x + lado * 2, y: p.y + lado }, r };
        break;
      }
      if (achado) break;
    }
    if (!achado) { e.removeClass('rotulada'); return; }
    postos.push(achado.r);
    const mid = e.midpoint();
    e.style({ 'text-margin-x': achado.p.x - mid.x, 'text-margin-y': achado.p.y - mid.y });
  });
}

/* ------------------------------------------------------------ composição de cena */

/* Categorias acima e abaixo do centro: a mesma ordem de página em toda cena. */
const ACIMA = ['familia', 'divino', 'sentidos', 'palavra', 'pessoas', 'mente'];
const ABAIXO = ['interior', 'consequencia', 'bloqueio', 'qualidade', 'conduta', 'coisas'];
const regioesComTitulo = () => REGIOES.map((r) => (r.id === 'familia' ? { ...r, titulo: 'Família σύνεσις' } : r));
const estreita = () => matchMedia('(max-width: 860px)').matches;

/* Posições só dos nós ativos, na largura do quadro: nada fica fora e a letra não encolhe. */
function composicao(ativos, centros, largura, escala) {
  const util = (largura - 32) / escala;
  const pos = {};
  const medir = document.createElement('canvas').getContext('2d');
  medir.font = 'italic 20px Cardo, Georgia, serif';
  const ordenar = (a, b) => (D.lemas[b].n_passagens - D.lemas[a].n_passagens) || a.localeCompare(b);
  const centro = centros.filter((n) => ativos.has(n));
  const blocos = (cats) => cats.map((id) => {
    const nomes = [...ativos].filter((n) => !centro.includes(n) && D.lemas[n].categoria === id).sort(ordenar);
    if (!nomes.length) return null;
    const titulo = regioesComTitulo().find((r) => r.id === id).titulo;
    const cw = id === 'familia' ? 168 : 116;
    let cols = Math.min(nomes.length, Math.max(1, Math.floor(util / cw)));
    if (cols > 2 && nomes.length % cols === 1) cols -= 1;   // sem um nó órfão no meio das ligações
    return { id, nomes, cols, cw, largura: Math.max(cols * cw, medir.measureText(titulo).width + 20), altura: 44 + Math.ceil(nomes.length / cols) * 112 };
  }).filter(Boolean);

  let y = 0;
  const fileiras = (lista) => {
    let linha = [], soma = 0;
    const fechar = () => {
      if (!linha.length) return;
      let x = -(soma - 32) / 2;
      linha.forEach((b) => {
        const meio = x + b.largura / 2;
        pos[`rg-${b.id}`] = { x: meio, y: y + 12 };
        b.nomes.forEach((n, i) => {
          const lin = Math.floor(i / b.cols), col = i % b.cols;
          const naLinha = Math.min(b.cols, b.nomes.length - lin * b.cols);
          pos[n] = { x: meio + (col - (naLinha - 1) / 2) * b.cw, y: y + 62 + lin * 112 };
        });
        x += b.largura + 32;
      });
      y += Math.max(...linha.map((b) => b.altura)) + 20;
      linha = []; soma = 0;
    };
    lista.forEach((b) => {
      if (linha.length && soma + b.largura > util) fechar();
      linha.push(b); soma += b.largura + 32;
    });
    fechar();
  };

  fileiras(blocos(ACIMA));
  if (centro.length) {
    const cols = centro.length === 4 && util < 4 * 165 ? 2 : Math.min(centro.length, Math.max(1, Math.floor(util / 165)));
    const passo = Math.min(230, util / cols);
    y += y ? 46 : 0;
    centro.forEach((n, i) => {
      const lin = Math.floor(i / cols), col = i % cols;
      const naLinha = Math.min(cols, centro.length - lin * cols);
      pos[n] = { x: (col - (naLinha - 1) / 2) * passo, y: y + 36 + lin * 150 };
    });
    y += Math.ceil(centro.length / cols) * 150 + 46;
  }
  fileiras(blocos(ABAIXO));
  return { pos, altura: y };
}

/* Aplica a composição (ou a página inteira, na visão geral) e ajusta a altura do quadro. */
function compor(cy, destino, ativos, centros, { animar = false, geral = false } = {}) {
  const fino = estreita();
  const mover = animar && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (mover) destino.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: 450, easing: 'cubic-bezier(.16,1,.3,1)' });
  cy.batch(() => {
    cy.edges().removeStyle();
    cy.nodes().removeStyle();
    cy.nodes().forEach((n) => {
      const visivel = n.data('regiao') ? [...ativos].some((a) => !centros.includes(a) && D.lemas[a].categoria === n.id().slice(3)) : ativos.has(n.id());
      n.toggleClass('oculto', !visivel);
    });
  });
  const largura = destino.clientWidth;
  let pos, escala, altura;
  if (geral && !fino) {
    pos = posicoesPercurso();
    cy.nodes().positions((n) => pos[n.id()] || { x: 0, y: 0 });
    cy.getElementById('rg-familia').addClass('oculto');
    // Duas passadas: a letra da família e das categorias depende da escala, que depende da caixa.
    let caixa = cy.nodes().not('.oculto').boundingBox();
    const z0 = (largura - 32) / caixa.w;
    cy.batch(() => {
      cy.nodes('[familia = 1]').style({ 'font-size': 12.5 / z0, 'text-max-width': 220 });
      cy.nodes('[regiao = 1]').style({ 'font-size': 11.5 / z0 });
    });
    caixa = cy.nodes().not('.oculto').boundingBox();
    escala = (largura - 32) / caixa.w;
    altura = Math.ceil(caixa.h * escala + 40);
    destino.style.height = `${altura}px`;
    cy.resize();
    cy.zoom(escala);
    cy.pan({ x: 16 - caixa.x1 * escala, y: 20 - caixa.y1 * escala });
    rotear(cy, 8);
    return;
  }
  escala = fino ? 0.85 : 1;
  const c = composicao(ativos, centros, largura, escala);
  altura = Math.max(240, Math.ceil(c.altura * escala + 48));
  destino.style.height = `${altura}px`;
  cy.resize();
  cy.zoom(escala);
  cy.pan({ x: largura / 2, y: (altura - c.altura * escala) / 2 });
  cy.nodes().not('.oculto').positions((n) => c.pos[n.id()] || n.position());
  rotear(cy, 6);
}

/* Quadros compostos se refazem quando a largura muda. */
let larguraJanela = window.innerWidth, esperaResize = null;
window.addEventListener('resize', () => {
  if (window.innerWidth === larguraJanela) return;
  larguraJanela = window.innerWidth;
  clearTimeout(esperaResize);
  esperaResize = setTimeout(() => $$('.grafo').forEach((g) => { if (g.offsetParent && g._recompor) g._recompor(); }), 200);
});

/* ------------------------------------------------------------ grafo */

function montarGrafo(destino, hops, opts = {}) {
  if (!destino) return null;
  if (!esperarCytoscape(destino, () => montarGrafo(destino, hops, opts))) return null;
  if (!hops.length) { destino.innerHTML = '<p class="vazio">Nenhuma relação com estes filtros.</p>'; return null; }
  const m = new Map();
  hops.forEach((h) => {
    const sim = D.template.relacoes[h.rel]?.simetrica;
    const k = `${h.de}|${h.rel}|${h.para}|${h.polaridade}`;
    if (!m.has(k)) m.set(k, { de: h.de, para: h.para, rel: h.rel, pol: h.polaridade, sim, n: 0 });
    m.get(k).n += 1;
  });
  const as = [...m.values()];
  const grau = new Map();
  as.forEach((a) => { grau.set(a.de, (grau.get(a.de) || 0) + a.n); grau.set(a.para, (grau.get(a.para) || 0) + a.n); });
  const todos = opts.todosNos ? Object.keys(D.lemas) : [...grau.keys()];
  const els = todos.map((n) => ({ data: {
    id: n, rotulo: `${D.lemas[n]?.lema_gr || n}\n${glosaCurta(n)}`,
    tam: isFam(n) ? 44 + Math.sqrt(grau.get(n) || 1) * 4 : 40 + Math.min(Math.sqrt(grau.get(n) || 1) * 3, 12),
    icone: isFam(n) ? `icones/${n === 'asynetos' ? 'familia-negada' : 'familia'}.svg` : D.lemas[n]?.icone ? `icones/${D.lemas[n].icone}.svg` : '',
    familia: isFam(n) ? 1 : 0, foco: n === opts.foco ? 1 : 0 } }))
    .concat((opts.regioes || (opts.composto ? regioesComTitulo() : [])).filter((r) => r.titulo).map((r) => ({ data: { id: `rg-${r.id}`, rotulo: r.titulo, regiao: 1 }, selectable: false, grabbable: false })))
    .concat(as.map((a, i) => ({ data: { id: `e${i}`, source: a.de, target: a.para, pol: a.pol, rel: a.rel, sim: a.sim ? 1 : 0,
      rotulo: relRotulo(a.rel) + (a.n > 1 ? ` ×${a.n}` : ''), peso: Math.min(1.4 + Math.log2(a.n) * 1.2, 5) } })));
  destino.innerHTML = '';
  destino.style.height = '';
  destino._recompor = null;
  destino.classList.toggle('composto', !!opts.composto);
  // Quadro composto não arrasta nem aproxima: o gesto de arrastar o dedo é da página.
  if (!destino._toque) {
    destino._toque = true;
    destino.addEventListener('touchmove', (e) => { if (destino.classList.contains('composto')) e.stopPropagation(); }, { capture: true, passive: true });
  }
  const fonte = '"Cardo", Georgia, serif';
  const estilo = [
    { selector: 'node', style: { width: 'data(tam)', height: 'data(tam)', 'background-color': corVar('--folha'),
      shape: 'round-rectangle', 'corner-radius': 9,
      'border-color': corVar('--tinta-3'), 'border-width': 1.2, label: 'data(rotulo)', 'text-wrap': 'wrap', 'text-max-width': 104,
      'font-family': fonte, 'font-size': 15, color: corVar('--tinta'), 'text-valign': 'bottom', 'text-margin-y': 8, 'line-height': 1.12, 'min-zoomed-font-size': 9,
      'text-background-color': corVar('--folha'), 'text-background-opacity': 0.8, 'text-background-padding': 1 } },
    { selector: 'node[icone != ""]', style: { 'background-image': 'data(icone)', 'background-fit': 'none',
      'background-width': '70%', 'background-height': '70%', 'background-clip': 'none' } },
    { selector: 'node[familia = 1][icone != ""]', style: { 'background-width': '58%', 'background-height': '58%' } },
    { selector: 'node[regiao = 1]', style: { width: 1, height: 1, 'background-opacity': 0, 'border-width': 0,
      label: 'data(rotulo)', 'font-family': fonte, 'font-style': 'italic', 'font-size': 20, color: corVar('--tinta-2'),
      'text-valign': 'center', 'text-halign': 'center', 'text-wrap': 'none', 'text-background-color': corVar('--folha'), 'text-background-opacity': 0.9, 'text-background-padding': 4, 'min-zoomed-font-size': 0, events: 'no' } },
    { selector: 'node[familia = 1]', style: { shape: 'ellipse', 'border-style': 'double',  'background-color': corVar('--rubrica-fundo'), 'border-color': corVar('--rubrica'),
      'border-width': 5, 'font-size': 20, 'font-weight': 'bold', color: corVar('--rubrica'), 'min-zoomed-font-size': 0 } },
    { selector: 'node[foco = 1]', style: { 'border-width': 4, 'border-color': corVar('--lapis') } },
    { selector: 'edge', style: { width: 'data(peso)', 'curve-style': 'bezier', 'target-arrow-shape': 'triangle', 'arrow-scale': 0.95,
      label: 'data(rotulo)', 'font-size': 11, 'font-family': '"Fira Sans", sans-serif', color: corVar('--tinta-2'),
      'text-opacity': 0, 'text-rotation': 'autorotate', 'min-zoomed-font-size': 9,
      'text-background-color': corVar('--folha'), 'text-background-opacity': 0.85, 'text-background-padding': 1 } },
    ...POLARIDADES.map((p) => ({ selector: `edge[pol = "${p}"]`, style: { 'line-color': corVar(`--pol-${p}`),
      'target-arrow-color': corVar(`--pol-${p}`), 'line-style': TRACO[p] || 'solid' } })),
    { selector: 'edge[sim = 1]', style: { 'target-arrow-shape': 'none' } },
    { selector: '.apagado', style: { opacity: 0.12 } },
    { selector: 'node.oculto', style: { display: 'none' } },
    { selector: 'edge.fora', style: { display: 'none' } },
    { selector: 'edge.rotulada', style: { 'text-opacity': 1 } },
    ...(opts.composto ? [{ selector: 'node[!regiao]', style: { 'text-max-width': 96 } },
      { selector: 'edge', style: { 'text-rotation': 'none', 'segment-radii': 8, 'radius-type': 'arc-radius' } }] : []),
  ];
  const cy = cytoscape({
    container: destino, pixelRatio: Math.max(1.5, window.devicePixelRatio), elements: els, minZoom: 0.1, maxZoom: 2.5, style: estilo,
    ...(opts.composto ? { userZoomingEnabled: false, userPanningEnabled: false, boxSelectionEnabled: false, autoungrabify: true } : {}),
    layout: opts.composto
      ? { name: 'preset' }
      : { name: 'cose', animate: false, randomize: false, nodeDimensionsIncludeLabels: true, nodeRepulsion: () => 900000,
          idealEdgeLength: () => 120, nodeOverlap: 30, gravity: 0.5, numIter: 2500, componentSpacing: 80,
          boundingBox: { x1: 0, y1: 0, w: Math.max(destino.clientWidth, 600) * 1.35, h: Math.max(destino.clientHeight, 400) * 1.35 } },
  });
  if (!opts.composto) {
    cy.fit(undefined, 44);
    if (cy.zoom() > 1.3) { cy.zoom(1.3); cy.center(); }
  } else if (!opts.externo) {
    const centros = opts.foco ? [opts.foco] : D.familia;
    destino._recompor = () => {
      if (cy.edges().length <= 24) cy.edges().addClass('rotulada');
      compor(cy, destino, new Set(todos), centros);
    };
    destino._recompor();
  }
  if (cy.edges().length <= 24) cy.edges().addClass('rotulada');
  let fixo = null;
  const destacar = (no) => {
    cy.elements().removeClass('apagado');
    if (cy.edges().length > 24) cy.edges().removeClass('rotulada');
    if (no) { cy.elements().not(no.closedNeighborhood()).addClass('apagado'); no.connectedEdges().addClass('rotulada'); }
  };
  if (opts.semDestaque) { cy.on('tap', 'node[!regiao]', (e) => opts.aoTocar?.(e.target.id())); destino._cy = cy; return cy; }
  cy.on('mouseover', 'node[!regiao]', (e) => destacar(e.target));
  cy.on('mouseout', 'node[!regiao]', () => destacar(fixo));
  cy.on('tap', 'node[!regiao]', (e) => { fixo = fixo && fixo.same(e.target) ? null : e.target; destacar(fixo); opts.aoTocar?.(e.target.id()); });
  cy.on('tap', (e) => { if (e.target === cy) { fixo = null; destacar(null); } });
  cy.on('dbltap', 'node[!regiao]', (e) => { location.hash = `#/lemas/${encodeURIComponent(e.target.id())}`; });
  destino._cy = cy;
  return cy;
}

function legendaCategorias() {
  return '<span class="leg-titulo">Categorias de leitura (não são resultados do texto):</span>' + (D.categorias || []).filter((c) => c.id !== 'familia').map((c) => `<span data-dica="${esc(c.descricao)}"><img class="icone-leg" src="icones/${esc(c.id)}.svg" alt="">${esc(c.descricao.split('(')[0].trim())}</span>`).join('');
}

function legendaGrafo() {
  return POLARIDADES.map((p) => `<span data-dica="${esc(polDef(p))}"><span class="traco" style="border-top-color:var(--pol-${p});border-top-style:${TRACO[p] || 'solid'}"></span>${p}</span>`).join('')
    + '<span><span class="no-amostra" style="border-color:var(--rubrica);background:var(--rubrica-fundo)"></span>lema da família</span><span>Relações simétricas sem seta.</span>';
}

/* ------------------------------------------------------------ mapa */

const filtroMapa = { pols: new Set(POLARIDADES), rel: '', modo: 'percurso', cena: 0 };

/* Onde cada categoria mora no percurso: uma página fixa, lida de cima para baixo. */
const REGIOES = [
  { id: 'divino', x: 800, y: 90, cols: 5, titulo: 'Deus e os nomes divinos' },
  { id: 'sentidos', x: 470, y: 300, cols: 3, titulo: 'Ouvir e ver' },
  { id: 'palavra', x: 1130, y: 250, cols: 4, titulo: 'Palavra e ensino' },
  { id: 'familia', x: 800, y: 520, cols: 4, dx: 240, titulo: '' },
  { id: 'pessoas', x: 130, y: 0, cols: 2, centrar: 560, titulo: 'Pessoas e grupos' },
  { id: 'mente', x: 1480, y: 0, cols: 2, centrar: 560, titulo: 'Outras operações do pensar' },
  { id: 'interior', x: 560, y: 720, cols: 4, titulo: 'Sedes interiores' },
  { id: 'consequencia', x: 1080, y: 720, cols: 4, titulo: 'Consequências' },
  { id: 'bloqueio', x: 560, y: 900, cols: 3, titulo: 'Fechamento' },
  { id: 'qualidade', x: 1080, y: 1020, cols: 5, titulo: 'Qualidades' },
  { id: 'conduta', x: 560, y: 1210, cols: 3, titulo: 'Conduta' },
  { id: 'coisas', x: 1480, y: 1020, cols: 1, titulo: 'Coisas da cena' },
];
const PASSO_X = 112, PASSO_Y = 108;

function posicoesPercurso() {
  const pos = {};
  for (const r of REGIOES) {
    const nomes = Object.keys(D.lemas).filter((n) => (D.lemas[n].categoria || 'outros') === r.id)
      .sort((a, b) => (D.lemas[b].n_passagens - D.lemas[a].n_passagens) || a.localeCompare(b));
    const dx = r.dx || PASSO_X;
    const linhas = Math.ceil(nomes.length / r.cols) || 1;
    const y0 = r.centrar ? r.centrar - ((linhas - 1) * PASSO_Y) / 2 : r.y;
    nomes.forEach((n, i) => {
      const lin = Math.floor(i / r.cols), col = i % r.cols;
      const naLinha = Math.min(r.cols, nomes.length - lin * r.cols);
      pos[n] = { x: r.x + (col - (naLinha - 1) / 2) * dx, y: y0 + lin * PASSO_Y };
    });
    if (r.titulo) pos[`rg-${r.id}`] = { x: r.x, y: y0 - 74 };
  }
  return pos;
}

const pergunta = (id) => D.perguntas.find((p) => p.id === id);
const lado = (h) => (isFam(h.de) ? h.para : h.de);

/* As cenas do percurso. Cada uma mostra um tipo de relação; a legenda vem dos dados. */
function cenas() {
  const c = D.contagens;
  const porLema = D.familia.map((f) => `${D.lemas[f].lema_gr} ${c.por_lema[f] || 0}`).join(', ');
  const sentidos = D.hops.filter((h) => h.rel === 'ASSOCIA_SE_A' && D.lemas[lado(h)]?.categoria === 'sentidos');
  const neg = sentidos.filter((h) => h.polaridade === 'negada').length;
  return [
    { titulo: 'A família σύνεσις', hops: [],
      texto: `Quatro palavras gregas, ${c.ocorrencias} ocorrências em ${c.recortes} passagens (${porLema}). Elas ficam no centro; nas cenas seguintes aparecem em volta delas os lemas que a gramática do texto liga a cada uma.`,
      link: ['#/perfil', 'Perfil do entendimento'] },
    { titulo: 'Quem concede e quem oculta', hops: D.hops.filter((h) => h.rel === 'CONCEDE' || h.rel === 'REMOVE'),
      texto: `Concede — ${pergunta('concede').resposta} Remove ou oculta — ${pergunta('remove').resposta}`, link: ['#/perguntas/concede', 'Ler os trechos'] },
    { titulo: 'Quem entende', hops: D.hops.filter((h) => h.rel === 'EXERCE'), texto: pergunta('exerce').resposta, link: ['#/perguntas/exerce', 'Ler os trechos'] },
    { titulo: 'Ouvir, ver e entender', hops: sentidos,
      texto: `Ouvir e ver aparecem ${plural(sentidos.length, 'vez', 'vezes')} junto do entender; em ${neg} delas a oração nega o entender: vendo, não veem; ouvindo, não entendem.`,
      link: ['#/configuracoes/ouvir_sem_entender', 'Abrir a configuração'] },
    { titulo: 'O que se entende', hops: D.hops.filter((h) => h.rel === 'APREENDE'), texto: pergunta('apreende').resposta, link: ['#/perguntas/apreende', 'Ler os trechos'] },
    { titulo: 'Onde o entender se dá', hops: D.hops.filter((h) => h.rel === 'RESIDE_EM'), texto: `${pergunta('reside').resposta} Em segunda ordem, o endurecimento que impede o entender também está no coração.`, link: ['#/perguntas/reside', 'Ler os trechos'] },
    { titulo: 'O que fecha o entender', hops: D.hops.filter((h) => h.rel === 'IMPEDIDO_POR'), texto: pergunta('impede').resposta, link: ['#/perguntas/impede', 'Ler os trechos'] },
    { titulo: 'O que se segue', hops: D.hops.filter((h) => h.rel === 'RESULTA_EM'), texto: pergunta('produz').resposta, link: ['#/perguntas/produz', 'Ler os trechos'] },
    { titulo: 'O mapa inteiro', hops: D.hops,
      texto: `A página inteira: ${c.relacoes} relações entre ${c.lemas} lemas. Toque num desenho para ler o lema; na Rede livre é possível aproximar e arrastar. O desenho de cada nó indica uma categoria de leitura, escolhida para orientar o olhar; não é conceito do texto e não entra na análise.`,
      link: ['#/proposicoes', 'Ler as proposições'] },
  ];
}

function renderMapa(arg) {
  const m = /^cena-(\d+)$/.exec(arg || '');
  if (m) { filtroMapa.modo = 'percurso'; filtroMapa.cena = +m[1] - 1; }
  const rels = Object.keys(D.template.relacoes);
  const percurso = filtroMapa.modo === 'percurso';
  $('#filtros-mapa').innerHTML = `
    <div class="grupo-filtro" role="group" aria-label="Modo"><span>Ver</span>
      <button class="chip" data-modo="percurso" aria-pressed="${percurso}">Percurso ilustrado</button>
      <button class="chip" data-modo="rede" aria-pressed="${!percurso}">Rede livre</button></div>
    ${percurso ? '' : `<div class="grupo-filtro"><span>Polaridade</span>${POLARIDADES.map((p) => `<button class="chip" data-pol="${p}" aria-pressed="${filtroMapa.pols.has(p)}">${p}</button>`).join('')}</div>
    <label class="campo"><span>Relação</span><select id="filtro-rel"><option value="">todas</option>${rels.map((r) => `<option value="${r}"${filtroMapa.rel === r ? ' selected' : ''}>${esc(relRotulo(r))}</option>`).join('')}</select></label>`}`;
  $$('[data-modo]', $('#filtros-mapa')).forEach((b) => b.addEventListener('click', () => { filtroMapa.modo = b.dataset.modo; renderMapa(); }));
  $$('[data-pol]', $('#filtros-mapa')).forEach((b) => b.addEventListener('click', () => {
    const p = b.dataset.pol;
    if (filtroMapa.pols.has(p) && filtroMapa.pols.size > 1) filtroMapa.pols.delete(p); else filtroMapa.pols.add(p);
    renderMapa();
  }));
  $('#filtro-rel')?.addEventListener('change', (e) => { filtroMapa.rel = e.target.value; renderMapa(); });
  $('#legenda-mapa').innerHTML = `${legendaGrafo()}<span class="leg-quebra"></span>${legendaCategorias()}`;
  if (!percurso) {
    const hops = D.hops.filter((h) => filtroMapa.pols.has(h.polaridade) && (!filtroMapa.rel || h.rel === filtroMapa.rel));
    $('#mapa-lado').innerHTML = '<p class="vazio">Selecione um nó.</p>';
    montarGrafo($('#grafo-mapa'), hops, { aoTocar: ladoMapa });
    return;
  }
  const cy = montarGrafo($('#grafo-mapa'), D.hops, {
    todosNos: true, composto: true, externo: true, semDestaque: true,
    aoTocar: (n) => { $('#mapa-no').innerHTML = noResumo(n); },
  });
  if (cy) mostrarCena(cy, filtroMapa.cena, false);
}

function mostrarCena(cy, i, animar = true) {
  const lista = cenas();
  i = Math.max(0, Math.min(lista.length - 1, i));
  filtroMapa.cena = i;
  if (location.hash.startsWith('#/mapa')) history.replaceState(null, '', `#/mapa/cena-${i + 1}`);
  const cena = lista[i];
  const ids = new Set(cena.hops.map((h) => `${h.de}|${h.rel}|${h.para}|${h.polaridade}`));
  const geral = i === lista.length - 1;
  const nos = new Set([...D.familia, ...cena.hops.flatMap((h) => [h.de, h.para])]);
  const marcar = () => cy.batch(() => {
    cy.edges().forEach((e) => {
      const d = e.data();
      const k = `${e.source().id()}|${d.rel}|${e.target().id()}|${d.pol}`;
      e.toggleClass('fora', !ids.has(k));
      e.toggleClass('rotulada', ids.has(k) && cena.hops.length <= 40);
    });
  });
  const destino = cy.container();
  destino._recompor = () => { marcar(); compor(cy, destino, nos, D.familia, { geral }); };
  marcar();
  compor(cy, destino, nos, D.familia, { animar, geral });
  $('#mapa-lado').innerHTML = `<div class="cena">
      <h2 class="cena-titulo">${esc(cena.titulo)}</h2>
      <p class="cena-texto">${esc(cena.texto)}</p>
      <p><a href="${cena.link[0]}">${esc(cena.link[1])}</a></p>
      <div class="cena-nav">
        <button class="botao secundario" type="button" data-cena="${i - 1}" ${i === 0 ? 'disabled' : ''}>Anterior</button>
        <button class="botao" type="button" data-cena="${i + 1}" ${i === lista.length - 1 ? 'disabled' : ''}>Próxima cena</button>
        <span class="cena-pos" aria-label="Cena ${i + 1} de ${lista.length}">${i + 1} / ${lista.length}</span>
      </div>
      <ol class="cena-lista">${lista.map((c2, k) => `<li><button type="button" data-cena="${k}" ${k === i ? 'aria-current="true"' : ''}>${esc(c2.titulo)}</button></li>`).join('')}</ol>
      <div id="mapa-no" aria-live="polite"></div>
    </div>`;
  $$('[data-cena]', $('#mapa-lado')).forEach((b) => b.addEventListener('click', () => mostrarCena(cy, +b.dataset.cena)));
}

function noResumo(n) {
  const l = D.lemas[n];
  if (!l) return '';
  const hs = ix.hopsLema.get(n) || [];
  const cat = (D.categorias || []).find((c) => c.id === l.categoria);
  return `<div class="no-resumo"><div class="cabeca-lema"><span class="grande${l.familia ? ' fam' : ''}" lang="grc" style="font-size:1.5rem">${esc(l.lema_gr)}</span><span class="translit">${esc(glosaCurta(n))}</span></div>
    ${cat && !l.familia ? `<p class="meta">Categoria de leitura: ${esc(cat.descricao.split('(')[0].trim())}</p>` : ''}
    <p class="definicao" style="font-size:1rem">${esc(l.definicao)}</p>
    <p class="meta">${plural(hs.length, 'relação', 'relações')} em ${esc(refsDeHops(hs).join('; '))} · <a href="#/lemas/${encodeURIComponent(n)}">Abrir o lema</a></p></div>`;
}

function ladoMapa(n) {
  $('#mapa-lado').innerHTML = noResumo(n);
}

/* ------------------------------------------------------------ perfil */

function perfilDe(centros, pols) {
  const secoes = new Map();
  D.hops.forEach((h) => {
    if (!pols.has(h.polaridade)) return;
    const naDe = centros.has(h.de), naPara = centros.has(h.para);
    if (!naDe && !naPara) return;
    let lado;
    if (naDe && naPara) { if (h.de === h.para) return; lado = h.lema === h.de ? 'de' : 'para'; } else lado = naDe ? 'de' : 'para';
    const outro = lado === 'de' ? h.para : h.de;
    const k = `${h.rel}|${D.template.relacoes[h.rel]?.simetrica ? '*' : lado}`;
    if (!secoes.has(k)) secoes.set(k, new Map());
    const s = secoes.get(k);
    if (!s.has(outro)) s.set(outro, []);
    s.get(outro).push(h);
  });
  return secoes;
}

function htmlPerfil(centros, pols) {
  const secoes = perfilDe(centros, pols);
  const partes = [];
  for (const [rel, lado, titulo] of SECOES) {
    const s = secoes.get(`${rel}|${lado}`);
    if (!s) continue;
    const linhas = [...s.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
    const total = linhas.reduce((t, [, hs]) => t + hs.length, 0);
    partes.push(`<section class="perfil-secao"><h2>${esc(titulo)} <small data-dica="${esc(relDef(rel))}">${esc(relRotulo(rel))} · ${plural(total, 'relação', 'relações')}</small></h2>
      ${linhas.map(([outro, hs]) => {
        const cont = POLARIDADES.map((p) => [p, hs.filter((h) => h.polaridade === p).length]).filter(([, n]) => n);
        return `<details class="vizinho"><summary>${lemaLink(outro)} <span class="refs">${esc(refsDeHops(hs).join('; '))}</span>
            <span class="conta">${cont.map(([p, n]) => selo(p, `${n} ${p}`)).join(' ')}</span></summary>
          <div class="glosas-lista">${glosas(itensDeHops(hs.map((h) => h.id)))}</div></details>`;
      }).join('')}</section>`);
  }
  return partes.join('') || '<p class="vazio">Nenhuma relação com estes filtros.</p>';
}

const filtroPerfil = { alvo: 'familia', pols: new Set(POLARIDADES) };

function renderPerfil(alvo) {
  if (alvo && (alvo === 'familia' || isFam(alvo))) filtroPerfil.alvo = alvo;
  const opcoes = [['familia', 'toda a família'], ...D.familia.map((f) => [f, D.lemas[f].lema_gr])];
  $('#filtros-perfil').innerHTML = `
    <div class="grupo-filtro"><span>Lema</span>${opcoes.map(([v, t]) => `<a class="chip" href="#/perfil/${v}" aria-current="${filtroPerfil.alvo === v}"><span ${v === 'familia' ? '' : 'lang="grc"'}>${esc(t)}</span></a>`).join('')}</div>
    <div class="grupo-filtro"><span>Polaridade</span>${POLARIDADES.map((p) => `<button class="chip" data-pol="${p}" aria-pressed="${filtroPerfil.pols.has(p)}">${p}</button>`).join('')}</div>`;
  $$('[data-pol]', $('#filtros-perfil')).forEach((b) => b.addEventListener('click', () => {
    const p = b.dataset.pol;
    if (filtroPerfil.pols.has(p) && filtroPerfil.pols.size > 1) filtroPerfil.pols.delete(p); else filtroPerfil.pols.add(p);
    renderPerfil();
  }));
  $('#perfil').innerHTML = htmlPerfil(new Set(filtroPerfil.alvo === 'familia' ? D.familia : [filtroPerfil.alvo]), filtroPerfil.pols);
}

/* ------------------------------------------------------------ lemas */

let lemaAtual = null;
const normTxt = (s) => (s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

function renderListaLemas() {
  const termo = normTxt($('#busca-lemas').value);
  const nomes = Object.keys(D.lemas).filter((n) => !termo || [n, D.lemas[n].lema_gr, D.lemas[n].glosa].some((x) => normTxt(x).includes(termo)));
  const item = (n) => `<li><button data-lema="${esc(n)}" ${n === lemaAtual ? 'aria-current="true"' : ''}>
      <span><span class="grego" lang="grc">${esc(D.lemas[n].lema_gr)}</span> <small>${esc(glosaCurta(n))}</small></span>
      <small>${D.lemas[n].n_passagens}</small></button></li>`;
  const fam = nomes.filter(isFam);
  const resto = nomes.filter((n) => !isFam(n)).sort((a, b) => D.lemas[b].n_passagens - D.lemas[a].n_passagens || a.localeCompare(b));
  $('#lista-lemas').innerHTML = (fam.length ? `<li class="grupo">Família <span lang="grc">σύνεσις</span></li>${fam.map(item).join('')}` : '')
    + (resto.length ? `<li class="grupo">Por nº de passagens</li>${resto.map(item).join('')}` : '') || '<li class="vazio">Nenhum lema encontrado.</li>';
  $$('[data-lema]', $('#lista-lemas')).forEach((b) => b.addEventListener('click', () => { location.hash = `#/lemas/${encodeURIComponent(b.dataset.lema)}`; }));
}

function renderLema(n) {
  if (!n || !D.lemas[n]) n = 'syniemi';
  lemaAtual = n;
  renderListaLemas();
  const l = D.lemas[n];
  const hs = ix.hopsLema.get(n) || [];
  const nomeGrupo = (g) => D.grupos.find((x) => x.id === g)?.nome || g;
  $('#detalhe-lema').innerHTML = `
    <div class="cabeca-lema"><span class="grande${l.familia ? ' fam' : ''}" lang="grc">${esc(l.lema_gr)}</span>
      <span class="translit">${esc(n)}</span>${l.codigo ? `<span class="meta">Strong ${esc(l.codigo)}</span>` : ''}</div>
    <p class="meta">Na Almeida: ${esc(l.glosa)}</p>
    <p class="definicao">${esc(l.definicao)}</p>
    <p><span class="selo-ia" tabindex="0" data-dica="Definição escrita por IA só a partir das relações do corpus, sem léxicos; corrigida em parte na revisão; ainda sem revisão do pesquisador.">definição gerada por IA · a revisar</span></p>
    <div class="trans-linha"><span>${plural(l.n_passagens, 'passagem', 'passagens')}</span><span>${plural(hs.length, 'relação', 'relações')}</span>
      <span>Livros: ${esc(l.livros.join(', '))}</span><span>${esc(l.grupos.map(nomeGrupo).join('; '))}</span></div>
    ${l.familia ? `<p><a href="#/perfil/${n}">Perfil completo deste lema</a></p>` : ''}
    <h2>Relações em volta</h2>
    <div class="grafo" id="grafo-lema" role="img" aria-label="Relações em volta do lema"></div>
    <div class="legenda">${legendaGrafo()}</div>
    ${htmlPerfil(new Set([n]), new Set(POLARIDADES))}`;
  montarGrafo($('#grafo-lema'), hs, { foco: n, composto: true });
}

/* ------------------------------------------------------------ passagens */

let passagemAtual = null;

function renderListaPassagens() {
  const livros = unicos(D.recortes.map((r) => r.livro));
  const i = D.recortes.findIndex((r) => r.id === passagemAtual);
  const ant = D.recortes[i - 1], prox = D.recortes[i + 1];
  $('#lista-passagens').innerHTML = `<label class="campo"><span>Passagem</span><select id="sel-passagem">
    ${livros.map((l) => `<optgroup label="${esc(D.recortes.find((r) => r.livro === l).livro_nome)}">${D.recortes.filter((r) => r.livro === l).map((r) => `<option value="${esc(r.id)}"${r.id === passagemAtual ? ' selected' : ''}>${esc(r.referencia)} · ${esc(r.ocorrencias.map((o) => o.forma_gr).join(' · '))}</option>`).join('')}</optgroup>`).join('')}
    </select></label>
    <span class="vizinhas">${ant ? `<a class="chip" href="#/passagens/${encodeURIComponent(ant.id)}">← ${esc(ant.referencia)}</a>` : ''}
      ${prox ? `<a class="chip" href="#/passagens/${encodeURIComponent(prox.id)}">${esc(prox.referencia)} →</a>` : ''}</span>`;
  $('#sel-passagem').addEventListener('change', (e) => { location.hash = `#/passagens/${encodeURIComponent(e.target.value)}`; });
}

function renderPassagem(id) {
  if (!id || !ix.recorte.has(id)) id = D.recortes[0].id;
  passagemAtual = id;
  renderListaPassagens();
  const r = ix.recorte.get(id);
  const itens = D.itens.filter((i) => i.recorte === id);
  const formas = r.ocorrencias.map((o) => o.forma_gr);
  const blocos = r.ocorrencias.map((o) => {
    const its = itens.filter((i) => i.ref === o.ref && i.forma_gr === o.forma_gr);
    const p = its[0];
    return `<div class="ocorrencia-cab"><h2>${esc(o.ref)} · <span lang="grc" class="rubrica">${esc(o.forma_gr)}</span> · “${esc(p?.termo || '')}”</h2> ${p ? selo(p.polaridade) : ''}</div>
      <p class="meta">Lema ${lemaLink(o.lema)} · Strong ${esc(o.codigo)} · morfologia ${esc(o.morfologia)} · ${plural(its.length, 'relação', 'relações')}</p>
      ${glosas(its, { semTexto: true })}`;
  }).join('');
  $('#detalhe-passagem').innerHTML = `
    <div class="passagem-cab"><h1>${esc(r.referencia)}</h1><p class="meta">${esc(r.livro_nome)} · toque numa glosa, ou passe o ponteiro, para ver no texto o trecho que a sustenta.</p></div>
    <div class="passagem-corpo"><div class="passagem-texto">
    <div class="texto-fixo" id="texto-passagem">
      <div class="bilingue">
        <div><p class="rotulo">Almeida Original</p><p class="texto" lang="pt" id="txt-pt">${esc(r.leitura)}</p></div>
        <div><p class="rotulo">Textus Receptus</p><p class="texto" lang="grc" id="txt-gr">${marcarForma(r.gr, formas)}</p></div>
      </div>
    </div>
    <details><summary>Contexto (${esc(r.contexto_referencia)})</summary>
      <div class="bilingue"><div><p class="texto" lang="pt">${esc(r.contexto_leitura)}</p></div>
      <div><p class="texto" lang="grc">${marcarForma(r.contexto_gr, formas)}</p></div></div></details>
    <p class="meta">Grego do Textus Receptus sem acentos, como no módulo CrossWire; as formas da família estão rubricadas.</p>
    </div><aside class="passagem-margem" aria-label="Glosas: as relações de cada ocorrência">${blocos}</aside></div>`;
  const texto = $('#texto-passagem');
  const focar = (it) => {
    if (!it) {
      $('#txt-pt').innerHTML = esc(r.leitura); $('#txt-gr').innerHTML = marcarForma(r.gr, formas);
      texto.classList.remove('foco-trecho'); return;
    }
    $('#txt-pt').innerHTML = marcarTrecho(r.leitura, it.trecho_leitura);
    $('#txt-gr').innerHTML = marcarTrecho(r.gr, it.trecho_gr, formas);
    requestAnimationFrame(() => texto.classList.add('foco-trecho'));
    if (matchMedia('(max-width: 860px)').matches) {
      const r0 = texto.getBoundingClientRect();
      if (r0.bottom < 60 || r0.top > innerHeight) texto.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  };
  $$('.glosa-entrada', $('#detalhe-passagem')).forEach((g) => {
    const it = ix.item.get(g.dataset.item);
    g.addEventListener('mouseenter', () => focar(it));
    g.addEventListener('mouseleave', () => focar(null));
    g.addEventListener('focusin', () => focar(it));
    g.addEventListener('click', (e) => { if (!e.target.closest('a, summary')) focar(it); });
  });
}

/* ------------------------------------------------------------ método */

function renderMetodo() {
  const c = D.contagens;
  const porRel = new Map();
  D.hops.forEach((h) => porRel.set(h.rel, (porRel.get(h.rel) || 0) + 1));
  $('#metodo').innerHTML = `
    <h1>Método e protocolo</h1>
    <p class="lead">${esc(D.projeto.descricao)}</p>
    <h2>Decisões que sustentam o mapa</h2>
    <ul>
      <li><b>Os nós são lemas gregos do próprio texto.</b> Conceitos teológicos (iluminação, endurecimento judicial) não são nós: quando existem, aparecem como padrões de relações, e podem ser examinados em <a href="#/configuracoes">Configurações</a>.</li>
      <li><b>As definições vêm só do uso no corpus</b>, sem léxicos (BDAG, Louw-Nida, Strong), grego clássico, filosofia ou teologia sistemática.</li>
      <li><b>As relações são gramaticais.</b> Cada uma tem um marcador verificável no grego: caso, preposição, conjunção, oração final, paralelismo.</li>
      <li><b>Cada relação guarda o trecho</b> português e grego que a fundamenta, copiado literalmente e conferido por programa.</li>
      <li><b>A polaridade separa entender de não entender.</b> É gramatical: a oração afirma, nega, pergunta ou ordena. É da ocorrência, não da relação.</li>
      <li><b>Termo implícito</b> só quando a gramática o exige: agente do passivo divino, sujeito oculto, referente de pronome.</li>
      <li><b>Unidade de análise:</b> o recorte. Palavras que estão só no contexto servem para identificar referentes e não viram nós.</li>
      <li><b>Primeira e segunda ordem.</b> A relação de primeira ordem toca um lema da família; a de segunda ordem está dentro do conteúdo ou da circunstância do entender (o endurecimento reside no coração). Cada relação conta uma vez por ocorrência.</li>
    </ul>
    <h2>Relações</h2>
    <table><thead><tr><th>Relação</th><th>Definição no template</th><th class="num">Nº</th></tr></thead><tbody>
      ${Object.entries(D.template.relacoes).map(([k, r]) => `<tr><td><b>${esc(r.rotulo)}</b><br><span class="meta">${esc(k)}</span></td><td>${esc(r.definicao)}</td><td class="num">${porRel.get(k) || 0}</td></tr>`).join('')}
    </tbody></table>
    <h2>Polaridade</h2>
    <table><tbody>${POLARIDADES.map((p) => `<tr><td>${selo(p)}</td><td>${esc(polDef(p))}</td></tr>`).join('')}</tbody></table>

    <h2>Protocolo</h2>
    <ol>
      <li><b>Corpus.</b> Os termos foram localizados pelos números de Strong no Textus Receptus (<span lang="grc">σύνεσις</span> G4907, <span lang="grc">συνίημι</span> G4920, <span lang="grc">συνετός</span> G4908, <span lang="grc">ἀσύνετος</span> G801): ${c.ocorrencias} ocorrências em ${c.recortes} recortes. Versículos contíguos formam um só recorte; cada recorte traz três versículos de contexto.</li>
      <li><b>Anotação.</b> O synesis-coder anotou cada recorte com o modelo DeepSeek V4 Pro, seguindo as instruções escritas no template (campo por campo, com exemplos certos e errados).</li>
      <li><b>Conferência por programa.</b> Toda ocorrência tem relação; toda relação passa pelo lema da ocorrência; nenhum pronome é nó; todo nó está no recorte ou é marcado implícito; todo trecho é cópia literal.</li>
      <li><b>Revisão manual em cinco rodadas</b>, com ${c.revisoes} correções registradas, cada uma com o motivo. A quinta leu todas as relações contra as regras do template; com ela, as relações anotadas passaram de 186 para 145. Cada glosa mostra se foi corrigida e por quê.</li>
      <li><b>Ontologia.</b> As definições dos ${c.lemas} lemas foram escritas por IA a partir das relações e corrigidas onde afirmavam relação inexistente. Ainda não foram revisadas pelo pesquisador.</li>
    </ol>

    <h2>Reaplicar e conferir</h2>
    <p>O protocolo de anotação está inteiro no template. As relações podem ser baixadas com a referência, o grego, a cadeia e a evidência; o texto da Almeida fica fora, porque não é redistribuível.</p>
    <div class="downloads">
      <a class="botao secundario" href="relacoes.csv" download>Relações (CSV)</a>
      <a class="botao secundario" href="relacoes.json" download>Relações (JSON)</a>
      <a class="botao secundario" href="synesis_nt.synt" download>Template de anotação (.synt)</a>
    </div>
    <h2>Contestar uma relação</h2>
    <p>Toda glosa tem o link <i>Contestar esta relação</i>. Ele abre um registro público no repositório do projeto, já preenchido com a passagem, a cadeia e a evidência; basta dizer o que está errado e por quê, com o grego. A contestação aceita entra na próxima rodada de revisão, com o motivo.</p>

    <h2>Limites</h2>
    <ul>
      <li><b>O mapa não é a Escritura.</b> É uma representação analítica: outra unidade de recorte, outro conjunto de relações ou outra regra de nó dariam outro mapa.</li>
      <li><b>Contagens pequenas.</b> ${c.ocorrencias} ocorrências em ${c.livros} livros. Diferenças entre conjuntos de escritos descrevem o corpus; não são tendência.</li>
      <li><b>Uma família de palavras.</b> <span lang="grc">γινώσκω</span>, <span lang="grc">νοῦς</span>, <span lang="grc">διάνοια</span> e outros termos do conhecer ficam fora. Ausência da família não é ausência do tema.</li>
      <li><b>Polaridade por ocorrência.</b> Em “para que não entendam e se convertam”, a negação alcança os dois termos; o grafo sozinho não registra isso, a evidência sim.</li>
      <li><b>Grego sem acentos</b>, como no módulo CrossWire do Textus Receptus.</li>
      <li><b>Septuaginta</b> fica para uma fase seguinte.</li>
    </ul>
    <h2>Fontes e direitos</h2>
    <ul>
      <li>Grego: Textus Receptus (1550/1894), módulo CrossWire TR 3.2, CC BY-NC-SA 4.0. Números de Strong e morfologia de Robinson do mesmo módulo.</li>
      <li>Português: Almeida Original, © 2026 Sociedade Bíblica do Brasil e Luiz Henrique Menezes Fernandes. Citada em poucas passagens, para estudo.</li>
    </ul>
    <p class="meta">Projeto ${esc(D.projeto.nome)} · versão ${esc(D.projeto.versao)} · ${esc(D.projeto.autor)} · dados de ${esc(D.gerado_em)}.</p>`;
}

/* ------------------------------------------------------------ navegação */

const renderizadas = new Set();

function rota() {
  let partes = (location.hash || '#/panorama').replace(/^#\/?/, '').split('/');
  if (partes[0] === 'nt') partes = partes.slice(1);                       // endereços antigos
  const mapa = { lema: 'lemas', passagem: 'passagens' };
  const tela = mapa[partes[0]] || partes[0] || 'panorama';
  const arg = partes[1] ? decodeURIComponent(partes.slice(1).join('/')) : '';
  if (!document.getElementById(`tela-${tela}`)) { location.hash = '#/panorama'; return; }
  $$('.tela').forEach((s) => { s.hidden = s.id !== `tela-${tela}`; });
  $$('#navegacao a').forEach((a) => (a.dataset.tela === tela ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  $('#trilho').classList.remove('aberto');
  $('#menu-botao').setAttribute('aria-expanded', 'false');
  const titulo = $(`#navegacao a[data-tela="${tela}"]`)?.textContent || '';
  document.title = `${titulo ? titulo + ' — ' : ''}Synesis · o entendimento no Novo Testamento`;
  const uma = (nome, f) => { if (!renderizadas.has(nome)) { f(); renderizadas.add(nome); } };
  if (tela === 'panorama') uma('panorama', renderPanorama);
  if (tela === 'perguntas') renderPerguntas(arg);
  if (tela === 'proposicoes') uma('proposicoes', renderProposicoes);
  if (tela === 'configuracoes') renderConfiguracoes(arg);
  if (tela === 'matriz') uma('matriz', renderMatriz);
  if (tela === 'caminhos') renderCaminhos(arg);
  if (tela === 'mapa') { if (arg || !renderizadas.has('mapa')) renderMapa(arg); renderizadas.add('mapa'); }
  if (tela === 'perfil') renderPerfil(arg || undefined);
  if (tela === 'lemas') renderLema(arg || lemaAtual);
  if (tela === 'passagens') renderPassagem(arg || passagemAtual);
  if (tela === 'metodo') uma('metodo', renderMetodo);
  window.scrollTo(0, 0);
}

async function iniciar() {
  ligarDicas();
  $('#busca-lemas').addEventListener('input', renderListaLemas);
  $('#menu-botao').addEventListener('click', () => {
    const aberto = $('#trilho').classList.toggle('aberto');
    $('#menu-botao').setAttribute('aria-expanded', String(aberto));
  });
  $('#form-caminhos').addEventListener('submit', (e) => {
    e.preventDefault();
    location.hash = `#/caminhos/${$('#caminho-de').value}..${$('#caminho-ate').value}`;
  });
  try {
    const r = await fetch('dados.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error(`dados.json: HTTP ${r.status}`);
    D = await r.json();
  } catch (e) {
    $('#principal').innerHTML = `<p class="aviso">Não foi possível carregar os dados (${esc(e.message)}). Recarregue a página.</p>`;
    return;
  }
  indexar();
  const c = D.contagens;
  $('#estado').textContent = `Anotação por IA (DeepSeek V4 Pro), conferida por programa e corrigida à mão em cinco revisões (${c.revisoes} correções). Definições dos lemas por IA, sem revisão do pesquisador. Dados de ${D.gerado_em}.`;
  $('#rodape-fontes').innerHTML = 'Grego: Textus Receptus, CrossWire TR 3.2 (CC BY-NC-SA 4.0). Português: Almeida Original, © 2026 Sociedade Bíblica do Brasil e Luiz Henrique Menezes Fernandes, citada para estudo. Anotação na linguagem <a href="https://synesis-lang.org">Synesis</a>.';
  $('#rodape-versao').textContent = `${D.projeto.nome} · versão ${D.projeto.versao} · ${D.projeto.autor} · ${c.relacoes} relações · ${c.lemas} lemas · dados de ${D.gerado_em}.`;
  addEventListener('hashchange', rota);
  rota();
}

iniciar();
