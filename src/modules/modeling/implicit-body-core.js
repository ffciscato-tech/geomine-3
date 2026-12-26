/* GeoMine — corpo por litologia (núcleo sem interface; roda igual na página, no Worker e nos testes).
   Pedido de 25/12/2026: "definir o corpo de minério em função dos furos de sonda e de uma litologia".
   Modelagem implícita, a mesma ideia dos programas de modelagem geológica:
   · cada trecho do furo vira "dentro" ou "fora" da litologia escolhida; trecho sem descrição é desconhecido e não
     entra nem como dentro nem como fora;
   · cada amostra recebe a distância até o contato mais próximo (positiva dentro, negativa fora), medida no espaço
     dos eixos informados: uma distância igual a 1 é o alcance naquela direção;
   · essa distância é interpolada por funções de base radial (RBF) com efeito local, em blocos que se sobrepõem;
   · o corpo é onde a função é positiva, a no máximo um alcance de um trecho de dentro e, se pedido, sob o terreno;
   · a casca sai de cubos marchantes com tabela gerada aqui, sem diagonal em face de cubo: é sempre fechada.
   Tudo fica em montaNucleo() para o mesmo texto servir de Worker. */
(function(root){
'use strict';
function montaNucleo(){
const RAD=Math.PI/180,erro=m=>{throw Object.assign(new Error(m),{aviso:true});};

/* ------------------------------------------------------------------ furos -- */
/* Trechos do furo já classificados: [{a,b,c}] em ordem, c=1 dentro e 0 fora; vizinhos iguais juntos.
   Trecho mais curto que `minimo` com o outro tipo dos dois lados passa a ser do tipo vizinho (o mais curto primeiro). */
function trechos(furo,dentro,minimo){
  const s=[];let fim=-Infinity;
  for(const g of (furo.log||[]).filter(g=>g.b>g.a&&g.n).sort((p,q)=>p.a-q.a)){const a=Math.max(g.a,fim);if(g.b-a<1e-6)continue;fim=g.b;const c=dentro.has(g.n)?1:0,u=s[s.length-1];if(u&&u.c===c&&a-u.b<1e-3)u.b=g.b;else s.push({a,b:g.b,c});}
  let ignorados=0,metros=0;
  for(;minimo>0;){
    let k=-1;for(let i=1;i+1<s.length;i++)if(s[i].b-s[i].a<minimo&&s[i].a-s[i-1].b<1e-3&&s[i+1].a-s[i].b<1e-3&&(k<0||s[i].b-s[i].a<s[k].b-s[k].a))k=i;
    if(k<0)break;ignorados++;metros+=s[k].b-s[k].a;s.splice(k-1,3,{a:s[k-1].a,b:s[k+1].b,c:s[k-1].c});
  }
  s.ignorados=ignorados;s.metros=metros;return s;
}
function ponto(t,md){
  if(md<=t[0].md)return [t[0].x,t[0].y,t[0].z];let lo=0,hi=t.length-1;if(md>=t[hi].md)return [t[hi].x,t[hi].y,t[hi].z];
  while(hi-lo>1){const m=(lo+hi)>>1;if(t[m].md<=md)lo=m;else hi=m;}
  const a=t[lo],b=t[hi],k=(md-a.md)/((b.md-a.md)||1);return [a.x+(b.x-a.x)*k,a.y+(b.y-a.y)*k,a.z+(b.z-a.z)*k];
}
/* Eixos: azimute = direção horizontal do corpo; mergulho para a direita dela; giro = quanto o eixo maior desce no plano.
   m leva (x−c) às coordenadas em que 1 = alcance; v tem os três versores (maior, cruzado no plano, espessura). */
function eixos(o,c){
  const A=o.azimute*RAD,d=o.mergulho*RAD,g=(o.giro||0)*RAD,s=[Math.sin(A),Math.cos(A),0],t=[Math.cos(A)*Math.cos(d),-Math.sin(A)*Math.cos(d),-Math.sin(d)],n=[Math.cos(A)*Math.sin(d),-Math.sin(A)*Math.sin(d),Math.cos(d)];
  const v=[[0,1,2].map(i=>s[i]*Math.cos(g)+t[i]*Math.sin(g)),[0,1,2].map(i=>t[i]*Math.cos(g)-s[i]*Math.sin(g)),n],r=o.alcance;
  return {c,v,r,ida:p=>{const x=p[0]-c[0],y=p[1]-c[1],z=p[2]-c[2];return v.map((e,i)=>(x*e[0]+y*e[1]+z*e[2])/r[i]);},volta:u=>[0,1,2].map(i=>c[i]+v[0][i]*u[0]*r[0]+v[1][i]*u[1]*r[1]+v[2][i]*u[2]*r[2])};
}
/* Amostras ao longo dos furos, em coordenadas dos eixos. Perto do contato elas são próximas; longe, espaçadas. */
function amostras(furos,E,o){
  const P=[],C=[],H=[],segs=[],passo=o.passo||.05,maior=o.passoMaior||.4,cresce=o.cresce||2;let nContatos=0;
  furos.forEach((f,ih)=>{
    const s=f.s;for(let i=0;i<s.length;i++){
      const q=s[i],antes=i&&s[i-1].c!==q.c&&q.a-s[i-1].b<1e-3,depois=i+1<s.length&&s[i+1].c!==q.c&&s[i+1].a-q.b<1e-3;
      const pa=E.ida(ponto(f.t,q.a)),pb=E.ida(ponto(f.t,q.b)),L=Math.max(1e-9,Math.hypot(pa[0]-pb[0],pa[1]-pb[1],pa[2]-pb[2])),em=k=>E.ida(ponto(f.t,q.a+(q.b-q.a)*k)),ks=[];
      if(antes){P.push(pa);C.push(2);H.push(ih);nContatos++;}
      // distâncias crescentes a partir de cada contato; nas pontas sem contato, até a ponta
      const corre=(ini,fim,lado)=>{let x=0,p=passo;for(;;){x+=p;p=Math.min(maior,p*cresce);if(x>=(fim-ini)-1e-9)break;ks.push(lado?fim-x:ini+x);}};
      if(antes&&depois){const m=L/2;corre(0,m,0);ks.push(m);corre(L-m,L,1);}
      else if(antes){corre(0,L,0);ks.push(L);}else if(depois){corre(0,L,1);ks.push(0);}
      else{const n=Math.max(1,Math.ceil(L/maior));for(let j=0;j<=n;j++)ks.push(L*j/n);}
      ks.sort((a,b)=>a-b);let u=-1;for(const k of ks){if(k-u<passo*.6&&u>=0)continue;if((antes&&k<passo*.5&&L>passo*2)||(depois&&L-k<passo*.5&&L>passo*2))continue;u=k;P.push(em(k/L));C.push(q.c);H.push(ih);}
      if(q.c){const n=Math.max(1,Math.ceil(L/.25));let p=pa;for(let j=1;j<=n;j++){const r=em(j/n);segs.push([p,r]);p=r;}}
    }
  });
  const N=P.length,x=new Float64Array(N*3),c=Uint8Array.from(C),h=Int32Array.from(H);P.forEach((p,i)=>x.set(p,i*3));
  return {n:N,x,c,h,segs,contatos:nContatos};
}
/* Distância com sinal até a amostra mais próxima da outra classe (o contato pertence às duas), limitada a `teto`. */
function distancias(A,teto){
  const {n,x,c}=A,v=new Float64Array(n),G=grade(x,n,Math.max(.25,teto/3));
  for(let i=0;i<n;i++){if(c[i]===2)continue;let m=teto*teto;const X=x[i*3],Y=x[i*3+1],Z=x[i*3+2];
    G.perto(X,Y,Z,teto,j=>{if(c[j]===c[i])return;const a=x[j*3]-X,b=x[j*3+1]-Y,e=x[j*3+2]-Z,d=a*a+b*b+e*e;if(d<m)m=d;});
    v[i]=(c[i]?1:-1)*Math.max(1e-6,Math.sqrt(m));}
  return v;
}
/* Índice espacial simples: caixas iguais numa tabela. */
function grade(x,n,lado){
  const m=new Map(),k=(a,b,c)=>a*73856093^b*19349663^c*83492791,f=v=>Math.floor(v/lado);
  for(let i=0;i<n;i++){const q=k(f(x[i*3]),f(x[i*3+1]),f(x[i*3+2])),l=m.get(q);l?l.push(i):m.set(q,[i]);}
  return {perto(X,Y,Z,r,fn){const visto=[];for(let a=f(X-r);a<=f(X+r);a++)for(let b=f(Y-r);b<=f(Y+r);b++)for(let c=f(Z-r);c<=f(Z+r);c++){const q=k(a,b,c);if(visto.includes(q))continue;visto.push(q);const l=m.get(q);if(l)for(const i of l)fn(i);}}};
}

/* -------------------------------------------------------------------- RBF -- */
/* Função radial de Wendland (C2), com efeito até `raio` alcances. Foi escolhida por ensaio: com a função reta (a mais
   comum) uma camada de 5 m entre furos a 100 m se partia numa bolacha por furo; com esta ela fica inteira, e o acerto
   nos furos escondidos é o mesmo. */
const F=q=>{if(q>=1)return 0;const a=1-q,b=a*a;return b*b*(4*q+1);};
function cholesky(K,n){
  for(let i=0;i<n;i++){const ri=i*n;for(let j=0;j<=i;j++){const rj=j*n;let s=K[ri+j];let k=0;for(;k+3<j;k+=4)s-=K[ri+k]*K[rj+k]+K[ri+k+1]*K[rj+k+1]+K[ri+k+2]*K[rj+k+2]+K[ri+k+3]*K[rj+k+3];for(;k<j;k++)s-=K[ri+k]*K[rj+k];
    if(i===j){if(!(s>1e-14))return false;K[ri+i]=Math.sqrt(s);}else K[ri+j]=s/K[rj+j];}}
  return true;
}
function resolve(K,n,b){
  const y=Float64Array.from(b);for(let i=0;i<n;i++){let s=y[i];const r=i*n;for(let k=0;k<i;k++)s-=K[r+k]*y[k];y[i]=s/K[r+i];}
  for(let i=n-1;i>=0;i--){const v=y[i]/=K[i*n+i];const r=i*n;for(let k=0;k<i;k++)y[k]-=K[r+k]*v;}return y;
}
/* Um ajuste por bloco (árvore que corta o maior lado na mediana), com sobreposição e pesos suaves entre eles.
   media: null = constante de cada bloco pelos próprios dados; número = valor para onde a função volta longe dos furos. */
function* ajusta(x,v,o){
  const n=v.length,ro=o.raio||3,max=o.max||320,sobra=o.sobra||.3,pep=o.pepita??1e-6,folhas=[];
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<n;i++)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],x[i*3+k]);hi[k]=Math.max(hi[k],x[i*3+k]);}
  for(let k=0;k<3;k++){lo[k]-=1.5;hi[k]+=1.5;}
  const divide=(ids,lo,hi,prof)=>{
    if(ids.length<=max||prof>14){folhas.push({lo,hi});return;}
    let k=0;const a=[Infinity,Infinity,Infinity],b=[-Infinity,-Infinity,-Infinity];for(const i of ids)for(let e=0;e<3;e++){a[e]=Math.min(a[e],x[i*3+e]);b[e]=Math.max(b[e],x[i*3+e]);}
    for(let e=1;e<3;e++)if(b[e]-a[e]>b[k]-a[k])k=e;
    if(b[k]-a[k]<1e-6){folhas.push({lo,hi});return;}
    // corta na mediana. Se há na metade central um vazio de mais de dois alcances (duas seções afastadas), corta no meio
    // dele, onde um lado não influi no outro. Mediana colada na ponta: seção de furos na mesma coordenada; o corte sai um
    // pouco ao lado dela, para a sobreposição dos blocos ainda alcançá-la (sem isso tudo ficaria num bloco só)
    ids.sort((p,q)=>x[p*3+k]-x[q*3+k]);const V=i=>x[ids[i]*3+k],q4=ids.length>>2;let m=V(ids.length>>1),vazio=2;for(let i=q4;i<ids.length-q4;i++)if(V(i+1)-V(i)>vazio){vazio=V(i+1)-V(i);m=(V(i+1)+V(i))/2;}
    if(vazio===2){const lado=Math.min(.3,(b[k]-a[k])/2);if(m-a[k]<.12)m=a[k]+lado;else if(b[k]-m<.12)m=b[k]-lado;}
    const h1=hi.slice(),l2=lo.slice();h1[k]=m;l2[k]=m;divide(ids.filter(i=>x[i*3+k]<m),lo,h1,prof+1);divide(ids.filter(i=>x[i*3+k]>=m),l2,hi,prof+1);
  };
  divide(Array.from({length:n},(_,i)=>i),lo,hi,0);
  const uma=folhas.length===1;let feitas=0;
  for(const f of folhas){
    f.m=[0,1,2].map(k=>(f.lo[k]+f.hi[k])/2);const e=f.e=[0,1,2].map(k=>Math.min(.5,Math.max(.12,(f.hi[k]-f.lo[k])/2*sobra)));f.r=[0,1,2].map(k=>uma?Infinity:(f.hi[k]-f.lo[k])/2+e[k]);
    const ids=[];for(let i=0;i<n;i++)if(uma||(Math.abs(x[i*3]-f.m[0])<f.r[0]&&Math.abs(x[i*3+1]-f.m[1])<f.r[1]&&Math.abs(x[i*3+2]-f.m[2])<f.r[2]))ids.push(i);
    const N=f.n=ids.length,X=f.x=new Float64Array(N*3),V=new Float64Array(N);ids.forEach((i,j)=>{X[j*3]=x[i*3];X[j*3+1]=x[i*3+1];X[j*3+2]=x[i*3+2];V[j]=v[i];});
    for(let ep=pep;;ep=Math.max(1e-6,ep*30)){
      const K=new Float64Array(N*N);for(let i=0;i<N;i++){for(let j=0;j<i;j++){const a=X[i*3]-X[j*3],b=X[i*3+1]-X[j*3+1],c=X[i*3+2]-X[j*3+2];K[i*N+j]=F(Math.sqrt(a*a+b*b+c*c)/ro);}K[i*N+i]=1+ep;}
      if(!cholesky(K,N)){if(ep>.1)erro('Os furos não formam um conjunto que se possa interpolar.');continue;}
      if(o.media==null){const um=resolve(K,N,new Float64Array(N).fill(1)),w=resolve(K,N,V);let a=0,b=0;for(let i=0;i<N;i++){a+=w[i];b+=um[i];}f.c=a/b;for(let i=0;i<N;i++)w[i]-=f.c*um[i];f.w=w;}
      else{f.c=o.media;for(let i=0;i<N;i++)V[i]-=o.media;f.w=resolve(K,N,V);}
      break;
    }
    feitas++;yield {etapa:'ajuste',parte:feitas/folhas.length};
  }
  const ir=1/ro,ro2=ro*ro;
  const local=(f,X,Y,Z)=>{const p=f.x,w=f.w,N=f.n;let s=f.c;for(let i=0,j=0;i<N;i++,j+=3){const a=p[j]-X,b=p[j+1]-Y,c=p[j+2]-Z,d=a*a+b*b+c*c;if(d<ro2){const q=Math.sqrt(d)*ir,e=(1-q)*(1-q);s+=w[i]*e*e*(4*q+1);}}return s;};
  const valor=(X,Y,Z)=>{
    if(uma)return local(folhas[0],X,Y,Z);let s=0,t=0;
    // peso 1 no miolo do bloco, caindo a zero na faixa em que ele se sobrepõe aos vizinhos
    for(const f of folhas){const a=(f.r[0]-Math.abs(X-f.m[0]))/f.e[0]*.5;if(a<=0)continue;const b=(f.r[1]-Math.abs(Y-f.m[1]))/f.e[1]*.5;if(b<=0)continue;const c=(f.r[2]-Math.abs(Z-f.m[2]))/f.e[2]*.5;if(c<=0)continue;
      const w=(a<1?a*a*(3-2*a):1)*(b<1?b*b*(3-2*b):1)*(c<1?c*c*(3-2*c):1);if(w<1e-9)continue;t+=w;s+=w*local(f,X,Y,Z);}
    return t?s/t:NaN;
  };
  return {valor,folhas:folhas.length};
}
/* Distância até o trecho de dentro mais próximo, em alcances (só interessa até pouco mais de 1). */
function perto(segs){
  const lado=.5,m=new Map(),chave=(a,b,c)=>(a+512)*1048576+(b+512)*1024+(c+512),f=v=>Math.floor(v/lado),R=1.12;
  segs.forEach((s,i)=>{const l=[0,1,2].map(k=>f(Math.min(s[0][k],s[1][k])-R)),h=[0,1,2].map(k=>f(Math.max(s[0][k],s[1][k])+R));
    for(let a=l[0];a<=h[0];a++)for(let b=l[1];b<=h[1];b++)for(let c=l[2];c<=h[2];c++){const q=chave(a,b,c),t=m.get(q);t?t.push(i):m.set(q,[i]);}});
  const D=new Float64Array(segs.length*7);segs.forEach(([p,q],i)=>{const a=q[0]-p[0],b=q[1]-p[1],c=q[2]-p[2],l=a*a+b*b+c*c;D.set([p[0],p[1],p[2],a,b,c,l>1e-18?1/l:0],i*7);});
  return (X,Y,Z)=>{
    const l=m.get(chave(f(X),f(Y),f(Z)));if(!l)return 2;let r=4;
    for(let q=0;q<l.length;q++){const i=l[q]*7,x=X-D[i],y=Y-D[i+1],z=Z-D[i+2];let t=(x*D[i+3]+y*D[i+4]+z*D[i+5])*D[i+6];t=t<0?0:t>1?1:t;const a=x-t*D[i+3],b=y-t*D[i+4],c=z-t*D[i+5],d=a*a+b*b+c*c;if(d<r)r=d;}
    return Math.sqrt(r);
  };
}

