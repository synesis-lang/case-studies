'use strict';

/* The strip has two coordinates: canonical position above, Thompson's printed
   order below. A reference keeps its own index, even when the verse repeats. */
const Reader = (() => {
 const paths = {
  home:'M3 3h7v7H3z M14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  chain:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  themes:'M4 4v16M8 4v16m4-16v16m4-15 4 15',
  map:'M8 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0M13 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0M8 6l8 1M6 8l3 8m3 1 5-6',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  next:'m9 5 7 7-7 7',prev:'m15 5-7 7 7 7',down:'m5 9 7 7 7-7',close:'M5 5l14 14M19 5 5 19',
  book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
  list:'M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1',
  right:'M3 12h18m-7-7 7 7-7 7',info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10h.01',
  cross:'M3 6h3c5 0 7 12 12 12h3m-4-4 4 4-4 4M3 18h3c2 0 3-2 4-3m4-6q2-3 4-3h3m-4-4 4 4-4 4',
  share:'M9 9h11v12H9zM15 6V3H4v12h2',check:'m4 12 5 5L20 6',
  fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 };
 const icon=(name,s=18)=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
 const round=(action,label,svg,disabled=false)=>`<button type="button" class="round" data-cmd="${action}" title="${esc(label)}" aria-label="${esc(label)}" ${disabled?'disabled':''}>${icon(svg)}</button>`;
 const colors={law:'#347e72',history:'#b08237',poetry:'#a95665',prophets:'#586fa2',gospels:'#7756a0',letters:'#137985',revelation:'#b45d30'};
 const getBook=r=>ix.book.get(parse(r[0]).book);
 const textLabel=r=>[r[1]?.slice(2),r[2]?.replace(/^\d+\s*/,''),r[3]].filter(Boolean);
 const dialog=()=>$('#picker');
 let walker=null, chains=[], sizing='books', generation=0;
 const menuClose=()=>{ $('#rail').classList.remove('open');$('#menu').setAttribute('aria-expanded','false') };
 function setup(){
  for(const a of $$('.primary a'))a.insertAdjacentHTML('afterbegin',icon(a.dataset.view));
  $('#menu').insertAdjacentHTML('beforeend',icon('down',14));
  $('#search-nav').insertAdjacentHTML('afterbegin',icon('search'));
  $('#search-nav').disabled=true;
  $('#search-nav').onclick=findChain;
  document.addEventListener('click',e=>{if(!e.target.closest('#menu'))menuClose()});
  document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&$('#rail').classList.contains('open')){menuClose();$('#menu').focus()}
   if(e.key==='/'&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!dialog().open&&!e.target.closest('input,textarea,select')&&chains.length){e.preventDefault();findChain()}
  });
  dialog().addEventListener('click',e=>{
   if(e.target.closest('[data-dismiss]')||e.target===dialog())dialog().close();
  });
 }
 function ready(){
  chains=D.topics.filter(t=>t.n>0);
  $('#search-nav').disabled=false;
 }
 function close(){
  generation++;
  walker?.observer.disconnect();
  if(walker)cancelAnimationFrame(walker.frame);
  walker=null;
  if(dialog().open)dialog().close();
 }
 function popup(title,html){
  dialog().innerHTML=`<div class="picker-inner"><div class="picker-heading"><h2 id="picker-title">${esc(title)}</h2><button type="button" class="round" data-dismiss aria-label="Close">${icon('close')}</button></div>${html}</div>`;
  if(!dialog().open)dialog().showModal();
 }
 function findChain(){
  popup('Find a chain',`<label class="search-field">${icon('search')}<input type="search" id="lookup" aria-label="Search chain titles" placeholder="Search ${num(chains.length)} chains…"></label><div class="matches"></div>`);
  const input=$('#lookup'),list=$('.matches');
  function match(){
   const q=input.value.toLowerCase().trim();
   const found=chains.filter(t=>t.title.toLowerCase().includes(q));
   if(q)found.sort((a,b)=>Number(!a.title.toLowerCase().startsWith(q))-Number(!b.title.toLowerCase().startsWith(q))||a.title.length-b.title.length);
   list.innerHTML=found.map(t=>`<a href="${chainUrl(t)}"><span>${esc(t.title)}</span><small>${count(t.n,'link')}</small>${icon('next',14)}</a>`).join('')||'<p class="empty">No chain found. Try a shorter title.</p>';
   list.scrollTop=0;
  }
  input.oninput=match;
  dialog().onkeydown=e=>{
   const at=document.activeElement;
   if(e.key==='Enter'&&at===input){e.preventDefault();$('a',list)?.click()}
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();
    const item=at===input?$('a',list):e.key==='ArrowDown'?at.nextElementSibling:at.previousElementSibling||input;
    item?.focus();
   }
  };
  dialog().onclose=()=>{dialog().onkeydown=null;dialog().onclose=null};
  list.onclick=()=>dialog().close();
  match();input.focus();
 }
 function outline(state,book){
  const {rows,n,t}=state;
  let last='',html='';
  rows.forEach((r,i)=>{
   if(book&&getBook(r)!==book)return;
   const heading=textLabel(r).join(' › ');
   if(heading!==last){html+=`<h3>${esc(heading||'References')}</h3>`;last=heading}
   html+=`<button type="button" data-jump="${i}" ${n===i?'aria-current="step"':''}><small>${i+1}</small>${esc(full(r[0]))}</button>`;
  });
  popup(book?book.name+' · '+t.title:t.title+' · Whole chain',`<div class="ref-grid">${html}</div>`);
  const box=$('.ref-grid');
  box.onclick=e=>{
   const b=e.target.closest('[data-jump]');if(!b)return;
   dialog().close();go(state,+b.dataset.jump);
  };
  const a=$('[aria-current]',box);
  if(a) a.scrollIntoView({block:'center'});
 }
 function instructions(){
  popup('Reading the chain',`<div class="instructions">
   <h3>Across the Bible</h3><p>Each arc joins consecutive references in Thompson’s order. Repeated book pairs share an arc. The highlighted arc leads to the current passage; dots mark books with references. Choose a book to see its links.</p>
   <p>Equal widths make every book easy to select. “By verse count” scales the books to the number of KJV verses and locates each reference at its first verse.</p>
   <p>On narrow screens, drag the small coloured strip to move through the books. With keyboard focus on a book, use the arrow keys to find another book and Enter to open its references.</p>
   <h3>In printed order</h3><p>Choose a reference, drag the slider, or press ← and → to step along the chain. Home and End on the slider jump to either end. Press / to search for another chain.</p>
   <h3>Between chains</h3><p>Intersecting chains contain at least one verse of the current reading. Choose one to open the reference containing the indicated verse. The shared verse is highlighted in the new chain. These connections are computed from the text. Thompson’s own “see also” references appear on the illustrated map.</p>
   </div>`);
 }
 function header(t,rows,home){
  const pos=chains.indexOf(t),prev=chains[pos-1],next=chains[pos+1];
  return `<div class="reader-head">
   <div class="topic-emblem"><img src="icons/${esc(t.icon)}.svg" alt=""></div>
   <div class="topic-heading">${home?'<div class="kicker">Featured chain</div>':''}<h1>${esc(t.title)}</h1>
   <div class="reader-meta">${count(rows.length,'reference')} <i></i> ${count(Object.keys(t.books).length,'book')} ${!home&&t.cat?`<i></i> ${ours(category(t.cat).name)}`:''}${!home&&t.locus?`<i></i> ${ours(locus(t.locus).name)}`:''}</div>
   ${!home&&t.desc?`<div class="meta">${esc(t.desc)}</div>`:''}</div>
   <div class="switcher">${round('previous',prev?'Previous chain · '+prev.title:'First chain','prev',!prev)}
   <button type="button" class="switch-chain" data-cmd="find">${icon('chain')} Switch chain ${icon('down',14)}</button>
   ${round('next',next?'Next chain · '+next.title:'Last chain','next',!next)}</div></div>`;
 }
 function board(t,rows){
  return `<section class="reader" aria-label="Chain navigator">
    <div class="reader-bar"><h2>${icon('book',20)} Across the Bible</h2>
    <div class="bar-tools"><div class="segmented" aria-label="Book width" role="group">
      <button type="button" data-scale="books">Equal widths</button>
      <button type="button" data-scale="verses">By verse count</button></div>
    ${round('info','How to read the chain','info')}</div></div>
    <div class="ground"><div class="captions"></div>
     <div class="overview-track" hidden aria-hidden="true"></div>
     <div class="ground-scroll"><div class="plot"></div></div>
     <div class="plot-tip" hidden></div>
     <div class="group-key">${D.groups.map(g=>`<button type="button" style="--group:${colors[g.id]}" data-group="${g.id}" aria-pressed="false">${esc(g.name)}</button>`).join('')}</div>
    </div>
    <div class="sequence">
     <div class="track-head"><span class="position" aria-live="polite" aria-atomic="true"></span><input type="range" min="1" max="${rows.length}" step="1" aria-label="Position in the chain" ${rows.length===1?'disabled':''}>
      <button type="button" class="plain-link" data-cmd="crossings" disabled>${icon('cross',16)}<span>Intersecting chains</span> <b>0</b></button>
      <button type="button" class="plain-link" data-cmd="outline" aria-label="Whole chain">${icon('list',16)} Whole chain</button></div>
     <div class="stops">${round('back','Previous reference','prev')}<div class="stop-list"></div>${round('forward','Next reference','next')}</div>
    </div>
   </section>
   <section class="station" aria-label="Current reading"></section>`;
 }
 function overview(){
  const c=D.counts;
  return `<section class="about-work"><div><h2>Thompson’s chain topics</h2>
   <p class="lead">In 1934, Frank C. Thompson grouped Bible passages by theme. Each chain follows his choice of verses, their printed order and his headings. The text here is the King James Version.</p>
   <div class="steps"><a class="btn" href="#/questions">Explore questions</a><a class="btn alt" href="#/map">Illustrated map</a></div></div>
   <div class="totals">${[[c.topics,'chains','themes'],[c.refs,'references','matrix'],[c.bridges,'chains spanning both Testaments','questions'],[c.see,'“see also” links','map']].map(([n,label,path])=>`<a href="#/${path}"><b>${num(n)}</b> ${label} ${icon('next',14)}</a>`).join('')}</div></section>
   <p class="meta">The ${ours('dotted underline')} marks categories, theological groupings and connections inferred from shared verses by this project.</p>`;
 }

 function buildPlot(s){
  const {rows,byBook}=s, plot=$('.plot'), scroll=$('.ground-scroll');
  const W=plot.clientWidth, base=125, height=113, y=base+height;
  if(!W)return;
  const bySize=sizing==='verses', unit=W/D.books.length;
  const x=b=>bySize?W*b.start/D.total:D.books.indexOf(b)*unit;
  const width=b=>bySize?W*b.verses/D.total:unit;
  const middle=b=>x(b)+width(b)/2;
  const color=b=>colors[b.group];
  const points=rows.map(r=>bySize?W*ground(r[0])/D.total:middle(getBook(r)));
  const path=(a,b)=>{
   const dist=Math.abs(b-a);
   if(dist<2){
    const d=a>W-40?-1:1;
    return `M${a} ${base}c${-d*10} -38 ${d*41} -38 ${b-a} 0`;
   }
   const h= Math.min(111,13+Math.sqrt(dist/W)*102);
   return `M${a} ${base}C${a} ${base-h*1.3} ${b} ${base-h*1.3} ${b} ${base}`;
  };
  const pairs=new Map();
  for(let i=1;i<rows.length;i++){
   const a=points[i-1],b=points[i],key=[Math.min(a,b),Math.max(a,b)].join('/');
   if(pairs.has(key))pairs.get(key).times++;
   else pairs.set(key,{a,b,times:1,from:getBook(rows[i-1]),to:getBook(rows[i])});
  }
  const guide=(a,b,name)=>`<div class="testament" style="left:${a}px;width:${b-a}px">${name}</div>`;
  const cut=x(D.books[39]);
  const viewWidth=scroll.clientWidth, split=viewWidth*cut/W;
  $('.captions').innerHTML=guide(0,split-5,split<105?'OT':'Old Testament')+guide(split+5,viewWidth,viewWidth-split<105?'NT':'New Testament');
  const mini=$('.overview-track');
  mini.hidden=scroll.scrollWidth<=viewWidth;
  if(!mini.hidden){
   mini.innerHTML=D.books.map(b=>`<i style="background:${color(b)};width:${width(b)/W*100}%;opacity:${byBook.has(b.id)?1:.3}"></i>`).join('')+
     `<b></b><span style="width:${100*viewWidth/scroll.scrollWidth}%"></span>`;
  }
  $('.plot-tip').hidden=true;
  const lines=Array.from(pairs.values()).sort((a,b)=>Math.abs(b.a-b.b)-Math.abs(a.a-a.b)).map(e=>
   `<path class="arc" data-ends="${e.from.id} ${e.to.id}" d="${path(e.a,e.b)}" stroke="${color(e.from)}" stroke-width="${1.3+Math.min(2.2,Math.log2(e.times)*.55)}"/>`).join('');
  const books=D.books.map(b=>{
   const hits=byBook.get(b.id)||[];
   return `<button type="button" data-book="${b.id}" data-family="${b.group}" style="--group:${color(b)};left:${x(b)}px;width:${width(b)}px"
     aria-label="${esc(b.name)}, ${count(hits.length,'reference')}" tabindex="-1" ${hits.length?'':'aria-disabled="true"'}>
     ${width(b)>13?`<span>${esc(b.name.length>15?b.id:b.name)}</span>`:''}</button>`;
  }).join('');
  const pins=D.books.filter(b=>byBook.has(b.id)).map(b=>`<circle cx="${middle(b)}" cy="${base}" r="${Math.min(6,2+Math.sqrt(byBook.get(b.id).length)*.77)}" fill="${color(b)}" stroke="white" stroke-width="1.4"/>`).join('');
  const marks=bySize?points.map(a=>`<path stroke="#22493c" opacity=".7" d="M${a} ${base}v11"/>`).join(''):pins;
  plot.innerHTML=`
   <div class="book-lots">${books}</div>
   <svg class="arcs" width="${W}" height="${y+2}" fill="none" aria-hidden="true">
     ${lines}<g class="active-path"></g>${marks}<g class="current-pin"></g>
   </svg><span class="pin-name"></span>`;
  for(const b of $$('[data-scale]'))b.setAttribute('aria-pressed',String(b.dataset.scale===sizing));
  highlight(s);
  return {width:W,viewWidth,sizing,points,path,base};
 }
 // While scrubbing, only the active link and pin move. Keep all book buttons
 // and background paths mounted so focus and horizontal scrolling survive.
 function chart(s){
  const plot=$('.plot'),scroll=$('.ground-scroll'),W=plot.clientWidth;
  if(!W)return;
  if(s.layout?.width!==W||s.layout.viewWidth!==scroll.clientWidth||s.layout.sizing!==sizing){
   s.layout=buildPlot(s);
  }
  const {n,rows}=s,{points,path,base}=s.layout,fx=points[n];
  const current=$('[data-book="'+getBook(rows[n]).id+'"]',plot);
  $('[aria-current]',plot)?.removeAttribute('aria-current');
  current.setAttribute('aria-current','location');
  $('[tabindex="0"]',plot)?.setAttribute('tabindex','-1');
  current.tabIndex=0;
  if(!$('.plot-tip').hidden)describe(s,null);
  if($('.preview',plot)){
   $('.preview',plot).classList.remove('preview');
   highlight(s);
  }
  const miniPin=$('.overview-track b');
  if(miniPin)miniPin.style.left=100*fx/W+'%';
  const active=n?`<path d="${path(points[n-1],fx)}" stroke="white" stroke-width="5"/><path class="now" d="${path(points[n-1],fx)}" pathLength="1"/>`:'';
  $('.active-path',plot).innerHTML=active;
  $('.current-pin',plot).innerHTML=`
     <path stroke="var(--survey)" stroke-width="1.3" stroke-dasharray="3 3" d="M${fx} 26V${base}"/>
     <circle cx="${fx}" cy="${base}" r="7.5" fill="white" stroke="var(--survey)" stroke-width="2.2"/>
     <circle cx="${fx}" cy="${base}" r="4" fill="var(--survey)"/>`;
  const flag=$('.pin-name',plot);
  flag.textContent=full(rows[n][0]);
  flag.style.left=Math.min(W-flag.offsetWidth,Math.max(0,fx-flag.offsetWidth/2))+'px';
  if(scroll.clientWidth<W)scroll.scrollLeft=fx-scroll.clientWidth/2;
  syncPan();
 }
 function syncPan(){
  const scroll=$('.ground-scroll'),windowMark=$('.overview-track span');
  if(windowMark)windowMark.style.left=100*scroll.scrollLeft/scroll.scrollWidth+'%';
 }
 function highlight(s,book=null){
  const group=s.group;
  const focus=book?[book.id]:group?D.books.filter(b=>b.group===group).map(b=>b.id):[];
  for(const p of $$('.arc')){
   const matches=focus.length&&p.dataset.ends.split(' ').some(id=>focus.includes(id));
   p.classList.toggle('muted',!!focus.length&&!matches);
   p.classList.toggle('lit',!!matches);
  }
  for(const b of $$('[data-book]'))b.classList.toggle('muted',!!group&&!book&&b.dataset.family!==group);
  for(const b of $$('[data-group]'))b.setAttribute('aria-pressed',String(b.dataset.group===group));
 }
 function describe(s,b){
  const tip=$('.plot-tip');
  if(!tip)return;
  const book=b&&ix.book.get(b.dataset.book);
  highlight(s,book);
  tip.hidden=!book;
  if(!book)return;
  const hits=s.byBook.get(book.id)||[];
  tip.innerHTML=`<b>${esc(book.name)}</b> · ${count(hits.length,'reference')}${hits.length?`<small>${hits.slice(0,4).map(i=>esc(s.rows[i][0].split(' ')[1])).join(' · ')}${hits.length>4?' …':''}</small>`:''}`;
  const pos=b.getBoundingClientRect(),area=$('.ground').getBoundingClientRect();
  tip.style.left=Math.max(4,Math.min(area.width-tip.offsetWidth-4,pos.left-area.left+pos.width/2-tip.offsetWidth/2))+'px';
  tip.style.top=pos.top-area.top-tip.offsetHeight-12+'px';
 }
 function stops(s){
  const {rows,n}=s,total=rows.length;
  const track=$('.stop-list'),visible=Math.min(total,Math.max(3,Math.min(9,2*Math.floor(track.clientWidth/245)+1)));
  const first=Math.min(total-visible,Math.max(0,n-Math.floor(visible/2)));
  track.innerHTML=rows.slice(first,first+visible).map((r,j)=>{
   const i=first+j;
   return `<button type="button" data-link="${i}" aria-label="Link ${i+1}, ${esc(full(r[0]))}" ${n===i?'aria-current="step"':''} style="--group:${colors[getBook(r).group]}">
    <span class="bead"></span><span class="stop-ref">${esc(r[0].replace('-','–'))}</span>
   </button>`;
  }).join('');
  $('.position').innerHTML=`Link <b>${n+1}</b> of ${total}`;
  const range=$('.sequence input');
  range.value=n+1;
  range.style.setProperty('--progress',((n/Math.max(1,total-1))*100)+'%');
  range.setAttribute('aria-valuetext',`Link ${n+1} of ${total}, ${full(rows[n][0])}`);
  $('[data-cmd=back]').disabled=!n;
  $('[data-cmd=forward]').disabled=n===total-1;
 }
 function referenceEnd(p){
  const r=parse(p);
  return ix.chapterStart.get(r.book+' '+r.c2)+r.v2-.5;
 }
 async function read(s){
  const {t,n,rows}=s,r=rows[n],box=$('.station');
  const token=++s.token;
  box.setAttribute('aria-busy','true');
  try{
   const v=await verses(r[0],4,s.focus);
   if(s!==walker||token!==s.token)return;
   const others=v.topics.filter(i=>i!==t.i).map(i=>D.topics[i]).sort((a,b)=>b.n-a.n);
   const cross=$('[data-cmd=crossings]');
   cross.disabled=!others.length;
   cross.setAttribute('aria-label',count(others.length,'intersecting chain'));
   $('b',cross).textContent=others.length;
   const heading=textLabel(r);
   box.innerHTML=`<article class="reading">
    <div class="kicker">${icon('book',16)} King James Version</div>
    <div class="verse-header" aria-live="polite"><h2>${esc(full(r[0]))}</h2>${round('copy','Copy link to this reading','share')}</div>
    ${heading.length?`<p class="why">${heading.map((v,i)=>`<span>${esc(v)}</span>`).join(icon('next',13))}</p>`:''}
    ${s.focus?`<button type="button" class="plain-link shared-jump" data-cmd="shared">${icon('cross',16)} Shared verse · ${esc(getBook(r).name+' '+s.focus)} ${icon('down',14)}</button>`:''}
    <blockquote class="verse">${v.html}</blockquote>
    <div class="steps"><button class="btn alt" type="button" data-cmd="back" ${n?'':'disabled'}>${icon('prev',15)} Previous</button>
    <button class="btn" type="button" data-cmd="forward" ${n===rows.length-1?'disabled':''}>Next link ${icon('next',15)}</button></div>
   </article>
   <aside class="crossings"><h2>${icon('cross',19)} ${ours('Intersecting chains','Calculated from the verses in this reading.')} <small>${others.length}</small></h2>
    <p class="meta">${others.length?'Switch chains at this reading.':'No other chain passes through this reading.'}</p>
    <div class="cross-links">${others.map(o=>`<a data-cross="${o.i}" href="${verseChainUrl(o,getBook(r).id+' '+v.at.get(o.i))}"><img alt="" src="icons/${esc(o.icon)}.svg"><span>${esc(o.title)}<small>${esc(getBook(r).name+' '+v.at.get(o.i))} · ${count(o.n,'reference')}</small></span>${icon('right',17)}</a>`).join('')}</div>
    <a class="plain-link" href="#/map/${encodeURIComponent(t.id)}">${icon('map',17)} Explore theme connections ${icon('right',15)}</a>
   </aside>`;
  }catch(e){
   if(walker===s&&s.token===token)box.innerHTML='<p class="warn">Reading unavailable. <button data-cmd="retry">Try again</button></p>';
  }finally{if(s.token===token)box.removeAttribute('aria-busy')}
 }
 const permalink=s=>chainUrl(s.t,s.n+1)+(s.focus?'/'+s.focus:'');
 function remember(s){
  history.replaceState({link:s.n},'',s.home?location.href:permalink(s));
 }
 function go(s,index,initial=false){
  if(walker!==s)return;
  if(index!==s.n)s.focus=null;
  s.n=Math.max(0,Math.min(s.rows.length-1,index));
  $('[data-cmd=crossings]').disabled=true;
  if(!s.scrubbing)remember(s);
  const oldFocus=document.activeElement?.dataset;
  const linkFocus=oldFocus?.link!=null,bookFocus=oldFocus?.book;
  chart(s);stops(s);
  if(linkFocus)$('.stop-list [aria-current]')?.focus({preventScroll:true});
  if(bookFocus)$('[data-book][aria-current]')?.focus({preventScroll:true});
  if(!initial&&$('.stops').getBoundingClientRect().bottom<0)$('.sequence').scrollIntoView({block:'start'});
  return read(s);
 }

 function bind(s){
  const plot=$('.plot'),box=$('#walk');
  const action={
   previous:()=>{location.hash=chainUrl(chains[chains.indexOf(s.t)-1])},
   next:()=>{location.hash=chainUrl(chains[chains.indexOf(s.t)+1])},
   info:instructions,find:findChain,outline:()=>outline(s),
   back:()=>step(-1),forward:()=>step(1),retry:()=>read(s),
   shared:()=>$('.shared-reading')?.focus(),
   crossings:()=>{
    popup('Intersecting chains',`<p class="meta">Continue from ${esc(full(s.rows[s.n][0]))} in another chain.</p>${$('.cross-links').outerHTML}`);
   },
   copy:async b=>{
    const url=new URL(permalink(s),location.href).href;
    try{
     await navigator.clipboard.writeText(url);
     b.innerHTML=icon('check');b.title='Link copied';
     setTimeout(()=>{b.innerHTML=icon('share');b.title='Copy link to this reading'},1700);
    }catch{
     popup('Copy link',`<input aria-label="Link to this reading" readonly value="${esc(url)}">`);
     $('input',dialog()).select();
    }
   }
  };
  box.onclick=e=>{
   const b=e.target.closest('button');if(!b||b.disabled||walker!==s)return;
   const d=b.dataset;
   if(d.cmd)return action[d.cmd](b);
   if(d.link!=null)return go(s,+d.link);
   if(d.scale){sizing=d.scale;chart(s);return}
   if(d.book&&s.byBook.has(d.book)){
    const hits=s.byBook.get(d.book);
    describe(s,null);
    if(hits.length===1)go(s,hits[0]);else outline(s,ix.book.get(d.book));
   }
   if(d.group){
    s.group=s.group===d.group?null:d.group;
    highlight(s);
    if(s.group){
     const b=$('[data-family="'+s.group+'"]');
     $('.ground-scroll').scrollLeft=b.offsetLeft-20;
    }else chart(s);
   }
  };
  plot.onpointerover=e=>{if(e.pointerType!=='touch')describe(s,e.target.closest('[data-book]'))};
  plot.onpointerleave=()=>describe(s,null);
  plot.onfocusin=e=>describe(s,e.target.closest('[data-book]'));
  plot.onfocusout=()=>describe(s,null);
  plot.onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
   e.preventDefault();
   const books=$$('[data-book]:not([aria-disabled])',plot),i=books.indexOf(e.target);
   const next=e.key==='Home'?0:e.key==='End'?books.length-1:i+(e.key==='ArrowLeft'?-1:1);
   if(books[next]){
    e.target.tabIndex=-1;
    books[next].tabIndex=0;
    books[next].focus();
   }
  };
  const slider=$('.sequence input');
  slider.oninput=()=>{
   s.scrubbing=true;
   cancelAnimationFrame(s.frame);
   s.frame=requestAnimationFrame(()=>go(s,+slider.value-1));
  };
  slider.onchange=()=>{
   cancelAnimationFrame(s.frame);
   s.scrubbing=false;
   if(s.n!==+slider.value-1)go(s,+slider.value-1);
   else remember(s);
  };
  const scroll=$('.ground-scroll'),mini=$('.overview-track');
  scroll.onscroll=()=>{
   if(walker!==s)return;
   syncPan();
   if(!$('.plot-tip').hidden)describe(s,null);
  };
  let grab;
  function pan(e){
   const x=(e.clientX-mini.getBoundingClientRect().left)/mini.clientWidth;
   scroll.scrollLeft=x*scroll.scrollWidth-grab;
  }
  mini.onpointerdown=e=>{
   mini.setPointerCapture(e.pointerId);
   grab=e.target.matches('span')?e.offsetX*scroll.scrollWidth/mini.clientWidth:scroll.clientWidth/2;
   pan(e);
  };
  mini.onpointermove=e=>{if(mini.hasPointerCapture(e.pointerId))pan(e)};
  const track=$('.stop-list');
  track.onpointerover=e=>{
   const stop=e.target.closest('[data-link]');
   if(stop&&e.pointerType!=='touch'){
    const book=getBook(s.rows[+stop.dataset.link]);
    highlight(s,book);
    for(const b of $$('[data-book]'))b.classList.toggle('preview',b.dataset.book===book.id);
   }
  };
  track.onpointerleave=()=>{
   highlight(s);
   $('.preview',plot)?.classList.remove('preview');
  };
  let touch;
  $('.stop-list').onpointerdown=e=>{touch=e.pointerType==='touch'?e.clientX:null};
  $('.stop-list').onpointerup=e=>{
   if(touch!=null&&Math.abs(e.clientX-touch)>44)step(e.clientX<touch?1:-1);
   touch=null;
  };
  let width=$('.reader').getBoundingClientRect().width-2;
  s.observer=new ResizeObserver(([entry])=>{
   if(walker===s&&entry.contentRect.width!==width){
    width=entry.contentRect.width;chart(s);stops(s);
   }
  });
  s.observer.observe($('.reader'));
 }
 async function open(arg,home){
  const [id,at,focus]=arg.split('/'),request=generation;
  const t=ix.id.get(id)||ix.id.get('PRAYER');
  if(!t.n){location.replace('#/map/'+encodeURIComponent(t.id));return}
  const rows=await load('chains/'+t.i+'.json');
  if(request!==generation)return;
  // A verse link can be opened directly or in a new tab. Resolve its book
  // and verse to the first containing passage before saving a numbered URL.
  const target=at+' '+focus;
  const viaVerse=ix.book.has(at)&&/^\d+:\d+$/.test(focus);
  const position=viaVerse?rows.findIndex(r=>ground(r[0])<=ground(target)&&referenceEnd(r[0])>=ground(target)):null;
  const n=home?(history.state?.link??Math.max(0,rows.findIndex(r=>r[0]==='Rom 10:17'))):Math.max(0,Math.min(rows.length-1,position??((parseInt(at,10)||1)-1)));
  const byBook=new Map();
  rows.forEach((r,i)=>{
   const id=getBook(r).id;
   if(!byBook.has(id))byBook.set(id,[]);
   byBook.get(id).push(i);
  });
  view().innerHTML=`<div id="walk">${header(t,rows,home)}${board(t,rows)}</div>${home?overview():''}`;
  const focusRef=getBook(rows[n]).id+' '+focus;
  const sharedVerse=position!==-1&&/^\d+:\d+$/.test(focus)&&ground(focusRef)>=ground(rows[n][0])&&ground(focusRef)<=referenceEnd(rows[n][0])?focus:null;
  const s=walker={t,n,rows,home,byBook,token:0,focus:sharedVerse};
  step=d=>go(s,s.n+d);
  bind(s);
  await go(s,n,true);
 }
 return {open,setup,ready,close,icon,textLabel};
})();
