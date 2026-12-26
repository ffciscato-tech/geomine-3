/* GeoMine — MODELAGEM › Corpo por litologia: painel, cálculo no Worker, prévia em 3D e gravação do sólido.
   A conta fica em implicit-body-core.js. Aqui: escolher a litologia, pedir a direção aos furos (ou digitá-la),
   gerar, conferir e só então gravar no projeto. O sólido gravado é um sólido fechado como os importados: serve ao
   modelo de blocos, às seções, à linha Cava × minério, à relação estéril/minério e à cava ótima. */
(function(root){
'use strict';
const K=root.GeoMineImplicitBodyCore,C=root.GeoMineCompositing,$=id=>document.getElementById(id),geo=()=>root.GeoMineGeology;
root.GeoMineImplicitBody=function(host){
const {esc,fmt,num,field,input,option,note}=host,livre=v=>v==null||v===''?'':String(+(+v).toFixed(3)).replace('.',',');
let tarefa=null,res=null,cena=null;
const camadas=()=>(S.layers||[]).filter(L=>L.features?.some(f=>f.geologyLog?.length));
const cor=n=>geo()?.__sectionTest?.lithologyColor?.(n)||'#c85671';
const estado=()=>{const s=host.state();return s.body=s.body&&typeof s.body==='object'?s.body:{};};
const recusa=m=>{throw Object.assign(new Error(m),{aviso:true});};   // falta algo na tela: só o aviso, sem registro de erro
const pausa=()=>new Promise(r=>setTimeout(r));
/* Em graus a conta rodaria e daria um corpo sem sentido. */
const emMetros=()=>{try{geo().meshes.metricCRS(S.workCRS);}catch(_){recusa('O projeto está em '+(S.workCRS||'coordenadas desconhecidas')+', que não é em metros. Escolha no projeto um sistema projetado (UTM) antes de gerar o corpo.');}};
const terrenoDe=id=>host.terrains().find(r=>String(r.id)===String(id));

/* ------------------------------------------------------------------ dados -- */
function furos(fonte){
  // a camada mais nova primeiro: de furo repetido em duas camadas vale a última importação
  const L=camadas().filter(l=>!fonte||fonte==='*'||l.id===fonte||String(l.id)===String(fonte)).sort((a,b)=>(+b.id||0)-(+a.id||0));
  return host.holesOf(L).map(h=>({id:h.id,trace:h.trace.filter(p=>[p.x,p.y,p.z,p.md].every(Number.isFinite)),log:h.geologyLog.map(g=>({a:+g.DE_M,b:+g.ATE_M,n:String(g.LITOLOGIA||'').trim()})).filter(g=>g.b>g.a)}));
}
/* O terreno vira uma grade regular na área dos furos com a litologia, para o Worker não depender do projeto. */
async function lerTerreno(r,H,o,job){
  const dentro=new Set(o.litologias),R=Math.max(...o.alcance);let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
  for(const h of H)if(h.log.some(g=>dentro.has(g.n)))for(const p of h.trace){x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);y0=Math.min(y0,p.y);y1=Math.max(y1,p.y);}
  if(x0>x1)return null;x0-=R*1.1;y0-=R*1.1;x1+=R*1.1;y1+=R*1.1;const p=Math.max(1,o.resolucao?o.resolucao/3:0,Math.sqrt((x1-x0)*(y1-y0)/3e5)),nx=Math.ceil((x1-x0)/p)+2,ny=Math.ceil((y1-y0)/p)+2,z=new Float32Array(nx*ny);let n=0,t=Date.now();
  for(let j=0;j<ny;j++){for(let i=0;i<nx;i++){const v=sampleZbil(r.d,x0+i*p,y0+j*p);z[i+j*nx]=v;if(Number.isFinite(v))n++;else z[i+j*nx]=NaN;}if(Date.now()-t>40){andamento('Lendo o terreno',j/ny);await pausa();if(job.cancelado)throw {cancelado:true};t=Date.now();}}
  if(!n)throw new Error('O terreno “'+r.name+'” não cobre a área destes furos.');
  return {x0,y0,p,nx,ny,z};
}

/* ---------------------------------------------------------------- cálculo -- */
function andamento(texto,parte){const a=$('gmlProg');if(!a)return;a.hidden=false;$('gmlProgTxt').textContent=texto;const b=$('gmlBarra');if(parte==null)b.removeAttribute('value');else b.value=Math.max(0,Math.min(1,parte));}
const etapa=p=>({direcao:['Procurando a direção nos furos',p.parte],provando:['Provando a direção em furos escondidos',p.parte],ajuste:['Ajustando a função aos furos',p.parte],corpo:['Formando o corpo · '+fmt(p.feitos)+' pontos',null],casca:['Fechando a casca',p.parte],aferindo:['Conferindo em furos escondidos',p.parte]})[p.etapa]||['Calculando',null];
function roda(nome,args,job){
  if(job.cancelado)return Promise.reject({cancelado:true});
  return new Promise((ok,erro)=>{
    job.para=()=>{job.worker?.terminate();job.worker=null;erro({cancelado:true});};
    const aqui=()=>{ // sem Worker: a mesma conta em fatias curtas, para a tela continuar respondendo
      const g=K[nome](...args);const passo=()=>{if(job.cancelado)return;try{const t=Date.now();let r;do{r=g.next();if(r.done)return ok(r.value);}while(Date.now()-t<14);andamento(...etapa(r.value));setTimeout(passo);}catch(x){erro(x);}};passo();};
    let url='';
    try{
      url=URL.createObjectURL(new Blob(['const C='+K.fonte+';onmessage=q=>{try{const g=C[q.data.nome](...q.data.args);let r,t=0;while(!(r=g.next()).done){const n=Date.now();if(n-t>90){t=n;postMessage({p:r.value});}}postMessage({r:r.value});}catch(x){postMessage({x:String(x&&x.message||x),aviso:!!(x&&x.aviso)});}};'],{type:'text/javascript'}));
      const w=job.worker=new Worker(url);let vivo=false;
      w.onmessage=q=>{vivo=true;const d=q.data;if(d.p)return andamento(...etapa(d.p));w.terminate();job.worker=null;'x' in d?erro(Object.assign(new Error(d.x),{aviso:d.aviso})):ok(d.r);};
      w.onerror=x=>{x.preventDefault?.();w.terminate();job.worker=null;if(!vivo&&!job.cancelado)aqui();else erro(new Error('O cálculo parou: '+(x.message||'memória insuficiente')+'. Aumente a resolução (células maiores) e tente de novo.'));};
      w.postMessage({nome,args});
    }catch(x){job.worker=null;aqui();}
    finally{if(url)setTimeout(()=>URL.revokeObjectURL(url),4000);}
  });
}
/* Menos triângulos onde a casca é lisa. Só vale se o sólido continuar fechado e com o mesmo volume. */
async function enxuga(M,erroAbs){
  const O=root.MeshoptSimplifier,A=root.GeoMineMeshSections;let topology=A.analyze(M),fica={vertices:M.vertices,faces:M.faces,topology};
  if(!O?.supported||M.faces.length<400)return fica;
  try{
    await O.ready;const c=M.vertices[0],pos=new Float32Array(M.vertices.length*3),ix=new Uint32Array(M.faces.length*3);M.vertices.forEach((v,i)=>{pos[i*3]=v[0]-c[0];pos[i*3+1]=v[1]-c[1];pos[i*3+2]=v[2]-c[2];});M.faces.forEach((f,i)=>ix.set(f,i*3));
    const [r]=O.simplify(ix,pos,3,12,erroAbs/O.getScale(pos,3),[]),novo=new Map(),vertices=[],faces=[];
    for(let i=0;i<r.length;i+=3)faces.push([0,1,2].map(k=>{const v=r[i+k];let q=novo.get(v);if(q===undefined){q=vertices.length;novo.set(v,q);vertices.push(M.vertices[v]);}return q;}));
    if(!faces.length||faces.length>=M.faces.length)return fica;
    topology=A.analyze({vertices,faces});const P=K.pedacos({vertices,faces},0);
    if(topology.closedSolid&&!topology.inconsistentWindingEdges&&Math.abs(P.volume/M.volume-1)<.01&&P.corpos===M.corpos)fica={vertices,faces,topology,volume:P.volume};
  }catch(e){console.warn('Corpo por litologia: malha não simplificada',e);}
  return fica;
}
/* A prova dos furos escondidos (`provando`) roda com o corpo já na tela: não trava nada, e um cálculo novo a interrompe. */
const ocupado=()=>!!tarefa&&!tarefa.provando;
async function trabalho(procura,fn){
  if(ocupado())throw new Error('Já há um cálculo em andamento.');
  let o;try{o=le(procura);emMetros();}catch(x){note(x.message||String(x),'warn');x.recusado=true;throw x;}cancelar();
  const job=tarefa={cancelado:false};trava(true);
  try{return await fn(job,o);}
  catch(x){if(x?.cancelado){if(tarefa===job)note('Cálculo cancelado. Nada foi alterado.');return null;}if(!x?.aviso)console.warn('Corpo por litologia:',x);note(x.message||String(x),'warn');throw x;}
  finally{if(tarefa===job){tarefa=null;trava(false);}}
}
/* O que entra na conta fica travado enquanto ela roda: digitar ali seria perdido, ou trocado pela sugestão. O nome fica livre. */
function trava(on){const pega=on&&ocupado();for(const i of ['gmlGerar','gmlSugerir','gmlGravar'])if($(i))$(i).disabled=pega||(i==='gmlGravar'&&!!res?.gravado);document.querySelectorAll('.gmlLito,#gmlFonte,#gmlTerreno,#gmlMin,#gmlAz,#gmlMe,#gmlGi,#gmlR1,#gmlR2,#gmlR3,#gmlRes,#gmlVol').forEach(e=>e.disabled=pega);if($('gmlProg')&&!on)$('gmlProg').hidden=true;}
function cancelar(){if(!tarefa)return false;tarefa.cancelado=true;tarefa.para?.();return true;}

/* Lê a tela. Sem direção ou alcance digitados, `falta` diz que é para pedi-los aos furos; com `procura` (botão Sugerir)
   eles nem são lidos, porque vão ser trocados. */
function le(procura){
  const f=estado(),n=(id,nome,min,max,vazio)=>{const t=$(id).value.trim();if(!t)return vazio;const v=num(t);if(!(v>=min&&v<=max)){const d=$(id).closest('details');if(d)d.open=true;$(id).focus();recusa(nome+': informe um número '+(max<Infinity?'entre '+livre(min)+' e '+fmt(max):'a partir de '+livre(min))+'.');}return v;};
  const litologias=[...document.querySelectorAll('.gmlLito:checked')].map(e=>e.value);if(!litologias.length)recusa('Marque a litologia que forma o corpo.');
  const alcance=procura?[null,null,null]:['gmlR1','gmlR2','gmlR3'].map((id,i)=>n(id,['Alcance na direção','Alcance no mergulho','Alcance na espessura'][i],.5,20000,null));
  const o={fonte:$('gmlFonte')?.value||'*',litologias,minimo:n('gmlMin','Ignorar trechos menores que',0,1e4,0),azimute:procura?null:n('gmlAz','Azimute',0,360,null),mergulho:procura?null:n('gmlMe','Mergulho',0,90,null),giro:procura?0:n('gmlGi','Giro do eixo maior',0,180,0),alcance,
    resolucao:n('gmlRes','Tamanho da célula',.1,1000,null),minVolume:n('gmlVol','Descartar pedaços menores que',0,1e12,0),terreno:$('gmlTerreno').value||'',nome:$('gmlNome').value.trim()};
  // um azimute só vale com o mergulho dele (o sugerido é de outra direção); sem mergulho não há azimute a informar
  if(o.mergulho===0&&o.azimute==null)o.azimute=0;if((o.azimute==null)!==(o.mergulho==null)){$(o.azimute==null?'gmlAz':'gmlMe').focus();recusa('Informe o azimute e o mergulho juntos, ou deixe os dois em branco para o GeoMine procurar.');}
  if(o.azimute==null){if(o.giro&&o.giro!==f.sugerido?.giro){const d=$('gmlGi').closest('details');if(d)d.open=true;$('gmlGi').focus();recusa('O giro do eixo maior só vale com o azimute e o mergulho informados.');}o.giro=0;}
  o.falta=alcance.some(v=>v==null)||o.azimute==null;const g={...o};delete g.falta;if(procura)for(const k of ['azimute','mergulho','giro','alcance'])delete g[k];Object.assign(f,g);return o;
}
/* `completa`: só entra o que a pessoa deixou em branco (Gerar corpo); sem isso, troca tudo (botão Sugerir). */
async function sugerir(o,job,completa){
  const H=furos(o.fonte),g=estado().sugerido,veio=completa&&g?.azimute!=null&&g.azimute===o.azimute&&g.mergulho===o.mergulho,dir=completa&&o.azimute!=null&&!(veio&&g.livre),meu=dir&&veio;await pausa();
  const s=await roda('sugere',[H,{litologias:o.litologias,minimo:o.minimo,direcao:dir?{azimute:o.azimute,mergulho:o.mergulho,giro:o.giro}:null}],job);
  const tem=i=>completa&&o.alcance[i]!=null&&(dir||g?.alcance?.[i]!==o.alcance[i]),v={azimute:dir?o.azimute:s.azimute,mergulho:dir?o.mergulho:s.mergulho,giro:dir?o.giro:s.giro,alcance:s.alcance.map((a,i)=>tem(i)?o.alcance[i]:a)};
  // sugestão sem direção (`livre`) põe 0/0 nos campos: não é direção informada, e gerar de novo com um alcance em branco
  // não pode achatar o corpo na horizontal. `sugerido` guarda o que veio dos furos, campo a campo: é o que sai quando a litologia muda e o que a prova refaz
  const inteira=!dir&&![0,1,2].some(tem);
  Object.assign(estado(),v,{sugerido:{livre:!dir&&!!s.semDirecao,azimute:dir&&!meu?null:v.azimute,mergulho:dir&&!meu?null:v.mergulho,giro:dir&&!meu?null:v.giro,alcance:v.alcance.map((a,i)=>!tem(i)||g?.alcance?.[i]===a?a:null)},sugestao:{digitada:dir&&!meu,acerto:inteira?s.acerto:null,sem:s.acertoSem,semDirecao:s.semDirecao,poucos:s.poucos}});preenche();host.changed();return {...o,...v,falta:false};
}
const gerar=()=>trabalho(false,async(job,o)=>{
  const projeto=S.projectId,crs=S.workCRS,t0=Date.now();note('');andamento('Lendo os furos',null);await pausa();
  const H=furos(o.fonte);if(o.falta)o=await sugerir(o,job,true);
  const r=(S.rasters||[]).find(r=>String(r.id)===o.terreno&&r.d),q={litologias:o.litologias,minimo:o.minimo,azimute:o.azimute,mergulho:o.mergulho,giro:o.giro,alcance:o.alcance,resolucao:o.resolucao||0,minVolume:o.minVolume,nosAuto:host.mobile()?1.6e6:2.6e6,maxNos:host.mobile()?9e6:16e6,facesAuto:Math.floor(geo().meshes.limits.maxFaces*.96),terreno:r?await lerTerreno(r,H,o,job):null};
  const M=await roda('corpo',[H,q],job);if(M.faces.length>900000)throw new Error('O corpo ficaria com '+fmt(M.faces.length)+' triângulos. Use células maiores que '+livre(M.resolucao)+' m.');
  andamento('Conferindo o sólido',null);await pausa();const E=await enxuga(M,M.passo*.05);if(S.projectId!==projeto||job.cancelado)throw {cancelado:true};
  if(!E.topology.closedSolid)throw new Error('O sólido não fechou. Mude um pouco a resolução e gere de novo.');
  const lim=geo().meshes.limits;if(E.faces.length>lim.maxFaces||E.vertices.length>lim.maxVertices)throw new Error('O corpo ficaria com '+fmt(E.faces.length)+' triângulos (limite: '+fmt(lim.maxFaces)+'). Use células maiores que '+livre(M.resolucao)+' m.');
  const conf=K.confere(E,H,{...q,minimo:0});o.nome=estado().nome||'';res={o,q,projeto,crs,M:{...M,vertices:null,faces:null,volume:E.volume??M.volume},malha:E,conf,afere:null,H,segundos:(Date.now()-t0)/1000,terreno:r?.name||'',cor:cor(o.litologias[0])};
  mostra();note('Corpo gerado em '+fmt(res.segundos,1)+' s: '+volume(res.M.volume)+'. Confira na prévia e grave no projeto.','ok');
  // com o corpo já na tela, a prova dos furos escondidos. O que veio da sugestão é procurado de novo sem eles, até onde o tempo deixa
  const atual=res,g=estado().sugerido,meu=g&&{direcao:g.azimute===o.azimute&&g.mergulho===o.mergulho&&g.giro===o.giro,alcance:o.alcance.map((v,i)=>g.alcance?.[i]===v)},veio=!!meu&&(meu.direcao||meu.alcance.some(Boolean)),grosso=H.length>150?{passo:.1,cresce:3,passoMaior:.5}:{};atual.sugerida=veio;job.provando=true;trava(true);andamento('Conferindo em furos escondidos',0);
  try{const a=await roda('afere',[H,{...q,terreno:null,...grosso,...(veio&&M.furos<=80&&M.furos>3?{refaz:meu}:{})}],job);atual.afere=a;
    if(atual.gravado){const m=(geo().meshes.list()||[]).find(m=>m.id===atual.gravado.id);if(m?.source){m.source.furosEscondidos=notaGravada(atual);host.changed();}}   // gravado antes de a prova terminar
  }catch(x){atual.semProva=x?.cancelado?'prova cancelada; gere de novo para conferir':'a prova não pôde ser feita';if(!x?.cancelado)console.warn('Corpo por litologia: prova não feita',x);}
  if(res===atual)resultado();
  return resumo();
});

/* -------------------------------------------------------------- resultado -- */
const volume=v=>v>=1e6?fmt(v/1e6,2)+' milhões de m³':fmt(v)+' m³';
const pct=(a,b)=>b>0?100*a/b:NaN;
/* d: metros da litologia que ele acerta; f: metros dos outros que ele acerta; p: do que ele aponta, quanto é mesmo a
   litologia. Boa ou média pedem as três: numa litologia rara, dizer sempre "não é" acertaria quase tudo. */
function nota(a){
  if(!a||!(a.dentro>0)||!(a.fora>0))return null;const d=pct(a.dentroCerto,a.dentro),f=100-pct(a.foraErrado,a.fora),m=(d+f)/2,p=a.dentroCerto>0?pct(a.dentroCerto,a.dentroCerto+a.foraErrado):0,pior=Math.min(d,p),t=a.dentro+a.fora;
  return {d,f,m,p,nivel:Math.min(a.dentro,a.fora)<.05*t?'':m>=80&&pior>=70&&f>=70?'boa':m>=65&&pior>=50&&f>=50?'média':'fraca',falta:a.dentro<.05*t?'da litologia':'de outra litologia'};
}
const FRASE={boa:'O corpo prevê bem o que os furos vizinhos encontram.',média:'Vale como interpretação. Onde os furos são afastados, o tamanho do corpo depende do alcance: confira com seções.',fraca:'De um furo para outro esta litologia muda mais do que os furos permitem prever. O volume depende do alcance informado: use só como indicação.'};
/* Linha da prova: o que ela achou, ou por que não há nota. */
function provaTexto(){
  const a=res.afere,n=nota(a);if(!a)return res.semProva||'conferindo…';
  if(!n)return a.dentro>0?'sem prova: todos os metros descritos são da litologia, e o limite do corpo é só o alcance':res.M.furosDentro<2?'sem prova: só um furo tem a litologia':'não há furos suficientes para provar';
  const curto=Math.max(...res.o.alcance)<res.M.vizinho*.9,base='acerta '+fmt(n.d)+'\u00a0% dos metros da litologia e '+fmt(n.f)+'\u00a0% dos outros';
  if(!n.nivel)return base+'<small>Há poucos metros '+n.falta+' nos furos para dar nota a esta previsão.</small>';
  return base+' · previsão <b class="gml-'+({boa:'boa',média:'media',fraca:'fraca'})[n.nivel]+'">'+n.nivel+'</b><small>'+(n.nivel!=='boa'&&curto?'O alcance ('+livre(Math.max(...res.o.alcance))+' m) não chega ao furo vizinho, que costuma estar a '+fmt(res.M.vizinho)+' m: o corpo fica só em volta de cada furo.':FRASE[n.nivel])+(res.sugerida&&!a.refeita?' A direção e o alcance foram escolhidos com estes mesmos furos: em furos novos o acerto pode ser menor.':'')+'</small>';
}
function resumo(){confere();if(!res)return null;const n=nota(res.afere);return {litologias:res.o.litologias.slice(),volume:res.M.volume,corpos:res.M.corpos,triangulos:res.malha.faces.length,resolucao:res.M.resolucao,furos:res.M.furos,furosComLitologia:res.M.furosDentro,azimute:res.o.azimute,mergulho:res.o.mergulho,giro:res.o.giro,alcance:res.o.alcance,dentroCerto:pct(res.conf.dentroCerto,res.conf.dentro),foraCerto:100-pct(res.conf.foraErrado,res.conf.fora),furosEscondidos:n&&{dentro:n.d,fora:n.f,media:n.m,apontado:n.p,nivel:n.nivel||null,refeita:!!res.afere.refeita},terreno:res.terreno||null,semTerreno:res.M.semTerreno,furosRepetidos:res.M.repetidos,gravado:res.gravado||null};}
const VENTOS=['N','NE','E','SE','S','SW','W','NW'];
const rumo=az=>{const a=((az%180)+180)%180;return a<.5||a>179.5?'N–S':Math.abs(a-90)<.5?'E–W':a<90?'N'+fmt(a)+'°E':'N'+fmt(180-a)+'°W';};
const igual=l=>l?.length===3&&l.every(v=>Number.isFinite(v)&&v===l[0]);
function direcaoTexto(az,me,giro=0,al){
  if(igual(al))return 'Sem direção: o alcance é igual para todos os lados.';
  if(!Number.isFinite(az)||!Number.isFinite(me))return 'Em branco, o GeoMine procura a direção nos próprios furos.';
  const longo=al&&al[0]!==al[1]&&Number.isFinite(al[0])&&Number.isFinite(al[1]);
  if(me<.5)return 'Corpo horizontal'+(longo?', mais comprido na direção '+rumo(az+(giro||0)+(al[1]>al[0]?90:0)):'')+'.';
  return 'Direção '+rumo(az)+', '+(me>89.5?'vertical':'mergulha '+fmt(me)+'° para '+VENTOS[Math.round(((((az+90)%360)+360)%360)/45)%8])+(giro&&longo?', com o eixo do primeiro alcance girado '+fmt(giro)+'° no plano':'')+'.';
}
function resultado(){
  const e=$('gmlResumo');if(!e||!res)return;const M=res.M,c=res.conf,l=(a,b)=>'<tr><td>'+a+'</td><td>'+b+'</td></tr>';
  e.innerHTML='<header><b>'+esc(nomeDe(res.o))+'</b><small>'+esc(res.crs||'')+'</small></header><table class="gmm-kv">'+
    l('Litologia',esc(res.o.litologias.join(' + ')))+
    l('Volume',volume(M.volume)+(M.corpos>1?' em '+fmt(M.corpos)+' pedaços':'')+(M.retirados?' · '+fmt(M.retirados)+' pedaços pequenos descartados':''))+
    l('Furos usados',fmt(M.furos)+', '+fmt(M.furosDentro)+' com a litologia'+(M.semLog?' · '+fmt(M.semLog)+' sem descrição ficaram de fora':'')+(M.semTraco?' · '+fmt(M.semTraco)+' sem trajetória':'')+(M.repetidos?' · '+fmt(M.repetidos)+' repetidos em outra camada contam uma vez, com a descrição da camada mais nova'+(M.completados>=1?' e, onde ela não descreve, a da mais antiga ('+fmt(M.completados)+' m)':'')+(M.discordam>1?' (as descrições discordam em '+fmt(M.discordam)+' m)':'')+(M.trajetorias?'. Em '+fmt(M.trajetorias)+' a trajetória mudou: vale a da camada mais nova':''):''))+
    (M.ignorados?l('Trechos ignorados',fmt(M.ignorados)+' ('+fmt(M.metrosIgnorados,1)+' m)'):'')+
    l('Direção e alcance',esc(direcaoTexto(res.o.azimute,res.o.mergulho,res.o.giro,res.o.alcance).replace(/\.$/,''))+' · '+res.o.alcance.map(livre).join(' × ')+' m')+
    l('Dentro do sólido',fmt(pct(c.dentroCerto,c.dentro),1)+'\u00a0% dos metros da litologia'+(c.fora?' e '+fmt(pct(c.foraErrado,c.fora),1)+'\u00a0% dos outros':'')+(c.acima>1?' (sem os '+fmt(c.acima)+' m acima do terreno)':''))+
    l('Terreno',res.terreno?esc(res.terreno)+(M.semTerreno>.005?'<small>Ele não cobre '+fmt(Math.max(1,100*M.semTerreno))+'\u00a0% do corpo. Ali o limite é a cota mais próxima: '+(M.chao?.usadas?'da borda do terreno ou da boca de '+fmt(M.chao.usadas)+(M.chao.usadas>1?' furos':' furo')+' (cota '+(M.chao.ate-M.chao.de>=1?'de '+fmt(M.chao.de)+' a ':'')+fmt(M.chao.ate)+' m)':'da borda do terreno')+(M.chao?.galeria?'. '+fmt(M.chao.galeria)+(M.chao.galeria>1?' bocas de galeria não contam':' boca de galeria não conta')+' como chão':'')+'.</small>':''):'sem limite: o corpo pode passar acima do chão')+
    l('Furos escondidos',provaTexto())+
    l('Malha',(M.passo<M.resolucao*.99?'células de até '+livre(M.resolucao)+' m ('+fmt(M.passo,1)+' m na menor direção)':'células de '+livre(M.resolucao)+' m')+(M.grossa?', grandes para este alcance: o volume sai menor':'')+' · '+fmt(res.malha.faces.length)+' triângulos · sólido fechado')+'</table>'+
    '<div class="gmm-actions"><button class="btn" id="gmlGravar"'+(res.gravado||ocupado()?' disabled':'')+'>'+(res.gravado?'Gravado no projeto':'Gravar no projeto')+'</button>'+(res.gravado?'<button class="ghost" id="gmlVer3D">Ver em 3D</button><button class="ghost" id="gmlBlocos">Modelo de blocos</button>':'')+'</div>';
  $('gmlGravar').onclick=()=>host.attempt(gravar);if(res.gravado){$('gmlVer3D').onclick=()=>{host.close();switchView('v3d');if(typeof mina3DAuto==='function')mina3DAuto(true);};$('gmlBlocos').onclick=()=>host.show('blocks');}
}
function mostra(){
  const v=$('gsView');if(!v||$('gmModel')?.dataset.tab!=='body')return;fechaCena();if(res&&!$('gmModel').classList.contains('on'))return;   // janela fechada: ao reabrir, monta
  if(!res){v.innerHTML='<div class="gmm-empty"><b>Corpo por litologia</b><p>Marque a litologia que forma o corpo e toque em <b>Gerar corpo</b>. O GeoMine separa cada furo em dentro e fora, procura a direção em que os furos mais concordam e fecha um sólido que passa pelos contatos.</p><ul><li>O corpo nunca passa do alcance informado além de um trecho da litologia.</li><li>Furo ou trecho sem descrição não conta nem a favor nem contra.</li><li>Falhas, dobras e camadas encadeadas ficam para uma próxima etapa.</li></ul></div>';return;}
  v.innerHTML='<article class="gmm-card" id="gmlResumo"></article><article class="gmm-card gml-cena"><header><b>Prévia</b><small>arraste para girar · dois dedos ou roda para aproximar</small><label class="row"><input type="checkbox" id="gmlTransp" checked> Ver os furos por dentro</label></header><div id="gmlTela"></div></article>';
  resultado();try{abreCena($('gmlTela'));}catch(e){console.warn('Corpo por litologia: prévia',e);$('gmlTela').innerHTML='<div class="note">A prévia em 3D não está disponível neste aparelho. O sólido pode ser gravado normalmente.</div>';}
}
const notaGravada=r=>{const n=nota(r.afere);return n&&{litologia:Math.round(n.d),outros:Math.round(n.f),previsao:n.nivel||null};};
const nomeDe=o=>o.nome||'Corpo · '+o.litologias.slice(0,4).join(' + ')+(o.litologias.length>4?' +'+(o.litologias.length-4):'');
function gravar(){
  if(res&&res.projeto!==S.projectId){res=null;mostra();throw new Error('O projeto mudou. Gere o corpo de novo.');}confere();if(!res)throw new Error('Gere o corpo antes de gravar.');if(res.gravado)return res.gravado;
  const base=nomeDe(res.o);let nome=base,i=2;while((geo().meshes.list()||[]).some(m=>m.name===nome))nome=base+' ('+i+++')';const o=res.o;
  const r=geo().meshes.addSectionBody({name:nome,vertices:res.malha.vertices.map(p=>p.map(v=>Math.round(v*1e4)/1e4)),faces:res.malha.faces,topology:res.malha.topology,
    source:{format:'implicit-body',method:'RBF sobre a distância ao contato',litologias:o.litologias,ignorarMenorQue:o.minimo,azimute:o.azimute,mergulho:o.mergulho,giro:o.giro,alcance:o.alcance,resolucao:res.M.resolucao,minVolume:o.minVolume,terreno:res.terreno,furos:res.M.furos,volume:res.M.volume,furosEscondidos:notaGravada(res)}},nome,res.cor,res.crs);
  res.gravado={id:r.meshes[0].id,nome};host.changed();resultado();note('Sólido “'+nome+'” gravado. Ele já aparece na planta, no 3D, nas seções, no modelo de blocos e na Cava.','ok');return res.gravado;
}

/* ------------------------------------------------------------ prévia em 3D -- */
function fechaCena(){if(!cena)return;const c=cena;cena=null;c.obs.disconnect();c.descarta.forEach(d=>d.dispose());c.r.dispose();c.r.forceContextLoss?.();c.r.domElement.remove();}
function abreCena(box){
  if(typeof THREE==='undefined')throw new Error('Visualizador 3D indisponível.');
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const p of res.malha.vertices)for(let k=0;k<3;k++){if(p[k]<lo[k])lo[k]=p[k];if(p[k]>hi[k])hi[k]=p[k];}
  const c=lo.map((v,k)=>(v+hi[k])/2),span=Math.max(...hi.map((v,k)=>v-lo[k]),1),em=p=>[p[0]-c[0],p[2]-c[2],-(p[1]-c[1])],r=new THREE.WebGLRenderer({antialias:true}),descarta=[],g=x=>{descarta.push(x);return x;};
  const sc=new THREE.Scene();sc.background=new THREE.Color(document.body.classList.contains('light')?'#e3ebf1':'#1b2733');sc.add(new THREE.AmbientLight(0xffffff,.65));const sol=new THREE.DirectionalLight(0xffffff,.75);sc.add(sol);
  const G=g(new THREE.BufferGeometry()),pos=new Float32Array(res.malha.vertices.length*3),ix=new Uint32Array(res.malha.faces.length*3);res.malha.vertices.forEach((p,i)=>pos.set(em(p),i*3));res.malha.faces.forEach((f,i)=>ix.set(f,i*3));G.setAttribute('position',new THREE.BufferAttribute(pos,3));G.setIndex(new THREE.BufferAttribute(ix,1));G.computeVertexNormals();
  const mat=g(new THREE.MeshLambertMaterial({color:res.cor,side:THREE.DoubleSide,transparent:true,opacity:.5,depthWrite:false}));sc.add(new THREE.Mesh(G,mat));
  // furos: cinza fora, na cor do corpo dentro (cilindros finos, para aparecerem no iPad)
  const P=K.preparaFuros(res.H,{litologias:res.o.litologias,minimo:res.o.minimo}).furos,dentro=[],fora=[];
  for(const f of P)for(const s of f.s){const n=Math.max(1,Math.ceil((s.b-s.a)/60));let a=em(K.ponto(f.t,s.a));for(let i=1;i<=n;i++){const q=em(K.ponto(f.t,s.a+(s.b-s.a)*i/n));(s.c?dentro:fora).push([a,q]);a=q;}}
  const cil=g(new THREE.CylinderGeometry(1,1,1,6)),faz=(L,raio,color)=>{if(!L.length)return;const m=g(new THREE.MeshLambertMaterial({color})),I=new THREE.InstancedMesh(cil,m,L.length),M=new THREE.Matrix4(),Q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0);L.forEach(([a,q],i)=>{const d=new THREE.Vector3(q[0]-a[0],q[1]-a[1],q[2]-a[2]),h=d.length()||1e-6;Q.setFromUnitVectors(up,d.divideScalar(h));M.compose(new THREE.Vector3((a[0]+q[0])/2,(a[1]+q[1])/2,(a[2]+q[2])/2),Q,new THREE.Vector3(raio,h,raio));I.setMatrixAt(i,M);});I.frustumCulled=false;sc.add(I);};
  faz(fora,span/900,'#8a97a3');faz(dentro,span/420,new THREE.Color(res.cor).lerp(new THREE.Color('#000000'),.35));
  const cam=new THREE.PerspectiveCamera(42,1,span/2000,span*40),alvo=new THREE.Vector3();let yaw=.7,pitch=.45,raio=span*1.7,pede=0;const dedos=new Map();
  const pinta=()=>{pede=0;if(cena?.r!==r)return;if(!box.isConnected)return fechaCena();const w=box.clientWidth||600,h=box.clientHeight||420;r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();const cp=Math.cos(pitch);cam.position.set(alvo.x+raio*cp*Math.sin(yaw),alvo.y+raio*Math.sin(pitch),alvo.z+raio*cp*Math.cos(yaw));cam.lookAt(alvo);sol.position.copy(cam.position).add(new THREE.Vector3(span,span*2,0));r.render(sc,cam);},redesenha=()=>{if(!pede)pede=requestAnimationFrame(pinta);};
  r.setPixelRatio(Math.min(root.devicePixelRatio||1,2));box.replaceChildren(r.domElement);const el=r.domElement;
  const move=(dx,dy)=>{const k=raio/(box.clientHeight||400)*.8,dir=new THREE.Vector3().setFromMatrixColumn(cam.matrix,0),cima=new THREE.Vector3().setFromMatrixColumn(cam.matrix,1);alvo.addScaledVector(dir,-dx*k).addScaledVector(cima,dy*k);};
  el.addEventListener('pointerdown',e=>{e.preventDefault();try{el.setPointerCapture(e.pointerId);}catch(_){}dedos.set(e.pointerId,[e.clientX,e.clientY]);});
  for(const n of ['pointerup','pointercancel'])el.addEventListener(n,e=>dedos.delete(e.pointerId));
  el.addEventListener('pointermove',e=>{const a=dedos.get(e.pointerId);if(!a)return;const dx=e.clientX-a[0],dy=e.clientY-a[1];
    if(dedos.size===1){if(e.shiftKey||e.buttons===2||e.buttons===4)move(dx,dy);else{yaw-=dx*.008;pitch=Math.max(-1.5,Math.min(1.5,pitch+dy*.008));}}
    else if(dedos.size===2){const o=[...dedos].find(([i])=>i!==e.pointerId)[1],d0=Math.hypot(a[0]-o[0],a[1]-o[1])||1,d1=Math.hypot(e.clientX-o[0],e.clientY-o[1])||1;raio=Math.max(span*.05,Math.min(span*12,raio*d0/d1));move(dx/2,dy/2);}
    dedos.set(e.pointerId,[e.clientX,e.clientY]);redesenha();});
  el.addEventListener('wheel',e=>{e.preventDefault();raio=Math.max(span*.05,Math.min(span*12,raio*Math.exp(e.deltaY*.001)));redesenha();},{passive:false});el.addEventListener('contextmenu',e=>e.preventDefault());
  const obs=new ResizeObserver(redesenha);obs.observe(box);cena={r,obs,descarta,redesenha};$('gmlTransp').onchange=e=>{mat.opacity=e.target.checked?.5:1;mat.transparent=e.target.checked;mat.depthWrite=!e.target.checked;mat.needsUpdate=true;redesenha();};redesenha();
}

