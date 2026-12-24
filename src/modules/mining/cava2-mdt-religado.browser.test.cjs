/* Aba Cava — a barra da cota e a interseção de um desenho cujo MDT saiu do projeto (24/12/2026, IMG_1184:
   "não vi mais a barra onde podia alterar o z da cava ou dce e a interseção ir se ajustando automaticamente").
   O desenho guardava o número de um MDT que foi importado de novo: a barra sumia, a interseção parava e escolher o
   mesmo MDT de trabalho não religava. Navegador (Chromium pelo Playwright) sobre dist/GeoMine.html — monte antes com
   `python3 -I -X utf8 tools/build.py`. Sem Playwright ou sem dist/ o teste é pulado. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const DIST=path.resolve(__dirname,'../../../dist/GeoMine.html');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const pular=!playwright?'Playwright não está instalado':!fs.existsSync(DIST)?'dist/GeoMine.html não foi montado (tools/build.py)':false;

test('Cava: o desenho sem o MDT dele volta a ter barra e interseção, com a mesma cota, e a interseção acompanha a barra',{skip:pular,timeout:300000},async t=>{
  const servidor=http.createServer((req,res)=>{res.setHeader('content-type','text/html; charset=utf-8');fs.createReadStream(DIST).pipe(res);});
  await new Promise(ok=>servidor.listen(0,'127.0.0.1',ok));
  const browser=await playwright.chromium.launch();
  try{
    const contexto=await browser.newContext({viewport:{width:1376,height:946},hasTouch:true,deviceScaleFactor:1,locale:'pt-BR'}),page=await contexto.newPage(),erros=[];
    page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
    await page.goto('http://127.0.0.1:'+servidor.address().port+'/');
    await page.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted,null,{timeout:120000});
    await page.evaluate(()=>{
      GeoMineSessionAutosave.cancelRestore?.('teste');S.workCRS='EPSG:31983';
      // terreno em rampa de 215 a 425 m; o segundo MDT fica longe do desenho
      const nc=160,nr=160,cs=10,z=new Float32Array(nc*nr);for(let r=0;r<nr;r++)for(let k=0;k<nc;k++)z[r*nc+k]=215+147*k/nc+63*(1-r/nr);
      S.rasters.push({id:901,name:'MDT atual',crs:S.workCRS,visible:true,style:{opacity:1},d:{nc,nr,cs,xll:600000,yll:7400000,nd:-9999,z}},
        {id:902,name:'MDT de outro lugar',crs:S.workCRS,visible:true,style:{opacity:1},d:{nc,nr,cs,xll:700000,yll:7400000,nd:-9999,z:z.slice()}});
      switchView('cava2');
    });
    await page.waitForFunction(()=>window.CCMGISCava2?.state?.ready&&CCMGISCava2.frame()?.contentWindow?.__api,null,{timeout:60000});
    await page.waitForTimeout(400);
    const escolhe=id=>page.evaluate(id=>{const e=CCMGISCava2.frame().contentDocument.getElementById('ccmgis_mdt');e.value=id;e.dispatchEvent(new Event('change',{bubbles:true}));},String(id));
    await escolhe(901);
    await page.evaluate(async()=>{
      const C=CCMGISCava2,A=()=>C.frame().contentWindow.__api,w=ms=>new Promise(r=>setTimeout(r,ms)),q=(x,y,l)=>[{x,y},{x:x+l,y},{x:x+l,y:y+l},{x,y:y+l}];
      A().objs.cava.base=q(600300,7400300,600);A().blocoAtivo='cava';A().regen();await w(300);
      C.newDesign('pilha');await w(200);A().objs.pilha.base=q(600500,7400500,700);A().objs.pilha.anc=null;A().blocoAtivo='pilha';A().regen();await w(600);
    });
    const le=()=>page.evaluate(()=>{
      const C=CCMGISCava2,D=C.frame().contentDocument,d=C.state.desenhos.find(x=>x.id===C.state.desenhoId),box=D.getElementById('ccmgisCotaCommand');
      const inter=(S.layers||[]).flatMap(L=>L.features||[]).filter(f=>f.props?.DESIGN_ID===d.id&&f.props?.ELEMENTO==='Interseção');
      return {mdt:d.mdtId,cota:d.baseZ,barra:box.offsetWidth>0,apagada:box.classList.contains('sem-mdt'),valor:D.getElementById('ccmgis_cota_valor').textContent,
        travada:D.getElementById('ccmgis_cota_trabalho').disabled,inter:inter.length};
    });
    const reabre=async muda=>{
      const st=await page.evaluate(()=>JSON.parse(JSON.stringify(CCMGISCava2.snapshot())));
      st.activeId=st.designs.find(d=>d.tipo==='pilha').id;muda(st,st.designs.find(d=>d.tipo==='pilha'));
      await page.evaluate(s=>{CCMGISCava2.restoreProjectState(s);},st);await page.waitForTimeout(1200);
    };

    await t.test('o MDT do desenho não existe mais: ele passa para o de trabalho e a cota não muda',async()=>{
      await reabre((s,d)=>{d.mdtId=777;d.baseZ=287.4;});
      const v=await le();assert.equal(v.mdt,901);assert.equal(v.cota,287.4,'a cota dada pela pessoa fica');
      assert.equal(v.barra,true);assert.equal(v.apagada,false);assert.equal(v.valor,'287,4');assert.equal(v.travada,false);assert.ok(v.inter>0,'a interseção voltou');
    });
    await t.test('sem MDT de trabalho anotado, vale o que cobre o desenho — e não o de outro lugar',async()=>{
      await reabre((s,d)=>{for(const x of s.designs)x.mdtId=777;s.mdtTrabalhoId=777;d.baseZ=250;});
      const v=await le();assert.equal(v.mdt,901);assert.equal(v.cota,250);assert.ok(v.inter>0);
    });
    await t.test('a cota fora do MDT não é trocada em silêncio; o desenho que nunca teve cota ganha uma',async()=>{
      await reabre((s,d)=>{d.baseZ=180;});assert.equal((await le()).cota,180);
      await reabre((s,d)=>{d.baseZ=0;});assert.equal((await le()).cota,220,'começa na cota mais baixa do terreno');
    });
    await t.test('com a barra em movimento a interseção já é a da cota nova',async()=>{
      await reabre((s,d)=>{d.baseZ=280;});
      const difere=await page.evaluate(async()=>{
        const D=CCMGISCava2.frame().contentDocument,cv=D.getElementById('cv'),r=D.getElementById('ccmgis_cota_trabalho'),w=ms=>new Promise(o=>setTimeout(o,ms));
        const escuros=()=>{const I=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data,B=new Uint8Array(I.length/4);for(let i=0;i<B.length;i++)B[i]=I[i*4]+I[i*4+1]+I[i*4+2]<150?1:0;return B;};
        // perto: quantos pontos escuros de um quadro não têm nenhum a até 3 pixels no outro
        const W=cv.width,longe=(A,B)=>{let n=0,f=0;for(let i=0;i<A.length;i++)if(A[i]){n++;let ok=0;for(let y=-3;y<=3&&!ok;y++)for(let x=-3;x<=3;x++)if(B[i+y*W+x]){ok=1;break;}if(!ok)f++;}return f;};
        await w(300);const antes=escuros();
        for(const v of [285,292,300,310]){r.value=String(v);r.dispatchEvent(new Event('input',{bubbles:true}));}
        const durante=escuros();await w(900);const depois=escuros();
        return {andou:longe(depois,antes),falta:longe(depois,durante)};
      });
      assert.ok(difere.andou>300,'a interseção muda de lugar com a cota ('+difere.andou+')');
      assert.ok(difere.falta<difere.andou*.15,'durante o arrasto falta o contato novo: '+JSON.stringify(difere));
    });
    await t.test('sem MDT a barra continua ali, diz o que falta e abre a escolha; escolher religa todos',async()=>{
      await escolhe('');await page.waitForTimeout(300);
      const v=await le();assert.equal(v.barra,true);assert.equal(v.apagada,true);assert.equal(v.valor,'Escolher MDT');assert.equal(v.travada,true);
      const F=page.frameLocator('#cava2Frame'),b=await F.locator('#ccmgisCotaCommand').boundingBox();
      await page.mouse.click(b.x+b.width/2,b.y+b.height/2);assert.equal(await F.locator('#ccmgisMdtPicker').count(),1);
      await F.locator('#ccmgisMdtPicker [data-mdt-id="901"]').click();await page.waitForTimeout(500);
      const u=await le();assert.equal(u.apagada,false);assert.equal(u.mdt,901);assert.equal(u.cota,310);
      assert.deepEqual(await page.evaluate(()=>CCMGISCava2.snapshot().designs.map(d=>d.mdtId)),[901,901]);
    });
    assert.deepEqual(erros,[]);
  }finally{await browser.close();servidor.close();}
});
