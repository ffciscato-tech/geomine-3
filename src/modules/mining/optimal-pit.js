/* GeoMine — MINERAÇÃO › Cava ótima. Tela, terreno, prévia na planta e no 3D, saída para o projeto e para a Cava
   Paramétrica, e os mesmos comandos por código (GeoMineOptimalPit e a função nativa mineracao.cava_otima).
   A conta fica em optimal-pit-core.js e roda num Worker, com andamento e cancelar.
   Preço, custos, recuperação, densidades e relação são sempre digitados: sem eles o cálculo não começa.
   Calcular não grava nada: o projeto só muda em "Adicionar ao projeto" e em "Usar na Cava Paramétrica". */
(function(root){
'use strict';
if(!root.document)return;
const K=root.GeoMineOptimalPitCore,SA=root.GeoMineSolidAttributes,$=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(v,d=0)=>v==null||!Number.isFinite(+v)?'—':(+v).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const casas=v=>Math.abs(v)>=100?0:Math.abs(v)>=10?1:Math.abs(v)>=1?2:Math.abs(v)>=.01?3:5,livre=v=>v==null||!Number.isFinite(+v)?'—':(+v).toLocaleString('pt-BR',{maximumFractionDigits:casas(+v)});
/* 1.500,75 e 1500,75 são o mesmo número; em dinheiro, 1.500 também é mil e quinhentos */
const numero=(t,dinheiro)=>{t=String(t??'').trim().replace(/\s/g,'');if(!t)return null;if(t.includes(','))t=t.replace(/\./g,'').replace(',','.');else if(dinheiro&&/^[1-9]\d{0,2}(\.\d{3})+$/.test(t))t=t.replace(/\./g,'');const v=Number(t);return Number.isFinite(v)?v:NaN;};
const movel=()=>root.matchMedia?.('(pointer:coarse)').matches,LIMITE=()=>movel()?3.5e6:9e6,GRUPOS=[[1,1],[2,1],[2,2],[3,2],[3,3],[4,3],[4,4],[5,5],[6,6],[8,8]];
const converte=(de,para)=>!de||!para||de===para?null:(x,y)=>reproj(de,para,x,y);
let res=null,tarefa=null,previa=null,ligado=false;

/* ------------------------------------------------------------------ campos -- */
const CAMPOS={modelo:'coModelo',teor:'coTeor',unidadeTeor:'coTeorUn',criterio:'coModo',preco:'coPreco',unidadePreco:'coPrecoUn',custoLavra:'coLavra',custoProcesso:'coProcesso',relacaoMaxima:'coRelacao',recuperacao:'coRec',corte:'coCorte',
  atributoDensidade:'coDensAttr',densidadeMinerio:'coDensMin',densidadeEsteril:'coDensEst',angulo:'coAngulo',cotaMinima:'coFundo',mdt:'coTopo',limite:'coLimite',fatorInicial:'coF0',fatorFinal:'coF1',passoFator:'coFp',agrupar:'coGrupo'};
const PADRAO={criterio:'valor',angulo:'33',fatorInicial:'0,3',fatorFinal:'1',passoFator:'0,1',agrupar:''};
const fontes=()=>SA.sources(null),terrenos=()=>(S.rasters||[]).filter(r=>r.d?.z&&r.d.nc>1&&r.d.nr>1),poligonos=()=>(S.layers||[]).filter(L=>L.gtype==='polygon'&&L.features?.length&&!L._geology);
const unidadeDoNome=n=>/g[\/_ ]?t(?![a-z])|ppm|gpt/i.test(n)&&!/kg/i.test(n)?'g/t':/kg[\/_ ]?t/i.test(n)?'kg/t':/ppb/i.test(n)?'ppb':/%|pct|perc/i.test(n)?'%':'';
const opcao=(v,t,s)=>'<option value="'+esc(v)+'"'+(String(v)===String(s)?' selected':'')+'>'+esc(t)+'</option>';
function preenche(id,lista,quer){const e=$(id),v=quer??e.value;e.innerHTML=lista.map(q=>opcao(q[0],q[1],v)).join('');if(!lista.some(q=>String(q[0])===String(v)))e.value=lista[0]?.[0]??'';}
/* coluna do CSV com poucos números inteiros vem como categoria; aqui ela também serve de teor */
const comoNumero=(a,n)=>{const v=i=>numero(a.value(i))??NaN;let ok=0;for(let i=0;i<n;i++){const t=a.value(i);if(t==='Sem valor')continue;if(!Number.isFinite(v(i)))return null;ok++;}return ok?{name:a.name,kind:'num',value:v}:null;};
const numericos=src=>{if(!src)return [];const l=SA.attributes(src),n=l.filter(a=>a.kind==='num');return src.solid?n.concat(l.filter(a=>a.kind==='cat').map(a=>comoNumero(a,Math.min(3000,src.solid._blocos.length))).filter(Boolean)):n;};
const fonteAtual=()=>fontes().find(s=>s.key===$('coModelo').value)||null;
function atualiza(trocou){
  const L=fontes(),ativo=root.GeoMineModeling?.state?.().activeBlock;
  preenche('coModelo',L.length?L.map(s=>[s.key,s.name]):[['','— nenhum modelo de blocos no projeto —']],$('coModelo').value||(ativo?'M:'+ativo:undefined));
  const src=fonteAtual(),nums=numericos(src),dens=nums.filter(a=>SA.isDensity(a.name)),teores=nums.filter(a=>!SA.isDensity(a.name)&&!/_(kv|ke|slope|ns|nh|dmin|davg|classe)$/.test(a.name)),antes=$('coTeor').value;
  preenche('coTeor',teores.length?teores.map(a=>[a.name,a.name]):[['','— sem atributo numérico —']],trocou&&!teores.some(a=>a.name===antes)?src?.model?.colorBy:undefined);
  if($('coTeor').value!==antes||trocou){const u=unidadeDoNome($('coTeor').value);if(u)$('coTeorUn').value=u;}
  preenche('coDensAttr',[['','Valor único digitado'],...nums.map(a=>[a.name,'Atributo '+a.name])],trocou||!$('coDensAttr').options.length?dens[0]?.name||'':undefined);
  preenche('coTopo',[['','— escolha o MDT —'],...terrenos().map(r=>[r.id,r.name]),['modelo','Sem MDT: topo do modelo']],$('coTopo').value||(terrenos().length===1?terrenos()[0].id:''));
  preenche('coLimite',[['','Sem limite'],...poligonos().map(l=>[l.id,l.name])]);mostra();
}
function mostra(){const r=$('coModo').value==='recuperacao';$('coEco').hidden=r;$('coRel').hidden=!r;$('coCorte').placeholder=r?'digite':'calculado do preço';$('coDensMinBox').hidden=!!$('coDensAttr').value;$('coF1').closest('div').hidden=r;}
class Falta extends Error{constructor(m,campo){super(m);this.campo=campo;}}
/* Lê a tela e confere tudo antes de calcular. Nada é presumido: campo vazio obrigatório vira aviso. */
function le(){
  const v=k=>$(CAMPOS[k]).value,falta=(k,m)=>{throw new Falta(m,CAMPOS[k]);},n=(k,nome,{min=0,igual=false,dinheiro=false,opcional=false,max=Infinity}={})=>{const x=numero(v(k),dinheiro);if(x==null){if(opcional)return null;falta(k,'Digite '+nome+'.');}if(!(igual?x>=min:x>min)||x>max)falta(k,'Confira '+nome+': “'+v(k)+'”.');return x;};
  const src=fonteAtual();if(!src)falta('modelo','Não há modelo de blocos com atributos. Crie e estime um na aba MODELAGEM ou importe o CSV em MINERAÇÃO › Blocos.');
  const attrs=numericos(src),teor=attrs.find(a=>a.name===v('teor'));if(!teor)falta('teor','Escolha o atributo do teor.');
  if(!v('unidadeTeor'))falta('unidadeTeor','Escolha a unidade do teor “'+teor.name+'”.');
  const modo=v('criterio')==='recuperacao'?'recuperacao':'valor',e={modo,teorUn:v('unidadeTeor')};
  if(modo==='valor'){e.preco=n('preco','o preço de venda',{dinheiro:true});if(!v('unidadePreco'))falta('unidadePreco','Escolha a unidade do preço.');e.precoUn=v('unidadePreco');e.lavra=n('custoLavra','o custo de lavra',{dinheiro:true,igual:true});e.processo=n('custoProcesso','o custo de processo',{dinheiro:true,igual:true});}
  else e.relacao=n('relacaoMaxima','a relação estéril/minério máxima',{igual:true});
  const rec=n('recuperacao','a recuperação no processo (0 a 100%)',{max:100,opcional:modo!=='valor'});e.recuperacao=rec==null?null:rec/100;
  e.corte=n('corte','o teor de corte',{igual:true,opcional:modo==='valor'});
  const dens=v('atributoDensidade')?attrs.find(a=>a.name===v('atributoDensidade')):null;e.densMin=dens?null:n('densidadeMinerio','a densidade do minério (t/m³)',{max:20});e.densEst=n('densidadeEsteril','a densidade do estéril (t/m³)',{max:20});
  const angulo=n('angulo','o ângulo de talude (entre 5° e 85°)',{min:5,igual:true,max:85}),fundo=numero(v('cotaMinima'));if(Number.isNaN(fundo))falta('cotaMinima','Confira a cota mínima do fundo.');
  const semMdt=v('mdt')==='modelo',mdt=semMdt?null:terrenos().find(r=>String(r.id)===v('mdt'));if(!semMdt&&!mdt)falta('mdt','Escolha o MDT do terreno, ou “topo do modelo” se não houver.');
  const lim=v('limite')?poligonos().find(l=>String(l.id)===v('limite')):null;
  const f0=n('fatorInicial','o fator inicial',{max:1e3}),fp=n('passoFator','o passo dos fatores',{max:1e3}),f1=modo==='valor'?n('fatorFinal','o fator final',{max:1e3}):1,fatores=[];
  if(f1<f0)falta('fatorFinal','O fator final precisa ser maior que o inicial.');for(let q=0;;q++){const f=+(f0+q*fp).toFixed(6);if(f>f1+1e-9)break;fatores.push(f);if(fatores.length>40)falta('passoFator','São mais de 40 cavas. Aumente o passo dos fatores.');}
  const grupo=v('agrupar')?v('agrupar').split(',').map(Number):null;
  return {src,teor,dens,e,angulo,fundo,mdt,semMdt,lim,fatores,grupo,crs:src.model?src.model.crs||S.workCRS:S.workCRS};
}

/* ------------------------------------------------------------------ modelo -- */
const densidade=(a,i)=>{const v=a.value(i);return v>0?(v>100?v/1000:v):0;};
/* Modelo da MODELAGEM direto; o CSV importado é levado à grade do bloco-pai: em cada um, a parte com teor acima do
   corte é minério e o resto é estéril (sub-blocos). */
function modelo(q){
  const m=q.src.model;
  if(m){const teor=m.vals[q.teor.name],n=m.nx*m.ny*m.nz;let dens=null;if(q.dens){dens=new Float32Array(n);for(let i=0;i<n;i++)dens[i]=densidade(q.dens,i);}
    return {ox:m.ox,oy:m.oy,oz:m.oz,dx:m.dx,dy:m.dy,dz:m.dz,nx:m.nx,ny:m.ny,nz:m.nz,teor,dens,mascara:m.mask||null};}
  const L=q.src.solid._blocos;if(q.src.solid.modeloBlocos?.amostrado)throw new Falta('O arquivo deste modelo é maior que o limite do 3D e só uma amostra dos blocos está no projeto; a cava sairia errada. Importe-o com um filtro (litologia, bancada ou área) ou em blocos maiores.','coModelo');
  const max=k=>{let v=0;for(const b of L)if(b[k]>v)v=b[k];return v;},dx=max('dx'),dy=max('dy'),dz=max('dz'),pai=L.find(b=>Math.abs(b.dx-dx)<1e-6*dx&&Math.abs(b.dy-dy)<1e-6*dy&&Math.abs(b.dz-dz)<1e-6*dz);
  if(!pai)throw new Falta('Não foi possível reconhecer o tamanho do bloco-pai deste modelo.','coModelo');
  const eixo=(k,d,tam)=>{let a=Infinity,b=-Infinity;for(const o of L){a=Math.min(a,o[k]-o[d]/2);b=Math.max(b,o[k]+o[d]/2);}const p=pai[k]-pai[d]/2,o=p-Math.ceil((p-a)/tam-1e-6)*tam;return [o,Math.max(1,Math.ceil((b-o)/tam-1e-6))];};
  const [ox,nx]=eixo('x','dx',dx),[oy,ny]=eixo('y','dy',dy),[oz,nz]=eixo('z','dz',dz),n=nx*ny*nz;if(n>1.2e7)throw new Falta('A grade deste modelo teria '+fmt(n)+' blocos, demais para o aparelho.','coModelo');
  const vo=new Float64Array(n),mo=new Float64Array(n),gm=new Float64Array(n),ve=new Float64Array(n),me=new Float64Array(n),corte=Math.fround(q.e.corte!=null?q.e.corte:K.corteEconomico(q.e)/Math.max(1,...q.fatores));
  L.forEach((b,i)=>{
    const g=q.teor.value(i),rho=q.dens?densidade(q.dens,i):0,ore=Math.fround(g)>=corte&&g>0,f=(v,d,o,t,m)=>{const a=(v-d/2-o)/t,z=(v+d/2-o)/t,l=[];for(let c=Math.max(0,Math.floor(a+1e-6));c<Math.min(m,Math.ceil(z-1e-6));c++)l.push([c,Math.min(z,c+1)-Math.max(a,c)]);return l;};
    for(const [k,w3] of f(b.z,b.dz,oz,dz,nz))for(const [j,w2] of f(b.y,b.dy,oy,dy,ny))for(const [c,w1] of f(b.x,b.dx,ox,dx,nx)){const p=c+(j+k*ny)*nx,w=w1*w2*w3;if(ore){vo[p]+=w;mo[p]+=w*rho;gm[p]+=w*g*(rho||1);}else{ve[p]+=w;me[p]+=w*rho;}}
  });
  const teor=new Float32Array(n).fill(NaN),parte=new Float32Array(n),dens=q.dens?new Float32Array(n):null,densE=q.dens?new Float32Array(n):null;
  for(let p=0;p<n;p++){if(vo[p]>0){parte[p]=Math.min(1,vo[p]);teor[p]=gm[p]/(mo[p]||vo[p]);if(dens)dens[p]=mo[p]/vo[p];}else if(dens&&ve[p]>0)dens[p]=me[p]/ve[p];if(densE&&ve[p]>0)densE[p]=me[p]/ve[p];}
  return {ox,oy,oz,dx,dy,dz,nx,ny,nz,teor,dens,densE,parte};
}

/* ------------------------------------------------- terreno e limite da área -- */
const respira=()=>new Promise(r=>setTimeout(r));
async function terreno(M,B,q,job){
  const topoModelo=M.oz+M.nz*M.dz,d=q.mdt?.d,para=d&&converte(q.crs,q.mdt.crs||d.crs||S.workCRS),cota=q.semMdt?()=>topoModelo:(x,y)=>{if(para)[x,y]=para(x,y);const z=sampleZbil(d,x,y);return Number.isFinite(z)&&Math.abs(z)<9000?z:NaN;};
  /* a cava pode abrir até o ponto mais alto do terreno em volta: procura esse topo antes de fechar a malha */
  let zt=M.oz+(B.k1+1)*M.dz,G=null;
  for(let volta=0;volta<8;volta++){
    G=K.malha(M,B,q.angulo,zt,1,1);if(G.colunas>6e6)throw new Falta('A cava ocuparia '+fmt(G.colunas)+' colunas de blocos. Use blocos maiores, um limite de área ou uma cota mínima do fundo.','coModelo');
    const p=Math.max(1,Math.floor(Math.sqrt(G.colunas/40000)));let m=-Infinity;for(let j=0;j<=G.ny;j+=p)for(let i=0;i<=G.nx;i+=p){const z=cota(G.ox+i*G.dx,G.oy+j*G.dy);if(z>m)m=z;}
    if(m===-Infinity)throw new Falta('O MDT escolhido não cobre o modelo de blocos.','coTopo');m+=p>1?M.dz:0;if(m<=zt+1e-6){if(volta===0)G=K.malha(M,B,q.angulo,zt=Math.max(m,M.oz+(B.k0+1)*M.dz),1,1);break;}zt=m;
  }
  const lista=q.grupo?[q.grupo]:GRUPOS,limite=LIMITE();let g=null;for(const [f,fz] of lista){g=K.malha(M,B,q.angulo,zt,f,fz);g.grupo=[f,fz];if(g.celulas<=limite)break;}
  if(g.celulas>limite*(q.grupo?1.6:1))throw new Falta('O cálculo teria '+fmt(g.celulas)+' blocos, demais para este aparelho. Escolha um agrupamento maior.','coGrupo');
  const mede=async g=>{
    const cx=g.nx*g.f,cy=g.ny*g.f,sub=cx*cy*4<=1.4e6?2:1,topo={sub,nx:cx*sub+1,ny:cy*sub+1};topo.z=new Float32Array(topo.nx*topo.ny);let t=Date.now(),alto=-Infinity;
    for(let j=0;j<topo.ny;j++){for(let i=0;i<topo.nx;i++){const z=cota(g.ox+i*M.dx/sub,g.oy+j*M.dy/sub);topo.z[i+j*topo.nx]=z;if(z>alto)alto=z;}if(Date.now()-t>40){andamento('Lendo o terreno',j/topo.ny);await respira();if(job.cancelado)throw {cancelado:true};t=Date.now();}}
    return {topo,alto};
  };
  let r=await mede(g);if(r.alto>g.oz+g.nz*g.dz+1e-6){const u=g.grupo;g=K.malha(M,B,q.angulo,r.alto,...u);g.grupo=u;r=await mede(g);}
  return {G:g,topo:r.topo};
}
function area(q,G){
  if(!q.lim)return null;const aneis=[],v=converte(q.lim.crs,q.crs);for(const f of q.lim.features)for(const a of f.multi&&Array.isArray(f.geom?.[0]?.[0])?f.geom:[f.geom])if(a?.length>2)aneis.push(a.map(p=>v?v(p[0],p[1]):p));
  const on=new Uint8Array(G.nx*G.ny);let n=0;
  for(let j=0;j<G.ny;j++){const y=G.oy+(j+.5)*G.dy,x=[];for(const P of aneis)for(let a=0,b=P.length-1;a<P.length;b=a++)if((P[a][1]>y)!==(P[b][1]>y))x.push((P[b][0]-P[a][0])*(y-P[a][1])/(P[b][1]-P[a][1])+P[a][0]);x.sort((a,b)=>a-b);
    for(let k=0;k+1<x.length;k+=2)for(let i=Math.max(0,Math.ceil((x[k]-G.ox)/G.dx-.5));i<G.nx&&G.ox+(i+.5)*G.dx<x[k+1];i++){on[i+j*G.nx]^=1;n++;}}
  if(!n)throw new Falta('O polígono “'+q.lim.name+'” não cobre nenhum bloco do modelo.','coLimite');return on;
}

/* ----------------------------------------------------------------- cálculo -- */
function andamento(texto,parte){const a=$('coAndamento');if(!a)return;a.hidden=false;$('coTexto').textContent=texto;const b=$('coBarra');if(parte==null)b.removeAttribute('value');else b.value=Math.max(0,Math.min(1,parte));}
const etapa=(p,n)=>p.etapa==='blocos'?['Somando as toneladas dos blocos',null]:p.etapa==='talude'?['Montando o talude',null]:Array.isArray(p.rotulo)?['Cava '+Math.min(p.feitas,n)+' de '+n+' · '+fmt(p.nos)+' blocos',(p.feitas-1)/n]:['Procurando a relação limite · tentativa '+p.feitas+' · '+fmt(p.nos)+' blocos',null];
function resolve(M,G,topo,e,o,job){
  const n=o.fatores.length;
  return new Promise((ok,erro)=>{
    job.para=()=>{job.worker?.terminate();job.worker=null;erro({cancelado:true});};
    const aqui=()=>{ // sem Worker: a mesma conta em fatias curtas, para a tela continuar respondendo
      const g=K.otimiza(M,G,topo,e,{...o,fatia:14});const passo=()=>{if(job.cancelado)return;try{const r=g.next();if(r.done)return ok(r.value);andamento(...etapa(r.value,n));setTimeout(passo);}catch(x){erro(x);}};passo();};
    let url='';
    try{
      url=URL.createObjectURL(new Blob(['const C='+K.fonte+';onmessage=q=>{const {M,G,topo,e,o}=q.data;try{const g=C.otimiza(M,G,topo,e,o);let r;while(!(r=g.next()).done)postMessage({p:r.value});postMessage({r:r.value});}catch(x){postMessage({x:String(x&&x.message||x)});}};'],{type:'text/javascript'}));
      const w=job.worker=new Worker(url);let vivo=false;
      w.onmessage=q=>{vivo=true;const d=q.data;if(d.p)return andamento(...etapa(d.p,n));w.terminate();job.worker=null;d.r?ok(d.r):erro(new Error(d.x));};
      w.onerror=x=>{x.preventDefault?.();w.terminate();job.worker=null;if(!vivo&&!job.cancelado)aqui();else erro(new Error('O cálculo parou: '+(x.message||'memória insuficiente')+'. Agrupe os blocos e tente de novo.'));};
      w.postMessage({M,G,topo,e,o});
    }catch(x){job.worker=null;aqui();}
    finally{if(url)setTimeout(()=>URL.revokeObjectURL(url),4000);}
  });
}
async function executa(){
  if(tarefa)throw new Error('Já há um cálculo em andamento.');
  const job=tarefa={cancelado:false},botao=$('coCalcular'),t0=Date.now();botao.disabled=true;
  try{
    const q=le(),projeto=S.projectId;$('coOut').innerHTML='';limpaPrevia();res=null;andamento('Lendo o modelo de blocos',null);await respira();
    const M=modelo(q),fMax=q.e.modo==='recuperacao'?1:Math.max(1,...q.fatores),B=K.enquadra(M,q.e,fMax,q.fundo);
    if(!B.blocos)throw new Falta('Nenhum bloco '+(q.e.corte!=null?'com '+q.teor.name+' ≥ '+livre(q.e.corte):'paga o processo com estes números (teor de corte calculado: '+livre(K.corteEconomico(q.e))+' '+q.e.teorUn+')')+(q.fundo!=null?' acima da cota '+fmt(q.fundo,1):'')+'.','coCorte');
    if(B.semDens)throw new Falta(fmt(B.semDens)+' blocos de minério estão sem valor em “'+q.dens.name+'”. Escolha “valor único” ou complete o atributo.','coDensAttr');
    const {G,topo}=await terreno(M,B,q,job),on=area(q,G);if(job.cancelado)throw {cancelado:true};
    const R=await resolve(M,G,topo,q.e,{angulo:q.angulo,fatores:q.fatores,livre:on,fatia:60},job);
    if(S.projectId!==projeto)throw {cancelado:true};
    res={q:{...q,src:{key:q.src.key,name:q.src.name},teor:{name:q.teor.name},dens:q.dens?{name:q.dens.name}:null,mdt:q.mdt,lim:q.lim?{id:q.lim.id,name:q.lim.name}:null},G,topo,R,projeto,cascas:[],grupos:[],sel:-1,segundos:(Date.now()-t0)/1000};
    R.cavas.forEach((c,i)=>{if(!c.blocos)return;const g=res.grupos.at(-1),a=g&&R.cavas[g.i];if(a&&a.blocos===c.blocos&&Math.abs(a.total-c.total)<1e-6*c.total){g.ate=c.fator;if(c.fator<=1)g.i=i;}else res.grupos.push({i,de:c.fator,ate:c.fator});});
    const otima=res.grupos.find(g=>g.de<=1&&g.ate>=1);res.sel=otima?otima.i:-1;desenha();return resumo();
  }catch(x){
    if(x?.cancelado){$('coOut').innerHTML='<div class="hint">Cálculo cancelado. Nada foi alterado.</div>';return {cancelado:true};}
    $('coOut').innerHTML='<div class="hint co-aviso" role="alert">'+esc(x.message||x)+'</div>';if(x.campo)$(x.campo)?.focus?.();else console.warn('Cava ótima',x);throw x;
  }finally{tarefa=null;botao.disabled=false;$('coAndamento').hidden=true;}
}
function cancelar(){if(!tarefa)return false;tarefa.cancelado=true;tarefa.para?.();return true;}

/* --------------------------------------------------------------- resultado -- */
const casca=i=>{const c=res.R.cavas[i];if(!c?.blocos)return null;return res.cascas[i]||(res.cascas[i]=K.casca(res.G,res.topo,c.piso,res.R.alto,res.q.angulo,c.volume,{maxNos:movel()?40000:60000}));};
const nomeFator=g=>g.de===g.ate?livre(g.de):livre(g.de)+'–'+livre(g.ate),escala=(v,u)=>v>=1e6?[1e6,'M'+u]:v>=1e3?[1e3,'k'+u]:[1,u];
const metalTexto=t=>t>=1e6?fmt(t/1e6,2)+' Mt':t>=1e3?fmt(t/1e3,2)+' kt':t>=1?fmt(t,2)+' t':fmt(t*1e3,1)+' kg';
function avisos(){
  const {R,q,G}=res,l=[];
  if(R.corteLivre)l.push('Teor de corte calculado dos números digitados: '+livre(R.corte)+' '+q.e.teorUn+' (paga o processo).');
  if(G.grupo&&(G.grupo[0]>1||G.grupo[1]>1))l.push('Blocos agrupados '+G.grupo[0]+' × '+G.grupo[0]+' × '+G.grupo[1]+' no cálculo da cava; as toneladas e os teores continuam os dos blocos originais.');
  if(q.semMdt)l.push('Sem MDT: o terreno foi tratado como plano na cota do topo do modelo ('+fmt(G.oz+G.nz*G.dz,1)+' m).');
  if(R.semTerreno)l.push('Onde o MDT não tem cota a cava não entra ('+fmt(R.semTerreno)+' colunas).');
  if(q.lim)l.push('A cava fica dentro de “'+q.lim.name+'”.');
  if(q.e.modo==='recuperacao'&&R.teto&&R.cavas.at(-1)){const c=R.cavas.at(-1),f=(R.teto-c.metal)/R.teto*100;l.push(f<.05?'É a maior recuperação possível com esta relação.':'Entre as cavas aninhadas, esta é a maior dentro do limite; nenhuma outra cava passaria dela em mais de '+fmt(f,1)+'% de metal.');}
  const vazias=R.cavas.filter(c=>!c.blocos).map(c=>livre(c.fator));if(vazias.length&&res.grupos.length)l.push('Fator '+vazias.join(', ')+': nenhuma cava se paga.');
  return l;
}
function desenha(){
  const {R,q,grupos}=res,out=$('coOut'),val=q.e.modo==='valor';
  if(!grupos.length){
    out.innerHTML='<div class="hint co-aviso" role="alert">'+(R.aviso==='relacao-impossivel'?'Nenhuma cava cumpre a relação '+livre(q.e.relacao)+' com talude de '+livre(q.angulo)+'°. A menor possível neste modelo é '+fmt(Math.ceil(R.menorRelacao*1000)/1000,3)+'.':val?'Nenhuma cava se paga com estes números: o ganho do minério não cobre a lavra do estéril com talude de '+livre(q.angulo)+'°.':'Nenhum bloco de minério pode ser lavrado dentro destes limites.')+'</div>'+notas(avisos());return;
  }
  const maior=Math.max(...grupos.map(g=>R.cavas[g.i].total)),[et,ut]=escala(maior,'t'),[ev,uv]=(v=>v>=1e6?[1e6,'milhões']:v>=1e3?[1e3,'mil']:[1,''])(Math.max(...grupos.map(g=>Math.abs(R.cavas[g.i].valor)))),dt=et>1?2:0;
  out.innerHTML='<div class="co-rolar"><table class="co-tabela"><thead><tr><th>Fator</th><th>Minério ('+ut+')</th><th>Estéril ('+ut+')</th><th>E/M</th><th>Teor ('+esc(q.e.teorUn)+')</th><th>Metal contido</th><th title="Parte do metal do modelo, dentro do terreno e acima do corte, que sai nesta cava">Recup.</th>'+(val?'<th title="Na moeda dos preços digitados, com fator 1">Valor'+(uv?' ('+uv+')':'')+'</th>':'')+'<th>Volume (m³)</th></tr></thead><tbody>'+
    grupos.map(g=>{const c=R.cavas[g.i],o=g.de<=1&&g.ate>=1;return '<tr data-i="'+g.i+'" tabindex="0" role="button"'+(o?' class="co-otima"':'')+'><th scope="row">'+nomeFator(g)+(o?' <small>'+(val?'ótima':'limite')+'</small>':'')+'</th><td>'+fmt(c.minerio/et,dt)+'</td><td>'+fmt(c.esteril/et,dt)+'</td><td>'+fmt(c.relacao,2)+'</td><td>'+livre(c.teor)+'</td><td>'+metalTexto(c.metal)+'</td><td>'+fmt(c.parcela*100,1)+'%</td>'+(val?'<td>'+fmt(c.valor/ev,ev>1?2:0)+'</td>':'')+'<td>'+fmt(c.volume)+'</td></tr>';}).join('')+'</tbody></table></div>'+
    '<div class="co-detalhe" id="coDetalhe"></div><div class="co-botoes"><button class="tbtn gm-card-primary" type="button" data-a="projeto">Adicionar ao projeto</button><button class="tbtn" type="button" data-a="cava">Usar na Cava Paramétrica</button><button class="tbtn" type="button" data-a="planta">Ver na planta</button><button class="tbtn" type="button" data-a="3d">Ver em 3D</button><button class="tbtn" type="button" data-a="csv">Baixar CSV</button></div>'+
    '<label class="co-check"><input type="checkbox" id="coFurar"> Abrir a cava no MDT da Visão 3D ao adicionar</label>'+notas(avisos());
  if(q.semMdt)$('coFurar').closest('label').remove();
  out.querySelectorAll('tr[data-i]').forEach(r=>{r.onclick=()=>selecionar(+r.dataset.i);r.onkeydown=k=>{if(k.key==='Enter'||k.key===' '){k.preventDefault();selecionar(+r.dataset.i);}};});
  const acao={projeto:()=>adicionar(),cava:()=>levarParaCava(),planta:()=>verNaPlanta(),'3d':()=>verEm3D(),csv:()=>baixaCsv()};
  out.querySelectorAll('[data-a]').forEach(b=>b.onclick=async()=>{try{await acao[b.dataset.a]();}catch(x){console.warn('Cava ótima',x);toast(x.message||String(x));}});
  selecionar(res.sel>=0?res.sel:grupos.at(-1).i);mostraTabela();if(S._view==='map'||S._view==='geo')enquadra();
}
/* leva a tabela para o alto da janela, sem mexer na página */
function mostraTabela(){setTimeout(()=>{const o=$('coOut');for(const e of [$('secCavaOtima'),$('ribbonPop')])if(o&&e?.contains(o)&&e.scrollHeight>e.clientHeight+1&&/auto|scroll/.test(getComputedStyle(e).overflowY)){e.scrollTop+=o.getBoundingClientRect().top-e.getBoundingClientRect().top-6;break;}},60);}
const notas=l=>l.length?'<div class="hint co-notas">'+l.map(esc).join('<br>')+'</div>':'';
function selecionar(i){
  const c=casca(i);if(!c)return false;res.sel=i;const p=res.R.cavas[i];
  document.querySelectorAll('#coOut tr[data-i]').forEach(r=>{const on=+r.dataset.i===i;r.classList.toggle('on',on);r.setAttribute('aria-pressed',on);});
  const dif=Math.abs(c.volume-p.volume)/p.volume;
  if($('coDetalhe'))$('coDetalhe').innerHTML='<b>'+fmt(p.total)+' t</b> no total · fundo na cota <b>'+fmt(c.fundo,1)+' m</b> · abertura <b>'+fmt(c.area.planta/1e4,2)+' ha</b> · parede mais íngreme <b>'+fmt(c.inclinacao,1)+'°</b>'+(p.recuperado!=null&&res.q.e.recuperacao!=null?' · metal recuperado no processo <b>'+metalTexto(p.recuperado)+'</b>':'')+(dif>.01?'<br>O sólido liso tem '+fmt(c.volume)+' m³ ('+fmt(dif*100,1)+'% de diferença para os blocos: cava com poucos blocos).':'');
  ligado=true;pinta();return true;
}
function resumo(){
  if(!res)return null;const {R,q,G,grupos}=res;
  return {criterio:q.e.modo,modelo:q.src.name,teor:q.teor.name,unidadeTeor:q.e.teorUn,corte:R.corte,corteCalculado:R.corteLivre,angulo:q.angulo,agrupamento:G.grupo,aviso:R.aviso,menorRelacao:R.menorRelacao??null,tetoMetal:R.teto??null,modeloDentroDoTerreno:R.modelo,blocosNaRede:R.nos,segundos:+res.segundos.toFixed(1),notas:avisos(),
    cavas:grupos.map(g=>{const c=R.cavas[g.i];return {fator:c.fator,faixa:[g.de,g.ate],minerio:c.minerio,esteril:c.esteril,relacao:c.relacao,teorMedio:c.teor,metal:c.metal,metalRecuperado:q.e.recuperacao!=null?c.recuperado:null,parcelaDoMetal:c.parcela,valor:q.e.modo==='valor'?c.valor:null,volume:c.volume,cotaFundo:c.fundo};})};
}
function baixaCsv(){
  const r=resumo(),n=v=>v==null||!Number.isFinite(v)?'':String(+v.toPrecision(12)).replace('.',','),t=v=>'"'+String(v??'').replace(/"/g,'""')+'"',e=res.q.e,L=['parametro;valor',['modelo',t(r.modelo)],['terreno',t(res.q.mdt?.name||'topo do modelo')],['criterio',r.criterio],['angulo_talude_graus',n(r.angulo)],['teor_de_corte ('+r.unidadeTeor+')',n(r.corte)],...(e.modo==='valor'?[['preco_por_'+e.precoUn,n(e.preco)],['custo_lavra_por_t',n(e.lavra)],['custo_processo_por_t_minerio',n(e.processo)]]:[['relacao_maxima',n(e.relacao)]]),['recuperacao_processo',n(e.recuperacao)],['densidade_minerio',res.q.dens?t(res.q.dens.name):n(e.densMin)],['densidade_esteril',n(e.densEst)]].map(l=>Array.isArray(l)?l.join(';'):l);
  L.push('','fator_de;fator_ate;minerio_t;esteril_t;relacao;teor_medio;metal_contido_t;parcela_do_metal;valor;volume_m3;cota_fundo',...r.cavas.map(c=>[c.faixa[0],c.faixa[1],c.minerio,c.esteril,c.relacao,c.teorMedio,c.metal,c.parcelaDoMetal,c.valor,c.volume,c.cotaFundo].map(n).join(';')));
  download(new Blob(['\uFEFF'+L.join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}),'cava_otima.csv');
}

/* ------------------------------------------------------------------ prévia -- */
const PAINEL='geomine_cava_otima';
const latlng=p=>{const w=toWGS(res.q.crs,p[0],p[1]);return [w[1],w[0]];};
function limpaPrevia(){avisoPrevia(false);if(previa){clearTimeout(previa.t);previa.g.remove();previa=null;}ligado=false;if(S._view==='v3d'&&typeof mina3DAuto==='function')mina3DAuto(true);}
/* Trocar entre a planta e o 3D fecha a janela: a prévia continua, com este aviso para voltar à tabela ou tirá-la. */
function avisoPrevia(on){
  document.querySelectorAll('.co-previa').forEach(e=>e.remove());if(!on)return;
  for(const id of ['map','v3d']){const h=$(id);if(!h)continue;const d=document.createElement('div');d.className='co-previa';d.innerHTML='<span>Cava ótima · prévia</span><button class="tbtn" type="button">Voltar à tabela</button><button class="tbtn" type="button" aria-label="Tirar a prévia" title="Tirar a prévia">✕</button>';const [a,b]=d.querySelectorAll('button');a.onclick=()=>open();b.onclick=limpaPrevia;for(const t of ['pointerdown','mousedown','touchstart','click','dblclick','wheel'])d.addEventListener(t,e=>e.stopPropagation(),{passive:true});h.appendChild(d);}
}
/* Curvas e contorno da cava escolhida; as outras cavas da série entram aos poucos, só com o contorno. */
function pinta(){
  if(previa){clearTimeout(previa.t);previa.g.remove();previa=null;}
  if(!ligado||!res||res.sel<0)return;
  const pn=map.getPane(PAINEL)||map.createPane(PAINEL);pn.style.zIndex=640;pn.style.pointerEvents='none';
  const g=L2.layerGroup(),c=casca(res.sel),linha=(p,o)=>L2.polyline(p.map(latlng),{pane:PAINEL,interactive:false,...o}).addTo(g),claro=document.body.classList.contains('light');
  for(const k of c.curvas)for(const l of k.linhas)linha(l,{color:claro?'#8a3d0c':'#ffd9a0',weight:.9,opacity:.75});
  for(const a of c.aneis){linha(a.pontos,{color:'#ffffff',weight:5,opacity:.65});linha(a.pontos,{color:'#e8590c',weight:2.8});}
  g.addTo(map);previa={g,t:0};
  const fila=res.grupos.map(q=>q.i).filter(i=>i!==res.sel),passo=()=>{if(!previa||previa.g!==g||!fila.length)return;const k=casca(fila.shift());if(k)for(const a of k.aneis)linha(a.pontos,{color:claro?'#1d5f8a':'#7cc4f0',weight:1.6,opacity:.9,dashArray:'6 4'});previa.t=setTimeout(passo,30);};previa.t=setTimeout(passo,120);
  if(S._view==='v3d'&&typeof mina3DAuto==='function')mina3DAuto(true);
}
function limites(){const b=L2.latLngBounds([]);for(const a of casca(res.sel).aneis)for(const p of a.pontos)b.extend(latlng(p));return b;}
function enquadra(){const b=limites();if(b.isValid()&&!map.getBounds().contains(b))safeFit(b.pad(.15));}
function verNaPlanta(){ligado=true;if(S._view!=='map'&&S._view!=='geo')switchView('map');pinta();safeFit(limites().pad(.15));}
function verEm3D(){ligado=true;if(S._view!=='v3d')switchView('v3d');mina3DAuto(true);}
/* No 3D a prévia entra junto das camadas, sem virar camada: some ao limpar ou ao adicionar ao projeto. */
const geo=root.GeoMineGeology,base=geo.meshViews,ativa=()=>ligado&&res&&res.sel>=0&&res.projeto===S.projectId?casca(res.sel):null;
geo.meshViews={...base,
  extent3D:h=>{const e=base.extent3D(h),c=ativa();if(!c)return e;const v=converte(res.q.crs,S.workCRS),o=e?{...e}:{xmin:Infinity,ymin:Infinity,zmin:Infinity,xmax:-Infinity,ymax:-Infinity,zmax:-Infinity,n:0,n3:0,n2:0},P=c.positions;for(let i=0;i<P.length;i+=3){const [x,y]=v?v(P[i],P[i+1]):[P[i],P[i+1]];o.xmin=Math.min(o.xmin,x);o.xmax=Math.max(o.xmax,x);o.ymin=Math.min(o.ymin,y);o.ymax=Math.max(o.ymax,y);o.zmin=Math.min(o.zmin,P[i+2]);o.zmax=Math.max(o.zmax,P[i+2]);}o.n+=8;o.n3+=8;return o;},
  append3D:(grupo,ctx)=>base.append3D(grupo,ctx)+previa3D(grupo,ctx)};
/* A malha vem aos pares: um triângulo do terreno e o do fundo ou da parede logo abaixo. */
const semTampa=I=>{const o=new Uint32Array(I.length/2);for(let i=0,k=0;i<I.length;i+=6)for(let q=3;q<6;q++)o[k++]=I[i+q];return o;};
function previa3D(grupo,ctx){
  const T=root.THREE,c=ativa();if(!T||!grupo||!c)return 0;const v=converte(res.q.crs,S.workCRS),loc=(x,y,z)=>{if(v)[x,y]=v(x,y);return [x-ctx.OX,(z-ctx.zmnG)*ctx.VE,-(y-ctx.OY)];},P=c.positions,pos=new Float32Array(P.length);
  for(let i=0;i<P.length;i+=3)pos.set(loc(P[i],P[i+1],P[i+2]),i);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setIndex(new T.BufferAttribute(semTampa(c.indices),1));g.computeVertexNormals();
  const m=new T.Mesh(g,new T.MeshLambertMaterial({color:0xe8903a,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}));m.name='Cava ótima (prévia)';m.userData={cavaOtima:true};grupo.add(m);
  const linhas=(lista,cor,op)=>{const q=[];for(const l of lista)for(let k=0;k+1<l.length;k++)q.push(...loc(...l[k]),...loc(...l[k+1]));if(!q.length)return;const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(q,3));const o=new T.LineSegments(b,new T.LineBasicMaterial({color:cor,transparent:true,opacity:op,depthTest:false}));o.renderOrder=9999;o.userData={cavaOtima:true};grupo.add(o);};
  linhas(c.curvas.flatMap(k=>k.linhas.map(l=>l.map(p=>[p[0],p[1],k.z]))),0x7a3410,.55);linhas(c.aneis.map(a=>a.pontos),0xffb347,1);return 1;
}

/* --------------------------------------------------------------- para o projeto -- */
const unico=n=>{const usados=new Set([...(S.layers||[]).map(l=>l.name),...(S.solidos||[]).map(s=>s.nome)]);let k=1,t=n;while([t,t+' · contorno',t+' · curvas da parede'].some(q=>usados.has(q)))t=n+' ('+(++k)+')';return t;};
const escolhe=o=>{if(!res)throw new Error('Calcule a cava ótima primeiro.');if(res.projeto!==S.projectId)throw new Error('O projeto mudou depois do cálculo. Calcule de novo.');let i=res.sel;if(o?.fator!=null){const g=res.grupos.find(g=>o.fator>=g.de-1e-9&&o.fator<=g.ate+1e-9);if(!g)throw new Error('Não há cava com o fator '+livre(o.fator)+'.');i=g.i;}if(!casca(i))throw new Error('Escolha uma cava da tabela.');return i;};
/* Contorno (polígono), curvas da parede (linhas com cota) e o sólido entre o terreno e a cava. */
function adicionar(o){
  const i=escolhe(o),c=casca(i),p=res.R.cavas[i],q=res.q,val=q.e.modo==='valor',crs=q.crs,nome=unico((val?'Cava ótima':'Cava de maior recuperação')+(p.fator===1?'':' · fator '+livre(p.fator)));
  const r=v=>+(+v).toPrecision(8),props={TIPO:'Contorno da cava no terreno',FATOR:p.fator,TALUDE:q.angulo,MINERIO_T:r(p.minerio),ESTERIL_T:r(p.esteril),RELACAO:r(p.relacao),TEOR:r(p.teor),METAL_T:r(p.metal),VOLUME_M3:r(p.volume),...(val?{VALOR:r(p.valor)}:{}),COTA_FUNDO:r(c.fundo)},num=n=>({name:n,type:'N',length:20,decimal:4}),campos=Object.keys(props).map(n=>n==='TIPO'?{name:n,type:'C',length:40}:num(n));
  const xy=l=>l.map(a=>[a[0],a[1]]),cota=l=>l.map(a=>a[2]),fora=c.aneis.filter(a=>a.area>0),furos=c.aneis.filter(a=>a.area<0),dentroDe=(pt,P)=>{let d=false;for(let a=0,b=P.length-1;a<P.length;b=a++)if((P[a][1]>pt[1])!==(P[b][1]>pt[1])&&pt[0]<(P[b][0]-P[a][0])*(pt[1]-P[a][1])/(P[b][1]-P[a][1])+P[a][0])d=!d;return d;};
  const contorno=addLayer({name:nome+' · contorno',gtype:'polygon',crs,color:'#e8590c',undo:true,fields:campos,features:fora.map(a=>{const f=furos.filter(b=>dentroDe(b.pontos[0],a.pontos));return f.length?{multi:true,geom:[xy(a.pontos),...f.map(b=>xy(b.pontos))],zg:[cota(a.pontos),...f.map(b=>cota(b.pontos))],props:{...props}}:{geom:xy(a.pontos),zg:cota(a.pontos),props:{...props}};})});
  contorno.sym.fillOpacity=.08;contorno.fill=.08;
  const curvas=addLayer({name:nome+' · curvas da parede',gtype:'line',crs,color:'#b5561c',initialLineWeight:1,undo:true,treeDestination:nodeKey('L',contorno.id),fields:[{name:'TIPO',type:'C',length:40},num('COTA')],features:c.curvas.flatMap(k=>k.linhas.map(l=>({geom:xy(l),zg:l.map(()=>k.z),props:{TIPO:'Curva da parede',COTA:r(k.z)}})))});
  const v=converte(crs,S.workCRS),P=Float64Array.from(c.positions);let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,zt=-Infinity;for(let k=0;k<P.length;k+=3){if(v){const w=v(P[k],P[k+1]);P[k]=w[0];P[k+1]=w[1];}x0=Math.min(x0,P[k]);x1=Math.max(x1,P[k]);y0=Math.min(y0,P[k+1]);y1=Math.max(y1,P[k+1]);zt=Math.max(zt,P[k+2]);}
  const sol=solRegistra(null,{treeDestination:nodeKey('L',contorno.id),nome,origem:'cava-otima',modo:'liso',modelo:{},regras:[],volume:c.volume,densidade:p.total/p.volume,zmin:c.fundo,zmax:zt,res:res.G.dx,fontes:q.mdt?{superficieTrabalhoId:q.mdt.id}:null,dom:{x0,y0,x1,y1},cor:'#e8903a'});
  Object.assign(sol,{mesh:{positions:P,indices:Uint32Array.from(c.indices)},fechado:true,areaXY:c.area.planta});if(typeof solGarantaGrupo==='function'&&solGarantaGrupo(sol))solPosiciona(sol);
  if(o?.abrirNoTerreno??$('coFurar')?.checked){const R=q.mdt;if(R&&S.rasters.includes(R)){R._v3=R._v3||{papel:'terreno',cor:'#8d5524',limId:''};R._v3.modoRecorte='furar';R._v3.limIds=[...new Set([...(R._v3.limIds||[]),String(contorno.id)])];R._v3.recorteAtivo=true;R._exactClipRings=null;}}
  limpaPrevia();drawLayer(contorno);zApply();refreshUI();root.GeoMineSessionAutosave?.markDirty('cava ótima');if(S._view==='v3d')mina3DAuto(true);
  toast('“'+nome+'” adicionada: contorno, curvas da parede e sólido.');return {nome,contorno:nodeKey('L',contorno.id),curvas:nodeKey('L',curvas.id),solido:sol.id,volume:c.volume};
}
/* Douglas–Peucker em anel fechado, afrouxando até caber no máximo de vértices. */
function simplifica(P,tol,max){
  const Q=P.slice(0,-1);let a=0,b=0,d=-1;for(let i=1;i<Q.length;i++){const e=Math.hypot(Q[i][0]-Q[0][0],Q[i][1]-Q[0][1]);if(e>d){d=e;b=i;}}
  for(;;tol*=1.3){const fica=new Uint8Array(Q.length);fica[a]=fica[b]=1;const corta=(i,j)=>{let m=tol,k=-1;const n=Q.length,A=Q[i],B=Q[j%n],w=Math.hypot(B[0]-A[0],B[1]-A[1]);for(let q=i+1;q<j;q++){const p=Q[q%n],e=w>0?Math.abs((B[0]-A[0])*(A[1]-p[1])-(A[0]-p[0])*(B[1]-A[1]))/w:Math.hypot(p[0]-A[0],p[1]-A[1]);if(e>m){m=e;k=q;}}if(k>=0){fica[k%n]=1;corta(i,k);corta2(k,j);}},corta2=(i,j)=>{const n=Q.length;if(i>=n)corta(i-n,j-n);else corta(i,j);};
    corta(a,b);corta(b,Q.length+a);const out=Q.filter((_,i)=>fica[i]);if(out.length<=max)return out;}
}
const dentroAnel=(p,P)=>{let d=false;for(let a=0,b=P.length-1;a<P.length;b=a++)if((P[a][1]>p[1])!==(P[b][1]>p[1])&&p[0]<(P[b][0]-P[a][0])*(p[1]-P[a][1])/(P[b][1]-P[a][1])+P[a][0])d=!d;return d;};
/* A boca vai para a Cava como limite de um desenho novo, numa cota só: a casca é prolongada acima do terreno onde ele é
   mais baixo, e a interseção com o MDT continua sendo a da cava ótima. Ângulo da face, berma e altura seguem os da Cava. */
async function levarParaCava(o){
  const i=escolhe(o),c=casca(i),q=res.q,M=root.CCMGISCava2;if(!M)throw new Error('A Cava Paramétrica não está disponível.');if(!q.mdt)throw new Error('Para usar na Cava Paramétrica, calcule com um MDT.');
  const st=q.mdt._st||(q.mdt._st=rasterStats(q.mdt.d)),teto=Math.floor((+(st?.mxAbs??st?.mx)+1e-6)/5)*5,alto=Math.max(...c.aneis[0].pontos.map(p=>p[2])),z=Math.min(Math.ceil(alto-1e-6),Number.isFinite(teto)?teto:Infinity),boca=c.boca(z)[0]||c.aneis[0].pontos,P=simplifica(boca,Math.min(res.G.dx,res.G.dy)*.2,60);
  /* aberturas no terreno: as que a boca abraça (duas podem virar uma só na cota dela) e as que ficam de fora */
  const abertas=c.aneis.filter(a=>a.area>res.G.dx*res.G.dy),juntas=abertas.filter(a=>a.pontos.filter(p=>dentroAnel(p,P)).length*2>a.pontos.length).length,deFora=abertas.length-juntas;
  const avisoAberturas=(juntas>1?' Nessa cota as '+juntas+' aberturas da cava se juntam num contorno só, que inclui a faixa entre elas.':'')+(deFora>0?' '+(deFora>1?deFora+' aberturas menores ficaram':'Uma abertura menor ficou')+' de fora: desenhe em separado, pelo contorno adicionado ao projeto.':'');
  switchView('cava2');await respira();M.openMiningMode();const t=Date.now();while(!(M.state.ready&&M.frame()?.contentWindow?.__api)){if(Date.now()-t>20000)throw new Error('A Cava Paramétrica não abriu a tempo.');await new Promise(r=>setTimeout(r,60));}
  if(!M.state.mdtTrabalhoId||!M.state.desenhos.length)M.chooseWorkMdt(q.mdt.id);
  /* aproveita a aba vazia, se for ela que está aberta; senão cria outra e não toca nas existentes */
  const outro=String(M.state.mdtTrabalhoId)!==String(q.mdt.id),motor=()=>M.frame().contentWindow.__api.objs?.cava,at=M.state.desenhos.find(x=>x.id===M.state.desenhoId),vazia=at?.tipo==='cava'&&!at.somenteRecortada&&!motor()?.base?.length,d=vazia?at:M.newDesign('cava');if(!d)throw new Error('A Cava está ocupada. Tente de novo em instantes.');
  if(!vazia||/^Cava \d+$/.test(d.nome)){const nomes=new Set(M.state.desenhos.filter(x=>x!==d).map(x=>x.nome));let nome='Cava ótima',k=1;while(nomes.has(nome))nome='Cava ótima '+(++k);d.nome=nome;}
  const antes=S.selFeat,L={id:'cava-otima',name:'Cava ótima',crs:q.crs,features:[{geom:P.map(p=>[p[0],p[1]]),zg:P.map(()=>z),props:{}}]};
  try{S.selFeat={layer:L,layerId:L.id,idx:0};M.importSelected();}finally{S.selFeat=antes;}
  if(!motor()?.base?.length)throw new Error('A Cava não aceitou o contorno. Escolha o MDT de trabalho na aba Cava e tente de novo.');
  d.fonte=null;M.openMiningMode();ribbonClose();limpaPrevia();
  toast('Contorno levado para a Cava na cota '+fmt(z)+' m ('+P.length+' vértices).'+avisoAberturas+' A cava ótima foi calculada com '+livre(q.angulo)+'° no talude geral: confira face, berma e altura do banco.'+(outro?' O MDT de trabalho da Cava é outro.':''));
  return {desenho:d.id,nome:d.nome,cota:z,vertices:P.length,aberturas:juntas,aberturasDeFora:deFora};
}

/* ----------------------------------------------------------- abrir e fechar -- */
let pronto=false,vista='map';
function prepara(){
  if(pronto||!$('secCavaOtima'))return;pronto=true;const s=$('secCavaOtima');
  $('coModelo').onchange=()=>atualiza(true);$('coTeor').onchange=()=>{const u=unidadeDoNome($('coTeor').value);$('coTeorUn').value=u;};$('coModo').onchange=mostra;$('coDensAttr').onchange=mostra;
  $('coCalcular').onclick=()=>executa().catch(()=>{});$('coCancelar').onclick=cancelar;
  s.addEventListener('input',e=>{if(res&&!e.target.closest('#coOut')&&!$('coVelho'))$('coOut').insertAdjacentHTML('afterbegin','<div class="hint co-aviso" id="coVelho">Os campos mudaram: a tabela abaixo ainda é a do cálculo anterior.</div>');});
  s.querySelectorAll('input[type=text]').forEach(e=>e.addEventListener('keydown',k=>{if(k.key==='Enter'){k.preventDefault();$('coCalcular').click();}}));
  atualiza(true);
}
function open(btn){
  RIB_CAT_ATUAL='mineracao';if(S._view!=='map'&&S._view!=='geo'&&S._view!=='v3d')switchView('map');RIB_CAT_ATUAL='mineracao';ribbonBuild();
  setTimeout(()=>{prepara();confereProjeto();atualiza();const sec=$('secCavaOtima'),a=[...document.querySelectorAll('#ribbon .rbtn')].find(b=>b.textContent.trim()==='Cava ótima')||btn||$('ribbon');vista=S._view;ribbonOpen(sec,a,'Cava ótima');avisoPrevia(false);if(res&&res.grupos.length&&res.sel>=0){ligado=true;pinta();}},20);
}
/* Fechar a janela tira a prévia; o resultado fica na memória e volta ao reabrir. */
function fechar(){if(ligado&&S._view!==vista&&['map','geo','v3d'].includes(S._view)){vista=S._view;avisoPrevia(true);}else limpaPrevia();}
function confereProjeto(){if(res&&res.projeto!==S.projectId){res=null;limpaPrevia();if($('coOut'))$('coOut').innerHTML='';}}
/* Por código: os nomes de CAMPOS; o que não vier fica no padrão da tela e os obrigatórios vazios viram erro. */
async function calcular(p={}){
  if(tarefa)throw new Error('Já há um cálculo em andamento.');
  prepara();confereProjeto();if(typeof RIB==='undefined'||RIB.sec?.id!=='secCavaOtima'){open();await new Promise(r=>setTimeout(r,80));}
  atualiza(true);for(const k of Object.keys(p))if(!CAMPOS[k])throw new Error('Parâmetro desconhecido: '+k+'.');
  const poe=(k,v)=>{const e=$(CAMPOS[k]);if(e.tagName==='SELECT'){const t=String(v),a=[...e.options].find(q=>q.value===t)||[...e.options].find(q=>q.textContent===t);if(!a)throw new Error(k+' não encontrado: '+t+'. Opções: '+[...e.options].map(q=>q.textContent).join(', ')+'.');e.value=a.value;}else e.value=typeof v==='number'?String(v).replace('.',','):v;};
  if(p.modelo!=null){poe('modelo',p.modelo);atualiza(true);}
  for(const k of Object.keys(CAMPOS)){if(k==='modelo'||p[k]!=null)continue;const e=$(CAMPOS[k]);if(e.tagName!=='SELECT')e.value=PADRAO[k]??'';else if(k in PADRAO)e.value=PADRAO[k];else if(k==='limite'||k==='unidadePreco')e.value='';}
  for(const k of Object.keys(p))if(k!=='modelo'&&p[k]!=null)poe(k,(k==='mdt'||k==='limite')?String(p[k]).replace(/^[RL]:/,''):p[k]);
  if(p.teor!=null&&p.unidadeTeor==null)$('coTeorUn').value=unidadeDoNome(p.teor);mostra();return executa();
}
root.GeoMineOptimalPit=Object.freeze({open,fechar,calcular,cancelar,resultado:resumo,selecionar:f=>selecionar(escolhe({fator:f})),adicionar,levarParaCava,semTampa,verNaPlanta,verEm3D,limpar:()=>{res=null;limpaPrevia();if($('coOut'))$('coOut').innerHTML='';},
  get atual(){return res;},parametros:Object.freeze(Object.keys(CAMPOS))});
})(window);
