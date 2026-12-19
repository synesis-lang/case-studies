'use strict';

// As orientações editoriais propõem comparações. Contagens e vínculos vêm das configurações.
const roteiros = {
  endurecimento: {
    nome:'O que impede o entendimento?',
    pergunta:'Como o endurecimento se relaciona com o coração, os olhos e a falta de entendimento?',
    pista:'Compare Marcos 6:52 com Mateus 13:13–15. O que reside no coração em cada passagem?',
    inicio:'mc6_52',
  },
  dom: {
    nome:'O entendimento como dom',
    pergunta:'Quem concede ou retira o entendimento? O agente aparece no texto ou é inferido?',
    pista:'Compare 2 Timóteo 2:7 e Colossenses 1:9. Procure o sujeito do verbo e confira a marca de agente implícito.',
    inicio:'2tm2_7',
  },
  ouvir_sem_entender: {
    pista:'Compare Mateus 13:19 e 13:23. Nos dois versículos alguém ouve. O que muda no entender e nas consequências?',
    inicio:'mt13_19',
  },
  sabios_e_pequeninos: {
    nome:'A ambivalência da sabedoria',
    pergunta:'Quando o texto aproxima sabedoria e entendimento, o que acontece aos entendidos?',
    pista:'Compare Mateus 11:25, 1 Coríntios 1:19 e Colossenses 1:9. Distinga a associação entre termos da ação atribuída a um agente.',
  },
  transformacao: {
    pista:'Compare Mateus 13:13–15 e 13:23. Identifique a negação e verifique se a cura está ligada diretamente ao entender ou à conversão.',
  },
  amor: {
    pista:'Compare o verbo ἀγαπάω em Marcos 12:33 com o substantivo ἀγάπη em Colossenses 2:2. Que função o entendimento desempenha em cada caso?',
  },
};

