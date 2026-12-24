/* Aba Cava — nenhum talude acima do ângulo do projeto ao lado da boca da rampa (24/12/2026, "pode corrigir o talude da R3,
   não pode passar de 33°"). Uma rampa que começa junto de um canto chanfrado: a reta atrás da saída cortava o canto da linha
   de partida e a linha seguinte ficava com o canto inteiro — a face entre as duas saía com 46°, 61° ou quase a prumo onde são
   33°, 45° ou 60°. Em pilhas e cavas sintéticas:
     · nenhuma face fica acima do ângulo; largura e inclinação da rampa continuam as pedidas, nenhum lance se perde;
     · recalcular e reabrir devolvem o mesmo desenho;
     · com uma linha congelada, arrastar as de dentro não a move nem 1 mm, e o talude continua na medida;
     · o desenho gravado por uma versão antiga, com o talude apertado, é corrigido ao abrir, sem mexer na linha congelada;
     · o desenho gravado que já está na medida abre exatamente como foi gravado.
   Motor isolado no Chromium pelo Playwright; sem Playwright o teste é pulado. Só formas sintéticas. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const CASOS=[
  {tipo:'pilha',face:33,berma:6,larg:10,raio:5,dir:1,lado:1,t:0.55,P:[[1332.8,2173.6],[945.8,2301.3],[935.8,2303.8],[674.0,2198.1],[650.7,1776.8],[976.6,1705.6],[1322.9,1878.1],[1318.7,1898.3]]},
  {tipo:'pilha',face:45,berma:5,larg:10,raio:5,dir:-1,lado:5,t:0.45,P:[[1274.2,2183.3],[1269.6,2194.4],[955.4,2313.5],[948.4,2292.3],[602.4,2063.6],[949.8,1747.5],[966.2,1748.6],[1344.4,1894.0],[1343.4,1909.2]]},
  {tipo:'cava',face:60,berma:6,larg:10,raio:5,dir:-1,lado:2,t:0.55,P:[[1459.4,2158.4],[1448.8,2173.0],[954.4,2294.6],[942.5,2288.6],[611.4,2005.5],[803.5,1743.4],[824.9,1731.3],[1339.3,1858.7],[1349.8,1868.7]]},
  {tipo:'pilha',face:45,berma:5,larg:10,raio:12,dir:1,lado:0,t:0.45,P:[[1288.2,2114.0],[1280.4,2130.1],[966.2,2248.9],[770.3,2066.6],[770.8,2046.4],[695.4,1871.5],[709.8,1873.5],[935.1,1756.1],[952.7,1751.4],[1270.6,1902.1]]},
  {tipo:'pilha',face:60,berma:6,larg:10,raio:12,dir:-1,lado:9,t:0.45,P:[[1510.9,2145.1],[1491.1,2141.2],[1061.1,2390.1],[1046.8,2390.8],[731.4,2185.8],[727.7,2173.8],[513.3,1998.6],[706.9,1688.5],[730.3,1695.3],[1062.3,1607.1],[1065.6,1621.2],[1406.8,1816.0],[1402.1,1830.8]]},
  {tipo:'pilha',face:45,berma:5,larg:10,raio:5,dir:-1,lado:4,t:0.865,P:[[1243.7,2085.2],[1232.5,2103.5],[1227.4,2175.4],[969.1,2243.2],[950.4,2248.0],[801.1,2190.7],[667.2,2094.3],[671.7,1928.0],[795.7,1785.4],[1027.7,1742.3],[1038.8,1740.2],[1171.3,1819.2],[1180.3,1825.1],[1248.8,1971.8],[1238.4,1989.1]]},
  {tipo:'cava',face:60,berma:7,larg:10,raio:12,dir:-1,lado:5,t:0.55,P:[[1382.5,2115.0],[1025.8,2263.0],[1016.1,2254.8],[788.6,2137.4],[785.8,2125.2],[647.7,1847.8],[658.0,1852.5],[929.2,1740.8],[1262.8,1935.3]]}];
test('Cava: rampa que começa junto de um canto — nenhum talude acima do ângulo do projeto',{skip:playwright?false:'Playwright não está instalado',timeout:240000},async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:1100,height:800}}),erros=[];page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
    await page.setContent(fs.readFileSync(process.env.GEOMINE_CAVA||path.join(__dirname,'cava-pilha-v106.html'),'utf8'),{waitUntil:'load'});
    await page.addScriptTag({path:path.join(__dirname,'../../../vendor/clipper.js')});
    await page.waitForFunction(()=>typeof arrastaEdicaoLivre==='function'&&window.__api);
    for(const [n,C] of CASOS.entries()){
      const r=await page.evaluate(C=>{
        const k=C.tipo,campo=(id,v)=>{const e=document.getElementById(id);if(e.type==='checkbox')e.checked=v;else e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));};
        const P=C.P.map(v=>({x:v[0],y:v[1]})),a=P[C.lado],b=P[(C.lado+1)%P.length];
        for(const o of ['pilha','cava'])if(o!==k)Object.assign(objs[o],{base:null,design:null});
        Object.assign(objs[k],{base:P,anc:null,bermas:{},retornos:[],design:null});blocoAtivo=k;
        campo(k+'_nb',4);campo(k+'_berma',C.berma);campo(k+'_face',C.face);campo(k+'_rampa_larg',C.larg);campo(k+'_rampa_raio',C.raio);campo(k+'_rampa_on',true);
        objs[k].bermas={_rampas:{principal:false,itens:[{id:2,g:0,ponto:{x:a.x+(b.x-a.x)*C.t,y:a.y+(b.y-a.y)*C.t},opcoes:{rampaL:C.larg,rampaG:10,raioMin:C.raio,dir:C.dir}}],proxima:3}};regen();
        const d=()=>objs[k].design,p=parametrosDe(k),face=()=>+(faltaNasFaces(d(),p)?.falta||0).toFixed(3),linhas=()=>d().aneis.map(L=>L.P.map(q=>({x:q.x,y:q.y})));
        const difere=X=>d().aneis.length===X.length?+Math.max(...d().aneis.map((L,i)=>desvioEntreLinhas(L.P,X[i]))).toFixed(3):99;
        const rampa=()=>{let largura=0,greide=0;for(const c of medidaDosLances(d()))if(c){largura=Math.max(largura,p.rampaL-c.lo);greide=Math.max(greide,Math.abs(c.greide-p.rampaG));}return {largura:+largura.toFixed(3),greide:+greide.toFixed(3)};};
        const o={face:face(),...rampa(),lances:d().corredores.filter(c=>!c.gancho).length,valido:linhasDeBancadaValidas(d()),arrastos:[]};
        const X0=linhas();regen();o.recalcula=difere(X0);
        // congela a primeira crista e puxa vértices das linhas de dentro
        const n=d().aneis.length,fixa=n-1-1,t=fixaAnel(k,fixa,false);delete t.nova;t.fixaPeloLado=true;gravaEdicaoLivre(k,true,true);regen();
        o.congelou=difere(X0);const E=JSON.stringify(__api.estadoAtual()),N=linhas()[fixa];
        aplicaEstado(JSON.parse(E));regen();o.reabre=difere(X0);
        for(const [g,h,D] of [[3,1,3],[4,3,-3],[5,4,3]]){
          aplicaEstado(JSON.parse(E));regen();const idx=n-1-g,H=alcasDoAnel(k,idx,true).filter(q=>q.si!=null),q=H[h%H.length],L=d().aneis[idx].P,
            cx=L.reduce((s,v)=>s+v.x,0)/L.length,cy=L.reduce((s,v)=>s+v.y,0)/L.length,l=Math.hypot(q.x-cx,q.y-cy);
          const R=arrastaEdicaoLivre(k,idx,null,q.si,{x:q.x,y:q.y},{x:q.x+(q.x-cx)/l*D,y:q.y+(q.y-cy)/l*D},null,null);
          const c={onde:[g,h,D].join(' '),ok:!!R.ok,motivo:R.motivo||null,parada:+desvioEntreLinhas(d().aneis[fixa].P,N).toFixed(4),face:face()};
          if(R.ok){const Y=linhas();regen();c.recalcula=difere(Y);}
          o.arrastos.push(c);
        }
        // um desenho gravado por versão antiga: um canto da 4ª linha 4 m para fora, com a congelada no lugar
        aplicaEstado(JSON.parse(E));const v=objs[k].bermas._edicaoLivre.design,A=v.aneis[n-1-3],O=v.aneis[n-1-2],q=A.P.reduce((m,x)=>Math.hypot(x.x-C.P[C.lado][0],x.y-C.P[C.lado][1])<Math.hypot(m.x-C.P[C.lado][0],m.y-C.P[C.lado][1])?x:m);
        let m=1e9,w=null;for(let i=0;i<O.P.length;i++){const a=O.P[i],b=O.P[(i+1)%O.P.length],x=b.x-a.x,y=b.y-a.y,l=x*x+y*y,s=l?Math.max(0,Math.min(1,((q.x-a.x)*x+(q.y-a.y)*y)/l)):0,e=Math.hypot(a.x+s*x-q.x,a.y+s*y-q.y);if(e<m){m=e;w={x:a.x+s*x,y:a.y+s*y};}}
        const s=Math.min(4,m*.5)/m,ex=q.x,ey=q.y;for(const x of A.P)if(Math.hypot(x.x-ex,x.y-ey)<1e-6){x.x+=(w.x-ex)*s;x.y+=(w.y-ey)*s;}
        o.antigaAntes=+(faltaNasFaces(v,p)?.falta||0).toFixed(3);regen();o.antiga=face();o.antigaParada=+desvioEntreLinhas(d().aneis[fixa].P,N).toFixed(4);
        const Z=linhas();regen();o.antigaRecalcula=difere(Z);
        // a correção fica gravada: descongelar depois não refaz o desenho de outro jeito
        descongelaLinhas();o.antigaSolta=difere(Z);
        return o;
      },C);
      const onde='caso '+(n+1)+' ('+C.tipo+', '+C.face+'°)';
      if(process.env.VER)console.log(onde,JSON.stringify(r));
      assert.deepEqual(erros,[],onde);
      assert.ok(r.valido&&r.lances===4,onde+': linhas ou lances perdidos ('+r.lances+')');
      assert.ok(r.face<=.05,onde+': a face passa do ângulo, faltam '+r.face+' m');
      assert.ok(r.largura<=.1&&r.greide<=.1,onde+': rampa fora da largura ou da inclinação ('+r.largura+' m, '+r.greide+' %)');
      assert.ok(r.recalcula<=.001&&r.congelou<=.001&&r.reabre<=.001,onde+': recalcular/congelar/reabrir mudou '+[r.recalcula,r.congelou,r.reabre].join('/')+' m');
      for(const c of r.arrastos){assert.equal(c.parada,0,onde+', arrasto '+c.onde+': a linha congelada andou '+c.parada+' m');
        assert.ok(c.face<=.35,onde+', arrasto '+c.onde+': talude acima do ângulo, faltam '+c.face+' m');if(c.ok)assert.ok(c.recalcula<=.01,onde+', arrasto '+c.onde+': recalcular mudou '+c.recalcula+' m');}
      assert.ok(r.arrastos.some(c=>c.ok),onde+': nenhum vértice de dentro andou');
      assert.ok(r.antigaAntes>1&&r.antiga<=.05,onde+': desenho antigo com '+r.antigaAntes+' m de falta abriu com '+r.antiga);
      assert.equal(r.antigaParada,0,onde+': corrigir o desenho antigo moveu a linha congelada');assert.ok(r.antigaRecalcula<=.001,onde+': o corrigido muda ao recalcular');
      assert.ok(r.antigaSolta<=.001,onde+': descongelar mudou o desenho corrigido em '+r.antigaSolta+' m');
    }
  }finally{await browser.close();}
});
// um chanfro na linha de fora e, nas de dentro, o canto inteiro (também com vários vértices empilhados no mesmo ponto, os pares
// que não couberam no canto), em várias posições: o recorte devolvia um furo encostado no canto e a linha não recuava
test('Cava: o canto com vértices empilhados também recua até o ângulo do projeto',{skip:playwright?false:'Playwright não está instalado',timeout:120000},async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const page=await browser.newPage();page.on('dialog',d=>d.accept().catch(()=>{}));
    await page.setContent(fs.readFileSync(process.env.GEOMINE_CAVA||path.join(__dirname,'cava-pilha-v106.html'),'utf8'),{waitUntil:'load'});
    await page.addScriptTag({path:path.join(__dirname,'../../../vendor/clipper.js')});
    await page.waitForFunction(()=>typeof recuaPeloContorno==='function'&&window.__api);
    for(const pilha of [1,2,6])for(const giro of [0,17,107,200]){
      const r=await page.evaluate(([pilha,giro])=>{const G=giro*Math.PI/180;
        const w=10/Math.tan(33*Math.PI/180),b=5,quadro=(m,canto)=>{let si=0;const v=(x,y)=>({x:782000+x*Math.cos(G)-y*Math.sin(G),y:7570000+x*Math.sin(G)+y*Math.cos(G),si:si++});
          return [v(m,m),v(300-m,m),v(300-m,300-m),...(canto?[v(m+canto,300-m),v(m,300-m-canto)]:Array.from({length:pilha},()=>v(m,300-m)))];};
        const linhas=[[0,'pe',quadro(0,40)],[10,'crista',quadro(w,0)],[10,'pe',quadro(w+b,0)],[20,'crista',quadro(2*w+b,0)]];
        const d={aneis:linhas.map(([z,tp,P])=>({z,tp,P})).reverse(),corredores:[],avisos:[]},p={face:33,berma:b,banco:10,H:20,rampaL:10,rampaG:10};
        const antes=faltaNasFaces(d,p)?.falta||0,mexeu=recuaPeloContorno(d,p,new Set([0])),A=d.aneis.slice().reverse();
        return {antes,mexeu,face:faltaNasFaces(d,p)?.falta||0,validas:linhasDeBancadaValidas(d),berma:Math.min(...A[2].P.map(q=>distAoAnel(A[1].P,q))),vertices:A.map(a=>a.P.length),numeros:A.map(a=>new Set(a.P.map(q=>q.si).filter(x=>x!=null)).size)};
      },[pilha,giro]),onde=pilha+' vértices no canto, giro '+giro+'°: '+JSON.stringify(r);
      if(process.env.VER)console.log(onde);
      assert.ok(r.antes>3&&r.mexeu,onde);assert.ok(r.validas,'nenhuma linha cruza a outra — '+onde);
      assert.ok(r.face<=.05,'a face fica no ângulo do projeto — '+onde);assert.ok(r.berma>=4.95,'a berma do pé conserva a largura — '+onde);
      assert.ok(r.numeros.slice(1).every(n=>n===3+pilha),'nenhum vértice perde o par — '+onde);
    }
  }finally{await browser.close();}
});
