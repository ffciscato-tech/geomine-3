/* Aba Cava — MOVER UM VÉRTICE DO LIMITE NÃO PODE MUDAR O TALUDE NEM A BERMA (20/12/2026, prints
   IMG_1053 e IMG_1054, desenho "DCE 13": "qualquer movimento que eu faça distorce o ângulo de
   talude e a largura da berma, isso não pode ocorrer").
   O defeito ficava atrás da saída de uma rampa que nasce numa linha (rota R1), quando a saída cai
   perto de um canto: a reta de concordância era achada de um jeito em cada linha (corda encurtada
   numa, degrau na outra) e a face chegava a 7,7 m onde eram 15,4 m; a berma, a 1,9 m onde eram 5 m.
   Regra: a reta de concordância é UMA SÓ, repetida em cada linha na distância exata — ou nenhuma
   linha a recebe e todas ficam com o degrau reto. Cada linha é o afastamento exato da anterior.
   O gerador inteiro é carregado do próprio arquivo do motor, sem tela. Só formas sintéticas, em
   coordenadas neutras. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const fonte=fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8');
const i0=fonte.indexOf('function dedup('),g0=fonte.indexOf('function geraDesignCompleto(',i0),f0=fonte.indexOf('\n}\n',g0);
assert(i0>0&&g0>i0&&f0>g0,'trecho do gerador');
const inicioDe=n=>{const i=fonte.indexOf('\nfunction '+n+'(');assert(i>0,'função ausente: '+n);return i;};
const corpoDe=n=>{const i=inicioDe(n);if(i>=i0&&i<f0)return'';return fonte.slice(i,fonte.indexOf('\n}\n',i)+3);};
const linhaDe=n=>{const i=inicioDe(n);if(i>=i0&&i<f0)return'';return fonte.slice(i,fonte.indexOf('\n',i+1)+1);};
const ctx={window:{ClipperLib:require('../../../vendor/clipper.js')}};vm.createContext(ctx);
vm.runInContext('const cv={addEventListener(){},classList:{add(){},remove(){}},setPointerCapture(){}};'
  +'const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));const rad=g=>g*Math.PI/180;const fmt=(n,c=1)=>(isFinite(n)?n:0).toFixed(c);'
  +'const anelDaGeracao=(d,g)=>(d && d.aneis && d.aneis[d.aneis.length-1-g]) || null;'
  +linhaDe('travaExplicita')+linhaDe('distAoTracado')
  +['anelDeBancadaValido','contornoSeCruza','bancadaContida','deslocaCotaEdicaoLivre','atualizaMedidasDasBancadas','chaveEdicaoLivre','linhaDePartida','faltaNasFaces','abreFacesFechadas','rampaForaDaMedida','medidaDosLances','desvioEntreLinhas','linhasDeBancadaValidas'].map(corpoDe).join('')
  +fonte.slice(i0,f0+3)+';this.api={geraDesign,faltaNasFaces,segInt,bancadaContida,chaveEdicaoLivre};',ctx,{filename:'motor-da-cava.js'});
const G=ctx.api;

const P=xy=>xy.map(q=>({x:q[0],y:q[1]}));
const RET=P([[0,0],[520,0],[520,360],[0,360]]);
const DOZE=P([[0,0],[150,-25],[310,-10],[450,40],[540,150],[560,290],[480,400],[330,450],[170,440],[40,380],[-40,260],[-50,110]]);
/* o painel do desenho do print: bancadas de 10 m, face 33°, berma 5 m, rampa de 10 m a 10 % */
const PRM={H:50,banco:10,face:33,berma:5,rampaOn:true,rampaL:10,rampaG:10,raioMin:10,dir:-1};
/* a rota nasce na linha g, `recuo` metros depois do canto v (no sentido da viagem): a concordância
   atrás da saída tem de atravessar esse canto */
const partida=(B,v,recuo,dir)=>{const a=B[v],b=B[(v+1)%B.length],L=Math.hypot(b.x-a.x,b.y-a.y),t=dir===1?recuo/L:1-recuo/L;return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};};
const rotas=(R,g,prm)=>({_rampas:{principal:false,itens:[{id:1,g,ponto:{...R},opcoes:{rampaL:prm.rampaL,rampaG:prm.rampaG,raioMin:prm.raioMin,dir:prm.dir}}],proxima:2}});
const gera=(B,prm,g,R,extra={})=>G.geraDesign(B,prm,'pilha',R,{...rotas(R,g,prm),...extra},null,[],true,null);

