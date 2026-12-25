/* Aba Cava — linha congelada, descongelar e talude fixo (23/12/2026). Pedidos: "quando congelar uma linha as demais não
   devem ser arrastadas, porém quando eu descongelar sim, todas devem ser modificadas respeitando a edição anterior";
   "eu puxei uma linha sem congelar e ela não puxou a rampa"; "não tem sentido mudar o ângulo de talude a não ser que eu
   diga". Num DCE sintético com rampa, para vários vértices:
     · sem linha congelada, o arrasto leva todas as linhas e a rampa;
     · congelada, só a face dela (crista e pé) se move; as outras linhas ficam iguais;
     · ao descongelar, as outras se refazem e a linha editada continua onde a pessoa a deixou;
     · o limite inteiro continua podendo ser deslocado depois disso;
     · em todos os passos nenhuma face fica mais íngreme que o talude do projeto e a pista não estreita.
   Motor isolado no Chromium pelo Playwright; sem Playwright o teste é pulado. Só formas sintéticas. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
test('Cava: linha congelada anda sozinha, descongelar refaz as outras e o talude não muda',{skip:playwright?false:'Playwright não está instalado',timeout:240000},async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:1100,height:800}}),erros=[];page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
    await page.setContent(fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8'),{waitUntil:'load'});await page.waitForFunction(()=>typeof arrastaEdicaoLivre==='function'&&window.__api);
    const r=await page.evaluate(()=>{
      const k='pilha',A=window.__api,o=()=>objs[k],liga=document.getElementById('pilha_rampa_on');
      o().base=[[0,0],[150,-25],[310,-10],[450,40],[540,150],[560,290],[480,400],[330,450],[170,440],[40,380],[-40,260],[-50,110]].map(q=>({x:1000+q[0],y:2000+q[1]}));o().anc=null;
      liga.checked=true;liga.dispatchEvent(new Event('change',{bubbles:true}));A.blocoAtivo=k;regen();
      const p=parametrosDe(k),L0=o().design.aneis.at(-3).P,lado=(u,v)=>Math.hypot(v.x-u.x,v.y-u.y),
        // o começo da rampa fica no lado de baixo, sempre no mesmo lugar (o primeiro lado da linha muda com o patamar da rampa do painel)
        a=L0.reduce((m,q)=>lado(q,{x:1100.2,y:2002.9})<lado(m,{x:1100.2,y:2002.9})?q:m),b={x:a.x+50.8,y:a.y-8.6};
      o().bermas={_rampas:{principal:false,itens:[{id:1,g:2,ponto:{x:a.x+(b.x-a.x)*.4,y:a.y+(b.y-a.y)*.4},opcoes:{rampaL:p.rampaL,rampaG:p.rampaG,raioMin:p.raioMin,dir:p.dir}}],proxima:2}};regen();
      const linhas=()=>o().design.aneis.map(q=>q.P.map(v=>({x:v.x,y:v.y}))),nuas=()=>o().design.aneis.map(q=>linhaSemRampa(q).map(v=>({x:v.x,y:v.y}))),dv=(X,Y)=>{let m=0;for(const q of X)m=Math.max(m,distAoAnel(Y,q));for(const q of Y)m=Math.max(m,distAoAnel(X,q));return m;};
      const andam=(X,Y)=>X.map((q,i)=>dv(q,Y[i])>.02?i:-1).filter(i=>i>=0),centro=()=>o().design.corredores.map(c=>c.centro.map(q=>({x:q.x,y:q.y})));
      const pistaAndou=(X,Y)=>Math.max(...X.map((c,i)=>Math.max(...c.map(q=>Math.min(...Y[i].map(w=>Math.hypot(w.x-q.x,w.y-q.y)))))));
      // face fora da rampa: distância mínima entre crista e pé, em ângulo; pista: menor largura
      const faces=()=>{const d=o().design,A=d.aneis,T=Math.tan(p.face*Math.PI/180);let max=0,metros=0;
        const perto=q=>d.corredores.some(c=>[c.centro,c.borda1,c.borda2].some(L=>L.some((w,i)=>i&&distAoSegmento(q,L[i-1],w)<p.rampaL)));
        for(let i=1;i<A.length;i++){const dh=Math.abs(A[i].z-A[i-1].z);if(dh<1e-6)continue;for(const [X,Y] of [[A[i].P,A[i-1].P],[A[i-1].P,A[i].P]])for(let j=0;j<X.length;j++){const u=X[j],v=X[(j+1)%X.length],l=Math.hypot(v.x-u.x,v.y-u.y),m=Math.max(1,Math.ceil(l));for(let t=0;t<m;t++){const q={x:u.x+(v.x-u.x)*t/m,y:u.y+(v.y-u.y)*t/m},w=distAoAnel(Y,q);if(w>=dh/T-.05||perto(q))continue;const gr=Math.atan(dh/Math.max(w,1e-9))*180/Math.PI;max=Math.max(max,gr);if(gr>p.face+.5)metros+=l/m;}}}return {max,metros};};
      const distAoSegmento=(q,a,b)=>{const X=b.x-a.x,Y=b.y-a.y,L=X*X+Y*Y,t=L?Math.max(0,Math.min(1,((q.x-a.x)*X+(q.y-a.y)*Y)/L)):0;return Math.hypot(a.x+X*t-q.x,a.y+Y*t-q.y);};
      const medida=()=>{const f=faces(),w=rampaForaDaMedida(o().design,p,'pilha');let lo=Infinity;for(const c of o().design.corredores)if(!c.gancho)for(let i=0;i<Math.min(c.borda1.length,c.borda2.length);i++){const x=Math.hypot(c.borda1[i].x-c.borda2[i].x,c.borda1[i].y-c.borda2[i].y);if(x>.05)lo=Math.min(lo,x);}return {grau:f.max,metros:f.metros,rampa:w?.falta||0,lo};};
      const n=o().design.aneis.length,estado0=A.estadoAtual(),out={n,face:p.face,larg:p.rampaL,medida0:medida(),livres:[],presas:[]},normal=(P,i)=>{const a=P[(i+P.length-1)%P.length],b=P[(i+1)%P.length],l=Math.hypot(b.x-a.x,b.y-a.y)||1,s=areaAssinada(P)>0?1:-1;return {x:(b.y-a.y)/l*s,y:-(b.x-a.x)/l*s};};
      const puxa=(idx,h,d)=>{const H=alcasDoAnel(k,idx,true),q=H[h%H.length],P=o().design.aneis[idx].P,i=P.findIndex(v=>Math.hypot(v.x-q.x,v.y-q.y)<1e-9),m=normal(P,i),para={x:q.x+m.x*d,y:q.y+m.y*d};return arrastaEdicaoLivre(k,idx,null,q.si,{x:q.x,y:q.y},para);};
      for(const [idx,h,d] of [[5,2,2],[7,4,2],[3,1,-2]]){A.aplicaEstado(estado0);regen();const X=linhas(),C=centro(),r=puxa(idx,h,d);out.livres.push({idx,ok:!!r.ok,motivo:r.motivo||null,andam:andam(X,linhas()),pista:pistaAndou(C,centro()),m:medida()});}
      // 6/4: o limite inteiro ficava preso depois; 7/3: não refazia (a rampa tem de deslizar); 3/1: canto da rampa com número de vértice
      for(const [idx,h,d] of [[5,2,2],[5,7,-2],[6,4,2],[7,3,-2],[4,0,3],[3,1,3]]){
        A.aplicaEstado(estado0);regen();const t=fixaAnel(k,idx,false);delete t.nova;t.fixaPeloLado=true;gravaEdicaoLivre(k,true,true);regen();
        const X=nuas(),r=puxa(idx,h,d),Y=linhas(),c={idx,ok:!!r.ok,motivo:r.motivo||null,andam:andam(X,nuas()),m:medida()};
        if(r.ok){const Yn=nuas();descongelaLinhas(null);const Z=linhas();c.nota=document.getElementById('cv_nota').textContent;c.editada=dv(Yn[idx],nuas()[idx]);c.refez=andam(Y,Z);c.m2=medida();
          const B=o().base,W=B.map(q=>({...q,x:q.x+3,y:q.y-2})),de={x:B[0].x+1,y:B[0].y},m=arrastaEdicaoLivre(k,n-1,null,null,de,{x:de.x+3,y:de.y-2},W);c.limite={ok:!!m.ok,completo:m.completo!==false,motivo:m.motivo||null};
          if(m.ok)c.junto=Math.max(...linhas().map((q,i)=>dv(q,Z[i].map(v=>({x:v.x+3,y:v.y-2})))));c.m3=medida();}
        out.presas.push(c);
      }
      // com uma linha congelada, as dos outros lados continuam indo até o fim (paravam em 6 a 9 cm junto da rampa)
      out.outras=[];
      for(const [cong,idx,h,d] of [[5,3,10,3],[5,3,10,-3],[2,7,0,3],[8,1,10,-3]]){
        A.aplicaEstado(estado0);regen();const t=fixaAnel(k,cong,false);delete t.nova;t.fixaPeloLado=true;gravaEdicaoLivre(k,true,true);regen();
        const X=nuas(),r=puxa(idx,h,d),N=nuas();out.outras.push({cong,idx,h,d,ok:!!r.ok,completo:r.completo!==false,motivo:r.motivo||null,parada:dv(X[cong],N[cong]),andou:dv(X[idx],N[idx]),m:medida()});
      }
      return out;
    });
    if(process.env.MOSTRA)console.log(JSON.stringify(r,null,1));
    assert.deepEqual(erros,[]);
    const boa=(m,onde)=>{assert.ok(!(m.metros>1&&m.grau>r.face+.5),onde+': face a '+m.grau+'°');assert.ok(m.rampa<=Math.max(.35,r.medida0.rampa+.1),onde+': talude ao lado da rampa '+m.rampa);assert.ok(m.lo>=Math.min(r.larg,r.medida0.lo)-.3,onde+': pista com '+m.lo+' m');};
    for(const c of r.livres){const onde='livre '+c.idx;assert.ok(c.ok,onde+': '+c.motivo);assert.equal(c.andam.length,r.n,onde+' leva todas: '+c.andam);assert.ok(c.pista>.2,onde+': a rampa não andou');boa(c.m,onde);}
    for(const c of r.presas){
      const onde='congelada '+c.idx,par=c.idx%2?c.idx-1:c.idx+1;assert.ok(c.ok,onde+': '+c.motivo);assert.ok(c.andam.includes(c.idx)&&c.andam.every(i=>i===c.idx||i===par),onde+' andaram '+c.andam);boa(c.m,onde);
      assert.match(c.nota,/descongelada/i);assert.ok(c.editada<=.15,onde+': a linha editada saiu '+c.editada+' m');assert.ok(c.refez.some(i=>i!==c.idx&&i!==par),onde+': nada se refez');boa(c.m2,onde+' descongelada');
      assert.ok(c.limite.ok&&c.limite.completo,onde+': o limite inteiro não desloca: '+c.limite.motivo);assert.ok(c.junto<=.2,onde+': as linhas não foram junto '+c.junto);boa(c.m3,onde+' deslocada');
    }
    for(const c of r.outras){const onde='congelada '+c.cong+', arrasta '+c.idx+'/'+c.h+'/'+c.d;assert.ok(c.ok&&c.completo,onde+': '+c.motivo);assert.ok(c.parada<=.05,onde+': a congelada andou '+c.parada);assert.ok(c.andou>.5,onde+': não andou');boa(c.m,onde);}
  }finally{await browser.close();}
});