/* ------------------------------------------------------- cubos marchantes -- */
/* Cantos 0–7 = bits x,y,z. Em cada face com cantos positivos em diagonal, os positivos ficam separados: a regra é a
   mesma vista dos dois cubos vizinhos, e a casca fecha. Os polígonos são cortados sem usar diagonal sobre uma face do
   cubo (ela poderia coincidir com a do vizinho e deixar quatro triângulos na mesma aresta); não havendo corte, entra
   um ponto no meio. */
let TABELA=null;
function tabela(){
  if(TABELA)return TABELA;
  const ar=[],id={};for(let a=0;a<8;a++)for(const b of [1,2,4])if(!(a&b)){id[a+','+(a|b)]=ar.length;ar.push([a,a|b]);}
  const aresta=(a,b)=>id[Math.min(a,b)+','+Math.max(a,b)],faces=[];
  for(const e of [1,2,4]){const [u,w]=[1,2,4].filter(k=>k!==e);for(const l of [0,e])faces.push([l,l|u,l|u|w,l|w]);}
  const naFace=ar.map(([a,b])=>faces.map(f=>f.includes(a)&&f.includes(b))),mesma=(p,q)=>faces.some((_,k)=>naFace[p][k]&&naFace[q][k]);
  const co=a=>[a&1,a>>1&1,a>>2&1],meio=e=>{const p=co(ar[e][0]),q=co(ar[e][1]);return [0,1,2].map(k=>(p[k]+q[k])/2);};
  const casos=[];
  for(let caso=0;caso<256;caso++){
    const pos=c=>caso>>c&1,liga=new Map(),junta=(p,q)=>{for(const [a,b] of [[p,q],[q,p]])liga.has(a)?liga.get(a).push(b):liga.set(a,[b]);};
    for(const f of faces){const cr=[];for(let i=0;i<4;i++){const a=f[i],b=f[(i+1)%4];if(pos(a)!==pos(b))cr.push({e:aresta(a,b),i});}
      if(cr.length===2)junta(cr[0].e,cr[1].e);
      else if(cr.length===4)for(let i=0;i<4;i++)if(pos(f[i]))junta(aresta(f[(i+3)%4],f[i]),aresta(f[i],f[(i+1)%4]));}
    const visto=new Set(),lacos=[];
    for(const ini of liga.keys()){if(visto.has(ini))continue;const l=[ini];visto.add(ini);for(let u=ini,a=-1;;){const w=liga.get(u),p=w[0]===a||(visto.has(w[0])&&w[0]!==ini)?w[1]:w[0];if(p===ini||visto.has(p))break;visto.add(p);l.push(p);a=u;u=p;}
      // sentido: a normal aponta para fora (do positivo para o negativo)
      const c=[0,0,0],nor=[0,0,0],ms=l.map(meio);ms.forEach(m=>{for(let k=0;k<3;k++)c[k]+=m[k]/ms.length;});
      ms.forEach((m,i)=>{const q=ms[(i+1)%ms.length],a=m.map((v,k)=>v-c[k]),b=q.map((v,k)=>v-c[k]);nor[0]+=a[1]*b[2]-a[2]*b[1];nor[1]+=a[2]*b[0]-a[0]*b[2];nor[2]+=a[0]*b[1]-a[1]*b[0];});
      let s=0;l.forEach(e=>{const [a,b]=ar[e],p=pos(a)?a:b,q=pos(a)?b:a,u=co(p),w=co(q);for(let k=0;k<3;k++)s+=nor[k]*(w[k]-u[k]);});if(s<0)l.reverse();lacos.push(l);}
    const corta=l=>{const n=l.length;if(n===3)return [l.slice()];
      const memo=new Map(),r=(i,j)=>{if(j-i<2)return [];const q=i+','+j;if(memo.has(q))return memo.get(q);let ok=null;
        for(let k=i+1;k<j&&!ok;k++){const vale=(p,q)=>q-p===1||(p===0&&q===n-1)||!mesma(l[p],l[q]);if(!vale(i,k)||!vale(k,j))continue;const a=r(i,k),b=a&&r(k,j);if(b)ok=[...a,[l[i],l[k],l[j]],...b];}
        memo.set(q,ok);return ok;};return r(0,n-1);};
    casos.push(lacos.map(l=>({l,t:corta(l)})));
  }
  return TABELA={arestas:ar,casos};
}
/* Percorre a partir dos trechos de dentro e só avalia o que precisa: o corpo é o que está ligado a um furo. */
function* casca(F,g,sementes,o={}){
  const {nx,ny,nz}=g,nxy=nx*ny,N=nxy*nz,V=new Float32Array(N).fill(NaN),pilha=[],em=(i,j,k)=>i+j*nx+k*nxy;let feitos=0;
  const mede=(i,j,k)=>{const q=em(i,j,k);if(V[q]===V[q])return;let f=i===0||j===0||k===0||i===nx-1||j===ny-1||k===nz-1?-1:F(g.o[0]+i*g.d[0],g.o[1]+j*g.d[1],g.o[2]+k*g.d[2]);if(!(f===f))f=-1;if(Math.abs(f)<1e-7)f=f>0?1e-7:-1e-7;V[q]=f;feitos++;if(f>0)pilha.push(q);};
  for(const p of sementes){const a=[0,1,2].map(k=>Math.floor((p[k]-g.o[k])/g.d[k]));for(let c=0;c<8;c++){const i=a[0]+(c&1),j=a[1]+(c>>1&1),k=a[2]+(c>>2);if(i>=0&&j>=0&&k>=0&&i<nx&&j<ny&&k<nz)mede(i,j,k);}if((feitos&2047)<8)yield {etapa:'corpo',feitos};}
  let conta=0;
  while(pilha.length){const q=pilha.pop(),k=Math.floor(q/nxy),r=q-k*nxy,j=Math.floor(r/nx),i=r-j*nx;for(let c=-1;c<2;c++)for(let b=-1;b<2;b++)for(let a=-1;a<2;a++)if(a||b||c)mede(i+a,j+b,k+c);if((++conta&255)===0)yield {etapa:'corpo',feitos};}
  if(o.maxFaces){
    const T=tabela(),q8=[0,1,nx,nx+1,nxy,nxy+1,nxy+nx,nxy+nx+1],quantas=T.casos.map(l=>l.reduce((a,c)=>a+(c.t?c.t.length:c.l.length),0));let n=0;
    for(let k=0;k<nz-1;k++){for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const q=em(i,j,k);let caso=0;for(let c=0;c<8;c++)if(V[q+q8[c]]>0)caso|=1<<c;if(caso)n+=quantas[caso];}if((k&7)===0)yield {etapa:'corpo',feitos};}
    if(n>o.maxFaces)return {demais:n};
  }
  const T=tabela(),vs=[],fs=[],mapa=new Map(),passoAresta=[1,nx,nxy],eixoDe=T.arestas.map(([a,b])=>({1:0,2:1,4:2})[b-a]);
  const vertice=(i,j,k,e)=>{
    const a=T.arestas[e][0],x=i+(a&1),y=j+(a>>1&1),z=k+(a>>2),q=em(x,y,z),ei=eixoDe[e],ch=q*3+ei;let v=mapa.get(ch);if(v!==undefined)return v;
    const f0=V[q],f1=V[q+passoAresta[ei]],p=[g.o[0]+x*g.d[0],g.o[1]+y*g.d[1],g.o[2]+z*g.d[2]];
    // raiz ao longo da aresta com a função inteira: regra falsa com freio
    let lo=0,hi=1,fl=f0,fh=f1,t=f0/(f0-f1);for(let n=0;n<(o.refino??3);n++){const u=p.slice();u[ei]+=t*g.d[ei];const f=F(u[0],u[1],u[2]);if(!(f===f)||Math.abs(f)<2e-4)break;if((f>0)===(fl>0)){lo=t;fl=f;fh*=.6;}else{hi=t;fh=f;fl*=.6;}t=lo+(hi-lo)*Math.min(.95,Math.max(.05,fl/(fl-fh)));}
    p[ei]+=Math.min(.97,Math.max(.03,t))*g.d[ei];v=vs.length;vs.push(p);mapa.set(ch,v);return v;
  };
  let n=0;
  for(let k=0;k<nz-1;k++){for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    const q=em(i,j,k);let caso=0,tem=0;for(let c=0;c<8;c++){const f=V[q+(c&1)+(c&2?nx:0)+(c&4?nxy:0)];if(f>0)caso|=1<<c;if(f===f)tem++;}
    if(!caso||caso===255)continue;if(tem<8)erro('Casca incompleta.');
    for(const {l,t} of T.casos[caso]){if(t)for(const [a,b,c] of t)fs.push([vertice(i,j,k,a),vertice(i,j,k,b),vertice(i,j,k,c)]);
      else{const ids=l.map(e=>vertice(i,j,k,e)),m=[0,0,0];ids.forEach(u=>{for(let e=0;e<3;e++)m[e]+=vs[u][e]/ids.length;});const c=vs.length;vs.push(m);ids.forEach((u,e)=>fs.push([u,ids[(e+1)%ids.length],c]));}}
    if((++n&1023)===0)yield {etapa:'casca',parte:k/nz};}
  }
  return {vertices:vs,faces:fs,nos:feitos};
}
/* Pedaços da casca, com o volume de cada um; sai o que tem menos que `minimo` m³ (corpo solto ou vazio interno). */
function pedacos(M,minimo){
  const pai=new Int32Array(M.vertices.length).map((_,i)=>i),raiz=i=>{while(pai[i]!==i){pai[i]=pai[pai[i]];i=pai[i];}return i;};
  for(const [a,b,c] of M.faces){const p=raiz(a),q=raiz(b);if(p!==q)pai[p]=q;const r=raiz(c),s=raiz(b);if(r!==s)pai[r]=s;}
  const vol=new Map(),O=M.vertices[0]||[0,0,0];
  for(const [a,b,c] of M.faces){const r=raiz(a),p=M.vertices[a],q=M.vertices[b],s=M.vertices[c],ax=p[0]-O[0],ay=p[1]-O[1],az=p[2]-O[2],bx=q[0]-O[0],by=q[1]-O[1],bz=q[2]-O[2],cx=s[0]-O[0],cy=s[1]-O[1],cz=s[2]-O[2];vol.set(r,(vol.get(r)||0)+(ax*(by*cz-bz*cy)-ay*(bx*cz-bz*cx)+az*(bx*cy-by*cx))/6);}
  const fica=new Set([...vol].filter(([,v])=>Math.abs(v)>=minimo).map(([r])=>r)),novo=new Int32Array(M.vertices.length).fill(-1),vertices=[],faces=[];
  for(const f of M.faces){if(!fica.has(raiz(f[0])))continue;faces.push(f.map(i=>{if(novo[i]<0){novo[i]=vertices.length;vertices.push(M.vertices[i]);}return novo[i];}));}
  const vs=[...vol].filter(([r])=>fica.has(r)).map(([,v])=>v).sort((a,b)=>b-a);
  return {vertices,faces,volume:vs.reduce((a,b)=>a+b,0),corpos:vs.filter(v=>v>0).length,vazios:vs.filter(v=>v<0).length,retirados:vol.size-fica.size,volumeRetirado:[...vol].reduce((s,[r,v])=>s+(fica.has(r)?0:Math.abs(v)),0)};
}
/* Ponto dentro da casca: conta as faces acima dele. */
function dentroDe(M){
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;for(const p of M.vertices){if(p[0]<x0)x0=p[0];if(p[0]>x1)x1=p[0];if(p[1]<y0)y0=p[1];if(p[1]>y1)y1=p[1];}
  const n=Math.max(1,Math.min(400,Math.round(Math.sqrt(M.faces.length/2)))),dx=(x1-x0)/n||1,dy=(y1-y0)/n||1,cx=Array.from({length:n*n},()=>[]),lim=v=>Math.max(0,Math.min(n-1,v));
  M.faces.forEach((f,i)=>{const p=f.map(k=>M.vertices[k]),a=lim(Math.floor((Math.min(p[0][0],p[1][0],p[2][0])-x0)/dx)),b=lim(Math.floor((Math.max(p[0][0],p[1][0],p[2][0])-x0)/dx)),c=lim(Math.floor((Math.min(p[0][1],p[1][1],p[2][1])-y0)/dy)),d=lim(Math.floor((Math.max(p[0][1],p[1][1],p[2][1])-y0)/dy));for(let j=c;j<=d;j++)for(let k=a;k<=b;k++)cx[k+j*n].push(i);});
  return p=>{const X=p[0]+1.234e-5,Y=p[1]+2.718e-5,Z=p[2];if(!(X>=x0&&X<=x1&&Y>=y0&&Y<=y1))return false;let c=0;
    for(const i of cx[lim(Math.floor((X-x0)/dx))+lim(Math.floor((Y-y0)/dy))*n]){const [a,b,d]=M.faces[i].map(k=>M.vertices[k]),q=(b[1]-d[1])*(a[0]-d[0])+(d[0]-b[0])*(a[1]-d[1]);if(!q)continue;const u=((b[1]-d[1])*(X-d[0])+(d[0]-b[0])*(Y-d[1]))/q,w=((d[1]-a[1])*(X-d[0])+(a[0]-d[0])*(Y-d[1]))/q;if(u<0||w<0||u+w>1)continue;if(u*a[2]+w*b[2]+(1-u-w)*d[2]>Z)c^=1;}
    return !!c;};
}

