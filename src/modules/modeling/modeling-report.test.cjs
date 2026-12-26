/* Relatório da MODELAGEM: larguras da tabela do Word, símbolos da fonte do PDF e nome da versão. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const RAIZ=path.join(__dirname,'../../..'),le=f=>fs.readFileSync(path.join(RAIZ,f),'utf8');
const fonte=le('src/modules/modeling/modeling-geostat.js'),modelo=le('src/index.template.html');
const trecho=fonte.slice(fonte.indexOf('  function gsDocxTable('),fonte.indexOf('  function gsDocxBuild('));
const gsDocxTable=Function(trecho+';return gsDocxTable;')();
const soma=a=>a.reduce((x,y)=>x+y,0);
/* DejaVu Sans, a letra larga que o LibreOffice usa sem a Signika: algarismo 0,636 e ponto 0,318 do corpo. */
const largo=(texto,size)=>[...texto].reduce((t,c)=>t+(/\d/.test(c)?.636:.318),0)*size*10+180;

test('tabela de tonelagem: todo número cabe inteiro na coluna, e a soma é a largura da página',()=>{
  const head=['Corte (%)','Classe','Blocos','Volume (m³)','Tonelagem (t)','Teor médio (%)','T de metal'];
  const rows=[['0,00','Medido','629','707.625','1.910.588','43,780','836.463'],['0,00','Total','125.304','140.967.000','380.610.900','43,970','167.354.924'],['40,00','Inferido','9.110.705','9.124.543.125','99.336.266.438','44,744','9.150.457.695']];
  const {size,cols}=gsDocxTable({head,rows});
  assert.equal(soma(cols),9000);assert.equal(cols.length,7);assert.ok(size>=14,'letra legível: '+size/2);
  rows.forEach(r=>r.forEach((v,i)=>{if(/^[\d.,]+$/.test(v))assert.ok(largo(v,size)<=cols[i],v+' em '+cols[i]);}));
});

test('tabela pequena mantém a letra de 11 pt; nome comprido não espreme os números; célula vazia não quebra',()=>{
  let r=gsDocxTable({head:['Origem','Identificação'],rows:[['Projeto','x'],['Cobertura mínima','50 %']]});assert.equal(r.size,22);assert.equal(soma(r.cols),9000);
  r=gsDocxTable({head:['Origem','Valor'],rows:[['MDT_'+'nome_sem_espaco'.repeat(12),'1.234.567.890']]});assert.equal(soma(r.cols),9000);assert.ok(largo('1.234.567.890',r.size)<=r.cols[1]);
  r=gsDocxTable({head:['Medida','A','B','C','D'],rows:[['n',null,undefined,'','—']]});assert.equal(soma(r.cols),9000);assert.ok(r.cols.every(w=>w>200));
  r=gsDocxTable({head:['A'],rows:[]});assert.deepEqual(r.cols,[9000]);
});

test('nome comprido de variável no cabeçalho não encolhe a tabela: quebra em duas linhas',()=>{
  const linhas=[['Variância','41,80808','3,23582','37,29549','1.234,5'],['Soma','47.070,605','4.707,283','10.384,384','−98,1']];
  let r=gsDocxTable({head:['Medida','Densidade_aparente_g_cm3','Fe2O3_total_calculado_pct','SiO2_reativa_corrigida_pct','Al2O3_aproveitavel_corrigida'],rows:linhas});
  assert.equal(r.size,22);assert.equal(soma(r.cols),9000);linhas.forEach(l=>l.forEach((v,i)=>{if(i)assert.ok(largo(v,r.size)<=r.cols[i],v);}));
  r=gsDocxTable({head:['Medida','CaO_total','MgO_total','SiO2_total','Al2O3_tot'],rows:linhas});assert.ok(r.size>=18&&r.size<=22);assert.equal(soma(r.cols),9000);
});

