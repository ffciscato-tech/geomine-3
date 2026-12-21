/* Cava/DCE — MODO AMPLO do arrasto de vértice com lado congelado (21/12/2026, "quando eu mexo … fica bloqueado,
   e eu vejo que tem espaço"). Depois que os modos exatos e o modo firme recusam, o arrasto tenta de novo com a
   conta ampla das faces, que não desiste em dois casos que não eram falta de espaço:
   1) a aresta curta que some entre dois lados quase paralelos (o canto corre ao longo do lado);
   2) numa berma, a aresta sem paralela na linha vizinha (corda de uma berma em cunha) acompanha a vizinha em vez
      de ficar parada e ser atropelada.
   O que o modo amplo aceita passa por duas conferências a mais: nenhuma aresta ao contrário e nenhum talude mais
   íngreme do que era. O modo firme (o que ele aceita) não muda.
   Só formas sintéticas, em coordenadas neutras.
   uso: MOTOR=caminho/do/cava-pilha-v106.html node --test este-arquivo  (sem MOTOR: o motor ao lado) */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const fonte=fs.readFileSync(process.env.MOTOR||path.join(__dirname,'cava-pilha-v106.html'),'utf8');
const iF=fonte.indexOf('function apoiosFirmes('),f0=fonte.indexOf('function pesosDaRampa(',iF);
const iG=fonte.indexOf('function arestaInvertida('),fG=fonte.indexOf('let motivoDasFaces',iG);
assert(iF>0&&f0>iF&&iG>0&&fG>iG);
const ctx={};vm.createContext(ctx);
vm.runInContext(`const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),rad=g=>g*Math.PI/180;
  function distAoAnel(P,q){let m=1e30;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],dx=b.x-a.x,dy=b.y-a.y,L2=dx*dx+dy*dy;
    const t=L2<1e-12?0:clamp(((q.x-a.x)*dx+(q.y-a.y)*dy)/L2,0,1);m=Math.min(m,Math.hypot(q.x-(a.x+t*dx),q.y-(a.y+t*dy)));}return m;}
  ${fonte.slice(iF,f0)};${fonte.slice(iG,fG)};this.api={projetaLinhasDaFace,arestaInvertida,taludeMaisIngreme};`,ctx);
const {projetaLinhasDaFace:projeta,arestaInvertida,taludeMaisIngreme}=ctx.api;
const D=15;
const area=P=>P.reduce((s,a,i)=>s+a.x*P[(i+1)%P.length].y-P[(i+1)%P.length].x*a.y,0)/2;
const lado=(a,b,q)=>((b.x-a.x)*(q.y-a.y)-(b.y-a.y)*(q.x-a.x))/(Math.hypot(b.x-a.x,b.y-a.y)||1);
function cruza(P0){
  const P=P0.filter((q,i)=>Math.hypot(q.x-P0[(i+1)%P0.length].x,q.y-P0[(i+1)%P0.length].y)>1e-4),n=P.length;
  for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){if(i===0&&j===n-1)continue;
    const a=P[i],b=P[(i+1)%n],c=P[j],e=P[(j+1)%n],c1=lado(a,b,c),e1=lado(a,b,e),a1=lado(c,e,a),b1=lado(c,e,b);
    if(c1*e1<0&&a1*b1<0&&Math.min(Math.abs(c1),Math.abs(e1),Math.abs(a1),Math.abs(b1))>1e-6)return true;}
  return false;
}
/* afastamento exato para dentro de um anel anti-horário (encontro das paralelas), com os mesmos identificadores */
function afasta(G,d){
  const n=G.length,L=G.map((a,i)=>{const b=G[(i+1)%n],l=Math.hypot(b.x-a.x,b.y-a.y),ux=(b.x-a.x)/l,uy=(b.y-a.y)/l;return {x:a.x-d*uy,y:a.y+d*ux,ux,uy};});
  return G.map((q,i)=>{const v=L[(i+n-1)%n],w=L[i],det=v.ux*w.uy-v.uy*w.ux,t=((w.x-v.x)*w.uy-(w.y-v.y)*w.ux)/det;return {x:v.x+t*v.ux,y:v.y+t*v.uy,si:q.si};});
}
/* cada aresta (≥ 5 cm) da linha tem de estar a d de uma aresta paralela da guia */
function desvioDoTalude(linha,guia,d=D){
  let pior=0;
  for(let i=0;i<linha.length;i++){
    const a=linha[i],b=linha[(i+1)%linha.length],L=Math.hypot(b.x-a.x,b.y-a.y);if(L<.05)continue;
    const ux=(b.x-a.x)/L,uy=(b.y-a.y)/L;let m=Infinity;
    for(let j=0;j<guia.length;j++){
      const c=guia[j],e=guia[(j+1)%guia.length],l=Math.hypot(e.x-c.x,e.y-c.y);if(l<1e-6)continue;
      const vx=(e.x-c.x)/l,vy=(e.y-c.y)/l;if(ux*vx+uy*vy<.9999999)continue;
      m=Math.min(m,Math.max(...[a,b].map(q=>Math.abs(((q.x-c.x)*(-vy)+(q.y-c.y)*vx)-d))));
    }
    pior=Math.max(pior,m);
  }
  return pior;
}
const pts=(...xy)=>xy.map(([x,y,si])=>si==null?{x,y}:{x,y,si});
const g2r=g=>g*Math.PI/180;

