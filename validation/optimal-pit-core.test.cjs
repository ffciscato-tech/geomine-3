/* Núcleo da cava ótima contra contas independentes: fluxo máximo (Dinic) com TODOS os pares de blocos dentro do cone,
   sem usar o padrão de arcos, os valores nem as toneladas do núcleo; talude medido em todas as direções; cavas
   aninhadas; bloco cortado pelo terreno; limite da área; relação estéril/minério limitada; cancelamento em fatias.
     node --test validation/optimal-pit-core.test.cjs */
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../src/modules/mining/optimal-pit-core.js');
const rng=s=>()=>(s=Math.imul(s^s>>>15,2246822519)+0x9e3779b9|0,((s^s>>>13)>>>0)/4294967296);
const roda=g=>{let r,n=0;while(!(r=g.next()).done)n++;return Object.assign(r.value,{fatias:n});};
function dinic(n,arcs,s,t){
  const h=new Int32Array(n).fill(-1),to=[],cap=[],nx=[];const add=(u,v,c)=>{to.push(v);cap.push(c);nx.push(h[u]);h[u]=to.length-1;to.push(u);cap.push(0);nx.push(h[v]);h[v]=to.length-1;};arcs.forEach(a=>add(...a));
  let flow=0;for(;;){const d=new Int32Array(n).fill(-1),q=[s];d[s]=0;for(const u of q)for(let e=h[u];e>=0;e=nx[e])if(cap[e]>1e-9&&d[to[e]]<0){d[to[e]]=d[u]+1;q.push(to[e]);}if(d[t]<0)break;
    const it=h.slice(),f=(u,c)=>{if(u===t)return c;for(;it[u]>=0;it[u]=nx[it[u]]){const e=it[u];if(cap[e]>1e-9&&d[to[e]]===d[u]+1){const x=f(to[e],Math.min(c,cap[e]));if(x>1e-9){cap[e]-=x;cap[e^1]+=x;return x;}}}return 0;};
    for(let x;(x=f(s,Infinity))>0;)flow+=x;}
  return flow;
}
/* caso aleatório pequeno: modelo, terreno com relevo, economia */
function caso(seed,over={}){
  const r=rng(seed),nx=2+(r()*3|0),ny=2+(r()*3|0),nz=2+(r()*3|0),dx=5+(r()*3|0)*5,dy=r()<.5?dx:dx+5,dz=[5,10,12][r()*3|0],n=nx*ny*nz,teor=new Float32Array(n),dens=new Float32Array(n);
  for(let i=0;i<n;i++){teor[i]=r()<.45?r()*4:NaN;dens[i]=2.4+r();}
  const M={ox:1000,oy:2000,oz:100,dx,dy,dz,nx,ny,nz,teor,dens:r()<.5?dens:null},e={modo:'valor',teorUn:'g/t',corte:r()<.5?null:.8,densMin:2.9,densEst:2.2,preco:3+r()*r()*60,precoUn:'g',lavra:1+r()*3,processo:5+r()*15,recuperacao:.6+r()*.4,...over};
  const angulo=[25,33,33,45,60][r()*5|0],zt=100+nz*dz,rel=r()<.5?0:dz*1.6,sub=r()<.5?2:1,ph=r()*6,cota=(x,y)=>zt-rel*(.5+.5*Math.sin(x/17+ph)*Math.cos(y/13+ph))+(r.fixo||0);
  const B=C.enquadra(M,e,1);if(!B.blocos)return null;const G=C.malha(M,B,angulo,zt,1,1),topo={sub,nx:G.nx*sub+1,ny:G.ny*sub+1};topo.z=new Float64Array(topo.nx*topo.ny);
  for(let j=0;j<topo.ny;j++)for(let i=0;i<topo.nx;i++)topo.z[i+j*topo.nx]=cota(G.ox+i*M.dx/sub,G.oy+j*M.dy/sub);
  return {M,e,G,topo,angulo,cota,zt,r};
}
/* valores refeitos aqui: fração do bloco abaixo do terreno pela mesma média ponderada dos nós */
function blocos({M,e,G,topo}){
  const out=[],s=topo.sub,w=s===2?[1,2,1]:[1,1],cut=e.corte??null;
  for(let k=0;k<G.nz;k++)for(let j=0;j<G.ny;j++)for(let i=0;i<G.nx;i++){
    const zb=G.oz+k*M.dz;let f=0,p=0;for(let v=0;v<=s;v++)for(let u=0;u<=s;u++){const q=w[u]*w[v];p+=q;f+=q*Math.min(1,Math.max(0,(topo.z[i*s+u+(j*s+v)*topo.nx]-zb)/M.dz));}f/=p;
    const a=i+G.i0,b=j+G.j0,c=k+G.k0,on=a>=0&&b>=0&&c>=0&&a<M.nx&&b<M.ny&&c<M.nz,q=a+b*M.nx+c*M.nx*M.ny,g=on?M.teor[q]:NaN,d=on&&M.dens?M.dens[q]:0,vol=M.dx*M.dy*M.dz*f;
    const tw=vol*(d||e.densEst),to=vol*(d||e.densMin),metal=to*g*1e-6;let ore=false;
    if(g>0)ore=e.modo==='recuperacao'?g>=(cut??0):cut!=null?g>=cut:metal*e.recuperacao*e.preco*1e6>to*e.processo;
    out.push({i,j,k,f,tot:ore?to:tw,ore,to,tw,g:g>0?g:0,metal:g>0?metal:0,cota:G.oz+(k+.5)*M.dz});
  }
  return out;
}
const valor=(b,e,fat)=>{let ore=b.ore,t=b.tot;if(e.corte==null){ore=b.metal>0&&b.metal*e.recuperacao*e.preco*1e6*fat>b.to*e.processo;t=ore||b.ore?b.to:b.tw;}return (ore?b.metal*e.recuperacao*e.preco*1e6*fat-b.to*e.processo:0)-t*e.lavra;};
const acima=(a,b,G,angulo)=>{const h=(b.k-a.k)*G.dz,d=Math.hypot((b.i-a.i)*G.dx,(b.j-a.j)*G.dy);return h>0&&d*Math.tan(angulo*Math.PI/180)<=h*(1+1e-9);};
function otimo(B,v,G,angulo){
  const pos=[],usa=new Map();let soma=0;B.forEach((b,a)=>{if(v[a]>0){pos.push(a);soma+=v[a];}});      // só interessam os positivos e o que está no cone deles
  for(const a of pos){usa.set(a,usa.get(a)??usa.size);for(let b=0;b<B.length;b++)if(B[b].f>0&&acima(B[a],B[b],G,angulo)&&!usa.has(b))usa.set(b,usa.size);}
  const n=usa.size,arcs=[];for(const [a,ia] of usa){if(v[a]>0){arcs.push([n,ia,v[a]]);for(const [b,ib] of usa)if(b!==a&&acima(B[a],B[b],G,angulo))arcs.push([ia,ib,Infinity]);}else if(v[a]<0)arcs.push([ia,n+1,-v[a]]);}
  return soma-dinic(n+2,arcs,n,n+1);   // o cone é transitivo: basta ligar cada positivo a tudo que está acima dele
}
const saiu=(B,piso,G)=>B.map(b=>b.f>0&&b.k>=piso[b.i+b.j*G.nx]);
/* de centro a centro, em todas as direções: nenhum bloco que fica está dentro do cone de um que sai */
const maisIngreme=(B,out,G)=>{let m=0;for(let a=0;a<B.length;a++)if(out[a])for(let b=0;b<B.length;b++)if(!out[b]&&B[b].f>0&&B[b].k>B[a].k)m=Math.max(m,Math.atan2((B[b].k-B[a].k)*G.dz,Math.hypot((B[b].i-B[a].i)*G.dx,(B[b].j-B[a].j)*G.dy))*180/Math.PI);return m;};
module.exports={rng,roda,dinic,maisIngreme,saiu};

