/* Aba Cava — o ímã (snap) e o ORTO do GIS valem também no desenho da cava (pedido de 29/11/2026,
   print IMG_0316, com a janela "Snap e desenho ortogonal" aberta sobre a aba Cava: "snap tem que
   funcionar no modo Cava também"). O comportamento completo é conferido no aplicativo (roteiro de
   navegador); aqui ficam as regras do cálculo, com geometria sintética. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const fonte=fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8');
const ponte=fs.readFileSync(path.join(__dirname,'..','cava2-workspace.js'),'utf8');
const corpo=(n,src=fonte)=>{const i=src.lastIndexOf('function '+n+'('),f=src.indexOf('\n}\n',i);assert(i>0&&f>i,n);return src.slice(i,f+3);};

/* tela de 800 × 600 com 2 px por metro; o mundo (0;0) fica no meio */
function ambiente(){
  const c={Math,JSON,performance:{now:()=>0},setTimeout:()=>0};vm.createContext(c);
  vm.runInContext(`
    const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
    let escala=2, contexto=[], redesenhos=0;
    const cv={clientWidth:800,clientHeight:600};
    const W2S=(x,y)=>[400+x*escala, 300-y*escala], S2W=(sx,sy)=>({x:(sx-400)/escala, y:(300-sy)/escala});
    const visibilidade={cava:{on:true},pilha:{on:true}}, tipoDe=k=>k.indexOf("pilha")===0?"pilha":"cava";
    const objs={}; const alvos=()=>Object.keys(objs);
    const redesenha=()=>{redesenhos++;};
    let encaixeFonte=null, encaixeMarca=null, toqueEm=0, pinturaDoEncaixe=false;
    const ENCAIXE_PADRAO={on:false, vertice:true, meio:false, extremo:false, linha:true, centro:true, escopo:"todas", camadaAtiva:null, desenhoAtivo:true, orto:false};
    const encaixeCaixas=new WeakMap();
    ${corpo('opcoesDeEncaixe')}
    ${corpo('caixasDoCaminho')}
    ${corpo('distAoCaminho')}
    ${corpo('centroDoCaminho')}
    ${corpo('caminhosDeEncaixe')}
    ${corpo('encaixe')}
    ${corpo('resolveEntrada')}
    ${corpo('marcaEncaixe')}
    ${corpo('encaixeNaLinhaBase')}
    ${corpo('blocosQueAndamCom')}
    let cfg={on:true};
    encaixeFonte=()=>cfg;
    this.cfg=v=>{cfg=Object.assign({on:true},v||{});};
    this.semGis=()=>{encaixeFonte=null;const o=opcoesDeEncaixe();encaixeFonte=()=>cfg;return JSON.stringify(o);};
    this.opcoes=()=>JSON.stringify(opcoesDeEncaixe());
    this.poe=(o,ctx)=>{for(const k of Object.keys(objs))delete objs[k];Object.assign(objs,JSON.parse(o));contexto=JSON.parse(ctx||'[]');};
    const P=s=>{const o=JSON.parse(s||'{}');if(o.exclui)o.exclui=new Set(o.exclui);return o;};
    // (x, y) em metros + deslocamento em pixels da tela
    this.alvo=(x,y,dx,dy,op)=>{const s=W2S(x,y);return JSON.stringify(encaixe(s[0]+(dx||0),s[1]+(dy||0),P(op))||null);};
    this.entra=(x,y,dx,dy,op)=>{const s=W2S(x,y);return JSON.stringify(resolveEntrada(s[0]+(dx||0),s[1]+(dy||0),P(op)));};
    this.naBase=(Ps,x,y,dx,dy,toque)=>{const s=W2S(x,y);return JSON.stringify(encaixeNaLinhaBase(JSON.parse(Ps),s[0]+(dx||0),s[1]+(dy||0),toque)||null);};
    this.andam=k=>JSON.stringify([...blocosQueAndamCom(k)].sort());
    this.marca=()=>JSON.stringify(encaixeMarca&&{x:encaixeMarca.x,y:encaixeMarca.y,tipo:encaixeMarca.tipo});
    this.caixas=n=>{const L=[];for(let i=0;i<n;i++)L.push({x:i,y:Math.sin(i/7)*30});contexto=[{paths:[L],layerId:9}];return JSON.stringify(caixasDoCaminho(L).map(b=>[b[0],b[1]]));};
  `,c);
  return c;
}
const J=s=>JSON.parse(s);
const quad=(x0,y0,l)=>[{x:x0,y:y0},{x:x0+l,y:y0},{x:x0+l,y:y0+l},{x:x0,y:y0+l}];
/* um quadrado de referência do 2D (camada 7), de (100;0) a (160;60), e uma linha aberta (camada 8) */
const CTX=JSON.stringify([{paths:[quad(100,0,60)],closed:true,layerId:7},{paths:[[{x:-150,y:-100},{x:-90,y:-100},{x:-90,y:-40}]],closed:false,layerId:8},
  {paths:[[{x:0,y:120}]],point:true,layerId:8},{imageUrl:'x',bounds:[0,0,1,1]}]);
