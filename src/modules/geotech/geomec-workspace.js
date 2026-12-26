/* GeoMine — GEOMEC: a aba de vista (seção, cards numerados, resultados) e a ligação com a
   faixa GEOTECNIA e com o mapa 2D. O cálculo fica em slope-stability.js e geomec-core.js e
   roda em segundo plano: a tela não trava enquanto a superfície crítica é procurada. */
(function(root){
  'use strict';
  const GM=root.GeoMineGeomecInterno, $=id=>document.getElementById(id), fmt=GM.fmt, lerp=GM.lerp, num=GM.num;
  const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const claro=()=>document.body.classList.contains('light');
  const ver={mapa:true, fatias:true, empuxo:false, legenda:true};
  const abertos=new Set(), estudos=new Map();
  let vista=null, vistaManual=false, aba='resumo', sel=null, modo='', manualRes=null, manualCirc=null, timer=0, secaoAgendada=null, fitFrame=0, rodada=0,
    traco=null, pendente=null, montado=false, recolhido=false, envId='', emEstudo=false, litoAlvo='', litoBusca='';
  // A seção do mapa só participa da tela enquanto a sua linha realmente existe.
  // Os modelos guardados permanecem disponíveis para restaurar a feição com Desfazer.
  function secoesExistentes(){
    const presentes=new Set(), normaliza=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
    const linhaValida=f=>{
      const partes=f?.multi?f.geom:[f?.geom];
      return Array.isArray(partes)&&partes.some(P=>Array.isArray(P)&&P.some((q,i)=>{
        const p=P[i-1];
        return i>0&&Array.isArray(p)&&Array.isArray(q)&&[p[0],p[1],q[0],q[1]].every(Number.isFinite)&&Math.hypot(q[0]-p[0],q[1]-p[1])>1e-9;
      }));
    };
    for(const L of S.layers||[]){
      if(!L||L.gtype!=='line'||!L._geomecSecao&&!temGEOMEC(L))continue;
      for(const f of L.features||[]){
        const id=f?.props?.GEOMEC||L._geomecSecao,tipo=normaliza(f?.props?.TIPO||f?.props?.CLASSE);
        if(id&&(!tipo||tipo==='secao')&&linhaValida(f))presentes.add(String(id));
      }
    }
    return GM.secoes().filter(s=>(s.origem==='mapa'||s.linha?.length===2)?presentes.has(String(s.id)):true);
  }
  function secaoExistente(){
    const lista=secoesExistentes(),id=GM.estado().ativa,s=lista.find(s=>s.id===id)||lista[0]||null;
    if(s&&s.id!==id)GM.ativar(s.id);
    else if(!s)GM.estado().ativa='';
    return s;
  }
  let listaRenderizada='',secaoRenderizada='',conferenciaPendente=false;
  function camadasMudaram(){
    if(conferenciaPendente)return;
    conferenciaPendente=true;
    queueMicrotask(()=>{
      conferenciaPendente=false;
      if(!montado)return;
      const lista=secoesExistentes(),chave=lista.map(s=>s.id).join('|');
      holeProfile=null;
      if(chave===listaRenderizada){if(!$('gmGeomecWorkspace').hidden)desenha();return;}
      const s=sec(),mudouAtiva=secaoRenderizada!==(s?.id||''),visivel=!$('gmGeomecWorkspace').hidden;
      if(mudouAtiva){
        rodada++;GM.cancela();cancelaCalculoAgendado();emEstudo=false;vista=null;vistaManual=false;sel=null;saiDoModo();estado('','');
        if(visivel)trocaSecao();else renderSeletor();
      }else{
        renderSeletor();if(visivel&&aba==='todas')pintaAba();
      }
    });
  }

  const sec=secaoExistente, res=()=>GM.resultado(sec());
  const sujoProjeto=()=>{ try{ root.GeoMineSessionAutosave?.markDirty?.('seções geomecânicas'); }catch(e){} };
  const aviso=t=>{ try{ toast(t); }catch(e){} };
  const DICA_NA='Linha freática: toque para criar um ponto, arraste para mover, dois toques num ponto para apagar.';
  /* Vai para o mapa 2D sem tirar a faixa GEOTECNIA de cima (a vista de mapa dessa categoria). */
  function vaiAoMapa(){
    let v='map';
    try{ if(!(typeof RIB_COMMAND_CAT==='string'&&RIB_COMMAND_CAT)) RIB_CAT_ATUAL='geotecnia'; const c=CATS.find(x=>x.id===RIB_CAT_ATUAL); if(c&&c.view&&mapaVista2D(c.view)) v=c.view; }catch(e){}
    switchView(v);
  }

  /* ------------------------------ montagem ------------------------------ */
  function mount(){
    if(montado) return;
    montado=true;
    const w=document.createElement('section');
    w.id='gmGeomecWorkspace'; w.hidden=true; w.style.display='none'; w.setAttribute('aria-label','Geomecânica — estabilidade de taludes');
    w.innerHTML=`<header class="gmg-top">
        <button type="button" class="tbtn gmg-ic" data-a="painel" title="Mostrar ou recolher os cards" aria-label="Mostrar ou recolher os cards">☰</button>
        <strong>GEOMEC</strong>
        <button type="button" class="tbtn" data-a="png" title="Baixar a seção e o resumo dos resultados em PNG" disabled>Baixar perfil (PNG)</button>
        <span class="gmg-fs" id="gmgFS" role="status" hidden></span>
        <span class="gmg-estado" id="gmgEstado" aria-live="polite"></span>
        <button type="button" class="tbtn gmg-calc" data-a="calcular" title="Procurar a superfície crítica">▶ Calcular</button>
      </header>
      <div class="gmg-secoes-bar">
        <div id="gmgSecoes" role="tablist" aria-label="Seções geomecânicas"></div>
        <button type="button" class="tbtn" data-a="nova" title="Nova seção">＋ Seção</button>
      </div>
      <div class="gmg-body" id="gmgSecaoConteudo" role="tabpanel">
        <aside class="gmg-side" id="gmgSide"></aside>
        <div class="gmg-main">
          <div class="gmg-wrap" id="gmgWrap">
            <canvas id="gmgCanvas" aria-label="Seção geomecânica"></canvas>
            <div class="gmg-chips" id="gmgChips"></div>
            <div class="gmg-dica" id="gmgDica" hidden></div>
            <div class="gmg-vazio" id="gmgVazio" hidden></div>
          </div>
          <div class="gmg-res" id="gmgRes">
            <div class="gmg-res-h"><nav class="gmg-tabs" id="gmgTabs" role="tablist"></nav><button type="button" class="mini gmg-res-rec" id="gmgResRec" data-a="recolhe-res" aria-expanded="true" aria-controls="gmgResB" title="Recolher os resultados" aria-label="Recolher os resultados">▾</button></div>
            <div class="gmg-res-b" id="gmgResB"><div class="gmg-graf" id="gmgGrafBox"><canvas id="gmgGraf" aria-label="Gráfico do resultado"></canvas></div><div class="gmg-tab-html" id="gmgHtml"></div></div>
          </div>
        </div>
      </div>`;
    $('main').append(w);
    const tab=document.createElement('button');
    tab.type='button'; tab.className='a3-view-tab'; tab.dataset.view='geomec'; tab.textContent='GEOMEC'; tab.title='Geomecânica — estabilidade de taludes'; tab.onclick=()=>open();
    const ref=$('a3ViewTabs')?.querySelector('[data-view="layout"]'); if(ref) ref.after(tab);
    const ro=new ResizeObserver(()=>{ scheduleFit(); if(!w.hidden){ largura(); if(!vistaManual) vista=null; desenha(); pintaAba(); } });
    for(const el of [$('main'),$('cmdBox'),document.querySelector('.readout'),$('gmgWrap'),$('gmgRes')]) if(el) ro.observe(el);
    if($('cmdBox')) new MutationObserver(scheduleFit).observe($('cmdBox'),{attributes:true,attributeFilter:['style']});
    root.addEventListener('resize',scheduleFit);
    w.addEventListener('click',noClique); pintaRecolheRes();
    w.addEventListener('input',naEntrada);
    w.addEventListener('change',naMudanca);
    ligaCanvas($('gmgCanvas'));
    $('gmgSecoes').addEventListener('keydown',teclaDasSecoes);
    $('gmgSecoes').addEventListener('focusin',camadasMudaram);
    $('propDock')?.addEventListener('click',e=>{
      const b=e.target.closest('[data-gmg-png]');if(!b)return;
      const s=secoesExistentes().find(q=>String(q.id)===b.dataset.gmgPng);
      if(s)void exportaPNG(s);
    });
    new MutationObserver(()=>{ if(!w.hidden){ desenha(); pintaAba(); } }).observe(document.body,{attributes:true,attributeFilter:['class']});
    document.addEventListener('keydown',e=>{
      if(e.key!=='Escape'||w.hidden||!modo) return;
      const tag=(document.activeElement&&document.activeElement.tagName)||'';
      if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT') return;
      saiDoModo(); renderCards(); pintaTopo(); desenha(); pintaAba();
    });
  }
  /* Em área estreita (iPad em pé, painéis abertos) os cards viram uma gaveta por cima do
     desenho, aberta e fechada pelo ☰; na primeira vez ela começa fechada para a seção aparecer. */
  let estreito=null;
  function largura(){
    const w=$('gmGeomecWorkspace'); if(!w||w.hidden) return;
    const e=w.clientWidth>0&&w.clientWidth<700;
    if(e===estreito) return;
    if(e&&estreito!==true&&sec()) recolhido=true;
    estreito=e;
    w.classList.toggle('gmg-estreito',e);
    w.classList.toggle('sem-cards',recolhido||!sec()||!!pendente);
  }
  /* PAINEL DE RESULTADOS RECOLHÍVEL (pedido de 29/11/2026, print IMG_0334, com o fim da fileira
     de abas circulado: "inclua um botão de recolher… para que essa aba seja recolhida também").
     Recolhido, fica só a fileira de abas e a seção ocupa a altura toda. Vale para o aparelho. */
  const CHAVE_RES='geomine.geomec.resRecolhido';
  let resRecolhido=false; try{ resRecolhido=localStorage.getItem(CHAVE_RES)==='1'; }catch(_){}
  function pintaRecolheRes(){
    const w=$('gmGeomecWorkspace'), b=$('gmgResRec'); if(!w||!b) return;
    w.classList.toggle('sem-res',resRecolhido);
    b.textContent=resRecolhido?'▴':'▾'; b.setAttribute('aria-expanded',String(!resRecolhido));
    const t=resRecolhido?'Mostrar os resultados':'Recolher os resultados'; b.title=t; b.setAttribute('aria-label',t);
  }
  function recolheRes(v){
    resRecolhido=!!v; try{ localStorage.setItem(CHAVE_RES,resRecolhido?'1':'0'); }catch(_){}
    pintaRecolheRes(); scheduleFit();
    requestAnimationFrame(()=>{ try{ desenha(); if(!resRecolhido) pintaAba(); }catch(_){} });
  }
  function scheduleFit(){
    if(fitFrame) return;
    fitFrame=requestAnimationFrame(()=>{ fitFrame=0;
      const w=$('gmGeomecWorkspace'), host=$('main'); if(!w||w.hidden||!host) return;
      const box=host.getBoundingClientRect(); let sobra=0;
      for(const el of [$('cmdBox'),document.querySelector('.readout')]){
        const r=el?.getBoundingClientRect();
        if(r&&r.height>0&&r.right>box.left&&r.left<box.right&&r.bottom>box.top&&r.top<box.bottom) sobra=Math.max(sobra,Math.ceil(box.bottom-r.top+1));
      }
      const b=sobra+'px'; if(w.style.bottom!==b) w.style.bottom=b;
    });
  }
  /* Abre a aba. O desenho acontece em mostrou(), chamado pelo switchView. */
  function open(){
    mount();
    try{ RIB_CAT_ATUAL='geotecnia'; }catch(e){}
    try{ if(S.tool!=='select') setTool('select'); }catch(e){}
    switchView('geomec');
    return api;
  }
  function mostrou(){
    mount();
    largura(); renderTudo(); scheduleFit();
    sincronizaMapa();                                   /* cada seção com a sua camada na aba Camadas */
    const s=sec();
    if(s&&!res()&&!pendente&&s.auto!==false&&!GM.ocupado()) calcula();
  }

  /* ------------------------------ estado da tela ------------------------------ */
  function saiDoModo(){ modo=''; manualRes=null; manualCirc=null; const d=$('gmgDica'); if(d) d.hidden=true; }
  function trocaSecao(){
    vista=null; vistaManual=false; sel=null; saiDoModo(); if(aba==='env'||aba==='fatia') aba='resumo';
    renderTudo();
    const s=sec();
    if(s&&!res()&&s.auto!==false) calcula();
  }
  function estado(txt,tipo){
    const e=$('gmgEstado'), w=$('gmGeomecWorkspace');
    if(e) e.textContent=txt||'';
    if(w){ if(tipo) w.dataset.estado=tipo; else delete w.dataset.estado; }
  }
  /* Algo mudou na seção: redesenha já e recalcula logo em seguida (ou espera o Calcular). */
  function cancelaCalculoAgendado(){ clearTimeout(timer); secaoAgendada=null; }
  function mudou(estrutura){
    const s=sec(); if(!s) return;
    estudos.delete(s.id); sujoProjeto();
    if(estrutura) renderCards();
    if(modo==='manual') atualizaManual(false);
    desenha();
    cancelaCalculoAgendado();
    if(s.auto===false){
      rodada++; GM.cancela(); GM.esquece(s);
      estado('alterado — toque em Calcular','pend'); pintaTopo(); pintaAba();
      return;
    }
    estado('recalculando…','calc');
    secaoAgendada=s; timer=setTimeout(calcula,350);
  }
  function calcula(){
    const s=sec(); if(!s) return;
    cancelaCalculoAgendado();
    GM.cancela();
    const minha=++rodada, tinha=!!res();
    estado('calculando…','calc');
    const fim=r=>{
      if(minha!==rodada||sec()!==s) return;
      estado(r&&r.ok?(r.pior&&r.condicao?'pior caso: '+GM.CONDICOES[r.condicao]+' · ':'')+fmt(r.busca.validas,0)+' superfícies · '+fmt(r.ms/1000,1)+' s':'','');
      if(r&&r.condicoes) renderCards();
      if(modo==='manual') atualizaManual(false);
      sel=null; if(!vistaManual&&!tinha) vista=null;
      pintaTopo(); desenha(); pintaAba(); sincronizaMapa();
    };
    GM.calculaAsync(s,(i,n,c)=>{ if(minha===rodada) estado('pior caso: '+GM.CONDICOES[c]+' ('+(i+1)+' de '+n+')…','calc'); }).then(fim,e=>{
      if(e&&e.cancelado) return;
      console.error('GEOMEC',e);
      fim(GM.aplica(s,{res:{ok:false, motivo:e&&e.message||'Falha no cálculo.'}, resumo:null}));
    });
  }
  async function calculaTodas(){
    const lista=secoesExistentes().slice(), atual=sec(); if(!lista.length) return;
    cancelaCalculoAgendado(); GM.cancela();
    const minha=++rodada;
    try{
      for(let i=0;i<lista.length;i++){
        if(minha!==rodada) return;
        estado('calculando '+(i+1)+' de '+lista.length+'…','calc');
        await GM.calculaAsync(lista[i]);
        if(minha===rodada&&aba==='todas') pintaAba();
      }
    }catch(e){ if(!(e&&e.cancelado)) console.error('GEOMEC',e); }
    if(minha!==rodada) return;
    estado('','');
    if(sec()===atual){ pintaTopo(); desenha(); pintaAba(); }
    sincronizaMapa(); sujoProjeto();
  }

  /* ------------------------------ topo ------------------------------ */
  function renderSeletor(){
    const lista=secoesExistentes(), s=sec(), strip=$('gmgSecoes'); if(!strip)return;
    const selected=s?.id||'', reveal=selected!==secaoRenderizada;
    listaRenderizada=lista.map(q=>q.id).join('|');secaoRenderizada=selected;
    const old=new Map(Array.from(strip.children,b=>[b.dataset.id,b]));
    let active=null;
    for(const [i,q] of lista.entries()){
      const id=String(q.id), on=q===s;
      let b=old.get(id);old.delete(id);
      if(!b){
        b=document.createElement('button');b.type='button';b.className='gmg-secao-tab';
        b.setAttribute('role','tab');b.setAttribute('aria-controls','gmgSecaoConteudo');
        b.id='gmg-tab-'+encodeURIComponent(id);b.dataset.a='ativa';b.dataset.id=id;
        const name=document.createElement('span'),fs=document.createElement('small');b.append(name,fs);
      }
      if(strip.children[i]!==b)strip.insertBefore(b,strip.children[i]||null);
      const name=q.nome||'Seção', fs=Number.isFinite(q.resumo?.FS)?'FS '+fmt(q.resumo.FS,2):'';
      if(b.firstChild.textContent!==name)b.firstChild.textContent=name;
      if(b.lastChild.textContent!==fs)b.lastChild.textContent=fs;
      b.lastChild.hidden=!fs;b.title=[name,fs].filter(Boolean).join(' · ');
      b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;b.disabled=!!pendente;
      if(on)active=b;
    }
    for(const b of old.values())b.remove();
    const panel=$('gmgSecaoConteudo');
    if(active)panel.setAttribute('aria-labelledby',active.id);else panel.removeAttribute('aria-labelledby');
    if(active&&reveal)requestAnimationFrame(()=>{
      if(!active.isConnected||active.getAttribute('aria-selected')!=='true')return;
      const a=active.getBoundingClientRect(), b=strip.getBoundingClientRect();
      if(a.left<b.left)strip.scrollLeft+=a.left-b.left;
      else if(a.right>b.right)strip.scrollLeft+=a.right-b.right;
    });
  }
  function teclaDasSecoes(e){
    const strip=e.currentTarget, b=e.target.closest('[role="tab"]');
    if(!b||b.disabled||e.altKey||e.metaKey||e.ctrlKey)return;
    const tabs=Array.from(strip.children),i=tabs.indexOf(b);
    const next={Home:0,End:tabs.length-1,ArrowLeft:(i+tabs.length-1)%tabs.length,ArrowRight:(i+1)%tabs.length}[e.key];
    if(next==null)return;
    e.preventDefault();e.stopPropagation();tabs[next].focus({preventScroll:true});tabs[next].click();
  }
  function pintaTopo(){
    renderSeletor();
    const s=sec(), b=$('gmgFS'), r=res(); if(!b) return;
    const adm=s?GM.admEfetivo(s):1.5;
    if(pendente) b.hidden=true;
    else if(s&&r&&r.ok){
      const c=r.critica;
      b.innerHTML=`<b>FS ${fmt(c.FS,3)}</b><small>${r.condicao&&r.condicao!=='desenhado'||r.pior?h((r.pior?'pior caso: ':'')+GM.CONDICOES[r.condicao])+' · ':''}${h(GM.METODOS[c.metodo]||'')} · ${c.sup.tipo==='circulo'?'circular':'não circular'} · ${c.FS>=adm?'atende a':'abaixo de'} ${fmt(adm,2)}</small>`;
      b.style.setProperty('--gmg-cor',GM.corFS(c.FS,adm)); b.hidden=false;
    } else if(s&&r&&!r.ok){
      b.innerHTML=`<b>sem resultado</b><small>${h(r.motivo||'')}</small>`; b.style.setProperty('--gmg-cor',GM.corClasse.nd); b.hidden=false;
    } else if(s&&s.resumo){
      b.innerHTML=`<b>FS ${fmt(s.resumo.FS,3)}</b><small>${h(GM.METODOS[s.resumo.metodo]||'')} · do último cálculo salvo</small>`;
      b.style.setProperty('--gmg-cor',GM.corFS(s.resumo.FS,adm)); b.hidden=false;
    } else b.hidden=true;
  }

  /* ------------------------------ cards ------------------------------ */
  const info=(rot,txt)=>`<details class="gm-card-info"><summary aria-label="${h(rot)}">ⓘ</summary><p>${txt}</p></details>`;
  const campo=(rot,attr,val,extra)=>`<div><label class="field">${rot}</label><input ${attr} value="${h(val??'')}" inputmode="decimal" autocomplete="off" ${extra||''}></div>`;
  function cardSecao(s){
    const p=s.parametros, t=p?GM.terrenoTalude(p):null;
    /* De onde veio a seção (fontes, passo, degrau, trecho de fora): fica no ⓘ, não no card —
       pedido de 23/11/2026 com o texto circulado: "esse texto não precisa". */
    const origem=!p&&s.origem==='mapa'?`Cortada no mapa · ${fmt(s.comprimento||0,1)} m · ${s.terreno.length} pontos no terreno${s.passo?' · passo '+fmt(s.passo,2)+' m':''}${s.fontes?`<br>Topografia: ${h(s.fontes.topografia.nome)}${s.fontes.topografia.tipo==='vetor'?' (curvas/linhas com cota)':''} · ${s.fontes.projeto?'projeto ('+(s.fontes.projeto.papel==='cava'?'cava':'pilha')+'): '+h(s.fontes.projeto.nome):'sem projeto — talude natural'}`:''}${s.degraus&&s.degraus.length?`<br>${s.fontes&&s.fontes.projeto&&s.fontes.projeto.papel==='cava'?'Crista do desenho abaixo do terreno':'Pé do desenho acima do terreno'}: degrau de ${fmt(Math.max(...s.degraus.map(q=>q.altura)),1)} m em ${s.degraus.map(q=>fmt(q.em,1)+' m').join(' e ')}, como os perfis mostram.`:''}${s.encurtada?`<br>A linha acaba dentro do projeto: a seção vai até o último traço dele${s.encurtada.fim?' (ficaram de fora '+fmt(s.encurtada.fim,1)+' m no fim)':''}${s.encurtada.inicio?' (ficaram de fora '+fmt(s.encurtada.inicio,1)+' m no início)':''}.`:''}${!(s.degraus&&s.degraus.length)&&s.prolongado&&s.prolongado.length?`<br>Seção cortada com a face prolongada até o terreno (versão das 10h31 de 23/11/2026): corte de novo para ter só o que os perfis mostram.`:''}`:'';
    return `<section class="gm-work-card" data-card="secao"><div class="gm-card-heading"><span class="gm-card-step">1</span><b>Seção</b>${info('Sobre a seção','A seção é desenhada em escala 1:1. Vem de uma linha traçada no mapa (o terreno e os contatos são cortados das superfícies do projeto, na resolução nativa) ou de um talude paramétrico. O maciço desliza para o lado mais baixo; a base do modelo limita a profundidade das superfícies.'+(origem?'<br><br><b>Esta seção.</b> '+origem:''))}</div>
      <label class="field">Nome</label><input data-c="nome" value="${h(s.nome)}" autocomplete="off">
      ${p?`<div class="gmg-g2">${campo('Bancadas','data-p="bancadas"',p.bancadas)}${campo('Altura da bancada (m)','data-p="altura"',p.altura)}${campo('Ângulo da face (°)','data-p="angulo"',p.angulo)}${campo('Berma (m)','data-p="berma"',p.berma)}</div>
        <div class="gmg-nota" id="gmgTaludeNota">altura total ${fmt(t.altura,1)} m · ângulo geral ${fmt(t.geral,1)}°</div>`
        :''}
      <div class="gmg-g2"><div><label class="field">Desliza para</label><select data-c="sentido"><option value="auto"${s.sentido==='auto'?' selected':''}>o lado mais baixo</option><option value="dir"${s.sentido==='dir'?' selected':''}>a direita</option><option value="esq"${s.sentido==='esq'?' selected':''}>a esquerda</option></select></div>
        ${campo('FS admissível','data-c="fsAdm"',s.fsAdm)}${campo('Base do modelo (cota)','data-c="base"',s.base,`placeholder="${fmt(GM.base(Object.assign({},s,{base:''})),1)}"`)}
        <div class="gmg-meio"><label class="gmg-check"><input type="checkbox" data-c="auto"${s.auto!==false?' checked':''}> recalcular a cada alteração</label></div></div>
    </section>`;
  }
  /* a rocha de fundação não pode ser a primeira camada: é ela que forma o talude */
  function rochaNoTopo(s,mat,lito){
    const b=GM.litologia(lito); if(!b||b.modelo!=='rocha'||!s.camadas[0]||s.camadas[0].mat!==mat) return false;
    aviso('A primeira camada é o próprio talude. A rocha de fundação vale para as camadas de baixo.'); return true;
  }
  function fonteMaterial(b){
    const url=GM.linkLitologia?.(b),txt=h(GM.fonteLitologia(b));
    return url?`<a href="${h(url)}" target="_blank" rel="noopener noreferrer">${txt}</a>`:txt;
  }
  function corpoMaterial(id,m,k){
    const md=m.modelo||'mc', bib=GM.biblioteca(), grupos=GM.GRUPOS_LITO||[...new Set(bib.map(b=>b.grupo||'Valores típicos'))], lito=m.lito&&GM.litologia?GM.litologia(m.lito):null;
    const f=(rot,key,extra)=>campo(rot,`data-m="${h(id)}" data-k="${key}"`,m[key],extra);
    let campos='';
    if(md==='mc') campos=f('c′ (kPa)','c')+f('φ′ (°)','phi')+f('ru','ru');
    else if(md==='su') campos=f('Su (kPa)','su')+f('ganho (kPa/m)','suK')+f('cota de Su','zRef');
    else if(md==='hb') campos=f('σci (MPa)','sci')+f('GSI','GSI')+f('mi','mi')+f('D','D');
    else if(md==='leps') campos=f('φ0 a 100 kPa (°)','phi0')+f('queda por ciclo log (°)','dphi');
    else if(md==='tab') campos=`<div class="gmg-larga"><label class="field">Pontos σ′n τ (kPa), um par por linha</label><textarea data-m="${h(id)}" data-k="tab" rows="4">${h(m.tab||'')}</textarea></div>`;
    return `<div class="gmg-g2"><div class="gmg-larga"><label class="field">Nome</label><input data-m="${h(id)}" data-k="nome" value="${h(m.nome)}" autocomplete="off"></div>
        <div><label class="field">Cor</label><input type="color" data-m="${h(id)}" data-k="cor" value="${h(m.cor||'#c9a26b')}"></div>
        <div class="gmg-larga"><label class="field">Banco de litologias</label><div class="gmg-linha"><select data-bib="${h(id)}" aria-label="Litologia do banco"><option value="">escolher a litologia…</option>${grupos.map(g=>`<optgroup label="${h(g)}">${bib.filter(b=>(b.grupo||'Valores típicos')===g&&(b.modelo!=='rocha'||k>0)).map(b=>`<option value="${h(b.id)}"${lito===b?' selected':''}>${h(b.nome)}</option>`).join('')}</optgroup>`).join('')}</select><button type="button" class="mini" data-a="banco" data-id="${h(id)}" title="Tabela do banco, com faixas e fontes">tabela</button></div></div>
        <div class="gmg-larga"><label class="field">Resistência</label><select data-m="${h(id)}" data-k="modelo">${Object.entries(GM.MODELOS).filter(([v])=>(v!=='rocha'||k>0)&&(v!=='hb'||md==='hb')).map(([v,t])=>`<option value="${v}"${v===md?' selected':''}>${h(t)}</option>`).join('')}</select></div>
        ${f('γ (kN/m³)','gama')}${md==='rocha'?'':f('γ saturado','gamaSat','placeholder="igual a γ"')}${campos}</div>
      ${lito?`<p class="gmg-nota">${h(lito.nome)}: ${h(GM.faixaLitologia(lito))}${lito.nota?' — '+h(lito.nota):''}.<br>Fonte: ${fonteMaterial(lito)}. Valores típicos: confirme com ensaios.</p>`:''}
      ${(()=>{ const c=(sec()||{camadas:[]}).camadas[k]; return c&&c.fonte&&c.fonte.tipo==='profundidade'?`<div class="gmg-g2">${campo('Topo: distância abaixo (m)',`data-dist="${k}"`,c.fonte.h)}<p class="gmg-nota gmg-larga">${h(c.fonte.nome||'')}</p></div>`:''; })()}
      <div class="gmg-bts">${md==='hb'||md==='leps'||md==='tab'?`<button type="button" class="mini" data-a="envoltoria" data-id="${h(id)}">ver a envoltória τ × σ</button>`:''}
      ${k>0?`<button type="button" class="mini gmg-perigo" data-a="remove-camada" data-k="${k}">remover a camada</button>`:''}</div>`;
  }
  function cardMateriais(s){
    return `<section class="gm-work-card" data-card="materiais"><div class="gm-card-heading"><span class="gm-card-step">2</span><b>Camadas e materiais</b>${info('Sobre as camadas','De cima para baixo. A primeira camada começa no terreno; cada uma das outras começa na sua linha de topo (um contato cortado no mapa ou uma cota) e nunca sobe acima das de cima — onde as linhas se encontram, a camada acunha. O banco de litologias traz valores típicos com a faixa e a fonte de cada um (solos residuais, estéril e rejeito, solos USCS, rochas por Hoek–Brown e planos fracos): são de partida, confira com ensaios. Sem uma superfície de contato, informe a distância: a linha acompanha a topografia (ou outro contato) nessa profundidade, medida na vertical.')}</div>
      <div id="gmgMats">${s.camadas.map((c,k)=>{ const m=s.materiais[c.mat]||{}, ab=abertos.has(c.mat);
        return `<div class="gmg-mat${ab?' aberta':''}" data-mat="${h(c.mat)}"><button type="button" class="gmg-mat-h" data-a="abre-mat" data-id="${h(c.mat)}" aria-expanded="${ab}"><i style="background:${h(m.cor||'#c9a26b')}"></i><span><b>${h(m.nome||c.mat)}</b><small>${h(GM.resumoMaterial(m))}</small></span><em>${ab?'▴':'▾'}</em></button>
          ${ab?`<div class="gmg-mat-b">${corpoMaterial(c.mat,m,k)}</div>`:''}</div>`; }).join('')}</div>
      <div class="gmg-linha"><input id="gmgCotaNova" inputmode="decimal" placeholder="cota do contato" aria-label="Cota do novo contato" autocomplete="off"><button type="button" class="mini" data-a="nova-camada">＋ camada por cota</button></div>
      ${(()=>{ const R=GM.referenciasContato(s); return `<div class="gmg-linha gmg-dist"><input id="gmgDistNova" inputmode="decimal" placeholder="distância (m)" aria-label="Distância do novo contato abaixo da referência, em metros (por exemplo, 5)" autocomplete="off">${R.length>1?`<select id="gmgDistRef" aria-label="Abaixo de quê">${R.map(r=>`<option value="${h(r.id)}">abaixo ${h(r.nome)}</option>`).join('')}</select>`:''}<button type="button" class="mini" data-a="nova-camada-dist">＋ camada ${R.length>1?'por distância':'abaixo da topografia'}</button></div>`; })()}
      <button type="button" class="mini" data-a="banco" data-id="">Banco de litologias: φ′, c′ e γ com faixas e fontes</button>
    </section>`;
  }
  /* NA raster stores elevations, never water depth. Commit a complete profile atomically. */
  const naRasterUI=new Map();
  let naSessao=0;
  const nomeNA=r=>/^(?:water[-_ ]?level|groundwater|piezometric)$/i.test(String(r?.quantity||''))||
    /(?:^|[\s_-])NA(?:$|[\s_-])|n[ií]vel.*[aá]gua|fre[aá]tic|piezom[eé]tric|groundwater|water.?level/i.test(String(r?.name||''));
  function rasterNAValido(r,explicito){
    if(!r?.d||r.d.tin)return false;
    if(root.GeoMineChannelDEM?.isElevation&&!root.GeoMineChannelDEM.isElevation(r))return false;
    if(/orto[\s_-]*(?:foto|mosaico|imagem)|orthophoto|mosaic/i.test(String(r.name||'')))return false;
    try{if(r.d._img0?.getSamplesPerPixel()>1)return false;}catch(e){}
    return explicito||nomeNA(r)||!GM.rasterSemCota(r);
  }
  const rastersNA=()=>superficies().filter(r=>rasterNAValido(r,false));
  function uiNA(s){
    let u=naRasterUI.get(s.id);
    if(!u){const a=GM.agua(s);u={origem:a.modo==='linha'?(a.origem==='raster'?'raster':'linha'):'nenhuma',id:String(a.fonteRaster?.id??''),ocupado:false,erro:''};naRasterUI.set(s.id,u);}
    return u;
  }
  function naManual(s){
    const a=GM.agua(s);a.origem='manual';delete a.fonteRaster;
    naRasterUI.set(s.id,{origem:a.modo==='linha'?'linha':'nenhuma',id:'',ocupado:false,erro:''});
  }
  function contextoNA(s,p){
    const projeto=S.projectId,geracao=root.GeoMineSessionAutosave?.state?.generation,sessao=naSessao;
    return ()=>naSessao===sessao&&S.projectId===projeto&&root.GeoMineSessionAutosave?.state?.generation===geracao&&
      (p?pendente===p:!pendente&&sec()===s);
  }
  function confereNA(atual){if(!atual())throw Object.assign(new Error('Operação cancelada: a seção ou o projeto mudou.'),{name:'AbortError'});}
  function converteNA(p,de,para){
    if(String(de)===String(para))return p.slice(0,2);
    if(typeof proj4!=='function')throw new Error('Não foi possível transformar o CRS do raster para o da seção.');
    const q=proj4(de,para,p.slice(0,2));
    if(!q.every(Number.isFinite))throw new Error('CRS do raster incompatível com a seção.');
    return q;
  }
  async function perfilRasterNA(s,r,atual,aprovadas){
    if(!rasterNAValido(r,true))throw new Error('Escolha um GeoTIFF de uma banda com cotas do nível d’água em metros.');
    if(!s.linha||s.linha.length!==2)throw new Error('O perfil do raster requer uma seção traçada no mapa.');
    const crs=s.crs||S.workCRS,x0=s.terreno[0][0],x1=s.terreno.at(-1)[0],W=x1-x0;
    if(!(W>0))throw new Error('A seção não possui um eixo válido.');
    const eixo=[pontoNaLinha(s,x0),pontoNaLinha(s,x1)];
    let passo;
    const {plano,series}=await profComFontes([r],{current:atual,aprovadas},([fonte])=>{
      // O NA usa meio pixel para interpolação bilinear, sempre sobre a fonte escolhida.
      passo=fonte.resolution/2;
      if(!(passo>0)||!Number.isFinite(passo))throw new Error('Resolução do raster inválida.');
      if(Math.ceil(W/passo)>49000)throw new Error('O perfil excede 49.000 estações. Use um trecho menor.');
      const P=root.GeoMineLongitudinalComparison.sample({points:eixo,step:passo,exactStep:true,workCRS:crs});
      P.pts=P.pts.map(p=>converteNA(p,crs,S.workCRS));return P;
    },'bilinear');
    confereNA(atual);
    const z=series[0].z,info=series[0].gridSource;
    if(z.length<2||z.some(v=>!Number.isFinite(v)))throw new Error('O raster de NA não cobre toda a seção ou contém células sem dados. O NA anterior foi mantido.');
    return {linha:plano.dist.map((x,i)=>[x0+x,z[i]]),fonte:{id:r.id,nome:r.name,crs:info.crs,crsSecao:crs,passo,metodo:'bilinear',unidade:'m',
      resolucao:[info.cs,info.csy],gradeTrabalho:info.kind==='resampled',eixo:eixo.map(p=>p.slice()),obtidoEm:new Date().toISOString()}};
  }
  function aplicaPerfilNA(s,P){
    const a=GM.agua(s);a.modo='linha';a.origem='raster';a.linha=P.linha;a.fonteRaster=P.fonte;
    if(a.condicao==='seco'||a.condicao==='saturado')a.condicao='desenhado';
    a.incluir.desenhado=true;
    naRasterUI.set(s.id,{origem:'raster',id:String(P.fonte.id),ocupado:false,erro:''});
  }
  async function usaRasterNA(s){
    const u=uiNA(s);if(u.ocupado)return;
    const r=rastersNA().find(r=>String(r.id)===u.id);
    if(!r){u.erro='Escolha ou importe o raster de nível d’água.';renderCards();return;}
    const atual=contextoNA(s,null);u.ocupado=true;u.erro='';renderCards();
    try{
      const P=await perfilRasterNA(s,r,()=>atual()&&naRasterUI.get(s.id)===u&&S.rasters.includes(r));
      aplicaPerfilNA(s,P);saiDoModo();mudou(true);
      aviso('NA obtido do raster “'+r.name+'”.'+(P.fonte.gradeTrabalho?' Usada a grade de trabalho disponível.':''));
    }catch(e){if(atual()&&e.name!=='AbortError'){u.erro=e.message;aviso(e.message);}}
    finally{u.ocupado=false;hideLoad();if(atual())renderCards();}
  }
  function controlesRasterNA(s){
    const u=uiNA(s),a=GM.agua(s),R=rastersNA(),salvo=a.origem==='raster'&&a.fonteRaster,existe=R.some(r=>String(r.id)===u.id);
    return `<div class="gmg-na-raster"><label class="field">Raster de nível d’água (cotas em m)</label>
      <select data-na="raster" aria-label="Raster do nível d’água"${u.ocupado?' disabled':''}><option value="">— escolher raster —</option>${!existe&&u.id?`<option value="${h(u.id)}" selected>${h(salvo?.nome||'Raster anterior')} — fonte indisponível</option>`:''}${R.map(r=>`<option value="${h(r.id)}"${String(r.id)===u.id?' selected':''}>${h(r.name)}</option>`).join('')}</select>
      <div class="gmg-bts"><button type="button" class="mini" data-a="importa-na"${u.ocupado?' disabled':''}>Importar GeoTIFF de NA</button><button type="button" class="mini" data-a="usa-raster-na"${u.ocupado||!s.linha?' disabled':''}>${u.ocupado?'Obtendo perfil…':salvo&&String(salvo.id)===u.id?'Atualizar perfil':'Usar perfil do raster'}</button></div>
      ${!s.linha?'<p class="gmg-nota">Disponível para seções traçadas no mapa.</p>':''}
      ${salvo?`<p class="gmg-nota">NA aplicado: ${h(salvo.nome)} · passo ${fmt(salvo.passo,2)} m${salvo.gradeTrabalho?' · grade de trabalho':''}. O perfil fica salvo no projeto.</p>`:'<p class="gmg-nota">Escolha o raster e use o perfil. O NA atual só muda após a leitura completa.</p>'}
      ${u.erro?`<p class="gmg-nota" role="alert">${h(u.erro)}</p>`:''}</div>`;
  }
  function cardNAPendente(p){
    const R=rastersNA();
    return `<section class="gm-work-card" data-card="na-inicial"><div class="gm-card-heading"><span class="gm-card-step">4</span><b>Nível d’água (opcional)</b>${info('Raster de NA','GeoTIFF de uma banda com a cota absoluta da superfície freática, em metros e no mesmo referencial vertical do terreno. O perfil é extraído no eixo da seção e fica disponível no card 3 Água (NA). Não use profundidade de água nem uma imagem RGB. Células sem dados não são interpoladas através de lacunas.')}</div>
      <label class="field">Raster de nível d’água</label><select data-pend="na" aria-label="NA da nova seção"${p.ocupado?' disabled':''}><option value="">Sem raster de NA</option>${R.map(r=>`<option value="r:${h(r.id)}"${'r:'+r.id===p.na?' selected':''}>${h(r.name)}</option>`).join('')}</select>
      <button type="button" class="mini" data-a="importa-na"${p.ocupado?' disabled':''}>Importar GeoTIFF de NA</button>
      ${p.erroNA?`<p class="gmg-nota" role="alert">${h(p.erroNA)}</p>`:''}</section>`;
  }
  function escolheArquivoNA(){
  const treeDestination=destinoNaArvore();
    const p=pendente,s=p?null:sec();if(!p&&!s)return;
    const atual=contextoNA(s,p),u=s?uiNA(s):null,input=document.createElement('input');input.type='file';input.hidden=true;input.id='gmgNAArquivo';
    document.body.append(input);
    input.addEventListener('cancel',()=>input.remove(),{once:true});
    input.addEventListener('change',async()=>{
      const f=input.files?.[0];input.remove();if(!f||!atual())return;
      if(p){p.ocupado=true;p.erroNA='';renderTudo();}else{uiNA(s).ocupado=true;uiNA(s).erro='';renderCards();}
      let d=null;
      try{
        const control={isCurrent:atual};
        await root.GeoMineImportRecovery?.before(control);confereNA(atual);
        showLoad('Importando o raster de nível d’água…');d=await parseTIFF(f,control);confereNA(atual);
        const r={id:rid++,name:f.name.replace(/\.[^.]+$/,''),d,quantity:'water-level',unit:'m',crs:d.srcCRS||S.workCRS,
          src:{file:f.name,size:f.size,at:new Date().toISOString()},style:{mode:'hipso_hs',opacity:.8},visible:true,overlay:null,demHD:true,dispFull:true};
        if(!rasterNAValido(r,true))throw new Error('O NA deve ser um GeoTIFF de uma banda com cotas, não uma ortofoto RGB.');
        if(typeof projectNativeBindRasterSource==='function')projectNativeBindRasterSource(r,f);else r._projectSourceRaw=f;
        addProjectRaster(r,null,treeDestination);renderRaster(r);refreshUI();projectAutoSaveRaster(r);sujoProjeto();
        if(p){
          const F={id:'r:'+r.id,nome:r.name,tipo:'raster',r,agua:true},P=amostra(p.linha,[r],null,Math.max(.25,Math.hypot(p.linha[1][0]-p.linha[0][0],p.linha[1][1]-p.linha[0][1])/240));
          F.cobre=P.series[0].z.filter(Number.isFinite).length;p.fontes.push(F);p.na=F.id;
          p.previa.series.set(F.id,p.previa.dist.map(x=>{const i=P.dist.findIndex(d=>Math.abs(d-x)<1e-6);return i<0?NaN:P.series[0].z[i];}));
        }else{const u=uiNA(s);u.origem='raster';u.id=String(r.id);}
        aviso('Raster de nível d’água importado. Use cotas absolutas no mesmo referencial vertical do terreno.');
      }catch(e){if(atual()&&e.name!=='AbortError'){if(p)p.erroNA=e.message;else uiNA(s).erro=e.message;aviso(e.message);}}
      finally{
        root.GeoMineRasterImport?.release(d?._tiff);hideLoad();
        if(u)u.ocupado=false;
        if(atual()){if(p){p.ocupado=false;renderTudo();}else renderCards();}
      }
    },{once:true});
    abrirSeletorGeoTIFF(input);
  }

  function cardAgua(s){
    const a=GM.agua(s), u=uiNA(s), r=res(), tab=(r&&r.condicoes)||(s.resumo&&s.resumo.condicoes)||null, cond=a.condicao, efetiva=GM.condicaoEfetiva(s);
    const nat=s.camadas.find(c=>c.fonte&&c.fonte.natural&&c.topo);
    const linhaTab=c=>{ const disp=GM.condicaoDisponivel(s,c), t=tab&&tab.find(x=>x.cond===c), adm=GM.admCondicao(s,c),
        fs=t&&t.ok?t.FS:(!tab&&r&&r.ok&&r.condicao===c?r.critica.FS:null), on=(cond==='pior'?r&&r.condicao===c:cond===c);
      return `<tr class="${on?'on':''}${disp?'':' gmg-off'}"><td><label class="gmg-check"><input type="checkbox" data-c="agua.incluir.${c}"${a.incluir[c]?' checked':''}${disp?'':' disabled'} aria-label="Incluir ${h(GM.CONDICOES[c])} no pior caso"> <button type="button" class="gmg-link" data-a="cond" data-k="${c}"${disp?'':' disabled'}>${h(GM.CONDICOES[c])}</button></label></td>
        <td>${fs!=null?`<b style="color:${GM.corFS(fs,adm)}">${fmt(fs,3)}</b>`:disp?'—':'<small>sem NA</small>'}</td><td>${fmt(adm,2)}${fs!=null?(fs>=adm?' ✓':' ✗'):''}</td></tr>`; };
    return `<section class="gm-work-card" data-card="agua"><div class="gm-card-heading"><span class="gm-card-step">3</span><b>Água (NA)</b>${info('Sobre a água','Desenhe o NA ou use o perfil de um raster de cotas do nível d’água, em metros e no mesmo referencial vertical do terreno. O raster não é profundidade de água. O perfil salvo é atualizado pelo botão Atualizar perfil (a linha freática dá a poropressão na base de cada fatia; acima do terreno é lâmina d’água) e escolha a condição do cálculo: o NA desenhado, seco, NA crítico (o desenhado elevado de Δ, sem passar do terreno), saturado (NA na superfície) ou o pior caso — o GeoMine calcula cada condição marcada e fica com o menor FS. Referência para pilhas (NBR 13029:2017): FS ≥ 1,50 com o NA normal, no contato pilha/fundação, e ≥ 1,30 com o NA crítico, elevado no maciço da pilha. O ru dos materiais vale no NA desenhado e no crítico.')}</div>
      <div class="gmg-g2"><div class="gmg-larga"><label class="field">Condição do cálculo</label><select data-c="agua.condicao" aria-label="Condição de água do cálculo">${['desenhado','seco','critico','saturado'].map(c=>`<option value="${c}"${cond===c?' selected':''}>${h(GM.CONDICOES[c])}</option>`).join('')}<option value="pior"${cond==='pior'?' selected':''}>Pior caso entre as marcadas</option></select></div>
        <div><label class="field">Fonte do NA</label><select data-na="origem" aria-label="Fonte do NA"${u.ocupado?' disabled':''}><option value="nenhuma"${u.origem==='nenhuma'?' selected':''}>Sem linha</option><option value="linha"${u.origem==='linha'?' selected':''}>Linha freática</option><option value="raster"${u.origem==='raster'?' selected':''}>Perfil de raster</option></select></div>
        ${campo('Δ do NA crítico (m)','data-c="agua.delta"',a.delta,`placeholder="${fmt(GM.deltaCritico(Object.assign({},s,{agua:Object.assign({},a,{delta:''})})),1)} (20% da altura)"`)}</div>
      ${u.origem==='raster'?controlesRasterNA(s):''}
      ${a.modo==='linha'?`<div class="gmg-linha"><input id="gmgCotaNA" inputmode="decimal" placeholder="cota" aria-label="Cota do nível d’água horizontal" autocomplete="off"><button type="button" class="mini" data-a="na-horizontal">NA horizontal</button></div>
      <div class="gmg-bts">${nat?'<button type="button" class="mini" data-a="na-contato" title="NBR 13029: NA normal no contato pilha/fundação">NA no contato pilha/fundação</button>':''}<button type="button" class="mini${modo==='na'?' on':''}" data-a="edita-na">${modo==='na'?'concluir a edição da linha':'editar a linha no desenho'}</button></div>`:''}
      <table class="gmg-tab gmg-cond"><thead><tr><th>Condição <small>(marque para o pior caso)</small></th><th>FS</th><th>mín.</th></tr></thead><tbody>${GM.ORDEM_COND.map(linhaTab).join('')}</tbody></table>
      <div class="gmg-g2">${campo('FS mín. NA crítico','data-c="agua.adm.critico"',a.adm.critico)}${campo('FS mín. saturado','data-c="agua.adm.saturado"',a.adm.saturado)}</div>
      ${cond==='pior'&&r&&r.ok&&r.condicao?`<p class="gmg-nota">Pior caso: <b>${h(GM.CONDICOES[r.condicao])}</b> — a seção mostra o NA e a ruptura dessa condição.</p>`:cond!=='pior'&&efetiva!==cond?'':''}
    </section>`;
  }
  function cardCargas(s){
    return `<section class="gm-work-card" data-card="cargas"><div class="gm-card-heading"><span class="gm-card-step">4</span><b>Cargas, sismo e trinca</b>${info('Sobre cargas e sismo','Sobrecarga vertical distribuída num trecho da seção: início, comprimento e carga. Mudar o início leva a carga inteira, sem mexer no comprimento. Na figura, arraste a carga para mudar o lugar e as bolinhas das pontas para mudar o início e o fim (mouse, caneta ou dedo); os campos acompanham. O sismo é pseudo-estático: kh empurra no sentido do deslizamento e kv positivo aumenta o peso. A trinca de tração corta a superfície junto à crista na profundidade dada e pode estar cheia de água.')}</div>
      ${(s.cargas||[]).length?'<div class="gmg-carga gmg-carga-rot" aria-hidden="true"><label class="field">início (m)</label><label class="field">compr. (m)</label><label class="field">carga (kPa)</label><span></span></div>':''}
      <div id="gmgCargas">${(s.cargas||[]).map((q,i)=>{ const v=GM.vistaCarga(q);
        return `<div class="gmg-carga"><input data-q="${i}" data-k="ini" value="${h(v.ini)}" inputmode="decimal" aria-label="início da carga (m)" placeholder="início" autocomplete="off"><input data-q="${i}" data-k="comp" value="${h(v.comp)}" inputmode="decimal" aria-label="comprimento da carga (m)" placeholder="compr." autocomplete="off"><input data-q="${i}" data-k="q" value="${h(q.q)}" inputmode="decimal" aria-label="carga (kPa)" placeholder="kPa" autocomplete="off"><button type="button" class="mini" data-a="remove-carga" data-i="${i}" aria-label="Remover a sobrecarga">✕</button></div>`; }).join('')}</div>
      <button type="button" class="mini" data-a="nova-carga">＋ sobrecarga</button>
      <div class="gmg-g2">${campo('kh (g)','data-c="sismo.kh"',s.sismo.kh)}${campo('kv (g)','data-c="sismo.kv"',s.sismo.kv)}${campo('Trinca (m)','data-c="trinca.prof"',s.trinca.prof)}${campo('Água na trinca (%)','data-c="trinca.agua"',s.trinca.agua)}</div>
    </section>`;
  }
  function cardBusca(s){
    const b=s.busca, semNC=b.metodo==='bishop'||b.metodo==='ordinario';
    return `<section class="gm-work-card" data-card="busca"><div class="gm-card-heading"><span class="gm-card-step">5</span><b>Superfície de ruptura</b>${info('Sobre a busca','A busca varre círculos que entram pela crista e saem pelo pé (entrada e saída), guarda todos no mapa de segurança e refina os melhores. Morgenstern–Price e Spencer fecham forças e momentos; Bishop só momentos; Janbu só forças. A otimização não circular parte dos círculos críticos e move os vértices enquanto o fator de segurança cai — é o que acha ruptura por camada fraca.')}</div>
      <label class="field">Método</label><select data-c="busca.metodo">${Object.entries(GM.METODOS).map(([v,t])=>`<option value="${v}"${v===b.metodo?' selected':''}>${h(t)}</option>`).join('')}</select>
      <div class="gmg-g2"><div><label class="field">Entrada e saída</label><select data-c="busca.faixas"><option value="auto"${b.faixas!=='manual'?' selected':''}>toda a seção</option><option value="manual"${b.faixas==='manual'?' selected':''}>faixas no desenho</option></select></div>
        <div><label class="field">Varredura</label><select data-c="busca.precisao"><option value="normal"${b.precisao!=='alta'?' selected':''}>normal</option><option value="alta"${b.precisao==='alta'?' selected':''}>fina (mais lenta)</option></select></div>
        ${campo('Profundidade mínima (m)','data-c="busca.profMin"',b.profMin,'placeholder="automática"')}
        <div class="gmg-meio"><label class="gmg-check"${semNC?' title="Bishop e Ordinário valem só para superfície circular"':''}><input type="checkbox" data-c="busca.naoCircular"${b.naoCircular&&!semNC?' checked':''}${semNC?' disabled':''}> otimizar não circular</label></div></div>
      <button type="button" class="mini${modo==='manual'?' on':''}" data-a="manual">${modo==='manual'?'voltar à superfície crítica':'testar uma superfície à mão'}</button>
    </section>`;
  }
  function cardEstudos(s){
    const mc=Object.keys(s.materiais).filter(id=>(s.materiais[id].modelo||'mc')==='mc');
    return `<section class="gm-work-card" data-card="estudos"><div class="gm-card-heading"><span class="gm-card-step">6</span><b>Estudos</b>${info('Sobre os estudos','Todos usam a superfície em análise (a crítica, ou a testada à mão). Sensibilidade: um parâmetro por vez, ±20%. Probabilidade: Monte Carlo com a dispersão típica de cada parâmetro (c′ 30%, φ′ 10%, γ 5%, Su 25%). Sismo: curva FS × kh e a aceleração de escoamento ky. Retroanálise: os pares (c′, φ′) que dão FS = 1.')}</div>
      <div class="gmg-bts"><button type="button" class="mini" data-a="estudo" data-e="sens">Sensibilidade</button><button type="button" class="mini" data-a="estudo" data-e="mc">Probabilidade</button><button type="button" class="mini" data-a="estudo" data-e="sismo">Sismo (ky)</button>${mc.length?`<button type="button" class="mini" data-a="estudo" data-e="retro">Retroanálise</button>`:''}</div>
      ${mc.length>1?`<label class="field">Material da retroanálise</label><select id="gmgRetroMat">${mc.map(id=>`<option value="${h(id)}">${h(s.materiais[id].nome)}</option>`).join('')}</select>`:''}
    </section>`;
  }
  function cardSaida(s){
    return `<section class="gm-work-card" data-card="saida"><div class="gm-card-heading"><span class="gm-card-step">7</span><b>Saída</b>${info('Sobre a saída','O PNG para relatório traz a seção à esquerda e os resultados à direita, em fundo branco e com 3200 pixels de largura. Os eixos têm a mesma escala. O relatório é um PDF A4 com a seção, os fatores de segurança por método, os materiais, as condições, os gráficos e a tabela das fatias. A tabela também sai em CSV. Ao baixar a imagem, escolha o aparelho ou o Google Drive.')}</div>
      <div class="gmg-bts"><button type="button" class="mini" data-a="png">Baixar perfil (PNG)</button><button type="button" class="mini" data-a="relatorio">Relatório (PDF)</button><button type="button" class="mini" data-a="csv">Fatias (CSV)</button>${s.linha?`<button type="button" class="mini" data-a="no-mapa">Ver no mapa</button>`:''}<button type="button" class="mini" data-a="duplicar">Duplicar</button><button type="button" class="mini gmg-perigo" data-a="excluir">Excluir a seção</button></div>
    </section>`;
  }
  const CHAVES=['c','m','k','q','p'];
  function renderCards(){
    const s=sec(), el=$('gmgSide'); if(!el) return;
    const topo=el.scrollTop, ativo=document.activeElement, chave=ativo&&el.contains(ativo)?CHAVES.map(k=>ativo.dataset[k]??'').join('|'):'';
    el.innerHTML=s?cardSecao(s)+cardMateriais(s)+cardAgua(s)+cardCargas(s)+cardBusca(s)+cardEstudos(s)+cardSaida(s):'';
    el.scrollTop=topo;
    if(chave.replace(/\|/g,'')){ const novo=[...el.querySelectorAll('input,select,textarea')].find(x=>CHAVES.map(k=>x.dataset[k]??'').join('|')===chave); if(novo) try{ novo.focus({preventScroll:true}); }catch(e){} }
  }
  function renderTudo(){
    if(!montado) return;
    const s=sec(), vz=$('gmgVazio'), w=$('gmGeomecWorkspace');
    w.classList.toggle('sem-cards',recolhido||!s||!!pendente);
    pintaTopo(); renderCards(); pintaChips();
    if(pendente){ vz.hidden=false; vz.innerHTML=htmlPendente(); desenhaPrevia(); }
    else if(!s){ vz.hidden=false; vz.innerHTML=`<div class="gmg-boas"><div class="gmg-boas-ic" aria-hidden="true">◢</div><h2>Estabilidade de taludes</h2><p>Corte uma seção no mapa, sobre o MDT e as superfícies do projeto, ou comece por um talude paramétrico. O GeoMine procura a superfície crítica e mostra o fator de segurança por Morgenstern–Price, Spencer, Bishop e Janbu.</p>
        <div class="gmg-bts"><button type="button" class="tbtn gmg-calc" data-a="tracar">Traçar a seção no mapa</button><button type="button" class="tbtn" data-a="talude">Talude paramétrico</button><button type="button" class="tbtn" data-a="exemplo">Exemplo: pilha sobre camada fraca</button></div></div>`; }
    else { vz.hidden=true; vz.innerHTML=''; }
    $('gmgRes').hidden=!s||!!pendente;
    for(const b of w.querySelectorAll('.gmg-top [data-a="calcular"],.gmg-top [data-a="png"]'))b.disabled=!s||!!pendente;
    desenha(); pintaAba();
  }
  function pintaChips(){
    const el=$('gmgChips'); if(!el) return;
    const s=sec(); if(!s||pendente){ el.innerHTML=''; return; }
    const chip=(k,t,on,dica)=>`<button type="button" class="gmg-chip${on?' on':''}" data-a="chip" data-k="${k}" aria-pressed="${!!on}" title="${h(dica)}">${t}</button>`;
    el.innerHTML=`<button type="button" class="gmg-chip" data-a="enquadrar" title="Enquadrar a seção" aria-label="Enquadrar a seção">⤢</button>`+chip('mapa','mapa',ver.mapa,'Mapa de segurança: as superfícies tentadas, coloridas pelo fator de segurança')+chip('fatias','fatias',ver.fatias,'Fatias da superfície em análise')+chip('empuxo','empuxo',ver.empuxo,'Linha de empuxo')+chip('legenda','legenda',ver.legenda,'Legenda dos materiais');
  }

  /* ------------------------------ desenho ------------------------------ */
  function ajusta(c){
    const r=c.getBoundingClientRect(), d=Math.min(2.5,root.devicePixelRatio||1), w=Math.round(r.width), hh=Math.round(r.height);
    if(w<10||hh<10) return null;
    if(c.width!==Math.round(w*d)||c.height!==Math.round(hh*d)){ c.width=Math.round(w*d); c.height=Math.round(hh*d); }
    const ctx=c.getContext('2d'); ctx.setTransform(d,0,0,d,0,0);
    return {ctx, w, h:hh};
  }
  let holeProfile=null;
  function opDesenho(s=sec()){
    const active=s?.id===GM.estado().ativa&&!pendente, manual=active&&modo==='manual';
    const o={claro:claro(), mapa:ver.mapa&&!manual, fatias:ver.fatias, empuxo:ver.empuxo, legenda:ver.legenda, sel:active&&aba==='fatia'?sel:null, editaNA:active&&modo==='na', alcasCarga:true};
    if(s?.linha?.length===2){
      if(holeProfile?.section!==s||holeProfile.crs!==S.workCRS)holeProfile={section:s,crs:S.workCRS,
        holes:root.GeoMineGeology?.projectVisibleBoreholes?.(s)||[]};
      o.boreholes=holeProfile.holes;
    }
    if(s&&s.busca.faixas==='manual'&&s.busca.entrada&&s.busca.saida) o.faixas={entrada:s.busca.entrada, saida:s.busca.saida};
    if(manual){ o.manual=true; o.manualRes=manualRes; o.manualCirc=manualCirc; }
    const ch=$('gmgChips'), cv=$('gmgCanvas');
    if(ch&&cv&&ch.firstChild){ const a=ch.getBoundingClientRect(), b=cv.getBoundingClientRect(); o.legendaLivre=Math.round(a.left-b.left); o.legendaTopo=Math.round(a.bottom-b.top)+8; }
    return o;
  }
  function desenha(){
    const c=$('gmgCanvas'), s=sec(); if(!c||!s||pendente||$('gmGeomecWorkspace').hidden) return;
    const a=ajusta(c); if(!a) return;
    if(!vista) vista=GM.enquadra(s,a.w,a.h,res());
    GM.desenhaSecao(a.ctx,a.w,a.h,s,res(),vista,opDesenho());
  }
  function ligaCanvas(c){
    const pts=new Map(); let arr=null, pinca=null, toque=0;
    const pos=e=>{ const r=c.getBoundingClientRect(); return [e.clientX-r.left,e.clientY-r.top]; };
    const opAlvo=e=>{ const o=opDesenho(); o.raio=e.pointerType==='mouse'?12:22; return o; };
    c.addEventListener('pointerdown',e=>{
      const s=sec(); if(!s||!vista) return;
      try{ c.setPointerCapture(e.pointerId); }catch(_){}
      const p=pos(e); pts.set(e.pointerId,p);
      if(pts.size===2){ const [a,b]=[...pts.values()]; pinca={d:Math.hypot(a[0]-b[0],a[1]-b[1]), v:Object.assign({},vista), m:[(a[0]+b[0])/2,(a[1]+b[1])/2]}; arr=null; return; }
      arr={p0:p, v0:Object.assign({},vista), alvo:GM.alvo(s,res(),vista,p[0],p[1],opAlvo(e)), moveu:false};
      e.preventDefault();
    });
    c.addEventListener('pointermove',e=>{
      /* mouse solto sobre uma carga: o cursor mostra que ela é de arrastar */
      if(!pts.size&&e.pointerType==='mouse'){ const s0=sec(); if(s0&&vista){ const p0=pos(e), a0=GM.alvo(s0,res(),vista,p0[0],p0[1],opAlvo(e)); c.style.cursor=a0&&a0.tipo==='carga'?(a0.alca==='corpo'?'grab':'ew-resize'):''; } }
      const s=sec(); if(!s||!vista||!pts.has(e.pointerId)) return;
      const p=pos(e); pts.set(e.pointerId,p);
      if(pinca&&pts.size===2){
        const [a,b]=[...pts.values()], d=Math.hypot(a[0]-b[0],a[1]-b[1]), k=Math.max(.2,Math.min(8,d/Math.max(1,pinca.d))), m=[(a[0]+b[0])/2,(a[1]+b[1])/2];
        const mw=GM.mundo(pinca.v,pinca.m[0],pinca.m[1]), esc=pinca.v.esc*k;
        vista={esc, x0:mw[0]-m[0]/esc, z1:mw[1]+m[1]/esc}; vistaManual=true; desenha(); return;
      }
      if(!arr) return;
      if(Math.hypot(p[0]-arr.p0[0],p[1]-arr.p0[1])>5) arr.moveu=true;
      if(!arr.moveu) return;
      const al=arr.alvo, [x,z]=GM.mundo(vista,p[0],p[1]), L=GM.limites(s), xx=Math.max(L.x0,Math.min(L.x1,x));
      if(al&&al.tipo==='manual'){
        const m=s.manual;
        if(al.alca==='entrada') m.xe=xx; else if(al.alca==='saida') m.xs=xx;
        else { const ze=lerp(s.terreno,m.xe), zs=lerp(s.terreno,m.xs), dx=m.xs-m.xe, dz=zs-ze, Lc=Math.hypot(dx,dz)||1, sgn=dx>=0?1:-1;
          m.s=((x-m.xe)*dz-(z-ze)*dx)/Lc*sgn/Lc; }
        m.s=Math.max(.02,Math.min(GM.flechaMax(s,m.xe,m.xs),m.s));
        atualizaManual(true); desenha(); return;
      }
      if(al&&al.tipo==='na'){ naManual(s); s.agua.linha[al.i]=[+xx.toFixed(2),+z.toFixed(2)]; desenha(); return; }
      if(al&&al.tipo==='faixa'){ s.busca[al.nome][al.k]=+xx.toFixed(2); desenha(); return; }
      if(al&&al.tipo==='carga'){                       /* a sobrecarga anda com o ponteiro; os campos do card 4 acompanham */
        const q=s.cargas[al.i]; if(!q) return;
        if(!arr.carga) arr.carga={x1:q.x1, x2:q.x2, x0:GM.mundo(arr.v0,arr.p0[0],arr.p0[1])[0]};
        const n=GM.arrastaCarga(arr.carga,al.alca,x,x-arr.carga.x0,L);
        q.x1=n.x1; q.x2=n.x2; camposDaCarga(al.i); c.style.cursor=al.alca==='corpo'?'grabbing':'ew-resize'; desenha(); return;
      }
      vista={esc:arr.v0.esc, x0:arr.v0.x0-(p[0]-arr.p0[0])/arr.v0.esc, z1:arr.v0.z1+(p[1]-arr.p0[1])/arr.v0.esc}; vistaManual=true; desenha();
    });
    const fim=e=>{
      const s=sec(), tinha=pts.has(e.pointerId); pts.delete(e.pointerId);
      if(pts.size<2) pinca=null;
      if(!s||!arr||!tinha){ arr=null; return; }
      const al=arr.alvo, p=arr.p0, moveu=arr.moveu; arr=null;
      if(moveu){
        if(al&&al.tipo==='na'){ s.agua.linha.sort((a,b)=>a[0]-b[0]); renderCards(); mudou(); }
        else if(al&&al.tipo==='faixa'){ for(const k of ['entrada','saida']) s.busca[k].sort((a,b)=>a-b); mudou(); }
        else if(al&&al.tipo==='carga'){ const q=s.cargas[al.i]; if(q&&num(q.x1,0)>num(q.x2,0)){ const t=q.x1; q.x1=q.x2; q.x2=t; } camposDaCarga(al.i); c.style.cursor=''; mudou(); }
        else if(al&&al.tipo==='manual'){ atualizaManual(false); estudos.delete(s.id); desenha(); pintaAba(); sujoProjeto(); }
        return;
      }
      /* toque sem arrasto */
      const agora=Date.now(), duplo=agora-toque<380; toque=agora;
      if(al&&al.tipo==='carga')return;
      if(modo==='na'){
        if(al&&al.tipo==='na'){ if(duplo&&s.agua.linha.length>2){ naManual(s); s.agua.linha.splice(al.i,1); toque=0; renderCards(); mudou(); } return; }
        const [x,z]=GM.mundo(vista,p[0],p[1]), L=GM.limites(s);
        if(x>=L.x0&&x<=L.x1){ naManual(s); renderCards(); s.agua.linha.push([+x.toFixed(2),+z.toFixed(2)]); s.agua.linha.sort((a,b)=>a[0]-b[0]); mudou(); }
        return;
      }
      if(al&&al.tipo==='fatia'){ sel=al.i; aba='fatia'; desenha(); pintaAba(); }
    };
    c.addEventListener('pointerup',fim);
    c.addEventListener('pointercancel',e=>{ pts.delete(e.pointerId); arr=null; pinca=null; });
    c.addEventListener('wheel',e=>{
      if(!vista) return; e.preventDefault();
      const p=pos(e), k=Math.exp(-e.deltaY*0.0014), mw=GM.mundo(vista,p[0],p[1]), esc=Math.max(.02,Math.min(4000,vista.esc*k));
      vista={esc, x0:mw[0]-p[0]/esc, z1:mw[1]+p[1]/esc}; vistaManual=true; desenha();
    },{passive:false});
  }
  /* os campos da sobrecarga i, no card 4, mostram o que foi arrastado na figura */
  function camposDaCarga(i,todos){
    const s=sec(), q=s&&s.cargas[i]; if(!q) return;
    const v=GM.vistaCarga(q);
    for(const k of ['ini','comp','q']){ const el=document.querySelector('#gmgCargas [data-q="'+i+'"][data-k="'+k+'"]'); if(el&&(todos||document.activeElement!==el)) el.value=String(k==='q'?q.q:v[k]); }
  }
  /* superfície à mão: círculo por entrada, saída e flecha */
  function atualizaManual(rapido){
    const s=sec(); if(!s) return;
    const L=GM.limites(s), dentro=v=>v>=L.x0-1e-6&&v<=L.x1+1e-6;
    if(!s.manual||!dentro(s.manual.xe)||!dentro(s.manual.xs)){
      const r=res(), c=r&&r.ok&&r.circular&&r.circular.sup;
      if(c&&c.tipo==='circulo'){ const ze=lerp(s.terreno,c.entrada), zs=lerp(s.terreno,c.saida), Lc=Math.hypot(c.saida-c.entrada,zs-ze), fl=c.r-Math.sqrt(Math.max(0,c.r*c.r-Lc*Lc/4)); s.manual={xe:c.entrada, xs:c.saida, s:Math.max(.02,Math.min(.5,fl/Lc))}; }
      else { const alto=lerp(s.terreno,L.x0)>=lerp(s.terreno,L.x1), W=L.x1-L.x0; s.manual=alto?{xe:L.x0+.2*W, xs:L.x0+.75*W, s:.2}:{xe:L.x0+.8*W, xs:L.x0+.25*W, s:.2}; }
    }
    s.manual.s=Math.max(.02,Math.min(GM.flechaMax(s,s.manual.xe,s.manual.xs),s.manual.s));
    manualCirc=GM.circuloES(s,s.manual.xe,s.manual.xs,s.manual.s);
    manualRes=manualCirc?GM.calculaManual(s,{tipo:'circulo', xc:manualCirc.xc, zc:manualCirc.zc, r:manualCirc.r},!!rapido):{ok:false, motivo:'Círculo inválido.'};
    const d=$('gmgDica');
    if(d){ d.hidden=false; d.innerHTML=manualRes&&manualRes.ok?`Superfície à mão: <b style="color:${GM.corFS(manualRes.FS,GM.admEfetivo(s))}">FS ${fmt(manualRes.FS,3)}</b> · ${h(GM.METODOS[manualRes.metodo])} — arraste a entrada, a saída e o ponto do fundo.`:`Superfície à mão: ${h(manualRes&&manualRes.motivo||'sem solução')} — arraste as alças.`; }
  }

  /* ------------------------------ resultados ------------------------------ */
  const ABAS=[['resumo','Resumo'],['gle','FS × λ'],['tensoes','Tensões'],['forcas','Forças'],['fatia','Fatia'],['porte','Porte'],['ens','Ensaios'],['sens','Sensibilidade'],['mc','Probabilidade'],['sismo','Sismo'],['retro','Retroanálise'],['env','Envoltória'],['lito','Litologias'],['todas','Seções']];
  const analiseAtual=()=>modo==='manual'?manualRes:(res()&&res().critica);
  const supDe=an=>an.sup.tipo==='circulo'?{tipo:'circulo', xc:an.sup.xc, zc:an.sup.zc, r:an.sup.r}:{tipo:'poli', pts:an.sup.pts};
  function comCurvas(s,an){
    if(an.curvas) return an;
    try{ const SLm=root.GeoMineSlope; return SLm.analisa(SLm.modelo(GM.definicao(s)),supDe(an),{metodo:an.metodo}); }catch(e){ return null; }
  }
  function pintaAba(){
    const s=sec(), nav=$('gmgTabs'), cv=$('gmgGraf'), box=$('gmgGrafBox'), el=$('gmgHtml'); if(!nav||!s||pendente) return;
    const E=estudos.get(s.id)||{};
    if((aba==='retro'&&!E.retro)||(aba==='env'&&!s.materiais[envId])) aba='resumo';
    nav.innerHTML=ABAS.filter(a=>(a[0]!=='retro'||E.retro)&&(a[0]!=='env'||aba==='env')&&(a[0]!=='lito'||aba==='lito')&&(a[0]!=='todas'||secoesExistentes().length>1||aba==='todas'))
      .map(a=>`<button type="button" role="tab" data-a="aba" data-k="${a[0]}" class="${a[0]===aba?'on':''}" aria-selected="${a[0]===aba}">${a[1]}</button>`).join('');
    { const on=nav.querySelector('.on'); if(on){ const e0=on.offsetLeft-nav.offsetLeft, e1=e0+on.offsetWidth; nav.scrollLeft=e1>nav.clientWidth?e1-nav.clientWidth+10:0; } }
    const r=res(), an=analiseAtual(), adm=GM.admEfetivo(s);
    const mostra=(temGrafico,html)=>{ box.hidden=!temGrafico; el.innerHTML=html||''; el.hidden=!html; el.classList.toggle('sozinha',!temGrafico); el.classList.remove('gmg-embaixo'); delete el.dataset.lito; };
    const grafico=(cfg,html)=>{ mostra(true,html); const a=ajusta(cv); if(a) GM.grafico(a.ctx,a.w,a.h,cfg,claro()); };
    const msg=t=>mostra(false,`<p class="gmg-msg">${t}</p>`);
    if(aba==='todas'){
      const L=secoesExistentes().filter(x=>x.resumo);
      if(L.length>1) grafico({titulo:'Fator de segurança das seções calculadas, na ordem da tabela', x:{rotulo:'seção', dec:0, min:.4, max:L.length+.6}, y:{rotulo:'fator de segurança', zero:true, dec:2}, legenda:false,
        series:[{x:L.map((x,i)=>i+1), y:L.map(x=>x.resumo.FS), tipo:'barras', cores:L.map(x=>GM.corFS(x.resumo.FS,GM.admEfetivo(x)))}], hmarcas:[{y:1, rotulo:'FS = 1', cor:'#dc2626'}]},htmlTodas());
      else mostra(false,htmlTodas());
      return;
    }
    if(aba==='env'){ const cfg=GM.grafEnvoltoria(s.materiais[envId],root.GeoMineSlope); if(cfg) grafico(cfg,''); else msg('Complete os parâmetros do material para ver a envoltória.'); return; }
    if(aba==='lito'){
      /* não refaz a tabela à toa: no iPad o teclado redimensiona a tela e a busca perderia o foco */
      const chave=s.id+'|'+litoAlvo+'|'+s.camadas.map(c=>(s.materiais[c.mat]||{}).nome).join('|');
      if(el.dataset.lito!==chave||!el.querySelector('.gmg-lito')){ mostra(false,htmlLito(s)); el.dataset.lito=chave; }
      else { box.hidden=true; el.hidden=false; el.classList.add('sozinha'); el.classList.remove('gmg-embaixo'); }
      filtraLito(); return;
    }
    /* o ensaio não depende da superfície calculada desta seção */
    if(aba==='ens'){ const cfg=E.ens&&GM.grafEnsaio(E.ens); if(cfg) grafico(cfg,htmlEnsaio(s,E.ens)); else mostra(false,htmlEnsaio(s,E.ens)); return; }
    if(modo!=='manual'&&(!r||!r.ok)){ msg(r&&!r.ok?h(r.motivo||'Sem solução.'):s.auto===false&&!GM.ocupado()?'Toque em Calcular para procurar a superfície crítica.':'Calculando…'); return; }
    if(aba==='resumo'){ mostra(false,htmlResumo(s,r,an)); return; }
    if(!an||!an.ok){ msg(h(an&&an.motivo||'Sem solução nesta superfície.')); return; }
    if(aba==='fatia'){
      const i=Math.max(0,Math.min(an.fatias.length-1,sel==null?an.fatias.reduce((m,f,k,A)=>f.W>A[m].W?k:m,0):sel)); sel=i;
      mostra(true,`<div class="gmg-fatia-nav"><button type="button" class="mini" data-a="fatia" data-d="-1" aria-label="Fatia anterior">◀</button><input type="range" id="gmgFatiaR" min="0" max="${an.fatias.length-1}" value="${i}" aria-label="Fatia"><button type="button" class="mini" data-a="fatia" data-d="1" aria-label="Próxima fatia">▶</button><small>ou toque numa fatia do desenho</small></div>`);
      el.classList.add('gmg-embaixo');
      const a=ajusta(cv); if(a) GM.desenhaFatia(a.ctx,a.w,a.h,an,i,claro());
      return;
    }
    if(aba==='gle'){ const a2=comCurvas(s,an), cfg=a2&&a2.ok&&GM.grafGLE(a2); if(cfg) grafico(cfg,''); else msg('As curvas Fm e Ff não puderam ser traçadas nesta superfície.'); return; }
    if(aba==='tensoes'){ grafico(GM.grafTensoes(an),''); return; }
    if(aba==='forcas'){ if(an.metodo==='ordinario') msg('O método Ordinário não considera forças entre as fatias.'); else grafico(GM.grafForcas(an),''); return; }
    if(aba==='porte'){ if(modo!=='manual'&&r&&r.ok) grafico(GM.grafPorte(r,adm),''); else msg('O gráfico de porte usa as superfícies da busca: volte à superfície crítica.'); return; }
    if(aba==='sens'){ if(E.sens) grafico(GM.grafSensibilidade(E.sens),htmlSens(E.sens)); else mostra(false,htmlPedir('sens','Varia cada parâmetro em ±20%, um por vez, e mostra quanto o fator de segurança muda.')); return; }
    if(aba==='mc'){ if(E.mc) grafico(GM.grafHistograma(E.mc,adm),htmlMC(E.mc)); else mostra(false,htmlPedir('mc','Sorteia os parâmetros 2.000 vezes e conta em quantas o fator de segurança fica abaixo de 1.')); return; }
    if(aba==='sismo'){ if(E.sismo&&E.sismo.curva) grafico(GM.grafSismo(E.sismo),htmlSismo(E.sismo)); else if(E.sismo) msg('Sem solução estática nesta superfície.'); else mostra(false,htmlPedir('sismo','Aumenta o coeficiente sísmico horizontal até o fator de segurança chegar a 1.')); return; }
    if(aba==='retro'&&E.retro){ grafico(GM.grafRetro(E.retro),''); return; }
    msg('Sem dados para este gráfico.');
  }
  /* Banco de litologias: tabela com busca; "usar" aplica a linha ao material escolhido. */
  function htmlLito(s){
    const bib=GM.biblioteca(), mats=s.camadas.map(c=>c.mat).filter((v,i,a)=>a.indexOf(v)===i);
    if(!s.materiais[litoAlvo]) litoAlvo=mats[0]||'';
    return `<div class="gmg-lito"><div class="gmg-linha"><input id="gmgLitoBusca" value="${h(litoBusca)}" placeholder="buscar: gnaisse, estéril, CL, xisto…" aria-label="Buscar litologia" autocomplete="off">
        <label class="gmg-lito-alvo">aplicar em <select id="gmgLitoAlvo" aria-label="Material que recebe os valores">${mats.map(id=>`<option value="${h(id)}"${id===litoAlvo?' selected':''}>${h(s.materiais[id].nome)}</option>`).join('')}</select></label></div>
      <table class="gmg-tab"><thead><tr><th>Litologia</th><th>Valores típicos e faixa</th><th></th></tr></thead><tbody>${(GM.GRUPOS_LITO||['']).map(g=>`<tr class="gmg-lito-g" data-g="${h(g)}"><td colspan="3">${h(g)}</td></tr>`+bib.filter(b=>(b.grupo||'')===g).map(b=>`<tr data-lito="${h((b.nome+' '+b.grupo+' '+(b.nota||'')+' '+GM.fonteLitologia(b)).toLowerCase())}" data-g="${h(g)}"><td><b>${h(b.nome)}</b>${b.nota?`<br><small>${h(b.nota)}</small>`:''}<br><small>${fonteMaterial(b)}</small></td><td>${h(GM.faixaLitologia(b))}<br><small>${h(GM.MODELOS[b.modelo]||'')}</small></td><td><button type="button" class="mini" data-a="usa-lito" data-id="${h(b.id)}">usar</button></td></tr>`).join('')).join('')}</tbody></table>
      <p class="gmg-nota">Escolha o material de cada superfície de contato. Solos de fundação usam resistência própria; bases rochosas resistentes impedem a passagem da ruptura. Os valores de referência são editáveis e não alteram seções já salvas. Confirme-os com ensaios locais.</p></div>`;
  }
  function filtraLito(){
    const el=$('gmgHtml'); if(!el||aba!=='lito') return;
    const q=String(litoBusca||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''), vis=new Set();
    el.querySelectorAll('tr[data-lito]').forEach(tr=>{ const ok=!q||tr.dataset.lito.normalize('NFD').replace(/[\u0300-\u036f]/g,'').includes(q); tr.hidden=!ok; if(ok) vis.add(tr.dataset.g); });
    el.querySelectorAll('tr.gmg-lito-g').forEach(tr=>{ tr.hidden=!vis.has(tr.dataset.g); });
  }
  const htmlPedir=(e,txt)=>`<div class="gmg-msg"><p>${txt}</p><button type="button" class="tbtn gmg-calc" data-a="estudo" data-e="${e}"${emEstudo?' disabled':''}>${emEstudo?'Calculando…':'Calcular'}</button></div>`;
  const NOME_PORTE={local:'local (bancada)', intermediaria:'intermediária', global:'global (talude geral)'};
  function htmlResumo(s,r,an){
    const adm=GM.admEfetivo(s);
    if(!an||!an.ok) return `<p class="gmg-msg">${h(an&&an.motivo||(r&&r.motivo)||'Sem solução.')}</p>`;
    const cor=GM.corFS(an.FS,adm), su=an.sup, ord=['mp','spencer','bishop','janbuC','janbu','ordinario'];
    const linhas=ord.filter(m=>an.F[m]>0).map(m=>`<tr${m===an.metodo?' class="on"':''}><td>${h(GM.METODOS[m])}</td><td>${fmt(an.F[m],3)}</td><td>${m==='mp'||m==='spencer'?'λ '+fmt(an.lam[m],3):m==='janbuC'?'f0 '+fmt(an.f0,3):''}</td></tr>`).join('');
    const falt=ord.filter(m=>!(an.F[m]>0)&&!(m==='ordinario'&&su.tipo!=='circulo')).map(m=>GM.METODOS[m]);
    const busca=modo!=='manual'&&r&&r.ok, porte=busca?r.busca.porte:[];
    return `<div class="gmg-resumo">
      <div class="gmg-fsbox" style="--gmg-cor:${cor}"><b>${fmt(an.FS,3)}</b><span>${h(GM.METODOS[an.metodo])}</span>${busca&&r.condicao?`<span>${h((r.pior?'pior caso: ':'')+GM.CONDICOES[r.condicao])}</span>`:''}<small>${an.FS>=adm?'atende ao admissível '+fmt(adm,2):an.FS<1?'ruptura: abaixo de 1':'abaixo do admissível '+fmt(adm,2)}</small></div>
      <div><table class="gmg-tab"><thead><tr><th>Método</th><th>FS</th><th></th></tr></thead><tbody>${linhas}</tbody></table>${falt.length?`<p class="gmg-nota">Sem solução nesta superfície: ${h(falt.join(', '))}.</p>`:''}</div>
      <div><table class="gmg-tab"><tbody>
        <tr><td>Superfície</td><td>${su.tipo==='circulo'?'circular':'não circular ('+su.pts.length+' vértices)'}${busca&&r.naoCircular?`<br>círculo ${fmt(r.circular.FS,3)} → otimizada ${fmt(r.naoCircular.FS,3)}`:''}</td></tr>
        ${su.tipo==='circulo'?`<tr><td>Centro e raio</td><td>(${fmt(su.xc,2)} ; ${fmt(su.zc,2)}) · R ${fmt(su.r,2)} m</td></tr>`:''}
        <tr><td>Entrada → saída</td><td>${fmt(su.entrada,2)} m → ${fmt(su.saida,2)} m</td></tr>
        <tr><td>Profundidade máxima</td><td>${fmt(an.profundidade,2)} m</td></tr>
        <tr><td>Massa deslizante</td><td>${fmt(an.area,1)} m² · ${fmt(an.peso,0)} kN/m</td></tr>
        <tr><td>Fatias</td><td>${an.n}</td></tr></tbody></table></div>
      ${busca&&r.condicoes?`<div><table class="gmg-tab"><thead><tr><th>Condição de água</th><th>FS</th><th>mín.</th></tr></thead><tbody>${r.condicoes.map(c=>`<tr class="${c.cond===r.condicao?'on':''}"><td>${h(c.nome)}${c.cond===r.condicao?' <small>(pior caso)</small>':''}</td><td>${c.ok?`<b style="color:${GM.corFS(c.FS,c.adm)}">${fmt(c.FS,3)}</b>`:'<small>'+h(c.motivo)+'</small>'}</td><td>${fmt(c.adm,2)}${c.ok?(c.FS>=c.adm?' ✓':' ✗'):''}</td></tr>`).join('')}</tbody></table></div>`:''}
      ${porte.length?`<div><table class="gmg-tab"><thead><tr><th>Porte da ruptura</th><th>FS</th><th>desnível</th></tr></thead><tbody>${porte.map(p=>`<tr><td>${NOME_PORTE[p.classe]}</td><td style="color:${GM.corFS(p.FS,adm)};font-weight:700">${fmt(p.FS,3)}</td><td>${fmt(p.altura,1)} m</td></tr>`).join('')}</tbody></table></div>`:''}
      ${an.avisos&&an.avisos.length?`<ul class="gmg-avisos">${an.avisos.map(a=>`<li>${h(a)}</li>`).join('')}${an.avisos.some(a=>/tração/.test(a))?'<li>considere uma trinca de tração (card 4)</li>':''}</ul>`:''}
    </div>`;
  }
  const htmlSens=x=>`<table class="gmg-tab"><thead><tr><th>Parâmetro</th><th>−${fmt(100*x.variacao,0)}%</th><th>+${fmt(100*x.variacao,0)}%</th><th>efeito</th></tr></thead><tbody>${x.itens.map((it,k)=>Object.assign({k},it)).sort((a,b)=>Math.abs(b.FS.at(-1)-b.FS[0])-Math.abs(a.FS.at(-1)-a.FS[0])).map(it=>`<tr><td><i class="gmg-cor" style="background:${GM.PALETA[it.k%GM.PALETA.length]}"></i>${h(it.rotulo)} · ${h(it.nome)}<br><small>${fmt(it.valor,1)} ${h(it.un)}</small></td><td>${fmt(it.FS[0],3)}</td><td>${fmt(it.FS.at(-1),3)}</td><td>${fmt(it.FS.at(-1)-it.FS[0],3)}</td></tr>`).join('')}</tbody></table>`;
  const htmlMC=m=>`<table class="gmg-tab"><tbody><tr><td>FS médio ± desvio</td><td>${fmt(m.media,3)} ± ${fmt(m.dp,3)}</td></tr><tr><td>Mínimo · máximo</td><td>${fmt(m.min,3)} · ${fmt(m.max,3)}</td></tr><tr><td>Probabilidade de ruptura (FS &lt; 1)</td><td><b>${m.pf>0?fmt(100*m.pf,2)+'%':'&lt; '+fmt(100/m.validos,2)+'%'}</b></td></tr><tr><td>Índice de confiabilidade β</td><td>${fmt(m.beta,2)} (normal)<br>${fmt(m.betaLog,2)} (lognormal)</td></tr><tr><td>Dispersão adotada</td><td>${m.vars.map(v=>h(v.rotulo)+' '+fmt(100*v.cv,0)+'%').filter((v,i,a)=>a.indexOf(v)===i).join(' · ')}</td></tr></tbody></table>`;
  const htmlSismo=k=>`<table class="gmg-tab"><tbody><tr><td>FS estático</td><td>${fmt(k.F0,3)}</td></tr><tr><td>Aceleração de escoamento ky</td><td><b>${k.ok?fmt(k.ky,3)+' g':'não atingida até 3 g'}</b></td></tr></tbody></table><p class="gmg-nota">A superfície em análise fica fixa neste estudo. Para projetar com sismo, informe kh no card 4: a busca é refeita com ele.</p>`;
  function htmlTodas(){
    const at=sec();
    return `<div class="gmg-todas"><table class="gmg-tab"><thead><tr><th>#</th><th>Seção</th><th>FS</th><th>Método</th><th>Superfície</th><th>Local</th><th>Interm.</th><th>Global</th><th>Adm.</th></tr></thead><tbody>${secoesExistentes().map((s,i)=>{
      const r=s.resumo, adm=GM.admEfetivo(s), p=c=>{ const q=r&&(r.porte||[]).find(x=>x.classe===c); return q?`<span style="color:${GM.corFS(q.FS,adm)}">${fmt(q.FS,2)}</span>`:'—'; };
      return `<tr data-a="ativa" data-id="${h(s.id)}" class="${s===at?'on':''}"><td>${i+1}</td><td>${h(s.nome)}</td><td>${r?`<b style="color:${GM.corFS(r.FS,adm)}">${fmt(r.FS,3)}</b>`:'—'}</td><td>${r?h(GM.METODOS[r.metodo]||''):''}</td><td>${r?(r.tipo==='circulo'?'circular':'não circular'):''}</td><td>${p('local')}</td><td>${p('intermediaria')}</td><td>${p('global')}</td><td>${fmt(adm,2)} ${r?(r.FS>=adm?'✓':'✗'):''}</td></tr>`; }).join('')}</tbody></table>
      <button type="button" class="mini" data-a="calcular-todas">Calcular todas as seções</button></div>`;
  }
  /* ------------------------------ ensaios de geometria ------------------------------ */
  /* Pedido de 29/11/2026 (ver GM.fsGeometria). Cada grandeza tem um cadeado: fechado = valor
     fixo; aberto = faixa a ensaiar. Uma aberta → o valor que atinge o FS mínimo, com a curva;
     duas → tabela de FS; nenhuma → o FS daquela geometria. O que foi configurado fica na seção
     (s.ensaio) e vai com o projeto; o resultado, não. */
  function cfgEnsaio(s){
    const p=s.parametros, n=v=>num(v,0);
    if(!s.ensaio||!s.ensaio.g){
      const H=GM.terrenoTalude(p).altura;
      s.ensaio={meta:String(GM.admEfetivo(s)||1.5).replace('.',','), g:{
        angulo:{livre:false, v:p.angulo, de:Math.max(10,Math.round(n(p.angulo)-6)), ate:Math.min(80,Math.round(n(p.angulo)+6))},
        altura:{livre:false, v:p.altura, de:+Math.max(2,n(p.altura)/2).toFixed(1), ate:+Math.min(H,n(p.altura)*2).toFixed(1)},
        berma:{livre:true, v:p.berma, de:2, ate:Math.max(12,Math.round(n(p.berma)+6))}}};
    }
    return s.ensaio;
  }
  const valEns=(k,x)=>fmt(x,k==='altura'?2:1)+(k==='angulo'?'°':' m');
  function htmlEnsaio(s,R){
    if(!s.parametros) return `<div class="gmg-msg"><p>O ensaio de geometria varia ângulo da face, altura da bancada e berma, e por isso vale para talude paramétrico. Esta seção foi ${s.origem==='mapa'?'cortada no mapa':'desenhada'}: o terreno dela não tem essas três grandezas.</p><button type="button" class="tbtn gmg-calc" data-a="ens-parametrico">Criar talude paramétrico com os materiais desta seção</button></div>`;
    const c=cfgEnsaio(s), t=GM.terrenoTalude(s.parametros), livres=GM.ORDEM_ENSAIO.filter(k=>c.g[k].livre);
    const inp=(k,attr,v)=>`<input data-ens="${k}.${attr}" value="${h(String(v??'').replace('.',','))}" inputmode="decimal" autocomplete="off" aria-label="${h(GM.ENSAIO[k].nome+' — '+(attr==='v'?'valor':attr==='de'?'de':'até'))}">`;
    const linhas=GM.ORDEM_ENSAIO.map(k=>{ const q=c.g[k], L=GM.ENSAIO[k];
      return `<div class="gmg-ens-l"><button type="button" class="mini gmg-ens-cad${q.livre?' livre':''}" data-a="ens-cadeado" data-k="${k}" aria-pressed="${q.livre}" title="${q.livre?'Livre: o ensaio varia esta grandeza na faixa. Toque para fixar.':'Fixo: o ensaio usa este valor. Toque para liberar.'}">${q.livre?'🔓 livre':'🔒 fixo'}</button><span>${h(L.nome)} (${L.un})</span>${q.livre?inp(k,'de',q.de)+'<i>a</i>'+inp(k,'ate',q.ate):inp(k,'v',q.v)}</div>`; }).join('');
    const oQue=livres.length===0?'Calcula o FS desta geometria.':livres.length===1?`Procura ${livres[0]==='berma'?'a menor berma':livres[0]==='angulo'?'o maior ângulo da face':'a maior altura de bancada'} que atinge o FS mínimo.`:livres.length===2?'Monta a tabela de FS das duas grandezas livres e aponta a geometria de maior ângulo geral que atinge o FS mínimo.':'Deixe no máximo duas grandezas livres.';
    let saida='';
    if(R&&R.pontos&&R.pontos.length){
      const m=R.escolhido!=null?R.pontos[R.escolhido]:R.melhor, meta=R.meta, bons=R.pontos.filter(p=>p.ok), maior=bons.reduce((a,p)=>!a||p.FS>a.FS?p:a,null);
      if(m){
        saida+=`<div class="gmg-fsbox" style="--gmg-cor:${GM.corFS(m.FS,meta)}"><b>${fmt(m.FS,3)}</b><span>${GM.ORDEM_ENSAIO.map(k=>valEns(k,m.g[k])).join(' · ')}</span><span>${m.bancadas} bancada${m.bancadas>1?'s':''} · ângulo geral ${fmt(m.geral,1)}°</span><small>${m.FS>=meta?'atende ao FS mínimo '+fmt(meta,2):'abaixo do FS mínimo '+fmt(meta,2)}</small></div>`;
        if(R.livres.length===1&&R.melhor===m&&m.FS>=meta) saida+=`<p class="gmg-nota"><b>${h(GM.ENSAIO[R.livres[0]].nome)}: ${valEns(R.livres[0],m.g[R.livres[0]])}</b> — ${R.todos?'toda a faixa ensaiada atende; este é o extremo de maior ângulo geral.':'o valor que atinge o FS mínimo, arredondado para o lado seguro.'}</p>`;
      } else saida+=`<p class="gmg-nota gmg-ens-nao"><b>O FS mínimo ${fmt(meta,2)} não é atingido nesta faixa.</b>${maior?' O maior FS foi '+fmt(maior.FS,3)+', com '+GM.ORDEM_ENSAIO.map(k=>valEns(k,maior.g[k])).join(' · ')+'.':' Nenhuma geometria teve solução.'}</p>`;
      const ref=m||maior;
      if(ref&&ref.local>0) saida+=`<p class="gmg-nota">FS de uma bancada isolada: <b style="color:${GM.corFS(ref.local,meta)}">${fmt(ref.local,3)}</b>. Depende só do ângulo e da altura da bancada — alargar a berma não o muda${ref.local<meta?', e aqui ele está abaixo do FS mínimo':''}.</p>`;
      if(R.livres.length===2){
        const [kx,ky]=R.livres, xs=[...new Set(R.pontos.map(p=>p.x))].sort((a,b)=>a-b), ys=[...new Set(R.pontos.map(p=>p.y))].sort((a,b)=>a-b);
        saida+=`<table class="gmg-tab gmg-ens-mapa"><thead><tr><th>${h(GM.ENSAIO[ky].curto)} ↓ · ${h(GM.ENSAIO[kx].curto)} →</th>${xs.map(x=>`<th>${valEns(kx,x)}</th>`).join('')}</tr></thead><tbody>${ys.map(y=>`<tr><th>${valEns(ky,y)}</th>${xs.map(x=>{ const i=R.pontos.findIndex(p=>p.x===x&&p.y===y), p=R.pontos[i]; return p&&p.ok?`<td data-a="ens-escolhe" data-i="${i}" class="${p===m?'on':''}" style="--gmg-cor:${GM.corFS(p.FS,meta)}" title="ângulo geral ${fmt(p.geral,1)}°">${fmt(p.FS,2)}</td>`:'<td>—</td>'; }).join('')}</tr>`).join('')}</tbody></table><p class="gmg-nota">Toque num valor para escolher essa geometria.</p>`;
      } else if(R.livres.length===1){
        const k=R.livres[0];
        saida+=`<table class="gmg-tab gmg-ens-lista"><thead><tr><th>${h(GM.ENSAIO[k].nome)}</th><th>FS</th><th>ângulo geral</th><th>bancadas</th></tr></thead><tbody>${R.pontos.map((p,i)=>({p,i})).sort((a,b)=>a.p.x-b.p.x).map(({p,i})=>`<tr data-a="ens-escolhe" data-i="${i}" class="${p===m?'on':''}"><td>${valEns(k,p.x)}</td><td>${p.ok?`<b style="color:${GM.corFS(p.FS,meta)}">${fmt(p.FS,3)}</b>`:'—'}</td><td>${fmt(p.geral,1)}°</td><td>${p.bancadas}</td></tr>`).join('')}</tbody></table>`;
      }
      if(R.mats&&R.mats.length) saida+=`<div class="gmg-ens-mats"><b>Calculado com os materiais desta seção</b>${R.metodo?' · '+h(R.metodo):''}${R.mats.map(q=>`<span><i class="gmg-cor" style="background:${h(q.cor||'#999')}"></i>${h(q.nome)} — ${h(q.resumo)}</span>`).join('')}<small>Mudou um material no card 2? O ensaio é apagado e precisa ser calculado de novo.</small></div>`;
      if(m) saida+=`<div class="gmg-bts"><button type="button" class="mini" data-a="ens-aplica">Aplicar: criar uma seção com esta geometria</button></div>`;
    }
    return `<div class="gmg-ens"><div class="gmg-ens-form">${linhas}
      <div class="gmg-ens-l"><span class="gmg-ens-meta">FS mínimo</span><input data-ens="meta" value="${h(String(c.meta??'').replace('.',','))}" inputmode="decimal" autocomplete="off" aria-label="FS mínimo"></div>
      <button type="button" class="tbtn gmg-calc" id="gmgEnsBt" data-a="ens-calcula"${emEstudo||livres.length>2?' disabled':''}>${emEstudo?'Calculando…':'Calcular o ensaio'}</button>
      <p class="gmg-nota">${oQue}<br>Altura total fixa em ${fmt(t.altura,1)} m: mudando a altura da bancada, muda o número de bancadas. Materiais, água, cargas e sismo são os da seção.</p></div>${saida?`<div class="gmg-ens-res">${saida}</div>`:''}</div>`;
  }
  async function rodaEnsaio(){
    const s=sec(); if(!s||!s.parametros) return;
    if(GM.ocupado()||emEstudo){ aviso('Aguarde o cálculo em andamento terminar.'); return; }
    const c=cfgEnsaio(s), meta=num(c.meta,NaN); if(!(meta>0)){ aviso('Informe o FS mínimo.'); return; }
    const livres=GM.ORDEM_ENSAIO.filter(k=>c.g[k].livre); if(livres.length>2){ aviso('Deixe no máximo duas grandezas livres.'); return; }
    const fixo={};
    for(const k of GM.ORDEM_ENSAIO){
      const q=c.g[k];
      if(!q.livre){ const v=num(q.v,NaN); if(!Number.isFinite(v)){ aviso(GM.ENSAIO[k].nome+': informe o valor.'); return; } fixo[k]=v; }
      else if(!(Number.isFinite(num(q.de,NaN))&&Number.isFinite(num(q.ate,NaN)))){ aviso(GM.ENSAIO[k].nome+': informe a faixa (de … a …).'); return; }
    }
    /* os materiais do ensaio são os do card 2 desta seção, na ordem das camadas: ficam escritos no resultado */
    const mats=s.camadas.map(c=>s.materiais[c.mat]).filter(Boolean).map(m=>({nome:m.nome, cor:m.cor, resumo:GM.resumoMaterial(m)}));
    const minha=rodada, R={livres, meta, pontos:[], melhor:null, todos:false, mats, metodo:GM.METODOS[(s.busca||{}).metodo||'mp']||''};
    const lista=livres.map(k=>GM.valoresEnsaio(s.parametros,k,c.g[k].de,c.g[k].ate,livres.length===2?6:7));
    if(lista.some(v=>!v.length)){ aviso('Confira a faixa das grandezas livres.'); return; }
    const total=livres.length===0?1:livres.length===1?lista[0].length+(livres[0]==='altura'?0:5):lista[0].length*lista[1].length;
    let feitos=0;
    const pede=async(g,x,y)=>{
      const r=await GM.pede('fsGeometria',s,[Object.assign({},fixo,g)]);
      if(minha!==rodada||sec()!==s) throw Object.assign(new Error('Ensaio interrompido.'),{cancelado:true});
      r.x=x; r.y=y; R.pontos.push(r); feitos++;
      estado('ensaio: '+feitos+' de até '+total+'…','calc'); const b=$('gmgEnsBt'); if(b) b.textContent='Calculando… '+feitos+' de até '+total;
      return r;
    };
    aba='ens'; emEstudo=true; estado('ensaio em andamento…','calc'); pintaAba();
    try{
      if(!livres.length){ const r=await pede({}); R.melhor=r.ok&&r.FS>=meta?r:null; if(r.ok&&!R.melhor) R.escolhido=0; }
      else if(livres.length===1){
        const k=livres[0];
        for(const x of lista[0]) await pede({[k]:x},x);
        const par=k==='altura'?null:GM.cruzamentoEnsaio(R.pontos,meta);
        if(par){
          let [ruim,bom]=par;
          for(let i=0;i<4;i++){ const xm=+((ruim.x+bom.x)/2).toFixed(4), r=await pede({[k]:xm},xm); if(r.ok&&r.FS>=meta) bom=r; else ruim=r; }
          const xr=GM.arredondaEnsaio(k,bom.x,bom.x>ruim.x?Infinity:-Infinity);
          if(Math.abs(xr-bom.x)>1e-6){ const r=await pede({[k]:xr},xr); if(r.ok&&r.FS>=meta) bom=r; }
          R.melhor=bom;
        } else { R.melhor=GM.melhorEnsaio(R.pontos,meta); R.todos=!!R.melhor; }
      } else {
        const [kx,ky]=livres;
        for(const y of lista[1]) for(const x of lista[0]) await pede({[kx]:x,[ky]:y},x,y);
        R.melhor=GM.melhorEnsaio(R.pontos,meta);
      }
      emEstudo=false;
      const E=estudos.get(s.id)||{}; E.ens=R; estudos.set(s.id,E);
      estado('',''); pintaAba();
    }catch(err){
      emEstudo=false;
      if(err&&err.cancelado){ if(sec()===s){ estado('',''); pintaAba(); } return; }
      console.error('GEOMEC',err); aviso('Ensaio interrompido: '+(err&&err.message||err)); estado('',''); pintaAba();
    }
  }
  /* Seção cortada no mapa ou desenhada → talude paramétrico de partida, com os materiais dela. */
  function parametricoDe(s){
    const L=GM.limites(s), H=Math.max(1,L.zTerrenoMax-L.zTerrenoMin), n=Math.max(1,Math.round(H/10));
    const mTopo=JSON.parse(JSON.stringify(s.materiais[s.camadas[0].mat])), ult=s.camadas.length>1?JSON.parse(JSON.stringify(s.materiais[s.camadas[s.camadas.length-1].mat])):null;
    const metodo=(s.busca||{}).metodo, adm=s.fsAdm, sismo=s.sismo?JSON.parse(JSON.stringify(s.sismo)):null;
    const nv=GM.novaSecaoTalude({bancadas:n, altura:+(H/n).toFixed(2), angulo:34, berma:8, cota:+L.zTerrenoMin.toFixed(2)});
    nv.nome=s.nome+' — paramétrico'; nv.materiais.m1=mTopo; if(metodo) nv.busca.metodo=metodo; if(adm) nv.fsAdm=adm; if(sismo) nv.sismo=sismo;
    if(ult){ try{ const cm=GM.novaCamadaCota(nv,L.zTerrenoMin); nv.materiais[cm.mat]=ult; }catch(_){} }
    return nv;
  }
  function rodaEstudo(e){
    const s=sec(), an=analiseAtual(); if(!s) return;
    if(GM.ocupado()||emEstudo){ aviso('Aguarde o cálculo em andamento terminar.'); return; }
    if(!an||!an.ok){ aviso('Calcule a seção antes de rodar o estudo.'); return; }
    const sup=supDe(an), minha=rodada;
    let pedido;
    if(e==='sens') pedido=GM.pede('sensibilidade',s,[sup,.2]);
    else if(e==='mc') pedido=GM.pede('monteCarlo',s,[sup,2000]);
    else if(e==='sismo') pedido=GM.pede('escoamento',s,[sup]);
    else if(e==='retro'){ const id=($('gmgRetroMat')||{}).value||Object.keys(s.materiais).find(k=>(s.materiais[k].modelo||'mc')==='mc'); pedido=GM.pede('retroanalise',s,[sup,id]); }
    else return;
    aba=e; emEstudo=true; estado('estudo em andamento…','calc'); pintaAba();
    pedido.then(v=>{
      emEstudo=false;
      if(minha!==rodada||sec()!==s) return;
      const E=estudos.get(s.id)||{}; E[e]=v; estudos.set(s.id,E);
      if(e==='retro'){ if(!v||!v.pts||!v.pts.length){ delete E.retro; aviso('Sem pares (c′, φ′) com FS = 1 para este material nesta superfície.'); } else aba='retro'; }
      estado('',''); pintaAba();
    },err=>{
      emEstudo=false;
      if(err&&err.cancelado){ if(sec()===s) pintaAba(); return; }
      console.error('GEOMEC',err); aviso('Estudo interrompido: '+(err&&err.message||err)); estado('',''); pintaAba();
    });
  }

  /* ------------------------------ eventos dos cards ------------------------------ */
  function poe(obj,caminho,v){ const p=caminho.split('.'); let o=obj; for(let i=0;i<p.length-1;i++) o=o[p[i]]=o[p[i]]||{}; o[p[p.length-1]]=v; }
  function naEntrada(e){
    const t=e.target, s=sec(); if(!s||pendente) return;
    if(t.id==='gmgLitoBusca'){ litoBusca=t.value; filtraLito(); return; }
    if(t.id==='gmgFatiaR'){ sel=+t.value; desenha(); const an=analiseAtual(), a=ajusta($('gmgGraf')); if(a&&an&&an.ok) GM.desenhaFatia(a.ctx,a.w,a.h,an,sel,claro()); return; }
    if(t.type==='checkbox'||t.type==='radio'||t.tagName==='SELECT') return;
    if(t.dataset.c){
      poe(s,t.dataset.c,t.value);
      if(t.dataset.c==='nome'){ renderSeletor(); sujoProjeto(); if(s.linha) sincronizaMapa(); return; }
      if(t.dataset.c==='fsAdm'||t.dataset.c.startsWith('agua.adm.')){ pintaTopo(); desenha(); pintaAba(); sincronizaMapa(); sujoProjeto(); if(t.dataset.c!=='fsAdm') renderCards(); return; }
      mudou(); return;
    }
    if(t.dataset.dist!=null){
      const hd=num(t.value,NaN), k=+t.dataset.dist;
      if(hd>0) try{ if(GM.mudaProfundidade(s,k,hd)){ const n=t.closest('.gmg-g2'), nota=n&&n.querySelector('.gmg-nota'); if(nota) nota.textContent=s.camadas[k].fonte.nome; mudou(); } }catch(_){}
      return;
    }
    if(t.dataset.m){
      const m=s.materiais[t.dataset.m]; if(!m) return;
      m[t.dataset.k]=t.value;
      const linha=t.closest('.gmg-mat');
      if(linha){ linha.querySelector('.gmg-mat-h b').textContent=m.nome; linha.querySelector('.gmg-mat-h small').textContent=GM.resumoMaterial(m); linha.querySelector('.gmg-mat-h i').style.background=m.cor; }
      if(t.dataset.k==='nome'||t.dataset.k==='cor'){ desenha(); sujoProjeto(); return; }
      mudou(); return;
    }
    if(t.dataset.q!=null&&t.dataset.k){
      /* início digitado leva a carga inteira; comprimento digitado parte do início; valor incompleto espera */
      const i=+t.dataset.q, q=s.cargas[i], k=t.dataset.k; if(!q) return;
      if(k==='q') q.q=t.value;
      else { const v=num(t.value,NaN); if(!Number.isFinite(v)) return; const a=GM.vistaCarga(q); a[k]=v; Object.assign(q,GM.defineCarga(a,GM.limites(s))); camposDaCarga(i); }
      mudou(); return;
    }
    if(t.dataset.ens&&s.parametros){
      const c=cfgEnsaio(s), [k,attr]=t.dataset.ens.split('.');
      if(k==='meta') c.meta=t.value; else if(c.g[k]) c.g[k][attr]=t.value;
      sujoProjeto(); return;
    }
    if(t.dataset.p&&s.parametros){
      s.parametros[t.dataset.p]=t.value; GM.regeraTalude(s);
      if(s.ensaio&&s.ensaio.g&&s.ensaio.g[t.dataset.p]) s.ensaio.g[t.dataset.p].v=t.value;   /* o valor fixo do ensaio acompanha o card */
      const n=$('gmgTaludeNota'), tt=GM.terrenoTalude(s.parametros); if(n) n.textContent='altura total '+fmt(tt.altura,1)+' m · ângulo geral '+fmt(tt.geral,1)+'°';
      saiDoModo(); vista=null; vistaManual=false; mudou();
    }
  }
  function naMudanca(e){
    const t=e.target;
    if(t.dataset&&t.dataset.q!=null&&t.dataset.k&&!pendente){ camposDaCarga(+t.dataset.q,true); return; }
    if(pendente){
      if(pendente.ocupado)return;
      if(t.dataset.pend==='na'){pendente.na=t.value;pendente.contatos.delete(t.value);pendente.erroNA='';renderTudo();return;}
      const p=pendente, ajustaProj=()=>{ if(p.proj&&(p.proj===p.topo||!candidatos('proj',p.tipoProj).some(f=>f.id===p.proj))){ p.proj=p.tipoProj?sugere('proj',p.tipoProj):''; } const f=fonteDe(p.proj); if(f&&f.projeto) p.tipo=f.projeto.tipo; p.contatos.delete(p.topo); p.contatos.delete(p.proj); };
      if(t.name==='gmgTipoTopo'){ p.tipoTopo=t.value==='vet'?'vet':'img'; p.topo=sugere('topo',p.tipoTopo); ajustaProj(); renderTudo(); }
      else if(t.name==='gmgTipoProj'){ p.tipoProj=t.value==='vet'?'vet':t.value==='img'?'img':''; p.proj=p.tipoProj?sugere('proj',p.tipoProj):''; ajustaProj(); renderTudo(); }
      else if(t.name==='gmgTipoCont'){ p.tipoCont=t.value==='vet'?'vet':t.value==='dist'?'dist':'img'; renderTudo(); }
      else if(t.dataset.pend==='dist'){ p.distContato=t.value; renderTudo(); }
      else if(t.dataset.pend==='topo'){ pendente.topo=t.value; ajustaProj(); renderTudo(); }
      else if(t.dataset.pend==='proj'){ pendente.proj=t.value; pendente.contatos.delete(t.value); const f=fonteDe(t.value); if(f&&f.projeto) pendente.tipo=f.projeto.tipo; renderTudo(); }
      else if(t.name==='gmgPTipo'){ pendente.tipo=t.value==='cava'?'cava':'pilha'; }
      else if(t.dataset.cont){ if(t.checked) pendente.contatos.add(t.dataset.cont); else pendente.contatos.delete(t.dataset.cont); renderTudo(); }
      return;
    }
    const s=sec(); if(!s) return;
    if(t.dataset.na){
      const u=uiNA(s);if(u.ocupado)return;
      if(t.dataset.na==='raster'){u.id=t.value;u.erro='';renderCards();return;}
      if(t.value==='raster'){u.origem='raster';u.erro='';if(modo==='na')saiDoModo();renderCards();desenha();return;}
      s.agua.modo=t.value==='linha'?'linha':'nenhuma';if(s.agua.modo==='linha'&&!GM.temLinhaAgua(s))linhaAguaPadrao(s);
      naManual(s);if(s.agua.modo!=='linha'&&modo==='na')saiDoModo();mudou(true);return;
    }
    if(t.id==='gmgLitoAlvo'){ litoAlvo=t.value; return; }
    if(t.dataset.bib!=null){ const m=s.materiais[t.dataset.bib]; if(m&&rochaNoTopo(s,t.dataset.bib,t.value)){ renderCards(); return; } if(m&&GM.aplicaLitologia(m,t.value)){ abertos.add(t.dataset.bib); mudou(true); } return; }
    if(t.dataset.c){
      if(t.type!=='checkbox'&&t.tagName!=='SELECT') return;
      const k=t.dataset.c, v=t.type==='checkbox'?t.checked:t.value;
      poe(s,k,v);
      if(k==='agua.modo'){ if(v==='linha'&&(!s.agua.linha||s.agua.linha.length<2)) linhaAguaPadrao(s); if(v!=='linha'&&modo==='na') saiDoModo(); naManual(s); mudou(true); return; }
      if(k==='agua.condicao'||k.startsWith('agua.incluir.')){ GM.esquece(s); mudou(true); return; }
      if(k==='busca.faixas'){ if(v==='manual'&&!(s.busca.entrada&&s.busca.saida)) faixasPadrao(s); mudou(true); return; }
      if(k==='busca.metodo'){ mudou(true); return; }
      if(k==='auto'){ sujoProjeto(); if(v&&!res()) calcula(); return; }
      mudou(); return;
    }
    if(t.dataset.m&&t.dataset.k==='modelo'){ s.materiais[t.dataset.m].modelo=t.value; mudou(true); }
  }
  function linhaAguaPadrao(s){ const L=GM.limites(s), z=L.zTerrenoMin+.35*(L.zTerrenoMax-L.zTerrenoMin), alto=lerp(s.terreno,L.x0)>=lerp(s.terreno,L.x1); s.agua.linha=alto?[[L.x0,z],[L.x1,L.zTerrenoMin]]:[[L.x0,L.zTerrenoMin],[L.x1,z]]; naManual(s); }
  function faixasPadrao(s){
    const r=res(), L=GM.limites(s), c=r&&r.ok&&r.circular&&r.circular.sup, W=L.x1-L.x0;
    if(c){ s.busca.entrada=[c.entrada-.12*W,c.entrada+.12*W]; s.busca.saida=[c.saida-.1*W,c.saida+.1*W]; }
    else { const alto=lerp(s.terreno,L.x0)>=lerp(s.terreno,L.x1); s.busca.entrada=alto?[L.x0,L.x0+.45*W]:[L.x1-.45*W,L.x1]; s.busca.saida=alto?[L.x0+.5*W,L.x1]:[L.x0,L.x0+.5*W]; }
    for(const k of ['entrada','saida']) s.busca[k]=s.busca[k].map(v=>+Math.max(L.x0,Math.min(L.x1,v)).toFixed(2)).sort((a,b)=>a-b);
  }
  function noClique(e){
    const b=e.target.closest('[data-a]'); if(!b||b.disabled) return;
    const a=b.dataset.a, s=sec();
    if(a==='nova'){ ribMiniMenu(b,'Nova seção',[{nome:'Traçar no mapa (MDT e superfícies)',run:iniciaTraco},{nome:'Talude paramétrico',run:novaTalude},{nome:'Exemplo: pilha sobre camada fraca',run:exemplo}].concat(s?[{sep:1},{nome:'Duplicar “'+s.nome+'”',run:()=>{ const c=GM.duplica(s); sujoProjeto(); trocaSecao(); if(c.linha) sincronizaMapa({criar:c.id}); }}]:[])); return; }
    if(a==='tracar'){ iniciaTraco(); return; }
    if(a==='talude'){ novaTalude(); return; }
    if(a==='exemplo'){ exemplo(); return; }
    if(a==='importa-na'){escolheArquivoNA();return;}
    if(a==='usa-raster-na'&&s&&!pendente){usaRasterNA(s);return;}
    if(a==='cria-pendente'){ criaPendente(); return; }
    if(a==='cancela-pendente'){ pendente=null; renderTudo(); return; }
    if(a==='recolhe-res'){ recolheRes(!resRecolhido); return; }
    if(a==='aba'&&resRecolhido) recolheRes(false);       /* tocar numa aba abre o painel */
    if(a==='painel'){ recolhido=!recolhido; $('gmGeomecWorkspace').classList.toggle('sem-cards',recolhido||!s||!!pendente); return; }
    if(a==='ativa'){
      const target=secoesExistentes().find(q=>String(q.id)===b.dataset.id);
      if(!pendente&&target&&target!==s){GM.ativar(target.id);trocaSecao();sujoProjeto();}
      return;
    }
    if(a==='calcular-todas'){ calculaTodas(); return; }
    if(!s||pendente) return;
    if(a==='calcular'){ calcula(); return; }
    if(a==='aba'){ aba=b.dataset.k; desenha(); pintaAba(); return; }
    if(a==='chip'){ ver[b.dataset.k]=!ver[b.dataset.k]; pintaChips(); desenha(); return; }
    if(a==='enquadrar'){ vista=null; vistaManual=false; desenha(); return; }
    if(a==='abre-mat'){ const id=b.dataset.id; if(abertos.has(id)) abertos.delete(id); else abertos.add(id); renderCards(); return; }
    if(a==='nova-camada'){ try{ const c=GM.novaCamadaCota(s,($('gmgCotaNova')||{}).value); abertos.add(c.mat); mudou(true); }catch(err){ aviso(err.message); } return; }
    if(a==='nova-camada-dist'){ try{ const c=GM.novaCamadaProfundidade(s,($('gmgDistNova')||{}).value,($('gmgDistRef')||{}).value); abertos.add(c.mat); mudou(true); }catch(err){ aviso(err.message); } return; }
    if(a==='remove-camada'){ GM.removeCamada(s,+b.dataset.k); mudou(true); return; }
    if(a==='envoltoria'){ envId=b.dataset.id; aba='env'; pintaAba(); return; }
    if(a==='edita-na'){ if(modo==='na') saiDoModo(); else { saiDoModo(); modo='na'; const d=$('gmgDica'); d.hidden=false; d.textContent=DICA_NA; } renderCards(); pintaTopo(); desenha(); pintaAba(); return; }
    if(a==='cond'){ const a2=GM.agua(s); if(a2.condicao!==b.dataset.k){ a2.condicao=b.dataset.k; GM.esquece(s); mudou(true); } return; }
    if(a==='na-contato'){ const nat=s.camadas.find(c=>c.fonte&&c.fonte.natural&&c.topo); if(nat){ const a2=GM.agua(s); a2.modo='linha'; a2.linha=nat.topo.map(p=>[p[0],p[1]]); naManual(s); if(a2.condicao==='seco'||a2.condicao==='saturado') a2.condicao='desenhado'; mudou(true); aviso('NA normal no contato pilha/fundação (NBR 13029). O NA crítico sobe '+fmt(GM.deltaCritico(s),1)+' m a partir dele.'); } return; }
    if(a==='banco'){ litoAlvo=b.dataset.id||litoAlvo||(s.camadas[0]&&s.camadas[0].mat)||''; aba='lito'; pintaAba(); return; }
    if(a==='usa-lito'){ const alvo=s.materiais[litoAlvo]?litoAlvo:(s.camadas[0]&&s.camadas[0].mat), m=s.materiais[alvo]; if(m&&rochaNoTopo(s,alvo,b.dataset.id)) return; if(m&&GM.aplicaLitologia(m,b.dataset.id)){ litoAlvo=alvo; abertos.add(alvo); mudou(true); pintaAba(); aviso(m.nome+': valores típicos aplicados.'); } return; }
    if(a==='na-horizontal'){ const z=num(($('gmgCotaNA')||{}).value,NaN), L=GM.limites(s); if(!Number.isFinite(z)){ aviso('Informe a cota do nível d’água.'); return; } s.agua.modo='linha'; s.agua.linha=[[L.x0,z],[L.x1,z]]; naManual(s); mudou(true); return; }
    if(a==='nova-carga'){
      const L=GM.limites(s), alto=lerp(s.terreno,L.x0)>=lerp(s.terreno,L.x1), W=L.x1-L.x0, r=res(), c=r&&r.ok&&r.critica.sup;
      let x1, x2;
      if(c&&Number.isFinite(c.entrada)&&Number.isFinite(c.saida)){ const d=c.saida-c.entrada; x1=c.entrada-.12*d; x2=c.entrada+.22*d; }   /* da crista para dentro da massa */
      else if(alto){ x1=L.x0+.05*W; x2=L.x0+.2*W; } else { x1=L.x1-.2*W; x2=L.x1-.05*W; }
      const lim=v=>+Math.max(L.x0,Math.min(L.x1,v)).toFixed(1);
      s.cargas.push({x1:lim(Math.min(x1,x2)), x2:lim(Math.max(x1,x2)), q:20}); mudou(true); return;
    }
    if(a==='remove-carga'){ s.cargas.splice(+b.dataset.i,1); mudou(true); return; }
    if(a==='manual'){ if(modo==='manual') saiDoModo(); else { saiDoModo(); modo='manual'; atualizaManual(false); } estudos.delete(s.id); renderCards(); pintaTopo(); desenha(); pintaAba(); return; }
    if(a==='estudo'){ rodaEstudo(b.dataset.e); return; }
    if(a==='ens-calcula'){ void rodaEnsaio(); return; }
    if(a==='ens-cadeado'){ if(emEstudo||!s.parametros) return; const q=cfgEnsaio(s).g[b.dataset.k]; if(q){ q.livre=!q.livre; const E=estudos.get(s.id); if(E) delete E.ens; sujoProjeto(); pintaAba(); } return; }
    if(a==='ens-escolhe'){ const E=estudos.get(s.id), R=E&&E.ens, i=+b.dataset.i; if(R&&R.pontos[i]&&R.pontos[i].ok){ R.escolhido=i; pintaAba(); } return; }
    if(a==='ens-aplica'){
      const E=estudos.get(s.id), R=E&&E.ens, m=R&&(R.escolhido!=null?R.pontos[R.escolhido]:R.melhor); if(!m||emEstudo||GM.ocupado()) return;
      const c=GM.duplica(s); c.nome=s.nome+' — ensaio (FS '+fmt(m.FS,2)+')'; c.parametros=GM.geometriaEnsaio(s.parametros,m.g); GM.regeraTalude(c); c.ensaio=null;   /* o ensaio da seção nova parte da geometria dela */
      aba='resumo'; sujoProjeto(); trocaSecao(); aviso('Seção criada com a geometria do ensaio. A original continua na lista.'); return;
    }
    if(a==='ens-parametrico'){ if(emEstudo||GM.ocupado()) return; parametricoDe(s); aba='ens'; sujoProjeto(); trocaSecao(); aviso('Talude paramétrico criado. Ângulo de 34° e berma de 8 m são de partida: ajuste no card 1.'); return; }
    if(a==='fatia'){ const an=analiseAtual(); if(an&&an.ok){ sel=Math.max(0,Math.min(an.fatias.length-1,(sel||0)+(+b.dataset.d))); desenha(); pintaAba(); } return; }
    if(a==='png'){ exportaPNG(); return; }
    if(a==='relatorio'){ exportaRelatorio(); return; }
    if(a==='csv'){ exportaCSV(); return; }
    if(a==='no-mapa'){ sincronizaMapa({criar:s.id, zoom:s.id}); return; }
    if(a==='duplicar'){ const c=GM.duplica(s); sujoProjeto(); if(c.linha) sincronizaMapa({criar:c.id}); trocaSecao(); return; }
    if(a==='excluir'){ if(confirm('Excluir a seção “'+s.nome+'”?')){ rodada++; GM.cancela(); removeCamadaDaSecao(s); GM.exclui(s); sujoProjeto(); sincronizaMapa(); trocaSecao(); } return; }
  }

  /* ------------------------------ novas seções ------------------------------ */
  function novaTalude(){ GM.novaSecaoTalude({}); sujoProjeto(); pendente=null; open(); trocaSecao(); }
  function exemplo(){
    const s=GM.novaSecaoTalude({bancadas:4, altura:10, angulo:33.7, berma:0, pe:30, crista:50});
    s.nome='Exemplo — pilha sobre camada fraca'; s.parametros=null; s.origem='exemplo';
    s.materiais={m1:Object.assign(GM.materialPadrao(0,'Estéril'),{gama:20, c:0, phi:37}), m2:Object.assign(GM.materialPadrao(1,'Argila mole'),{gama:17, c:5, phi:14}), m3:Object.assign(GM.materialPadrao(2,'Fundação'),{gama:19, c:40, phi:32})};
    const x1=s.terreno.at(-1)[0];
    s.camadas=[{mat:'m1'},{mat:'m2', topo:[[0,0],[x1,0]], fonte:{tipo:'cota', z:0}},{mat:'m3', topo:[[0,-2],[x1,-2]], fonte:{tipo:'cota', z:-2}}];
    s.busca.naoCircular=true; s.base=-25;
    sujoProjeto(); pendente=null; open(); trocaSecao();
  }
  /* Superfícies de cota do projeto (MDT e superfícies TIN). */
  const superficies=()=>{ try{ return (S.rasters||[]).filter(r=>r&&r.d); }catch(e){ return []; } };
  const fonte=(r,g)=>({id:r.id, name:r.name, d:g||r.d, _exactClipRings:r._exactClipRings, noData:r.noData??r.d?.noData, nodata:r.nodata??r.d?.nodata, _nd:r._nd??r.d?._nd,
    crs:(g&&g.crs)||r.d?.crs||r.crs||r.d?.srcCRS||S.workCRS});
  /* A mesma amostragem do Perfil: estações comuns, NoData e recortes respeitados, TIN pelo triângulo. */
  function amostra(linha,rs,grades,passo,crs){
    const C=root.GeoMineLongitudinalComparison;
    if(!C) throw new Error('módulo de perfis indisponível; atualize o aplicativo');
    return C.sample({points:linha, rasters:rs.map((r,i)=>fonte(r,grades&&grades[i])), step:passo, method:'bilinear', workCRS:crs||S.workCRS,
      reproject:typeof reproj==='function'?reproj:undefined, sampleTin:typeof tinSampleZ==='function'?tinSampleZ:undefined});
  }
  /* Camadas vetoriais com cota: curvas de nível (topografia vetorial) e as linhas do projeto
     (crista, pé, rampa e limite do DCE/cava, ou um PDE importado). A cota vem do Z de cada
     vértice e, na falta dele, de um campo de cota. */
  const CAMPOS_Z=['Z','COTA','COTASUP','ELEVACAO','ELEVATION','ELEV','ALTITUDE','ALTIMETRIA','RL','NIVEL','CONTOUR'];
  const normCampo=k=>String(k||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  function zCampo(f){
    const p=(f&&f.props)||{}, ks=Object.keys(p);
    for(const alvo of CAMPOS_Z){ const k=ks.find(x=>normCampo(x)===alvo); if(k!=null&&p[k]!==''&&p[k]!=null){ const v=Number(String(p[k]).replace(',','.')); if(Number.isFinite(v)) return v; } }
    return null;
  }
  function partesDaFeicao(L,f,paraTrabalho){
    const g=f&&f.geom; if(!Array.isArray(g)||!g.length||!Array.isArray(g[0])) return [];
    const multi=Array.isArray(g[0][0]), aneis=multi?g:[g], zc=zCampo(f), out=[];
    const conv=paraTrabalho&&L.crs&&L.crs!==S.workCRS&&typeof reproj==='function'?q=>reproj(L.crs,S.workCRS,+q[0],+q[1]):q=>q;
    aneis.forEach((R,k)=>{
      if(!Array.isArray(R)||R.length<2) return;
      const zr=multi?(Array.isArray(f.zg)?f.zg[k]:f.zg):f.zg, pts=[];
      for(let i=0;i<R.length;i++){
        const p=R[i]; if(!Array.isArray(p)) continue;
        let z=Array.isArray(zr)?+zr[i]:(zr!=null&&zr!==''?+zr:NaN);
        if(!Number.isFinite(z)&&p.length>2) z=+p[2];
        if(!Number.isFinite(z)&&zc!=null) z=zc;
        const q=conv(p); pts.push([+q[0],+q[1],z]);
      }
      out.push({pts, fechada:L.gtype==='polygon'});
    });
    return out;
  }
  /* Cota de verdade: camada 2D gravada como 3D (z = 0 em tudo, comum em KML e polígonos de
     processo) não é superfície. */
  function temCota(L){
    const F=L.features||[];
    for(let i=0;i<F.length&&i<400;i++){ for(const pt of partesDaFeicao(L,F[i],false)) if(pt.pts.some(q=>Number.isFinite(q[2])&&Math.abs(q[2])>1e-9)) return true; }
    return false;
  }
  /* Camadas de apoio do editor de DCE/cava (prévia da interseção, preenchimentos): repetem o
     desenho e só poluem a escolha. */
  const apoioDoDesenho=L=>!!(L._cava2CutOf||L._cava2CutFillOf||L._cava2Role==='fill'||L._cava2Role==='cut-fill'||(L._cava2DesignId&&L.gtype==='polygon')||L._geomecSecao);
  /* Camada gerada pelo editor de DCE/cava (o desenho bruto ou o recortado): é projeto. */
  function papelProjeto(L){
    const f=(L.features||[]).find(x=>x&&x.props&&x.props.DESIGN_ID!=null&&x.props.PROJETO);
    if(!f) return null;
    if(/Interse/i.test(L.name)) return null;
    return {tipo:String(f.props.PROJETO)==='DCE'||/pilha|dce|pde/i.test(String(f.props.PROJETO))?'pilha':'cava', bruta:/— Bruta$/.test(L.name)};
  }
  /* Todas as fontes possíveis da seção: superfícies (MDT, TIN) e camadas vetoriais com cota. */
  /* Raster que não mede cota não é fonte de seção: temático conhecido (declividade, CN…) ou
     imagem lida como raster (ortofoto de uma banda). Ver GM.rasterSemCota. */
  const semCota=r=>{ try{ const D=root.GeoMineChannelDEM; if(D&&D.isElevation&&!D.isElevation(r)) return true; }catch(e){} return GM.rasterSemCota(r); };
  function fontesSecao(){
    const R=superficies().filter(r=>!semCota(r)||rasterNAValido(r,false)&&nomeNA(r)).map(r=>({id:'r:'+r.id, nome:r.name, tipo:'raster', r, agua:nomeNA(r), tin:!!(r.d&&r.d.tin)}));
    let V=[];
    try{ V=(S.layers||[]).filter(L=>L&&(L.gtype==='line'||L.gtype==='polygon')&&L.name!==NOME_CAMADA&&!L._blasting&&!apoioDoDesenho(L)&&temCota(L))
      .map(L=>({id:'v:'+L.id, nome:L.name, tipo:'vetor', L, projeto:papelProjeto(L)})); }catch(e){ console.warn('GEOMEC: camadas com cota',e); }
    return R.concat(V);
  }
  const fonteDe=id=>pendente&&pendente.fontes.find(f=>f.id===id)||null;
  /* Pedido de 22/11/2026 (print dos três cards): em cada card escolhe-se primeiro o TIPO —
     imagem (MDT, TIN, superfície raster) ou vetorial (linhas com cota) — e só então aparecem
     as opções daquele tipo. Só entra o que cruza a linha da seção. */
  const TIPOS={img:'Imagem', vet:'Vetorial'};
  const cruzaLinha=f=>f.tipo==='raster'?f.cobre>0:f.cruza>1;
  function candidatos(papel,tipo){
    const p=pendente, t=tipo==='vet'?'vetor':'raster';
    const L=p.fontes.filter(f=>f.tipo===t&&!f.agua&&(papel!=='cont'||f.id!==p.na)&&cruzaLinha(f)&&(papel==='topo'?!f.projeto:papel==='proj'?f.id!==p.topo:f.id!==p.topo&&f.id!==p.proj));
    if(papel==='proj') L.sort((a,b)=>(b.projeto?1:0)-(a.projeto?1:0)||((b.projeto&&b.projeto.bruta)?1:0)-((a.projeto&&a.projeto.bruta)?1:0)||(/recortad/i.test(b.nome)?1:0)-(/recortad/i.test(a.nome)?1:0));
    return L;
  }
  /* a melhor sugestão de cada papel dentro do tipo escolhido */
  function sugere(papel,tipo){
    const C=candidatos(papel,tipo); if(!C.length) return '';
    if(papel==='topo'){
      if(tipo==='img'){
        /* o terreno é a superfície que fica por cima na maior parte da linha (o topo da rocha e
           outros contatos passam por baixo); o MDT recortado é superfície de análise, não topografia */
        const semRec=C.filter(f=>!/recortad/i.test(f.nome)), B=semRec.length?semRec:C, P=pendente.previa, v=B.map(()=>0);
        if(P&&B.length>1) for(let i=0;i<P.dist.length;i++){ let k=-1, z=-Infinity; B.forEach((f,j)=>{ const q=(P.series.get(f.id)||[])[i]; if(Number.isFinite(q)&&q>z){ z=q; k=j; } }); if(k>=0) v[k]++; }
        return B[v.indexOf(Math.max(...v))].id; }
      return (C.find(f=>/curva|contour|topo|n[ií]vel|altim/i.test(f.nome))||C.slice().sort((a,b)=>b.cruza-a.cruza)[0]).id;
    }
    return C[0].id;
  }
  function partesDe(F){
    const c=pendente&&pendente.cache; if(c&&c.has(F.id)) return c.get(F.id);
    const P=[]; for(const f of F.L.features||[]){
      if(F.L._cava2DesignId&&F.L.gtype==='line'&&f.props?.ELEMENTO==='Interseção')continue;
      P.push(...partesDaFeicao(F.L,f,true));
    }
    if(c) c.set(F.id,P);
    return P;
  }
  /* traçado no mapa: dois toques */
  function iniciaTraco(){
    if(!fontesSecao().length){ aviso('Carregue um MDT, uma superfície ou curvas de nível com cota para cortar a seção — ou comece pelo talude paramétrico.'); return; }
    pendente=null;
    vaiAoMapa();
    setTool('geomecSecao');
    fimDesenho();
    traco={pts:[], grupo:L2.layerGroup([],{pane:'alagis_desenho'}).addTo(map), linha:null};
    map.on('mousemove',mapMove);
    aviso('Seção geotécnica: toque acima da crista e depois além do pé do talude');
  }
  function pontoMapa(e){ let ll=e.latlng; try{ if(S.snapOn){ const sn=snapLatLng(ll,null,{flash:true}); if(sn&&sn.latlng) ll=sn.latlng; } }catch(_){ } return ll; }
  function mapClick(e){
    if(!traco) return;
    const ll=pontoMapa(e); traco.pts.push([ll.lat,ll.lng]);
    L2.circleMarker(ll,{radius:6, color:'#7c3aed', weight:2, fillColor:'#fff', fillOpacity:1, interactive:false, pane:'alagis_desenho'}).addTo(traco.grupo);
    if(traco.pts.length<2){ aviso('Agora toque além do pé do talude'); return; }
    const pts=traco.pts.map(p=>{ const c=fromWGS(S.workCRS,p[1],p[0]); return [c[0],c[1]]; });
    try{ setTool('select'); }catch(_){ fimDesenho(); }
    if(Math.hypot(pts[1][0]-pts[0][0],pts[1][1]-pts[0][1])<2){ aviso('Os dois pontos estão praticamente no mesmo lugar.'); return; }
    preparaNova(pts);
  }
  function mapMove(e){
    if(!traco||traco.pts.length!==1) return;
    const p=[traco.pts[0],[e.latlng.lat,e.latlng.lng]];
    if(traco.linha) traco.linha.setLatLngs(p); else traco.linha=L2.polyline(p,{color:'#7c3aed', weight:3, dashArray:'6 6', interactive:false, pane:'alagis_desenho'}).addTo(traco.grupo);
  }
  function fimDesenho(){ if(!traco) return; try{ map.off('mousemove',mapMove); map.removeLayer(traco.grupo); }catch(e){} traco=null; }
  /* Pedido de 22/11/2026: a seção leva em conta a topografia (vetorial ou MDT) e os perfis do
     PDE; para um talude fora do projeto basta a topografia. A janela sugere a topografia (o
     MDT de trabalho ou as curvas de nível) e, se a linha cruza um desenho de DCE/cava, o projeto. */
  function preparaNova(linha){
    const F=fontesSecao(), L=Math.hypot(linha[1][0]-linha[0][0],linha[1][1]-linha[0][1]);
    pendente={linha, fontes:F, topo:'', proj:'', na:'', erroNA:'', tipo:'pilha', contatos:new Set(), ocupado:false, previa:null, cache:new Map(),
      semCota:superficies().filter(r=>semCota(r)&&!nomeNA(r)).map(r=>r.name)};
    const passo=Math.max(L/240,.25), R=F.filter(f=>f.tipo==='raster');
    const series=new Map(); let dist=null;
    try{
      if(R.length){ const p=amostra(linha,R.map(f=>f.r),null,passo); dist=p.dist; R.forEach((f,k)=>series.set(f.id,p.series[k].z)); }
    }catch(e){ console.warn('GEOMEC: prévia das superfícies',e); }
    if(!dist){ dist=[]; for(let d=0;d<=L+1e-9;d+=passo) dist.push(d); }
    for(const f of F) if(f.tipo==='vetor'){ try{ const P=GM.perfilVetorial(linha,partesDe(f)); f.cruza=P.length; series.set(f.id,dist.map(d=>GM.cotaPerfil(P,d))); }catch(e){ f.cruza=0; } }
    for(const f of F){ const z=series.get(f.id)||[]; f.cobre=z.filter(Number.isFinite).length; }
    pendente.previa={dist, series};
    /* topografia: o MDT de trabalho (nunca o recortado, se houver outro), senão as curvas */
    const p=pendente;
    p.tipoTopo=candidatos('topo','img').length?'img':'vet'; p.topo=sugere('topo',p.tipoTopo);
    /* superfície de análise: o desenho bruto do DCE/cava que a linha cruza; senão um MDT recortado */
    const des=candidatos('proj','vet').find(f=>f.projeto), rec=candidatos('proj','img').find(f=>/recortad/i.test(f.nome));
    if(des){ p.tipoProj='vet'; p.proj=des.id; p.tipo=des.projeto.tipo; }
    else if(rec){ p.tipoProj='img'; p.proj=rec.id; }
    else { p.tipoProj=''; p.proj=''; }
    /* sem nenhuma superfície de contato na linha, o card já abre pedindo a distância */
    p.tipoCont=candidatos('cont','img').length?'img':candidatos('cont','vet').length?'vet':'dist';
    open();
    /* Always show setup so an optional water raster can be selected or imported. */
  }
  function htmlPendente(){
    const p=pendente, L=Math.hypot(p.linha[1][0]-p.linha[0][0],p.linha[1][1]-p.linha[0][1]);
    const rot=f=>h(f.nome)+(f.projeto?' — desenho de '+(f.projeto.tipo==='pilha'?'DCE/pilha':'cava'):f.tin?' — TIN':'');
    const DICA={'':'Só a topografia: talude natural', img:'MDT, TIN ou outra superfície raster', vet:'Linhas com cota: curvas de nível, desenho do DCE/cava, PDE importado', dist:'Sem superfície de contato: uma linha paralela à topografia, na distância informada'};
    const hd=num(p.distContato,NaN), temDist=hd>0;
    const tipos=(nome,atual,comNenhuma,comDistancia)=>`<div class="gmg-tipo" role="radiogroup" aria-label="Tipo da superfície: imagem ou vetorial">${(comNenhuma?[['','Nenhuma']]:[]).concat(Object.entries(TIPOS),comDistancia?[['dist','Distância']]:[]).map(([v,t])=>`<label class="${v===atual?'on':''}" title="${h(DICA[v])}"><input type="radio" name="${nome}" value="${v}"${v===atual?' checked':''}>${h(t)}</label>`).join('')}</div>`;
    const vazio=tipo=>`<p class="gmg-nota">${tipo==='vet'?'Nenhuma camada vetorial com cota (curvas de nível, linhas 3D) cruza a linha.':'Nenhuma imagem (MDT, TIN ou superfície) cruza a linha.'}</p>`;
    const lista=(papel,tipo,sel,attr)=>{ const C=candidatos(papel,tipo); return C.length?`<select data-pend="${attr}" aria-label="${attr==='topo'?'Topografia':'Superfície de análise'}">${C.map(f=>`<option value="${h(f.id)}"${f.id===sel?' selected':''}>${rot(f)}</option>`).join('')}</select>`:vazio(tipo); };
    const C3=candidatos('cont',p.tipoCont), marcados=[...p.contatos].map(fonteDe).filter(Boolean), fora=p.fontes.filter(f=>!cruzaLinha(f)).length;
    /* os botões ficam no alto, ao lado do título: a caixa de comandos não os cobre */
    return `<div class="gmg-boas gmg-pend"><div class="gmg-pend-topo"><h2>Nova seção — ${fmt(L,1)} m</h2>
        <div class="gmg-bts"><button type="button" class="tbtn gmg-calc" data-a="cria-pendente"${p.ocupado||!p.topo?' disabled':''}>${p.ocupado?'Cortando na resolução nativa…':'Criar a seção'}</button><button type="button" class="tbtn" data-a="cancela-pendente">Cancelar</button></div></div>
      <canvas id="gmgPrevia" aria-label="Superfícies ao longo da linha"></canvas>
      <div class="gmg-pend-cards">
        <section class="gm-work-card"><div class="gm-card-heading"><span class="gm-card-step">1</span><b>Topografia</b>${info('Sobre a topografia','O terreno natural. Imagem: um MDT ou TIN, cortado na resolução nativa. Vetorial: curvas de nível ou qualquer camada de linhas com cota no vértice ou num campo COTA/Z/ELEV; entre duas curvas a cota é interpolada em linha reta.')}</div>
          ${tipos('gmgTipoTopo',p.tipoTopo,false)}${lista('topo',p.tipoTopo,p.topo,'topo')}</section>
        <section class="gm-work-card"><div class="gm-card-heading"><span class="gm-card-step">2</span><b>Superfície de análise</b>${info('Sobre a superfície de análise','O talude que será analisado quando ele não é o próprio terreno: o PDE, a pilha ou a cava. Imagem: um MDT do projeto (o MDT recortado, por exemplo). Vetorial: o desenho do DCE/cava (cristas, pés, rampas) ou um PDE importado com cota. Pilha: a superfície é o maior entre ela e a topografia, e a topografia vira o contato pilha/fundação. Cava: o menor dos dois. Nenhuma: a seção é só a topografia (talude natural).')}</div>
          ${tipos('gmgTipoProj',p.tipoProj,true)}
          ${p.tipoProj?lista('proj',p.tipoProj,p.proj,'proj'):'<p class="gmg-nota">Só a topografia: talude natural.</p>'}
          ${p.proj?`<div class="gmg-seg" role="radiogroup" aria-label="Pilha ou cava"><label><input type="radio" name="gmgPTipo" value="pilha"${p.tipo!=='cava'?' checked':''}> pilha / DCE (aterro)</label><label><input type="radio" name="gmgPTipo" value="cava"${p.tipo==='cava'?' checked':''}> cava (escavação)</label></div>`:''}</section>
        <section class="gm-work-card"><div class="gm-card-heading"><span class="gm-card-step">3</span><b>Superfícies de contato</b>${info('Sobre os contatos','Superfícies que separam materiais abaixo do terreno — o topo da rocha, uma camada fraca. Cada uma vira o topo de uma camada; o que passar acima do terreno é cortado por ele. Podem ser imagem (MDT) ou vetoriais (linhas com cota): troque o tipo para ver as opções de cada um; o que foi marcado continua marcado. Sem nenhuma superfície, escolha Distância e informe quantos metros abaixo da topografia fica o contato (5, por exemplo).')}</div>
          ${tipos('gmgTipoCont',p.tipoCont,false,true)}
          ${p.tipoCont==='dist'?`<div class="gmg-linha gmg-pend-dist"><input data-pend="dist" inputmode="decimal" placeholder="ex.: 5" value="${h(p.distContato||'')}" aria-label="Distância do contato abaixo da topografia, em metros" autocomplete="off"><span>m abaixo da topografia</span></div><p class="gmg-nota">Sem superfície de contato: o GeoMine traça uma linha paralela à topografia nessa distância, medida na vertical.</p>`
            :C3.length?`<div class="gmg-pend-lista">${C3.map(f=>`<label class="gmg-check"><input type="checkbox" data-cont="${h(f.id)}"${p.contatos.has(f.id)?' checked':''}> ${rot(f)}</label>`).join('')}</div>`:vazio(p.tipoCont)}
          ${marcados.length||(temDist&&p.tipoCont!=='dist')?`<p class="gmg-nota">Marcadas: ${marcados.map(f=>h(f.nome)).concat(temDist?['linha a '+String(+hd.toFixed(2)).replace('.',',')+' m da topografia']:[]).join(' · ')}</p>`:''}</section>
        ${cardNAPendente(p)}
      </div>
      ${fora?`<p class="gmg-nota">${fora} camada(s) com cota não cruzam esta linha e ficaram de fora das listas.</p>`:''}
      ${p.semCota&&p.semCota.length?`<p class="gmg-nota">Sem dado de cota, fora das listas: ${p.semCota.map(h).join(' · ')}.</p>`:''}</div>`;
  }
  function desenhaPrevia(){
    const c=$('gmgPrevia'), p=pendente&&pendente.previa; if(!c||!p) return;
    const a=ajusta(c); if(!a) return;
    /* só o que está escolhido nos cards (antes entrava tudo o que cruzava a linha) */
    const series=GM.seriesDaPrevia(pendente,GM.PALETA.filter(c=>c!=='#7c3aed'&&c!=='#b45309'));
    const zn=p.series.get(pendente.na);if(zn)series.push({nome:'Nível d’água',x:p.dist,y:zn,cor:'#0284c7',largura:2.6});
    GM.grafico(a.ctx,a.w,a.h,{titulo:'Ao longo da linha (prévia)', x:{rotulo:'distância (m)'}, y:{rotulo:'cota (m)'}, series, legenda:'livre', vazio:'Escolha a topografia no card 1 para ver o perfil.'},claro());
  }
  async function criaPendente(){
    const p=pendente; if(!p||p.ocupado) return;
    const topo=fonteDe(p.topo); if(!topo){ aviso('Escolha a topografia.'); return; }
    const proj=p.proj?fonteDe(p.proj):null, conts=[...p.contatos].map(fonteDe).filter(f=>f&&f!==topo&&f!==proj);
    const usados=[topo,...(proj?[proj]:[]),...conts], papel=f=>f===topo?'terreno':f===proj?'projeto':'contato';
    const atual=contextoNA(null,p),anterior=GM.ativa()?.id;let nova=null;
    p.ocupado=true; renderTudo();
    try{
      const L=Math.hypot(p.linha[1][0]-p.linha[0][0],p.linha[1][1]-p.linha[0][1]);
      const R=usados.filter(f=>f.tipo==='raster'),aprovadas=new Map();
      let passo=Math.max(.25,L/2000),prof=null;
      if(R.length){
        const result=await profComFontes(R.map(f=>f.r),{current:atual,aprovadas},fontes=>{
          passo=Math.min(...fontes.map(f=>f.resolution));
          if(!(passo>0&&Number.isFinite(passo)))throw Error('Resolução da fonte inválida para o perfil.');
          return root.GeoMineLongitudinalComparison.sample({points:p.linha,step:passo,exactStep:true,workCRS:S.workCRS});
        },'bilinear');
        prof=result.plano;prof.series=result.series;
      }
      confereNA(atual);
      /* estações: as do MDT (ou passo regular) mais cada cruzamento das linhas com cota, para as
         quebras de crista e pé do projeto entrarem exatas */
      const V=usados.filter(f=>f.tipo==='vetor'), PV=new Map(V.map(f=>[f.id,GM.perfilVetorial(p.linha,partesDe(f))]));
      const base=prof?prof.dist.slice():(()=>{ const d=[]; for(let x=0;x<=L+1e-9;x+=passo) d.push(x); if(d[d.length-1]<L-1e-6) d.push(L); return d; })();
      const ds=new Set(base); PV.forEach(P=>P.forEach(q=>ds.add(+q[0].toFixed(4))));
      const dist=[...ds].sort((a,b)=>a-b);
      const naBase=(z0,d)=>{ let lo=0, hi=base.length-1; if(d<base[0]||d>base[hi]) return NaN; while(hi-lo>1){ const m=(lo+hi)>>1; if(base[m]<=d) lo=m; else hi=m; }
        const a=z0[lo], b=z0[hi]; if(!Number.isFinite(a)||!Number.isFinite(b)) return Math.abs(d-base[lo])<1e-9?a:Math.abs(d-base[hi])<1e-9?b:NaN; return base[hi]>base[lo]?a+(b-a)*(d-base[lo])/(base[hi]-base[lo]):a; };
      const perfis=usados.map(f=>{
        let z;
        if(f.tipo==='raster'){ const z0=prof.series[R.indexOf(f)].z; z=dist.map(d=>naBase(z0,d)); }
        else { const P=PV.get(f.id); z=dist.map(d=>GM.cotaPerfil(P,d)); }
        return {id:f.id, nome:f.nome, papel:papel(f), z, fonte:f.tipo, tipo:f===proj?p.tipo:undefined};
      });
      /* cada ponta da linha está dentro do desenho? (dentro do contorno de alguma linha dele, tratada
         como anel fechado) — aí a seção vai só até o último traço cruzado: depois dele não há dado */
      let pontasDentro; if(proj&&proj.tipo==='vetor'){ const aneis=partesDe(proj).map(pt=>pt.pts||pt).filter(P=>P.length>=3); pontasDentro=p.linha.map(q=>aneis.some(P=>GM.dentroDoAnel(P,q[0],q[1]))); }
      confereNA(atual);
      const s=nova=GM.novaSecaoMapa(p.linha,S.workCRS,dist,perfis,{tipoProjeto:proj?p.tipo:undefined, pontasDentro});
      if(p.na){
        const r=superficies().find(r=>'r:'+r.id===p.na);if(!r)throw new Error('O raster do nível d’água não está mais disponível.');
        const P=await perfilRasterNA(s,r,atual,aprovadas);confereNA(atual);aplicaPerfilNA(s,P);
      }
      s.passo=passo;
      if(prof)s.fontesRaster=prof.series.map(sr=>({id:sr.sourceKey,nome:sr.name,...sr.gridSource}));
      /* sem superfície de contato: a linha na distância informada, abaixo da topografia */
      const hdist=num(p.distContato,NaN); if(hdist>0) try{ GM.novaCamadaProfundidade(s,hdist,'natural'); }catch(e){ console.warn('GEOMEC: contato por distância',e); }
      pendente=null; sujoProjeto();
      const reduzidas=(s.fontesRaster||[]).filter(f=>f.kind==='resampled').map(f=>f.nome);
      if(reduzidas.length) aviso('Sem o arquivo original de '+reduzidas.join(', ')+': usada a grade de trabalho nessas superfícies.');
      else if(s.avisoProjeto) aviso(s.avisoProjeto);
      else if(s.ignorados&&s.ignorados.length) aviso('Sem efeito nesta seção (não passam abaixo do terreno): '+s.ignorados.join(', '));
      try{ cmdLog('GEOMEC: seção '+s.nome+' cortada com passo de '+fmt(s.passo,2)+' m — topografia “'+topo.nome+'”'+(proj?', projeto “'+proj.nome+'” ('+p.tipo+')':'')+(s.camadas.length>1?', '+(s.camadas.length)+' camadas':'')+'.','info'); }catch(e){}
      sincronizaMapa({criar:s.id}); trocaSecao();
    }catch(err){ if(nova&&GM.secoes().includes(nova)){const voltar=GM.ativa()===nova?anterior:GM.ativa()?.id;GM.exclui(nova);naRasterUI.delete(nova.id);if(voltar)GM.ativar(voltar);}
      if(pendente===p){ p.ocupado=false; renderTudo(); } if(err.name==='AbortError')return; aviso('Não foi possível cortar a seção: '+(err&&err.message||err)); console.error('GEOMEC',err); }
  }

  /* ------------------------------ mapa 2D: uma camada por seção ------------------------------ */
  /* Pedido de 22/11/2026: "cada seção geotécnica deve gerar uma camada para ficar exposta na
     aba camadas". Cada seção cortada no mapa tem a sua camada ("Seção geotécnica S-01"), no
     grupo "Seções geotécnicas": a linha da seção (rótulo com o nome e o FS) e, por cima, o
     trecho entre a entrada e a saída da ruptura crítica, na cor da classe do fator de
     segurança. Desde 23/11/2026 toda seção cortada no mapa tem sempre a sua camada (ver
     sincronizaMapa): a que nunca existiu é criada; a que o usuário apagou fica apagada (28/11/2026)
     até ele pedir "Ver no mapa". Excluir a seção leva a camada junto. A camada
     única de antes ("Seções geomecânicas") dá lugar a uma camada por seção. */
  const NOME_CAMADA='Seções geomecânicas', NOME_GRUPO='Seções geotécnicas';
  const nomeCamadaSecao=s=>'Seção geotécnica '+s.nome;
  const CAMPOS=[{name:'GEOMEC',type:'C',length:40},{name:'SECAO',type:'C',length:60},{name:'TIPO',type:'C',length:20},{name:'FS',type:'N',length:8,decimal:3},{name:'CONDICAO',type:'C',length:30},{name:'CLASSE',type:'C',length:12},{name:'ROTULO',type:'C',length:80}];
  function pontoNaLinha(s,d){ const [a,b]=s.linha, L=Math.hypot(b[0]-a[0],b[1]-a[1])||1, t=(d+(s.recuo||0))/L; return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]; }
  const temGEOMEC=L=>(L.fields||[]).some(f=>(f&&f.name||f)==='GEOMEC');
  /* a camada da seção: pela marca (gravada no projeto) ou, em projeto antigo, pelas feições */
  function camadaDaSecao(s){
    return (S.layers||[]).find(L=>L&&L._geomecSecao===s.id)||
      (S.layers||[]).find(L=>L&&L.gtype==='line'&&L.name!==NOME_CAMADA&&temGEOMEC(L)&&(L.features||[]).length&&L.features.every(f=>f.props&&f.props.GEOMEC===s.id))||null;
  }
  function grupoSecoes(){
    let g=(S.groups||[]).find(x=>String(x.name||'')===NOME_GRUPO);
    if(!g){ g={id:gid++, name:NOME_GRUPO, parentId:null, collapsed:false}; S.groups.push(g); S.stack=S.stack||[]; if(!S.stack.includes('G:'+g.id)) S.stack.unshift('G:'+g.id); }
    return g;
  }
  function removeCamada(L){
    if(!L) return;
    try{ if(L.llayer) map.removeLayer(L.llayer); }catch(e){}
    const i=(S.layers||[]).indexOf(L); if(i>=0) S.layers.splice(i,1);
    try{ S.stack=(S.stack||[]).filter(k=>k!=='L:'+L.id); }catch(e){}
    if(S.activeId===L.id) S.activeId=null;
  }
  function feicoesDaSecao(s){
    const r=s.resumo, adm=GM.admEfetivo(s), x1=s.terreno.at(-1)[0], cond=r&&r.condicao?(r.pior?'pior caso: ':'')+GM.CONDICOES[r.condicao]:'';
    const feats=[{geom:[pontoNaLinha(s,s.terreno[0][0]),pontoNaLinha(s,x1)], multi:false, props:{GEOMEC:s.id, SECAO:s.nome, TIPO:'seção', FS:r?+r.FS.toFixed(3):null, CONDICAO:cond, CLASSE:'seção', ROTULO:s.nome+(r?' · FS '+fmt(r.FS,2):'')}}];
    if(r&&r.sup&&Number.isFinite(r.sup.entrada)&&Number.isFinite(r.sup.saida)) feats.push({geom:[pontoNaLinha(s,r.sup.entrada),pontoNaLinha(s,r.sup.saida)], multi:false, props:{GEOMEC:s.id, SECAO:s.nome, TIPO:'ruptura crítica', FS:+r.FS.toFixed(3), CONDICAO:cond, CLASSE:GM.classe(r.FS,adm), ROTULO:''}});
    return feats;
  }
  /* Sincroniza as seções que têm linha no mapa. Só uma criação explícita (seção nova,
     duplicada ou Ver no mapa) pode publicar uma camada ausente. Seções apagadas não voltam
     ao abrir nem ao recalcular. Taludes paramétricos continuam independentes do mapa. */
  function sincronizaMapa(op){
    op=op||{};
    try{
      const existentes=new Set(secoesExistentes().map(s=>s.id));
      const lista=GM.secoes().filter(s=>s.linha&&s.linha.length===2&&(existentes.has(s.id)||op.criar===s.id||op.zoom===s.id||(op.zoom===true&&s===sec()))), ativa=S.activeId;
      let alvo=null, mexeu=false;
      const antiga=(S.layers||[]).find(L=>L&&L.name===NOME_CAMADA&&L.gtype==='line'&&temGEOMEC(L)&&!L._geomecSecao);
      const migradas=new Set((antiga?.features||[]).map(f=>f.props?.GEOMEC));
      const antigaLigada=antiga&&treeNodeWanted({t:'L',id:antiga.id,o:antiga});
      if(antiga){treeRememberVisibility({t:'L',id:antiga.id,o:antiga},false);removeCamada(antiga);mexeu=true;}     /* a camada única de antes dá lugar a uma por seção */
      for(const s of lista){
        let L=camadaDaSecao(s);
        // Preservar também as feições que vieram da camada compartilhada antiga.
        const pedida=op.criar===s.id||op.zoom===s.id||(op.zoom===true&&s===sec());
        if(!L&&s.camadaNoMapa&&!pedida&&!migradas.has(s.id)) continue;
        const feats=feicoesDaSecao(s);
        const anterior=L||(migradas.has(s.id)?antiga:null);
        const porClasse=new Map((anterior?.sym?.cats||[]).map(c=>[c.value,c]));
        if(!L){
          L=addLayer({name:nomeCamadaSecao(s), gtype:'line', crs:s.crs||S.workCRS, features:feats, fields:CAMPOS, color:'#7c3aed', labelField:'ROTULO', ...(anterior?{groupId:anterior.groupId??null,treeDestination:null}:destinoNaArvore()?{}:{groupId:grupoSecoes().id}), visible:anterior?antigaLigada:true});
          S.activeId=ativa;                               /* a camada de apoio não rouba a camada ativa do desenho */
        } else { L.features=feats; L.fields=CAMPOS; L.name=nomeCamadaSecao(s); }
        L._geomecSecao=s.id; s.camadaNoMapa=true; mexeu=true;
        const cat=(value,color,weight)=>({value,color,stroke:color,weight,...porClasse.get(value),
          count:feats.filter(f=>f.props.CLASSE===value).length});
        L.sym=Object.assign({},L.sym,{mode:'cat', field:'CLASSE', weight:2, cats:[cat('seção','#7c3aed',2),cat('ruptura',GM.corClasse.ruptura,6),cat('baixo',GM.corClasse.baixo,6),cat('atencao',GM.corClasse.atencao,6),cat('ok',GM.corClasse.ok,6)]});
        drawLayer(L);
        if(op.zoom===s.id||(op.zoom===true&&s===sec())) alvo=L;
      }
      if(mexeu) try{ refreshUI(); }catch(e){}
      /* o mapa estava escondido: só enquadra depois de ele retomar o tamanho */
      if(alvo){ vaiAoMapa(); setTimeout(()=>{ try{ map.invalidateSize({pan:false}); fitLayer(alvo); }catch(e){} },180); }
    }catch(e){ console.warn('GEOMEC: camadas das seções',e); }
  }
  /* seção excluída: a camada dela sai junto */
  function removeCamadaDaSecao(s){ const L=camadaDaSecao(s); if(L){ removeCamada(L); try{ refreshUI(); }catch(e){} } }

  /* ------------------------------ saída ------------------------------ */
  const nomeArq=s=>String(s.nome).normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w\-]+/g,'_').replace(/^_+|_+$/g,'')||'secao';
  const LARGURA_PERFIL=960, FONTE_PERFIL='system-ui, sans-serif';
  const COLUNA_PERFIL={x:634, fim:944}, GRAFICO_PERFIL={x:16, largura:590, altura:243};

  function linhasDoPerfil(ctx,texto,largura){
    const linhas=[];
    let linha='';
    for(const palavra of String(texto).trim().split(/\s+/u)){
      const proxima=linha?linha+' '+palavra:palavra;
      if(ctx.measureText(proxima).width<=largura){ linha=proxima; continue; }
      if(linha) linhas.push(linha);
      linha='';
      for(const letra of palavra){
        if(linha&&ctx.measureText(linha+letra).width>largura){ linhas.push(linha); linha=''; }
        linha+=letra;
      }
    }
    if(linha) linhas.push(linha);
    return linhas;
  }

  const buscasSalvasDoPerfil=new WeakMap();

  function mesmaRupturaSalva(salvo,r){
    const an=r?.critica, a=salvo.sup, b=an?.sup;
    const perto=(x,y)=>Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x-y)<=.0001;
    if(!r?.ok||!a||!b||a.tipo!==b.tipo||salvo.metodo!==an.metodo||!perto(salvo.FS,an.FS)) return false;
    if(salvo.condicao&&salvo.condicao!==r.condicao) return false;
    if(Number.isFinite(salvo.tentativas)&&salvo.tentativas!==r.busca?.validas) return false;
    if(!perto(a.entrada,b.entrada)||!perto(a.saida,b.saida)) return false;
    if(a.tipo==='circulo') return perto(a.xc,b.xc)&&perto(a.zc,b.zc)&&perto(a.r,b.r);
    return Array.isArray(a.pts)&&a.pts.length===b.pts?.length&&a.pts.every((p,i)=>perto(p[0],b.pts[i][0])&&perto(p[1],b.pts[i][1]));
  }

  async function recuperaBuscaDoPerfil(s){
    const salvo=s.resumo;
    if(GM.resultado(s)||!salvo?.sup||!Number.isFinite(salvo.FS)) return null;
    if(s===GM.ativa()&&$('gmGeomecWorkspace')?.dataset.estado==='calc') return null;
    let pedido=buscasSalvasDoPerfil.get(salvo);
    if(!pedido){
      const args=[salvo.condicao||GM.condicaoEfetiva(s)];
      const calcula=()=>GM.pede('resolveCondicao',s,args);
      pedido=calcula().catch(e=>{ if(e?.semOperario) return calcula(); throw e; }).then(r=>{
        if(!mesmaRupturaSalva(salvo,r)) return null;
        return {...r,pior:salvo.pior,condicoes:salvo.condicoes};
      }).catch(e=>{ buscasSalvasDoPerfil.delete(salvo); if(e?.cancelado) throw e; return null; });
      buscasSalvasDoPerfil.set(salvo,pedido);
    }
    return pedido;
  }

  async function aguardaCalculoDoPerfil(s){
    if(s===sec()&&secaoAgendada===s&&$('gmGeomecWorkspace')?.dataset.estado==='calc') calcula();
    const pedido=GM.calculoEmCurso(s);
    if(pedido) try{ await pedido; }catch(e){ if(e?.cancelado) return false; }
    return GM.secoes().includes(s);
  }

  function exportacaoVigente(s){
    const projeto=S.projectId, geracao=window.GeoMineSessionAutosave?.state?.generation, salvo=s.resumo;
    return ()=>S.projectId===projeto&&window.GeoMineSessionAutosave?.state?.generation===geracao&&s.resumo===salvo&&GM.secoes().includes(s);
  }

  function dadosDoPerfil(s,recuperado){
    const r=GM.resultado(s), ativa=s===GM.ativa()&&!pendente, manual=ativa&&modo==='manual';
    const calculando=ativa&&$('gmGeomecWorkspace')?.dataset.estado==='calc';
    const resultado=manual?manualRes:r?.critica;
    const salvo=!manual&&!r&&!calculando?s.resumo:null;
    const an=calculando?null:resultado?.ok?resultado:salvo;
    const fs=Number.isFinite(an?.FS)?an.FS:null;
    const cond=(!manual&&(r?.condicao||salvo?.condicao))||GM.condicaoEfetiva(s);
    const pior=!manual&&s.agua?.condicao==='pior';
    const adm=!pior||fs!==null?GM.admCondicao(s,cond):null;
    const sup=an?.sup, linhas=[];
    if(Number.isFinite(adm)) linhas.push(['FS admissível',fmt(adm,2)]);
    if(an?.metodo&&GM.METODOS[an.metodo]) linhas.push(['Método',GM.METODOS[an.metodo]]);
    let agua=GM.CONDICOES[cond];
    if(cond==='desenhado'&&!GM.temLinhaAgua(s)) agua=GM.temRu(s)?'ru dos materiais':'Sem linha freática';
    if(pior&&fs===null) agua='Pior caso em avaliação';
    linhas.push([pior&&fs!==null?'Água · pior caso':'Água',agua||'—']);
    if(sup){
      linhas.push(['Superfície',sup.tipo==='circulo'?'Circular':'Não circular']);
      if(Number.isFinite(sup.entrada)&&Number.isFinite(sup.saida))
        linhas.push(['Entrada → saída',fmt(sup.entrada,2)+' → '+fmt(sup.saida,2)+' m']);
      if(Number.isFinite(an.profundidade)) linhas.push(['Prof. máxima',fmt(an.profundidade,2)+' m']);
      else if(sup.tipo==='circulo'&&Number.isFinite(sup.r)) linhas.push(['Raio',fmt(sup.r,2)+' m']);
    }else{
      const limites=GM.limites(s);
      linhas.push(['Extensão da seção',fmt(limites.x1-limites.x0,2)+' m']);
    }
    const falhou=manual?manualRes?.ok===false:r?.ok===false;
    const situacao=calculando?'Calculando…':falhou?'Sem solução':'Aguardando cálculo';
    const origem=fs===null?'':manual?'Superfície manual':salvo?'Último cálculo salvo':'Superfície crítica';
    const detalhes=r||recuperado;
    const massa=an?.ok?an:salvo&&an?recuperado?.critica:null;
    const busca=calculando?null:detalhes?.busca;
    if(salvo&&fs!==null&&!busca?.tentativas?.length) linhas.push(['Traçados da busca','Indisponíveis']);
    return {r:detalhes,an,massa,busca,salvo,fs,adm,linhas,situacao,origem,cond};
  }

  function preparaPerfil(ctx,s,comTitulo,comMateriais,recuperado){
    const dados=dadosDoPerfil(s,recuperado), g=GRAFICO_PERFIL, coluna=COLUNA_PERFIL;
    ctx.font='650 23px '+FONTE_PERFIL;
    const titulo=comTitulo?linhasDoPerfil(ctx,'Seção geotécnica · '+(s.nome||'Seção'),LARGURA_PERFIL-32):[];
    const inicio=titulo.length?20+titulo.length*29:0, topo=inicio+28;
    let y=inicio+95;
    const campos=dados.linhas.map(([rotulo,valor])=>{
      ctx.font='14px '+FONTE_PERFIL;
      const espaco=coluna.fim-coluna.x-ctx.measureText(rotulo).width-18;
      ctx.font='600 14px '+FONTE_PERFIL;
      const linhas=linhasDoPerfil(ctx,valor,espaco);
      const linha={rotulo,linhas,y};
      y+=26+Math.max(0,linhas.length-1)*17;
      return linha;
    });
    const fundo=Math.max(topo+g.altura+27,y-11);
    const itens=[];
    if(dados.fs!==null&&dados.an?.sup) itens.push({tipo:'linha',cor:GM.corFS(dados.fs,dados.adm),nome:dados.origem==='Superfície manual'?'Ruptura manual':'Superfície de ruptura'});
    const tentativas=dados.busca?.tentativas?.length/7;
    if(tentativas) itens.push({tipo:'linha',cor:GM.corBuscaPerfil,nome:'Superfícies pesquisadas ('+fmt(tentativas,0)+')'});
    if(dados.fs!==null&&dados.an?.sup?.tipo==='circulo') itens.push({tipo:'centro',nome:'Centro de rotação'});
    if(dados.massa?.fatias?.some(f=>Number.isFinite(f.zEr))) itens.push({tipo:'empuxo',cor:GM.tema(true).empuxo,nome:'Linha de empuxo'});
    if(comMateriais){
      const vistos=new Set();
      s.camadas.forEach((c,i)=>{
        const m=s.materiais[c.mat]||{}, cor=m.cor||GM.CORES[i%GM.CORES.length], nome=m.nome||c.mat;
        const chave=nome+'\n'+cor;
        if(!vistos.has(chave)){ vistos.add(chave); itens.push({tipo:'material',cor,nome}); }
      });
    }
    ctx.font='13px '+FONTE_PERFIL;
    const legenda=[];
    let lx=16, ly=fundo+23;
    for(const item of itens){
      const linhas=linhasDoPerfil(ctx,item.nome,LARGURA_PERFIL-59);
      const largura=Math.max(0,...linhas.map(t=>ctx.measureText(t).width))+29;
      if(lx>16&&(linhas.length>1||lx+largura>LARGURA_PERFIL-16)){ lx=16; ly+=21; }
      legenda.push({...item,linhas,x:lx,y:ly});
      ly+=Math.max(0,linhas.length-1)*17;
      lx+=largura+16;
    }
    return {dados,titulo,inicio,topo,campos,fundo,legenda,altura:legenda.length?ly+17:fundo+14};
  }

  function desenhaPerfilRelatorio(ctx,s,q){
    const g=GRAFICO_PERFIL, coluna=COLUNA_PERFIL, d=q.dados;
    const tinta='#1b3241', cinza='#445967', filete='#c6d1d6';
    ctx.save();
    ctx.fillStyle='#fff'; ctx.fillRect(0,0,LARGURA_PERFIL,q.altura);
    ctx.textBaseline='alphabetic'; ctx.textAlign='left';
    ctx.fillStyle=tinta; ctx.font='650 23px '+FONTE_PERFIL;
    q.titulo.forEach((t,i)=>ctx.fillText(t,16,32+i*29));
    ctx.fillStyle=cinza; ctx.font='14px '+FONTE_PERFIL;
    ctx.fillText('Cota (m)',g.x,q.topo-8);
    // A seção usa uma única escala para os dois eixos, inclusive no documento impresso.
    const v=GM.enquadra(s,g.largura,g.altura,{critica:d.an},{e:55,d:16,c:24,b:28,incluirCentro:true});
    ctx.save(); ctx.translate(g.x,q.topo);
    ctx.beginPath(); ctx.rect(0,0,g.largura,g.altura); ctx.clip();
    GM.desenhaSecao(ctx,g.largura,g.altura,s,{critica:d.massa,busca:d.busca,sentido:d.r?.sentido||d.salvo?.sentido},v,
      {limpo:true,compacto:true,mapa:true,fatias:true,empuxo:true,condicao:d.cond,resultadoRotulo:d.an,
        rupturaSalva:!d.massa&&d.fs!==null&&d.salvo?.sup?d.salvo:null});
    ctx.restore();
    ctx.strokeStyle=filete; ctx.lineWidth=1; ctx.strokeRect(g.x+.5,q.topo+.5,g.largura-1,g.altura-1);
    ctx.fillStyle=cinza; ctx.textAlign='right'; ctx.font='14px '+FONTE_PERFIL;
    ctx.fillText('Distância (m) · H = V',g.x+g.largura,q.topo+g.altura+20);
    ctx.textAlign='left';
    ctx.beginPath(); ctx.moveTo(coluna.x-15,q.inicio+8); ctx.lineTo(coluna.x-15,q.fundo); ctx.stroke();
    ctx.fillStyle=tinta; ctx.font='600 16px '+FONTE_PERFIL;
    ctx.fillText('Fator de segurança (FS)',coluna.x,q.inicio+20);
    ctx.font=(d.fs===null?'600 21px ':'700 37px ')+FONTE_PERFIL; ctx.fillStyle=tinta;
    ctx.fillText(d.fs===null?d.situacao:fmt(d.fs,3),coluna.x,q.inicio+61);
    if(d.origem){
      ctx.fillStyle=cinza; ctx.font='13px '+FONTE_PERFIL; ctx.textAlign='right';
      ctx.fillText(d.origem,coluna.fim,q.inicio+59); ctx.textAlign='left';
    }
    for(const campo of q.campos){
      ctx.fillStyle=filete; ctx.fillRect(coluna.x,campo.y-18,coluna.fim-coluna.x,1);
      ctx.fillStyle=cinza; ctx.font='14px '+FONTE_PERFIL;
      ctx.fillText(campo.rotulo,coluna.x,campo.y);
      ctx.fillStyle=tinta; ctx.font='600 14px '+FONTE_PERFIL; ctx.textAlign='right';
      campo.linhas.forEach((t,i)=>ctx.fillText(t,coluna.fim,campo.y+17*i)); ctx.textAlign='left';
    }
    ctx.font='13px '+FONTE_PERFIL;
    for(const item of q.legenda){
      if(item.tipo==='linha'){ ctx.fillStyle=item.cor; ctx.fillRect(item.x,item.y-6,18,3); }
      else if(item.tipo==='centro'){
        const x=item.x+8, y=item.y-5;
        ctx.strokeStyle='#243e4f'; ctx.lineWidth=1.2; ctx.beginPath(); ctx.arc(x,y,3.3,0,2*Math.PI); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x-6,y); ctx.lineTo(x+6,y); ctx.moveTo(x,y-6); ctx.lineTo(x,y+6); ctx.stroke();
      }else if(item.tipo==='empuxo'){
        ctx.strokeStyle=item.cor; ctx.lineWidth=1.6; ctx.setLineDash([5,4]); ctx.beginPath(); ctx.moveTo(item.x,item.y-5);
        ctx.lineTo(item.x+18,item.y-5); ctx.stroke(); ctx.setLineDash([]);
      }else { ctx.fillStyle=item.cor; ctx.fillRect(item.x,item.y-10,15,10); ctx.strokeStyle='#586b75'; ctx.lineWidth=.7; ctx.strokeRect(item.x+.5,item.y-9.5,14,9); }
      ctx.fillStyle=tinta; item.linhas.forEach((t,i)=>ctx.fillText(t,item.x+23,item.y+i*17));
    }
    ctx.restore();
  }

  function figura(w,hh,escala,s=sec(),recuperado=null){
    const c=document.createElement('canvas'), ctx=c.getContext('2d');
    const q=preparaPerfil(ctx,s,true,true,recuperado);
    c.width=Math.round(w*escala);
    const zoom=c.width/LARGURA_PERFIL;
    c.height=Math.max(Math.round(hh*escala),Math.ceil(q.altura*zoom));
    ctx.scale(zoom,zoom); ctx.fillStyle='#fff'; ctx.fillRect(0,0,LARGURA_PERFIL,c.height/zoom);
    desenhaPerfilRelatorio(ctx,s,q);
    return c;
  }
  async function exportaPNG(s=sec()){
    if(!s)return false;
    if(!await aguardaCalculoDoPerfil(s)) return false;
    const vigente=exportacaoVigente(s);
    const nome='GEOMEC_'+nomeArq(s)+'.png';
    let canvas;
    try{
      const recuperado=await recuperaBuscaDoPerfil(s);
      if(!vigente()) return false;
      canvas=figura(LARGURA_PERFIL,0,3200/LARGURA_PERFIL,s,recuperado);
      const blob=await new Promise((ok,no)=>canvas.toBlob(b=>b?ok(b):no(Error('O navegador não gerou a imagem.')),'image/png'));
      if(!vigente())return false;
      return await download(blob,nome);
    }catch(e){if(vigente()) aviso(e.cancelado?'A busca foi interrompida. Exporte novamente a seção.':'Não foi possível exportar o perfil: '+(e.message||e));return false;}
    finally{if(canvas)canvas.width=canvas.height=1;}
  }
  function propertiesHTML(L){
    if(L.gtype!=='line'||!L._geomecSecao&&!temGEOMEC(L))return '';
    const ids=new Set((L.features||[]).map(f=>String(f.props?.GEOMEC||L._geomecSecao||'')));
    const list=secoesExistentes().filter(s=>ids.has(String(s.id)));
    if(!list.length)return '';
    return ppCardHTML('Perfil geotécnico',list.map(s=>'<div class="gmg-prop-perfil"><b>'+h(s.nome)+'</b>'+
      '<button type="button" class="mini" data-gmg-png="'+h(s.id)+'">Baixar perfil (PNG)</button></div>').join(''));
  }
  const COLUNAS=[['nº',f=>f.i+1,0],['x (m)',f=>f.xm,2],['largura (m)',f=>f.b,2],['altura (m)',f=>(f.zgl+f.zgr-f.zbl-f.zbr)/2,2],['α (°)',f=>f.alfa,1],['W (kN/m)',f=>f.W,1],['u (kPa)',f=>f.u,1],
    ['N (kN/m)',f=>f.N,1],['S (kN/m)',f=>f.S,1],['σ′n (kPa)',f=>f.sn,1],['τ res. (kPa)',f=>f.tauR,1],['τ mob. (kPa)',f=>f.tauM,1],['c′ (kPa)',f=>f.c,1],['φ′ (°)',f=>f.phi,1],['E dir. (kN/m)',f=>f.Er,1],['X dir. (kN/m)',f=>f.Xr,1]];
  function exportaCSV(){
    const s=sec(), an=analiseAtual(); if(!s) return;
    if(!an||!an.ok){ aviso('Calcule a seção antes de exportar as fatias.'); return; }
    const n=(v,d)=>Number.isFinite(v)?v.toFixed(d).replace('.',','):'';
    const linhas=[['Seção',s.nome].join(';'),['Método',GM.METODOS[an.metodo]].join(';'),['FS',n(an.FS,4)].join(';'),'',COLUNAS.map(c=>c[0]).concat('material').join(';')];
    an.fatias.forEach((f,i)=>linhas.push(COLUNAS.map(c=>n(c[1](Object.assign({i},f)),c[2])).concat(f.nome||'').join(';')));
    download(new Blob(['﻿'+linhas.join('\r\n')],{type:'text/csv;charset=utf-8'}),'GEOMEC_'+nomeArq(s)+'_fatias.csv');
  }
  /* Relatório A4: página 1 com a seção, os fatores de segurança, os materiais e as condições;
     página 2 com os gráficos; depois a tabela das fatias. Tudo desenhado a 300 dpi. */
  function paginasRelatorio(recuperado=null){
    const s=sec(), r=res()||recuperado, an0=modo==='manual'?manualRes:r?.critica;
    if(!s||!an0?.ok||$('gmGeomecWorkspace')?.dataset.estado==='calc') return null;
    const an=an0, analiseComCurvas=an.curvas?an:comCurvas(s,an), E=estudos.get(s.id)||{};
    const W=1240, H=1754, K=2, F='Signika, system-ui, sans-serif', adm=GM.admEfetivo(s), cor=GM.corFS(an.FS,adm), paginas=[];
    let projeto=''; try{ projeto=typeof projectNameDisplay==='function'?projectNameDisplay(S.currentProjectName||''):String(S.currentProjectName||''); }catch(e){}
    const hoje=new Date().toLocaleDateString('pt-BR');
    const nova=titulo=>{
      const c=document.createElement('canvas'); c.width=W*K; c.height=H*K;
      const ctx=c.getContext('2d'); ctx.setTransform(K,0,0,K,0,0);
      ctx.fillStyle='#fff'; ctx.fillRect(0,0,W,H);
      ctx.fillStyle='#10263a'; ctx.font='700 28px '+F; ctx.fillText(titulo,40,40,W-80);
      ctx.fillStyle='#445967'; ctx.font='15px '+F; ctx.fillText(['GeoMine · GEOMEC',projeto,hoje].filter(Boolean).join(' · '),40,66,W-80);
      ctx.fillStyle='#c6d1d6'; ctx.fillRect(40,82,W-80,1);
      paginas.push(c);
      ctx.fillStyle='#5d6f80'; ctx.font='12px '+F; ctx.fillText('Equilíbrio-limite pelo método das fatias, formulação geral (GLE). Parâmetros informados pelo usuário: conferir com ensaios e com o critério de projeto.',40,H-22);
      const pg='página '+paginas.length; ctx.fillText(pg,W-40-ctx.measureText(pg).width,H-22);
      return ctx;
    };
    const tabela=(ctx,x,y0,titulo,linhas,larg)=>{
      ctx.fillStyle='#10263a'; ctx.font='700 16px '+F; ctx.fillText(titulo,x,y0); ctx.font='14px '+F; let yy=y0+8;
      for(const l of linhas){
        yy+=21; ctx.fillStyle='#1c2733'; ctx.fillText(l[0],x,yy);
        let t=String(l[1]); const max=larg-ctx.measureText(l[0]).width-16; while(t.length>4&&ctx.measureText(t).width>max) t=t.slice(0,-2)+'…';
        ctx.fillStyle=l[2]||'#1c2733'; ctx.fillText(t,x+larg-ctx.measureText(t).width,yy);
        ctx.strokeStyle='#e1e8ee'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(x,yy+5.5); ctx.lineTo(x+larg,yy+5.5); ctx.stroke();
      }
      return yy;
    };
    const poeGrafico=(ctx,cfg,x,y,w,hh)=>{ const g=document.createElement('canvas'); g.width=w*K; g.height=hh*K; const gc=g.getContext('2d'); gc.setTransform(K,0,0,K,0,0); cfg.limpo=true; GM.grafico(gc,w,hh,cfg,true); ctx.drawImage(g,x,y,w,hh); ctx.strokeStyle='#c5d0da'; ctx.lineWidth=1; ctx.strokeRect(x+.5,y+.5,w,hh); };
    /* página 1 */
    let ctx=nova('Análise de estabilidade — '+s.nome);
    const quadro=preparaPerfil(ctx,s,false,false,recuperado), zoom=1160/LARGURA_PERFIL;
    ctx.save(); ctx.translate(40,100); ctx.scale(zoom,zoom);
    desenhaPerfilRelatorio(ctx,s,quadro); ctx.restore();
    let y=100+Math.ceil(quadro.altura*zoom)+24;
    const ord=['mp','spencer','bishop','janbuC','janbu','ordinario'].filter(m=>an.F[m]>0), su=an.sup;
    const fimMetodos=tabela(ctx,40,y,'Fator de segurança por método',ord.map(m=>[GM.METODOS[m]+(m==='mp'||m==='spencer'?'  (λ '+fmt(an.lam[m],3)+')':''),fmt(an.F[m],3),m===an.metodo?cor:null]),540);
    const geometria=su.tipo==='circulo'?[['Centro (x, z)',fmt(su.xc,2)+' m, '+fmt(su.zc,2)+' m'],['Raio',fmt(su.r,2)+' m']]:[['Vértices',String(su.pts.length)]];
    geometria.push(['Área deslizante',fmt(an.area,1)+' m²'],['Peso por metro',fmt(an.peso,0)+' kN/m'],['Fatias',String(an.fatias.length)]);
    const fimGeometria=tabela(ctx,630,y,'Geometria da ruptura',geometria,570);
    y=Math.max(fimMetodos,fimGeometria)+36;
    // As cores da tabela identificam as camadas do perfil. Textos extensos continuam na página seguinte.
    function tabelaDoProjeto(titulo,linhas,largRotulo){
      const paginaSeguinte=()=>{ ctx=nova('Análise de estabilidade — '+s.nome); y=112; };
      const cabecalho=()=>{ ctx.fillStyle='#10263a'; ctx.font='700 16px '+F; ctx.fillText(titulo,40,y); y+=29; };
      if(y>H-130) paginaSeguinte();
      cabecalho();
      for(const [rotulo,valor,corCamada] of linhas){
        const x=corCamada?63:40;
        ctx.font='14px '+F;
        const nomes=linhasDoPerfil(ctx,rotulo,largRotulo-(x-40)), valores=linhasDoPerfil(ctx,valor,1140-largRotulo);
        const n=Math.max(1,nomes.length,valores.length);
        for(let i=0;i<n;i++){
          if(y>H-66){ paginaSeguinte(); cabecalho(); }
          ctx.font='14px '+F;
          if(!i&&corCamada){ ctx.fillStyle=corCamada; ctx.fillRect(40,y-10,15,10); ctx.strokeStyle='#586b75'; ctx.lineWidth=.7; ctx.strokeRect(40.5,y-9.5,14,9); }
          ctx.fillStyle='#1c2733';
          if(nomes[i]) ctx.fillText(nomes[i],x,y);
          if(valores[i]){ ctx.textAlign='right'; ctx.fillText(valores[i],W-40,y); ctx.textAlign='left'; }
          y+=17;
        }
        ctx.fillStyle='#e1e8ee'; ctx.fillRect(40,y-11,1160,1); y+=5;
      }
      y+=16;
    }
    tabelaDoProjeto('Materiais, de cima para baixo',s.camadas.map((cm,i)=>{
      const m=s.materiais[cm.mat];
      return [m.nome+'  ['+GM.MODELOS[m.modelo||'mc']+']',GM.resumoMaterial(m),m.cor||GM.CORES[i%GM.CORES.length]];
    }),538);
    const busca=modo!=='manual'&&r&&r.ok;
    const cond=[['Origem',s.origem==='mapa'?'cortada no mapa'+(s.passo?', passo de '+fmt(s.passo,2)+' m':'')+' — '+s.camadas.map(c=>c.fonte&&c.fonte.nome).filter(Boolean).join(' / '):s.parametros?'talude paramétrico':'definida na seção'],
      ['Água',descreveAgua(s,busca?r:null)],['Sismo pseudo-estático','kh '+fmt(num(s.sismo.kh,0),3)+' · kv '+fmt(num(s.sismo.kv,0),3)],
      ['Sobrecargas',(s.cargas||[]).length?s.cargas.map(q=>fmt(num(q.q,0),0)+' kPa de '+fmt(num(q.x1,0),1)+' a '+fmt(num(q.x2,0),1)+' m').join('; '):'nenhuma'],
      ['Trinca de tração',num(s.trinca.prof,0)>0?fmt(num(s.trinca.prof,0),2)+' m, '+fmt(num(s.trinca.agua,0),0)+'% de água':'não considerada'],
      ['Busca',busca?fmt(r.busca.validas,0)+' círculos válidos por entrada e saída'+(r.naoCircular?' + otimização não circular ('+fmt(r.circular.FS,3)+' → '+fmt(r.naoCircular.FS,3)+')':''):'superfície definida à mão']];
    if(busca&&r.busca.porte.length) cond.push(['FS por porte da ruptura',r.busca.porte.map(p=>({local:'local',intermediaria:'intermediária',global:'global'}[p.classe])+' '+fmt(p.FS,3)).join(' · ')]);
    if(an.residuo) cond.push(['Equilíbrio das fatias','resíduo máximo: vertical '+Number(an.residuo.v).toExponential(1)+' · horizontal '+Number(an.residuo.h).toExponential(1)+' kN/m']);
    if(an.avisos&&an.avisos.length) cond.push(['Avisos',an.avisos.join('; ')]);
    tabelaDoProjeto('Condições da análise',cond,260);
    /* gráficos, dois por linha: os dois primeiros aproveitam o que sobrar da página 1 */
    let G=[analiseComCurvas?.curvas?GM.grafGLE(analiseComCurvas):null,GM.grafTensoes(an),an.metodo==='ordinario'?null:GM.grafForcas(an),busca?GM.grafPorte(r,adm):null,E.sens?GM.grafSensibilidade(E.sens,true):null,E.mc?GM.grafHistograma(E.mc,adm):null,E.sismo&&E.sismo.curva?GM.grafSismo(E.sismo):null,E.retro?GM.grafRetro(E.retro):null].filter(Boolean);
    if(G.length&&H-60-y>=300){ const gh=Math.min(430,H-60-y); G.slice(0,2).forEach((cfg,i)=>poeGrafico(ctx,cfg,40+i*590,y,570,gh)); G=G.slice(2); }
    if(G.length){
      ctx=nova('Gráficos — '+s.nome);
      const linhasG=Math.ceil(G.length/2), gh=Math.min(520,Math.floor((H-104-60-(linhasG-1)*16)/linhasG));
      G.forEach((cfg,i)=>poeGrafico(ctx,cfg,40+(i%2)*590,104+Math.floor(i/2)*(gh+16),570,gh));
    }
    /* tabela das fatias */
    const porPagina=84, larg=[40,62,70,70,56,78,66,78,78,74,78,78,62,56,84,84];
    for(let p=0;p*porPagina<an.fatias.length;p++){
      ctx=nova('Fatias — '+s.nome+(an.fatias.length>porPagina?' ('+(p+1)+')':''));
      let x=40; const y0=118;
      ctx.font='700 12px '+F; ctx.fillStyle='#10263a';
      COLUNAS.forEach((c,k)=>{ ctx.fillText(c[0],x+larg[k]-ctx.measureText(c[0]).width-6,y0); x+=larg[k]; }); ctx.fillText('material',x+4,y0);
      ctx.strokeStyle='#10263a'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(40,y0+7.5); ctx.lineTo(W-40,y0+7.5); ctx.stroke();
      ctx.font='12px '+F;
      an.fatias.slice(p*porPagina,(p+1)*porPagina).forEach((f,j)=>{
        const i=p*porPagina+j, yy=y0+24+j*18; x=40;
        if(j%2){ ctx.fillStyle='#f3f6f9'; ctx.fillRect(40,yy-13,W-80,18); }
        ctx.fillStyle='#1c2733';
        COLUNAS.forEach((c,k)=>{ const v=c[1](Object.assign({i},f)), t=Number.isFinite(v)?fmt(v,c[2]):'—'; ctx.fillText(t,x+larg[k]-ctx.measureText(t).width-6,yy); x+=larg[k]; });
        let t=String(f.nome||''); while(t.length>3&&ctx.measureText(t).width>W-44-x) t=t.slice(0,-2)+'…'; ctx.fillText(t,x+4,yy);
      });
    }
    return {paginas, W:W*K, H:H*K};
  }
  /* Texto da condição de água para o relatório. */
  function descreveAgua(s,r){
    const c=(r&&r.condicao)||GM.condicaoEfetiva(s), L=GM.temLinhaAgua(s)?s.agua.linha.length:0;
    let t=GM.CONDICOES[c]+': '+(c==='seco'?'sem poropressão':c==='saturado'?'NA na superfície do terreno':c==='critico'?'NA desenhado ('+L+' pontos) elevado '+fmt(GM.deltaCritico(s),2)+' m, sem passar do terreno':L?'linha freática de '+L+' pontos':'sem linha freática')+(c!=='seco'&&c!=='saturado'&&GM.temRu(s)?' + ru dos materiais':'')+' (γw 9,81 kN/m³)';
    if(r&&r.condicoes) t+='. Pior caso entre: '+r.condicoes.map(x=>x.nome+' '+(x.ok?fmt(x.FS,3):'sem solução')+' (mín. '+fmt(x.adm,2)+')').join(' · ');
    return t;
  }
  async function exportaRelatorio(){
    const s=sec(); if(!s||!await aguardaCalculoDoPerfil(s)||sec()!==s) return false;
    const vigente=exportacaoVigente(s);
    let R;
    try{
      const recuperado=await recuperaBuscaDoPerfil(s);
      if(!vigente()||sec()!==s) return false;
      R=paginasRelatorio(recuperado);
    }catch(e){ console.error('GEOMEC',e); aviso('Não foi possível montar o relatório: '+(e&&e.message||e)); return Promise.resolve(false); }
    if(!R){ aviso('Calcule a seção antes de emitir o relatório.'); return Promise.resolve(false); }
    estado('montando o relatório…','calc');
    return Promise.all(R.paginas.map(c=>new Promise(ok=>c.toBlob(b=>{ if(!b){ ok(null); return; } b.arrayBuffer().then(a=>ok(new Uint8Array(a)),()=>ok(null)); },'image/jpeg',.9)))).then(jpgs=>{
      if($('gmgEstado')?.textContent==='montando o relatório…') estado('','');
      if(!vigente()||sec()!==s) return false;
      if(jpgs.some(j=>!j)) throw new Error('o navegador não gerou as páginas');
      return download(buildPDFmulti(jpgs.map(jpeg=>({PW:210, PH:297, jpeg, pxW:R.W, pxH:R.H}))),'Relatorio_GEOMEC_'+nomeArq(s)+'.pdf');
    }).catch(e=>{ estado('',''); console.error('GEOMEC',e); aviso('Não foi possível montar o relatório: '+(e&&e.message||e)); return false; });
  }

  /* ------------------------------ faixa GEOTECNIA ------------------------------ */
  function comando(k){
    if(k==='secao'){ iniciaTraco(); return; }
    if(k==='talude'){ novaTalude(); return; }
    open();
    const s=sec();
    if(!s||pendente){ if(k!=='estabilidade') aviso('Crie uma seção primeiro: trace no mapa ou use o talude paramétrico.'); return; }
    if(k==='estabilidade'){ aba='resumo'; calcula(); }
    else if(k==='agua'){ if(s.agua.modo!=='linha'){ s.agua.modo='linha'; linhaAguaPadrao(s); mudou(true); } saiDoModo(); modo='na'; const d=$('gmgDica'); d.hidden=false; d.textContent=DICA_NA;
      recolhido=false; $('gmGeomecWorkspace').classList.remove('sem-cards'); renderCards(); desenha();
      setTimeout(()=>{ try{ $('gmgSide').querySelector('[data-card="agua"]').scrollIntoView({block:'start', behavior:'smooth'}); }catch(e){} },60); }
    else if(k==='sismo'){ aba='sismo'; if(res()&&res().ok&&!GM.ocupado()) rodaEstudo('sismo'); else pintaAba(); }
    else if(k==='relatorio'){ if(res()?.ok||s.resumo?.sup||GM.calculoEmCurso(s)) exportaRelatorio(); else aviso('Assim que o cálculo terminar, peça o relatório de novo.'); }
  }

  /* ------------------------------ projeto ------------------------------ */
  function restore(d){
    naSessao++;naRasterUI.clear();
    rodada++; GM.cancela(); cancelaCalculoAgendado();
    GM.restaura(d); estudos.clear(); abertos.clear(); vista=null; vistaManual=false; sel=null; pendente=null; emEstudo=false; saiDoModo(); fimDesenho();
    camadasMudaram();
    if(montado){ estado('',''); if(!$('gmGeomecWorkspace').hidden) mostrou(); }
    /* As camadas já estão carregadas: sincronizar só as seções presentes, sem recriar
       as linhas que foram apagadas. */
    try{ if(secoesExistentes().some(q=>q.linha&&q.linha.length===2)) sincronizaMapa(); }catch(e){ console.warn('GEOMEC: camadas das seções',e); }
  }
  /* TRÊS CLIQUES NA CAMADA DA SEÇÃO (pedido de 29/11/2026, print IMG_0333: "quando eu der 3
     cliques sobre a camada da seção geomecânica, a seção deve abrir aqui na aba de geomecânica…
     se estiver na aba 2D, deve dar zoom na aba 2D"). A seção daquela camada vira a ativa do
     GEOMEC; com o GEOMEC na tela ela aparece já com o que foi estudado e devolve true (a árvore
     não dá zoom num mapa escondido); fora dele devolve false e a árvore dá o zoom de sempre. */
  function abreDaCamada(L){
    const s=secoesExistentes().find(q=>q.id===(L&&L._geomecSecao)); if(!s||pendente) return false;   /* seção nova em preparo: não troca */
    const naTela=montado&&!$('gmGeomecWorkspace').hidden;
    if(GM.ativa()!==s){ GM.ativar(s.id); if(naTela) trocaSecao(); sujoProjeto(); }
    return naTela;
  }
  const api={open, mostrou, comando, propertiesHTML, abreDaCamada, mapClick, fimDesenho, snapshot:()=>GM.snapshot(), restore, reset:()=>restore(null), hasContent:()=>secoesExistentes().length>0, layersChanged:camadasMudaram,
    visivel:()=>montado&&!$('gmGeomecWorkspace').hidden,
    __teste:{GM, sec, res, perfilRasterNA, rasterNAValido, calcula, exportaRelatorio, paginasRelatorio, exportaCSV, figura, sincronizaMapa, preparaNova, estudos,
      estado:()=>({aba, modo, sel, vista, vistaManual, pendente:pendente?{topo:pendente.topo, proj:pendente.proj, na:pendente.na, tipo:pendente.tipo, tipoTopo:pendente.tipoTopo, tipoProj:pendente.tipoProj, tipoCont:pendente.tipoCont, distContato:pendente.distContato||'', contatos:[...pendente.contatos], ocupado:pendente.ocupado, fontes:pendente.fontes.map(f=>({id:f.id, nome:f.nome, tipo:f.tipo, cruza:f.cruza, cobre:f.cobre, projeto:f.projeto}))}:null, ocupado:GM.ocupado(), emEstudo, rodada})}};
  root.GeoMineGeomec=api;
  const liga=()=>{ try{ mount(); }catch(e){ console.warn('GEOMEC',e); } };
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',()=>setTimeout(liga,0)); else setTimeout(liga,0);
})(window);
