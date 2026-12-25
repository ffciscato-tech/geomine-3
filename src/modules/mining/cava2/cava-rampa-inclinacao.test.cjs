/* Aba Cava — a inclinação da rampa é a mesma em todo o trajeto (auditoria de 28/11/2026).
   O motor é carregado pelo trecho geométrico do próprio arquivo (sem tela). Só formas sintéticas:
   retângulos e cantos em L, sem dado de projeto. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const fonte=fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8');
const trecho=(a,b)=>{const i=fonte.indexOf(a),f=fonte.indexOf(b,i);assert(i>0&&f>i,'trecho do motor: '+a);return fonte.slice(i,f);};
const ctx={};vm.createContext(ctx);
vm.runInContext('const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),emendaNova=()=>true;'
  +trecho('function dedup(','function anelComRampaInt(')
  +';this.api={faixaCorredorInt,limpaBordaDeDentro,colapsaLacosPareada,cumulativo,perimetro,arcoMaisProximo,areaAssinada};',ctx);
const A=ctx.api;

const hyp=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
const compr=P=>{let s=0;for(let i=1;i<P.length;i++)s+=hyp(P[i-1],P[i]);return s;};
/* maior virada entre dois passos seguidos (graus) e maior recuo: uma linha sem dobra não volta */
const dobras=P=>{const seg=[];for(let i=1;i<P.length;i++){const l=hyp(P[i-1],P[i]);if(l>1e-6)seg.push([(P[i].x-P[i-1].x)/l,(P[i].y-P[i-1].y)/l]);}
  let vira=0;for(let i=1;i<seg.length;i++){const c=Math.max(-1,Math.min(1,seg[i][0]*seg[i-1][0]+seg[i][1]*seg[i-1][1]));vira=Math.max(vira,Math.acos(c)*180/Math.PI);}return vira;};
/* inclinação local (%) em janelas de w metros ao longo do caminho: [mínima, máxima] */
const janelas=(P,w)=>{const s=[0];for(let i=1;i<P.length;i++)s.push(s[i-1]+hyp(P[i-1],P[i]));const L=s.at(-1);
  const zEm=q=>{let i=1;while(i<P.length-1&&s[i]<q)i++;const f=(q-s[i-1])/Math.max(1e-9,s[i]-s[i-1]);return P[i-1].z+(P[i].z-P[i-1].z)*f;};
  let mn=Infinity,mx=-Infinity;for(let q=0;q+w<=L+1e-9;q+=0.5){const g=100*Math.abs(zEm(q+w)-zEm(q))/w;mn=Math.min(mn,g);mx=Math.max(mx,g);}return [mn,mx];};

/* ---------- borda de dentro sem dobra ---------- */
const W=12;
/* borda de fora em L: anda em +x até a origem e vira 90° para +y; o lado de dentro é a esquerda.
   A paralela "crua" é a normal de cada amostra (com junta de canto na quina), como o motor monta. */
function cantoEmL(antes,depois,passo=3){
  const b1=[],b2=[];
  for(let x=-antes;x<-1e-9;x+=passo){b1.push({x,y:0,z:0});b2.push({x,y:W,z:0});}
  b1.push({x:0,y:0,z:0});b2.push({x:-W,y:W,z:0});
  for(let y=passo;y<=depois+1e-9;y+=passo){b1.push({x:0,y,z:0});b2.push({x:-W,y,z:0});}
  return {b1,b2};
}
const semRecuo=(b1,b2)=>{for(let k=1;k<b2.length;k++){const p=b1[Math.max(0,k-1)],q=b1[Math.min(b1.length-1,k+1)],l=hyp(p,q);
  const d=((b2[k].x-b2[k-1].x)*(q.x-p.x)+(b2[k].y-b2[k-1].y)*(q.y-p.y))/l;assert(d>-1e-3,`a borda de dentro recua ${(-d).toFixed(2)} m na amostra ${k}`);}};