const DESENHO=JSON.stringify({pilha:{base:quad(-60,-60,120),design:{aneis:[{P:quad(-40,-40,80)},{P:quad(-60,-60,120)}],corredores:[]}}});

test('sem o GIS o ímã fica desligado; com ele, valem as opções lidas a cada toque',()=>{
  const A=ambiente();A.poe(DESENHO,CTX);
  assert.equal(J(A.semGis()).on,false);
  A.cfg({on:true,meio:true,escopo:'ativa'});
  const o=J(A.opcoes());assert.equal(o.on,true);assert.equal(o.meio,true);assert.equal(o.escopo,'ativa');assert.equal(o.vertice,true,'o que o GIS não informa fica no padrão');
  A.cfg({on:false});assert.equal(J(A.alvo(100,0,3,3)),null,'desligado: nada gruda');
});

test('vértice ganha da linha; sem vértice ao alcance vale o ponto mais próximo da linha; longe de tudo, nada',()=>{
  const A=ambiente();A.poe(DESENHO,CTX);A.cfg();
  assert.deepEqual(J(A.alvo(100,0,6,-5)),{x:100,y:0,tipo:'vértice'});
  const h=J(A.alvo(160,25,8,0));assert.equal(h.tipo,'linha');assert.equal(h.x,160);assert.equal(h.y,25);
  assert.equal(J(A.alvo(200,200,0,0)),null);
  assert.deepEqual(J(A.alvo(-60,60,5,5)),{x:-60,y:60,tipo:'vértice'},'o próprio desenho também é alvo');
  A.cfg({linha:false});assert.equal(J(A.alvo(160,25,8,0)),null,'linha desligada');
  A.cfg({vertice:false});assert.equal(J(A.alvo(100,0,6,-5)).tipo,'linha','vértice desligado: sobra a linha');
});

test('ponto médio, extremidade e centro só quando ligados; a tolerância é em pixels (15 no mouse, 22 no dedo)',()=>{
  const A=ambiente();A.poe(DESENHO,CTX);
  A.cfg();assert.equal(J(A.alvo(160,30,6,2)).tipo,'linha');
  A.cfg({meio:true});assert.deepEqual(J(A.alvo(160,30,6,2)),{x:160,y:30,tipo:'ponto médio'});
  A.cfg({vertice:false,linha:false,centro:false,extremo:true});
  assert.deepEqual(J(A.alvo(-150,-100,4,4)),{x:-150,y:-100,tipo:'extremidade'},'ponta da linha aberta');
  assert.equal(J(A.alvo(-90,-100,4,4)),null,'o vértice do meio da linha não é extremidade');
  assert.equal(J(A.alvo(100,0,4,4)),null,'polígono fechado não tem extremidade');
  A.cfg();assert.deepEqual(J(A.alvo(130,30,5,-4)),{x:130,y:30,tipo:'centro'},'centro do quadrado de referência');
  assert.deepEqual(J(A.alvo(0,120,5,5)),{x:0,y:120,tipo:'vértice'},'feição de ponto');
  A.cfg({centro:false,linha:false});assert.equal(J(A.alvo(130,30,5,-4)),null);
  A.cfg();
  assert.equal(J(A.alvo(100,0,-19,0)),null,'19 px no mouse: fora');
  assert.deepEqual(J(A.alvo(100,0,-19,0,JSON.stringify({toque:true}))),{x:100,y:0,tipo:'vértice'},'19 px no dedo: dentro');
});

