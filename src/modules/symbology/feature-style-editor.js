/* Editor de aparência de uma única feição; rascunho e prévia locais até Aplicar. */
(function(){
'use strict';
let dialog=null;
const clone=v=>structuredClone(v);
const brush=()=>window.GeoMineFeatureStyleBrush;
const icon='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20h2a3 3 0 0 0 2-5.2 1.6 1.6 0 0 1 1-2.8h2a3 3 0 0 0 3-3C22 6 17.5 2 12 2Z" fill="#eaf2f8" stroke="#173b57" stroke-width="1.4"/><circle cx="7" cy="8" r="1.7" fill="#ef4444"/><circle cx="12" cy="6" r="1.7" fill="#f59e0b"/><circle cx="17" cy="8" r="1.7" fill="#3b82f6"/><circle cx="6" cy="13" r="1.7" fill="#22c55e"/></svg>';
function close(){dialog?.remove();dialog=null;}
function hex(value,fallback='#f5a524'){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 ctx.fillStyle=fallback;try{ctx.fillStyle=String(value||fallback);}catch(_){}
 const color=ctx.fillStyle;
 if(/^#[0-9a-f]{6}$/i.test(color))return color;
 const numbers=color.match(/[\d.]+/g);
 return numbers?.length>=3?'#'+numbers.slice(0,3).map(n=>Math.max(0,Math.min(255,Math.round(+n))).toString(16).padStart(2,'0')).join(''):fallback;
}
function open(L,idx){
 try{
  const B=brush(),f=L?.features?.[idx];
  if(!B||!f||!S.layers.includes(L))throw Error('Selecione uma feição para editar o estilo.');
  if(L.locked||(typeof canEditLayer==='function'&&!canEditLayer(L,false)))throw Error('A camada está congelada ou sem permissão de edição.');
  if(!['point','line','polygon'].includes(L.gtype))throw Error('Este tipo de feição não permite edição de estilo.');
  B.cancel();close();closeFeatMenu();
  B.activate(L,idx,f);
  const initial=B.getStyle(L,idx),draft=clone(initial),project=S.projectId,generation=window.GeoMineSessionAutosave?.state.generation;
  const cad=window.GeoMineDimensions?.isFeature(L,f)?GeoMineDimensions:null;
  const cadInitial=cad?{arrow:f.props.SETA,arrowSize:cad.arrowSizeOf(f.props)}:null;
  const initialStamp=JSON.stringify(initial),point=L.gtype==='point',poly=L.gtype==='polygon',line=L.gtype==='line';
  const bg=document.createElement('div');bg.id='featureStyleModal';bg.className='modal-bg on';dialog=bg;
  const dashField='<label class="field fs-field">Estilo da linha<select data-dash></select></label>';
  bg.innerHTML=`<div class="modal" role="dialog" aria-modal="true" aria-labelledby="featureStyleTitle" style="width:min(460px,95vw)">
    <div class="modal-h">
      <div class="fs-title"><b id="featureStyleTitle">Estilo da feição</b><span class="hint" data-name></span></div>
      <button type="button" class="tbtn" data-close>Fechar</button>
    </div>
    <form id="featureStyleForm" class="modal-b">
      <div class="fs-pair">
        <label class="field fs-color">${poly?'Preenchimento':'Cor'}<input data-color type="color"></label>
        ${line?dashField:'<label class="field fs-color">Contorno<input data-stroke type="color"></label>'}
      </div>
      <div class="fs-measure">
        <label for="featureStyleWeight" class="field">Espessura (px)</label>
        <input id="featureStyleWeight" data-weight type="number" min="0" max="50" step="0.1" required>
      </div>
      ${poly?`<div class="fs-measure">
        <label for="featureStyleOpacity" class="field">Opacidade (%)</label>
        <input data-fill type="number" min="0" max="100" step="1" required>
      </div>
      <div class="fs-pair">
        <div class="fs-field"><label for="featureStyleHatch" class="field">Hachura</label><select id="featureStyleHatch" data-hatch></select></div>
        ${dashField}
      </div>
      <div data-spacing>
        <div class="fs-measure"><label for="featureStyleSpacing" class="field">Espaçamento da hachura</label>
          <input id="featureStyleSpacing" data-hatch-scale type="number" min="0.25" max="8" step="0.25" required></div>
        <div class="fs-measure"><label for="featureStyleHatchWeight" class="field">Espessura do traço da hachura</label>
          <input id="featureStyleHatchWeight" data-hatch-weight type="number" min="0.25" max="8" step="0.25" required></div>
        <div class="fs-measure"><label for="featureStyleAngle" class="field">Direção da hachura</label>
          <input id="featureStyleAngle" data-hatch-angle type="number" min="0" max="180" step="1" required></div>
      </div>`:''}
      ${line?`<div class="fs-pair">
        <label class="field fs-field">Seta<select data-arrow><option value="none">Sem seta</option><option value="open">Aberta</option><option value="filled">Preenchida</option></select></label>
        <label class="field fs-field">Tamanho da seta (${cad?'m':'mm'})<input data-arrow-size ${cad?'type="text" inputmode="decimal"':'type="number" min="0.5" max="20" step="0.5"'} required></label>
      </div>`:''}
      ${point?`<div class="fs-pair">
        <label class="field fs-field">Símbolo<select data-shape></select></label>
        <label class="field fs-field">Tamanho (px)<input data-size type="number" min="6" max="96" step="1" required></label>
        <label class="field fs-field" data-rotation>Rotação (°)<input data-rot type="number" step="1" required></label>
        <label class="field fs-field" data-dip-row>Mergulho (°)<input data-dip type="number" min="0" max="90" step="1"></label>
      </div>`:''}
    </form>
    <div class="fs-footer">
      <div data-error role="alert"></div>
      <div data-preview role="img" aria-label="Prévia do estilo"></div>
      <div class="fs-actions">
        <button type="button" class="tbtn" data-cancel>Cancelar</button>
        <button type="submit" form="featureStyleForm" class="tbtn gm-card-primary" data-apply>Aplicar à feição</button>
      </div>
    </div>
  </div>`;
  document.body.append(bg);
  const $=selector=>bg.querySelector(selector),set=(selector,value)=>{const el=$(selector);if(el)el.value=value;};
  $('[data-name]').textContent=L.name+' · feição '+(idx+1);
  const s=draft.style;
  set('[data-color]',hex(line?s.stroke:s.color));set('[data-stroke]',hex(s.stroke));
  $('[data-color]').setAttribute('aria-label',line?'Cor da linha':poly?'Cor do preenchimento':'Cor do símbolo');
  $('[data-stroke]')?.setAttribute('aria-label','Cor do contorno');
  for(const el of bg.querySelectorAll('input[type=color]'))window.GeoMineCompactColors?.enhance(el);
  set('[data-weight]',s.weight??layerStrokeWeight(L));set('[data-fill]',Math.round((s.fill??0.35)*100));
  GeoMineStyleSliders.enhance(bg);
  if(poly)$('[data-fill]').parentElement.querySelector('input[type=range]').id='featureStyleOpacity';
  if(poly){$('[data-hatch]').innerHTML=hatchOptionsHTML(s.hatch);set('[data-hatch-scale]',s.hatchScale??1);set('[data-hatch-weight]',hatchWeightOf(s.hatchWeight));set('[data-hatch-angle]',hatchAngleOf(s.hatchAngle));GeoMineStyleSliders.enhance(bg);}
  if(!point){
   const dash=$('[data-dash]');
   const options=DASH_OPTS.map(([value,label])=>[value,label]);
   if(!options.some(([value])=>value===(s.dash||'')))options.push([s.dash,'Personalizado']);
   for(const [value,label] of options){const option=document.createElement('option');option.value=value;option.textContent=label;dash.append(option);}
   dash.value=s.dash||'';
  }
  if(line){
   const arrows=window.GeoMineLineArrows?.style(s)||{arrowEnd:'none',arrowSize:3};
   if(cad){
     $('[data-arrow]').replaceChildren(...Object.entries(cad.arrowNames).map(([v,label])=>new Option(label,v)));
   }
   set('[data-arrow]',cad?cadInitial.arrow:arrows.arrowEnd);set('[data-arrow-size]',cad?String(cadInitial.arrowSize).replace('.',','):arrows.arrowSize);
  }
  if(point){
   $('[data-shape]').innerHTML=ptSymOptionsHTML(draft.point.shape);
   set('[data-size]',draft.point.size);set('[data-rot]',draft.point.rot??0);set('[data-dip]',draft.point.dip??'');
  }
  const value=selector=>$(selector).value,num=selector=>+value(selector);
  function collect(){
   if(line){s.stroke=value('[data-color]');if(s.stroke!==hex(initial.style.stroke))s.color=s.stroke;}
   else{s.color=value('[data-color]');s.stroke=value('[data-stroke]');}
   s.weight=num('[data-weight]');
   if(poly){s.fill=num('[data-fill]')/100;s.hatch=value('[data-hatch]');s.hatchScale=num('[data-hatch-scale]');s.hatchWeight=hatchWeightOf(value('[data-hatch-weight]'));s.hatchAngle=hatchAngleOf(value('[data-hatch-angle]'));$('[data-spacing]').style.display=['solid','none',''].includes(s.hatch)?'none':'';}
   if(!point)s.dash=value('[data-dash]');
   if(line&&!cad){s.arrowEnd=value('[data-arrow]');s.arrowSize=num('[data-arrow-size]');}
   if(point){
    const p=draft.point,shape=value('[data-shape]');if(p.shape!==shape)p.params=null;
    p.shape=shape;p.size=num('[data-size]');p.rot=num('[data-rot]');p.dip=value('[data-dip]')===''?null:value('[data-dip]');
    $('[data-rotation]').style.display=PT_SYMS[p.shape]?.oriented?'':'none';$('[data-dip-row]').style.display=PT_SYMS[p.shape]?.dip?'':'none';
   }
   return draft;
  }
  function preview(){
   collect();const safeWeight=Math.max(0,Math.min(12,+s.weight||0)),dash=esc(s.dash||'');
   if(point){const p={...draft.point,size:Math.min(60,draft.point.size),def:PT_SYMS[draft.point.shape]||PT_SYMS.circle};$('[data-preview]').innerHTML=ptSVG(p,s.color,s.stroke,safeWeight);return;}
   let drawing='';
   if(poly){
    const tpl=PATTERN_TPL[s.hatch];
    const hs=Math.max(.25,Math.min(8,+s.hatchScale||1));
    const pattern=tpl?'<defs><pattern id="gmFeatureStyleHatch" width="'+tpl.w*hs+'" height="'+tpl.h*hs+'" patternUnits="userSpaceOnUse"'+hatchRotateAttr(s.hatchAngle)+'><g transform="scale('+hs+')">'+hatchBodyAtSpacing(tpl,s.color,hs,s.hatchWeight)+'</g></pattern></defs>':'';
    drawing=pattern+'<rect x="68" y="12" width="104" height="48" fill="'+(s.hatch==='none'?'none':tpl?'url(#gmFeatureStyleHatch)':s.color)+'" fill-opacity="'+s.fill+'" stroke="'+s.stroke+'" stroke-width="'+safeWeight+'" stroke-dasharray="'+dash+'"/>';
   }else if(cad){
    const size=cad.decimalInput(value('[data-arrow-size]')),span=Math.max(f.props.DIST_M,3*cadInitial.arrowSize,.001);
    if(size>0&&Number.isFinite(size)){
      const g=GeoMineDimensionGeometry.build([0,0],[span,0],[0,0],{height:size/.8,arrow:value('[data-arrow]')});
      for(const part of g.geom){
        const d=part.map(([x,y],i)=>(i?'L':'M')+(42+x*154/span)+' '+(37-y*154/span)).join(' ');
        drawing+='<path d="'+d+'" fill="none" stroke="'+s.stroke+'" stroke-width="'+safeWeight+'"/>';
      }
    }
   }else{
    drawing='<path d="M24 37H216" stroke="'+s.stroke+'" stroke-width="'+safeWeight+'" stroke-dasharray="'+dash+'"/>';
    if(s.arrowEnd!=='none')drawing+='<path d="m200 26 16 11-16 11" fill="'+(s.arrowEnd==='filled'?s.stroke:'none')+'" stroke="'+s.stroke+'" stroke-width="'+Math.max(1,safeWeight)+'"/>';
   }
   const frame=poly?'60 4 120 64':'16 17 210 40';
   $('[data-preview]').innerHTML='<svg viewBox="'+frame+'" width="100%" height="100%" aria-hidden="true">'+drawing+'</svg>';
  }
  bg.querySelectorAll('input,select').forEach(el=>{el.addEventListener('input',preview);el.addEventListener('change',preview);});
  $('[data-close]').onclick=$('[data-cancel]').onclick=()=>{if(dialog===bg)close();};
  bg.querySelector('form').onsubmit=e=>{
   e.preventDefault();
   try{
    if(S.projectId!==project||window.GeoMineSessionAutosave?.state.generation!==generation||!S.layers.includes(L)||L.features[idx]!==f)throw Error('O projeto ou a feição mudou. Abra o estilo novamente.');
    if(JSON.stringify(B.getStyle(L,idx))!==initialStamp)throw Error('O estilo mudou durante a edição. Abra a janela novamente.');
    if(!bg.querySelector('form').reportValidity())return;
    const edited=collect(),next=clone(initial);
    for(const part of ['style','point']){
      if(!edited[part])continue;
      for(const key of changedStyleKeys(formBaseline[part],edited[part]))next[part][key]=edited[part][key];
    }
    let geometry=null;
    if(cad){
      const arrow=value('[data-arrow]'),arrowSize=cad.decimalInput(value('[data-arrow-size]'));
      if(cadInitial.arrow!==f.props.SETA||cadInitial.arrowSize!==cad.arrowSizeOf(f.props))throw Error('As setas desta cota mudaram. Abra o estilo novamente.');
      if(arrow!==cadInitial.arrow||arrowSize!==cadInitial.arrowSize)geometry=cad.resizedDimension(L,f,{arrow,arrowSize});
    }
    B.edit(L,idx,next,geometry);close();toast('Estilo aplicado somente à feição. Ctrl+Z desfaz.');
   }catch(error){$('[data-error]').textContent=error.message||String(error);}
  };
  preview();const formBaseline=clone(draft);return true;
 }catch(error){toast(error.message||String(error));return false;}
}
window.GeoMineFeatureStyleEditor={open,close,icon};
})();