test('aresta curta que some entre dois lados quase paralelos: o firme recusa, o amplo fecha com o talude exato',()=>{
  // lado de cima da guia (da direita para a esquerda): lado longo a 180°, pedaço de 12 m a 187°, lado longo a 180,6°
  const K1={x:250,y:200},K2={x:K1.x+12*Math.cos(g2r(187)),y:K1.y+12*Math.sin(g2r(187))},
    fim=K=>({x:0,y:K.y-K.x*Math.tan(g2r(.6))});
  const guia=K=>pts([0,0,0],[400,0,1],[400,200,2],[K1.x,K1.y,3],[K.x,K.y,4],[fim(K).x,fim(K).y,5]);
  const g0=guia(K2),l0=afasta(g0,D);
  assert(desvioDoTalude(l0,g0)<1e-9&&!cruza(l0),'a linha de partida é o afastamento exato da guia');
  // o vértice do fim do pedaço é arrastado ao longo dele até 5 cm do outro: na linha de dentro o pedaço some
  const K=({x:K1.x+.05*Math.cos(g2r(187)),y:K1.y+.05*Math.sin(g2r(187))}),g1=guia(K);
  assert.equal(projeta(g0,g1,l0,l0.map(q=>({...q})),D,false,true),null,'modo firme: recusa (as vizinhas do pedaço que some são quase paralelas)');
  const r=projeta(g0,g1,l0,l0.map(q=>({...q})),D,false,2);
  assert(r,'modo amplo: a conta fecha');
  assert.equal(r.length,l0.length,'nenhum vértice criado nem apagado');
  assert(!cruza(r)&&area(r)>0,'linha sem cruzamento nem dobra');
  assert(desvioDoTalude(r,g1)<1e-6,'toda aresta a 15 m da guia: '+desvioDoTalude(r,g1));
  assert(Math.hypot(r[3].x-r[4].x,r[3].y-r[4].y)<1e-6,'as duas pontas do pedaço que sumiu ficam no mesmo canto');
  for(const i of [0,1,2])assert(Math.hypot(r[i].x-l0[i].x,r[i].y-l0[i].y)<1e-9,'onde a guia não mudou, a linha não sai do lugar');
});