/* Cota do terreno numa grade regular {x0,y0,p,nx,ny,z}. Fora dela: NaN ou, com `preso`, a cota da borda. */
function terreno(T,preso){
  return (x,y)=>{let a=(x-T.x0)/T.p,b=(y-T.y0)/T.p;if(preso){a=Math.max(0,Math.min(T.nx-1.001,a));b=Math.max(0,Math.min(T.ny-1.001,b));}const i=Math.floor(a),j=Math.floor(b);if(!(i>=0&&j>=0&&i<T.nx-1&&j<T.ny-1))return NaN;const u=a-i,w=b-j,q=i+j*T.nx,z=T.z;return (z[q]*(1-u)+z[q+1]*u)*(1-w)+(z[q+T.nx]*(1-u)+z[q+T.nx+1]*u)*w;};
}

/* Bocas de galeria, só com indício direto: o furo sobe íngreme, está ao lado e na cota de um que sobe assim, ou outro furo
   passa logo acima da boca. Pela inclinação não dá para dizer: encosta e talude de cava passam de 40°. Na dúvida a boca
   vale como chão, e o resumo diz de quantas ele veio. */
function subterraneas(furos){
  const B=furos.map(f=>f.t[0]),dist=(a,b,d)=>Math.abs(a.x-b.x)<=d&&Math.abs(a.y-b.y)<=d?Math.hypot(a.x-b.x,a.y-b.y):Infinity,sobe=B.filter((b,i)=>furos[i].t.some(p=>p.z>b.z+10&&p.z-b.z>=Math.hypot(p.x-b.x,p.y-b.y))),P=[];
  for(const f of furos){const n=f.t[f.t.length-1].md,k=Math.min(200,Math.ceil(n/10));for(let i=0;i<=k;i++){const [x,y,z]=ponto(f.t,n*i/k);P.push({x,y,z});}}
  return B.map(b=>sobe.some(a=>Math.abs(a.z-b.z)<=5&&dist(a,b,60)<=60)||P.some(p=>p.z>b.z+10&&p.z-b.z>10+1.5*dist(p,b,30)));
}
/* Onde o terreno não tem cota, vale a mais próxima entre a borda dele e as bocas dos furos de superfície: sem isso o
   corpo subiria um alcance inteiro acima do chão. `falta` marca essas células, para o resumo dizer quanto do corpo
   depende delas. */