function renderEstudo(arg) {
  const [id, alvo, hop] = arg.split('/');
  const estudos = D.configuracoes;
  const estudo = estudos.find(c => c.id === id) || estudos[0];
  const painel = $('#detalhe-configuracao');
  if (!estudo) { painel.textContent = 'Nenhum estudo declarado.'; return; }
  const guia = roteiros[estudo.id] || {};
  const base = '#/estudos/' + encodeURIComponent(estudo.id);
  const els = estudo.elementos.slice().sort((a,b) => Number(b.nucleo)-Number(a.nucleo));
  const ps = estudo.passagens;
  const comp = alvo === 'comparar';
  const atual = ps.find(p=>p.recorte===alvo) || ps.find(p=>p.recorte===guia.inicio) || ps[0];
  const ref = p => esc(ix.recorte.get(p.recorte).referencia);
  const nome = c => esc(roteiros[c.id]?.nome || c.nome);
  const seletor = $('#tema-estudo');
  seletor.innerHTML = estudos.map(c=>`<option value="${esc(c.id)}" ${c===estudo?'selected':''}>${nome(c)} · ${c.passagens.length}</option>`).join('');
  seletor.onchange=()=>{location.hash='#/estudos/'+encodeURIComponent(seletor.value)};
  const vinculos = p => unicos(els.flatMap(e=>p.elementos[e.id]||[]));
  const ids = unicos(ps.flatMap(vinculos));
  $('#lista-configuracoes').innerHTML = estudos.map(c=>`<li><a class="item" href="#/estudos/${c.id}" ${c===estudo?'aria-current="true"':''}>${nome(c)}<small>${plural(c.passagens.length,'passagem','passagens')}</small></a></li>`).join('');
  painel.innerHTML = `<div class="estudo-cab"><h2>${nome(estudo)}</h2>
    <span class="meta">${plural(ps.length,'recorte')} · ${plural(ids.length,'relação','relações')}</span></div>
    <p class="resposta">${esc(guia.pergunta || estudo.pergunta)}</p>
    <details class="criterios"><summary>Hipótese e critérios de seleção</summary>
      <p>${esc(estudo.pergunta)}</p>
      <ol>${els.map(e=>`<li>${descreverElemento(e)}</li>`).join('')}</ol>
      <p>Entram os recortes que atendem a pelo menos um critério do núcleo. Os demais critérios são examinados dentro desses recortes.</p>
      <p class="meta">Hipótese de leitura · ${esc(estudo.status)}</p>
    </details>
    ${guia.pista?`<div class="pista"><strong>Para investigar</strong> ${esc(guia.pista)}</div>`:''}
    <div id="leitura-estudo"></div>`;
  const leitura = $('#leitura-estudo');
  if (!ps.length) { leitura.textContent='Nenhum recorte atende aos critérios.'; return; }
  const abas = `<nav class="abas-estudo" aria-label="Leitura do estudo">
    <a href="${base}" ${!comp?'aria-current="page"':''}>Por passagem</a>
    <a href="${base}/comparar" ${comp?'aria-current="page"':''}>Comparar passagens</a></nav>`;
  if (comp) {
    leitura.innerHTML = abas + `<p class="meta">Cada número conta relações anotadas. O traço indica que o recorte não contém uma anotação correspondente.</p>
      <div class="matriz-rolagem"><table class="tabela-config"><thead><tr><th>Passagem</th>${els.map(e=>`<th>${esc(e.rotulo)}</th>`).join('')}</tr></thead>
      <tbody>${ps.map(p=>`<tr><th><a href="${base}/${p.recorte}">${ref(p)}</a></th>${els.map(e=>{
        const hs=p.elementos[e.id];
        return `<td>${hs?`<a href="${base}/${p.recorte}/${hs[0]}" data-rel="${e.rel}" aria-label="${ref(p)}, ${esc(e.rotulo)}, ${hs.length}">${hs.length}</a>`:'—'}</td>`;
      }).join('')}</tr>`).join('')}</tbody></table></div>`;
    return;
  }
  const hs = vinculos(atual).map(i=>ix.hop.get(i));
  const termo = n=>`<span class="no-caminho ${isFam(n)?'central':''}">${esc(glosaCurta(n))}<span lang="grc">${esc(D.lemas[n].lema_gr)}</span></span>`;
  leitura.innerHTML = abas + `<div class="ref-estudo">${ps.map(p=>`<a class="chip" href="${base}/${p.recorte}" aria-current="${p===atual}">${ref(p)}</a>`).join('')}</div>
    <div class="estudo-cab"><h3>${ref(atual)}</h3><a href="#/passagens/${atual.recorte}">Ler passagem bilíngue →</a></div>
    <p class="nota-bloco">Selecione uma ligação para consultar o trecho e sua justificativa.</p>
    <div class="mapa-estudo">${hs.map(h=>{
      const sim=D.template.relacoes[h.rel].simetrica;
      return `<button type="button" data-hop="${h.id}" data-rel="${h.rel}" aria-controls="config-glosas">
        ${termo(h.de)}<span class="arco ${sim?'mutua':'ida'}">${esc(relRotulo(h.rel))}<i></i></span>${termo(h.para)}
        <span class="estado-estudo">Ocorrência ${selo(h.polaridade)}${h.implicito?'<br>Relação implícita':''}</span>
      </button>`;
    }).join('')}</div>
    <div id="config-glosas" aria-live="polite"></div>
    <details class="criterios"><summary>Ver todas as evidências do estudo</summary>${glosas(itensDeHops(ids))}</details>`;
  const escolher = h=>{
    for(const b of $$('[data-hop]',leitura)) b.setAttribute('aria-pressed',String(b.dataset.hop===h.id));
    $('#config-glosas').innerHTML=`<div class="estudo-cab"><h3>Evidência · ${esc(h.ref)}</h3>
      <a href="#/explorar/${isFam(h.de)?h.para:h.de}">Explorar conexões →</a></div>
      <div class="glosas-lista">${glosas(itensDeHops([h.id]))}</div>`;
  };
  for (const b of $$('[data-hop]',leitura)) b.onclick=()=>{
    escolher(ix.hop.get(b.dataset.hop));
    history.replaceState(null,'',base+'/'+atual.recorte+'/'+b.dataset.hop);
    if ($('#config-glosas').getBoundingClientRect().top > innerHeight-150) $('#config-glosas').scrollIntoView({block:'center'});
  };
  escolher(hs.find(h=>h.id===hop)||hs[0]);
}