/* MEDIDA, aresta por aresta: cada aresta da linha de dentro é paralela a uma aresta da linha de fora na
   distância nominal (face = banco ÷ tan do talude; berma). Ficam de fora só a faixa das pistas (no
   primeiro lance, da seção de saída para a frente: atrás dela não há pista) e o que o projeto prevê
   mais largo: a berma da linha de partida ao longo da reta de concordância e a face de cima junto
   da chegada. Devolve os trechos mais apertados que o nominal e os fora da medida. */
function mede(d,prm){
  const dSeg=(q,a,b)=>{const ux=b.x-a.x,uy=b.y-a.y,l2=ux*ux+uy*uy;let t=l2?((q.x-a.x)*ux+(q.y-a.y)*uy)/l2:0;t=Math.max(0,Math.min(1,t));return Math.hypot(q.x-a.x-t*ux,q.y-a.y-t*uy);};
  const dist=(Q,q)=>{let m=Infinity;for(let i=0;i<Q.length;i++)m=Math.min(m,dSeg(q,Q[i],Q[(i+1)%Q.length]));return m;};
  const dentro=(q,Q)=>{let c=false;for(let i=0,j=Q.length-1;i<Q.length;j=i++){const a=Q[i],b=Q[j];if((a.y>q.y)!==(b.y>q.y)&&q.x<(b.x-a.x)*(q.y-a.y)/(b.y-a.y)+a.x)c=!c;}return c;};
  const area=Q=>{let s=0;for(let i=0;i<Q.length;i++){const a=Q[i],b=Q[(i+1)%Q.length];s+=a.x*b.y-b.x*a.y;}return s/2;};
  const an=d.aneis.slice().reverse(),face=prm.banco/Math.tan(prm.face*Math.PI/180),W=prm.rampaL,tol=.03,cs=d.corredores.filter(c=>!c.gancho);
  const t0=c=>{const ce=c.centro,c1=ce.find(q=>Math.hypot(q.x-ce[0].x,q.y-ce[0].y)>.5),l=Math.hypot(c1.x-ce[0].x,c1.y-ce[0].y);return {x:(c1.x-ce[0].x)/l,y:(c1.y-ce[0].y)/l,o:ce[0]};};
  const primeiro=cs[0],tp=t0(primeiro),ultimo=cs.at(-1),canto=primeiro.borda2[0];
  const perto=(q,folga)=>cs.some(c=>(dentro(q,c.poly)||dist(c.poly,q)<folga) && !(c===primeiro && (q.x-tp.o.x)*tp.x+(q.y-tp.o.y)*tp.y<-.5));
  const ruins=[];
  /* 24/12/2026 ("não pode passar de 33°"): ao lado da rampa o canto da linha pode recuar uns centímetros para o talude não
     passar do ângulo. A face pode ficar até 35 cm mais larga (mais suave), e mais íngreme, nunca. 25/12/2026: a berma não
     cede mais (cedia até 20 cm) — o canto do pé acompanha o da crista (bermasNaParalela). */
  const ingreme=G.faltaNasFaces(d,prm)?.falta||0;if(ingreme>.05)ruins.push(`talude acima do ângulo: faltam ${ingreme.toFixed(2)} m`);
  for(let g=1;g<an.length;g++){
    const A=an[g-1].P,B=an[g].P,ehFace=Math.abs(an[g].z-an[g-1].z)>1e-7,nominal=ehFace?face:prm.berma,sA=Math.sign(area(A))||1;
    for(let i=0;i<B.length;i++){
      const p=B[i],q=B[(i+1)%B.length],L=Math.hypot(q.x-p.x,q.y-p.y);if(L<.2)continue;
      const m={x:(p.x+q.x)/2,y:(p.y+q.y)/2},ux=(q.x-p.x)/L,uy=(q.y-p.y)/L;
      const paralela=A.some((a,j)=>{const b=A[(j+1)%A.length],l=Math.hypot(b.x-a.x,b.y-a.y);if(l<1e-6)return false;
        const ex=(b.x-a.x)/l,ey=(b.y-a.y)/l;if(Math.abs(ux*ey-uy*ex)>2e-3)return false;
        const t=(m.x-a.x)*ex+(m.y-a.y)*ey;return t>=-3*nominal-L && t<=l+3*nominal+L && Math.abs(((m.x-a.x)*-ey+(m.y-a.y)*ex)*sA-nominal)<=tol;});
      if(paralela || perto(m,W+nominal+2) || perto(p,W+nominal+2)&&perto(q,W+nominal+2))continue;
      const ds=[m,p,q].map(k=>dist(A,k)),min=Math.min(...ds),max=Math.max(...ds);
      if(min>=nominal-tol && max<=nominal+(ehFace?.35:tol))continue;                          // chanfro curto de canto, na distância certa
      const naReta=k=>Math.abs((k.x-canto.x)*uy-(k.y-canto.y)*ux)<.03;
      if(!ehFace && Math.abs(an[g].z-primeiro.zIni)<1e-6 && naReta(p) && naReta(q) && min>=nominal-tol)continue;   // reta de concordância
      if(ehFace && Math.abs(an[g].z-ultimo.zFim)<1e-6 && min>=nominal-tol &&
         [ultimo.borda1.at(-1),ultimo.borda2.at(-1)].some(k=>Math.min(Math.hypot(p.x-k.x,p.y-k.y),Math.hypot(q.x-k.x,q.y-k.y))<1.05*W))continue;  // chegada
      ruins.push(`${an[g].tp}@${an[g].z} ${ehFace?'face':'berma'} ${min<nominal-.05?'APERTADA':'fora da medida'}: ${L.toFixed(1)} m com ${min.toFixed(2)}..${max.toFixed(2)} m (nominal ${nominal.toFixed(2)}) em ${m.x.toFixed(0)},${m.y.toFixed(0)}`);
    }
  }
  return ruins;
}

