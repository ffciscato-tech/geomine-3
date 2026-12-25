/* Aba Cava — o segundo arrasto do mesmo vértice nunca leva o vértice para trás (25/12/2026).
   Um vértice puxado de novo é refeito a partir da forma de antes do primeiro arrasto, para poder voltar exatamente ao que
   era. Num desenho com a rampa apertada esse caminho parava a 1,6 m da origem, e o vértice, que estava a 45 m dela, saltava
   para trás em vez de seguir o dedo. Aqui o caminho da origem é parado cedo de propósito. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const pula={skip:playwright?false:'Playwright não está instalado',timeout:120000},motor=process.env.GEOMINE_CAVA||path.join(__dirname,'cava-pilha-v106.html');
test('Cava: o segundo arrasto do mesmo vértice segue o dedo, não volta para perto da origem',pula,async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:1100,height:800}}),erros=[];
    page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
    await page.setContent(fs.readFileSync(motor,'utf8'),{waitUntil:'load'});await page.addScriptTag({path:path.join(__dirname,'../../../vendor/clipper.js')});
    await page.waitForFunction(()=>typeof arrastaEdicaoLivre==='function'&&window.__api);
    const r=await page.evaluate(()=>{
      const k='pilha',campo=(id,v)=>{const e=document.getElementById(id);if(e.type==='checkbox')e.checked=v;else e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));};
      Object.assign(objs[k],{base:[[0,120],[20,420],[180,620],[430,660],[620,520],[650,260],[480,40],[190,0]].map(v=>({x:1000+v[0],y:2000+v[1]})),anc:null,bermas:{},retornos:[],design:null});
      delete objs[k].prm;sel=null;blocoAtivo=k;campo(k+'_nb',6);campo(k+'_berma',5);campo(k+'_face',33);campo(k+'_rampa_on',true);regen();
      const i=4,o=objs[k],P=()=>({x:o.base[i].x,y:o.base[i].y}),linhas=()=>JSON.stringify(o.design.aneis.map(a=>a.P.map(q=>[+q.x.toFixed(6),+q.y.toFixed(6)])));
      const puxa=(x,y,previa=false)=>{const q=P();return arrastaEdicaoLivre(k,o.design.aneis.length-1,null,null,q,{x,y},o.base.map((w,j)=>j===i?{...w,x,y}:{...w}),null,previa);};
      const O=P(),L0=linhas(),a=puxa(O.x+24,O.y+18),real=aplicaDeslocamentoLivre;let daOrigem=0;
      const meio={ok:a.ok,longe:Math.hypot(P().x-O.x,P().y-O.y)};
      // o caminho desde a origem só chega a 1,5 m dela
      aplicaDeslocamentoLivre=(k,idx,lado,rot,de,para,base,...resto)=>{
        if(Math.hypot(de.x-O.x,de.y-O.y)>1e-6 || Math.hypot(para.x-O.x,para.y-O.y)<1e-6)return real(k,idx,lado,rot,de,para,base,...resto);
        daOrigem++;const l=Math.hypot(para.x-O.x,para.y-O.y),p={x:O.x+(para.x-O.x)/l*1.5,y:O.y+(para.y-O.y)/l*1.5};
        return {...real(k,idx,lado,rot,de,p,base.map((q,j)=>j===i?{...q,...p}:q),...resto),completo:false,destino:p,andou:1.5};};
      const X=linhas(),pr=puxa(O.x+28,O.y+21,true),previa={ok:pr.ok,parado:linhas()===X,destino:pr.planos?.get(k)?.base[i]};
      const b=puxa(O.x+28,O.y+21),fim={ok:b.ok,x:P().x-O.x,y:P().y-O.y};
      aplicaDeslocamentoLivre=real;
      // sem aquele limite, voltar o vértice à posição de antes do último arrasto devolve as linhas dela
      const v=puxa(O.x+24,O.y+18);return {meio,daOrigem,previa:{...previa,destino:previa.destino&&[previa.destino.x-O.x,previa.destino.y-O.y]},fim,volta:{ok:v.ok,igual:linhas()===X},mudou:L0!==X};
    });
    if(process.env.MOSTRA)console.log(JSON.stringify(r));
    assert.deepEqual(erros,[]);assert.ok(r.meio.ok&&Math.abs(r.meio.longe-30)<.01&&r.mudou,'primeiro arrasto '+JSON.stringify(r.meio));
    assert.ok(r.daOrigem>=1,'o caminho da origem foi tentado');
    assert.ok(r.previa.ok&&r.previa.parado,'a prévia não mexe no desenho '+JSON.stringify(r.previa));
    assert.ok(Math.hypot(r.previa.destino[0]-28,r.previa.destino[1]-21)<.01,'a prévia segue o dedo '+r.previa.destino);
    assert.ok(r.fim.ok&&Math.hypot(r.fim.x-28,r.fim.y-21)<.01,'o vértice fica no ponto pedido '+JSON.stringify(r.fim));
    assert.ok(r.volta.ok&&r.volta.igual,'voltar ao ponto de antes devolve as mesmas linhas '+JSON.stringify(r.volta));
  }finally{await browser.close();}
});
