/* Aba Cava — com a crista congelada, qualquer ponto do pé alarga a berma (25/12/2026). Pedidos: "tenho que ter essa liberdade
   de aumentar a berma em qualquer ponto" (os pontos depois de um retorno eram recusados como "recorte da rampa") e "o programa
   gera vértices onde não precisa e gera quinas, ângulos que não têm ponto para ser editável". Pilha sintética com rampa e
   retorno, congelada numa linha de dentro do retorno:
     · toda quina da linha tem alça, menos as da curva da própria pista, e no meio de uma reta não há alça nenhuma;
     · puxar uma quina para dentro leva só ela: chega ao dedo, nenhuma quina fica sem ponto (quando muito aparece uma, onde o
       trecho livre encontra o que é da rampa), e a congelada e as de fora não andam
       nem na passagem da rampa; talude, largura da pista e retorno continuam, e abrir de novo dá o mesmo;
     · o "+" põe o vértice onde a pessoa tocou, sem mexer na linha, e dali ele se puxa; a lixeira tira a quina. As do recorte da
       própria rampa andam até onde a largura e a inclinação dela deixam.
   Motor isolado no Chromium pelo Playwright; sem Playwright o teste é pulado. Só formas sintéticas. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const MOTOR=process.env.GEOMINE_MOTOR||path.join(__dirname,'cava-pilha-v106.html');
for(const g of [7,9])test('Cava: com a crista '+g+' congelada, todo ponto do pé alarga a berma',{skip:playwright?false:'Playwright não está instalado',timeout:400000},async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:1100,height:800}}),erros=[];page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
    await page.setContent(fs.readFileSync(MOTOR,'utf8'),{waitUntil:'load'});await page.addScriptTag({path:path.join(__dirname,'../../../vendor/clipper.js')});await page.waitForFunction(()=>typeof arrastaEdicaoLivre==='function'&&window.__api);
    const r=await page.evaluate(g=>{
      const k='pilha',A=window.__api,o=()=>objs[k],h=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
      o().base=[[0,0],[150,-25],[310,-10],[450,40],[540,150],[560,290],[480,400],[330,450],[170,440],[40,380],[-40,260],[-50,110]].map(q=>({x:1000+q[0],y:2000+q[1]}));o().anc=null;A.blocoAtivo=k;regen();
      const p=parametrosDe(k),P=o().base,opcoes={rampaL:p.rampaL,rampaG:p.rampaG,raioMin:p.raioMin,dir:p.dir};
      o().bermas={_rampas:{principal:false,itens:[{id:1,g:0,ponto:{x:P[8].x*.6+P[9].x*.4,y:P[8].y*.6+P[9].y*.4},opcoes,retornos:[]}],proxima:2}};regen();
      for(const l of [2,3,1]){const c=o().design.corredores.filter(c=>!c.gancho)[l];if(!c)continue;marcaRetornoNoLance(k,1,c,c.centro[Math.floor(c.centro.length/2)]);if(o().design.corredores.some(c=>c.gancho))break;}
      const n=o().design.aneis.length,G=g+1,idx=n-1-G,t=fixaAnel(k,n-1-g,false);delete t.nova;t.fixaPeloLado=true;gravaEdicaoLivre(k,true,true);regen();
      const ganchos=()=>o().design.corredores.filter(c=>c.gancho),linhas=()=>o().design.aneis.slice().reverse().map(a=>a.P.map(v=>({x:v.x,y:v.y,si:v.si}))),dv=(X,Y)=>Math.max(...X.map(q=>distAoAnel(Y,q)),...Y.map(q=>distAoAnel(X,q))),
        // as quinas da linha, com pontos repetidos contados uma vez
        quinas=L=>{const R=L.filter((q,i)=>!i||h(q,L[i-1])>.03),m=R.length;return R.map((q,i)=>{const a=R[(i+m-1)%m],c=R[(i+1)%m];return {x:q.x,y:q.y,v:Math.atan2((q.x-a.x)*(c.y-q.y)-(q.y-a.y)*(c.x-q.x),(q.x-a.x)*(c.x-q.x)+(q.y-a.y)*(c.y-q.y))*180/Math.PI,a,c};});},
        naCurva=q=>ganchos().some(c=>[c.borda1,c.borda2].some(L=>L?.length>2&&distAoTracado(L,q)<.06&&[L[0],L.at(-1)].every(w=>h(w,q)>.06))),
        medida=()=>{const d=o().design;return {face:faltaNasFaces(d,p)?.falta||0,rampa:rampaForaDaMedida(d,p,k).falta,ganchos:ganchos().length};},
        alcas=()=>alcasDoAnel(k,idx,true),estado=A.estadoAtual(),X=linhas(),Q=quinas(X[G]).filter(q=>Math.abs(q.v)>=1.6),H=alcas();
      // o ponto do recorte da rampa não está na linha da bancada: o motor puxa o vértice em frente a ele
      const VF=verticesDaFonte;let recorte=false;verticesDaFonte=(...a)=>{const r=VF(...a);recorte=r[0]?.nome==='em frente';return r;};
      const out={n,antes:medida(),semAlca:Q.filter(q=>!naCurva(q)&&!H.some(v=>h(v,q)<.31)).length,naReta:H.filter(v=>!quinas(X[G]).some(q=>Math.abs(q.v)>=1.4&&h(q,v)<.31)).length,puxa:[],mais:[],tira:[],alinha:[]};
      const s=areaAssinada(X[G])>0?1:-1,dentro=(q,d)=>{const u=h(q.a,q),w=h(q,q.c),nx=-(q.y-q.a.y)/u-(q.c.y-q.y)/w,ny=(q.x-q.a.x)/u+(q.c.x-q.x)/w,l=Math.hypot(nx,ny)||1;return {x:q.x+nx/l*s*d,y:q.y+ny/l*s*d};},
        perto=q=>o().design.corredores.some(c=>[c.borda1,c.borda2].some(L=>L?.length>1&&distAoTracado(L,q)<10)),todas=quinas(X[G]).filter(q=>Math.abs(q.v)>=1.6&&H.some(v=>h(v,q)<.31));
      // (as da curva depois do retorno são muitas e iguais: uma em cada três)
      todas.forEach((q,i)=>{if(!perto(q)&&i>1&&i%3)return;
        aplicaEstado(estado);regen();const v=alcas().reduce((m,w)=>h(w,q)<h(m,q)?w:m),para=dentro(q,2),R=arrastaEdicaoLivre(k,idx,null,v.si,{x:v.x,y:v.y},para),Y=linhas(),c={i,pista:perto(q)||recorte,ok:!!R.ok,motivo:R.motivo||null,chegou:Math.min(...alcas().map(w=>h(w,para))),fora:Math.max(...X.slice(0,G).map((L,j)=>dv(L,Y[j]))),
          novas:quinas(Y[G]).filter(w=>Math.abs(w.v)>=3&&h(w,para)>.31&&!perto(w)&&!Q.some(z=>h(z,w)<.6)).length,semAlca:quinas(Y[G]).filter(w=>Math.abs(w.v)>=1.6&&!naCurva(w)&&!alcas().some(z=>h(z,w)<.31)).length,...medida()};
        if(i%2===0){const e=A.estadoAtual();aplicaEstado(e);regen();c.reabre=Math.max(...linhas().map((L,j)=>dv(L,Y[j])));}else c.reabre=0;
        out.puxa.push(c);
      });
      for(let i=0;i<todas.length;i+=2){
        const q=todas[i],d=todas[(i+1)%todas.length],m={x:(q.x+d.x)/2,y:(q.y+d.y)/2};if(h(q,d)<8||distAoAnel(X[G],m)>.02||perto(q)&&perto(d)||perto(m))continue;
        aplicaEstado(estado);regen();const R=editaTopologiaLivre(k,idx,null,{tipo:'insere',em:m}),Y=linhas(),v=alcas().reduce((a,w)=>h(w,m)<h(a,m)?w:a),c={i,ok:!!R.ok,motivo:R.motivo||R.erro||null,onde:h(v,m),mudou:Math.max(...X.map((L,j)=>dv(L,Y[j])))};
        const nx=-(d.y-q.y)/h(q,d)*s,ny=(d.x-q.x)/h(q,d)*s,para={x:m.x+nx*2,y:m.y+ny*2},Z=arrastaEdicaoLivre(k,idx,null,v.si,{x:v.x,y:v.y},para);c.puxou=!!Z.ok;c.pista=perto(m)||recorte;c.chegou=Math.min(...alcas().map(w=>h(w,para)));c.outras=todas.filter(z=>!perto(z)&&!alcas().some(w=>h(w,z)<.31)).length;Object.assign(c,medida());out.mais.push(c);
      }
      // solto em linha com os vizinhos, o ponto continua lá para puxar de novo; as outras retas seguem sem alça
      for(const [i,q] of todas.entries()){const l=h(q.a,q.c),f=((q.x-q.a.x)*(q.c.x-q.a.x)+(q.y-q.a.y)*(q.c.y-q.a.y))/l/l,para={x:q.a.x+(q.c.x-q.a.x)*f,y:q.a.y+(q.c.y-q.a.y)*f},d=h(para,q);
        if(out.alinha.length>=3||perto(q)||d<.2||d>12||!dentroDe(X[G],para)||f<.05||f>.95)continue;
        aplicaEstado(estado);regen();const v=alcas().reduce((m,w)=>h(w,q)<h(m,q)?w:m),R=arrastaEdicaoLivre(k,idx,null,v.si,{x:v.x,y:v.y},para),w=alcas().reduce((m,z)=>h(z,para)<h(m,para)?z:m),c={i,d,ok:!!R.ok,motivo:R.motivo||null,fica:h(w,para)};
        const de=dentro({...q,...para},1.5),Z=arrastaEdicaoLivre(k,idx,null,w.si,{x:w.x,y:w.y},de);c.denovo=!!Z.ok;c.chegou=Math.min(...alcas().map(z=>h(z,de)));c.naReta=alcas().filter(z=>h(z,de)>.05&&!quinas(linhas()[G]).some(y=>Math.abs(y.v)>=1.4&&h(y,z)<.31)).length;Object.assign(c,medida());out.alinha.push(c);}
      // a lixeira numa quina aberta para dentro: a linha passa reta entre as vizinhas, mais larga
      for(const [i,q] of todas.entries()){if(q.v*s>-1.5||perto(q)||i%5)continue;aplicaEstado(estado);regen();const v=alcas().reduce((m,w)=>h(w,q)<h(m,q)?w:m),R=editaTopologiaLivre(k,idx,null,{tipo:'apaga',rot:v.si,de:{x:v.x,y:v.y}});out.tira.push({i,pista:perto(q),ok:!!R.ok,motivo:R.motivo||R.erro||null,ficou:alcas().some(w=>h(w,q)<.05),fora:Math.max(...X.slice(0,G).map((L,j)=>dv(L,linhas()[j])))});}
      return out;
    },g);
    if(process.env.MOSTRA){console.log(JSON.stringify({...r,puxa:0,mais:0,tira:0,alinha:0}));for(const f of ['puxa','mais','tira','alinha'])for(const c of r[f])console.log(f+' '+JSON.stringify(c));}
    assert.deepEqual(erros,[]);assert.ok(r.antes.ganchos>0,'o desenho tem de ter retorno');assert.ok(r.puxa.filter(c=>!c.pista).length>=7);
    assert.equal(r.semAlca,0,'quinas sem ponto para editar: '+r.semAlca);assert.equal(r.naReta,0,'alças no meio de uma reta: '+r.naReta);
    const certo=(c,onde)=>{assert.ok(c.face<=Math.max(.1,r.antes.face+.02),onde+': face '+c.face);assert.ok(c.rampa<=Math.max(.36,r.antes.rampa+.02),onde+': talude ao lado da rampa '+c.rampa);assert.equal(c.ganchos,r.antes.ganchos,onde+': retorno');};
    for(const c of r.puxa){const onde='quina '+c.i;assert.ok(c.ok,onde+': '+c.motivo);if(!c.pista)assert.ok(c.chegou<.05,onde+' não chegou ao dedo: '+c.chegou);assert.ok(c.fora<=.05,onde+': a congelada ou as de fora andaram '+c.fora);
      assert.equal(c.semAlca,0,onde+': ficou quina sem ponto para editar');if(!c.pista)assert.ok(c.novas<=1,onde+': quinas novas na linha '+c.novas);assert.ok(c.reabre<=.02,onde+': ao abrir de novo mudou '+c.reabre);certo(c,onde);}
    assert.ok(r.mais.filter(c=>!c.pista).length>=3);for(const c of r.mais){const onde='"+" no lado '+c.i;assert.ok(c.ok,onde+': '+c.motivo);assert.ok(c.onde<=.05,onde+': o vértice apareceu a '+c.onde+' m do toque');assert.ok(c.mudou<=.1,onde+': as linhas mudaram '+c.mudou);
      assert.ok(c.puxou,onde+': não se deixou puxar');certo(c,onde);if(!c.pista){assert.ok(c.chegou<.05,onde+': puxado, ficou a '+c.chegou+' m do dedo');assert.equal(c.outras,0,onde+': outros vértices andaram');}}
    assert.ok(r.alinha.length>=1);for(const c of r.alinha){const onde='quina '+c.i+' alinhada';assert.ok(c.ok,onde+': '+c.motivo);assert.ok(c.fica<.05,onde+': o ponto solto sumiu (o mais perto a '+c.fica+' m)');assert.ok(c.denovo&&c.chegou<.05,onde+': não se deixou puxar de novo '+c.chegou);assert.equal(c.naReta,0,onde+': alça no meio de uma reta');certo(c,onde);}
    for(const c of r.tira)if(c.ok){assert.equal(c.ficou,false,'a quina '+c.i+' apagada continuou lá');assert.ok(c.fora<=.05);}
  }finally{await browser.close();}
});
