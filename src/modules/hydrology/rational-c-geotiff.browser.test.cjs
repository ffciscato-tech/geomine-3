/* Navegador (Chromium pelo Playwright) sobre dist/GeoMine.html — monte antes com
   `python3 -I -X utf8 tools/build.py`. Projeto de teste em EPSG:31983 (região de
   São José dos Campos) com ortofoto sintética e a fonte PMSJC · Quadro 22:
   painel com quatro etapas, "Gerar C" baixando o GeoTIFF da camada criada,
   "Baixar GeoTIFF do C" no resultado e nas propriedades, falha sem download,
   C médio pelo menu da feição e projeto salvo reaberto sem novo cálculo.
   Sem Playwright ou sem dist/ o teste é pulado. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),os=require('node:os');
const {leTiff,metadadosGdal}=require('./rational-c-geotiff.helpers.cjs');
const DIST=path.resolve(__dirname,'../../../dist/GeoMine.html');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const pular=!playwright?'Playwright não está instalado':!fs.existsSync(DIST)?'dist/GeoMine.html não foi montado (tools/build.py)':false;
const ETAPAS=['1 Produto','2 Solo e coeficientes','3 Ortofoto e terreno','4 Área e geração'];

/* Roda dentro da página: ortofoto RGB de 120 m × 90 m (0,25 m) com mata, gramado, galpão, pátio e solo exposto. */
function apoio(){
  const X0=409800,YTOP=7436090,PX=0.25,W=480,H=360;
  const cores={mata:[28,84,38],grama:[122,172,84],asfalto:[72,72,78],telhado:[196,194,188],solo:[176,112,70]};
  async function orto(){
    await ensureGeoTIFF();
    const rgb=new Uint8Array(W*H*3);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const [c,ruido]=x<120?[cores.mata,34]:x<240?[cores.grama,18]:y<120?[cores.telhado,6]:y<250?[cores.asfalto,8]:[cores.solo,14];
      const k=(y*W+x)*3,n=((x*131+y*197)%ruido)-ruido/2;
      for(let i=0;i<3;i++)rgb[k+i]=Math.max(0,Math.min(255,c[i]+n));
    }
    const buf=GeoTIFF.writeArrayBuffer(rgb,{width:W,height:H,BitsPerSample:[8,8,8],SamplesPerPixel:3,PhotometricInterpretation:2,
      ProjectedCSTypeGeoKey:31983,GTModelTypeGeoKey:1,GTRasterTypeGeoKey:1,ModelPixelScale:[PX,PX,0],ModelTiepoint:[0,0,0,X0,YTOP,0]});
    return new File([buf],'Ortofoto_QA.tif',{type:'image/tiff'});
  }
  const ret=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]];
  const seleciona=L=>{S.selRaster=null;S.activeId=L.id;S.selFeat={layer:L,layerId:L.id,idx:0,partIdx:null};refreshUI();highlightSel();};
  window.QA={X0,YTOP,orto,ret,seleciona};
  window.__avisos=[];const avisa=window.toast;window.toast=function(m){window.__avisos.push(String(m));return avisa.apply(this,arguments);};
  window.__classificacoes=0;const le=window.cnOrtoPixels;window.cnOrtoPixels=function(){window.__classificacoes++;return le.apply(this,arguments);};
  GeoMineSessionAutosave.cancelRestore?.('teste');
  delete window.showSaveFilePicker;      // sem a caixa "salvar como" o arquivo sai como download, que o teste consegue ler
}
const camadaC=page=>page.evaluate(()=>{
  const r=S.rasters.filter(GeoMineCZonal.isC).at(-1),d=r.d;
  return {id:r.id,name:r.name,nc:d.nc,nr:d.nr,cs:d.cs,csy:d.csy||d.cs,xll:d.xll,yll:d.yll,crs:d.crs,visible:r.visible!==false,
    fonte:r.runoffMeta?.profile,z:Array.from(GeoMineCZonal.valuesForSave(d,r),v=>Number.isNaN(v)?null:v)};
});
const etapas=page=>page.evaluate(()=>[...document.querySelectorAll('#secCNOrto .gm-card-heading')].filter(h=>h.getClientRects().length)
  .map(h=>(h.querySelector('.gm-card-step')?.dataset.gmCardNumber||'?')+' '+(h.querySelector('b')||h).textContent.trim()));