function completa(T,furos){
  if(T.falta!==undefined)return T;const {nx,ny,p,x0,y0}=T,N=nx*ny;let vazias=0;for(let i=0;i<N;i++)if(!(T.z[i]===T.z[i]))vazias++;if(!vazias)return {...T,falta:null};
  const z=Float32Array.from(T.z),falta=new Uint8Array(N),de=new Int32Array(N).fill(-1);for(let i=0;i<N;i++)if(z[i]===z[i])de[i]=i;else falta[i]=1;
  const tenta=(q,i,j,r)=>{const v=de[r];if(v<0)return;const a=i-v%nx,b=j-Math.floor(v/nx),w=de[q];if(w>=0){const c=i-w%nx,d=j-Math.floor(w/nx);if(c*c+d*d<=a*a+b*b)return;}de[q]=v;};
  const espalha=()=>{for(let g=0;g<2;g++){
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const q=i+j*nx;if(i)tenta(q,i,j,q-1);if(j){tenta(q,i,j,q-nx);if(i)tenta(q,i,j,q-nx-1);if(i<nx-1)tenta(q,i,j,q-nx+1);}}
    for(let j=ny-1;j>=0;j--)for(let i=nx-1;i>=0;i--){const q=i+j*nx;if(i<nx-1)tenta(q,i,j,q+1);if(j<ny-1){tenta(q,i,j,q+nx);if(i<nx-1)tenta(q,i,j,q+nx+1);if(i)tenta(q,i,j,q+nx-1);}}
  }};
  const fundo=subterraneas(furos),bocas={usadas:0,galeria:0,de:Infinity,ate:-Infinity};
  furos.forEach((f,k)=>{const b=f.t[0],i=Math.round((b.x-x0)/p),j=Math.round((b.y-y0)/p),q=i+j*nx;if(!(i>=0&&j>=0&&i<nx&&j<ny&&falta[q]))return;if(fundo[k]){bocas.galeria++;return;}bocas.usadas++;bocas.de=Math.min(bocas.de,b.z);bocas.ate=Math.max(bocas.ate,b.z);de[q]=q;z[q]=b.z;});espalha();
  const c=Float32Array.from(z);for(let i=0;i<N;i++)if(falta[i]&&de[i]>=0)c[i]=z[de[i]];return {...T,z:c,falta,bocas};
}

