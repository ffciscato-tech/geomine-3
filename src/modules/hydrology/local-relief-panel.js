(function(root){
'use strict';
const $=id=>document.getElementById(id),panel=document.createElement('div');panel.id='secTPI';panel.className='hsec';
panel.innerHTML=`<h2>TPI <span class="tag">Índice de Posição Topográfica</span></h2>
<div class="hint">Realça calhas e talvegues: cota menos a média da vizinhança. Azul escuro = abaixo da média; claro/laranja = acima. Usa o MDT nativo, sem alterar suas cotas.</div>
<label class="field" for="tpiRaster">MDT</label><select id="tpiRaster"></select><div class="hint" id="tpiSource"></div>
<label class="field" for="tpiFactor">Resolução de trabalho</label><select id="tpiFactor"><option value="1">1 × nativa (0,15 m em MDT de 15 cm)</option><option value="3" selected>3 × nativa (0,45 m em MDT de 15 cm)</option><option value="6">6 × nativa (0,90 m em MDT de 15 cm)</option></select>
<div class="row2"><div><label class="field" for="tpiRadius">Raio da janela (m)</label><input id="tpiRadius" type="number" min="3" max="15" step="0.5" value="6"></div><div><label class="field" for="tpiAmplitude">Amplitude ±A (m)</label><input id="tpiAmplitude" type="number" min="0.01" step="0.1" value="1.2"></div></div>
<label class="field" for="tpiRamp">Cores</label><select id="tpiRamp"><option value="reference">Azul e laranja — referência</option><option value="blues">Somente azuis — Blues</option></select>
<label class="field" for="tpiOpacity">Opacidade</label><input id="tpiOpacity" type="range" min="0" max="1" step="0.05" value="0.9">
<div id="tpiRampLegend" style="height:18px;border-radius:5px;background:linear-gradient(to right,#08306b,#2171b5,#6baed6,#c6dbef,#f7fbff)"></div><div class="hint">−A · fundo da calha — 0 · média local — +A · terreno acima (laranja na rampa de referência)</div>
<button id="tpiApply" class="tbtn" style="width:100%">Visualizar TPI no mapa</button>
<label style="display:flex;gap:8px;margin:12px 0"><input id="tpiFloat" type="checkbox" style="width:auto">Salvar também a banda de valores TPI (Float32, metros)</label>
<button id="tpiExport" class="tbtn" style="width:100%">Exportar TPI azul (GeoTIFF)</button>
<progress id="tpiProgress" max="1" value="0" style="width:100%;display:none"></progress><div class="hout" id="tpiStatus" role="status">O cálculo é feito somente para os tiles visíveis. Sem dado e áreas sem leitura ficam transparentes.</div>
<button id="tpiCancel" class="tbtn" style="display:none">Cancelar exportação</button>`;
(document.getElementById('secWMS')?.parentElement||document.body).appendChild(panel);
let selected=null,exporting=null,context=null;
function status(t){$('tpiStatus').textContent=t;}
function select(){return (S.rasters||[]).find(r=>String(r.id)===$('tpiRaster').value)||null;}
function values(r){return {factor:+$('tpiFactor').value,radius:+$('tpiRadius').value,amplitude:+$('tpiAmplitude').value,ramp:$('tpiRamp').value};}
async function describe(r){if(!r)return;try{const s=await GeoMineLocalRelief.state(r);if(select()!==r)return;const g=s.g,f=+$('tpiFactor').value;$('tpiSource').textContent=`${g.nc} × ${g.nr} células · nativo ${g.cs.toFixed(3)} × ${g.csy.toFixed(3)} m · trabalho ${(g.cs*f).toFixed(3)} × ${(g.csy*f).toFixed(3)} m · ${s.sampler.sourceCRS}`;}catch(e){if(select()===r)$('tpiSource').textContent=e.message;}}
function legend(){ $('tpiRampLegend').style.background=$('tpiRamp').value==='reference'?'linear-gradient(to right,#081d91,#5e75e0,#ffffeb,#f8c070,#b44b0a)':'linear-gradient(to right,#08306b,#2171b5,#6baed6,#c6dbef,#f7fbff)';}
function load(){selected=select();if(!selected)return;const p=GeoMineLocalRelief.parameters(selected);$('tpiFactor').value=p.factor;$('tpiRadius').value=p.radius;$('tpiAmplitude').value=p.amplitude;$('tpiRamp').value=p.ramp;legend();$('tpiOpacity').value=selected.style?.opacity??.9;describe(selected);}
function refresh(){const key=String(S.projectId)+'|'+String(root.GeoMineSessionAutosave?.state?.generation);if(key!==context){exporting?.abort();context=key;selected=null}const previous=$('tpiRaster').value,list=(S.rasters||[]).filter(r=>infoEhCota(r));$('tpiRaster').replaceChildren(new Option('— selecione o MDT —',''),...list.map(r=>new Option(r.name,r.id)));const chosen=list.find(r=>String(r.id)===previous)||list.find(r=>r.id===S.hidro?.sourceRasterId)||list.find(r=>r===rasCur)|| (list.length===1?list[0]:null);$('tpiRaster').value=chosen?.id??'';load();}
async function apply(){const r=select(),p=values(r);if(!r)throw Error('Selecione o MDT.');if(!(p.radius>=3&&p.radius<=15&&p.amplitude>0))throw Error('Use raio entre 3 e 15 m e amplitude maior que zero.');r.style={...r.style,mode:'relevo_local',localRelief:p,opacity:+$('tpiOpacity').value};r.demHD=true;GeoMineLocalRelief.invalidate(r);await GeoMineLocalRelief.state(r);renderRaster(r);demTilesRefresh(r);syncDemTiles(r);refreshUI();describe(r);status('TPI ativo. Tiles calculados em segundo plano · '+GeoMineLocalRelief.failures(r)+' áreas sem leitura.');return r;}
function memorySink(name,maxBytes,gravar){const chunks=[],patches=[];let cursor=0;return {async write(b){if(cursor+b.length>maxBytes)throw Error('Exportação grande: abra no Chrome e selecione uma pasta para gravar por blocos.');chunks.push({offset:cursor,bytes:b.slice()});cursor+=b.length;},async writeAt(position,b){patches.push({position,bytes:b.slice()});},async close(){for(const p of patches){const c=chunks.find(c=>c.offset<=p.position&&c.offset+c.bytes.length>=p.position+p.bytes.length);if(!c)throw Error('Posição inválida na gravação TIFF');c.bytes.set(p.bytes,p.position-c.offset)}const blob=new Blob(chunks.map(c=>c.bytes),{type:'image/tiff'});if(gravar){await gravar(blob,name);return;}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);},async abort(){chunks.length=0;patches.length=0;}};}
async function fileSink(handle){const stream=await handle.createWritable();let position=0;return {async write(data){await stream.write({type:'write',position,data});position+=data.length;},writeAt:(position,data)=>stream.write({type:'write',position,data}),close:()=>stream.close(),abort:()=>stream.abort()};}
function duration(ms){return Math.ceil(ms/1000)+' s';}
async function tpiSinkDrive(name,estimate,gravar){
  const limite=512*1024*1024;
  let directory,handle,writer;
  const key='gm-tpi-'+crypto.randomUUID()+'.tmp';
  const limpar=async()=>{if(handle)await directory.removeEntry(key).catch(()=>{});};
  try{
    directory=await navigator.storage.getDirectory();
    handle=await directory.getFileHandle(key,{create:true});
    writer=await fileSink(handle);
  }catch{
    await limpar();
    if(estimate>limite)throw Error('Sem espaço temporário para este GeoTIFF. Escolha uma pasta no dispositivo.');
    return memorySink(name,limite,gravar);
  }
  return {write:writer.write,writeAt:writer.writeAt,
    async close(){try{await writer.close();await gravar(await handle.getFile(),name);}finally{await limpar();}},
    async abort(){try{await writer.abort();}finally{await limpar();}}
  };
}

let preparandoTPI=false;
async function exportAll(){
 if(preparandoTPI||exporting)return;
 preparandoTPI=true;try{return await exportarTPI();}finally{preparandoTPI=false;}
}
async function exportarTPI(){const r=select();if(!r)throw Error('Selecione o MDT.');const p=values(r);if(!(p.radius>=3&&p.radius<=15&&p.amplitude>0))throw Error('Parâmetros TPI inválidos.');await apply();const s=await GeoMineLocalRelief.state(r),resolution=(s.g.cs*p.factor).toFixed(3).replace(/0+$/,'').replace(/\.$/,''),base=(r.name||'MDT').replace(/[<>:"/\\|?*]/g,'_')+'_TPI_',name=base+(p.ramp==='reference'?'azul_laranja_':'azul_')+resolution+'m.tif',floatName=base+'valores_'+resolution+'m.tif',also=$('tpiFloat').checked,sinks=[];
 const projeto=S.projectId||null;
 const preparou=await escolherDestinoImagem(also?name+' e '+floatName:name,async()=>{
   try{if(also&&root.showDirectoryPicker){const folder=await showDirectoryPicker({mode:'readwrite'});sinks.push({float:false,sink:await fileSink(await folder.getFileHandle(name,{create:true}))},{float:true,sink:await fileSink(await folder.getFileHandle(floatName,{create:true}))});}
 else if(root.showSaveFilePicker&&!also){const h=await showSaveFilePicker({suggestedName:name,types:[{description:'GeoTIFF TPI',accept:{'image/tiff':['.tif']}}]});sinks.push({float:false,sink:await fileSink(h)});}
 else{const estimate=Math.ceil(s.g.nc/p.factor)*Math.ceil(s.g.nr/p.factor)*4*(also?2:1)*1.4;if(estimate>512*1024*1024)throw Error('Para exportar este MDT grande, use o Chrome com gravação direta em arquivo/pasta.');sinks.push({float:false,sink:memorySink(name,512*1024*1024)});if(also)sinks.push({float:true,sink:memorySink(floatName,512*1024*1024)});}
   }catch(e){await Promise.allSettled(sinks.splice(0).map(v=>v.sink.abort()));if(e.name==='AbortError')return false;throw e;}
   return true;
 },async()=>{
   const destino=await destinoDriveImagem(projeto,also?null:name);
   const estimate=Math.ceil(s.g.nc/p.factor)*Math.ceil(s.g.nr/p.factor)*4*(also?2:1)*1.4;
   async function gravar(blob,nome){await gravarImagemDrive(blob,destino.name||nome,destino,controller.signal);}
   try{
     sinks.push({float:false,sink:await tpiSinkDrive(name,estimate,gravar)});
     if(also)sinks.push({float:true,sink:await tpiSinkDrive(floatName,estimate,gravar)});
   }catch(e){await Promise.allSettled(sinks.splice(0).map(v=>v.sink.abort()));throw e;}
   return true;
 });
 if(!preparou)return;
 const controller=exporting=new AbortController(),valid=()=>!controller.signal.aborted&&GeoMineLocalRelief.currentState(s)&&JSON.stringify(GeoMineLocalRelief.parameters(r))===s.params;
 $('tpiProgress').style.display='block';$('tpiCancel').style.display='block';$('tpiExport').disabled=$('tpiApply').disabled=true;
 try{const result=await GeoMineTPIExport.exportGrid({state:s,block:GeoMineLocalRelief.block,sinks,engine:GeoMineLocalReliefEngine,isCurrent:valid,onProgress:q=>{$('tpiProgress').max=q.total;$('tpiProgress').value=q.done;status(`Exportando TPI: ${q.done}/${q.total} blocos · ${duration(q.elapsed)} · restante estimado ${duration(q.eta)} · ${q.failures} áreas sem leitura`);}});status('TPI exportado com pirâmides 2×, 4× e 8× · EPSG:'+result.crs+' · '+result.failures+' áreas sem leitura.');cmdLog('TPI exportado: '+name+'; '+result.tiles+' tiles/overviews; '+result.failures+' áreas sem leitura.','ok');}
 finally{exporting=null;$('tpiCancel').style.display='none';$('tpiApply').disabled=$('tpiExport').disabled=false;}
}
function failure(r,count){if(select()===r&&!exporting)status('TPI ativo · '+count+' áreas sem leitura no MDT; coordenadas no log de Comandos.');}
function run(fn){return ()=>fn().catch(e=>{status(e.name==='AbortError'?'Operação TPI cancelada.':e.message);if(e.name!=='AbortError')cmdLog('TPI: '+e.message,'warn')});}
$('tpiRamp').onchange=legend;legend();$('tpiRaster').onchange=load;$('tpiFactor').onchange=()=>describe(select());$('tpiApply').onclick=run(apply);$('tpiExport').onclick=run(exportAll);$('tpiCancel').onclick=()=>exporting?.abort();$('tpiOpacity').oninput=()=>{const r=select();if(r?.style.mode==='relevo_local'){r.style.opacity=+$('tpiOpacity').value;syncDemTiles(r);const gl=_demGrids.get(String(r.id));gl?.setOpacity(r.style.opacity);}};
const cat=CATS.find(c=>c.id==='hidrologia');if(cat)cat.grupos.push({label:'TPI',it:[{ic:'sombreado',nome:'TPI',desc:'Índice de Posição Topográfica · realce de calhas e talvegues',act:b=>{refresh();ribbonOpen(panel,b,'TPI — Índice de Posição Topográfica');}}]});
root.GeoMineLocalReliefPanel={refresh,apply,exportAll,failure,memorySink};
})(window);
