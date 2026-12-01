/* GEOMEC — camada de seção apagada pelo usuário continua apagada (28/11/2026, print IMG_0310:
   "eu apago essas camadas com as seções geotécnicas, mas quando atualizo a página elas aparecem
   novamente"). A seção guarda que a camada dela já existiu (camadaNoMapa, gravado com o projeto);
   a que já existiu e sumiu não é recriada sozinha; "Ver no mapa" e seção nova/duplicada recriam. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'geomec-workspace.js'),'utf8');
const i=src.indexOf('function sincronizaMapa('),f=src.indexOf('function removeCamadaDaSecao(',i);assert(i>0&&f>i);
const corpo=src.slice(i,f);
test('a camada que já existiu e não está mais lá não é recriada sozinha',()=>{
  assert(/const pedida=op\.criar===s\.id\|\|op\.zoom===s\.id\|\|\(op\.zoom===true&&s===sec\(\)\);/.test(corpo));
  /* 01/12/2026: a versão externa acrescentou a exceção das seções migradas da camada compartilhada antiga */
  const decide=/if\(!L&&s\.camadaNoMapa&&!pedida(&&!migradas\.has\(s\.id\))?\) continue;/.exec(corpo);
  assert(decide);
  assert(decide.index<corpo.indexOf('L=addLayer('),'a decisão vem antes de criar');
});
test('toda camada criada ou encontrada marca a seção; a marca vai no projeto com a seção',()=>{
  assert(/L\._geomecSecao=s\.id; s\.camadaNoMapa=true;/.test(corpo));
  const core=fs.readFileSync(path.join(__dirname,'geomec-core.js'),'utf8');
  assert(/GM\.snapshot=\(\)=>JSON\.parse\(JSON\.stringify\(\{versao:1, ativa:estado\.ativa, secoes:estado\.secoes\}\)\)/.test(core),'a seção é gravada inteira');
});
test('"Ver no mapa", seção nova e seção duplicada pedem a camada de volta',()=>{
  assert(/a==='no-mapa'\)\{ sincronizaMapa\(\{criar:s\.id, zoom:s\.id\}\)/.test(src));
  assert(/GM\.duplica\(s\);[^\n]*sincronizaMapa\(\{criar:c\.id\}\)/.test(src));
  assert(/trocaSecao\(\); sincronizaMapa\(\{criar:s\.id\}\)|sincronizaMapa\(\{criar:s\.id\}\); trocaSecao\(\)/.test(src));
});
