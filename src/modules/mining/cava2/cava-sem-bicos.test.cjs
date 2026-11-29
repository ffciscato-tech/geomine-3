/* Cava/DCE — linhas sem bico (29/11/2026, print IMG_0312: "spikes não podem aparecer").
   Três causas, três correções:
   1. afastamento: uma aresta curta ao lado de um canto some antes da distância pedida e saía ao
      contrário — a linha passava do canto e voltava. Agora a aresta que inverte sai e o canto é o
      encontro das paralelas vizinhas; o resultado só vale se toda aresta for paralela exata, e
      as contas são feitas perto da origem (em UTM o arredondamento escondia o defeito);
   2. degrau da chegada da rampa: as pontas do degrau são os encontros da reta de chegada com a
      linha recuada e com a intocada — nada passa da reta, nenhum canto do contorno é largado;
   3. rampa que quase fecha a volta: a janela dá na linha recuada a mesma volta que dá na base.
   Só formas sintéticas, em coordenadas neutras. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const fonte=fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8');
const i0=fonte.indexOf('function dedup('),f0=fonte.indexOf('function ganchoCorredor(',i0);assert(i0>0&&f0>i0);
const ctx={};vm.createContext(ctx);
vm.runInContext('const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));'+fonte.slice(i0,f0)
  +';this.api={offsetU,afastaExato,afastaComoAntes,defeitosDoAfastamento,resolveInversoes,anelComRampaInt,areaAssinada,perimetro};',ctx);
const A=ctx.api;
const P=(...xy)=>xy.map(([x,y],i)=>({x,y,si:i}));
const g=Math.PI/180,pol=(p,L,a)=>[p[0]+L*Math.cos(a*g),p[1]+L*Math.sin(a*g)];
/* maior virada da linha num vértice, em graus (180 = vai e volta) */
const maiorVirada=O=>{let m=0;const n=O.length;for(let k=0;k<n;k++){const a=O[(k-1+n)%n],p=O[k],c=O[(k+1)%n],
  l1=Math.hypot(p.x-a.x,p.y-a.y),l2=Math.hypot(c.x-p.x,c.y-p.y);if(l1<1e-6||l2<1e-6)continue;
  m=Math.max(m,Math.acos(Math.max(-1,Math.min(1,((p.x-a.x)*(c.x-p.x)+(p.y-a.y)*(c.y-p.y))/(l1*l2))))/g);}return m;};
/* contorno de teste: lado de baixo com o trecho dado, e do outro lado um chanfro de 3 m (que some
   e se cruza ao afastar — é o que fazia a limpeza antiga deixar o bico passar) */
const contorno=meio=>P([0,0],[100,0],...meio,[meio.at(-1)[0],200],[130,200],[2.12,200],[0,197.88],[0,100]);

test('aresta curta depois de um vértice quase alinhado: a linha não passa do canto',()=>{
  // vira 3° para fora, anda 1,5 m e vira 43° para dentro: afastar 17 m inverte a aresta de 1,5 m
  const B=[198.5,0],C=pol(B,1.5,-3),D=pol(C,80,40),S=contorno([B,C,D]);
  for(const d of [6,14.8,17]){
    const O=A.offsetU(S,-d);
    assert(maiorVirada(O)<150,`afastamento ${d}: sem ida e volta (maior virada ${maiorVirada(O).toFixed(0)}°)`);
    assert.equal(A.defeitosDoAfastamento(S,O,-d),0,`afastamento ${d}: toda aresta é paralela exata`);
  }
  // o cálculo de antes deixava o bico: 4,7 m de linha além do canto
  const antes=A.afastaComoAntes(S,-17);
  assert(maiorVirada(antes)>170&&A.defeitosDoAfastamento(S,antes,-17)>4,'o cálculo de antes tinha o bico (é o que o teste protege)');
});

test('aresta curta depois de um canto, com um vértice quase alinhado em seguida: sem gancho',()=>{
  const B=[198.5,0],C=pol(B,1.5,40),D=pol(C,80,37),S=contorno([B,C,D]);
  for(const d of [6,14.8,17]){
    const O=A.offsetU(S,-d);
    assert(maiorVirada(O)<150,`afastamento ${d}: sem gancho`);
    assert.equal(A.defeitosDoAfastamento(S,O,-d),0,`afastamento ${d}: paralela exata`);
  }
});

