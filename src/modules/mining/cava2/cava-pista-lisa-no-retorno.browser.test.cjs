/* Aba Cava — A PISTA NÃO FAZ ZIGUE-ZAGUE NO DEGRAU DO RETORNO (25/12/2026). A linha do retorno leva para dentro o degrau do
   começo da rampa, e um lance de cima passa por cima dele. A pista tem de passar lisa, com o talude do projeto dos dois
   lados, e a berma só abre (com aviso) quando não há outro jeito. Só formas sintéticas:
     · o bico que a crista fazia para dentro da pista depois do retorno (faltavam 2,7 m de talude) recua, com a berma inteira;
     · onde a pista cabe afastando-se da linha, a berma do retorno guarda a largura do projeto;
     · onde não cabe, a linha do retorno abre inclinada, com o aviso: a pista ia e voltava mais de 200° em cima do degrau.
     · com a rampa vinda de fora de um limite em cunha, o retorno num canto agudo deixava a crista em cima da pista (faltavam
       8,7 m de talude): o recuo do bico era medido também do lance de fora, onde só há terreno, e era descartado inteiro.
   Motor isolado no Chromium pelo Playwright; sem Playwright o teste é pulado. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const pula={skip:playwright?false:'Playwright não está instalado',timeout:240000},motor=process.env.GEOMINE_CAVA||path.join(__dirname,'cava-pilha-v106.html');
const OCTOGONO=[[0,180],[30,630],[270,930],[645,990],[930,780],[975,390],[720,60],[285,0]];
// lado: em que lado do contorno a rampa começa · viram: os lances em que ela retorna, um depois do outro
const CASOS=[{lado:0,viram:[2],berma:true},{lado:0,viram:[1],berma:true},{lado:6,viram:[1],berma:true},{lado:3,viram:[2],berma:false},{lado:0,viram:[1,4],berma:true}];
test('a pista passa lisa em cima do degrau do retorno, com o talude do projeto',pula,async t=>{
  const browser=await playwright.chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:1100,height:800}}),erros=[];
    page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
    await page.setContent(fs.readFileSync(motor,'utf8'),{waitUntil:'load'});await page.addScriptTag({path:path.join(__dirname,'../../../vendor/clipper.js')});
    await page.waitForFunction(()=>typeof marcaRetornoNoLance==='function'&&window.__api);
    for(const {lado,viram,berma} of CASOS)await t.test(`rampa no lado ${lado}, retorno no lance ${viram.join(' e ')}`,async()=>{
      const r=await page.evaluate(([F,lado,viram])=>{
        const campo=(id,v)=>{const e=document.getElementById(id);if(e.type==='checkbox')e.checked=v;else e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));};
        const k='pilha',o=objs[k];Object.assign(o,{base:F.map(v=>({x:1000+v[0],y:2000+v[1]})),anc:null,bermas:{},retornos:[],design:null});delete o.prm;blocoAtivo=k;
        campo(k+'_nb',8);campo(k+'_berma',5);campo(k+'_face',33);campo(k+'_rampa_on',true);campo(k+'_rampa_larg',10);campo(k+'_rampa_raio',5);
        const a=o.base[lado],b=o.base[(lado+1)%o.base.length];o.anc={x:a.x*.6+b.x*.4,y:a.y*.6+b.y*.4};regen();
        for(const v of viram){const c=o.design.corredores.filter(c=>!c.gancho)[v],m=c.centro[Math.floor(c.centro.length/2)];o.retornos=[...(o.retornos||[]),{x:m.x,y:m.y}];regen();}
        const d=o.design,p=parametrosDe(k);let volta=0;
        for(const c of d.corredores)if(!c.gancho)for(const P of [c.borda1,c.borda2]){
          const L=[P[0]];for(const q of P)if(Math.hypot(q.x-L.at(-1).x,q.y-L.at(-1).y)>.5)L.push(q);
          let mais=0,menos=0;for(let i=1;i<L.length-1;i++){const x=L[i].x-L[i-1].x,y=L[i].y-L[i-1].y,u=L[i+1].x-L[i].x,v=L[i+1].y-L[i].y,g=Math.atan2(x*v-y*u,x*u+y*v)*180/Math.PI;if(g>0)mais+=g;else menos-=g;}
          volta=Math.max(volta,Math.min(mais,menos));}
        return {curvas:d.corredores.filter(c=>c.gancho).length,linhas:d.aneis.length,falta:rampaForaDaMedida(d,p,'pilha').falta,faces:faltaNasFaces(d,p)?.falta||0,volta,berma:bermaForaDaMedida(d,p),aviso:(d.avisos||[]).some(s=>/^a berma do retorno fica mais larga/.test(s))};
      },[OCTOGONO,lado,viram]);
      assert.equal(r.curvas,viram.length,'o retorno foi desenhado');assert(r.linhas>=16,'as 8 bancadas continuam no desenho');
      assert(r.falta<=.35,`falta ${r.falta.toFixed(2)} m de talude ao lado da pista`);assert(r.faces<=.05,`face ${r.faces.toFixed(2)} m mais íngreme`);
      if(berma){assert(r.berma<=1,`a berma saiu da largura do projeto em ${r.berma.toFixed(1)} m`);assert.equal(r.aviso,false);}
      else{assert.equal(r.aviso,true,'a berma que abre vem com o aviso');assert(r.volta<60,`a pista vai e volta ${r.volta.toFixed(0)}°`);}
    });
    assert.deepEqual(erros,[]);
  }finally{await browser.close();}
});

const CUNHA=[[0,0],[420,60],[840,0],[700,330],[560,660],[300,700],[60,420]];
test('rampa vinda de fora de um limite em cunha: o retorno no canto agudo guarda o talude do projeto',pula,async t=>{
  const browser=await playwright.chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:1100,height:800}}),erros=[];
    page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
    await page.setContent(fs.readFileSync(motor,'utf8'),{waitUntil:'load'});await page.addScriptTag({path:path.join(__dirname,'../../../vendor/clipper.js')});
    await page.waitForFunction(()=>typeof marcaRetornoNoLance==='function'&&window.__api);
    for(const k of ['pilha','cava'])await t.test(k,async()=>{
      const r=await page.evaluate(([F,k])=>{
        const campo=(id,v)=>{const e=document.getElementById(id);if(e.type==='checkbox')e.checked=v;else e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));};
        const o=objs[k];Object.assign(o,{base:F.map(v=>({x:1000+v[0],y:2000+v[1]})),anc:null,bermas:{},retornos:[],design:null});delete o.prm;blocoAtivo=k;
        campo(k+'_nb',8);campo(k+'_berma',5);campo(k+'_face',33);campo(k+'_rampa_on',true);campo(k+'_rampa_larg',10);campo(k+'_rampa_raio',5);
        const a=o.base[3],b=o.base[4];o.anc={x:a.x*.6+b.x*.4,y:a.y*.6+b.y*.4};regen();
        // (como na tela: o toque no meio do segundo lance)
        const c=o.design.corredores.filter(c=>!c.gancho)[1],x=marcaRetornoNoLance(k,null,c,c.centro[Math.floor(c.centro.length/2)]);
        const d=o.design,p=parametrosDe(k);
        return {ok:!!x?.ok,curvas:d.corredores.filter(c=>c.gancho).length,linhas:d.aneis.length,falta:rampaForaDaMedida(d,p,k).falta,faces:faltaNasFaces(d,p)?.falta||0,berma:bermaForaDaMedida(d,p),aviso:(d.avisos||[]).some(s=>/^a berma do retorno fica mais larga/.test(s))};
      },[CUNHA,k]);
      assert(r.ok,'o retorno é aceito');assert.equal(r.curvas,1);assert(r.linhas>=16,'as 8 bancadas continuam no desenho');
      // (sobra a emenda da curva com o lance: menos de meio metro de altura)
      assert(r.falta<=.45,`falta ${r.falta.toFixed(2)} m de talude ao lado da pista`);assert(r.faces<=.05,`face ${r.faces.toFixed(2)} m mais íngreme`);
      assert(r.berma<=1||r.aviso,'a berma que abre vem com o aviso');
    });
    assert.deepEqual(erros,[]);
  }finally{await browser.close();}
});
