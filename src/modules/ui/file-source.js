/* ESCOLHER ARQUIVO SEMPRE NA JANELA DO GEOMINE (25/12/2026: "na janela de opções sempre o mesmo formato e não o nativo").
   No iPad e no iPhone todo <input type=file> abria o menu do sistema (Fototeca, Tirar Foto, Escolher Arquivo). Agora o toque
   abre a mesma janela do Importar e do Abrir projeto: Google Drive ou este aparelho (e Fotos, quando o campo é de imagem).
   O Safari só mostra o menu dele quando o campo aceita imagem ou vídeo, ou não diz o que aceita. Com um tipo que não é
   imagem ele abre direto o app Arquivos: application/octet-stream é o tipo de todo arquivo comum (public.data), e por isso
   nenhum fica apagado na lista. Quem confere a extensão e o conteúdo é o importador, como sempre.
   No computador nada muda: ali o sistema já abre a caixa de arquivos, sem menu. */
(function(root){
'use strict';
const QUALQUER='application/octet-stream',FOTO=/^(image\/(?!tiff)|\.(png|jpe?g|webp|svg|gif|bmp|heic)$)/i;
const nav=root.navigator||{},ios=()=>/iPad|iPhone|iPod/.test((nav.platform||'')+' '+(nav.userAgent||''))||
  /^Mac/.test(nav.platform||'')&&nav.maxTouchPoints>1&&/Safari/.test(nav.userAgent||'')&&!/Chrome|Chromium/.test(nav.userAgent||'');
let direto=0,escolhendo=0;const liberado=new WeakSet();
const tipos=input=>String(input.getAttribute('accept')||'').split(',').map(t=>t.trim()).filter(Boolean);
const campo=el=>el instanceof HTMLInputElement&&el.type==='file'&&!el.webkitdirectory&&!el.disabled?el:null;
// O sistema abre o app Arquivos (ou a biblioteca de fotos). O tipo que o campo pedia volta logo depois.
function abre(input,fotos=false){
 const antes=input.getAttribute('accept'),capta=input.getAttribute('capture');
 input.setAttribute('accept',fotos?'image/*':QUALQUER);input.removeAttribute('capture');liberado.add(input);
 try{HTMLElement.prototype.click.call(input);}
 finally{liberado.delete(input);setTimeout(()=>{antes==null?input.removeAttribute('accept'):input.setAttribute('accept',antes);if(capta!=null)input.setAttribute('capture',capta);},0);}
}
function entrega(input,files){
 const d=new DataTransfer();for(const f of files)d.items.add(f);
 input.files=d.files;
 for(const tipo of ['input','change'])input.dispatchEvent(new Event(tipo,{bubbles:true}));
 return true;
}
function origem(input){
 const T=tipos(input),varios=input.multiple,foto=T.length>0&&T.every(t=>FOTO.test(t)),
  titulo=input.dataset.gmTitulo||(foto?'Escolher imagem':varios?'Escolher arquivos':'Escolher arquivo'),
  // no Drive só aparecem os arquivos que o campo pede; sem extensão pedida, todos
  ext=T.filter(t=>t[0]==='.').map(t=>t.toLowerCase()),serve=nome=>foto?/\.(png|jpe?g|webp|svg)$/i.test(nome):!ext.length||ext.some(e=>nome.toLowerCase().endsWith(e)),
  desiste=()=>{input.dispatchEvent(new Event('cancel',{bubbles:true}));return false;};
 const fim=()=>{escolhendo=Math.max(0,escolhendo-1);};escolhendo++;
 return root.GeoMineProjectOpenSource.open({arquivo:{titulo,varios,fotos:foto?()=>abre(input,true):null,aparelho:()=>abre(input),cancelar:desiste,
  drive:async()=>await root.GeoMineImportSource.pickInDrive({title:titulo,multiple:varios,accept:serve,failure:'Não foi possível abrir o arquivo do Drive: '},files=>{
   S._rasterImportController=null;hideLoad();return entrega(input,files);   // (daqui em diante o aviso de leitura é do importador)
  })||desiste()}}).finally(fim);
}
// Devolve true quando o clique não deve seguir para o seletor do sistema.
function intercepta(input){
 if(!ios()||liberado.has(input))return false;
 if(direto||!root.GeoMineProjectOpenSource){const antes=input.getAttribute('accept');input.setAttribute('accept',QUALQUER);
  setTimeout(()=>antes==null?input.removeAttribute('accept'):input.setAttribute('accept',antes),0);return false;}
 void origem(input);return true;
}
document.addEventListener('click',e=>{const input=campo(e.composedPath?.()[0]||e.target);
 if(input&&intercepta(input)){e.preventDefault();e.stopImmediatePropagation();}},true);
// (um campo criado na hora e fora da página não passa pelo documento)
Object.defineProperty(HTMLInputElement.prototype,'click',{configurable:true,writable:true,value(){
 if(!this.isConnected&&campo(this)&&intercepta(this))return;
 return HTMLElement.prototype.click.call(this);
}});
root.GeoMineFileSource={version:1,ios,escolhendo:()=>escolhendo>0,direto(fn){direto++;try{return fn();}finally{direto--;}}};
})(window);
