/* ============================================================================
   TABELA DE ATRIBUTOS
   ========================================================================== */
async function attachDBFToLayer(L, dbfBuf, cpg){
  const d=parseDBF(dbfBuf, cpg);
  const vivos=d.rows.filter(r=>!r._del);
  // aceita tanto o .dbf íntegro (mesmo número de linhas) quanto o já compactado
  const usa = (d.rows.length===L.features.length) ? d.rows
            : (vivos.length===L.features.length) ? vivos : null;
  if(!usa){
    toast(`.dbf tem ${d.rows.length} registros (${vivos.length} ativos), a camada tem `+
          `${L.features.length} feições — não anexado (é o .dbf de outro shape?)`);
    return false;
  }
  L.fields=d.fields;
  L.features.forEach((f,i)=>f.props=usa[i]||{});
  drawLayer(L); refreshUI();
  toast(`Atributos anexados: ${d.fields.length} campos × ${d.rows.length} registros`);
  return true;
}
function attrFieldTypeLabel(field){
  const code=String(field&&field.type||'C').toUpperCase();
  return ({C:'Texto',N:'Número',F:'Número',L:'Sim/Não',D:'Data',M:'Texto longo'})[code]||code;
}
var attrView=null,attrSyncPending=false;
// Preserve a referência da feição. Uma reordenação da camada pode mudar o índice da linha.
function attrSelection(layer,feature){
  const groups=new Map(),layers=new Map(S.layers.map(l=>[String(l.id),l]));
  const items=S.msel?.items?.length?S.msel.items:S.selFeat?[S.selFeat]:[];
  for(const item of items){
    const l=layers.get(String(item.layerId??item.layer?.id)),idx=item.idx,f=l?.features[idx];
    if(!f||!Number.isInteger(idx))continue;
    if(!groups.has(l))groups.set(l,new Map());
    groups.get(l).set(f,idx);
  }
  if(feature&&!groups.get(layer)?.has(feature))return new Map([[layer,new Map([[feature,layer.features.indexOf(feature)]])]]);
  return groups;
}
function attrSelectionCount(groups){
  let count=0;
  for(const features of groups.values())count+=features.size;
  return count;
}
function openSelectedAttr(){
  const selection=attrSelection();
  openAttr(undefined,selection.size?{selection,activate:true}:{layer:activeLayer()});
}
function attrSelectionChanged(){
  const panel=document.getElementById('attrPanel');
  if(!attrView?.selection||attrSyncPending||!panel?.classList.contains('open'))return;
  attrSyncPending=true;
  queueMicrotask(()=>{
    attrSyncPending=false;
    if(!attrView?.selection||attrView.project!==S.projectId||!panel.classList.contains('open'))return;
    const current=attrSelection(),saved=attrView.selection;
    if(current.size===saved.size&&[...current].every(([l,features])=>{
      const old=saved.get(l);
      return old?.size===features.size&&[...features].every(([f,i])=>old.get(f)===i);
    }))return;
    openAttr(undefined,{layer:activeLayer()||attrView.layer,selection:current});
  });
}
function attrOpenLayer(L,idx){
  if(!S.layers.includes(L))return;
  S.activeId=L.id;S.selRaster=null;
  openAttr(idx,{layer:L});
}
function openAttr(selIdx,options={}){
  const panel=document.getElementById('attrPanel'),body=document.getElementById('attrBody');
  let L=options.layer||activeLayer(),selection=options.selection;
  if(options.featureOnly){
    const f=options.feature||L?.features[selIdx];
    if(!S.layers.includes(L)||!f||!L.features.includes(f)){toast('A feição não está mais disponível.');return;}
    selection=selection||attrSelection(L,f);
  }else if(!selection&&!options.layer&&attrView?.selection&&panel.classList.contains('open')&&
      attrView.project===S.projectId&&(attrView.layer===L||attrView.selection.has(L)))selection=attrView.selection;
  const selected=selection!=null,groups=new Map();
  if(selected){
    for(const [layer,features] of selection){
      if(!S.layers.includes(layer))continue;
      let indices;
      const valid=new Map();
      for(const [f,idx] of features){
        if(layer.features[idx]===f){valid.set(f,idx);continue;}
        if(!indices)indices=new Map(layer.features.map((feat,i)=>[feat,i]));
        if(indices.has(f))valid.set(f,indices.get(f));
      }
      if(valid.size)groups.set(layer,valid);
    }
    if(groups.size&&!groups.has(L))L=groups.keys().next().value;
  }
  if(!L||!S.layers.includes(L)){panel.classList.remove('open');attrView=null;toast('Sem camada ativa');return;}
  const count=attrSelectionCount(groups),mixed=groups.size>1;
  if(selected&&(options.activate||options.featureOnly)){
    S.activeId=L.id;S.selRaster=null;
    if(count===1&&options.featureOnly&&!S.msel?.items?.length){
      const idx=groups.get(L).values().next().value;
      if(S.selFeat?.layer!==L||S.selFeat.idx!==idx)S.selFeat={layer:L,layerId:L.id,idx};
    }
  }
  const focus=document.activeElement;
  if(body.contains(focus)&&focus.isContentEditable)focus.blur();
  attrView={layer:L,project:S.projectId,selection:selected?groups:null};
  body.dataset.lid=String(L.id);body.dataset.featureOnly=String(selected);
  let title;
  if(selected){
    const amount=count.toLocaleString('pt-BR')+(count===1?' feição selecionada':' feições selecionadas');
    const index=count===1?' · #'+groups.get(L).values().next().value:'';
    title=mixed?'Atributos · '+amount+' em '+groups.size+' camadas':'Atributos · '+L.name+' ('+amount+index+')';
  }else{
    const filter=L.attrFilter&&L.attrFilter.enabled!==false&&L.attrFilter.field;
    title='Atributos · '+L.name+' ('+(filter?attrFilterCount(L)+' de ':'')+L.features.length+')';
  }
  document.getElementById('attrTtl').textContent=title;
  const allRows=document.getElementById('attrAllRows');
  allRows.style.display=selected&&!mixed?'':'none';
  allRows.onclick=()=>attrOpenLayer(L,selIdx);
  for(const id of ['btnAddField','btnDeleteFields'])document.getElementById(id).style.display=mixed?'none':'';
  // botão "Recalcular pelo MDT" + seletor de qual MDT usar: aparecem para
  // camadas de drenagem OU qualquer linha com os campos geométricos do terreno
  const bR=document.getElementById('btnAttrRecalc');
  const selM=document.getElementById('attrMDT');
  {
    const ehDren=(typeof edEhDrenagem==='function' && edEhDrenagem(L));
    const temCampos = L.gtype==='line' && (L.fields||[]).some(f=>/^(COTA_INI|COMP_2D|DECL_PCT|DESNIVEL_M)$/.test(f.name));
    const mostra=!mixed&&(ehDren||temCampos);
    if(bR) bR.style.display = mostra ? '' : 'none';
    if(selM){
      if(mostra && typeof drenMDTsDisponiveis==='function'){
        const mdts=drenProjeto.fontes().map(r=>({id:r.id,nome:r.name}));
        if(mdts.length){
          selM.style.display='';
          selM.innerHTML='<option value="">MDT: automático</option>'+
            mdts.map(m=>`<option value="${m.id}">MDT: ${esc(m.nome)}</option>`).join('');
          selM.value = (S.drenMDT!=null? String(S.drenMDT):'');
          selM.onchange=()=>{ const v=selM.value;
            S.drenMDT = v==='' ? null : (v==='hidro'?'hidro':(isFinite(+v)?+v:v)); };
        } else { selM.style.display='none'; }
      } else { selM.style.display='none'; }
    }
  }
  if(mixed){
    body.replaceChildren();
    for(const [layer,features] of groups){
      const section=document.createElement('section'),heading=document.createElement('div');
      heading.className='attrbar';
      const label=document.createElement('b');
      label.textContent=layer.name+' ('+features.size+')';
      const all=document.createElement('button');all.type='button';all.className='tbtn';
      all.textContent='Tabela da camada';all.setAttribute('aria-label','Tabela da camada '+layer.name);
      all.onclick=()=>attrOpenLayer(layer);
      heading.append(label,all);
      const grid=document.createElement('div');
      section.append(heading,grid);body.appendChild(section);
      renderAttrLayer(grid,layer,[...features],undefined);
    }
  }else renderAttrLayer(body,L,selected?[...(groups.get(L)||[])]:null,selIdx);
  panel.classList.add('open');
  if(!selected)attrDestacaSelecao();
}
function renderAttrLayer(body,L,rows,selIdx){
  const featureOnly=rows!=null;
  // Projetos legados podem trazer nomes simples ou somente props. A consulta
  // da feição não pode falhar por uma definição de coluna ausente/incompleta.
  const fields=(Array.isArray(L.fields)?L.fields:[]).map(f=>typeof f==='string'?{name:f,type:'C',length:254}:f).filter(f=>f&&f.name),
    known=new Set(fields.map(f=>f.name)),samples=featureOnly?rows.map(([f])=>f):(L.features||[]).slice(0,200);
  if(featureOnly||!fields.length)for(const f of samples)for(const [name,value] of Object.entries(f?.props||{}))if(!known.has(name)){
    known.add(name);fields.push({name,type:typeof value==='number'?'N':typeof value==='boolean'?'L':'C',length:typeof value==='number'?20:254,decimal:typeof value==='number'?6:0});
  }
  L.fields=fields;
  const somenteLeitura=typeof canEditLayer==='function'&&!canEditLayer(L,false);
  if(L.gtype==='polygon'){if(featureOnly)for(const [f] of rows)autoAreaSyncFeature(L,f);else autoAreaSyncLayer(L);}
  // camada de drenagem: corrige nomes duplicados antes de listar (feições antigas)
  if(L.name && /^Drenagem — /.test(L.name) && typeof drenCorrigeDuplicados==='function'){
    try{ const t=L.name.replace(/^Drenagem — /,''); const n=drenCorrigeDuplicados(L, t);
      if(n){ try{ drawLayer(L); }catch(e){} toast(n+' nome(s) duplicado(s) corrigido(s)'); } }catch(e){}
  }
  const soFID=(L.fields||[]).every(f=>f.name==='FID');
  const banner=soFID&&!featureOnly? `<div style="background:#3a2b12;border:1px solid var(--amber);border-radius:8px;padding:8px 10px;margin:6px 8px;display:flex;gap:10px;align-items:center;font-size:12px">
      ⚠ Esta camada veio <b>sem o .dbf</b> (só a geometria).
      <button class="tbtn" id="attrFixDbf" style="margin-left:auto">📎 Anexar .dbf…</button>
    </div>`:'';
  if(banner){
    setTimeout(()=>{
      const b=document.getElementById('attrFixDbf');
      if(b) b.onclick=()=>{
        const inp=document.createElement('input');
        inp.type='file'; inp.accept='.dbf,.cpg'; inp.multiple=true; inp.style.display='none';
        document.body.appendChild(inp);
        inp.onchange=async()=>{
          const fs=[...inp.files]; inp.remove();
          const fD=fs.find(f=>/\.dbf$/i.test(f.name));
          const fC=fs.find(f=>/\.cpg$/i.test(f.name));
          if(!fD){ toast('Selecione o arquivo .dbf'); return; }
          const ok=await attachDBFToLayer(L, await fD.arrayBuffer(), fC?await fC.text():null);
          if(ok) openAttr();                       // reabre a tabela já com os campos
        };
        inp.click();
      };
    },60);
  }
  const avisoColab=somenteLeitura
    ?'<div class="attr-readonly">🔒 Tabela em modo leitura: a camada está congelada.</div>'
    :'';
  let html=avisoColab+banner+(featureOnly&&rows.length&&!fields.length?'<div class="hint" style="padding:8px">Esta feição não possui atributos.</div>':'')+'<table><thead><tr><th>#</th>'+fields.map(f=>{
    const tipo=attrFieldTypeLabel(f),tam=f.length?' · '+f.length:'';
    return `<th>${esc(f.name)}<br><span title="Tipo DBF: ${esc(String(f.type||'C'))}" style="color:var(--ink-dim);font-weight:400">${esc(tipo)}${tam}</span></th>`;
  }).join('')+'</tr></thead><tbody>';
  const display=(f,fl)=>GeoMineNumberFormat.field(L,fl.name,featureDisplayValue(L,f,fl.name));
  const renderedFeatures=new Map();
  (rows||L.features.map((f,i)=>[f,i])).forEach(([f,i])=>{
    if(!f||(!featureOnly&&!attrFilterMatch(L,f)))return;
    renderedFeatures.set(i,f);
    html+=`<tr data-lid="${esc(String(L.id))}" data-i="${i}" class="${featureOnly||i===selIdx?'sel':''}"><td>${i}</td>`+
      fields.map((fl,fi)=>autoAreaFieldReadOnly(fl)
        ?`<td data-derived-area="1" title="Calculado automaticamente pela geometria" data-fi="${fi}" data-i="${i}">${esc(display(f,fl))}</td>`
        :`<td ${somenteLeitura?'data-readonly="1" title="Somente leitura"':'contenteditable'} data-fi="${fi}" data-i="${i}">${esc(display(f,fl))}</td>`).join('')+'</tr>';
  });
  body.innerHTML=html+'</tbody></table>';
  body.querySelectorAll('td[contenteditable]').forEach(td=>{
    const fld=fields[+td.dataset.fi],feat=renderedFeatures.get(+td.dataset.i),fn=fld?.name;
    let changed=false,editing=false;
    const show=()=>{td.textContent=display(feat,fld);editing=false;changed=false;};
    td.addEventListener('focus',()=>{
      changed=false;editing=true;td.textContent=feat.props?.[fn]??'';
    });
    td.addEventListener('input',()=>{changed=true;});
    td.addEventListener('blur',()=>{try{
      if(!editing||!changed){show();return;}
      if(typeof canEditLayer==='function'&&!canEditLayer(L,false)){canEditLayer(L,true);openAttr();return;}
      if(!S.layers.includes(L)||!L.features.includes(feat)){toast('A feição não está mais disponível.');return;}
      if(!fld||!fn)return;
      let v=td.textContent.trim();
      if(/^(?:N|F|I|B|O|INTEGER|REAL|DOUBLE|FLOAT|NUMBER|NUMERIC)$/i.test(fld.type||'')){
        const text=v.includes(',')?v.replace(/\./g,'').replace(',','.'):v;
        v=v===''?null:Number(text);if(v!==null&&!Number.isFinite(v))v=null;
      }else if(fld.type==='L')v=/^[yYtTvV1]/.test(v);
      if(!feat.props)feat.props={};
      if(!Object.is(feat.props[fn],v)){
        feat.props[fn]=v;L._rev=(+L._rev||0)+1;drawLayer(L);
        if(S._view==='v3d'&&typeof v3Auto==='function')v3Auto();
      }
      show();
    }catch(err){toast('Não foi possível salvar a célula: '+(err.message||err));}});
  });
  body.querySelectorAll('tr[data-i]').forEach(tr=>tr.addEventListener('click',e=>{
    if(e.target.isContentEditable) return; const i=L.features.indexOf(renderedFeatures.get(+tr.dataset.i));if(i<0)return;
    S.selFeat={layer:L, layerId:L.id, idx:i}; S.activeId=L.id;S._grupoDeDestino=null;S._camadaDeDestino=L;
    window.GeoMineBoxSelection?.sync();
    highlightSel(); zoomToSel();
    attrDestacaSelecao();
  }));
  window.GeoMineAttributeSort?.install(L,body,fields,renderedFeatures,featureOnly&&rows.length<=1);
}
document.getElementById('attrClose').onclick=()=>document.getElementById('attrPanel').classList.remove('open');
/* Fechada, a tabela fica com altura zero mas continua na página. Uma célula que
   ficasse em edição manteria o cursor de texto vivo, e o iPad passa a oferecer
   Colar / Selecionar / Formatar por cima dos menus do GeoMine (19/11/2026).
   Fechar por qualquer caminho — botão, Esc, troca de tela — grava a célula e
   solta o cursor. */
