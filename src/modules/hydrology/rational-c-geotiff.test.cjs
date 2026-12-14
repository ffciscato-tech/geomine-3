/* Hidrologia › Determinar CN / C pela ortofoto (pedido de 12/12/2026):
   - o painel termina na etapa 4 "Área e geração" (saiu "Média por área");
   - "Gerar C" mantém a camada e baixa um GeoTIFF Float32 de uma banda com o C de
     cada célula, na grade da própria classificação (CRS, extensão, resolução em
     X e Y), com NoData nas células sem classificação e o zero válido preservado;
   - "Baixar GeoTIFF do C" grava o mesmo arquivo a partir da camada já salva;
   - uma geração que falha não baixa o arquivo de uma camada anterior. */
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {fonte,funcao,leTiff,metadadosGdal}=require('./rational-c-geotiff.helpers.cjs');

const PARTE11=fonte('core/parts/11-geotiff-project-workspace.js');
const GRAVADOR=funcao(PARTE11,'tiffGdalMetadata')+'\n'+funcao(PARTE11,'gridParaGeoTIFF')+'\n'+funcao(PARTE11,'projectSafeName');
const QUADRO22={label:'Prefeitura de São José dos Campos · PDDMAP',table:'Quadro 22, p. 88',url:'https://exemplo.invalid/pddmap'};

/* O módulo do C dentro de um contexto próprio, com o gravador real e o resto do GeoMine substituído. */
function ambiente(){
  const avisos=[],baixados=[];
  const contexto=vm.createContext({console:{warn(){},log(){}},TextEncoder,Blob,avisos,baixados,
    entrega:{resultado:true,espera:null}});
  vm.runInContext(`
    var S={rasters:[],layers:[],hidro:{}},CRS_LABELS={'EPSG:31983':'SIRGAS 2000 / UTM zone 23S'};
    function esc(v){return String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
    function toast(m){avisos.push(String(m));}
    function rasterCRS(r){return r.d.crs||null;}
    function projectNativeRasterGradeToSave(r){return r._gradeParaSalvar||r.d;}
    function cSourceInfo(settings){return settings.profile==='sjc-pddmap-q22-v1'?${JSON.stringify(QUADRO22)}:{label:'Outra fonte',table:''};}
    async function download(blob,name){baixados.push({blob,name});if(entrega.espera)await entrega.espera;if(entrega.erro)throw entrega.erro;return entrega.resultado;}
    ${GRAVADOR}`,contexto);
  vm.runInContext(fonte('modules/hydrology/rational-zones.js'),contexto);
  const camada=(extra={})=>vm.runInContext(`(dados=>{
      const z=Float32Array.from(dados.z),r={id:dados.id,name:dados.name,quantity:'runoffCoefficient',
        d:Object.assign({nc:dados.nc,nr:dados.nr,cs:dados.cs,csy:dados.csy,xll:dados.xll,yll:dados.yll,crs:dados.crs,z},dados.d||{}),
        src:{kind:'runoff-ortho',at:'2026-12-12T00:00:00.000Z'},
        runoffMeta:{method:'rational-coverage',profile:'sjc-pddmap-q22-v1',settings:{profile:'sjc-pddmap-q22-v1'},sourceOrthoName:'Ortoimagem',limite:'Limite Terreno'}};
      Object.assign(r,dados.r||{});S.rasters.push(r);return r;})`,contexto)(
    {id:7,name:'C (PMSJC) — Ortoimagem',nc:4,nr:3,cs:2,csy:3,xll:409800,yll:7436000,crs:'EPSG:31983',
     z:[0,0.2,NaN,0.95, 0,0,NaN,NaN, 1,0.5,0,0.85],...extra});
  return {contexto,avisos,baixados,camada,C:contexto.GeoMineCZonal,entrega:contexto.entrega};
}