/* ------------------------------------------------------------------ corpo -- */
/* O mesmo furo em duas camadas (campanha importada de novo) entra uma vez só: a cópia encurtaria o alcance sugerido e
   faria a prova dos furos escondidos acertar sempre. Vale a descrição de quem vem primeiro na lista e, onde ela não
   descreve, a do outro (`completados`, em metros): quem reimporta só o minério ou só o trecho aprofundado não perde o
   resto. É o mesmo furo quando a boca coincide e também coincide o nome ou o fundo; leque de furos na mesma praça são
   furos diferentes. */
function junta(novo,velho,dentro){
  const vale=l=>l.filter(g=>g.n&&g.b>g.a).sort((p,q)=>p.a-q.a),N=vale(novo),r=N.slice();let completados=0,discordam=0;
  for(const g of vale(velho)){let a=g.a;const poe=b=>{if(b-a>1e-3){r.push({a,b,n:g.n});completados+=b-a;}};
    for(const q of N){if(q.b<=g.a)continue;if(q.a>=g.b)break;if(dentro.has(q.n)!==dentro.has(g.n))discordam+=Math.min(q.b,g.b)-Math.max(q.a,g.a);poe(q.a);a=Math.max(a,q.b);}
    poe(g.b);}
  return {log:r,completados,discordam};
}
/* Trajetória do furo repetido: a mais nova até onde ela vai (survey corrigido vale) e, daí para baixo, o resto da antiga
   emendado no fim dela. `longe`: maior distância entre as duas na parte comum. */
function emenda(nova,velha){
  const n=nova[nova.length-1],fim=Math.min(n.md,velha[velha.length-1].md);let longe=0;for(let i=0;i<=10;i++){const a=ponto(nova,fim*i/10),b=ponto(velha,fim*i/10);longe=Math.max(longe,Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]));}
  if(!(velha[velha.length-1].md>n.md+.01))return {t:nova,longe};const v=ponto(velha,n.md);
  return {t:[...nova,...velha.filter(p=>p.md>n.md+.01).map(p=>({x:p.x+n.x-v[0],y:p.y+n.y-v[1],z:p.z+n.z-v[2],md:p.md}))],longe};
}
function preparaFuros(furos,o){
  if(furos.pronto)return furos.pronto;
  const dentro=new Set(o.litologias||[]),L=[],r=[],bocas=new Map(),nome=f=>String(f.id??'').trim().toLowerCase(),longe=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z),fim=t=>t[t.length-1];let ignorados=0,metrosIgn=0,semLog=0,semTraco=0,repetidos=0,discordam=0,completados=0,trajetorias=0;
  for(const f of furos){
    if(!(f.log||[]).some(g=>g.n)){semLog++;continue;}if(!(f.trace?.length>1)){semTraco++;continue;}
    const t=f.trace,a=Math.floor(t[0].x),b=Math.floor(t[0].y);let igual=null;
    for(let i=-1;i<2&&!igual;i++)for(let j=-1;j<2&&!igual;j++)igual=(bocas.get((a+i)+','+(b+j))||[]).find(q=>longe(q.t[0],t[0])<1&&(nome(q)===nome(f)||longe(fim(q.t),fim(t))<1));
    if(igual){repetidos++;const u=junta(igual.log,f.log,dentro);igual.log=u.log;completados+=u.completados;discordam+=u.discordam;const e=emenda(igual.t,t);igual.t=e.t;if(e.longe>5)trajetorias++;continue;}
    const u={id:f.id,t,log:f.log},k=a+','+b;L.push(u);bocas.has(k)?bocas.get(k).push(u):bocas.set(k,[u]);
  }
  for(const f of L){const s=trechos(f,dentro,o.minimo||0);if(!s.length)continue;ignorados+=s.ignorados;metrosIgn+=s.metros;r.push({id:f.id,t:f.t,s});}
  return {furos:r,ignorados,metrosIgn,semLog,semTraco,repetidos,discordam,completados,trajetorias};
}
/* Lista já preparada, para uma conta chamar a outra sem refazer (nem reler) os furos. */
const prontos=furos=>Object.assign(furos.slice(),{pronto:{furos,ignorados:0,metrosIgn:0,semLog:0,semTraco:0,repetidos:0,discordam:0,completados:0,trajetorias:0}});
const SEM_FUROS='Nenhum furo tem descrição de litologia e trajetória. A trajetória vem da importação do collar e do survey.',SEM_LITO='Nenhum trecho dos furos tem a litologia escolhida.';
/* Distância típica de um furo ao vizinho (metade deles tem outro mais perto que isso). */
function vizinho(furos){
  const P=furos.map(f=>{const n=f.t[f.t.length-1].md;return [0,.25,.5,.75,1].map(k=>ponto(f.t,n*k));}),passo=Math.max(1,Math.floor(P.length/400)),l=[];if(P.length<2)return NaN;
  for(let i=0;i<P.length;i+=passo){let m=Infinity;for(let j=0;j<P.length;j++)if(j!==i)for(const a of P[i])for(const b of P[j]){const d=(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;if(d<m)m=d;}l.push(Math.sqrt(m));}
  return l.sort((a,b)=>a-b)[l.length>>1];
}
const centro=furos=>{const c=[0,0,0];let n=0;for(const f of furos)for(const p of [f.t[0],f.t[f.t.length-1]]){c[0]+=p.x;c[1]+=p.y;c[2]+=p.z;n++;}return c.map(v=>v/n);};
/* Valores aferidos com o Babbitt (corpo publicado) e com um banco de calcário de 52 furos, escondendo furos. */
const PADRAO={raio:4,teto:.5,media:null,pepita:1e-6,max:240,plano:[2,1.6]};
function* modelo(furos,o){
  const E=eixos(o,o.centro||centro(furos)),A=amostras(furos,E,o);if(!A.segs.length)erro(SEM_LITO);
  const v=distancias(A,o.teto||PADRAO.teto),R=yield* ajusta(A.x,v,{...PADRAO,...o});return {E,A,v,R};
}
function* corpo(entrada,o){
  const P=preparaFuros(entrada,o),furos=P.furos;if(!furos.length)erro(SEM_FUROS);
  const M=yield* modelo(furos,o),{E,A,R}=M,D=perto(A.segs),T=o.terreno?completa(o.terreno,furos):null;
  const cota=T?terreno(T,true):null;
  const F=(X,Y,Z)=>{const d=1-D(X,Y,Z);if(d<=0)return d;let f=d;if(cota){const p=E.volta([X,Y,Z]),z=cota(p[0],p[1]);if(z===z){const q=(z-p[2])/E.r[2];if(q<f)f=q;if(f<=0)return f;}}const r=R.valor(X,Y,Z);return r<f?r:f;};
  // grade nos eixos do corpo: mais fina na direção da espessura quando o alcance ali é menor
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const s of A.segs)for(const p of s)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);}
  const maxNos=o.maxNos||4e6,auto=!(o.resolucao>0),rmax=Math.max(...E.r),fator=E.r.map(r=>Math.max(.25,r/rmax));let res=o.resolucao||0;
  const dims=h=>E.r.map((r,k)=>Math.ceil((hi[k]-lo[k]+2)*r/(h*fator[k]))+4),nos=h=>dims(h).reduce((a,b)=>a*b,1);
  if(!(res>0)){res=rmax/16;const alvo=o.nosAuto||9e5;for(let i=0;i<60&&nos(res)>alvo;i++)res*=1.08;
    // ao menos três células na espessura da camada e em cada alcance, até onde a memória deixa
    const fino=Math.min(espessura(furos,o)/3/fator[2]||Infinity,...E.r.map((r,k)=>r/3/fator[k]));if(fino>0&&fino<res){let h=res;while(h/1.08>=fino&&nos(h/1.08)<maxNos*.6)h/=1.08;res=h;}
    const v=bonito(res);res=nos(v)<=maxNos?v:res;}
  if(nos(res)>maxNos){let h=res;while(nos(h)>maxNos)h*=1.05;erro('A resolução de '+res+' m daria '+Math.round(nos(res)/1e6)+' milhões de pontos. Use '+Math.ceil(h)+' m ou mais.');}
  const sem=[];for(const s of A.segs)sem.push([0,1,2].map(k=>(s[0][k]+s[1][k])/2));let n,g,bruto;
  // célula escolhida aqui: se a malha passar do que a tela aceita, refaz maior em vez de recusar
  for(let vez=0;;vez++){
    n=dims(res);g={nx:n[0],ny:n[1],nz:n[2],d:E.r.map((r,k)=>res*fator[k]/r),o:null};g.o=[0,1,2].map(k=>(lo[k]+hi[k])/2-(n[k]-1)/2*g.d[k]);
    bruto=yield* casca(F,g,sem,{...o,maxFaces:auto&&vez<5?o.facesAuto:0});if(!bruto.demais)break;res=bonito(res*Math.sqrt(bruto.demais/o.facesAuto)*1.05);
  }
  if(!bruto.faces.length)erro('Com estes alcances e esta resolução nenhum corpo se forma. Diminua a resolução ou aumente o alcance.');
  bruto.vertices=bruto.vertices.map(u=>E.volta(u));bruto.faces.forEach(f=>{const t=f[1];f[1]=f[2];f[2]=t;});   // os três versores formam um sistema canhoto
  const S=pedacos(bruto,o.minVolume||0);if(!S.faces.length)erro('Todos os pedaços do corpo têm menos que o volume mínimo.');
  let sem1=0;if(T)for(const v of S.vertices){const i=Math.round((v[0]-T.x0)/T.p),j=Math.round((v[1]-T.y0)/T.p);if(!(i>=0&&j>=0&&i<T.nx&&j<T.ny)||T.falta?.[i+j*T.nx])sem1++;}
  return {...S,resolucao:res,passo:res*Math.min(...fator),passos:fator.map(f=>f*res),grossa:E.r.some((r,k)=>res*fator[k]>r/2),semTerreno:sem1/S.vertices.length,chao:T?.bocas||null,vizinho:vizinho(furos),repetidos:P.repetidos,discordam:P.discordam,completados:P.completados,trajetorias:P.trajetorias,nos:bruto.nos,grade:n,folhas:R.folhas,amostras:A.n,contatos:A.contatos,furos:furos.length,furosDentro:furos.filter(f=>f.s.some(s=>s.c)).length,ignorados:P.ignorados,metrosIgnorados:P.metrosIgn,semLog:P.semLog,semTraco:P.semTraco};
}
const bonito=v=>{const e=10**Math.floor(Math.log10(v)),m=v/e;return (m<=1?1:m<=1.5?1.5:m<=2?2:m<=2.5?2.5:m<=3?3:m<=4?4:m<=5?5:m<=6?6:m<=8?8:10)*e;};
/* Quanto dos furos o sólido pronto respeita, em metros de testemunho. O que está acima do terreno não conta. */
function confere(M,entrada,o){
  const {furos}=preparaFuros(entrada,o),d=dentroDe(M),cota=o.terreno?terreno(completa(o.terreno,furos)):null,r={dentro:0,dentroCerto:0,fora:0,foraErrado:0,acima:0};
  for(const f of furos)for(const s of f.s){const n=Math.max(1,Math.ceil((s.b-s.a)/.5)),p=(s.b-s.a)/n;for(let i=0;i<n;i++){const u=ponto(f.t,s.a+(i+.5)*p);if(cota&&u[2]>cota(u[0],u[1])){r.acima+=p;continue;}const e=d(u);if(s.c){r.dentro+=p;if(e)r.dentroCerto+=p;}else{r.fora+=p;if(e)r.foraErrado+=p;}}}
  return r;
}
/* Poucos furos: mais grupos, para um ou dois deles não decidirem. */
const grupos=n=>n<=80?10:n<=150?6:4;
/* Afere: esconde grupos de furos, refaz a função sem eles e confere se acerta o que eles têm. Se a direção ou o alcance
   vieram da sugestão (`refaz`: {direcao, alcance:[…]}), eles também são procurados de novo sem os furos escondidos;
   usar os que foram achados com todos os furos seria contar com a resposta. */