(function(){
  const panel=document.getElementById('attrPanel');
  if(!panel||typeof MutationObserver!=='function')return;
  new MutationObserver(()=>{
    if(panel.classList.contains('open'))return;
    attrView=null;
    const active=document.activeElement;
    if(active&&active!==panel&&panel.contains(active)&&typeof active.blur==='function')active.blur();
    const selection=typeof getSelection==='function'?getSelection():null;
    if(selection&&selection.rangeCount&&panel.contains(selection.anchorNode))selection.removeAllRanges();
  }).observe(panel,{attributes:true,attributeFilter:['class']});
})();
(function(){ const b=document.getElementById('btnAttrRecalc'); if(b) b.onclick=attrRecalcMDT; })();
/* recalcula os atributos geométricos (cotas, comprimentos, declividade, zg) de
   TODAS as feições da camada ativa a partir do MDT — corrige, por exemplo,
   linhas quebradas que ficaram sem cota. */
async function attrRecalcMDT(){
  const L=S.layers.find(l=>String(l.id)===document.getElementById('attrBody').dataset.lid);
  const ehDren=(typeof edEhDrenagem==='function' && edEhDrenagem(L));
  const temCampos = L && L.gtype==='line' && (L.fields||[]).some(f=>/^(COTA_INI|COMP_2D|DECL_PCT|DESNIVEL_M)$/.test(f.name));
  if(!L || !(ehDren||temCampos)){ toast('Selecione uma camada de drenagem (ou linha com cotas)'); return; }
  const d=(typeof drenGrade==='function')?drenGrade():null;
  if(!d){ toast('Nenhum MDT disponível — carregue um raster/MDE ou rode o Hidro'); return; }
  let n=0, falhas=0, semCota=0;
  const escolhido=S.drenMDT;
  for(const f of L.features){
    if(!f.geom)continue;
    try{ const G=escolhido!=null&&f.drenObra?
      await drenRecalcularProjeto(L,f,{...f.drenObra,mdt:String(escolhido),comprimento:null,revest:f.props.REVEST}):await drenAplicaGeom(L,f);
      if(G){ n++; if(G.COTA_INI==null && G.COTA_FIM==null) semCota++; }
      else falhas++; }
    catch(e){ falhas++; }
  }
  // TODAS sem cota → os pontos estão fora do MDT escolhido: avisa e não engana
  if(n>0 && semCota===n){
    toast('⚠ Os pontos não caem sobre o MDT selecionado — cotas ficaram vazias. '+
          'Escolha outro MDT no seletor ao lado (o certo cobre a área das feições).', 6000);
  }
  try{ drawLayer(L); }catch(e){}
  refreshUI();
  try{ openAttr(); }catch(e){}                 // reconstrói a tabela com os novos valores
  if(!(n>0 && semCota===n))
    toast(n+' feição(ões) recalculada(s) pelo MDT'+(semCota?` · ${semCota} sem cota (fora do MDT)`:'')+(falhas?` · ${falhas} sem geometria`:''));
}
/* ============================================================================
   CALCULADORA DE CAMPO (nos moldes do QGIS)
   Abre no "+ Campo" da tabela de atributos: cria um campo novo OU atualiza um
   existente, preenchendo com uma expressão avaliada feição a feição.
   Convenção igual à do QGIS: campo entre ASPAS DUPLAS ("NOME"), texto entre
   ASPAS SIMPLES ('sim'). As variáveis de geometria reaproveitam geomValor(),
   o mesmo cálculo que a tabela e o ⓘ já usam — nada de outra conta paralela.
   ========================================================================== */
