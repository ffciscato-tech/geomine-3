/* Aba Cava — com uma linha congelada, arrastar move SÓ o vértice (25/12/2026). Pedido: "quando eu congelar, eu tenho que
   arrastar somente o vértice, e as linhas têm que se ajeitar em função daquele vértice que eu arrastei" (o arrasto levava
   grande parte da linha). Numa pilha sintética com rampa de bancada, com e sem retorno:
     · os outros vértices da linha arrastada ficam onde estavam, e a linha só muda entre os dois vizinhos;
     · a linha congelada e as de fora dela não andam; as de dentro se ajeitam junto do vértice;
     · um segundo arrasto do mesmo vértice parte de onde ele ficou, o desfazer devolve e salvar/abrir conserva;
     · ao descongelar, o vértice continua onde a pessoa o deixou, também quando foi criado ao lado da rampa;
     · com outra linha congelada do lado de dentro é igual (o pedaço que a rampa abre saía em degrau e travava tudo);
     · nenhuma face passa do talude do projeto.
   Motor isolado no Chromium pelo Playwright; sem Playwright o teste é pulado. Só formas sintéticas. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const MOTOR=process.env.GEOMINE_MOTOR||path.join(__dirname,'cava-pilha-v106.html');
for(const [comRetorno,duas] of [[false,false],[true,false],[false,true],[true,true]])test('Cava: linha congelada'+(duas?' dos dois lados':'')+', o arrasto move só o vértice'+(comRetorno?' (rampa com retorno)':''),{skip:playwright?false:'Playwright não está instalado',timeout:400000},async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:1100,height:800}}),erros=[];page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
    await page.setContent(fs.readFileSync(MOTOR,'utf8'),{waitUntil:'load'});await page.addScriptTag({path:path.join(__dirname,'../../../vendor/clipper.js')});await page.waitForFunction(()=>typeof arrastaEdicaoLivre==='function'&&window.__api);
    const r=await page.evaluate(([comRetorno,duas])=>{
      const k='pilha',A=window.__api,o=()=>objs[k],h=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
      o().base=[[0,0],[150,-25],[310,-10],[450,40],[540,150],[560,290],[480,400],[330,450],[170,440],[40,380],[-40,260],[-50,110]].map(q=>({x:1000+q[0],y:2000+q[1]}));o().anc=null;A.blocoAtivo=k;regen();
      const p=parametrosDe(k),P=o().base,opcoes={rampaL:p.rampaL,rampaG:p.rampaG,raioMin:p.raioMin,dir:p.dir};
      o().bermas={_rampas:{principal:false,itens:[{id:1,g:0,ponto:{x:P[8].x*.6+P[9].x*.4,y:P[8].y*.6+P[9].y*.4},opcoes,retornos:[]}],proxima:2}};regen();
      if(comRetorno)for(const l of [4,5,3,6]){const c=o().design.corredores.filter(c=>!c.gancho)[l];if(!c)continue;marcaRetornoNoLance(k,1,c,c.centro[Math.floor(c.centro.length/2)]);if(o().design.corredores.some(c=>c.gancho))break;}
      const n=o().design.aneis.length,estado0=A.estadoAtual(),linhas=()=>o().design.aneis.slice().reverse().map(q=>q.P.map(v=>({x:v.x,y:v.y,si:v.si}))),
        dv=(X,Y)=>{let m=0;for(const q of X)m=Math.max(m,distAoAnel(Y,q));for(const q of Y)m=Math.max(m,distAoAnel(X,q));return m;};
      const congela=g=>{const t=fixaAnel(k,n-1-g,false);delete t.nova;t.fixaPeloLado=true;gravaEdicaoLivre(k,true,true);regen();},
        alcas=g=>alcasDoAnel(k,n-1-g,true).filter(q=>q.si!=null&&q.si<900),
        puxa=(g,q,d)=>{const L=o().design.aneis[n-1-g].P,i=L.findIndex(v=>h(v,q)<1e-6),a=L[(i+L.length-1)%L.length],b=L[(i+1)%L.length],l=h(a,b)||1,s=areaAssinada(L)>0?1:-1,
          para={x:q.x-(b.y-a.y)/l*s*d,y:q.y+(b.x-a.x)/l*s*d};return {para,r:arrastaEdicaoLivre(k,n-1-g,null,q.si,{x:q.x,y:q.y},para)};},
        naPista=q=>o().design.corredores.some(c=>[c.borda1,c.borda2].some(L=>L?.length>1&&distAoTracado(L,q)<p.rampaL)),graus=()=>{const f=faltaNasFaces(o().design,p);return typeof f==='number'?f:f?.falta||0;};
      const out={ganchos:o().design.corredores.filter(c=>c.gancho).length,n,casos:[]};
      aplicaEstado(estado0);regen();congela(3);if(duas)congela(7);const congelado=A.estadoAtual(),nAl=alcas(4).length;
      for(let i=0;i<nAl;i+=comRetorno?3:2)for(const d of [2,-1.5]){
        aplicaEstado(congelado);regen();const X=linhas(),H=alcas(4),q=H[i],naBorda=new Set(H.filter(naPista)),{para,r}=puxa(4,q,d),Y=linhas(),N=alcas(4),c={i,si:q.si,d,ok:!!r.ok,motivo:r.motivo||null,pista:naBorda.has(q)};
        c.chegou=Math.min(...Y[4].map(v=>h(v,para)));
        c.outros=H.filter(w=>w!==q&&!naBorda.has(w)).map(w=>({si:w.si,m:Math.min(...Y[4].map(v=>h(v,w)))})).filter(w=>w.m>.05);
        c.fora=Math.max(...[0,1,2,3].map(g=>dv(X[g],Y[g])));c.dentro=dv(X[5],Y[5]);
        const antes=H[(i+H.length-1)%H.length],depois=H[(i+1)%H.length],raio=Math.max(h(antes,q),h(depois,q))+1;
        c.longe=Math.max(0,...Y[4].filter(v=>h(v,q)>raio).map(v=>distAoAnel(X[4],v)),...X[4].filter(v=>h(v,q)>raio).map(v=>distAoAnel(Y[4],v)));
        c.face=graus();
        if(d>0&&!c.pista&&out.casos.filter(c=>c.reabre!=null).length<3){
          // salvar e abrir; segundo arrasto do mesmo vértice; descongelar
          const e1=A.estadoAtual();aplicaEstado(e1);regen();c.reabre=Math.max(...linhas().map((L,g)=>dv(L,Y[g])));
          const q2=alcas(4).find(v=>h(v,para)<.05);if(q2){const s=puxa(4,q2,1),Z=linhas();c.segundo=Math.min(...Z[4].map(v=>h(v,s.para)));c.outros2=H.filter(w=>w!==q&&!naBorda.has(w)).filter(w=>Math.min(...Z[4].map(v=>h(v,w)))>.05).length;}
          aplicaEstado(e1);regen();descongelaLinhas(null);c.solta=distAoAnel(linhas()[4],para);c.nota=document.getElementById('cv_nota').textContent;c.faceSolta=graus();
        }
        out.casos.push(c);
      }
      return out;
    },[comRetorno,duas]);
    if(process.env.MOSTRA)for(const c of r.casos)console.log(JSON.stringify(c));
    assert.deepEqual(erros,[]);assert.equal(r.ganchos>0,comRetorno,'retornos no desenho: '+r.ganchos);
    assert.ok(r.casos.filter(c=>!c.pista).length>=6&&r.casos.some(c=>c.reabre!=null));
    for(const c of r.casos){
      const onde='vértice '+c.si+' ('+c.i+') '+c.d+' m';assert.ok(c.ok,onde+': '+c.motivo);
      // (o canto do patamar é medido da rampa: chega perto do dedo, sozinho)
      assert.ok(c.chegou<(c.pista?.6:.05),onde+' não chegou ao dedo: '+c.chegou);
      // (o canto do pé ao lado da rampa é medido dela, e ela se ajeita: até 15 cm)
      assert.deepEqual(c.outros.filter(w=>w.m>.15),[],onde+': outros vértices andaram');assert.ok(c.longe<=.05,onde+': a linha mudou longe do vértice: '+c.longe);
      assert.ok(c.fora<=.02,onde+': a congelada ou as de fora andaram '+c.fora);assert.ok(c.dentro>.3,onde+': a linha de dentro não se ajeitou');assert.ok(c.face<=.1,onde+': face fora do talude '+c.face);
      if(c.reabre!=null){assert.ok(c.reabre<=.02,onde+': ao abrir de novo mudou '+c.reabre);assert.ok(c.segundo<.05&&c.outros2===0,onde+': segundo arrasto '+c.segundo+' / '+c.outros2);
        assert.ok(c.solta<=.15,onde+': ao descongelar saiu '+c.solta);assert.match(c.nota,/descongelada/i);assert.ok(c.faceSolta<=.1,onde+': face depois de descongelar '+c.faceSolta);}
    }
  }finally{await browser.close();}
});
/* Um vértice já puxado e depois outro, com uma linha congelada de cada lado e a rampa começando no limite. O começo da pista
   nas linhas do trecho voltava a sair em degrau quando o lado do vértice deixava de ser paralelo ao de fora: encostava na
   linha congelada, prendia quase todos os vértices ("uma linha passaria por cima da linha vizinha") ou empurrava a congelada. Vale também para a
   linha gravada antes de 25/12/2026, sem a da rampa (_sementes.rampas). */