test('o Word recebe larguras fixas iguais na grade e nas células',()=>{
  assert.match(fonte,/<\/w:tblBorders><w:tblLayout w:type="fixed"\/><w:tblCellMar>/);
  assert.match(fonte,/fit\.cols\.map\(function \(w\) \{ return '<w:gridCol w:w="' \+ w/);assert.match(fonte,/<w:tcW w:w="' \+ fit\.cols\[ci\]/);
});

/* cmap no formato 4: que caracteres a fonte tem */
function caracteres(b){
  const n=b.readUInt16BE(4);let c=0;for(let i=0;i<n;i++)if(b.toString('latin1',12+i*16,16+i*16)==='cmap')c=b.readUInt32BE(12+i*16+8);
  const tem=new Set();
  for(let i=0;i<b.readUInt16BE(c+2);i++){
    const t=c+b.readUInt32BE(c+4+i*8+4);if(b.readUInt16BE(t)!==4)continue;const s=b.readUInt16BE(t+6)/2;
    for(let k=0;k<s;k++){
      const fim=b.readUInt16BE(t+14+k*2),ini=b.readUInt16BE(t+16+s*2+k*2),delta=b.readUInt16BE(t+16+s*4+k*2),em=t+16+s*6+k*2,desvio=b.readUInt16BE(em);
      for(let ch=ini;ch<=fim&&ch<0xffff;ch++){const g=desvio?b.readUInt16BE(em+desvio+(ch-ini)*2):(ch+delta)&0xffff;if(g)tem.add(ch);}
    }
  }
  return tem;
}
test('a fonte do PDF tem todos os símbolos que o relatório escreve: o que falta nela some sem aviso',()=>{
  const fontes=JSON.parse(/<script id="gsPdfFonts" type="application\/json">(.*?)<\/script>/s.exec(modelo)[1]);
  const montagem=fonte.slice(fonte.indexOf('  function gsReportBuild('),fonte.indexOf('  let gsReportFontsReady'));
  const usados=new Set([...montagem.replace(/\/\*[^]*?\*\/|^\s*\/\/.*$/gm,'')].filter(c=>c.charCodeAt(0)>126));
  assert.ok(usados.has('≥'));
  for(const nome of ['regular.ttf','bold.ttf']){
    const tem=caracteres(Buffer.from(fontes[nome],'base64')),falta=[...usados,...'≥≤≈≠→−×±°²³·–—₀₁₂₃₄₅₆₇₈₉αβγδμρσΔΣΩ√‰\u00a0\u2002\u2009\u200b\u0308\u0309\u0323\u02bb\u02bc'].filter(c=>!tem.has(c.codePointAt(0)));
    assert.deepEqual(falta,[],nome);
  }
});

test('legenda da figura do variograma: sem o número da etapa e sem sinal que falte na fonte',()=>{
  const texto=Function(/  function gsCaptionText\(.*\n/.exec(fonte)[0]+';return gsCaptionText;')();
  assert.equal(texto('② Plano semi-maior / menor (⟂ ao maior) — CaO (seção ⟂ ao eixo maior · giro (rake) 0°)'),'Plano semi-maior / menor (perpendicular ao maior) — CaO (seção perpendicular ao eixo maior · giro (rake) 0°)');
  assert.equal(texto('Dispersão — CaO'),'Dispersão — CaO');assert.match(fonte,/return gsCaptionText\(\(t \? t\.textContent/);
  const tem=caracteres(Buffer.from(JSON.parse(/<script id="gsPdfFonts" type="application\/json">(.*?)<\/script>/s.exec(modelo)[1])['regular.ttf'],'base64'));
  const cartoes=[...fonte.matchAll(/gsCard\('[^']*', '([^']*)'/g)].map(m=>texto(m[1]));assert.ok(cartoes.length>=6);
  assert.deepEqual([...new Set(cartoes.join(''))].filter(c=>!tem.has(c.codePointAt(0))),[]);
});

test('cobertura mínima: gravada em % pelo formulário e escrita como está',()=>{
  assert.match(le('src/modules/modeling/modeling-workspace.js'),/length,coverage:cover,lithology\}/);
  assert.match(fonte,/\['Cobertura mínima',num\(source\.coverage\)\+' %'\]/);
});

test('GeoMine 2.0: aba do navegador, login e avisos dizem a mesma versão',()=>{
  const nome=/window\.GEOMINE_NOME='(GeoMine (\d+\.\d+))'/.exec(le('src/core/parts/01-bootstrap-crs-state-command.js'));
  assert.ok(modelo.includes('<title>'+nome[1]+'</title>'));assert.ok(le('web/gate.template.html').includes('Versão '+nome[2]+' ·'));
  for(const f of ['src/core/parts/26-project-persistence.js','src/core/parts/28-drainage-and-basin.js','src/core/parts/17-layout-printing.js','src/modules/persistence/project-file-identity.js','src/index.template.html'])
    assert.doesNotMatch(le(f),/['"`>]CCMGIS ?3\.\d/,f);
  /* o que se escreve em papel (memorial e volume por bancada) leva um nome só */
  for(const f of ['src/core/parts/28-drainage-and-basin.js','src/core/parts/23-block-model-and-volumes.js'])
    assert.doesNotMatch(le(f),/(?:txt|fillText)\('[^']*CCMGIS/,f);
});