async function abrePainel(page){
  await page.getByText('HIDROLOGIA',{exact:true}).first().click();
  await page.locator('text=/Determinar\\s*CN\\s*\\/\\s*C/').first().click();
  await page.waitForFunction(()=>document.getElementById('secCNOrto')?.getClientRects().length>0,null,{timeout:15000});
}
async function seleciona(page,id,valor){await page.selectOption('#'+id,valor);}
function confereTiff(bytes,camada){
  const t=leTiff(bytes);
  assert.deepEqual([t.bandas,t.bitsPorAmostra,t.formatoDaAmostra],[1,32,3],'uma banda Float32');
  assert.deepEqual([t.epsg,t.largura,t.altura,t.dx,t.dy],[31983,camada.nc,camada.nr,camada.cs,camada.csy],'CRS, grade e resolução da camada');
  assert.deepEqual([t.oeste,t.norte],[camada.xll,camada.yll+camada.nr*camada.csy],'extensão da camada');
  assert.equal(t.noData,-9999);
  let semC=0;
  for(let k=0;k<t.banda.length;k++){
    if(camada.z[k]==null){semC++;assert.equal(t.banda[k],-9999,'célula '+k+' sem classificação');}
    else assert.equal(t.banda[k],Math.fround(camada.z[k]),'célula '+k);
  }
  return {t,semC};
}

