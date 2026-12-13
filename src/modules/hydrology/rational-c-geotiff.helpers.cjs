/* Apoio dos testes do GeoTIFF do C (rational-c-geotiff.test.cjs e
   rational-c-geotiff.browser.test.cjs): leitor mínimo de TIFF clássico
   little-endian, sem dependências, para conferir o que o GeoMine grava. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const SRC=path.resolve(__dirname,'../..');
const fonte=arquivo=>fs.readFileSync(path.join(SRC,arquivo),'utf8');
/* Texto de uma função de nível superior de um arquivo de src/ ("function nome(" até a chave que fecha na coluna 0). */
function funcao(texto,nome){
  const inicio=texto.search(new RegExp('^(?:async )?function '+nome+'\\(','m'));
  assert.notEqual(inicio,-1,'função '+nome+' não encontrada');
  const fim=texto.indexOf('\n}',inicio);
  assert.notEqual(fim,-1,'fim da função '+nome+' não encontrado');
  return texto.slice(inicio,fim+2);
}
const TAMANHO={1:1,2:1,3:2,4:4,12:8};
/* Devolve as tags (ASCII como texto, as demais como lista de números), a
   banda como Float32Array e a georreferência já interpretada. */
function leTiff(buffer){
  // ArrayBuffer.isView vale também para o que vem de outro contexto (vm, página do navegador).
  const bytes=ArrayBuffer.isView(buffer)?new Uint8Array(buffer.buffer,buffer.byteOffset,buffer.byteLength):new Uint8Array(buffer);
  const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  assert.equal(dv.getUint16(0,true),0x4949,'TIFF little-endian');assert.equal(dv.getUint16(2,true),42,'TIFF clássico');
  const ifd=dv.getUint32(4,true),quantidade=dv.getUint16(ifd,true),tags=new Map();
  for(let i=0;i<quantidade;i++){
    const o=ifd+2+12*i,tag=dv.getUint16(o,true),tipo=dv.getUint16(o+2,true),n=dv.getUint32(o+4,true);
    assert.ok(TAMANHO[tipo],'tipo de tag '+tipo+' (tag '+tag+')');
    const pos=TAMANHO[tipo]*n<=4?o+8:dv.getUint32(o+8,true),valores=[];
    for(let k=0;k<n;k++)valores.push(tipo<=2?dv.getUint8(pos+k):tipo===3?dv.getUint16(pos+2*k,true):tipo===4?dv.getUint32(pos+4*k,true):dv.getFloat64(pos+8*k,true));
    assert.ok(!tags.has(tag),'tag '+tag+' repetida');
    tags.set(tag,tipo===2?Buffer.from(valores).toString('utf8').replace(/\0$/,''):valores);
  }
  assert.deepEqual([...tags.keys()],[...tags.keys()].sort((a,b)=>a-b),'tags em ordem crescente');
  assert.equal(dv.getUint32(ifd+2+12*quantidade,true),0,'um único diretório de imagem');
  const um=tag=>{const v=tags.get(tag);assert.ok(Array.isArray(v)&&v.length===1,'tag '+tag+' com um valor');return v[0];};
  const largura=um(256),altura=um(257),inicio=um(273);
  assert.equal(um(279),largura*altura*4,'faixa com todas as células em Float32');
  assert.equal(inicio+largura*altura*4<=bytes.length,true,'dados dentro do arquivo');
  const banda=new Float32Array(largura*altura);
  for(let k=0;k<banda.length;k++)banda[k]=dv.getFloat32(inicio+4*k,true);
  const chaves=tags.get(34735)||[],geo={};
  for(let k=4;k+3<chaves.length;k+=4)geo[chaves[k]]=chaves[k+3];
  const escala=tags.get(33550)||[],amarra=tags.get(33922)||[];
  return {tags,banda,largura,altura,
    bandas:um(277),bitsPorAmostra:um(258),formatoDaAmostra:um(339),compressao:um(259),
    noData:tags.has(42113)?Number(tags.get(42113)):null,
    epsg:geo[3072]??geo[2048]??null,projetado:geo[1024]===1,pixelEArea:geo[1025]===1,
    dx:escala[0],dy:escala[1],oeste:amarra[3],norte:amarra[4],
    metadados:tags.get(42112)||''};
}
/* Itens do XML de metadados do GDAL (tag 42112) como {NOME: valor}. */
function metadadosGdal(xml){
  const itens={},texto=v=>v.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&amp;/g,'&');
  for(const m of xml.matchAll(/<Item name="([^"]+)"([^>]*)>([\s\S]*?)<\/Item>/g))itens[m[1]+(/role="description"/.test(m[2])?'@banda':'')]=texto(m[3]);
  return itens;
}
module.exports={SRC,fonte,funcao,leTiff,metadadosGdal};
