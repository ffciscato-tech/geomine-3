/* Régua › 2 pontos sobre linhas: dois pontos da MESMA linha medem pelo traço, não pela corda.
   (28/11/2026: a camada da Cava/DCE era regravada entre os dois toques, a régua deixava de
   reconhecer a mesma feição e a declividade saía pela corda reta — 14,2 % numa rampa de 12 %.)
   Só geometria sintética. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const fonte=fs.readFileSync(path.join(__dirname,'..','src','core','parts','09-measurement-properties-cad.js'),'utf8');
const corpo=nome=>{const i=fonte.indexOf('function '+nome+'('),f=fonte.indexOf('\n}\n',i);assert(i>0&&f>i,nome);return fonte.slice(i,f+3);};

const ctx={};vm.createContext(ctx);
vm.runInContext(corpo('measCaminhoNoTraco')+';this.caminho=measCaminhoNoTraco;',ctx);
const caminho=ctx.caminho;
/* linha em L: 30 m para leste, 40 m para norte */
const L=[[0,0],[10,0],[20,0],[30,0],[30,10],[30,20],[30,30],[30,40]];

test('pelo traço: a distância acompanha a curva (a corda encurtaria e inflaria a declividade)',()=>{
  // P1 a 5 m do começo, P2 a 15 m depois do canto: 25 m + 15 m pelo traço; a corda teria 29,2 m
  const A={segIndex:0,t:.5},B={segIndex:4,t:.5};
  assert(Math.abs(caminho(L,A,B)-40)<1e-9);
  assert(Math.abs(caminho(L,B,A)-40)<1e-9,'a ordem dos pontos não muda a distância');
  const corda=Math.hypot(30-5,15-0);assert(corda<30,'a corda é bem mais curta');
  // rampa de 12 % pelo traço: 4,8 m em 40 m; pela corda daria 16,5 %
  assert(Math.abs(100*4.8/caminho(L,A,B)-12)<1e-9);assert(100*4.8/corda>16);
});
test('feição regravada depois do toque: vale o ponto do traço mais próximo da coordenada tocada',()=>{
  // os índices guardados não servem mais (a linha foi regerada com outra amostragem); a coordenada serve
  const nova=[[0,0],[7,0],[15,0],[22,0],[30,0],[30,13],[30,27],[30,40]];
  const A={segIndex:0,t:.5,confia:false,xy:[5,0.02]},B={segIndex:4,t:.5,confia:false,xy:[30.03,15]};
  assert(Math.abs(caminho(nova,A,B)-40)<1e-6);
  // um ponto confiável (tocado depois da regravação) e outro não: os dois caem no mesmo traço
  assert(Math.abs(caminho(nova,A,{segIndex:5,t:2/14})-40)<1e-6);
  // sem coordenada, fica o que foi guardado no toque
  assert(Math.abs(caminho(L,{segIndex:0,t:.5,confia:false},{segIndex:4,t:.5,confia:false})-40)<1e-9);
});
test('pontos repetidos no traço (quina da borda de dentro da rampa) não quebram a conta',()=>{
  const q=[[0,0],[10,0],[10,0],[10,0],[10,10]];
  assert(Math.abs(caminho(q,{segIndex:0,t:.5},{segIndex:3,t:.5})-10)<1e-9);
  assert(Math.abs(caminho(q,{confia:false,xy:[5,0]},{confia:false,xy:[10,5]})-10)<1e-9);
  assert(Number.isNaN(caminho([[0,0]],{segIndex:0,t:0},{segIndex:0,t:0})),'linha de um ponto só não tem traço');
});
test('mesma linha = mesma camada, mesmo índice de feição e mesmo anel — não o mesmo objeto',()=>{
  const m=corpo('measDistAoLongo');
  assert(!/A\.f\s*!==\s*B\.f/.test(m),'não compara mais o objeto da feição');
  assert(/A\.idx\s*!==\s*B\.idx/.test(m)&&/A\.L\.id\s*===\s*B\.L\.id/.test(m));
  assert(/L\.features\[B\.idx\]/.test(m),'usa a feição que está na camada agora');
  // com a função real e uma camada regravada entre os toques
  const c={};vm.createContext(c);
  vm.runInContext('const S={workCRS:"X"};const toWGS=(crs,x,y)=>[x,y];const fromWGS=(crs,x,y)=>[x,y];'
    +corpo('measCaminhoNoTraco')+corpo('measDistAoLongo')+';this.dist=measDistAoLongo;',c);
  const f1={geom:L.map(p=>p.slice())},f2={geom:L.map(p=>p.slice())};          // f2: a mesma linha, objeto novo
  const camada={id:'c1',crs:'X',features:[f1]};
  const P1={L:camada,f:f1,idx:0,ringIndex:0,segIndex:0,t:.5,latlng:{lng:5,lat:0}};
  camada.features=[f2];                                                       // regravada
  const P2={L:camada,f:f2,idx:0,ringIndex:0,segIndex:4,t:.5,latlng:{lng:30,lat:15}};
  assert(Math.abs(c.dist(P1,P2)-40)<1e-9,'continua medindo pelo traço');
  // camada recriada com o mesmo id também vale; outra feição ou outra camada, não
  assert(Math.abs(c.dist({...P1,L:{id:'c1',crs:'X',features:[f1]}},P2)-40)<1e-9);
  assert(Number.isNaN(c.dist(P1,{...P2,idx:1})));
  assert(Number.isNaN(c.dist(P1,{...P2,L:{id:'c2',crs:'X',features:[f2]}})));
});