test('vértice reposto sobre a linha, gravado em milímetros, 1,5 m antes do canto',()=>{
  const fim=pol([200,0],80,40),S=contorno([[198.5,0.001],[200,0],fim]);
  const O=A.offsetU(S,-17);
  assert(maiorVirada(O)<150,'sem bico');
  assert.equal(A.defeitosDoAfastamento(S,O,-17),0);
  // o canto afastado é o encontro das duas paralelas: a de baixo (y = 17) e a da aresta a 40°
  const canto=O.find(q=>Math.abs(q.y-17)<0.01&&q.x>150);
  assert(canto,'há um vértice sobre a paralela de baixo: '+JSON.stringify(O.map(q=>[+q.x.toFixed(2),+q.y.toFixed(2)])));
  const esperado=200-17*Math.tan(20*g);
  assert(O.some(q=>Math.abs(q.y-17)<0.01&&Math.abs(q.x-esperado)<0.02),`o canto fica em x = ${esperado.toFixed(2)}`);
});

test('o mesmo contorno em coordenadas UTM dá a mesma linha',()=>{
  const B=[198.5,0],C=pol(B,1.5,-3),D=pol(C,80,40),S=contorno([B,C,D]);
  const dx=782000.37,dy=7570000.61,U=S.map(q=>({x:q.x+dx,y:q.y+dy,si:q.si}));
  const O=A.offsetU(S,-17),OU=A.offsetU(U,-17);
  assert.equal(OU.length,O.length);
  for(let k=0;k<O.length;k++){
    assert(Math.hypot(OU[k].x-dx-O[k].x,OU[k].y-dy-O[k].y)<1e-6,`vértice ${k} no mesmo lugar`);
    assert.equal(OU[k].si,O[k].si,'com a mesma identidade');
  }
  assert(maiorVirada(OU)<150);
});

test('a conferência do afastamento reconhece o exato e acusa o defeituoso',()=>{
  const Q=P([0,0],[100,0],[100,60],[0,60]);
  assert.equal(A.defeitosDoAfastamento(Q,P([10,10],[90,10],[90,50],[10,50]),-10),0,'paralela exata: zero');
  assert(A.defeitosDoAfastamento(Q,P([10,10],[90,12],[90,50],[10,50]),-10)>70,'aresta torta conta pelo comprimento');
  assert.equal(A.defeitosDoAfastamento(Q,P([10,50],[90,50],[90,10],[10,10]),-10),Infinity,'contorno virado não vale');
  assert.equal(A.defeitosDoAfastamento(Q,P([-10,-10],[110,-10],[110,70],[-10,70]),-10),Infinity,'cresceu em vez de encolher');
  assert.equal(A.defeitosDoAfastamento(Q,P([-10,-10],[110,-10],[110,70],[-10,70]),10),0,'para fora, a mesma linha vale');
  assert.equal(A.defeitosDoAfastamento(Q,[],-10),Infinity);
});

test('contorno que fecha antes da distância pedida: fica o cálculo de antes, sem inventar área',()=>{
  // triângulo de raio inscrito 11,5 m com um dente de 1,5 m num canto
  const T=P([0,0],[2.38,43.25],[-32.4,43.84],[-31.71,44.76],[-33.11,44.05]);
  const O=A.offsetU(T,-10);                       // ainda cabe: sobra um triângulo pequeno
  assert(Math.abs(A.areaAssinada(O))<20,`sobra pouco (${A.areaAssinada(O).toFixed(1)} m²), não um triângulo maior`);
  for(const d of [16,20,26]){                     // não cabe mais: igual ao que era
    const novo=A.offsetU(T,-d),antes=A.afastaComoAntes(T,-d);
    assert.deepEqual(JSON.parse(JSON.stringify(novo)),JSON.parse(JSON.stringify(antes)),`afastamento ${d}: como antes`);
  }
  assert.equal(A.afastaExato(P([0,0],[60,0],[60,10],[0,10]),-8),null,'o cálculo exato avisa que o contorno fechou');
});

test('canto saliente muito agudo, afastado para dentro: o canto é o encontro das paralelas',()=>{
  // retângulo de 200 × 20,8 m com uma cunha de 20° na ponta (60 m de comprimento)
  const h=60*Math.sin(10*g),W=P([0,0],[200,0],[200+60*Math.cos(10*g),h],[200,2*h],[0,2*h]);
  const O=A.offsetU(W,-2);
  assert.equal(A.defeitosDoAfastamento(W,O,-2),0,'sem aresta que não seja paralela (o chanfro antigo deixava uma)');
  // a ponta afastada fica sobre a bissetriz da cunha, a 2/sen(10°) da ponta original
  const ponta=O.reduce((m,q)=>q.x>m.x?q:m,O[0]);
  assert(Math.abs(ponta.y-h)<1e-6&&Math.abs((200+60*Math.cos(10*g)-ponta.x)-2/Math.sin(10*g))<1e-6,
    `ponta em (${ponta.x.toFixed(3)}; ${ponta.y.toFixed(3)})`);
});