/* ----------------------------------------------------------------- painel -- */
function preenche(){
  const f=estado(),poe=(id,v)=>{if($(id))$(id).value=v==null?'':livre(v);};poe('gmlAz',f.azimute);poe('gmlMe',f.mergulho);poe('gmlGi',f.giro||0);['gmlR1','gmlR2','gmlR3'].forEach((id,i)=>poe(id,f.alcance?.[i]));if(f.giro)$('gmlGi')?.closest('details')?.setAttribute('open','');explica();
}
function explica(){
  const e=$('gmlDir');if(!e)return;const v=id=>{const t=$(id).value.trim();return t?num(t):NaN;},f=estado(),g=f.sugestao,veio=g&&v('gmlAz')===f.azimute&&v('gmlMe')===f.mergulho,al=['gmlR1','gmlR2','gmlR3'].map(v),d=direcaoTexto(v('gmlAz'),v('gmlMe'),v('gmlGi')||0,al);
  e.textContent=!veio?d:g.digitada?d+(g.poucos?' Com '+g.poucos+' furos, o alcance vem da distância entre eles.':g.semDirecao&&igual(al)?' Pelos furos, o corpo é tão grosso quanto comprido, e a direção digitada não muda a forma dele.':''):g.poucos?d+' Com '+g.poucos+' furos não dá para procurar a direção: o alcance vem da distância entre eles.':g.semDirecao?d+' Pelos furos, nenhuma direção ajuda de verdade.':d+' Sugerida pelos furos'+(Number.isFinite(g.acerto)&&Number.isFinite(g.sem)?': escondendo parte deles, acerta em média '+fmt(g.acerto*100)+'\u00a0%, contra '+fmt(g.sem*100)+'\u00a0% sem direção.':'.');
}
function painel(ctl,view){
  confere();const L=camadas(),f=estado();
  if(!L.length){ctl.innerHTML='<div class="note">O projeto ainda não tem furos com litologia. Importe collar, survey e litologia em <b>Furos · CSV</b>.</div>';mostra();return;}
  const fonte=L.some(l=>String(l.id)===String(f.fonte))?f.fonte:'*',H=furos(fonte),lit=C.lithologies(H.map(h=>({geologyLog:h.log.map(g=>({LITOLOGIA:g.n,DE_M:g.a,ATE_M:g.b}))}))),marca=new Set(Array.isArray(f.litologias)?f.litologias:[]),T=host.terrains();
  let terreno=f.terreno;const falta=terreno,sumiu=!!terreno&&!terrenoDe(terreno);if(sumiu)terreno=undefined;if(terreno===undefined){const c=K.centro(H.filter(h=>h.trace.length).map(h=>({t:h.trace})));terreno=String(T.find(r=>{try{return Number.isFinite(sampleZbil(r.d,c[0],c[1]));}catch(_){return false;}})?.id??'');}
  ctl.innerHTML='<h4>Litologia do corpo</h4>'+(L.length>1?field('Furos','<select id="gmlFonte">'+option('*','Todos os furos do projeto',fonte)+L.map(l=>option(l.id,l.name,fonte)).join('')+'</select>'):'')+
    '<div class="gmm-checks">'+lit.map(l=>'<label class="row"><input type="checkbox" class="gmlLito" value="'+esc(l.name)+'"'+(marca.has(l.name)?' checked':'')+'><i class="gml-cor" style="background:'+cor(l.name)+'"></i>'+esc(l.name)+'<small>'+fmt(l.length,1)+' m</small></label>').join('')+'</div>'+
    '<div class="note">Marque mais de uma para juntá-las no mesmo corpo.</div>'+field('Ignorar trechos menores que (m)',input('gmlMin',livre(f.minimo||0)))+
    '<h4>Direção do corpo</h4><button class="ghost" id="gmlSugerir">Sugerir pelos furos</button><div class="params2">'+field('Azimute (°)',input('gmlAz',''))+field('Mergulho (°)',input('gmlMe',''))+'</div><div class="note" id="gmlDir"></div>'+
    '<h4>Alcance máximo (m)</h4><div class="params3">'+field('Na direção',input('gmlR1',''))+field('No mergulho',input('gmlR2',''))+field('Na espessura',input('gmlR3',''))+'</div><div class="note">O corpo não passa dessa distância além dos furos com a litologia. Em camada fina, use na espessura até o dobro da espessura dela; acima disso ela se parte entre os furos.</div>'+
    '<h4>Limites</h4>'+field('Terreno','<select id="gmlTerreno">'+option('','(não limitar)',terreno)+T.map(r=>option(r.id,r.name,terreno)).join('')+'</select>')+
    '<details'+(f.resolucao||f.minVolume||f.giro?' open':'')+'><summary>Mais opções</summary><div class="params2">'+field('Tamanho da célula (m)',input('gmlRes',livre(f.resolucao),'placeholder="automático"'))+field('Descartar pedaços menores que (m³)',input('gmlVol',livre(f.minVolume||0)))+'</div>'+field('Giro do eixo maior no plano (°)',input('gmlGi',''))+'<div class="note">Com giro 0 o eixo maior é horizontal, na direção do corpo; com 90 ele desce pelo mergulho.</div></details>'+
    field('Nome','<input type="text" id="gmlNome" maxlength="80" value="'+esc(f.nome||'')+'" placeholder="Corpo · litologia">')+
    '<button class="btn" id="gmlGerar">Gerar corpo</button><div id="gmlProg" hidden><div class="gmm-inline"><span class="note" id="gmlProgTxt" role="status"></span><button class="ghost" id="gmlCancelar">Cancelar</button></div><progress id="gmlBarra" max="1"></progress></div>';
  preenche();if($('gmlFonte'))$('gmlFonte').onchange=e=>{f.fonte=e.target.value;f.litologias=[];host.show('body');};
  if(sumiu){f.terreno=terreno;const r=(S.rasters||[]).find(r=>String(r.id)===String(falta));note((r?'O terreno “'+r.name+'” ainda não está carregado. ':'O terreno que limitava o corpo não está mais no projeto. ')+(terreno?'Agora está escolhido “'+terrenoDe(terreno).name+'”: confira em Limites.':'Escolha outro em Limites, ou o corpo pode passar acima do chão.'),'warn');}
  // o que se digita fica guardado, para não sumir ao trocar de aba ou fechar a janela
  const guarda=()=>{const n=id=>{const t=$(id).value.trim(),v=t?num(t):NaN;return Number.isFinite(v)?v:null;};Object.assign(f,{minimo:n('gmlMin')||0,azimute:n('gmlAz'),mergulho:n('gmlMe'),giro:n('gmlGi')||0,alcance:['gmlR1','gmlR2','gmlR3'].map(n),resolucao:n('gmlRes'),minVolume:n('gmlVol')||0,terreno:$('gmlTerreno').value,nome:$('gmlNome').value.trim()});};
  for(const id of ['gmlMin','gmlAz','gmlMe','gmlGi','gmlR1','gmlR2','gmlR3','gmlRes','gmlVol'])$(id).addEventListener('input',guarda);$('gmlTerreno').addEventListener('change',guarda);
  // o nome escrito depois de gerar vale para o corpo que está na tela, se as litologias marcadas ainda forem as dele
  const mesmo=o=>{const l=[...ctl.querySelectorAll('.gmlLito:checked')].map(e=>e.value);return ($('gmlFonte')?.value||'*')===String(o.fonte)&&l.length===o.litologias.length&&l.every(n=>o.litologias.includes(n));};
  $('gmlNome').addEventListener('input',()=>{guarda();if(res&&!res.gravado&&mesmo(res.o)){res.o.nome=f.nome;const b=document.querySelector('#gmlResumo header b');if(b)b.textContent=nomeDe(res.o);}});
  // outra litologia tem outra direção: o que veio da sugestão sai, o que foi digitado fica
  ctl.querySelectorAll('.gmlLito').forEach(e=>e.onchange=()=>{f.litologias=[...ctl.querySelectorAll('.gmlLito:checked')].map(q=>q.value);const g=f.sugerido;if(!g)return;delete f.sugestao;delete f.sugerido;
    if(g.azimute!=null&&g.azimute===f.azimute&&g.mergulho===f.mergulho){f.azimute=f.mergulho=null;f.giro=0;}f.alcance=(f.alcance||[null,null,null]).map((v,i)=>g.alcance?.[i]!=null&&g.alcance[i]===v?null:v);preenche();});
  for(const id of ['gmlAz','gmlMe'])$(id).addEventListener('input',explica);
  for(const id of ['gmlAz','gmlMe','gmlGi','gmlR1','gmlR2','gmlR3'])$(id).addEventListener('input',()=>{delete f.sugestao;explica();});
  $('gmlSugerir').onclick=()=>trabalho(true,async(job,o)=>{andamento('Lendo os furos',null);await sugerir(o,job);note(direcaoTexto(estado().azimute,estado().mergulho,estado().giro,estado().alcance)+' Alcance sugerido: '+estado().alcance.map(livre).join(' × ')+' m.','ok');}).catch(()=>{});
  $('gmlGerar').onclick=()=>gerar().catch(()=>{});$('gmlCancelar').onclick=cancelar;trava(!!tarefa);if(tarefa)andamento(tarefa.provando?'Conferindo em furos escondidos':'Calculando',null);mostra();
}
function confere(){if(res&&(res.projeto!==S.projectId||(res.gravado&&!(geo()?.meshes?.list()||[]).some(m=>m.id===res.gravado.id))))res.projeto!==S.projectId?res=null:delete res.gravado;}
/* Por código: {litologias:[…], azimute, mergulho, giro, alcance:[a,b,c], minimo, resolucao, minVolume, terreno, nome, fonte}. */
async function calcular(p={}){
  const chaves=['litologias','azimute','mergulho','giro','alcance','minimo','resolucao','minVolume','terreno','nome','fonte'];for(const k of Object.keys(p))if(!chaves.includes(k))throw new Error('Parâmetro desconhecido: '+k+'.');
  if(ocupado())throw new Error('Já há um cálculo em andamento.');
  // tudo conferido antes de trocar os parâmetros guardados da pessoa
  const lista=p.litologias==null?[]:p.litologias;if(!Array.isArray(lista)||!lista.every(l=>typeof l==='string'))throw new Error('litologias: informe uma lista de nomes.');
  const tem=new Set(furos(p.fonte).flatMap(h=>h.log.map(g=>g.n)));for(const l of lista)if(!tem.has(l))throw new Error('Litologia não encontrada nos furos: '+l+'. Há: '+[...tem].filter(Boolean).join(', ')+'.');
  if(p.alcance!=null&&!(Array.isArray(p.alcance)&&p.alcance.length===3&&p.alcance.every(v=>v==null||Number.isFinite(v))))throw new Error('alcance: informe três números em metros [na direção, no mergulho, na espessura]; null deixa o GeoMine procurar.');
  for(const k of ['azimute','mergulho','giro','minimo','resolucao','minVolume'])if(p[k]!=null&&!Number.isFinite(p[k]))throw new Error(k+': informe um número.');
  const q={...p};if(p.terreno!=null){q.terreno=String(p.terreno).replace(/^R:/,'');if(q.terreno&&!terrenoDe(q.terreno))throw new Error('Terreno não encontrado: '+p.terreno+'. Há: '+(host.terrains().map(r=>r.id+' ('+r.name+')').join(', ')||'nenhum')+'.');}
  const antes=host.state().body;host.state().body=q;host.open('body');
  return gerar().catch(x=>{if(x?.recusado){host.state().body=antes;host.show('body');note(x.message,'warn');}throw x;});
}
return {painel,sai:()=>fechaCena(),calcular,gravar,cancelar,resultado:resumo,limpa(){cancelar();fechaCena();res=null;},get atual(){return res;},
  snapshot(){const b=host.state().body;return b&&b.litologias?.length?b:null;}};
};
})(window);