test('canto vivo no meio do trecho: as amostras do canto passam a valer a quina de verdade, sem perder o par',()=>{
  const {b1,b2}=cantoEmL(60,60),n=b1.length,cru=b2.map(p=>({...p}));
  assert(dobras(cru)>170,'a paralela crua dá o vai e volta que o teste quer ver corrigido');
  const feitos=A.limpaBordaDeDentro(b1,b2,W,null);
  assert(feitos>=1);assert.equal(b2.length,n,'nenhum ponto criado ou retirado');
  semRecuo(b1,b2);assert(dobras(b2)<=91,'sobra só a virada do próprio canto');
  // quem estava a menos de W do canto (antes ou depois) está na quina (−W, W); os demais não se mexeram
  b1.forEach((p,k)=>{const noCanto=(p.y===0&&p.x>-W+1e-9)||(p.x===0&&p.y<W-1e-9);
    if(noCanto){assert(Math.abs(b2[k].x+W)<1e-9&&Math.abs(b2[k].y-W)<1e-9,`amostra ${k} na quina`);}
    else assert.deepEqual({x:b2[k].x,y:b2[k].y},{x:cru[k].x,y:cru[k].y},`amostra ${k} intocada`);});
  // o eixo (ponto médio) também não volta
  assert(dobras(b1.map((p,k)=>({x:(p.x+b2[k].x)/2,y:(p.y+b2[k].y)/2})))<=91);
});
test('trecho que COMEÇA ou TERMINA dentro do canto: o laço fica aberto e mesmo assim a borda vai para a quina',()=>{
  for(const [antes,depois,rot] of [[6,60,'começa a 6 m do canto'],[60,6,'termina 6 m depois do canto'],[3,45,'começa a 3 m'],[45,9,'termina 9 m depois']]){
    const {b1,b2}=cantoEmL(antes,depois);A.limpaBordaDeDentro(b1,b2,W,null);
    semRecuo(b1,b2);assert(dobras(b2)<=91,rot+': sem vai e volta');
    const eixo=b1.map((p,k)=>({x:(p.x+b2[k].x)/2,y:(p.y+b2[k].y)/2}));assert(dobras(eixo)<=91,rot+': eixo sem vai e volta');
    b1.forEach((p,k)=>{if((p.y===0&&p.x>-W+1e-9)||(p.x===0&&p.y<W-1e-9))assert(Math.hypot(b2[k].x+W,b2[k].y-W)<1e-9,rot+`: amostra ${k} na quina`);});
  }
});
test('reta, curva suave e canto virado para fora: nada é mexido',()=>{
  // reta
  let b1=[],b2=[];for(let x=0;x<=90;x+=3){b1.push({x,y:0,z:0});b2.push({x,y:W,z:0});}
  let cru=JSON.stringify(b2);assert.equal(A.limpaBordaDeDentro(b1,b2,W,null),0);assert.equal(JSON.stringify(b2),cru);
  // curva de raio 40 m (a borda de dentro tem raio 28 m: existe)
  b1=[];b2=[];for(let a=0;a<=90;a+=4){const t=a*Math.PI/180;b1.push({x:40*Math.sin(t),y:40-40*Math.cos(t),z:0});b2.push({x:28*Math.sin(t),y:40-28*Math.cos(t),z:0});}
  cru=JSON.stringify(b2);assert.equal(A.limpaBordaDeDentro(b1,b2,W,null),0);assert.equal(JSON.stringify(b2),cru);
  // canto de 90° virado para FORA da borda de dentro (ela fica do lado de fora da curva, com a ponta da junta)
  b1=[];b2=[];for(let x=-30;x<0;x+=3){b1.push({x,y:0,z:0});b2.push({x,y:-W,z:0});}
  b1.push({x:0,y:0,z:0});b2.push({x:W,y:-W,z:0});
  for(let y=3;y<=30;y+=3){b1.push({x:0,y,z:0});b2.push({x:W,y,z:0});}
  cru=JSON.stringify(b2);assert.equal(A.limpaBordaDeDentro(b1,b2,W,null),0);assert.equal(JSON.stringify(b2),cru);
});
test('aresta de partida inclinada para a frente: as seções que ficariam atrás dela ficam nela',()=>{
  const b1=[],b2=[];for(let x=0;x<=60;x+=3){b1.push({x,y:0,z:0});b2.push({x,y:W,z:0});}
  b2[0]={x:7,y:W,z:0};                                   // a ponta de dentro da partida está 7 m adiante
  A.limpaBordaDeDentro(b1,b2,W,null);semRecuo(b1,b2);
  assert.deepEqual([b2[1].x,b2[2].x,b2[3].x],[7,7,9],'x=3 e x=6 ficavam atrás; x=9 já passou');
  assert.equal(b2.length,b1.length);
});
test('o passo lateral da costura não é caminho: não entra na busca nem é atravessado por um laço',()=>{
  const P=[{x:0,y:0},{x:10,y:0},{x:10,y:0.000002},{x:20,y:0},{x:30,y:0}];
  assert.equal(A.colapsaLacosPareada(P.map(p=>({...p})),i=>i===1),0);
  // laço simples (vai, volta cruzando, segue): colapsa no cruzamento e mantém o número de pontos
  const Q=[{x:0,y:0},{x:20,y:0},{x:22,y:6},{x:14,y:6},{x:16,y:-4},{x:30,y:-4}],n=Q.length;
  assert.equal(A.colapsaLacosPareada(Q,null),1);assert.equal(Q.length,n);
  for(const k of [1,2,3])assert(Math.abs(Q[k].x-15.2)<1e-9&&Math.abs(Q[k].y)<1e-9,'os pontos do laço valem o cruzamento (15,2 ; 0)');
  assert(dobras(Q)<100);
  // com o segmento do laço marcado como passo lateral, ele não é desfeito
  const R=[{x:0,y:0},{x:20,y:0},{x:22,y:6},{x:14,y:6},{x:16,y:-4},{x:30,y:-4}];
  assert.equal(A.colapsaLacosPareada(R,i=>i===2),0);
});

