/* Cava/DCE — vértice ao lado de linha congelada tem de poder ser movido (21/12/2026, print IMG_1058:
   "devo poder mexer aqui, está travado, sempre tenho que poder mexer os vértices").
   A conta que mantém o talude ao arrastar (projetaLinhasDaFace) desistia por motivos numéricos — alças
   coincidentes num canto, trecho reto feito de pedaços, aresta curta que some — e o arrasto era recusado com
   "não há espaço para manter o ângulo e a continuidade das bancadas". O modo firme resolve os mesmos apoios
   sem desistir: talude exato, nenhum vértice criado, nada sai do lugar onde a guia não mudou.
   Só formas sintéticas, em coordenadas neutras.
   uso: MOTOR=caminho/do/cava-pilha-v106.html node --test este-arquivo  (sem MOTOR: o motor ao lado) */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const fonte=fs.readFileSync(process.env.MOTOR||path.join(__dirname,'cava-pilha-v106.html'),'utf8');
const iF=fonte.indexOf('function apoiosFirmes('),iP=fonte.indexOf('function projetaLinhasDaFace('),f0=fonte.indexOf('function pesosDaRampa(',iP);
assert(iP>0&&f0>iP);
const ctx={};vm.createContext(ctx);
vm.runInContext('const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));'+fonte.slice(iF>0&&iF<iP?iF:iP,f0)+';this.api={projetaLinhasDaFace};',ctx);
const projeta=ctx.api.projetaLinhasDaFace;
const D=15;                                    // afastamento do talude (para dentro, anel anti-horário)
const area=P=>P.reduce((s,a,i)=>s+a.x*P[(i+1)%P.length].y-P[(i+1)%P.length].x*a.y,0)/2;
const lado=(a,b,q)=>((b.x-a.x)*(q.y-a.y)-(b.y-a.y)*(q.x-a.x))/(Math.hypot(b.x-a.x,b.y-a.y)||1);
function cruza(P0){
  const P=P0.filter((q,i)=>Math.hypot(q.x-P0[(i+1)%P0.length].x,q.y-P0[(i+1)%P0.length].y)>1e-4),n=P.length;
  for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){if(i===0&&j===n-1)continue;
    const a=P[i],b=P[(i+1)%n],c=P[j],e=P[(j+1)%n],c1=lado(a,b,c),e1=lado(a,b,e),a1=lado(c,e,a),b1=lado(c,e,b);
    if(c1*e1<0&&a1*b1<0&&Math.min(Math.abs(c1),Math.abs(e1),Math.abs(a1),Math.abs(b1))>1e-6)return true;}
  return false;
}
/* cada aresta (≥ 5 cm) da linha tem de estar a D de uma aresta paralela da guia que a cobre */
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
/* o campo suave do motor leva tudo um pouco, cada ponto de um jeito: aqui, um empurrão diferente por ponto */
const levada=(L,amp=.03)=>L.map((q,i)=>({...q,x:q.x+amp*Math.sin(1.7*i+.3),y:q.y+amp*Math.cos(2.3*i+.9)}));

test('canto com alças coincidentes e trecho reto feito de pedaços: o vértice anda e o talude fica exato',()=>{
  // guia: quadrado de 100 m; o canto (100,100) é arrastado para (104,103)
  const g0=pts([0,0,0],[100,0,1],[100,100,2],[0,100,3]),g1=pts([0,0,0],[100,0,1],[104,103,2],[0,100,3]);
  // linha de dentro a 15 m: o canto de cima à direita tem três alças a 5 µm (pontos da pista repostos no canto)
  // e os lados de cima e da direita são feitos de pedaços (pontos sem alça onde a pista encosta)
  const l0=pts([15,15,0],[85,15,1],[85,40],[85,62],[85,85-5e-6],[85,85,2],[85-5e-6,85],[60,85],[33,85],[15,85,3]);
  const r=projeta(g0,g1,l0,levada(l0),D,false,true);
  assert(r,'a conta fecha (antes: recusava o arrasto)');
  assert.equal(r.length,l0.length,'nenhum vértice criado nem apagado');
  assert(!cruza(r)&&area(r)>0,'linha sem cruzamento nem dobra');
  assert(desvioDoTalude(r,g1)<1e-6,'toda aresta a 15 m da guia: '+desvioDoTalude(r,g1));
  // as três alças do canto continuam num ponto só, no encontro das duas paralelas
  for(const i of [4,6])assert(Math.hypot(r[i].x-r[5].x,r[i].y-r[5].y)<1e-4,'alças do canto juntas');
  // os pedaços de cada lado continuam numa reta só
  for(const [a,m,b] of [[1,2,5],[1,3,5],[5,7,9],[5,8,9]])assert(Math.abs(lado(r[a],r[b],r[m]))<1e-6,'trecho reto continua reto');
  // onde a guia não mudou, a linha não sai do lugar (nem um mícron: nada é levado pelo campo)
  assert(Math.hypot(r[0].x-l0[0].x,r[0].y-l0[0].y)<1e-9,'canto longe do arrasto intocado');
});