for(const antiga of [false,true])test('Cava: linhas congeladas dos dois lados, puxar um segundo vértice'+(antiga?' (linha gravada antes)':''),{skip:playwright?false:'Playwright não está instalado',timeout:400000},async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:1100,height:800}});page.on('dialog',d=>d.accept().catch(()=>{}));
    await page.setContent(fs.readFileSync(MOTOR,'utf8'),{waitUntil:'load'});await page.addScriptTag({path:path.join(__dirname,'../../../vendor/clipper.js')});await page.waitForFunction(()=>typeof arrastaEdicaoLivre==='function'&&window.__api);
    const casos=await page.evaluate(antiga=>{
      const k='pilha',A=window.__api,o=()=>objs[k],h=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),out=[];
      o().base=[[0,0],[150,-25],[310,-10],[450,40],[540,150],[560,290],[480,400],[330,450],[170,440],[40,380],[-40,260],[-50,110]].map(q=>({x:1000+q[0],y:2000+q[1]}));o().anc=null;A.blocoAtivo=k;regen();
      const p=parametrosDe(k),P=o().base,opcoes={rampaL:p.rampaL,rampaG:p.rampaG,raioMin:p.raioMin,dir:p.dir};
      o().bermas={_rampas:{principal:false,itens:[{id:1,g:0,ponto:{x:P[5].x*.2+P[6].x*.8,y:P[5].y*.2+P[6].y*.8},opcoes,retornos:[]}],proxima:2}};regen();
      const n=o().design.aneis.length,anel=g=>o().design.aneis[n-1-g].P,alcas=()=>alcasDoAnel(k,n-5,true).filter(q=>q.si!=null&&q.si<900),
        // (ao lado da rampa o número do vértice pode estar no meio da reta: puxa-se a quina dele, que é a que tem alça)
        quina=si=>{const v=anel(4).find(q=>q.si===si),T=alcasDoAnel(k,n-5,true);return T.find(q=>q.si===si)||T.reduce((a,b)=>h(a,v)<h(b,v)?a:b);},
        copia=()=>o().design.aneis.map(a=>a.P.map(q=>({x:q.x,y:q.y}))).reverse(),semRampa=()=>o().design.aneis.map(a=>linhaSemRampa(a).map(q=>({x:q.x,y:q.y}))).reverse(),
        dv=(X,Y)=>Math.max(...X.map(q=>distAoAnel(Y,q)),...Y.map(q=>distAoAnel(X,q)));
      for(const g of [3,7]){const t=fixaAnel(k,n-1-g,false);delete t.nova;t.fixaPeloLado=true;gravaEdicaoLivre(k,true,true);regen();}
      const puxa=(q,d)=>{const L=anel(4),i=L.findIndex(v=>h(v,q)<1e-6),a=L[(i+L.length-1)%L.length],b=L[(i+1)%L.length],l=h(a,b)||1,para={x:q.x-(b.y-a.y)/l*d,y:q.y+(b.x-a.x)/l*d};return {para,r:arrastaEdicaoLivre(k,n-5,null,q.si,{x:q.x,y:q.y},para)};};
      puxa(quina(5),1);
      if(antiga){delete o().bermas._sementes?.rampas;delete o().bermas._edicaoLivre;regen();}
      const st=A.estadoAtual();
      for(const si of [4,5,8]){aplicaEstado(st);regen();const X=copia(),X0=semRampa(),H=alcas(),q=quina(si),{para,r}=puxa(q,1.5),Y=copia(),Y0=semRampa();
        out.push({si,ok:!!r.ok,motivo:r.motivo||null,chegou:Math.min(...Y[4].map(v=>h(v,para))),
          // (puxado o vértice encostado na rampa, a 8, ela anda com ele: na congelada de dentro só a passagem da pista acompanha)
          paradas:Math.max(...[0,1,2,3].map(g=>dv(X[g],Y[g])),si===8?dv(X0[7],Y0[7]):dv(X[7],Y[7])),
          outros:H.filter(w=>w!==q&&h(w,q)>1).map(w=>({si:w.si,m:Math.min(...Y[4].map(v=>h(v,w)))})).filter(w=>w.m>.15),face:faltaNasFaces(o().design,p)?.falta||0});}
      return out;
    },antiga);
    if(process.env.MOSTRA)for(const c of casos)console.log(JSON.stringify(c));
    for(const c of casos){const onde='vértice '+c.si;assert.ok(c.ok&&c.chegou<.05,onde+' não chegou ao dedo: '+c.chegou+' '+c.motivo);
      assert.ok(c.paradas<=.02,onde+': linha congelada ou de fora andou '+c.paradas);assert.deepEqual(c.outros,[],onde+': outros vértices andaram');assert.ok(c.face<=.1,onde+': face fora do talude '+c.face);}
  }finally{await browser.close();}
});