test('alcance "só a camada ativa": as camadas do 2D que não são a ativa não atraem; o desenho só quando é ele a camada ativa',()=>{
  const A=ambiente();A.poe(DESENHO,CTX);
  A.cfg({escopo:'ativa',camadaAtiva:7,desenhoAtivo:false});
  assert.equal(J(A.alvo(100,0,5,5)).tipo,'vértice','a camada ativa atrai');
  assert.equal(J(A.alvo(-150,-100,3,3)),null,'outra camada do 2D não');
  assert.equal(J(A.alvo(-60,60,5,5)),null,'nem o desenho');
  A.cfg({escopo:'ativa',camadaAtiva:99,desenhoAtivo:true});
  assert.equal(J(A.alvo(-60,60,5,5)).tipo,'vértice','desenho ativo: atrai');
  assert.equal(J(A.alvo(100,0,5,5)),null);
});

test('arrasto de vértice: o bloco que anda não atrai, a linha do desenho que já estava ao alcance não segura, e a camada do 2D atrai sempre',()=>{
  const A=ambiente();
  // bloco de fora (pilha) e a continuação (pilha#1), cujo limite nasce a 5 m (10 px) da última linha do de fora
  A.poe(JSON.stringify({pilha:{base:quad(-60,-60,120),design:{aneis:[{P:quad(-40,-40,80)},{P:quad(-60,-60,120)}],corredores:[]}},
    'pilha#1':{paiDe:'pilha',base:quad(-35,-35,70),design:{aneis:[{P:quad(-35,-35,70)}],corredores:[]}},
    'pilha#2':{paiDe:'pilha#1',base:quad(-10,-10,20),design:{aneis:[{P:quad(-10,-10,20)}],corredores:[]}}}),CTX);
  A.cfg();
  assert.deepEqual(J(A.andam('pilha#1')),['pilha#1','pilha#2'],'o bloco arrastado e as continuações dele');
  assert.deepEqual(J(A.andam('pilha')),['pilha','pilha#1','pilha#2']);
  const op=JSON.stringify({exclui:['pilha#1','pilha#2'],partida:{x:-35,y:0}});
  // vértice em (−35; 0) do bloco de dentro, arrastado 2 m (4 px) para dentro: a linha do pai, a 5 m, estava ao alcance na partida
  assert.equal(J(A.alvo(-33,0,0,0,op)),null,'não salta para a última linha do bloco de fora');
  assert.equal(J(A.alvo(-33,0,0,0,JSON.stringify({exclui:['pilha#1','pilha#2']}))).tipo,'linha','(sem a partida ela atrairia)');
  // a linha desenhada do pai (a 25 m da partida) não estava ao alcance: atrai quando o vértice chega perto dela
  assert.deepEqual(J(A.alvo(-60,0,4,0,op)),{x:-60,y:0,tipo:'linha'});
  // o próprio bloco e a continuação não atraem
  assert.equal(J(A.alvo(-10,0,3,0,op)),null);
  // camada do 2D: atrai sempre, salvo o segmento sobre o qual o vértice já está
  assert.deepEqual(J(A.alvo(100,0,5,5,JSON.stringify({partida:{x:99,y:-1}}))),{x:100,y:0,tipo:'vértice'});
  assert.equal(J(A.alvo(130,0,0,6,JSON.stringify({partida:{x:120,y:0}}))),null,'deslizar sobre a mesma linha da referência não prende');
  assert.equal(J(A.alvo(100,0,4,4,JSON.stringify({partida:{x:100,y:0}}))),null,'nem o vértice de onde saiu, nem os dois lados que passam por ele');
  assert.deepEqual(J(A.alvo(160,0,-4,4,JSON.stringify({partida:{x:100,y:0}}))),{x:160,y:0,tipo:'vértice'},'mas o vértice seguinte da mesma referência atrai');
});