test('o painel de geração do C termina na etapa 4 "Área e geração"',()=>{
  const trecho=/secCNOrto:(\[\[.*?\]\]),/.exec(fonte('modules/ui/panel-cards.js'));
  assert.ok(trecho,'cartões de secCNOrto');
  const cartoes=vm.runInNewContext('('+trecho[1]+')');
  assert.deepEqual(Array.from(cartoes,c=>c[0]),['Produto','Solo e coeficientes','Ortofoto e terreno','Área e geração']);
  const pagina=fonte('index.template.html');
  for(const retirado of ['hCZoneSection','hCZoneRaster','hCSelectedTarget','btnCZoneFeature','hCSelectedOut','hCZoneLayer','btnCZones','btnCZonesCancel','hCZoneOut'])
    assert.equal(pagina.includes('id="'+retirado+'"'),false,retirado+' saiu da página');
  assert.equal(/Média por área/.test(pagina),false);
  assert.ok(pagina.includes('id="hCnLimite"')&&pagina.includes('id="btnCnOrto"'),'a etapa 4 continua com a área e o botão de gerar');
  const motor=fonte('core/parts/19-hydrology-and-flooding.js');
  assert.equal(/hCZone|btnCZones|GeoMineCZonal\?*\.(refresh|run|busy)\b/.test(motor),false,'o motor não depende mais do cartão retirado');
});

