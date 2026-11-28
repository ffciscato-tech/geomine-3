/* Apagar a camada de um desenho da Cava apaga o desenho inteiro — o aplicativo pergunta antes
   (28/11/2026: uma cava bruta foi perdida assim e o projeto foi salvo em seguida). */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const raiz=path.join(__dirname,'..','src','core','parts');
const cad=fs.readFileSync(path.join(raiz,'09-measurement-properties-cad.js'),'utf8'),arv=fs.readFileSync(path.join(raiz,'15-layer-tree-crs-ui.js'),'utf8');
test('a pergunta vem antes de qualquer alteração e "não" não apaga nada',()=>{
  const i=cad.indexOf('function deleteVectorLayer(L,op){'),f=cad.indexOf("undoPush({t:'layer', L, idx:S.layers.indexOf(L),cava2Delete});",i);
  assert(i>0&&f>i);const antes=cad.slice(i,f);
  assert(/cava2Delete&&cava2Delete\.kind!=='output'&&cava2Delete\.design&&!\(op&&op\.semPergunta\)/.test(antes),'só para o desenho; a Recortada (saída) tem a pergunta dela');
  assert(/if\(!confirm\(/.test(antes)&&/return false;/.test(antes));
  assert(!/S\.layers=S\.layers\.filter/.test(antes)&&!/map\.removeLayer/.test(antes),'nada é removido antes da resposta');
});
test('na exclusão de várias camadas marcadas, a mantida não é contada como excluída',()=>{
  assert(/if\(deleteVectorLayer\(n\.o\)===false\)mantidas\+\+;/.test(arv));
  assert(/escolhidas\.length-mantidas/.test(arv));
});