test('degrau da chegada da rampa inclinado em relação à linha: pontas nos encontros, sem passar da reta',()=>{
  const W=12,Sk=P([0,0],[200,0],[374,0],[379,0],[400,0],[400,300],[0,300]),per=A.perimetro(Sk),LtA=Math.min(4*W,0.3*per)/per;
  // reta de chegada inclinada 20° para trás, saindo de (380,-8) na linha de fora; berma de 8 m
  const t={x:-Math.sin(20*g),y:Math.cos(20*g)},b1={x:380,y:-8},
    corte={lo:{x:b1.x+8*t.x,y:b1.y+8*t.y},hi:{x:b1.x+20*t.x,y:b1.y+20*t.y}};
  const r=A.anelComRampaInt(Sk,W,{x:380,y:0},{x:100,y:0},0,1,corte,LtA),R=r.P;
  const txt=JSON.stringify(R.map(q=>[+q.x.toFixed(2),+q.y.toFixed(2),q.si??null]));
  const xNaBase=b1.x+t.x*(8/t.y),xNaRecuada=b1.x+t.x*(20/t.y);          // encontros da reta com y = 0 e y = 12
  assert(R.some(q=>Math.abs(q.y)<1e-6&&Math.abs(q.x-xNaBase)<1e-6),'ponta do degrau sobre a linha intocada: '+txt);
  assert(R.some(q=>Math.abs(q.y-12)<1e-6&&Math.abs(q.x-xNaRecuada)<1e-6),'ponta do degrau sobre a linha recuada: '+txt);
  assert(!R.some(q=>Math.abs(q.y-12)<1e-6&&q.x>xNaRecuada+1e-6),'nada da linha recuada depois da reta: '+txt);
  assert(R.some(q=>q.si===3&&Math.abs(q.x-379)<1e-9&&Math.abs(q.y)<1e-9),'o canto do contorno logo depois do degrau continua lá, com a identidade: '+txt);
  assert(R.some(q=>q.si===1&&Math.abs(q.x-200)<1e-6&&Math.abs(q.y-12)<1e-6),'o vértice da janela mantém a identidade: '+txt);
  assert(maiorVirada(R)<150);
});

test('degrau perpendicular à linha: fica exatamente onde estava',()=>{
  const W=12,Sk=P([0,0],[200,0],[400,0],[400,300],[0,300]),per=A.perimetro(Sk),LtA=Math.min(4*W,0.3*per)/per;
  const corte={lo:{x:300,y:0},hi:{x:300,y:12}};
  const R=A.anelComRampaInt(Sk,W,{x:300,y:0},{x:100,y:0},0,1,corte,LtA).P;
  assert(R.some(q=>Math.abs(q.x-300)<1e-6&&Math.abs(q.y)<1e-6)&&R.some(q=>Math.abs(q.x-300)<1e-6&&Math.abs(q.y-12)<1e-6),
    JSON.stringify(R.map(q=>[+q.x.toFixed(2),+q.y.toFixed(2)])));
  assert.equal(R.filter(q=>Math.abs(q.x-300)<1e-6).length,2,'só as duas pontas do degrau em x = 300');
});

test('reta de chegada que não encontra as linhas deste anel: vale o corte do próprio anel',()=>{
  const W=12,Sk=P([0,0],[200,0],[400,0],[400,300],[0,300]),per=A.perimetro(Sk),LtA=Math.min(4*W,0.3*per)/per;
  // pontas dadas 40 m para dentro do anel: a reta não cruza a base nem a recuada perto delas
  const corte={lo:{x:300,y:60},hi:{x:288,y:60}};
  const R=A.anelComRampaInt(Sk,W,{x:300,y:0},{x:100,y:0},0,1,corte,LtA).P;
  assert(!R.some(q=>Math.abs(q.y-60)<1e-6),'as pontas dadas não entram no anel');
  assert(R.some(q=>Math.abs(q.x-300)<1e-6&&Math.abs(q.y)<1e-6),'o degrau fica na posição da estrada sobre a base');
  assert(maiorVirada(R)<150);
});

test('rampa que quase fecha a volta: a janela dá a volta inteira na linha recuada, o anel não colapsa',()=>{
  const W=12,R0=P([0,0],[200,0],[400,0],[400,150],[400,300],[200,300],[0,300],[0,150]);
  // a costura logo depois de um canto e a estrada logo antes dele: 1.394 m de janela em 1.400 de volta
  const r=A.anelComRampaInt(R0,W,{x:397,y:0},{x:400,y:3},0,1,null,Math.min(4*W,0.3*1400)/1400);
  const area=Math.abs(A.areaAssinada(r.P));
  assert(area>0.95*376*276&&area<120000,`anel com ${area.toFixed(0)} m² (o recuado inteiro tem ${376*276}; antes saíam 25 m²)`);
});