test('padrão de arcos: gera exatamente o cone inteiro',()=>{
  for(const [dx,dy,dz,g] of [[10,10,10,33],[10,10,5,33],[25,12,10,33],[10,10,10,45],[5,5,5,60],[20,20,5,18]]){
    const [rx,ry]=C.raios(dx,dy,dz,g),H=9,P=C.padrao(rx,ry,H),L=[new Set(['0,0'])];
    for(let h=1;h<=H;h++){const s=new Set();for(const [a,b,k] of P)if(k<=h)for(const q of L[h-k]){const [i,j]=q.split(',').map(Number);s.add((i+a)+','+(j+b));}L.push(s);
      const full=new Set(),t=Math.tan(g*Math.PI/180);for(let i=-60;i<=60;i++)for(let j=-60;j<=60;j++)if(Math.hypot(i*dx,j*dy)*t<=h*dz*(1+1e-9))full.add(i+','+j);assert.equal(s.size,full.size,[dx,dy,dz,g,h].join());for(const q of full)assert.ok(s.has(q));}
  }
});
test('cava ótima = fluxo máximo independente (modelos pequenos aleatórios), talude e aninhamento',()=>{
  let n=0,vazias=0,parciais=0,pior=0;
  for(let seed=1;seed<=300;seed++){
    const c=caso(seed);if(!c)continue;const {M,e,G,topo,angulo}=c,R=roda(C.otimiza(M,G,topo,e,{angulo,fatores:[.4,.6,.8,1]}));if(R.aviso){assert.equal(R.aviso,'nada-paga');}
    const B=blocos(c);if(B.some(b=>b.f>0&&b.f<1))parciais++;
    if(R.aviso){assert.ok(otimo(B,B.map(b=>b.f>0?valor(b,e,1):0),G,angulo)<1e-6);continue;}
    let ant=null;for(const cava of R.cavas){
      const v=B.map(b=>b.f>0?valor(b,e,cava.fator):0),best=otimo(B,v,G,angulo),out=saiu(B,cava.piso,G),val=out.reduce((s,q,i)=>s+(q?v[i]:0),0),tol=1e-5*(1+v.reduce((s,q)=>s+Math.abs(q),0));
      assert.ok(Math.abs(val-best)<tol,`semente ${seed} fator ${cava.fator}: ${val} ≠ ${best}`);
      const g=maisIngreme(B,out,G);assert.ok(g<angulo+1e-6,`talude ${g} > ${angulo}`);pior=Math.max(pior,g/angulo);
      if(ant)assert.ok(!out.some((q,i)=>!q&&ant[i]),'aninhada');ant=out;
      if(cava.fator===1){assert.ok(Math.abs(cava.valor-best)<tol,'valor da tabela');const m=out.reduce((s,q,i)=>s+(q&&B[i].ore?B[i].to:0),0);assert.ok(Math.abs(cava.minerio-m)<=1e-4*(1+m),'minério');if(!cava.blocos)vazias++;}
      n++;
    }
  }
  console.log(`  ${n} cavas iguais ao fluxo máximo; ${vazias} vazias; ${parciais} modelos com blocos cortados pelo terreno; parede mais íngreme: ${(pior*100).toFixed(1)}% do ângulo pedido`);assert.ok(n>800);
});
test('casca lisa: nenhuma face passa do ângulo, sólido fechado e volume igual ao dos blocos',()=>{
  let n=0,pior=0,dif=0,limite=0;
  for(let seed=1;seed<=160;seed++){
    const c=caso(seed,{preco:25+seed%30});if(!c)continue;const {M,e,G,topo,angulo}=c,R=roda(C.otimiza(M,G,topo,e,{angulo}));const cava=R.cavas?.at(-1);if(!cava?.blocos)continue;
    const q=C.casca(G,topo,cava.piso,R.alto,angulo,cava.volume),P=q.positions,I=q.indices;n++;
    const ar=new Map();let vol=0,topoErr=0;for(let i=0;i<I.length;i+=3){const t=[I[i],I[i+1],I[i+2]];for(let k=0;k<3;k++){const a=t[k],b=t[(k+1)%3];ar.set(a+','+b,(ar.get(a+','+b)||0)+1);}
      const [a,b,d]=t.map(v=>[P[v*3]-G.ox,P[v*3+1]-G.oy,P[v*3+2]-G.oz]),nx=(b[1]-a[1])*(d[2]-a[2])-(b[2]-a[2])*(d[1]-a[1]),ny=(b[2]-a[2])*(d[0]-a[0])-(b[0]-a[0])*(d[2]-a[2]),nz=(b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]);vol+=(a[0]*nx+a[1]*ny+a[2]*nz)/6;
      if(nz<-1e-3){const g=Math.atan(Math.hypot(nx,ny)/-nz)*180/Math.PI;pior=Math.max(pior,g-angulo);}}
    for(const [k,v] of ar){const [a,b]=k.split(',');assert.equal(ar.get(b+','+a),v,`semente ${seed}: aresta aberta`);}
    assert.ok(Math.abs(vol-q.volume)<=1e-6*vol+1e-3,'volume da malha');if(Math.abs(q.ajuste)>G.dz*.4999)limite++;else dif=Math.max(dif,Math.abs(vol-cava.volume)/cava.volume);assert.ok(q.inclinacao<=angulo+1e-3);
    for(const a of q.aneis){assert.ok(Math.hypot(a.pontos[0][0]-a.pontos.at(-1)[0],a.pontos[0][1]-a.pontos.at(-1)[1])<1e-6,'contorno fechado');}
    assert.ok(Math.abs(q.aneis.reduce((s,a)=>s+a.area,0)-q.area.planta)<1e-6*q.area.planta+1e-3,'área do contorno');
  }
  assert.ok(pior<.01,'face '+pior+'° acima do ângulo');assert.ok(n>100);
  console.log(`  ${n} cascas fechadas; face mais íngreme: ângulo pedido ${pior>=0?'+':''}${pior.toFixed(4)}°; maior diferença de volume ${(dif*100).toFixed(3)}% (${limite} cavas de poucos blocos pararam no fundo do bloco)`);assert.ok(dif<.001&&limite<n/3);
});
/* corpo elipsoidal em malha média, para os testes que não cabem no fluxo máximo de força bruta */
function corpo({nx=24,ny=20,nz=12,dx=10,dy=10,dz=10,ruido=1,seed=5}={}){
  const r=rng(seed),teor=new Float32Array(nx*ny*nz).fill(NaN);let p=0;for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++,p++){const q=((i+.5-nx/2)/(nx*.33))**2+((j+.5-ny/2)/(ny*.33))**2+((k+.5-nz*.5)/(nz*.35))**2;if(q<1)teor[p]=(2.5*(1-q)+.3)*Math.exp((r()-.5)*ruido);}
  return {ox:0,oy:0,oz:0,dx,dy,dz,nx,ny,nz,teor};
}
const plano=(M,G,cota,sub=1)=>{const t={sub,nx:G.nx*G.f*sub+1,ny:G.ny*G.f*sub+1};t.z=new Float64Array(t.nx*t.ny);for(let j=0;j<t.ny;j++)for(let i=0;i<t.nx;i++)t.z[i+j*t.nx]=typeof cota==='function'?cota(G.ox+i*M.dx/sub,G.oy+j*M.dy/sub):cota;return t;};
const eco={modo:'valor',teorUn:'g/t',corte:null,densMin:2.8,densEst:2.6,preco:30,precoUn:'g',lavra:3,processo:14,recuperacao:.9};
const resolve=(M,e,o={})=>{const B=C.enquadra(M,e,1),zt=o.zt??M.oz+M.nz*M.dz,G=C.malha(M,B,o.angulo||33,zt,o.f,o.fz),topo=plano(M,G,o.cota??zt,o.sub);return {G,topo,R:roda(C.otimiza(M,G,topo,e,{angulo:33,...o,livre:o.livre?.(G)}))};};

