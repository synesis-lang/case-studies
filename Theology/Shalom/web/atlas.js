'use strict';

// Native panel and standalone study share one renderer, with isolated controls.
function criarAtlas(D, root = document, { ficha = false } = {}) {
const painel = root !== document;
const $ = s => root.querySelector(s);
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths = {
 map:'M6 6l12 2M6 6l5 13m7-11-7 11 M9 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M21 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M14 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 compass:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M17 7l-3 7-7 3 3-7z',
 grid:'M3 3h18v18H3z M3 9h18M3 15h18M9 3v18M15 3v18',
 book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.01',
 down:'m6 9 6 6 6-6',prev:'m15 6-6 6 6 6',next:'m9 6 6 6-6 6',close:'m6 6 12 12M18 6 6 18',
 arrow:'M3 12h18m-7-7 7 7-7 7',expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
 layers:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 kyrios:'M2 6l5 5 5-8 5 8 5-5-3 12H5zM6 21h12',
 theos:'M12 1Q13 11 23 12 13 13 12 23 11 13 1 12 11 11 12 1ZM4 4l3 3m13-3-3 3M4 20l3-3m13 3-3-3',
 iesous:'M10 2h4v5h5v4h-5v11h-4V11H5V7h5z',
 poroo:'M12 21C9 18 2 14 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 6-7 10-10 13ZM12 7l-2 5h4l-2 5',
 kammyo:'M2 8q10 12 20 0M5 11l-2 3m6-1-1 4m7-4 1 4m3-6 2 3',
 pachyno:'M2 6h20M2 18h20M4 10h16v4H4z',
 krypto:'M3 3l18 18M9 5q7-2 13 7l-3 4M6 6l-4 6q6 9 15 6M9 9a4 4 0 0 0 6 6',
 skotizo:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12zM17 3v6m-3-3h6',
 kardia:'M12 21C9 18 2 14 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 6-7 10-10 13Z',
 nous:'M7 21v-3C-1 9 6 2 12 2q7 0 7 7l3 5h-4v4h-5v3M9 9a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
 karpophoreo:'M12 22v-7Q1 16 2 5q10 0 10 10Q12 3 22 2q1 11-10 13',
 epignosis:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
 existemi:'M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 epistrepho:'M4 10a8 8 0 1 1 2 8M4 3v7h7',
 aphiemi:'M2 16l6-3h8q3 2 0 4h-6m6 0 6-4q1 2-1 4l-7 4H8l-6-1M12 10Q3 4 9 2l3 2 3-2q6 2-3 8',
 iaomai:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
 harpazo:'M3 5h10l-4-4m4 4L9 9M3 15h18m-6-6 6 6-6 6',
 more:'M4 12h.1M12 12h.1M20 12h.1'
};
function icon(name,size=18){
 return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
}
const views={mapa:['map','Mapa semântico'],explorar:['compass','Explorar'],comparar:['grid','Comparar'],evidencias:['book','Evidências']};
const presentes=new Set(D.recortes.map(r=>r.livro));
const books=Object.fromEntries(D.livros.filter(l=>presentes.has(l.id)).map(l=>[l.id,l.nome]));
const questions={
 CONCEDE:'Quem dá ou faz?',DESEJA:'Quem deseja ou pergunta?',ANUNCIA:'Quem anuncia?',PROCEDE_DE:'De onde procede?',
 IMPEDIDO_POR:'O que impede?',REMOVE:'Quem tira ou desfaz?',RESULTA_EM:'O que se segue?',DIRIGE_SE_A:'A quem se dirige?',
 INCIDE_SOBRE:'O que se paga, completa ou oferece?',EXERCE:'Quem tem ou pratica?',RESIDE_EM:'Onde está?',MEIO_DE:'De que é modo ou meio?',
 ASSOCIA_SE_A:'A que se associa?',OPOE_SE_A:'A que se opõe?',QUALIFICA:'O que qualifica?'
};
const colors={CONCEDE:'#117860',PROCEDE_DE:'#117860',IMPEDIDO_POR:'#b54632',REMOVE:'#b54632',RESIDE_EM:'#7253a5',RESULTA_EM:'#295fad',MEIO_DE:'#146c82',DESEJA:'#a8701c',ANUNCIA:'#a8701c',DIRIGE_SE_A:'#295fad',INCIDE_SOBRE:'#7a4b2a'};
const color=r=>colors[r]||'#2f6962';
const L=D.lemas, family=n=>D.familia.includes(n), gr=n=>`<span lang="he" dir="rtl">${esc(L[n].gr)}</span><i class="tr">${esc(L[n].tr)}</i>`;
const gloss=n=>L[n].glosa.split(',')[0], cap=t=>t.charAt(0).toUpperCase()+t.slice(1);
const names={};
const nameOf=n=>names[n]||cap(gloss(n));
const uniq=a=>Array.from(new Set(a)), count=a=>uniq(a.map(h=>h.recorte)).length;
const has=(h,n)=>h.de===n||h.para===n, other=(h,n)=>h.de===n?h.para:h.de;
const famOf=h=>family(h.de)?h.de:h.para;
const book=h=>h.ref.split(' ')[0], ref=h=>books[book(h)]+' '+h.ref.split(' ')[1].replace('.',':');
const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/:/g,'.');
const plural=(v,s,p=s+'s')=>v+' '+(v===1?s:p);
const H=D.hops;
let matrixKey='', recorteFiltro='', firstBook='Sl', secondBook='Is';
let view='mapa',lemma='',volume='',topic='',focus='tsedaqah',trail=[],compare='termos',query='',pol='',selected='',page=0,rows=[],groups=[],expanded=false;
function subset(){
 return H.filter(h=>(!volume||book(h)===volume)&&(view==='explorar' ? has(h,focus) : !lemma||has(h,lemma)));
}
function options(values,key){
 return Object.entries(values).map(([v,t])=>`<option value="${v}" ${key===v?'selected':''}>${esc(t)}</option>`).join('');
}
function dropdown(id,label,values,key,symbol=''){
 return `<label class="select">${symbol?icon(symbol):''}<select id="${id}" aria-label="${label}">${options(values,key)}</select>${icon('down',15)}</label>`;
}
const sorted=Object.keys(L).sort((a,b)=>nameOf(a).localeCompare(nameOf(b),'pt'));
function lemmas(list){return Object.fromEntries(list.map(n=>[n,L[n].tr+' · '+nameOf(n)]))}
function intro(){
 if(!painel) $('nav').innerHTML=Object.entries(views).map(([id,[i,label]])=>`<a href="#${id}" ${view===id?'aria-current="page"':''}>${icon(i)}${label}</a>`).join('');
 const title={mapa:'Shalom no Antigo Testamento',explorar:'Explorar conexões',comparar:'Comparar relações',evidencias:'Evidências textuais'}[view];
 const c=D.contagens;
 $('#intro').innerHTML=`<div><h1>${title}</h1><div class="meta">${c.ocorrencias} ocorrências <i></i> ${c.recortes} versículos <i></i> ${c.lemas} lemas <i></i> ${c.relacoes} relações</div></div>
 <div class="filters">${view==='explorar'?dropdown('focus','Termo central',lemmas(sorted),focus,'compass'):dropdown('lemma','Palavra da raiz',{'':'Toda a raiz',...lemmas(D.familia)},lemma,'layers')}
 ${view==='comparar'&&compare==='dupla'?'':dropdown('volume','Livro',{'':'Todos os livros',...books},volume,'book')}</div>`;
}
if(!painel){
$('#help').innerHTML=icon('help')+'<span>Como ler</span>';
$('#help').ariaLabel='Como ler';
$('#date').textContent='Dados de '+D.gerado_em.split('-').reverse().join('/');
}