const FC_FUNCOES={
  'arredondar(x, casas)':'arredondar(', 'abs(x)':'abs(', 'raiz(x)':'raiz(',
  'pot(x, n)':'pot(', 'min(a, b)':'min(', 'max(a, b)':'max(',
  'se(condição, então, senão)':'se(',
  'maiusc(txt)':'maiusc(', 'minusc(txt)':'minusc(', 'titulo(txt)':'titulo(',
  'juntar(a, b, …)':'juntar(', 'texto(x)':'texto(', 'numero(txt)':'numero(',
  'comprimento(txt)':'comprimento(', 'trecho(txt, ini, n)':'trecho(',
  'trocar(txt, de, para)':'trocar(', 'apara(txt)':'apara('
};
/* Conversão numérica previsível para dados brasileiros e internacionais.
   Não usa parseFloat diretamente porque ele aceita lixo no final ("12abc")
   e interpreta "1.234,56" como 1.234. */
function fcNumero(t){
  if(typeof t==='number') return Number.isFinite(t)?t:null;
  let s=String(t??'').trim().replace(/[\s\u00a0]/g,'');
  if(!s) return null;
  const virg=s.lastIndexOf(','), ponto=s.lastIndexOf('.');
  if(virg>=0 && ponto>=0){
    if(virg>ponto) s=s.replace(/\./g,'').replace(',','.');
    else s=s.replace(/,/g,'');
  }else if(virg>=0){
    if(s.indexOf(',')!==virg) return null;
    s=s.replace(',','.');
  }
  if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)) return null;
  const n=Number(s);
  return Number.isFinite(n)?n:null;
}
function fcAmbiente(L,f,i){
  const V=Object.create(null);
  (L.fields||[]).forEach(fd=>{ V[fd.name]=f.props?f.props[fd.name]:null; });
  /* variáveis de geometria — só as que fazem sentido para o tipo da camada */
  geomCamposDe(L.gtype).forEach(k=>{ V[k]=geomValor(L,f,k); });
  V['$X']=V['$X']??geomValor(L,f,'$X'); V['$Y']=V['$Y']??geomValor(L,f,'$Y');
  const z=Array.isArray(f.zg)?f.zg[0]:f.zg;
  V['$Z']=Number.isFinite(+z)?+z:null;
  V['$ID']=i+1; V['$LINHA']=i+1; V['$NFEIC']=(L.features||[]).length;
  V['$CAMADA']=L.name; V['$CRS']=L.crs||S.workCRS;
  V['$VERTICES']=(()=>{ try{ const r=(f.multi&&Array.isArray(f.geom[0][0]))?f.geom:[f.geom];
    return r.reduce((t,q)=>t+q.length,0); }catch(e){ return null; } })();
  return V;
}
const FC_AJUDA={
  arredondar:(x,c)=>{const k=Math.pow(10,c||0);return Math.round((+x)*k)/k;},
  abs:x=>Math.abs(+x), raiz:x=>Math.sqrt(+x), pot:(x,n)=>Math.pow(+x,+n),
  min:(...a)=>Math.min(...a.map(Number)), max:(...a)=>Math.max(...a.map(Number)),
  se:(c,a,b)=>c?a:b,
  maiusc:t=>String(t??'').toUpperCase(), minusc:t=>String(t??'').toLowerCase(),
  titulo:t=>String(t??'').toLowerCase().replace(/(^|\s)\S/g,c=>c.toUpperCase()),
  juntar:(...a)=>a.map(v=>v==null?'':String(v)).join(''),
  texto:x=>x==null?'':String(x),
  numero:fcNumero,
  comprimento:t=>String(t??'').length,
  trecho:(t,i,n)=>String(t??'').substr(Math.max(0,(+i||1)-1), n==null?undefined:+n),
  trocar:(t,de,para)=>String(t??'').split(String(de)).join(String(para)),
  apara:t=>String(t??'').trim()
};
/* Traduz a expressão para JS percorrendo caractere a caractere:
     · texto entre ASPAS SIMPLES é preservado intacto (inclusive um $ dentro);
     · "CAMPO" (aspas duplas) vira leitura do ambiente;
     · $VARIAVEL de geometria/contexto também vira leitura do ambiente — sem
       isto ela seria um identificador livre e estouraria ReferenceError,
       zerando a coluna inteira em silêncio. */
