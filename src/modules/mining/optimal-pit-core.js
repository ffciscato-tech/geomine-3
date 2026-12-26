/* GeoMine — cava ótima (núcleo sem interface; roda igual na página, no Worker e nos testes).
   Pedido de 23/12/2026: "quero que a gente faça uma cava ótima com comandos. Pode ser com pseudoflow".
   · valor por bloco com os números digitados (nenhum valor de mercado sai daqui);
   · precedência exata pelo ângulo: um bloco só sai se saírem todos os que têm o centro dentro do cone de talude
     acima dele — de centro a centro a parede nunca fica mais íngreme que o ângulo pedido, em nenhuma direção;
   · pseudoflow de Hochbaum (rótulo mais alto) com arcos implícitos, em arrays tipados e aritmética exata: devolve
     o menor fechamento de valor máximo, por isso as cavas de fatores de receita crescentes são aninhadas.
   Tudo fica em montaNucleo() para o mesmo texto servir de Worker. */
(function(root){
'use strict';
function montaNucleo(){
const FORA=0x7fffffff,NADA=32767;
/* ---------- Unidades ---------- */
const TEOR={'%':.01,'g/t':1e-6,'ppm':1e-6,'kg/t':1e-3,'ppb':1e-9,'fração':1};         // t de metal por t de minério
const PRECO={'t':1,'kg':1e3,'g':1e6,'oz':1e6/31.1034768,'lb':1e6/453.59237};       // unidades de venda por t de metal
/* ---------- Precedência ---------- */
const raios=(dx,dy,dz,graus)=>{const c=1/Math.tan(graus*Math.PI/180);return [dz*c/dx,dz*c/dy];};
const dentro=(i,j,h,rx,ry)=>(i/rx)*(i/rx)+(j/ry)*(j/ry)<=h*h*(1+1e-12);
/* níveis que o cone precisa subir para alcançar a coluna a (i,j) blocos */
const sobe=(i,j,rx,ry)=>{let h=Math.ceil(Math.hypot(i/rx,j/ry)-1e-9);while(!dentro(i,j,h,rx,ry))h++;while(h>0&&dentro(i,j,h-1,rx,ry))h--;return h;};
/* Menor conjunto de arcos que gera o cone inteiro por composição, até H níveis (padrão mínimo de busca). */
function padrao(rx,ry,H){
  const g=[],alc=[null];
  for(let h=1;h<=H;h++){
    const a=Math.floor(rx*h*(1+1e-12)+1e-9),b=Math.floor(ry*h*(1+1e-12)+1e-9),w=2*a+1,s=new Uint8Array(w*(2*b+1));
    for(const [gi,gj,gh] of g){const m=h-gh;if(!m){s[gi+a+(gj+b)*w]=1;continue;}const q=alc[m];
      for(let j=0;j<2*q.b+1;j++){const d=gi-q.a+a+(j-q.b+gj+b)*w,o=j*q.w;for(let i=0;i<q.w;i++)if(q.s[o+i])s[d+i]=1;}}
    for(let j=-b;j<=b;j++)for(let i=-a;i<=a;i++){const k=i+a+(j+b)*w;if(!s[k]&&dentro(i,j,h,rx,ry)){g.push([i,j,h]);s[k]=1;}}
    alc.push({a,b,w,s});
  }
  return g;
}
/* Cone sobre um mapa de colunas: sinal +1 → menor nível alcançado subindo a partir de base[c]; −1 → maior nível de
   onde se alcança, subindo, algo em base[c]. Vazio: NADA (+1) ou −1 (−1). */
function cone(base,nx,ny,rx,ry,sinal,limite){
  const out=base.slice(),vazio=sinal>0?NADA:-1,ordem=[],cam=[];
  for(let c=0;c<nx*ny;c++)if(base[c]!==vazio)ordem.push(c);ordem.sort((a,b)=>sinal*(base[a]-base[b]));
  const disco=h=>cam[h]||(cam[h]=(()=>{const l=[],a=Math.floor(rx*h*(1+1e-12)+1e-9),b=Math.floor(ry*h*(1+1e-12)+1e-9);for(let j=-b;j<=b;j++)for(let i=-a;i<=a;i++)if(sobe(i,j,rx,ry)===h)l.push(i,j);return l;})());
  for(const c of ordem){
    const k0=base[c],i0=c%nx,j0=(c-i0)/nx;if(sinal>0?out[c]<k0:out[c]>k0)continue;   // outro cone já cobre este
    const H=sinal>0?limite-k0:k0-limite;
    for(let h=1;h<=H;h++){const l=disco(h),k=k0+sinal*h;for(let q=0;q<l.length;q+=2){const i=i0+l[q],j=j0+l[q+1];if(i<0||j<0||i>=nx||j>=ny)continue;const d=i+j*nx;if(sinal>0?out[d]>k:out[d]<k)out[d]=k;}}
  }
  return out;
}
/* ---------- Pseudoflow ----------
   Rede: um nó por bloco, arco infinito do bloco para cada bloco do padrão acima dele. Como a capacidade é infinita,
   fora das árvores não há fluxo: cada nó guarda só o fluxo do arco com o pai (sobe=1: o pai está acima dele). */
function pseudoflow(P){
  const {n,celula,valor,no,desl,fim,passo}=P,lab=P.rotulo;                          // lab e no são por célula (malha com margem)
  const pai=new Int32Array(n).fill(-1),filho=new Int32Array(n).fill(-1),prox=new Int32Array(n).fill(-1),ant=new Int32Array(n).fill(-1),
    arco=new Uint16Array(n),vis=new Int32Array(n).fill(-1),exc=Float64Array.from(valor),flu=new Float64Array(n),sob=new Uint8Array(n),
    fila=new Int32Array(n+2).fill(-1),segue=new Int32Array(n).fill(-1),conta=new Int32Array(n+2);
  let alto=0,fortes=0,fundido=0;
  const poe=(r,l)=>{segue[r]=fila[l];fila[l]=r;fortes++;},tira=l=>{const r=fila[l];fila[l]=segue[r];segue[r]=-1;fortes--;return r;};
  const larga=x=>{const p=pai[x],a=ant[x],b=prox[x];if(a>=0)prox[a]=b;else filho[p]=b;if(b>=0)ant[b]=a;pai[x]=ant[x]=prox[x]=-1;};
  const pendura=(p,x)=>{const f=filho[p];pai[x]=p;ant[x]=-1;prox[x]=f;if(f>=0)ant[f]=x;filho[p]=x;};
  for(let u=0;u<n;u++){const l=exc[u]>0?1:0;lab[celula[u]]=l;conta[l]++;if(l)poe(u,1);}
  alto=fila[1]>=0?1:0;
  /* próximo filho no mesmo rótulo; sem nenhum, o nó sobe de rótulo */
  const confere=u=>{const c=celula[u],l=lab[c];let v=vis[u];while(v>=0&&lab[celula[v]]!==l)v=prox[v];vis[u]=v;if(v>=0)return;conta[l]--;lab[c]=l+1;conta[l+1]++;arco[u]=0;};
  const vizinho=u=>{const c=celula[u],e=fim[(c/passo)|0],t=alto-1;for(let g=arco[u];g<e;g++)if(lab[c+desl[g]]===t){arco[u]=g;return no[c+desl[g]];}arco[u]=e;return -1;};
  /* a árvore forte passa a pender do nó fraco w pelo nó u; os arcos do caminho até a antiga raiz invertem */
  const funde=(w,u)=>{let x=u,np=w,f=0,s=1;for(;;){const p=pai[x],f0=flu[x],s0=sob[x];if(p>=0)larga(x);pendura(np,x);flu[x]=f;sob[x]=s;if(p<0)break;np=x;x=p;f=f0;s=1-s0;}fundido++;};
  /* leva o excesso até a raiz; onde o fluxo do arco não basta, a árvore se parte e a parte de baixo continua forte */
  const empurra=r=>{let x=r,antes=1;while(pai[x]>=0&&exc[x]>0){const p=pai[x];antes=exc[p];if(sob[x]){flu[x]+=exc[x];exc[p]+=exc[x];exc[x]=0;}
      else if(flu[x]>=exc[x]){flu[x]-=exc[x];exc[p]+=exc[x];exc[x]=0;}else{exc[p]+=flu[x];exc[x]-=flu[x];flu[x]=0;larga(x);poe(x,lab[celula[x]]);}x=p;}
    if(pai[x]<0&&exc[x]>0&&antes<=0)poe(x,lab[celula[x]]);};
  const ergue=r=>{let x=r;vis[x]=filho[x];const m=u=>{const c=celula[u];conta[lab[c]]--;lab[c]=n+1;};m(x);for(;;){const v=vis[x];if(v>=0){vis[x]=prox[v];x=v;vis[x]=filho[x];m(x);}else{if(x===r)return;x=pai[x];}}};
  const maisAlta=()=>{for(let i=alto;i>0;i--)if(fila[i]>=0){alto=i;if(conta[i-1])return tira(i);while(fila[i]>=0)ergue(tira(i));}
    if(fila[0]<0)return -1;while(fila[0]>=0){const r=tira(0);lab[celula[r]]=1;conta[0]--;conta[1]++;poe(r,1);}alto=1;return tira(1);};
  const raiz=r=>{let u=r;vis[u]=filho[u];let w=vizinho(u);if(w>=0){funde(w,u);empurra(r);return;}confere(u);
    while(u>=0){while(vis[u]>=0){const t=vis[u];vis[u]=prox[t];u=t;vis[u]=filho[u];w=vizinho(u);if(w>=0){funde(w,u);empurra(r);return;}confere(u);}u=pai[u];if(u>=0)confere(u);}
    poe(r,lab[celula[r]]);alto++;};
  return {
    roda(lote){for(let q=0;q<lote;q++){const r=maisAlta();if(r<0)return true;raiz(r);}return false;},
    get fortes(){return fortes;},get fundidas(){return fundido;},
    tem:u=>lab[celula[u]]>n,excesso:exc
  };
}
/* ---------- Economia e malha de trabalho ----------
   M (modelo de origem): {ox,oy,oz,dx,dy,dz,nx,ny,nz,teor,dens?,densE?,parte?,mascara?,ids?} · ids: células da grade
   guardadas, em ordem (os outros vetores seguem essa ordem); sem ids, a grade inteira · parte: fração do
   bloco que é minério, com densidade dens; o resto do bloco (sub-blocos de estéril) usa densE. e: {modo:'valor'|'recuperacao',teorUn,corte|null,densMin,densEst, preco,precoUn,lavra,processo,
   recuperacao(0–1), relacao}. Sem corte digitado, o bloco só é processado quando isso paga o processo ("livre"). */
const metalPorTeor=e=>TEOR[e.teorUn]||1;
const pesos=(e,f)=>e.modo==='recuperacao'?{a:f,b:-(1+e.relacao),c:1,livre:false}:{a:e.recuperacao*e.preco*PRECO[e.precoUn]*f,b:e.processo,c:e.lavra,livre:e.corte==null};
const valorDe=(p,met,min,tot)=>{let v=min>0?p.a*met-p.b*min:0;if(p.livre&&v<0)v=0;return v-p.c*tot;};
/* teor em que o bloco paga o processo com o preço e a recuperação digitados (a lavra é gasta de todo jeito) */
const corteEconomico=e=>e.modo==='recuperacao'?0:e.processo/(e.recuperacao*e.preco*PRECO[e.precoUn]*metalPorTeor(e));
const corteDe=(e,f)=>e.corte!=null?e.corte:corteEconomico(e)/(f||1);
/* O teor é gravado em 32 bits (0,7 vira 0,69999999): compara-se com o corte também em 32 bits, e o bloco com teor
   igual ao corte entra. */
const corte32=(e,f)=>Math.fround(corteDe(e,f));
/* Caixa dos blocos que podem pagar alguma coisa: só eles e o que está acima deles entram na conta. */
function enquadra(M,e,fMax,zMin){
  const ka=Math.max(0,zMin==null?0:Math.ceil((zMin-M.oz)/M.dz-1e-6)),corte=corte32(e,fMax),B={i0:1e9,i1:-1,j0:1e9,j1:-1,k0:1e9,k1:-1,blocos:0,semDens:0};
  const cam=M.nx*M.ny,n=M.ids?M.ids.length:cam*M.nz;
  for(let p=0;p<n;p++){
    const g=Math.fround(M.teor[p]);if(!(g>=corte&&g>0)||(M.mascara&&!M.mascara[p]))continue;
    const c=M.ids?M.ids[p]:p,k=Math.floor(c/cam);if(k<ka)continue;const i=c%M.nx,j=Math.floor((c-k*cam)/M.nx);
    B.blocos++;if(!(M.dens&&M.dens[p]>0)&&!(e.densMin>0))B.semDens++;
    if(i<B.i0)B.i0=i;if(i>B.i1)B.i1=i;if(j<B.j0)B.j0=j;if(j>B.j1)B.j1=j;if(k<B.k0)B.k0=k;if(k>B.k1)B.k1=k;
  }
  return B;
}
/* Malha em que a cava cabe inteira: folga lateral de (topo − fundo)·cotg(ângulo) e mais dois níveis. f e fz agrupam blocos inteiros. */
function malha(M,B,angulo,topoMax,f,fz){
  f=f||1;fz=fz||1;const [rx,ry]=raios(M.dx,M.dy,M.dz,angulo),h=Math.max(1,Math.ceil((topoMax-M.oz)/M.dz-1e-6)-B.k0);
  const pi=Math.ceil(rx*(h+2*fz))+f,pj=Math.ceil(ry*(h+2*fz))+f,nx=Math.ceil((B.i1-B.i0+1+2*pi)/f),ny=Math.ceil((B.j1-B.j0+1+2*pj)/f),nz=Math.ceil(h/fz);
  return {i0:B.i0-pi,j0:B.j0-pj,k0:B.k0,f,fz,nx,ny,nz,dx:M.dx*f,dy:M.dy*f,dz:M.dz*fz,ox:M.ox+(B.i0-pi)*M.dx,oy:M.oy+(B.j0-pj)*M.dy,oz:M.oz+B.k0*M.dz,celulas:nx*ny*nz,colunas:nx*ny};
}
/* Toneladas por célula de trabalho. topo {sub,nx,ny,z}: cotas do terreno nos nós, sub por bloco de origem; o bloco
   cortado pelo terreno conta só a parte de dentro e o que está acima dele não existe. */
function toneladas(M,G,topo,e,fMax){
  const cam=G.nx*G.ny,nn=cam*G.nz,tot=new Float32Array(nn),min=new Float32Array(nn),met=new Float32Array(nn),vol=new Float32Array(nn),alto=new Int16Array(cam).fill(-1),
    corte=corte32(e,fMax),base=corte32(e,1),gf=metalPorTeor(e),vb=M.dx*M.dy*M.dz,s=topo.sub,w=topo.nx,pw=s===2?[1,2,1]:[1,1],z=new Float64Array(9),pz=new Float64Array(9);
  let metal=0,minerio=0;const onde=lugar(M);
  for(let b=0;b<G.ny*G.f;b++)for(let a=0;a<G.nx*G.f;a++){
    let q=0,ps=0;for(let v=0;v<=s;v++)for(let u=0;u<=s;u++){const t=topo.z[a*s+u+(b*s+v)*w];if(t===t){z[q]=t;pz[q++]=pw[u]*pw[v];ps+=pw[u]*pw[v];}}
    if(!q)continue;const col=((a/G.f)|0)+((b/G.f)|0)*G.nx,mi=a+G.i0,mj=b+G.j0,no=mi>=0&&mj>=0&&mi<M.nx&&mj<M.ny;
    for(let k=0;k<G.nz*G.fz;k++){
      const zb=G.oz+k*M.dz;let fr=0;for(let r=0;r<q;r++){const h=(z[r]-zb)/M.dz;if(h>0)fr+=pz[r]*(h<1?h:1);}if(!(fr>0))break;fr/=ps;
      const kw=(k/G.fz)|0,c=col+kw*cam,mk=k+G.k0,v=vb*fr;let g=NaN,d=0,parte=1,p=-1;
      if(no&&mk<M.nz){p=onde(mi+mj*M.nx+mk*cam0(M));if(p>=0){if(M.dens&&M.dens[p]>0)d=M.dens[p];if(!M.mascara||M.mascara[p])g=M.teor[p];if(M.parte)parte=M.parte[p];}}
      const re=(p>=0&&M.densE&&M.densE[p]>0?M.densE[p]:d)||e.densEst;let t=v*re;
      if(g>=corte&&g>0){const to=v*parte*(d||e.densMin);t=to+v*(1-parte)*re;min[c]+=to;met[c]+=to*g*gf;if(g>=base){minerio+=to;metal+=to*g*gf;}}
      tot[c]+=t;vol[c]+=v;if(kw>alto[col])alto[col]=kw;
    }
  }
  return {tot,min,met,vol,alto,metal,minerio};
}
const cam0=M=>M.nx*M.ny;
/* Célula da grade → posição nos vetores do modelo (−1 = bloco que não está guardado). */
function lugar(M){
  if(!M.ids)return c=>c;
  const um=v=>{v-=v>>>1&0x55555555;v=(v&0x33333333)+(v>>>2&0x33333333);return Math.imul(v+(v>>>4)&0x0f0f0f0f,0x01010101)>>>24;},w=(cam0(M)*M.nz>>>5)+1,b=new Uint32Array(w),r=new Uint32Array(w);
  for(const c of M.ids)b[c>>>5]|=1<<(c&31);for(let i=1;i<w;i++)r[i]=r[i-1]+um(b[i-1]);
  return c=>{const i=c>>>5,q=1<<(c&31);return b[i]&q?r[i]+um(b[i]&q-1):-1;};
}
/* ---------- Otimização ----------
   Gerador: entrega o andamento a cada fatia (tempo em ms) e devolve o resultado. livre[coluna]=0: ali não se lavra. */
function* otimiza(M,G,topo,e,o){
  const fatia=o.fatia||40,agora=()=>Date.now(),t0=agora(),fatores=[...new Set([...(o.fatores||[]),1])].filter(f=>f>0&&(e.modo!=='recuperacao'||f<=1)).sort((a,b)=>a-b),fMax=fatores.at(-1);
  yield {etapa:'blocos'};
  const T=toneladas(M,G,topo,e,e.modo==='recuperacao'?1:fMax),{nx,ny,nz}=G,cam=nx*ny,[rx,ry]=raios(G.dx,G.dy,G.dz,o.angulo);
  const vazia=()=>new Int16Array(cam).fill(NADA);
  /* fora do limite ou sem terreno: nada ali sai, e portanto também não o que está embaixo dessas colunas */
  const presa=new Int16Array(cam).fill(-1);let presas=0,semTerreno=0;
  for(let c=0;c<cam;c++){if(T.alto[c]<0&&!topoTem(topo,G,c)){presa[c]=nz-1;semTerreno++;}else if(o.livre&&!o.livre[c]){presa[c]=T.alto[c];presas++;}}
  const chao=semTerreno||presas?cone(presa,nx,ny,rx,ry,-1,0):presa;
  yield {etapa:'talude'};
  let solucoes=0,maiorRede=0,buf=null;
  const extremos=p=>{const s=new Int16Array(cam).fill(NADA);for(let c=0;c<cam;c++)for(let k=chao[c]+1;k<=T.alto[c];k++){const q=c+k*cam;if(T.min[q]>0&&valorDe(p,T.met[q],T.min[q],T.tot[q])>0){s[c]=k;break;}}return s;};
  let P=null;
  const prepara=p=>{
    let kb=nz,kt=-1;const sai=extremos(p);let algum=false;for(let c=0;c<cam;c++)if(sai[c]<NADA){algum=true;if(sai[c]<kb)kb=sai[c];if(T.alto[c]>kt)kt=T.alto[c];}
    if(!algum)return null;for(let c=0;c<cam;c++)if(T.alto[c]>kt)kt=T.alto[c];
    const piso=cone(sai,nx,ny,rx,ry,1,kt),rocha=new Int16Array(cam).fill(-1);let lim=nz;kt=kb;
    for(let c=0;c<cam;c++){if(piso[c]<=T.alto[c]){rocha[c]=T.alto[c];if(rocha[c]>kt)kt=rocha[c];}if(piso[c]<NADA)lim=Math.min(lim,Math.max(piso[c],T.alto[c]));}
    /* célula de ar só entra na rede quando leva a rocha mais acima (cone que atravessa um vale) */
    const teto=cone(rocha,nx,ny,rx,ry,-1,lim),g=padrao(rx,ry,kt-kb);let mi=1,mj=1;for(const q of g){mi=Math.max(mi,Math.abs(q[0]));mj=Math.max(mj,Math.abs(q[1]));}
    const sx=nx+mi,sy=ny+mj,passo=sx*sy,niveis=kt-kb+1,desl=Int32Array.from(g,q=>q[0]+q[1]*sx+q[2]*passo),fim=new Int32Array(niveis);
    for(let k=0;k<niveis;k++){let n=0;while(n<g.length&&g[n][2]<=niveis-1-k)n++;fim[k]=n;}
    return {piso,teto,kb,kt,sx,passo,niveis,desl,fim,arcos:g.length};
  };
  /* Maior valor entre a cava de fora U (tudo que pode sair) e a de dentro L (já certa): as aninhadas menores e
     maiores já resolvidas encolhem a rede das seguintes. */
  function* resolve(p,U,L,rotulo){
    let n=0;for(let c=0;c<cam;c++)if(U[c]<NADA){const t=Math.min(P.teto[c],L?L[c]-1:P.teto[c]);if(t>=U[c])n+=t-U[c]+1;}
    const out=L?L.slice():vazia();if(!n)return out;
    const tam=P.passo*P.niveis;if(!buf||buf.lab.length<tam)buf={lab:new Int32Array(tam),no:new Int32Array(tam)};
    const lab=buf.lab,no=buf.no,celula=new Int32Array(n),coluna=new Int32Array(n),valor=new Float64Array(n);lab.fill(FORA);
    let u=0,soma=0;for(let c=0;c<cam;c++)if(U[c]<NADA){const i=c%nx,j=(c-i)/nx,t=Math.min(P.teto[c],L?L[c]-1:P.teto[c]);for(let k=U[c];k<=t;k++){const q=c+k*cam;celula[u]=i+j*P.sx+(k-P.kb)*P.passo;coluna[u]=c;no[celula[u]]=u;valor[u]=T.tot[q]>0?valorDe(p,T.met[q],T.min[q],T.tot[q]):0;soma+=Math.abs(valor[u]);u++;}}
    if(!(soma>0))return out;
    /* inteiros guardados em Float64: a soma de tudo fica abaixo de 2^52 e nenhuma conta arredonda */
    const esc=2**Math.floor(Math.log2(2**51/(soma+n)));for(u=0;u<n;u++)valor[u]=Math.round(valor[u]*esc);
    const S=pseudoflow({n,celula,valor,no,rotulo:lab,desl:P.desl,fim:P.fim,passo:P.passo});solucoes++;if(n>maiorRede)maiorRede=n;
    let t=agora(),fim=false;while(!fim){fim=S.roda(64);if(agora()-t>fatia){yield {etapa:'cava',rotulo,nos:n,feitas:solucoes};t=agora();}}
    for(u=0;u<n;u++)if(S.tem(u)){const k=((celula[u]/P.passo)|0)+P.kb;if(k<out[coluna[u]])out[coluna[u]]=k;}
    return out;
  }
  const p1=pesos(e,1),gf=metalPorTeor(e);
  const soma=piso=>{const r={piso,volume:0,total:0,minerio:0,metal:0,valor:0,blocos:0,colunas:0,fundo:null,topo:null};let kf=NADA;
    for(let c=0;c<cam;c++){if(piso[c]>T.alto[c])continue;r.colunas++;if(piso[c]<kf)kf=piso[c];for(let k=piso[c];k<=T.alto[c];k++){const q=c+k*cam;r.blocos++;r.volume+=T.vol[q];r.total+=T.tot[q];
      const ore=T.min[q]>0&&!(p1.livre&&p1.a*T.met[q]-p1.b*T.min[q]<=0);if(ore){r.minerio+=T.min[q];r.metal+=T.met[q];}if(e.modo!=='recuperacao')r.valor+=valorDe(p1,T.met[q],T.min[q],T.tot[q]);}}
    r.esteril=r.total-r.minerio;r.relacao=r.minerio>0?r.esteril/r.minerio:null;r.teor=r.minerio>0?r.metal/r.minerio/gf:null;r.recuperado=e.recuperacao>0?r.metal*e.recuperacao:null;r.parcela=T.metal>0?r.metal/T.metal:null;if(kf<NADA)r.fundo=G.oz+kf*G.dz;return r;};
  const R={modo:e.modo,angulo:o.angulo,corte:corteDe(e,1),corteLivre:e.corte==null&&e.modo!=='recuperacao',modelo:{metal:T.metal,minerio:T.minerio},presas,semTerreno,cavas:[],aviso:null};
  const fecha=()=>{R.solucoes=solucoes;R.nos=maiorRede;R.alto=T.alto;R.arcos=P?P.arcos:0;R.ms=agora()-t0;return R;};
  /* cavas aninhadas: primeiro a maior, depois a menor, e daí sempre a do meio entre duas já prontas */
  function* serie(lista,pesoDe,cavas){
    const n=lista.length;if(!cavas[n-1])cavas[n-1]=yield* resolve(pesoDe(lista[n-1]),P.piso,null,[n,n]);
    if(n>1&&!cavas[0])cavas[0]=yield* resolve(pesoDe(lista[0]),cavas[n-1],null,[1,n]);
    const fila=[[0,n-1]];while(fila.length){const [a,b]=fila.shift();if(b-a<2)continue;const m=(a+b)>>1;cavas[m]=igual(cavas[a],cavas[b])?cavas[a]:yield* resolve(pesoDe(lista[m]),cavas[b],cavas[a],[m+1,n]);fila.push([a,m],[m,b]);}
    return cavas;
  }
  const igual=(a,b)=>{for(let c=0;c<cam;c++)if(a[c]!==b[c])return false;return true;};
  if(e.modo!=='recuperacao'){
    P=prepara(pesos(e,fMax));if(!P){R.aviso='nada-paga';return fecha();}
    const cavas=yield* serie(fatores,f=>pesos(e,f),[]);fatores.forEach((f,i)=>R.cavas.push({fator:f,...soma(cavas[i])}));return fecha();
  }
  /* Maior recuperação com relação estéril/minério limitada: máximo de metal + (relação·minério − estéril)/μ. A troca de
     μ para onde as duas cavas vizinhas empatam chega à melhor cava dessa família e ao teto que nenhuma outra passa. */
  let menorMet=Infinity;for(let q=0;q<T.met.length;q++)if(T.met[q]>0&&T.met[q]<menorMet)menorMet=T.met[q];
  let total=0;for(let q=0;q<T.tot.length;q++)total+=T.tot[q];
  if(!(menorMet<Infinity)){R.aviso='nada-paga';return fecha();}
  const Rl=e.relacao,peso=m=>pesos(e,m),mu1=4*total/menorMet;P=prepara(peso(mu1));if(!P){R.aviso='nada-paga';return fecha();}
  const mede=piso=>{const s=soma(piso);s.sobra=Rl*s.minerio-s.esteril;return s;};
  let B=mede(yield* resolve(peso(mu1),P.piso,null,'maior')),A=null,mu=mu1;const tudo=B;
  if(B.sobra>=-1e-6*B.total){A=B;R.teto=B.metal;}
  else{
    A=mede(yield* resolve(peso(0),B.piso,null,'menor'));
    if(!(A.minerio>0)){
      /* nem a melhor cava cumpre a relação: diz qual é a menor possível (Dinkelbach) */
      let r=B.relacao;for(let q=0;q<20;q++){const C=soma(yield* resolve({a:0,b:-(1+r),c:1,livre:false},B.piso,null,'relação'));if(!(C.minerio>0)||C.relacao>=r*(1-1e-9))break;r=C.relacao;}
      R.aviso='relacao-impossivel';R.menorRelacao=r;return fecha();
    }
    for(let q=0;q<60;q++){
      const m=(A.sobra-B.sobra)/(B.metal-A.metal);if(!(m>0)||!isFinite(m))break;mu=m;R.teto=A.metal+A.sobra/m;
      const C=mede(yield* resolve(peso(m),B.piso,A.piso,'relação'));
      if(igual(C.piso,A.piso)||igual(C.piso,B.piso)||C.metal*m+C.sobra<=(A.metal*m+A.sobra)*(1+1e-12))break;
      if(C.sobra>=0)A=C;else B=C;
    }
  }
  const cavas=[];cavas[fatores.length-1]=A.piso;yield* serie(fatores,f=>peso(mu*f),cavas);
  fatores.forEach((f,i)=>R.cavas.push({fator:f,...soma(cavas[i])}));R.relacaoLimite=Rl;R.tudo={metal:tudo.metal,relacao:tudo.relacao};return fecha();
}
function topoTem(topo,G,c){const i=c%G.nx,j=(c-i)/G.nx,s=topo.sub*G.f;for(let v=0;v<=s;v++)for(let u=0;u<=s;u++){const t=topo.z[i*s+u+(j*s+v)*topo.nx];if(t===t)return true;}return false;}
/* ---------- Casca lisa ----------
   Superfície que passa pelo fundo dos blocos retirados e sobe com o ângulo de talude até o terreno. Em nenhuma face a
   inclinação passa do ângulo; a altura é acertada (até meio bloco: o fundo não desce abaixo dos blocos retirados) para
   o volume entre o terreno e a casca ser o mesmo da tabela. Em cava de poucos blocos pode sobrar diferença.
   Devolve o sólido fechado (posições e índices), o contorno no terreno e as curvas da parede nas cotas pedidas. */
function casca(G,topo,piso,alto,angulo,volume,o){
  o=o||{};const passo0=topo.sub*G.f,tg=Math.tan(angulo*Math.PI/180)*(1-1e-6),cam=G.nx;let i0=1e9,i1=-1,j0=1e9,j1=-1,zt=-Infinity,zl=Infinity;
  for(let j=0;j<G.ny;j++)for(let i=0;i<G.nx;i++){const c=i+j*cam;if(piso[c]>alto[c])continue;if(i<i0)i0=i;if(i>i1)i1=i;if(j<j0)j0=j;if(j>j1)j1=j;zt=Math.max(zt,G.oz+(alto[c]+1)*G.dz);zl=Math.min(zl,G.oz+(alto[c]+1)*G.dz);}
  if(i1<0)return null;
  const [ra,rb]=raios(G.dx,G.dy,G.dz,angulo),folga=(zt-zl)/G.dz+2,fa=Math.ceil(folga*ra)+1,fb=Math.ceil(folga*rb)+1,mx=Math.min(fa,i0),mX=Math.min(fa,G.nx-1-i1),my=Math.min(fb,j0),mY=Math.min(fb,G.ny-1-j1);i0-=mx;i1+=mX;j0-=my;j1+=mY;
  /* nós: metade do bloco quando cabe; em cava grande, um por bloco */
  const maxNos=o.maxNos||60000;let sub=passo0%2===0?2:1;if((i1-i0+1)*(j1-j0+1)*sub*sub>maxNos)sub=1;
  const pt=passo0/sub,nx=(i1-i0+1)*sub+1,ny=(j1-j0+1)*sub+1,hx=G.dx/sub,hy=G.dy/sub,x0=G.ox+i0*G.dx,y0=G.oy+j0*G.dy,cap=zt+4*G.dz,S=new Float64Array(nx*ny).fill(cap),T=new Float64Array(nx*ny);
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)T[i+j*nx]=topo.z[(i0*passo0+i*pt)+(j0*passo0+j*pt)*topo.nx];
  const cz=(i,j)=>{if(i<0||j<0||i>=G.nx||j>=G.ny)return Infinity;const c=i+j*cam;return piso[c]<=alto[c]?G.oz+(piso[c]+.5)*G.dz:Infinity;},ad=Math.hypot(G.dx,G.dy)/2*tg,ax=G.dx/2*tg,ay=G.dy/2*tg;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const fx=i/sub-.5,fy=j/sub-.5,a=Math.floor(fx),b=Math.floor(fy),px=fx!==a,py=fy!==b;let z;const A=cz(i0+a,j0+b);
    if(!px&&!py)z=A;else if(px&&!py){const B=cz(i0+a+1,j0+b);z=Math.min(A+ax,B+ax,(A+B)/2);}else if(!px){const B=cz(i0+a,j0+b+1);z=Math.min(A+ay,B+ay,(A+B)/2);}
    else{const B=cz(i0+a+1,j0+b),C=cz(i0+a,j0+b+1),D=cz(i0+a+1,j0+b+1);z=Math.min(Math.min(A,B,C,D)+ad,(A+D)/2,(B+C)/2,Math.min(A+B,C+D)/2+ay,Math.min(A+C,B+D)/2+ax);}
    if(z<S[i+j*nx])S[i+j*nx]=z;
  }
  /* cone exato a partir de cada nó do fundo; nó já coberto por outro mais baixo não acrescenta nada */
  const ordem=[];for(let n=0;n<nx*ny;n++)if(S[n]<cap)ordem.push(n);ordem.sort((a,b)=>S[a]-S[b]);const F=S.slice();S.fill(cap);
  for(const n of ordem){
    const z=F[n];if(S[n]<=z)continue;S[n]=z;const i=n%nx,j=(n-i)/nx,viz=(a,b)=>a<0||b<0||a>=nx||b>=ny||Math.min(F[a+b*nx],S[a+b*nx])<=z;if(viz(i-1,j)&&viz(i+1,j)&&viz(i,j-1)&&viz(i,j+1))continue;
    const R=(cap-z)/tg,b0=Math.max(0,Math.ceil(j-R/hy)),b1=Math.min(ny-1,Math.floor(j+R/hy));
    for(let b=b0;b<=b1;b++){const v=(b-j)*hy,w=Math.sqrt(Math.max(0,R*R-v*v))/hx,a1=Math.min(nx-1,Math.floor(i+w));for(let a=Math.max(0,Math.ceil(i-w)),q=a+b*nx;a<=a1;a++,q++){const u=(a-i)*hx,e=z+tg*Math.sqrt(u*u+v*v);if(e<S[q])S[q]=e;}}
  }
  /* a diagonal de cada quadrado segue a descida da parede */
  const dg=new Uint8Array(nx*ny);for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const a=i+j*nx,gx=S[a+1]+S[a+nx+1]-S[a]-S[a+nx],gy=S[a+nx]+S[a+nx+1]-S[a]-S[a+1];dg[a]=gx*gy>=0?1:0;}
  /* Amostrado em nós, o cone passa um pouco do ângulo nas faces dos cantos. Cada face que passa é projetada no plano
     permitido mais próximo (sobe e desce o mínimo), em varreduras, e o que sobrar sai por escala. */
  const lim=tg*tg,alvo=lim*.995,p11=2/(hx*hx),p22=2/(hy*hy),p12=1/(hx*hy);let pior=0;
  const face=(r,a,b)=>{const gx=(S[a]-S[r])/hx,gy=(S[b]-S[r])/hy,g2=gx*gx+gy*gy;if(g2<=lim)return;if(g2>pior)pior=g2;
    let l=0,x=gx,y=gy;for(let q=0;q<20;q++){const m11=1+l*p11,m22=1+l*p22,m12=l*p12,d=m11*m22-m12*m12;x=(m22*gx-m12*gy)/d;y=(m11*gy-m12*gx)/d;const h=x*x+y*y-alvo;if(h<lim*1e-6)break;const dx=-((m22*(p11*x+p12*y))-(m12*(p12*x+p22*y)))/d,dy=-((m11*(p12*x+p22*y))-(m12*(p11*x+p12*y)))/d;l-=h/(2*(x*dx+y*dy));}
    S[r]+=l*(x/hx+y/hy);S[a]-=l*x/hx;S[b]-=l*y/hy;};
  const quad=(i,j)=>{const a=i+j*nx,b=a+1,c=a+nx,d=c+1;if(S[a]>=cap&&S[b]>=cap&&S[c]>=cap&&S[d]>=cap)return;if(dg[a]){face(b,a,d);face(c,d,a);}else{face(a,b,c);face(d,c,b);}};
  let voltas=0;for(;voltas<300;voltas++){pior=0;const dx=voltas%2,dy=(voltas>>1)%2;for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++)quad(dx?nx-2-i:i,dy?ny-2-j:j);if(pior<=lim)break;}
  {let m=Infinity;pior=lim;for(let n=0;n<nx*ny;n++)if(S[n]<m)m=S[n];const mede=(r,a,b)=>{const x=(S[a]-S[r])/hx,y=(S[b]-S[r])/hy;pior=Math.max(pior,x*x+y*y);};
   for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const a=i+j*nx,b=a+1,c=a+nx,d=c+1;if(dg[a]){mede(b,a,d);mede(c,d,a);}else{mede(a,b,c);mede(d,c,b);}}
   const f=Math.sqrt(lim/pior);if(f<1)for(let n=0;n<nx*ny;n++)S[n]=m+(S[n]-m)*f;}
  /* recorte das faces pelo terreno (T − casca > 0), com o mesmo vértice em cima e embaixo na borda: fecha sem fresta */
  const f=s=>(n=>{const d=T[n]-S[n]+s;return d!==d?-.01*G.dz:Math.abs(d)<1e-6?-1e-6:d;});
  const tri=(i,j)=>{const a=i+j*nx,b=a+1,c=a+nx,d=c+1;return dg[a]?[[a,b,d],[a,d,c]]:[[a,b,c],[b,d,c]];};
  const volumeEm=s=>{const D=f(s);let v=0;for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++)for(const t of tri(i,j)){const d=t.map(D),p=d.filter(q=>q>0).length;if(!p)continue;if(p===3){v+=(d[0]+d[1]+d[2])/3;continue;}
      const k=p===1?d.findIndex(q=>q>0):d.findIndex(q=>q<=0),u=d[k],w=d[(k+1)%3],y=d[(k+2)%3],cunha=u/(u-w)*(u/(u-y))*u/3;v+=p===1?cunha:(d[0]+d[1]+d[2])/3-cunha;}return v*hx*hy/2;};
  let s=0;if(volume>0){let a=-G.dz/2,b=G.dz/2;for(let q=0;q<40;q++){s=(a+b)/2;if(volumeEm(s)<volume)a=s;else b=s;if(b-a<1e-5)break;}}
  const D=f(s),P=[],I=[],em=new Map(),segs=[],curvas=new Map(),area={planta:0,parede:0};let inclina=0;
  const pos=(n,z)=>{P.push(x0+(n%nx)*hx,y0+((n/nx)|0)*hy,z);return P.length/3-1;};
  const vert=(n,cima)=>{const k=n*2+(cima?1:0);let v=em.get(k);if(v==null){v=pos(n,cima?T[n]:S[n]-s);em.set(k,v);}return v;};
  const corta=(a,b)=>{if(D(a)<=0)[a,b]=[b,a];const m=Math.min(a,b),dif=Math.abs(a-b),k=2*nx*ny+m*4+(dif===1?0:dif===nx?1:dif===nx+1?2:3);let v=em.get(k);if(v==null){const da=D(a),t=da/(da-D(b)),z=S[a]-s+(S[b]-S[a])*t;P.push(x0+((a%nx)*(1-t)+(b%nx)*t)*hx,y0+(((a/nx)|0)*(1-t)+((b/nx)|0)*t)*hy,z);v=P.length/3-1;em.set(k,v);}return v;};
  const cotas=o.passoCota||G.dz;
  for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++)for(const t of tri(i,j)){
    const cima=[],baixo=[],borda=[];for(let q=0;q<3;q++){const a=t[q],b=t[(q+1)%3],da=D(a)>0,db=D(b)>0;if(da){cima.push(vert(a,1));baixo.push(vert(a,0));}if(da!==db){const v=corta(a,b);cima.push(v);baixo.push(v);borda.push([v,da]);}}
    if(cima.length<3)continue;
    for(let q=1;q+1<cima.length;q++){I.push(cima[0],cima[q],cima[q+1],baixo[0],baixo[q+1],baixo[q]);}
    if(borda.length===2)segs.push(borda[0][1]?[borda[0][0],borda[1][0]]:[borda[1][0],borda[0][0]]);
    let ar=0;for(let q=1;q+1<baixo.length;q++){const [a,b,c]=[baixo[0],baixo[q],baixo[q+1]].map(v=>v*3);ar+=((P[b]-P[a])*(P[c+1]-P[a+1])-(P[c]-P[a])*(P[b+1]-P[a+1]))/2;}
    const [e0,e1,e2]=t,ux=(e1%nx-e0%nx)*hx,uy=(((e1/nx)|0)-((e0/nx)|0))*hy,vx=(e2%nx-e0%nx)*hx,vy=(((e2/nx)|0)-((e0/nx)|0))*hy,uz=S[e1]-S[e0],vz=S[e2]-S[e0],dt=ux*vy-uy*vx,g=Math.hypot(uz*vy-vz*uy,vz*ux-uz*vx)/dt;area.planta+=ar;area.parede+=ar*Math.hypot(1,g);if(ar>1e-9&&g>inclina)inclina=g;
    let z0=Infinity,z1=-Infinity;for(const v of baixo){const z=P[v*3+2];if(z<z0)z0=z;if(z>z1)z1=z;}
    for(let n=Math.ceil(z0/cotas-1e-9);n*cotas<=z1;n++){const z=n*cotas,x=[];for(let q=0;q<baixo.length;q++){const a=baixo[q]*3,b=baixo[(q+1)%baixo.length]*3,za=P[a+2],zb=P[b+2];if((za<z)!==(zb<z)){const u=(z-za)/(zb-za);x.push([P[a]+(P[b]-P[a])*u,P[a+1]+(P[b+1]-P[a+1])*u]);}}if(x.length===2){if(!curvas.has(n))curvas.set(n,[]);curvas.get(n).push(x);}}
  }
  const liga=(lista,chave)=>{const de=new Map();for(const g of lista){const k=chave(g[0]);if(!de.has(k))de.set(k,[]);de.get(k).push(g);}const usados=new Set(),out=[],fins=new Set(lista.map(g=>chave(g[1])));
    const segue=g=>{const l=[g[0]];while(g){usados.add(g);l.push(g[1]);g=(de.get(chave(g[1]))||[]).find(q=>!usados.has(q));}return l;};
    for(const g of lista)if(!usados.has(g)&&!fins.has(chave(g[0])))out.push(segue(g));for(const g of lista)if(!usados.has(g))out.push(segue(g));return out;};
  const aneis=liga(segs,v=>v).map(l=>l.map(v=>[P[v*3],P[v*3+1],P[v*3+2]])).filter(l=>l.length>3),areaDe=l=>{let a=0;for(let q=0;q+1<l.length;q++)a+=l[q][0]*l[q+1][1]-l[q+1][0]*l[q][1];return a/2;};
  aneis.sort((a,b)=>Math.abs(areaDe(b))-Math.abs(areaDe(a)));
  /* as curvas não têm sentido próprio: liga pelas pontas arredondadas ao milímetro */
  const nivel=[...curvas].sort((a,b)=>a[0]-b[0]).map(([n,l])=>({z:n*cotas,linhas:junta(l)}));
  let fundo=Infinity;for(let q=2;q<P.length;q+=3)if(P[q]<fundo)fundo=P[q];
  /* contorno da mesma casca numa cota só, prolongada acima do terreno onde ele é mais baixo (boca para a Cava) */
  const boca=z=>{const l=[];for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++)for(const t of tri(i,j)){const x=[];for(let q=0;q<3;q++){const a=t[q],b=t[(q+1)%3],za=S[a]-s,zb=S[b]-s;if((za<z)!==(zb<z)){const u=(z-za)/(zb-za);x.push([x0+((a%nx)*(1-u)+(b%nx)*u)*hx,y0+(((a/nx)|0)*(1-u)+((b/nx)|0)*u)*hy]);}}if(x.length===2)l.push(x);}
    return junta(l).filter(a=>a.length>3&&Math.hypot(a[0][0]-a.at(-1)[0],a[0][1]-a.at(-1)[1])<1e-3).sort((a,b)=>Math.abs(areaDe(b))-Math.abs(areaDe(a)));};
  return {boca,positions:Float64Array.from(P),indices:Uint32Array.from(I),aneis:aneis.map(l=>({area:areaDe(l),pontos:l})),curvas:nivel,area,inclinacao:Math.atan(inclina)*180/Math.PI,volume:volumeEm(s),ajuste:s,voltas,fundo};
}
function junta(segs){
  const k=p=>Math.round(p[0]*1e3)+'_'+Math.round(p[1]*1e3),de=new Map(),usado=new Uint8Array(segs.length),out=[];
  segs.forEach((g,i)=>{for(const p of g){const c=k(p);if(!de.has(c))de.set(c,[]);de.get(c).push(i);}});
  const anda=(l,p)=>{for(;;){const i=(de.get(k(p))||[]).find(q=>!usado[q]);if(i==null)return;usado[i]=1;const g=segs[i];p=k(g[0])===k(p)?g[1]:g[0];l.push(p);}};
  segs.forEach((g,i)=>{if(usado[i])return;usado[i]=1;const l=[g[0],g[1]];anda(l,g[1]);l.reverse();anda(l,g[0]);if(l.length>2)out.push(l);});return out;
}
return {FORA,NADA,TEOR,PRECO,raios,sobe,padrao,cone,pseudoflow,corteEconomico,enquadra,malha,toneladas,otimiza,casca};
}
const nucleo=montaNucleo();nucleo.fonte='('+montaNucleo.toString()+')()';
root.GeoMineOptimalPitCore=nucleo;if(typeof module!=='undefined'&&module.exports)module.exports=nucleo;
})(typeof window!=='undefined'?window:globalThis);