test('ORTO: o ponto fica no eixo da âncora; o ímã só afina a distância (cruzamento com a linha ou vértice alinhado)',()=>{
  const A=ambiente();A.poe(DESENHO,CTX);
  A.cfg({on:false,orto:true});
  let r=J(A.entra(50,8,0,0,JSON.stringify({ancora:{x:0,y:0},marca:false})));
  assert.deepEqual([r.x,r.y,r.grudou,r.tipo],[50,0,false,'ORTO horizontal']);
  r=J(A.entra(6,-70,0,0,JSON.stringify({ancora:{x:0,y:0},marca:false})));
  assert.deepEqual([r.x,r.y,r.tipo],[0,-70,'ORTO vertical']);
  r=J(A.entra(50,8,0,0,JSON.stringify({marca:false})));assert.deepEqual([r.x,r.y],[50,8],'sem âncora (1º ponto) não há eixo');
  A.cfg({on:true,orto:true});
  // âncora em (0; 20): eixo horizontal y = 20 cruza o lado oeste da referência em (100; 20)
  r=J(A.entra(97,26,0,0,JSON.stringify({ancora:{x:0,y:20},marca:false})));
  assert.deepEqual([r.x,r.y,r.grudou],[100,20,true]);assert.match(r.tipo,/^ORTO horizontal · linha$/);
  // o vértice (100; 0) está a 12 px do cursor, mas fora do eixo y = 6: não solta o eixo
  r=J(A.entra(100,6,-4,0,JSON.stringify({ancora:{x:0,y:6},marca:false})));
  assert.equal(r.y,6);assert.equal(r.x,100,'fica no cruzamento com o lado, não no vértice');
  // vértice alinhado com a âncora: gruda nele
  r=J(A.entra(100,0,-6,5,JSON.stringify({ancora:{x:0,y:0},marca:false})));
  assert.deepEqual([r.x,r.y],[100,0]);assert.match(r.tipo,/vértice/);
});

test('o R gruda no vértice (ou no meio do lado) da linha-base tocada; sem alvo ao alcance fica o ponto mais próximo, como antes',()=>{
  const A=ambiente();A.poe(DESENHO,CTX);const B=JSON.stringify(quad(-60,-60,120));
  A.cfg();assert.deepEqual(J(A.naBase(B,60,60,-7,6)),{x:60,y:60,tipo:'vértice'});
  assert.equal(J(A.naBase(B,60,0,3,0)),null,'no meio do lado, com o ponto médio desligado: nada');
  A.cfg({meio:true});assert.deepEqual(J(A.naBase(B,60,0,3,0)),{x:60,y:0,tipo:'ponto médio'});
  A.cfg({on:false});assert.equal(J(A.naBase(B,60,60,-7,6)),null);
  A.cfg();assert.equal(J(A.naBase(B,60,60,-19,0)),null);assert.equal(J(A.naBase(B,60,60,-19,0,true)).tipo,'vértice','dedo: 22 px');
});

test('caminho longo do 2D (curva de nível): o cursor só olha os trechos próximos e acha o mesmo alvo',()=>{
  const A=ambiente();A.poe('{}','[]');A.cfg({linha:false,centro:false});
  const caixas=J(A.caixas(1000));
  assert.equal(caixas[0][0],0);assert.equal(caixas.at(-1)[1],999,'cobre até o último ponto');
  for(let i=1;i<caixas.length;i++)assert.equal(caixas[i][0],caixas[i-1][1],'trechos encadeados: nenhum segmento fica de fora');
  for(const i of [0,47,48,49,500,998,999]){
    const y=Math.sin(i/7)*30,h=J(A.alvo(i,y,3,-2));
    assert(h&&h.tipo==='vértice'&&Math.abs(h.x-i)<1e-9&&Math.abs(h.y-y)<1e-9,'vértice '+i);
  }
});

test('o anel do ímã marca onde grudou e some quando não gruda',()=>{
  const A=ambiente();A.poe(DESENHO,CTX);A.cfg();
  A.entra(100,0,5,5);assert.deepEqual(J(A.marca()),{x:100,y:0,tipo:'vértice'});
  A.entra(300,-250,0,0);assert.equal(J(A.marca()),null);
  A.entra(100,0,5,5,JSON.stringify({marca:false}));assert.equal(J(A.marca()),null,'marca:false não mexe no anel');
  assert(/desenhaMarcaDeEncaixe\(\);/.test(corpo('redesenha')),'o anel é pintado no redesenho');
});