test('a consulta do C médio continua nas propriedades do polígono e no menu da feição',()=>{
  const {C}=ambiente();
  assert.equal(typeof C.polygonProperties,'function');assert.equal(typeof C.openPolygon,'function');assert.equal(typeof C.forFeature,'function');
  const menu=fonte('core/parts/12-feature-selection-vertices.js');
  assert.match(menu,/item\('cmean','Σ','C médio do polígono'\)/,'item do menu da feição');
  assert.match(menu,/acao\('cmean',[^\n]*GeoMineCZonal\?\.openPolygon\(L,f\)/,'o item abre a consulta do polígono');
  assert.match(fonte('core/parts/10-ribbon-ui-preferences.js'),/GeoMineCZonal\?\.polygonProperties\(L\)/,'cartão nas propriedades do polígono');
});

test('o GeoTIFF é de uma banda Float32, sem compressão, na grade da classificação',()=>{
  const {C,camada}=ambiente(),r=camada(),arquivo=C.tiffFile(r),t=leTiff(arquivo.buffer);
  assert.equal(arquivo.name,'C_PMSJC_Ortoimagem.tif');
  assert.deepEqual([t.bandas,t.bitsPorAmostra,t.formatoDaAmostra,t.compressao],[1,32,3,1]);   // 1 banda · 32 bits · ponto flutuante · sem compressão
  assert.deepEqual([t.largura,t.altura],[4,3]);
  assert.deepEqual([t.epsg,t.projetado,t.pixelEArea],[31983,true,true]);
  assert.deepEqual([t.dx,t.dy],[2,3],'resolução em X e em Y');
  assert.deepEqual([t.oeste,t.norte],[409800,7436000+3*3],'canto noroeste = xll, yll + linhas × dy');
  assert.equal(arquivo.buffer.byteLength>=8+4*3*4,true);
});

test('células sem classificação viram NoData e o zero válido continua zero',()=>{
  const {C,camada}=ambiente(),t=leTiff(C.tiffFile(camada()).buffer);
  assert.equal(t.noData,-9999);
  const f=Math.fround;
  assert.deepEqual([...t.banda],[0,f(0.2),-9999,f(0.95), 0,0,-9999,-9999, 1,0.5,0,f(0.85)]);
});

test('o NoData declarado na camada salva também vira NoData; os demais valores saem bit a bit',()=>{
  const {C,camada}=ambiente();
  const r=camada({z:[0,-9999,0.4,0.7, 0.2,0.2,-9999,0.9, 0,0.95,0.85,0.4],d:{noData:-9999}});
  const t=leTiff(C.tiffFile(r).buffer),salvo=C.valuesForSave(r.d,r);
  for(let k=0;k<salvo.length;k++){
    if(Number.isNaN(salvo[k]))assert.equal(t.banda[k],-9999,'célula '+k);
    else assert.equal(t.banda[k],salvo[k],'célula '+k);
  }
  assert.equal([...t.banda].filter(v=>v===0).length,2,'os dois zeros válidos');
  assert.equal([...t.banda].filter(v=>v===-9999).length,2,'as duas células sem classificação');
});

test('a grade exportada é a que o projeto grava (origem e resolução não redondas preservadas)',()=>{
  const {C,camada,contexto}=ambiente(),r=camada();
  r._gradeParaSalvar=vm.runInContext(`({nc:3,nr:2,cs:0.25332480418740844,csy:0.2533305868805693,xll:409799.4550077067,yll:7435999.273814766,crs:'EPSG:31983',
    z:Float32Array.from([0.2,0.4,NaN, 0.7,0,0.95])})`,contexto);
  const t=leTiff(C.tiffFile(r).buffer);
  assert.deepEqual([t.largura,t.altura,t.dx,t.dy],[3,2,0.25332480418740844,0.2533305868805693]);
  assert.deepEqual([t.oeste,t.norte],[409799.4550077067,7435999.273814766+2*0.2533305868805693]);
  assert.deepEqual([...t.banda],[Math.fround(0.2),Math.fround(0.4),-9999,Math.fround(0.7),0,Math.fround(0.95)]);
});

test('os metadados levam a fonte de C selecionada no projeto (PMSJC · Quadro 22)',()=>{
  const {C,camada}=ambiente(),t=leTiff(C.tiffFile(camada()).buffer),m=metadadosGdal(t.metadados);
  assert.equal(m.FONTE_C,'Prefeitura de São José dos Campos · PDDMAP · Quadro 22, p. 88');
  assert.equal(m.FONTE_C_URL,QUADRO22.url);
  assert.equal(m.CAMADA,'C (PMSJC) — Ortoimagem');assert.equal(m.ORTOFOTO,'Ortoimagem');assert.equal(m.LIMITE,'Limite Terreno');
  assert.equal(m['DESCRIPTION@banda'],'C (Método Racional)');
  assert.match(m.GRANDEZA,/Coeficiente de escoamento superficial C/);
});

test('o gravador sem metadados continua igual ao de antes; com metadados só acrescenta a tag do GDAL',()=>{
  const {contexto}=ambiente();
  const grava=info=>vm.runInContext(`(info=>gridParaGeoTIFF({nc:2,nr:2,cs:1,xll:10,yll:20,z:Float32Array.from([1,NaN,0,4])},'EPSG:31983',-9999,info))`,contexto)(info);
  const simples=leTiff(grava()),rico=leTiff(grava({bandDescription:'C',metadata:{A:'x < y & "z"',VAZIO:'',NULO:null,'nome inválido':'fora'}}));
  assert.equal(simples.tags.has(42112),false);
  assert.deepEqual([...rico.tags.keys()].filter(k=>!simples.tags.has(k)),[42112]);
  assert.deepEqual(metadadosGdal(rico.metadados),{A:'x < y & "z"','DESCRIPTION@banda':'C'});
  assert.deepEqual([...simples.banda],[...rico.banda]);assert.deepEqual([...simples.banda],[1,-9999,0,4]);
  assert.equal(leTiff(grava({metadata:{}})).tags.has(42112),false,'sem itens não há tag');
});

test('camadas C de mesmo nome não disputam o mesmo arquivo',()=>{
  const {C,camada}=ambiente(),a=camada({id:7}),b=camada({id:9});
  assert.equal(C.tiffFile(a).name,'7_C_PMSJC_Ortoimagem.tif');assert.equal(C.tiffFile(b).name,'9_C_PMSJC_Ortoimagem.tif');
});

test('recusa com motivo claro o que não pode virar GeoTIFF do C',()=>{
  const {C,camada,contexto}=ambiente();
  const mdt=camada({id:1,name:'MDT',r:{quantity:'elevation',runoffMeta:null,src:{kind:'tiff'}}});
  assert.throws(()=>C.tiffFile(mdt),/camada C não está mais no projeto/);
  const fora=camada({id:2});contexto.S.rasters.splice(contexto.S.rasters.indexOf(fora),1);
  assert.throws(()=>C.tiffFile(fora),/camada C não está mais no projeto/);
  assert.throws(()=>C.tiffFile(camada({id:3,crs:''})),/não tem código EPSG/);
  assert.throws(()=>C.tiffFile(camada({id:4,nc:5})),/grade da camada está incompleta/);
  const larga=camada({id:5,nc:65536,nr:1,z:[]});larga.d.z={length:65536};
  assert.throws(()=>C.tiffFile(larga),/mais de 65\.535 células/);
});

test('"Baixar GeoTIFF do C" entrega o arquivo da camada ao download do GeoMine, sem recalcular',async()=>{
  const {C,camada,baixados,avisos}=ambiente(),r=camada();
  assert.match(C.tiffButton(r),/^<button type="button" class="tbtn gm-c-tiff" data-c-tiff="7">Baixar GeoTIFF do C<\/button>$/);
  assert.equal(await C.downloadTiff(r),'C_PMSJC_Ortoimagem.tif');
  assert.equal(baixados.length,1);assert.equal(baixados[0].name,'C_PMSJC_Ortoimagem.tif');
  const bytes=Buffer.from(await baixados[0].blob.arrayBuffer());
  assert.ok(bytes.equals(Buffer.from(C.tiffFile(r).buffer)),'o download leva exatamente o arquivo da camada');
  assert.deepEqual(avisos,[]);
});

test('falha ao gravar avisa, não lança e deixa o botão pronto para repetir',async()=>{
  const {C,camada,baixados,avisos,contexto,entrega}=ambiente(),r=camada();
  contexto.S.rasters.length=0;                       // a camada saiu do projeto antes do download
  assert.equal(await C.downloadTiff(r),false);assert.equal(baixados.length,0);
  assert.deepEqual(avisos,['Não foi possível gravar o GeoTIFF do C: a camada C não está mais no projeto.']);
  avisos.length=0;assert.equal(await C.downloadTiff(r,{automatic:true}),false);
  assert.deepEqual(avisos,['Não foi possível gravar o GeoTIFF do C: a camada C não está mais no projeto. A camada C continua no mapa; use Baixar GeoTIFF do C.']);
  contexto.S.rasters.push(r);avisos.length=0;
  entrega.erro=Error('sem espaço');assert.equal(await C.downloadTiff(r),false);assert.match(avisos[0],/sem espaço/);
  entrega.erro=null;entrega.resultado=false;avisos.length=0;      // a pessoa cancelou a caixa de salvar
  assert.equal(await C.downloadTiff(r),false);assert.deepEqual(avisos,[]);
  entrega.resultado=true;assert.equal(await C.downloadTiff(r),'C_PMSJC_Ortoimagem.tif');
});

test('só um GeoTIFF é gravado por vez',async()=>{
  const {C,camada,baixados,avisos,entrega}=ambiente(),r=camada();
  let solta;entrega.espera=new Promise(ok=>{solta=ok;});
  const primeiro=C.downloadTiff(r);
  assert.equal(await C.downloadTiff(r),false);assert.deepEqual(avisos,['Aguarde: um GeoTIFF do C já está sendo gravado.']);
  avisos.length=0;assert.equal(await C.downloadTiff(r,{automatic:true}),false);assert.deepEqual(avisos,[]);
  solta();assert.equal(await primeiro,'C_PMSJC_Ortoimagem.tif');assert.equal(baixados.length,1);
});

test('"Gerar C" baixa só a camada criada naquela execução; uma falha não baixa nada',()=>{
  const motor=fonte('core/parts/19-hydrology-and-flooding.js'),gerar=funcao(motor,'gerarCnOrto');
  assert.equal(motor.split('downloadTiff(').length-1,1,'um único ponto dispara o download automático');
  const declarado=gerar.search(/let gerado=null[,;]/),tenta=gerar.indexOf('try{',declarado),captura=gerar.lastIndexOf('}catch(e){'),fim=gerar.lastIndexOf('finally{');
  assert.ok(declarado>0&&tenta>declarado&&captura>tenta&&fim>captura,'gerado nasce vazio antes do try');
  assert.deepEqual(gerar.match(/\bgerado=(?!null[,;])[^=;]+;/g),['gerado=r;'],'só o sucesso preenche gerado');
  const preenchido=gerar.search(/if\(isC\)\{?\s*gerado=r;/);
  assert.ok(preenchido>gerar.indexOf('cnOrtoOutput(r);')&&preenchido<captura,'depois de a camada estar no projeto e antes do catch');
  assert.match(gerar.slice(captura,fim),/return false;\s*\}\s*$/,'a falha devolve false sem tocar em gerado');
  assert.match(gerar.slice(fim),/if\(gerado\)void window\.GeoMineCZonal\?\.downloadTiff\(gerado,\{automatic:true\}\);/);
  assert.match(gerar.slice(tenta,tenta+600),/GeoMineDriveSave\?\.prepareExport\?\.\(project\|\|null\)/,'no iPad a autorização do Drive é renovada ainda no toque');
});

test('o resultado do painel e as propriedades da camada oferecem o botão',()=>{
  const motor=fonte('core/parts/19-hydrology-and-flooding.js');
  assert.match(funcao(motor,'cnOrtoOutput'),/GeoMineCZonal\.tiffButton\(r\)/);
  assert.match(funcao(fonte('core/parts/20-raster-dem.js'),'openRasProps'),/GeoMineCZonal\.tiffButton\(r\)/);
  assert.match(funcao(fonte('modules/hydrology/rational-zones.js').replace(/^ ?function /gm,'function '),'rasterProperties'),/tiffButton\(raster\)/);
});
