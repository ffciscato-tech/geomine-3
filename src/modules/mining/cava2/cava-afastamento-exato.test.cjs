/* Cava/DCE — afastamento exato entre as linhas (28/11/2026, prints IMG_0307/0308: "tem que ter
   sempre a equivalência, o offset certinho, respeitando o ângulo de talude e os vértices; não
   pode inventar nada"). Toda aresta da linha afastada é paralela a uma aresta da linha de origem,
   na distância pedida — também quando uma aresta curta some, quando um braço estreito fecha e
   quando a linha traz vértices coincidentes. Só formas sintéticas. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const fonte=fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8');
const i0=fonte.indexOf('function dedup('),f0=fonte.indexOf('function ganchoCorredor(',i0);assert(i0>0&&f0>i0);
const ctx={};vm.createContext(ctx);
vm.runInContext('const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));'+fonte.slice(i0,f0)+';this.api={offsetU,limpaAfastamento,garanteDentro,areaAssinada,segInt};',ctx);
const A=ctx.api;
const P=(...xy)=>xy.map(([x,y],i)=>({x,y,si:i}));
/* maior desvio: cada aresta de O (>= 0,3 m) contra as paralelas de S à distância d */
function desvio(O,S,d){
  let pior=0;
  for(let j=0;j<O.length;j++){
    const a=O[j],b=O[(j+1)%O.length],L=Math.hypot(b.x-a.x,b.y-a.y);if(L<0.3)continue;
    const ux=(b.x-a.x)/L,uy=(b.y-a.y)/L,mx=(a.x+b.x)/2,my=(a.y+b.y)/2;let m=1e9;
    for(let q=0;q<S.length;q++){const c=S[q],e=S[(q+1)%S.length],l=Math.hypot(e.x-c.x,e.y-c.y);if(l<1e-6)continue;
      const vx=(e.x-c.x)/l,vy=(e.y-c.y)/l;if(ux*vx+uy*vy<0.999999)continue;
      m=Math.min(m,Math.abs(Math.abs((mx-c.x)*vy-(my-c.y)*vx)-d));}
    pior=Math.max(pior,m);
  }
  return pior;
}
const cruza=O=>{for(let i=0;i<O.length;i++)for(let j=i+2;j<O.length;j++){if(i===0&&j===O.length-1)continue;if(A.segInt(O[i],O[(i+1)%O.length],O[j],O[(j+1)%O.length]))return true;}return false;};

test('aresta curta que some: as vizinhas se encontram no ponto exato, sem gancho',()=>{
  // retângulo com um chanfro de 4 m num canto; afastar 10 m faz o chanfro sumir
  const S=P([0,0],[200,0],[200,96],[196,100],[0,100]);
  const O=A.offsetU(S,-10);
  assert(O.length>=4&&!cruza(O));
  assert(desvio(O,S,10)<1e-6,'toda aresta paralela à de origem, a 10 m');
  // o canto novo é o encontro das paralelas do lado direito e do lado de cima
  assert(O.some(q=>Math.abs(q.x-190)<1e-6&&Math.abs(q.y-90)<1e-6),JSON.stringify(O.map(q=>[+q.x.toFixed(2),+q.y.toFixed(2)])));
  assert(Math.abs(A.areaAssinada(O)-180*80)<1e-6);
});

test('braço estreito que fecha: fica a parte que cabe, com a ponta no encontro das paralelas',()=>{
  // corpo 200×100 com um braço triangular para a direita (base 60 m, comprimento 150 m)
  const S=P([0,0],[200,0],[200,20],[350,50],[200,80],[200,100],[0,100]);
  const O=A.offsetU(S,-12);
  assert(!cruza(O));assert(desvio(O,S,12)<1e-6);
  // o braço continua existindo, mais curto: a ponta fica no eixo dele (y = 50)
  const ponta=O.reduce((m,q)=>q.x>m.x?q:m,O[0]);
  assert(Math.abs(ponta.y-50)<1e-6&&ponta.x>250&&ponta.x<340,'ponta do braço em '+JSON.stringify([ponta.x,ponta.y]));
  // afastando mais do que a meia-largura do braço na base, ele some inteiro e o corpo fica exato
  const O2=A.offsetU(S,-40);
  assert(!cruza(O2));assert(desvio(O2,S,40)<1e-6);
  assert(Math.max(...O2.map(q=>q.x))<=160+1e-6,'sem resto de braço');
});