/* ---------- o trecho inteiro, pelo motor ---------- */
const ret=(w,h)=>[{x:0,y:0},{x:w,y:0},{x:w,y:h},{x:0,y:h}];
/* um trecho como o motor pede: itera o comprimento até o eixo ter h/g (a mesma conta de geraDesign) */
function trechoDeRampa(S,s0,g,opts={}){
  const h=10,Wr=opts.W||12,dh=opts.dh??5.8,Lalvo=h/(g/100),per=A.perimetro(S),LtA=Math.min(4*Wr,0.3*per)/per;
  let L=Lalvo,f=A.faixaCorredorInt(S,null,dh,Wr,s0,L,1,0,opts.desce?-h:h,-1,LtA,opts.niIni||null);
  for(let it=0;it<10;it++){
    const Lc=f.corr.eixoL;if(Math.abs(Lc-Lalvo)/Lalvo<=0.001)break;
    const L2=Math.min(L*Lalvo/Lc,0.9*per,1.35*Lalvo);if(Math.abs(L2-L)<=0.01)break;
    L=L2;f=A.faixaCorredorInt(S,null,dh,Wr,s0,L,1,0,opts.desce?-h:h,-1,LtA,opts.niIni||null);
  }
  return {c:f.corr,Lalvo,h};
}
const confere=(c,g,rot)=>{
  const n=c.centro.length;assert.equal(c.borda1.length,n);assert.equal(c.borda2.length,n);
  // seção nivelada e eixo no ponto médio
  for(let k=0;k<n;k++){
    assert(Math.abs(c.borda1[k].z-c.centro[k].z)<1e-9&&Math.abs(c.borda2[k].z-c.centro[k].z)<1e-9,rot+`: seção ${k} nivelada`);
    assert(Math.hypot(c.centro[k].x-(c.borda1[k].x+c.borda2[k].x)/2,c.centro[k].y-(c.borda1[k].y+c.borda2[k].y)/2)<1e-9,rot+`: eixo no meio da seção ${k}`);
  }
  // o comprimento que o trecho informa é o do eixo desenhado, e ele fecha no nominal
  assert(Math.abs(c.eixoL-compr(c.centro))<1e-6,rot+': eixoL é o comprimento real do eixo');
  assert(Math.abs(c.eixoL-10/(g/100))/(10/(g/100))<=0.001,rot+`: eixo com ${c.eixoL.toFixed(2)} m`);
  // sem vai e volta no eixo nem na borda de dentro
  assert(dobras(c.centro)<100,rot+`: eixo vira ${dobras(c.centro).toFixed(0)}°`);
  assert(dobras(c.borda2)<100,rot+`: borda de dentro vira ${dobras(c.borda2).toFixed(0)}°`);
  // A INCLINAÇÃO TODA, não a média: qualquer janela de 5 m do eixo tem a inclinação pedida
  const [mn,mx]=janelas(c.centro,5);
  assert(mn>g-0.02&&mx<g+0.02,rot+`: eixo entre ${mn.toFixed(3)} % e ${mx.toFixed(3)} % (pedido ${g} %)`);
};
test('a inclinação pedida vale em qualquer pedaço do eixo: reta, canto no meio, canto no começo e no fim do trecho',()=>{
  const S=ret(520,380);                                  // anti-horário; a rampa corre por dentro
  assert(A.areaAssinada(S)>0);
  for(const g of [8,10,12]){
    const Lalvo=10/(g/100);
    confere(trechoDeRampa(S,100,g).c,g,`${g} % reta`);
    confere(trechoDeRampa(S,520-Lalvo/2,g).c,g,`${g} % canto no meio`);
    confere(trechoDeRampa(S,520-6,g).c,g,`${g} % começa 6 m antes do canto`);
    confere(trechoDeRampa(S,520-Lalvo+4,g).c,g,`${g} % termina logo depois do canto`);
    confere(trechoDeRampa(S,520-Lalvo/2,g,{desce:true}).c,g,`${g} % descendo, canto no meio`);
  }
});
test('duas quinas no mesmo trecho (canto chanfrado) e pista mais larga',()=>{
  // canto chanfrado: duas quinas de 45° a 42 m uma da outra, as duas dentro de um trecho de 83 m
  const S=[{x:0,y:0},{x:500,y:0},{x:530,y:30},{x:530,y:380},{x:0,y:380}];
  assert(A.areaAssinada(S)>0);
  confere(trechoDeRampa(S,480,12).c,12,'duas quinas');
  confere(trechoDeRampa(S,480,10,{desce:true}).c,10,'duas quinas, descendo');
  confere(trechoDeRampa(ret(520,380),520-40,10,{W:20,dh:8}).c,10,'pista de 20 m');
});
test('canto entre dois trechos: a partida não deita sobre a pista (aresta colinear só até 60° de inclinação)',()=>{
  const S=ret(520,380);
  // o trecho começa no lado direito (subindo em +y); a aresta de chegada do anterior apontava para +y
  const deitada=trechoDeRampa(S,520+20,12,{niIni:{x:0,y:1}}).c;
  assert(Math.abs(hyp(deitada.borda1[0],deitada.borda2[0])-12)<0.05,'partida reta, com a largura da pista');
  confere(deitada,12,'partida depois do canto');
  // inclinação moderada continua valendo: a partida acompanha a aresta do trecho anterior
  const t=30*Math.PI/180,inclinada=trechoDeRampa(S,520+20,12,{niIni:{x:-Math.cos(t),y:Math.sin(t)}}).c;
  assert(hyp(inclinada.borda1[0],inclinada.borda2[0])>12.5,'a aresta inclinada é mais comprida que a largura');
  confere(inclinada,12,'partida inclinada 30°');
});