test('terreno: bloco acima do MDT não existe e bloco cortado conta só a parte de dentro',()=>{
  const M=corpo(),e={...eco,corte:.5},a=resolve(M,e),b=resolve(M,e,{cota:95,zt:95}),cam=a.G.nx*a.G.ny;
  // conferência pelos volumes: colunas da cava × altura até a cota do terreno
  for(const [q,z] of [[a,120],[b,95]]){const c=q.R.cavas.at(-1);let v=0;for(let i=0;i<q.G.nx*q.G.ny;i++)if(c.piso[i]<=q.R.alto[i])v+=(z-(q.G.oz+c.piso[i]*10))*100;assert.ok(Math.abs(v-c.volume)<1e-3*v,'volume '+v+' '+c.volume);}
  assert.ok(b.R.modelo.metal<a.R.modelo.metal,'o minério acima do terreno fica fora');assert.ok(b.R.cavas.at(-1).esteril<a.R.cavas.at(-1).esteril);assert.ok(cam>0);
});
test('limite da área: nada sai de fora do polígono, nem por baixo dele',()=>{
  const M=corpo(),dentro=x=>x<190,livre=G=>Uint8Array.from({length:G.nx*G.ny},(_,c)=>dentro(G.ox+(c%G.nx+.5)*G.dx)?1:0),a=resolve(M,eco),b=resolve(M,eco,{livre}),c=b.R.cavas.at(-1);let n=0;
  for(let i=0;i<b.G.nx*b.G.ny;i++)if(c.piso[i]<=b.R.alto[i]){n++;assert.ok(dentro(b.G.ox+(i%b.G.nx+.5)*b.G.dx));}
  assert.ok(n>10&&c.valor<a.R.cavas.at(-1).valor&&c.valor>0,JSON.stringify([n,c.valor,a.R.cavas.at(-1).valor]));
});
test('agrupar blocos conserva toneladas e metal e nunca passa do valor da malha original',()=>{
  const M=corpo({nx:30,ny:26,nz:12}),e={...eco,corte:.6},a=resolve(M,e),b=resolve(M,e,{f:2,fz:1}),d=resolve(M,e,{f:2,fz:2});
  for(const q of [b,d]){assert.ok(Math.abs(q.R.modelo.metal-a.R.modelo.metal)<1e-6*a.R.modelo.metal);const v=q.R.cavas.at(-1).valor/a.R.cavas.at(-1).valor;assert.ok(v<=1.005&&v>.8,'valor agrupado '+v);}
});
test('maior recuperação com relação limitada: respeita o limite e fica junto do teto do fluxo máximo',()=>{
  const M=corpo({nx:20,ny:16,nz:9}),base={modo:'recuperacao',teorUn:'g/t',corte:.5,densMin:2.8,densEst:2.6,recuperacao:.9};let ant=0;
  for(const relacao of [2.5,3,3.5,4,6,50]){const {R}=resolve(M,{...base,relacao}),c=R.cavas.at(-1);if(R.aviso){assert.equal(R.aviso,'relacao-impossivel');assert.ok(R.menorRelacao>relacao);const {R:R2}=resolve(M,{...base,relacao:R.menorRelacao*1.0001});assert.ok(!R2.aviso&&R2.cavas.at(-1).minerio>0,'menor relação alcançável');continue;}
    assert.ok(c.relacao<=relacao*(1+1e-6),c.relacao+' > '+relacao);assert.ok(c.metal>=ant-1e-9&&c.metal<=R.teto*(1+1e-9));ant=c.metal;}
  assert.ok(ant>0);
});
test('maior recuperação: em modelos pequenos, compara com todas as cavas possíveis',()=>{
  // colunas independentes em leque de 45° numa seção: enumera todos os fundos possíveis
  let n=0,iguais=0;for(let seed=1;seed<=60;seed++){const r=rng(seed*7),nx=5,nz=3,teor=new Float32Array(nx*nz);for(let i=0;i<teor.length;i++)teor[i]=r()<.5?.6+r()*3:.1;
    const M={ox:0,oy:0,oz:0,dx:10,dy:10,dz:10,nx,ny:1,nz,teor},e={modo:'recuperacao',teorUn:'g/t',corte:.5,densMin:2,densEst:2,relacao:1.5+r()*3},{G,R}=resolve(M,e,{angulo:45});
    // força bruta no espaço dos minérios retirados: cada subconjunto de minério gera a menor cava que o contém
    const cel=[];for(let k=0;k<G.nz;k++)for(let j=0;j<G.ny;j++)for(let i=0;i<G.nx;i++){const a=i+G.i0,b=j+G.j0,c=k+G.k0,on=a>=0&&a<nx&&b===0&&c<nz,g=on?teor[a+c*nx]:0;cel.push({i,j,k,g:g>=.5?g:0});}
    const ore=cel.filter(c=>c.g),cones=ore.map(o=>{const s=new Set();cel.forEach((c,q)=>{if(c===o||(c.k>o.k&&Math.hypot(c.i-o.i,c.j-o.j)<=c.k-o.k+1e-9))s.add(q);});return s;});if(!ore.length||ore.length>12)continue;let best=0;
    for(let m=1;m<1<<ore.length;m++){const s=new Set();for(let q=0;q<ore.length;q++)if(m>>q&1)for(const x of cones[q])s.add(x);let o=0,w=0,g=0;for(const x of s){if(cel[x].g){o++;g+=cel[x].g;}else w++;}if(w<=e.relacao*o+1e-9&&g>best)best=g;}
    const t=best*2000*1e-6;n++;if(R.aviso){assert.equal(t,0,'existe cava possível');iguais++;continue;}const c=R.cavas.at(-1);assert.ok(c.relacao<=e.relacao*(1+1e-6));assert.ok(c.metal<=t*(1+1e-5)&&t<=R.teto*(1+1e-5),`${c.metal} ${t} ${R.teto}`);if(c.metal>t*(1-1e-5))iguais++;}
  console.log(`  relação limitada: ${iguais} de ${n} iguais ao melhor possível; as outras ficam abaixo, com o teto informado`);assert.ok(iguais>n*.5);
});
test('mensagens: nada paga; e a conta pode parar no meio (fatias)',()=>{
  const M=corpo(),B=C.enquadra(M,{...eco,preco:.5},1);assert.equal(B.blocos,0);
  const {R}=resolve(M,{...eco,corte:.5,preco:.5});assert.equal(R.aviso,'nada-paga');
  const {R:Q}=resolve(corpo({nx:50,ny:50,nz:20}),eco,{fatia:1});assert.ok(Q.fatias>5,'fatias '+Q.fatias);
});
test('boca numa cota só: envolve o contorno no terreno inclinado e não passa do ângulo',()=>{
  const M=corpo(),{G,topo,R}=resolve(M,{...eco,corte:.5},{zt:140,cota:(x,y)=>120+x*.06+4*Math.sin(y/30),sub:2}),c=R.cavas.at(-1),q=C.casca(G,topo,c.piso,R.alto,33,c.volume),P=q.aneis[0].pontos,alto=Math.max(...P.map(p=>p[2])),b=q.boca(alto);
  assert.equal(b.length,1);const A=b[0],k=1/Math.tan(33*Math.PI/180),dentro=p=>{let d=false;for(let i=0,j=A.length-1;i<A.length;j=i++)if((A[i][1]>p[1])!==(A[j][1]>p[1])&&p[0]<(A[j][0]-A[i][0])*(p[1]-A[i][1])/(A[j][1]-A[i][1])+A[i][0])d=!d;return d;};
  let n=0,perto=0;for(const p of P){let d=Infinity;for(let i=1;i<A.length;i++){const ux=A[i][0]-A[i-1][0],uy=A[i][1]-A[i-1][1],l=ux*ux+uy*uy,t=l?Math.max(0,Math.min(1,((p[0]-A[i-1][0])*ux+(p[1]-A[i-1][1])*uy)/l)):0;d=Math.min(d,Math.hypot(p[0]-A[i-1][0]-t*ux,p[1]-A[i-1][1]-t*uy));}
    assert.ok(d<.05||dentro(p),'contorno fora da boca');assert.ok(d>=(alto-p[2])*k-.05,'da boca ao terreno mais íngreme que 33°: '+d+' '+(alto-p[2])*k);if(d<(alto-p[2])*k+3)perto++;n++;}
  assert.ok(perto>n*.8,'a boca abre só o que o ângulo pede '+perto+'/'+n);
});
test('sub-blocos: a parte de minério e a de estéril entram cada uma com a sua densidade',()=>{
  const M=corpo({nx:8,ny:8,nz:4}),n=M.teor.length;M.parte=new Float32Array(n);M.dens=new Float32Array(n);M.densE=new Float32Array(n);let min=0,met=0;
  for(let i=0;i<n;i++){const on=M.teor[i]>=.5;M.parte[i]=on?.25+.75*((i%5)/4):0;M.dens[i]=on?3.4:2.5;M.densE[i]=2.5;if(on){min+=1000*M.parte[i]*3.4;met+=1000*M.parte[i]*3.4*M.teor[i]*1e-6;}}
  const {R}=resolve(M,{modo:'recuperacao',teorUn:'g/t',corte:.5,densMin:null,densEst:2.2,relacao:1e3}),c=R.cavas.at(-1);
  assert.ok(Math.abs(R.modelo.minerio-min)<1e-3*min&&Math.abs(R.modelo.metal-met)<1e-3*met);assert.ok(Math.abs(c.minerio-min)<1e-3*min,'com relação folgada sai todo o minério');
  // estéril = blocos inteiros de estéril do modelo (2,5) + resto dos mistos (2,5) + rocha fora do modelo (2,2)
  assert.ok(c.esteril>0&&c.total/c.volume>2.2&&c.total/c.volume<3.4);
});