test('vértices coincidentes são um canto só: a linha seguinte continua paralela',()=>{
  const S=P([0,0],[200,0],[200,100],[0,100]);
  // o mesmo retângulo com dois vértices repostos em cima do canto (200,100)
  const D=[S[0],S[1],{x:200,y:100,si:2},{x:200,y:100,si:7},{x:200,y:100,si:8},S[3]];
  const O=A.offsetU(D,-10);
  assert(desvio(O,S,10)<1e-6);
  assert(O.every(q=>Math.abs(q.x-10)<1e-6||Math.abs(q.x-190)<1e-6),'nenhum ponto fora das paralelas');
  assert(O.filter(q=>Math.abs(q.x-190)<1e-6&&Math.abs(q.y-90)<1e-6).length>=1);
  assert(Math.abs(A.areaAssinada(O)-180*80)<1e-6);
});

/* 20/12/2026 — sobra do pedido "qualquer movimento que eu faça distorce o ângulo de talude e a
   largura da berma": uma aresta que QUASE some no afastamento fica com 1 ou 2 cm. O lado seguinte
   saía da primeira ponta dela e deixava de ser paralelo ao lado de origem (4 mm em 125 m); com um
   vértice do limite a poucos metros do canto, a conferência reprovava o cálculo exato e o de antes
   deixava um bico de 3 m na crista. */
// maior aresta que volta sobre a anterior (bico): 0 quando não há
const bico=O=>{let m=0;for(let i=0;i<O.length;i++){const p=O[(i+O.length-1)%O.length],q=O[i],r=O[(i+1)%O.length],
  l1=Math.hypot(q.x-p.x,q.y-p.y),l2=Math.hypot(r.x-q.x,r.y-q.y);if(Math.min(l1,l2)<0.05)continue;
  if(((q.x-p.x)*(r.x-q.x)+(q.y-p.y)*(r.y-q.y))/(l1*l2)<-0.9)m=Math.max(m,Math.min(l1,l2));}return m;};
// polígono convexo: lado longo, aresta curta entre giros de 13,8° e 40,67°, e o resto do contorno
function anelComArestaQueQuaseSome(dist,sobra,comVerticeVizinho){
  const g1=13.8,g2=40.67,curta=dist*(Math.tan(g1*Math.PI/360)+Math.tan(g2*Math.PI/360))+sobra;
  let x=1000,y=2000,az=0;const pts=[{x,y}];
  const anda=(L,giro)=>{x+=L*Math.cos(az*Math.PI/180);y+=L*Math.sin(az*Math.PI/180);az+=giro;pts.push({x,y});};
  anda(120,g1);anda(curta,g2);
  if(comVerticeVizinho)anda(2.59,0);            // vértice do limite a 2,59 m do canto, no mesmo lado
  anda(comVerticeVizinho?137.41:140,60);anda(150,70);
  return pts.map((q,i)=>({x:+q.x.toFixed(4),y:+q.y.toFixed(4),si:i}));
}
test('aresta que quase some (fica com 1 cm): os lados seguintes continuam paralelos exatos, sem bico',()=>{
  for(const vizinho of [false,true])for(const sobra of [0.012,0.02,0.004]){
    const S=anelComArestaQueQuaseSome(15.4,sobra,vizinho),O=A.offsetU(S,-15.4),rotulo=JSON.stringify({vizinho,sobra});
    assert(O.length>=4&&!cruza(O),rotulo);
    assert(desvio(O,S,15.4)<1e-6,'toda aresta paralela à de origem, a 15,4 m '+rotulo+' desvio '+desvio(O,S,15.4));
    assert.equal(bico(O),0,'nenhuma aresta volta sobre a anterior '+rotulo);
    // a linha seguinte (a berma, 5 m para dentro) nasce desta e também é exata
    const O2=A.offsetU(O,-5);
    assert(!cruza(O2)&&desvio(O2,O,5)<1e-6&&bico(O2)===0,'segunda linha exata '+rotulo);
  }
});

test('sem cruzamento não há o que limpar; com cruzamento só fica o laço do lado certo',()=>{
  assert.equal(A.limpaAfastamento(P([0,0],[10,0],[10,10],[0,10]),1),null);
  // laço em oito: o lobo grande (anti-horário) fica, o pequeno (invertido) sai
  const oito=[{x:0,y:0},{x:100,y:0},{x:100,y:100},{x:120,y:120},{x:120,y:100},{x:0,y:100}].map((q,i)=>({...q,si:i}));
  const L=A.limpaAfastamento(oito,1);
  assert(L&&!cruza(L)&&A.areaAssinada(L)>9000,'ficou o lobo grande');
  assert(L.every(q=>q.x<=110+1e-6));
});

test('linha que já está certa não é tocada pela guarda (a ponta de um braço não é "bico")',()=>{
  const fora=P([0,0],[200,0],[200,20],[350,50],[200,80],[200,100],[0,100]);
  const dentro=A.offsetU(fora,-5);
  const G=A.garanteDentro(fora,dentro,0.3);
  assert.equal(G,dentro,'devolvida como veio');
  assert(G.some(q=>q.x>300),'a ponta do braço continua');
});