const panorama=['CONCEDE','DESEJA','IMPEDIDO_POR','REMOVE','DIRIGE_SE_A','ASSOCIA_SE_A'];
const priorities=['yhwh','elohim'];
const rank=n=>priorities.includes(n)?priorities.indexOf(n):99;
function graphGroups(){
 const out=new Map();
 for(const h of rows){
  const center=view==='explorar'?focus:lemma||famOf(h);
  const n=other(h,center), r=h.rel;
  const reverse=r==='IMPEDIDO_POR';
  const left=reverse?h.de===center:h.para===center;
  const neg=r==='RESULTA_EM'&&h.polaridade==='negada';
  const id=[r,left,neg,n].join('/');
  if(!out.has(id))out.set(id,{n,r,left,neg,hops:[]});
  out.get(id).hops.push(h);
 }
 return Array.from(out.values()).sort((a,b)=>Number(b.left)-Number(a.left)||Number(a.neg)-Number(b.neg)||
 Object.keys(questions).indexOf(a.r)-Object.keys(questions).indexOf(b.r)||rank(a.n)-rank(b.n)||count(b.hops)-count(a.hops));
}
function verb(g){
 return g.r==='IMPEDIDO_POR'?'impede':D.relacoes[g.r].rotulo;
}
// A ficha usa as mesmas relações, cores, direções e agrupamentos do mapa principal.
function filtrosLema(){
 const todos=subset();
 const tipos=uniq(todos.map(h=>h.rel));
 const opcoes={'':`Todas as relações (${todos.length})`};
 if(temPanorama(todos))opcoes.panorama=`Panorama (${todos.filter(h=>panorama.includes(h.rel)).length})`;
 for(const r of tipos){
  const total=todos.filter(h=>h.rel===r).length;
  opcoes[r]=cap(verb({r}))+' ('+total+')';
 }
 return `<div class="toolbar ficha-toolbar"><h2>${icon('map',20)} Mapa semântico</h2>
  ${dropdown('relacao-lema','Filtrar relações do lema',opcoes,topic)}
  <a class="plain" href="#/explorar/${encodeURIComponent(focus)}">${icon('compass',16)} Explorar</a></div>`;
}
function temPanorama(hs){
 return hs.length>16 && hs.some(h=>panorama.includes(h.rel)) && hs.some(h=>!panorama.includes(h.rel));
}
function toolbar(){
 if(ficha)return filtrosLema();
 const explore=view==='explorar';
 const tabs={'':'Panorama',CONCEDE:'Quem dá',ASSOCIA_SE_A:'O que acompanha',IMPEDIDO_POR:'O que impede'};
 const otherTopics=Object.fromEntries(Object.entries(questions).filter(([r])=>!(r in tabs)));
 return `<div class="toolbar">${explore?`<button class="plain" data-action="back" ${trail.length?'':'disabled'}>${icon('prev')} Voltar</button>
 <div class="trail">${trail.slice(-2).map(n=>nameOf(n)+' › ').join('')}<strong>${nameOf(focus)}</strong></div>
 <button class="plain" data-action="find">${icon('search')} Buscar</button>`:
 `<div class="tabs">${Object.entries(tabs).map(([k,t])=>`<button data-topic="${k}" aria-pressed="${topic===k}">${t}</button>`).join('')}
 <label class="extra ${topic in tabs?'':'chosen'}">${topic in tabs?'Mais relações':questions[topic]}${icon('down',14)}
 <select aria-label="Mais relações" id="topic">${options({'':'Panorama',...otherTopics},topic)}</select></label></div>`}
 <button class="plain square" title="${expanded?'Restaurar':'Ampliar mapa'}" aria-label="${expanded?'Restaurar':'Ampliar mapa'}" data-action="expand">${icon(expanded?'close':'expand')}</button></div>`;
}
// Show adjacent assertions from one passage, never combining different recortes.
function contextMap(h){
 const near=H.filter(k=>k!==h&&h.recorte===k.recorte&&(has(k,h.de)||has(k,h.para))).sort((a,b)=>b.ordem-a.ordem);
 if(!near.length)return '';
 const link=k=>{
  const a=k.rel==='IMPEDIDO_POR'?k.para:k.de;
  const n=x=>`<button data-focus="${x}">${esc(nameOf(x))} ${gr(x)}</button>`;
  return `<div class="linkrow" style="--tone:${color(k.rel)}">${n(a)}<span>${verb({r:k.rel})}<i>${D.relacoes[k.rel].simetrica?'―':'⟶'}</i></span>${n(other(k,a))}</div>`;
 };
 return `<section class="context"><h2>No mesmo versículo · ${ref(h)}</h2>
 ${near.slice(0,3).map(link).join('')}
 ${near.length>3?`<button class="plain" data-rec="${h.recorte}">Ver todas as relações ${icon('next')}</button>`:''}</section>`;
}
function node(g){
 const n=g.n, active=g.hops.some(h=>h.id===selected);
 const img=paths[n]?icon(n,21):`<img width="22" height="22" alt="" src="${painel?'':'../web/'}icones/${L[n].categoria}.svg">`;
 return `<button class="term" style="--tone:${color(g.r)}" data-edge="${groups.indexOf(g)}" aria-pressed="${active}" title="${esc(L[n].glosa)} · ${plural(count(g.hops),'versículo')}">
 <span class="glyph">${img}</span><span class="word">${esc(nameOf(n))}<span class="hb">${gr(n)}</span></span><span class="number">${count(g.hops)}</span></button>`;
}
function medallion(){
 const n=view==='explorar'?focus:lemma||'shalom';
 return `<div class="medal ${L[n].gr.length>10?'long':''}"><div>${icon('book',27)}${!lemma&&view==='mapa'?'<small>Raiz de</small>':''}${gr(n)}<em>${esc(gloss(n))}</em></div></div>`;
}
function graph(){
 groups=graphGroups();
 if(view==='mapa'&&!topic){   // panorama: os quatro termos mais frequentes de cada relação
  const porRel=new Map();
  for(const g of groups.slice().sort((a,b)=>count(b.hops)-count(a.hops))){const k=g.r+g.left;if(!porRel.has(k))porRel.set(k,[]);if(porRel.get(k).length<4)porRel.get(k).push(g)}
  const fica=new Set([...porRel.values()].flat());
  groups=groups.filter(g=>fica.has(g)||g.hops.some(h=>h.id===selected));
 }
 const perPage=view==='mapa'&&!topic?40:16, pages=Math.ceil(groups.length/perPage);
 const selectedIndex=groups.findIndex(g=>g.hops.some(h=>h.id===selected));
 page=Math.max(0,Math.floor(selectedIndex/perPage));
 let visible=groups.slice(page*perPage,(page+1)*perPage);
 const sides=[visible.filter(g=>g.left),visible.filter(g=>!g.left)];
 // Keep the direction of the arrow when balancing a long list on both sides.
 if(perPage===16&&sides.some(s=>s.length>8)){
  const long=sides.find(s=>s.length>8);
  sides.find(s=>s!==long).push(...long.splice(8));
 }
 function column(items,side){
  let bundles=[];
  for(const g of items){
   let b=bundles.at(-1);
   if(!b||b[0].r!==g.r||b[0].left!==g.left||b[0].neg!==g.neg||b.length===5)bundles.push([g]);
   else b.push(g);
  }
  return `<div class="side ${side}">${bundles.map(b=>{
   const g=b[0],sym=D.relacoes[g.r].simetrica;
   const target=view==='explorar'?nameOf(focus):lemma?nameOf(lemma):'Raiz שׁלם';
   const mobile=sym||!g.left?target+' '+verb(g):verb(g)+' → '+target;
   return `<div class="bundle" style="--tone:${color(g.r)}" data-in="${g.left}" data-sym="${sym}" data-neg="${g.neg}">
   <div class="verb"><span>${verb(g)}</span><span class="mobileLabel">${esc(mobile)}</span>${g.neg?'<small>na negação</small>':''}</div>
   <div class="nodes">${b.map(node).join('')}</div></div>`;
  }).join('')}</div>`;
 }
 const selectedHop=rows.find(h=>h.id===selected);
 const question=view==='mapa'&&topic?`<div class="question"><h3>${questions[topic]}</h3><span>${plural(groups.length,'conexão','conexões')} · ${plural(count(rows),'versículo')}</span></div>`:'';
 return toolbar()+question+(!visible.length?empty():`<div class="graph ${sides[0].length?'':'only-right'} ${sides[1].length?'':'only-left'}">
 <svg class="lines" aria-hidden="true"></svg>${medallion()}${column(sides[0],'left')}${column(sides[1],'right')}</div>${!ficha&&(topic||view==='explorar')?contextMap(selectedHop):''}
 <div class="legend"><span><b>2</b> Nº de versículos</span>${visible.some(g=>g.neg)?'<span><i class="dash"></i> Ocorrência negada</span>':''}
 ${ficha?'<span>Selecione um termo para ver a evidência.</span>':''}${pages>1?`<span>${pager(page,pages,'page')}</span>`:`<span>${view==='mapa'&&!topic?'Os termos mais frequentes de cada relação. Nas abas, todos.':plural(rows.length,'relação','relações')+' · '+plural(count(rows),'versículo')}</span>`}</div>`);
}
// Measure the laid-out HTML so labels never shrink with the SVG.
function draw(){
 const centerLabel=$('.medal span[lang=he]');
 if(centerLabel){
  centerLabel.style.fontSize='';
  const room=$('.medal').clientWidth*.82;
  const measure=document.createElement('canvas').getContext('2d');
  const size=parseFloat(getComputedStyle(centerLabel).fontSize);
  measure.font=size+'px "Noto Serif Hebrew", serif';
  const width=measure.measureText(centerLabel.textContent).width;
  if(width>room)centerLabel.style.fontSize=Math.max(14,Math.floor(size*room/width))+'px';
 }
 const svg=$('.lines');
 if(!svg||!svg.clientWidth)return;
 const rect=svg.getBoundingClientRect(), center=$('.medal').getBoundingClientRect();
 const cx=center.x+center.width/2-rect.x,cy=center.y+center.height/2-rect.y,radius=center.width/2;
 let html='';
 for(const bundle of root.querySelectorAll('.bundle')){
  const left=bundle.parentElement.classList.contains('left');
  const dir=left?1:-1, inward=bundle.dataset.in==='true',sym=bundle.dataset.sym==='true';
  const ink=getComputedStyle(bundle).getPropertyValue('--tone'),neg=bundle.dataset.neg==='true';
  const box=bundle.getBoundingClientRect(), y=box.y+box.height/2-rect.y;
  const x=(left?box.right:box.left)-rect.x;
  const joint=(x+cx-dir*radius)*.5;
  const angle=Math.atan2(y-cy,Math.abs(cx-joint));
  const endX=cx-dir*Math.cos(angle)*radius,endY=cy+Math.sin(angle)*radius;
  const active=bundle.querySelector('[aria-pressed=true]');
  function path(d,on){
   return `<path d="${d}" stroke="${ink}" stroke-width="${on?2.5:1.65}" fill="none" opacity="${on?1:.66}" ${neg?'stroke-dasharray="5 4"':''}/>`;
  }
  function arrow(tx,ty,angle){
   return sym?'':`<path transform="translate(${tx} ${ty}) rotate(${angle*180/Math.PI})" d="M0 0L-9 -4.5V4.5Z" fill="${ink}"/>`;
  }
  for(const el of bundle.querySelectorAll('.term')){
   const t=el.getBoundingClientRect(),ty=t.y+t.height/2-rect.y;
   html+=path(`M${x} ${ty} C${x+(joint-x)*.55} ${ty} ${x+(joint-x)*.45} ${y} ${joint} ${y}`,el===active);
   if(!inward)html+=arrow(x,ty,left?Math.PI:0);
  }
  const aX=joint+(endX-joint)*.62,aY=y;
  const bX=endX-dir*Math.cos(angle)*35,bY=endY+Math.sin(angle)*35;
  html+=path(`M${joint} ${y} C${aX} ${aY} ${bX} ${bY} ${endX} ${endY}`,active);
  if(inward)html+=arrow(endX,endY,Math.atan2(endY-bY,endX-bX));
  const label=bundle.querySelector('.verb');
  label.style.left=(joint-box.x+rect.x)+'px';
 }
 svg.innerHTML=html;
}
function pager(i,n,key){
 return `<button class="plain square" data-${key}="${i-1}" aria-label="Anterior" ${i===0?'disabled':''}>${icon('prev')}</button> ${i+1} / ${n} <button class="plain square" data-${key}="${i+1}" aria-label="Próximo" ${i+1===n?'disabled':''}>${icon('next')}</button>`;
}
function empty(){return '<div class="empty">Nenhuma relação encontrada com estes filtros.<button class="action" data-action="clear">Limpar filtros</button></div>'}

