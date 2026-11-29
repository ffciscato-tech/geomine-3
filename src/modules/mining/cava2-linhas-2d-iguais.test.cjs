/* Cava/DCE — o 2D mostra as mesmas linhas da aba Cava (29/11/2026, print IMG_0312: "linhas não
   aparecem — somente no modo 2D; no modo Cava elas aparecem"). A camada "… — Bruta" recebia cada
   crista e cada pé cortado onde passava por dentro de um trecho de rampa, e da rampa só as bordas
   e o eixo: faltavam os pedaços do anel dentro da pista e a travessa do começo de cada trecho.
   Agora o anel sai inteiro e fechado (só o de fora é aberto na boca da entrada externa, como na
   aba Cava) e cada trecho ganha as travessas que nenhum anel já desenha. Só geometria sintética. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ponte=fs.readFileSync(path.join(__dirname,'cava2-workspace.js'),'utf8');
const trecho=(a,b)=>{const i=ponte.lastIndexOf(a),f=ponte.indexOf(b,i);assert(i>0&&f>i,'trecho da ponte: '+a);return ponte.slice(i,f);};
/* recorte de uma linha fora de polígonos: o mesmo contrato do motor ({partes, cortado}) */
const recorta=`function recortaLinhaForaRampas(P,polis){
  const dentro=(poly,q)=>{let ok=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];
    if((a.y>q.y)!==(b.y>q.y)&&q.x<(b.x-a.x)*(q.y-a.y)/(b.y-a.y)+a.x)ok=!ok;}return ok;};
  const fora=P.map(p=>!polis.some(poly=>dentro(poly,p)));if(fora.every(Boolean))return {partes:[P],cortado:false};
  const partes=[];let atual=[];const n=P.length,ini=fora.indexOf(false);
  for(let k=1;k<=n;k++){const i=(ini+k)%n;if(fora[i])atual.push(P[i]);else{if(atual.length>1)partes.push(atual);atual=[];}}
  if(atual.length>1)partes.push(atual);return {partes,cortado:true};}`;
const ctx={};vm.createContext(ctx);
vm.runInContext('const n=(v,d=0)=>Number.isFinite(+v)?+v:d;const tipoNome=t=>t==="pilha"?"DCE":"Cava";const formataCota=z=>String(Math.round(z));'
  +recorta+';let usaMotor=true;const api=()=>usaMotor?{recortaLinhaForaRampas}:null;const cava2AtualizaBotaoApagadas=()=>{};'
  +trecho('function classe(tp){','function feicoesDoDesign(design,baseZ,meta){')
  +trecho('function cava2BlocosDoDesign(design){','/* Produto analítico fechado')
  +trecho('function cava2ArestasDeRampa(design){','/* Mantém a API histórica')
  +';this.linhas=(d,z,m)=>JSON.stringify(feicoesCartograficasDoDesign(d,z,m));'
  +'this.converte=(d,design)=>{const r=cava2ConverteApagadasDeAnel(d,design);return JSON.stringify({r,d});};',ctx);
const L=(d,z=0,m={nome:'DCE 1',tipo:'pilha',id:'x'})=>JSON.parse(ctx.linhas(d,z,m));
const anel=(P,z,tp)=>({z,tp,P:P.map(p=>({x:p[0],y:p[1]}))});
/* trecho reto de rampa subindo em +y, de z0 a z1, entre x = xa e x = xb */
const faixa=(xa,xb,y0,y1,z0,z1,extra)=>{const b=x=>[0,.5,1].map(t=>({x,y:y0+(y1-y0)*t,z:z0+(z1-z0)*t}));
  return {borda1:b(xa),centro:b((xa+xb)/2),borda2:b(xb),zIni:z0,zFim:z1,
    poly:[{x:xa,y:y0},{x:xa,y:y1},{x:xb,y:y1},{x:xb,y:y0}],...extra};};
const comprimento=g=>g.slice(1).reduce((s,q,i)=>s+Math.hypot(q[0]-g[i][0],q[1]-g[i][1]),0);