function* afere(entrada,o,quantos){
  const {furos}=preparaFuros(entrada,o),c=centro(furos),k=Math.min(quantos||grupos(furos.length),furos.length),r={dentro:0,dentroCerto:0,fora:0,foraErrado:0,furos:0};if(k<2)return r;
  // os grupos se alternam no terreno, para nenhum esconder uma área inteira
  const ord=furos.map((f,i)=>({i,x:f.t[0].x,y:f.t[0].y})).sort((a,b)=>a.x-b.x||a.y-b.y).map(q=>q.i),grupo=new Int32Array(furos.length);ord.forEach((i,p)=>{grupo[i]=p%k;});
  for(let g=0;g<k;g++){
    const treino=furos.filter((_,i)=>grupo[i]!==g),teste=furos.filter((_,i)=>grupo[i]===g);if(!treino.some(f=>f.s.some(s=>s.c)))continue;
    let q=o;if(o.refaz&&treino.length>1){const s=yield* silencio(sugere(prontos(treino),{litologias:o.litologias,amostras:700,direcao:o.refaz.direcao?null:{azimute:o.azimute,mergulho:o.mergulho,giro:o.giro}}),{etapa:'aferindo',parte:g/k}),d=o.refaz.direcao;q={...o,azimute:d?s.azimute:o.azimute,mergulho:d?s.mergulho:o.mergulho,giro:d?s.giro:o.giro,alcance:o.alcance.map((v,i)=>o.refaz.alcance[i]?s.alcance[i]:v)};}
    const M=yield* modelo(treino,{...q,centro:c}),D=perto(M.A.segs);
    for(const f of teste){r.furos++;for(const s of f.s){const n=Math.max(1,Math.ceil((s.b-s.a)/2)),p=(s.b-s.a)/n;for(let i=0;i<n;i++){const u=M.E.ida(ponto(f.t,s.a+(i+.5)*p)),e=(o.semLimite||D(u[0],u[1],u[2])<1)&&M.R.valor(u[0],u[1],u[2])>0;if(s.c){r.dentro+=p;if(e)r.dentroCerto+=p;}else{r.fora+=p;if(e)r.foraErrado+=p;}}}}
    yield {etapa:'aferindo',parte:(g+1)/k};
  }
  r.refeita=!!o.refaz;return r;
}
/* Espessura típica dos trechos de dentro, na perpendicular do plano do corpo: metade dos metros está em trechos
   mais espessos que ela (contar trechos daria peso demais aos picadinhos). */
function espessura(furos,o){
  const N=eixos({...o,alcance:[1,1,1]},[0,0,0]).v[2],l=furos.flatMap(f=>f.s.filter(q=>q.c).map(q=>{const u=ponto(f.t,q.a),v=ponto(f.t,q.b);return Math.abs((v[0]-u[0])*N[0]+(v[1]-u[1])*N[1]+(v[2]-u[2])*N[2]);})).sort((a,b)=>a-b),meio=l.reduce((a,b)=>a+b,0)/2;let s=0;for(const v of l){s+=v;if(s>=meio)return v;}return 0;
}
/* Direções de camada: planos que passam pelo meio dos trechos de dentro do maior número de furos. A busca por ângulos
   fixos não enxerga camada muito mais fina que a distância entre furos; três furos já dizem o plano dela. */