test('berma em cunha: a corda sem paralela acompanha a linha vizinha (amplo) em vez de ficar parada (firme)',()=>{
  // guia: quadrado de 100 m. Linha de dentro: 5 m de berma nos lados e embaixo; em cima, uma corda torta
  // (berma de 3 m a 4 m), sem paralela na guia. O lado de cima da guia desce 2 m.
  const g0=pts([0,0,0],[100,0,1],[100,100,2],[0,100,3]),g1=pts([0,0,0],[100,0,1],[100,98,2],[0,98,3]);
  const l0=pts([5,5,10],[95,5,11],[95,97,12],[5,96,13]);
  const firme=projeta(g0,g1,l0,l0.map(q=>({...q})),5,true,true),amplo=projeta(g0,g1,l0,l0.map(q=>({...q})),5,true,2);
  assert(firme&&amplo);
  // firme: a corda fica onde estava (a berma ali encolhe de 3–4 m para 1–2 m; mais 2 m e a vizinha passava por cima)
  assert(Math.abs(firme[2].y-97)<1e-9&&Math.abs(firme[3].y-96)<1e-9,'firme: a corda não anda');
  // amplo: a corda desce os mesmos 2 m da linha vizinha e a largura da berma se conserva (3 m e 4 m)
  assert(Math.abs(amplo[2].y-95)<1e-9&&Math.abs(amplo[3].y-94)<1e-9,'amplo: a corda acompanha: '+JSON.stringify(amplo.slice(2)));
  assert(Math.abs(amplo[2].x-95)<1e-9&&Math.abs(amplo[3].x-5)<1e-9,'os lados paralelos continuam a 5 m');
  for(const i of [0,1])assert(Math.hypot(amplo[i].x-l0[i].x,amplo[i].y-l0[i].y)<1e-9,'onde a vizinha não mudou, nada sai do lugar');
  // lado da vizinha que não mudou: nem a corda se move
  const parado=projeta(g0,g0.map(q=>({...q})),l0,l0.map(q=>({...q})),5,true,2);
  assert(parado.every((q,i)=>q.x===l0[i].x&&q.y===l0[i].y),'vizinha parada: linha idêntica');
  // entre as duas linhas de um talude a aresta sem paralela continua parada, como no modo firme
  const talude=projeta(g0,g1,l0,l0.map(q=>({...q})),5,false,2);
  assert(talude&&Math.abs(talude[3].y-96)<1e-9&&Math.abs(talude[2].y-97)<1e-9,'talude: a aresta sem paralela não é levada');
});

test('conferências do que é novo: aresta ao contrário e talude mais íngreme são recusados',()=>{
  const anel=(z,tp,P)=>({z,tp,P});
  const fora=pts([0,0],[100,0],[100,100],[0,100]),dentro=d=>pts([d,d],[100-d,d],[100-d,100-d],[d,100-d]);
  const prm={face:45},faixa={lo:1,hi:1};            // talude de 10 m de altura a 45°: 10 m em planta
  const antes={aneis:[anel(10,'crista',dentro(10)),anel(0,'pe',fora)]};
  assert.equal(taludeMaisIngreme(antes,{aneis:[anel(10,'crista',dentro(10)),anel(0,'pe',fora)]},faixa,prm),null,'igual: passa');
  assert.equal(taludeMaisIngreme(antes,{aneis:[anel(10,'crista',dentro(12)),anel(0,'pe',fora)]},faixa,prm),null,'mais longe (berma maior): passa');
  const aperta=dentro(10);aperta[2]={x:93,y:93};
  const r=taludeMaisIngreme(antes,{aneis:[anel(10,'crista',aperta),anel(0,'pe',fora)]},faixa,prm);
  assert(r&&r.tipo==='íngreme','um canto 3 m mais perto da linha de baixo: recusa');
  // onde o talude já era menor que a medida (junto da pista), vale não apertar mais do que estava
  const jaPerto={aneis:[anel(10,'crista',aperta),anel(0,'pe',fora)]};
  assert.equal(taludeMaisIngreme(jaPerto,{aneis:[anel(10,'crista',aperta.map(q=>({...q}))),anel(0,'pe',fora)]},faixa,prm),null,'como estava: passa');
  // aresta ao contrário
  const vira=dentro(10);[vira[0],vira[1]]=[vira[1],vira[0]];
  assert(arestaInvertida(antes,{aneis:[anel(10,'crista',vira),anel(0,'pe',fora)]},faixa),'aresta que sai ao contrário: recusa');
  assert.equal(arestaInvertida(antes,{aneis:[anel(10,'crista',dentro(12)),anel(0,'pe',fora)]},faixa),null,'linha só deslocada: passa');
});