/* pilha: pé de fora no nível 0; crista do nível 10 com o degrau no fim do 1º trecho (y = 100, de x = 0 a 12);
   pé do nível 10 atravessando em diagonal o começo do 2º trecho (x de 12 a 24, y de 110 a 210) */
const desenho=()=>({
  aneis:[anel([[20,112],[300,112],[300,260],[14,260],[14,180]],10,'pe'),
         anel([[12,100],[310,100],[310,270],[0,270],[0,100]],10,'crista'),
         anel([[-20,-20],[330,-20],[330,290],[-20,290]],0,'pe')],
  corredores:[faixa(0,12,0,100,0,10),faixa(12,24,110,210,10,20)]});

test('cada crista e cada pé chega ao 2D inteiro e fechado, mesmo passando por dentro da pista',()=>{
  const d=desenho(),F=L(d),aneis=F.filter(f=>['Crista','Pé'].includes(f.props.ELEMENTO));
  assert.equal(aneis.length,3,'uma feição por anel: '+JSON.stringify(aneis.map(f=>f._cava2Key)));
  for(const f of aneis){
    assert.deepEqual(f.geom[0],f.geom.at(-1),'fechado: '+f._cava2Key);
    assert.equal(f.zg.length,f.geom.length,'uma cota por vértice');
  }
  // o pé do nível 10 tem um vértice dentro do 2º trecho (14;180): continua lá
  const pe10=aneis.find(f=>f._cava2Key==='L|anel||2|0');
  assert(pe10&&pe10.geom.some(q=>q[0]===14&&q[1]===180),'o trecho do pé dentro da pista não é cortado');
  const perimetro=P=>P.reduce((s,q,i)=>s+Math.hypot(P[(i+1)%P.length].x-q.x,P[(i+1)%P.length].y-q.y),0);
  assert(Math.abs(comprimento(pe10.geom)-perimetro(d.aneis[0].P))<1e-9,'comprimento igual ao do anel do motor');
  assert.deepEqual(aneis.map(f=>f._cava2Key).sort(),['L|anel||0|0','L|anel||1|0','L|anel||2|0'],'chaves contadas de fora para dentro');
});

test('a travessa do começo de cada trecho de rampa é publicada; a do fim, que a crista já desenha, não é repetida',()=>{
  const F=L(desenho()),rampa=F.filter(f=>f.props.ELEMENTO==='Rampa');
  const papel=f=>f.props.ORIGEM.split('· ').pop();
  assert.equal(rampa.filter(f=>/^(Borda|Eixo)/.test(papel(f))).length,6,'bordas e eixo dos dois trechos continuam');
  const tr=rampa.filter(f=>/do trecho$/.test(papel(f))).map(f=>[f._cava2Key,papel(f),f.geom]);
  assert.deepEqual(tr,[
    ['L|rampa||0|inicio','Início do trecho',[[0,0],[12,0]]],
    ['L|rampa||1|inicio','Início do trecho',[[12,110],[24,110]]],
    ['L|rampa||1|fim','Fim do trecho',[[12,210],[24,210]]]],
    'início dos dois trechos e o fim do 2º (nenhum anel passa ali); o fim do 1º é o degrau da crista');
  for(const f of rampa)assert.equal(f.zg.length,f.geom.length);
});