function planos(furos,quantos){
  const p=[],esp=[];furos.forEach((f,h)=>f.s.forEach(s=>{if(s.c){p.push({h,l:s.b-s.a,u:ponto(f.t,(s.a+s.b)/2)});esp.push(s.b-s.a);}}));const n=p.length,r=[];if(new Set(p.map(q=>q.h)).size<3)return r;
  esp.sort((a,b)=>a-b);const fino=esp[esp.length>>1];let semente=20261225;const sorte=()=>(semente=semente*16807%2147483647)/2147483647;
  const cola=(N,o,tol)=>{const m=new Map();for(const q of p){const d=Math.abs((q.u[0]-o[0])*N[0]+(q.u[1]-o[1])*N[1]+(q.u[2]-o[2])*N[2]);if(d<tol&&!(m.get(q.h)?.d<=d))m.set(q.h,{d,q});}return m;};
  const ajuste=L=>{const c=[0,1,2].map(k=>L.reduce((a,q)=>a+q.u[k],0)/L.length),K=[[0,0,0],[0,0,0],[0,0,0]];for(const q of L)for(let i=0;i<3;i++)for(let j=0;j<3;j++)K[i][j]+=(q.u[i]-c[i])*(q.u[j]-c[j]);
    // menor autovetor por iteração na matriz (traço·I − K)
    const t=K[0][0]+K[1][1]+K[2][2];let v=[.31,.27,.91];for(let g=0;g<200;g++){const w=[0,1,2].map(i=>t*v[i]-K[i][0]*v[0]-K[i][1]*v[1]-K[i][2]*v[2]),l=Math.hypot(...w)||1;v=w.map(q=>q/l);}return {N:v,o:c};};
  for(let g=0;g<600;g++){
    const a=p[Math.floor(sorte()*n)],b=p[Math.floor(sorte()*n)],c=p[Math.floor(sorte()*n)];if(a.h===b.h||b.h===c.h||a.h===c.h)continue;
    const u=[0,1,2].map(k=>b.u[k]-a.u[k]),v=[0,1,2].map(k=>c.u[k]-a.u[k]),N=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...N);if(l<.2*Math.hypot(...u)*Math.hypot(...v))continue;
    const tol=Math.max(fino,Math.hypot(...u)*.05),m=cola(N.map(q=>q/l),a.u,tol);if(m.size>=4)r.push({votos:m.size,N:N.map(q=>q/l),o:a.u,tol});
  }
  r.sort((a,b)=>b.votos-a.votos);const bons=[];
  for(const q of r){if(bons.length>=quantos)break;let {N,o}=q;for(let g=0;g<4;g++){const L=[...cola(N,o,q.tol).values()].map(e=>e.q);if(L.length<3)break;({N,o}=ajuste(L));}
    if(N[2]<0)N=N.map(e=>-e);if(bons.some(b=>Math.abs(b.N[0]*N[0]+b.N[1]*N[1]+b.N[2]*N[2])>.9976))continue;
    bons.push({N,azimute:((Math.atan2(-N[1],N[0])/RAD)%360+360)%360,mergulho:Math.acos(Math.min(1,N[2]))/RAD});}
  return bons;
}
/* Sugere direção e alcances pelos próprios furos: para cada direção e proporção experimentada, cada amostra é
   classificada só pelas amostras dos OUTROS furos (inverso da distância nos eixos da vez). Vale a que mais acerta;
   se a direção não ajudar de verdade, fica sem direção, que é o mais simples. Com `direcao` ({azimute, mergulho, giro}
   informados pela pessoa) só o alcance é procurado, nessa direção. */