test('os toques da aba Cava passam pelo ímã: desenho do limite, R, seção e arrasto de vértices',()=>{
  const i=fonte.indexOf('cv.addEventListener("pointerdown", e=>{'),f=fonte.indexOf('cv.addEventListener("pointermove"',i),down=fonte.slice(i,f);
  assert(/const gD=resolveEntrada\(e\.offsetX, e\.offsetY, \{ancora:desenho\.pts\[desenho\.pts\.length-1\]\|\|null, toque:foiToque\(e\), pontos:desenho\.pts\.slice\(0,-1\)\}\);\s*desenho\.pts\.push\(\{x:gD\.x, y:gD\.y\}\);/.test(down),'vértice do limite');
  assert(/const gR=encaixeNaLinhaBase\(melhor\.base, e\.offsetX, e\.offsetY, foiToque\(e\)\);\s*if\(gR\)\{ p=\{x:gR\.x, y:gR\.y\}; marcaEncaixe\(gR\); \}/.test(down),'início da rampa');
  assert(/const gS=resolveEntrada\(e\.offsetX, e\.offsetY, \{ancora:\(secA && !secB\) \? secA : null, toque:foiToque\(e\)\}\)/.test(down),'seção A–A′');
  const j=fonte.indexOf('cv.addEventListener("pointerup"',f),move=fonte.slice(f,j);
  assert(/gA=resolveEntrada\(vsx, vsy, \{ancora:editando\.p0, partida:editando\.p0, toque:foiToque\(e\), exclui:exA, fixa:true\}\)/.test(move),'vértice de crista/pé: quem gruda é o vértice');
  assert(/gB=resolveEntrada\(e\.offsetX, e\.offsetY, \{ancora:origem, partida:origem, toque:foiToque\(e\), exclui:exB, fixa:true\}\)/.test(move),'vértice da linha-base');
  assert(/editando\.exclui\|\|\(editando\.exclui=blocosQueAndamCom\(editando\.alvo\)\)/.test(move),'o bloco arrastado e as continuações não atraem');
  assert(/hover=\{x:gD\.x, y:gD\.y\};/.test(move),'a prévia do traçado já vai até o alvo');
  // o dedo parado chega aos comandos como "mouse": a hora do último toque decide a tolerância
  assert(/for\(const tipo of \["pointerdown","pointerup"\]\) cv\.addEventListener\(tipo, e=>\{ if\(e\.pointerType==="touch" \|\| e\.pointerType==="pen"\) toqueEm=performance\.now\(\); \}, true\);/.test(fonte));
  assert(/setSnapSource\(f\)\{encaixeFonte=typeof f==="function"\?f:null;return !!encaixeFonte;\}/.test(fonte),'o GIS entrega as opções por função');
  assert(/if\(e\.key==="F8" && !e\.repeat[^\n]*\n\s*e\.preventDefault\(\); window\.dispatchEvent\(new CustomEvent\("cava2:toggle-ortho"\)\); return;/.test(fonte),'F8 dentro da aba pede o ORTO ao GIS');
});

test('a ponte entrega ao motor as opções da janela "Snap e desenho ortogonal" e a camada de cada item de referência',()=>{
  const c={};vm.createContext(c);
  vm.runInContext(`let S={snapOn:true,snapVtxOn:true,snapMidOn:false,snapEndOn:true,snapNearOn:false,snapCenterOn:true,snapEscopo:'todas',orthoOn:true};
    let ativa=null,desenho={id:'d1'};const activeLayer=()=>ativa,desenhoAtual=()=>desenho;
    ${corpo('opcoesDoImaParaACava',ponte)}
    this.le=(s,a)=>{Object.assign(S,JSON.parse(s||'{}'));ativa=a?JSON.parse(a):null;return JSON.stringify(opcoesDoImaParaACava());};`,c);
  assert.deepEqual(J(c.le()),{on:true,vertice:true,meio:false,extremo:true,linha:false,centro:true,escopo:'todas',camadaAtiva:null,desenhoAtivo:true,orto:true});
  let o=J(c.le('{"snapOn":false,"snapEscopo":"ativa"}','{"id":7}'));
  assert.equal(o.on,false);assert.equal(o.escopo,'ativa');assert.equal(o.camadaAtiva,7);assert.equal(o.desenhoAtivo,false,'camada ativa é outra: o desenho não é alvo');
  o=J(c.le('{}','{"id":3,"_cava2DesignId":"d1"}'));assert.equal(o.desenhoAtivo,true,'a camada ativa é a Bruta deste desenho');
  o=J(c.le('{}','{"id":4,"_cava2CutOf":"d1"}'));assert.equal(o.desenhoAtivo,true,'ou a Interseção dele');
  assert(/try\{api\(\)\?\.setSnapSource\?\.\(opcoesDoImaParaACava\);\}/.test(ponte),'entregue quando o motor carrega');
  assert(/addEventListener\('cava2:toggle-ortho',\(\)=>\{try\{window\.GeoMineOrtho\?\.set\(!S\.orthoOn\);\}catch\(_\)\{\}\}\)/.test(ponte));
  assert(/const item=\{paths:\[P\],layerId:c\.L\.id,/.test(ponte),'cada item de contexto leva a camada de onde veio');
});