test('só o anel de fora é aberto, e só na boca da entrada externa (como a aba Cava desenha)',()=>{
  const d=desenho();
  d.corredores[0]={...d.corredores[0],entradaExterna:{tipo:'prolongamento-reto'},
    poly:[{x:0,y:-40},{x:0,y:100},{x:12,y:100},{x:12,y:-40}]};
  d.aneis[2]=anel([[-20,-20],[6,-20],[330,-20],[330,290],[-20,290]],0,'pe');     // (6;-20) cai dentro da boca
  d.contornoExterior={partes:[]};
  const F=L(d),fora=F.filter(f=>f._cava2Key.startsWith('L|anel||0|'));
  assert.equal(fora.length,1,'o pé de fora vira uma linha aberta');
  assert.notDeepEqual(fora[0].geom[0],fora[0].geom.at(-1),'aberta na boca');
  assert(!fora[0].geom.some(q=>q[0]===6&&q[1]===-20),'sem o vértice de dentro da boca');
  for(const k of ['L|anel||1|0','L|anel||2|0']){const f=F.find(x=>x._cava2Key===k);assert.deepEqual(f.geom[0],f.geom.at(-1),'os de dentro seguem fechados');}
  // sem a entrada externa (contornoExterior ausente) nenhum anel é aberto
  delete d.contornoExterior;
  assert(L(d).filter(f=>f._cava2Key.startsWith('L|anel|')).every(f=>f.geom[0][0]===f.geom.at(-1)[0]&&f.geom[0][1]===f.geom.at(-1)[1]));
});

test('feições apagadas antes da mudança: o anel só continua apagado se todos os pedaços dele estavam',()=>{
  // um anel que duas rampas atravessavam: no esquema antigo saía em 2 pedaços (chaves …|0 e …|1)
  const quad=(cx,cy)=>({poly:[{x:cx-5,y:cy-5},{x:cx+5,y:cy-5},{x:cx+5,y:cy+5},{x:cx-5,y:cy+5}],borda1:[],borda2:[],centro:[]});
  const d={aneis:[anel([[0,0],[50,0],[100,0],[100,50],[100,100],[50,100],[0,100],[0,50]],10,'crista'),
                  anel([[-30,-30],[130,-30],[130,130],[-30,130]],0,'pe')],
           corredores:[quad(50,0),quad(50,100)]};
  // a pessoa tinha apagado só o pedaço 0 da crista: o anel volta inteiro; o que não é anel fica como está
  let r=JSON.parse(ctx.converte({apagadas:['L|anel||1|0','L|rampa||0|centro']},d));
  assert.equal(r.r,true);assert.deepEqual(r.d.apagadas,['L|rampa||0|centro']);assert.equal(r.d.aneisInteiros,true);
  // tinha apagado os dois pedaços: o anel inteiro continua apagado, agora com uma chave só
  r=JSON.parse(ctx.converte({apagadas:['L|anel||1|0','L|anel||1|1']},d));
  assert.equal(r.r,true);assert.deepEqual(r.d.apagadas,['L|anel||1|0']);
  // anel que nunca foi cortado (o de fora): apagado continua apagado
  r=JSON.parse(ctx.converte({apagadas:['L|anel||0|0']},d));
  assert.equal(r.r,false);assert.deepEqual(r.d.apagadas,['L|anel||0|0']);
  // já convertido: não mexe de novo
  r=JSON.parse(ctx.converte({aneisInteiros:true,apagadas:['L|anel||1|0']},d));
  assert.equal(r.r,false);assert.deepEqual(r.d.apagadas,['L|anel||1|0']);
  // sem nada apagado: só marca
  r=JSON.parse(ctx.converte({},d));assert.equal(r.r,false);assert.equal(r.d.aneisInteiros,true);
});

test('a publicação usa as linhas inteiras e converte o registro antes de filtrar o que foi apagado',()=>{
  const pub=trecho('function publicaDesenho(d,design,silencioso){','function designRuntime(d){');
  assert(pub.indexOf('cava2ReconciliaApagadas(d,L)')<pub.indexOf('cava2ConverteApagadasDeAnel(d,design)'),'primeiro o que a pessoa apagou na camada, depois a conversão');
  assert(pub.indexOf('cava2ConverteApagadasDeAnel(d,design)')<pub.indexOf('feats=feats.filter('),'a conversão vem antes do filtro');
  const cart=trecho('function feicoesCartograficasDoDesign(design,baseZ,meta){','/* FEIÇÕES APAGADAS ANTES DE O ANEL SAIR INTEIRO');
  assert(!/rampPolys/.test(cart),'os anéis não são mais cortados por todos os trechos de rampa');
  assert(/cava2ArestasDeRampa\(design\)/.test(cart),'as travessas vêm da mesma função da camada Recortada');
});