test('rota que nasce logo depois de um canto: atrás da saída, cada linha é o afastamento exato da anterior (retângulo)',()=>{
  let n=0;
  for(const dir of [-1,1]) for(const g of [0,2]) for(const v of [0,1]) for(const recuo of [8,25,40]){
    const prm={...PRM,dir},d=gera(RET,prm,g,partida(RET,v,recuo,dir));n++;
    assert.equal(d.corredores.filter(c=>!c.gancho).length,g?4:5,`lances da rota (sentido ${dir}, linha ${g}, canto ${v}, ${recuo} m)`);
    assert.deepEqual(mede(d,prm),[],`sentido ${dir}, rota na linha ${g}, ${recuo} m depois do canto ${v}`);
  }
  assert.equal(n,24);
});

test('o mesmo em um contorno de doze lados, em todos os cantos (rota na linha de fora e na bancada da cota 10)',()=>{
  for(const g of [0,2]) for(let v=0;v<DOZE.length;v++) for(const recuo of [8,40]){
    const d=gera(DOZE,PRM,g,partida(DOZE,v,recuo,-1));
    assert.deepEqual(mede(d,PRM),[],`rota na linha ${g}, ${recuo} m depois do canto ${v}`);
  }
});

test('qualquer movimento de vértice do limite: o desenho refeito continua com talude e berma na medida',()=>{
  /* 32 movimentos encadeados (0,5 a 10 m, em qualquer direção), como arrastar os vértices na tela:
     a cada um o desenho é refeito pelo gerador. A rota nasce 25 m depois de um canto do contorno. */
  let s=20261220;const rnd=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};
  const cruza=Q=>{const n=Q.length;for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){if(i===0&&j===n-1)continue;if(G.segInt(Q[i],Q[(i+1)%n],Q[j],Q[(j+1)%n]))return true;}return false;};
  let B=DOZE.map(q=>({...q})),feitos=0;
  for(let k=0;k<32;k++){
    if(k%8===0)B=DOZE.map(q=>({...q}));
    const N=B.map(q=>({...q})),v=Math.floor(rnd()*N.length),ang=rnd()*2*Math.PI,mod=.5+rnd()*9.5;
    N[v].x+=Math.cos(ang)*mod;N[v].y+=Math.sin(ang)*mod;
    if(cruza(N))continue;
    B=N;feitos++;
    const d=gera(B,PRM,2,partida(B,6,25,-1));
    assert.deepEqual(mede(d,PRM),[],`movimento ${k}: vértice ${v}, ${mod.toFixed(2)} m`);
  }
  assert.ok(feitos>=28,'movimentos conferidos: '+feitos);
});

