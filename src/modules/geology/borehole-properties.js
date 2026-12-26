/* Sondagens — propriedades transacionais, cadastro manual e log por MD.
   Metadados editados nunca recalculam um survey ou uma string importada. */
(function(){
  'use strict';
  const api=window.GeoMineGeology=window.GeoMineGeology||{};
  const geometryKeys=new Set(['COTA_BOCA','PROF_M','AZIMUTE','INCLINACAO']);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const copy=v=>v==null?v:JSON.parse(JSON.stringify(v));
  const name=(f,i)=>String(f?.props?.ID_FURO||f?.props?.ID_SPT||f?.props?.FURO||'Furo '+(i+1));
  function isLayer(layer){
    if(layer?.gtype!=='point')return false;
    const geo=layer._geology;
    return geo?.kind==='sondagem'||geo?.kind==='spt'||geo?.importedBoreholes===true;
  }
  function resolveTarget(selection){
    const layers=(S.layers||[]).filter(L=>isLayer(L)&&L.features?.length);
    const explicit=selection?.layer,selected=S.selFeat?.layer;
    const layer=layers.includes(explicit)?explicit:layers.includes(selected)?selected:layers.find(L=>L.id===S.activeId)||layers[0];
    if(!layer)return null;
    const index=layer===explicit?Number(selection.index??selection.idx??0):layer===selected?Number(S.selFeat.idx):0;
    return {layer,index:Number.isInteger(index)&&layer.features[index]?index:0};
  }
  function requireTarget(layer,feature){
    
    if(!(S.layers||[]).includes(layer)||!layer.features.includes(feature))throw new Error('O furo não está mais neste projeto. Reabra suas propriedades.');
    if(typeof canEditLayer==='function'&&!canEditLayer(layer,false))throw new Error('Esta camada não está disponível para edição.');
  }
  function validID(id,layer,feature){
    if(typeof id!=='string'||!id.trim()||id.trim().length>160||/[\x00-\x1f\x7f]/.test(id))throw new Error('Informe um código do furo com 1 a 160 caracteres, sem quebras de linha.');
    id=id.trim();
    if(layer?.features.some(f=>f!==feature&&name(f,0)===id))throw new Error('Já existe um furo com esse código nesta camada.');
    return id;
  }
  function propertyDraft(layer,index){
    const feature=layer?.features?.[index];if(!feature)throw new Error('Furo não encontrado.');
    const original=JSON.stringify(feature.props||{}),originalProps=copy(feature.props||{}),props=copy(originalProps);
    // A assinatura inclui a geometria: não aplicar uma ficha antiga a uma
    // trajetória substituída enquanto a janela estava aberta.
    const geometry=JSON.stringify([feature.geom,feature.zg,feature.boreholeTrace,feature.boreholeSurvey]);
    return {props,feature,commit(values){
      requireTarget(layer,feature);
      if(JSON.stringify(feature.props||{})!==original||JSON.stringify([feature.geom,feature.zg,feature.boreholeTrace,feature.boreholeSurvey])!==geometry)
        throw new Error('O furo mudou durante a edição. Reabra a ficha para revisar a versão atual.');
      let nodes=0;
      const checkValue=(v,depth)=>{if(++nodes>100000||depth>32)throw new Error('Atributos JSON excessivamente complexos.');if(typeof v==='number'&&!Number.isFinite(v))throw new Error('Os atributos devem conter somente números finitos.');if(v&&typeof v==='object')Object.values(v).forEach(x=>checkValue(x,depth+1));};
      checkValue(values,0);
      const next=copy(values),idKey=layer._geology?.kind==='spt'?'ID_SPT':'ID_FURO';
      next[idKey]=validID(next[idKey],layer,feature);
      for(const key of geometryKeys)if(JSON.stringify(next[key])!==JSON.stringify(originalProps[key]))throw new Error('A trajetória é somente leitura nesta ficha. Para alterá-la, importe o collar/survey corrigido ou cadastre um novo furo.');
      if(Object.keys(next).length>512||JSON.stringify(next).length>4*1024*1024)throw new Error('A ficha excede o limite de 512 atributos / 4 MB.');
      for(const [key,value] of Object.entries(next)){
        if(!key||key.length>160||['__proto__','prototype','constructor'].includes(key))throw new Error('Nome de atributo inválido.');
        if(typeof value==='number'&&!Number.isFinite(value))throw new Error(key+': valor numérico inválido.');
        if(key==='DESCRIPTIONS'&&(!Array.isArray(value)||value.some(v=>typeof v!=='string')||Array.isArray(originalProps[key])&&value.length!==originalProps[key].length))
          throw new Error('DESCRIPTIONS deve continuar sendo uma lista de textos, com uma entrada para cada ponto original.');
      }
      feature.props=next;
      layer.fields=layer.fields||[];
      for(const key of Object.keys(next))if(!layer.fields.some(f=>f.name===key))layer.fields.push({name:key,type:typeof next[key]==='number'?'N':'C',length:typeof next[key]==='number'?20:254,decimals:typeof next[key]==='number'?3:0});
      layer._rev=(Number(layer._rev)||0)+1;
      // boreholeSource e tabelas brutas continuam sendo a proveniência original.
      return feature;
    }};
  }
  function modal(title,body,footer){
    document.getElementById('gmBoreholeProperties')?.remove();
    const root=document.createElement('div');root.id='gmBoreholeProperties';root.className='gmgeo-backdrop gm-bhp-backdrop';
    root.innerHTML=`<section class="gmgeo-modal gm-bhp-modal" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header class="gmgeo-head"><h2>${esc(title)}</h2><button class="gmgeo-x" data-close aria-label="Fechar sem salvar">×</button></header><div class="gmgeo-form-body">${body}<p class="gm-bhp-status" role="status"></p></div><footer class="gmgeo-foot">${footer}<button class="tbtn" data-close>Cancelar</button><button class="btn primary" data-apply>Aplicar</button></footer></section>`;
    document.body.appendChild(root);root.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>root.remove());
    root.addEventListener('mousedown',e=>{if(e.target===root)root.remove();});return root;
  }
  function refresh(layer){try{drawLayer(layer);refreshUI();if(typeof propRefresh==='function')propRefresh();}catch(e){console.warn('Sondagem atualizada',e);}}
  function open(selection){
    const target=resolveTarget(selection);if(!target)return openNew();
    const {layer,index}=target,draft=propertyDraft(layer,index),f=draft.feature,idKey=layer._geology?.kind==='spt'?'ID_SPT':'ID_FURO';
    if(!Object.hasOwn(draft.props,idKey))draft.props[idKey]=name(f,index);
    const extraKeys=Object.keys(draft.props).filter(k=>k!==idKey&&!geometryKeys.has(k));
    for(const key of ['STATUS','OBS'])if(!extraKeys.includes(key)&&!Object.hasOwn(draft.props,key)){draft.props[key]='';extraKeys.push(key);}
    const geometry=(f.geom?.[0] instanceof Array?f.geom[0]:f.geom)||[],z=f.zg?.[0]??geometry[2]??f.props?.COTA_BOCA;
    const root=modal('Propriedades do furo — '+name(f,index),`
      <label>Código do furo<input data-id maxlength="160" value="${esc(draft.props[idKey])}"></label>
      <div class="gm-bhp-actions"><button class="tbtn" data-log>Log gráfico e intervalos</button><button class="tbtn" data-core>Testemunhos / RQD</button></div>
      <fieldset><legend>Trajetória preservada · ${esc(layer.crs)}</legend><div class="gmgeo-grid gmgeo-grid3">${[['X / Leste (m)',geometry[0]],['Y / Norte (m)',geometry[1]],['Cota da boca (m)',z],['Profundidade / MD (m)',draft.props.PROF_M],['Azimute inicial (°)',draft.props.AZIMUTE],['Inclinação inicial (°)',draft.props.INCLINACAO]].map(([label,v])=>`<label>${label}<input readonly value="${esc(v??'Não informado')}"></label>`).join('')}</div>
      <p>Coordenadas, profundidade e orientação são somente leitura nesta ficha. Para corrigir a trajetória, reimporte o collar/survey ou a string corrigida, ou cadastre um novo furo. Editar atributos de origem não move a sondagem.</p></fieldset>
      <fieldset><legend>Atributos editáveis</legend><p>Os dados de origem são mantidos separadamente para rastreabilidade. Listas e objetos usam JSON; DESCRIPTIONS contém as descrições dos pontos da string, não uma litologia inferida.</p>
      <div class="gm-bhp-attributes">${extraKeys.map((key,i)=>{const v=draft.props[key],json=v!==null&&typeof v==='object';return `<label>${esc(key)}${json?' (JSON)':''}${json||typeof v==='string'&&v.length>180?`<textarea data-extra="${i}" ${json?'data-json':''}>${esc(json?JSON.stringify(v,null,2):v)}</textarea>`:`<input data-extra="${i}" ${typeof v==='number'?'type="number" step="any"':typeof v==='boolean'?'data-boolean':''} value="${esc(v??'')}">`}</label>`;}).join('')}</div></fieldset>
      <details><summary>Origem e tabelas preservadas</summary><pre>${esc(JSON.stringify({source:f.boreholeSource||'Cadastro no mapa',surveyStations:f.boreholeSurvey?.length||0,tracePoints:f.boreholeTrace?.length||0,tables:(f.boreholeTables||[]).map(t=>({name:t.name,role:t.role,rows:t.rows?.length??t.entries?.length}))},null,2))}</pre></details>`,'');
    const fail=e=>{root.querySelector('.gm-bhp-status').textContent=e.message||String(e);};
    function collect(){
      const next=copy(draft.props);next[idKey]=root.querySelector('[data-id]').value;
      root.querySelectorAll('[data-extra]').forEach(input=>{const key=extraKeys[+input.dataset.extra],original=draft.props[key];
        if(input.hasAttribute('data-json')){try{next[key]=JSON.parse(input.value);}catch(_){throw new Error(key+': JSON inválido.');}}
        else if(typeof original==='number'){if(!input.value.trim()||!Number.isFinite(Number(input.value)))throw new Error(key+': informe um número válido.');next[key]=Number(input.value);}
        else if(typeof original==='boolean'){if(!/^(true|false)$/.test(input.value))throw new Error(key+': use true ou false.');next[key]=input.value==='true';}
        else next[key]=original==null&&input.value===''?original:input.value;
      });return next;
    }
    root.querySelector('[data-apply]').onclick=()=>{try{draft.commit(collect());refresh(layer);root.remove();toast('Atributos do furo atualizados. Trajetória e profundidades preservadas.');selection?.onApplied?.(target);}catch(e){fail(e);}};
    const toLog=mode=>{if(JSON.stringify(collect())!==JSON.stringify(draft.props)&&!window.confirm('Descartar as alterações desta ficha e abrir o log?'))return;root.remove();api.openBoreholeEditor(mode,target);};
    root.querySelector('[data-log]').onclick=()=>{try{toLog('log');}catch(e){fail(e);}};root.querySelector('[data-core]').onclick=()=>{try{toLog('core');}catch(e){fail(e);}};
    return root;
  }
  function openNew(){
    // Reutiliza o cadastro existente na aba Geologia, inclusive ficha de
    // campo, validação de orientação e escolha da posição pelo mapa.
    document.getElementById('gmBoreholeProperties')?.remove();
    return api.arm('sondagem');
  }
  function drawLog(canvas,{layer,feature,rows,isCore}){
    if(!canvas)return;const ctx=canvas.getContext('2d');if(!ctx)return;
    canvas.width=480;canvas.height=720;const w=480,h=720,top=58,bottom=654,left=70,bar=94;
    const rawDepth=api.fieldMapping?.fieldValue?.(layer,feature,'PROF_M')??feature?.props?.PROF_M;
    const depth=Number(rawDepth),validDepth=rawDepth!==null&&rawDepth!==''&&Number.isFinite(depth)&&depth>0;
    ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.fillStyle='#18334c';ctx.font='bold 17px Signika, sans-serif';ctx.fillText(name(feature,0).slice(0,36),20,25);
    ctx.font='12px Signika, sans-serif';ctx.fillText('Profundidade medida ao longo do furo (MD)',20,44);
    if(!validDepth){ctx.fillText('Informe a profundidade do furo para exibir a escala.',20,90);return;}
    const y=md=>top+(bottom-top)*md/depth;
    ctx.strokeStyle='#c6d1db';ctx.fillStyle='#fff';ctx.fillRect(left,top,bar,bottom-top);ctx.strokeRect(left,top,bar,bottom-top);
    ctx.font='11px Signika, sans-serif';ctx.textAlign='right';ctx.fillStyle='#18334c';
    for(let i=0;i<=4;i++){const md=depth*(i/4),at=y(md);ctx.fillText(md.toLocaleString('pt-BR',{maximumFractionDigits:2})+' m',left-8,at+4);ctx.beginPath();ctx.moveTo(left,at);ctx.lineTo(left+bar,at);ctx.stroke();}
    const coreTracks=[['REC_PCT','Rec. %',279,'#29799a'],['RQD_PCT','RQD %',378,'#579545']],coreWidth=88;
    ctx.textAlign='left';let lastLabel=-Infinity,count=0;
    for(const row of rows||[]){const from=Number(row.DE_M),to=Number(row.ATE_M);
      if(row.DE_M==null||row.ATE_M==null||row.DE_M===''||row.ATE_M===''||!Number.isFinite(from)||!Number.isFinite(to)||from<0||to<=from||to>depth+1e-8)continue;
      const lith=String(row.LITOLOGIA||'').trim(),y1=y(from),y2=y(to);count++;
      fillLogBand(ctx,layer,lith,left+1,y1,bar-2,y2-y1);ctx.strokeStyle='#8a9dad';ctx.strokeRect(left,y1,bar,y2-y1);
      const middle=(y1+y2)/2;if(middle-lastLabel>=24){ctx.fillStyle='#18334c';ctx.font='12px Signika, sans-serif';const label=lith||'Sem litologia informada',max=isCore?23:35;ctx.fillText(label.length>max?label.slice(0,max-1)+'…':label,left+bar+12,middle+3,isCore?coreTracks[0][2]-left-bar-18:w-left-bar-18);ctx.font='10px Signika, sans-serif';ctx.fillText(from+'–'+to+' m',left+bar+12,middle+16);lastLabel=middle;}
      if(isCore){for(const [key,,x,c] of coreTracks){const v=row[key];if(v!=null&&v!==''&&Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=100){ctx.fillStyle=c;ctx.fillRect(x,y1,coreWidth*Number(v)/100,Math.max(1,y2-y1));}}}
    }
    if(isCore){
      for(const [,label,x] of coreTracks){
        ctx.font='11px sans-serif';ctx.fillStyle='#18334c';ctx.fillText(label,x,top-7);
        ctx.strokeStyle='#aab8bf';ctx.strokeRect(x,top,coreWidth,bottom-top);
        drawQuarterAxis(ctx,x,top,coreWidth,bottom,100);
      }
    }
    ctx.font='12px Signika, sans-serif';ctx.fillStyle='#18334c';ctx.fillText(count?count+' intervalo(s). Espaços sem dados ficam em branco.':'Sem intervalos. Adicione litologia / descrição na tabela.',20,h-36);
    if(feature?.boreholeSource?.depthBasis==='string-length')ctx.fillText('STR: MD calculada pelo comprimento da string original.',20,h-16);
    else ctx.fillText('A escala mostra MD, não cota ou espessura vertical.',20,h-16);
  }
  function layerActionsHTML(layer){
    if(!isLayer(layer))return '';
    return '<div class="gm-bhp-actions" role="group" aria-label="Ações do furo"><button type="button" class="tbtn gm-vector-action" data-bhp="props" title="Propriedades do furo" aria-label="Propriedades do furo"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4h13v16H7zM4 8h5m-5 5h5m-5 5h5m3-10h5m-5 5h5"/></svg></button><button type="button" class="tbtn gm-vector-action" data-bhp="log" title="Log gráfico" aria-label="Log gráfico"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M4 3v18m0-15h3m-3 5h3m-3 5h3M10 3h10v18H10zm0 6h10m-10 5h10m-10 5 5-5m0 5 5-5"/></svg></button><button type="button" class="tbtn gm-vector-action" data-bhp="core" title="Testemunhos" aria-label="Testemunhos"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="m5 4 14 2v14L5 18zM5 9l14 2M5 14l14 2m-9-11v4m4 2v5"/></svg></button><button type="button" class="tbtn gm-vector-action" data-bhp="new" title="Novo furo" aria-label="Novo furo"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4v14l3 3 3-3V4zm0 3h6m5-1v8m-4-4h8"/></svg></button></div>';
  }
  function bindLayerActions(node,layer){node?.querySelectorAll('[data-bhp]').forEach(button=>button.onclick=()=>{
    const index=S.selFeat?.layer===layer?S.selFeat.idx:0,target={layer,index};
    document.getElementById('lpModal')?.classList.remove('on');
    if(button.dataset.bhp==='new')openNew();else if(button.dataset.bhp==='props')open(target);else api.openBoreholeEditor(button.dataset.bhp,target);
  });}
  const logPositions=new WeakMap();
  const fmtMD=value=>Number(value).toLocaleString('pt-BR',{maximumFractionDigits:2});
  const hatchKey=v=>String(v??'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const geologyHatches=new Map();
  for(const group of HATCH_GROUPS)for(const [id,label] of group.items){
    if(id.startsWith('geo_'))for(const alias of label.split(' / '))geologyHatches.set(hatchKey(alias),id);
  }
  for(const [name,id] of Object.entries({areia:'geo_arenito',argila:'geo_argilito',silte:'geo_siltito',aterro:'geo_solo',
      metacalcario:'geo_calcario','intrusao ignea':'geo_ignea','rocha ignea':'geo_ignea',
      'intercalacao metacalcario/metapeliticas':'geo_metacarbonato_pelito'}))geologyHatches.set(name,id);

  function hatchFor(layer,lith){
    const name=hatchKey(lith),custom=layer?._geology?.logHatches;
    if(custom&&Object.hasOwn(custom,name)&&Object.hasOwn(PATTERN_TPL,custom[name]))return custom[name];
    if(custom&&Object.hasOwn(custom,name)&&custom[name]==='solid')return null;
    const direct=geologyHatches.get(name);
    if(direct)return direct;
    // Only modifiers of an identified rock. A mixture or a unit code needs its own legend.
    const m=name.match(/^(\S+) (?:bandad[oa]|macic[oa]|calcitic[oa]|fin[oa]|alterad[oa]|nao recuperad[oa])$/);
    return m?geologyHatches.get(m[1]):null;
  }
  const hatchTiles=new Map();
  function geologicalTile(id){
    if(hatchTiles.has(id))return hatchTiles.get(id);
    const tpl=PATTERN_TPL[id],c=document.createElement('canvas'),res=3;
    c.width=Math.ceil(tpl.w*res);c.height=Math.ceil(tpl.h*res);
    const p=c.getContext('2d');p.scale(c.width/tpl.w,c.height/tpl.h);
    const svg=new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">'+tpl.b('#263945')+'</svg>','image/svg+xml');
    for(const el of svg.documentElement.children){
      const n=k=>Number(el.getAttribute(k));
      const path=el.localName==='path'?new Path2D(el.getAttribute('d')):new Path2D();
      if(el.localName==='circle')path.arc(n('cx'),n('cy'),n('r'),0,Math.PI*2);
      if(el.localName==='ellipse')path.ellipse(n('cx'),n('cy'),n('rx'),n('ry'),0,0,Math.PI*2);
      if(el.getAttribute('fill')!=='none'){p.fillStyle=el.getAttribute('fill')||'#263945';p.fill(path);}
      if(el.hasAttribute('stroke')){p.strokeStyle=el.getAttribute('stroke');p.lineWidth=n('stroke-width')||1;p.stroke(path);}
    }
    hatchTiles.set(id,c);return c;
  }
  const hatchBrushes=new WeakMap();
  function fillLogBand(ctx,layer,lith,x,y,w,h){
    const id=hatchFor(layer,lith),base=lith?(api.__sectionTest?.lithologyColor(lith)||'#66969e'):'#c3cdd0';
    ctx.fillStyle=base;ctx.fillRect(x,y,w,h);
    if(!id)return;
    let brushes=hatchBrushes.get(ctx);if(!brushes){brushes=new Map();hatchBrushes.set(ctx,brushes);}
    if(!brushes.has(id)){
      const tile=geologicalTile(id),tpl=PATTERN_TPL[id],brush=ctx.createPattern(tile,'repeat');
      brush.setTransform(new DOMMatrix().scale(tpl.w/tile.width,tpl.h/tile.height));brushes.set(id,brush);
    }
    ctx.fillStyle='rgba(255,255,255,.76)';ctx.fillRect(x,y,w,h);
    ctx.fillStyle=brushes.get(id);ctx.fillRect(x,y,w,h);
  }

  function intervalSwatch(node,layer,lith,redraw){
    node.querySelector('[data-lith-key]')?.remove();
    if(!lith)return;
    const key=hatchKey(lith);
    const holder=document.createElement('details');holder.dataset.lithKey='';
    const summary=document.createElement('summary'),tile=document.createElement('canvas');
    tile.width=96;tile.height=50;tile.setAttribute('aria-hidden','true');
    const ctx=tile.getContext('2d');ctx.scale(2,2);fillLogBand(ctx,layer,lith,0,0,48,25);
    summary.append(tile,document.createTextNode('Hachura de '+lith));holder.append(summary);
    const label=document.createElement('label'),select=document.createElement('select');
    label.textContent='Padrão nesta camada';select.setAttribute('aria-label','Hachura de '+lith);
    select.add(new Option('Automático',''));
    select.add(new Option('Sem hachura','solid'));
    for(const group of HATCH_GROUPS){
      if(!group.label)continue;
      const options=document.createElement('optgroup');options.label=group.label;
      for(const [value,text] of group.items)options.append(new Option(text,value));
      select.append(options);
    }
    const overrides=layer._geology.logHatches||{};
    select.value=Object.hasOwn(overrides,key)?overrides[key]:'';
    select.onchange=()=>{
      const entries=new Map(Object.entries(layer._geology.logHatches||{}));
      if(select.value)entries.set(key,select.value);else entries.delete(key);
      layer._geology.logHatches=Object.fromEntries(entries);
      layer._rev=(Number(layer._rev)||0)+1;
      window.GeoMineSessionAutosave?.markDirty?.('Hachura do log litológico');
      redraw();
      const updated=node.querySelector('[data-lith-key]');if(updated){updated.open=true;updated.querySelector('select')?.focus({preventScroll:true});}
    };
    label.append(select);holder.append(label);node.append(holder);
  }

  const assayFields=new WeakMap(), logDepths=new WeakMap();
  const oxideNames={cao:'CaO',mgo:'MgO',sio2:'SiO2',al2o3:'Al2O3',fe2o3:'Fe2O3',k2o:'K2O',na2o:'Na2O',so3:'SO3',tio2:'TiO2',p2o5:'P2O5',mno:'MnO'};
  const gradeNumber=value=>window.GeoMineCompositing.number(value);
  const gradeText=value=>value.toLocaleString('pt-BR',{maximumSignificantDigits:6});
  function assayLogs(feature,depth){
    const choices=[];
    for(const t of feature.boreholeTables||[]){
      if(t.role!=='assay')continue;
      const columns=t.columns||[],mapping=t.map||{},samples=[];
      const add=(from,to,attributes)=>{
        if(Number.isFinite(from)&&Number.isFinite(to)&&from>=0&&to>from&&to<=depth+1e-8)samples.push({from,to,attributes});
      };
      if(t.intervals?.some(r=>r.attributes)){
        for(const r of t.intervals)add(gradeNumber(r.DE_M),gradeNumber(r.ATE_M),r.attributes||{});
      }else for(const row of t.rows||[]){
        const attrs=Object.fromEntries(columns.map((c,i)=>[c,row[i]]));
        add(gradeNumber(attrs[mapping.from]),gradeNumber(attrs[mapping.to]),attrs);
      }
      if(!samples.length)continue;
      samples.sort((a,b)=>a.from-b.from);
      const ignored=new Set(Object.values(mapping)), names=columns.length?columns:Object.keys(samples[0].attributes);
      for(const field of names){
        const key=field.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
        if(ignored.has(field)||/^(ano|year|campanha|campaign|id|fid|holeid|id(furo|amostra)|codigo(amostra)?|amostra|sample(id|no|number)?|lote|batch|from|to|de|ate|dem|atem|azimute|dip|data|date|profundidade|obs|descricao)$/.test(key))continue;
        const label=field.replace(/^(cao|mgo|sio2|al2o3|fe2o3|k2o|na2o|so3|tio2|p2o5|mno)(?=$|[^a-z0-9])/i,match=>oxideNames[match.toLowerCase()]);
        const numeric=samples.some(r=>Number.isFinite(gradeNumber(r.attributes[field]))&&gradeNumber(r.attributes[field])>=0);
        if(!numeric&&!Object.hasOwn(oxideNames,key)&&!samples.some(r=>/^[<>≤≥]\s*[0-9.,]/.test(String(r.attributes[field]??''))))continue;
        choices.push({field,label,table:t.name||'Análises',samples});
      }
    }
    return choices;
  }

  function drawLithologyBands(ctx,layer,records,{top,scale,left,bar,labelWidth}){
    let lastLabel=-Infinity;
    for(const r of records){
      const y=top+scale*r.from,h=scale*(r.to-r.from),mid=y+h/2;
      fillLogBand(ctx,layer,r.lith,left+1,y,bar-2,r.from===r.to?1:h);
      if(mid-lastLabel<15)continue;
      const label=r.lith||r.desc||'Sem descrição';let short=label.slice(0,54);
      while(short&&ctx.measureText(short+'…').width>labelWidth)short=short.slice(0,-1);
      ctx.fillStyle='#344c5d';ctx.fillText(short.length<label.length?short+'…':short,left+bar+5,mid+3);lastLabel=mid;
    }
  }

  // A mesma escala linear que determina o comprimento das barras determina os rótulos.
  function drawQuarterAxis(ctx,left,top,width,bottom,max){
    ctx.save();
    ctx.font='10px sans-serif';ctx.lineWidth=.75;
    const step=width/4;
    const labels=Array.from({length:5},(_,i)=>gradeText(max*(i/4)));
    const twoRows=labels.some((label,i)=>{
      if(i===4)return false;
      const a=ctx.measureText(label).width,b=ctx.measureText(labels[i+1]).width;
      return (i===0?a:a/2)+(i===3?b:b/2)+2>step;
    });
    for(let i=0;i<=4;i++){
      const x=left+step*i;
      if(i>0&&i<4){
        ctx.strokeStyle='rgba(55,78,91,.55)';ctx.setLineDash([2,2]);
        ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,bottom);ctx.stroke();
      }
      ctx.strokeStyle='#526475';ctx.setLineDash([]);
      ctx.beginPath();ctx.moveTo(x,bottom);ctx.lineTo(x,bottom+3);ctx.stroke();
      ctx.textAlign=i===0?'left':i===4?'right':'center';ctx.fillStyle='#354e60';
      ctx.fillText(labels[i],x,bottom+13+(twoRows&&i%2?11:0),step*(twoRows?1.85:1.05));
    }
    ctx.restore();
  }

  function bindGradeLog(section,layer,f,depth,records,points,choices){
    const selector=section.querySelector('[data-assay-field]'),canvas=section.querySelector('canvas');
    const saved=assayFields.get(layer),campaign=layer._geology?.traceStyle;
    let stored=null;
    if(campaign?.mode==='grade')stored=choices.find(c=>JSON.stringify([c.table,c.field])===campaign.field);
    const preferred=choices.find(c=>c.field===saved?.field&&c.table===saved.table)||stored||
      choices.find(c=>/^CaO(?:$|[^a-z0-9])/i.test(c.label))||choices[0];
    for(const [i,c] of choices.entries()){
      const duplicate=choices.some(other=>other!==c&&other.label===c.label);
      selector.add(new Option(duplicate?c.label+' · '+c.table:c.label,String(i),false,c===preferred));
    }
    const width=246,height=267,top=25,bottom=239,scale=(bottom-top)/depth;
    const lithX=37,lithWidth=20,gradeX=125,gradeWidth=115;
    const ratio=Math.min(3,window.devicePixelRatio||1);
    canvas.width=width*ratio;canvas.height=height*ratio;
    const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);
    const prev=section.querySelector('[data-assay-prev]'),next=section.querySelector('[data-assay-next]');
    const info=section.querySelector('[data-assay-value]'),lith=section.querySelector('.gm-hole-entry');
    let field,samples,max,md=logDepths.get(f)??0;
    function formatRange(r){return fmtMD(r.from)+(r.from===r.to?'':' – '+fmtMD(r.to))+' m';}
    function at(r){return r.from<=md&&(md<r.to||md===depth&&md===r.to);}
    function setDepth(value){md=Math.max(0,Math.min(depth,value));logDepths.set(f,md);paint();}
    function move(buttons,rows,index){
      const after=index<0?rows.findIndex(r=>r.from>md):index+1;
      const n=after<0?rows.length:after;
      const before=index<0?n-1:index-1;
      buttons[0].disabled=before<0;buttons[1].disabled=n>=rows.length;
      const go=i=>{const r=rows[i];if(r)setDepth((r.from+r.to)/2);};
      buttons[0].onclick=()=>go(before);buttons[1].onclick=()=>go(n);
    }
    function paint(){
      const i=samples.findIndex(at),j=records.findIndex(r=>points?Math.abs(r.from-md)*scale<1:at(r));
      const sample=samples[i],rock=records[j];
      ctx.clearRect(0,0,width,height);ctx.font='11px sans-serif';ctx.textAlign='left';ctx.fillStyle='#233f50';
      ctx.fillText(points?'Descrição':'Litologia',lithX,14);
      ctx.save();ctx.beginPath();ctx.rect(gradeX,0,gradeWidth,21);ctx.clip();ctx.fillText(field.label,gradeX,14);ctx.restore();
      ctx.textAlign='right';ctx.fillStyle='#526475';
      for(let k=0;k<=4;k++){const y=top+(bottom-top)*k/4;ctx.fillText(fmtMD(depth*k/4),lithX-4,y+4);}
      ctx.textAlign='left';ctx.strokeStyle='#aab8bf';ctx.lineWidth=1;
      ctx.strokeRect(lithX,top,lithWidth,bottom-top);ctx.strokeRect(gradeX,top,gradeWidth,bottom-top);
      drawLithologyBands(ctx,layer,records,{top,scale,left:lithX,bar:lithWidth,labelWidth:gradeX-lithX-lithWidth-9});
      ctx.fillStyle='#157584';
      for(const r of samples)if(r.value!==null){
        const w=Math.max(1,gradeWidth*(r.value/max));
        ctx.fillRect(gradeX,top+r.from*scale,w,(r.to-r.from)*scale);
      }
      drawQuarterAxis(ctx,gradeX,top,gradeWidth,bottom,max);
      ctx.textAlign='left';
      const y=top+md*scale;ctx.strokeStyle='#b55e15';ctx.setLineDash([3,3]);
      ctx.beginPath();ctx.moveTo(lithX,y);ctx.lineTo(gradeX+gradeWidth,y);ctx.stroke();ctx.setLineDash([]);
      const read=sample?.value!=null?gradeText(sample.value):sample?.qualifier||'Sem resultado';
      info.textContent=sample?formatRange(sample)+' · '+field.label+' · '+read:'Sem amostra em '+fmtMD(md)+' m';
      lith.innerHTML=rock?'<strong>'+esc(formatRange(rock))+(rock.lith?' · '+esc(rock.lith):'')+'</strong>'+
        (rock.desc?'<p>'+esc(rock.desc)+'</p>':!rock.lith?'<p>Sem descrição.</p>':''):
        (records.length?'Sem descrição em '+esc(fmtMD(md))+' m.':'Sem descrição litológica cadastrada.');
      intervalSwatch(lith,layer,rock?.lith,paint);
      move([prev,next],samples,i);
      const nav=section.querySelector('[data-lith-nav]');
      if(nav)move(nav.querySelectorAll('button'),records,j);
    }
    function choose(){
      field=choices[selector.selectedIndex];assayFields.set(layer,{field:field.field,table:field.table});
      max=0;
      samples=field.samples.map(r=>{
        const raw=r.attributes[field.field],n=gradeNumber(raw);
        const value=Number.isFinite(n)&&n>=0?n:null;
        if(value!==null)max=Math.max(max,value);
        return {from:r.from,to:r.to,value,qualifier:/^[<>≤≥]\s*[\d.,]/.test(String(raw??''))?String(raw).trim():null};
      });
      const power=10**Math.floor(Math.log10(max||1)),step=[1,2,5,10].find(s=>s*power>=max)||10;
      max=step*power;
      canvas.setAttribute('aria-label','Litologia e '+field.label+' na mesma escala de profundidade. Escala de teor: '+[0,.25,.5,.75,1].map(t=>gradeText(max*t)).join(' · '));
      paint();
    }
    selector.onchange=choose;
    canvas.onclick=e=>{
      const r=canvas.getBoundingClientRect(),y=(e.clientY-r.top)*height/r.height;
      if(y>=top&&y<=bottom)setDepth((y-top)/scale);
    };
    choose();
  }

  function selectedHoleCard(section,layer,index){
    const f=layer.features[index],p=f.props||{},point=f.geom?.[0]||[];
    const number=(value,unit)=>value!=null&&value!==''&&Number.isFinite(+value)?fmtMD(value)+unit:'—';
    const depth=Number(api.fieldMapping?.fieldValue?.(layer,f,'PROF_M')??p.PROF_M);
    const facts=[['Profundidade',number(depth>0?depth:null,' m')],['Cota da boca',number(f.zg?.[0]??p.COTA_BOCA,' m')],
      ['Leste',number(point[0],' m')],['Norte',number(point[1],' m')],['Azimute inicial',number(p.AZIMUTE,'°')],
      ['Inclinação inicial',p.INCLINACAO==null||p.INCLINACAO===''?'—':number(Math.abs(p.INCLINACAO),'°')+(p.INCLINACAO>0?' ↓':p.INCLINACAO<0?' ↑':'')]];
    const records=[];
    for(const row of f.geologyLog||[]){
      if(row.DE_M==null||row.ATE_M==null||row.DE_M===''||row.ATE_M==='')continue;
      const from=Number(row.DE_M),to=Number(row.ATE_M);
      if(!Number.isFinite(from)||!Number.isFinite(to)||from<0||to<=from||to>depth+1e-8)continue;
      const lith=String(row.LITOLOGIA||'').trim(),descriptions=new Set();
      for(const [key,val] of Object.entries({...row.attributes,...row})){
        if(/^(descricao|description|desc|obs|observacao|observacoes|remarks?|comments?)$/.test(key.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase())&&typeof val==='string'&&val.trim()&&val.trim()!==lith)descriptions.add(val.trim());
      }
      records.push({from,to,lith,desc:[...descriptions].join('\n')});
    }
    const points=!records.length&&Array.isArray(p.DESCRIPTIONS)&&p.DESCRIPTIONS.length===f.boreholeTrace?.length;
    if(points)for(const [i,desc] of p.DESCRIPTIONS.entries()){
      const md=f.boreholeTrace[i].md;
      if(typeof desc==='string'&&desc.trim()&&Number.isFinite(md)&&md>=0&&md<=depth)records.push({from:md,to:md,lith:'',desc:desc.trim()});
    }
    records.sort((a,b)=>a.from-b.from);
    const assays=depth>0?assayLogs(f,depth):[];
    section.className='gm-hole-card';
    section.innerHTML='<h3>Furo · '+esc(name(f,index))+'</h3><dl>'+facts.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'+
      '<h4>'+(assays.length?'Litologia e teores':points?'Descrições por profundidade':'Log litológico')+'</h4>'+
      (assays.length?'<label class="gm-assay-field">Teor<select data-assay-field aria-label="Teor"></select></label>'+
        '<small>Profundidade medida (m)</small><canvas></canvas>'+
        '<div class="gm-hole-nav"><button type="button" data-assay-prev aria-label="Amostra anterior">‹</button><strong>Amostra</strong><button type="button" data-assay-next aria-label="Próxima amostra">›</button></div>'+
        '<div class="gm-grade-readout" data-assay-value aria-live="polite"></div>'+
        (records.length?'<div class="gm-hole-nav" data-lith-nav><button type="button" aria-label="Registro anterior">‹</button><strong>Litologia</strong><button type="button" aria-label="Próximo registro">›</button></div>':'')+
        '<div class="gm-hole-entry" aria-live="polite"></div>':depth>0&&records.length?'<small>'+(f.boreholeSource?.depthBasis==='string-length'?'Distância ao longo da trajetória (m)':'Profundidade medida (m)')+'</small><canvas aria-label="Log do furo em escala de profundidade"></canvas><div class="gm-hole-nav"><button type="button" aria-label="Registro anterior">‹</button><small></small><button type="button" aria-label="Próximo registro">›</button></div><div class="gm-hole-entry" aria-live="polite"></div>':
      '<p>'+(depth>0?'Sem descrição litológica cadastrada.':'Profundidade do furo não informada.')+'</p>')+layerActionsHTML(layer);
    if(assays.length){bindGradeLog(section,layer,f,depth,records,points,assays);return;}
    if(!(depth>0&&records.length))return;
    const canvas=section.querySelector('canvas'),ctx=canvas.getContext('2d'),detail=section.querySelector('.gm-hole-entry');
    const [prev,next]=section.querySelectorAll('.gm-hole-nav button');
    const width=242,height=204,top=10,bottom=192,left=46,bar=37,scale=(bottom-top)/depth;
    const ratio=Math.min(3,window.devicePixelRatio||1);
    canvas.width=width*ratio;canvas.height=height*ratio;ctx.scale(ratio,ratio);
    let active=Math.min(logPositions.get(f)??0,records.length-1);
    function display(gap=null){
      const current=records[Math.min(active,records.length-1)];
      if(gap==null)logPositions.set(f,active);
      ctx.clearRect(0,0,width,height);ctx.font='11px sans-serif';
      ctx.textAlign='right';ctx.fillStyle='#526475';
      for(let i=0;i<=4;i++){const y=top+i*(bottom-top)/4;ctx.fillText(fmtMD(i*depth/4),left-5,y+4);}
      ctx.strokeStyle='#9aabb6';ctx.strokeRect(left,top,bar,bottom-top);ctx.textAlign='left';
      drawLithologyBands(ctx,layer,records,{top,scale,left,bar,labelWidth:width-left-bar-8});
      const y=top+scale*current.from,h=scale*(current.to-current.from);
      ctx.strokeStyle='#0e344c';ctx.lineWidth=2;if(gap==null)ctx.strokeRect(left,y,bar,Math.max(1,h));
      else{const lineY=top+gap*scale;ctx.beginPath();ctx.moveTo(left,lineY);ctx.lineTo(left+bar,lineY);ctx.stroke();}
      ctx.lineWidth=1;
      if(gap!=null){
        const nextAt=records.findIndex(r=>r.from>gap);active=nextAt===-1?records.length:nextAt;
        prev.disabled=active===0;next.disabled=active===records.length;
        section.querySelector('.gm-hole-nav small').textContent='Sem registro';
        detail.textContent=fmtMD(gap)+' m · Sem descrição nesta profundidade.';
        prev.onclick=()=>{active--;display();};next.onclick=()=>display();return;
      }
      prev.onclick=()=>{if(active>0){active--;display();}};
      next.onclick=()=>{if(active+1<records.length){active++;display();}};
      prev.disabled=active===0;next.disabled=active===records.length-1;
      section.querySelector('.gm-hole-nav small').textContent=(points?'Ponto ':'Intervalo ')+(active+1)+' de '+records.length;
      const range=fmtMD(current.from)+(points?'':' – '+fmtMD(current.to))+' m';
      detail.innerHTML='<strong>'+esc(range)+(current.lith?' · '+esc(current.lith):'')+'</strong>'+
        (current.desc?'<p>'+esc(current.desc)+'</p>':!current.lith?'<p>Sem descrição.</p>':'');
      intervalSwatch(detail,layer,current.lith,display);
    }
    canvas.onclick=e=>{
      const rect=canvas.getBoundingClientRect(),md=((e.clientY-rect.top)*height/rect.height-top)/scale;
      const i=records.findIndex(r=>points?Math.abs(r.from-md)*scale<=4:r.from<=md&&(md<r.to||md===depth&&md===r.to));
      if(i>=0){active=i;display();}
      else if(md>=0&&md<=depth)display(md);
    };
    display();
  }

  function scalar(v){return v!=null&&['number','boolean','string'].includes(typeof v)&&String(v).trim()!=='';}
  function propertyRecords(f,depth){
    const sources=new Map();
    const put=(id,title,rows)=>{
      const valid=rows.filter(r=>Number.isFinite(r.from)&&Number.isFinite(r.to)&&r.from>=0&&r.to>r.from&&r.to<=depth+1e-8);
      if(valid.length)sources.set(id,{title,rows:valid.sort((a,b)=>a.from-b.from)});
    };
    sources.set('hole',{title:'Furo',rows:[{from:0,to:depth||0,values:f.props||{}}]});
    const interval=r=>({from:gradeNumber(r.DE_M),to:gradeNumber(r.ATE_M),values:{...r.attributes,...r}});
    put('log','Log litológico',(f.geologyLog||[]).map(interval));
    put('core','Testemunhos',(f.coreRuns||[]).map(interval));
    for(const [i,t] of (f.boreholeTables||[]).entries()){
      const id='table/'+(t.name||i),title=t.name||'Intervalos';
      if(t.intervals?.some(r=>r.attributes))put(id,title,t.intervals.map(r=>({from:gradeNumber(r.DE_M),to:gradeNumber(r.ATE_M),values:r.attributes||{}})));
      else put(id,title,(t.rows||[]).map(row=>{
        const values=Object.fromEntries((t.columns||[]).map((c,i)=>[c,row[i]]));
        return {from:gradeNumber(values[t.map?.from]),to:gradeNumber(values[t.map?.to]),values};
      }));
    }
    const survey=f.boreholeSurvey||[];
    put('survey','Survey · a partir da estação',survey.map((s,i)=>({from:s.md,to:survey[i+1]?.md??depth,
      values:{...s.attributes,'Azimute normalizado (°)':s.az,'Inclinação para baixo (°)':s.dip}})));
    return sources;
  }
  function propertyColumn(catalog,descriptor){
    if(!descriptor)return null;
    if(descriptor.column)return descriptor.column;
    const {source,key}=descriptor,lookup=new WeakMap(),categories=new Set();
    let numeric=!/^(id($|_)|holeid$|fid$|c[oó]digo|sample.?id)/i.test(key),min=Infinity,max=-Infinity;
    for(const f of catalog.features){
      const raw=catalog.logs.get(f)?.sources.get(source)?.rows||[];
      const rows=raw.map(r=>{
        const v=r.values[key],label=scalar(v)?String(v).trim():null,n=gradeNumber(v);
        if(label!==null){
          if(!Number.isFinite(n)||/^[-+]?0\d+$/.test(label))numeric=false;
          else{min=Math.min(min,n);max=Math.max(max,n);}
          categories.add(label);
        }
        return {from:r.from,to:r.to,label,n};
      });
      lookup.set(f,rows);
    }
    const labels=[...categories].sort((a,b)=>a.localeCompare(b,'pt-BR',{numeric:true}));
    const colors=new Map(labels.map((label,i)=>[label,'hsl('+Math.round((i*137.508+200)%360)+',62%,'+[43,54,36][Math.floor(i/13)%3]+'%)']));
    // Keep at most the selected column's expanded intervals.
    if(catalog.lastColumn)delete catalog.lastColumn.column;
    catalog.lastColumn=descriptor;
    descriptor.column={lookup,numeric:numeric&&min!==Infinity,min,max,colors};
    return descriptor.column;
  }
  function renderTraceLegend(host,title,rows){
    host.replaceChildren();
    const strong=document.createElement('strong');strong.textContent=title;host.append(strong);
    const list=document.createElement('ul'),more=document.createElement('button');
    more.type='button';more.className='tbtn';more.textContent='Mostrar mais';
    let matches=rows,shown=0;
    function append(){
      for(const [color,text] of matches.slice(shown,shown+40)){
        const li=document.createElement('li'),swatch=document.createElement('i');
        swatch.style.backgroundColor=color;li.append(swatch,document.createTextNode(text));list.append(li);
      }
      shown+=40;more.hidden=shown>=matches.length;
    }
    if(rows.length>40){
      const find=document.createElement('input');find.type='search';find.placeholder='Buscar categoria';find.setAttribute('aria-label','Buscar categoria');
      find.oninput=()=>{matches=rows.filter(r=>r[1].toLowerCase().includes(find.value.toLowerCase()));shown=0;list.replaceChildren();append();};host.append(find);
    }
    more.onclick=append;host.append(list,more);append();
  }

  const campaignCache=new WeakMap(),openCampaigns=new WeakMap();
  const noResult='#9ca8b0',gradeColors=['#440154','#3b528b','#21918c','#5ec962','#fde725'];
  function campaignData(layer){
    let cached=campaignCache.get(layer);
    if(cached&&cached.rev===layer._rev&&cached.features===layer.features)return cached;
    const lithologies=new Set(),fields=new Map(),properties=new Map(),logs=new WeakMap();
    for(const f of layer.features||[]){
      const depth=f.boreholeTrace?.at(-1)?.md??f.props?.PROF_M;
      const rock=(f.geologyLog||[]).map(r=>({from:gradeNumber(r.DE_M),to:gradeNumber(r.ATE_M),lith:String(r.LITOLOGIA||'').trim()}))
        .filter(r=>r.from>=0&&r.to>r.from&&r.to<=depth+1e-8&&r.lith).sort((a,b)=>a.from-b.from);
      for(const r of rock)lithologies.add(r.lith);
      const assays=new Map();
      for(const entry of assayLogs(f,depth)){
        const key=JSON.stringify([entry.table,entry.field]);
        assays.set(key,entry);
        let stat=fields.get(key);
        if(!stat){stat={key,label:entry.label,table:entry.table,min:Infinity,max:-Infinity};fields.set(key,stat);}
        for(const r of entry.samples){
          const v=gradeNumber(r.attributes[entry.field]);
          if(Number.isFinite(v)&&v>=0){stat.min=Math.min(stat.min,v);stat.max=Math.max(stat.max,v);}
        }
      }
      const sources=propertyRecords(f,depth);
      for(const [source,entry] of sources){
        const keys=new Set();
        for(const r of entry.rows)for(const [k,v] of Object.entries(r.values))if(scalar(v))keys.add(k);
        for(const key of keys){
          const id=JSON.stringify([source,key]);
          if(!properties.has(id))properties.set(id,{id,source,key,group:entry.title});
        }
      }
      logs.set(f,{rock,assays,sources});
    }
    cached={rev:layer._rev,features:layer.features,lithologies:[...lithologies].sort((a,b)=>a.localeCompare(b,'pt-BR',{numeric:true})),fields:[...fields.values()].filter(s=>s.min<=s.max),properties:[...properties.values()],logs};
    campaignCache.set(layer,cached);return cached;
  }
  function campaignStyle(layer){
    const catalog=campaignData(layer),config=layer._geology?.traceStyle||{};
    const field=catalog.fields.find(s=>s.key===config.field)||catalog.fields.find(s=>/^CaO(?:$|[^a-z])/i.test(s.label))||catalog.fields[0];
    const prop=catalog.properties.find(p=>p.id===config.property)||catalog.properties.find(p=>p.source==='hole'&&p.key==='PROF_M')||catalog.properties[0];
    const mode=config.mode==='property'&&prop?'property':config.mode==='lith'&&catalog.lithologies.length?'lith':config.mode==='grade'&&field?'grade':'uniform';
    return {catalog,mode,field,prop};
  }
  function bins(s){
    if(s.min===s.max)return [{color:gradeColors[2],lower:s.min,upper:s.max}];
    return gradeColors.map((color,i)=>({color,lower:s.min+(s.max-s.min)*i/5,upper:i===4?s.max:s.min+(s.max-s.min)*(i+1)/5}));
  }
  function rockColor(lith){return api.__sectionTest?.lithologyColor(lith)||'#66969e';}
  function addPlanLineControl(host,layer){
    const card=document.createElement('section');
    card.innerHTML=ppCardHTML('Trajetória no 2D','<div class="gm-plan-options" role="group" aria-label="Trajetória no 2D"></div>');
    const group=card.querySelector('.gm-plan-options');
    group.dataset.planLine=String(layer.id);
    for(const [value,name] of [['solid','Contínua'],['dashed','Tracejada']]){
      const button=document.createElement('button');
      button.type='button';button.className='tbtn';button.dataset.planStyle=value;
      button.setAttribute('aria-label','Linha '+name.toLowerCase());
      button.title='Linha '+name.toLowerCase();
      button.setAttribute('aria-pressed',String(api.boreholePlan.lineStyle(layer)===value));
      const swatch=document.createElement('i');swatch.setAttribute('aria-hidden','true');
      button.append(swatch,name);group.append(button);
      button.onclick=()=>{
        if(!S.layers.includes(layer)||api.boreholePlan.lineStyle(layer)===value)return;
        layer.sym.boreholePlanLine=value;
        for(const sibling of document.querySelectorAll('[data-plan-line]')){
          if(sibling.dataset.planLine!==group.dataset.planLine)continue;
          for(const b of sibling.querySelectorAll('[data-plan-style]'))b.setAttribute('aria-pressed',String(b.dataset.planStyle===value));
        }
        drawLayer(layer);
        window.GeoMineSessionAutosave?.markDirty?.('Trajetória dos furos no 2D');
      };
    }
    host.prepend(card.firstElementChild);
  }
  function bindCampaign(host,layer,panel){
    if(!isLayer(layer)){host.replaceChildren();return;}
    const {catalog,mode,field,prop}=campaignStyle(layer);
    host.classList.add('gm-trace-style');
    host.innerHTML='<label>Colorir os furos em 3D por<select aria-label="Colorir os furos em 3D por" data-trace-mode></select></label>'+
      '<label data-trace-field-wrap>Teor da campanha<select aria-label="Teor da campanha" data-trace-field></select></label><label data-prop-wrap>Propriedade<select aria-label="Propriedade para classificar" data-trace-property></select></label><div data-trace-legend></div>';
    if(panel){
      host.innerHTML=ppCardHTML('Classificação dos furos em 3D',host.innerHTML);
      addPlanLineControl(host,layer);
    }
    const modeEl=host.querySelector('[data-trace-mode]'),fieldEl=host.querySelector('[data-trace-field]');
    for(const [value,label,on] of [['uniform','Cor da camada',true],['lith','Litologia',catalog.lithologies.length],['grade','Teor',catalog.fields.length],['property','Outra propriedade',catalog.properties.length]]){
      const o=new Option(label,value,false,value===mode);o.disabled=!on;modeEl.add(o);
    }
    host.querySelector('[data-trace-field-wrap]').hidden=mode!=='grade';
    for(const f of catalog.fields){const duplicate=catalog.fields.some(q=>q!==f&&q.label===f.label);
      fieldEl.add(new Option(duplicate?f.label+' · '+f.table:f.label,f.key,false,f===field));}
    const propEl=host.querySelector('[data-trace-property]');
    host.querySelector('[data-prop-wrap]').hidden=mode!=='property';
    const groups=new Map();
    for(const p of catalog.properties){
      if(!groups.has(p.group)){const g=document.createElement('optgroup');g.label=p.group;groups.set(p.group,g);propEl.append(g);}
      groups.get(p.group).append(new Option(p.key,p.id,false,p===prop));
    }
    const legend=host.querySelector('[data-trace-legend]');
    if(mode!=='uniform'){
      const column=mode==='property'?propertyColumn(catalog,prop):null,scale=column||field;
      let rows;
      if(mode==='lith')rows=catalog.lithologies.map(l=>[rockColor(l),l]);
      else if(column&&!column.numeric)rows=[...column.colors].map(([text,color])=>[color,text]);
      else rows=bins(scale).map((b,i,all)=>[b.color,b.lower===b.upper?gradeText(b.lower):gradeText(b.lower)+(i===all.length-1?' a ':' a < ')+gradeText(b.upper)]);
      rows.push([noResult,mode==='lith'?'Sem litologia':mode==='grade'?'Sem resultado numérico':'Sem valor']);
      renderTraceLegend(legend,mode==='property'?prop.group+' · '+prop.key:mode==='grade'?field.label:'Litologias',rows);
    }
    function change(){
      const key=fieldEl.value,focusMode=document.activeElement===modeEl;
      layer._geology.traceStyle={mode:modeEl.value,field:key,property:propEl.value};
      if(modeEl.value==='grade'&&key){
        const [table,field]=JSON.parse(key);assayFields.set(layer,{table,field});
      }
      window.GeoMineSessionAutosave?.markDirty?.('Classificação dos furos em 3D');
      if(V3.vecGroup&&S._view==='v3d')v3BuildVectors();
      const inModal=document.getElementById('lpPaneBoreholes');
      if(inModal&&lpLayer===layer&&document.getElementById('lpModal')?.classList.contains('on'))bindCampaign(inModal,layer,true);
      if(activeLayer()===layer)propRefresh();
      const dock=document.querySelector('#propDockContent [data-campaign-controls]');
      const live=panel?inModal:dock;
      live?.querySelector(focusMode?'[data-trace-mode]':(modeEl.value==='property'?'[data-trace-property]':modeEl.value==='grade'?'[data-trace-field]':'[data-trace-mode]'))?.focus({preventScroll:true});
    }
    modeEl.onchange=fieldEl.onchange=propEl.onchange=change;
  }
  function dockCampaign(section,layer,selected){
    const details=document.createElement('details');details.className='gm-campaign';
    details.innerHTML='<summary>Classificação dos furos em 3D</summary><div data-campaign-controls></div>';
    details.open=openCampaigns.get(layer)??!selected;
    details.ontoggle=()=>{if(details.isConnected)openCampaigns.set(layer,details.open);};
    section.prepend(details);bindCampaign(details.lastElementChild,layer,false);
  }
  function collarClassifier(layer){
    if(!isLayer(layer)||!['grade','lith','property'].includes(layer._geology.traceStyle?.mode))return null;
    const {catalog,mode,field,prop}=campaignStyle(layer);
    if(mode==='uniform')return null;
    const column=mode==='property'?propertyColumn(catalog,prop):null;
    const ranges=mode==='grade'?bins(field):column?.numeric?bins(column):null;
    return f=>{
      const log=catalog.logs.get(f);
      if(mode==='lith'){const row=log?.rock.find(r=>r.from===0);return row?rockColor(row.lith):noResult;}
      const assay=log?.assays.get(field?.key);
      const row=(column?column.lookup.get(f):assay?.samples)?.find(r=>r.from===0);
      if(!row)return noResult;
      if(column&&!column.numeric)return column.colors.get(row.label)||noResult;
      const n=column?row.n:gradeNumber(row.attributes[assay.field]);
      return Number.isFinite(n)&&(column||n>=0)?(ranges.find((b,i)=>n<b.upper||i===ranges.length-1)).color:noResult;
    };
  }
  // Intersect each surveyed MD span with the assay or lithology boundaries in one pass.
  function classifiedSpans(layer){
    if(!isLayer(layer)||!['grade','lith','property'].includes(layer._geology.traceStyle?.mode))return null;
    const {catalog,mode,field,prop}=campaignStyle(layer);
    if(mode==='uniform')return null;
    const column=mode==='property'?propertyColumn(catalog,prop):null;
    const ranges=column?.numeric?bins(column):mode==='grade'?bins(field):null;
    return (feature,trace,emit)=>{
      const log=catalog.logs.get(feature),assay=log?.assays.get(field?.key);
      const bands=column?(column.lookup.get(feature)||[]):mode==='lith'?(log?.rock||[]):(assay?.samples||[]);
      let k=0;
      for(let i=1;i<trace.length;i++){
        const a=trace[i-1],b=trace[i];
        if(!Number.isFinite(a.md)||!Number.isFinite(b.md)||b.md<=a.md){emit(i,0,1,noResult);continue;}
        let md=a.md;
        while(md<b.md){
          while(k<bands.length&&bands[k].to<=md)k++;
          const row=bands[k],inside=row&&row.from<=md,stop=Math.min(b.md,row?(inside?row.to:row.from):b.md);
          let color=noResult;
          if(inside&&mode==='lith')color=rockColor(row.lith);
          if(inside&&column&&!column.numeric)color=column.colors.get(row.label)||noResult;
          if(inside&&(mode==='grade'||column?.numeric)){
            const n=column?row.n:gradeNumber(row.attributes[assay.field]);
            if(Number.isFinite(n)&&(column||n>=0))color=(ranges.find((v,j)=>n<v.upper||j===ranges.length-1)).color;
          }
          emit(i,(md-a.md)/(b.md-a.md),(stop-a.md)/(b.md-a.md),color);
          md=stop;
        }
      }
    };
  }

  function syncDockActions(){
    if(typeof document==='undefined')return;
    const dock=document.getElementById('propDockContent')||document.getElementById('propDock');if(!dock)return;
    dock.querySelector('[data-bhp-dock]')?.remove();
    const selected=S.selFeat?.layer,active=(S.layers||[]).find(L=>L.id===S.activeId),layer=isLayer(active)?active:null;
    if(!layer||S.selRaster)return;
    const section=document.createElement('section');section.dataset.bhpDock='';
    const index=selected===layer?S.selFeat.idx:0,feature=layer.features[index];
    if(selected===layer&&active===layer&&feature)selectedHoleCard(section,layer,index);
    else section.innerHTML='<strong>Sondagens</strong>'+layerActionsHTML(layer);
    dockCampaign(section,layer,selected===layer&&!!feature);
    addPlanLineControl(section,layer);
    dock.prepend(section);bindLayerActions(section,layer);
  }
  api.boreholeProperties={open,openNew,isLayer,resolveTarget,layerActionsHTML,bindLayerActions,syncDockActions,drawLog,bindCampaign,classifiedSpans,collarClassifier,__test:{propertyDraft,validID}};
  // A paleta atual usa propDock; propBox continua existindo apenas no shell
  // antigo. Decorar o refresh preserva as demais extensões da paleta.
  if(typeof window.propRefresh==='function'){
    const previous=window.propRefresh;
    window.propRefresh=function(){const result=previous.apply(this,arguments);syncDockActions();return result;};
  }
})();