function phrase(h){
 const n=x=>`<strong>${esc(L[x].proprio||x===a?nameOf(x):nameOf(x).toLocaleLowerCase('pt'))}</strong>`;
 const a=h.rel==='IMPEDIDO_POR'?h.para:h.de,b=other(h,a);
 return `${n(a)} <span style="color:${color(h.rel)}">${verb({r:h.rel})}</span> ${n(b)}`;
}
const marca=(t,w)=>{const q=esc(t),v=esc(w),i=v?q.toLowerCase().indexOf(v.toLowerCase()):-1;return i<0?q:q.slice(0,i)+'<mark>'+q.slice(i,i+v.length)+'</mark>'+q.slice(i+v.length)};
const STATE={proposed:['proposta do modelo','Proposta pelo modelo e sustentada na revisão automática. O pesquisador ainda não confirmou.'],revised:['revisada','Corrigida ou acrescentada na revisão automática.'],to_confirm:['a confirmar','A revisão automática achou esta relação duvidosa. Fica para o pesquisador decidir.'],confirmed:['confirmada','Lida e aceita pelo pesquisador, relação por relação.']};
function stateOf(h){const s=h.itens.map(i=>D.itens[i].estado);return s.includes('to_confirm')?'to_confirm':s.includes('revised')?'revised':s.length&&s.every(x=>x==='confirmed')?'confirmed':'proposed'}
function evidenceText(h,full=false){
 const source=full?h.itens:h.itens.slice(0,1);
 return source.map(id=>{
  const item=D.itens[id];
  return `<blockquote class="kjv" lang="en">${marca(item.trecho_leitura,item.termo)}</blockquote><blockquote lang="he" dir="rtl">${marca(item.trecho_gr,item.forma_gr)}</blockquote><p class="trq">${marca(item.trecho_tr,item.translit)}</p><h4>Justificativa</h4><p class="reason">${esc(item.evidencia)}</p>${item.revisao?`<h4>Revisão</h4><p class="reason">${esc(item.revisao)}</p>`:''}`;
 }).join('');
}
function activeGroup(){
 const hits=groups.filter(g=>g.hops.some(h=>h.id===selected));
 return hits.find(g=>g.key===matrixKey)||hits[0];
}
function evidence(){
 const h=rows.find(h=>h.id===selected);
 if(!h){$('#evidence').innerHTML='<p class="note">Sem evidência para os filtros atuais.</p>';return}
 const g=activeGroup();
 const list=g?g.hops:rows;
 const n=g?.n||other(h,lemma||famOf(h));
 const text=`<div class="evhead"><h2>${icon('book',20)} Evidência textual</h2><span>${list.length>1?pager(list.indexOf(h),list.length,'ev'):''}</span></div>
 <div class="reading"><div class="relation" style="--tone:${color(h.rel)}">${phrase(h)}</div>
 <h3>${ref(h)}</h3>
 <div class="tags"><span title="${esc(D.polaridades[h.polaridade])}">Ocorrência ${h.polaridade}</span><span>${h.implicito?'Relação implícita':'Relação explícita'}</span><span class="state ${stateOf(h)}" title="${esc(STATE[stateOf(h)][1])}">Relação ${STATE[stateOf(h)][0]}</span></div>
 ${evidenceText(h)}${h.itens.length>1?`<button class="plain" data-rec="${h.recorte}">+ ${plural(h.itens.length-1,'justificativa','justificativas')} no versículo</button>`:''}
 <div class="pair">${gr(h.de)} <small>${D.relacoes[h.rel].rotulo}</small> ${gr(h.para)}</div>
 <div class="actions">${painel?`<a class="action" href="#/passagens/${encodeURIComponent(h.recorte)}">${icon('book')} Ler o versículo inteiro</a>`:''}<button class="${painel?'plain':'action'}" data-rec="${h.recorte}">Ver relações do versículo ${icon('arrow')}</button>
 ${ficha?`<a class="plain" href="#/lemas/${encodeURIComponent(n)}">${icon('book')} Abrir ficha de ${esc(nameOf(n))}</a>`:''}
 <button class="plain" data-focus="${n}">${icon('compass')} Explorar ${esc(nameOf(n))}</button></div></div>`;
 $('#evidence').innerHTML=text;
}
function pairedBooks(bar){
 const columns=[firstBook,secondBook];
 const counts=Object.keys(questions).map(r=>({r,sets:columns.map(b=>rows.filter(h=>h.rel===r&&book(h)===b))}));
 const max=Math.max(1,...counts.flatMap(c=>c.sets.map(count)));
 function cell(r,hs,i){
  const value=count(hs),key=columns[i]+'/'+r;
  const active=hs.some(h=>h.id===selected);
  const id=groups.push({key,hops:hs})-1;
  return `<button data-edge="${id}" aria-pressed="${active}" aria-label="${books[columns[i]]}, ${D.relacoes[r].rotulo}, ${plural(value,'versículo')}" ${value?'':'disabled'}>
   <i style="width:${value/max*100}%"></i><b>${value}</b></button>`;
 }
 return bar+`<p class="note">Versículos distintos por relação, na mesma escala nos dois livros. Selecione uma barra para ver o texto.</p>
 <div class="duo"><div class="compareRow"><strong>Relação</strong>
 ${dropdown('firstBook','Primeiro livro',books,firstBook)}
 ${dropdown('secondBook','Segundo livro',books,secondBook)}</div>
 ${counts.map(({r,sets})=>`<div class="compareRow"><span>${cap(D.relacoes[r].rotulo)}</span>${sets.map((hs,i)=>cell(r,hs,i)).join('')}</div>`).join('')}</div>`;
}
function matrix(){
 groups=[];
 const bar=`<div class="toolbar"><div class="tabs">${Object.entries({termos:'Por termo',livros:'Por livro',dupla:'Lado a lado'}).map(([k,label])=>`<button data-mode="${k}" aria-pressed="${compare===k}">${label}</button>`).join('')}</div></div>`;
 if(compare==='dupla')return pairedBooks(bar);
 const byBook=compare==='livros';
 const keys=byBook?Object.keys(books):sorted;
 const data=keys.map(n=>[n,rows.filter(h=>byBook?book(h)===n:has(h,n))]).filter(([,hs])=>hs.length);
 if(!byBook)data.sort((a,b)=>count(b[1])-count(a[1]));
 const columns=Object.keys(questions).filter(r=>rows.some(h=>h.rel===r));
 const table=data.map(([n,hs])=>{
  const cells=columns.map(r=>{
   const hits=hs.filter(h=>h.rel===r);
   if(!hits.length)return '<td>·</td>';
   const key=n+'/'+r;
   const c=count(hits),id=groups.push({n:byBook?null:n,key,hops:hits})-1;
   const active=hits.some(h=>h.id===selected)&&(!matrixKey||matrixKey===key);
   if(active)matrixKey=key;
   return `<td><button class="level${Math.min(5,c)}" data-edge="${id}" aria-pressed="${active}" title="${byBook?books[n]:nameOf(n)} · ${D.relacoes[r].rotulo} · ${plural(c,'versículo')}">${c}</button></td>`;
  }).join('');
  return `<tr><th scope="row">${byBook?books[n]:`<button class="plain" data-focus="${n}">${esc(nameOf(n))} ${gr(n)}</button>`}</th>${cells}</tr>`;
 }).join('');
 return bar+`
 <p class="note">Versículos por tipo de relação. Selecione um número para consultar as ocorrências.${byBook?'':' Cada relação aparece nos dois lemas envolvidos.'}</p>
 ${!table?empty():`<div class="scroll"><table><thead><tr><th>${byBook?'Livro':'Lema'}</th>${columns.map(r=>`<th scope="col" title="${esc(D.relacoes[r].definicao)}"><span>${D.relacoes[r].rotulo}</span></th>`).join('')}</tr></thead><tbody>${table}</tbody></table></div>`}`;
}
function matches(h,q){
 const s=[h.ref,ref(h),h.de,h.para,L[h.de].glosa,L[h.para].glosa,L[h.de].gr,L[h.para].gr,h.de,h.para,D.relacoes[h.rel].rotulo,...h.itens.flatMap(i=>[D.itens[i].trecho_gr,D.itens[i].trecho_leitura,D.itens[i].trecho_tr,D.itens[i].situacao,D.itens[i].evidencia])].join(' ');
 return normalize(s).includes(normalize(q.trim()));
}
function listView(){
 groups=[];
 return `${recorteFiltro?`<p class="note">Versículo · ${ref(H.find(h=>h.recorte===recorteFiltro))} &nbsp; <a href="#/evidencias"><u>Ver todos</u></a></p>`:''}<div class="searchbar"><label>${icon('search')}<input type="search" id="query" value="${esc(query)}" placeholder="Termo, trecho ou referência" aria-label="Pesquisar evidências"></label>
 ${dropdown('pol','Polaridade',{'':'Toda polaridade',...Object.fromEntries(Object.keys(D.polaridades).map(k=>[k,cap(k)]))},pol)}</div>
 <p class="note">${plural(rows.length,'relação','relações')} em ${plural(count(rows),'versículo')}</p>
 ${rows.length?`<div class="list">${rows.map(h=>`<button data-id="${h.id}" aria-pressed="${selected===h.id}"><span>${h.ref}</span><span>${phrase(h)}</span><small>${h.polaridade}</small>${icon('next',15)}</button>`).join('')}</div>`:empty()}`;
}
function render(){
 if(!ficha)intro();
 rows=subset();
 if(ficha&&topic)rows=rows.filter(h=>topic==='panorama'?panorama.includes(h.rel):h.rel===topic);
 if(view==='comparar'&&compare==='dupla')rows=H.filter(h=>[firstBook,secondBook].includes(book(h))&&(!lemma||has(h,lemma)));
 if(view==='mapa')rows=rows.filter(h=>h.ordem===1&&(topic?h.rel===topic:panorama.includes(h.rel)&&!(h.rel==='RESULTA_EM'&&!family(h.de))));
 if(view==='evidencias')rows=rows.filter(h=>(!recorteFiltro||recorteFiltro===h.recorte)&&(!pol||pol===h.polaridade)&&(!query||matches(h,query)));
 if(!rows.some(h=>h.id===selected)){selected=(view==='mapa'&&rows.find(h=>h.id===graphDefault(topic||'CONCEDE'))||rows[0])?.id;matrixKey='';}
 $('#visual').innerHTML=view==='comparar'?matrix():view==='evidencias'?listView():graph();
 $('#workspace').classList.toggle('expanded',expanded);
 evidence();
 draw();
}
function choose(id,show=true){
 const previous=$('.scroll,.list');
 const offsets=previous?[previous.scrollLeft,previous.scrollTop]:null;
 selected=id;
 render();
 const el=$('.scroll,.list');
 if(el&&offsets)el.scrollTo(...offsets);
 if(show&&(ficha||innerWidth<1001)&&rows.length){
  modal('Evidência textual',$('#evidence').innerHTML,'mobileEvidence');
 }
}
function modal(title,html,mode=''){
 const dlg=$('dialog');
 dlg.className=mode;
 $('#dialogBody').innerHTML=`<div class="dlgTitle"><h2 id="dialogTitle">${title}</h2><button class="plain square" data-action="close" aria-label="Fechar">${icon('close',22)}</button></div>${html}`;
 if(!dlg.open)dlg.showModal();
 dlg.scrollTop=0;
}
function recorte(id){
 const all=H.filter(h=>h.recorte===id);
 modal('Relações do versículo',`<div class="doc">${all.map(h=>`<details ${h.id===selected?'open':''}><summary>${ref(h)} · ${phrase(h)}</summary>
 <div class="pair">${gr(h.de)} ${D.relacoes[h.rel].rotulo} ${gr(h.para)}</div>
 <p>Ocorrência ${h.polaridade} · ${h.implicito?'Implícita':'Explícita'} · ${h.ordem}ª ordem</p>${evidenceText(h,true)}
 <button class="plain" data-focus="${h.de}">Explorar ${gr(h.de)} ${icon('arrow')}</button>
 <button class="plain" data-focus="${h.para}">Explorar ${gr(h.para)} ${icon('arrow')}</button></details>`).join('')}</div>`);
}
function guide(){
 modal('Como ler o mapa',`<div class="doc"><h3>Da pergunta ao texto</h3>
 <p>O panorama reúne seis relações diretas das palavras da raiz שׁלם: quem dá, quem deseja, a quem se dirige, o que acompanha, o que impede e quem tira. A seta parte do sujeito da relação. Leia, por exemplo, “Senhor dá paz”. Linhas sem seta indicam relações simétricas.</p>
 <p>Cada número conta versículos distintos. Selecione um termo e use as setas da evidência para percorrer as anotações: o texto em inglês, o hebraico e a transliteração. O destaque identifica a palavra estudada. Os ícones são auxiliares de leitura.</p>
 <p>As linhas tracejadas indicam ocorrência negada. Uma relação implícita depende de um pronome, de um sujeito oculto ou do contexto.</p>
 <p>Em Explorar, mude o termo central. Em Comparar, selecione uma célula para verificar os textos. Os totais no topo descrevem o corpus inteiro.</p>
 <h3>Relações anotadas</h3>${Object.entries(D.relacoes).map(([r,v])=>`<p><strong>${cap(v.rotulo)}</strong> · ${esc(v.definicao)}</p>`).join('')}</div>`);
}