test('aresta curta que some com o movimento: o canto vira o encontro das vizinhas, sem dobra',()=>{
  // guia com um chanfro de 20 m no canto; na linha de dentro (15 m) o chanfro tem 11,2 m de cateto.
  // O canto da guia é puxado até o chanfro dela ficar com 1 m: na linha de dentro ele deixa de existir.
  const g0=pts([0,0,0],[100,0,1],[100,80,2],[80,100,3],[0,100,4]);
  const k=180-15*Math.SQRT2-85,l0=pts([15,15,0],[85,15,1],[85,k,2],[k,85,3],[15,85,4]);
  const g1=pts([0,0,0],[100,0,1],[100,99,2],[99,100,3],[0,100,4]);
  const r=projeta(g0,g1,l0,levada(l0,.01),D,false,true);
  assert(r,'a conta fecha');
  assert.equal(r.length,l0.length);
  assert(!cruza(r)&&area(r)>0,'sem dobra');
  assert(desvioDoTalude(r,g1)<1e-6,'talude exato: '+desvioDoTalude(r,g1));
  // o chanfro da linha de dentro sumiu: as duas alças ficaram no encontro dos lados (85,85)
  for(const i of [2,3])assert(Math.hypot(r[i].x-85,r[i].y-85)<1e-6,JSON.stringify(r[i]));
});

test('faixa de pista (paralela em outro afastamento) acompanha a guia sem mudar de largura',()=>{
  // a linha de dentro corre a 15 m, e num trecho a 25 m (15 do talude + 10 da pista)
  const g0=pts([0,0,0],[200,0,1],[200,100,2],[0,100,3]),g1=pts([0,0,0],[200,0,1],[206,100,2],[0,100,3]);
  const l0=pts([15,15,0],[185,15,1],[185,30],[175,30],[175,70],[185,70],[185,85,2],[15,85,3]);
  const r=projeta(g0,g1,l0,levada(l0),D,false,true);
  assert(r&&!cruza(r)&&area(r)>0);
  const dir=g1[1],u=(()=>{const x=g1[2].x-dir.x,y=g1[2].y-dir.y,l=Math.hypot(x,y);return {x:x/l,y:y/l};})();
  const h=q=>(q.x-dir.x)*(-u.y)+(q.y-dir.y)*u.x;
  for(const i of [1,2,5,6])assert(Math.abs(h(r[i])-15)<1e-6,'talude a 15 m: '+h(r[i]));
  for(const i of [3,4])assert(Math.abs(h(r[i])-25)<1e-6,'faixa da pista a 25 m: '+h(r[i]));
});

test('o arrasto tenta o modo firme e, se nem assim couber, anda até onde cabe dizendo o motivo',()=>{
  assert(/'paralelo firme','suave firme'/.test(fonte),'modos firmes na lista de tentativas');
  assert(/function planejaDeslocamentoLivre\(/.test(fonte)&&/function motivoDoLimite\(/.test(fonte));
  assert(/o vértice andou /.test(fonte)&&/este vértice não pode ir nessa direção: /.test(fonte));
});