test('Gerar C baixa o GeoTIFF da classificação; o botão repete o arquivo sem recalcular',{skip:pular,timeout:240000},async()=>{
  const servidor=http.createServer((req,res)=>{res.setHeader('content-type','text/html; charset=utf-8');fs.createReadStream(DIST).pipe(res);});
  await new Promise(ok=>servidor.listen(0,'127.0.0.1',ok));
  const url='http://127.0.0.1:'+servidor.address().port+'/',pasta=fs.mkdtempSync(path.join(os.tmpdir(),'geomine-c-tiff-'));
  const browser=await playwright.chromium.launch();
  try{
    const abre=async()=>{
      const contexto=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true}),page=await contexto.newPage(),erros=[];
      page.on('pageerror',e=>erros.push(e.message));
      await page.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());       // mapas de fundo e fontes externas não fazem parte do teste
      await page.goto(url);
      await page.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted,null,{timeout:120000});
      await page.evaluate(apoio);
      return {contexto,page,erros};
    };
    let n=0;
    const baixa=async(page,acao)=>{
      const espera=page.waitForEvent('download',{timeout:120000});await acao();
      const d=await espera,destino=path.join(pasta,(++n)+'-'+d.suggestedFilename());await d.saveAs(destino);
      return {nome:d.suggestedFilename(),bytes:fs.readFileSync(destino)};
    };

    /* ---- projeto novo: ortofoto, limite da análise e uma superfície cadastrada ---- */
    let {contexto,page,erros}=await abre();
    await page.evaluate(async()=>{S.workCRS='EPSG:31983';await handleFiles([await QA.orto()]);});
    await page.waitForFunction(()=>S.img?.url&&!S._rasterImportController,null,{timeout:120000});
    await page.evaluate(()=>{
      const {X0,YTOP,ret}=QA;
      window.QA_LIMITE=addLayer({name:'Limite QA',gtype:'polygon',crs:'EPSG:31983',fields:[],features:[{geom:ret(X0+5,YTOP-85,X0+110,YTOP-4),props:{}}]});
      addLayer({name:'Cadastro QA',gtype:'polygon',crs:'EPSG:31983',fields:[{name:'PDDMAP22',type:'C',length:60,decimal:0}],
        features:[{geom:ret(X0+62,YTOP-28,X0+98,YTOP-6),props:{PDDMAP22:'cobertura'}}]});
      QA.seleciona(QA_LIMITE);
    });
    await abrePainel(page);
    await seleciona(page,'hCnProduct','c');await seleciona(page,'hCSource','sjc-pddmap-q22-v1');
    await page.evaluate(()=>{document.getElementById('hCCoefficients').open=true;});
    // `solo exposto` fica sem enquadramento de propósito: a primeira tentativa tem de ser recusada como incompleta.
    for(const [cobertura,classe] of [['vd','app'],['vm','jardim'],['vr','jardim'],['rocha','veicPedra'],['compact','veicDrenante'],['imperv','veicConcreto']]){
      await seleciona(page,'hCCoverEdit',cobertura);await seleciona(page,'hCRef_'+cobertura,classe);
    }
    await seleciona(page,'hCnLimite','selecionado');
    /* A versão publicada por fora em 14/12/2026 acrescentou depois da etapa 4 os cartões
       "Polígonos de exclusão" e "Configuração"; "Média por área" continua fora do painel. */
    const vistas=await etapas(page);
    assert.deepEqual(vistas.slice(0,4),ETAPAS,'as quatro etapas da geração do C');
    assert.equal(vistas.some(e=>/M[ée]dia por [áa]rea|C m[ée]dio por pol[íi]gono/i.test(e)),false,'sem o cartão de média por área');
    assert.equal(await page.evaluate(()=>!!document.getElementById('hCZoneSection')||/Média por área/.test(document.getElementById('secCNOrto').textContent)),false);

    /* ---- classificação incompleta (solo exposto sem enquadramento): nada é gerado nem baixado ---- */
    let baixouIncompleta=null;const ouveIncompleta=d=>{baixouIncompleta=d.suggestedFilename();};page.on('download',ouveIncompleta);
    await page.click('#btnCnOrto');
    await page.waitForFunction(()=>__avisos.some(a=>/^Classificação incompleta/.test(a))&&!cnOrtoBusy,null,{timeout:60000});
    await page.waitForTimeout(2000);page.off('download',ouveIncompleta);
    assert.equal(baixouIncompleta,null,'nenhum download com a classificação incompleta');
    assert.equal(await page.evaluate(()=>S.rasters.filter(GeoMineCZonal.isC).length),0,'nenhuma camada C foi criada');
    await seleciona(page,'hCCoverEdit','solo');await seleciona(page,'hCRef_solo','jardim');

    /* ---- Gerar C: camada no mapa + download do GeoTIFF ---- */
    const gerado=await baixa(page,()=>page.click('#btnCnOrto'));
    await page.waitForFunction(()=>!cnOrtoBusy);
    const camada=await camadaC(page);
    assert.match(gerado.nome,/^C_PMSJC_.*\.tif$/);
    assert.deepEqual([camada.crs,camada.fonte,camada.visible],['EPSG:31983','sjc-pddmap-q22-v1',true],'a camada C fica no projeto, visível');
    const {t,semC}=confereTiff(gerado.bytes,camada);
    assert.ok(semC>0&&semC<camada.z.length,'há células classificadas e células pendentes');
    const quadro22=new Set([0.2,0.4,0.7,0.85,0.9,0.95].map(Math.fround));
    assert.ok([...t.banda].every(v=>v===-9999||quadro22.has(v)),'só coeficientes do Quadro 22');
    assert.match(metadadosGdal(t.metadados).FONTE_C,/São José dos Campos.*Quadro 22/);
    assert.ok((await page.evaluate(()=>__avisos)).some(a=>/^C gerado/.test(a)));

    /* ---- Baixar GeoTIFF do C: resultado do painel, propriedades e janela da camada ---- */
    const doResultado=await baixa(page,()=>page.click('#hCnOrtoOut [data-c-tiff]'));
    assert.ok(doResultado.bytes.equals(gerado.bytes),'botão do resultado');
    await page.evaluate(id=>{S.activeId=null;S.selFeat=null;S.selRaster=S.rasters.find(r=>r.id===id);refreshUI();propRefresh();},camada.id);
    const dasPropriedades=await baixa(page,()=>page.click('#propDockContent [data-c-tiff]'));
    assert.ok(dasPropriedades.bytes.equals(gerado.bytes),'botão das propriedades da camada');
    await page.evaluate(id=>openRasProps(S.rasters.find(r=>r.id===id)),camada.id);
    const daJanela=await baixa(page,()=>page.click('#rasCMedia [data-c-tiff]'));
    assert.ok(daJanela.bytes.equals(gerado.bytes),'botão da janela de propriedades da camada');
    await page.evaluate(()=>{if(typeof gmpClose==='function')gmpClose('rasModal');else document.getElementById('rasModal')?.classList.remove('on');});

    /* ---- uma geração que falha não baixa o arquivo da camada anterior ---- */
    let baixouNaFalha=null;const ouvinte=d=>{baixouNaFalha=d.suggestedFilename();};page.on('download',ouvinte);
    await page.evaluate(()=>{QA.seleciona(QA_LIMITE);cnOrtoRefresh();__avisos.length=0;});
    await seleciona(page,'hCCoverEdit','solo');await seleciona(page,'hCRef_solo','auto');   // volta a ficar sem enquadramento
    await page.click('#btnCnOrto');
    await page.waitForFunction(()=>__avisos.some(a=>/^Classificação incompleta/.test(a))&&!cnOrtoBusy,null,{timeout:60000});
    await page.waitForTimeout(3000);page.off('download',ouvinte);
    assert.equal(baixouNaFalha,null,'nenhum download depois da falha');
    assert.equal(await page.evaluate(()=>S.rasters.filter(GeoMineCZonal.isC).length),1,'a camada anterior continua sendo a única');
    // O painel só mostra como resultado a classificação do cenário atual do projeto: volta ao enquadramento da camada gerada.
    await seleciona(page,'hCCoverEdit','solo');await seleciona(page,'hCRef_solo','jardim');

    /* ---- menu da feição › C médio do polígono ---- */
    await page.evaluate(()=>{S.selRaster=null;S.activeId=null;S.selFeat=null;refreshUI();propRefresh();});
    const ponto=await page.evaluate(()=>{   // um ponto do limite, fora do cadastro, que não esteja sob a janela do painel
      const {X0,YTOP}=QA,r=map.getContainer().getBoundingClientRect();
      for(let k=8;k<=82;k+=4){
        const w=toWGS('EPSG:31983',X0+104,YTOP-k),p=map.latLngToContainerPoint(L2.latLng(w[1],w[0])),x=Math.round(r.left+p.x),y=Math.round(r.top+p.y),el=document.elementFromPoint(x,y);
        if(el&&map.getContainer().contains(el)&&(el.closest('.leaflet-pane')||el.classList.contains('leaflet-container')))return {x,y};
      }
      return null;});
    assert.ok(ponto,'o limite aparece no mapa');
    await page.mouse.click(ponto.x,ponto.y,{button:'right'});
    await page.click('.feat-menu .fm-it[data-act="cmean"]');
    await page.waitForFunction(()=>{const c=document.querySelector('#propDockContent [data-c-polygon]')?.textContent||'';return /C médio/.test(c)&&!/Calculando/.test(c);},null,{timeout:30000});
    const cartao=await page.evaluate(()=>document.querySelector('#propDockContent [data-c-polygon]').closest('section').innerText);
    const media=t.banda.reduce((s,v)=>v===-9999?s:s+v,0)/(t.banda.length-semC);
    assert.match(cartao,/C médio do polígono/);
    assert.ok(cartao.includes(media.toFixed(3).replace('.',',')),'C médio do polígono = média das células do GeoTIFF ('+media.toFixed(3)+'): '+cartao.replace(/\n+/g,' | '));

    /* ---- projeto salvo e reaberto: o mesmo arquivo, sem novo cálculo ---- */
    const projeto=await page.evaluate(()=>JSON.stringify(projectData()));
    assert.deepEqual(erros,[]);
    await contexto.close();
    ({contexto,page,erros}=await abre());
    await page.evaluate(async texto=>{await handleFiles([new File([texto],'Projeto_QA.ccmgis',{type:'application/octet-stream'})]);},projeto);
    await page.waitForFunction(()=>S.rasters.some(r=>GeoMineCZonal.isC(r))&&!S._rasterImportController,null,{timeout:120000});
    const reaberta=await camadaC(page);
    assert.deepEqual(reaberta.z,camada.z,'a camada salva voltou com as mesmas células');
    await page.evaluate(id=>{S.activeId=null;S.selFeat=null;S.selRaster=S.rasters.find(r=>r.id===id);refreshUI();propRefresh();},reaberta.id);
    const reabertoPropriedades=await baixa(page,()=>page.click('#propDockContent [data-c-tiff]'));
    assert.ok(reabertoPropriedades.bytes.equals(gerado.bytes),'propriedades da camada reaberta');
    await abrePainel(page);
    assert.deepEqual((await etapas(page)).slice(0,4),ETAPAS);
    await page.waitForSelector('#hCnOrtoOut [data-c-tiff]',{timeout:15000});
    const reabertoResultado=await baixa(page,()=>page.click('#hCnOrtoOut [data-c-tiff]'));
    assert.ok(reabertoResultado.bytes.equals(gerado.bytes),'resultado do painel no projeto reaberto');
    assert.equal(await page.evaluate(()=>__classificacoes),0,'nenhuma classificação foi refeita');
    assert.deepEqual(erros,[]);
    await contexto.close();
  }finally{
    await browser.close();await new Promise(ok=>servidor.close(ok));fs.rmSync(pasta,{recursive:true,force:true});
  }
});