function* sugere(entrada,o){
  o={litologias:o.litologias,minimo:o.minimo,amostras:o.amostras,direcao:o.direcao};const {furos}=preparaFuros(entrada,o);if(!furos.length)erro(SEM_FUROS);if(!furos.some(f=>f.s.some(s=>s.c)))erro(SEM_LITO);
  if(furos.length<2)erro('Há um furo só com litologia e trajetória, e ele não diz até onde o corpo vai. Informe o azimute, o mergulho e os três alcances.');
  const lista=prontos(furos),alvo=o.amostras||1100;let metros=0;for(const f of furos)for(const s of f.s)metros+=s.b-s.a;const passo=Math.max(.5,metros/alvo),X=[],S=[],H=[],W=[];
  furos.forEach((f,h)=>f.s.forEach(s=>{const n=Math.max(1,Math.round((s.b-s.a)/passo)),p=(s.b-s.a)/n;for(let i=0;i<n;i++){X.push(ponto(f.t,s.a+(i+.5)*p));S.push(s.c?1:-1);H.push(h);W.push(p);}}));
  // muitos trechos: a procura usa uma parte das amostras, espalhada por todos os furos
  const total=X.length,c=centro(furos),limite=Math.round(alvo*1.4),parte=[];if(total<=limite)for(let i=0;i<total;i++)parte.push(i);else{let semente=20261226;const sorte=()=>(semente=semente*16807%2147483647)/2147483647;for(let i=0;i<limite;i++)parte.push(Math.min(total-1,Math.floor((i+sorte())*total/limite)));}
  const n=parte.length,h=Int32Array.from(parte,i=>H[i]),s=Float64Array.from(parte,i=>S[i]),w=Float64Array.from(parte,i=>W[i]),x=new Float64Array(n),y=new Float64Array(n),z=new Float64Array(n);
  const arr=v=>{const e=v>=100?10:v>=20?5:1;return Math.max(1,Math.round(v/e)*e);};
  // a distância típica até o furo vizinho nos eixos dados (3 em cada 4 pontos têm outro furo mais perto que isso), com folga
  const folga=q=>{const E=eixos(q,c),U=X.map(p=>E.ida(p)),ds=parte.map(i=>{let m=Infinity;const a=U[i];for(let j=0;j<total;j++){if(H[j]===H[i])continue;const p=U[j][0]-a[0],q=U[j][1]-a[1],k=U[j][2]-a[2],d=p*p+q*q+k*k;if(d<m)m=d;}return Math.sqrt(m);}).sort((a,b)=>a-b);return ds[Math.floor(ds.length*.75)]*1.25;};
  const solto=arr(folga({azimute:0,mergulho:0,giro:0,alcance:[1,1,1]})),livre={azimute:0,mergulho:0,giro:0,alcance:[solto,solto,solto]};
  const grosso=total>800&&metros>3e4?{passo:.1,cresce:3,passoMaior:.5}:{};
  const prova=function*(q,parte){const r=yield* silencio(afere(lista,{...o,...q,...grosso}),{etapa:'provando',parte});return q.acerto=((r.dentro?r.dentroCerto/r.dentro:0)+(r.fora?1-r.foraErrado/r.fora:1))/2;};
  // direção informada pela pessoa: ela vale sempre, e só os alcances são procurados. No plano, a distância até o furo
  // vizinho; na espessura, o que mais acerta entre o dobro da espessura da camada, a folga para um erro de uns 5° na
  // medida de campo e valores maiores. Igual para todos os lados só se isso acertar de verdade, e claramente mais
  if(o.direcao){
    const D={azimute:o.direcao.azimute,mergulho:o.direcao.mergulho,giro:o.direcao.giro||0},a=Math.min(arr(folga({...D,alcance:[1,1,.12]})),arr(solto*3)),fina=2*espessura(furos,D),q=e=>({...D,alcance:[a,a,Math.min(a,arr(e))]}),boa0=q(Math.max(fina,a*.1));
    if(furos.length<4)return {...boa0,acerto:NaN,acertoSem:NaN,semDirecao:false,poucos:furos.length};
    const cand=[boa0];for(const e of [fina,a*.05,a*.2,a*.4]){const c=q(Math.max(1,e));if(!cand.some(d=>d.alcance[2]===c.alcance[2]))cand.push(c);}
    let boa=boa0,nb=yield* prova(boa0,0);for(let i=1;i<cand.length;i++){const v=yield* prova(cand[i],i/(cand.length+1));if(v>nb+.01){nb=v;boa=cand[i];}}
    yield* prova(livre,cand.length/(cand.length+1));const iso=livre.acerto>=.6&&livre.acerto>nb+.02;if(iso){nb=livre.acerto;boa={...livre,...D};}
    return {...boa,acerto:nb,acertoSem:livre.acerto,semDirecao:iso,amostras:n,provas:[livre,...cand]};
  }
  if(furos.length<4)return {...livre,acerto:NaN,acertoSem:NaN,semDirecao:true,poucos:furos.length};
  const nota=(az,me,gi,r)=>{const E=eixos({azimute:az,mergulho:me,giro:gi,alcance:r},c);for(let i=0;i<n;i++){const u=E.ida(X[parte[i]]);x[i]=u[0];y[i]=u[1];z[i]=u[2];}
    let a=0,b=0,d=0,e=0;for(let i=0;i<n;i++){let t=0;const xi=x[i],yi=y[i],zi=z[i],hi=h[i];for(let j=0;j<n;j++){if(h[j]===hi)continue;const p=x[j]-xi,q=y[j]-yi,k=z[j]-zi,m=p*p+q*q+k*k+1;t+=s[j]*w[j]/(m*m);}
      if(s[i]>0){a+=w[i];if(t>0)b+=w[i];}else{d+=w[i];if(t<=0)e+=w[i];}}
    return ((a?b/a:0)+(d?e/d:1))/2;};
  const sem=nota(0,0,0,[1,1,1]);let M={n:sem,az:0,me:0,gi:0,r:[1,1,1]};let feito=0;const PL=planos(furos,4),passos=43*3+24+PL.length*2,passa=()=>({etapa:'direcao',parte:Math.min(1,++feito/passos)});
  const tenta=(az,me,gi,r)=>{const q=nota(az,me,gi,r);if(q>M.n+1e-9)M={n:q,az,me,gi,r};};
  for(const k of [.5,.25,.12]){tenta(0,0,0,[1,1,k]);yield passa();for(const [me,na] of [[15,6],[30,8],[45,8],[60,8],[75,8],[90,4]])for(let i=0;i<na;i++){tenta(i*(me===90?180:360)/na,me,0,[1,1,k]);yield passa();}}
  for(const q of PL)for(const L of [[.5,.25,.12],[.06,.03,.015]]){for(const k of L)tenta(q.azimute,q.mergulho,0,[1,1,k]);yield passa();}
  if(M.r[2]<1){
    for(const d of M.r[2]<.1?[12,6,3,1]:[12,6,3])for(let v=0;v<2;v++){const b=M,k=d/Math.max(.25,Math.sin(Math.max(b.me,8)*RAD));for(const [p,q] of [[k,0],[-k,0],[0,d],[0,-d]]){let az=b.az+p,me=b.me+q;if(me<0){me=-me;az+=180;}if(me>90){me=180-me;az+=180;}tenta((az%360+360)%360,me,0,b.r);}yield passa();if(M===b)break;}
    for(const k of [.7,.35,.18,.08,.04,.02]){tenta(M.az,M.me,0,[1,1,k]);yield passa();}
    const b=M;for(const k of [.6,.35])for(let g=0;g<180;g+=30){tenta(b.az,b.me,g,[1,k,Math.min(k,b.r[2])]);yield passa();}
  }
  if(M.n<sem+.01)M={n:sem,az:0,me:0,gi:0,r:[1,1,1]};
  // alcance nos eixos achados. No plano não passa muito da distância entre furos: em corpo em pé furado na vertical, o
  // furo seguinte do mesmo plano está longe demais e o corpo sairia em lâminas compridas (camada fina pode ir mais longe)
  const L=folga({azimute:M.az,mergulho:M.me,giro:M.gi,alcance:M.r}),R={azimute:Math.round(M.az)%360,mergulho:Math.round(M.me),giro:M.gi,alcance:M.r.map(k=>arr(L*k))};
  const limita=q=>{const l=q.alcance.slice(),m=arr(solto*PADRAO.plano[l[2]<l[0]*.2?0:1]);l[0]=Math.min(l[0],m);l[1]=Math.min(l[1],m);l[1]=Math.max(l[1],Math.min(l[0],l[2]));return {...q,alcance:l};};
  // piso da espessura: em corpo grosso, alcance curto demais só empilha folhas que não se falam (camada fina tem a opção dela)
  if(M.r[2]<1)R.alcance[2]=Math.max(R.alcance[2],arr(Math.min(espessura(furos,R)/2,R.alcance[0]*.08)));R.alcance[1]=Math.max(R.alcance[1],R.alcance[2]);
  // a decisão final é da própria função do corpo, escondendo furos: com direção, sem giro, mais espessa ou sem direção
  const a=R.alcance,cand=[livre],poe=(...l)=>cand.push(...l.map(limita)),Q={...R,giro:0};   // com os dois alcances do plano iguais o giro não muda nada
  if(M.r[2]<1){poe({...Q,alcance:[a[0],a[0],Math.min(a[0],a[2]*2)]},{...Q,alcance:[a[0],a[0],a[2]]});
    // camada fina: na espessura, o dobro da espessura típica dela (acima disso ela se parte entre os furos)
    const fina=arr(espessura(furos,R)*2);if(fina<a[2]*.8)poe({...Q,alcance:[a[0],a[0],fina]});
    if(M.r[1]<1)poe(R,{...R,alcance:[a[0],a[1],Math.min(a[1],a[2]*2)]});}
  const vez=i=>i/(cand.length+1);
  // entre as direções, a que mais acerta; o eixo girado só entra com vantagem clara
  yield* prova(livre,0);let boa=null,nb=-1;for(let i=1;i<cand.length;i++){const q=cand[i],v=yield* prova(q,vez(i));if(v>nb+(q.alcance[1]<q.alcance[0]?.03:.004)){nb=v;boa=q;}}
  // corpo maciço: espessura curta demais o fatia em placas soltas. Enquanto os furos com a litologia ficarem menos ligados
  // entre si do que sem direção, a espessura cresce, a não ser que a prova piore muito (lentes separadas de verdade).
  // Ensaiado em 45 corpos maciços: o corpo ligado acertou mais a forma em todos os casos em que isso mudou algo
  if(boa){
    const inteiro=ligados(furos,livre);let q={...boa,alcance:boa.alcance.slice()},mudou=false;
    while(ligados(furos,q)<inteiro-.1&&Math.min(q.alcance[1],q.alcance[2])<q.alcance[0]){const m=arr(q.alcance[2]*1.4);q.alcance[2]=Math.min(q.alcance[0],Math.max(m,q.alcance[2]+1));q=limita(q);q.alcance[1]=Math.max(q.alcance[1],q.alcance[2]);mudou=true;}
    if(mudou){cand.push(q);const v=yield* prova(q,vez(cand.length-1));if(v>nb-.1){nb=v;boa=q;}}
  }
  // sem ganho claro sobre o corpo sem direção, fica sem ela: uma direção qualquer ganha um pouco por acaso
  if(!boa||nb<livre.acerto+(furos.length<20?.03:.01)){boa=livre;nb=livre.acerto;}
  // o mesmo corpo, dito do jeito mais simples: giro de 90° é trocar os dois alcances; em corpo horizontal ele soma ao azimute
  const semDirecao=boa===livre;if(boa.giro&&!boa.mergulho)boa={...boa,azimute:(boa.azimute+boa.giro)%180,giro:0};else if(boa.giro===90)boa={...boa,giro:0,alcance:[boa.alcance[1],boa.alcance[0],boa.alcance[2]]};
  return {...boa,acerto:nb,acertoSem:livre.acerto,semDirecao,amostras:n,provas:cand};
}
/* Parte dos furos com a litologia que fica no maior grupo ligado (dois trechos a até 1,5 alcance se ligam). */
function ligados(furos,o){
  const E=eixos(o,[0,0,0]),P=[],D=[],pai=[],raiz=i=>{while(pai[i]!==i){pai[i]=pai[pai[i]];i=pai[i];}return i;};
  furos.forEach(f=>{const l=f.s.filter(s=>s.c);if(!l.length)return;const h=pai.length;pai.push(h);for(const s of l){const a=E.ida(ponto(f.t,s.a)),b=E.ida(ponto(f.t,s.b)),n=Math.max(1,Math.min(400,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])/.3)));for(let i=0;i<=n;i++){P.push(...E.ida(ponto(f.t,s.a+(s.b-s.a)*i/n)));D.push(h);}}});
  const x=Float64Array.from(P),G=grade(x,D.length,1.5);let grupos=pai.length;
  for(let i=0;i<D.length&&grupos>1;i++)G.perto(x[i*3],x[i*3+1],x[i*3+2],1.5,j=>{if(j>=i)return;const a=raiz(D[i]),b=raiz(D[j]);if(a!==b&&Math.hypot(x[i*3]-x[j*3],x[i*3+1]-x[j*3+1],x[i*3+2]-x[j*3+2])<1.5){pai[a]=b;grupos--;}});
  const conta=new Map();pai.forEach((_,i)=>{const r=raiz(i);conta.set(r,(conta.get(r)||0)+1);});return Math.max(0,...conta.values())/(pai.length||1);
}
function* silencio(g,e){let r;while(!(r=g.next()).done)yield e;return r.value;}
return {trechos,ponto,eixos,amostras,distancias,ajusta,perto,tabela,casca,pedacos,dentroDe,preparaFuros,completa,ligados,centro,modelo,corpo,confere,afere,sugere,PADRAO};
}
const nucleo=montaNucleo();nucleo.fonte='('+montaNucleo.toString()+')()';
root.GeoMineImplicitBodyCore=nucleo;if(typeof module!=='undefined'&&module.exports)module.exports=nucleo;
})(typeof window!=='undefined'?window:globalThis);