function fcCompila(expr){
  const s=String(expr); let jsExpr='', i=0;
  while(i<s.length){
    const c=s[i];
    if(c==="'"){                                   // literal de texto
      let j=i+1, lit="'";
      while(j<s.length){
        if(s[j]==='\\'){ lit+=s[j]+(s[j+1]||''); j+=2; continue; }
        if(s[j]==="'"){ lit+="'"; j++; break; }
        lit+=s[j]; j++;
      }
      jsExpr+=lit; i=j; continue;
    }
    if(c==='"'){                                   // nome de campo
      const fim=s.indexOf('"', i+1);
      if(fim<0){ jsExpr+=c; i++; continue; }
      jsExpr+='V['+JSON.stringify(s.slice(i+1,fim))+']'; i=fim+1; continue;
    }
    if(c==='$'){                                   // variável de geometria/contexto
      const m=/^\$[A-Za-z_][A-Za-z0-9_]*/.exec(s.slice(i));
      if(m){ jsExpr+='V['+JSON.stringify(m[0])+']'; i+=m[0].length; continue; }
    }
    jsExpr+=c; i++;
  }
  const nomes=Object.keys(FC_AJUDA);
  const corpo='return function(V,$){ const {'+nomes.join(',')+'}=$; return ('+jsExpr+'); };';
  return (new Function(corpo))();
}
/* A expressão da pessoa vira JavaScript (fcCompila) e pode usar tudo o que ele tem.
   A que chega por um assistente (GeoMineOperador) só pode ser conta: campos,
   variáveis $, números, textos, operadores, as funções da lista, Math e métodos de
   número e de texto. Sem isto a calculadora serviria para rodar código no GeoMine
   sem a permissão de "comandos por código". */