test('a reta de concordância é a mesma em todas as linhas, cada uma na distância exata da anterior',()=>{
  /* saída a 150 m do canto: a reta cabe inteira no lado. Atrás da saída, toda linha — da de partida à do
     topo — tem a reta na mesma direção, afastada da linha de fora no valor nominal (face ou berma). */
  const d=gera(RET,PRM,2,partida(RET,0,150,-1)),an=d.aneis.slice().reverse(),canto=d.corredores[0].borda2[0];
  const face=PRM.banco/Math.tan(PRM.face*Math.PI/180),retas=[];
  for(let g=2;g<an.length;g++){
    const Q=an[g].P,daLinha=[];
    for(let i=0;i<Q.length;i++){
      const p=Q[i],q=Q[(i+1)%Q.length],L=Math.hypot(q.x-p.x,q.y-p.y);if(L<5)continue;
      const ux=(q.x-p.x)/L,uy=(q.y-p.y)/L;
      if(Math.min(Math.abs(ux),Math.abs(uy))<1e-3 || (p.x+q.x)/2<canto.x || (p.x+q.x)/2>canto.x+150)continue;   // inclinada e atrás da saída
      daLinha.push({p,ux,uy,ang:Math.atan2(Math.abs(uy),Math.abs(ux))*180/Math.PI});
    }
    assert.ok(daLinha.length>=1,`a linha ${an[g].tp}@${an[g].z} tem a reta de concordância`);
    retas.push({g,z:an[g].z,tp:an[g].tp,...daLinha[0]});
    for(const x of daLinha)assert.ok(Math.abs(x.ang-retas[0].ang)<.01,`${an[g].tp}@${an[g].z}: reta a ${x.ang.toFixed(3)}°; na linha de partida, ${retas[0].ang.toFixed(3)}°`);
  }
  assert.equal(retas.length,an.length-2);
  for(let k=1;k<retas.length;k++){
    const a=retas[k-1],b=retas[k],nominal=Math.abs(b.z-a.z)>1e-7?face:PRM.berma,dist=Math.abs((b.p.x-a.p.x)*a.uy-(b.p.y-a.p.y)*a.ux);
    assert.ok(Math.abs(dist-nominal)<.01,`reta de ${b.tp}@${b.z} a ${dist.toFixed(3)} m da de ${a.tp}@${a.z} (nominal ${nominal.toFixed(3)})`);
  }
});

test('desenho gravado com o traçado antigo das partidas é refeito ao abrir; o gravado com o traçado atual é reaproveitado',()=>{
  const R=partida(RET,0,25,-1),d=gera(RET,PRM,2,R),chave=G.chaveEdicaoLivre(RET,PRM,'pilha',R,[]);
  assert.ok(d.concordanciasDePartida>=10,'versão do traçado das partidas: '+d.concordanciasDePartida);
  const copia=()=>JSON.parse(JSON.stringify(d));
  // o desenho que o site de antes gravou: versão antiga e uma linha fora do lugar atrás da saída
  const velho=copia(),alvo=velho.aneis[velho.aneis.length-1-3],canto=d.corredores[0].borda2[0];
  velho.concordanciasDePartida=6;
  let k=-1,perto=Infinity;alvo.P.forEach((q,i)=>{const dd=Math.hypot(q.x-canto.x,q.y-canto.y);if(dd<perto){perto=dd;k=i;}});
  alvo.P[k].x+=3;alvo.P[k].y+=3;
  const aberto=gera(RET,PRM,2,R,{_edicaoLivre:{chave,parametrico:true,design:velho}});
  assert.deepEqual(mede(aberto,PRM),[],'o desenho antigo, reaberto, volta à medida');
  assert.equal(aberto.concordanciasDePartida,d.concordanciasDePartida);
  // o desenho já gravado na versão atual não é recalculado (a edição livre do usuário fica como está)
  const atual=copia();atual.marca='gravado';
  const reaberto=gera(RET,PRM,2,R,{_edicaoLivre:{chave,parametrico:true,design:atual}});
  assert.equal(reaberto.marca,'gravado');
});

test('contenção entre linhas: lados colineares sobrepostos não contam como cruzamento',()=>{
  /* A linha de dentro encosta na de fora ao longo de um trecho de lado (a reta de concordância da linha
     de partida termina sobre um lado do limite): está contida. Em coordenadas de projeto (UTM) os dois
     lados são paralelos só até o arredondamento e o encontro era lido, conforme a posição dos vértices,
     como cruzamento: a reta exata era recusada e trocada por uma corda — a origem da face de 7,7 m. */
  const OX=500000,OY=7500000,F=[[0,0],[112.37,48.91],[70.2,150.6],[-40.5,95.3]].map(([x,y])=>({x:OX+x,y:OY+y}));
  const em=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
  let n=0;
  for(let i=1;i<200;i+=3) for(let j=i+1;j<200;j+=7){
    const D=[em(F[0],F[1],i/211),em(F[0],F[1],j/211),{x:OX+40,y:OY+70},{x:OX+20,y:OY+60}];n++;
    assert.equal(G.bancadaContida(D,F),true,`encostada no lado entre ${i}/211 e ${j}/211`);
  }
  assert.ok(n>900,'arranjos conferidos: '+n);
  // cruzar de verdade continua não sendo conter
  const fora=P([[0,0],[100,0],[100,60],[0,60]]);
  assert.equal(G.bancadaContida(P([[20,0],[80,0],[80,40],[20,40]]),fora),true,'encostada num lado');
  assert.equal(G.bancadaContida(P([[20,-5],[80,-5],[80,40],[20,40]]),fora),false,'atravessa o lado');
  assert.equal(G.bancadaContida(P([[20,10],[120,10],[120,40],[20,40]]),fora),false,'sai pelo outro lado');
});