function explore(n){
 if(view==='explorar'&&focus!==n)trail.push(focus);
 if(view!=='explorar')trail=[];
 focus=n;
 if(view==='comparar'&&compare==='dupla')volume='';
 $('dialog').close();

 if(painel){location.hash='/explorar/'+encodeURIComponent(n);if(view==='explorar')render();window.scrollTo(0,0)}
 else if(view!=='explorar')location.hash='explorar';
 else {render();window.scrollTo(0,0)}
}
function findTerms(q){
 $('#results').innerHTML=sorted.filter(n=>normalize([n,L[n].glosa,L[n].gr].join(' ')).includes(normalize(q))).map(n=>`<button class="plain" data-focus="${n}">${esc(nameOf(n))} ${gr(n)}</button>`).join('')||'Nenhum lema encontrado.';
}
root.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const a=b.dataset;
 if(b.id==='help'||a.action==='guide')return guide();
 if(a.action==='close')return $('dialog').close();
 if(a.rec)return recorte(a.rec);
 if(a.focus)return explore(a.focus);
 if(a.action==='find'){
  modal('Buscar um lema','<div class="doc"><input type="search" id="find" aria-label="Buscar lema" placeholder="Português, transliteração ou hebraico"><div id="results"></div></div>');
  findTerms('');$('#find').focus();return;
 }
 if(a.edge!==undefined){
  const group=groups[a.edge];
  matrixKey=group.key||'';
  choose(group.hops[0].id);
  if(innerWidth>=1001)root.querySelector('[data-edge="'+a.edge+'"]')?.focus({preventScroll:true});
  return;
 }
 if(a.id)return choose(a.id);
 if(a.ev!==undefined){
  const list=activeGroup()?.hops||rows;
  choose(list[a.ev].id);
  $('.list [aria-pressed=true]')?.scrollIntoView({block:'nearest'});
  return;
 }
 if(a.page!==undefined){
  choose(groups[Number(a.page)*(view==='mapa'&&!topic?40:16)].hops[0].id,false);
  if(ficha) $('.ficha-toolbar').scrollIntoView({block:'nearest'});
  return;
 }
 if(a.action==='back'){focus=trail.pop()||focus;if(painel)location.hash='/explorar/'+focus;}
 if(a.action==='expand')expanded=!expanded;
 if(a.action==='clear'){volume=lemma=topic=query=pol=recorteFiltro='';if(painel)history.replaceState(null,'','#/'+view)}
 if(a.topic!==undefined){
  topic=a.topic;
  if(topic)selected=graphDefault(topic);
  if(painel)history.replaceState(null,'',topic?'#/mapa/'+topic:'#/mapa');
 }
 if(a.mode){
  if(a.mode==='dupla'&&volume){firstBook=volume;if(firstBook===secondBook)secondBook=firstBook==='Is'?'Sl':'Is'}
  compare=a.mode;matrixKey='';
  if(painel)history.replaceState(null,'',compare==='dupla'?'#/comparar/dupla':'#/comparar');
 }
 render();
});
root.addEventListener('change',e=>{
 const {id,value}=e.target;
 if(id==='relacao-lema'){
  topic=value;
  selected=null;
  render();
  $('#relacao-lema').focus({preventScroll:true});
  return;
 }
 if(id==='focus')return explore(value);
 if(id==='firstBook'){if(value===secondBook)secondBook=firstBook;firstBook=value}
 else if(id==='secondBook'){if(value===firstBook)firstBook=secondBook;secondBook=value}
 else if(id==='volume'){volume=value;if(painel&&view==='evidencias'&&!recorteFiltro)history.replaceState(null,'',volume?'#/evidencias/livro/'+volume:'#/evidencias');}
 else if(id==='lemma')lemma=value;
 else if(id==='topic'){
  topic=value;
  if(painel)history.replaceState(null,'',topic?'#/mapa/'+topic:'#/mapa');
 }
 else if(id==='pol')pol=value;
 else return;
 render();
});
root.addEventListener('input',e=>{
 if(e.target.id==='find')findTerms(e.target.value);
 if(e.target.id==='query'){
  const pos=e.target.selectionStart;
  query=e.target.value;render();$('#query').focus();$('#query').setSelectionRange(pos,pos);
 }
});
function abrirFicha(n){
 view='explorar';
 focus=n;
 topic=temPanorama(subset())?'panorama':'';
 selected=null;
 render();
}
function route(section,argument=''){
 matrixKey='';
 const name=painel?section:location.hash.slice(1);
 view=Object.hasOwn(views,name)?name:'mapa';
 if(painel&&view==='explorar'&&Object.hasOwn(L,argument)){
  if(focus!==argument){focus=argument;trail=[];volume=''}
 }
 if(painel&&view==='mapa'){
  topic=Object.hasOwn(questions,argument)?argument:'';
  if(topic){lemma=volume='';selected=graphDefault(topic)}
 }
 if(painel&&view==='evidencias'){
  recorteFiltro=H.some(h=>h.recorte===argument)?argument:'';
  if(recorteFiltro){query=pol=lemma=volume=''}
  if(argument.startsWith('livro/')&&Object.hasOwn(books,argument.slice(6))){query=pol=lemma='';volume=argument.slice(6)}
 }
 if(painel&&view==='comparar'&&argument==='dupla')compare='dupla';
 expanded=false;
 $('dialog').close();
 render();window.scrollTo(0,0);
 if(view==='evidencias'){
  const list=$('.list'),active=$('.list [aria-pressed=true]');
  if(active)list.scrollTop=active.getBoundingClientRect().top-list.getBoundingClientRect().top;
 }
}
function graphDefault(r){
 return H.find(h=>h.rel===r&&(r==='CONCEDE'?h.de==='yhwh':true))?.id;
}
if(ficha)$('dialog').addEventListener('close',()=>{
 if(!$('dialog').open&&root.host.offsetWidth) $('.term[aria-pressed=true]')?.focus({preventScroll:true});
});
if(!painel)window.addEventListener('hashchange',route);
new ResizeObserver(draw).observe($('#visual'));
document.fonts.ready.then(draw);
if(!painel)route();
return {route,abrirFicha,guide,icon,close:()=>$('dialog').close()};
}
if(document.getElementById('workspace'))criarAtlas(D);