const FC_NOMES=new Set([...Object.keys(FC_AJUDA),'true','false','null','undefined','NaN','Infinity','Math','Number','String']);
const FC_METODOS=new Set(('toFixed toPrecision toString toUpperCase toLowerCase trim length slice substring substr replace split join includes startsWith endsWith indexOf lastIndexOf padStart padEnd charAt '+
  'PI E LN2 LN10 SQRT2 abs ceil floor round trunc sign min max sqrt cbrt pow exp log log10 log2 hypot sin cos tan asin acos atan atan2').split(' '));
function fcSoConta(expr){
  const s=String(expr);let i=0,antes='';                 // antes: último símbolo lido, sem contar espaço
  while(i<s.length){
    const c=s[i],resto=s.slice(i);let m;
    if(/\s/.test(c)){i++;continue;}
    if(m=/^'(?:[^'\\\r\n\u2028\u2029]|\\[^\r\n\u2028\u2029])*'/.exec(resto)||/^"[^"]*"/.exec(resto)||/^\$[A-Za-z_][A-Za-z0-9_]*/.exec(resto)||/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(resto)){antes='x';i+=m[0].length;continue;}
    if(m=/^[A-Za-z_][A-Za-z0-9_]*/.exec(resto)){
      if(!(antes==='.'?FC_METODOS:FC_NOMES).has(m[0]))return false;
      antes='x';i+=m[0].length;continue;
    }
    if(m=/^(?:[!=]==?|[<>]=?)/.exec(resto)){               // comparação; dois sinais seguidos seriam << ou >>=
      if(antes==='<'||resto.startsWith('<!--'))return false;
      antes='<';i+=m[0].length;continue;
    }
    // "/" só depois de um valor (senão abriria expressão regular), e nunca comentário; sem ++, -- nem atribuição.
    if(c==='/'?antes!=='x'&&antes!==')'||/^\/[/*]/.test(resto):!'+-*%(),.!&|?:^'.includes(c)||resto.startsWith('++')||resto.startsWith('--'))return false;
    antes=c;i++;
  }
  return true;
}
function fcAvalia(L, expr, tipo){
  const fn=fcCompila(expr);                 // erro de sintaxe estoura aqui
  const out=[]; let erros=0, primeiroErro='';
  (L.features||[]).forEach((f,i)=>{
    let v=null;
    try{ v=fn(fcAmbiente(L,f,i), FC_AJUDA); }
    catch(e){ erros++; if(!primeiroErro)primeiroErro=e.message; v=null; }
    out.push(fcConverte(v,tipo));
  });
  return {valores:out, erros, primeiroErro};
}
function fcConverte(v,tipo){
  if(tipo==='N') return fcNumero(v);
  if(v==null) return '';
  if(typeof v==='boolean') return v?'sim':'não';
  return String(v);
}
/* NUMERAÇÃO AUTOMÁTICA — enumera as feições em ordem crescente segundo um
   critério (ordem da tabela, um campo, ou a posição no terreno). Devolve os
   valores JÁ NA ORDEM DAS FEIÇÕES da camada, para gravar direto. */
function fcChaveOrdem(L,f,i,criterio){
  switch(criterio){
    case 'tabela':   return i;
    case 'oeste':    return fcNumero(geomValor(L,f,'$X'));  // O → L
    case 'leste': { const n=fcNumero(geomValor(L,f,'$X')); return n==null?null:-n; }
    case 'norte': { const n=fcNumero(geomValor(L,f,'$Y')); return n==null?null:-n; } // N → S
    case 'sul':      return fcNumero(geomValor(L,f,'$Y'));
    case 'maior': { const n=fcNumero(geomValor(L,f,L.gtype==='polygon'?'$AREA_M2':'$COMPRIM')); return n==null?null:-n; }
    case 'menor':    return fcNumero(geomValor(L,f,L.gtype==='polygon'?'$AREA_M2':'$COMPRIM'));
    default:         return null;                            // por campo: trata fora
  }
}
function fcNumera(L,o){
  const feats=L.features||[];
  const idx=feats.map((f,i)=>i);
  if(o.criterio==='campo' && o.campo){
    /* Ordena pelo campo: números comparam como número, texto como texto (com
       acento e caixa neutros), para "Área 10" vir depois de "Área 9". */
    const val=i=>feats[i].props?feats[i].props[o.campo]:null;
    const num=fcNumero;
    const naoVazios=feats.map((f,i)=>val(i)).filter(v=>v!=null&&String(v).trim()!=='');
    const todosNum=naoVazios.length>0&&naoVazios.every(v=>num(v)!==null);
    idx.sort((a,b)=>{
      const va=val(a), vb=val(b);
      const vazioA=va==null||String(va).trim()==='', vazioB=vb==null||String(vb).trim()==='';
      if(vazioA&&vazioB) return a-b;
      if(vazioA) return 1;
      if(vazioB) return -1;
      if(todosNum) return num(val(a))-num(val(b));
      return String(va).localeCompare(String(vb),'pt-BR',{numeric:true,sensitivity:'base'});
    });
  }else{
    const k=feats.map((f,i)=>fcChaveOrdem(L,f,i,o.criterio));
    idx.sort((a,b)=>{
      const ka=k[a], kb=k[b];
      if(ka==null&&kb==null) return a-b;
      if(ka==null) return 1;
      if(kb==null) return -1;
      return ka-kb || a-b;                                   // empate: ordem da tabela
    });
  }
  if(o.decrescente) idx.reverse();
  const out=new Array(feats.length);
  idx.forEach((iFeic,pos)=>{
    const n=(+o.inicio||1)+pos*(+o.passo||1);
    let txt=String(Math.round(n));
    if(+o.digitos>0) txt=txt.padStart(+o.digitos,'0');
    out[iFeic]=(o.tipo==='N') ? n : ((o.prefixo||'')+txt+(o.sufixo||''));
  });
  return out;
}

/* Excluir campos atua em todas as feições, mesmo com filtro na tabela. */
function attrDeleteFields(L,names){
  if(!L||!S.layers.includes(L)||!canEditLayer(L,true))return false;
  const removed=new Set(names.filter(n=>(L.fields||[]).some(f=>f.name===n)));
  if(!removed.size)return false;
  const keys=['fields','sym','labelField','labelFields','lbl','attrFilter','attrFilterRules','attrFilterLogic'];
  const state=keys.map(k=>({k,has:Object.prototype.hasOwnProperty.call(L,k),value:structuredClone(L[k])}));
  const values=L.features.map(f=>({f,values:[...removed].map(k=>({k,has:Object.prototype.hasOwnProperty.call(f.props||{},k),value:structuredClone(f.props?.[k])}))}));
  undoPush({t:'attrfieldsdelete',L,state,values});
  attrRetirarColunas(L,removed);
  L._rev=(+L._rev||0)+1;drawLayer(L);refreshUI();
  if(activeLayer()===L)openAttr();
  if(S._view==='v3d'&&typeof v3Auto==='function')v3Auto();
  toast(removed.size+' coluna(s) excluída(s). Use Desfazer para restaurar.');return true;
}
function attrRetirarColunas(L,removed){
  L.fields=L.fields.filter(f=>!removed.has(f.name));
  L.features.forEach(f=>{if(f.props)removed.forEach(k=>delete f.props[k]);});
  if(L.sym&&removed.has(L.sym.field)){L.sym.mode='single';L.sym.field='';L.sym.cats=[];L.sym.classes=[];}
  if(removed.has(L.labelField))L.labelField='';
  if(Array.isArray(L.labelFields))L.labelFields=L.labelFields.filter(n=>!removed.has(n));
  if(L.lbl){
    if(removed.has(L.lbl.fltF)){L.lbl.fltF='';L.lbl.fltV='';}
    if([...removed].some(n=>String(L.lbl.expr||'').includes('"'+n+'"')))L.lbl.expr='';
  }
  if(L.sym?.pt)for(const k of ['rotField','dipField'])if(removed.has(L.sym.pt[k]))L.sym.pt[k]='';
  const filters=[L.attrFilter,...(L.attrFilter?.rules||[]),...(L.attrFilterRules||[])];
  if(filters.some(r=>r&&removed.has(r.field))){L.attrFilter=null;L.attrFilterRules=null;}
}
function attrUndoDeleteFields(a){
  if(!S.layers.includes(a.L)){toast('A camada não está mais no projeto');return;}
  a.state.forEach(s=>{if(s.has)a.L[s.k]=s.value;else delete a.L[s.k];});
  a.values.forEach(({f,values})=>{if(!a.L.features.includes(f))return;
    values.forEach(v=>{if(v.has){f.props=f.props||{};f.props[v.k]=v.value;}else if(f.props)delete f.props[v.k];});
  });
  a.L._rev=(+a.L._rev||0)+1;drawLayer(a.L);refreshUI();
  if(activeLayer()===a.L&&document.getElementById('attrPanel').classList.contains('open'))openAttr();
  if(S._view==='v3d'&&typeof v3Auto==='function')v3Auto();
  toast('Exclusão de colunas desfeita');
}
function attrOpenDeleteFields(){
  const L=S.layers.find(l=>String(l.id)===document.getElementById('attrBody').dataset.lid);
  if(!L||!canEditLayer(L,true))return;
  if(!L.fields?.length){toast('Não há colunas para excluir');return;}
  document.getElementById('attrDeleteModal')?.remove();
  const m=document.createElement('div');m.id='attrDeleteModal';m.className='modal-bg on';
  m.innerHTML='<div class="modal" style="width:min(440px,95vw)"><div class="modal-h"><b>Excluir colunas · '+esc(L.name)+'</b></div><div class="modal-b">'+
    '<div style="max-height:45vh;overflow:auto">'+L.fields.map((f,i)=>'<label style="display:flex;align-items:center;gap:8px;padding:6px"><input type="checkbox" data-field="'+i+'" style="width:auto">'+esc(f.name)+'</label>').join('')+'</div>'+
    '<p>Remove as colunas e seus valores de todas as feições. Classificações, rótulos e filtros que usam esses campos serão ajustados. Pode ser desfeito.</p>'+
    '<div style="display:flex;justify-content:flex-end;gap:8px"><button class="tbtn" data-cancel>Cancelar</button><button class="tbtn" data-delete disabled>Excluir selecionadas</button></div></div></div>';
  document.body.appendChild(m);
  const fields=L.fields.slice();m.querySelector('[data-cancel]').onclick=()=>m.remove();
  m.onchange=()=>{m.querySelector('[data-delete]').disabled=!m.querySelector('input:checked');};
  m.querySelector('[data-delete]').onclick=()=>{
    const names=[...m.querySelectorAll('input:checked')].map(e=>fields[+e.dataset.field].name);
    if(attrDeleteFields(L,names))m.remove();
  };
}
document.getElementById('btnDeleteFields').onclick=attrOpenDeleteFields;
