/* GeoMine — Publicar apresentação (faixa GIS › Publicar).
   Pedido de 02/12/2026, com a apresentação "LOMP Ibiúna" de referência: "quero que você faça um
   publisher nesse estilo aqui… dentro dessa apresentação tem um momento que existe uma cava 3D com
   os cards de volume e outros dados relevantes. Eu quero que o nosso siga o mesmo padrão, de cor e
   de estilo. O nosso novo vai ser um novo ícone ali de publisher na aba GIS, para não estragar o
   que já foi feito."
   É um SEGUNDO comando: o Publicar HTML (publisher.js) continua igual. Este gera outra página
   (apresentacao.html + apresentacao-app.js): capa, modelo 3D com uma etapa por obra e os cards
   dela, e quadro de quantidades. A leitura das camadas do projeto, as bibliotecas do 3D e a
   entrega (guia nova, gravar o HTML) são as do Publicar HTML, emprestadas por __interno. */
(function(root){
'use strict';
if(root.GeoMinePublicaApresentacao) return;
const P=root.GeoMinePublisherPack, A=root.GeoMinePublisherAp, I=root.GeoMinePublisher&&root.GeoMinePublisher.__interno;
if(!P||!A||!I) return;
/* Peças da página, incorporadas na montagem (tools/build.py, embed_files). */
const ESQUELETO=__GMAP_FILE_ESQUELETO__, FONTES=__GMAP_FILE_FONTES__, CARDS=__GMAP_FILE_CARDS__, PAGINA=__GMAP_FILE_PAGINA__;
/* three.js, OrbitControls, linhas 3D e as contas do visualizador: as mesmas do Publicar HTML */
const BIBLIOTECAS=I.PECAS.slice(1,5);
const PROGRAMA=ESQUELETO.length+FONTES.length+CARDS.length+PAGINA.length+BIBLIOTECAS.reduce((n,p)=>n+p[1].length,0);
const CHAVE='geomine.apresentacao.v1';
const $=id=>document.getElementById(id), h=I.h, fmt=I.fmt, cede=I.cede;
let ocupado=false;

function lembrado(){ try{ return JSON.parse(localStorage.getItem(CHAVE)||'{}')||{}; }catch(_){ return {}; } }
function lembra(o){ try{ localStorage.setItem(CHAVE,JSON.stringify(Object.assign(lembrado(),o))); }catch(_){} }
/* A capa (título, destaque, cliente, descrição) e a densidade são de cada projeto: quem publica de
   novo depois de ajustar o desenho não redigita. Ficam os 12 projetos mais recentes. */
const chaveDoProjeto=()=>String((typeof S!=='undefined'&&S.projectId)||I.nomeDoProjeto());
function capaLembrada(){ const p=lembrado().projetos; return (p&&p[chaveDoProjeto()])||{}; }
function lembraCapa(c){
  const L=lembrado(), p=Object.assign({},L.projetos); p[chaveDoProjeto()]=Object.assign({em:Date.now()},c);
  const fica=Object.keys(p).sort((a,b)=>(p[b].em||0)-(p[a].em||0)).slice(0,12), q={}; fica.forEach(k=>{ q[k]=p[k]; });
  lembra({projetos:q});
}

/* ---------- janela ---------- */
function monta(){
  let m=$('gapModal'); if(m) return m;
  m=document.createElement('div'); m.id='gapModal'; m.className='modal-bg';
  m.innerHTML=`<div class="modal gpub gap" role="dialog" aria-label="Publicar apresentação">
    <div class="modal-h"><b>Publicar apresentação</b><span class="tag">HTML</span><div style="flex:1"></div><button class="tbtn" id="gapX" aria-label="Fechar">✕</button></div>
    <div class="modal-b">
      <div class="gm-work-card gpub-card"><div class="gm-card-heading"><span class="gm-card-step" aria-hidden="true">1</span><b>Capa</b></div>
        <div class="gpub-g2"><div class="larga"><label class="field" for="gapTitulo">Título</label><input type="text" id="gapTitulo" maxlength="80"></div>
        <div class="larga"><label class="field" for="gapDestaque">Linha de destaque, em laranja</label><input type="text" id="gapDestaque" maxlength="80" placeholder="opcional — ex.: Depósito controlado de estéril"></div>
        <div><label class="field" for="gapCliente">Cliente ou obra</label><input type="text" id="gapCliente" maxlength="120" placeholder="opcional"></div>
        <div><label class="field" for="gapAssina">Assinatura</label><input type="text" id="gapAssina" maxlength="60" placeholder="opcional — sua empresa"></div>
        <div class="larga"><label class="field" for="gapDescricao">Texto da capa</label><textarea id="gapDescricao" maxlength="420" rows="2" placeholder="opcional — uma ou duas frases sobre o que está sendo apresentado"></textarea></div></div></div>
      <div class="gm-work-card gpub-card"><div class="gm-card-heading"><span class="gm-card-step" aria-hidden="true">2</span><b>Superfícies</b><span class="gpub-lado" id="gapSupN"></span></div><div class="gpub-lista" id="gapSup"></div>
        <p class="gpub-nota" id="gapEtapas"></p></div>
      <div class="gm-work-card gpub-card"><div class="gm-card-heading"><span class="gm-card-step" aria-hidden="true">3</span><b>Quantidades</b></div>
        <label class="field" for="gapDens">Densidade do material (t/m³)</label><input type="text" id="gapDens" inputmode="decimal" maxlength="8" placeholder="opcional — ex.: 1,8">
        <p class="gpub-nota">Volume, área, cotas e altura de cada obra saem nos cards e no quadro, medidos contra o MDT de origem. Com a densidade, sai também a massa.</p></div>
      <div class="gm-work-card gpub-card"><div class="gm-card-heading"><span class="gm-card-step" aria-hidden="true">4</span><b>Ortofoto</b></div><select id="gapOrto" aria-label="Ortofoto drapeada sobre o terreno"></select>
        <p class="gpub-nota">Vai drapeada sobre o terreno; a obra sai sempre nas cores por cota. Na página o cliente pode desligá-la.</p></div>
      <div class="gm-work-card gpub-card"><div class="gm-card-heading"><span class="gm-card-step" aria-hidden="true">5</span><b>Linhas e pontos</b><span class="gpub-lado"><button type="button" data-todas="1">todas</button> · <button type="button" data-todas="0">nenhuma</button></span></div><div class="gpub-lista" id="gapVet"></div></div>
      <div class="gm-work-card gpub-card"><div class="gm-card-heading"><span class="gm-card-step" aria-hidden="true">6</span><b>Qualidade e tamanho</b></div>
        <div class="gpub-g2"><div><label class="field" for="gapMalha">Malha do MDT</label><select id="gapMalha">${I.MALHAS.map(q=>`<option value="${q[0]}">${h(q[1])}</option>`).join('')}</select></div>
        <div><label class="field" for="gapLado">Imagem da ortofoto</label><select id="gapLado">${I.ORTOS.map(q=>`<option value="${q[0]}">${h(q[1])}</option>`).join('')}</select></div></div>
        <label class="gsat-marca gpub-cel"><input type="checkbox" id="gapCelular"><span>Para celular e WhatsApp: arquivo abaixo de 10 MB</span></label>
        <p class="gpub-nota" id="gapResumo"></p></div>
    </div>
    <div class="gpub-f"><span id="gapPeso"></span><button class="tbtn" id="gapCancela">Cancelar</button><button class="tbtn on" id="gapGera">Gerar</button></div>
  </div>`;
  document.body.appendChild(m);
  const fecha=()=>{ if(!ocupado) m.classList.remove('on'); };
  $('gapX').onclick=fecha; $('gapCancela').onclick=fecha;
  m.addEventListener('click',e=>{ if(e.target===m) fecha(); });
  m.addEventListener('change',resumo);
  m.querySelectorAll('[data-todas]').forEach(b=>b.onclick=()=>{ $('gapVet').querySelectorAll('input').forEach(c=>{ c.checked=b.dataset.todas==='1'; }); resumo(); });
  $('gapGera').onclick=()=>{ void geraEVe(); };
  return m;
}
function preenche(){
  const L=lembrado(), c=capaLembrada(), sups=I.superficies();
  $('gapTitulo').value=c.titulo||I.nomeDoProjeto(); $('gapDestaque').value=c.destaque||''; $('gapCliente').value=c.cliente||''; $('gapDescricao').value=c.descricao||'';
  $('gapAssina').value=L.assinatura!=null?L.assinatura:(I.lembrado().assinatura||'');
  $('gapDens').value=c.densidade>0?String(c.densidade).replace('.',','):'';
  $('gapCelular').checked=!!L.celular;
  $('gapMalha').value=I.MALHAS.some(q=>q[0]===L.malha)?L.malha:'normal'; $('gapLado').value=I.ORTOS.some(q=>q[0]===+L.lado)?String(L.lado):'4096';
  /* como no Publicar HTML: o MDT de origem de um recorte visível já vem marcado — é o terreno em
     volta da obra e a etapa "Terreno" da página */
  const origens=new Set(sups.filter(r=>r.visible!==false).map(I.origemDoRecorte).filter(Boolean).map(r=>r.id));
  $('gapSup').innerHTML=sups.length?sups.map(r=>`<label><input type="checkbox" data-sup="${h(r.id)}"${(r.visible!==false||origens.has(r.id))?' checked':''}><span title="${h(r.name)}">${h(r.name)}</span><small>${NOME_PAPEL[I.papelDe(r)]}</small></label>`).join('')
    :'<div class="gpub-vazio">Nenhum MDT no projeto. Importe ou gere uma superfície primeiro.</div>';
  const os=I.ortofotos();
  $('gapOrto').innerHTML=os.map(q=>`<option value="${h(q.id)}">${h(q.o.name||'Ortofoto')}</option>`).join('')+'<option value="">sem ortofoto</option>';
  const vs=I.vetores();
  $('gapVet').innerHTML=vs.length?vs.map(l=>`<label><input type="checkbox" data-vet="${h(l.id)}"${l.visible!==false?' checked':''}><span title="${h(l.name)}">${h(l.name)}</span><small>${l.features.length.toLocaleString('pt-BR')} ${l.gtype==='point'?'pt':l.gtype==='polygon'?'pol':'lin'}</small></label>`).join('')
    :'<div class="gpub-vazio">Nenhuma camada de linhas, polígonos ou pontos.</div>';
  resumo();
}
const NOME_PAPEL={terreno:'terreno',projeto:'obra',recorte:'obra recortada'};
const limite=()=>(I.MALHAS.find(m=>m[0]===($('gapMalha')||{}).value)||I.MALHAS[1])[2];
function densidade(){ const v=parseFloat(String(($('gapDens')||{}).value||'').replace(/\s/g,'').replace(',','.')); return v>0&&v<=20?v:0; }
function escolha(){
  const ids=sel=>[...$('gapModal').querySelectorAll(sel)].filter(c=>c.checked).map(c=>c.dataset.sup||c.dataset.vet);
  const sup=new Set(ids('[data-sup]')), vet=new Set(ids('[data-vet]'));
  return {titulo:$('gapTitulo').value.trim()||I.nomeDoProjeto(), destaque:$('gapDestaque').value.trim(), cliente:$('gapCliente').value.trim(), assinatura:$('gapAssina').value.trim(),
    descricao:$('gapDescricao').value.trim(), densidade:densidade(),
    superficies:I.superficies().filter(r=>sup.has(String(r.id))), vetores:I.vetores().filter(l=>vet.has(String(l.id))),
    orto:I.ortofotos().find(q=>q.id===$('gapOrto').value)||null, malha:$('gapMalha').value, limite:limite(), lado:+$('gapLado').value||4096, celular:!!($('gapCelular')||{}).checked};
}
/* resumo dos cards 2 e 6 e peso estimado no rodapé: muda a cada escolha, antes de gerar */
function resumo(){
  if(!$('gapModal')) return;
  const e=escolha(); let celulas=0; const linhas=[];
  for(const r of e.superficies){
    const n=I.nativoDe(r), passo=P.passoDaMalha(n.nc,n.nr,e.limite), nc=Math.ceil((n.nc-1)/passo)+1, nr=Math.ceil((n.nr-1)/passo)+1;
    celulas+=nc*nr;
    linhas.push(h(r.name)+': célula de '+fmt(n.cs*passo,2)+' m'+(passo>1?' (nativa: '+fmt(n.cs,2)+' m)':' (nativa)'));
  }
  let vertices=0; for(const l of e.vetores) for(const f of l.features) vertices+=I.contaVertices(f.geom);
  let px=0;
  if(e.orto){ const t=I.tamanhoDaOrto(e.orto), f=t?Math.min(1,e.lado/Math.max(t[0],t[1])):1; px=t?t[0]*t[1]*f*f:e.lado*e.lado*0.6; }
  $('gapSupN').textContent=e.superficies.length?e.superficies.length+' escolhida'+(e.superficies.length>1?'s':''):'';
  /* as etapas da vista 3D que a escolha dá, e o que falta para os cards de volume */
  const terrenos=e.superficies.filter(r=>I.papelDe(r)==='terreno'), obras=e.superficies.filter(r=>I.papelDe(r)!=='terreno'), notas=[];
  if(e.superficies.length){
    const nomes=(terrenos.length?['Terreno']:[]).concat(obras.map(r=>A.nomeDaObra(r.name)));
    notas.push('Etapas da vista 3D: <b>'+nomes.map(h).join(' · ')+'</b>.');
    if(!obras.length) notas.push('Sem obra escolhida (MDT recortado de uma cava ou DCE da aba Cava): a apresentação sai só com o terreno, sem cards de volume.');
    for(const r of obras){
      if(terrenoDe(r,terrenos)) continue;
      const nome='“'+h(A.nomeDaObra(r.name))+'”';
      if(!I.ehRecorte(r)) notas.push(nome+' sai sem volumes: marque também o MDT do terreno para a comparação.');
      else if(r.src.volumes&&+r.src.volumes.volume>0&&ladoDoRecorte(r)) notas.push(nome+': o MDT de origem não está mais no projeto — saem o volume e a área guardados quando foi recortado, sem a altura.');
      else notas.push(nome+' sai sem volumes: o MDT de origem do recorte não está mais no projeto.');
    }
  }
  $('gapEtapas').innerHTML=notas.join('<br>'); $('gapEtapas').hidden=!notas.length;
  $('gapResumo').innerHTML=linhas.length?linhas.join('<br>')+'<br>As medidas de inclinação do cliente são feitas sobre esta malha; os volumes dos cards, não: são medidos na grade do projeto.':'Escolha ao menos uma superfície.';
  const cel=e.celular; $('gapMalha').disabled=cel; $('gapLado').disabled=cel;
  if(cel&&linhas.length) $('gapResumo').innerHTML='A malha e a imagem são reduzidas até o arquivo caber em 10 MB, o limite de alguns celulares para abrir um arquivo recebido. Os volumes dos cards não mudam: são medidos na grade do projeto.';
  $('gapPeso').innerHTML=!e.superficies.length?'':cel?'arquivo de <b>até 10 MB</b>':'arquivo de cerca de <b>'+P.tamanho(P.estimativa({celulas,ortoPixels:px,vertices,programa:PROGRAMA}))+'</b>';
  $('gapGera').disabled=!e.superficies.length;
}

/* ---------- quantidades ---------- */
/* O terreno contra o qual a obra é medida: o MDT de origem do recorte (mesmo que não seja
   publicado) ou, para uma superfície de projeto avulsa, o primeiro terreno escolhido. */
const terrenoDe=(r,terrenos)=>I.ehRecorte(r)?I.origemDoRecorte(r):(terrenos[0]||null);
/* Pilha e DCE só somam o que fica acima do terreno; cava, o que fica abaixo — a conta da aba Cava */
function ladoDoRecorte(r){
  const k=r.src&&r.src.volumes&&r.src.volumes.kind; if(k==='pilha') return 'aterro'; if(k==='cava') return 'corte';
  const p=r._v3&&r._v3.papel; return p==='dce'?'aterro':p==='cava'?'corte':null;
}
/* MDT recortado: medido na grade que o projeto guarda (0,20 m), célula a célula contra o MDT de
   origem — o mesmo número que a aba Cava mostra em "Recorte × MDT · 0,20 m". A malha reduzida
   que vai para a página só serve à figura e às medidas de inclinação. */
async function medeNaGrade(r,cota,lado,avisa){
  const d=r.d; if(!d||d.tin||!d.z||!(d.nc>1&&d.nr>1)||!(d.cs>0)||d.z.length<d.nc*d.nr) return null;
  const csy=d.csy>0?d.csy:d.cs, g={nc:d.nc,nr:d.nr,dx:d.cs,dy:csy,x0:d.xll+d.cs/2,y0:d.yll+(d.nr-0.5)*csy,z:d.z};
  const acc=A.metricasInicio(), o={lado,tolerancia:0.05}, passo=Math.max(8,Math.floor(300000/d.nc));
  for(let l=0;l<d.nr;l+=passo){ A.metricasLinhas(acc,g,cota,o,l,Math.min(d.nr,l+passo)); avisa(Math.round(100*Math.min(d.nr,l+passo)/d.nr)); await cede(); }
  return A.metricasFim(acc,g,o);
}
async function quantidades(r,s,fonte,avisa,difere){
  const lado=I.ehRecorte(r)?ladoDoRecorte(r):null;
  if(fonte&&fonte.d&&typeof s.cotaDoTerreno==='function'){
    if(I.ehRecorte(r)){
      const m=await medeNaGrade(r,s.cotaDoTerreno,lado,avisa);
      if(m){
        /* o recorte guarda o volume que a aba Cava mostrou; se o de agora não bate, o MDT de origem mudou depois */
        const v=r.src.volumes&&+r.src.volumes.volume, agora=lado==='corte'?m.corte:lado==='aterro'?m.aterro:NaN;
        if(v>0&&agora===agora&&Math.abs(agora-v)>Math.max(1,0.005*v)) difere('O volume de “'+A.nomeDaObra(r.name)+'” medido agora ('+fmt(agora,0)+' m³) difere do que a aba Cava mostra ('+fmt(v,0)+' m³): o MDT de origem mudou depois do recorte. A apresentação saiu com o de agora; recorte de novo para os dois baterem.');
        return m;
      }
    }
    return A.metricas(s,s.cotaDoTerreno,0.05,lado);                 // superfície de projeto avulsa: na malha lida
  }
  /* recorte sem o MDT de origem no projeto: fica o que o recorte guardou ao ser gerado */
  const v=I.ehRecorte(r)&&r.src.volumes; if(!v||!(+v.volume>0)||!lado) return null;
  const t=A.terreno(s); if(!t) return null;
  return {pontos:+v.validCells||t.pontos, area:+v.area>0?+v.area:t.area, corte:lado==='corte'?+v.volume:0, aterro:lado==='aterro'?+v.volume:0, areaCorte:0, areaAterro:0,
    zmin:t.zmin, zmax:t.zmax, alturaMax:NaN, profundidadeMax:NaN, semTerreno:0, celula:+v.cellSize||t.celula, lado};
}
/* a camada de linhas de um desenho da aba Cava pertence à etapa do MDT recortado desse desenho */
function etapaDaCamada(L,e){
  const dono=L._cava2DesignId||L._cava2CutOf||L._cava2CutFillOf||L._cava2CutSnapshotOf; if(dono==null) return null;
  const r=e.superficies.find(q=>I.ehRecorte(q)&&String(q.src.designId)===String(dono));
  return r?String(r.id):null;
}

/* ---------- geração ---------- */
/* memo: quantidades por superfície, medidas uma vez — o arquivo para celular é gerado várias vezes
   (malha cada vez mais leve) e os números dos cards não podem mudar com a malha. */
async function gera(e,memo){
  if(!e.superficies.length) throw new Error('Escolha ao menos uma superfície.');
  memo=memo||new Map(); memo.avisos=memo.avisos||[];
  const avisa=t=>showLoad(t), lidas=[];
  for(const r of e.superficies){
    avisa('Lendo “'+r.name+'”…'); await cede();
    lidas.push(await I.leSuperficie(r,e.limite,p=>avisa('Lendo “'+r.name+'”… '+p+'%')));
  }
  const origem=[Math.floor(Math.min(...lidas.map(s=>s.x0))/1000)*1000, Math.floor(Math.min(...lidas.map(s=>s.y0-(s.nr-1)*s.dy))/1000)*1000];
  const terrenos=e.superficies.filter(r=>I.papelDe(r)==='terreno'), notas=[];
  for(let i=0;i<lidas.length;i++){
    const s=lidas[i], r=e.superficies[i]; if(s.papel==='terreno') continue;
    const fonte=terrenoDe(r,terrenos), nome=A.nomeDaObra(r.name);
    if(fonte&&fonte.d) s.cotaDoTerreno=(x,y)=>{ const v=sampleZbil(fonte.d,x,y); return Number.isFinite(v)?v:NaN; };
    if(I.ehRecorte(r)){ const lado=ladoDoRecorte(r); if(lado) s.lado=lado; }
    if(!memo.has(r.id)){ avisa('Medindo “'+nome+'”…'); await cede(); memo.set(r.id,await quantidades(r,s,fonte,p=>avisa('Medindo “'+nome+'”… '+p+'%'),t=>memo.avisos.push(t))); }
    const m=memo.get(r.id);
    if(m){ s.metricas=m; if(m.celula>0&&!notas.includes(m.celula)) notas.push(m.celula); }
  }
  avisa('Separando terreno e obra…'); await cede();
  const M=A.monta(P,lidas,origem,{densidade:e.densidade,tolerancia:0.05}), avisos=memo.avisos.concat(M.avisos);
  if(!M.superficies.length) throw new Error('Nenhuma das superfícies escolhidas tem cotas.');
  let orto=null;
  if(e.orto){
    avisa('Preparando a ortofoto…'); await cede();
    const o=await I.leOrtofoto(e.orto,e.lado,origem,lidas,e.qualidade);
    if(o.erro) avisos.push('Ortofoto fora da publicação: '+o.erro); else{ orto={nome:o.nome,img:o.img,uv:o.uv}; if(o.alfa) orto.alfa={w:o.alfa.w,h:o.alfa.h,bits:o.alfa.bits}; }
  }
  const vets=[];
  for(const L of e.vetores){
    avisa('Lendo “'+L.name+'”…'); await cede();
    const v=P.vetor({nome:L.name, tipo:L.gtype==='point'?'point':'line', visivel:true, partes:I.partesDaCamada(L)},origem);
    if(!v) continue;
    const dona=etapaDaCamada(L,e); if(dona&&M.etapas.some(q=>String(q.id)===dona)) v.etapa=dona;
    vets.push(v);
  }
  avisa('Montando a apresentação…'); await cede();
  const celulas=notas.sort((a,b)=>a-b).map(c=>fmt(c,2)+' m').join(' e ');
  const notaQuadro=(M.quadro?'Quantidades medidas célula a célula ('+celulas+') entre a superfície de projeto e o terreno original.':'')+(M.quadro&&e.densidade?' Massa calculada com '+fmt(e.densidade,2)+' t/m³.':'');
  const dados={v:P.VERSAO, titulo:e.titulo, subtitulo:e.cliente, data:new Date().toLocaleDateString('pt-BR'), crs:I.crsLegivel(), origem,
    superficies:M.superficies, ortofoto:orto, vetores:vets,
    ap:{v:A.VERSAO, marca:e.assinatura, destaque:e.destaque, descricao:e.descricao, etapas:M.etapas, quadro:M.quadro, capa:M.capa, notaQuadro, rodape:'Gerado no GeoMine.'}};
  const esqueleto=ESQUELETO.replace('<!--GMPUB:FONTES-->',()=>'<style>'+FONTES+'<'+'/style>');
  const html=P.html({esqueleto, titulo:e.titulo, dados, scripts:BIBLIOTECAS.map(p=>({nome:p[0],codigo:p[1]})).concat([{nome:'cards',codigo:CARDS},{nome:'apresentação',codigo:PAGINA}])});
  const blob=new Blob([html],{type:'text/html;charset=utf-8'});
  const nome=(e.titulo.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w.\- ]+/g,' ').trim().replace(/\s+/g,'_')||'publicacao').slice(0,70)+'_apresentacao.html';
  return {blob, html, nome, bytes:blob.size, avisos, dados,
    resumo:{superficies:M.superficies.map(s=>({nome:s.nome,nc:s.nc,nr:s.nr,celula:s.celula,nativa:s.nativa,papel:s.papel})), etapas:M.etapas.map(q=>q.nome), quadro:M.quadro, capa:M.capa,
      orto:orto?orto.nome:null, vetores:vets.map(v=>({nome:v.nome,partes:v.tam.length,vertices:v.vertices,etapa:v.etapa||null}))}};
}
/* Arquivo para celular e WhatsApp: os mesmos passos do Publicar HTML, do mais rico ao mais leve */
async function geraCabendo(e,teto){
  teto=teto>0?teto:I.TETO_CEL;
  let g=null, usado=null; const memo=new Map();
  for(const [lim,lado,q] of I.PASSOS_CEL){
    g=await gera(Object.assign({},e,{limite:lim, lado, qualidade:q}),memo); usado=[lim,lado];
    if(g.bytes<=teto) break;
    showLoad('Ficou com '+P.tamanho(g.bytes)+': reduzindo para caber em 10 MB…'); await cede();
  }
  const cel=g.resumo.superficies.map(s=>fmt(s.celula,2)+' m').join(' e ');
  g.ajuste='Ajustado para celular: malha com célula de '+cel+(g.resumo.orto?' · imagem de até '+usado[1].toLocaleString('pt-BR')+' px':'')+'.';
  if(g.bytes>teto) g.avisos.push('Mesmo no ajuste mais leve o arquivo ficou com '+P.tamanho(g.bytes)+', acima de 10 MB. Publique menos superfícies ou camadas de linhas.');
  return g;
}
async function geraEVe(){
  if(ocupado) return false;
  const e=escolha(); if(!e.superficies.length){ toast('Escolha ao menos uma superfície para publicar.'); return false; }
  ocupado=true; lembra({assinatura:e.assinatura, malha:e.malha, lado:e.lado, celular:e.celular});
  lembraCapa({titulo:e.titulo, destaque:e.destaque, cliente:e.cliente, descricao:e.descricao, densidade:e.densidade});
  try{
    return await I.entrega(e.celular?await geraCabendo(e):await gera(e));
  }catch(err){
    hideLoad();
    if(!err||err.name!=='AbortError') toast('Não foi possível gerar a apresentação: '+(err&&err.message||err));
    console.warn('publicar apresentação:',err); return false;
  }finally{ ocupado=false; }
}
function open(){
  if(typeof S==='undefined') return false;
  const m=monta(); preenche(); m.classList.add('on');
  if(!I.superficies().length) toast('Publicar apresentação precisa de ao menos um MDT no projeto.');
  return true;
}
root.GeoMinePublicaApresentacao={open, gera:()=>gera(escolha()), geraEVe,
  __teste:{geraCabendo:(teto)=>geraCabendo(escolha(),teto), escolha, resumo, programa:PROGRAMA}};
})(window);
