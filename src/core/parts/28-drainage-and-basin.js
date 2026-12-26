/* ============================================================================
   ÍCONES do módulo HIDRO + DRENAGEM — desenhos distintos e detalhados.
   Convenção do app: traço currentColor (âmbar), contexto cinza #8b949e,
   preenchimento suave via .softamb / .fillamb. Registrados em RIB_SVG.
   ========================================================================== */
(function iconesHidroDren(){
  const A='<svg viewBox="0 0 24 24">', Z='</svg>', g='stroke="#8b949e"';
  const H={};

  /* ----- chuva: nuvem + gotas ----- */
  H.chuva = A+'<path class="softamb" d="M7 13a4 4 0 0 1 .5-8 5 5 0 0 1 9.5 1.5A3.5 3.5 0 0 1 17 13z"/>'+
    '<path '+g+' d="M7 13a4 4 0 0 1 .5-8 5 5 0 0 1 9.5 1.5A3.5 3.5 0 0 1 17 13z"/>'+
    '<path d="M8 16l-1 3M12 16l-1 3M16 16l-1 3" stroke-width="2"/>'+Z;

  /* ----- IDF: eixos + curvas i-d-f decrescentes ----- */
  H.idf = A+'<path '+g+' d="M4 4v16h16"/>'+
    '<path d="M5 7c5 0 6 9 14 10" fill="none"/>'+
    '<path d="M5 10c4 0 6 6 13 7" fill="none" opacity=".7"/>'+
    '<path d="M5 13c3 0 6 4 11 4.5" fill="none" opacity=".45"/>'+Z;

  /* ----- fluxo D8: setas convergindo p/ um canal ----- */
  H.fluxo = A+'<path '+g+' d="M12 3v18"/>'+
    '<path d="M5 6l6 4M19 6l-6 4M6 11l5 4M18 11l-5 4" stroke-width="1.4"/>'+
    '<path class="fillamb" d="M12 21l-2.4-4h4.8z"/>'+Z;

  /* ----- inundação: relevo + lâmina d'água com ondinha ----- */
  H.inundacao = A+'<path '+g+' d="M2 18l5-6 4 4 4-8 7 10z"/>'+
    '<path class="softamb" d="M2 14h20v4H2z"/>'+
    '<path d="M2 15.5c2-1.2 4 1.2 6 0s4 1.2 6 0 4 1.2 6 0" fill="none"/>'+Z;

  /* ----- topografia: curvas de nível aninhadas + cume ----- */
  H.topografia = A+'<path '+g+' d="M3 20c3-3 6-3 9-6s5-6 9-9"/>'+
    '<path d="M5 20c3-2.5 5-2.5 8-5.5s4-5 8-7.5" fill="none" opacity=".6"/>'+
    '<path class="fillamb" d="M20 4l1.4 2.6-2.8 0z"/>'+Z;

  /* ----- dimension: cotas com setas e traço de medida ----- */
  H.dimension = A+'<path '+g+' d="M4 8v8M20 8v8"/>'+
    '<path d="M4 12h16" stroke-width="1.6"/><path d="M7 9l-3 3 3 3M17 9l3 3-3 3" fill="none"/>'+
    '<rect class="softamb" x="9" y="4" width="6" height="4" rx="1"/>'+Z;

  /* ----- drenagem: canaleta em perspectiva com fluxo ----- */
  H.drenagem = A+'<path '+g+' d="M4 6l4 12M20 6l-4 12"/>'+
    '<path class="softamb" d="M8 18h8l-2-12H10z"/>'+
    '<path d="M12 7v9" stroke-dasharray="2 2"/><path class="fillamb" d="M12 19l-2-3h4z"/>'+Z;

  /* ----- bacia: divisor fechado + gota no exutório ----- */
  H.bacia = A+'<path '+g+' d="M12 3c5 1 8 5 7 10-1 4-5 6-9 5S3 13 5 9s4-5 7-6z" stroke-dasharray="3 2"/>'+
    '<path d="M9 10c1 3 3 5 5 6" fill="none"/>'+
    '<path class="fillamb" d="M15 15c1.2 1.4 1.8 2.4 1.8 3a1.8 1.8 0 0 1-3.6 0c0-.6.6-1.6 1.8-3z"/>'+Z;

  /* ----- barramento: reservatório + parede + vale ----- */
  H.barramento = A+'<path class="softamb" d="M2 11h9v8H2z"/><path '+g+' d="M2 11h9"/>'+
    '<path class="fillamb" d="M11 4h3v15h-3z"/><path d="M14 19l3-5 5 5"/><path '+g+' d="M2 19h20"/>'+Z;

  /* ----- tempo de concentração: relógio + gota ----- */
  H.tempoconc = A+'<circle '+g+' cx="9" cy="14" r="6"/><path d="M9 10.5V14l2.6 1.6"/>'+
    '<path class="fillamb" d="M18 3.5c2.1 2.6 3.2 4.3 3.2 5.5a3.2 3.2 0 0 1-6.4 0c0-1.2 1.1-2.9 3.2-5.5z"/>'+Z;

  /* ----- lâmina a partir da chuva: gota grande + nível ----- */
  H.lamina = A+'<path class="softamb" d="M12 3c3.5 4.2 5.5 7 5.5 9.2a5.5 5.5 0 0 1-11 0C6.5 10 8.5 7.2 12 3z"/>'+
    '<path '+g+' d="M12 3c3.5 4.2 5.5 7 5.5 9.2a5.5 5.5 0 0 1-11 0C6.5 10 8.5 7.2 12 3z"/>'+
    '<path d="M7.5 13c1.2-.9 2.3.9 4.5 0s3.3.9 4.5 0" fill="none"/>'+Z;

  /* ----- inundação: encher a partir de um ponto ----- */
  H.inund_ponto = A+'<path '+g+' d="M2 19l4-7 4 5 4-9 6 11z"/><path d="M3 15h17"/>'+
    '<circle class="fillamb" cx="9" cy="15" r="2.4"/>'+Z;
  H.inund_fundo = A+'<path '+g+' d="M2 19l4-7 4 5 4-9 6 11z"/><path d="M3 15h17"/>'+
    '<path d="M9 4v6M6.6 7.6L9 10l2.4-2.4"/><circle class="fillamb" cx="9" cy="16.6" r="1.8"/>'+Z;
  H.inund_tudo = A+'<path '+g+' d="M2 19l4-7 4 5 4-9 6 11z"/><path class="softamb" d="M2 15h20v4H2z"/>'+
    '<path d="M2 15h20"/><path '+g+' d="M2 19h20"/>'+Z;
  H.inund_limpa = A+'<path '+g+' d="M2 19l4-7 4 5 4-9 6 11z"/><path d="M2 15h9"/>'+
    '<path d="M15 12.5l5 5M20 12.5l-5 5" stroke-width="1.9"/>'+Z;

  /* ===== ícones das FEIÇÕES de drenagem (cada tipo é distinto) ===== */
  // dreno: vala trapezoidal com brita (pontinhos)
  H.dren_dreno = A+'<path class="softamb" d="M6 6l3 12h6l3-12z"/><path '+g+' d="M6 6l3 12h6l3-12"/>'+
    '<circle class="fillamb" cx="10" cy="13" r="1"/><circle class="fillamb" cx="13" cy="15" r="1"/><circle class="fillamb" cx="12" cy="11" r="1"/>'+Z;
  // sarjeta: seção triangular junto ao meio-fio
  H.dren_sarjeta = A+'<path '+g+' d="M3 8v10h18"/><path class="softamb" d="M5 18l10-6v6z"/>'+
    '<path class="fillamb" d="M15 12l-10 6"/><path d="M15 12l-10 6" stroke="currentColor"/>'+Z;
  // valeta escavada: terreno com um rasgo trapezoidal (talude/base/talude) e água no fundo
  H.dren_valeta = A+'<path class="softamb" d="M2 7h20v11H2z"/>'+
    '<path '+g+' d="M2 7h6l3 7h2l3-7h6"/>'+
    '<path class="fillamb" d="M8.6 12h6.8l-1.3 3H9.9z"/>'+
    '<path d="M8.6 12h6.8l-1.3 3H9.9z" stroke="currentColor" fill="none"/>'+Z;
  // sarjetão: dois planos convergindo p/ o eixo
  H.dren_sarjetao = A+'<path '+g+' d="M2 8l10 8 10-8"/><path class="softamb" d="M6 11l6 5 6-5-6 3z"/>'+
    '<path d="M12 16v4" stroke-width="1.6"/>'+Z;
  // canaleta: retângulo aberto com fluxo
  H.dren_canaleta = A+'<path '+g+' d="M5 6v12h14V6"/><path class="softamb" d="M7 12h10v6H7z"/>'+
    '<path d="M12 9v9" stroke-dasharray="2 2"/><path class="fillamb" d="M12 20l-2-3h4z"/>'+Z;
  // meio-fio: bloco de guia
  H.dren_meiofio = A+'<path class="softamb" d="M4 10h16v5H4z"/><path '+g+' d="M4 10h16v5H4z"/>'+
    '<path d="M4 15v3M20 15v3M4 10l2-3h12l2 3" fill="none"/>'+Z;
  // manilha: tubo circular (elipse frontal + corpo)
  H.dren_manilha = A+'<ellipse '+g+' cx="8" cy="12" rx="3" ry="6"/><path '+g+' d="M8 6h8M8 18h8"/>'+
    '<ellipse class="softamb" cx="16" cy="12" rx="3" ry="6"/><ellipse cx="16" cy="12" rx="3" ry="6" fill="none" stroke="currentColor"/>'+Z;
  // descida d'água: rápido em degraus
  H.dren_descida = A+'<path '+g+' d="M4 4h5v4h5v4h5v8"/><path class="fillamb" d="M6 6l1.5 2H4.5z"/>'+
    '<path d="M9 10l1.5 2H7.5zM14 14l1.5 2h-3z" class="fillamb"/>'+Z;
  // dissipador: bacia com blocos de amortecimento
  H.dren_dissipador = A+'<path '+g+' d="M3 9v9h18V9"/><path class="softamb" d="M3 14h18v4H3z"/>'+
    '<rect class="fillamb" x="7" y="11" width="2" height="4"/><rect class="fillamb" x="11" y="11" width="2" height="4"/><rect class="fillamb" x="15" y="11" width="2" height="4"/>'+Z;
  // bueiro: tubo passando sob aterro
  H.dren_bueiro = A+'<path class="softamb" d="M2 8c4-4 16-4 20 0v3H2z"/><path '+g+' d="M2 11c4-4 16-4 20 0"/>'+
    '<ellipse '+g+' cx="12" cy="16" rx="4" ry="3"/><path d="M8 16h8" opacity=".5"/>'+Z;
  // talvegue: linha de fundo de vale com setinha
  H.dren_talvegue = A+'<path '+g+' d="M4 5l8 14 8-14"/><path d="M8 8l4 7 4-7" opacity=".5"/>'+
    '<path class="fillamb" d="M12 19l-2-3h4z"/>'+Z;
  // divisor: crista com águas p/ os dois lados
  H.dren_divisor = A+'<path '+g+' d="M12 4v16"/><path d="M12 8L6 14M12 8l6 6M12 13l-4 4M12 13l4 4" stroke-dasharray="2 2"/>'+
    '<path class="fillamb" d="M12 4l-2.2 3.6h4.4z"/>'+Z;

  // leira / camalhão: cordão trapezoidal elevado + fluxo que é desviado ao chegar nele
  H.dren_leira = A+'<path class="softamb" d="M4 18l4-8h8l4 8z"/><path '+g+' d="M4 18l4-8h8l4 8"/>'+
    '<path d="M2 7h7" stroke-dasharray="2 2"/><path class="fillamb" d="M9 7l-2.4-1.6v3.2z"/>'+
    '<path d="M22 7h-6" stroke-dasharray="2 2"/><path class="fillamb" d="M16 7l2.4-1.6v3.2z"/>'+Z;

  try{ if(typeof RIB_SVG==='object') Object.keys(H).forEach(k=>{ RIB_SVG[k]=H[k]; }); }catch(e){}
  try{ if(typeof EDI==='object'){} }catch(e){}
  window.HIDRO_ICONS=H;
})();

/* ===== MÓDULO DRENAGEM ===== */
/* ============================================================================
   DRENAGEM — feições lineares de drenagem (drenos, sarjetas, manilhas,
   canaletas, meio-fio, descidas, dissipadores, bueiros) com:
     • biblioteca de tipos, cada um com sua simbologia e seção padrão;
     • desenho por toque; ao concluir, a feição CARREGA os dados geométricos
       do MDT carregado — cota inicial, cota final, comprimento 2D/3D,
       desnível e declividade média em % e em graus;
     • dimensionamento hidráulico (Manning) e desenho da SEÇÃO transversal,
       usando a declividade de fundo informada para cada trecho.
   ========================================================================== */

/* --- biblioteca de tipos de feição --------------------------------------- */
var DREN_TIPOS = {
  dreno:      {nome:'Dreno',            cor:'#0a5f4e', dash:'',          w:0.6, secao:'trap', desc:'Dreno de fundo / vala drenante — coleta e conduz água subterrânea ou de fundo de vala; seção trapezoidal.'},
  sarjeta:    {nome:'Sarjeta',          cor:'#8a4b00', dash:'',          w:0.7, secao:'tri',  desc:'Sarjeta de via — canal triangular junto ao meio-fio que conduz a água da pista até a boca-de-lobo.'},
  valeta:     {nome:'Valeta',           cor:'#6b5a12', dash:'',          w:0.7, secao:'trapV',rev:'Terra', desc:'Valeta escavada — canal em solo ao longo das vias de acesso e estradas de mina; drenagem padrão dos acessos, que são temporários e não se revestem. Seção trapezoidal em terra. Em rampas íngremes (>~5%) a água ganha velocidade erosiva: quebre a energia com soleiras/degraus ou lance em bueiros a intervalos curtos.'},
  sarjetao:   {nome:'Sarjetão',         cor:'#7a3b00', dash:'3 1.5',     w:0.9, secao:'tri',  desc:'Sarjetão — canal maior no encontro de pistas ou em greides baixos, para vazões concentradas.'},
  canaleta:   {nome:'Canaleta',         cor:'#123a6b', dash:'',          w:0.7, secao:'ret',  desc:'Canaleta de concreto — seção retangular, drenagem de plataforma, banqueta ou pé de talude.'},
  meiofio:    {nome:'Meio-fio',         cor:'#3a3f47', dash:'',          w:0.5, secao:'nen',  desc:'Meio-fio / guia — delimita a pista e direciona o escoamento superficial para a sarjeta.'},
  manilha:    {nome:'Manilha',          cor:'#4a2a6b', dash:'5 3',       w:0.8, secao:'circ', desc:'Manilha / tubo — conduto enterrado de seção circular (rede de águas pluviais).'},
  descida:    {nome:"Descida d'água",   cor:'#7a1515', dash:'2 2.5',     w:0.8, secao:'ret',  desc:"Descida d'água — conduz a água talude abaixo em rápido ou degraus, evitando erosão do talude."},
  dissipador: {nome:'Dissipador',       cor:'#6b1447', dash:'1.5 1.5',   w:0.9, secao:'ret',  desc:'Dissipador de energia — bacia ou blocos que reduzem a velocidade da água na saída de um conduto.'},
  bueiro:     {nome:'Bueiro / BSTC',    cor:'#3a2a00', dash:'7 3',       w:1.0, secao:'circ', desc:'Bueiro (tubular BSTC ou celular BSCC) — travessia sob aterro/estrada.'},
  talvegue:   {nome:'Talvegue',         cor:'#0a4a3a', dash:'4 3',       w:0.6, secao:'nen',  desc:'Talvegue — linha natural de fundo de vale por onde a água escoa; referência para lançamento.'},
  divisor:    {nome:'Divisor',          cor:'#5a3a00', dash:'8 3 1.5 3', w:0.6, secao:'nen',  desc:'Divisor de águas / crista — limita a bacia de contribuição; separa águas para lados opostos.'},
  leira:      {nome:'Leira',            cor:'#6b4a1a', dash:'6 2 1 2',   w:0.9, secao:'leira', rev:'Terra', desc:'Leira / camalhão — cordão de solo ou estéril elevado, executado ao longo de bermas, praças e estradas de mina para BARRAR ou DIRECIONAR o escoamento superficial (não conduz em canal, desvia o fluxo). Útil como divisor construído e para conduzir a água até valetas, bueiros ou bacias. Em greides longos, associe a saídas periódicas para não concentrar vazão erosiva.'},
};
/* seções: tri=triangular, trap=trapezoidal, ret=retangular, circ=circular, nen=sem seção */
var DREN_SECAO_PAD = {
  tri:  {tipo:'tri',  z1:3, z2:3, y:0.15},                 // taludes 1V:3H, lâmina 15 cm
  trap: {tipo:'trap', b:0.40, z1:1, z2:1, y:0.40},         // base 40 cm, taludes 1:1
  trapV:{tipo:'trap', b:0.40, z1:1.5, z2:1.5, y:0.50},     // valeta escavada: base 40 cm, taludes 1V:1,5H, prof. 50 cm
  ret:  {tipo:'ret',  b:0.40, y:0.40},                     // 40×40 cm
  circ: {tipo:'circ', D:0.60},                             // Ø 600 mm
  leira:{tipo:'leira', b:0.60, z1:1.5, z2:1.5, h:0.60},    // cordão/camalhão: base 60 cm, taludes 1V:1,5H, altura 60 cm
  nen:  {tipo:'nen'},
};
var DREN_MANNING = {                                        // n de Manning por revestimento
  'Concreto liso':0.013, 'Concreto rugoso':0.017, 'Terra':0.025,
  'Terra com vegetação':0.035, 'Enrocamento (rip-rap)':0.030, 'Gabião':0.027, 'PVC/PEAD':0.011,
};
/* velocidade máxima ADMISSÍVEL (não erosiva) por revestimento — m/s.
   Faixas usuais de projeto (DNIT/manuais de drenagem); solo depende muito
   do tipo, por isso a terra fica conservadora.                            */
var DREN_VADM = {
  'Concreto liso':6.0, 'Concreto rugoso':5.0, 'Terra':1.5,
  'Terra com vegetação':1.8, 'Enrocamento (rip-rap)':3.5, 'Gabião':4.5, 'PVC/PEAD':6.0,
};

/* --- geometria da feição: cotas e declividade a partir do MDT ------------- */
const drenProjeto=(()=>{
  const el=id=>document.getElementById(id);
  const rotulos={b:'Largura da base (m)',y:'Profundidade (m)',D:'Diâmetro interno (m)',rec:'Profundidade da geratriz superior interna (m)',h:'Altura (m)',z1:'Talude esquerdo (H:1V)',z2:'Talude direito (H:1V)'};
  let projetoCamadas=null,tipoAtual=null;
  const nomeId=id=>String(id??'');
  function fontes(){
    const rasters=(S.rasters||[]).filter(r=>r.d?.z&&topoEhElevacao(r)&&!r._runoffOrto&&
      !/^(C\s*\((?:TxDOT|Racional|PMSJC)|CN\s*\()/i.test(r.name||''));
    if(S.hidro?.dem?.z&&!(S.rasters||[]).some(r=>r.d===S.hidro.dem))
      rasters.push({id:'hidro',name:S.hidro.demName||'MDT do Hidro',d:S.hidro.dem});
    return rasters;
  }
  function padrao(tipo){
    if(tipo==='meiofio')return {tipo:'guia',b:.15,h:.15};
    const s={...DREN_SECAO_PAD[DREN_TIPOS[tipo].secao]};
    if(s.tipo==='circ')s.rec=null;
    if(s.tipo==='leira')s.b=Math.max(s.b,+(s.h*(s.z1+s.z2)).toFixed(6));
    return s;
  }
  function atualizarMDTs(){
    const select=el('drenMdtTrabalho');if(!select)return;
    const mudou=projetoCamadas!==S.layers,antigo=mudou?'':select.value;
    if(mudou){projetoCamadas=S.layers;tipoAtual=null;el('drenComprimento').value='';}
    const rs=fontes(),key=JSON.stringify(rs.map(r=>[r.id,r.name,!!(r.d._img0||r.d._full),r.d.cs,r.d.resampled]));
    if(!mudou&&select.dataset.fontes===key)return;
    select.replaceChildren(new Option('Escolha o MDT de trabalho',''),...rs.map(r=>{
      const previa=!r.d._img0&&!r.d._tiff&&!r.d._full&&!r.d.tin&&!profGradeIntegral(r,r.d);
      return new Option((r.name||'MDT')+(previa?' · prévia do projeto':''),nomeId(r.id));
    }));
    select.value=rs.some(r=>nomeId(r.id)===antigo)?antigo:'';select.dataset.fontes=key;
  }
  function secaoUI(tipo,modelo){
    atualizarMDTs();
    if(tipoAtual===tipo&&!modelo)return;
    const s=modelo||padrao(tipo),cont=el('drenDimensoes');
    cont.replaceChildren();tipoAtual=tipo;
    for(const [k,label] of Object.entries(rotulos)){
      if(s[k]==null&&!(s.tipo==='circ'&&k==='rec'))continue;
      const box=document.createElement('div'),l=document.createElement('label'),input=document.createElement('input');
      l.className='field';l.htmlFor=input.id='drenDim_'+k;l.textContent=label;
      input.type='text';input.inputMode='decimal';input.value=String(s[k]??'').replace('.',',');input.dataset.dim=k;
      if(k==='rec')input.placeholder='Opcional';
      box.append(l,input);cont.append(box);
    }
    const ref={trap:'A profundidade é medida abaixo do MDT no eixo.',tri:'A profundidade é medida abaixo do MDT no eixo.',
      ret:'A profundidade é medida abaixo do MDT no eixo.',leira:'A altura é medida acima do MDT no eixo.',
      guia:'A altura é medida acima do MDT no eixo.',circ:'Informe a profundidade até o topo interno para posicionar o tubo em 3D.'};
    el('drenReferenciaZ').textContent=ref[s.tipo]||'';
    const revest=el('drenRevest');if(DREN_TIPOS[tipo].rev&&revest.options.length)revest.value=DREN_TIPOS[tipo].rev;
  }
  function carregar(tipo,f){
    secaoUI(tipo,f.drenObra?.secao||padrao(tipo));
    el('drenTipo').value=tipo;window.drenTipoVisualUpdate?.();
    el('drenMdtTrabalho').value=nomeId(f.drenObra?.mdt);
    el('drenComprimento').value='';
    if(f.props?.REVEST)el('drenRevest').value=f.props.REVEST;
  }
  function numero(input){
    const t=input.value.trim();
    return /^[+]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(t)?Number(t.replace(',','.')):NaN;
  }
  function formulario(tipo){
    secaoUI(tipo);const mdt=el('drenMdtTrabalho').value,r=fontes().find(r=>nomeId(r.id)===mdt);
    if(!r)throw Error('Escolha o MDT de trabalho antes de desenhar ou recalcular.');
    const s=padrao(tipo);
    for(const input of el('drenDimensoes').querySelectorAll('input')){
      const k=input.dataset.dim,n=numero(input);
      if(k==='rec'&&!input.value.trim())continue;
      if(!Number.isFinite(n)||(['z1','z2','rec'].includes(k)?n<0:n<=0))throw Error('Confira a dimensão: '+rotulos[k]+'.');
      s[k]=n;
    }
    if(s.tipo==='tri'&&s.z1+s.z2<=0)throw Error('A seção triangular precisa de uma abertura lateral.');
    if(s.tipo==='leira'&&s.b+1e-9<s.h*(s.z1+s.z2))throw Error('A base da leira é estreita para a altura e os taludes informados.');
    const comp=el('drenComprimento'),comprimento=comp.value.trim()?numero(comp):null;
    if(comprimento!==null&&!(comprimento>0&&Number.isFinite(comprimento)))throw Error('Informe um comprimento em planta positivo.');
    return {mdt,nome:r.name,secao:s,comprimento,revest:el('drenRevest').value};
  }
  function mensagem(e){
    const t=e.message||String(e);el('drenAviso').textContent=t;toast(t);
  }
  function limparAviso(){el('drenAviso').textContent='';}
  function crsMetrico(p){
    const def=proj4.defs(S.workCRS);
    if(def&&def.projName!=='longlat'&&(!def.units||['m','meter','metre','meters'].includes(def.units)))return S.workCRS;
    const [lon,lat]=toWGS(S.workCRS,...p),zona=Math.max(1,Math.min(60,Math.floor((lon+180)/6)+1));
    return '+proj=utm +zone='+zona+(lat<0?' +south':'')+' +datum=WGS84 +units=m +no_defs';
  }
  function converter(xy,de,para){return de===para?[xy[0],xy[1]]:proj4(de,para,[xy[0],xy[1]]);}
  function fonte(cfg){
    const r=fontes().find(r=>nomeId(r.id)===nomeId(cfg.mdt));
    if(!r)throw Error('O MDT vinculado está indisponível. Escolha outro MDT de trabalho.');
    return r;
  }
  const atual=r=>r.id==='hidro'?S.hidro?.dem===r.d:S.rasters.includes(r);
  async function calcular(pts,cfg,vigente){
    const r=fonte(cfg),crs=crsMetrico(pts[0]),pontos=pts.map(p=>converter(p,S.workCRS,crs)),work=S.workCRS,grade=r.d;
    const current=()=>vigente()&&atual(r)&&r.d===grade&&S.workCRS===work;
    let leitura;
    try{
      leitura=r.d._img0||r.d._tiff||r.d._full||r.d.tin?await profAbreNativa(r,{current}):
        profFonteComGrade(r,r.d,profGradeIntegral(r,r.d)?'native':'preview');
      if(!current())throw Error('O projeto ou o MDT mudou durante o cálculo.');
      const caminho=boxAlignment.measured(pontos),fim=cfg.comprimento??caminho.len;
      if(fim>caminho.len+.001)throw Error('O traçado mede '+caminho.len.toFixed(2)+' m. Prolongue o eixo até o comprimento informado.');
      const limite=Math.min(fim,caminho.len);
      const g=leitura.g,src=leitura.crs,orig=converter(pontos[0],crs,src);
      const vx=converter([orig[0]+g.cs,orig[1]],src,crs),vy=converter([orig[0],orig[1]+(g.csy||g.cs)],src,crs);
      const passo=Math.min(Math.hypot(vx[0]-pontos[0][0],vx[1]-pontos[0][1]),Math.hypot(vy[0]-pontos[0][0],vy[1]-pontos[0][1]));
      if(!(passo>0&&Number.isFinite(passo)))throw Error('A resolução do MDT é inválida.');
      if(!(limite>1e-7))throw Error('O traçado precisa ter comprimento positivo.');
      const marcos=caminho.stations.filter(s=>s<limite-1e-7);marcos.push(limite);
      const estacas=[0],indices=[0];
      for(let j=1;j<marcos.length;j++){
        const inicio=marcos[j-1],dist=marcos[j]-inicio,n=Math.ceil(dist/passo);
        if(estacas.length+n>1000000)throw Error('O traçado excede um milhão de amostras na resolução do MDT. Divida-o em trechos.');
        for(let k=1;k<=n;k++)estacas.push(inicio+dist*k/n);
        indices.push(estacas.length-1);
      }
      const eixoDesenho=limite<caminho.len?boxAlignment.measured(marcos.map(s=>caminho.at(s).p)):caminho;
      const perfil=[],bordas=[],larg=limites(cfg.secao);
      for(let i=0;i<estacas.length;i+=512){
        const rows=estacas.slice(i,i+512).map(eixoDesenho.at),coords=[];
        for(const row of rows){
          coords.push(row.p);
          if(larg)coords.push(boxAlignment.off(row,larg[1]),boxAlignment.off(row,larg[0]));
        }
        const zs=await leitura.read(coords.map(p=>converter(p,crs,work)),'bilinear');
        if(!current()||!leitura.current())throw Error('O projeto ou o MDT mudou durante o cálculo.');
        for(let j=0;j<rows.length;j++){
          const k=larg?j*3:j;
          if(!Number.isFinite(zs[k])||larg&&(!Number.isFinite(zs[k+1])||!Number.isFinite(zs[k+2]))){
            const parte=Number.isFinite(zs[k])?' na borda da seção':' no eixo';
            throw Error('O MDT '+r.name+' está sem cota'+parte+' na estaca '+estacas[i+j].toFixed(2)+' m. Confira a cobertura ou ajuste o traçado.');
          }
          perfil.push([...rows[j].p,zs[k]]);
          if(larg)bordas.push([zs[k+1],zs[k+2]]);
        }
      }
      const controle=indices.map(i=>perfil[i].slice(0,2)),zg=indices.map(i=>perfil[i][2]);
      const G=drenDadosGeom(perfil,null,perfil.map(p=>p[2]));
      return {geom:controle.map(p=>converter(p,crs,work)),zg,G,obra:{mdt:cfg.mdt,nome:r.name,secao:cfg.secao,
        crs,controle,perfil,bordas,resolucao:passo,grade:leitura.kind}};
    }finally{leitura?.close?.();}
  }
  function limites(s){
    if(s.tipo==='circ')return [-s.D/2,s.D/2];
    if(s.tipo==='trap'||s.tipo==='tri')return [-(s.b||0)/2-s.y*s.z2,(s.b||0)/2+s.y*s.z1];
    return s.b?[-s.b/2,s.b/2]:null;
  }
  function linhas(L,f,comSecao=false){
    const o=f.drenObra;if(!o?.perfil?.length)return [];
    const ring=f.multi&&Array.isArray(f.geom?.[0]?.[0])?f.geom[0]:f.geom;
    if(ring?.length!==o.controle.length)return [];
    for(let i=0;i<ring.length;i++){
      const p=converter(ring[i],L.crs||S.workCRS,o.crs);
      if(Math.hypot(p[0]-o.controle[i][0],p[1]-o.controle[i][1])>.0001)return [];
    }
    const centro=o.perfil,sec=o.secao,larg=limites(sec),partes=[centro];
    if(larg){
      const eixo=boxAlignment.measured(o.controle),l=[],r=[],leitoEsq=[],leitoDir=[],secoes=[];
      const escavada=['trap','tri','ret'].includes(sec.tipo),elevada=sec.tipo==='leira'||sec.tipo==='guia',
        tubo=sec.tipo==='circ'&&Number.isFinite(sec.rec);
      let s=0;
      for(let i=0;i<centro.length;i++){
        if(i)s+=Math.hypot(centro[i][0]-centro[i-1][0],centro[i][1]-centro[i-1][1]);
        const row=eixo.at(s),z=o.bordas?.[i],terreno=centro[i][2],
          ponto=(offset,cota)=>[...boxAlignment.off(row,offset),cota];
        const esq=ponto(larg[1],z?.[0]??terreno),dir=ponto(larg[0],z?.[1]??terreno);
        l.push(esq);r.push(dir);
        if(!comSecao)continue;
        const extremo=i===0||i===centro.length-1;
        if(escavada||elevada){
          const alt=elevada?sec.h:-sec.y,meia=(sec.b||0)/2;
          const a=ponto(meia-(elevada?(sec.z1||0)*alt:0),terreno+alt);
          const b=ponto(-meia+(elevada?(sec.z2||0)*alt:0),terreno+alt);
          leitoEsq.push(a);leitoDir.push(b);
          if(extremo)secoes.push([esq,a,b,dir]);
        }else if(tubo){
          const raio=sec.D/2,zc=terreno-sec.rec-raio;
          leitoEsq.push(ponto(0,zc+raio));leitoDir.push(ponto(0,zc-raio));
          if(extremo)secoes.push(Array.from({length:25},(_,j)=>{
            const ang=j*2*Math.PI/24;return ponto(raio*Math.cos(ang),zc+raio*Math.sin(ang));
          }));
        }
      }
      partes.push([...l,...r.reverse(),l[0]]);
      if(leitoEsq.length){
        partes.push(leitoEsq);
        if(leitoEsq[0].some((v,i)=>Math.abs(v-leitoDir[0][i])>1e-7))partes.push(leitoDir);
        partes.push(...secoes);
      }
    }
    return partes;
  }
  function exibir2D(layer,f,estilo){
    const borda=linhas(layer,f)[1];if(!borda)return [];
    const ll=borda.map(p=>{const q=converter(p,f.drenObra.crs,'EPSG:4326');return [q[1],q[0]];});
    return [L2.polyline(ll,{...estilo,interactive:false,smoothFactor:0,fill:false})];
  }
  function partes3D(layer,f){
    return linhas(layer,f,true).map((ring,i)=>({pr:ring.map(p=>converter(p,f.drenObra.crs,S.workCRS)),
      zr:ring.map(p=>p[2]),exato:true,terminal:i===0}));
  }
  return {fontes,atualizarMDTs,secaoUI,carregar,formulario,mensagem,limparAviso,calcular,converter,exibir2D,partes3D};
})();

function drenGrade(){
  // 1) MDT escolhido explicitamente pelo usuário (seletor da tabela / painel)
  if(S.drenMDT){
    if(S.drenMDT==='hidro'){ if(S.hidro && S.hidro.dem) return S.hidro.dem; }
    else { const r=(S.rasters||[]).find(r=>r.id===S.drenMDT && r.d && r.d.z); if(r) return r.d; }
    // se a escolha não existe mais, cai no automático abaixo
  }
  // 2) automático: o do Hidro, senão o 1º raster com grade
  if(S.hidro && S.hidro.dem) return S.hidro.dem;
  const r=(S.rasters||[]).find(r=>r.d && r.d.z);
  return r? r.d : null;
}
/* lista de MDTs disponíveis para o seletor (Hidro + rasters com grade) */
function drenMDTsDisponiveis(){
  const out=[];
  if(S.hidro && S.hidro.dem) out.push({id:'hidro', nome:'MDT do Hidro'+(S.hidro.demName?(' — '+S.hidro.demName):'')});
  (S.rasters||[]).forEach(r=>{ if(r.d && r.d.z) out.push({id:r.id, nome:r.name||('Raster '+r.id)}); });
  return out;
}
function drenDadosGeom(ptsCRS, d, elevacoes){
  // amostra a cota do terreno em cada vértice e integra comprimento 2D/3D
  const n=ptsCRS.length;
  const z=elevacoes||ptsCRS.map(p=>{ let v=null; try{ v=sampleZbil(d,p[0],p[1]); }catch(e){} return (v!=null&&isFinite(v))?v:null; });
  let L2=0, L3=0;
  for(let i=0;i<n-1;i++){
    const dx=ptsCRS[i+1][0]-ptsCRS[i][0], dy=ptsCRS[i+1][1]-ptsCRS[i][1];
    const dl=Math.hypot(dx,dy); L2+=dl;
    const za=z[i], zb=z[i+1];
    L3 += (za!=null&&zb!=null)? Math.hypot(dl, zb-za) : dl;
  }
  const zIni=z[0], zFim=z[n-1];
  const dH=(zIni!=null&&zFim!=null)? (zIni-zFim) : null;    // positivo = desce no sentido do traçado
  const decl = (dH!=null && L2>0)? dH/L2 : null;            // m/m (sinal = sentido)
  const declAbs = decl!=null? Math.abs(decl) : null;
  return {
    z, zIni, zFim, dH,
    COMP_2D:+L2.toFixed(2), COMP_3D:+L3.toFixed(2),
    COTA_INI: zIni!=null?+zIni.toFixed(3):null,
    COTA_FIM: zFim!=null?+zFim.toFixed(3):null,
    DESNIVEL_M: dH!=null?+dH.toFixed(3):null,
    DECL_PCT: declAbs!=null?+(declAbs*100).toFixed(3):null,
    DECL_GR:  declAbs!=null?+(Math.atan(declAbs)*180/Math.PI).toFixed(3):null,
    SENTIDO: dH==null?'—':(dH>0?'desce no traçado':(dH<0?'sobe no traçado':'plano')),
  };
}
function drenCampoFundo(){
  return {name:'S0_PCT',type:'N',length:16,decimal:8};
}
function drenCampos(){
  return [
    {name:'NOME',      type:'C', length:32, decimal:0},
    {name:'TIPO',      type:'C', length:20, decimal:0},
    {name:'REVEST',    type:'C', length:24, decimal:0},
    {name:'COTA_INI',  type:'N', length:12, decimal:3},
    {name:'COTA_FIM',  type:'N', length:12, decimal:3},
    {name:'DESNIVEL_M',type:'N', length:10, decimal:3},
    {name:'COMP_2D',   type:'N', length:12, decimal:2},
    {name:'COMP_3D',   type:'N', length:12, decimal:2},
    {name:'DECL_PCT',  type:'N', length:10, decimal:3},
    {name:'DECL_GR',   type:'N', length:10, decimal:3},
    drenCampoFundo(),
    {name:'SENTIDO',   type:'C', length:20, decimal:0},
    {name:'SECAO',     type:'C', length:60, decimal:0},
    {name:'Q_PROJ_M3S',type:'N', length:12, decimal:4},
    {name:'V_MS',      type:'N', length:10, decimal:3},
  ];
}
function drenCamadasDoTipo(tipoKey){
  const base='Drenagem — '+DREN_TIPOS[tipoKey].nome;
  return S.layers.filter(l=>l.gtype==='line'&&(l._dren===tipoKey||l.src?.tipoDrenagem===tipoKey||l.name===base));
}
function drenCamada(tipoKey,destino,sequencia){
  const T=DREN_TIPOS[tipoKey],base='Drenagem — '+T.nome;
  const existentes=new Set(S.layers.map(l=>l.name));
  let nome=base,n=sequencia;
  while(existentes.has(nome))nome=base+' '+n++;
  const L=addLayer({treeDestination:destino,name:nome,gtype:'line',crs:S.workCRS,features:[],fields:drenCampos(),
    color:T.cor,src:{provider:'GeoMine',tipoDrenagem:tipoKey,nomeBase:base}});
  L.sym={...L.sym,color:T.cor,stroke:T.cor,weight:T.w||0.6,dash:T.dash};
  L.dash=T.dash;L.color=T.cor;L._dren=tipoKey;
  return L;
}
/* aplica cotas/declividade a uma feição já existente (recalcular) */
const drenLeituras=new WeakMap();
async function drenRecalcularProjeto(L,f,cfg){
  const anterior=f.geom,assinatura=JSON.stringify(anterior),alvo={},projeto=S.layers;
  drenLeituras.set(f,alvo);
  const valido=()=>drenLeituras.get(f)===alvo&&S.layers===projeto&&projeto.includes(L)&&L.features.includes(f)&&f.geom===anterior;
  const ring=f.multi&&Array.isArray(f.geom?.[0]?.[0])?f.geom[0]:f.geom;
  if(ring!==f.geom&&f.geom.length>1)throw Error('Selecione uma feição de drenagem de um único trecho.');
  const pts=ring.map(p=>drenProjeto.converter(p,L.crs||S.workCRS,S.workCRS));
  const resultado=await drenProjeto.calcular(pts,cfg,valido);
  if(!valido()||JSON.stringify(f.geom)!==assinatura)throw Error('O traçado mudou durante a leitura do MDT.');
  const tipo=L._dren||Object.keys(DREN_TIPOS).find(k=>DREN_TIPOS[k].nome===f.props.TIPO);
  if(!tipo)throw Error('Tipo de drenagem desconhecido.');
  const novo=drenFeicaoCalculada(resultado,cfg,tipo,L.crs||S.workCRS,f.props.NOME,f);
  if(!canEditLayer(L,true))return null;
  Object.assign(f,novo);drenCamposMDT(L);drawLayer(L);
  window.GeoMineSessionAutosave?.markDirty('Geometria da drenagem');return resultado.G;
}
function drenAplicaGeom(L, f){
  if(f.drenObra)return drenRecalcularProjeto(L,f,{...f.drenObra,comprimento:null,revest:f.props.REVEST});
  const d=drenGrade(); if(!d) return null;
  const ring=(f.multi&&Array.isArray(f.geom[0][0]))?f.geom[0]:f.geom;
  const ptsCRS=ring.map(p=>{ if(L.crs===S.workCRS) return [p[0],p[1]];
    const w=toWGS(L.crs,p[0],p[1]); const c=fromWGS(S.workCRS,w[0],w[1]); return [c[0],c[1]]; });
  const G=drenDadosGeom(ptsCRS, d);
  f.props=Object.assign(f.props||{}, {
    COTA_INI:G.COTA_INI, COTA_FIM:G.COTA_FIM, DESNIVEL_M:G.DESNIVEL_M,
    COMP_2D:G.COMP_2D, COMP_3D:G.COMP_3D, DECL_PCT:G.DECL_PCT, DECL_GR:G.DECL_GR, SENTIDO:G.SENTIDO});
  f.zg=G.z.map(v=>v==null?NaN:v);          // guarda as cotas nos vértices
  return G;
}

/* --- desenho por toque ---------------------------------------------------- */
/* nomes por trecho: varre as feições da camada e deduz o próximo nome-base
   ("Dreno 1", "Dreno 2"...) e o próximo número de trecho de um nome-base.     */
function drenNomeBase(nomeTipo){ return nomeTipo; }
function drenProxNumero(L, nomeTipo){
  // maior índice N usado em "<Tipo> N" → devolve N+1 (novo dreno)
  let mx=0;
  (L?L.features:[]).forEach(f=>{ const nm=(f.props&&f.props.NOME)||'';
    const m=new RegExp('^'+nomeTipo.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\s+(\\d+)').exec(nm);
    if(m){ const n=+m[1]; if(n>mx) mx=n; } });
  return mx+1;
}
function drenProxTrecho(L, base){
  // maior "T<k>" dentro do mesmo nome-base → devolve k+1
  let mx=1;
  (L?L.features:[]).forEach(f=>{ const nm=(f.props&&f.props.NOME)||'';
    if(nm===base){ if(1>mx) mx=1; return; }
    const m=new RegExp('^'+base.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\s+·\\s+T(\\d+)$').exec(nm);
    if(m){ const k=+m[1]; if(k>mx) mx=k; } });
  return mx+1;
}
/* garante que um nome não colida com nenhum já usado na camada (exceto na
   continuação, que reaproveita de propósito). Se colidir, incrementa o sufixo. */
function drenNomeExiste(L, nome, ignoraIdx){
  return (L?L.features:[]).some((f,i)=>i!==ignoraIdx && f.props && f.props.NOME===nome);
}
/* varre uma camada de drenagem e renomeia nomes DUPLICADOS (mantém a 1ª
   ocorrência; as seguintes ganham nome único). Corrige feições antigas.      */
function drenCorrigeDuplicados(L, tipoNome){
  if(!L || !L.features) return 0;
  const vistos=new Set(); let n=0;
  L.features.forEach((f,i)=>{
    if(!f.props) f.props={};
    let nm=f.props.NOME || (tipoNome+' 1');
    if(vistos.has(nm)){
      nm=drenNomeUnicoBase(L, nm, tipoNome, i);   // acha um livre, ignorando a própria
      f.props.NOME=nm; n++;
    }
    vistos.add(nm);
  });
  return n;
}
function drenNomeUnicoBase(L, nomeDesejado, tipoNome, ignoraIdx){
  const existe=(nm)=>drenNomeExiste(L, nm, ignoraIdx);
  if(!existe(nomeDesejado)) return nomeDesejado;
  const mT=/^(.*)\s+·\s+T(\d+)$/.exec(nomeDesejado);
  if(mT){ let k=+mT[2]; let nm; do{ k++; nm=mT[1]+' · T'+k; }while(existe(nm)); return nm; }
  const mN=new RegExp('^('+tipoNome.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')\\s+(\\d+)$').exec(nomeDesejado);
  if(mN){ let x=+mN[2]; let nm; do{ x++; nm=mN[1]+' '+x; }while(existe(nm)); return nm; }
  let c=2, nm; do{ nm=nomeDesejado+' ('+c+')'; c++; }while(existe(nm)); return nm;
}
function drenNomeUnico(L, nomeDesejado, tipoNome){
  return drenNomeUnicoBase(L, nomeDesejado, tipoNome, -1);
}
function drenArma(tipoKey, modo, contIdx, camadaEscolhida){
  let config;
  try{config=drenProjeto.formulario(tipoKey);drenProjeto.limparAviso();}
  catch(err){
    if(!document.getElementById('drenMdtTrabalho').getClientRects().length){
      const sec=document.getElementById('secDrenagem');
      ribbonOpen(sec,document.querySelector('#ribbon [aria-label="Drenagem"]')||document.getElementById('ribbon'),'Drenagem');
    }
    drenProjeto.mensagem(err);return;
  }
  // limpa qualquer tooltip/mini-menu pendente para não ficar sobre o mapa
  const _tp=document.getElementById('ribTip'); if(_tp) _tp.style.display='none';
  document.querySelectorAll('.ribmini').forEach(m=>m.remove());
  const nome=DREN_TIPOS[tipoKey].nome;
  // já existe feição desse tipo? pergunta: dreno novo / novo trecho / continuação
  const camadas=drenCamadasDoTipo(tipoKey);
  const L=camadaEscolhida||camadas.find(l=>l===activeLayer())||camadas[0];
  if(modo===undefined&&camadas.some(l=>l.features.length)){
    drenPerguntaContinuar(tipoKey,camadas,L);
    return;
  }
  const seq=camadas.reduce((n,l)=>Math.max(n,drenProxNumero(l,nome)),1);
  config.destinoNaArvore=destinoNaArvore();config.sequencia=seq;
  if(modo==='trecho'&&L)config.camadaDoTrecho=L.id;
  S._drenConfig=config; S._drenProximaFerramenta=null; S._drenTipo=tipoKey; S._drenBuf=[]; S._drenCont=null; S._drenNome=null;
  // feição a continuar/derivar: a escolhida (contIdx) ou a última
  const idxAlvo = (contIdx!=null && L && L.features[contIdx]) ? contIdx
                 : (L && L.features.length ? L.features.length-1 : -1);
  const ultima = idxAlvo>=0 ? L.features[idxAlvo] : null;
  const nomeUlt = (ultima && ultima.props && ultima.props.NOME) || (nome+' 1');
  // nome-base do último traçado (sem o sufixo "· Tk")
  const baseUlt = nomeUlt.replace(/\s+·\s+T\d+$/,'');

  if(modo==='continua' && ultima){
    // CONTINUAÇÃO: mesmo nome, retoma EXATAMENTE do último ponto do traçado escolhido
    S._drenNome=nomeUlt;
    const ring=(ultima.multi&&Array.isArray(ultima.geom[0][0]))?ultima.geom[0]:ultima.geom;
    S._drenCont={L, idx:idxAlvo};
    S._drenBuf=ring.map(pt=>{ let w; if(L.crs===S.workCRS) w=toWGS(S.workCRS,pt[0],pt[1]);
      else w=toWGS(L.crs,pt[0],pt[1]); return [w[1],w[0]]; });
    cmdLog('Continuando '+esc(nomeUlt)+' — o traçado retoma do último ponto; toque para acrescentar; Esc salva','info');
  } else if(modo==='trecho' && ultima){
    // NOVO TRECHO: mesmo dreno (nome-base), próximo número de trecho, feição nova
    const k=drenProxTrecho(L, baseUlt);
    S._drenNome=drenNomeUnico(L, baseUlt+' · T'+k, nome);   // garante nome diferente
    cmdLog('Novo trecho de '+esc(baseUlt)+' → '+esc(S._drenNome)+'; toque os vértices; Esc salva','info');
  } else {
    // DRENO NOVO (ou 1ª feição do tipo): novo nome-base
    S._drenNome=nome+' '+seq;         // garante nome diferente
    cmdLog('Novo '+esc(nome)+' → '+esc(S._drenNome)+'; toque os vértices; Esc salva','info');
  }

  if(S._drenTmp){ try{ map.removeLayer(S._drenTmp); }catch(e){} S._drenTmp=null; }
  setTool('dren');
  const b=document.getElementById('btnDrenDraw'); if(b) b.textContent='✓ Concluir '+nome+' (Esc)';
  map.getContainer().style.cursor='crosshair';
  if(S._drenBuf.length){ drenRedrawTmp(); }
  if(window.matchMedia('(max-width:720px)').matches){ const s=document.getElementById('side'); if(s) s.classList.remove('open'); }
}
function drenRedrawTmp(){
  if(S._drenTmp){ try{ map.removeLayer(S._drenTmp); }catch(e){} S._drenTmp=null; }
  const buf=S._drenBuf||[]; if(!buf.length) return;
  // mesmo estilo do desenho de linha/polígono: halo escuro + traço branco tracejado + vértices
  const PN={pane:'alagis_desenho', interactive:false};
  const g=L2.layerGroup([],PN).addTo(map);
  L2.polyline(buf,{color:'#1a1206',weight:4,opacity:.45,...PN}).addTo(g);
  L2.polyline(buf,{color:'#fff',weight:1.5,dashArray:'4',...PN}).addTo(g);
  buf.forEach(p=>L2.circleMarker(p,{radius:4,color:'#fff',weight:1.5,
    fillColor:'#f5a524',fillOpacity:1,...PN}).addTo(g));
  S._drenTmp=g;
}
/* modal: dreno novo × novo trecho × continuação — com escolha de QUAL feição */
function drenPerguntaContinuar(tipoKey,camadas,ativa){
  const nome=DREN_TIPOS[tipoKey].nome,projeto=S.layers;
  const feics=camadas.flatMap(L=>L.features.map((f,i)=>({L,f,nm:f.props?.NOME||nome+' '+(i+1)})));
  const atual=S.selFeat?.layer===ativa?ativa.features[S.selFeat.idx]:ativa?.features.at(-1);
  const selecionado=Math.max(0,feics.findIndex(o=>o.f===atual));
  const bg=document.createElement('div');bg.className='modal-bg on';
  const opts=feics.map((o,i)=>`<option value="${i}" ${i===selecionado?'selected':''}>${esc(camadas.length>1?o.L.name+' · '+o.nm:o.nm)}</option>`).join('');
  bg.innerHTML=`<div class="modal" style="width:min(480px,94%)">
    <div class="modal-h"><b>${esc(nome)}</b></div>
    <div style="padding:14px 16px;font-size:13px;color:var(--ink)">
      Já existem <b>${feics.length}</b> feição(ões) de ${esc(nome)}. O que você quer desenhar agora?
      <label class="field" style="margin-top:12px">Feição a continuar / derivar</label>
      <select id="drenAlvo">${opts}</select>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:14px">
        <button class="tbtn" id="drenCont" style="justify-content:flex-start;background:var(--amber);color:#1a1206;font-weight:600">↳ Continuar a feição escolhida — retoma de onde parou, mantém o nome</button>
        <button class="tbtn" id="drenTrecho" style="justify-content:flex-start">⋯ Novo trecho da feição escolhida — mesmo ${esc(nome)}, nome próprio</button>
        <button class="tbtn" id="drenNova" style="justify-content:flex-start">✚ ${esc(nome)} novo — feição independente</button>
      </div>
      <div class="hint" id="drenPrev" style="margin-top:10px;font-size:11px"></div>
    </div></div>`;
  document.body.appendChild(bg);
  const sel=bg.querySelector('#drenAlvo');
  const prev=bg.querySelector('#drenPrev');
  const proximo=camadas.reduce((n,l)=>Math.max(n,drenProxNumero(l,nome)),1);
  const atualizaPrev=()=>{
    const {L,nm}=feics[+sel.value],base=nm.replace(/\s+·\s+T\d+$/,'');
    const trecho=drenNomeUnico(L,base+' · T'+drenProxTrecho(L,base),nome);
    prev.textContent='Continuar ou acrescentar '+trecho+' em '+L.name+'. O novo dispositivo '+nome+' '+proximo+' terá sua própria camada.';
  };
  const iniciar=modo=>{
    const {L,f}=feics[+sel.value],idx=L.features.indexOf(f);bg.remove();
    if(projeto!==S.layers)return;
    if(modo!=='nova'&&(!S.layers.includes(L)||idx<0)){toast('Selecione novamente a feição de drenagem.');return;}
    drenArma(tipoKey,modo,idx,L);
  };
  sel.onchange=atualizaPrev;atualizaPrev();
  bg.querySelector('#drenCont').onclick=()=>iniciar('continua');
  bg.querySelector('#drenTrecho').onclick=()=>iniciar('trecho');
  bg.querySelector('#drenNova').onclick=()=>iniciar('nova');
  bg.addEventListener('click',e=>{ if(e.target===bg) bg.remove(); });
}
/* remove vértices redundantes de uma polilinha em coordenadas do CRS:
   (1) pontos a menos de MIN_D do anterior; (2) vértices praticamente colineares.
   Preserva sempre o primeiro e o último ponto. */
function drenLimpaVertices(pts, minD){
  const MIN=minD||0.20;
  if(!pts || pts.length<3) return pts? pts.slice():pts;
  // 1) remove quase-coincidentes consecutivos
  let out=[pts[0].slice()];
  for(let i=1;i<pts.length;i++){
    const a=out[out.length-1], b=pts[i];
    if(Math.hypot(b[0]-a[0], b[1]-a[1])>=MIN) out.push(b.slice());
  }
  // garante o último ponto original
  const lastO=pts[pts.length-1], lastN=out[out.length-1];
  if(Math.hypot(lastO[0]-lastN[0], lastO[1]-lastN[1])>1e-6) out.push(lastO.slice());
  if(out.length<3) return out;
  // 2) remove vértices colineares (desvio < 5 cm em relação ao segmento vizinho)
  const TOL=0.05;
  const keep=[out[0]];
  for(let i=1;i<out.length-1;i++){
    const a=keep[keep.length-1], p=out[i], b=out[i+1];
    const dx=b[0]-a[0], dy=b[1]-a[1], L2=dx*dx+dy*dy;
    let t = L2? ((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L2 : 0; t=Math.max(0,Math.min(1,t));
    const dist=Math.hypot(p[0]-(a[0]+t*dx), p[1]-(a[1]+t*dy));
    if(dist>=TOL) keep.push(p);        // desvia o suficiente: é um vértice real
  }
  keep.push(out[out.length-1]);
  return keep;
}
/* limpa vértices redundantes de TODAS as feições das camadas de drenagem já
   existentes (corrige feições geradas antes do conserto do duplo-clique) e
   recalcula a geometria. Retorna quantos vértices foram removidos. */
async function drenLimpaCamadas(){
  let totRem=0, feicoes=0;
  for(const L of S.layers||[]){
    if(L.gtype!=='line' || !/^Drenagem — /.test(L.name||''))continue;
    const d=(typeof drenGrade==='function')?drenGrade():null;
    for(const f of L.features){
      if(!f.geom)continue;
      const r=(f.multi&&Array.isArray(f.geom[0][0]))?f.geom[0]:f.geom;
      const antes=r.length;
      const limpo=drenLimpaVertices(r);
      if(limpo.length<antes){
        totRem+=antes-limpo.length; feicoes++;
        if(f.multi&&Array.isArray(f.geom[0][0])) f.geom[0]=limpo; else f.geom=limpo;
        if(f.drenObra){
          try{await drenAplicaGeom(L,f);}catch(err){if(f.multi&&Array.isArray(f.geom[0][0]))f.geom[0]=r;else f.geom=r;cmdLog(err.message,'avisa');totRem-=antes-limpo.length;feicoes--;}
          continue;
        }
        // recalcula cotas/geometria se houver MDT
        if(d && typeof drenDadosGeom==='function'){
          try{ const G=drenDadosGeom(limpo, d);
            f.zg=G.z.map(v=>v==null?NaN:v);
            Object.assign(f.props, {COTA_INI:G.COTA_INI, COTA_FIM:G.COTA_FIM, DESNIVEL_M:G.DESNIVEL_M,
              COMP_2D:G.COMP_2D, COMP_3D:G.COMP_3D, DECL_PCT:G.DECL_PCT, DECL_GR:G.DECL_GR, SENTIDO:G.SENTIDO});
          }catch(e){}
        }
      }
    }
    try{ drawLayer(L); }catch(e){}
  }
  refreshUI();
  if(totRem) toast(totRem+' vértice(s) redundante(s) removido(s) em '+feicoes+' feição(ões)');
  else toast('Nenhum vértice redundante encontrado');
  return totRem;
}
/* ============================================================================
   FORMAS GEOMÉTRICAS — quadrado, retângulo, círculo, elipse, polígono regular,
   estrela. Desenho por 2 cliques: base (canto ou centro) → extensão.
   Gera um POLÍGONO fechado no CRS de trabalho.
   ========================================================================== */
var FORMA = { tipo:null, dim:null, nlados:6, ang:0, prev:null, _lastClick:0 };
var FORMA_DEFS = {
  retangulo: {nome:'Retângulo'},
  quadrado:  {nome:'Quadrado'},
  circulo:   {nome:'Círculo'},
  elipse:    {nome:'Elipse'},
  regular:   {nome:'Polígono regular'},
  estrela:   {nome:'Estrela'},
};
/* abre o modal para digitar as dimensões da forma; ao confirmar, arma o clique
   de posicionamento (um toque define o CENTRO e a forma é criada).            */
function formaArma(tipo){
  const def=FORMA_DEFS[tipo]; if(!def){ return; }
  formaModal(tipo);
}
function formaModal(tipo){
  const def=FORMA_DEFS[tipo];
  let m=document.getElementById('formaModal');
  if(!m){ m=document.createElement('div'); m.id='formaModal'; m.className='modal-bg';
    document.body.appendChild(m); }
  // campos por tipo
  /* ÁREA DIGITADA: a medida marcada com 🔒 fica fixa e a outra se ajusta; sem
     nenhuma marcada, a proporção é mantida. A conta é a do polígono criado
     (círculo e elipse têm 72 lados), então a área gravada é a digitada. */
  const medida=(id,rot,val,fixa)=>'<label class="field">'+rot+'</label><div style="display:flex;gap:8px;align-items:center">'+
    '<input type="number" id="'+id+'" value="'+val+'" step="any" min="0.01" style="flex:1">'+
    (fixa?'<label title="Mantém esta medida quando a área for digitada" style="display:flex;gap:5px;align-items:center;white-space:nowrap;cursor:pointer;font-size:12px;margin:0">'+
      '<input type="checkbox" class="fm-fix" data-for="'+id+'" style="width:auto;accent-color:var(--amber)">🔒 fixar</label>':'')+'</div>';
  const areaCampo=(dica)=>'<label class="field">Área (m²)</label><input type="number" id="fmA" step="any" min="0.01">'+
    '<div class="hint" style="margin-top:3px">'+dica+'</div>';
  let campos='';
  if(tipo==='retangulo') campos=
    medida('fmC','Comprimento (m)',20,true)+medida('fmL','Largura (m)',10,true)+
    areaCampo('Digite a área: a medida marcada com 🔒 fica fixa e a outra se ajusta; sem nenhuma marcada, a proporção é mantida.');
  else if(tipo==='quadrado') campos=
    medida('fmC','Lado (m)',10,false)+areaCampo('Digite a área e o lado se ajusta.');
  else if(tipo==='circulo') campos=
    medida('fmR','Raio (m)',10,false)+areaCampo('Digite a área e o raio se ajusta (área exata do círculo de 72 lados que é criado).')+
    '<label title="No modo arrastando, o raio vem da área digitada e o clique só marca o centro" style="display:flex;gap:6px;align-items:center;cursor:pointer;font-size:12px;margin-top:6px">'+
      '<input type="checkbox" id="fmFixaCirc" style="width:auto;accent-color:var(--amber)">🔒 fixar a área/raio também no modo arrastando (o clique só marca o centro)</label>';
  else if(tipo==='elipse') campos=
    medida('fmRx','Semi-eixo X / raio maior (m)',15,true)+medida('fmRy','Semi-eixo Y / raio menor (m)',8,true)+
    areaCampo('Digite a área: o semi-eixo marcado com 🔒 fica fixo e o outro se ajusta; sem nenhum marcado, a proporção é mantida.');
  else if(tipo==='regular') campos=
    '<label class="field">Nº de lados</label><input type="number" id="fmN" value="6" step="1" min="3" max="60">'+
    medida('fmR','Raio (centro→vértice, m)',10,false)+areaCampo('Digite a área e o raio se ajusta.');
  else if(tipo==='estrela') campos=
    '<label class="field">Nº de pontas</label><input type="number" id="fmN" value="5" step="1" min="3" max="30">'+
    '<label class="field">Raio externo (m)</label><input type="number" id="fmR" value="12" step="0.5" min="0.1">'+
    '<label class="field">Raio interno (m)</label><input type="number" id="fmRi" value="5" step="0.5" min="0.1">';
  const temAng=(tipo!=='circulo');
  m.innerHTML='<div class="modal" style="width:min(380px,94vw)">'+
    '<div class="modal-h"><b>'+esc(def.nome)+'</b><div style="flex:1"></div><button class="tbtn" id="fmX">✕</button></div>'+
    '<div class="modal-b">'+campos+
    (temAng?'<label class="field">Rotação (°)</label><input type="number" id="fmAng" value="0" step="1">':'')+
    '<button class="tbtn" id="fmOk" style="width:100%;justify-content:center;margin-top:12px;background:var(--amber);color:#1a1206;font-weight:600">Posicionar no mapa (toque o centro)</button>'+
    '<div class="hint" style="margin-top:6px">Depois de confirmar, toque no mapa para posicionar o centro. A forma é criada na hora.</div>'+
    (tipo==='circulo'?'<button class="tbtn" id="fmDrag" style="width:100%;justify-content:center;margin-top:10px">◎ Desenhar arrastando no mapa (centro → raio)</button>'+
      '<div class="hint" style="margin-top:6px">Aperte no centro e arraste até o raio — ou clique no centro e depois no ponto do raio. O ímã vale para os dois pontos (centro de outro círculo, vértice, linha).</div>':'')+
    '</div></div>';
  m.classList.add('on');
  const num=id=>{ const e=document.getElementById(id); return e?parseFloat(String(e.value).replace(',','.')):NaN; };
  document.getElementById('fmX').onclick=()=>m.classList.remove('on');
  formaAreaLiga(tipo,num);
  const bDrag=document.getElementById('fmDrag');
  if(bDrag) bDrag.onclick=()=>{
    /* área/raio fixos (🔒): o arrasto vira só a marcação do centro, com o
       raio que vem da área digitada — o mesmo do "Posicionar no mapa" */
    const fixa=!!(document.getElementById('fmFixaCirc')||{}).checked,R=num('fmR');
    if(fixa){ if(!(R>0)){ toast('Confira o raio ou a área'); return; } document.getElementById('fmOk').click(); return; }
    m.classList.remove('on');
    const iniciar=()=>{
      FORMA.tipo='circulo'; FORMA.dim=null; FORMA.ang=0; FORMA.arrasto={fase:'centro'};
      if(typeof setTool==='function') setTool('forma');
      try{ formaBackstop(); }catch(e){}
      cmdLog('Círculo: aperte no centro e arraste até o raio (ou clique no centro e no raio); Esc cancela','info');
      toast('Aperte no centro e arraste até o raio');
    };
    if(typeof askDrawDest==='function') askDrawDest('poly',iniciar); else iniciar();
  };
  document.getElementById('fmOk').onclick=()=>{
    const dim={};
    if(tipo==='retangulo'){ dim.C=num('fmC'); dim.L=num('fmL'); if(!(dim.C>0&&dim.L>0)){ toast('Confira as dimensões'); return; } }
    else if(tipo==='quadrado'){ dim.C=dim.L=num('fmC'); if(!(dim.C>0)){ toast('Confira o lado'); return; } }
    else if(tipo==='circulo'){ dim.R=num('fmR'); if(!(dim.R>0)){ toast('Confira o raio'); return; } }
    else if(tipo==='elipse'){ dim.Rx=num('fmRx'); dim.Ry=num('fmRy'); if(!(dim.Rx>0&&dim.Ry>0)){ toast('Confira os eixos'); return; } }
    else if(tipo==='regular'){ dim.N=num('fmN')|0; dim.R=num('fmR'); if(!(dim.N>=3&&dim.R>0)){ toast('Confira lados e raio'); return; } }
    else if(tipo==='estrela'){ dim.N=num('fmN')|0; dim.R=num('fmR'); dim.Ri=num('fmRi'); if(!(dim.N>=3&&dim.R>0&&dim.Ri>0)){ toast('Confira os parâmetros'); return; } }
    FORMA.tipo=tipo; FORMA.dim=dim; FORMA.ang=(temAng?(num('fmAng')||0):0);
    m.classList.remove('on');
    const iniciar=()=>{
      if(typeof setTool==='function') setTool('forma');
      try{ formaBackstop(); }catch(e){}
      cmdLog(esc(def.nome)+': toque no mapa para posicionar o centro; Esc cancela','info');
      toast('Toque no mapa para posicionar o centro');
    };
    /* Formas também são desenhos: antes de posicioná-las, o usuário escolhe
       entre conservar os atributos da camada ativa ou criar outra camada. */
    if(typeof askDrawDest==='function') askDrawDest('poly',iniciar); else iniciar();
  };
}
/* Área do polígono que formaGeom cria (círculo e elipse com 72 lados) e o caminho
   de volta: área digitada → medidas. Uma medida com 🔒 fica fixa; sem nenhuma,
   a proporção atual é mantida. */
const FORMA_N_CURVA=72;
const formaFatorPoli=n=>n/2*Math.sin(2*Math.PI/n);
function formaAreaDe(tipo,v){
  if(tipo==='retangulo')return v.C*v.L;
  if(tipo==='quadrado')return v.C*v.C;
  if(tipo==='circulo')return formaFatorPoli(FORMA_N_CURVA)*v.R*v.R;
  if(tipo==='elipse')return formaFatorPoli(FORMA_N_CURVA)*v.Rx*v.Ry;
  if(tipo==='regular')return formaFatorPoli(v.N)*v.R*v.R;
  return NaN;
}
function formaMedidasDaArea(tipo,A,v,fixa){
  const par=(a,b,k,fa,fb)=>{                         // a·b·k = A
    if(fa&&a>0)return [a,A/(k*a)];
    if(fb&&b>0)return [A/(k*b),b];
    if(a>0&&b>0){const s=Math.sqrt(A/(k*a*b));return [a*s,b*s];}
    const l=Math.sqrt(A/k);return [l,l];
  };
  if(tipo==='retangulo'){const [C,L]=par(v.C,v.L,1,fixa==='fmC',fixa==='fmL');return {C,L};}
  if(tipo==='quadrado')return {C:Math.sqrt(A)};
  if(tipo==='circulo')return {R:Math.sqrt(A/formaFatorPoli(FORMA_N_CURVA))};
  if(tipo==='elipse'){const [Rx,Ry]=par(v.Rx,v.Ry,formaFatorPoli(FORMA_N_CURVA),fixa==='fmRx',fixa==='fmRy');return {Rx,Ry};}
  if(tipo==='regular')return {R:Math.sqrt(A/formaFatorPoli(v.N))};
  return {};
}
function formaAreaLiga(tipo,num){
  const $=id=>document.getElementById(id),area=$('fmA');if(!area)return;
  const IDS={C:'fmC',L:'fmL',R:'fmR',Rx:'fmRx',Ry:'fmRy',N:'fmN'};
  const valores=()=>{const v={};for(const [k,id] of Object.entries(IDS))if($(id))v[k]=k==='N'?(num(id)|0):num(id);return v;};
  const mostraArea=()=>{const A=formaAreaDe(tipo,valores());area.value=Number.isFinite(A)&&A>0?A.toFixed(2):'';};
  mostraArea();
  for(const id of Object.values(IDS)){const e=$(id);if(e)e.addEventListener('input',()=>{if(document.activeElement!==area)mostraArea();});}
  /* 🔒 é exclusivo: com as duas fixas a área não teria como ser atingida */
  document.querySelectorAll('#formaModal .fm-fix').forEach(ch=>ch.addEventListener('change',()=>{
    if(ch.checked)document.querySelectorAll('#formaModal .fm-fix').forEach(o=>{if(o!==ch)o.checked=false;});
  }));
  area.addEventListener('input',()=>{
    const A=num('fmA');if(!(A>0))return;
    const fixa=[...document.querySelectorAll('#formaModal .fm-fix')].find(c=>c.checked)?.dataset.for||null;
    const novo=formaMedidasDaArea(tipo,A,valores(),fixa);
    for(const [k,val] of Object.entries(novo)){const e=$(IDS[k]);if(e&&Number.isFinite(val)&&val>0)e.value=String(+val.toFixed(6));}
  });
}
/* O mesmo par comprimento × largura com área e 🔒 em outro painel: a boca da
   caixa da Hidrologia (Bacia de retenção / contenção). */
function areaTravaLiga(idC,idL,idA,escopo){
  const $=id=>document.getElementById(id),C=$(idC),Lw=$(idL),A=$(idA);
  if(!C||!Lw||!A||A._lig)return false;A._lig=true;
  const n=e=>parseFloat(String(e.value).replace(',','.'));
  const fixas=()=>[...document.querySelectorAll(escopo+' .fm-fix')];
  const mostra=()=>{const a=n(C)*n(Lw);A.value=a>0?a.toFixed(2):'';};
  mostra();
  [C,Lw].forEach(e=>e.addEventListener('input',()=>{if(document.activeElement!==A)mostra();}));
  fixas().forEach(ch=>ch.addEventListener('change',()=>{if(ch.checked)fixas().forEach(o=>{if(o!==ch)o.checked=false;});}));
  A.addEventListener('input',()=>{
    const a=n(A);if(!(a>0))return;
    const f=fixas().find(c=>c.checked)?.dataset.for;
    const r=formaMedidasDaArea('retangulo',a,{C:n(C),L:n(Lw)},f===idC?'fmC':f===idL?'fmL':null);
    C.value=String(+r.C.toFixed(6));Lw.value=String(+r.L.toFixed(6));
    // quem acompanha as medidas (prévia, gravação do painel) recebe a mudança
    for(const e of [C,Lw])e.dispatchEvent(new Event('change',{bubbles:true}));
  });
  return true;
}
try{ areaTravaLiga('bcC','bcL','bcA','#bcRetParams'); }catch(e){ console.warn('área da caixa',e); }
/* rotaciona [dx,dy] por ang (graus, horário a partir do eixo X) */
function formaRot(dx,dy,ang){ const a=ang*Math.PI/180, c=Math.cos(a), s=Math.sin(a); return [dx*c-dy*s, dx*s+dy*c]; }
/* gera os vértices (CRS) a partir do CENTRO e das dimensões digitadas */
function formaGeom(tipo, ctr, dim, ang){
  const pts=[]; ang=ang||0;
  const add=(dx,dy)=>{ const r=formaRot(dx,dy,ang); pts.push([ctr[0]+r[0], ctr[1]+r[1]]); };
  if(tipo==='retangulo' || tipo==='quadrado'){
    const hx=dim.C/2, hy=dim.L/2; add(-hx,-hy); add(hx,-hy); add(hx,hy); add(-hx,hy);
  } else if(tipo==='circulo'){
    const N=72; for(let i=0;i<N;i++){ const a=2*Math.PI*i/N; add(dim.R*Math.cos(a), dim.R*Math.sin(a)); }
  } else if(tipo==='elipse'){
    const N=72; for(let i=0;i<N;i++){ const a=2*Math.PI*i/N; add(dim.Rx*Math.cos(a), dim.Ry*Math.sin(a)); }
  } else if(tipo==='regular'){
    const N=dim.N; for(let i=0;i<N;i++){ const a=2*Math.PI*i/N - Math.PI/2; add(dim.R*Math.cos(a), dim.R*Math.sin(a)); }
  } else if(tipo==='estrela'){
    const N=dim.N; for(let i=0;i<N*2;i++){ const a=Math.PI*i/N - Math.PI/2; const rr=(i%2===0)?dim.R:dim.Ri; add(rr*Math.cos(a), rr*Math.sin(a)); }
  }
  if(pts.length){ pts.push([pts[0][0],pts[0][1]]); }
  return pts;
}
function formaClick(latlng){
  if(!FORMA.tipo || !FORMA.dim) return;
  const agora=Date.now();
  if(FORMA._lastClick && (agora-FORMA._lastClick)<250) return;
  FORMA._lastClick=agora;
  const sn=(typeof snapLatLng==='function')?snapLatLng(latlng,null,{flash:false}):{latlng,snapped:false};
  const ll0=sn.snapped?sn.latlng:latlng;
  const ctr=fromWGS(S.workCRS, ll0.lng, ll0.lat);
  const ptsCRS=formaGeom(FORMA.tipo, ctr, FORMA.dim, FORMA.ang);
  formaLimpaPrev();
  if(ptsCRS.length<4){ toast('Forma degenerada'); return; }
  formaCria(ptsCRS);
  // encerra: uma forma por confirmação (evita criar várias sem querer)
  FORMA.tipo=null; FORMA.dim=null;
  if(typeof setTool==='function') setTool('select');
}
function formaCria(ptsCRS){
  const tipoNome=FORMA_DEFS[FORMA.tipo]? FORMA_DEFS[FORMA.tipo].nome : 'Forma';
  let alvo=activeLayer();
  if(!alvo || alvo.gtype!=='polygon'){
    alvo=(S.layers||[]).find(x=>x.name==='Formas' && x.gtype==='polygon');
    if(!alvo){ alvo=addLayer({name:'Formas', gtype:'polygon', crs:S.workCRS, features:[],
      fields:[{name:'FID',type:'N',length:9,decimal:0},{name:'FORMA',type:'C',length:20,decimal:0},
              {name:'AREA_M2',type:'N',length:16,decimal:2},{name:'PERIM_M',type:'N',length:12,decimal:2}],
      color:'#4aa3df'}); }
  }
  if(!alvo){ toast('Não consegui criar a camada'); return; }
  let A=0,P=0;
  for(let i=0;i<ptsCRS.length-1;i++){ const a=ptsCRS[i],b=ptsCRS[i+1];
    A+=a[0]*b[1]-b[0]*a[1]; P+=Math.hypot(b[0]-a[0],b[1]-a[1]); }
  A=Math.abs(A)/2;
  (['FORMA','AREA_M2','PERIM_M']).forEach(nm=>{ if(!(alvo.fields||[]).some(f=>f.name===nm)){
    const t=nm==='FORMA'?{name:nm,type:'C',length:20,decimal:0}:{name:nm,type:'N',length:16,decimal:2};
    alvo.fields=alvo.fields||[]; alvo.fields.push(t); } });
  const props={FID:(alvo.features.length+1), FORMA:tipoNome, AREA_M2:+A.toFixed(2), PERIM_M:+P.toFixed(2)};
  // polígono no CCMGIS: geom = [anel] (multi-anel), multi:true — igual ao desenho normal
  const feat={geom:[ptsCRS], multi:true, props};
  alvo.features.push(feat);
  if(typeof undoPush==='function') undoPush({t:'feat',L:alvo,feat});
  try{ drawLayer(alvo); }catch(e){}
  refreshUI();
  if(typeof openFeatForm==='function') openFeatForm(alvo,feat);
  else toast(tipoNome+' criada · '+((typeof fmtArea==='function')?fmtArea(A):(A.toFixed(1)+' m²')));
}
function formaPreview(latlng){
  if(!FORMA.tipo || !FORMA.dim) return;
  const sn=(typeof snapLatLng==='function')?snapLatLng(latlng,null,{flash:false}):{latlng,snapped:false};
  const ll0=sn.snapped?sn.latlng:latlng;
  const ctr=fromWGS(S.workCRS, ll0.lng, ll0.lat);
  const ptsCRS=formaGeom(FORMA.tipo, ctr, FORMA.dim, FORMA.ang);
  const ll=ptsCRS.map(p=>{ const w=toWGS(S.workCRS,p[0],p[1]); return [w[1],w[0]]; });
  formaLimpaPrev();
  try{ FORMA.prev=L2.polygon(ll,{color:'#4aa3df',weight:2,dashArray:'5 4',fill:true,fillOpacity:0.12,
    interactive:false, pane:'alagis_desenho'}).addTo(map); }catch(e){}
}
function formaLimpaPrev(){ if(FORMA.prev){ try{ map.removeLayer(FORMA.prev); }catch(e){} FORMA.prev=null; } }
/* CÍRCULO POR ARRASTO: centro e ponto do raio vêm do mapa, com o ímã de
   sempre (centro de outro círculo, vértice, linha). O mapa não pode deslizar
   enquanto o raio é definido; o pan volta ao terminar ou cancelar. */
function formaArrastoPonto(latlng){
  const sn=(typeof snapLatLng==='function')?snapLatLng(latlng,null,{flash:false}):{latlng,snapped:false};
  const ll=sn.snapped?sn.latlng:latlng;
  return {ll, xy:fromWGS(S.workCRS, ll.lng, ll.lat)};
}
function formaArrastoFim(){
  const a=FORMA.arrasto; FORMA.arrasto=null;
  if(a&&a.pan){ try{ map.dragging.enable(); }catch(e){} }
}
function formaArrastoPrev(a,p){
  const R=Math.hypot(p.xy[0]-a.ctr[0], p.xy[1]-a.ctr[1]);
  formaLimpaPrev();
  if(!(R>0)) return R;
  const ll=formaGeom('circulo',a.ctr,{R},0).map(q=>{ const w=toWGS(S.workCRS,q[0],q[1]); return [w[1],w[0]]; });
  const w0=toWGS(S.workCRS,a.ctr[0],a.ctr[1]);
  const f2=v=>v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
  // a área é a do polígono de 72 lados que será criado
  const txt='R = '+f2(R)+' m · A = '+f2(formaAreaDe('circulo',{R}))+' m²';
  try{
    FORMA.prev=L2.layerGroup([
      L2.polygon(ll,{color:'#4aa3df',weight:2,dashArray:'5 4',fill:true,fillOpacity:0.12,interactive:false,pane:'alagis_desenho'}),
      L2.polyline([[w0[1],w0[0]],[p.ll.lat,p.ll.lng]],{color:'#f5a524',weight:2,interactive:false,pane:'alagis_desenho'}),
      L2.marker(p.ll,{interactive:false,keyboard:false,icon:L2.divIcon({className:'',iconSize:null,
        html:'<div id="formaRaioTxt" style="transform:translate(12px,-26px);white-space:nowrap;background:#112338;color:#fff;border:1px solid #f5a524;border-radius:5px;padding:2px 6px;font:600 12px Signika,sans-serif">'+txt+'</div>'})})
    ]).addTo(map);
  }catch(e){}
  return R;
}
function formaArrastoConclui(a,p){
  const R=Math.hypot(p.xy[0]-a.ctr[0], p.xy[1]-a.ctr[1]);
  formaLimpaPrev(); formaArrastoFim();
  if(!(R>0.001)){ toast('Raio nulo — o círculo não foi criado'); FORMA.tipo=null; if(typeof setTool==='function') setTool('select'); return; }
  FORMA.dim={R};
  const pts=formaGeom('circulo',a.ctr,{R},0);
  formaCria(pts);
  FORMA.tipo=null; FORMA.dim=null;
  if(typeof setTool==='function') setTool('select');
}
function formaCancela(){ FORMA.tipo=null; FORMA.dim=null; formaArrastoFim(); formaLimpaPrev(); }
function formaMenu(btn){
  const itens=Object.keys(FORMA_DEFS).map(k=>({ic:'poligono', nome:FORMA_DEFS[k].nome, run:()=>formaArma(k)}));
  if(typeof ribMiniMenu==='function') ribMiniMenu(btn,'Formas geométricas',itens);
}

function formaBackstop(){
  if(typeof map==='undefined' || !map || !map.getContainer) return false;
  const cont=map.getContainer(); if(cont._formaBS) return true; cont._formaBS=true;
  const LIMIAR=6;
  const llDe=ev=>{ const r=cont.getBoundingClientRect();
    return map.containerPointToLatLng([ev.clientX-r.left, ev.clientY-r.top]); };
  const controle=ev=>!!ev.target?.closest?.('.leaflet-control,.modal,.edbox,input,button,select,textarea');
  cont.addEventListener('pointerdown', ev=>{
    if(S.tool!=='forma') return; if(ev.button===1||ev.button===2) return;
    const a=FORMA.arrasto;
    if(a&&FORMA.tipo==='circulo'&&!controle(ev)){
      /* 1º aperto marca o centro; o mapa para de deslizar até o raio ser definido */
      if(a.fase==='centro'){
        const p=formaArrastoPonto(llDe(ev));
        FORMA.arrasto={fase:'raio',ctr:p.xy,ll:p.ll,down:{x:ev.clientX,y:ev.clientY},arrastou:false,pan:map.dragging.enabled(),ponteiro:ev.pointerId};
        try{ map.dragging.disable(); }catch(e){}
        try{ cont.setPointerCapture(ev.pointerId); }catch(e){}
      }else a.down2={x:ev.clientX,y:ev.clientY};
      ev.preventDefault(); ev.stopPropagation(); return;
    }
    cont._formaDown={x:ev.clientX, y:ev.clientY, moved:false};
  }, true);
  cont.addEventListener('pointermove', ev=>{
    if(S.tool!=='forma') return;
    const a=FORMA.arrasto;
    if(a&&a.fase==='raio'){
      if(a.down&&(Math.abs(ev.clientX-a.down.x)>LIMIAR||Math.abs(ev.clientY-a.down.y)>LIMIAR)) a.arrastou=true;
      try{ formaArrastoPrev(a,formaArrastoPonto(llDe(ev))); }catch(e){}
      ev.stopPropagation(); return;
    }
    if(cont._formaDown && (Math.abs(ev.clientX-cont._formaDown.x)>LIMIAR||Math.abs(ev.clientY-cont._formaDown.y)>LIMIAR))
      cont._formaDown.moved=true;
    if(FORMA.tipo && FORMA.dim){ try{ formaPreview(llDe(ev)); }catch(e){} }   // prévia segue o ponteiro
  }, true);
  cont.addEventListener('pointerup', ev=>{
    if(S.tool!=='forma') return;
    const a=FORMA.arrasto;
    if(a&&a.fase==='raio'){
      ev.preventDefault(); ev.stopPropagation();
      try{ if(cont.hasPointerCapture(ev.pointerId)) cont.releasePointerCapture(ev.pointerId); }catch(e){}
      if(a.down){                                // soltou o 1º aperto
        const arrastou=a.arrastou; a.down=null;
        if(arrastou){ try{ formaArrastoConclui(a,formaArrastoPonto(llDe(ev))); }catch(e){ toast(e.message||String(e)); } }
        else toast('Centro marcado — clique no ponto do raio');
        return;
      }
      if(a.down2){ a.down2=null; try{ formaArrastoConclui(a,formaArrastoPonto(llDe(ev))); }catch(e){ toast(e.message||String(e)); } }
      return;
    }
    if(a) return;                                // centro ainda não marcado
    const d=cont._formaDown; cont._formaDown=null;
    if(d && d.moved) return;                    // foi pan/arraste do mapa
    try{ formaClick(llDe(ev)); }catch(e){}
    ev.preventDefault(); ev.stopPropagation();
  }, true);
  return true;
}
/* ============================================================================
   BACIA DE RETENÇÃO / CONTENÇÃO paramétrica
   Dimensões de FUNDO C×L, profundidade P, ângulo, talude das paredes (H:V),
   rampa de acesso (largura/declividade/azimute). Amostra o MDT, escava o
   terreno (fundo plano na cota MÍNIMA da boca − P), gera as feições e calcula
   o volume de corte.
   ========================================================================== */
var BACIA = { armado:false, params:null, fase:null, ctr:null, ang:0, prev:null };
function baciaPreencheMDT(){
  const sel=document.getElementById('bcMDT');
  if(!sel)return;
  const fontes=drenProjeto.fontes(),projeto=String(S.projectId??'');
  const opcoes=fontes.map(r=>[String(r.id),r.name||('MDT '+r.id)]);
  const assinatura=JSON.stringify(opcoes),mesmoProjeto=sel.dataset.mdtProjeto===projeto;
  if(mesmoProjeto&&sel.dataset.mdtFontes===assinatura)return;
  const anterior=mesmoProjeto?sel.value:'';
  sel.replaceChildren(new Option('MDT: automático',''),...opcoes.map(([id,nome])=>new Option(nome,id)));
  if(opcoes.some(([id])=>id===anterior))sel.value=anterior;
  sel.dataset.mdtProjeto=projeto;
  sel.dataset.mdtFontes=assinatura;
}
function baciaGrade(){
  const fontes=drenProjeto.fontes(),sel=document.getElementById('bcMDT');
  const porId=id=>fontes.find(r=>String(r.id)===String(id));
  if(sel?.value&&sel.dataset.mdtProjeto===String(S.projectId??''))return porId(sel.value)?.d??null;
  const automatica=porId(S.topoRasterId)||porId(S.selRaster?.id)||porId(S.drenMDT)||
    fontes.find(r=>r.d===S.hidro?.dem)||fontes[0];
  return automatica?.d??null;
}
/* Grade nula: amostra NaN em qualquer ponto. A rampa usa a grade só para
   limitar o talude ao terreno natural, e todo ponto de amostragem já tem
   alternativa quando a cota não existe — a cota que manda é a da própria
   caixa. Com isto a rampa sai de uma caixa puramente vetorial, sem raster. */
function baciaGradeVazia(){
  return {xll:0, yll:0, cs:1, nc:1, nr:1, z:[NaN], vazia:true};
}
function createRainRouting(){
  'use strict';
  const sgb={source:'SGB 2025 · Itapeva/SP · ANA 02348031 / DAEE E5-045 · série 1946–2023',url:'https://rigeo.sgb.gov.br/handle/doc/25726',K:1029.1,a:0.2024,b:11.2,c:0.8131,min:10,max:1440,trMin:2,trMax:100};
  function nw(){
    return {name:'NW · conferência',idf:{...sgb},tr:100,area:2.5081,C:0.6853,tc:10,direct:648,start:2,rim:2.5,bottom:0,length:36,width:18,angle:75,
      goal:0.10,outlets:[1,2].map(n=>({id:'E'+n,name:'E'+n,type:'weir',crest:2,width:1.30,cd:1.70,down:'free'}))};
  }
  const finite=Number.isFinite;
  function problems(p){
    const e=[],f=p.idf||{};
    function need(ok,label){if(!ok)e.push(label);}
    need([f.K,f.a,f.b,f.c].every(finite)&&f.K>0&&f.c>0&&f.b+Math.max(10,f.min)>0,'Coeficientes válidos K, a, b e c da IDF');
    need(!!f.source,'Fonte da IDF');
    need(finite(f.min)&&finite(f.max)&&f.min>0&&Math.max(10,f.min)<=Math.min(1440,f.max),'Faixa de duração da IDF em minutos, com interseção entre 10 e 1.440');
    need(finite(f.trMin)&&finite(f.trMax)&&f.trMin>0&&f.trMax>=f.trMin&&finite(p.tr)&&p.tr>=f.trMin&&p.tr<=f.trMax,'TR dentro da faixa informada da IDF (anos)');
    need(finite(p.area)&&p.area>=0,'Área contribuinte do pátio em ha');
    need(finite(p.C)&&p.C>=0&&p.C<=1,'Coeficiente de deflúvio ponderado entre 0 e 1');
    need(finite(p.tc)&&p.tc>0,'Tempo de concentração positivo em minutos');
    need(finite(p.direct)&&p.direct>=0,'Área de chuva direta em m²');
    need(finite(p.rim)&&finite(p.bottom)&&p.rim>p.bottom,'Cotas de fundo e borda, em ordem crescente');
    need(finite(p.start)&&p.start>=p.bottom&&p.start<=p.rim,'Nível inicial entre fundo e borda');
    if(p.curve){
      const c=p.curve;
      need(Array.isArray(c)&&c.length>=2&&c.every((r,i)=>Array.isArray(r)&&r.length===2&&r.every(finite)&&r[1]>=0&&(!i||r[0]>c[i-1][0]&&r[1]>c[i-1][1]))&&c[0][0]<=p.bottom&&c.at(-1)[0]>=p.rim,'Curva cota–volume crescente em m e m³, do fundo até a borda');
    }else{
      const s=1/Math.tan(p.angle*Math.PI/180), inset=2*s*(p.rim-p.bottom);
      need([p.width,p.length,p.angle].every(finite)&&p.angle>0&&p.angle<=90&&p.width>inset&&p.length>inset,'Geometria interna retangular válida ou curva cota–volume');
    }
    need(Array.isArray(p.outlets)&&p.outlets.length>0,'Ao menos um extravasor');
    const seen=new Set();
    for(const [i,o] of (p.outlets||[]).entries()){
      const n=o.name||'Extravasor '+(i+1);
      need(o.id&&!seen.has(o.id),n+' · identificador único');seen.add(o.id);
      need(finite(o.crest)&&o.crest>=p.bottom&&o.crest<=p.rim,n+' · cota da soleira');
      need(['weir','pipe','slot','rating'].includes(o.type),n+' · tipo de abertura');
      if(o.type==='rating'){
        const c=o.rating;
        need(Array.isArray(c)&&c.length>=2&&c.every((r,j)=>Array.isArray(r)&&r.length===2&&r.every(finite)&&r[1]>=0&&(!j||r[0]>c[j-1][0]&&r[1]>=c[j-1][1]))&&c[0][0]===o.crest&&c[0][1]===0&&c.at(-1)[0]>=p.rim,n+' · curva cota–vazão cobrindo soleira e borda');
        need(['free','fixed'].includes(o.down),n+' · condição de jusante da curva');if(o.down==='fixed')need(finite(o.tail),n+' · cota de jusante da curva');continue;
      }
      need(finite(o.width)&&o.width>0,n+(o.type==='pipe'?' · diâmetro interno':' · largura útil'));
      need(finite(o.cd)&&o.cd>0&&(o.type==='weir'||o.cd<=1),n+' · coeficiente de descarga válido');
      if(o.type==='slot')need(finite(o.height)&&o.height>0,n+' · altura da abertura retangular');
      need(['free','fixed'].includes(o.down),n+' · condição de jusante');
      if(o.down==='fixed')need(finite(o.tail),n+' · cota de jusante');
    }
    if(p.goal!=null)need(finite(p.goal)&&p.goal>=0&&p.goal<=p.rim-p.bottom,'Borda livre de projeto entre zero e a profundidade da caixa');
    if(p.limit!=null)need(finite(p.limit)&&p.limit>0,'Capacidade positiva da escada em m³/s');
    return e;
  }
  function between(table,z){
    if(z<=table[0][0])return table[0][1];
    let lo=0,hi=table.length-1;
    while(hi-lo>1){const m=(lo+hi)>>1;if(table[m][0]<z)lo=m;else hi=m;}
    const a=table[lo],b=table[hi];return a[1]+(z-a[0])*(b[1]-a[1])/(b[0]-a[0]);
  }
  function storage(p){
    if(p.curve)return z=>between(p.curve,z);
    const s=1/Math.tan(p.angle*Math.PI/180), inset=2*(p.rim-p.bottom)*s, l=p.length-inset,b=p.width-inset;
    return z=>{const h=z-p.bottom;return h*(b*l+h*(s*(b+l)+h*4*s*s/3));};
  }
  function rate(o,z){
    const h=z-o.crest;
    if(h<=0)return 0;
    if(o.type==='rating')return between(o.rating,z);
    const tail=o.down==='fixed'?Math.max(0,o.tail-o.crest):0;
    if(tail>=h)return 0;
    if(o.type==='weir'){
      const free=o.cd*o.width*h**1.5;
      return tail>0?free*(1-(tail/h)**1.5)**0.385:free;
    }
    if(o.type==='slot'){
      const top=Math.min(h,o.height),sub=Math.min(top,tail);
      return o.cd*o.width*Math.sqrt(2*9.80665)*(sub*Math.sqrt(h-tail)+(2/3)*((h-sub)**1.5-(h-top)**1.5));
    }
    // Thin circular orifice: integrate horizontal strips under local differential head.
    const d=o.width,top=Math.min(h,d),sub=Math.min(top,tail);
    let areaFlow=0;
    for(const [a,b] of [[0,sub],[sub,top]]){
      if(b<=a)continue;
      for(let k=0;k<48;k++){
        const theta=(k+0.5)*Math.PI/48,y=a+(b-a)*(1-Math.cos(theta))/2;
        areaFlow+=2*Math.sqrt(Math.max(0,y*(d-y)))*Math.sqrt(2*9.80665*(h-Math.max(y,tail)))*(b-a)*Math.sin(theta)*Math.PI/96;
      }
    }
    return o.cd*areaFlow;
  }
  function model(p,open){
    const zs=new Set([p.bottom,p.start,p.rim]);
    for(let i=1;i<1200;i++)zs.add(p.bottom+(p.rim-p.bottom)*i/1200);
    for(const pair of p.curve||[])zs.add(pair[0]);
    for(const o of open){zs.add(o.crest);if(o.down==='fixed')zs.add(o.tail);if(o.type==='pipe')zs.add(o.crest+o.width);if(o.type==='slot')zs.add(o.crest+o.height);for(const r of o.rating||[])zs.add(r[0]);}
    const z=[...zs].filter(v=>v>=p.bottom&&v<=p.rim).sort((a,b)=>a-b),v=z.map(storage(p)),q=z.map(h=>open.reduce((s,o)=>s+rate(o,h),0));
    return {z,v,q,start:z.indexOf(p.start),n:z.length-1};
  }
  function intensity(p,d){const f=p.idf;return f.K*p.tr**f.a/(d+f.b)**f.c;}
  function simulate(p,m,d,step,trace){
    const D=d*60,T=p.tc*60,I=intensity(p,d),yard=I*p.C*p.area/360,direct=I*p.direct/3600000;
    const patio=t=>yard*Math.max(0,Math.min(t,D)-Math.max(0,t-T))/T;
    const inPeak=patio(Math.min(T,D))+direct;
    const {v,q,z,n}=m;let j=m.start,vol=v[j],height=z[j],flow=q[j],t=0;
    let qmax=flow,zmax=height,tpeak=0,spill=0,spillMax=0,inVol=0,outVol=0;
    const path=[],span=Math.max(D+T,2*T)/480;
    function point(t,qi,edge){path.push({t:t/60,qi,q:flow,z:height,spill:edge});}
    if(trace)point(0,direct,0);
    const tailEnd=D+T,ends=[...new Set([Math.min(D,T),Math.max(D,T),tailEnd])].sort((a,b)=>a-b);
    for(const end of ends){
      while(t<end-1e-7){
        const a=patio(t)+(t<D-1e-7?direct:0);
        const plateau=t>=Math.min(D,T)-1e-7&&end<=Math.max(D,T)+1e-7;
        let dt=Math.min(step,end-t);
        if(plateau&&(Math.abs(a-flow)<1e-10||height>=p.rim&&a>=flow))dt=end-t;
        const t1=t+dt,b=patio(t1)+(t<D-1e-7?direct:0),vin=dt*(a+b)/2;
        const rhs=vol+vin-dt*flow/2,half=dt/2;
        let nextV,nextZ,nextQ,over=0;
        if(rhs>=v[n]+half*q[n]){
          nextV=v[n];nextZ=z[n];nextQ=q[n];over=rhs-nextV-half*nextQ;j=n-1;
        }else{
          let lo=0,hi=n;
          while(hi-lo>1){const mid=(lo+hi)>>1;if(v[mid]+half*q[mid]<rhs)lo=mid;else hi=mid;}
          j=lo;
          const av=v[j]+half*q[j],bv=v[hi]+half*q[hi],u=Math.max(0,Math.min(1,(rhs-av)/(bv-av)));
          nextV=v[j]+u*(v[hi]-v[j]);nextZ=z[j]+u*(z[hi]-z[j]);nextQ=q[j]+u*(q[hi]-q[j]);
        }
        inVol+=vin;outVol+=Math.min(Math.max(0,vol+vin-v[0]),half*(flow+nextQ));spill+=over;spillMax=Math.max(spillMax,over/dt);
        vol=nextV;height=nextZ;flow=nextQ;t=t1;
        const peak=flow>qmax+1e-12;
        if(peak){qmax=flow;tpeak=t/60;}zmax=Math.max(zmax,height);
        if(trace&&(t>=path.at(-1).t*60+span||t===end||over>0&&!path.at(-1).spill))point(t,b,over/dt);
        if(trace&&Math.abs(t-D)<1e-7&&direct)point(t,patio(t),over/dt);
      }
    }
    // At D+tc the inflow is zero. All outlet ratings are monotone; a later rise is impossible.
    const residual=inVol-outVol-spill-(vol-v[m.start]);
    return {d,I,qmax,tpeak,zmax,free:p.rim-zmax,inPeak,spill,spillMax,inVol,outVol,residual,path};
  }
  function search(p,m,step){
    const a=Math.max(10,p.idf.min),b=Math.min(1440,p.idf.max),set=new Set([a,b]),cache=new Map();
    if(p.tc>=a&&p.tc<=b)set.add(p.tc);
    for(let d=a;d<b;d+=d<60?2:d<180?5:d<420?15:30)set.add(d);
    function run(d){if(!cache.has(d))cache.set(d,simulate(p,m,d,step,false));return cache.get(d);}
    const base=[...set].sort((x,y)=>x-y);base.forEach(run);
    // Refine every strict local maximum, including plateaus at the rim (spill breaks ties).
    for(const metric of ['qmax','zmax','inPeak','spill']){
      const values=base.map(d=>run(d)[metric]);
      for(let i=0;i<base.length;i++){
        const v=values[i],left=i?values[i-1]:-Infinity,right=i+1<base.length?values[i+1]:-Infinity;
        if(v<left||v<right||(v===left&&v===right))continue;
        if(v===0&&metric==='spill')continue;
        let l=base[Math.max(0,i-1)],h=base[Math.min(base.length-1,i+1)];
        for(let iter=0;iter<16&&h-l>0.045;iter++){
          const u=l+(h-l)/3,w=h-(h-l)/3;
          if(run(u)[metric]<run(w)[metric])l=u;else h=w;
        }
        const center=(l+h)/2;
        for(const d of [center,Math.floor(center*4)/4,Math.ceil(center*4)/4])if(d>=a&&d<=b)run(d);
      }
    }
    const list=[...cache.values()].sort((x,y)=>x.d-y.d);
    const best=key=>list.reduce((a,b)=>b[key]>a[key]+1e-10?b:a);
    return {out:best('qmax'),level:best('zmax'),input:best('inPeak'),overflow:best('spill'),count:list.length};
  }
  function scenario(p,outs){
    const m=model(p,outs);let step=Math.min(8,p.tc*3),old=search(p,m,step),next,dq,df;
    for(let k=0;k<4;k++){
      step/=2;next=search(p,m,step);
      dq=Math.abs(old.out.qmax-next.out.qmax);df=Math.abs(old.level.free-next.level.free);
      if(dq<=0.0002&&df<=0.0001&&step<=2)break;old=next;
    }
    next.out=simulate(p,m,next.out.qmax>0?next.out.d:next.level.d,step,true);
    return {...next,step,dq,df,stable:dq<=0.0002&&df<=0.0001,
      atPeak:outs.map(o=>({name:o.name,q:rate(o,next.out.zmax)}))};
  }
  function size(p){
    const ref=p.outlets[0];if(p.goal==null)return {note:'Informe a borda livre de projeto para dimensionar as aberturas.'};
    const target=p.rim-p.goal;
    if(target<=p.start&&p.area*p.C+p.direct>0&&p.outlets.every(o=>rate(o,p.start)===0))return {note:'A cota-alvo é incompatível com o nível inicial e a carga disponível nas soleiras.'};
    if(target<p.start)return {note:'O nível inicial já ultrapassa a cota-alvo.'};
    const homogeneous=['slot','weir'].includes(ref.type)&&p.outlets.every(o=>o.type===ref.type&&o.height===ref.height&&o.cd===ref.cd&&o.crest===ref.crest&&o.down===ref.down&&(o.down!=='fixed'||o.tail===ref.tail));
    if(!homogeneous){
      const add=p.outlets.find(o=>rate(o,target)>0)||ref;
      const base=model(p,p.outlets),qr=base.z.map(z=>rate(add,z));
      const each=p.outlets.map(o=>base.z.map(z=>rate(o,z)));
      const signature=new Set(),outages=[];
      for(const row of each){const k=JSON.stringify(row);if(!signature.has(k)){signature.add(k);outages.push(row);}}
      function check(n){
        const q=base.q.map((v,i)=>v+n*qr[i]);
        const normal=search(p,{...base,q},Math.min(2,p.tc*2));let free=normal.level.free,volume=normal.overflow.spill;
        for(const closed of outages){
          const s=search(p,{...base,q:q.map((v,i)=>Math.max(0,v-closed[i]))},Math.min(2,p.tc*2));
          free=Math.min(free,s.level.free);volume=Math.max(volume,s.overflow.spill);
        }
        return {free,q:normal.out.qmax,ok:free+1e-8>=p.goal&&volume<=1e-6,stairs:p.limit!=null?normal.out.qmax<=p.limit:null};
      }
      let low=Math.max(0,2-p.outlets.length),n=low,r=check(n);
      while(!r.ok&&n<1024){low=n+1;n=Math.max(1,2*n);r=check(n);}
      if(!r.ok)return {note:'A adição de cópias da abertura '+add.name+' não atingiu a borda livre na busca de até 1.024 aberturas adicionais. Reveja a soleira e a curva de descarga.'};
      while(low<n){const k=Math.floor((low+n)/2);if(check(k).ok)n=k;else low=k+1;}
      return {goal:p.goal,alternatives:[{...check(n),n:n+p.outlets.length,description:(n+p.outlets.length)+' aberturas no total · manter as existentes'+(n?' e acrescentar '+n+' iguais a '+add.name:'')}]};
    }
    const evB=w=>{const m=model(p,w>0?[{...ref,width:w}]:[]);return search(p,m,Math.min(4,p.tc*2));};
    function fits(r){return r.level.zmax<=target+1e-8&&r.overflow.spill<=1e-6;}
    let lo=0,hi=ref.width;
    if(fits(evB(0)))hi=0;
    else{
      let k=0;while(!fits(evB(hi))&&k++<24)hi*=2;
      if(k>24)return {note:'A cota-alvo não foi alcançada ampliando as soleiras. Confira o nível de jusante e o armazenamento.'};
      while(hi-lo>0.001){const mid=(lo+hi)/2;if(fits(evB(mid)))hi=mid;else lo=mid;}
    }
    const installed=p.outlets.length,copies=Math.max(2,installed);
    const unit=Math.max(0.01,Math.ceil(hi/(copies-1)*100)/100);
    const count=Math.max(2,1+Math.ceil(hi/ref.width));
    // Recheck rounded layouts with the same converged sweep used for the installed equipment.
    function option(n,w){
      const keep=scenario(p,[{...ref,width:(n-1)*w}]),all=scenario(p,[{...ref,width:n*w}]);
      return {n,w,h:ref.type==='slot'?ref.height:null,free:keep.level.free,q:all.out.qmax,ok:fits(keep)&&fits(all),stairs:p.limit!=null?all.out.qmax<=p.limit:null};
    }
    let A=option(copies,unit),B=option(count,ref.width);
    if(!A.ok)A=option(copies,unit+.01);
    if(!B.ok)B=option(count+1,ref.width);
    return {width:hi,alternatives:[A,B],goal:p.goal};
  }
  function calculate(p,withSizing=true){
    const missing=problems(p);if(missing.length)return {missing};
    const scenarios=[],cache=new Map();
    for(const closed of [null,...p.outlets]){
      const open=p.outlets.filter(o=>o!==closed);
      const key=JSON.stringify(open.map(({type,crest,width,height,cd,down,tail,rating})=>[type,crest,width,height,cd,down,tail,rating]).sort());
      if(!cache.has(key))cache.set(key,scenario(p,open));
      scenarios.push({...cache.get(key),closed:closed?.id||null,label:closed?closed.name+' fechado':'Todos livres',active:open.map(o=>o.id)});
    }
    return {missing:[],scenarios,sizing:withSizing?size(p):null};
  }
  return {sgb,nw,problems,storage,rate,model,simulate,search,intensity,calculate,size};
}

/* Geometry is in the metric CRS of the box. Distances follow the polyline. */
const boxAlignment=(()=>{
  const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
  const delta=(a,b)=>[b[0]-a[0],b[1]-a[1]];
  const clean=points=>points.filter((q,i)=>!i||distance(q,points[i-1])>1e-7).map(q=>q.slice(0,2));
  // Raio reto da crista para fora. A referência só fornece o rumo do trecho
  // mais próximo da boca. Sua posição ajuda a escolher entre faces viáveis.
  function orientarGuia(pontos,anel,largura,alcance,boca){
    const guia=clean(pontos),ring=baciaFechaAnel(anel);
    if(guia.length<2||guia.some(q=>!q.every(Number.isFinite)))throw Error('Escolha uma linha de orientação com dois vértices distintos.');
    const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
    const limitar=t=>Math.max(0,Math.min(1,t));
    function projetar(q,a,b){
      const v=delta(a,b);
      return mix(a,b,limitar(dot(delta(a,q),v)/dot(v,v)));
    }
    const area=ring.slice(1).reduce((s,q,i)=>s+cross(delta(ring[0],ring[i]),delta(ring[0],q)),0);
    if(Math.abs(area)<1e-8)throw Error('A caixa selecionada precisa ter uma crista fechada.');
    const faces=[];
    for(let i=1;i<ring.length;i++){
      const a=ring[i-1],b=ring[i],v=delta(a,b),len=distance(a,b);if(len<1e-7)continue;
      faces.push({a,b,v,len,normal:[Math.sign(area)*v[1]/len,-Math.sign(area)*v[0]/len]});
    }
    function comparar(a,b){
      for(let i=0;i<a.length;i++){const d=a[i]-b[i];if(Math.abs(d)>1e-7)return d;}
      return 0;
    }
    let ref,prioridade;
    for(let i=1;i<guia.length;i++){
      const p=guia[i-1],q=guia[i],len=distance(p,q),u=delta(p,q).map(v=>v/len);
      const meio=mix(p,q,.5),interior=baciaDentro(...meio,ring)?1:0;
      for(const f of faces){
        const aq=projetar(f.a,p,q),bq=projetar(f.b,p,q);
        const pares=[[p,projetar(p,f.a,f.b)],[q,projetar(q,f.a,f.b)],[aq,f.a],[bq,f.b]];
        const den=cross(u,f.v);
        if(Math.abs(den)>1e-10){
          const rel=delta(p,f.a),s=cross(rel,f.v)/den,t=cross(rel,u)/den;
          if(s>=-1e-7&&s<=len+1e-7&&t>=-1e-8&&t<=1+1e-8){
            const hit=mix(f.a,f.b,limitar(t));pares.push([hit,hit]);
          }
        }
        for(const [naLinha,naCrista] of pares){
          const peso=[distance(naLinha,naCrista),interior,boca?distance(boca,naCrista):0,
            Math.min(distance(naCrista,guia[0]),distance(naCrista,guia.at(-1))),-len];
          if(!prioridade||comparar(peso,prioridade)<0){
            ref={p,q,u,naCrista};prioridade=peso;
          }
        }
      }
    }
    const locais=[],vistos=new Set(),perimetro=faces.reduce((s,f)=>s+f.len,0);
    const espaco=Math.max(largura||0,perimetro/96);
    for(const f of faces){
      const produto=dot(ref.u,f.normal);
      if(Math.abs(produto)<1e-7)continue; // Um eixo tangente à face não atravessa a boca.
      const dir=ref.u.map(v=>Math.sign(produto)*v);
      function incluir(t,preferida=false){
        const pos=mix(f.a,f.b,limitar(t));
        const fora=[pos[0]+.001*dir[0],pos[1]+.001*dir[1]];
        if(baciaDentro(...fora,ring)&&baciaDistRing(...fora,ring)>1e-8)return;
        const chave=[...pos,...dir].map(v=>v.toFixed(7)).join(',');
        if(vistos.has(chave))return;
        vistos.add(chave);
        const deslocamento=Math.abs(cross(ref.u,delta(ref.p,pos)));
        const proximidade=distance(pos,projetar(pos,ref.p,ref.q));
        const peso=[preferida?0:1,deslocamento,proximidade,distance(pos,ref.naCrista),-Math.abs(produto)];
        locais.push({points:[pos,[pos[0]+alcance*dir[0],pos[1]+alcance*dir[1]]],peso});
      }
      if(boca&&distance(boca,projetar(boca,f.a,f.b))<1e-5)
        incluir(dot(delta(f.a,boca),f.v)/(f.len*f.len),true);
      const t=limitar(cross(delta(ref.p,f.a),ref.u)/cross(ref.u,f.v));
      incluir(t);
      // Oferece posições com espaço para a largura da tomada, também em quinas.
      const margem=Math.min(.5,largura/(2*Math.abs(produto)*f.len));
      incluir(Math.max(margem,Math.min(1-margem,t)));
      const n=Math.max(1,Math.ceil(f.len/espaco));
      for(let i=0;i<n;i++)incluir((i+.5)/n);
    }
    return locais.sort((a,b)=>comparar(a.peso,b.peso));
  }
  // Uma crista côncava pode ser cruzada novamente entre amostras de elevação.
  function eixoExterior(inicio,fim,anel){
    const ring=baciaFechaAnel(anel),u=delta(inicio,fim),l2=u[0]*u[0]+u[1]*u[1],estacas=[0,1];
    function incluir(t){if(t>0&&t<1)estacas.push(t);}
    for(let i=1;i<ring.length;i++){
      const a=delta(inicio,ring[i-1]),w=delta(ring[i-1],ring[i]),d=cross(u,w);
      if(Math.abs(d)>1e-10){
        const t=cross(a,u)/d;
        if(t>=-1e-8&&t<=1+1e-8)incluir(cross(a,w)/d);
      }else if(Math.abs(cross(a,u))<1e-8){
        for(const q of [a,delta(inicio,ring[i])])incluir((q[0]*u[0]+q[1]*u[1])/l2);
      }
    }
    estacas.sort((a,b)=>a-b);
    for(let i=1;i<estacas.length;i++){
      if(estacas[i]-estacas[i-1]<1e-9)continue;
      const q=mix(inicio,fim,(estacas[i-1]+estacas[i])/2);
      if(baciaDentro(...q,ring)||baciaDistRing(...q,ring)<1e-7)return false;
    }
    return true;
  }
  function clipGuide(points,ring,tolerance,ligacao){
    let a=clean(points);
    if(a.length<2||a.some(q=>!q.every(Number.isFinite)))throw Error('A linha-guia precisa de pelo menos dois vértices válidos.');
    const near=q=>baciaDistRing(q[0],q[1],ring),inside=q=>baciaDentro(q[0],q[1],ring);
    const end=a.at(-1),dist0=near(a[0]),dist1=near(end);
    if(inside(end)&&!inside(a[0])||inside(end)===inside(a[0])&&dist1<dist0)a.reverse();
    const hits=[];
    for(let i=1;i<a.length;i++){
      const p=a[i-1],v=delta(p,a[i]);
      for(let j=1;j<ring.length;j++){
        const w=delta(ring[j-1],ring[j]),off=delta(p,ring[j-1]),den=cross(v,w);
        if(Math.abs(den)<1e-10)continue;
        const t=cross(off,w)/den,u=cross(off,v)/den;
        if(t< -1e-8||t>1+1e-8||u< -1e-8||u>1+1e-8)continue;
        const pos=i-1+Math.max(0,Math.min(1,t)),h=mix(p,a[i],pos-(i-1));
        if(!hits.some(v=>Math.abs(v.pos-pos)<1e-7))hits.push({pos,h});
      }
    }
    hits.sort((u,v)=>u.pos-v.pos);
    if(hits.length>1)throw Error('A guia cruza a borda mais de uma vez. Selecione o trecho que sai da caixa.');
    if(hits.length){
      const {pos,h}=hits[0];
      a=clean([h,...a.slice(Math.floor(pos+1e-8)+1)]);
    }else if(ligacao&&!inside(a[0])&&near(a[0])>1e-6){
      // Estenda a tangente do primeiro trecho até a primeira face da caixa.
      // Tanto a interseção quanto o vértice da linha entram no perfil medido.
      const l=distance(a[0],a[1]),v=delta(a[1],a[0]).map(n=>n/l);
      let menor=Infinity;
      for(let j=1;j<ring.length;j++){
        const w=delta(ring[j-1],ring[j]),q=delta(a[0],ring[j-1]),den=cross(v,w);
        if(Math.abs(den)<1e-10)continue;
        const s=cross(q,w)/den,u=cross(q,v)/den;
        if(s>0&&u>=-1e-8&&u<=1+1e-8&&s<menor)menor=s;
      }
      if(!Number.isFinite(menor))throw Error('O prolongamento deste eixo não alcança a caixa selecionada. Ajuste o primeiro trecho em direção à crista ou use o traçado automático.');
      ligacao.distancia=menor;
      a=clean([[a[0][0]+menor*v[0],a[0][1]+menor*v[1]],...a]);
    }else if(near(a[0])<=tolerance){
      a=clean([baciaPontoMaisProximoRing(a[0],ring),...a.slice(1)]);
    }else throw Error('A linha-guia deve começar junto à borda ou cruzá-la para o lado de fora.');
    if(a.length<2||inside(mix(a[0],a[1],.01)))throw Error('A guia precisa sair da caixa e continuar pelo terreno.');
    return a;
  }
  const metres=v=>v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
  function routeError(code,message,position=null){
    return Object.assign(new Error(message),{code,position});
  }
  function missingTerrain(r,part='no eixo',p=r.p){
    return routeError('MISSING_MDT','Sem cota válida do MDT '+part+' na estaca '+metres(r.s)+' m (E '+metres(p[0])+' m, N '+metres(p[1])+' m). Confira a cobertura do MDT selecionado nesse ponto.',p);
  }
  function measured(points,withJoins=true){
    const a=clean(points),stations=[0],normals=[];
    if(a.length<2)throw Error('O traçado precisa ter comprimento positivo.');
    for(let i=1;i<a.length;i++){
      const v=delta(a[i-1],a[i]),l=distance(a[i-1],a[i]);
      normals.push([-v[1]/l,v[0]/l]);stations.push(stations[i-1]+l);
    }
    const joins=withJoins?a.map((q,i)=>{
      if(i===0)return normals[0];if(i===a.length-1)return normals.at(-1);
      const u=normals[i-1],v=normals[i],k=1+u[0]*v[0]+u[1]*v[1];
      if(k<.06)throw routeError('GUIDE_BEND','A guia inverte o sentido junto ao vértice '+(i+1)+', na estaca '+metres(stations[i])+' m. Abra essa curva.',q);
      return [(u[0]+v[0])/k,(u[1]+v[1])/k];
    }):null;
    function at(s){
      let lo=0,hi=a.length-1;
      while(hi-lo>1){const m=(lo+hi)>>1;if(stations[m]>s)hi=m;else lo=m;}
      const t=Math.max(0,Math.min(1,(s-stations[lo])/(stations[hi]-stations[lo])));
      return {p:mix(a[lo],a[hi],t),n:joins?mix(joins[lo],joins[hi],t):normals[lo],s};
    }
    return {at,stations,len:stations.at(-1)};
  }
  // Bracket the first loss of coverage within the current sampling interval.
  // A valid intersection can lie between the last full step and the raster edge.
  function coverageEdge(valid,missing,valueAt){
    for(let i=0;i<40&&missing-valid>1e-8;i++){
      const mid=(valid+missing)/2;
      if(Number.isFinite(valueAt(mid)))valid=mid;else missing=mid;
    }
    return {valid,missing};
  }
  function axis(points,z0,grade,terrain,step,limit){
    const vertices=clean(points),path=measured(vertices,false),until=limit==null,length=until?path.len:limit;
    if(!Number.isFinite(length)||length<=0||length>path.len+1e-5)throw Error('A linha-guia é mais curta que o comprimento informado.');
    const rows=[];
    function row(s){const r=path.at(s);r.z=z0+s*grade;r.zt=terrain?terrain(...r.p):null;return r;}
    // The final cross-section belongs to the excavated alignment. A bend beyond
    // the terrain intersection must not rotate it or invalidate the ramp.
    function finish(){
      const end=rows.at(-1);
      if(end.s<=1e-7)throw Error('O eixo já está à superfície na origem. Confira a cota inicial.');
      const used=vertices.filter((p,i)=>path.stations[i]<end.s-1e-7);
      const built=measured([...used,end.p]);
      for(const r of rows)r.n=built.at(r.s).n;
      return rows;
    }
    const first=row(0);rows.push(first);
    if(until&&!Number.isFinite(first.zt))throw missingTerrain(first);
    if(until&&first.zt<z0-1e-6)throw Error('O eixo começa acima do MDT. Confira a cota inicial e a posição.');
    const ends=path.stations.slice(1).filter(s=>s<length-1e-6).concat(length);
    for(const end of ends){
      const start=rows.at(-1).s,n=Math.max(1,Math.ceil((end-start)/step));
      for(let j=1;j<=n;j++){
        const prev=rows.at(-1);
        let r=row(start+(end-start)*j/n);
        if(until&&!Number.isFinite(r.zt)){
          const edge=coverageEdge(prev.s,r.s,s=>row(s).zt);
          r=row(edge.valid);
          if(r.zt-r.z>1e-8)throw missingTerrain(row(edge.missing));
        }
        if(until&&r.zt-r.z<=1e-8){
          if(prev.s===0&&prev.zt-prev.z<=1e-8)throw Error('O eixo já está à superfície na origem. Confira a cota inicial.');
          let low=prev.s,high=r.s;
          for(let k=0;k<35&&high-low>1e-7;k++){const mid=row((low+high)/2);
            if(!Number.isFinite(mid.zt))throw missingTerrain(mid);
            if(mid.zt>mid.z)low=mid.s;else high=mid.s;}
          rows.push(row((low+high)/2));return finish();
        }
        rows.push(r);
      }
    }
    if(until){
      const end=rows.at(-1),dz=end.zt-end.z;
      throw routeError('GUIDE_END','A guia terminou na estaca '+metres(end.s)+' m. O eixo ainda está '+metres(dz)+' m abaixo do MDT (projeto '+metres(end.z)+' m, terreno '+metres(end.zt)+' m). Prolongue a guia até o encontro.',end.p);
    }
    return finish();
  }
  const off=(r,w)=>[r.p[0]+w*r.n[0],r.p[1]+w*r.n[1]];
  const area2=(a,b,c)=>cross(delta(a,b),delta(a,c));
  function checkOutline(ring,closed=true){
    const pts=clean(ring),last=pts.length-1,grid=new Map();
    let xmin=Infinity,ymin=Infinity,xmax=-Infinity,ymax=-Infinity;
    for(const [x,y] of pts){xmin=Math.min(x,xmin);xmax=Math.max(x,xmax);ymin=Math.min(y,ymin);ymax=Math.max(y,ymax);}
    const bin=Math.max(1,Math.max(xmax-xmin,ymax-ymin)/Math.sqrt(pts.length));
    for(let i=0;i<last;i++){
      const a=pts[i],b=pts[i+1],checked=new Set();
      const left=Math.min(a[0],b[0]),right=Math.max(a[0],b[0]),bottom=Math.min(a[1],b[1]),top=Math.max(a[1],b[1]);
      for(let x=Math.floor(left/bin);x<=Math.floor(right/bin);x++)for(let y=Math.floor(bottom/bin);y<=Math.floor(top/bin);y++){
        const key=x+','+y;let items=grid.get(key);if(!items){items=[];grid.set(key,items);}
        for(const j of items){
          if(j>=i-1||closed&&i===last-1&&j===0||checked.has(j))continue;checked.add(j);
          const c=pts[j],d=pts[j+1];
          if(Math.min(c[0],d[0])>right||Math.max(c[0],d[0])<left||Math.min(c[1],d[1])>top||Math.max(c[1],d[1])<bottom)continue;
          if(area2(a,b,c)*area2(a,b,d)<=0&&area2(c,d,a)*area2(c,d,b)<=0)
            {
            const v=delta(a,b),w=delta(c,d),den=cross(v,w);
            let t;
            if(Math.abs(den)>1e-12)t=cross(delta(a,c),w)/den;
            else{
              const along=q=>((q[0]-a[0])*v[0]+(q[1]-a[1])*v[1])/(v[0]*v[0]+v[1]*v[1]);
              t=Math.max(0,Math.min(along(c),along(d)));
            }
            const p=mix(a,b,t);
            throw Object.assign(routeError('GUIDE_CROSS','A faixa de escavação cruza a si mesma.',p),{crossPoints:[a,c]});
          }
        }
        items.push(i);
      }
    }
  }
  /* Integral of positive depth over a linear triangle, including a cut/fill crossing. */
  function cutTriangle(a,b,c){
    const area=Math.abs(area2(a,b,c))/2,ds=[a[2],b[2],c[2]].sort((x,y)=>x-y),[x,y,z]=ds;
    if(z<=0)return 0;if(x>=0)return area*(x+y+z)/3;
    if(y<=0)return area*z*z*z/(3*(z-x)*(z-y));
    return area*((x+y+z)-x*x*x/((y-x)*(z-x)))/3;
  }
  function corridor(rows,width,side,terrain,base,step,trace){
    if(!(width>0&&Number.isFinite(width)&&side>=0&&Number.isFinite(side)))throw Error('Confira a largura e o talude de escavação.');
    const hw=width/2,edge=(r,u)=>off(r,u);
    let complete=!!terrain,volume=0;
    const natural=(x,y)=>terrain?terrain(x,y):null;
    function surface(r,w){
      const q=edge(r,w),zt=natural(...q);
      if(!Number.isFinite(zt))return null;
      return base?base(q,zt):zt;
    }
    function lateral(r,sign){
      if(side===0)return hw;
      const depth=w=>{const h=surface(r,sign*w);return h==null?null:h-r.z-(w-hw)/side;};
      let a=hw,fa=depth(a);
      if(fa==null)throw missingTerrain(r,'na borda da pista',edge(r,sign*hw));
      if(fa<=1e-7)return hw;
      let b=a;
      for(let k=0;k<20000;k++){
        b+=step;let f=depth(b);
        if(f==null){
          const boundary=coverageEdge(a,b,depth);
          b=boundary.valid;f=depth(b);
          if(f>0)throw missingTerrain(r,'no talude lateral',edge(r,sign*boundary.missing));
        }
        if(f<=0){for(let j=0;j<24;j++){const m=(a+b)/2,fm=depth(m);if(fm==null)throw missingTerrain(r,'no talude lateral',edge(r,sign*m));if(fm>0)a=m;else b=m;}return (a+b)/2;}
        a=b;
      }
      throw Error('O talude lateral não encontrou o terreno. Confira a seção.');
    }
    for(const r of rows){r.left=terrain?lateral(r,1):hw;r.right=terrain?lateral(r,-1):hw;}
    const collector=trace?boxJunction.collector(rows[0].p,(x,y,z)=>base([x,y],terrain(x,y))-z):null;
    function depthPoint(r,w){
      const xy=edge(r,w),z=surface(r,w),design=r.z+(side?Math.max(0,Math.abs(w)-hw)/side:0);
      if(!Number.isFinite(z)){
        complete=false;
        if(trace)throw missingTerrain(r,'na faixa de escavação',xy);
      }
      return [...xy,Number.isFinite(z)?z-design:0,design];
    }
    // Adjacent stations must share the same section vertices. Different
    // subdivisions create thin artificial holes along a curved cut.
    const cuts=trace?[rows.reduce((v,r)=>Math.max(v,r.right-hw),0),hw,hw,
      rows.reduce((v,r)=>Math.max(v,r.left-hw),0)].map(span=>Math.ceil(span/step)):null;
    if(terrain)for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i];
      const as=[-a.right,-hw,0,hw,a.left],bs=[-b.right,-hw,0,hw,b.left];
      for(let k=0;k<as.length-1;k++){
        const n=cuts?cuts[k]:Math.ceil(Math.max(as[k+1]-as[k],bs[k+1]-bs[k])/step);
        if(!n)continue;
        let A=depthPoint(a,as[k]),B=depthPoint(b,bs[k]);
        for(let j=1;j<=n;j++){
          const C=depthPoint(a,as[k]+(as[k+1]-as[k])*j/n),D=depthPoint(b,bs[k]+(bs[k+1]-bs[k])*j/n);
          if(area2(A,B,D)<-1e-7||area2(A,D,C)<-1e-7){
            const part=k===0?'O talude direito se sobrepõe':k===3?'O talude esquerdo se sobrepõe':'A pista se sobrepõe';
            const span=Math.max(a.left+a.right,b.left+b.right);
            throw routeError('GUIDE_BEND',part+' na curva entre as estacas '+metres(a.s)+' e '+metres(b.s)+' m. Largura da pista '+metres(width)+' m, faixa de escavação até '+metres(span)+' m. Abra a curva nesse trecho.',mix(a.p,b.p,.5));
          }
          if(collector){collector.triangle(A,B,D);collector.triangle(A,D,C);}
          volume+=cutTriangle(A,B,D)+cutTriangle(A,D,C);A=C;B=D;
        }
      }
    }
    const ring=(a,b)=>[...a,...b.slice().reverse(),a[0].slice()];
    const left=rows.map(r=>edge(r,hw)),right=rows.map(r=>edge(r,-hw));
    const ltop=rows.map(r=>edge(r,r.left)),rtop=rows.map(r=>edge(r,-r.right));
    const outline=ring(ltop,rtop);
    try{checkOutline(outline);}catch(err){
      if(err.code!=='GUIDE_CROSS')throw err;
      const stations=err.crossPoints.map(p=>rows[ltop.findIndex((q,i)=>distance(p,q)<1e-7||distance(p,rtop[i])<1e-7)]?.s);
      if(stations.every(Number.isFinite))err.message+=' Confira as seções próximas às estacas '+stations.map(metres).join(' e ')+' m.';
      throw err;
    }
    return {left,right,ltop,rtop,foot:ring(left,right),outline,cutMask:collector?.finish(),volume:complete?volume:null};
  }
  /* Point lookup in the actual swept sections, including mitred bends. */
  function visitFacets(R,i,visit){
    const a=R.sections[i-1],b=R.sections[i],h=R.hw,side=R.cutSide;
    const v=(r,w)=>[...off(r,w),r.z+(side?Math.max(0,Math.abs(w)-h)/side:0)];
    const wa=[-a.right,-h,0,h,a.left],wb=[-b.right,-h,0,h,b.left];
    for(let j=0;j<wa.length-1;j++){
      if(wa[j]===wa[j+1]&&wb[j]===wb[j+1])continue;
      const A=v(a,wa[j]),B=v(b,wb[j]),C=v(a,wa[j+1]),D=v(b,wb[j+1]);
      visit(A,B,D);visit(A,D,C);
    }
  }
  const indices=new WeakMap();
  function zAt(R,x,y){
    if(!R?.sections?.length)return null;
    let idx=indices.get(R);
    if(!idx){
      const bins=new Map(),tile=Math.max(4,R.hw*4,R.rampaLen/100||0),key=(a,b)=>a+','+b;
      for(let i=1;i<R.sections.length;i++){
        const points=[R.sections[i-1],R.sections[i]].flatMap(r=>[off(r,-r.right),off(r,r.left)]);
        const xs=points.map(q=>Math.floor(q[0]/tile)),ys=points.map(q=>Math.floor(q[1]/tile));
        for(let a=Math.min(...xs);a<=Math.max(...xs);a++)for(let b=Math.min(...ys);b<=Math.max(...ys);b++){
          const k=key(a,b);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(i);}
      }
      idx={get:(x,y)=>bins.get(key(Math.floor(x/tile),Math.floor(y/tile)))||[]};indices.set(R,idx);
    }
    let z=null;
    for(const i of idx.get(x,y)){visitFacets(R,i,(a,b,c)=>{
      const den=area2(a,b,c);if(Math.abs(den)<1e-12)return;
      const p=[x,y],u=area2(p,b,c)/den,v=area2(a,p,c)/den,w=1-u-v;
      if(Math.min(u,v,w)>=-1e-7){const s=u*a[2]+v*b[2]+w*c[2];z=z==null?s:Math.min(z,s);}
    });}
    return z;
  }
  function smoothGuide(points,tolerance,round){
    const a=clean(points),last=a.length-1;
    if(last<2)return {points:a,deviation:0};
    const budget=round?tolerance/2:tolerance;
    // Keep the two end tangents. Accept a replacement chord only when the
    // original chain stays within budget and travels forward on that chord.
    const keep=new Set([0,1,last-1,last]),pending=last>3?[[1,last-1]]:[];
    let chordError=0;
    while(pending.length){
      const [from,to]=pending.pop(),start=a[from],end=a[to],v=delta(start,end),len2=v[0]*v[0]+v[1]*v[1];
      let previous=0,worst=0,split=from,reverse=-1;
      for(let i=from+1;i<to;i++){
        const rel=delta(start,a[i]),t=len2?(rel[0]*v[0]+rel[1]*v[1])/len2:0;
        const d=distance(a[i],mix(start,end,Math.max(0,Math.min(1,t))));
        if(d>worst){worst=d;split=i;}
        if(reverse<0&&(t<previous-1e-9||t>1+1e-9||len2<1e-14))reverse=i;
        previous=t;
      }
      if(worst<=budget&&reverse<0){chordError=Math.max(chordError,worst);continue;}
      if(reverse>=0)split=reverse;
      keep.add(split);
      if(split>from+1)pending.push([from,split]);
      if(to>split+1)pending.push([split,to]);
    }
    const line=a.filter((_,i)=>keep.has(i));
    if(!round)return {points:line,deviation:chordError};
    const result=[line[0]];
    let cornerError=0;
    for(let i=1;i<line.length-1;i++){
      const p=line[i],before=line[i-1],after=line[i+1],lenIn=distance(before,p),lenOut=distance(p,after);
      const u=delta(p,before).map(d=>d/lenIn),v=delta(p,after).map(d=>d/lenOut);
      const sinHalf=Math.hypot(u[0]+v[0],u[1]+v[1])/2;
      if(sinHalf<1e-5||sinHalf>.98){result.push(p);continue;}
      // The midpoint of this symmetric quadratic is the closest point to
      // the replaced vertex. Including it bounds the two-way deviation.
      const trim=Math.min(.45*lenIn,.45*lenOut,2*budget/sinHalf);
      const first=mix(p,before,trim/lenIn),end=mix(p,after,trim/lenOut);
      for(let j=0;j<=8;j++){
        const t=j/8;
        result.push(mix(mix(first,p,t),mix(p,end,t),t));
      }
      cornerError=Math.max(cornerError,trim*sinHalf/2);
    }
    result.push(line.at(-1));
    return {points:clean(result),deviation:chordError+cornerError};
  }

  return {clipGuide,orientarGuia,eixoExterior,measured,axis,corridor,off,zAt,visitFacets,distance,checkOutline,smoothGuide};
})();

/* Box faces meet on the bisectors of their shared vertices. All distances are in metres. */
const boxCorner=(()=>{
  const cache=new WeakMap();
  function prepare(ring){
    if(cache.has(ring))return cache.get(ring);
    const vertices=[];
    for(const p of ring)if(!vertices.length||Math.hypot(p[0]-vertices.at(-1)[0],p[1]-vertices.at(-1)[1])>1e-8)vertices.push(p);
    if(vertices.length>1&&Math.hypot(vertices.at(-1)[0]-vertices[0][0],vertices.at(-1)[1]-vertices[0][1])<1e-8)vertices.pop();
    if(vertices.length<3)throw Error('A boca da caixa precisa de um contorno fechado.');
    const o=vertices[0];let area=0;
    const edges=vertices.map((a,i)=>{const b=vertices[(i+1)%vertices.length],x=b[0]-a[0],y=b[1]-a[1],len=Math.hypot(x,y);
      area+=(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);return {a,b,x,y,len};});
    const sign=area>0?1:-1;
    for(const e of edges){e.nx=sign*e.y/e.len;e.ny=-sign*e.x/e.len;}
    for(let i=0;i<edges.length;i++){const e=edges[i],prev=edges[(i+edges.length-1)%edges.length],k=1+prev.nx*e.nx+prev.ny*e.ny;
      if(k<1e-8)throw Error('Confira o vértice de retorno na boca da caixa.');
      e.join=[(e.nx+prev.nx)/k,(e.ny+prev.ny)/k];}
    cache.set(ring,edges);return edges;
  }
  function signed(ring,x,y){
    const edges=prepare(ring);let best=Infinity,nearest,tBest,dx,dy,inside=false;
    for(let i=0;i<edges.length;i++){
      const e=edges[i],u=x-e.a[0],v=y-e.a[1];
      if((e.a[1]>y)!==(e.b[1]>y)&&x<e.a[0]+(y-e.a[1])*e.x/e.y)inside=!inside;
      const t=Math.max(0,Math.min(1,(u*e.x+v*e.y)/(e.len*e.len))),a=u-t*e.x,b=v-t*e.y,d=a*a+b*b;
      if(d<best){best=d;nearest=i;tBest=t;dx=a;dy=b;}
    }
    if(best<1e-18)return 0;
    const e=edges[nearest],side=inside?-1:1;
    if(tBest>0&&tBest<1)return side*Math.sqrt(best);
    const j=tBest===0?(nearest+edges.length-1)%edges.length:(nearest+1)%edges.length,f=edges[j];
    return side*Math.max(0,side*(dx*e.nx+dy*e.ny),side*(dx*f.nx+dy*f.ny));
  }
  function edgeTerrain(e,g,level){
      const ts=[0,1],crossings=[];
      for(const [v,d,origin,cell] of [[e.a[0],e.x,g.xll,g.cs],[e.a[1],e.y,g.yll,g.csy||g.cs]]){
        if(Math.abs(d)<1e-12)continue;
        const start=(v-origin)/cell-.5,end=start+d/cell;
        for(let i=Math.ceil(Math.min(start,end));i<Math.max(start,end);i++){const t=(i-start)/(end-start);if(t>0&&t<1)ts.push(t);}
      }
      ts.sort((a,b)=>a-b);
      const z=t=>sampleZbil(g,e.a[0]+t*e.x,e.a[1]+t*e.y);
      let value=Infinity,station=0;
      function accept(t,v){if(v<value){value=v;station=t;}}
      for(let i=1;i<ts.length;i++){
        const a=ts[i-1],b=ts[i];if(b-a<1e-12)continue;
        const z0=z(a),z1=z(b),zm=z((a+b)/2);
        if(![z0,z1,zm].every(Number.isFinite))continue;
        accept(a,z0);accept(b,z1);accept((a+b)/2,zm);
        // A bilinear cell restricted to the segment is a quadratic.
        const A=2*(z0+z1-2*zm),B=z1-z0-A;
        const u=Math.abs(A)>1e-12?-B/(2*A):NaN,turn=a+u*(b-a);
        const stops=[a];
        if(u>0&&u<1){accept(turn,z(turn));stops.push(turn);}
        stops.push(b);
        if(Number.isFinite(level))for(let j=1;j<stops.length;j++){
          let left=stops[j-1],right=stops[j];const v=z(left)-level,w=z(right)-level;
          if(Math.abs(v)<1e-8)crossings.push(left);
          if(v*w<0){
            for(let k=0;k<30;k++){const mid=(left+right)/2;if((z(mid)>level)===(v>0))left=mid;else right=mid;}
            crossings.push((left+right)/2);
          }
        }
      }
      return {value,station,crossings};
  }
  function levels(ring,g){
    return prepare(ring).map(e=>edgeTerrain(e,g).value).filter(Number.isFinite);
  }
  function contact(D,g){
    if(D.rampa||!g||g.vazia)return null;
    const edges=prepare(D.arestaR),ring=[],zs=[],base=D.zAresta,tan=Math.tan(D.p.angCorte*Math.PI/180);
    const cell=Math.max(.02,Math.min(g.cs,g.csy||g.cs)),step=Math.max(.06,Math.min(1,cell*.45));
    const near=1e-7,height=base-D.zFundo,inner=Math.tan(D.p.angInt*Math.PI/180),run=baciaTaludeDistParaH(height,inner,D.p);
    const design=(s,z)=>s>=0?base+baciaCorteHEmDist(s,tan,D.p,Math.max(0,z-base)):
      D.zFundo+baciaTaludeHEmDist(Math.max(0,run+s),inner,D.p,height);
    function hit(e,next,t){
      const a=[e.a[0]+e.x*t,e.a[1]+e.y*t],n=[(1-t)*e.join[0]+t*next.join[0],(1-t)*e.join[1]+t*next.join[1]];
      const zt=sampleZbil(g,...a);if(!Number.isFinite(zt))return null;
      if(Math.abs(zt-base)<=near)return {p:a,z:zt};
      // Previously saved boxes can have a specified rim above the ground
      // along part of an edge. The real contact then lies on the inner face.
      const dir=zt>base?1:-1,pos=d=>[a[0]+dir*n[0]*d,a[1]+dir*n[1]*d];
      const gap=d=>{const q=pos(d),z=sampleZbil(g,...q);if(!Number.isFinite(z))return NaN;
        const s=signed(D.arestaR,...q);if(dir*s< -near)return NaN;
        return dir*(design(s,z)-z);};
      let lo=0,hi=0;
      const ds=step/Math.max(1,Math.hypot(...n)),max=Math.hypot(g.nc*g.cs,g.nr*(g.csy||g.cs));
      while(hi<max){hi+=ds;const f=gap(hi);if(!Number.isFinite(f))return null;if(f>=0)break;lo=hi;}
      if(hi>=max)return null;
      for(let k=0;k<36&&hi-lo>1e-8;k++){const m=(lo+hi)/2,v=gap(m);if(!Number.isFinite(v))return null;if(v>=0)hi=m;else lo=m;}
      const p=pos((hi+lo)/2);return {p,z:sampleZbil(g,...p)};
    }
    for(let i=0;i<edges.length;i++){
      const e=edges[i],next=edges[(i+1)%edges.length],n=Math.max(1,Math.ceil(e.len/step));
      const ts=Array.from({length:n},(_,j)=>j/n),{station,crossings}=edgeTerrain(e,g,base);
      for(const t of [station,...crossings])if(t*e.len>1e-6&&(1-t)*e.len>1e-6)ts.push(t);
      ts.sort((a,b)=>a-b);
      for(let j=0;j<ts.length;j++){if(j&&(ts[j]-ts[j-1])*e.len<1e-6)continue;
        const v=hit(e,next,ts[j]);if(!v)return null;ring.push(v.p);zs.push(v.z);}
    }
    ring.push(ring[0].slice());zs.push(zs[0]);
    try{boxAlignment.checkOutline(ring);}catch(_){return null;}
    const maxDz=ring.reduce((err,q,i)=>Math.max(err,Math.abs(zs[i]-design(signed(D.arestaR,...q),zs[i]))),0);
    return {ok:true,ring,zg:zs,cell:step,valid:ring.length-1,componentes:1,maxDz,metodo:'Concordância pela aresta da caixa × MDT'};
  }
  return {signed,levels,contact};
})();

/* Actual cut footprint, including the transition from the box floor. */
const boxJunction=(()=>{
  const A=boxAlignment,eps=1e-7;
  function extension(rows,width,floor,step){
    const a=rows[0],b=rows[1],len=A.distance(a.p,b.p),ux=(b.p[0]-a.p[0])/len,uy=(b.p[1]-a.p[1])/len,hw=width/2;
    const frame=p=>{const x=p[0]-a.p[0],y=p[1]-a.p[1];return [x*ux+y*uy,-x*uy+y*ux];};
    const xy=(s,w)=>[a.p[0]+s*ux-w*uy,a.p[1]+s*uy+w*ux],local=floor.map(frame),stations=[0];
    for(let i=1;i<local.length;i++){
      const [s,w]=local[i-1],[s1,w1]=local[i];
      if(Math.abs(w)<=hw+eps&&s<0)stations.push(s);
      if(w===w1)continue;
      for(const edge of [-hw,hw]){const t=(edge-w)/(w1-w);if(t>=0&&t<=1&&s+(s1-s)*t<0)stations.push(s+(s1-s)*t);}
    }
    function fits(s){
      const vs=[-hw,hw];
      for(let i=1;i<local.length;i++){const [a,v]=local[i-1],[b,w]=local[i];if(a===b)continue;
        const t=(s-a)/(b-a),p=v+t*(w-v);if(t>=0&&t<=1&&p> -hw&&p<hw)vs.push(p);}
      vs.sort((a,b)=>a-b);
      return vs.slice(1).every((v,i)=>{const p=xy(s,(vs[i]+v)/2);return baciaDentro(...p,floor)||baciaDistRing(...p,floor)<eps;});
    }
    const first=stations.sort((a,b)=>b-a).find(fits);
    if(first==null)throw Error('A largura da pista não cabe no fundo nessa direção. Ajuste a guia ou a largura da rampa.');
    const start=Math.min(first,0),count=Math.ceil(-start/step),extra=[];
    for(let i=0;i<count;i++){const s=start*(1-i/count);extra.push({p:xy(s,0),n:[-uy,ux],s,z:a.z});}
    return extra.concat(rows);
  }
  function collector(origin,depth){
    const C=window.ClipperLib,scale=100000,outline=new Map();
    const enc=p=>({X:Math.round((p[0]-origin[0])*scale),Y:Math.round((p[1]-origin[1])*scale)});
    const key=p=>p.X+','+p.Y;
    const decode=path=>{const r=path.map(p=>[origin[0]+p.X/scale,origin[1]+p.Y/scale]);r.push(r[0].slice());return r;};
    function crossing(a,b){
      // Starting inside the flat box floor can give an entire interval of zero cut.
      // Bisect the first positive depth instead of using the first zero sample.
      if(a[0]>b[0]||a[0]===b[0]&&a[1]>b[1])[a,b]=[b,a];
      let low=0,high=1;const positive=a[2]>eps;
      for(let i=0;i<26;i++){const t=(low+high)/2,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,z=a[3]+(b[3]-a[3])*t;
        if((depth(x,y,z)>eps)===positive)low=t;else high=t;}
      const t=(low+high)/2;return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
    }
    function triangle(a,b,c){
      const pts=[a,b,c],path=[];
      for(let i=0;i<3;i++){const p=pts[i],q=pts[(i+1)%3],ip=p[2]>eps,iq=q[2]>eps;
        if(ip)path.push(enc(p));if(ip!==iq)path.push(enc(crossing(p,q)));}
      if(path.length<3||C.Clipper.Area(path)===0)return;
      for(let i=0;i<path.length;i++){
        const p=path[i],q=path[(i+1)%path.length],from=key(p),to=key(q);
        if(from===to)continue;
        const opposite=to+'|'+from;
        if(!outline.delete(opposite))outline.set(from+'|'+to,{p,from,to});
      }
    }
    function finish(){
      // Interior triangle edges cancel in pairs. Only the boundary goes to
      // the polygon union, including both sides of islands of uncut ground.
      const next=new Map(),paths=[];
      for(const edge of outline.values()){
        if(!next.has(edge.from))next.set(edge.from,[]);
        next.get(edge.from).push(edge);
      }
      while(next.size){
        const first=next.keys().next().value,path=[];let at=first;
        do{
          const choices=next.get(at);
          if(!choices?.length)throw Error('O limite da escavação não fechou entre duas seções da guia.');
          const edge=choices.pop();if(!choices.length)next.delete(at);
          path.push(edge.p);at=edge.to;
        }while(at!==first);
        if(path.length>=3)paths.push(path);
      }
      const clip=new C.Clipper(),tree=new C.PolyTree();
      clip.AddPaths(paths,C.PolyType.ptSubject,true);
      clip.Execute(C.ClipType.ctUnion,tree,C.PolyFillType.pftNonZero,C.PolyFillType.pftNonZero);
      return C.JS.PolyTreeToExPolygons(tree).map(p=>[decode(p.outer),...p.holes.map(decode)]);
    }
    return {triangle,finish};
  }
  function edges(mp){return mp.flatMap(poly=>poly.flatMap(r=>r.slice(1).map((b,i)=>[r[i],b])));}
  function member(p,mp){return mp.some(poly=>baciaDentro(...p,poly[0])&&!poly.slice(1).some(h=>baciaDentro(...p,h)));}
  function inBounds(tri,mp){
    const xs=tri.map(p=>p[0]),ys=tri.map(p=>p[1]);
    let b=bounds.get(mp);if(!b){b=[Infinity,Infinity,-Infinity,-Infinity];
      for(const poly of mp)for(const p of poly[0]){b[0]=Math.min(b[0],p[0]);b[1]=Math.min(b[1],p[1]);b[2]=Math.max(b[2],p[0]);b[3]=Math.max(b[3],p[1]);}bounds.set(mp,b);}
    return !(Math.max(...xs)<b[0]||Math.min(...xs)>b[2]||Math.max(...ys)<b[1]||Math.min(...ys)>b[3]);
  }
  const bounds=new WeakMap();
  // Clip a breakline in XY and interpolate its existing Z on each split segment.
  function trim(f,mp,inside){
    const out=[],edges2=edges(mp);
    let run=null;
    for(let i=1;i<f.geom.length;i++){
      const a=f.geom[i-1],b=f.geom[i],dx=b[0]-a[0],dy=b[1]-a[1],rr=dx*dx+dy*dy;
      if(rr<1e-16)continue;
      const ts=[0,1],at=t=>[a[0]+t*dx,a[1]+t*dy],z=t=>(1-t)*f.zg[i-1]+t*f.zg[i];
      for(const [c,d] of edges2){
        const ex=d[0]-c[0],ey=d[1]-c[1],ux=c[0]-a[0],uy=c[1]-a[1],den=dx*ey-dy*ex;
        if(Math.abs(den)<1e-12){if(Math.abs(ux*dy-uy*dx)<1e-9){for(const pt of [c,d]){const t=((pt[0]-a[0])*dx+(pt[1]-a[1])*dy)/rr;if(t>0&&t<1)ts.push(t);}}continue;}
        const t=(ux*ey-uy*ex)/den,u=(ux*dy-uy*dx)/den;
        if(t>0&&t<1&&u>=-1e-8&&u<=1+1e-8)ts.push(t);
      }
      ts.sort((a,b)=>a-b);
      for(let j=1;j<ts.length;j++){
        const lo=ts[j-1],hi=ts[j];if(hi-lo<1e-9)continue;
        const mid=at((lo+hi)/2),on=mp.some(poly=>poly.some(r=>baciaDistRing(...mid,r)<2e-5));
        if(!on&&member(mid,mp)!==inside){run=null;continue;}
        const p0=at(lo),p1=at(hi);
        if(!run||A.distance(run.geom.at(-1),p0)>2e-5){run={...f,geom:[p0],zg:[z(lo)],multi:false};out.push(run);}
        run.geom.push(p1);run.zg.push(z(hi));
      }
    }
    if(out.length>1&&A.distance(out[0].geom[0],out.at(-1).geom.at(-1))<2e-5){
      const end=out.pop();out[0].geom=end.geom.concat(out[0].geom.slice(1));out[0].zg=end.zg.concat(out[0].zg.slice(1));
    }
    return out;
  }
  function boundaryWithOriginalNodes(ring,original){
    const out=[];
    for(let i=1;i<ring.length;i++){
      const a=ring[i-1],b=ring[i],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
      if(!len)continue;
      const inner=[];
      for(let k=0;k+1<original.length;k++){
        const p=original[k],px=p[0]-a[0],py=p[1]-a[1],s=(px*dx+py*dy)/len;
        if(s>1e-7&&s<len-1e-7&&Math.abs(px*dy-py*dx)<=1e-7*len)inner.push({s,p});
      }
      out.push(a);
      for(const {p} of inner.sort((u,v)=>u.s-v.s))if(A.distance(p,out.at(-1))>1e-7)out.push(p);
    }
    out.push(ring.at(-1));return out;
  }
  function clippedMesh(base,R,limit,ground,perfil){
    const mp=limit||R?.cutMask,xyz=[],idx=[],snap=new Map();
    function vertex(v){const k=v.map(n=>Math.round(n*1e5)).join('/');if(snap.has(k))return snap.get(k);
      const id=xyz.length/3;xyz.push(...v);snap.set(k,id);return id;}
    function face(a,b,c){if(Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))>1e-10)idx.push(vertex(a),vertex(b),vertex(c));}
    // Retain the XYZ of the original base right up to the join. On the
    // ramp side, split the contact line where it crosses each base facet.
    const joinRamp=R&&!R.extravasor&&!limit,shared=perfil||[],tol=1e-7;
    // The saved cut mask uses a 10-micrometre grid. Its boundary can lie
    // a few micrometres beyond the original unrounded section vertices.
    const match=2e-5,rim=joinRamp&&R.baseDaylight;
    const rimIndex=rim?.length?gradeSegs(edges([[rim]])):null;
    const maskIndex=joinRamp?gradeSegs(edges(mp)):null;
    let seamIndex;
    function nearby(grid,poly){
      if(!grid)return [];
      const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]);
      const left=Math.max(Math.min(...xs)-match,grid.mnX),right=Math.min(Math.max(...xs)+match,grid.mxX);
      const bottom=Math.max(Math.min(...ys)-match,grid.mnY),top=Math.min(Math.max(...ys)+match,grid.mxY);
      return left<=right&&bottom<=top?grid.caixa(left,bottom,right,top,new Set()):[];
    }
    function station(p,a,b){
      const dx=b[0]-a[0],dy=b[1]-a[1],n=Math.hypot(dx,dy);
      if(n<=tol||Math.abs((p[0]-a[0])*dy-(p[1]-a[1])*dx)>match*n)return NaN;
      return ((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(n*n);
    }
    const at=(a,b,t)=>a.map((v,k)=>v+t*(b[k]-v));
    function record(a,b){
      for(const j of nearby(maskIndex,[a,b])){
        const [u,v]=maskIndex.segs[j],s=station(u,a,b),t=station(v,a,b);
        if(!Number.isFinite(s)||!Number.isFinite(t))continue;
        const lo=Math.max(0,Math.min(s,t)),hi=Math.min(1,Math.max(s,t));
        if((hi-lo)*A.distance(a,b)>tol)shared.push([at(a,b,lo),at(a,b,hi)]);
      }
    }
    function joinFace(a,b,c){
      const corners=[a,b,c],candidates=Array.from(nearby(seamIndex,corners),j=>shared[j]);
      if(!candidates.length){face(a,b,c);return;}
      // Only lateral faces can transition to a different level at the join.
      // The road bed, including its end, retains its project elevation.
      const fixed=p=>!perfil&&(rim&&baciaDistRing(p[0],p[1],rim)<match||
        R?.pista&&(baciaDentro(p[0],p[1],R.pista)||baciaDistRing(p[0],p[1],R.pista)<match));
      const ends=corners.map(p=>{
        if(fixed(p))return p;
        for(const [u,v] of candidates){
          const t=station(p,u,v);
          const dt=match/A.distance(u,v);
          if(t>=-dt&&t<=1+dt)return at(u,v,Math.max(0,Math.min(1,t)));
        }
        return p;
      });
      const sides=corners.map((p,i)=>{
        const q=corners[(i+1)%3],midpoints=[];
        for(const [u,v] of candidates){
          const s=station(u,p,q),t=station(v,p,q);
          if(!Number.isFinite(s)||!Number.isFinite(t))continue;
          for(const [f,node] of [[s,u],[t,v]])if(f>tol&&f<1-tol){
            const xy=at(p,q,f);midpoints.push({f,p:fixed(xy)?xy:node});
          }
        }
        midpoints.sort((u,v)=>u.f-v.f);
        return [ends[i],...midpoints.filter((m,k,all)=>!k||m.f-all[k-1].f>tol).map(m=>m.p)];
      });
      const split=sides.map((v,i)=>v.length>1?i:-1).filter(i=>i!==-1);
      if(!split.length){face(...ends);return;}
      if(split.length===1){
        const k=split[0],edge=sides[k].concat([ends[(k+1)%3]]),apex=ends[(k+2)%3];
        for(let j=1;j<edge.length;j++)face(apex,edge[j-1],edge[j]);
        return;
      }
      const ring=sides.flat(),mid=ends[0].map((v,k)=>(v+ends[1][k]+ends[2][k])/3);
      for(let j=0;j<ring.length;j++)face(mid,ring[j],ring[(j+1)%ring.length]);
    }
    function clip(a,b,c,inside){
      const tri=[a,b,c],den=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);if(Math.abs(den)<1e-10)return;
      if(!inBounds(tri,mp)){if(!inside)face(a,b,c);return;}
      const pg=[[tri.map(q=>q.slice(0,2)).concat([a.slice(0,2)])]],op=inside?'intersection':'difference';
      const cut=polygonClipping[op](pg,mp);
      if(!cut.length)return;
      // Split lateral facets crossing the original basin perimeter. The
      // surveyed free edge outside the basin must retain the ramp planes.
      let parts=[[cut,!!(joinRamp&&inside)]];
      if(rimIndex&&inside){
        if(Array.from(nearby(rimIndex,tri)).length){
          parts=[[polygonClipping.intersection(cut,[[rim]]),true],
            [polygonClipping.difference(cut,[[rim]]),false]];
        }else parts[0][1]=baciaDentro(a[0],a[1],rim);
      }
      for(const [region,adjust] of parts)for(const poly of region){
        const rings=poly.map(r=>r.slice(0,-1)),flat=rings.flat();
        const tris=rings.length===1?baciaEarClip(rings[0]):THREE.ShapeUtils.triangulateShape(rings[0].map(p=>new THREE.Vector2(...p)),rings.slice(1).map(r=>r.map(p=>new THREE.Vector2(...p))));
        const vals=flat.map(([x,y])=>{
          const v=((x-a[0])*(c[1]-a[1])-(y-a[1])*(c[0]-a[0]))/den,w=((b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]))/den;
          let z=a[2]+v*(b[2]-a[2])+w*(c[2]-a[2]);
          if(limit&&mp.some(poly=>poly.some(r=>baciaDistRing(x,y,r)<2e-5))){
            const join=ground(x,y);if(Number.isFinite(join))z=join;
          }
          return [x,y,z];
        });
        if(joinRamp&&!inside){
          let offset=0;
          for(const ring of rings){
            for(let i=0;i<ring.length;i++)record(vals[offset+i],vals[offset+(i+1)%ring.length]);
            offset+=ring.length;
          }
        }
        const paint=adjust?joinFace:face;
        for(const [u,v,w] of tris)paint(vals[u],vals[v],vals[w]);
      }
    }
    const p=k=>Array.from(base.positions.slice(3*k,3*k+3));
    if(perfil){
      seamIndex=gradeSegs(perfil);
      for(let i=0;i<base.indices.length;i+=3)joinFace(p(base.indices[i]),p(base.indices[i+1]),p(base.indices[i+2]));
      return {positions:new Float64Array(xyz),indices:new Uint32Array(idx)};
    }
    for(let i=0;i<base.indices.length;i+=3)clip(p(base.indices[i]),p(base.indices[i+1]),p(base.indices[i+2]),!!limit);
    if(shared.length)seamIndex=gradeSegs(shared);
    if(R)for(let i=1;i<R.sections.length;i++)A.visitFacets(R,i,(a,b,c)=>clip(a,b,c,true));
    return {positions:new Float64Array(xyz),indices:new Uint32Array(idx)};
  }
  function conformarLimite(mesh,perfil){return clippedMesh(mesh,null,null,null,perfil);}
  return {extension,collector,trim,boundaryWithOriginalNodes,clippedMesh,conformarLimite};
})();

const boxWorks=(()=>{
  const el=id=>document.getElementById(id),A=boxAlignment;
  const isBox=L=>L?.tinSurface?.kind==='bacia-rampa-v1';
  const num=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
  const field=(name,type='N',decimal=3)=>({name,type,decimal,length:type==='C'?96:18});
  function fields(L){
    L.fields=L.fields||[];
    for(const def of [field('CORTE_M3'),field('Z_MDT_FIM'),field('FIM_E'),field('FIM_N'),field('TERMINO','C',0),field('GUIA','C',0),field('L_ESC_M'),field('TAL_HV')]){
      if(!L.fields.some(f=>f.name===def.name))L.fields.push(def);
    }
  }
  function convert(p,from,to){
    if(!from||!to||from===to)return p.slice(0,2);
    const out=proj4(from,to,p.slice(0,2));if(!out.every(Number.isFinite))throw Error('Confira o CRS da caixa, do MDT e da guia.');
    return out;
  }
  function terrainRaster(r){
    return !!r?.d&&r._v3?.papel!=='projeto'&&(!window.GeoMineChannelDEM||window.GeoMineChannelDEM.isElevation(r));
  }
  function ground(L,fallback,source,usarOriginal=false){
    const d=L.tinSurface,rows=S.rasters||[],requested=source||'';
    const linked=requested||((d.rasterId!=null)?String(d.rasterId):'');
    const raster=linked?rows.find(r=>String(r.id)===linked):baciaMdtDaSuperficie(L);
    const candidate=raster||(!linked&&rows.find(r=>r.d===fallback));
    if(candidate&&!terrainRaster(candidate))throw Error('Escolha um MDT de terreno para a escavação.');
    const grade=linked==='hidro'?S.hidro?.dem:raster?.d||(!linked?fallback:null);
    const g=usarOriginal?encaixeExtravasor.gradeDaObra(grade):grade;
    if(!g||g.vazia||(!g.z&&!g.tin))return null;
    const crs=L.crs||S.workCRS,src=g.crs||g.srcCRS||grade.crs||grade.srcCRS||crs,unit=proj4.defs(crs);
    if(unit?.projName==='longlat'||(unit?.units&&!['m','meter','metre','meters'].includes(unit.units)))throw Error('A caixa precisa estar em um CRS projetado em metros.');
    const ref=convert(d.ctr,crs,src),dx=g.cs,dy=g.csy||dx;
    const step=Math.min(A.distance(d.ctr,convert([ref[0]+dx,ref[1]],src,crs)),A.distance(d.ctr,convert([ref[0],ref[1]+dy],src,crs)));
    if(!(step>0&&Number.isFinite(step)))throw Error('A resolução da grade do MDT é inválida.');
    const extent=[[g.xll,g.yll],[g.xll+g.nc*dx,g.yll],[g.xll,g.yll+g.nr*dy],[g.xll+g.nc*dx,g.yll+g.nr*dy]].map(p=>convert(p,src,crs));
    const reach=Math.max(...extent.map(q=>A.distance(q,d.ctr)))*2+step;
    function sample(x,y){
      const q=convert([x,y],crs,src);
      if(q[0]<g.xll||q[1]<g.yll||q[0]>g.xll+g.nc*dx||q[1]>g.yll+g.nr*dy)return NaN;
      if(!g.tin){
        const c=Math.min(g.nc-1,Math.max(0,(q[0]-g.xll)/dx-.5)),r=Math.min(g.nr-1,Math.max(0,g.nr-.5-(q[1]-g.yll)/dy));
        const x0=Math.floor(c),y0=Math.floor(r);
        for(const ii of [x0,Math.ceil(c)])for(const jj of [y0,Math.ceil(r)]){
          const v=g.z[jj*g.nc+ii];if(!Number.isFinite(v)||v===g.noData||v===g.nodata)return NaN;
        }
      }
      const z=sampleZbil(g,...q);return Number.isFinite(z)?z:NaN;
    }
    return {sample,step,reach,grid:g,crs:src,id:candidate?.id??(g===S.hidro?.dem?'hidro':null),name:candidate?.name||(g===S.hidro?.dem?'MDT hidrológico':'MDT da caixa')};
  }
  const activeMode=()=>el('secBacia')?.dataset.workMode;
  // A orientação usa a mesma parte que o mapa desenha e seleciona, inclusive
  // nas linhas antigas cujo aninhamento não corresponde ao indicador multi.
  function erroLinhaEixo(ly,part){
    if(!Array.isArray(part)||part.length<2||!part.every(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])))
      return 'A linha de orientação precisa ter pelo menos dois vértices com coordenadas válidas.';
    const a=part[0],tol=proj4.defs(ly.crs||S.workCRS)?.projName==='longlat'?1e-10:1e-7;
    if(A.distance(a,part.at(-1))>tol)return '';
    let b=a,dist=0;
    for(const p of part){const d=A.distance(a,p);if(d>dist){dist=d;b=p;}}
    if(dist<=tol)return 'Os vértices da linha selecionada coincidem. Escolha uma linha com comprimento.';
    // Uma linha CAD que retorna pelo mesmo segmento ainda tem um único rumo.
    const dx=b[0]-a[0],dy=b[1]-a[1];
    const contorno=part.some(p=>Math.abs(dx*(p[1]-a[1])-dy*(p[0]-a[0]))/dist>tol);
    return contorno?'A feição selecionada é um contorno fechado. Escolha uma linha aberta para orientar o traçado.':'';
  }
  function itemEixo(){
    const itens=S.msel?.items||[];
    return itens.length?(itens.length===1?itens[0]:null):S.selFeat;
  }
  function eixoDoMapa(item){
    if(!item)return {erro:S.msel?.items?.length>1?'Há várias feições selecionadas. Escolha uma única linha ou uma parte na lista.':'Selecione uma linha no mapa ou na lista.'};
    const ly=S.layers.find(l=>String(l.id)===String(item.layerId??item.layer?.id)),i=Number(item.idx),f=ly?.features?.[i];
    if(ly?.gtype!=='line'||!f)return {erro:'A seleção atual precisa ser uma feição de linha. Escolha a linha no mapa ou na lista.'};
    const partes=snapRingPartsOf(ly,f);
    let alvo=partes.length===1?partes[0]:partes.find(p=>p.sourceRingIndex===item.partIdx);
    if(!alvo){
      const validas=partes.filter(p=>!erroLinhaEixo(ly,p.ring));
      if(validas.length===1)alvo=validas[0];
      else return {ly,f,erro:'Escolha a parte da linha que vai orientar o traçado, no mapa ou na lista.'};
    }
    const erro=erroLinhaEixo(ly,alvo.ring);
    return {ly,f,part:alvo.ring,erro,key:JSON.stringify([String(ly.id),i,alvo.sourceRingIndex])};
  }
  function opcoesLinhaGuia(ly,f,i){
    const opcoes=[];
    const partes=snapRingPartsOf(ly,f);
    for(const {ring:part,sourceRingIndex:j} of partes){
      if(erroLinhaEixo(ly,part))continue;
      const props=f.props||{},nome=props.NOME||props.NAME||props.PERFIL;
      const rotulo=nome||(isBox(ly)&&props.TIPO?(props.EXT_ID?props.EXT_ID+' · ':'')+props.TIPO:'Feição '+(i+1));
      const o=new Option(ly.name+' · '+rotulo+(partes.length>1?' · parte '+(j+1):''),JSON.stringify([String(ly.id),i,j]));
      o.origemGuia={ly,f,part,unica:partes.length===1,nome:!!(nome||props.EXT_ID&&props.TIPO)};
      opcoes.push(o);
    }
    return opcoes;
  }
  function listarEixos(select,preferida){
    const anterior=select.selectedOptions[0],a=anterior?.origemGuia,opcoes=document.createDocumentFragment();
    let mantida='';
    for(const ly of S.layers){
      if(ly.gtype!=='line')continue;
      ly.features.forEach((f,i)=>{
        for(const o of opcoesLinhaGuia(ly,f,i)){
          if(a?.f===f&&a.part===o.origemGuia.part)mantida=o.value;
          opcoes.append(o);
        }
      });
    }
    select.replaceChildren(new Option(opcoes.childElementCount?'Escolha uma linha do projeto':'Nenhuma linha disponível no projeto',''),opcoes);
    if(anterior?.value==='salva'){select.add(anterior);select.value='salva';}
    else select.value=mantida;
    if(preferida&&!preferida.erro)select.value=preferida.key;
  }
  function lerEixo(select,L){
    const opt=select.selectedOptions[0],ref=opt?.origemGuia;
    if(!ref||!S.layers.includes(ref.ly))throw Error('A linha de orientação saiu do projeto. Escolha a linha novamente.');
    const {ly,f}=ref,i=ly.features.indexOf(f),partes=i<0?[]:snapRingPartsOf(ly,f);
    const alvo=partes.find(p=>p.ring===ref.part)||(ref.unica&&partes.length===1?partes[0]:null);
    if(!alvo)throw Error('A feição ou a parte escolhida saiu do projeto. Escolha a linha de orientação novamente.');
    const part=alvo.ring,erro=erroLinhaEixo(ly,part);
    if(erro)throw Error(erro);
    const geom=f.geom,crs=ly.crs,para=L.crs||S.workCRS,original=part.map(p=>convert(p,crs,para));
    return {key:JSON.stringify([String(ly.id),i,alvo.sourceRingIndex]),name:opt.text,points:original,
      vigente:(completa=false)=>S.layers.includes(ly)&&ly.features[i]===f&&ly.crs===crs&&f.geom===geom&&
        (part===geom||geom[alvo.sourceRingIndex]===part)&&part.length===original.length&&
        (!completa||part.every((q,k)=>A.distance(convert(q,crs,para),original[k])<1e-7))};
  }

  function observarMapa(){
    const item=itemEixo(),ly=item&&S.layers.find(l=>String(l.id)===String(item.layerId??item.layer?.id));
    const f=ly?.features?.[item?.idx];
    return {item,idx:item?.idx,f,geom:f?.geom,parte:item?.partIdx,projeto:S.projectId};
  }
  let selecaoGuiaRampa=null;
  function sincronizarGuiaRampa(forcar=false){
    if(activeMode()!=='rampa'||el('bcRampMethod').value!=='guide')return false;
    const s=el('bcRampGuide'),agora=observarMapa(),ant=selecaoGuiaRampa;
    if(!forcar&&ant&&ant.projeto===agora.projeto&&ant.item===agora.item&&ant.idx===agora.idx&&ant.parte===agora.parte){
      // Uma atualização do painel ou a renumeração de feições não é um novo clique no mapa.
      if(ant.f!==agora.f||ant.geom===agora.geom||s.selectedOptions[0]?.origemGuia?.f!==agora.f)return false;
    }
    selecaoGuiaRampa=agora;
    const q=eixoDoMapa(agora.item);
    if(q.erro){
      if(q.ly||forcar){
        if(q.ly)s.value='';
        s.dispatchEvent(new Event('change',{bubbles:true}));
        resultPanel('rampa',q.erro);
      }
      return false;
    }
    s.value=q.key;
    const ref=s.selectedOptions[0]?.origemGuia;
    if(ref?.f!==q.f||ref.part!==q.part)listarEixos(s,q);
    if(!s.value)return false;
    s.dispatchEvent(new Event('change',{bubbles:true}));
    resultPanel('rampa','Linha-guia · '+s.selectedOptions[0].text);
    return true;
  }
  function prepararGuiaRampa(){
    if(activeMode()!=='rampa'||el('bcRampMethod').value!=='guide')return;
    if(!prepareDrawingCommand())return;
    if(S.tool!=='select')setTool('select');
    if(!el('bcRampGuide').value&&el('bcWorkBox').value)
      resultPanel('rampa','Toque na linha-guia no mapa ou escolha a linha na lista.');
  }
  function guiaNoMapa(ll,evento){
    if(S.tool!=='select'||!ll||evento?.button>0||activeMode()!=='rampa'||el('bcRampMethod').value!=='guide'||
        !el('secBacia').closest('#ribbonPop.on')||S._pickPonto||S._pickLimite||S._pickCadHatch||S._pickCavaFreeze)return false;
    // A menor distância decide entre partes abertas. Em um empate exato, prevalece a camada de cima.
    const camadas=camadasNaOrdemDeSelecao().filter(l=>l.gtype==='line'&&l.visible!==false&&!treeGroupHidden(l)).reverse();
    const toque=S.touch||evento?.pointerType==='touch';
    const hit=feicaoMaisProximaPx(ll,toque?Math.round(SNAP_PX*1.6):SNAP_PX,true,camadas,false,
      (l,parte)=>!erroLinhaEixo(l,parte));
    if(hit){
      pickFeature(hit.L,hit.idx,ll,{partIdx:hit.sourceRingIndex,apenasUma:true});
    }else{
      const msg='Toque sobre uma linha aberta e visível para escolher a guia da rampa.';
      if(el('bcRampGuide').value)toast(msg);else resultPanel('rampa',msg);
    }
    return true;
  }
  function guides(kind,L,preferirMapa=true){
    if(kind==='rampa'){
      const item=observarMapa(),s=el('bcRampGuide'),q=eixoDoMapa(item.item);
      selecaoGuiaRampa=item;
      listarEixos(s,preferirMapa?q:null);
      if(!s.value&&!q.erro)s.value=q.key;
      return;
    }
    const select=el((kind==='rampa'?'bcRamp':'bcOut')+'Guide'),prev=select.value,options=[];
    const sel=S.selFeat,selectedLayer=sel?.layer||S.layers.find(v=>v.id===sel?.layerId);
    let pre='';
    for(const ly of S.layers){
      if(ly.gtype!=='line'||ly===L||isBox(ly))continue;
      ly.features.forEach((f,i)=>{
        const segments=f.multi?f.geom:[f.geom];
        segments.forEach((part,j)=>{
          if(!Array.isArray(part)||part.length<2)return;
          const key=JSON.stringify([String(ly.id),i,j]),label=f.props?.NOME||f.props?.NAME||f.props?.PERFIL||'Feição '+(i+1);
          options.push(new Option(ly.name+' · '+label+(segments.length>1?' · parte '+(j+1):''),key));
          if(ly===selectedLayer&&sel.idx===i&&!j)pre=key;
        });
      });
    }
    select.replaceChildren(new Option(options.length?'Escolha uma linha do projeto':'Nenhuma linha disponível no projeto',''),...options);
    select.value=options.some(o=>o.value===prev)?prev:pre;
    return pre;
  }
  function selectGuide(kind,L,ring,g){
    const sel=el(kind==='rampa'?'bcRampGuide':'bcOutGuide');
    if(kind==='rampa'){
      if(!sel.value&&!sincronizarGuiaRampa(true))throw Error(eixoDoMapa(itemEixo()).erro||'Escolha a linha-guia da rampa.');
      const guia=lerEixo(sel,L);
      const points=A.clipGuide(guia.points,baciaFechaAnel(ring),Math.max(.1,Math.min(2,g?.step||.5)));
      return {...guia,points,ref:sel.selectedOptions[0].origemGuia,ligacao:0};
    }
    if(!sel.value)throw Error('Escolha a feição que servirá como linha-guia.');
    const [id,i,j]=JSON.parse(sel.value),ly=S.layers.find(l=>String(l.id)===id),f=ly?.features[i];
    if(!f||ly===L)throw Error('A linha-guia mudou. Selecione-a novamente.');
    const part=f.multi?f.geom[j]:f.geom;
    if(!Array.isArray(part)||part.length<2)throw Error('A linha de orientação mudou. Selecione-a novamente.');
    const original=part.map(p=>convert(p,ly.crs,L.crs||S.workCRS)),name=sel.selectedOptions[0].text;
    const points=A.clipGuide(original,baciaFechaAnel(ring),Math.max(.1,Math.min(2,g?.step||.5)));
    return {key:sel.value,name,points,ligacao:0};
  }
  function summary(R){
    if(!R)return '';
    const p=R.end;
    const cotas=Number.isFinite(R.targetElevation)?'Partida '+num(R.zStart)+' m · chegada '+num(R.targetElevation)+' m · declividade '+num(R.gradePct)+'%\n':'';
    return cotas+(R.hit?'Encontro do eixo com o MDT':R.manualRamp?'Fim projetado da rampa':'Fim no comprimento informado')+' · E '+num(p[0])+' m · N '+num(p[1])+' m\n'+
      'Extensão '+num(R.length)+' m · cota de projeto '+num(R.zEnd)+' m · cota do MDT '+num(R.zTerrain)+' m\n'+
      (R.volume==null?'Corte indisponível. Confira a cobertura do MDT.':(R.basis==='caixa'?'Corte adicional à caixa ≈ ':'Corte no terreno natural ≈ ')+num(R.volume)+' m³')+(R.terrain?' · '+R.terrain:'')+(R.resolution?' · célula de '+num(R.resolution)+' m':'')+
      (R.guideDeviation!=null?'\nEixo suavizado · desvio em relação à guia de até '+num(Math.ceil(R.guideDeviation*100)/100)+' m.':'');
  }
  function props(R){
    return {CORTE_M3:R.volume,Z_MDT_FIM:R.zTerrain,FIM_E:R.end[0],FIM_N:R.end[1],TERMINO:R.hit?'Encontro com MDT':'Comprimento informado',GUIA:R.guide||'',L_ESC_M:R.width,TAL_HV:R.side};
  }
  const direction=(a,b)=>{const n=A.distance(a,b);if(n<1e-7)throw Error('O traçado é muito curto.');return [(b[0]-a[0])/n,(b[1]-a[1])/n];};
  const lastRow=rows=>rows[rows.length-1];
  // A rampa reta deixa o terreno em estacas diferentes ao longo de sua largura.
  // O comprimento de projeto continua a ser medido no eixo. As seções após
  // esse ponto servem apenas para fechar o encontro físico pista/terreno.
  function fecharChegadaReta(rows,terrain,width,grade,step){
    const fim=rows.at(-1),hw=width/2,div=Math.max(2,Math.ceil(width/step)),
      normal=fim.n,dir=[normal[1],-normal[0]];
    const secao=d=>({s:fim.s+d,p:[fim.p[0]+d*dir[0],fim.p[1]+d*dir[1]],n:normal,
      z:fim.z+d*grade,aposEixo:true});
    const falta=r=>{
      let maior=-Infinity;
      for(let i=0;i<=div;i++){
        const w=-hw+width*i/div,xy=A.off(r,w),z=terrain.sample(...xy);
        if(!Number.isFinite(z))throw Error('O MDT termina antes do encontro de toda a largura da rampa com o terreno.');
        maior=Math.max(maior,z-r.z);
      }
      return maior>1e-7;
    };
    if(!falta(fim))return;
    let anterior=0;
    for(let d=step;d<=terrain.reach;d+=step){
      const r=secao(d);
      if(falta(r)){rows.push(r);anterior=d;continue;}
      let lo=anterior,hi=d;
      for(let j=0;j<28&&hi-lo>1e-7;j++){
        const m=(lo+hi)/2;if(falta(secao(m)))lo=m;else hi=m;
      }
      rows.push(secao(hi));return;
    }
    throw Error('A borda da rampa não encontrou o terreno no MDT.');
  }
  function geometryData(points,z,slope,width,side,g,limit,base,guide,floor,chegadaReta=false){
    const step=g?Math.max(.03,Math.min(2,g.step/2)):Math.max(.25,(limit||10)/40);
    if(limit==null&&!g)throw Error('Selecione ou carregue o MDT da caixa para calcular o encontro e a escavação.');
    const route=A.axis(points,z,slope,g?.sample,step,limit);
    const end=route.at(-1);
    if(chegadaReta)fecharChegadaReta(route,g,width,slope,step);
    const rows=floor?boxJunction.extension(route,width,floor,step):route;
    const band=A.corridor(rows,width,side,g?.sample,base,step,!!floor);
    const result={end:end.p.slice(),length:end.s,zEnd:end.z,zTerrain:Number.isFinite(end.zt)?end.zt:null,
      volume:band.volume,hit:limit==null,width,side,basis:base?'caixa':'terreno',terrain:g?.name||'',terrainId:g?.id??null,resolution:g?.step??null,guide:guide||''};
    return {rows,band,result};
  }
  function outletGeometry(e,L,update,usarOriginal=false){
    const r=e.alignment,w=e.tipo==='tubo'?e.diametro:e.largura,exc=r.width??w;
    if(!(w>0)||!Number.isFinite(e.cotaSoleira))throw Error('Informe a dimensão da abertura e a cota da soleira.');
    if(!(exc>=w))throw Error('A largura de escavação deve comportar a largura ou o diâmetro da abertura.');
    const encontro=r.termination==='mdt'?r.encontroMDT:null;
    const limite=r.termination==='length'?e.comp:encontro?.length??null;
    const assinatura=[w,e.cotaSoleira,e.decl||0,limite,r.width,r.side,r.termination,e.pos,e.dir,r.guide?.key,r.source];
    if(encontro)assinatura.push(encontro.zTerrain);
    const key=JSON.stringify(assinatura);
    if(update||r.key!==key||!r.sections?.length){
      const U=BACIA.ultima?.Lv===L?BACIA.ultima:null,g=ground(L,U?.g||baciaGrade(),r.source,usarOriginal);
      const limit=limite;
      if(!g&&limit==null)throw Error('Carregue o MDT para localizar a saída. O comprimento informado também permite desenhar sem MDT.');
      const reach=limit??g.reach,points=r.guide?.points||[e.pos,[e.pos[0]+reach*e.dir[0],e.pos[1]+reach*e.dir[1]]];
      const out=geometryData(points,e.cotaSoleira,-(e.decl||0)/100,exc,r.side,g,limit,null,r.guide?.name);
      if(encontro){
        out.result.hit=true;out.result.zTerrain=encontro.zTerrain;lastRow(out.rows).zt=encontro.zTerrain;
      }
      e.alignment={...r,key,requestedLength:r.termination==='mdt'?null:r.requestedLength??e.comp,sections:out.rows,report:out.result};
      e.fim=out.result.end;e.cotaSaida=out.result.zEnd;e.comp=out.result.length;
    }
    const {sections,report}=e.alignment;
    const a=sections.map(q=>A.off(q,w/2)),b=sections.map(q=>A.off(q,-w/2)),zs=sections.map(q=>q.z);
    const make=(tipo,geom,zg)=>({multi:false,geom,zg,props:{ORIGEM:'Extravasor',EXT_ID:e.id,NOME_EXT:e.nome||e.id,TIPO:tipo,TIPO_EXT:e.tipo==='tubo'?'Tubo':e.tipo==='orifRet'?'Orifício':e.tipo==='curva'?'Curva de descarga':'Vertedor',Q_M3S:e.Q??null,LARG_M:w,COMP_M:report.length,DECL_PCT:e.decl||0,AZIMUTE:e.az,COTA_INI:e.cotaSoleira,COTA_FIM:e.cotaSaida,POS_E:e.pos[0],POS_N:e.pos[1],...props(report)}});
    const ring=(left,right)=>[...left,...right.slice().reverse(),left[0]];
    const fs=[make(e.tipo==='tubo'?'Faixa de implantação do tubo':'Contorno do extravasor',ring(a,b),ring(zs,zs)),
      make('Eixo do extravasor',sections.map(r=>r.p.slice()),zs),make('Seção de entrada do extravasor',[a[0],b[0]],[zs[0],zs[0]]),make('Seção de saída do extravasor',[a.at(-1),b.at(-1)],[zs.at(-1),zs.at(-1)])];
    if(exc>w||report.side>0){
      const outer=(r,d)=>r.z+(report.side?(d-exc/2)/report.side:0);
      const lt=sections.map(q=>A.off(q,q.left)),rt=sections.map(q=>A.off(q,-q.right));
      fs.push(make('Limite da escavação do extravasor',ring(lt,rt),ring(sections.map(q=>outer(q,q.left)),sections.map(q=>outer(q,q.right)))));
    }
    return fs;
  }
  function readOutlet(U){
    const mode=el('bcOutMethod').value,termination=el('bcOutFinish').value;
    const width=el('bcOutTrench').valueAsNumber,side=el('bcOutSide').valueAsNumber;
    if(el('bcOutTrench').value&&!(width>0)||!(side>=0))throw Error('Confira a largura de escavação e o talude informado.');
    const source=el('bcWorkMDT').value;
    return {termination,width:Number.isFinite(width)?width:null,side,source,
      guide:mode==='guide'?selectGuide('extravasores',U.Lv,U.arestaR,ground(U.Lv,U.g,source)):null};
  }
  function context(L){
    if(!isBox(L)||!S.layers.includes(L))throw Error('Selecione uma caixa de retenção do projeto.');
    if(L.locked||typeof canEditLayer==='function'&&!canEditLayer(L,false))throw Error('A camada da caixa está bloqueada para edição.');
  }
  let rampIssue=null;
  function resultPanel(kind,msg){
    const target=el(kind==='rampa'?'bcRampResult':'bcOutResult');target.textContent=msg||'';target.hidden=!msg;
    if(kind==='rampa'){rampIssue=null;el('bcRampLocate').textContent='Ver término no mapa';el('bcRampSmooth').hidden=true;}
    el(kind==='rampa'?'bcRampLocate':'bcOutLocate').hidden=true;
  }
  function refreshResults(U){
    const e=rainOpenings(U?.Lv?.tinSurface).find(v=>v.id===el('bcExtAlvo')?.value);
    resultPanel('extravasores',e?.alignment?.report?(e.nome||e.id)+' · '+summary(e.alignment.report):'');
    resultPanel('rampa',U?.rampaInfo?.survey?summary(U.rampaInfo.survey):'');
    el('bcRampLocate').hidden=!U?.rampaInfo?.survey;el('bcOutLocate').hidden=!e?.alignment?.report;
  }
  function restorePlacement(U){
    const e=rainOpenings(U?.Lv?.tinSurface).find(v=>v.id===el('bcExtAlvo').value);
    if(e?.pos){
      el('bcExtI').value=e.decl??2;el('bcExtComp').value=e.alignment?.termination==='mdt'?'':e.alignment?.requestedLength??e.comp??6;el('bcExtAz').value=e.azManual??'';
      el('bcOutTrench').value=e.alignment?.width??'';el('bcOutSide').value=e.alignment?.side??0;
      el('bcOutFinish').value=e.alignment?.termination||'length';
      const guide=e.alignment?.guide;
      el('bcOutMethod').value=guide?'guide':'map';
      if(guide){
        const select=el('bcOutGuide'),option=[...select.options].find(o=>o.value===guide.key)||[...select.options].find(o=>o.text===guide.name);
        select.value=option?.value||'';
      }
      method('extravasores');
    }
    refreshResults(U);
  }
  function locate(kind){
    const L=S.layers.find(l=>String(l.id)===el('bcWorkBox').value),D=L?.tinSurface;
    const e=rainOpenings(D).find(v=>v.id===el('bcExtAlvo').value),ramp=kind==='rampa',r=ramp?D?.rampa?.survey:e?.alignment?.report;
    if(!r)return;
    const lonlat=toWGS(L.crs||S.workCRS,...r.end),ll=[lonlat[1],lonlat[0]];
    const label=document.createElement('div');label.style.whiteSpace='pre-line';
    label.textContent=(ramp?'Rampa de limpeza':(e.nome||e.id))+' · '+L.name+'\n'+summary(r);
    map.panTo(ll,{animate:false});window.L.popup().setLatLng(ll).setContent(label).openOn(map);
  }
  function porCota(){return activeMode()==='rampa'&&el('bcRampCriteria').value==='elevation';}
  function cotaPedida(){
    const texto=el('bcRampZ').value.trim(),z=Number(texto.replace(',','.'));
    if(!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(texto)||!Number.isFinite(z))throw Error('Informe a cota Z de chegada em metros.');
    return z;
  }
  function method(kind){
    const ramp=kind==='rampa',pr=ramp?'bcRamp':'bcOut',guide=el(pr+'Method').value==='guide';
    el(pr+'GuideRow').hidden=!guide;
    if(!ramp){el('bcExtAz').disabled=guide;el('bcExtComp').disabled=el('bcOutFinish').value!=='length';}
    else {el('bcRampaAz').disabled=guide;el('bcRampDaSelecao').hidden=!guide;}
    if(ramp){
      const cota=porCota(),botao=el('btnBaciaRampa');
      el('bcRampGradeRow').hidden=cota;el('bcRampZRow').hidden=el('bcRampZHint').hidden=!cota;
      botao.textContent=cota?(guide?'Conferir rampa pela linha-guia':'Conferir rampa — indicar partida'):(guide?'Gerar rampa pela linha-guia':'Gerar rampa — indicar chegada');
      botao.title=cota?'Calcular a declividade até a cota informada':botao.textContent;
    }
    else{el('btnBaciaExtDesenhar').textContent=guide?'Adicionar extravasor pela guia':'Adicionar extravasor na borda';}
  }
  function syncBox(populate=true,saidaSelecionada,caixaExplicita=null){
    const mode=activeMode();if(!['rampa','extravasores'].includes(mode))return;
    const select=el('bcWorkBox'),boxes=S.layers.filter(isBox);
    if(populate){
      const chosen=baciaCamadaSelecionada()||(boxes.includes(BACIA.ultima?.Lv)?BACIA.ultima.Lv:null)||(boxes.length===1?boxes[0]:null);
      select.replaceChildren(new Option('Escolha uma caixa',''),...boxes.map(l=>new Option(l.name,String(l.id))));
      select.value=chosen?String(chosen.id):'';
    }
    if(caixaExplicita)select.value=boxes.includes(caixaExplicita)?String(caixaExplicita.id):'';
    const L=boxes.find(l=>String(l.id)===select.value);
    if(mode==='rampa')baciaMostraAnguloDaRampa(L?.tinSurface);
    el('bcRampAbrirExtravasores').hidden=mode!=='rampa'||!rainOpenings(L?.tinSurface).length;
    const source=el('bcWorkMDT'),old=source.dataset.box===String(L?.id)?source.value:'';
    const rasters=drenMDTsDisponiveis().filter(o=>o.id==='hidro'||terrainRaster(S.rasters.find(r=>String(r.id)===String(o.id))));
    source.replaceChildren(new Option('MDT vinculado à caixa',''),...rasters.map(r=>new Option(r.nome,String(r.id))));
    source.dataset.box=String(L?.id);if(old&&[...source.options].some(o=>o.value===old))source.value=old;
    if(!L){if(mode==='extravasores')geometriaSaida.sincronizar(null);else {guides(mode,null,populate);baciaAtualizaBotaoMDT();}resultPanel(mode,'Selecione a caixa que receberá '+(mode==='rampa'?'a rampa.':'os extravasores.'));return;}
    const U=baciaAdotaSelecionada();
    guides(mode,L,populate);baciaAtualizaBotaoMDT();
    if(mode==='rampa'){
      const z=U?.rampaInfo?.targetElevation;
      el('bcRampCriteria').value=Number.isFinite(z)?'elevation':'grade';
      el('bcRampZ').value=Number.isFinite(z)?String(z).replace('.',','):'';
    }
    if(mode==='rampa'&&U?.rampaInfo){
      const R=U.rampaInfo;
      if(R.largura>0)el('bcRampaW').value=R.largura;
      if(R.ir>0)el('bcRampaI').value=Number((R.ir*100).toFixed(5));
      el('bcRampMethod').value=R.placement||(R.sections?'guide':'map');
      if(R.guide&&eixoDoMapa(itemEixo()).erro){
        const select=el('bcRampGuide'),opcoes=[...select.options];
        select.value=(opcoes.find(o=>o.value===R.guideKey&&o.text===R.guide)||opcoes.find(o=>o.text===R.guide))?.value||'';
      }
    }
    method(mode);
    if(mode==='extravasores'){restorePlacement(U);geometriaSaida.sincronizar(L,saidaSelecionada);}else refreshResults(U);
  }
  function open(mode,caixa=null){
    const panel=el('secBacia');panel.dataset.workMode=mode;if(mode!=='extravasores')geometriaSaida.limparMapa();
    if(mode==='caixa')el('bcCardResults').querySelector('.gm-card-step').textContent='4';
    if(mode==='rampa'||mode==='extravasores')syncBox(true,undefined,caixa);
    if(mode==='rampa')prepararGuiaRampa();
  }
  function bind(){
    geometriaSaida.vincular();
    el('bcRampCriteria').onchange=()=>{method('rampa');resultPanel('rampa','');};
    el('bcRampSmooth').onclick=()=>guidedRamp(true);
    el('bcRampDaSelecao').onclick=()=>{prepararGuiaRampa();sincronizarGuiaRampa(true);};
    el('bcRampGuide').addEventListener('change',()=>{selecaoGuiaRampa=observarMapa();resultPanel('rampa','');});
    el('bcAngCorte').addEventListener('input',()=>{
      if(!activeMode())el('bcRampSideAngle').placeholder=el('bcAngCorte').value.replace('.',',')||'45';
    });
    for(const id of ['bcRampGuide','bcRampMethod','bcRampZ','bcRampSideAngle','bcRampaW','bcRampaI','bcWorkMDT','bcWorkBox','bcRampaOn']){
      const reset=()=>{if(rampIssue||!el('bcRampSmooth').hidden)resultPanel('rampa','');};
      el(id).addEventListener('input',reset);el(id).addEventListener('change',reset);
    }
    el('bcRampLocate').onclick=()=>{
      if(!rampIssue)return locate('rampa');
      const {layer,position,message}=rampIssue;
      if(!S.layers.includes(layer)||String(layer.id)!==el('bcWorkBox').value)return;
      const ll=toWGS(layer.crs||S.workCRS,...position).reverse(),label=document.createElement('div');
      label.textContent=message;map.panTo(ll,{animate:false});window.L.popup().setLatLng(ll).setContent(label).openOn(map);
    };el('bcOutLocate').onclick=()=>locate('extravasores');
    el('bcWorkBox').onchange=()=>{
      const L=S.layers.find(l=>isBox(l)&&String(l.id)===el('bcWorkBox').value);
      if(L&&(activeMode()!=='rampa'||eixoDoMapa(itemEixo()).erro)){S.selFeat=null;S.activeId=L.id;}
      syncBox(false);
    };
    for(const kind of ['rampa','extravasores']){
      const p=kind==='rampa'?'bcRamp':'bcOut';
      el(p+'Method').onchange=()=>{
        guides(kind,S.layers.find(l=>String(l.id)===el('bcWorkBox').value));method(kind);
        if(kind==='rampa')prepararGuiaRampa();
      };
    }
    el('bcOutFinish').onchange=()=>method('extravasores');
    el('bcExtAlvo').addEventListener('change',()=>restorePlacement(BACIA.ultima));
  }


  /* Traçado geométrico da saída. O dimensionamento hidráulico fica na planilha. */
  const geometriaSaida=(()=>{
    const campo=n=>el('bcGeo'+n);
    const decimal=v=>v==null?'':String(v).replace('.',',');
    function numero(n){
      const input=campo(n),v=input.value.trim();
      if(input.validity.badInput)return NaN;
      if(!v)return null;
      if(input.type==='number')return input.valueAsNumber;
      return /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(v)?Number(v.replace(',','.')):NaN;
    }
    let previa=null,ocupado=false,overlay=null,edicao=null,tarefaAtual=null;
    const parametrosDoTracado=()=>JSON.stringify([el('bcWorkMDT').value,...['Modo','Eixo'].map(n=>campo(n).value)]);
    const taludeSalvo=e=>e?.alignment?.side??e?.alignment?.report?.side??0;
    const anguloDoTalude=talude=>Number((Math.atan2(1,talude)*180/Math.PI).toPrecision(13));
    function profundidadeDaSoleira(D){
      const profundidade=numero('Prof')??0,altura=D.zAresta-D.zFundo;
      if(campo('Prof').validity.badInput||!Number.isFinite(profundidade)||!Number.isFinite(altura)||profundidade<0||profundidade>altura+1e-6)
        throw Error('Informe a profundidade da soleira entre 0 e '+num(altura,3)+' m, medida a partir da boca da caixa.');
      return Math.min(profundidade,altura);
    }
    function mostrarCotas(D){
      const texto=campo('Cotas');
      if(!D){texto.textContent='';return;}
      try{
        const z=D.zAresta-profundidadeDaSoleira(D);
        texto.textContent='Cota da boca '+num(D.zAresta,3)+' m · cota da soleira '+num(z,3)+' m';
      }catch(err){texto.textContent=err.message;}
    }
    function descreverCorte(angulo){return 'Ângulo de corte lateral '+angulo.toLocaleString('pt-BR',{maximumFractionDigits:6})+'° em relação à horizontal.';}
    function limparMapa(){if(overlay){overlay.remove();overlay=null;}}
    function visualizar(L,pts){
      limparMapa();const latlng=pts.map(q=>{const [x,y]=toWGS(L.crs||S.workCRS,...q);return [y,x];});
      const linha=window.L.polyline(latlng,{color:'#bd570c',weight:4,dashArray:'8 4',interactive:false});
      overlay=window.L.layerGroup([linha,window.L.circleMarker(latlng[0],{radius:5,color:'#bd570c',interactive:false})]).addTo(map);
      if(!map.getBounds().contains(linha.getBounds()))map.fitBounds(linha.getBounds().pad(.3),{maxZoom:22});
    }
    function avisar(msg){campo('Resultado').textContent=msg;campo('Resultado').hidden=!msg;}
    function tipo(){
      const t=campo('Tipo').value;campo('AltRow').hidden=t!=='orifRet';
      campo('Lbl').textContent=t==='tubo'?'Diâmetro interno (m)':'Largura útil (m)';
    }
    let mapaObservado=null;
    function sincronizarEixo(forcar=false){
      if(activeMode()!=='extravasores'||campo('Modo').value!=='guide'||!caixa()||ocupado&&!forcar)return false;
      const agora=observarMapa(),ant=mapaObservado,s=campo('Eixo');
      const mesmoItem=ant&&ant.item===agora.item&&ant.idx===agora.idx&&ant.parte===agora.parte&&ant.projeto===agora.projeto;
      if(!forcar&&mesmoItem&&(ant.f!==agora.f||ant.geom===agora.geom||s.selectedOptions[0]?.origemGuia?.f!==agora.f))return false;
      mapaObservado=agora;
      const q=eixoDoMapa(agora.item);
      if(q.erro){
        if(q.ly&&s.value){
          s.value='';s.dispatchEvent(new Event('change',{bubbles:true}));
        }
        if(q.ly||forcar)avisar(q.erro);
        return false;
      }
      s.value=q.key;
      const ref=s.selectedOptions[0]?.origemGuia;
      if(ref?.f!==q.f||ref?.part!==q.part)listarEixos(s,q);
      if(!s.value)return false;
      s.dispatchEvent(new Event('input',{bubbles:true}));
      s.dispatchEvent(new Event('change',{bubbles:true}));
      avisar('Linha de orientação · '+s.selectedOptions[0].text);
      return true;
    }
    // Use the same proposed fall as the outlet design form. The result records
    // the actual adopted value and the field accepts an explicit zero.
    const caimentoPadrao=Number(el('bcExtI').defaultValue);
    function mostrarDistanciaMDT(distancia){
      const mostrar=Number.isFinite(distancia)&&distancia>0&&!campo('Comp').value.trim();
      campo('CompMedidoRow').hidden=!mostrar;
      campo('CompMedido').value=mostrar?num(distancia):'';
    }
    function criterioDeParada(){
      const automatico=!campo('Comp').value.trim();
      campo('I').placeholder=automatico?decimal(caimentoPadrao)+' (padrão)':'Pela cota na saída';
      campo('CompHint').textContent=automatico?
        'Em branco, o fundo segue o caimento de projeto até o primeiro encontro com o MDT.':
        'Distância medida da crista até a saída, mesmo que ela fique abaixo do terreno.';
    }
    function metodo(L,preferirMapa=false){
      const guia=campo('Modo').value==='guide';
      campo('EixoRow').hidden=!guia;
      criterioDeParada();mostrarDistanciaMDT(null);
      if(guia&&L){
        mapaObservado=observarMapa();
        const q=preferirMapa?eixoDoMapa(mapaObservado.item):null;
        listarEixos(campo('Eixo'),q);
        if(q?.erro&&q.ly&&!campo('Eixo').value)avisar(q.erro);
      }
    }
    function preencher(L){
      const e=rainOpenings(L?.tinSurface).find(o=>o.id===campo('Abrir').value);
      campo('Tipo').value=e?.tipo||'ret';campo('Alt').value=e?.altura??'';
      campo('Largura').value=decimal(e?.tipo==='tubo'?e.diametro:e?.largura);
      campo('Comp').value=e?.alignment?.termination==='mdt'?'':decimal(e?.alignment?.requestedLength??e?.comp);
      const fonteSalva=e?.alignment?.source;
      if(fonteSalva!=null){
        const select=el('bcWorkMDT'),valor=String(fonteSalva);
        if(!Array.from(select.options,o=>o.value).includes(valor))select.add(new Option('MDT da saída indisponível',valor));
        select.value=valor;
      }
      const D=L?.tinSurface;
      const profAntiga=Number.isFinite(e?.cotaSoleira)&&Number.isFinite(D?.zAresta)?Number((D.zAresta-e.cotaSoleira).toFixed(9)):'';
      const salva=e?.geometria?.profundidadeSoleira;
      const prof=Number.isFinite(salva)&&(profAntiga===''||Math.abs(salva-profAntiga)<1e-8)?salva:profAntiga;
      campo('Prof').value=e?.geometria?.cotaAutomatica&&Math.abs(prof)<1e-8?'':decimal(prof);
      campo('AngCorte').value=decimal(anguloDoTalude(taludeSalvo(e)));
      campo('I').value=e?.geometria?.caimentoAutomatico?'':e?.decl??'';
      mostrarCotas(D);
      campo('Eixo').replaceChildren();mapaObservado=observarMapa();
      campo('Modo').value=e?.alignment?.guide?'guide':'auto';tipo();metodo(L);
      if(e?.alignment?.guide){
        const select=campo('Eixo'),guia=e.alignment.guide,opcoes=Array.from(select.options);
        const salvos=guia.originalPoints||guia.points||[];
        let camadaId;try{camadaId=String(JSON.parse(guia.key)[0]);}catch{}
        const fontes=opcoes.filter(o=>o.origemGuia&&String(o.origemGuia.ly.id)===camadaId);
        const mesma=fontes.filter(o=>{
          const {ly,part}=o.origemGuia;
          return part.length===salvos.length&&part.every((q,i)=>A.distance(convert(q,ly.crs,L.crs||S.workCRS),salvos[i])<1e-6);
        });
        const nomes=fontes.filter(o=>o.text===guia.name&&o.origemGuia.nome);
        const exata=mesma.find(o=>o.value===guia.key)||mesma[0]||(nomes.length===1?nomes[0]:null);
        if(exata)select.value=exata.value;
        else if((guia.originalPoints||guia.points)?.length>=2){
          select.add(new Option('Orientação salva · '+guia.name,'salva'));select.value='salva';
        }else select.value='';
      }
      if(e?.alignment?.termination==='mdt')mostrarDistanciaMDT(e.comp);
      campo('Desenhar').textContent=e?'Atualizar extravasor':'Desenhar extravasor';
      atualizarApagar(L);
      edicao=e?{obra:e,parametros:parametrosDoTracado()}:null;
      for(const input of el('bcGeometriaExtravasor').querySelectorAll('input'))input.dataset.valorAplicado=input.value;
      let resumo=e?.geometria?.resumo||'';
      if(e)resumo+='\n'+(e.nome||e.id)+' · '+campo('Lbl').textContent.replace(' (m)','')+' '+decimal(e.tipo==='tubo'?e.diametro:e.largura)+' m. '+descreverCorte(anguloDoTalude(taludeSalvo(e)));
      if(e?.alignment?.report?.encaixeObliquo)resumo+='\nA tomada encontra o talude por um trecho interno oblíquo. O eixo externo segue a orientação do projeto.';
      previa=null;limparMapa();avisar(resumo.trim());baciaBotaoDesfazerSaida(L);
    }
    const caixa=()=>S.layers.find(o=>isBox(o)&&String(o.id)===el('bcWorkBox').value);
    function atualizarApagar(L){
      campo('Apagar').disabled=ocupado||!L||!canEditLayer(L,false)||!rainOpenings(L.tinSurface).some(o=>o.id===campo('Abrir').value);
    }
    let caixaDasOpcoes;
    function sincronizar(L,selecionar){
      const sx=campo('Abrir'),xs=rainOpenings(L?.tinSurface),sig=JSON.stringify([S.projectId,L?.id,xs.map(e=>[e.id,e.nome])]);
      if(caixaDasOpcoes===L&&sx.dataset.sig===sig&&selecionar===undefined){atualizarApagar(L);baciaBotaoDesfazerSaida(L);return;}
      caixaDasOpcoes=L;
      const mesmaCaixa=sx.dataset.caixa===String(L?.id)&&sx.dataset.projeto===String(S.projectId);
      const era=mesmaCaixa?sx.value:xs.length===1?xs[0].id:'';
      sx.dataset.projeto=String(S.projectId);
      sx.replaceChildren(new Option('Novo extravasor',''),...xs.map(e=>new Option(e.nome||e.id,e.id)));
      sx.dataset.sig=sig;sx.dataset.caixa=String(L?.id);sx.value=selecionar??era;if(sx.selectedIndex<0)sx.value='';
      campo('AbrirRow').hidden=!xs.length;preencher(L);
    }
    function entrada(L,desenhar){
      const D=L.tinSurface,t=campo('Tipo').value,w=numero('Largura'),len=numero('Comp'),altura=numero('Alt'),informado=numero('I');
      const adotarPadrao=len==null&&informado==null,s=adotarPadrao?caimentoPadrao:informado;
      const prof=profundidadeDaSoleira(D),z=D.zAresta-prof,angulo=numero('AngCorte');
      if(!Number.isFinite(angulo)||angulo<=0||angulo>90)throw Error('Informe um ângulo de corte maior que 0° e até 90°, medido a partir da horizontal.');
      const anterior=taludeSalvo(edicao?.obra);
      const lado=angulo===anguloDoTalude(anterior)?anterior:angulo===90?0:1/Math.tan(angulo*Math.PI/180);
      if(!Number.isFinite(lado))throw Error('O ângulo informado não define um talude finito.');
      if(len!=null&&!(len>0&&Number.isFinite(len)))throw Error('Informe um comprimento positivo ou deixe o campo em branco para encontrar o MDT.');
      if((desenhar||w!=null)&&!(w>0&&Number.isFinite(w)))throw Error(t==='tubo'?'Informe o diâmetro interno.':'Informe a largura útil da planilha.');
      if(desenhar&&t==='orifRet'&&!(altura>0))throw Error('Informe a altura livre do orifício.');
      if(!Number.isFinite(z)||z<D.zFundo-.00001||z>D.zAresta+.00001)throw Error('A cota da soleira deve estar entre o fundo e a crista da caixa.');
      if(s!=null&&!(Number.isFinite(s)&&s>=0))throw Error('O caimento de projeto precisa ser um número igual ou superior a zero.');
      return {z,prof,angulo,lado,s,adotarPadrao,len,w:w||0,t,altura,id:campo('Abrir').value};
    }
    function rota(points,len){
      const eixo=[points[0]];let restante=len;
      for(let i=1;i<points.length;i++){
        const a=eixo.at(-1),b=points[i],d=A.distance(a,b);if(d<1e-7)continue;
        if(d>=restante-1e-7){const k=restante/d;eixo.push([a[0]+k*(b[0]-a[0]),a[1]+k*(b[1]-a[1])]);return eixo;}
        eixo.push(b.slice());restante-=d;
      }
      if(eixo.length<2)throw Error('O eixo precisa de dois vértices distintos.');
      const fim=eixo.at(-1),u=direction(eixo.at(-2),fim);
      eixo.push([fim[0]+restante*u[0],fim[1]+restante*u[1]]);return eixo;
    }
    function avaliar(pts,p,g,D,auto){
      const caminho=A.measured(pts),amostras=Math.min(160,Math.max(8,Math.ceil(p.len/Math.max(.25,g?.step||1))));
      const dentroCaixa=(q,r)=>r?.length&&baciaDentro(...q,r);
      const entrada=caminho.at(0),fim=caminho.at(p.len),zt0=g?.sample(...entrada.p),zt1=g?.sample(...fim.p);
      const dados=Number.isFinite(zt0)&&Number.isFinite(zt1);
      const i=p.s??(dados?Math.max(0,100*(p.z-zt1)/p.len):0);
      const gradeNatural=dados?100*(zt0-zt1)/p.len:null,zFim=p.z-p.len*i/100;
      const faixa=p.w/2,rampa=D.rampa?.corredor||D.rampa?.pista;
      let subida=0,ant=zt0,completo=dados;
      if(auto&&rainOpenings(D).some(e=>e.id!==p.id&&e.pos&&A.distance(entrada.p,e.pos)<faixa+(e.largura||e.diametro||0)/2+.001))return null;
      for(let j=0;j<=amostras;j++){
        const r=caminho.at(p.len*j/amostras);
        if(j&&dentroCaixa(r.p,D.arestaR))return null;
        const offsets=faixa?[-faixa,0,faixa]:[0];
        for(const w of offsets){
          const q=A.off(r,w);
          if(auto&&dentroCaixa(q,rampa))return null;
          const z=g?.sample(...q);
          if(!Number.isFinite(z)){completo=false;continue;}
          if(!w){if(Number.isFinite(ant))subida+=Math.max(0,z-ant);ant=z;}
        }
      }
      if(auto&&g&&!completo)return null;
      const dif=dados?zt1-zFim:null;
      return {pts,dir:direction(pts[0],pts[1]),zt0,zt1,zFim,i,dif,gradeNatural,subida:completo?subida:null};
    }
    async function cotasDoTerreno(pontos,L,g,fonte,atual){
      if(!atual()||fonte&&!fonte.current())throw new DOMException('O terreno ou o traçado mudou.','AbortError');
      if(!fonte)return pontos.map(q=>g.sample(...q));
      const coords=pontos.map(q=>convert(q,L.crs||S.workCRS,S.workCRS));
      const zs=await fonte.read(coords,'bilinear');
      if(!atual()||!fonte.current())throw new DOMException('O terreno ou o traçado mudou.','AbortError');
      return zs;
    }
    // A estação de sondagem depende da célula e da largura da seção. O comprimento
    // solicitado para o desenho não participa da escolha da boca e do azimute.
    async function locaisNoTerreno(D,p,L,g,fonte,atual){
      const ring=baciaFechaAnel(D.arestaR),lens=ring.slice(1).map((q,i)=>A.distance(q,ring[i])),total=lens.reduce((a,b)=>a+b,0);
      const n=Math.min(240,Math.max(16,Math.ceil(total/Math.max(.5,p.w/2))));
      const sonda=Math.max(2*(fonte?.resolution||g.step),p.w);
      const locais=[],leituras=[],larguras=p.w?[-p.w/2,0,p.w/2]:[0];
      const rampa=D.rampa?.corredor||D.rampa?.pista,outras=rainOpenings(D).filter(e=>e.id!==p.id&&e.pos);
      let idx=0,start=0;
      for(let j=0;j<n;j++){
        const s=(j+.5)*total/n;
        while(idx<lens.length-1&&start+lens[idx]<=s)start+=lens[idx++];
        const a=ring[idx],b=ring[idx+1];if(!(lens[idx]>0))continue;
        const u=direction(a,b),xy=[a[0]+u[0]*(s-start),a[1]+u[1]*(s-start)];
        if(outras.some(e=>A.distance(xy,e.pos)<(p.w+(e.largura||e.diametro||0))/2+.001))continue;
        let nx=u[1],ny=-u[0];
        if(baciaDentro(xy[0]+nx*.02,xy[1]+ny*.02,ring)){nx=-nx;ny=-ny;}
        for(const ang of [0,-Math.PI/6,Math.PI/6]){
          const ux=nx*Math.cos(ang)-ny*Math.sin(ang),uy=nx*Math.sin(ang)+ny*Math.cos(ang);
          const fim=[xy[0]+sonda*ux,xy[1]+sonda*uy];
          if(baciaDentro(...fim,ring))continue;
          const pontos=[];
          for(const t of [0,.5,1])for(const w of larguras)
            pontos.push([xy[0]+t*sonda*ux-w*uy,xy[1]+t*sonda*uy+w*ux]);
          if(rampa?.length&&pontos.some(q=>baciaDentro(...q,rampa)))continue;
          locais.push({points:[xy,fim],inicio:leituras.length});
          leituras.push(...pontos);
        }
      }
      const cotas=[];
      for(let i=0;i<leituras.length;i+=2048){
        cotas.push(...await cotasDoTerreno(leituras.slice(i,i+2048),L,g,fonte,atual));await respira();
      }
      const validos=[],k=larguras.length;
      for(const local of locais){
        const zs=cotas.slice(local.inicio,local.inicio+3*k);
        if(!zs.every(Number.isFinite))continue;
        const medias=[0,1,2].map(j=>zs.slice(j*k,(j+1)*k).reduce((a,b)=>a+b,0)/k);
        const subida=Math.max(0,medias[1]-medias[0])+Math.max(0,medias[2]-medias[1]);
        const corte=zs.reduce((s,z)=>s+Math.max(0,z-p.z),0)/zs.length;
        const centro=zs[Math.floor(k/2)];
        local.peso=[centro<p.z-1e-6?1:0,subida,corte,medias[2]-medias[0]];
        validos.push(local);
      }
      return validos.sort((a,b)=>{
        for(let i=0;i<a.peso.length;i++){const d=a.peso[i]-b.peso[i];if(Math.abs(d)>1e-7)return d;}
        return 0;
      });
    }
    const semEncontro=msg=>Object.assign(Error(msg),{code:'SEM_ENCONTRO_MDT'});
    async function primeiroEncontro(points,p,L,g,fonte,atual){
      const caminho=A.measured(points),res=fonte?.resolution||g.step;
      const grade=fonte?.g||g.grid,crs=fonte?.crs||g.crs;
      const limites=limitesDeLeitura(caminho,grade,crs===(L.crs||S.workCRS),res/2);
      const ler=ss=>cotasDoTerreno(ss.map(s=>caminho.at(s).p),L,g,fonte,atual);
      const fundo=s=>p.z-p.s*s/100;
      const lacuna=()=>semEncontro('O MDT termina ou tem uma lacuna antes do encontro do fundo. Confira a cobertura, o eixo e o caimento.');
      let s0=0,z0=(await ler([0]))[0];
      if(!Number.isFinite(z0))throw lacuna();
      if(z0<p.z-1e-7)throw semEncontro('A soleira começa acima do MDT nesta posição. Confira a profundidade e o eixo.');
      async function refinar(a,b,za,zb){
        for(let j=0;j<36&&b-a>1e-6;j++){
          const da=za-fundo(a),db=zb-fundo(b);
          if(Math.abs(db)<=1e-8)return {length:b,zTerrain:zb};
          const t=da/(da-db),s=a+(b-a)*(t>.05&&t<.95?t:.5),z=(await ler([s]))[0];
          if(!Number.isFinite(z))throw lacuna();
          if(Math.abs(z-fundo(s))<=1e-8)return {length:s,zTerrain:z};
          if(z>fundo(s)){a=s;za=z;}else{b=s;zb=z;}
        }
        return {length:b,zTerrain:zb};
      }
      let proxima=limites.next();
      while(!proxima.done){
        const estacas=[];let anterior=s0;
        while(!proxima.done&&estacas.length<256){
          const s=proxima.value;
          if(s>anterior+1e-10){estacas.push((anterior+s)/2,s);anterior=s;}
          proxima=limites.next();
        }
        const zs=await ler(estacas);
        for(let j=0;j<estacas.length;j+=2){
          const meio=estacas[j],fim=estacas[j+1],zm=zs[j],zf=zs[j+1];
          const d0=z0-fundo(s0),dm=zm-fundo(meio),df=zf-fundo(fim);
          if(!Number.isFinite(zm))throw lacuna();
          const amostras=[[meio,zm],[fim,zf]];
          if(Number.isFinite(zf)){
            const a=2*(d0-2*dm+df),b=df-d0-a,t=-b/(2*a);
            const extremo=d0+t*(b+a*t);
            // Uma concavidade pode aflorar e voltar ao corte dentro da mesma célula.
            if(t>1e-6&&t<1-1e-6&&Math.abs(t-.5)>1e-6&&
                (a>0&&extremo<=1e-8||s0===0&&d0<=1e-8&&a<0&&extremo>1e-8)){
              const s=s0+t*(fim-s0);
              amostras.splice(t<.5?0:1,0,[s,(await ler([s]))[0]]);
            }
          }
          for(const [s,z] of amostras){
            if(!Number.isFinite(z))throw lacuna();
            if(z-fundo(s)<=1e-8){
              if(z0-fundo(s0)<=1e-8)throw semEncontro('O fundo já está à superfície na boca da caixa. Confira a profundidade e o caimento.');
              return refinar(s0,s,z0,z);
            }
            s0=s;z0=z;
          }
        }
        await respira();
      }
      throw semEncontro('O fundo não encontrou o MDT até o limite do terreno. Confira o eixo, o caimento e a cobertura.');
    }
    async function fonteDoPerfil(g,atual){
      const r=S.rasters.find(r=>r.id===g?.id);
      if(!r)return null;
      try{return await profAbreNativa(r,{current:atual});}
      catch(e){
        if(e.code==='CHANNEL_NATIVE_MISSING')return null;
        throw e;
      }
    }
    async function medirPerfil(c,p,L,fonte,grade){
      c.gradeMDT=grade?'grade do projeto · '+num(grade.step)+' m/célula':'';
      if(!fonte)return;
      const percurso=A.measured(c.pts),n=Math.max(1,Math.ceil(percurso.len/fonte.resolution));
      const trecho=4096;let anterior=null,primeiro,ultimo,subida=0,completo=true;
      for(let inicio=0;inicio<=n;inicio+=trecho){
        const pontos=[];
        for(let j=inicio;j<=n&&j<inicio+trecho;j++)pontos.push(convert(percurso.at(percurso.len*j/n).p,L.crs||S.workCRS,S.workCRS));
        const zs=await fonte.read(pontos,'bilinear');
        if(!fonte.current())throw Error('O MDT mudou durante a leitura. Confira novamente o eixo.');
        if(!inicio)primeiro=zs[0];
        for(const z of zs){
          if(Number.isFinite(z)&&Number.isFinite(anterior))subida+=Math.max(0,z-anterior);
          if(!Number.isFinite(z))completo=false;
          anterior=z;
        }
        ultimo=zs.at(-1);
      }
      const extremos=Number.isFinite(primeiro)&&Number.isFinite(ultimo);
      c.gradeMDT=profTextoDaOrigem(profOrigemDaSerie(fonte));
      c.zt0=Number.isFinite(primeiro)?primeiro:null;c.zt1=Number.isFinite(ultimo)?ultimo:null;
      c.gradeNatural=extremos?100*(primeiro-ultimo)/percurso.len:null;
      c.i=p.s??(Number.isFinite(ultimo)?Math.max(0,100*(p.z-ultimo)/p.len):0);
      c.zFim=p.z-p.len*c.i/100;
      c.dif=Number.isFinite(ultimo)?ultimo-c.zFim:null;c.subida=completo?subida:null;
    }
    function texto(c,p,nome){
      const partes=[nome+(p.ateMDT?' · comprimento calculado da crista até o primeiro encontro do fundo com o MDT ':' · comprimento da crista até a saída ')+num(p.len)+' m.'];
      if(p.orientado){
        const az=(Math.atan2(c.dir[0],c.dir[1])*180/Math.PI+360)%360;
        partes.push('Azimute de saída '+num(az,1)+'°. Boca na crista em E '+num(c.pts[0][0])+' m e N '+num(c.pts[0][1])+' m.');
      }
      if(c.gradeMDT)partes.push('Perfil do terreno · '+c.gradeMDT+'.');
      if(c.gradeNatural!=null){
        partes.push('MDT no início '+num(c.zt0)+' m e no fim '+num(c.zt1)+' m. Caimento médio do terreno '+num(c.gradeNatural)+'%.');
        if(c.subida>.03)partes.push('Subida acumulada ao longo do eixo no MDT: '+num(c.subida)+' m.');
        if(c.subida==null)partes.push('Há trecho sem cota do MDT entre os extremos.');
      }else partes.push('Caimento natural indisponível sem cobertura do MDT nos extremos.');
      partes.push('Profundidade abaixo da boca '+num(p.prof,3)+' m. Soleira '+num(p.z,3)+' m. Cota final de projeto '+num(c.zFim)+' m. Caimento de projeto '+num(c.i)+'%'+(p.adotarPadrao?' (padrão)':'')+'.');
      if(p.s==null&&c.i===0)partes.push('Fundo horizontal provisório. Defina o caimento pela cota de chegada a jusante.');
      if(c.dif>.02)partes.push('A saída termina '+num(c.dif)+' m abaixo do terreno. Confira a ligação a jusante.');
      if(c.dif<-.02)partes.push('A saída termina '+num(-c.dif)+' m acima do terreno.');
      return partes.join('\n');
    }
    async function executar(desenhar){
      if(ocupado)return;
      ocupado=true;const tarefa=tarefaAtual={cancelada:false};
      const bt=campo('Desenhar'),cf=campo('Conferir');bt.disabled=cf.disabled=campo('Apagar').disabled=true;
      let fonte,gravado=false;
      try{
        const L=caixa();context(L);
        const U=baciaAdotaSelecionada();
        if(U?.Lv!==L)throw Error('Selecione a caixa que receberá o extravasor.');
        if(campo('Modo').value==='guide'&&!campo('Eixo').value&&!sincronizarEixo(true))
          throw Error(eixoDoMapa(itemEixo()).erro||'Escolha a linha de orientação do extravasor.');
        const D=L.tinSurface,p=entrada(L,desenhar),source=el('bcWorkMDT').value,g=ground(L,U.g,source);
        const auto=campo('Modo').value==='auto',ateMDT=p.len==null;
        if(!g&&(auto||ateMDT))throw Error('Escolha um MDT de terreno para localizar a saída.');
        const selecao=Array.from(el('bcGeometriaExtravasor').querySelectorAll('input,select'),c=>[c,c.value]);
        let guiaVigente=()=>true;
        const projeto=S.projectId,aberturas=D.extravasores,selecaoAtual=()=>!tarefa.cancelada&&guiaVigente()&&S.projectId===projeto&&caixa()===L&&L.tinSurface===D&&D.extravasores===aberturas&&activeMode()==='extravasores'&&
          source===el('bcWorkMDT').value&&selecao.every(([c,v])=>c.value===v);
        const atual=rainOpenings(D).find(e=>e.id===p.id);
        const manterEixo=atual?.pos&&atual.dir&&edicao?.obra===atual&&edicao.parametros===parametrosDoTracado();
        const key=JSON.stringify([projeto,L.id,source,D.rasterId,auto,campo('Eixo').value,auto?null:p.len,p.z,p.s,p.id,p.t,p.lado,p.w]);
        avisar(ateMDT?'Procurando o encontro do fundo com o MDT…':'Conferindo o traçado…');await respira();
        if(!selecaoAtual())return;
        fonte=await fonteDoPerfil(g,selecaoAtual);
        if(!selecaoAtual())return;
        let locais,guia=null;
        const conferido=previa?.key===key&&previa.D===D&&previa.grade===(fonte?.g||g?.grid);
        if(!auto){
          const anterior=atual?.alignment?.guide;
          if(campo('Eixo').value==='salva'&&anterior){
            guia={key:anterior.key,name:anterior.name,points:anterior.originalPoints||anterior.points};
          }else{
            const {vigente,...referencia}=lerEixo(campo('Eixo'),L);
            guia=referencia;guiaVigente=vigente;
          }
          locais=A.orientarGuia(guia.points,D.arestaR,p.w,p.len??g.reach,atual?.pos);
        }else if(manterEixo){
          locais=[{points:[atual.pos,[atual.pos[0]+atual.dir[0],atual.pos[1]+atual.dir[1]]]}];
        }else if(conferido){
          locais=[{points:previa.eixo}];
        }else locais=await locaisNoTerreno(D,p,L,g,fonte,selecaoAtual);
        const nome=auto?'Traçado automático':'Orientação · '+guia.name,id=atual?.id||rainNextId(rainOpenings(D));
        const larguraAnterior=atual?.tipo==='tubo'?atual.diametro:atual?.largura,vala=atual?.alignment?.width;
        const larguraDeCorte=vala>larguraAnterior+1e-8?Math.max(vala,p.w):null;
        const procurarSaidaNatural=auto&&!manterEixo&&!conferido&&p.s!=null;
        // Com caimento conhecido, priorizamos as bocas que permitem aflorar no MDT,
        // inclusive quando a obra será desenhada com uma extensão informada.
        const semAfloramento=[];
        let erro,semSaida;
        for(let i=0;i<locais.length+semAfloramento.length;i++){
          await respira();if(!selecaoAtual())return;
          const alternativa=i>=locais.length,local=alternativa?semAfloramento[i-locais.length]:locais[i];
          const pontos=local.points,distGuia=A.measured(pontos).len;
          let encontro=null;
          if(ateMDT||procurarSaidaNatural&&!alternativa){
            const prolongada=guia?pontos:rota(pontos,distGuia+g.reach);
            try{encontro=await primeiroEncontro(prolongada,p,L,g,fonte,selecaoAtual);}
            catch(err){
              if(err.code!=='SEM_ENCONTRO_MDT'||auto&&(manterEixo||conferido))throw err;
              if(!ateMDT)semAfloramento.push(local);
              semSaida=err;continue;
            }
          }
          const len=ateMDT?encontro.length:p.len;
          const pedido={...p,len,ateMDT,orientado:!!guia};
          const pts=rota(pontos,len);
          const exterior=!guia||A.eixoExterior(pts[0],pts.at(-1),D.arestaR);
          const c=exterior&&avaliar(pts,pedido,g,D,!auto||!manterEixo);
          if(!c){
            erro=Error('O traçado sai da área válida do MDT ou interfere na caixa ou na rampa. Confira o eixo e a extensão.');
            if(auto&&(!ateMDT||manterEixo||conferido))throw erro;
            continue;
          }
          await medirPerfil(c,pedido,L,fonte,g);
          if(!selecaoAtual())return;
          if(!guiaVigente(true))throw Error('A linha de orientação mudou durante o cálculo. Confira o traçado novamente.');
          const resumo=texto(c,pedido,nome);
          const alinhamento={termination:ateMDT?'mdt':'length',requestedLength:p.len,source,side:p.lado,width:larguraDeCorte,
            guide:guia?{key:guia.key,name:guia.name,originalPoints:guia.points,points:pts,orientacao:true}:null};
          if(ateMDT)alinhamento.encontroMDT=encontro;
          const e={...atual,id,nome:atual?.nome||id,on:true,ok:true,tipo:p.t,largura:p.w,comp:len,cotaSoleira:p.z,soleiraAdotada:p.z,
            larguraAdotada:p.w,decl:c.i,descricao:p.t==='tubo'?'Tubo de '+num(p.w)+' m':'Abertura de '+num(p.w)+' m',
            geometria:{profundidadeSoleira:p.prof,cotaAutomatica:numero('Prof')==null,caimentoAutomatico:p.s==null,origem:auto?'mdt':'eixo',cotaInicioMDT:c.zt0,cotaFimMDT:c.zt1,caimentoTerreno:c.gradeNatural,gradeMDT:c.gradeMDT,resumo}};
          if(p.t==='tubo'){e.diametro=p.w;e.area=Math.PI*p.w*p.w/4;}
          if(p.t==='orifRet')e.altura=p.altura;
          try{
            if(desenhar)place(U,e,pts[0],c.dir,alinhamento);
            else if(p.w>0){
              const lista=structuredClone(rainOpenings(D)),i=lista.findIndex(o=>o.id===id);
              lista[i>=0?i:lista.length]={...e,pos:pts[0],dir:c.dir,alignment:alinhamento};
              encaixeExtravasor.preparar(L,lista);
            }
          }catch(err){
            erro=err;
            const encaixe=err.code==='TOMADA_INCOMPATIVEL';
            const tentarOutro=auto ? !manterEixo&&!conferido&&(ateMDT||encaixe)
                                   : encaixe||String(err.message).startsWith('O MDT não cobre');
            if(!tentarOutro||rainOpenings(D).some(o=>o.geometria===e.geometria))throw err;
            continue;
          }
          if(desenhar){gravado=true;sincronizar(L,id);}
          else{
            previa={key,D,grade:fonte?.g||g?.grid,eixo:pontos};visualizar(L,pts);
            mostrarDistanciaMDT(ateMDT?len:null);
            avisar(resumo+'\n'+descreverCorte(p.angulo));
          }
          return;
        }
        if(erro)throw erro;
        if(guia&&semSaida)throw Error('Na orientação de “'+guia.name+'”, o fundo não encontrou o MDT dentro da cobertura válida. Confira a soleira, o caimento e o terreno selecionado.');
        if(semSaida)throw Error('Nenhuma saída da caixa encontrou o MDT com a soleira e o caimento informados dentro da cobertura válida do terreno.');
        throw Error('Não há uma posição livre na boca da caixa com cobertura do MDT para a largura informada.');
      }catch(err){
        if(err.name!=='AbortError'){limparMapa();avisar(err.message);toast(err.message);}
      }finally{fonte?.close?.();tarefaAtual=null;ocupado=false;bt.disabled=cf.disabled=false;atualizarApagar(caixa());if(gravado)bt.focus({preventScroll:true});}
    }
    async function apagar(){
      const L=caixa(),id=campo('Abrir').value,D=L?.tinSurface,projeto=S.projectId;
      const lista=rainOpenings(D),e=lista.find(o=>o.id===id);
      if(ocupado||!e||caixaDasOpcoes!==L||activeMode()!=='extravasores')return;
      if(!canEditLayer(L,true))return;
      const nome=e.nome||id;
      if(!window.confirm('Apagar o extravasor “'+nome+'” da caixa “'+L.name+'”?'))return;
      const assinatura=baciaAssinaturaSaida(e);
      ocupado=true;campo('Apagar').disabled=true;
      try{
        if(!window.polygonClipping&&lista.some(o=>o.id!==id&&o.pos&&o.dir&&o.tipo==='ret'))await ensurePolyClip();
        const atuais=rainOpenings(L.tinSurface);
        if(S.projectId!==projeto||caixa()!==L||L.tinSurface!==D||campo('Abrir').value!==id||
            activeMode()!=='extravasores'||!campo('Apagar').getClientRects().length||
            baciaAssinaturaSaida(atuais.find(o=>o.id===id))!==assinatura)throw Error('A seleção mudou. Escolha novamente a caixa e o extravasor.');
        context(L);
        const feicoes=L.features;
        baciaGravaExtravasor(L,atuais.filter(o=>o.id!==id),id);
        baciaAtualizaSelecaoSaida(L,feicoes);
        if(typeof BACIA_EXT!=='undefined'&&BACIA_EXT?.U?.Lv===L&&BACIA_EXT.E?.id===id){
          BACIA_EXT=null;if(S.tool==='baciaExt')setTool('select');
        }
        drawLayer(L);refreshUI();zApply();boxWorks.syncBox(false,'');
        if(S._view==='v3d')v3Auto();
        window.GeoMineSessionAutosave?.markDirty('Exclusão de extravasor');
        const mensagem='Extravasor '+nome+' apagado da caixa '+L.name+'.';
        avisar(mensagem);toast(mensagem);
      }catch(err){avisar(err.message);toast(err.message);}
      finally{
        ocupado=false;atualizarApagar(caixa());
      }
    }
    function vincularDesfazer(){
      const painel=el('bcGeometriaExtravasor');
      let teclaPendente=null;
      function consumido(ev){
        if(ev.cancelable)ev.preventDefault();
        ev.stopImmediatePropagation();
      }
      function aoDesfazer(ev){
        const nativo=ev.type==='beforeinput';
        if(ev.defaultPrevented||ev.isComposing)return;
        if(nativo?ev.inputType!=='historyUndo':!(gmUndoShortcut(ev)||ev.key==='Undo'))return;
        if(!nativo&&ev.repeat&&teclaPendente&&teclaPendente.solta==null){consumido(ev);return;}
        // Durante a digitação, o histórico de texto continua pertencendo ao campo.
        const editavel=ev.target?.closest?.('input,textarea,[contenteditable="true"]')||document.activeElement;
        if(gmUndoFocoDeTexto(editavel)&&(!painel.contains(editavel)||editavel.dataset.valorAplicado!==editavel.value||editavel.validity?.badInput))return;
        if(nativo&&teclaPendente&&(teclaPendente.solta==null||performance.now()-teclaPendente.solta<250)){
          teclaPendente=null;consumido(ev);return;
        }
        const aberta=activeMode()==='extravasores'&&painel.getClientRects().length>0;
        if(tarefaAtual&&aberta){
          consumido(ev);if(ev.repeat)return;
          tarefaAtual.cancelada=true;previa=null;limparMapa();avisar('Operação do extravasor cancelada.');
        }else{
          if(!['select','pan'].includes(S.tool)||S._view==='cava'||S._view==='cava2')return;
          const acao=S.undo.at(-1);
          const disponivel=acao?.t==='boxoutlet'&&acao.project===S.projectId&&S.layers.includes(acao.L)&&!gmUndoProdutoPendente();
          if(!disponivel&&!(aberta&&baciaSaidaSalvaParaDesfazer()))return;
          consumido(ev);if(ev.repeat)return;
          doUndo();
        }
        if(!nativo)teclaPendente={solta:null};
      }
      window.addEventListener('keydown',aoDesfazer,true);
      window.addEventListener('beforeinput',aoDesfazer,true);
      window.addEventListener('keyup',ev=>{
        if(teclaPendente&&(ev.code==='KeyZ'||['z','meta','control','alt'].includes(ev.key.toLowerCase())))teclaPendente.solta=performance.now();
      },true);
      window.addEventListener('pointerdown',()=>{teclaPendente=null;},true);
      window.addEventListener('blur',()=>{teclaPendente=null;});
    }
    function vincular(){
      vincularDesfazer();
      campo('Prof').oninput=()=>mostrarCotas(caixa()?.tinSurface);
      campo('Tipo').onchange=tipo;campo('Abrir').onchange=()=>preencher(caixa());
      campo('Modo').onchange=()=>{previa=null;limparMapa();avisar('');metodo(caixa(),true);};
      campo('Eixo').onchange=()=>{mapaObservado=observarMapa();invalidarMedida();};
      campo('DaSelecao').onclick=()=>sincronizarEixo(true);
      campo('Conferir').onclick=()=>{previa=null;executar(false);};
      campo('Desenhar').onclick=()=>executar(true);
      campo('Apagar').onclick=apagar;
      campo('Desfazer').onclick=()=>{
        const L=caixa(),acao=baciaUltimaEdicaoSaida(L);
        if(acao)baciaDesfazExtravasor(acao);
        else baciaDesfazSaidaSalva(true);
        baciaBotaoDesfazerSaida(L);
      };
      function invalidarMedida(){
        criterioDeParada();mostrarDistanciaMDT(null);
        if(campo('Modo').value==='guide'){limparMapa();previa=null;}
        avisar('');
      }
      el('bcGeometriaExtravasor').addEventListener('input',ev=>{if(ev.target!==campo('Abrir'))invalidarMedida();});
      el('bcWorkMDT').addEventListener('change',()=>{if(activeMode()==='extravasores')invalidarMedida();});
    }
    return {sincronizar,sincronizarEixo,vincular,limparMapa};
  })();

  // Na grade bilinear, o perfil de cada segmento entre centros de células é
  // quadrático. Incluímos essas quebras, as bordas do raster e os vértices da guia.
  function* limitesDeLeitura(caminho,grade,mesmoCRS,passo){
    const regular=mesmoCRS&&grade&&!grade.tin&&grade.cs>0&&(grade.csy||grade.cs)>0&&Number.isFinite(grade.xll)&&Number.isFinite(grade.yll);
    for(let i=1;i<caminho.stations.length;i++){
      const s0=caminho.stations[i-1],len=caminho.stations[i]-s0;
      if(!regular){
        const n=Math.ceil(len/passo);
        for(let j=1;j<=n;j++)yield s0+len*j/n;
        continue;
      }
      const a=caminho.at(s0).p,b=caminho.at(s0+len).p;
      const dx=grade.cs,dy=grade.csy||dx;
      let fim=1;
      const proximas=[0,1].map(i=>{
        const delta=b[i]-a[i],h=i?dy:dx,base=i?grade.yll:grade.xll,ext=base+h*(i?grade.nr:grade.nc);
        if(Math.abs(delta)<1e-12)return {t:Infinity,dt:Infinity};
        const saida=((delta>0?ext:base)-a[i])/delta;
        fim=Math.min(fim,Math.max(0,saida));
        const u=(a[i]-base)/h-.5,proxima=delta>0?Math.floor(u+1e-10)+1:Math.ceil(u-1e-10)-1;
        return {t:(proxima-u)*h/delta,dt:h/Math.abs(delta)};
      });
      let t=0;
      while(t<fim-1e-12){
        t=Math.min(fim,proximas[0].t,proximas[1].t);
        yield s0+len*t;
        for(const d of proximas)if(d.t<=t+1e-12)d.t+=d.dt;
      }
      if(fim<1-1e-12)return;
    }
  }
  function primeiraEstacaNaCota(pontos,terreno,crs,alvo){
    const caminho=A.measured(pontos,false),eps=1e-7;
    const cota=s=>terreno.sample(...caminho.at(s).p);
    const semDado=s=>Object.assign(Error('O MDT termina ou tem uma lacuna na estaca '+num(s)+' m antes da cota '+num(alvo)+' m.'),{code:'MISSING_MDT',position:caminho.at(s).p});
    const partida=cota(0);
    if(!Number.isFinite(partida))throw semDado(0);
    if(Math.abs(partida-alvo)<=eps)throw Error('O MDT já tem a cota informada na partida. A distância é zero e não define uma declividade.');
    const sinal=Math.sign(partida-alvo),diferenca=s=>(cota(s)-alvo)*sinal;
    const mesmoCRS=terreno.crs===crs,grade=terreno.grid;
    const estacas=mesmoCRS&&grade.tin?profEstacoesDasFaces(pontos,[{malha:grade.tin,aneis:grade.tin.clip}]):
      limitesDeLeitura(caminho,grade,mesmoCRS,terreno.step/2);
    let inicio=0,d0=Math.abs(partida-alvo);
    for(const proxima of estacas){
      if(proxima<=inicio+1e-9)continue;
      let fim=proxima,meio=(inicio+fim)/2,dm=diferenca(meio),df=diferenca(fim);
      const lacuna=!Number.isFinite(dm)||!Number.isFinite(df);
      if(lacuna){
        // Uma cota pode ser atingida entre a última amostra válida e a borda da cobertura.
        let a=Number.isFinite(dm)?meio:inicio,b=Number.isFinite(dm)?fim:meio;
        for(let i=0;i<40&&b-a>1e-8;i++){
          const s=(a+b)/2;if(Number.isFinite(diferenca(s)))a=s;else b=s;
        }
        fim=a;meio=(inicio+fim)/2;dm=diferenca(meio);df=diferenca(fim);
      }
      const sondas=[meio,fim];
      // Em uma célula bilinear o perfil oblíquo é quadrático. Seu mínimo pode
      // tocar ou cruzar a cota e voltar antes da próxima estação.
      const a=2*(d0-2*dm+df),b=df-d0-a,t=-b/(2*a);
      if(a>0&&t>0&&t<1){
        sondas.splice(t<.5?0:1,0,inicio+t*(fim-inicio));
      }
      let anterior=inicio;
      for(const s of sondas){
        const d=diferenca(s);
        if(!Number.isFinite(d))throw semDado(s);
        if(Math.abs(d)<=eps)return s;
        if(d<0){
          let lo=anterior,hi=s;
          for(let i=0;i<48&&hi-lo>1e-8;i++){
            const mid=(lo+hi)/2,dmid=diferenca(mid);
            if(!Number.isFinite(dmid))throw semDado(mid);
            if(dmid>0)lo=mid;else hi=mid;
          }
          return (lo+hi)/2;
        }
        anterior=s;
      }
      if(lacuna)throw semDado(fim);
      inicio=fim;d0=df;
    }
    if(inicio<caminho.len-1e-6)throw semDado(inicio);
    throw Object.assign(Error('O traçado termina antes de o MDT atingir '+num(alvo)+' m. Confira a cota ou prolongue o traçado.'),{code:'GUIDE_END',position:caminho.at(inicio).p});
  }

  function conferirDeclividade(r){
    document.getElementById('bcRampReview')?.close('voltar');
    const dlg=document.createElement('dialog');dlg.id='bcRampReview';dlg.className='pr-grade-dialog';
    dlg.setAttribute('aria-labelledby','bcRampReviewTitle');
    dlg.innerHTML='<h3 id="bcRampReviewTitle">Conferir rampa</h3><dl></dl>'+
      '<form method="dialog" class="row2"><button class="mini" value="voltar" autofocus>Voltar</button>'+
      '<button class="tbtn gm-card-primary" value="aplicar">Aplicar rampa</button></form>';
    const tabela=dlg.querySelector('dl');
    for(const [nome,valor] of [['Cota de partida',num(r.zStart)+' m'],['Cota de chegada no MDT',num(r.zTerrain)+' m'],
        ['Comprimento em planta',num(r.length)+' m'],['Declividade calculada',num(r.gradePct)+'%']]){
      const dt=document.createElement('dt'),dd=document.createElement('dd');
      dt.textContent=nome;dd.textContent=valor;tabela.append(dt,dd);
    }
    return new Promise(resolve=>{
      dlg.addEventListener('close',()=>{dlg.remove();resolve(dlg.returnValue==='aplicar');},{once:true});
      document.body.append(dlg);dlg.showModal();
    });
  }

  function armarPartida(){
    try{
      const U=baciaAdotaSelecionada();context(U?.Lv);cotaPedida();baciaAnguloDaRampaInformado();
      if(!(el('bcRampaW').valueAsNumber>0))throw Error('Informe uma largura positiva para a rampa.');
      if(!ground(U.Lv,U.g,el('bcWorkMDT').value))throw Error('Carregue o MDT da rampa.');
      BACIA_RAMPA={Lv:U.Lv,porCota:true};setTool('baciaRampa');baciaRampaBackstop();
      const msg='Toque na borda do fundo para indicar a partida da rampa.';
      resultPanel('rampa',msg);toast(msg);
    }catch(err){fail('rampa',err);}
  }

  function rampModel(L,base,terrain,points,name,key,width,grade,target=null,chegadaReta=false,anguloInformado=null){
    const B=base.tinSurface,angCorte=baciaAnguloTaludeRampa(B.p,anguloInformado);
    const tan=Math.tan(angCorte*Math.PI/180),hw=width/2;
    const rim=baciaFechaAnel(B.daylightR);
    const reference=(q,z)=>baciaCotaEng(...q,B.ctr,B.p,B.fundoR,B.arestaR,rim,B.zFundo,B.zAresta,z)??z;
    const length=target==null?null:primeiraEstacaNaCota(points,terrain,L.crs||S.workCRS,target);
    if(length!=null)grade=(target-B.zFundo)/length;
    const {rows,band,result}=geometryData(points,B.zFundo,grade,width,1/tan,terrain,length,reference,name,B.fundoR,chegadaReta);
    if(target!=null){
      const fora=rows.find(r=>r.s>=0&&(!Number.isFinite(r.zt)||r.z>r.zt+.001));
      if(fora)throw Error('A rampa de '+num(grade*100)+'% sai do corte antes da chegada, na estaca '+num(fora.s)+' m. Confira a cota ou o traçado.');
      result.hit=true;result.targetElevation=target;result.zStart=B.zFundo;result.gradePct=grade*100;
    }
    const cut=band.cutMask;if(result.volume==null||!cut?.length)throw Error('Não há uma faixa contínua de escavação com cotas válidas no MDT.');
    const mp=polygonClipping.union([[rim]],cut);
    if(mp.length!==1||mp[0].length!==1)throw Error('A rampa deve formar uma escavação contínua com a caixa. Confira a guia.');
    const limit=boxJunction.boundaryWithOriginalNodes(mp[0][0],rim),axis=rows.filter(r=>r.s>=0&&!r.aposEixo),dir=direction(axis[0].p,axis[1].p),perp=[-dir[1],dir[0]];
    const rampa={sections:rows,survey:result,guide:name,guideKey:key,guidePoints:points.map(p=>p.slice()),joinVersion:1,cutMask:cut,
      rampaLen:result.length,sCenter:result.length,P:grade*result.length,ir:grade,largura:width,hw,angCorte,cutSide:1/tan,tanC:tan,
      pFundo:axis[0].p,dirO:dir,perp,pista:band.foot,corredor:cut[0][0],baseDaylight:rim,limiteUnico:limit,interseccao:limit};
    if(target!=null)rampa.targetElevation=target;
    const features=linhasDoModeloDeRampa(base,rampa,terrain,limit);
    return {rampa,limit,rim,features,terrain,base,anguloInformado};
  }
  function linhasDoModeloDeRampa(base,rampa,terrain,limit){
    const {sections:rows,survey:result,largura:width,hw,cutMask:cut,ir:grade}=rampa;
    const B=base.tinSurface,rim=rampa.baseDaylight,axis=rows.filter(r=>r.s>=0&&!r.aposEixo);
    const reference=(q,z)=>baciaCotaEng(...q,B.ctr,B.p,B.fundoR,B.arestaR,rim,B.zFundo,B.zAresta,z)??z;
    const make=(tipo,geom,zg)=>({geom,zg,multi:false,props:{ORIGEM:'Rampa',TIPO:tipo,LARG_M:width,COMP_M:result.length,DECL_PCT:grade*100,COTA_INI:B.zFundo,COTA_FIM:result.zEnd,...props(result)}});
    const old=base.features.filter(f=>!['Extravasor','Caixa + extravasor'].includes(f.props?.ORIGEM)&&
      !/^(Crista do corte \/ encontro com terreno|Limite externo|Contorno fundido|Daylight)$/i.test(f.props?.TIPO||''));
    const features=old.flatMap(f=>!baciaLinhaCadastro(f)&&Array.isArray(f.zg)&&!f.multi?boxJunction.trim(f,cut,false):[f]);
    features.push(make('Eixo da rampa',axis.map(q=>q.p),axis.map(q=>q.z)));
    for(const [label,edge] of [['esquerdo',rows.map(r=>A.off(r,hw))],['direito',rows.map(r=>A.off(r,-hw))]]){
      features.push(...boxJunction.trim(make('Pé do talude '+label+' da rampa',edge,rows.map(q=>q.z)),cut,true));
    }
    for(const poly of cut)for(const ring of poly){
      const zs=ring.map(q=>{const z=A.zAt(rampa,...q);return z??reference(q,terrain.sample(...q));});
      features.push(make('Concordância dos taludes da rampa com a caixa e o terreno',ring,zs));
    }
    const end=axis.at(-1),left=A.off(end,hw),right=A.off(end,-hw);
    if(!rows.at(-1).aposEixo)features.push(...boxJunction.trim(make('Seção terminal da rampa',[left,end.p,right],[end.z,end.z,end.z]),cut,true));
    const original=base.features.filter(f=>!f.multi&&Array.isArray(f.geom)&&Array.isArray(f.zg)&&f.zg.length===f.geom.length&&
      /^(?:Limite externo|Crista do corte \/ encontro com terreno|Contorno fundido|Daylight)$/i.test(f.props?.TIPO||''));
    const zs=limit.map(q=>{
      for(const f of original){
        const a=baciaProjLinha(q,f.geom);
        if(a&&a.d<=1e-6){
          const lo=f.zg[a.i-1],hi=f.zg[a.i];
          if(Number.isFinite(lo)&&Number.isFinite(hi))return lo+a.t*(hi-lo);
        }
      }
      return terrain.sample(...q);
    });
    if(!zs.every(Number.isFinite))throw Error('O MDT não cobre o limite da rampa.');
    features.push({geom:limit,zg:zs,multi:false,props:{ORIGEM:'Caixa + rampa',TIPO:'Limite externo'}});
    return features;
  }
  function aplicarRampaReta(L,U,p,start,dir){
    const source=activeMode()==='rampa'?el('bcWorkMDT').value:null;
    const terrain=ground(L,p.g,source);
    if(!terrain)throw Error('Carregue o MDT da caixa para calcular a rampa com berma.');
    const base=baciaCapturaEstadoBase(encaixeExtravasor.camadaBase(L));
    const end=start.map((v,i)=>v+dir[i]*terrain.reach);
    const model=rampModel(L,base,terrain,[start.slice(),end],'','',p.rampaW,p.rampaI/100,null,true,p.rampaAngCorte??null);
    model.rampa.placement='map';model.rampa.cadastroPreservado=true;
    // The surveyed end is retained separately; the original azimuth defines
    // a ray, so rebuilding the ramp can find the contact with the terrain.
    installRamp(L,model,U);
    L.visible=true;baciaLigaFuroTerreno(terrain.grid,L);
    drawLayer(L);refreshUI();baciaAtualizaBotaoMDT();refreshResults(U);
    window.GeoMineSessionAutosave?.markDirty('Rampa de limpeza');
  }
  function installRamp(L,model,U){
    const {rampa,limit,rim,features,terrain,base}=model,D=L.tinSurface;
    const next={...D,p:{...D.p,rampaI:rampa.ir*100,rampaW:rampa.largura,rampaAngCorte:model.anguloInformado},rampa,caixaSemRampa:base,daylightRSemRampa:rim,
      daylightR:limit,limites:[limit],cornerVersion:1,intersecaoVersion:2,intersecaoMetodo:'Interseção dos taludes da caixa e da rampa com o terreno'};
    delete next.encaixeExtravasor;delete next.volumeEscavacao;delete next.celulasVolume;
    if(terrain.id!=null)next.rasterId=terrain.id;
    L.features=features.concat(L.features.filter(f=>f.props?.ORIGEM==='Extravasor'));L.tinSurface=next;L._tinClipRings=[limit];L.fields=(L.fields||[]).slice();fields(L);
    if(U){U.p.rampaAngCorte=model.anguloInformado;U.rampaInfo=rampa;U._baseState=base;U._baseDaylightR=rim;U.daylightR=limit;U.Lrampa=L;U.Lfinal=L;delete U.volumeEscavacao;
      if(terrain.grid){U.g=terrain.grid;U.p.g=terrain.grid;}}
  }
  const isGuideBend=err=>err.code==='GUIDE_BEND'||err.code==='GUIDE_CROSS';
  const guideAllowance=width=>Math.floor(Math.min(.5,width/6)*100)/100;
  function guidedModel(L,base,terrain,guide,width,grade,smooth,target,anguloInformado){
    const build=points=>rampModel(L,base,terrain,points,guide.name,guide.key,width,grade,target,false,anguloInformado);
    let original;
    try{return build(guide.points);}catch(err){if(!smooth||!isGuideBend(err))throw err;original=err;}
    // Never turn a self-crossing alignment into a different route.
    try{A.checkOutline(guide.points,false);}catch(err){
      if(err.code!=='GUIDE_CROSS')throw err;
      err.message='A linha-guia cruza a si mesma. Separe os dois trechos no desenho da guia.';throw err;
    }
    const limit=guideAllowance(width),floor=base.tinSurface.fundoR,seen=new Set();
    let coverage;
    for(const fraction of [.125,.5,1])for(const round of [false,true]){
      const option=A.smoothGuide(guide.points,limit*fraction,round);
      if(option.deviation<1e-7)continue;
      const signature=JSON.stringify(option.points);if(seen.has(signature))continue;seen.add(signature);
      if(option.points.some((p,i)=>i&&!A.eixoExterior(option.points[i-1],p,floor)))continue;
      try{
        A.checkOutline(option.points,false);
        const model=build(option.points);
        model.rampa.survey.guideDeviation=option.deviation;
        return model;
      }catch(err){
        if(err.code==='GUIDE_END'||err.code==='MISSING_MDT')coverage=err;
        else if(!isGuideBend(err))throw err;
      }
    }
    if(coverage){coverage.message='A verificação do traçado suavizado encontrou outra limitação. '+coverage.message;throw coverage;}
    original.message+=' A suavização de até '+num(limit)+' m foi insuficiente.';throw original;
  }
  let guideRun=0;
  async function guidedRamp(smooth=false,partida=null){
    const run=++guideRun;
    let allowance=0,layer;
    try{
      const U=baciaAdotaSelecionada(),L=U?.Lv;context(L);
      if(String(L.id)!==el('bcWorkBox').value)throw Error('Selecione a caixa para gerar a rampa.');
      const D=L.tinSurface,project=S.projectId,originalFeatures=L.features;
      const width=el('bcRampaW').valueAsNumber,target=porCota()?cotaPedida():null;
      const anguloLateral=baciaAnguloDaRampaInformado();
      const grade=target==null?el('bcRampaI').valueAsNumber/100:null;
      if(!(width>0)||target==null&&!(grade>0))throw Error('Informe uma largura e uma declividade positivas para a rampa.');
      const source=el('bcWorkMDT').value,terrain=ground(L,U.g,source);if(!terrain)throw Error('Carregue o MDT da rampa.');
      layer=L;
      const method=partida?'map':'guide';
      const guide=partida?{points:[partida.p,partida.p.map((v,i)=>v+partida.dir[i]*terrain.reach)],name:'',key:''}:selectGuide('rampa',L,U.fundoR,terrain);
      const selectedGuide=el('bcRampGuide').value,zGrid=terrain.grid.z,tin=terrain.grid.tin;
      allowance=partida?0:guideAllowance(width);
      function conferir(){
        if(S.projectId!==project||!S.layers.includes(L)||L.tinSurface!==D||L.features!==originalFeatures||String(L.id)!==el('bcWorkBox').value||activeMode()!=='rampa'||target!=null&&!el('secBacia').getClientRects().length)throw Error('A seleção mudou. Abra a rampa da caixa desejada.');
        context(L);
        if(el('bcRampMethod').value!==method||el('bcWorkMDT').value!==source||ground(L,U.g,source)?.grid!==terrain.grid||
            terrain.grid.z!==zGrid||terrain.grid.tin!==tin||
            el('bcRampaW').valueAsNumber!==width||baciaAnguloDaRampaInformado()!==anguloLateral||porCota()!==(target!=null)||
            (target==null?el('bcRampaI').valueAsNumber/100!==grade:cotaPedida()!==target)||
            !partida&&(!guide.vigente(true)||el('bcRampGuide').value!==selectedGuide||el('bcRampGuide').selectedOptions[0]?.origemGuia?.f!==guide.ref.f))
          throw Error('Os dados da rampa mudaram. Confira a rampa novamente.');
      }
      await ensurePolyClip();
      if(run!==guideRun)return;
      conferir();
      const base=U.rampaInfo?baciaBaseSemRampa(L,U.g):baciaCapturaEstadoBase(encaixeExtravasor.camadaBase(L));
      // A linha CAD desenhada na caixa é um dado do usuário. Guarde-a inteira,
      // inclusive se ela foi acrescentada depois de uma rampa já existente.
      const f=guide.ref?.f,mesmaCamada=guide.ref?.ly===L;
      const desenho=mesmaCamada&&!/^(Caixa(?:$| [+/])|Rampa$|Extravasor$)/i.test(f.props?.ORIGEM||'');
      if(desenho){
        const geom=JSON.stringify(f.geom),props=JSON.stringify(f.props||{});
        const idx=base.features.findIndex(v=>JSON.stringify(v.geom)===geom&&JSON.stringify(v.props||{})===props);
        if(idx>=0)base.features.splice(idx,1);
      }
      const model=guidedModel(L,base,terrain,guide,width,grade,smooth,target,anguloLateral);
      if(target!=null){
        model.rampa.placement=method;
        if(partida)model.rampa.guidePoints=[partida.p.slice(),model.rampa.survey.end.slice()];
        const aplicar=await conferirDeclividade(model.rampa.survey);
        if(run!==guideRun)return;
        if(!aplicar){
          if(activeMode()==='rampa'&&String(L.id)===el('bcWorkBox').value)resultPanel('rampa','Prévia descartada. Ajuste a cota ou o traçado e confira novamente.');
          return;
        }
        conferir();
      }
      const selecionadas=mesmaCamada?[S.selFeat,...(S.msel?.items||[])].filter(s=>s&&
        String(s.layerId??s.layer?.id)===String(L.id)&&L.features[s.idx]===f):[];
      if(desenho){
        model.features.push(f);
        base.features.push(baciaClonaDados(f));
      }
      const historico=baciaAntesDaRampa(U);
      installRamp(L,model,U);L.visible=true;baciaLigaFuroTerreno(U.g,L);
      if(desenho){
        const idx=L.features.indexOf(f),key=JSON.stringify([String(L.id),idx,JSON.parse(guide.key)[2]]);
        for(const s of selecionadas)s.idx=idx;
        const select=el('bcRampGuide');
        listarEixos(select,{key});model.rampa.guideKey=key;model.rampa.guide=select.selectedOptions[0].text;
        selecaoGuiaRampa=observarMapa();
      }
      baciaRegistraRampa(historico,'geração da rampa de limpeza');drawLayer(L);refreshUI();baciaAtualizaBotaoMDT();refreshResults(U);
      window.GeoMineSessionAutosave?.markDirty('Rampa de limpeza');toast('Rampa gerada em '+L.name);
    }catch(err){
      if(run!==guideRun)return;
      const offer=!smooth&&allowance>0&&isGuideBend(err);
      resultPanel('rampa',err.message+(offer?' A suavização admite um desvio de até '+num(allowance)+' m no eixo.':''));
      if(layer&&err.position){
        rampIssue={layer,position:err.position,message:err.message};
        const at=el('bcRampLocate');at.textContent=isGuideBend(err)?'Ver curva no mapa':'Ver ponto no mapa';at.hidden=false;
      }
      el('bcRampSmooth').hidden=!offer;toast(err.message);
    }
  }
  const upgrades=new WeakSet();
  function repair(L,g){
    const D=L?.tinSurface;if(!g||!D||g.vazia||(!g.tin&&!g.z)||!D.arestaR?.length||!D.fundoR?.length)return false;
    if(g.cs>D.cs*1.03&&g.resampled>1)return false;
    const R=D.rampa;
    if(!R&&D.cornerVersion===1||R&&(R.joinVersion===1||!R.sections))return false;
    const fixBase=(layer)=>{
      const b=layer.tinSurface,source=layer.features.slice();
      for(const [re,ring,z] of [[/^Crista interna\s*\/\s*pé do corte$/i,b.arestaR,b.zAresta],[/^Fundo\s*\/\s*pé do talude interno$/i,b.fundoR,b.zFundo]]){
        const first=source.find(f=>re.test(f.props?.TIPO));if(!first)continue;
        layer.features=layer.features.filter(f=>!re.test(f.props?.TIPO)).concat({...first,geom:ring.map(q=>q.slice()),zg:ring.map(()=>z),multi:false});
      }
      const r=baciaAplicaIntersecaoSuperficie(layer,g,{soldar:false});if(!r.ok)return false;
      return true;
    };
    if(R&&!window.polygonClipping){if(!upgrades.has(L)){upgrades.add(L);ensurePolyClip().then(()=>{if(S.layers.includes(L)&&L.tinSurface===D&&repair(L,g)){drawLayer(L);refreshUI();}}).catch(()=>{}).finally(()=>upgrades.delete(L));}return false;}
    if(!R){const temp={...L,tinSurface:{...D},features:L.features.slice()};if(!fixBase(temp))return false;
      Object.assign(L,{features:temp.features,tinSurface:temp.tinSurface,_tinClipRings:temp._tinClipRings,_baciaIntersecao:temp._baciaIntersecao});
      if(BACIA.ultima?.Lv===L)BACIA.ultima=null;
    }else{
      const base=baciaBaseSemRampa(L,g),tmp={...L,features:base.features,tinSurface:base.tinSurface};
      if(!fixBase(tmp))return false;base.tinSurface=tmp.tinSurface;base.features=tmp.features;base.clip=tmp._tinClipRings;
      const terrain=ground(L,g,D.rasterId==null?'':String(D.rasterId));if(!terrain)return false;
      const points=R.guidePoints||R.sections.filter(r=>r.s>=0).map(r=>r.p.slice());
      const angulo=baciaAnguloRampaGravado(R,D.p);
      const model=rampModel(L,base,terrain,points,R.guide||'',R.guideKey||'',R.largura,R.ir,R.targetElevation,false,angulo);
      model.anguloInformado=D.p.rampaAngCorte??(Math.abs(angulo-base.tinSurface.p.angCorte)>1e-8?angulo:null);
      if(R.placement)model.rampa.placement=R.placement;
      installRamp(L,model,BACIA.ultima?.Lv===L?BACIA.ultima:null);
    }
    return true;
  }

  function outletStart(U,E,id){
    context(U?.Lv);
    if(activeMode()==='extravasores'&&String(U.Lv.id)!==el('bcWorkBox').value)throw Error('Escolha a caixa que receberá o extravasor.');
    const r=readOutlet(U);
    if(id){
      E.decl=el('bcExtI').valueAsNumber;E.comp=el('bcExtComp').valueAsNumber;
      if(!(E.decl>=0)||r.termination==='length'&&!(E.comp>0))throw Error('Confira o caimento e o comprimento do extravasor.');
      const az=el('bcExtAz').valueAsNumber;E.azManual=Number.isFinite(az)?az:null;
    }
    if(r.guide){const dir=direction(r.guide.points[0],r.guide.points[1]);place(U,E,r.guide.points[0],dir,r);return true;}
    if(r.termination==='mdt'&&!ground(U.Lv,U.g,r.source))throw Error('Carregue ou selecione o MDT para localizar a saída.');
    return r;
  }
  function place(U,E,pos,dir,alignment){
    const L=U.Lv;context(L);if(!S.layers.includes(L))throw Error('A caixa não está mais no projeto.');
    const e={...E,pos:pos.slice(),dir:dir.slice(),az:(Math.atan2(dir[0],dir[1])*180/Math.PI+360)%360,alignment};
    const list=rainOpenings(L.tinSurface).slice(),width=v=>v.tipo==='tubo'?v.diametro:v.largura;
    if(list.some(o=>o.id!==e.id&&o.pos&&Math.abs(o.cotaSoleira-e.cotaSoleira)<.001&&A.distance(o.pos,pos)<(width(o)+width(e))/2-.001))throw Object.assign(Error('As aberturas se sobrepõem. Escolha outra posição na borda.'),{code:'TOMADA_INCOMPATIVEL'});
    const idx=list.findIndex(o=>o.id===e.id);
    if(idx>=0)list[idx]=e;else list.push(e);
    baciaGravaExtravasor(L,list,e.id);baciaCamposExtravasor(L);fields(L);L.visible=true;S.activeId=L.id;
    BACIA_EXT=null;setTool('select');drawLayer(L);refreshUI();baciaAtualizaBotaoMDT();
    el('bcExtAlvo').value=e.id;refreshResults(U);
    window.GeoMineSessionAutosave?.markDirty('Traçado e escavação do extravasor');
    const relatorio=rainOpenings(L.tinSurface).find(o=>o.id===e.id).alignment.report;
    toast((e.nome||e.id)+' · '+num(relatorio.length)+' m'+(relatorio.volume==null?'':' · corte '+num(relatorio.volume)+' m³'));
  }
  function fail(kind,error){resultPanel(kind,error.message);toast(error.message);}
  function surveyManual(U){
    const R=U?.rampaInfo;if(!R||R.sections||!(R.rampaLen>0))return;
    const D=U.Lv.tinSurface,base=U._baseState?.tinSurface||D;
    const start=R.pFundo,end=[start[0]+R.rampaLen*R.dirO[0],start[1]+R.rampaLen*R.dirO[1]],slope=R.ir||R.P/R.rampaLen;
    let g=null;
    try{
      g=ground(U.Lv,U.g,el('bcWorkMDT').value);
      const ref=(q,z)=>baciaCotaEng(...q,base.ctr,base.p,base.fundoR,base.arestaR,base.daylightR,base.zFundo,base.zAresta,z)??z;
      const out=geometryData([start,end],U.zFundo,slope,R.largura,1/Math.tan(baciaAnguloRampaGravado(R,D.p)*Math.PI/180),g,R.rampaLen,ref,'');
      R.survey=out.result;
    }catch(err){
      R.survey={end,length:R.rampaLen,zEnd:U.zFundo+R.rampaLen*slope,zTerrain:g?.sample(...end),volume:null,terrain:g?.name||''};
    }
    R.survey.manualRamp=true;
    R.survey.hit=Number.isFinite(R.survey.zTerrain)&&Math.abs(R.survey.zEnd-R.survey.zTerrain)<=.015;
    D.rampa.survey=R.survey;refreshResults(U);
    window.GeoMineSessionAutosave?.markDirty('Escavação da rampa de limpeza');
  }
  return {guias:{opcoes:opcoesLinhaGuia,listar:listarEixos,ler:lerEixo,selecionada:()=>eixoDoMapa(itemEixo()),deItem:eixoDoMapa},open,bind,syncBox,guiaNoMapa,sincronizarGuiaRampa,sincronizarEixo:geometriaSaida.sincronizarEixo,refreshResults,method,activeMode,ground,linhasDoModeloDeRampa,repair,outletStart,outletGeometry,place,fail,guidedRamp,armarPartida,aplicarRampaReta,surveyManual,summary,fields};
})();

// Persistent openings belong to their box; the older single entry represents the first opening.
/* A estaca zero é a crista adotada no dimensionamento. A tomada a montante
   é a interseção da soleira com a face interna; o comprimento informado
   continua medido da crista até a saída. */
const encaixeExtravasor=(()=>{
  const A=boxAlignment, obras=new Set(['Caixa','Rampa','Caixa + rampa']), tarefas=new WeakMap();
  const deObra=f=>obras.has(f.props?.ORIGEM)||!f.props?.ORIGEM&&
    /^(Crista interna|Fundo \/ pé do talude|Berma (?:da boca|interna|externa)|Limite externo|Crista do corte \/ encontro)/i.test(f.props?.TIPO||'');
  const limite=f=>/^(Limite externo|Contorno fundido|Daylight|Crista do corte \/ encontro com terreno)$/i.test(f.props?.TIPO||'');
  const dentro=(p,r)=>baciaDentro(...p,r)||baciaDistRing(...p,r)<1e-7;
  function cotaBase(D,base,q,zt){
    const R=D.rampa;
    let z=baciaCotaEng(...q,D.ctr,D.p,D.fundoR,D.arestaR,D.daylightRSemRampa||base.daylightR,D.zFundo,D.zAresta,zt);
    if(R?.sections||R?.pista&&dentro(q,R.corredor||R.pista)){
      let rz=baciaRampaCotaPista(...q,R,D.zFundo);
      if(rz!=null&&!R.sections&&R.perp&&R.tanC){
        const w=Math.abs((q[0]-R.pFundo[0])*R.perp[0]+(q[1]-R.pFundo[1])*R.perp[1]);
        rz+=Math.max(0,w-R.hw)*R.tanC;
      }
      if(Number.isFinite(rz))z=z==null?rz:Math.min(z,rz);
    }
    return z??zt;
  }
  function modelar(L,base,e,anteriores,usarOriginal){
    const D=L.tinSurface,w=e.tipo==='tubo'?e.diametro:e.largura;
    const raw=rainGeometry(e,L,usarOriginal),r=e.alignment||{};
    if(!raw.length||!(w>0)||!Array.isArray(e.dir))
      return {linhas:raw.length?raw:L.features.filter(f=>f.props?.ORIGEM==='Extravasor'&&(f.props.EXT_ID||'E1')===e.id)};
    const largura=r.width??w,side=r.side??0,z0=e.cotaSoleira,hw=w/2;
    const chao=boxWorks.ground(L,BACIA.ultima?.Lv===L?BACIA.ultima.g:null,r.source,usarOriginal);
    const step=Math.max(.04,Math.min(.5,(chao?.step||D.cs||.5)/2,largura/3));
    const linha=raw.find(f=>f.props.TIPO==='Eixo do extravasor');
    const pts=linha.geom,dx=pts[1][0]-pts[0][0],dy=pts[1][1]-pts[0][1],n=Math.hypot(dx,dy);
    if(!(n>1e-8))throw Error('O eixo do extravasor precisa de uma direção válida.');
    const u=[dx/n,dy/n],normalExterna=[-u[1],u[0]];
    const alcance=Math.max(...D.arestaR.map(q=>A.distance(q,e.pos)))+largura;
    function conferirEntrada(v){
      const k=1+v[0]*u[0]+v[1]*u[1];
      if(k<.1)return null;
      // Na mudança de direção, a bissetriz conserva a distância perpendicular
      // entre as duas bordas em ambos os trechos.
      const normal=[(-v[1]-u[1])/k,(v[0]+u[0])/k];
      const ponto=(s,w)=>[e.pos[0]-s*v[0]+w*normal[0],e.pos[1]-s*v[1]+w*normal[1]];
      const cotada=(q,z)=>dentro(q,D.arestaR)&&cotaBase(D,base,q,NaN)<=z+1e-7;
      function estaca(offset,z){
        let anterior=0,entrou=false;
        if(cotada(ponto(0,offset),z))return 0;
        for(let s=step;s<=alcance+step;s+=step){
          const q=ponto(s,offset);
          if(dentro(q,D.arestaR)){
            entrou=true;
            if(cotada(q,z)){
              let a=anterior,b=s;
              for(let i=0;i<25;i++){const m=(a+b)/2;if(cotada(ponto(m,offset),z))b=m;else a=m;}
              return b;
            }
          }else if(entrou)break;
          anterior=s;
        }
        return null;
      }
      const secoes=new Set([-hw,0,hw]),divisoes=Math.max(2,Math.min(128,Math.ceil(largura/Math.max(step,.1))));
      for(let j=0;j<=divisoes;j++)secoes.add(largura*(j/divisoes-.5));
      let dist=0;
      for(const w of secoes){const s=estaca(w,z0);if(s==null)return null;dist=Math.max(dist,s);}
      if([...secoes].some(w=>!cotada(ponto(dist,w),z0)))return null;
      return {ponto,estaca,normal,dist};
    }
    let entrada=conferirEntrada(u),obliqua=false;
    if(!entrada&&e.tipo==='ret'){
      const pe=baciaPontoMaisProximoRing(e.pos,D.fundoR);
      for(const alvo of [pe,D.ctr]){
        if(!alvo)continue;
        const l=A.distance(e.pos,alvo);if(l<1e-7)continue;
        const paraFora=[(e.pos[0]-alvo[0])/l,(e.pos[1]-alvo[1])/l];
        for(const t of [.35,.65,1]){
          const x=(1-t)*u[0]+t*paraFora[0],y=(1-t)*u[1]+t*paraFora[1],len=Math.hypot(x,y);
          if(len>1e-6)entrada=conferirEntrada([x/len,y/len]);
          if(entrada)break;
        }
        if(entrada){obliqua=true;break;}
      }
    }
    if(!entrada)throw Object.assign(Error('A soleira ou a largura da tomada não encontra a face interna da caixa neste alinhamento. Confira a posição, a cota e a largura.'),{code:'TOMADA_INCOMPATIVEL'});
    const boca=(offset,z=z0)=>{
      const s=entrada.estaca(offset,z);
      if(s==null)throw Object.assign(Error('A seção da tomada não cabe integralmente na face interna da caixa.'),{code:'TOMADA_INCOMPATIVEL'});
      return entrada.ponto(s,offset);
    };
    const esquerda=boca(hw),direita=boca(-hw),centro=boca(0);
    const ext=r.sections?.length?r.sections.map(o=>({...o})):A.axis(pts,z0,-(e.decl||0)/100,null,step,e.comp||A.distance(pts[0],pts.at(-1)));
    if(obliqua){
      let transicao=ext.at(-1).s;
      for(let j=1;j<ext.length-1;j++){
        const a=ext[j].p,b=ext[j+1].p,vx=b[0]-a[0],vy=b[1]-a[1];
        if(Math.abs(vx*u[1]-vy*u[0])>1e-5*Math.hypot(vx,vy)){transicao=ext[j].s;break;}
      }
      for(const q of ext){
        if(q.s>=transicao)break;
        const f=1-q.s/transicao;
        q.n=q.n.map((v,j)=>v+f*(entrada.normal[j]-normalExterna[j]));
      }
    }
    if(r.report)r.report.encaixeObliquo=obliqua;
    const l=[esquerda,...ext.map(q=>A.off(q,hw))],d=[direita,...ext.map(q=>A.off(q,-hw))],zs=[z0,...ext.map(q=>q.z)];
    const junta=(a,b)=>[...a,...b.slice().reverse(),a[0]];
    const set=(f,g,z)=>({...f,geom:g,zg:z});
    const fechado=e.tipo==='tubo'||e.tipo==='orifRet';
    const linhas=raw.map(f=>{
      const t=f.props.TIPO;
      if(t==='Faixa de implantação do tubo'||t==='Contorno do extravasor')return set(f,junta(l,d),junta(zs,zs));
      if(t==='Eixo do extravasor')return set(f,[centro,...ext.map(v=>v.p.slice())],zs);
      if(t!=='Seção de entrada do extravasor')return f;
      if(!fechado)return set(f,[esquerda,centro,direita],[z0,z0,z0]);
      const h=e.tipo==='tubo'?w:e.altura;
      if(!(h>0))return set(f,[esquerda,direita],[z0,z0]);
      const face=e.tipo==='tubo'?Array.from({length:25},(_,i)=>{const a=i*Math.PI/12;return [hw*Math.sin(a),z0+h*(1-Math.cos(a))/2];})
        :[[-hw,z0],[hw,z0],[hw,z0+h],[-hw,z0+h],[-hw,z0]];
      return set(f,face.map(([o,z])=>boca(o,z)),face.map(v=>v[1]));
    });
    if(e.tipo!=='ret')return {linhas};
    if(!chao)return {linhas,pendente:true};
    const h=largura/2,dist=entrada.dist;
    const count=Math.ceil(dist/step),sections=[];
    for(let i=0;i<count;i++){const s=dist*(1-i/count);sections.push({p:entrada.ponto(s,0),s:-s,z:z0,n:entrada.normal});}
    sections.push(...ext);
    const referencia=(q,zt)=>{
      let z=cotaBase(D,base,q,zt);
      for(const m of anteriores){const v=A.zAt(m,...q);if(v!=null)z=Math.min(z,v);}
      return z;
    };
    const band=A.corridor(sections,largura,side,chao.sample,referencia,step,true);
    let mascaraCorte=band.cutMask||[];
    if(e.geometria){
      const foraDaCrista=polygonClipping.difference([[band.foot]],[[baciaFechaAnel(D.arestaR)]]);
      if(foraDaCrista.length)mascaraCorte=polygonClipping.union(foraDaCrista,mascaraCorte);
    }
    if(!mascaraCorte.length)return {linhas};
    if(band.volume==null)throw Error('O MDT não cobre toda a faixa de escavação do extravasor.');
    const m={id:e.id,sections,hw:h,cutSide:side,cutMask:mascaraCorte,geometriaInformada:!!e.geometria,extravasor:true,volume:band.volume};
    if(r.report){r.report.volume=band.volume;r.report.basis='caixa';}
    for(const f of linhas)f.props={...f.props,CORTE_M3:band.volume};
    for(const poly of mascaraCorte)for(const ring of poly){
      const z=ring.map(q=>A.zAt(m,...q)??referencia(q,chao.sample(...q)));
      linhas.push({...linha,geom:ring,zg:z,props:{...linha.props,TIPO:'Encontro do extravasor com a caixa e o terreno',CORTE_M3:band.volume}});
    }
    return {linhas,m};
  }
  function preparar(L,list,usarOriginal=false){
    const D=L.tinSurface,prev=D.encaixeExtravasor;
    const base=prev?.base||{features:L.features.filter(deObra),daylightR:D.daylightR,limites:D.limites||[D.daylightR]};
    const adicionais=L.features.filter(f=>!deObra(f)&&!['Extravasor','Caixa + extravasor'].includes(f.props?.ORIGEM));
    const modelos=[],saidas=[];let pendente=false;
    for(const e of list){
      if(!e.pos||!e.dir)continue;
      const resultado=modelar(L,base,e,modelos,usarOriginal);pendente||=!!resultado.pendente;
      saidas.push(...resultado.linhas);if(resultado.m)modelos.push(resultado.m);
    }
    let rings=base.limites,fs=base.features;
    if(modelos.length){
      const cortes=polygonClipping.union(...modelos.map(m=>m.cutMask));
      const uniao=polygonClipping.union(ringsToPolys(rings),cortes);
      rings=uniao.flat();
      fs=fs.filter(f=>!limite(f)).flatMap(f=>f.zg&&!f.multi?boxJunction.trim(f,cortes,false):[f]);
      const chao=boxWorks.ground(L,BACIA.ultima?.Lv===L?BACIA.ultima.g:null,'',usarOriginal);
      for(const ring of rings){
        const zg=ring.map(q=>{const z=chao?.sample(...q);return Number.isFinite(z)?z:cotaBase(D,base,q,NaN);});
        if(!zg.every(Number.isFinite))throw Error('O MDT não cobre o limite da caixa com o extravasor.');
        fs.push({geom:ring,zg,multi:false,props:{ORIGEM:'Caixa + extravasor',TIPO:'Limite externo'}});
      }
    }
    return {features:[...fs,...adicionais,...saidas],rings,estado:{base,modelos,pendente,revisao:(prev?.revisao||0)+1}};
  }
  function instalar(L,plano,refazerObra=false){
    const D=L.tinSurface,antes=D.encaixeExtravasor;
    L.features=plano.features;D.limites=plano.rings;L._tinClipRings=plano.rings;
    D.daylightR=plano.rings[0];D.encaixeExtravasor=plano.estado;
    if(BACIA.ultima?.Lv===L)BACIA.ultima.daylightR=D.daylightR;
    if(plano.estado.pendente)cmdLog('Tomada ligada à caixa. O MDT de terreno é necessário para atualizar a escavação do vertedor.','avisa');
    if(refazerObra||plano.estado.modelos.length||antes?.modelos.length){
      delete D.volumeEscavacao;delete D.celulasVolume;
      if(BACIA.ultima?.Lv===L)delete BACIA.ultima.volumeEscavacao;
      if(refazerObra)atualizarAposObra(L);else atualizarProdutos(L);
    }
  }
  async function malha(D,g){
    const {base,modelos}=D.encaixeExtravasor;
    let mesh=await baciaMalhaExata({...D,encaixeExtravasor:null,limites:base.limites,daylightR:base.daylightR},g);
    if(!mesh)return null;
    const feitos=[];
    for(const m of modelos){
      mesh=boxJunction.clippedMesh(mesh,m);
      /* Uma parede vertical ou o fim de um trecho de comprimento fixo pode
         ter dois Z no mesmo XY. Preservar ambos na malha tridimensional. */
      const pos=Array.from(mesh.positions),tri=Array.from(mesh.indices);
      for(const poly of m.cutMask)for(const ring of poly){
        let prev=null;
        for(const q of ring){
          const baixo=A.zAt(m,...q);
          let topo=cotaBase(D,base,q,sampleZbil(g,...q));
          for(const outro of feitos){const v=A.zAt(outro,...q);if(v!=null)topo=Math.min(v,topo);}
          if(baixo==null||!Number.isFinite(topo)){prev=null;continue;}
          const id=pos.length/3;pos.push(...q,baixo,...q,Math.max(baixo,topo));
          if(prev!==null&&(pos[id*3+5]-baixo>1e-5||pos[prev*3+5]-pos[prev*3+2]>1e-5))
            tri.push(prev,id,id+1,prev,id+1,prev+1);
          prev=id;
        }
      }
      mesh={positions:new Float64Array(pos),indices:new Uint32Array(tri)};feitos.push(m);
    }
    return mesh;
  }
  function mascara(L,r){
    const id=r._v3?.limId;
    if(id==null||id===''||String(id)===String(L.id))return null;
    const outra=S.layers.find(o=>String(o.id)===String(id));
    if(outra)return tinLimiteDaGeracao(outra,'layer')||r._exactClipRings;
    const original=L.tinSurface.encaixeExtravasor?.base?.limites||L.tinSurface.limites,rec=r._extravasorLimiteFixo||r._exactClipRings;
    if(!rec?.length)return null;
    // Alguns arquivos guardaram o ID de uma cópia já removida do contorno.
    // Só acompanhar a obra quando os dois recortes coincidem na escala de um pixel.
    const tol=Math.max(.01,Math.min(.25,r.d.cs)*1.5);
    const coincide=(a,b)=>a.every(ring=>ring.every(q=>b.some(borda=>baciaDistRing(...q,borda)<=tol)));
    if(rec.length!==original.length||!coincide(rec,original))return rec;
    if(coincide(original,rec))return null;
    // Uma linha salva simplificada pode omitir um pequeno detalhe entre dois
    // vértices que pertencem ao próprio limite original da caixa.
    const area=mp=>mp.reduce((total,p)=>total+Math.abs(measureRingSignedArea(p[0]))-
      p.slice(1).reduce((s,r)=>s+Math.abs(measureRingSignedArea(r)),0),0);
    const a=ringsToPolys(original),b=ringsToPolys(rec);
    return area(polygonClipping.xor(a,b))<=area(a)*.001 ? null : rec;
  }
  function vinculado(r,L){
    if(r._tinMethod==='delaunay-terrain-clip')return false;
    return String(r._tinSourceId??'')===String(L.id)||
      (r.src?.file==='bacia'||r._tinMethod==='bacia-exata')&&String(r._v3?.limId)===String(L.id);
  }
  function trocarGrade(r,d){
    const antiga=r.d;projectNativeInvalidate(r);
    delete r._projectSourceRaw;delete r._projectNativeBinding;
    r._st=null;r._stFull=null;r.d=d;
    if(S.hidro?.dem===antiga){S.hidro.dem=d;hInvalidaD8(d);}
  }
  async function reconstruir(L,alvo,aoAbrir){
    const D=L.tinSurface,estado=D.encaixeExtravasor,rs=S.rasters.filter(r=>(!alvo||r===alvo)&&vinculado(r,L)&&(!aoAbrir||rasterMalhaSalvaDaCaixa(r)?.revisao!==estado?.revisao));
    if(!rs.length)return;
    const recalcularObra=!!D.mdtObraPendente;
    if(recalcularObra&&estado?.pendente)return;
    const terreno=recalcularObra?terrenoDaObra(L):baciaMdtDaSuperficie(L);
    if(!terreno?.d||vinculado(terreno,L))return;
    const g=recalcularObra?gradeDaObra(terreno.d):terreno.d._full||terreno.d;
    if(!g?.z)return;
    const valido=()=>S.layers.includes(L)&&L.tinSurface===D&&D.encaixeExtravasor===estado&&
      (!recalcularObra||S.rasters.includes(terreno)&&gradeDaObra(terreno.d)===g);
    const mesh=await baciaMalhaExata(D,g);if(!mesh||!valido())return;
    const dados=rasterComponentesMalha(mesh);
    for(const r of rs){
      if(!valido()||!S.rasters.includes(r))continue;
      const extra=mascara(L,r),m=extra?await tinMalhaExata(dados.xs,dados.ys,dados.zs,dados.tri,0,extra,false,true):mesh;
      if(!valido()||!S.rasters.includes(r))continue;
      if(!m?.indices?.length){
        const d=r.d;trocarGrade(r,{nc:d.nc,nr:d.nr,cs:d.cs,csy:d.csy,xll:d.xll,yll:d.yll,crs:d.crs,srcCRS:d.srcCRS,z:new Float32Array(d.nc*d.nr).fill(NaN)});
        r._tinMesh={positions:new Float64Array(0),indices:new Uint32Array(0)};r._extravasorLimiteFixo=extra;
        r._exactClipRings=[];renderRaster(r);projectAutoSaveRaster(r);continue;
      }
      const v=extra?rasterComponentesMalha(m):dados,anterior=r.d,cs=anterior.cs,dy=anterior.csy||cs;
      if(!(cs>0&&dy>0))continue;
      let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
      for(let i=0;i<v.xs.length;i++){xmin=Math.min(xmin,v.xs[i]);xmax=Math.max(xmax,v.xs[i]);ymin=Math.min(ymin,v.ys[i]);ymax=Math.max(ymax,v.ys[i]);}
      if((2+(xmax-xmin)/cs)*(2+(ymax-ymin)/dy)>RASTER_MAX_CELLS*4)throw Error('A superfície unificada ultrapassa o limite da grade nesta resolução.');
      const escY=dy===cs?v.ys:v.ys.map(y=>ymin+(y-ymin)*cs/dy);
      const grade=await tinToGrid(v.xs,escY,v.zs,v.tri,cs,0);
      if(!valido()||!S.rasters.includes(r)||r.d!==anterior)continue;
      const d={nc:grade.nc,nr:grade.nr,cs,csy:dy,xll:grade.xll,yll:ymin+(grade.yll-ymin)*dy/cs,z:grade.z,
        native:true,crs:anterior.crs||L.crs,srcCRS:anterior.srcCRS||L.crs};
      const rings=extra?polygonClipping.intersection(ringsToPolys(D.limites),ringsToPolys(extra)).flat():D.limites;
      if(r.tinPuro)tinAnexaExato(d,v.xs,v.ys,v.zs,v.tri,0,rings);
      trocarGrade(r,d);r._tinMesh=m;r._exactClipRings=rings;r._tinSourceId=L.id;
      if(!r.tinPuro)malhaRasterDaCaixa.set(d,{...v,mesh:m,revisao:estado?.revisao});
      if(extra)r._extravasorLimiteFixo=extra;else delete r._extravasorLimiteFixo;
      if(!extra)r._v3={...r._v3,papel:'projeto',limId:L.id};
      r._rev=(r._rev||0)+1;renderRaster(r);projectAutoSaveRaster(r);
    }
    if(valido()){
      if(!alvo&&D.mdtObraPendente){
        delete D.mdtObraPendente;window.GeoMineSessionAutosave?.markDirty('MDT da caixa atualizado');
      }
      refreshUI();v3Auto();
    }
  }
  function atualizarProdutos(L,alvo,aoAbrir=false){
    const p=reconstruir(L,alvo,aoAbrir).catch(err=>{
      cmdLog('Superfície da caixa '+L.name+' · '+err.message,'erro');toast(err.message);throw err;
    });
    tarefas.set(L,p);p.catch(()=>{});return p;
  }
  function camadaBase(L){
    const D=L?.tinSurface,base=D?.encaixeExtravasor?.base;if(!base)return L;
    const adicional=L.features.filter(f=>!deObra(f)&&!['Extravasor','Caixa + extravasor'].includes(f.props?.ORIGEM));
    return {...L,features:[...base.features,...adicional],_tinClipRings:base.limites,
      tinSurface:{...D,daylightR:base.daylightR,limites:base.limites,encaixeExtravasor:null}};
  }
  // Em arquivos antigos o fator de reamostragem pode não ter sido gravado,
  // inclusive para a grade inteira usada para gerar a caixa.
  function gradeDaObra(d){
    if(d?._full?.z)return d._full;
    if(!d?.z||d.resampled>1||rasterTemPrevia(d,rasterGradeDaFonte(d)))return null;
    return d;
  }
  function terrenoDaObra(L){
    const id=L.tinSurface.rasterId;
    return id!=null?S.rasters.find(r=>String(r.id)===String(id)):baciaMdtDaSuperficie(L);
  }
  const recalculosObra=new WeakMap();
  function atualizarAposObra(L){
    const D=L.tinSurface;
    if(!S.rasters.some(r=>vinculado(r,L)))return;
    D.mdtObraPendente=true;
    const estado=D.encaixeExtravasor,grade=gradeDaObra(terrenoDaObra(L)?.d),anterior=recalculosObra.get(D);
    if(anterior&&anterior.estado===estado&&anterior.grade===grade)return anterior.tarefa;
    const tarefa=atualizarProdutos(L),atual={estado,grade,tarefa};recalculosObra.set(D,atual);
    const fim=()=>{if(recalculosObra.get(D)===atual)recalculosObra.delete(D);};
    tarefa.then(fim,fim);return tarefa;
  }
  function retomarComTerreno(r){
    for(const L of S.layers||[]){
      const D=L.tinSurface,estado=D?.encaixeExtravasor;
      if(!(D?.mdtObraPendente||estado?.pendente)||vinculado(r,L)||!gradeDaObra(r.d))continue;
      const daCaixa=r===terrenoDaObra(L);
      if(!estado?.pendente){
        if(daCaixa)queueMicrotask(()=>{if(S.layers.includes(L)&&L.tinSurface===D&&D.mdtObraPendente)atualizarAposObra(L);});
        continue;
      }
      if(!daCaixa&&!rainOpenings(D).some(e=>String(e.alignment?.source)===String(r.id)))continue;
      queueMicrotask(()=>{
        if(!S.layers.includes(L)||L.tinSurface!==D||D.encaixeExtravasor!==estado)return;
        try{rainStoreOpenings(L,rainOpenings(D),true);drawLayer(L);refreshUI();}
        catch(err){cmdLog('Encaixe do extravasor · '+err.message,'avisa');}
      });
    }
  }
  return {deObra,gradeDaObra,preparar,instalar,malha,atualizarProdutos,atualizarAposObra,retomarComTerreno,camadaBase,tarefa:L=>tarefas.get(L)||Promise.resolve()};
})();
window.GeoMineEncaixeSaida=encaixeExtravasor;
function rainOpenings(D){
  if(Array.isArray(D?.extravasores))return D.extravasores;
  const e=D?.extravasor||D?.p?.extravasor;
  return e&&(e.on||e.ok||e.pos)?[{...e,id:'E1',nome:e.nome||'E1'}]:[];
}
function rainNextId(list){
  let n=1;while(list.some(o=>o.id==='E'+n))n++;return 'E'+n;
}
/* O histórico guarda a abertura alterada. A boca, o corte e a superfície
   vinculada são recompostos junto com as outras obras atuais da caixa. */
function baciaAssinaturaSaida(e){
  if(!e)return null;
  const {alignment,geometria,fim,cotaSaida,...dados}=e;
  const {sections,report,key,...tracado}=alignment||{};
  return JSON.stringify([dados,tracado,geometria?.profundidadeSoleira,geometria?.cotaAutomatica,geometria?.caimentoAutomatico]);
}

function baciaGravaExtravasor(L,lista,id){
  const anteriores=rainOpenings(L.tinSurface),indice=anteriores.findIndex(e=>e.id===id);
  const antes=baciaClonaDados(anteriores[indice]||null);
  rainStoreOpenings(L,lista,!!antes?.pos&&!lista.some(o=>o.id===id));
  const depois=rainOpenings(L.tinSurface).find(e=>e.id===id);
  const assinatura=baciaAssinaturaSaida(depois);
  if(assinatura!==baciaAssinaturaSaida(antes)){
    const acao={t:'boxoutlet',project:S.projectId,L,id,antes,assinatura};
    if(antes&&!depois)acao.removidoEm=indice;
    undoPush(acao);
  }
}

function baciaUltimaEdicaoSaida(L){
  const acao=S.undo.at(-1);
  return L&&acao?.t==='boxoutlet'&&acao.project===S.projectId&&acao.L===L&&!gmUndoProdutoPendente()?acao:null;
}

function baciaBotaoDesfazerSaida(L){
  const botao=document.getElementById('bcGeoDesfazer'),acao=baciaUltimaEdicaoSaida(L);
  const selecionada=document.getElementById('bcGeoAbrir').value;
  const e=rainOpenings(L?.tinSurface).find(o=>o.id===(acao?.id||selecionada));
  const salva=e?.pos&&e.dir&&!S.undo.length&&!gmUndoProdutoPendente();
  botao.hidden=!acao&&!salva;
  if(!botao.hidden)botao.textContent=(Number.isInteger(acao?.removidoEm)?'Desfazer exclusão de ':acao?.antes?'Desfazer alteração de ':'Desfazer desenho de ')+(e?.nome||e?.id||acao.antes?.nome||acao.id);
}

// Um arquivo anterior pode trazer o desenho e a caixa-base, sem passos de
// edição. Nesse caso o desfazer se refere à abertura escolhida no painel.
function baciaSaidaSalvaParaDesfazer(peloBotao=false){
  const painel=document.getElementById('bcGeometriaExtravasor');
  if(S.undo.length||gmUndoProdutoPendente()||boxWorks.activeMode()!=='extravasores'||
     !painel?.getClientRects().length||!peloBotao&&!['select','pan'].includes(S.tool))return false;
  const id=document.getElementById('bcGeoAbrir').value;
  const caixa=document.getElementById('bcWorkBox').value;
  const L=S.layers.find(l=>String(l.id)===caixa);
  const e=rainOpenings(L?.tinSurface).find(v=>v.id===id);
  return e?.pos&&e.dir?{project:S.projectId,L,id,antes:null,assinatura:baciaAssinaturaSaida(e)}:null;
}
function baciaDesfazSaidaSalva(peloBotao=false){
  const acao=baciaSaidaSalvaParaDesfazer(peloBotao);
  if(!acao)return false;
  baciaDesfazExtravasor(acao,false);
  return true;
}

function baciaDesfazExtravasor(acao,registrada=true){
  if(registrada&&S.undo.at(-1)!==acao)return;
  const {L,id,antes}=acao,exclusao=Number.isInteger(acao.removidoEm);
  const lista=rainOpenings(L?.tinSurface).slice(),i=lista.findIndex(e=>e.id===id);
  if(acao.project!==S.projectId||!S.layers.includes(L)||(!exclusao&&i<0)||baciaAssinaturaSaida(lista[i])!==acao.assinatura){
    if(registrada)S.undo.pop();
    toast('O extravasor deste comando foi substituído.');return;
  }
  if(!canEditLayer(L,true))return;
  const nome=lista[i]?.nome||antes?.nome||id,feicoes=L.features;
  if(exclusao){
    if(antes.pos&&antes.dir&&antes.tipo==='ret'&&!window.polygonClipping){
      const D=L.tinSurface,aberturas=D.extravasores,ativa=S.activeId,alvo=document.getElementById('bcWorkBox').value;
      ensurePolyClip().then(()=>{
        if(S.undo.at(-1)!==acao||gmUndoProdutoPendente()||S.projectId!==acao.project||!S.layers.includes(L)||
            L.tinSurface!==D||D.extravasores!==aberturas||S.activeId!==ativa||document.getElementById('bcWorkBox').value!==alvo)return;
        baciaDesfazExtravasor(acao,registrada);
      }).catch(err=>toast(err.message));return;
    }
    lista.splice(Math.min(acao.removidoEm,lista.length),0,baciaClonaDados(antes));
  }else if(antes)lista[i]=baciaClonaDados(antes);
  else lista.splice(i,1);
  try{rainStoreOpenings(L,lista,true);}
  catch(err){toast(err.message);return;}
  if(registrada)S.undo.pop();
  baciaAtualizaSelecaoSaida(L,feicoes);
  drawLayer(L);refreshUI();zApply();
  if(boxWorks.activeMode()==='extravasores'&&String(L.id)===document.getElementById('bcWorkBox').value){
    boxWorks.syncBox(false,antes?id:'');
  }
  if(S._view==='v3d')v3Auto();
  window.GeoMineSessionAutosave?.markDirty('Desfazer extravasor '+nome);
  const outras=rainOpenings(L.tinSurface).some(e=>e.pos&&e.dir);
  toast(exclusao?'Extravasor '+nome+' restaurado.':antes?'Edição de '+nome+' desfeita.':outras?'Desenho de '+nome+' desfeito.':'Desenho de '+nome+' desfeito. Caixa sem extravasor.');
}

function baciaAtualizaSelecaoSaida(L,anteriores){
  const daCamada=s=>s&&String(s.layerId??s.layer?.id)===String(L.id);
  function indice(s){
    const f=anteriores[s.idx],i=L.features.indexOf(f);
    if(i>=0||f?.props?.ORIGEM!=='Extravasor')return i;
    return L.features.findIndex(atual=>atual.props?.ORIGEM==='Extravasor'&&atual.props.EXT_ID===f.props.EXT_ID&&atual.props.TIPO===f.props.TIPO);
  }
  if(daCamada(S.selFeat)){
    const i=indice(S.selFeat);
    if(i<0){S.selFeat=null;clearVertices();}
    else S.selFeat={...S.selFeat,idx:i};
    highlightSel();
  }
  if(S.msel?.items?.some(daCamada)){
    S.msel.items=S.msel.items.flatMap(s=>{
      if(!daCamada(s))return [s];
      const i=indice(s);return i<0?[]:[{...s,idx:i}];
    });
    mselHL();mselCount();
  }
}
function rainStoreOpenings(L,list,atualizarObra=false){
  list=list.map(o=>({...o,...(o.alignment?{alignment:{...o.alignment,report:o.alignment.report&&{...o.alignment.report}}}:{})}));
  const D=L.tinSurface,tem=list.some(e=>e.pos&&e.dir);
  const desenhoAnterior=L.features.some(f=>f.props?.ORIGEM==='Extravasor');
  atualizarObra||=!!D.mdtObraPendente;
  const plano=(tem||D.encaixeExtravasor||desenhoAnterior)?encaixeExtravasor.preparar(L,list,atualizarObra):null;
  D.extravasores=list;
  D.extravasor=list[0]||null;
  if(D.p)D.p.extravasor=D.extravasor;
  if(plano){
    encaixeExtravasor.instalar(L,plano,atualizarObra);
    // A malha usa a caixa-base até terminar. Depois, a caixa sem tomadas
    // volta a aceitar as correções e edições normais de sua superfície.
    if(!tem)encaixeExtravasor.tarefa(L).then(()=>{
      if(D.encaixeExtravasor===plano.estado)delete D.encaixeExtravasor;
    },()=>{});
  }
  if(typeof BACIA!=='undefined'&&BACIA.ultima?.Lv===L){
    BACIA.ultima.extravasorInfo=D.extravasor;
    BACIA.ultima.p.extravasor=D.extravasor;
  }
}
function rainGeometry(e,L,usarOriginal=false){
  if(e.alignment&&L)return boxWorks.outletGeometry(e,L,false,usarOriginal);
  const p=e.pos,dir=e.dir,w=e.tipo==='tubo'?e.diametro:e.largura;
  if(!p||!dir||!Number.isFinite(w)||w<=0||!Number.isFinite(e.cotaSoleira))return [];
  const l=e.comp||6,end=[p[0]+dir[0]*l,p[1]+dir[1]*l],side=[-dir[1]*w/2,dir[0]*w/2];
  const offset=(a,s)=>[a[0]+s*side[0],a[1]+s*side[1]];
  const a=offset(p,1),b=offset(p,-1),c=offset(end,1),d=offset(end,-1);
  const z=e.cotaSoleira,z1=z-l*(e.decl||0)/100;
  e.fim=end;e.cotaSaida=z1;
  const props={ORIGEM:'Extravasor',EXT_ID:e.id,NOME_EXT:e.nome||e.id,TIPO_EXT:e.tipo==='tubo'?'Tubo':e.tipo==='curva'?'Curva de descarga':e.tipo==='orifRet'?'Orifício':'Vertedor',
    Q_M3S:e.Q??null,LARG_M:w,COMP_M:l,DECL_PCT:e.decl||0,AZIMUTE:e.az,COTA_INI:z,COTA_FIM:z1,POS_E:p[0],POS_N:p[1]};
  const make=(tipo,geom,zg)=>({geom:geom.map(v=>v.slice()),multi:false,zg,props:{...props,TIPO:tipo}});
  return [make(e.tipo==='tubo'?'Faixa de implantação do tubo':'Contorno do extravasor',[a,c,d,b,a],[z,z1,z1,z,z]),make('Eixo do extravasor',[p,end],[z,z1]),make('Seção de entrada do extravasor',[a,b],[z,z]),make('Seção de saída do extravasor',[c,d],[z1,z1])];
}
function rainPlacementMode(id){
  const U=baciaAdotaSelecionada();
  if(!U||!U.Lv?.tinSurface){toast('Selecione uma caixa de retenção');return;}
  const list=rainOpenings(U.Lv.tinSurface);
  const pending=id?list.find(o=>o.id===id):null;
  if(id&&!pending){toast('Escolha a abertura a posicionar');return;}
  let E=id&&pending?{...pending}:baciaDimensionaExtravasor(baciaExtravasorParametros(),U.zAresta,U.zFundo);
  if(!E.on||!E.ok){toast(E.erro||'Informe dimensões válidas para a abertura');return;}
  const ring=U.arestaR?.length>=3?U.arestaR:U.daylightR;
  if(!ring||ring.length<3){toast('A caixa precisa de uma borda para posicionar a abertura');return;}
  E.id=pending?.id||rainNextId(list);E.nome=E.nome||E.id;
  let alignment=null;
  if(boxWorks.activeMode()==='extravasores')try{
    alignment=boxWorks.outletStart(U,E,id);
    if(alignment===true)return;
  }catch(error){boxWorks.fail('extravasores',error);return;}
  BACIA_EXT={U,E,ring,alignment};setTool('baciaExt');baciaExtBackstop();
  toast('Toque a borda para posicionar '+E.nome);cmdLog('Posicionar '+E.nome+' na borda de '+U.Lv.name,'info');
}
function rainPlaceClick(latlng){
  const X=BACIA_EXT;if(!X)return;
  const U=X.U,L=U.Lv;
  if(!S.layers.includes(L)){BACIA_EXT=null;setTool('select');return;}
  const xy=fromWGS(L.crs||S.workCRS,latlng.lng,latlng.lat),snap=baciaChegadaOrtogonal(xy[0],xy[1],X.ring,U.ctr);
  const normal=snap.dir, e={...X.E,pos:snap.p.slice()};
  let dir=normal.slice();
  if(Number.isFinite(e.azManual)){const a=e.azManual*Math.PI/180;dir=[Math.sin(a),Math.cos(a)];if(dir[0]*normal[0]+dir[1]*normal[1]<0)dir=dir.map(v=>-v);}
  if(X.alignment){
    try{boxWorks.place(U,e,e.pos,dir,X.alignment);}catch(error){boxWorks.fail('extravasores',error);BACIA_EXT=null;setTool('select');}return;
  }
  e.dir=dir;e.az=(Math.atan2(dir[0],dir[1])*180/Math.PI+360)%360;
  const list=rainOpenings(L.tinSurface).slice(),idx=list.findIndex(v=>v.id===e.id);
  const width=o=>o.tipo==='tubo'?o.diametro:o.largura;
  if(list.some(o=>o.id!==e.id&&o.pos&&Math.abs(o.cotaSoleira-e.cotaSoleira)<0.001&&Math.hypot(o.pos[0]-e.pos[0],o.pos[1]-e.pos[1])<(width(o)+width(e))/2-0.001)){
    toast('As aberturas se sobrepõem. Escolha outra posição na borda.');return;
  }
  if(idx<0)list.push(e);else list[idx]=e;
  try{baciaGravaExtravasor(L,list,e.id);}catch(error){toast(error.message);return;}
  baciaCamposExtravasor(L);
  L.visible=true;drawLayer(L);S.activeId=L.id;BACIA_EXT=null;setTool('select');baciaAtualizaBotaoMDT();refreshUI();
  window.GeoMineSessionAutosave?.markDirty('Posição do extravasor');
  toast(e.nome+' posicionado · '+list.length+' abertura(s) na caixa');
}
function rainPlacementList(U){
  const sel=document.getElementById('bcExtAlvo'),move=document.getElementById('bcExtMover');
  if(!sel||!move)return;
  const list=rainOpenings(U?.Lv?.tinSurface),last=sel.value,signature=JSON.stringify(list.map(o=>[o.id,o.nome,!!o.pos]));
  if(sel.dataset.list!==signature){
    sel.replaceChildren(...list.map(o=>new Option((o.nome||o.id)+(o.pos?' · em planta':' · a posicionar'),o.id)));
    if(list.some(o=>o.id===last))sel.value=last;
    sel.dataset.list=signature;
  }
  move.disabled=!list.length;sel.disabled=!list.length;
}
function rainPositionButton(button,action){
  let down=null,lastPointer=-Infinity;
  button.addEventListener('pointerdown',e=>{if(e.button===0&&e.isPrimary!==false)down={id:e.pointerId,x:e.clientX,y:e.clientY};});
  button.addEventListener('pointercancel',()=>{down=null;});
  button.addEventListener('pointerup',e=>{
    const start=down;down=null;
    if(!start||start.id!==e.pointerId||Math.hypot(start.x-e.clientX,start.y-e.clientY)>8||button.disabled)return;
    lastPointer=performance.now();e.preventDefault();action();
  });
  button.onclick=e=>{if(e.detail>0&&performance.now()-lastPointer<700)return;action();};
}
function rainPlacementHint(tool){
  const body=document.body,previous=document.getElementById('bcExtCancelarPos');
  const box=tool==='bacia'&&BACIA.params?.comandosIndependentes;
  const ramp=tool==='baciaRampa'&&BACIA_RAMPA?.independent;
  const placing=tool==='baciaExt'||!!box||!!ramp;
  body.classList.toggle('br-placing',placing);
  if(!placing){previous?.remove();return;}
  const cancel=previous||document.createElement('button');
  cancel.id='bcExtCancelarPos';cancel.className='tbtn';
  cancel.textContent=box?'Cancelar posição da caixa':ramp?'Cancelar posição da rampa':'Cancelar posição do extravasor';
  const r=map.getContainer().getBoundingClientRect();
  cancel.style.cssText='position:fixed;z-index:3500;top:'+Math.round(r.top+8)+'px;left:'+Math.round(r.left+r.width/2)+'px;transform:translateX(-50%)';
  cancel.onclick=()=>{
    if(box){BACIA.params=null;BACIA.fase=null;BACIA.ctr=null;S.drawLayer?.clearLayers();}
    if(tool==='baciaExt')BACIA_EXT=null;
    setTool('select');
  };
  if(!previous)body.append(cancel);
}

const GeoMineBoxRain=(()=>{
  const engine=createRainRouting(), $=id=>document.getElementById(id), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt=(x,n=2)=>Number.isFinite(x)?x.toLocaleString('pt-BR',{minimumFractionDigits:n,maximumFractionDigits:n}):'—';
  const number=x=>x==null||String(x).trim()===''?null:Number(String(x).trim().replace(',','.'));
  const clean=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const boxes=()=>S.layers.filter(l=>l.tinSurface?.kind==='bacia-rampa-v1');
  const isUPR=()=>/nova tamandua|upr.{0,3}tamandua|189.{0,10}26.{0,18}maring/.test(clean([S.currentProjectName,S.auto?.name,S.projectMeta?.name].join(' ')));
  function projectRain(){
    const h=S.hidro||{},f=h.idf,settings=h.boxRainIDF;
    const match=settings&&f&&['K','a','b','c'].every(k=>settings[k]===f[k]);
    if(isUPR()&&!settings&&!h.boxRainTR)return {idf:{...engine.sgb},tr:100};
    const official=f&&['K','a','b','c'].every(k=>engine.sgb[k]===f[k]);
    const meta={};if(f){for(const k of ['K','a','b','c','source','min','max','trMin','trMax','url'])if(f[k]!=null)meta[k]=f[k];
      if(f.met&&f.durs?.length){meta.source=meta.source||'Ajuste hidrológico do projeto · '+f.met;meta.min=Math.min(...f.durs);meta.max=Math.max(...f.durs);meta.trMin=2;meta.trMax=100;}}
    return {idf:{...(official?engine.sgb:{}),...meta,...(match?settings:{})},tr:number($('rT')?.value)??h.boxRainTR??null};
  }
  function restoreIDF(d){
    const h=S.hidro;
    if(/nova tamandua|upr.{0,3}tamandua|189.{0,10}26.{0,18}maring/.test(clean([d.projectFileName,d.projectMeta?.name].join(' ')))&&!d.hidro?.boxRainIDF){
      h.idf={...engine.sgb,Ts:[2,5,10,25,50,100],rows:[]};h.boxRainIDF={...engine.sgb};h.boxRainTR=100;if($('rT'))$('rT').value=100;
    }
  }
  function basinRows(){
    const rows=[];
    for(const L of S.layers.filter(l=>l.gtype==='polygon'))for(const [idx,f] of L.features.entries()){
      if(!L._runoffZones&&!/bacia|contribui|microbacia|drenagem/i.test(L.name)&&!Object.keys(f.props||{}).some(k=>/^(C_MEDIO|C_POND|COEF_C|TC_MIN|AREA_HA)$/i.test(k)))continue;
      const name=f.props?.NOME||f.props?.NAME||f.props?.EXUTORIO||'Feição '+(idx+1);
      rows.push({key:JSON.stringify([String(L.id),f.props?.FID??null,idx]),L,f,idx,name:L.name+' · '+name});
    }return rows;
  }
  function linked(key){
    if(!key)return null;
    let id,fid,idx;try{[id,fid,idx]=JSON.parse(key);}catch(e){return null;}
    const L=S.layers.find(l=>String(l.id)===id);
    const f=fid!=null?L?.features.find(f=>String(f.props?.FID)===String(fid)):L?.features[idx];
    if(!f)return null;
    const attrs=f.props||{},prop=keys=>{for(const k of keys){const n=number(attrs[Object.keys(attrs).find(a=>a.toUpperCase()===k)]);if(Number.isFinite(n))return n;}return null;};
    const info=window.GeoMineHydraulicStairs?.basinInfo(L,f,L.features.indexOf(f));
    return {area:prop(['AREA_HA','A_HA'])??(Number.isFinite(info?.area)?info.area/10000:null),
      C:info?.coverage<99.95?null:(Number.isFinite(info?.C)?info.C:prop(['C_PONDERADO','C_MED','C'])),
      tc:Number.isFinite(info?.tc)?info.tc:prop(['TC','TCONC_MIN'])};
  }
  function area(ring){
    if(!ring?.length)return null;const a=ring[0];let twice=0;
    for(let i=1;i+1<ring.length;i++)twice+=(ring[i][0]-a[0])*(ring[i+1][1]-a[1])-(ring[i+1][0]-a[0])*(ring[i][1]-a[1]);
    return Math.abs(twice)/2;
  }
  function surfaceGeometry(D){
    const p=D.p||{},mouth=area(D.arestaR),depth=D.zAresta-D.zFundo;
    const attrs={bottom:D.zFundo,rim:D.zAresta,direct:mouth};
    const stored=D.curvaCotaVolume||D.stageStorage;
    if(Array.isArray(stored))return {...attrs,curve:stored.map(r=>Array.isArray(r)?r:[r.cota,r.volume]),method:'Curva cota–volume gravada na caixa'};
    const inset=2*depth/Math.tan(p.angInt*Math.PI/180);
    if(!D.rampa&&!p.bermOn&&Math.abs(mouth-p.C*p.L)<0.01&&Math.abs(area(D.fundoR)-(p.C-inset)*(p.L-inset))<0.03)
      return {...attrs,length:p.C,width:p.L,angle:p.angInt,method:'Geometria interna retangular de taludes planos'};
    if(!(mouth>0&&depth>0&&D.ctr&&D.limites?.length))return {...attrs,method:'Informe a geometria interna ou uma tabela cota–volume'};
    const ring=D.arestaR,xx=ring.map(p=>p[0]),yy=ring.map(p=>p[1]),x0=Math.min(...xx),y0=Math.min(...yy),dx=Math.max(...xx)-x0,dy=Math.max(...yy)-y0;
    const cell=Math.sqrt(dx*dy/12000),nx=Math.min(600,Math.max(4,Math.ceil(dx/cell))),ny=Math.min(600,Math.max(4,Math.ceil(dy/cell))),zz=[];
    for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
      const x=x0+(i+.5)*dx/nx,y=y0+(j+.5)*dy/ny;
      if(baciaDentro(x,y,ring)){const z=tinSurfaceZ(D,x,y);if(!Number.isFinite(z))return {...attrs,method:'Superfície incompleta · informe uma curva de armazenamento'};zz.push(Math.max(D.zFundo,z));}
    }
    if(!zz.length)return attrs;
    zz.sort((a,b)=>a-b);let k=0,sum=0;const curve=[];
    for(let i=0;i<=100;i++){const level=i===100?D.zAresta:D.zFundo+i*depth/100;
      while(k<zz.length&&zz[k]<level)sum+=zz[k++];curve.push([level,Math.max(0,(level*k-sum)*mouth/zz.length)]);}
    return {...attrs,curve,method:'Integração da superfície interna da caixa com rampa e bermas · '+nx+' × '+ny+' células e 101 cotas'};
  }
  function hydOutlet(e){
    return {id:e.id,name:e.nome||e.id,type:({ret:'weir',tubo:'pipe',orifRet:'slot',curva:'rating'})[e.tipo]||'',crest:e.cotaSoleira,
      width:e.tipo==='tubo'?e.diametro:e.largura,height:e.altura,cd:e.C,down:e.jusante||'',tail:e.cotaJusante??null,rating:e.curvaVazao||null};
  }
  function loadBox(L){
    if(!L)return {...engine.nw(),method:'Geometria retangular · cotas relativas ao fundo',ref:true};
    const D=L.tinSurface,saved=D.chuvaCritica||{},geom=surfaceGeometry(D),b=linked(saved.basin);
    return {goal:0,...geom,...saved,...(b?Object.fromEntries(Object.entries(b).filter(([,v])=>v!=null)):{}),
      ...projectRain(),name:L.name,outlets:rainOpenings(D).map(hydOutlet),linkLost:!!saved.basin&&!b};
  }
  const num=(label,key,val,attrs='')=>'<label>'+label+'<input data-f="'+key+'" type="number" step="any" '+attrs+' value="'+(Number.isFinite(val)?val:'')+'"></label>';
  const txt=(label,key,val)=>'<label>'+label+'<input data-f="'+key+'" value="'+esc(val)+'"></label>';
  const opt=(value,label,sel)=>'<option value="'+esc(value)+'"'+(String(value)===String(sel)?' selected':'')+'>'+esc(label)+'</option>';
  const sel=(label,key,items,value)=>'<label>'+label+'<select data-f="'+key+'">'+items.map(([k,v])=>opt(k,v,value)).join('')+'</select></label>';
  const pairs=c=>(c||[]).map(([x,y])=>x+'; '+y).join('\n');
  const readPairs=t=>String(t).trim().split(/\n/).filter(s=>s.trim()).map(row=>row.trim().split(/[;\t ]+/).map(number));
  const tableInput=(title,key,curve)=>'<label>'+title+'<textarea data-f="'+key+'" rows="4" placeholder="0,00; 0,00">'+esc(pairs(curve))+'</textarea></label>';
  const section=(title,html,opened=false)=>'<details '+(opened?'open':'')+'><summary>'+title+'</summary><div class="br-fields">'+html+'</div></details>';
  const fields=(p,o)=>num('Cota da soleira (m)','crest',o.crest)+sel('Tipo','type',[['weir','Soleira retangular'],['pipe','Orifício circular'],['slot','Orifício retangular'],['rating','Curva cota–vazão']],o.type)+
    (o.type==='rating'?num('Largura física para a planta (m)','width',o.width)+tableInput('Curva cota (m); descarga (m³/s)','rating',o.rating):num(o.type==='pipe'?'Diâmetro (m)':'Largura útil (m)','width',o.width)+(o.type==='slot'?num('Altura do orifício (m)','height',o.height):'')+num(o.type==='weir'?'C do vertedor (m½/s)':'Cd (adimensional)','cd',o.cd))+
    sel('Condição de jusante','down',[['','Escolher'],['free','Descarga livre'],['fixed','Nível de jusante fixo']],o.down)+(o.down==='fixed'?num('Cota de jusante (m)','tail',o.tail):'');
  function openingCards(p){return p.outlets.map((o,i)=>'<fieldset data-out="'+i+'"><legend>'+esc(o.name||o.id)+'</legend><div class="br-fields">'+txt('Nome','name',o.name)+fields(p,o)+'</div><button type="button" data-remove="'+i+'">Remover esta abertura</button></fieldset>').join('');}
  const idfBox=f=>txt('Publicação / estação','source',f.source)+num('K','K',f.K)+num('a','a',f.a)+num('b (min)','b',f.b)+num('c','c',f.c)+num('Duração mínima (min)','min',f.min)+num('Duração máxima (min)','max',f.max)+num('TR mínimo (anos)','trMin',f.trMin)+num('TR máximo (anos)','trMax',f.trMax);
  let modal,L,p,result,controller,job=0,timer;
  function stop(){job++;clearTimeout(timer);controller?.abort();controller=null;}
  function close(){stop();modal?.remove();modal=null;result=null;}
  function open(id){
    close();const layers=boxes();L=layers.find(l=>String(l.id)===String(id??S.activeId))||layers[0]||null;
    modal=document.createElement('div');modal.className='modal-bg on br-modal';modal.id='boxRainDialog';modal.setAttribute('role','dialog');modal.setAttribute('aria-label','Chuva crítica da caixa');document.body.append(modal);
    p=loadBox(L);draw();
  }
  function draw(){
    stop();result=null;
    const opts=boxes().map(l=>opt(l.id,l.name,L?.id)).join('')+opt('__test','Conferência NW · exemplo independente',L?'':'__test');
    const available=basinRows(),source=linked(p.basin),form=
      section('Área e chuva de projeto',sel('Área contribuinte vinculada','basin',[['','Parâmetros informados'],...available.map(b=>[b.key,b.name]),...(p.linkLost?[[p.basin,'Vínculo indisponível neste projeto']]:[])],p.basin||'')+
        num('Área do pátio (ha)','area',p.area,source?.area!=null?'readonly':'')+num('C ponderado','C',p.C,source?.C!=null?'readonly':'')+num('tc (min)','tc',p.tc,source?.tc!=null?'readonly':'')+
        sel('A área informada','includes',[['no','Exclui a boca da caixa'],['yes','Inclui a boca da caixa']],p.includes||'no')+num('Área de chuva direta (m²)','direct',p.direct)+num('TR do projeto (anos)','tr',p.tr),true)+
      section('Equação IDF e validade','<div class="br-wide"><button id="brSGB">Usar Itapeva · SGB 2025</button></div><div data-idf class="br-fields br-wide">'+idfBox(p.idf)+'</div>')+
      section('Armazenamento e cotas','<p class="br-wide">'+esc(p.method||'')+'</p>'+num('Cota do fundo (m)','bottom',p.bottom)+num('Cota da borda (m)','rim',p.rim)+num('Nível inicial (m)','start',p.start)+sel('Forma de armazenamento','geom',[['rect','Boca retangular e taludes'],['curve','Curva cota–volume']],p.curve?'curve':'rect')+
        (p.curve?tableInput('Cota (m); volume (m³)','curve',p.curve):num('Comprimento da boca (m)','length',p.length)+num('Largura da boca (m)','width',p.width)+num('Talude com a horizontal (°)','angle',p.angle)))+
      section('Extravasores · '+p.outlets.length,'<div class="br-wide" id="brOpenings">'+openingCards(p)+'</div><button id="brAdd">Adicionar abertura</button>',true)+
      section('Quantidade e tamanho',num('Borda livre exigida (m, zero para conter até a borda)','goal',p.goal)+num('Capacidade da escada (m³/s, opcional)','limit',p.limit),true);
    modal.innerHTML='<div class="modal br-panel"><div class="modal-h"><b>Chuva crítica da caixa</b><button id="brClose" class="tbtn">Fechar</button></div><div class="modal-b br-scroll"><label>Caixa<select id="brBox">'+opts+'</select></label><div id="brForm">'+form+'</div><div class="br-actions">'+
      (L?'<button class="tbtn" id="brSave">Aplicar à caixa e ao projeto</button>':'')+'<button class="tbtn" id="brCalc">Recalcular</button></div><div id="brResults" aria-live="polite"></div></div></div>';
    if(L&&isUPR()&&/(^|[^a-z])(nw|noroeste)(?=$|[^a-z])/.test(clean(L.name))){
      const use=document.createElement('button');use.className='tbtn';use.textContent='Carregar premissas NW · 2 × 1,30 m';$('brBox').parentElement.after(use);
      use.onclick=()=>{
        const nw=engine.nw(),old=p.outlets;
        p={...p,basin:'',linkLost:false,includes:'no',area:nw.area,C:nw.C,tc:nw.tc,tr:100,idf:{...engine.sgb},goal:nw.goal,
          start:p.rim-.5,outlets:nw.outlets.map((o,i)=>({...o,id:old[i]?.id||o.id,name:old[i]?.name||o.name,crest:p.rim-.5}))};
        draw();
      };
    }
    $('brClose').onclick=close;
    $('brBox').onchange=e=>{L=boxes().find(b=>String(b.id)===e.target.value)||null;p=loadBox(L);draw();};
    $('brForm').oninput=ev=>{
      const el=ev.target.closest('[data-f]');if(!el)return;
      const key=el.dataset.f,o=el.closest('[data-out]'),target=o?p.outlets[+o.dataset.out]:el.closest('[data-idf]')?p.idf:p;
      const v=el.type==='number'?number(el.value):el.tagName==='TEXTAREA'?readPairs(el.value):el.value;
      if(key==='geom'){p.curve=v==='curve'?[]:null;p.method='Geometria informada';draw();return;}
      target[key]=v;
      if(key==='basin'){p.linkLost=false;const b=linked(v);if(b)Object.assign(p,b);draw();return;}
      if(key==='type'||key==='down'){draw();return;}
      queue();
    };
    $('brSGB').onclick=()=>{p.idf={...engine.sgb};p.tr=100;draw();};
    $('brAdd').onclick=()=>{const id=rainNextId(p.outlets);p.outlets.push({id,name:id,type:'weir',down:'',crest:null,width:null,cd:null});draw();};
    for(const b of modal.querySelectorAll('[data-remove]'))b.onclick=()=>{p.outlets.splice(+b.dataset.remove,1);draw();};
    $('brCalc').onclick=()=>queue(0);
    if(L)$('brSave').onclick=save;
    queue(0);
  }
  function effective(p){
    const data={...p};if(p.includes==='yes'&&Number.isFinite(p.area)&&Number.isFinite(p.direct))data.area=p.area-p.direct/10000;return data;
  }
  function issues(raw){return [...(raw.linkLost?['Vincule novamente a área contribuinte ou selecione parâmetros informados']:[]),...engine.problems(effective(raw))];}
  function compute(data,signal){
    return new Promise((resolve,reject)=>{
      let w,url,ended=false;
      const finish=(fn,value)=>{if(ended)return;ended=true;w?.terminate();if(url)URL.revokeObjectURL(url);signal?.removeEventListener('abort',abort);fn(value);};
      const abort=()=>finish(reject,new DOMException('Cálculo cancelado','AbortError'));
      const local=()=>{w?.terminate();setTimeout(()=>{if(ended)return;try{finish(resolve,engine.calculate(data));}catch(err){finish(reject,err);}},0);};
      if(signal?.aborted){abort();return;}
      signal?.addEventListener('abort',abort,{once:true});
      try{
        const src='const engine=('+createRainRouting.toString()+')();self.onmessage=e=>{try{self.postMessage(engine.calculate(e.data));}catch(err){self.postMessage({error:String(err.message||err)});}};';
        url=URL.createObjectURL(new Blob([src],{type:'application/javascript'}));w=new Worker(url);
        w.onmessage=e=>e.data.error?finish(reject,Error(e.data.error)):finish(resolve,e.data);
        w.onerror=e=>{e.preventDefault();local();};w.postMessage(data);
      }catch(err){local();}
    });
  }
  function queue(ms=250){
    stop();result=null;const target=$('brResults'),errors=issues(p);
    if(errors.length){target.innerHTML='<b>Dados necessários</b><ul>'+errors.map(e=>'<li>'+esc(e)+'</li>').join('')+'</ul>';return;}
    target.textContent='Calculando durações e contingências…';
    const seq=job;controller=new AbortController();
    timer=setTimeout(()=>compute(effective(p),controller.signal).then(r=>{if(job===seq){result=r;show();}}).catch(err=>{if(job===seq)target.textContent='Falha no cálculo. '+err.message;}),ms);
  }
  function save(){
    if(!L||!S.layers.includes(L)){toast('Selecione uma caixa ativa');return;}
    const errors=issues(p);if(errors.length){$('brResults').scrollIntoView({block:'nearest'});toast('Confira os dados necessários');return;}
    const D=L.tinSurface,old=rainOpenings(D);
    const list=p.outlets.map(o=>{
      const e={...old.find(v=>v.id===o.id),id:o.id,nome:o.name||o.id,on:true,ok:true,tipo:({weir:'ret',pipe:'tubo',slot:'orifRet',rating:'curva'})[o.type],C:o.cd,altura:o.height,cotaSoleira:o.crest,jusante:o.down,cotaJusante:o.tail,curvaVazao:o.rating};
      if(o.type==='pipe')e.diametro=o.width;else if(o.width!=null)e.largura=o.width;
      e.descricao=o.type==='pipe'?'Tubo Ø '+fmt(o.width)+' m':o.type==='weir'?'Soleira de '+fmt(o.width)+' m':o.type==='slot'?'Orifício de '+fmt(o.width)+' × '+fmt(o.height)+' m':'Curva cota–vazão';return e;
    });
    try{rainStoreOpenings(L,list);}catch(error){toast(error.message);return;}baciaCamposExtravasor(L);
    const g=surfaceGeometry(D),saved={};
    const source=linked(p.basin);
    for(const key of ['basin','area','C','tc','includes','start','goal','limit'])if(source?.[key]==null)saved[key]=p[key]??null;
    for(const key of ['rim','bottom','direct','length','width','angle','curve'])if(JSON.stringify(p[key]??null)!==JSON.stringify(g[key]??null))saved[key]=p[key]??null;
    if('curve' in saved||'angle' in saved||'length' in saved||'width' in saved)saved.method='Geometria informada na caixa';
    D.chuvaCritica=saved;const h=S.hidro;
    const idfChanged=!h.idf||['K','a','b','c'].some(k=>h.idf[k]!==p.idf[k]);
    if(idfChanged)h.idf={...p.idf,Ts:[p.tr],rows:[],r2:null};
    h.boxRainIDF={...p.idf};h.boxRainTR=p.tr;if($('rT'))$('rT').value=p.tr;
    drawLayer(L);refreshUI();baciaAtualizaBotaoMDT();window.GeoMineSessionAutosave?.markDirty('Memorial e extravasores da caixa');
    toast('Dados aplicados a '+L.name);queue(0);
  }
  function idfLine(p){
    const f=p.idf,coef=x=>Number.isFinite(x)?x.toLocaleString('pt-BR',{maximumSignificantDigits:15}):'—';
    return 'i = '+coef(f.K)+' × TR^'+coef(f.a)+' / (D + '+coef(f.b)+')^'+coef(f.c)+' · i em mm/h, D em min, TR em anos';
  }
  function designLines(r){
    if(!r)return [];
    if(r.note)return [r.note];
    const lines=['Borda livre exigida de '+fmt(r.goal,3)+' m em operação normal e com uma abertura fechada.'];
    if(Number.isFinite(r.width))lines.push('Largura útil total necessária após um fechamento de '+fmt(r.width,3)+' m.');
    for(const a of r.alternatives){
      lines.push((a.description||a.n+' extravasores de '+fmt(a.w)+' m cada'+(a.h?' com '+fmt(a.h)+' m de altura':''))+' · borda livre mínima '+fmt(a.free,3)+' m · pico normal na escada '+fmt(a.q,3)+' m³/s'+(a.ok?'':' · borda insuficiente')+(a.stairs==null?'':a.stairs?' · capacidade da escada atendida':' · excede a capacidade da escada')+'.');
    }return [...new Set(lines)];
  }
  function chart(canvas,s){
    const ev=s.out,path=ev.path,ctx=canvas.getContext('2d'),W=canvas.width,H=canvas.height,scale=W/900;
    ctx.save();ctx.scale(scale,scale);const w=900,h=H/scale,left=65,right=w-30,top=58,base=h-57,domain=path.at(-1).t||1,peak=Math.max(ev.inPeak,ev.qmax,ev.spillMax,0.001)*1.12;
    const x=t=>left+(right-left)*t/domain,y=q=>base-(base-top)*q/peak;
    ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);
    ctx.font='15px Signika, sans-serif';ctx.fillStyle='#e3f1fb';ctx.fillRect(left,top,x(ev.d)-left,base-top);
    ctx.strokeStyle='#b2c3cf';ctx.fillStyle='#263f4e';ctx.textAlign='right';
    for(let i=0;i<=4;i++){const v=peak*i/4;ctx.beginPath();ctx.moveTo(left,y(v));ctx.lineTo(right,y(v));ctx.stroke();ctx.fillText(fmt(v,2),left-7,y(v)+4);}
    ctx.textAlign='center';for(let i=0;i<=6;i++){const t=i*domain/6;ctx.fillText(fmt(t,1),x(t),base+20);}
    ctx.textAlign='left';ctx.fillText('Vazão (m³/s)',left,42);
    const stroke=(key,color)=>{ctx.strokeStyle=color;ctx.lineWidth=2.6;ctx.beginPath();path.forEach((p,i)=>i?ctx.lineTo(x(p.t),y(p[key])):ctx.moveTo(x(p.t),y(p[key])));ctx.stroke();};
    stroke('qi','#36789c');stroke('q','#a8560b');if(ev.spill>1e-7)stroke('spill','#b6384a');
    function mark(t,color,level,label,dy){ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=1.4;ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(x(t),top);ctx.lineTo(x(t),base);ctx.stroke();ctx.setLineDash([]);ctx.textAlign=t/domain>0.7?'right':'left';ctx.fillText(label,Math.min(right,Math.max(left,x(t)))+(t/domain>0.7?-4:4),dy);if(level!=null){ctx.beginPath();ctx.arc(x(t),y(level),4,0,2*Math.PI);ctx.fill();}}
    mark(ev.d,'#356984',null,'Fim da chuva · '+fmt(ev.d)+' min',top-8);
    if(ev.qmax>0)mark(ev.tpeak,'#863e0a',ev.qmax,'Pico na escada · '+fmt(ev.tpeak)+' min',x(ev.tpeak)<left+220?top+20:base+43);
    ctx.textAlign='left';ctx.fillStyle='#31546a';ctx.fillText('Tempo desde o início (min)',left,base+43);
    ctx.fillStyle='#36789c';ctx.fillText('Entrada total',left,18);ctx.fillStyle='#a8560b';ctx.fillText('Saída para a escada',left+120,18);
    if(ev.spill>1e-7){ctx.fillStyle='#b6384a';ctx.fillText('Pela borda',left+285,18);}ctx.restore();
  }
  function table(rows){return '<div class="br-table"><table><tbody>'+rows.map(([l,v])=>'<tr><th>'+esc(l)+'</th><td>'+esc(v)+'</td></tr>').join('')+'</tbody></table></div>';}
  function items(s,p){
    const e=s.out;
    return [
      ['Chuva crítica para a escada',e.qmax>0?fmt(e.d)+' min · '+fmt(e.I,1)+' mm/h':'Descarga nula em todas as durações · gráfico de '+fmt(e.d)+' min a '+fmt(e.I,1)+' mm/h'],
      ['Pico conduzido à escada',fmt(e.qmax,3)+' m³/s'+(e.qmax>0?' aos '+fmt(e.tpeak)+' min':'')],
      ['Descarga no pico por abertura',p.outlets.map(o=>(o.name||o.id)+' '+fmt(o.id===s.closed?0:engine.rate(o,e.zmax),3)+' m³/s').join(' · ')],
      ['Nível máximo nesta chuva',fmt(e.zmax,3)+' m · borda livre '+fmt(e.free,3)+' m'],
      ['Lâmina máxima sobre cada soleira',p.outlets.map(o=>o.name+' '+fmt(Math.max(0,s.level.zmax-o.crest),3)+' m').join(' · ')],
      ['Maior nível entre todas as chuvas',fmt(s.level.zmax,3)+' m · chuva de '+fmt(s.level.d)+' min · borda livre '+fmt(s.level.free,3)+' m'+(s.overflow.spill>1e-6?' · todas as chuvas que atingem a borda empatam em nível':'')],
      ['Maior pico de entrada',fmt(s.input.inPeak,3)+' m³/s · chuva de '+fmt(s.input.d)+' min'],
      ['Transbordamento',s.overflow.spill>1e-6?'Sim · maior volume '+fmt(s.overflow.spill,2)+' m³ com chuva de '+fmt(s.overflow.d)+' min · pico pela borda nesse evento '+fmt(s.overflow.spillMax,3)+' m³/s':'Nenhum nas durações testadas'],
      ...(s.overflow.spill>1e-6?[['Pela borda na chuva crítica da escada',fmt(e.spill,2)+' m³ · pico '+fmt(e.spillMax,3)+' m³/s']]:[]),
      ['Verificação numérica','Δt '+fmt(s.step*2,2)+' → '+fmt(s.step,2)+' s · variação de pico '+fmt(s.dq,5)+' m³/s · borda livre '+fmt(s.df,5)+' m'+(s.stable?'':' · refinar o cálculo')],
      ...(p.goal!=null?[['Borda livre de projeto',fmt(p.goal,3)+' m · '+(s.level.free+1e-7>=p.goal&&s.overflow.spill<=1e-6?'atendida':'insuficiente')]]:[]),
      ...(p.limit!=null?[['Capacidade da escada',fmt(p.limit,3)+' m³/s · '+(e.qmax<=p.limit?'atendida':'excedida')]]:[])];
  }
  function outletLine(o){return o.name+' · '+(o.type==='pipe'?'orifício Ø '+fmt(o.width)+' m':o.type==='rating'?'curva cota–vazão':o.type==='slot'?'orifício '+fmt(o.width)+' × '+fmt(o.height)+' m':'soleira '+fmt(o.width)+' m')+' · cota '+fmt(o.crest,3)+' m'+(o.type==='rating'?'':' · C '+fmt(o.cd,2)+(o.type==='weir'?' m½/s':''))+' · '+(o.down==='free'?'descarga livre':'jusante '+fmt(o.tail,3)+' m');}
  function methodLines(p){
    return [p.idf.source,idfLine(p),'Validade informada '+fmt(p.idf.min,1)+'–'+fmt(p.idf.max,1)+' min e TR '+fmt(p.idf.trMin,0)+'–'+fmt(p.idf.trMax,0)+' anos. TR adotado '+fmt(p.tr,1)+' anos.',
      'Varredura de '+fmt(Math.max(10,p.idf.min),2)+' a '+fmt(Math.min(1440,p.idf.max),2)+' min com refinamento local. '+(p.tc<Math.max(10,p.idf.min)||p.tc>Math.min(1440,p.idf.max)?'tc fora da faixa testável.':'Inclui a chuva de duração igual a tc.'),
      'Pátio '+fmt(p.area,4)+' ha · C '+fmt(p.C,4)+' · tc '+fmt(p.tc,2)+' min · chuva direta '+fmt(p.direct,2)+' m².',
      'Chegada uniforme das parcelas do pátio entre 0 e tc. Chuva direta integral sobre a área da caixa apenas durante a precipitação.',
      (p.method||'Armazenamento pela geometria informada')+(p.curve?' · '+p.curve.length+' pares cota–volume':' · boca '+fmt(p.length)+' × '+fmt(p.width)+' m · talude '+fmt(p.angle)+'°')+' · fundo '+fmt(p.bottom,3)+' m · nível inicial '+fmt(p.start,3)+' m · borda '+fmt(p.rim,3)+' m.',
      'Balanço por Puls modificado até D + tc, quando cessa toda a entrada. Na borda, o excedente sai pela crista com nível limitado à cota da borda. A lâmina externa depende da geometria do caminho de transbordamento.',
      'A soleira livre segue Q = C b H¹·⁵. O afogamento usa a redução de Villemonte. Nos orifícios, integra-se a carga diferencial na área molhada. Uma curva fornecida é interpolada por trechos.',
      p.limit!=null?'Capacidade admissível informada da escada '+fmt(p.limit,3)+' m³/s.':'Capacidade admissível da escada pendente de informação. O pico calculado é a vazão que chega à escada.'];
  }
  function show(){
    const target=$('brResults'),r=result,e=effective(p);
    target.innerHTML='<h3>Resultados · '+esc(p.name)+'</h3>'+r.scenarios.map((s,i)=>'<section><h4>'+esc(s.label)+'</h4>'+table(items(s,e))+'<canvas data-chart="'+i+'" width="1080" height="390" aria-label="Hidrograma · '+esc(s.label)+'"></canvas></section>').join('')+
      '<h4>Quantidade e tamanho dos extravasores</h4>'+designLines(r.sizing).map(v=>'<p>'+esc(v)+'</p>').join('')+'<details><summary>Método, IDF e aberturas</summary>'+[...methodLines(e),...e.outlets.map(outletLine)].map(v=>'<p>'+esc(v)+'</p>').join('')+(e.idf.url===engine.sgb.url?'<a href="'+engine.sgb.url+'" target="_blank" rel="noopener">Publicação do SGB</a>':'')+'</details><button class="tbtn" id="brPDF">Baixar memorial hidráulico (PDF)</button>';
    target.querySelectorAll('canvas').forEach(cv=>chart(cv,r.scenarios[+cv.dataset.chart]));
    $('brPDF').onclick=()=>exportPDF(p,r);
  }
  function pages(raw,r){
    const p=effective(raw),out=[],W=1240,H=1754;let c,y;
    function page(title){
      const cv=document.createElement('canvas');cv.width=W;cv.height=H;out.push(cv);c=cv.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,W,H);c.fillStyle='#1e4a64';c.fillRect(0,0,W,128);
      c.fillStyle='#fff';c.font='bold 35px Signika, sans-serif';c.fillText('Memorial hidráulico da caixa',58,55);c.font='23px Signika, sans-serif';c.fillText(p.name+' · '+title,58,99,W-116);y=168;
    }
    function para(t,bold=false){
      c.font=(bold?'bold ':'')+'22px Signika, sans-serif';const lines=[];let line='';for(const word of String(t).split(/\s+/)){const both=line?line+' '+word:word;if(line&&c.measureText(both).width>W-124){lines.push(line);line=word;}else line=both;}lines.push(line);
      if(y+lines.length*32>H-95)page('Continuação');c.font=(bold?'bold ':'')+'22px Signika, sans-serif';c.fillStyle=bold?'#154d68':'#203743';for(const l of lines){c.fillText(l,60,y);y+=32;}y+=9;
    }
    page('Dados e dimensionamento');
    if(r.missing?.length){para('Dados necessários para calcular a chuva crítica',true);r.missing.forEach(v=>para(v));return out;}
    methodLines(p).forEach(v=>para(v));
    if(p.idf.url===engine.sgb.url)para(p.idf.url);
    para('Aberturas conduzidas à escada',true);p.outlets.forEach(o=>para(outletLine(o)));
    para('Quantidade e tamanho',true);designLines(r.sizing).forEach(v=>para(v));
    for(const s of r.scenarios){
      page(s.label);for(const [a,b] of items(s,p)){para(a,true);para(b);}
      const cv=document.createElement('canvas');cv.width=1100;cv.height=394;chart(cv,s);
      if(y+420>H-90)page(s.label+' · hidrograma');
      c.drawImage(cv,65,y,1100,394);y+=409;para('A faixa azul indica o período de chuva. O pico é medido a partir do início do evento.');
    }
    return out;
  }
  function exportPDF(p,r){const cv=pages(p,r);const list=cv.map(c=>({jpeg:b64ToBytes(c.toDataURL('image/jpeg',.94).split(',')[1]),PW:210,PH:297,pxW:c.width,pxH:c.height}));download(buildPDFmulti(list),'Memorial_chuva_critica_'+p.name.replace(/[^\p{L}\d_-]+/gu,'_')+'.pdf');}
  async function appendix(L){const raw=loadBox(L),missing=issues(raw);if(missing.length)return pages(raw,{missing});
    return pages(raw,await compute(effective(raw)));
  }
  return {open,close,appendix,loadBox,restoreIDF,engine,chart,pages};
})();
window.GeoMineBoxRain=GeoMineBoxRain;

function baciaExtravasorParametros(){
  const num=id=>parseFloat(String((document.getElementById(id)||{}).value).replace(',','.'));
  const azTxt=String((document.getElementById('bcExtAz')||{}).value||'').trim();
  return {
    on:!!(document.getElementById('bcExtOn')||{}).checked,
    tipo:(document.getElementById('bcExtTipo')||{}).value||'ret',
    altura:num('bcExtAltura'),larguraAdotada:num('bcExtAdotado'),soleiraAdotada:num('bcExtCota'),jusante:document.getElementById('bcExtJusante')?.value||'',cotaJusante:num('bcExtTail'),
    Q:Math.max(0,num('bcExtQ')||0),H:Math.max(0,num('bcExtH')||0),
    C:num('bcExtCd'),bordaLivre:Math.max(0,num('bcExtBL')||0),
    comp:Math.max(.5,num('bcExtComp')||6),decl:Math.max(0,num('bcExtI')||0),
    az:azTxt===''?null:((num('bcExtAz')%360)+360)%360
  };
}
function baciaDimensionaExtravasor(E,zTopo,zFundo){
  E=Object.assign({},E||baciaExtravasorParametros());
  if(!E.on)return Object.assign(E,{ok:false,descricao:'Não previsto'});
  if(E.tipo==='orifRet'&&!(E.altura>0))return Object.assign(E,{ok:false,erro:'Informe a altura livre do orifício.'});
  if(E.tipo!=='ret'&&E.C>1)return Object.assign(E,{ok:false,erro:'O Cd do orifício deve estar entre 0 e 1.'});
  if(Number.isFinite(E.larguraAdotada)&&E.larguraAdotada>0&&!(E.Q>0)&&E.H>0&&E.C>0){
    const o={type:E.tipo==='tubo'?'pipe':E.tipo==='orifRet'?'slot':'weir',crest:0,width:E.larguraAdotada,height:E.altura,cd:E.C,down:'free'};
    E.Q=GeoMineBoxRain.engine.rate(o,E.H);
  }
  if(!(E.Q>0&&E.H>0&&E.C>0))
    return Object.assign(E,{ok:false,erro:'Informe vazão, carga hidráulica e coeficiente positivos.'});
  if(E.tipo==='tubo'){
    const A=E.Q/(E.C*Math.sqrt(2*9.80665*E.H));
    E.area=A;E.diametro=Math.sqrt(4*A/Math.PI);
    E.descricao=`Tubo circular Ø ${(E.diametro*1000).toFixed(0)} mm`;
    E.formula='Q = Cd·A·√(2gH)';
    E.cotaSoleira=Number.isFinite(zFundo)?zFundo:null;
  }else{
    if(E.tipo==='orifRet'){
      E.largura=E.Q/GeoMineBoxRain.engine.rate({type:'slot',width:1,height:E.altura,crest:0,cd:E.C,down:'free'},E.H);
      E.formula='Q = (2/3) Cd b √(2g) [H^1,5 − max(H−a,0)^1,5]';E.cotaSoleira=Number.isFinite(zFundo)?zFundo:null;
      E.descricao='Orifício retangular '+E.largura.toFixed(3)+' × '+E.altura.toFixed(3)+' m';
    }else{
    E.largura=E.Q/(E.C*Math.pow(E.H,1.5));
    E.descricao=`Vertedor retangular com largura útil ${E.largura.toFixed(2)} m`;
    E.formula='Q = C·L·H^1,5';
    E.cotaSoleira=Number.isFinite(zTopo)?zTopo-E.bordaLivre-E.H:null;
    }
  }
  if(Number.isFinite(E.larguraAdotada)){
    if(E.larguraAdotada<=0)return Object.assign(E,{ok:false,erro:'Informe uma dimensão adotada positiva.'});
    if(E.tipo==='tubo'){E.diametro=E.larguraAdotada;E.area=Math.PI*E.diametro**2/4;E.descricao='Tubo circular Ø '+E.diametro.toFixed(3)+' m';}
    else{E.largura=E.larguraAdotada;E.descricao=(E.tipo==='orifRet'?'Orifício retangular':'Vertedor')+' com largura adotada de '+E.largura.toFixed(3)+' m';}
  }
  if(Number.isFinite(E.soleiraAdotada))E.cotaSoleira=E.soleiraAdotada;
  E.azManual=E.az;
  E.ok=true;return E;
}
function baciaExtravasorAtualiza(){
  const E=baciaDimensionaExtravasor(baciaExtravasorParametros());
  const out=document.getElementById('bcExtOut');if(!out)return E;
  if(!E.on){out.innerHTML='Saída hidráulica não prevista.';return E;}
  if(!E.ok){out.innerHTML=`<span style="color:var(--sel)">${esc(E.erro||'Dados inválidos')}</span>`;return E;}
  out.innerHTML=`<b>${esc(E.descricao)}</b><br>Q = ${E.Q.toFixed(3)} m³/s · H = ${E.H.toFixed(2)} m · `+
    `${E.tipo==='tubo'?'Cd':'C'} = ${E.C.toFixed(2)} · borda livre ${E.bordaLivre.toFixed(2)} m<br>`+
    (boxWorks.activeMode()==='extravasores'&&document.getElementById('bcOutFinish').value==='mdt'?'Até o encontro com o MDT':'Comprimento '+E.comp.toFixed(2)+' m')+' · caimento '+E.decl.toFixed(2)+'% · '+
    (boxWorks.activeMode()==='extravasores'&&document.getElementById('bcOutMethod').value==='guide'?'orientação pela linha-guia':E.az==null?'orientação perpendicular à borda':`azimute ${E.az.toFixed(1)}°`);
  return E;
}
function baciaArma(){
  try{ cmdLog('Gerar bacia: iniciando…','info'); }catch(e){}
  const g=baciaGrade();
  if(!g){ toast('Carregue um MDT/MDE antes — a bacia precisa da topografia'); 
    try{ cmdLog('Gerar bacia ABORTADO: nenhum MDT encontrado (baciaGrade retornou vazio)','avisa'); }catch(e){}
    const out=document.getElementById('bcOut'); if(out) out.innerHTML='<span style="color:var(--amber)">Sem MDT: carregue uma superfície de elevação (GeoTIFF) ou gere a topografia no Hidro antes de criar a bacia.</span>';
    return; }
  const num=id=>parseFloat(String((document.getElementById(id)||{}).value).replace(',','.'));
  const modo=(document.getElementById('bcModo')||{}).value||'ret';
  const p={
    modo, P:num('bcP'),
    angInt:Math.max(10,Math.min(89,num('bcAngInt')||75)),
    angCorte:Math.max(10,Math.min(89,num('bcAngCorte')||45)),
    bermOn:!!(document.getElementById('bcBermOn')||{}).checked,
    talH:Math.max(1,num('bcTalH')||10),
    bermW:Math.max(0,num('bcBermW')||0),
    bermMinH:Math.max(0,num('bcBermMinH')||10),
    talSym:!!(document.getElementById('bcTalSym')||{}).checked,
    bermBoca:Math.max(0,num('bcBermBoca')||0),
    C:num('bcC'), L:num('bcL'), ang:num('bcAng')||0,
    treeDestination:destinoNaArvore(),comandosIndependentes:boxWorks.activeMode()==='caixa',rampaOn:boxWorks.activeMode()!=='caixa'&&(document.getElementById('bcRampaOn')||{}).checked,
    rampaW:num('bcRampaW'), rampaI:num('bcRampaI'), rampaAz:num('bcRampaAz')||0,
    extravasor:boxWorks.activeMode()==='caixa'?{on:false}:baciaExtravasorParametros(), g
  };
  if(p.rampaOn){try{p.rampaAngCorte=baciaAnguloDaRampaInformado();}catch(err){toast(err.message);return;}}
  if(!(p.P>0)){ toast('Confira a profundidade P'); return; }
  if(modo==='feicao'){
    const sel=document.getElementById('bcFeic'); const fid=sel? sel.value : '';
    const alvo=baciaFeicaoBoca(fid);
    if(!alvo){ toast('Escolha um polígono fechado como boca'); return; }
    BACIA.params=p;
    try{ baciaGeraBoca(alvo.ring, p); }catch(e){ toast('Falha ao gerar: '+(e&&e.message||e)); }
    BACIA.params=null; return;
  }
  if(!(p.C>0&&p.L>0)){ toast('Confira C e L'); return; }
  // MODO RETÂNGULO por 2 cliques: 1) centro  2) girar movendo o ponteiro e clicar
  // de novo para confirmar. Só desenha limite superior (aresta) e inferior (fundo).
  BACIA.params=p; BACIA.fase='centro'; BACIA.ctr=null; BACIA.ang=p.ang||0;
  BACIA.prev=null;BACIA._lastClick=0;
  if(typeof setTool==='function') setTool('bacia');
  try{ baciaBackstop(); }catch(e){}
  cmdLog('Bacia: 1) toque o CENTRO da caixa','info');
  toast('Toque o CENTRO da caixa');
  const out=document.getElementById('bcOut');
  if(out) out.innerHTML='<b style="color:var(--amber)">Passo 1:</b> toque o centro da caixa. Depois gire e toque de novo para confirmar.';
}
/* backstop de ponteiro: capta o toque de posicionamento no tablet/caneta/mouse */
function baciaBackstop(){
  if(typeof map==='undefined' || !map || !map.getContainer) return false;
  const cont=map.getContainer(); if(cont._baciaBS) return true; cont._baciaBS=true;
  const LIMIAR=6;
  const llDe=ev=>{ const r=cont.getBoundingClientRect();
    return map.containerPointToLatLng([ev.clientX-r.left, ev.clientY-r.top]); };
  cont.addEventListener('pointerdown', ev=>{
    if(S.tool!=='bacia') return; if(ev.button===1||ev.button===2) return;
    if(ev.target.closest?.('.leaflet-control,button,input,select,a'))return;
    cont._baciaDown={x:ev.clientX, y:ev.clientY, moved:false, pointerId:ev.pointerId};
  }, true);
  cont.addEventListener('pointermove', ev=>{
    if(S.tool!=='bacia') return;
    if(cont._baciaDown &&
       (Math.abs(ev.clientX-cont._baciaDown.x)>LIMIAR||Math.abs(ev.clientY-cont._baciaDown.y)>LIMIAR))
      cont._baciaDown.moved=true;
    // FASE GIRAR: o ponteiro define o ângulo (azimute do centro ao ponteiro) e mostra preview
    if(BACIA.fase==='girar' && BACIA.ctr){
      const ll=llDe(ev); const c=fromWGS(S.workCRS, ll.lng, ll.lat);
      const dx=c[0]-BACIA.ctr[0], dy=c[1]-BACIA.ctr[1];
      if(Math.hypot(dx,dy)>.5)BACIA.ang = Math.atan2(dx,dy)*180/Math.PI;
      if(!BACIA._previewFrame)BACIA._previewFrame=requestAnimationFrame(()=>{
        BACIA._previewFrame=null;if(S.tool==='bacia'&&BACIA.fase==='girar')baciaPreviewCaixa();
      });
    }
  }, true);
  cont.addEventListener('pointerup', ev=>{
    if(S.tool!=='bacia') return;
    const d=cont._baciaDown; cont._baciaDown=null;
    if(!d||d.pointerId!==ev.pointerId||d.moved)return; // arrastar o mapa nunca confirma a caixa
    try{ baciaClick(llDe(ev)); }catch(e){ toast('Falha: '+(e&&e.message||e)); }
    ev.preventDefault(); ev.stopPropagation();
  }, true);
  cont.addEventListener('pointercancel',()=>{cont._baciaDown=null;},true);
  return true;
}
/* preview do retângulo (aresta + fundo) enquanto gira, no pane de desenho */
function baciaPreviewCaixa(){
  const p=BACIA.params,ctr=BACIA.ctr;if(!p||!ctr||!S.drawLayer)return;
  const pane='alagis_desenho';
  const aresta=baciaRet(ctr,p.C,p.L,BACIA.ang);
  const off=baciaTaludeDistParaH(p.P,Math.tan(p.angInt*Math.PI/180),p);
  const fundo=p.C>2*off&&p.L>2*off?baciaRet(ctr,p.C-2*off,p.L-2*off,BACIA.ang):[];
  const toLL=ring=>ring.map(c=>{const w=toWGS(S.workCRS,c[0],c[1]);return [w[1],w[0]];});
  const aLL=toLL(aresta),fLL=toLL(fundo),cLL=toLL([ctr])[0];
  const labelLL=[Math.max(...aLL.map(c=>c[0])),cLL[1]];
  let v=BACIA.prev;
  if(!v||!S.drawLayer.hasLayer(v.outer)){
    S.drawLayer.clearLayers();
    // O pane do layerGroup não é herdado pelos polígonos filhos no Leaflet.
    const opts={pane,interactive:false};
    v=BACIA.prev={
      halo:L2.polygon(aLL,{...opts,color:'#18212d',weight:6,fill:false}).addTo(S.drawLayer),
      outer:L2.polygon(aLL,{...opts,color:'#ffdb55',weight:3,fill:true,fillColor:'#ffdb55',fillOpacity:.18}).addTo(S.drawLayer),
      inner:L2.polygon(fLL,{...opts,color:'#fff',weight:2,fill:false,dashArray:'6 4'}).addTo(S.drawLayer),
      center:L2.circleMarker(cLL,{...opts,radius:5,color:'#18212d',weight:2,fillColor:'#ffdb55',fillOpacity:1}).addTo(S.drawLayer),
      label:L2.tooltip({...opts,permanent:true,direction:'top',offset:[0,-12],opacity:1}).setLatLng(labelLL).addTo(S.drawLayer)
    };
  }else{
    v.halo.setLatLngs(aLL);v.outer.setLatLngs(aLL);v.inner.setLatLngs(fLL);v.center.setLatLng(cLL);v.label.setLatLng(labelLL);
  }
  const angle=((BACIA.ang%360)+360)%360;
  v.label.setContent('<b>Prévia da caixa · '+angle.toFixed(1)+'°</b><br>Mova para girar · clique para confirmar · Esc cancela');
}
function baciaFeicaoBoca(fid){
  let L=null, f=null;
  (S.layers||[]).forEach(ly=>{ if(ly.gtype!=='polygon') return;
    (ly.features||[]).forEach((ft,i)=>{ if(String(ly.id)+':'+i===fid){ L=ly; f=ft; } }); });
  if(!f){ if(S.selFeat && S.selFeat.layer && S.selFeat.layer.gtype==='polygon'){
      L=S.selFeat.layer; f=L.features[S.selFeat.idx]; } }
  if(!f||!f.geom) return null;
  let ring=(f.multi&&Array.isArray(f.geom[0][0]))?f.geom[0]:f.geom;
  ring=ring.map(pt=>{ if(L.crs===S.workCRS) return [pt[0],pt[1]];
    const w=toWGS(L.crs,pt[0],pt[1]); const c=fromWGS(S.workCRS,w[0],w[1]); return [c[0],c[1]]; });
  return {ring, L, f};
}
function baciaPreencheFeic(){
  const sel=document.getElementById('bcFeic'); if(!sel) return;
  const previous=sel.value;
  const opts=[];
  (S.layers||[]).forEach(L=>{ if(L.gtype!=='polygon') return;
    (L.features||[]).forEach((f,i)=>{ const nm=(f.props&&(f.props.NOME||f.props.NAME))||(L.name+' #'+(i+1));
      opts.push('<option value="'+L.id+':'+i+'">'+esc(nm)+'</option>'); }); });
  const html=opts.length?opts.join(''):'<option value="">(nenhum polígono na tela)</option>';
  if(sel._gmBaciaOptionsHTML!==html){sel.innerHTML=html;sel._gmBaciaOptionsHTML=html;}
  if([...sel.options].some(o=>o.value===previous))sel.value=previous;
}
function baciaRot(dx, dy, azDeg){
  const a=azDeg*Math.PI/180, s=Math.sin(a), c=Math.cos(a);
  return [ dx*s + dy*c, dx*c - dy*s ];
}
function baciaClick(latlng){
  const p=BACIA.params; if(!p){ return; }
  const agora=Date.now();
  if(BACIA._lastClick && (agora-BACIA._lastClick)<250) return;
  BACIA._lastClick=agora;
  const c=fromWGS(S.workCRS, latlng.lng, latlng.lat);
  if(BACIA.fase==='centro'){
    // 1º clique: fixa o centro, entra na fase de girar
    BACIA.ctr=[c[0],c[1]]; BACIA.fase='girar';
    baciaPreviewCaixa();
    cmdLog('Bacia: 2) mova para GIRAR e toque de novo para confirmar (ou toque no mesmo ponto p/ manter)','info');
    toast('Gire a caixa e toque para confirmar');
    const out=document.getElementById('bcOut');
    if(out) out.innerHTML='<b style="color:var(--amber)">Passo 2:</b> mova o ponteiro para girar a caixa e toque para confirmar.';
    return;
  }
  if(BACIA.fase==='girar'){
    // 2º clique: confirma a rotação atual e gera a caixa
    const ctr=BACIA.ctr;
    // atualiza o ângulo pelo ponto do 2º clique (se afastou do centro)
    const dx=c[0]-ctr[0], dy=c[1]-ctr[1];
    if(Math.hypot(dx,dy)>0.5) BACIA.ang=Math.atan2(dx,dy)*180/Math.PI;
    p.ang=BACIA.ang;
    if(S.drawLayer) S.drawLayer.clearLayers();
    const aresta=baciaRet(ctr, p.C, p.L, p.ang); aresta.push(aresta[0].slice());
    BACIA.fase=null;
    try{ baciaGeraBoca(aresta, p, ctr); }
    catch(e){ toast('Falha ao gerar: '+(e&&e.message||e)); try{ cmdLog('ERRO baciaGeraBoca: '+(e&&e.stack||e),'erro'); }catch(_){} }
    // NÃO volta ao pan aqui: baciaGeraBoca arma a fase da rampa (baciaArmaRampa)
    return;
  }
}
function baciaRet(ctr, C, L, ang){
  const h=[[+C/2,+L/2],[+C/2,-L/2],[-C/2,-L/2],[-C/2,+L/2]];
  return h.map(([dx,dy])=>{ const o=baciaRot(dx,dy,ang); return [ctr[0]+o[0], ctr[1]+o[1]]; });
}
function baciaArea(ring){ let A=0; for(let i=0;i<ring.length-1;i++){const a=ring[i],b=ring[i+1];A+=a[0]*b[1]-b[0]*a[1];} return Math.abs(A)/2; }
/* Talude escalonado: cada lance vence no máximo talH e, entre lances, entra
   uma berma horizontal de bermW. A regra só é ativada acima de bermMinH. */
function baciaUsaBermas(p,altura){
  return !!(p&&p.bermOn&&p.talH>0&&p.bermW>=0&&altura>=p.bermMinH&&altura>p.talH);
}
function baciaTaludeDistParaH(altura,tanA,p){
  if(!(altura>0)) return 0;
  const nB=baciaUsaBermas(p,altura)?Math.floor((altura-1e-7)/p.talH):0;
  return altura/(tanA||1)+(nB?nB*p.bermW:0);
}
/* BERMA NA BOCA: faixa horizontal, na cota da aresta, entre a aresta da
   caixa e o pé do talude de corte. O corte só começa a subir depois dela. */
function baciaBermaBoca(p){ return Math.max(0,+(p&&p.bermBoca)||0); }
function baciaCorteHEmDist(dist,tanC,p,alturaAlvo){
  return baciaTaludeHEmDist(Math.max(0,dist-baciaBermaBoca(p)),tanC,p,alturaAlvo);
}
function baciaTaludeHEmDist(dist,tanA,p,alturaAlvo){
  if(!(dist>0)) return 0;
  if(!baciaUsaBermas(p,alturaAlvo)) return dist*tanA;
  const corrida=p.talH/(tanA||1), ciclo=corrida+p.bermW;
  const n=Math.floor(dist/ciclo), resto=dist-n*ciclo;
  return n*p.talH+Math.min(resto,corrida)*tanA;
}
function baciaPontoMaisProximoRing(q,ring){
  let best=null,bd=Infinity;
  for(let i=0;i<(ring||[]).length-1;i++){
    const a=ring[i],b=ring[i+1],dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy;
    let t=den?((q[0]-a[0])*dx+(q[1]-a[1])*dy)/den:0;t=Math.max(0,Math.min(1,t));
    const p=[a[0]+t*dx,a[1]+t*dy],d=(p[0]-q[0])**2+(p[1]-q[1])**2;
    if(d<bd){bd=d;best=p;}
  }
  return best;
}
/* Contrato geométrico das breaklines laterais da bacia. Mantido em função
   pura para que a geração e os testes usem exatamente a mesma validação. */
function baciaValidaQuebrasLimite(limite,talE,talD,peE,peD,tol){
  tol=Math.max(1e-6,+tol||.05);
  const falhas=[];
  if(!Array.isArray(limite)||limite.length<4)
    return {ok:false,falhas:['limite externo ausente ou incompleto']};
  const dentroOuBorda=q=>Array.isArray(q)&&q.length>=2&&
    (baciaDentro(q[0],q[1],limite)||baciaDistRing(q[0],q[1],limite)<=tol),
    mesmoNo=q=>Array.isArray(q)&&limite.some(p=>Math.hypot(p[0]-q[0],p[1]-q[1])<=1e-7);
  [[talE,peE,'esquerdo'],[talD,peD,'direito']].forEach(([tal,pe0,lado])=>{
    const pes=tal&&Array.isArray(tal.pe)?tal.pe:[],
      cristas=tal&&Array.isArray(tal.encontro)?tal.encontro:[];
    [...pes,...cristas].forEach(q=>{
      if(!dentroOuBorda(q))falhas.push(lado+' fora do limite');
    });
    if(!cristas.length||!pe0||Math.hypot(cristas[0][0]-pe0[0],cristas[0][1]-pe0[1])>1e-7)
      falhas.push('crista '+lado+' desconectada do pé');
    const fim=cristas[cristas.length-1],fimPe=pes[pes.length-1];
    if(!fim||!mesmoNo(fim))
      falhas.push('crista '+lado+' desconectada do limite');
    if(!fimPe||!mesmoNo(fimPe))falhas.push('pé '+lado+' desconectado do limite');
  });
  const unicas=[...new Set(falhas)];
  return {ok:unicas.length===0,falhas:unicas};
}
function baciaFeicoesSimbolos(p,arestaR,fundoR,daylightR,zAresta,zFundo,excluir){
  const temBermaInt=baciaUsaBermas(p,p.P);
  const zDay=(daylightR||[]).map(q=>sampleZbil(p.g,q[0],q[1])).filter(Number.isFinite);
  const hExt=zDay.length?Math.max(0,Math.max(...zDay)-zAresta):0;
  const temBermaExt=baciaUsaBermas(p,hExt);
  const temBermaBoca=baciaBermaBoca(p)>0;
  if(!p.talSym&&!temBermaInt&&!temBermaExt&&!temBermaBoca) return [];
  const feats=[],passo=8;
  const fechado=r=>{
    const a=(r||[]).map(q=>[q[0],q[1]]);
    if(a.length&&Math.hypot(a[0][0]-a[a.length-1][0],a[0][1]-a[a.length-1][1])>1e-7)
      a.push(a[0].slice());
    return a;
  };
  const adicionaLinha=(ring,z,tipo)=>{
    const r=fechado(ring);
    for(let i=0;i<r.length-1;i++){
      const a=r[i],b=r[i+1],mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;
      if(excluir&&baciaDentro(mx,my,excluir)) continue;
      feats.push({geom:[a.slice(),b.slice()],multi:false,zg:[z,z],props:{TIPO:tipo}});
    }
  };
  /* As bermas antes existiam somente na função de cota. Agora suas duas
     bordas são feições reais: isto deixa o escalonamento legível em planta,
     disponível no TIN e exportável para implantação. */
  if(temBermaBoca){
    const rBb=bufferPoligono(arestaR,baciaBermaBoca(p),false,8);
    if(rBb) adicionaLinha(rBb,zAresta,'Berma da boca — borda externa');
  }
  if(temBermaInt){
    const tanI=Math.tan(p.angInt*Math.PI/180);
    const dTotal=baciaTaludeDistParaH(p.P,tanI,p);
    const n=Math.floor((p.P-1e-7)/p.talH);
    for(let k=1;k<=n;k++){
      const h=k*p.talH,z=zFundo+h;
      const dPe=h/(tanI||1)+(k-1)*p.bermW;
      const dCrista=dPe+p.bermW;
      const rPe=bufferPoligono(arestaR,-Math.max(0,dTotal-dPe),false,8);
      const rCrista=bufferPoligono(arestaR,-Math.max(0,dTotal-dCrista),false,8);
      if(rPe) adicionaLinha(rPe,z,'Berma interna — pé '+k);
      if(rCrista) adicionaLinha(rCrista,z,'Berma interna — crista '+k);
    }
  }
  /* No corte externo a altura varia com o MDT. Para cada ponto amostrado do
     daylight, a borda da berma é colocada na distância de projeto e só é
     ligada onde existe altura de corte suficiente. */
  if(temBermaExt&&daylightR&&daylightR.length>2){
    const tanC=Math.tan(p.angCorte*Math.PI/180);
    const n=Math.floor((hExt-1e-7)/p.talH);
    for(let k=1;k<=n;k++){
      const h=k*p.talH,z=zAresta+h;
      [0,p.bermW].forEach((bw,bi)=>{
        const dAlvo=baciaBermaBoca(p)+h/(tanC||1)+(k-1)*p.bermW+bw;
        /* Gera a linha por EXTRAPOLAÇÃO e só depois a corta. O código antigo
           descartava a primeira amostra inválida e deixava a berma terminar
           "voando" até uma célula antes da interseção. A margem abaixo mede
           simultaneamente altura disponível e largura disponível; quando
           muda de sinal, interpolamos o ponto exato de término. */
        const am=[];
        for(let i=0;i<daylightR.length;i++){
          const d=daylightR[i],q=baciaPontoMaisProximoRing(d,arestaR);
          const zt=sampleZbil(p.g,d[0],d[1]),L=q?Math.hypot(d[0]-q[0],d[1]-q[1]):0;
          if(!q||!isFinite(zt)||L<1e-9){am.push(null);continue;}
          const ux=(d[0]-q[0])/L,uy=(d[1]-q[1])/L;
          am.push({
            pt:[q[0]+ux*dAlvo,q[1]+uy*dAlvo],
            margem:Math.min(zt-zAresta-h,L-dAlvo)
          });
        }
        const tipo='Berma externa — '+(bi?'crista ':'pé ')+k;
        const adiciona=(a,b)=>{
          if(!a||!b||Math.hypot(a[0]-b[0],a[1]-b[1])<1e-7)return;
          const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;
          if(!(excluir&&baciaDentro(mx,my,excluir)))
            feats.push({geom:[a,b],multi:false,zg:[z,z],props:{TIPO:tipo}});
        };
        for(let i=1;i<am.length;i++){
          const a=am[i-1],b=am[i];if(!a||!b)continue;
          const va=a.margem>=-1e-6,vb=b.margem>=-1e-6;
          if(va&&vb){adiciona(a.pt,b.pt);continue;}
          if(va===vb)continue;
          const den=a.margem-b.margem;
          const t=Math.max(0,Math.min(1,Math.abs(den)>1e-12?a.margem/den:.5));
          const hit=[a.pt[0]+(b.pt[0]-a.pt[0])*t,
                     a.pt[1]+(b.pt[1]-a.pt[1])*t];
          if(va)adiciona(a.pt,hit);else adiciona(hit,b.pt);
        }
      });
    }
  }
  const cria=(orig,dest,tipo,z0,z1)=>{
    for(let i=0;i<orig.length-1;i++){
      const a=orig[i],b=orig[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.floor(L/passo));
      for(let k=0;k<n;k++){const t=(k+.5)/n,q=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],e=baciaPontoMaisProximoRing(q,dest);
        if(!e||(excluir&&baciaDentro(q[0],q[1],excluir)))continue;const u=[q[0]+(e[0]-q[0])*.42,q[1]+(e[1]-q[1])*.42];
        feats.push({geom:[q,u],multi:false,zg:[z0,z0+(z1-z0)*.42],props:{TIPO:tipo}});
      }
    }
  };
  if(p.talSym){
    cria(arestaR,daylightR,'Símbolo talude externo',zAresta,zAresta);
    cria(arestaR,fundoR,'Símbolo talude interno',zAresta,zFundo);
  }
  return feats;
}
function baciaCriaSimbolos(p,arestaR,fundoR,daylightR,zAresta,zFundo,excluir){
  const feats=baciaFeicoesSimbolos(p,arestaR,fundoR,daylightR,zAresta,zFundo,excluir);
  if(!feats.length)return null;
  const Ls=addLayer({name:'Pés, cristas e bermas — bacia',gtype:'line',crs:S.workCRS,features:feats,
    fields:[{name:'TIPO',type:'C',length:36,decimal:0}],color:'#8a5a2b'});
  if(Ls){Ls.weight=1;if(Ls.sym){Ls.sym.weight=1;}Ls._baciaEng=1;drawLayer(Ls);}
  return Ls;
}
function baciaDentro(px,py,ring){ let dentro=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){ const xi=ring[i][0],yi=ring[i][1],xj=ring[j][0],yj=ring[j][1];
    if(((yi>py)!==(yj>py)) && (px<(xj-xi)*(py-yi)/(yj-yi)+xi)) dentro=!dentro; } return dentro; }
function baciaDistRing(x,y,ring){ let mn=Infinity;
  for(let i=0;i<ring.length-1;i++){ const a=ring[i],b=ring[i+1];
    const dx=b[0]-a[0],dy=b[1]-a[1], L2=dx*dx+dy*dy;
    let tt=L2? ((x-a[0])*dx+(y-a[1])*dy)/L2 : 0; tt=Math.max(0,Math.min(1,tt));
    const d=Math.hypot(x-(a[0]+tt*dx), y-(a[1]+tt*dy)); if(d<mn) mn=d; } return mn; }
function baciaChegadaOrtogonal(x,y,ring,ctr){
  let best=[x,y], dir=[1,0], mn=Infinity, bestAlign=-Infinity;
  const rvx=x-ctr[0],rvy=y-ctr[1],rvl=Math.hypot(rvx,rvy)||1;
  for(let i=0;i<ring.length-1;i++){
    const a=ring[i],b=ring[i+1], dx=b[0]-a[0],dy=b[1]-a[1], den=dx*dx+dy*dy;
    let t=den?((x-a[0])*dx+(y-a[1])*dy)/den:0; t=Math.max(0,Math.min(1,t));
    const q=[a[0]+t*dx,a[1]+t*dy], d=Math.hypot(x-q[0],y-q[1]);
    const L=Math.sqrt(den)||1, tx=dx/L,ty=dy/L;
    let nx=-ty,ny=tx;
    // Das duas normais possíveis, escolhe a que aponta para fora da caixa.
    if((q[0]-ctr[0])*nx+(q[1]-ctr[1])*ny<0){nx=-nx;ny=-ny;}
    const align=nx*(rvx/rvl)+ny*(rvy/rvl);
    // Perto de um canto, dois segmentos podem ter praticamente a mesma
    // distância. O clique desempata pelo lado para o qual o usuário apontou.
    if(d<mn-0.25 || (Math.abs(d-mn)<=0.25 && align>bestAlign)){
      mn=d;best=q;dir=[nx,ny];bestAlign=align;
    }
  }
  return {p:best,dir};
}
/* cota de engenharia da caixa num ponto (x,y). Usa a distância ao anel do FUNDO
   como régua contínua (sem o facetamento em leque do dF/(dF+dA)):
   - dentro do fundo → zFundo
   - subindo: primeiro o talude INTERNO (tan angInt) até zAresta,
     depois o talude de CORTE (tan angCorte) até o terreno.
   Assim a superfície é contínua e monotônica saindo do fundo.               */
function baciaCotaEng(x,y, ctr,p, fundoR, arestaR, daylightR, zFundo, zAresta, zTerr){
  if(baciaDentro(x,y,fundoR))return zFundo;
  const offset=boxCorner.signed(arestaR,x,y);
  if(daylightR&&offset>0&&!baciaDentro(x,y,daylightR)&&baciaDistRing(x,y,daylightR)>1e-7)return null;
  const height=zAresta-zFundo,tanI=Math.tan(p.angInt*Math.PI/180),tanC=Math.tan(p.angCorte*Math.PI/180);
  const d=baciaTaludeDistParaH(height,tanI,p);
  const z=offset<0?zFundo+baciaTaludeHEmDist(Math.max(0,d+offset),tanI,p,height):
      zAresta+baciaCorteHEmDist(offset,tanC,p,Number.isFinite(zTerr)?Math.max(0,zTerr-zAresta):1e6);
  return Number.isFinite(zTerr)?Math.min(z,zTerr):z;
}
function baciaAnguloTaludeRampa(p,informado=p.rampaAngCorte){
  const angulo=Number(informado??p.angCorte??45);
  if(!(angulo>0&&angulo<90))throw Error('O ângulo do talude lateral da rampa deve ser maior que 0° e menor que 90°.');
  return angulo;
}
function baciaAnguloRampaGravado(R,p){
  if(R.angCorte!=null)return baciaAnguloTaludeRampa(p,R.angCorte);
  // Earlier projects saved the tangent or the horizontal/vertical run of the ramp.
  const tan=R.tanC>0?R.tanC:R.cutSide>0?1/R.cutSide:null;
  return tan==null?baciaAnguloTaludeRampa(p):Math.atan(tan)*180/Math.PI;
}
function baciaRampaCota(x,y, ctr,p, zFundo, rampaLen){
  const dirO=baciaRot(1,0,p.rampaAz);
  const proj=(x-ctr[0])*dirO[0]+(y-ctr[1])*dirO[1];
  const meiaC=p.C/2, meiaL=p.L/2;
  const alcance=Math.abs(dirO[0])*meiaC+Math.abs(dirO[1])*meiaL;
  const s=proj-alcance;
  if(s<=0) return zFundo;
  if(s>=rampaLen) return null;
  return zFundo + (s/rampaLen)*p.P;
}
function baciaEscava(g, ctr, p, fundoR, arestaR, daylightR, zFundo, zAresta, rampaInfo){
  const csx=g.cs, csy=(g.csy||g.cs), cellA=csx*csy;
  // raster NOVO só da bacia: começa TODO NoData (NaN); preenche apenas a caixa.
  const zB=new Float32Array(g.nc*g.nr); zB.fill(NaN);
  // caixa delimitadora: daylight (ou aresta) + rampa
  const encaixe=BACIA.ultima?.Lv?.tinSurface?.encaixeExtravasor;
  const bordaCaixa=encaixe?.base.daylightR||daylightR;
  const lim = (encaixe?.modelos.length?encaixe.base.limites.flat().concat(encaixe.modelos.flatMap(m=>m.cutMask.flat(2))):daylightR||arestaR).slice();
  const obraRampa=rampaInfo?(rampaInfo.corredor||rampaInfo.pista):[];
  const allX=lim.map(c=>c[0]).concat(obraRampa.map(c=>c[0]));
  const allY=lim.map(c=>c[1]).concat(obraRampa.map(c=>c[1]));
  const xmin=Math.min(...allX), xmax=Math.max(...allX), ymin=Math.min(...allY), ymax=Math.max(...allY);
  const c0=Math.max(0,Math.floor((xmin-g.xll)/csx)-1), c1=Math.min(g.nc-1,Math.ceil((xmax-g.xll)/csx)+1);
  const r0=Math.max(0,Math.floor((g.yll+g.nr*csy-ymax)/csy)-1), r1=Math.min(g.nr-1,Math.ceil((g.yll+g.nr*csy-ymin)/csy)+1);
  let vol=0, nCel=0;
  for(let rr=r0;rr<=r1;rr++){ for(let cc=c0;cc<=c1;cc++){
    const x=g.xll+(cc+0.5)*csx, y=g.yll+(g.nr-1-rr+0.5)*csy;
    const k=rr*g.nc+cc; const zT=g.z[k];
    // cota de engenharia da caixa neste ponto (null = fora do limite da bacia)
    let zBacia=baciaCotaEng(x,y, ctr,p, fundoR, arestaR, bordaCaixa, zFundo, zAresta, isFinite(zT)?zT:1e9);
    if(rampaInfo?.sections){
      zBacia=baciaCotaEng(x,y,ctr,p,fundoR,arestaR,rampaInfo.baseDaylight,zFundo,zAresta,zT);
      const route=boxAlignment.zAt(rampaInfo,x,y);if(route!=null)zBacia=zBacia==null?route:Math.min(zBacia,route);
    }else if(rampaInfo && baciaDentro(x,y,rampaInfo.corredor||rampaInfo.pista)){
      let zR=baciaRampaCotaPista(x,y, rampaInfo, zFundo);
      if(zR!=null && rampaInfo.tanC && rampaInfo.perp && rampaInfo.hw){
        const v=Math.abs((x-rampaInfo.pFundo[0])*rampaInfo.perp[0]+
                         (y-rampaInfo.pFundo[1])*rampaInfo.perp[1]);
        if(v>rampaInfo.hw) zR+=rampaInfo.tanC*(v-rampaInfo.hw);
      }
      if(zR!=null) zBacia=(zBacia==null)? zR : Math.min(zBacia,zR);
    }
    for(const m of encaixe?.modelos||[]){
      const z=boxAlignment.zAt(m,x,y);if(z!=null&&Number.isFinite(zT)){
        if(m.geometriaInformada&&!baciaDentro(x,y,arestaR)&&m.cutMask.some(poly=>baciaDentro(x,y,poly[0])&&!poly.slice(1).some(h=>baciaDentro(x,y,h))))zBacia=z;
        else if(z<=zT+1e-7)zBacia=zBacia==null?z:Math.min(z,zBacia);
      }
    }
    if(zBacia!=null){                          // dentro da bacia → grava a cota da caixa
      zB[k]=zBacia;
      if(isFinite(zT) && zT>zBacia){ vol+=(zT-zBacia)*cellA; nCel++; }   // volume de corte
    }
  }}
  const z2=zB;                                  // o raster é SÓ a bacia
  let nova=null;
  try{
    // herda metadados do raster de origem (CRS etc.) p/ renderizar igual aos outros
    const orig=(S.rasters||[]).find(rr=>rr.d===g) || (S.rasters||[]).find(rr=>rr.d && rr.d.nc===g.nc && rr.d.nr===g.nr);
    const dNovo={nc:g.nc,nr:g.nr,cs:g.cs,csy:g.csy,xll:g.xll,yll:g.yll,z:z2};
    if(g.srcCRS) dNovo.srcCRS=g.srcCRS; else if(orig&&orig.d&&orig.d.srcCRS) dNovo.srcCRS=orig.d.srcCRS;
    if(g._bb) dNovo._bb=g._bb.slice();
    const r={id:(typeof rid!=='undefined'?rid++:Date.now()),
      name:'Bacia — superfície de projeto', d:dNovo,
      src:{file:'bacia', terrainOperation:'min', at:new Date().toISOString()},
      style:{mode:'hipso_hs', opacity:0.9}, visible:true, overlay:null};
    const Llim=BACIA.ultima&&(BACIA.ultima.Lfinal||BACIA.ultima.Lrampa||BACIA.ultima.Lv);
    if(Llim)r._tinSourceId=Llim.id;
    if(Llim)r._v3={papel:'projeto',cor:'#4f8b3a',limId:Llim.id};
    /* garante o par do corte: terreno FURADO no mesmo anel em que esta
       superfície de projeto é CONTIDA — as duas bordas se encontram na
       linha de interseção, na cota do terreno */
    if(Llim)try{ baciaLigaFuroTerreno(g,Llim); }catch(e){}
    /* MALHA EXATA no 3D: o raster continua para perfis/volume, mas a cena 3D
       passa a usar a triangulação feita pelas próprias linhas (r._tinMesh) —
       fundo, pés, cristas, bermas e interseção são ARESTAS da malha, no
       mesmíssimo XYZ das linhas. Sem grade, sem chanfro. */
    try{
      const Dsup=Llim&&Llim.tinSurface;
      if(Dsup&&Dsup.kind==='bacia-rampa-v1'){
        (async()=>{ try{
          const estado=Dsup.encaixeExtravasor;
          const M=await baciaMalhaExata(Dsup,g);
          if(M?.indices.length&&S.rasters.includes(r)&&Llim.tinSurface===Dsup&&Dsup.encaixeExtravasor===estado){
            r._tinMesh=M;
            if(estado?.modelos?.length)
              malhaRasterDaCaixa.set(r.d,{...rasterComponentesMalha(M),mesh:M,revisao:estado.revisao});
            else rasterGuardaFacesDoRecorte(r,M);
            renderRaster(r);
            r._tinMethod='bacia-exata'; r._rev=(r._rev||0)+1;
            try{cmdLog('Superfície EXATA da caixa: '+(M.indices.length/3)+' triângulos — linhas e superfície no mesmo XYZ','info');}catch(_){}
            if(typeof v3Auto==='function')v3Auto();
          }
        }catch(e2){ try{cmdLog('Malha exata da caixa falhou ('+(e2&&e2.message||e2)+') — usando a grade','avisa');}catch(_){} } })();
      }
    }catch(e){}
    addProjectRaster(r,Llim||orig,p.treeDestination);
    projectAutoSaveRaster(r);
    try{ if(typeof renderRaster==='function') renderRaster(r); }
    catch(e){ try{ cmdLog('MDT cortado criado, mas renderRaster falhou: '+(e&&e.message||e),'avisa'); }catch(_){} }
    nova=r.name;
  }catch(e){ try{ cmdLog('Falha ao criar o raster escavado: '+(e&&e.message||e),'erro'); }catch(_){} }
  return {vol, nCel, nova};
}
/* cota da pista da rampa num ponto: projeta na direção da rampa e desce linear */
function baciaRampaCotaPista(x,y, rampaInfo, zFundo){
  if(rampaInfo.sections)return boxAlignment.zAt(rampaInfo,x,y);
  const {pFundo, dirO, rampaLen, P} = rampaInfo;
  const s=(x-pFundo[0])*dirO[0]+(y-pFundo[1])*dirO[1];   // distância ao longo da rampa
  if(s<=0) return zFundo;
  /* Na rampa nova cada borda termina na sua própria interseção com o MDT.
     Interpola o comprimento final pela posição transversal; assim o raster
     também é cortado pela linha de encontro oblíqua, sem avançar no terreno. */
  if(rampaInfo.ir&&rampaInfo.perp&&rampaInfo.hw){
    const v=(x-pFundo[0])*rampaInfo.perp[0]+(y-pFundo[1])*rampaInfo.perp[1];
    const t=Math.max(0,Math.min(1,(v+rampaInfo.hw)/(2*rampaInfo.hw)));
    const sEnd=rampaInfo.sRight+(rampaInfo.sLeft-rampaInfo.sRight)*t;
    if(s>=sEnd) return null;
    return zFundo+s*rampaInfo.ir;
  }
  if(s>=rampaLen) return null;
  return zFundo + (s/rampaLen)*P;
}
/* ========================================================================
   INTERSEÇÃO EXATA DA BACIA/CAIXA COM O MDT

   A cava já usa a regra correta: primeiro existe uma superfície contínua de
   projeto, depois calcula-se o nível zero de (Zprojeto - ZMDT), e somente no
   fim pés/cristas são recortados. A bacia ainda fazia o inverso: unia em 2D
   boca, pista e dois polígonos laterais e chamava essa união de "limite".
   Em terreno inclinado a união não é uma interseção de superfícies; por isso
   as linhas pareciam coincidir em planta, mas ficavam metros separadas no 3D.

   As rotinas abaixo aplicam à bacia o mesmo contrato geométrico da cava:
     1. extrapolam a superfície completa, com todos os patamares e a rampa;
     2. extraem Zprojeto = ZMDT por marching squares;
     3. refinam cada vértice sobre a raiz real por bisseção;
     4. recortam cada linha 3D pela MESMA igualdade;
     5. inserem os extremos exatos de crista/pé no próprio anel de contato.
   Assim limite, linhas, DXF, malha de projeto e furo do terreno compartilham
   literalmente os mesmos nós XYZ.                                           */
function baciaFechaAnel(r){
  const q=(r||[]).map(p=>[+p[0],+p[1]]).filter(p=>p.every(Number.isFinite));
  if(q.length>2&&Math.hypot(q[0][0]-q.at(-1)[0],q[0][1]-q.at(-1)[1])>1e-8)
    q.push(q[0].slice());
  else if(q.length>2)q[q.length-1]=q[0].slice();
  return q;
}
function baciaMdtDaSuperficie(L){
  const D=L&&L.tinSurface;if(!D)return null;
  if(D.rasterId!=null){const R=(S.rasters||[]).find(r=>String(r.id)===String(D.rasterId));if(R&&R.d)return R;}
  const ligados=(S.rasters||[]).filter(r=>r&&r.d&&r._v3&&
    (r._v3.papel||'terreno')==='terreno'&&String(r._v3.limId||'')===String(L.id));
  if(ligados.length)return ligados[0];
  /* Compatibilidade com projetos antigos: escolhe o raster cuja cota melhor
     reproduz a linha de encontro gravada. Superfícies de projeto não entram
     como primeira escolha, pois o objetivo é sempre o terreno original. */
  const f=(L.features||[]).find(q=>/^(?:Limite externo|Crista do corte \/ encontro com terreno)$/i
    .test(String(q.props?.TIPO||''))&&Array.isArray(q.zg));
  const cand=[];
  for(const R of S.rasters||[]){if(!R?.d)continue;const e=[];
    if(f)for(let i=0;i<f.geom.length;i+=Math.max(1,Math.floor(f.geom.length/80))){
      const z=sampleZbil(R.d,f.geom[i][0],f.geom[i][1]),zf=+f.zg[i];
      if(Number.isFinite(z)&&Number.isFinite(zf))e.push(Math.abs(z-zf));
    }
    e.sort((a,b)=>a-b);const med=e.length?e[(e.length/2)|0]:Infinity,
      terreno=(R._v3?.papel||'terreno')==='terreno';
    cand.push({R,med,n:e.length,terreno});
  }
  cand.sort((a,b)=>(b.terreno-a.terreno)||(a.med-b.med)||(b.n-a.n));
  return cand[0]&&cand[0].n>=3?cand[0].R:null;
}
function baciaRefinaRaizSuperficies(dif,p,passo){
  const f0=dif(p[0],p[1]);if(!Number.isFinite(f0))return p.slice();
  const h=Math.max(.05,passo*.55),fx1=dif(p[0]+h,p[1]),fx0=dif(p[0]-h,p[1]),
    fy1=dif(p[0],p[1]+h),fy0=dif(p[0],p[1]-h);
  let gx=(Number.isFinite(fx1)&&Number.isFinite(fx0))?(fx1-fx0)/(2*h):0,
    gy=(Number.isFinite(fy1)&&Number.isFinite(fy0))?(fy1-fy0)/(2*h):0,
    gn=Math.hypot(gx,gy);
  if(!(gn>1e-12))return p.slice();gx/=gn;gy/=gn;
  let A=null,B=null;
  for(let k=1;k<=5&&!A;k++){
    const d=h*k,a=[p[0]-gx*d,p[1]-gy*d],b=[p[0]+gx*d,p[1]+gy*d],
      fa=dif(a[0],a[1]),fb=dif(b[0],b[1]);
    if(Number.isFinite(fa)&&Number.isFinite(fb)&&fa*fb<=0)A={p:a,f:fa},B={p:b,f:fb};
  }
  if(!A)return p.slice();
  for(let k=0;k<34;k++){
    const m=[(A.p[0]+B.p[0])/2,(A.p[1]+B.p[1])/2],fm=dif(m[0],m[1]);
    if(!Number.isFinite(fm)){B={p:m,f:fm};continue;}
    if(A.f*fm<=0)B={p:m,f:fm};else A={p:m,f:fm};
  }
  return [(A.p[0]+B.p[0])/2,(A.p[1]+B.p[1])/2];
}
function baciaIntersecaoSuperficieCompleta(D,g){
  if(!D||D.kind!=='bacia-rampa-v1'||!g)return {ok:false,erro:'superfície ou MDT ausente'};
  const contact=boxCorner.contact(D,g);if(contact)return contact;
  const suporte=[];
  [D.fundoR,D.arestaR,D.daylightR,...(D.limites||[]),D.rampa?.corredor,D.rampa?.pista]
    .forEach(r=>(r||[]).forEach(p=>{if(p&&Number.isFinite(+p[0])&&Number.isFinite(+p[1]))suporte.push(p);}));
  if(suporte.length<3)return {ok:false,erro:'geometria insuficiente'};
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  suporte.forEach(p=>{minX=Math.min(minX,+p[0]);maxX=Math.max(maxX,+p[0]);
    minY=Math.min(minY,+p[1]);maxY=Math.max(maxY,+p[1]);});
  let cs=Math.max(.2,Math.min(g.cs||1,g.csy||g.cs||1));
  const basePad=Math.max(10,cs*12,(+D.p?.bermW||0)*3,(+D.p?.talH||0)*2),
    gx0=g.xll,gy0=g.yll,gx1=g.xll+g.nc*g.cs,gy1=g.yll+g.nr*(g.csy||g.cs),
    padX=Math.min(basePad,Math.max(0,(gx1-gx0)*.2)),padY=Math.min(basePad,Math.max(0,(gy1-gy0)*.2));
  minX=Math.max(gx0+cs*.6,minX-padX);maxX=Math.min(gx1-cs*.6,maxX+padX);
  minY=Math.max(gy0+cs*.6,minY-padY);maxY=Math.min(gy1-cs*.6,maxY+padY);
  const est=Math.max(1,(maxX-minX)/cs)*Math.max(1,(maxY-minY)/cs),lim=650000;
  if(est>lim)cs*=Math.sqrt(est/lim);
  const pad=cs*1.5,nc=Math.max(4,Math.ceil((maxX-minX+2*pad)/cs)+1),
    nr=Math.max(4,Math.ceil((maxY-minY+2*pad)/cs)+1),xll=minX-pad,yll=minY-pad,
    dom=[[minX-pad,minY-pad],[maxX+pad,minY-pad],[maxX+pad,maxY+pad],
      [minX-pad,maxY+pad],[minX-pad,minY-pad]],
    /* Remove somente a MÁSCARA antiga. A receita da superfície — fundo,
       ângulos, bermas, pista e taludes laterais — permanece idêntica. */
    DC={...D,daylightR:null,limites:[dom]},difGrid=new Float32Array(nc*nr).fill(NaN);
  /* A superfície da rampa também precisa existir ANTES de tocar o MDT.
     sLeft/sRight e corredor antigos já eram produtos de três marches
     independentes no terreno; mantê-los reproduziria o mesmo erro com outra
     aparência. Extrapola pista e taludes laterais até a borda do domínio e
     deixa o nível zero decidir onde cada um realmente termina. */
  if(D.rampa?.pFundo&&D.rampa?.dirO&&D.rampa?.perp&&D.rampa?.corredor){
    const R={...D.rampa},pf=R.pFundo.slice(),u=R.dirO.slice(),un=Math.hypot(u[0],u[1])||1;
    u[0]/=un;u[1]/=un;const v=(R.perp&&R.perp.slice())||[-u[1],u[0]],
      hw=Math.max(.1,+R.hw||(+R.largura||1)/2),corners=dom.slice(0,-1),
      sMax=Math.max(10,...corners.map(q=>(q[0]-pf[0])*u[0]+(q[1]-pf[1])*u[1])),
      wMax=Math.max(hw+5,...corners.map(q=>Math.abs((q[0]-pf[0])*v[0]+(q[1]-pf[1])*v[1]))),
      pt=(s,w)=>[pf[0]+u[0]*s+v[0]*w,pf[1]+u[1]*s+v[1]*w];
    R.dirO=u;R.perp=v;R.hw=hw;R.sLeft=R.sRight=R.sCenter=R.rampaLen=sMax;
    R.pista=[pt(0,hw),pt(sMax,hw),pt(sMax,-hw),pt(0,-hw),pt(0,hw)];
    R.corredor=[pt(0,wMax),pt(sMax,wMax),pt(sMax,-wMax),pt(0,-wMax),pt(0,wMax)];
    R.lados=null;DC.rampa=R;
  }
  const dif=(x,y)=>{const zp=tinSurfaceZ(DC,x,y),zt=sampleZbil(g,x,y);
    return Number.isFinite(zp)&&Number.isFinite(zt)?zp-zt:NaN;};
  let valid=0,neg=0,pos=0;
  for(let r=0;r<nr;r++){
    const y=yll+(nr-1-r+.5)*cs;
    for(let c=0;c<nc;c++){
      const x=xll+(c+.5)*cs,d=dif(x,y);if(!Number.isFinite(d))continue;
      difGrid[r*nc+c]=d;valid++;if(d<=0)neg++;if(d>=0)pos++;
    }
  }
  if(valid<4||!neg||!pos)return {ok:false,erro:'as superfícies não formaram uma linha fechada',valid,neg,pos};
  const brutas=contourLevel({nc,nr,cs,xll,yll,z:difGrid},0),centro=D.ctr||D.fundoR?.[0],
    fechaTol=Math.max(cs*2.2,(g.cs||1)*1.5),candidatas=[];
  for(const ln0 of brutas){
    const ln=ln0.map(p=>p.slice());if(ln.length<3)continue;
    const dFim=Math.hypot(ln[0][0]-ln.at(-1)[0],ln[0][1]-ln.at(-1)[1]);
    if(dFim>fechaTol)continue;ln[ln.length-1]=ln[0].slice();
    let ring=ln.map(p=>baciaRefinaRaizSuperficies(dif,p,cs)),limpa=[];
    for(const p of ring)if(!limpa.length||Math.hypot(p[0]-limpa.at(-1)[0],p[1]-limpa.at(-1)[1])>1e-7)limpa.push(p);
    ring=baciaFechaAnel(limpa);if(ring.length<4)continue;
    let area=0;for(let i=1;i<ring.length;i++)area+=ring[i-1][0]*ring[i][1]-ring[i][0]*ring[i-1][1];
    area=Math.abs(area/2);const contem=centro?baciaDentro(centro[0],centro[1],ring):false;
    candidatas.push({ring,area,contem});
  }
  candidatas.sort((a,b)=>(b.contem-a.contem)||(b.area-a.area));
  if(!candidatas.length)return {ok:false,erro:'a interseção tocou o limite do MDT e não fechou',componentes:brutas.length};
  const ring=candidatas[0].ring,zg=ring.map(p=>{const z=sampleZbil(g,p[0],p[1]);return Number.isFinite(z)?z:NaN;}),
    dz=ring.map((p,i)=>{const zp=tinSurfaceZ(DC,p[0],p[1]);return Number.isFinite(zp)&&Number.isFinite(zg[i])?Math.abs(zp-zg[i]):0;});
  return {ok:true,ring,zg,cell:cs,valid,componentes:brutas.length,
    maxDz:dz.length?Math.max(...dz):0,metodo:'superfície completa da bacia × MDT'};
}
/* Recorte transacional de uma linha 3D. Segmentos inteiramente válidos
   preservam os vértices originais; a densificação existe apenas para achar
   cruzamentos intermediários e não infla desnecessariamente o projeto. */
function baciaRecortaLinhaNoMdt(f,g){
  if(!f?.geom||f.geom.length<2||!Array.isArray(f.zg)||f.zg.length!==f.geom.length)
    return {partes:[f],nos:[]};
  const passo=Math.max(.2,Math.min(.65,g.cs||.5)),am=[],eps=1e-9;
  for(let i=1;i<f.geom.length;i++){
    const a=f.geom[i-1],b=f.geom[i],za=+f.zg[i-1],zb=+f.zg[i],
      n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/passo));
    if(!am.length)am.push([a[0],a[1],za]);
    for(let k=1;k<=n;k++){const t=k/n;am.push([a[0]+(b[0]-a[0])*t,
      a[1]+(b[1]-a[1])*t,za+(zb-za)*t]);}
  }
  const d=p=>{const z=sampleZbil(g,p[0],p[1]);return Number.isFinite(z)?z-p[2]:NaN;},
    dentro=p=>{const q=d(p);return Number.isFinite(q)&&q>=-eps;},vals=am.map(d),
    validos=vals.filter(Number.isFinite);
  if(!validos.length)return {partes:[f],nos:[],semMdt:true};
  if(vals.every(q=>Number.isFinite(q)&&q>=-eps))return {partes:[f],nos:[]};
  if(vals.every(q=>!Number.isFinite(q)||q<-eps))return {partes:[],nos:[]};
  const raiz=(a,b,ia)=>{let lo=a.slice(),hi=b.slice();
    for(let k=0;k<36;k++){const m=[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,(lo[2]+hi[2])/2];
      if(dentro(m)===ia)lo=m;else hi=m;}
    return [(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,(lo[2]+hi[2])/2];};
  const runs=[],nos=[];let cur=dentro(am[0])?[am[0].slice()]:[];
  for(let i=1;i<am.length;i++){
    const a=am[i-1],b=am[i],da=vals[i-1],db=vals[i],ia=Number.isFinite(da)&&da>=-eps,
      ib=Number.isFinite(db)&&db>=-eps;
    if(!Number.isFinite(da)||!Number.isFinite(db)){
      if(cur.length>1)runs.push(cur);cur=[];continue;
    }
    if(ia===ib){if(ib){if(!cur.length)cur=[a.slice()];cur.push(b.slice());}continue;}
    const q=raiz(a,b,ia);nos.push(q.slice());
    if(ia){cur.push(q);if(cur.length>1)runs.push(cur);cur=[];}else cur=[q,b.slice()];
  }
  if(cur.length>1)runs.push(cur);
  const fechado=Math.hypot(f.geom[0][0]-f.geom.at(-1)[0],f.geom[0][1]-f.geom.at(-1)[1])<1e-7;
  if(fechado&&runs.length>1){const A=runs[0],B=runs.at(-1);
    if(Math.hypot(A[0][0]-B.at(-1)[0],A[0][1]-B.at(-1)[1])<=passo*1.1){
      runs[0]=B.concat(A.slice(1));runs.pop();}}
  return {nos,partes:runs.filter(q=>q.length>1).map(q=>({geom:q.map(p=>[p[0],p[1]]),
    multi:false,zg:q.map(p=>p[2]),props:{...(f.props||{})}}))};
}
function baciaInjetaNosNoLimite(ring,zg,nos,g,D,cell){
  const unicos=[];for(const p of nos||[])if(p&&p.every(Number.isFinite)&&
    !unicos.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<=1e-7))unicos.push(p);
  /* Só absorve o erro local da célula do marching. Um nó mais distante não
     pertence a esta componente e jamais deve puxar o limite por vários
     metros para fabricar uma coincidência visual. */
  const tol=Math.max(.25,(cell||g.cs||1)*2.25,(g.cs||1)*1.5),eps=1e-7;
  let maxAntes=0,fora=0;
  for(const no of unicos){let best=null;
    for(let i=1;i<ring.length;i++){
      const a=ring[i-1],b=ring[i],dx=b[0]-a[0],dy=b[1]-a[1],dd=dx*dx+dy*dy,
        t=Math.max(0,Math.min(1,dd?((no[0]-a[0])*dx+(no[1]-a[1])*dy)/dd:0)),
        q=[a[0]+dx*t,a[1]+dy*t],dist=Math.hypot(no[0]-q[0],no[1]-q[1]);
      if(!best||dist<best.dist)best={i,dist};
    }
    if(!best||best.dist>tol){fora++;continue;}maxAntes=Math.max(maxAntes,best.dist);
    const i=best.i,p=[no[0],no[1]],z=no[2];
    if(Math.hypot(ring[i-1][0]-p[0],ring[i-1][1]-p[1])<=eps){ring[i-1]=p;zg[i-1]=z;}
    else if(Math.hypot(ring[i][0]-p[0],ring[i][1]-p[1])<=eps){ring[i]=p;zg[i]=z;}
    else{ring.splice(i,0,p);zg.splice(i,0,z);}
  }
  if(ring.length){ring[ring.length-1]=ring[0].slice();zg[zg.length-1]=zg[0];}
  return {nos:unicos.length-fora,fora,maxAntes,total:unicos.length};
}
/* Uma rampa de corte acrescenta escavação à caixa existente. O cálculo do
   encontro com o MDT vale no corredor da rampa; fora dele permanece o limite
   já aprovado da caixa. Recalcular o perímetro inteiro alterava as bermas,
   inclusive ao reabrir com outra resolução de visualização do mesmo MDT. */
function baciaIntersecaoRampaLocal(D,I,g){
  const B=D.caixaSemRampa,R=D.rampa,anel=B?.tinSurface?.daylightR;
  if(D.rampaLocalVersion!==1||!R||!anel?.length||!R.corredor?.length)return I;
  const local=polygonClipping.intersection([[I.ring]],[[R.corredor]]),
    uniao=local.length?polygonClipping.union([[anel]],local):[[anel]],
    ring=baciaMaiorAnel(uniao);
  if(!ring||ring.length<4)throw new Error('O encontro local da rampa não formou um limite válido');
  const limite=(B.features||[]).find(f=>/^(?:Limite externo|Crista do corte \/ encontro com terreno)$/i
    .test(String(f.props?.TIPO||''))&&Array.isArray(f.zg));
  const zg=ring.map(q=>{
    /* O trecho original conserva também a cota original. Um preview mais
       grosso do terreno não é autorização para mudar o projeto salvo. */
    if(limite){const p=baciaProjLinha(q,limite.geom);
      if(p&&p.d<=1e-6){const a=+limite.zg[p.i-1],b=+limite.zg[p.i];
        if(Number.isFinite(a)&&Number.isFinite(b))return a+(b-a)*p.t;}}
    return sampleZbil(g,q[0],q[1]);
  });
  return {...I,ring,zg};
}
function baciaBermaOriginalPreservada(D,f){
  return D?.rampaLocalVersion===1&&!!D.rampa&&String(f?.props?.ORIGEM||'')==='Caixa'&&
    /^Berma\b/i.test(String(f?.props?.TIPO||''));
}
function baciaAplicaIntersecaoSuperficie(L,g,opt){
  opt=opt||{};const D=L&&L.tinSurface;if(!L||L.gtype!=='line'||!D)return {changed:false,ok:false};
  const Rmdt=g?{d:g}:baciaMdtDaSuperficie(L);g=g||(Rmdt&&Rmdt.d);
  if(!g)return {changed:false,ok:false,erro:'MDT da bacia não localizado'};
  let I=baciaIntersecaoSuperficieCompleta(D,g);if(!I.ok)return {changed:false,...I};
  I=baciaIntersecaoRampaLocal(D,I,g);
  const antigos=L.features||[],limAnt=antigos.find(f=>/^(?:Limite externo|Crista do corte \/ encontro com terreno)$/i
    .test(String(f.props?.TIPO||''))),base=antigos.filter(f=>f!==limAnt),out=[],nos=[];
  for(const f of base){
    const tipo=String(f.props?.TIPO||''),ehQuebra=/Fundo|Crista|Pé|Berma|Eixo da rampa|Chegada no fundo/i.test(tipo);
    if(!ehQuebra||!Array.isArray(f.zg)){out.push(f);continue;}
    /* A berma já foi cortada exatamente pelo corredor da rampa. Um segundo
       recorte global apagava trechos prontos da caixa ou mudava suas pontas. */
    const q=baciaBermaOriginalPreservada(D,f)?{partes:[f],nos:[]}:baciaRecortaLinhaNoMdt(f,g);
    out.push(...q.partes);nos.push(...q.nos);
    for(const p of q.partes)for(const ix of [0,p.geom.length-1]){
      const z=+p.zg[ix],xy=p.geom[ix],zt=sampleZbil(g,xy[0],xy[1]);
      if(Number.isFinite(z)&&Number.isFinite(zt)&&Math.abs(z-zt)<=Math.max(1e-5,(g.cs||1)*1e-6))
        nos.push([xy[0],xy[1],z]);
    }
  }
  const ring=I.ring.map(p=>p.slice()),zg=I.zg.slice(),solda=baciaInjetaNosNoLimite(ring,zg,nos,g,D,I.cell),
    props={...(limAnt?.props||{}),TIPO:limAnt?.props?.TIPO||'Limite externo',
      METODO:I.metodo||'superfície completa da bacia × MDT',NOS_SOLDADOS:solda.nos};
  out.push({geom:ring,multi:false,zg,props});L.features=out;L._tinClipRings=[ring.map(p=>p.slice())];
  D.daylightR=ring.map(p=>p.slice());D.limites=[ring.map(p=>p.slice())];D.rasterId=D.rasterId??
    ((S.rasters||[]).find(r=>r.d===g)?.id??null);D.intersecaoVersion=2;
  D.intersecaoMetodo=props.METODO;D.intersecaoNos=solda.nos;if(!D.rampa)D.cornerVersion=1;
  if(D.rampa){D.rampa.limiteUnico=ring.map(p=>p.slice());D.rampa.interseccao=ring.map(p=>p.slice());}
  L._baciaIntersecao={version:2,metodo:D.intersecaoMetodo,nos:solda.nos,fora:solda.fora,
    maxAntes:solda.maxAntes,maxDz:I.maxDz,cell:I.cell};
  if(typeof BACIA!=='undefined'&&BACIA.ultima&&(BACIA.ultima.Lv===L||BACIA.ultima.Lfinal===L)){
    BACIA.ultima.daylightR=ring.map(p=>p.slice());
    if(BACIA.ultima.rampaInfo){BACIA.ultima.rampaInfo.limiteUnico=ring.map(p=>p.slice());
      BACIA.ultima.rampaInfo.interseccao=ring.map(p=>p.slice());}
  }
  if(opt.soldar!==false)try{baciaSoldaQuebras3D(L);}catch(e){}
  return {changed:true,ok:true,ring,nos:solda.nos,fora:solda.fora,maxAntes:solda.maxAntes,
    maxDz:I.maxDz,cell:I.cell,features:out.length};
}
/* Triangulação por corte de orelhas para os pedaços pequenos que sobram do
   recorte pelo corredor da rampa. Anel aberto [x,y]; devolve trincas de
   índices locais. */
function baciaEarClip(ring){
  const pts=ring, tris=[], idx=pts.map((_,i)=>i);
  const area2=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  let A=0; for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];A+=a[0]*b[1]-b[0]*a[1];}
  const sgn=A>=0?1:-1;
  let guard=idx.length*idx.length+16;
  while(idx.length>3&&guard-->0){
    let cortou=false;
    for(let k=0;k<idx.length;k++){
      const i0=idx[(k-1+idx.length)%idx.length],i1=idx[k],i2=idx[(k+1)%idx.length];
      const a=pts[i0],b=pts[i1],c=pts[i2];
      if(sgn*area2(a,b,c)<=1e-12)continue;
      let dentro=false;
      for(const mm of idx){ if(mm===i0||mm===i1||mm===i2)continue; const q=pts[mm];
        if(sgn*area2(a,b,q)>=-1e-12&&sgn*area2(b,c,q)>=-1e-12&&sgn*area2(c,a,q)>=-1e-12){dentro=true;break;} }
      if(dentro)continue;
      tris.push([i0,i1,i2]); idx.splice(k,1); cortou=true; break;
    }
    if(!cortou)break;
  }
  if(idx.length===3)tris.push([idx[0],idx[1],idx[2]]);
  return tris;
}
/* MALHA EXATA DA CAIXA — a superfície de projeto triangulada A PARTIR DAS
   PRÓPRIAS LINHAS: fundo, pés, cristas, bermas e interseção entram como
   ARESTAS de triângulo, vértice por vértice (mesmo XYZ). Nada de grade, nada
   de chanfro: entre duas superfícies a linha de interseção é o conjunto de
   pontos comuns, e é assim que ela é construída aqui.
   - colunas: a aresta é densificada EXATAMENTE como em baciaDaylight, e cada
     coluna liga fundo → bermas → aresta → bermas externas → interseção;
   - cotas por quebra de projeto (zF+h / zA+h), idênticas às das linhas;
   - com rampa: pista e taludes viram tiras regradas (mesma diagonal da curva
     de nível de baciaContornoTaludeCota) e a caixa é recortada no corredor,
     com os vértices novos pousados na superfície via baciaCotaEng — a mesma
     função que gerou a crista do talude (encontro).                        */
async function baciaMalhaExata(D,g){
  if(D.encaixeExtravasor?.modelos.length)return encaixeExtravasor.malha(D,g);
  if(D.rampa?.cutMask){
    await ensurePolyClip();
    const rim=D.daylightRSemRampa,salva=D.caixaSemRampa;
    let base;
    if(salva?.features?.length&&salva.tinSurface){
      // As cotas das quebras (fundo, crista, bermas e encontro com o MDT)
      // pertencem à caixa salva. Construa a malha no seu próprio sistema XY,
      // inclusive quando apenas a prévia do MDT está disponível neste aparelho.
      const camada={gtype:'line',crs:S.workCRS,tinSurface:salva.tinSurface,
        features:salva.features.filter(encaixeExtravasor.deObra)};
      const t=tinQuebrasDaCaixa(camada,null,D.cs);
      if(t){
        const m=await tinMalhaExata(t.xs,t.ys,t.zs,t.triangles,0,[rim],false,true);
        if(m?.exactClip&&m.indices.length)base=m;
      }
    }
    base??=await baciaMalhaExata({...D,rampa:null,daylightR:rim,limites:[rim]},g);
    // A rampa parte da cota do fundo e só sobe. Um triângulo entre estacas
    // pode invadir o piso em planta, mas nenhum aterro faz parte do corte.
    const corte=polygonClipping.difference(D.rampa.cutMask,[[D.fundoR]]);
    return corte.length?boxJunction.clippedMesh(base,{...D.rampa,cutMask:corte}):base;
  }
  const p=Object.assign({},D.p,{g}), ctr=(D.ctr||[0,0]).slice();
  const zA=+D.zAresta, zF=+D.zFundo;
  const fecha=r=>{const q=(r||[]).map(c=>[c[0],c[1]]);
    if(q.length&&Math.hypot(q[0][0]-q[q.length-1][0],q[0][1]-q[q.length-1][1])>1e-8)q.push(q[0].slice());
    return q;};
  const arestaR=fecha(D.arestaR), fundoR=fecha(D.fundoR);
  if(arestaR.length<4||fundoR.length<4||!isFinite(zA)||!isFinite(zF))return null;
  const tanI=Math.tan(p.angInt*Math.PI/180), tanC=Math.tan(p.angCorte*Math.PI/180);
  const dTot=baciaTaludeDistParaH(p.P,tanI,p);
  const R=D.rampa, temRampa=!!(R&&Array.isArray(R.corredor)&&R.corredor.length>2);
  if(temRampa) await ensurePolyClip();
  const corredor=temRampa?fecha(R.corredor):null;
  const limite=fecha((D.limites&&D.limites[0])||D.daylightR||arestaR);

  const pos=[],idx=[];
  const V=(x,y,z)=>{pos.push(x,y,z);return (pos.length/3)-1;};
  const T=(a,b,c)=>{ if(a!==b&&b!==c&&a!==c) idx.push(a,b,c); };

  // ---------- colunas: densificação idêntica à de baciaDaylight ----------
  const cell=Math.max(0.5,g.cs||1);
  /* A linha de interseção já foi calculada pela superfície completa da obra.
     Recalculá-la aqui pelo antigo lançamento radial fazia o 3D usar OUTRO
     contorno: em planta parecia soldado, mas a malha terminava vários metros
     antes/depois das cristas e pés. A malha e o terreno passam a consumir o
     mesmo anel XYZ persistido em tinSurface. */
  const dayRing=fecha(R?.sections?D.daylightRSemRampa:(D.daylightR&&D.daylightR.length>2)?D.daylightR:
    ((D.limites&&D.limites[0]&&D.limites[0].length>2)?D.limites[0]:
      baciaDaylight(arestaR,ctr,g,arestaR.map(()=>zA),p)));
  const dens=[],feet=[]; const m=arestaR.length-1;
  for(let i=0;i<m;i++){
    const A=arestaR[i],B=arestaR[i+1];
    const L=Math.hypot(B[0]-A[0],B[1]-A[1]);
    const nSub=Math.max(2,Math.ceil(L/cell));
    for(let s=0;s<nSub;s++){const t=s/nSub;dens.push([A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t]);
      if(fundoR.length===arestaR.length){const u=fundoR[i],v=fundoR[i+1];feet.push([u[0]+t*(v[0]-u[0]),u[1]+t*(v[1]-u[1])]);}}
  }
  const nCol=dens.length;
  const zDayEm=c=>{
    if(baciaDistRing(c[0],c[1],arestaR)<=1e-6)return zA;
    const z2=sampleZbil(g,c[0],c[1]);return isFinite(z2)?z2:zA;};

  // ---------- FUNDO: leque plano em zF ----------
  {
    const pts=fundoR.slice(0,-1),vertices=pts.map(q=>V(...q,zF));
    for(const [a,b,c] of baciaEarClip(pts))T(vertices[a],vertices[b],vertices[c]);
  }

  // ---------- quebras internas de projeto (iguais às linhas) ----------
  const nBInt=baciaUsaBermas(p,p.P)?Math.floor((p.P-1e-7)/p.talH):0;
  const quebInt=[{dF:0,z:zF}];                                    // pé (fundo)
  for(let k=1;k<=nBInt;k++){const h=k*p.talH,dPe=h/tanI+(k-1)*p.bermW;
    quebInt.push({dF:dPe,z:zF+h},{dF:dPe+p.bermW,z:zF+h});}
  quebInt.push({dF:dTot,z:zA});                                   // aresta (crista interna)

  const parede=[];                                                // [ia,ib,ic] p/ recorte
  const costura=(A,B)=>{
    let i=0,j=0;
    while(i<A.length-1||j<B.length-1){
      const podeA=i<A.length-1, podeB=j<B.length-1;
      const usaA=!podeB?true:(!podeA?false:(A[i+1].t<=B[j+1].t));
      if(usaA){parede.push([A[i].vi,B[j].vi,A[i+1].vi]);i++;}
      else{parede.push([A[i].vi,B[j].vi,B[j+1].vi]);j++;}
    }
  };

  // ---------- banda INTERNA (aresta → fundo): colunas densificadas ----------
  const colInt=[];
  for(let i=0;i<nCol;i++){
    const Q=dens[i];
    const F2=feet[i]||baciaPontoMaisProximoRing(Q,fundoR)||Q;

    const pontos=[];
    quebInt.forEach(qb=>{
      const dA=dTot-qb.dF;
      const t=dTot>0?dA/dTot:0;const P2=[Q[0]+(F2[0]-Q[0])*t,Q[1]+(F2[1]-Q[1])*t];
      pontos.push({x:P2[0],y:P2[1],z:qb.z,t:qb.dF});
    });
    pontos.sort((a,b)=>a.t-b.t);
    colInt.push(pontos.map(q=>({vi:V(q.x,q.y,q.z),t:q.t})));
  }
  for(let i=0;i<nCol;i++) costura(colInt[i],colInt[(i+1)%nCol]);

  // ---------- banda EXTERNA (aresta → interseção): UMA coluna POR VÉRTICE
  //            do daylight, com a MESMA âncora e a MESMA margem das linhas
  //            de berma (baciaCriaSimbolos): q = pé da normal do vértice
  //            do daylight na crista; pontos a dAlvo ao longo de (d−q). ----
  const nDay=dayRing.length-1;
  const innerContact=!temRampa&&dayRing.some(q=>boxCorner.signed(arestaR,...q)<-1e-6);
  const zDayTodos=[];for(let i=0;i<nDay;i++)zDayTodos.push(sampleZbil(g,dayRing[i][0],dayRing[i][1]));
  const hExtGlobal=Math.max(0,Math.max(...zDayTodos.filter(Number.isFinite))-zA);
  const temBermaExt=baciaUsaBermas(p,hExtGlobal)&&p.bermOn!==false;
  const nKExt=temBermaExt?Math.floor((hExtGlobal-1e-7)/p.talH):0;
  const colExt=[];
  for(let i=0;i<nDay;i++){
    let d2=dayRing[i];
    const q=baciaPontoMaisProximoRing(d2,arestaR);
    if(innerContact&&boxCorner.signed(arestaR,...d2)<0)d2=q;
    const zt=zDayTodos[i];
    const Lc=q?Math.hypot(d2[0]-q[0],d2[1]-q[1]):0;
    const pontos=[];
    if(q&&Lc>1e-9&&isFinite(zt)){
      const ux=(d2[0]-q[0])/Lc,uy=(d2[1]-q[1])/Lc;
      pontos.push({x:q[0],y:q[1],z:zA,t:0});
      const bbM=baciaBermaBoca(p);
      if(bbM>0&&Lc>bbM+1e-6)pontos.push({x:q[0]+ux*bbM,y:q[1]+uy*bbM,z:zA,t:bbM});
      for(let k=1;k<=nKExt;k++){
        const h=k*p.talH;
        for(const bw of [0,p.bermW]){
          const dAlvo=baciaBermaBoca(p)+h/tanC+(k-1)*p.bermW+bw;
          const margem=Math.min(zt-zA-h,Lc-dAlvo);
          if(margem>=-1e-6)pontos.push({x:q[0]+ux*dAlvo,y:q[1]+uy*dAlvo,z:zA+h,t:dAlvo});
        }
      }
      pontos.push({x:d2[0],y:d2[1],z:zDayEm(d2),t:Lc});
    }else{
      const b=q||d2;
      pontos.push({x:b[0],y:b[1],z:zA,t:0},{x:d2[0],y:d2[1],z:zDayEm(d2),t:1e-6});
    }
    colExt.push(pontos.map(pp=>({vi:V(pp.x,pp.y,pp.z),t:pp.t})));
  }
  for(let i=0;i<nDay;i++) costura(colExt[i],colExt[(i+1)%nDay]);

  // ---------- recorte pelo corredor da rampa + superfícies da rampa ----------
  if(!temRampa){ parede.forEach(t3=>T(t3[0],t3[1],t3[2])); }
  else{
    const dentroCor=(x,y)=>baciaDentro(x,y,corredor);
    const zSup=(x,y)=>{const zt=sampleZbil(g,x,y);
      const zc=baciaCotaEng(x,y,ctr,p,fundoR,arestaR,dayRing,zF,zA,Number.isFinite(zt)?zt:Infinity);
      return (zc!=null&&isFinite(zc))?zc:(isFinite(zt)?zt:zF);};
    parede.forEach(t3=>{
      const P3=t3.map(vi=>[pos[3*vi],pos[3*vi+1]]);
      const ins=P3.map(q=>dentroCor(q[0],q[1]));
      const cen=[(P3[0][0]+P3[1][0]+P3[2][0])/3,(P3[0][1]+P3[1][1]+P3[2][1])/3];
      if(!ins[0]&&!ins[1]&&!ins[2]&&!dentroCor(cen[0],cen[1])){T(t3[0],t3[1],t3[2]);return;}
      if(ins[0]&&ins[1]&&ins[2])return;                            // todo dentro: sai
      let rec=null;
      try{rec=polygonClipping.difference([[P3.concat([P3[0]])]],[[corredor]]);}catch(e){rec=null;}
      if(!rec){T(t3[0],t3[1],t3[2]);return;}
      mpToFeatures(rec).forEach(f=>{
        const rings=(f.multi&&Array.isArray(f.geom[0]&&f.geom[0][0]))?f.geom:[f.geom];
        rings.forEach(ring=>{
          const ab=ring.slice(); if(ab.length>1&&Math.hypot(ab[0][0]-ab[ab.length-1][0],ab[0][1]-ab[ab.length-1][1])<1e-9)ab.pop();
          if(ab.length<3)return;
          const vis=ab.map(q=>{
            for(let k2=0;k2<3;k2++){ if(Math.hypot(q[0]-P3[k2][0],q[1]-P3[k2][1])<1e-9)return t3[k2]; }
            return V(q[0],q[1],zSup(q[0],q[1]));                   // novo nó: pousa na superfície da caixa
          });
          baciaEarClip(ab).forEach(tt=>T(vis[tt[0]],vis[tt[1]],vis[tt[2]]));
        });
      });
    });
    if(R.sections){
      for(let i=1;i<R.sections.length;i++)boxAlignment.visitFacets(R,i,(a,b,c)=>T(V(...a),V(...b),V(...c)));
      return {positions:new Float64Array(pos),indices:idx};
    }
    // ---- pista e taludes: mesmas funções e mesma diagonal das linhas ----
    const dirO=R.dirO.slice(),hw=(+R.hw)||((+R.largura||0)/2),decl=+R.ir||((+R.P||1)/Math.max(1e-6,+R.rampaLen||1));
    const perp=(R.perp&&R.perp.slice())||[-dirO[1],dirO[0]];
    const pF=R.pFundo.slice(), sE=+R.sLeft||+R.rampaLen, sD=+R.sRight||+R.rampaLen;
    const tolSolda=Math.max(.05,Math.min(2,(g.cs||1)*.75));
    const peE=[pF[0]+perp[0]*hw,pF[1]+perp[1]*hw], peD=[pF[0]-perp[0]*hw,pF[1]-perp[1]*hw];
    const angulo=baciaAnguloRampaGravado(R,p);
    const talE=baciaRampaTaludeLateral(g,p,ctr,fundoR,arestaR,dayRing,zF,zA,pF,dirO,perp,+1,hw,decl,sE,angulo);
    const talD=baciaRampaTaludeLateral(g,p,ctr,fundoR,arestaR,dayRing,zF,zA,pF,dirO,perp,-1,hw,decl,sD,angulo);
    [[talE,peE],[talD,peD]].forEach(([tal,pe0])=>{
      tal.pe[0]=pe0.slice(); tal.zp[0]=zF;
      tal.encontro[0]=pe0.slice(); tal.ze[0]=zF;                   // crista nasce no pé (como a linha)
      [[tal.pe,tal.zp],[tal.encontro,tal.ze]].forEach(([geo,zz])=>{
        const j=geo.length-1,b=baciaProjLinha(geo[j],limite);
        if(b&&b.d<=tolSolda){geo[j]=[b.p[0],b.p[1]];
          const zl=sampleZbil(g,b.p[0],b.p[1]); if(Number.isFinite(zl))zz[j]=zl;}
      });
      const n2=Math.min(tal.pe.length,tal.encontro.length)-1;
      /* Recorta cada triângulo do talude AO corredor: quadriláteros torcidos
         (encontro escalando a parede) varrem fora da faixa e passariam por
         baixo das linhas da caixa. Vértices novos interpolam z NO PLANO do
         próprio triângulo (a superfície do talude não muda dentro da faixa). */
      const triTal=(A3,B3,C3)=>{
        const dentro=[A3,B3,C3].map(v=>baciaDentro(v[0],v[1],corredor));
        if(dentro[0]&&dentro[1]&&dentro[2]){T(V(...A3),V(...B3),V(...C3));return;}
        const den=(B3[1]-C3[1])*(A3[0]-C3[0])+(C3[0]-B3[0])*(A3[1]-C3[1]);
        const zNo=(x,y)=>{
          if(Math.abs(den)<1e-12)return (A3[2]+B3[2]+C3[2])/3;
          const w1=((B3[1]-C3[1])*(x-C3[0])+(C3[0]-B3[0])*(y-C3[1]))/den,
                w2=((C3[1]-A3[1])*(x-C3[0])+(A3[0]-C3[0])*(y-C3[1]))/den;
          return w1*A3[2]+w2*B3[2]+(1-w1-w2)*C3[2];};
        let rec=null;
        try{rec=polygonClipping.intersection([[[A3,B3,C3,A3].map(v=>[v[0],v[1]])]],[[corredor]]);}
        catch(e){rec=null;}
        if(!rec){T(V(...A3),V(...B3),V(...C3));return;}
        mpToFeatures(rec).forEach(f=>{
          const rings=(f.multi&&Array.isArray(f.geom[0]&&f.geom[0][0]))?f.geom:[f.geom];
          rings.forEach(ring=>{
            const ab=ring.slice();
            if(ab.length>1&&Math.hypot(ab[0][0]-ab[ab.length-1][0],ab[0][1]-ab[ab.length-1][1])<1e-9)ab.pop();
            if(ab.length<3)return;
            const vis=ab.map(q2=>V(q2[0],q2[1],zNo(q2[0],q2[1])));
            baciaEarClip(ab).forEach(tt=>T(vis[tt[0]],vis[tt[1]],vis[tt[2]]));
          });
        });
      };
      for(let i2=0;i2<n2;i2++){                                    // diagonal (a,b,c)+(a,c,d)
        const a=[tal.pe[i2][0],tal.pe[i2][1],tal.zp[i2]],
              b=[tal.pe[i2+1][0],tal.pe[i2+1][1],tal.zp[i2+1]],
              c=[tal.encontro[i2+1][0],tal.encontro[i2+1][1],tal.ze[i2+1]],
              d3=[tal.encontro[i2][0],tal.encontro[i2][1],tal.ze[i2]];
        triTal(a,b,c);triTal(a,c,d3);
      }
    });
    const colE=talE.pe.map((q,i2)=>({vi:V(q[0],q[1],talE.zp[i2]),t:i2/(talE.pe.length-1)}));
    const colD=talD.pe.map((q,i2)=>({vi:V(q[0],q[1],talD.zp[i2]),t:i2/(talD.pe.length-1)}));
    let i2=0,j2=0;
    while(i2<colE.length-1||j2<colD.length-1){
      const pa=i2<colE.length-1,pb=j2<colD.length-1;
      const ua=!pb?true:(!pa?false:(colE[i2+1].t<=colD[j2+1].t));
      if(ua){T(colE[i2].vi,colD[j2].vi,colE[i2+1].vi);i2++;}
      else{T(colE[i2].vi,colD[j2].vi,colD[j2+1].vi);j2++;}
    }
  }
  if(!idx.length)return null;
  const mesh={positions:new Float64Array(pos),indices:idx};
  if(innerContact){
    await ensurePolyClip();
    return boxJunction.clippedMesh(mesh,null,[[dayRing]],(x,y)=>sampleZbil(g,x,y));
  }
  return mesh;
}
/* CORTE DA CAIXA NO 3D: liga o furo do terreno na linha de interseção.
   O MDT que gerou a caixa passa a apontar (limId) para a camada da caixa;
   no 3D, papel 'terreno' FURA a malha exatamente nesse anel e a superfície
   de projeto — contida no MESMO anel — encaixa na abertura, com as duas
   bordas soldadas na cota do terreno. Não altera papel, aparência 2D nem
   camadas que já não sejam terreno. */
function baciaLigaFuroTerreno(g,L){
  if(!g||!L)return null;
  const r=(S.rasters||[]).find(x=>x&&x.d===g)||
          (S.rasters||[]).find(x=>x&&x.d&&x.d.z===g.z);
  if(!r)return null;
  r._v3=r._v3||{papel:'terreno',cor:'#b5651d',limId:''};
  if(r._v3.papel!=='terreno')return null;      // só fura terreno; projeto/cava ficam como estão
  if(String(r._v3.limId||'')!==String(L.id)){
    r._v3.limId=L.id;
    try{cmdLog('3D: o terreno "'+r.name+'" será cortado na linha de interseção da caixa ("'+L.name+'")','info');}catch(e){}
  }
  try{if(typeof refresh3DPanel==='function'&&document.getElementById('v3dRas'))refresh3DPanel();}catch(e){}
  try{if(typeof v3Auto==='function')v3Auto();}catch(e){}
  return r;
}
/* gera a bacia a partir da BOCA (anel fechado no CRS de trabalho, no terreno):
   - talude INTERNO (angInt) desce da boca ao fundo → offset p/ dentro = P/tan(angInt)
   - talude de CORTE (angCorte) sobe da boca ao terreno → offset p/ fora, com a
     interseção real na superfície (linha de borda/daylight)
   - rampa de acesso desce de uma borda até o fundo
   Gera as feições 3D (fundo, boca, borda/daylight, rampa) com cotas.          */
function baciaGeraBoca(bocaR, p, ctr){
  const g=p.g, crs=S.workCRS;
  // garante anel fechado
  if(Math.hypot(bocaR[0][0]-bocaR[bocaR.length-1][0], bocaR[0][1]-bocaR[bocaR.length-1][1])>1e-6)
    bocaR=bocaR.concat([bocaR[0].slice()]);
  // centro (se não veio): média dos vértices
  if(!ctr){ let sx=0,sy=0,n=bocaR.length-1; for(let i=0;i<n;i++){sx+=bocaR[i][0];sy+=bocaR[i][1];} ctr=[sx/n,sy/n]; }
  // O retângulo informado é a ARESTA SUPERIOR da caixa (topo dos taludes internos),
  // numa COTA ÚNICA. A caixa é geometria perfeita; a "boca" é o rebatimento dessa
  // aresta no terreno (linha de daylight do talude de corte).
  const zArestaAmostra = boxCorner.levels(bocaR,g);
  const zValid = zArestaAmostra.filter(v=>isFinite(v));
  if(!zValid.length){ toast('A caixa caiu fora do MDT — reposicione'); return; }
  // aresta na cota do ponto MAIS BAIXO do terreno sob a aresta. Assim o fundo
  // (zAresta − P) fica sempre abaixo do terreno em todo o perímetro → é SEMPRE
  // CORTE. Onde o terreno é mais alto que a aresta, o talude de corte sobe até
  // encontrá-lo (boca/daylight se afasta); em terreno plano, boca = aresta.
  const zAresta = Math.min(...zValid);
  const zFundo = zAresta - p.P;
  const arestaR = bocaR;                                    // o retângulo é a aresta superior

  // ---- FUNDO: offset p/ DENTRO da aresta pelo talude interno ----
  const offInt = baciaTaludeDistParaH(p.P,Math.tan(p.angInt*Math.PI/180),p);
  let fundoR = bufferPoligono(arestaR, -offInt, false, 8) || arestaR.slice();
  const aFundo = baciaArea(fundoR);
  const featFundo={geom:fundoR, multi:false, zg:fundoR.map(()=>zFundo),
    props:{TIPO:'Fundo / pé do talude interno', COTA_FUNDO:+zFundo.toFixed(2), AREA_M2:+aFundo.toFixed(1)}};

  // ---- ARESTA SUPERIOR: o retângulo perfeito, todo na cota zAresta ----
  const featAresta={geom:arestaR, multi:false, zg:arestaR.map(()=>zAresta),
    props:{TIPO:'Crista interna / pé do corte', COTA_MIN:+zAresta.toFixed(2), PROF_M:+p.P.toFixed(2), AREA_M2:+baciaArea(arestaR).toFixed(1)}};

  // ---- BOCA / DAYLIGHT: talude de corte sobe da aresta (zAresta) até o terreno ----
  // para cada vértice da aresta, marcha para fora; a cota do corte sobe com tan(angCorte)
  // a partir de zAresta; o daylight é onde essa cota alcança o terreno.
  const zgAresta = arestaR.map(()=>zAresta);
  let daylight = baciaDaylight(arestaR, ctr, g, zgAresta, p);

  const feats=[featFundo, featAresta];
  if(daylight && daylight.length>=3){
    feats.push({geom:daylight, multi:false, zg:daylight.map(c=>{
      /* onde a interseção ENCOSTA na aresta (terreno ≤ cota da aresta), a
         linha PASSA PELA CRISTA: cota exata zAresta, e não a reamostra do
         MDT — é isso que solda interseção e crista no mesmo nó em 3D */
      if(baciaDistRing(c[0],c[1],arestaR)<=1e-6) return zAresta;
      const z=sampleZbil(g,c[0],c[1]);return isFinite(z)?z:zAresta;}),
      props:{TIPO:'Crista do corte / encontro com terreno', AREA_M2:+baciaArea(daylight).toFixed(1)}});
  }

  // ---- RAMPA de acesso: NÃO gera aqui. Após a caixa, o usuário toca o ponto
  //      onde a rampa deve chegar no fundo (baciaArmaRampa). ----
  const nBacia=1+(S.layers||[]).filter(l=>/^Bacia de retenção(?:\s+\d+)?(?:\s+—\s+linhas)?$/i.test(l.name||'')).length;
  const Lv=addLayer({treeDestination:p.treeDestination??destinoNaArvore(),sourceLayer:(S.rasters||[]).find(r=>r.d===g||r.d?.z===g.z),name:'Bacia de retenção '+String(nBacia).padStart(2,'0')+' — linhas', gtype:'line', crs, features:feats,
    fields:[{name:'TIPO',type:'C',length:50,decimal:0},{name:'COTA_MIN',type:'N',length:10,decimal:2},
            {name:'COTA_FUNDO',type:'N',length:10,decimal:2},{name:'PROF_M',type:'N',length:8,decimal:2},
            {name:'AREA_M2',type:'N',length:14,decimal:1},{name:'DECL_PCT',type:'N',length:8,decimal:1},
            {name:'LARG_M',type:'N',length:8,decimal:1},{name:'COMP_M',type:'N',length:10,decimal:1},
            {name:'COTA_TOPO',type:'N',length:10,decimal:2}],
    color:'#c25b1a'});
  const ext=baciaDimensionaExtravasor(p.extravasor,zAresta,zFundo);
  p.extravasor=ext;
  if(Lv){
    Lv.fill=0;if(Lv.sym){Lv.sym.fill=0;Lv.sym.weight=Math.max(2,+Lv.sym.weight||2);}
    /* A descrição analítica nasce junto com a caixa, antes mesmo de rampa e
       raster. Assim o Memorial da Caixa consegue listar e documentar todas
       as caixas do projeto, não apenas a última que recebeu uma rampa. */
    Lv.tinSurface={
      kind:'bacia-rampa-v1',cs:g.cs||1,ctr:ctr.slice(),
      rasterId:(S.rasters||[]).find(r=>r.d===g)?.id??(S.hidro?.dem===g?'hidro':null),
      p:{P:p.P,angInt:p.angInt,angCorte:p.angCorte,bermOn:!!p.bermOn,
        talH:p.talH,bermW:p.bermW,bermMinH:p.bermMinH,talSym:false,bermBoca:baciaBermaBoca(p),
        C:p.C,L:p.L,ang:p.ang,extravasor:ext},
      fundoR:fundoR.map(q=>q.slice()),arestaR:arestaR.map(q=>q.slice()),
      daylightR:((daylight&&daylight.length>=3)?daylight:arestaR).map(q=>q.slice()),
      zFundo,zAresta,
      limites:[((daylight&&daylight.length>=3)?daylight:arestaR).map(q=>q.slice())],
      rampa:null,extravasor:ext
    };
    /* Substitui o envelope radial pela interseção da superfície completa,
       antes de gerar bermas/símbolos. Todas as linhas seguintes já nascem
       recortadas no mesmo anel que comandará o 3D. */
    const interSup=baciaAplicaIntersecaoSuperficie(Lv,g,{soldar:false});
    if(interSup.ok)daylight=interSup.ring.map(q=>q.slice());
    else cmdLog('Bacia: não foi possível fechar a interseção por superfície ('+
      (interSup.erro||'sem contato')+'); mantido o contorno radial de segurança','avisa');
    try{ drawLayer(Lv); }catch(e){}
  }
  /* Mantém as linhas de engenharia (pés, cristas e bordas de berma), mas
     força talSym=false para retirar SOMENTE os pequenos traços decorativos
     conhecidos como cílios/dentes de talude. */
  if(Lv){
    try{
      const linhas=baciaFeicoesSimbolos({...p,talSym:false},arestaR,fundoR,
        daylight&&daylight.length>=3?daylight:arestaR,zAresta,zFundo,null);
      for(const f of linhas){f.props.ORIGEM='Caixa';Lv.features.push(f);}
    }catch(e){console.warn('Linhas de berma da caixa',e);}
  }
  /* As bermas são calculadas depois da superfície principal; passa a camada
     completa uma segunda vez pelo mesmo recorte para que também os extremos
     dessas novas breaklines virem nós do anel de interseção. */
  if(Lv){
    const finalSup=baciaAplicaIntersecaoSuperficie(Lv,g);
    if(finalSup.ok)daylight=finalSup.ring.map(q=>q.slice());
    try{drawLayer(Lv);}catch(e){}
  }
  const out=document.getElementById('bcOut');
  if(out) out.innerHTML='<b>Bacia criada</b><br>'+
    'Aresta sup. '+baciaArea(arestaR).toFixed(0)+' m² · fundo '+aFundo.toFixed(0)+' m² (cota '+zFundo.toFixed(2)+' m, prof '+p.P+' m abaixo da menor cota)<br>'+
    'Talude interno '+p.angInt+'° (aresta→fundo) · corte '+p.angCorte+'° (aresta→terreno)'+
    (baciaBermaBoca(p)>0?' · berma na boca '+baciaBermaBoca(p)+' m':'')+
    (baciaUsaBermas(p,p.P)? ' · bermas a cada '+p.talH+' m, largura '+p.bermW+' m':'')+
    (daylight&&daylight.length>=3? ' · boca/daylight '+baciaArea(daylight).toFixed(0)+' m²':' · boca = aresta (terreno plano)')+
    (ext&&ext.ok?'<br><b>Extravasor:</b> '+esc(ext.descricao)+' · Q '+ext.Q.toFixed(3)+' m³/s · H '+ext.H.toFixed(2)+' m':'')+
    '<br><span style="color:var(--ink-dim)">Uma única camada linear 3D: anéis fechados e linhas abertas com cotas.</span>';
  toast('Bacia de retenção criada');
  refreshUI();
  // guarda a geometria desta bacia para gerar o MDT cortado depois
  BACIA.ultima={
    Lv, g, ctr, p,
    fundoR: fundoR.concat([fundoR[0]]),
    arestaR: arestaR.slice(),                    // já fechado
    daylightR: (daylight&&daylight.length>=3)? daylight.slice() : arestaR.slice(),
    zFundo, zAresta, rampaInfo:null, Lsim:null,
    _baseDaylightR:((daylight&&daylight.length>=3)?daylight:arestaR).map(q=>q.slice()),
    _baseState:baciaCapturaEstadoBase(Lv)
  };
  baciaAtualizaBotaoMDT();
  // CORTE NO 3D: o terreno passa a ser furado na linha de interseção desta
  // caixa (a superfície de projeto/TIN, contida no mesmo anel, encaixa nele).
  try{ baciaLigaFuroTerreno(g,Lv); }catch(e){}
  if(p.comandosIndependentes){BACIA.params=null;BACIA.fase=null;if(S.tool==='bacia')setTool('select');}
  // A rampa NÃO é armada automaticamente: o usuário decide onde ela entra
  // olhando a caixa já desenhada, pelo botão "Indicar chegada da rampa".
  if(!p.comandosIndependentes&&!(p.rampaOn && p.rampaW>0 && p.rampaI>0)){
    try{ baciaEncadeiaExtravasor(); }catch(e){}   // sem rampa, o extravasor é o passo imediato
  }
  if(p.rampaOn && p.rampaW>0 && p.rampaI>0)
    cmdLog('Caixa pronta — use "⛰ Indicar chegada da rampa" para posicionar a rampa','info');
}
function baciaClonaDados(v){
  if(v==null)return v;
  try{return JSON.parse(JSON.stringify(v));}catch(e){return v;}
}
/* Estado transacional da caixa sem rampa. Relocar e limpar restauram
   exatamente esta geometria, em vez de tentar desfazer a união por filtros. */
// As rampas substituem as linhas e a superfície na própria camada da caixa.
// Guardar os objetos anteriores também conserva as referências usadas pelo histórico CAD.
function baciaAntesDaRampa(U){
  const L=U.Lv;
  const chaves=['name','visible','gtype','features','fields','tinSurface','_tinClipRings','_baciaIntersecao','_baciaTopoVersion'];
  const antes=Object.fromEntries(chaves.filter(k=>Object.hasOwn(L,k)).map(k=>[k,L[k]]));
  return {t:'boxramp',project:S.projectId,L,antes,chaves,
    trabalho:{...U,p:{...U.p}},indiceAuxiliar:S.layers.indexOf(U.Lsim),
    indicePilha:(S.stack||[]).indexOf('L:'+U.Lsim?.id),
    limites:(S.rasters||[]).map(r=>({r,valor:r._v3?.limId,tinha:r._v3&&Object.hasOwn(r._v3,'limId')})),
    mensagem:document.getElementById('bcOut')?.innerHTML};
}

function baciaRegistraRampa(acao,descricao,saidasAplicadas=false){
  const {L}=acao,D=L.tinSurface;
  if(acao.project!==S.projectId||!S.layers.includes(L))return;
  if(!saidasAplicadas&&rainOpenings(D).some(o=>o.pos&&o.dir)){
    rainStoreOpenings(L,rainOpenings(D));drawLayer(L);
  }
  acao.descricao=descricao;
  acao.depois={rampa:D.rampa,nome:L.name,visivel:L.visible,
    saidas:JSON.stringify([D.extravasores,D.extravasor,L.features.filter(f=>f.props?.ORIGEM==='Extravasor')]),
    chuva:JSON.stringify(D.chuvaCritica)};
  acao.limites=acao.limites.filter(({r,valor})=>String(r._v3?.limId)===String(L.id)&&String(valor)!==String(L.id));
  undoPush(acao);
}

function baciaDesfazRampa(acao){
  const {L,antes,depois}=acao,D=L.tinSurface;
  if(acao.project!==S.projectId||!S.layers.includes(L)||!D||
     (D.rampa!==depois.rampa&&JSON.stringify(D.rampa??null)!==JSON.stringify(depois.rampa??null))){
    S.undo.pop();toast('A caixa ou a rampa deste comando foi substituída.');return;
  }
  if(!canEditLayer(L,true))return;
  const saidas=L.features.filter(f=>f.props?.ORIGEM==='Extravasor');
  const mudouSaida=JSON.stringify([D.extravasores,D.extravasor,saidas])!==depois.saidas;
  const selecao=S.selFeat;
  const feicao=(selecao?.layer===L||selecao?.layerId===L.id)?L.features[selecao.idx]:null;
  const campos=L.fields,nome=L.name,visivel=L.visible;
  for(const k of acao.chaves){
    if(Object.hasOwn(antes,k))L[k]=antes[k];else delete L[k];
  }
  if(nome!==depois.nome)L.name=nome;
  if(visivel!==depois.visivel)L.visible=visivel;
  if(mudouSaida){
    L.features=L.features.filter(f=>f.props?.ORIGEM!=='Extravasor').concat(saidas);
    L.tinSurface={...L.tinSurface,p:{...L.tinSurface.p,extravasor:D.extravasor},extravasor:D.extravasor,extravasores:D.extravasores};
    L.fields=[...(L.fields||[]),...(campos||[]).filter(c=>!L.fields?.some(f=>f.name===c.name))];
  }
  if(JSON.stringify(D.chuvaCritica)!==depois.chuva)L.tinSurface.chuvaCritica=D.chuvaCritica;
  if(feicao){
    const indice=L.features.indexOf(feicao);
    if(indice>=0)selecao.idx=indice;
    else {S.selFeat=null;clearVertices();highlightSel();}
  }
  const aux=acao.trabalho.Lsim;
  if(aux&&acao.indiceAuxiliar>=0&&!S.layers.includes(aux)){
    S.layers.splice(acao.indiceAuxiliar,0,aux);
    if(acao.indicePilha>=0&&S.stack&&!S.stack.includes('L:'+aux.id))S.stack.splice(acao.indicePilha,0,'L:'+aux.id);
    drawLayer(aux);
  }
  for(const {r,valor,tinha} of acao.limites)if(S.rasters.includes(r)&&String(r._v3?.limId)===String(L.id)){
    if(tinha)r._v3.limId=valor;else delete r._v3.limId;
  }
  S.undo.pop();
  if(BACIA.ultima?.Lv===L){
    BACIA.ultima={...acao.trabalho,p:{...acao.trabalho.p}};
    if(mudouSaida){BACIA.ultima.extravasorInfo=D.extravasor;BACIA.ultima.p.extravasor=D.extravasor;}
    const out=document.getElementById('bcOut');if(out&&acao.mensagem!=null)out.innerHTML=acao.mensagem;
    boxWorks.refreshResults(BACIA.ultima);baciaAtualizaBotaoMDT();
    if(['extravasores','rampa'].includes(boxWorks.activeMode()))boxWorks.syncBox(false);
  }
  if(mudouSaida&&rainOpenings(L.tinSurface).some(o=>o.pos&&o.dir))rainStoreOpenings(L,rainOpenings(L.tinSurface));
  if(acao.rampaApagada)encaixeExtravasor.atualizarAposObra(L);
  else if(!mudouSaida&&L.tinSurface.encaixeExtravasor)encaixeExtravasor.atualizarProdutos(L);
  drawLayer(L);refreshUI();zApply();
  if(S._view==='v3d'&&typeof v3Auto==='function')v3Auto();
  window.GeoMineSessionAutosave?.markDirty('Desfazer '+acao.descricao);
  toast('Desfeito: '+acao.descricao+' · '+L.name);
}

function baciaCapturaEstadoBase(L){
  if(!L)return null;
  return {
    name:L.name,gtype:L.gtype,features:baciaClonaDados(L.features||[]),
    fields:baciaClonaDados(L.fields||[]),color:L.color,weight:L.weight,fill:L.fill,
    sym:baciaClonaDados(L.sym||null),tinSurface:baciaClonaDados(L.tinSurface||null),
    clip:baciaClonaDados(L._tinClipRings||null)
  };
}
/* A caixa anterior à rampa também precisa sobreviver ao arquivo do projeto.
   Retirar as linhas da rampa da geometria final não recompõe os trechos
   recortados. Projetos antigos são reconstruídos pela receita já gravada,
   usando os mesmos anéis/cotas e a mesma rotina de bermas da geração. */
function baciaBaseSemRampa(L,g){
  L=encaixeExtravasor.camadaBase(L);
  const D=L&&L.tinSurface;if(!D)return null;
  if(D.caixaSemRampa?.features&&D.caixaSemRampa?.tinSurface)
    return baciaClonaDados(D.caixaSemRampa);
  if(!D.rampa)return baciaCapturaEstadoBase(L);
  const B=baciaCapturaEstadoBase(L),T=B.tinSurface;
  delete T.caixaSemRampa;T.rampa=null;
  const aresta=baciaFechaAnel(T.arestaR),fundo=baciaFechaAnel(T.fundoR);
  if(aresta.length<4||fundo.length<4)return null;
  const p={...T.p,g,talSym:false},ctr=T.ctr,
    zA=+T.zAresta,zF=+T.zFundo;
  let daylight=baciaFechaAnel(T.daylightRSemRampa||
    (g&&!g.vazia?baciaDaylight(aresta,ctr,g,aresta.map(()=>zA),p):aresta));
  if(daylight.length<4)daylight=aresta.map(q=>q.slice());
  T.daylightR=daylight;T.limites=[daylight];
  const temp={gtype:'line',tinSurface:T,features:[
    {geom:fundo,multi:false,zg:fundo.map(()=>zF),props:{TIPO:'Fundo / pé do talude interno',COTA_FUNDO:zF,AREA_M2:baciaArea(fundo)}},
    {geom:aresta,multi:false,zg:aresta.map(()=>zA),props:{TIPO:'Crista interna / pé do corte',COTA_MIN:zA,PROF_M:+p.P,AREA_M2:baciaArea(aresta)}},
    {geom:daylight,multi:false,zg:daylight.map(q=>{
      if(baciaDistRing(q[0],q[1],aresta)<=1e-6)return zA;
      const z=g&&!g.vazia?sampleZbil(g,q[0],q[1]):NaN;return Number.isFinite(z)?z:zA;
    }),props:{TIPO:'Crista do corte / encontro com terreno'}}
  ]};
  if(g&&!g.vazia){const I=baciaAplicaIntersecaoSuperficie(temp,g,{soldar:false});
    if(I.ok)daylight=I.ring;}
  temp.features.push(...baciaFeicoesSimbolos(p,aresta,fundo,daylight,zA,zF,null)
    .map(f=>({...f,props:{...f.props,ORIGEM:'Caixa'}})));
  if(g&&!g.vazia)baciaAplicaIntersecaoSuperficie(temp,g);
  B.features=baciaClonaDados(temp.features);B.tinSurface=T;
  B.clip=baciaClonaDados(temp._tinClipRings||[daylight]);
  return B;
}
function baciaAplicaEstadoCamada(U,B){
  if(!U||!U.Lv||!B)return false;
  const L=U.Lv;
  L.name=B.name;L.gtype=B.gtype;L.features=baciaClonaDados(B.features||[]);
  L.fields=baciaClonaDados(B.fields||[]);L.color=B.color;L.weight=B.weight;L.fill=B.fill;
  if(B.sym)L.sym=baciaClonaDados(B.sym);
  if(B.tinSurface)L.tinSurface=baciaClonaDados(B.tinSurface);else delete L.tinSurface;
  if(B.clip)L._tinClipRings=baciaClonaDados(B.clip);else delete L._tinClipRings;
  delete L._baciaIntersecao;delete L._baciaTopoVersion;
  L.visible=true;
  try{drawLayer(L);}catch(e){}
  try{baciaLigaFuroTerreno(U.g,L);}catch(e){}
  S.activeId=L.id;refreshUI();return true;
}
function baciaRestauraCaixaSemRampa(U){
  if(!U||!U._baseState)return false;
  const L=U.Lv,B={...U._baseState,name:L.name,color:L.color,weight:L.weight,
    fill:L.fill,sym:baciaClonaDados(L.sym)};
  /* O extravasor pode ter sido implantado depois da primeira rampa. Ele
     pertence à caixa atual e não deve sumir quando apenas se muda o acesso. */
  const extras=(L.features||[]).filter(f=>String(f.props?.ORIGEM||'')==='Extravasor');
  B.tinSurface=baciaClonaDados(B.tinSurface);
  if(B.tinSurface&&L.tinSurface){
    for(const k of ['extravasores','extravasor','chuvaCritica'])if(k in L.tinSurface)B.tinSurface[k]=baciaClonaDados(L.tinSurface[k]);
    if(B.tinSurface.p)B.tinSurface.p.extravasor=B.tinSurface.extravasor;
  }
  B.fields=baciaClonaDados(L.fields);
  const cadastro=(L.features||[]).filter(baciaLinhaCadastro);
  // As primeiras rampas manuais incorporavam desenhos como linhas da caixa.
  // As versões recentes guardam o cadastro em separado, inclusive edições posteriores.
  const legados=!L.tinSurface?.rampa?.sections&&!L.tinSurface?.rampa?.cadastroPreservado
    ?baciaRecuperaCadastroAntigo(B.features.filter(baciaLinhaCadastro),cadastro):[];
  const semRampa=B.features.filter(encaixeExtravasor.deObra).concat(legados,cadastro);
  B.features=semRampa.concat(extras);
  if(!baciaAplicaEstadoCamada(U,B))return false;
  U._baseState={...U._baseState,features:baciaClonaDados(semRampa),fields:baciaClonaDados(B.fields)};
  U.Lrampa=null;U.Lfinal=null;U.rampaInfo=null;
  U.extravasorInfo=extras.length?baciaClonaDados(L.tinSurface?.extravasor):null;
  U.daylightR=(U._baseDaylightR||U.arestaR||[]).map(q=>q.slice());
  return true;
}
function baciaRollbackRelocacao(){
  const U=BACIA.ultima,K=U&&U._relocarRollback;if(!U||!K)return false;
  baciaAplicaEstadoCamada(U,K.state);
  U.rampaInfo=baciaClonaDados(K.rampaInfo);U.daylightR=baciaClonaDados(K.daylightR);
  U.extravasorInfo=baciaClonaDados(K.extravasorInfo);
  U.Lrampa=U.rampaInfo?U.Lv:null;U.Lfinal=U.rampaInfo?U.Lv:null;
  delete U._relocarRollback;baciaAtualizaBotaoMDT();return true;
}
function baciaRollbackGeracaoRampa(){
  const U=BACIA.ultima,K=U&&U._rampaTransaction;if(!U||!K)return false;
  baciaAplicaEstadoCamada(U,K.state);
  U.rampaInfo=baciaClonaDados(K.rampaInfo);U.daylightR=baciaClonaDados(K.daylightR);
  U.extravasorInfo=baciaClonaDados(K.extravasorInfo);
  U.Lrampa=U.rampaInfo?U.Lv:null;U.Lfinal=U.rampaInfo?U.Lv:null;
  delete U._rampaTransaction;baciaAtualizaBotaoMDT();return true;
}
/* mostra/habilita o botão de gerar MDT cortado quando há uma bacia pronta */
/* A CAIXA DE TRABALHO É A DA CAMADA SELECIONADA.
   Antes, rampa, extravasor, MDT cortado e detalhamento só funcionavam com
   BACIA.ultima — o estado em memória da última caixa gerada NESTA sessão.
   Ao abrir um projeto, ou ao alternar entre várias caixas, os botões diziam
   "Crie uma bacia antes…". A camada da caixa guarda toda a descrição
   analítica em L.tinSurface (kind 'bacia-rampa-v1'), então basta reconstruir
   o estado de trabalho a partir dela. */
function baciaCamadaSelecionada(){
  const ehCaixa=L=>!!(L&&L.tinSurface&&L.tinSurface.kind==='bacia-rampa-v1');
  const cands=[S.selFeat&&S.selFeat.layer,
    (S.layers||[]).find(l=>String(l.id)===String(S.activeId))];
  for(const L of cands)if(ehCaixa(L))return L;
  return null;
}
/* Reconstrói BACIA.ultima a partir da camada escolhida. Devolve o estado de
   trabalho (U) ou null quando não há caixa selecionada nem em memória. */
function baciaAdotaSelecionada(){
  if(BACIA.ultima?.Lv&&!S.layers.includes(BACIA.ultima.Lv))BACIA.ultima=null;
  const specific=['extravasores','rampa'].includes(boxWorks.activeMode());
  const L=specific?S.layers.find(l=>String(l.id)===document.getElementById('bcWorkBox').value&&l.tinSurface?.kind==='bacia-rampa-v1'):baciaCamadaSelecionada();
  if(specific&&!L)return null;
  if(!L)return BACIA.ultima||null;
  if(BACIA.ultima&&BACIA.ultima.Lv===L)return BACIA.ultima;
  /* Caixa adotada de um projeto sem raster: a grade do MDT não existe. A
     rampa só a usa como teto do talude, então entra a grade vazia e o projeto
     segue apoiado na geometria da própria caixa. */
  const D=L.tinSurface,g=baciaMdtDaSuperficie(L)?.d||baciaGrade()||baciaGradeVazia();
  const anel=r=>Array.isArray(r)?r.map(q=>q.slice()):null;
  const fundoR=anel(D.fundoR),arestaR=anel(D.arestaR);
  if(!fundoR||fundoR.length<3||!arestaR||arestaR.length<3){
    toast('A camada selecionada não guarda a geometria da caixa');
    return specific?null:BACIA.ultima||null;
  }
  const daylightR=anel(D.daylightR)||arestaR.map(q=>q.slice());
  const rampaInfo=baciaClonaDados(D.rampa||null);
  const extInfo=baciaClonaDados(D.extravasor||(D.p&&D.p.extravasor)||null);
  const base=baciaBaseSemRampa(L,g);
  const U={
    Lv:L,g,ctr:Array.isArray(D.ctr)?D.ctr.slice():null,
    p:Object.assign({},D.p||{},{g}),
    fundoR,arestaR,daylightR,
    zFundo:D.zFundo,zAresta:D.zAresta,
    rampaInfo,extravasorInfo:extInfo,
    Lrampa:rampaInfo?L:null,Lfinal:rampaInfo?L:null,Lsim:null,
    volumeEscavacao:D.volumeEscavacao,
    _baseState:base,
    _baseDaylightR:anel(base?.tinSurface?.daylightR)||daylightR.map(q=>q.slice())
  };
  if(!U.ctr){ // centro de segurança: centroide da aresta
    let sx=0,sy=0;arestaR.forEach(q=>{sx+=q[0];sy+=q[1];});
    U.ctr=[sx/arestaR.length,sy/arestaR.length];
  }
  BACIA.ultima=U;
  try{cmdLog('Caixa adotada da camada selecionada: '+(L.name||''),'info');}catch(e){}
  return U;
}
function baciaAtualizaBotaoMDT(){
  /* O painel reflete a caixa da camada selecionada, e não apenas a última
     gerada na sessão. */
  try{baciaAdotaSelecionada();}catch(e){}
  const b=document.getElementById('btnBaciaMDT');
  if(b){ b.style.display = (BACIA.ultima? '' : 'none'); }
  const br=document.getElementById('btnBaciaRampa');
  // mostra "indicar rampa" só se há bacia e ela ainda não tem rampa
  if(br){ br.style.display = (BACIA.ultima && !BACIA.ultima.rampaInfo)? '' : 'none'; }
  const rr=document.getElementById('btnBaciaRelocar');
  const lr=document.getElementById('btnBaciaLimparRampa');
  if(rr)rr.style.display=(BACIA.ultima&&BACIA.ultima.rampaInfo)?'':'none';
  if(lr){
    const naRampa=boxWorks.activeMode()==='rampa';
    const caixa=naRampa?S.layers.find(l=>String(l.id)===document.getElementById('bcWorkBox').value):baciaCamadaSelecionada();
    lr.style.display=naRampa||caixa?.tinSurface?.rampa?'':'none';
    lr.disabled=!caixa?.tinSurface?.rampa||!canEditLayer(caixa,false);
    lr.title=caixa?.tinSurface?.rampa?'Apagar a rampa de '+caixa.name:'Escolha uma caixa que tenha rampa.';
  }
  const ex=document.getElementById('btnBaciaExtDesenhar');
  if(ex){
    let E=null;try{E=baciaDimensionaExtravasor(baciaExtravasorParametros());}catch(e){}
    /* Só fica morto quando ainda não existe caixa. Faltando um dado do
       extravasor ele continua clicável e diz o que falta — antes ficava cinza
       sem explicação e o comando parecia não existir. */
    ex.disabled=!BACIA.ultima;
    ex.title=!BACIA.ultima?'Gere ou selecione a caixa antes de posicionar o extravasor':
      (E&&E.on&&E.ok)?'Toque a aresta superior da caixa e o extravasor é desenhado':
      (E&&!E.on)?'Marque “Dimensionar saída / extravasor” acima':
      ((E&&E.erro)||'Confira vazão Q, carga H e o coeficiente');
    ex.textContent='＋ Adicionar extravasor na borda';
    rainPlacementList(BACIA.ultima);
    if(boxWorks.activeMode()==='extravasores')boxWorks.method('extravasores');
  }
  const bd=document.getElementById('btnBaciaDetalhe');
  if(bd){ bd.style.display=(BACIA.ultima&&BACIA.ultima.Lv&&BACIA.ultima.Lv.tinSurface)?'':'none'; }
  const cx=document.getElementById('bcCaixaAtual');
  if(cx){
    const U=BACIA.ultima;
    cx.style.display=U&&U.Lv?'':'none';
    if(U&&U.Lv)cx.innerHTML='Caixa em uso: <b>'+esc(U.Lv.name||'sem nome')+'</b>'+
      (U.rampaInfo?' · com rampa':'')+(U.extravasorInfo?' · com extravasor':'')+
      '<br><span style="color:var(--ink-dim)">Selecione outra camada de caixa para trabalhar nela.</span>';
  }
}
function baciaProjetoDetalhe(){
  const Lsel=S.selFeat&&S.selFeat.layer;
  if(Lsel&&Lsel.tinSurface) return {L:Lsel,D:Lsel.tinSurface};
  const U=BACIA.ultima;
  if(U&&U.Lv&&U.Lv.tinSurface) return {L:U.Lv,D:U.Lv.tinSurface,U};
  return null;
}
function baciaMemorialEscolher(btn){
  const caixas=(S.layers||[]).filter(L=>L&&L.tinSurface&&L.tinSurface.kind==='bacia-rampa-v1');
  if(!caixas.length){
    toast('Gere uma caixa de retenção primeiro');return;
  }
  let m=document.getElementById('baciaMemorialEscolha');
  if(m)m.remove();
  m=document.createElement('div');m.id='baciaMemorialEscolha';m.className='modal-bg on';
  m.innerHTML=`<div class="modal" style="width:min(580px,96vw)">
    <div class="modal-h"><b>Memorial descritivo da caixa</b><div style="flex:1"></div>
      <button class="tbtn" data-bm="x">Fechar</button></div>
    <div class="modal-b">
      <label class="field">Caixa a documentar</label>
      <select id="bmCaixa">${caixas.map(L=>{const D=L.tinSurface,P=D.p||{};
        return `<option value="${L.id}">${esc(L.name)} · ${Number(P.C||0).toFixed(1)} × ${Number(P.L||0).toFixed(1)} m · prof. ${Number(P.P||0).toFixed(1)} m</option>`;
      }).join('')}</select>
      <button class="tbtn" id="bmRain" style="margin:6px 0"><svg width="24" height="24" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" fill="none"><path d="M3 19l6 14h24l4-13" stroke="#244b68" stroke-width="2.5" stroke-linejoin="round"/><path d="M6 25h13l5-6 4 6h8" stroke="#1995ad" stroke-width="2.4" stroke-linejoin="round"/><circle cx="13" cy="12" r="7.5" fill="#fff0c4" stroke="#975a16" stroke-width="2"/><path d="M13 7.5V12l3.3 2" stroke="#61441d" stroke-width="2" stroke-linecap="round"/><path d="m27 6-2 4m7-3-2 4m6-2-2 4" stroke="#287ca1" stroke-width="2" stroke-linecap="round"/></svg> Chuva crítica e extravasores</button><div id="bmResumo" class="hout" style="margin-top:7px"></div>
      <div class="row2" style="margin-top:8px">
        <div><label class="field">Obra / empreendimento</label><input id="bmObra" type="text" placeholder="Nome da obra"></div>
        <div><label class="field">Local</label><input id="bmLocal" type="text" placeholder="Município / área"></div>
      </div>
      <div class="row2">
        <div><label class="field">Responsável pela emissão</label><input id="bmResp" type="text" placeholder="Nome / função"></div>
        <div><label class="field">Revisão</label><input id="bmRev" type="text" value="00"></div>
      </div>
      <label class="field" style="margin-top:9px">Desenhos que integrarão a figura</label>
      <div style="display:grid;gap:7px;padding:8px;border:1px solid var(--line);border-radius:8px">
        <label><input type="checkbox" id="bmPlanta" checked style="width:auto;accent-color:var(--amber)"> Planta construtiva</label>
        <label><input type="checkbox" id="bmLong" checked style="width:auto;accent-color:var(--amber)"> Corte longitudinal / perfil lateral (VL)</label>
        <label><input type="checkbox" id="bmTrans" checked style="width:auto;accent-color:var(--amber)"> Corte transversal (VT)</label>
      </div>
      <div class="hint" style="margin-top:8px">O memorial usa as cotas, taludes, bermas, rampa,
        volume e extravasor armazenados na própria caixa escolhida. O PDF completo inclui
        metodologia executiva, controle de qualidade, segurança, meio ambiente, medição e entrega.</div>
      <button class="tbtn" data-bm="gerar" style="width:100%;justify-content:center;margin-top:10px;background:var(--amber);color:#171006;font-weight:700">
        Gerar memorial, figura e cortes</button>
    </div></div>`;
  document.body.appendChild(m);
  const atualizaResumo=()=>{
    const L=caixas.find(x=>String(x.id)===String(m.querySelector('#bmCaixa').value));if(!L)return;
    const D=L.tinSurface,P=D.p||{},R=D.rampa||{},E=D.extravasor||P.extravasor||{};
    m.querySelector('#bmResumo').innerHTML=`<b>${esc(L.name)}</b><br>`+
      `Dimensões nominais ${Number(P.C||0).toFixed(2)} × ${Number(P.L||0).toFixed(2)} m · `+
      `profundidade ${Number(P.P||0).toFixed(2)} m · fundo ${Number(D.zFundo||0).toFixed(2)} m<br>`+
      `Rampa: ${R.rampaLen?Number(R.largura||0).toFixed(1)+' × '+Number(R.rampaLen).toFixed(1)+' m':'não prevista'} · `+
      `Bermas: ${P.bermOn?'sim':'não'} · Aberturas: ${rainOpenings(D).length}`;
  };
  m.querySelector('#bmRain').onclick=()=>GeoMineBoxRain.open(m.querySelector('#bmCaixa').value);
  m.querySelector('#bmCaixa').onchange=atualizaResumo;atualizaResumo();
  m.querySelector('[data-bm="x"]').onclick=()=>m.remove();
  m.addEventListener('click',e=>{if(e.target===m)m.remove();});
  m.querySelector('[data-bm="gerar"]').onclick=()=>{
    const L=caixas.find(x=>String(x.id)===String(m.querySelector('#bmCaixa').value));
    if(!L){toast('Escolha uma caixa válida');return;}
    const op={planta:m.querySelector('#bmPlanta').checked,longitudinal:m.querySelector('#bmLong').checked,
      transversal:m.querySelector('#bmTrans').checked,
      meta:{obra:m.querySelector('#bmObra').value.trim(),local:m.querySelector('#bmLocal').value.trim(),
        responsavel:m.querySelector('#bmResp').value.trim(),revisao:m.querySelector('#bmRev').value.trim()||'00'}};
    if(!op.planta&&!op.longitudinal&&!op.transversal){toast('Marque ao menos um desenho');return;}
    m.remove();baciaDetalhamento({L,D:L.tinSurface,op});
  };
}
/* Prancha construtiva rápida da caixa selecionada: planta e perfil pelo eixo
   da rampa. É deliberadamente vetorial no canvas (linhas/cotas nítidas) e usa
   a mesma função de superfície empregada pela TIN. */
function baciaDetalhamento(escolha){
  const Q=(escolha&&escolha.L&&escolha.D)?escolha:baciaProjetoDetalhe();
  if(!Q){ toast('Selecione uma caixa de retenção com superfície final e rampa'); return; }
  const op=Object.assign({planta:true,longitudinal:true,transversal:true},(escolha&&escolha.op)||{});
  const D=Q.D,W=1500,H=900,cv=document.createElement('canvas'); cv.width=W;cv.height=H;
  const c=cv.getContext('2d'); c.fillStyle='#fff';c.fillRect(0,0,W,H);
  c.strokeStyle='#111';c.fillStyle='#111';c.lineWidth=1.5;c.font='16px Signika';
  c.fillText(GEOMINE_NOME+' · DETALHAMENTO CONSTRUTIVO — CAIXA DE RETENÇÃO',45,38);
  c.font='12px Signika';c.fillStyle='#555';c.fillText(Q.L.name,45,59);
  const limites=D.limites||[], todos=limites.flat().concat(D.fundoR||[],D.arestaR||[],
    D.rampa&&D.rampa.pista?D.rampa.pista:[],...rainOpenings(D).map(e=>e.alignment?.sections?.map(r=>r.p)||[e.pos,e.fim].filter(Boolean)));
  const xmin=Math.min(...todos.map(p=>p[0])),xmax=Math.max(...todos.map(p=>p[0])),
        ymin=Math.min(...todos.map(p=>p[1])),ymax=Math.max(...todos.map(p=>p[1]));
  const bx={x:45,y:90,w:850,h:650},pad=35,
        sc=Math.min((bx.w-2*pad)/Math.max(1,xmax-xmin),(bx.h-2*pad)/Math.max(1,ymax-ymin));
  const MP=p=>[bx.x+pad+(p[0]-xmin)*sc,bx.y+bx.h-pad-(p[1]-ymin)*sc];
  const linha=(r,cor,w,dash)=>{
    if(!r||r.length<2)return;c.beginPath();r.forEach((p,i)=>{const q=MP(p);i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]);});
    c.strokeStyle=cor;c.lineWidth=w;c.setLineDash(dash||[]);c.stroke();c.setLineDash([]);
  };
  c.strokeStyle='#bbb';c.strokeRect(bx.x,bx.y,bx.w,bx.h);
  c.fillStyle='#111';c.font='bold 15px Signika';c.fillText('PLANTA',bx.x+8,bx.y+22);
  if(op.planta){
    limites.forEach(r=>linha(r,'#111',2.5));
    for(const f of Q.L.features||[])if(f.props?.ORIGEM==='Extravasor')linha(f.geom,'#16708a',1.8);
    for(const e of rainOpenings(D))if(e.pos){const q=MP(e.pos);c.fillStyle='#16495e';c.font='bold 12px Signika';c.fillText(e.nome||e.id,q[0]+5,q[1]-6);}
    linha(D.arestaR,'#b5651d',1.8,[8,4]); linha(D.fundoR,'#1769aa',2);
    if(D.rampa){
      linha(D.rampa.pista,'#c25b1a',2.5);
      (D.rampa.lados||[]).forEach(s=>linha(s.ring,'#c25b1a',1.2));
    }
  }else{
    c.fillStyle='#777';c.font='16px Signika';c.fillText('Planta não incluída nesta emissão.',bx.x+30,bx.y+60);
  }
  /* símbolos convencionais: traços curtos entre aresta e limite externo */
  if(D.p&&D.p.talSym&&D.arestaR&&D.arestaR.length>1){
    const ext=limites[0]||[];
    for(let i=0;i<D.arestaR.length-1;i++){
      const a=D.arestaR[i],b=D.arestaR[i+1],n=Math.max(2,Math.floor(Math.hypot(b[0]-a[0],b[1]-a[1])/8));
      for(let k=0;k<n;k++){ const t=(k+.5)/n,q=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
        let e=null,bd=Infinity; ext.forEach(v=>{const d=(v[0]-q[0])**2+(v[1]-q[1])**2;if(d<bd){bd=d;e=v;}});
        if(e){ const u=[q[0]+(e[0]-q[0])*.42,q[1]+(e[1]-q[1])*.42]; linha([q,u],'#777',.8); }
      }
    }
  }
  // perfil pelo eixo da rampa (ou pelo primeiro lado da caixa)
  let dir=D.rampa&&D.rampa.dirO;
  if(!dir&&D.arestaR&&D.arestaR.length>1){const a=D.arestaR[0],b=D.arestaR[1],n=Math.hypot(b[0]-a[0],b[1]-a[1])||1;dir=[(b[0]-a[0])/n,(b[1]-a[1])/n];}
  dir=dir||[1,0]; const proj=todos.map(p=>(p[0]-D.ctr[0])*dir[0]+(p[1]-D.ctr[1])*dir[1]);
  let s0=Math.min(...proj),s1=Math.max(...proj),sec=[];
  if(D.rampa?.sections){s0=0;s1=D.rampa.rampaLen;sec=D.rampa.sections.filter(row=>row.s>=0&&!row.aposEixo).map(row=>[row.s,row.z]);}
  else for(let i=0;i<=320;i++){const s=s0+(s1-s0)*i/320,x=D.ctr[0]+dir[0]*s,y=D.ctr[1]+dir[1]*s,z=tinSurfaceZ(D,x,y);if(z!=null)sec.push([s,z]);}
  const pb={x:945,y:90,w:510,h:305};c.strokeStyle='#bbb';c.strokeRect(pb.x,pb.y,pb.w,pb.h);
  c.fillStyle='#111';c.font='bold 15px Signika';c.fillText('PERFIL LATERAL — EIXO DA RAMPA',pb.x+8,pb.y+22);
  if(op.longitudinal&&sec.length){
    const z0=Math.min(...sec.map(p=>p[1]))-1,z1=Math.max(...sec.map(p=>p[1]))+1;
    const PX=s=>pb.x+35+(s-s0)/Math.max(1,s1-s0)*(pb.w-60), PZ=z=>pb.y+pb.h-35-(z-z0)/Math.max(1,z1-z0)*(pb.h-70);
    c.beginPath();sec.forEach((p,i)=>i?c.lineTo(PX(p[0]),PZ(p[1])):c.moveTo(PX(p[0]),PZ(p[1])));
    c.strokeStyle='#1769aa';c.lineWidth=2.5;c.stroke();
    c.strokeStyle='#999';c.lineWidth=1;c.beginPath();c.moveTo(PX(s0),PZ(D.zFundo));c.lineTo(PX(s1),PZ(D.zFundo));c.stroke();
    c.fillStyle='#1769aa';c.font='12px Signika';c.fillText('Cota fundo '+D.zFundo.toFixed(2)+' m',pb.x+42,PZ(D.zFundo)-5);
  }else if(!op.longitudinal){
    c.fillStyle='#777';c.font='14px Signika';c.fillText('Corte longitudinal não incluído.',pb.x+25,pb.y+60);
  }
  /* Corte transversal, ortogonal ao eixo longitudinal e passando pelo
     centro da caixa. Usa a mesma superfície analítica do TIN; por isso fundo,
     pés, cristas e bermas aparecem nas cotas efetivamente projetadas. */
  const tb={x:945,y:435,w:510,h:305};c.strokeStyle='#bbb';c.strokeRect(tb.x,tb.y,tb.w,tb.h);
  c.fillStyle='#111';c.font='bold 15px Signika';c.fillText('CORTE TRANSVERSAL — CENTRO DA CAIXA',tb.x+8,tb.y+22);
  if(op.transversal){
    const per=[-dir[1],dir[0]],prT=todos.map(p=>(p[0]-D.ctr[0])*per[0]+(p[1]-D.ctr[1])*per[1]),
      t0=Math.min(...prT),t1=Math.max(...prT),secT=[];
    for(let i=0;i<=320;i++){const s=t0+(t1-t0)*i/320,xq=D.ctr[0]+per[0]*s,yq=D.ctr[1]+per[1]*s,
      z=tinSurfaceZ(D,xq,yq);if(z!=null)secT.push([s,z]);}
    if(secT.length){
      const zz0=Math.min(...secT.map(p=>p[1]))-1,zz1=Math.max(...secT.map(p=>p[1]))+1;
      const TX=s=>tb.x+35+(s-t0)/Math.max(1,t1-t0)*(tb.w-60),
        TZ=z=>tb.y+tb.h-35-(z-zz0)/Math.max(1,zz1-zz0)*(tb.h-70);
      c.beginPath();secT.forEach((p,i)=>i?c.lineTo(TX(p[0]),TZ(p[1])):c.moveTo(TX(p[0]),TZ(p[1])));
      c.strokeStyle='#2f7d4a';c.lineWidth=2.5;c.stroke();
      c.strokeStyle='#999';c.lineWidth=1;c.beginPath();c.moveTo(TX(t0),TZ(D.zFundo));c.lineTo(TX(t1),TZ(D.zFundo));c.stroke();
      c.fillStyle='#2f7d4a';c.font='12px Signika';c.fillText('Fundo '+D.zFundo.toFixed(2)+' m',tb.x+42,TZ(D.zFundo)-5);
    }
  }else{
    c.fillStyle='#777';c.font='14px Signika';c.fillText('Corte transversal não incluído.',tb.x+25,tb.y+60);
  }
  const P=D.p||{},R=D.rampa||{},META=op.meta||{};c.fillStyle='#111';c.font='13px Signika';
  const taludeRampa=Number.isFinite(R.angCorte)
    ? ' · talude lateral '+R.angCorte.toLocaleString('pt-BR')+'°' : '';
  const dados=[
    `Profundidade: ${(P.P||0).toFixed(2)} m`,
    `Fundo: ${D.zFundo.toFixed(2)} m · aresta: ${D.zAresta.toFixed(2)} m`,
    `Talude interno: ${(P.angInt||0).toFixed(1)}° · corte: ${(P.angCorte||0).toFixed(1)}°`,
    `Bermas: ${P.bermOn?'SIM':'NÃO'} · lance ${(P.talH||0).toFixed(1)} m · largura ${(P.bermW||0).toFixed(1)} m`,
    `Berma na boca: ${baciaBermaBoca(P)>0?baciaBermaBoca(P).toFixed(1)+' m':'não prevista'}`,
    `Ativação das bermas: altura ≥ ${(P.bermMinH||0).toFixed(1)} m`,
    R.rampaLen?`Rampa: ${R.largura.toFixed(1)} m × ${R.rampaLen.toFixed(1)} m · ${((R.ir!=null?R.ir*100:100*P.P/R.rampaLen)).toFixed(1)}%${taludeRampa}`:'Rampa: —',
    `Extravasores previstos: ${rainOpenings(D).length} · posições em planta: ${rainOpenings(D).filter(o=>o.pos).length}`
  ];
  dados.forEach((t,i)=>c.fillText(t,55,780+i*18));

  /* Relatório técnico em A4 retrato. A própria prancha acima é inserida como
     figura, mantendo também uma saída PNG independente para Word/Docs. */
  const rc=document.createElement('canvas'),RW=1240,RH=1754;
  rc.width=RW;rc.height=RH;
  const x=rc.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,RW,RH);
  const azul='#0b2b46',laranja='#d78316',cinza='#536b7d',linhaCor='#c8d4dd';
  const margem=72,util=RW-2*margem;
  const txt=(t,px,py,tam=22,cor=azul,peso='400',align='left')=>{
    x.fillStyle=cor;x.font=`${peso} ${tam}px Signika`;x.textAlign=align;
    x.fillText(String(t),px,py);x.textAlign='left';
  };
  const hline=py=>{x.strokeStyle=linhaCor;x.lineWidth=2;x.beginPath();x.moveTo(margem,py);x.lineTo(RW-margem,py);x.stroke();};
  const fmt=(v,n=2)=>isFinite(v)?Number(v).toLocaleString('pt-BR',{minimumFractionDigits:n,maximumFractionDigits:n}):'—';
  const ringArea=r=>Math.abs(baciaArea((r||[]).slice(0,-1)));
  const perim=r=>{let s=0,q=r||[];for(let i=1;i<q.length;i++)s+=Math.hypot(q[i][0]-q[i-1][0],q[i][1]-q[i-1][1]);return s;};
  const aF=ringArea(D.fundoR),aA=ringArea(D.arestaR),aD=ringArea((D.limites||[])[0]||D.daylightR);
  const prof=Number(P.P)||Math.max(0,D.zAresta-D.zFundo);
  const volGeom=prof>0?(prof/3)*(aF+aA+Math.sqrt(Math.max(0,aF*aA))):0;
  const volEsc=isFinite(D.volumeEscavacao)?D.volumeEscavacao:
    (Q.U&&isFinite(Q.U.volumeEscavacao)?Q.U.volumeEscavacao:volGeom);
  const volFonte=isFinite(D.volumeEscavacao)||(Q.U&&isFinite(Q.U.volumeEscavacao))
    ?'integração célula a célula entre terreno e projeto'
    :'estimativa geométrica preliminar pelo tronco de pirâmide';
  const data=new Date().toLocaleDateString('pt-BR');

  x.fillStyle=azul;x.fillRect(0,0,RW,112);
  txt(GEOMINE_NOME,margem,55,34,'#fff','700');
  txt('CCM Engenharia',margem,87,18,'#cfe2ef','400');
  txt('MEMORIAL DESCRITIVO — CAIXA DE RETENÇÃO',RW-margem,62,25,'#fff','700','right');
  txt(`Emissão: ${data}`,RW-margem,88,16,'#cfe2ef','400','right');
  txt('1. IDENTIFICAÇÃO',margem,158,23,laranja,'700');hline(170);
  txt(`Elemento: ${Q.L.name}`,margem,205,20);
  txt(`Obra: ${META.obra||'não informada'} · Local: ${META.local||'não informado'}`,margem,236,18,cinza);
  txt(`Responsável pela emissão: ${META.responsavel||'não informado'} · Revisão: ${META.revisao||'00'}`,margem,264,18,cinza);
  txt(`Sistema de referência: ${S.workCRS||Q.L.crs||'não informado'}`,margem,292,18,cinza);

  txt('2. FIGURA DE IMPLANTAÇÃO E PERFIL',margem,330,23,laranja,'700');hline(342);
  const fy=360,fh=638;
  x.fillStyle='#f5f8fa';x.fillRect(margem,fy,util,fh);
  const cropHeight=745, figureLeft=margem+12,figureTop=fy+12,figureWidth=util-24,figureHeight=fh-24;
  x.drawImage(cv,0,0,W,cropHeight,figureLeft,figureTop,figureWidth,figureHeight);
  let mapOnPage=null;
  if(op.planta){
    const dw=bx.w-2*pad,dh=bx.h-2*pad;
    const map={crs:Q.L.crs||S.workCRS,rect:[bx.x+pad,bx.y+pad,dw,dh],
      bounds:[xmin,ymin,xmin+dw/sc,ymin+dh/sc]};
    const pixelMap=pdfPlaceMap(map,figureLeft,figureTop,figureWidth/W,figureHeight/cropHeight);
    mapOnPage=pdfPlaceMap(pixelMap,0,0,210/RW,297/RH);
  }
  txt('Figura 1 — Planta construtiva, corte longitudinal e corte transversal da caixa.',margem,1025,17,cinza,'400');

  txt('3. QUADRO GEOMÉTRICO E CONSTRUTIVO',margem,1072,23,laranja,'700');hline(1084);
  const Ext=D.extravasor||P.extravasor||{};
  const extResumo=rainOpenings(D).length+' abertura(s) · ver anexo hidráulico';
  const rows=[
    ['Área do fundo',`${fmt(aF,1)} m²`],['Área da aresta superior',`${fmt(aA,1)} m²`],
    ['Área do limite de implantação',`${fmt(aD,1)} m²`],['Perímetro externo',`${fmt(perim((D.limites||[])[0]||[]),1)} m`],
    ['Cota do fundo',`${fmt(D.zFundo)} m`],['Cota da aresta',`${fmt(D.zAresta)} m`],
    ['Profundidade de projeto',`${fmt(prof)} m`],['Volume de escavação',`${fmt(volEsc,0)} m³`],
    ['Talude interno / corte',`${fmt(P.angInt,1)}° / ${fmt(P.angCorte,1)}°`],
    ['Bermas',P.bermOn?`a cada ${fmt(P.talH,1)} m · largura ${fmt(P.bermW,1)} m`:'não previstas'],
    ['Berma na boca',baciaBermaBoca(P)>0?`${fmt(baciaBermaBoca(P),1)} m, na cota da aresta`:'não prevista'],
    ['Rampa de acesso',R.rampaLen?`${fmt(R.largura,1)} × ${fmt(R.rampaLen,1)} m · ${fmt((R.ir!=null?R.ir*100:100*prof/R.rampaLen),1)}%${taludeRampa}`:'não prevista'],
    ['Saída / extravasor',extResumo]
  ];
  let ry=1118;rows.forEach((r,i)=>{
    if(i%2===0){x.fillStyle='#eef3f6';x.fillRect(margem,ry-23,util,30);}
    txt(r[0],margem+12,ry,17,azul,i===7?'700':'400');
    txt(r[1],RW-margem-12,ry,17,i===7?laranja:azul,i===7?'700':'400','right');ry+=32;
  });

  txt('4. CRITÉRIOS E OBSERVAÇÕES',margem,1534,23,laranja,'700');hline(1546);
  const obs=[
    `Volume: ${volFonte}.`,
    'Extravasores: posição em planta e verificação hidráulica individual no anexo.',
    'As cotas e dimensões devem ser conferidas no levantamento topográfico antes da execução.',
    'O dimensionamento hidráulico, a estabilidade dos taludes e a destinação do material escavado',
    'devem ser verificados pelo responsável técnico conforme as condições reais de campo.'
  ];
  obs.forEach((t,i)=>txt((i?'':'• ')+t,margem+(i>2?18:0),1574+i*24,15,cinza));
  hline(RH-72);txt('Gerado pelo '+GEOMINE_NOME+' · relatório automático de apoio ao projeto',margem,RH-42,15,cinza);
  txt('Página 1 de 3',RW-margem,RH-42,15,cinza,'400','right');

  /* Páginas 2 e 3: memorial executivo propriamente dito. O texto é montado
     com os parâmetros da caixa selecionada, evitando instruções genéricas que
     contradigam a geometria realmente projetada. */
  const novaPag=(sub,pag)=>{
    const cvp=document.createElement('canvas');cvp.width=RW;cvp.height=RH;
    const g=cvp.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,RW,RH);
    g.fillStyle=azul;g.fillRect(0,0,RW,112);
    g.fillStyle='#fff';g.font='700 34px Signika';g.fillText(GEOMINE_NOME,margem,55);
    g.fillStyle='#cfe2ef';g.font='18px Signika';g.fillText('CCM Engenharia',margem,87);
    g.textAlign='right';g.fillStyle='#fff';g.font='700 25px Signika';g.fillText('MEMORIAL DESCRITIVO — CAIXA DE RETENÇÃO',RW-margem,62);
    g.fillStyle='#cfe2ef';g.font='16px Signika';g.fillText(sub,RW-margem,88);g.textAlign='left';
    g.strokeStyle=linhaCor;g.lineWidth=2;g.beginPath();g.moveTo(margem,RH-72);g.lineTo(RW-margem,RH-72);g.stroke();
    g.fillStyle=cinza;g.font='15px Signika';g.fillText(`Elemento: ${Q.L.name} · Revisão ${META.revisao||'00'}`,margem,RH-42);
    g.textAlign='right';g.fillText(`Página ${pag} de 3`,RW-margem,RH-42);g.textAlign='left';
    return {cv:cvp,g,y:154};
  };
  const relTitulo=(A,t)=>{A.g.fillStyle=laranja;A.g.font='700 22px Signika';A.g.fillText(t,margem,A.y);
    A.g.strokeStyle=linhaCor;A.g.lineWidth=2;A.g.beginPath();A.g.moveTo(margem,A.y+12);A.g.lineTo(RW-margem,A.y+12);A.g.stroke();A.y+=42;};
  const relPar=(A,t,opt)=>{
    opt=opt||{};const pref=opt.bullet?'• ':'';const rec=opt.indent||0,max=util-rec;
    A.g.font=`${opt.bold?'700':'400'} ${opt.size||15}px Signika`;A.g.fillStyle=opt.cor||azul;
    const palavras=String(t).split(/\s+/);let linha=pref,primeira=true;
    for(const w of palavras){const teste=linha+(linha.trim()?' ':'')+w;
      if(A.g.measureText(teste).width>max&&linha.trim()){
        A.g.fillText(linha,margem+rec,A.y);A.y+=opt.lh||22;linha=(primeira&&pref?'  ':'')+w;primeira=false;
      }else linha=teste;
    }
    if(linha.trim()){A.g.fillText(linha,margem+rec,A.y);A.y+=opt.lh||22;}A.y+=opt.after==null?8:opt.after;
  };
  const nomeCaixa=Q.L.name,dimC=Number(P.C||0),dimL=Number(P.L||0),angI=Number(P.angInt||0),angC=Number(P.angCorte||0);
  const pag2=novaPag('Procedimento executivo',2);
  relTitulo(pag2,'5. OBJETO E PREMISSAS DE EXECUÇÃO');
  relPar(pag2,`Este memorial estabelece a sequência recomendada para implantação da ${nomeCaixa}, com aresta nominal de ${fmt(dimC)} × ${fmt(dimL)} m, profundidade de ${fmt(prof)} m, fundo na cota ${fmt(D.zFundo)} m e limite de implantação indicado na prancha.`,{bullet:true});
  relPar(pag2,'A execução deverá seguir a locação topográfica, os desenhos emitidos, as especificações do responsável técnico e as condições efetivamente encontradas no terreno. Divergências de cota, solo, água ou interferências exigem paralisação localizada, registro e liberação técnica antes da continuidade.',{bullet:true});

  relTitulo(pag2,'6. SERVIÇOS PRELIMINARES E LOCAÇÃO');
  [
    `Realizar inspeção conjunta da área, reconhecer acessos, redes existentes, drenagens, áreas ambientalmente sensíveis e o local autorizado para depósito ou reaproveitamento do material escavado.`,
    `Implantar marcos topográficos fora da zona de movimentação, transferir e conferir o sistema ${S.workCRS||Q.L.crs||'de projeto'}, materializando eixo, vértices da aresta, limite externo do corte, fundo e referências de cota.`,
    `Isolar e sinalizar a frente de serviço. Preparar acesso compatível com os equipamentos, rota de caminhões, área de giro e faixa de segurança no coroamento, sem sobrecarga junto à borda da escavação.`,
    `Executar limpeza e destocamento somente dentro da área autorizada. Remover e estocar separadamente a camada vegetal para futura recomposição, impedindo mistura com solo impróprio ou material de escavação.`
  ].forEach(t=>relPar(pag2,t,{bullet:true}));

  relTitulo(pag2,'7. ESCAVAÇÃO, TALUDES E BERMAS');
  [
    `Iniciar a escavação pelo lado que permita saída contínua dos equipamentos e condução provisória das águas. Trabalhar em camadas, mantendo drenagem superficial ativa; não aprofundar uma cava fechada sem rota segura de saída e sem bombeamento disponível quando houver risco de afluxo.`,
    `Conformar o talude interno entre a aresta e o fundo com inclinação de ${fmt(angI,1)}°. O talude externo de corte até o encontro com o terreno deverá seguir ${fmt(angC,1)}°, sem extrapolar o limite de implantação salvo autorização do responsável técnico.`,
    P.bermOn?`Executar bermas intermediárias nos desníveis aplicáveis, com largura de ${fmt(P.bermW,1)} m e lances máximos de ${fmt(P.talH,1)} m, iniciando sua aplicação para alturas iguais ou superiores a ${fmt(P.bermMinH,1)} m. Cada berma deverá possuir caimento controlado para ponto drenante, sem empoçamentos.`:'Não foram previstas bermas no modelo selecionado. Caso a exposição geotécnica revele necessidade de patamares, a geometria deverá ser revisada antes da execução.',
    `Remover blocos soltos, raízes e bolsões instáveis à medida que forem expostos. É proibido manter material, equipamento pesado ou pilhas no coroamento em posição que aumente a solicitação do talude.`,
    `Transportar o excedente apenas para destino aprovado. Registrar volumes por levantamento topográfico ou controle equivalente, distinguindo material aproveitável, solo vegetal, material saturado e rejeito.`
  ].forEach(t=>relPar(pag2,t,{bullet:true}));

  relTitulo(pag2,'8. FUNDO, RAMPA E DISPOSITIVOS HIDRÁULICOS');
  [
    `Regularizar o fundo na cota ${fmt(D.zFundo)} m, eliminando pontos altos e depressões. O fundo deve permanecer contínuo, estável e com os caimentos definidos pelo projeto para direcionar água e sedimentos ao ponto de operação previsto.`,
    `Após a regularização, compactar ou selar o fundo somente conforme a finalidade hidráulica e a especificação geotécnica. Materiais amolecidos, orgânicos ou bombeantes deverão ser removidos e substituídos mediante liberação técnica.`,
    R.rampaLen?`Construir a rampa com largura útil de ${fmt(R.largura,1)} m, comprimento aproximado de ${fmt(R.rampaLen,1)} m e declividade de ${fmt((R.ir!=null?R.ir*100:100*prof/R.rampaLen),1)}%. Conformar as transições de topo e fundo, garantir capacidade de suporte e implantar proteção contra erosão nas laterais.`:'A caixa selecionada não possui rampa modelada. O acesso de equipamentos ao fundo não poderá ser improvisado; se necessário, deverá ser projetado e incorporado à geometria antes da obra.',
    Ext.ok?`Executar o extravasor conforme o dimensionamento preliminar: ${Ext.descricao}; vazão de referência ${fmt(Ext.Q,3)} m³/s, carga ${fmt(Ext.H,2)} m${isFinite(Ext.cotaSoleira)?` e soleira na cota ${fmt(Ext.cotaSoleira)} m`:''}. Proteger entrada, saída e restituição contra erosão e recalques.`:'Não há extravasor dimensionado nesta emissão. A caixa não deverá entrar em operação sem que a descarga de emergência e a restituição a jusante sejam definidas e aprovadas.'
  ].forEach(t=>relPar(pag2,t,{bullet:true}));

  const pag3=novaPag('Controle, segurança, medição e entrega',3);
  relTitulo(pag3,'9. CONTROLE GEOMÉTRICO E DA QUALIDADE');
  [
    `Conferir topograficamente, no mínimo, limite externo, aresta, fundo, eixo da rampa, cotas de soleira e pontos de mudança de inclinação. A liberação de cada etapa deve ser registrada antes que a etapa seguinte oculte o serviço.`,
    `Verificar visualmente continuidade dos taludes, ausência de material solto, drenagem das bermas, acabamento do fundo e estabilidade dos acessos. Trincas, surgências, erosões, abatimentos ou deformações exigem registro fotográfico e avaliação técnica.`,
    `Como referência de controle, adotar tolerância planimétrica de ±0,10 m e altimétrica de ±0,05 m para fundo, arestas e dispositivos hidráulicos, salvo critério mais restritivo indicado no projeto ou pelo responsável técnico.`,
    `Quando houver compactação, definir previamente material, espessura de camada, umidade, energia e critério de aceitação; registrar origem do material, número de passadas, equipamentos e resultados dos ensaios aplicáveis.`
  ].forEach(t=>relPar(pag3,t,{bullet:true}));

  relTitulo(pag3,'10. SEGURANÇA, ÁGUA E MEIO AMBIENTE');
  [
    `Manter análise de risco atualizada, comunicação entre operadores e sinaleiro, inspeção diária dos taludes e controle de acesso. Suspender serviços durante chuva intensa, baixa visibilidade, instabilidade, inundação ou qualquer condição não prevista.`,
    `Prever valetas de desvio, proteção do coroamento, bombeamento e ponto de descarga estabilizado. A água bombeada não poderá provocar erosão, assoreamento ou carreamento de finos para áreas externas.`,
    `Controlar poeira, lama em vias, ruído, derramamentos e resíduos. Abastecimento e manutenção devem ocorrer em local protegido. Solo contaminado ou material inadequado terá manejo e destinação específicos.`,
    `Recompor as áreas temporárias, espalhar o solo vegetal preservado, estabilizar superfícies expostas e implantar proteção vegetal ou revestimento onde houver risco de erosão.`
  ].forEach(t=>relPar(pag3,t,{bullet:true}));

  relTitulo(pag3,'11. MEDIÇÃO, ACEITAÇÃO E ENTREGA');
  [
    `Medir a escavação por comparação entre levantamento do terreno original e levantamento final aceito. Volume de referência desta emissão: ${fmt(volEsc,0)} m³ (${volFonte}). Quantidades contratuais deverão usar o método definido para a obra.`,
    `Medir separadamente limpeza, escavação, carga, transporte, destinação, regularização, compactação, proteção superficial, rampa e dispositivos hidráulicos quando esses itens tiverem composições próprias. Não medir retrabalho decorrente de execução fora das tolerâncias.`,
    `A aceitação requer geometria conferida, fundo e taludes estáveis, drenagem funcional, dispositivos desobstruídos, área limpa, registros de controle completos e correção das não conformidades.`,
    `Entregar levantamento “as built”, planta e cortes atualizados, relatório fotográfico, volumes, registros topográficos, ensaios, ocorrências de campo, destinação de materiais e termo de liberação do responsável técnico.`
  ].forEach(t=>relPar(pag3,t,{bullet:true}));

  relTitulo(pag3,'12. OPERAÇÃO E MANUTENÇÃO');
  [
    `Inspecionar a caixa após a implantação, antes do período chuvoso e depois de eventos relevantes. Registrar nível atingido, erosões, assoreamento, obstruções, recalques, trincas e condição do extravasor.`,
    `Remover sedimentos quando reduzirem a capacidade útil ou bloquearem entradas e saídas; recompor proteções erodidas e manter acesso operacional. Qualquer alteração de geometria, uso ou descarga exige revisão do projeto.`,
    `Este memorial é apoio executivo gerado a partir do modelo ${nomeCaixa}. A responsabilidade pela adequação final, estabilidade, dimensionamento hidráulico e atendimento às exigências aplicáveis permanece com os profissionais e responsáveis pela obra.`
  ].forEach(t=>relPar(pag3,t,{bullet:true}));

  const worksSheets=[],entries=rainOpenings(D).filter(e=>e.alignment?.report).map(e=>[e.nome||e.id,e.alignment.report]);
  if(R.survey)entries.push(['Rampa de limpeza',R.survey]);
  let sheet;
  for(const [name,report] of entries){
    if(!sheet||sheet.y>RH-270){
      sheet=novaPag('Implantação e escavação',4+worksSheets.length);worksSheets.push(sheet.cv);relTitulo(sheet,'IMPLANTAÇÃO E ESCAVAÇÃO');
    }
    relPar(sheet,name+(report.guide?' · '+report.guide:''),{bold:true});
    for(const line of boxWorks.summary(report).split('\n'))relPar(sheet,line,{});
    if(report.width>0)relPar(sheet,'Largura de escavação '+fmt(report.width)+' m · talude '+fmt(report.side)+' H : 1 V',{});
    sheet.y+=12;
  }
  let m=document.getElementById('baciaDetModal');
  if(m)m.remove();m=document.createElement('div');m.id='baciaDetModal';m.className='a3-command-overlay';
  m.style.cssText='position:fixed;inset:0;z-index:3600;background:#000b;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:12px';
  m.innerHTML='<div style="width:min(96vw,1500px);display:flex;gap:8px;margin-bottom:8px;justify-content:flex-end;flex-wrap:wrap">'+
    '<button class="tbtn" data-bdp="fig">Prancha</button><button class="tbtn" data-bdp="1">Memorial p.1</button>'+
    '<button class="tbtn" data-bdp="2">Execução p.2</button><button class="tbtn" data-bdp="3">Controle p.3</button>'+
    worksSheets.map((_,i)=>'<button class="tbtn" data-work-page="'+i+'">Escavação'+(worksSheets.length>1?' '+(i+1):'')+'</button>').join('')+
    '<button class="tbtn" id="bdFIG">⤓ Figura PNG</button>'+
    '<button class="tbtn" id="bdRELPNG">⤓ Memorial PNG</button>'+
    '<button class="tbtn" id="bdPDF" style="background:var(--amber);color:#171006;font-weight:700">⤓ Memorial PDF com hidráulica</button>'+
    '<button class="tbtn" id="bdX">✕ Fechar</button></div>';
  const prev=document.createElement('div');prev.style.cssText='display:flex;align-items:center;justify-content:center;max-width:96vw;max-height:84vh';
  const mostraPrev=alvo=>{prev.innerHTML='';alvo.style.cssText='max-width:96vw;max-height:84vh;background:#fff;box-shadow:0 10px 35px #000';prev.appendChild(alvo);};
  m.appendChild(prev);document.body.appendChild(m);mostraPrev(rc);
  m.querySelectorAll('[data-bdp]').forEach(b=>b.onclick=()=>mostraPrev(b.dataset.bdp==='fig'?cv:b.dataset.bdp==='1'?rc:b.dataset.bdp==='2'?pag2.cv:pag3.cv));
  m.querySelectorAll('[data-work-page]').forEach(b=>b.onclick=()=>mostraPrev(worksSheets[+b.dataset.workPage]));
  const appendix=()=>GeoMineBoxRain.appendix(Q.L);
  async function withPages(button,action){
    button.disabled=true;
    try{
      const pages=[rc,pag2.cv,pag3.cv,...worksSheets,...await appendix()];
      pages.forEach((c,i)=>{const g=c.getContext('2d');g.save();g.fillStyle='#fff';g.fillRect(RW-280,RH-68,238,44);g.textAlign='right';g.fillStyle='#506371';g.font='15px Signika';g.fillText('Página '+(i+1)+' de '+pages.length,RW-62,RH-42);g.restore();});
      await action(pages);
    }catch(e){toast('Falha ao gerar memorial: '+e.message);}finally{button.disabled=false;}
  }
  document.getElementById('bdX').onclick=()=>m.remove();
  document.getElementById('bdFIG').onclick=()=>cv.toBlob(b=>download(b,'figura_caixa_retencao.png'),'image/png');
  document.getElementById('bdRELPNG').onclick=e=>withPages(e.currentTarget,pages=>{
    const all=document.createElement('canvas');all.width=RW;all.height=RH*pages.length;
    const ac=all.getContext('2d');pages.forEach((cv,i)=>ac.drawImage(cv,0,i*RH));
    all.toBlob(b=>{if(b)download(b,'memorial_descritivo_caixa_retencao.png');else toast('Use o PDF para exportar todas as páginas neste dispositivo');},'image/png');
  });
  document.getElementById('bdPDF').onclick=e=>withPages(e.currentTarget,pages=>{
    const pags=pages.map(pg=>({jpeg:b64ToBytes(pg.toDataURL('image/jpeg',0.94).split(',')[1]),PW:210,PH:297,pxW:RW,pxH:RH,geo:pg===rc?mapOnPage:null}));
    download(buildPDFmulti(pags),'memorial_descritivo_caixa_retencao.pdf');toast('Memorial descritivo e hidráulico exportado em PDF');
  });
}
function baciaAnguloDaRampaInformado(){
  const campo=document.getElementById('bcRampSideAngle'),texto=campo.value.trim();
  if(!texto)return null;
  const angulo=Number(texto.replace(',','.'));
  if(!/^[+]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(texto)||!(angulo>0&&angulo<90)){
    throw Error('Informe um ângulo lateral da rampa maior que 0° e menor que 90°, ou deixe o campo em branco para usar o talude da caixa.');
  }
  return angulo;
}
function baciaMostraAnguloDaRampa(D){
  const campo=document.getElementById('bcRampSideAngle');
  const caixa=D?.p?.angCorte??document.getElementById('bcAngCorte').valueAsNumber;
  campo.placeholder=Number.isFinite(caixa)?String(caixa).replace('.',','):'45';
  const proprio=D?.rampa?D.p?.rampaAngCorte:null;
  campo.value=Number.isFinite(proprio)?String(proprio).replace('.',','):'';
}
/* Arma ou reloca a rampa. Na relocação, a camada final é guardada para que
   Esc ou qualquer falha restaure integralmente a posição anterior. */
function baciaArmaRampaBotao(relocar){
  const independent=boxWorks.activeMode()==='rampa';
  if(independent&&document.getElementById('bcRampMethod').value==='guide')return boxWorks.guidedRamp();
  if(independent&&document.getElementById('bcRampCriteria').value==='elevation')return boxWorks.armarPartida();
  const U=baciaAdotaSelecionada();
  if(!U){ toast('Selecione a camada de uma caixa (ou crie uma) antes de indicar a rampa'); return; }
  const num=id=>parseFloat(String((document.getElementById(id)||{}).value).replace(',','.'));
  let anguloLateral;
  try{anguloLateral=baciaAnguloDaRampaInformado();}catch(err){toast(err.message);return;}
  if(!canEditLayer(U.Lv,true))return;
  const historico=baciaAntesDaRampa(U);
  if(independent){
    if(String(U.Lv.id)!==document.getElementById('bcWorkBox').value||U.Lv.locked||!canEditLayer(U.Lv,false)){toast('Selecione uma caixa editável para a rampa.');return;}
    const id=document.getElementById('bcWorkMDT').value;
    if(id){const g=id==='hidro'?S.hidro?.dem:S.rasters.find(r=>String(r.id)===id)?.d;if(g){U.p.g=g;U.g=g;}}
  }
  U.p.rampaW=Math.max(1,num('bcRampaW')||4);
  U.p.rampaI=Math.max(.1,num('bcRampaI')||15);
  U.p.rampaAz=num('bcRampaAz')||0;
  /* Indicar/relocar altera somente a rampa. As bermas e os taludes são
     os da caixa já construída, mesmo se o formulário estiver com padrões. */
  if(relocar||U.rampaInfo){
    U._relocarRollback={
      state:baciaCapturaEstadoBase(U.Lv),rampaInfo:baciaClonaDados(U.rampaInfo),
      daylightR:baciaClonaDados(U.daylightR),extravasorInfo:baciaClonaDados(U.extravasorInfo)
    };
    if(!baciaRestauraCaixaSemRampa(U)){
      delete U._relocarRollback;toast('Não foi possível restaurar a caixa original para relocar a rampa');return;
    }
  }else{
    U._baseState=baciaCapturaEstadoBase(encaixeExtravasor.camadaBase(U.Lv));
    U._baseDaylightR=(U._baseState.tinSurface?.daylightR||U.arestaR||[]).map(q=>q.slice());
  }
  U._rampaTransaction={
    state:baciaCapturaEstadoBase(U.Lv),rampaInfo:baciaClonaDados(U.rampaInfo),
    daylightR:baciaClonaDados(U.daylightR),extravasorInfo:baciaClonaDados(U.extravasorInfo)
  };
  baciaArmaRampa(U.Lv,{...U.p,rampaAngCorte:anguloLateral},U.ctr,U.fundoR,U.daylightR||U.arestaR,U.zFundo,U.zAresta,!!relocar,historico);
}
function baciaLinhaCadastro(f){
  return !encaixeExtravasor.deObra(f)&&!['Extravasor','Caixa + extravasor'].includes(f.props?.ORIGEM);
}
function baciaRecuperaCadastroAntigo(base,atuais){
  const id=f=>f.id??f.fid??f.props?.FID??f.props?.OBJECTID??null;
  const atributos=f=>JSON.stringify(Object.entries(f.props||{}).sort(([a],[b])=>a.localeCompare(b)));
  const porAtributos=new Map();
  for(const f of base){
    const chave=atributos(f);porAtributos.set(chave,(porAtributos.get(chave)||0)+1);
  }
  return base.filter(f=>!atuais.some(g=>
    id(f)!=null&&id(g)!=null&&String(id(f))===String(id(g))||
    JSON.stringify(f.geom)===JSON.stringify(g.geom)||
    Object.keys(f.props||{}).length&&porAtributos.get(atributos(f))===1&&atributos(f)===atributos(g)));
}
async function baciaLimpaRampa(){
  const U=baciaAdotaSelecionada(),L=U?.Lv;
  const caixaEscolhida=()=>boxWorks.activeMode()==='rampa'
    ?S.layers.find(l=>String(l.id)===document.getElementById('bcWorkBox').value)
    :baciaCamadaSelecionada();
  if(!L||L!==caixaEscolhida()||!L.tinSurface?.rampa){toast('Selecione a caixa que contém a rampa a apagar.');return;}
  if(!canEditLayer(L,true))return;
  const D=L.tinSurface,projeto=S.projectId;
  if(!window.polygonClipping&&rainOpenings(D).some(o=>o.tipo==='ret'&&o.pos&&o.dir))await ensurePolyClip();
  if(S.projectId!==projeto||L!==caixaEscolhida()||!S.layers.includes(L)||D!==L.tinSurface||!D.rampa||!canEditLayer(L,true))return;

  const base=baciaBaseSemRampa(L,U.g);
  if(!base?.tinSurface||!base.features?.length){toast('Não foi possível recuperar a geometria da caixa sem a rampa.');return;}
  const B=base.tinSurface;
  B.rampa=null;delete B.encaixeExtravasor;delete B.volumeEscavacao;delete B.celulasVolume;
  const atuais=L.features.filter(baciaLinhaCadastro);
  const feicoes=base.features.filter(encaixeExtravasor.deObra);
  // No traçado manual antigo, as linhas CAD da caixa eram convertidas em
  // segmentos com origem Caixa. O registro anterior guarda o desenho inteiro.
  if(!D.rampa.sections&&!D.rampa.cadastroPreservado){
    feicoes.push(...baciaRecuperaCadastroAntigo(base.features.filter(baciaLinhaCadastro),atuais));
  }
  feicoes.push(...atuais,...L.features.filter(f=>f.props?.ORIGEM==='Extravasor'));
  const saidas=baciaClonaDados(rainOpenings(D));
  B.extravasores=saidas;B.extravasor=saidas[0]||baciaClonaDados(D.extravasor||D.p?.extravasor||null);
  if(B.p)B.p.extravasor=B.extravasor;
  if('chuvaCritica' in D)B.chuvaCritica=D.chuvaCritica;else delete B.chuvaCritica;
  // Prepare o encaixe dos extravasores antes de alterar a camada. Se o
  // terreno não admitir o encaixe, a rampa e o histórico continuam íntegros.
  const plano=saidas.some(o=>o.pos&&o.dir)?encaixeExtravasor.preparar({...L,tinSurface:B,features:feicoes},saidas,true):null;
  const historico=baciaAntesDaRampa(U),anteriores=L.features;
  L.tinSurface=B;L.features=feicoes;L._tinClipRings=base.clip||B.limites;
  delete L._baciaIntersecao;delete L._baciaTopoVersion;
  U.rampaInfo=null;U.Lrampa=null;U.Lfinal=null;U._baseState=null;
  U._baseDaylightR=U.daylightR=B.daylightR;U.extravasorInfo=B.extravasor;U.p.extravasor=B.extravasor;
  delete U.volumeEscavacao;delete U._relocarRollback;delete U._rampaTransaction;
  if(BACIA_RAMPA?.Lv===L){BACIA_RAMPA=null;setTool('select');}
  if(plano)encaixeExtravasor.instalar(L,plano,true);else encaixeExtravasor.atualizarAposObra(L);
  baciaAtualizaSelecaoSaida(L,anteriores);
  historico.rampaApagada=true;
  baciaRegistraRampa(historico,'exclusão da rampa',true);
  drawLayer(L);highlightSel();refreshUI();zApply();
  if(S._view==='v3d'&&typeof v3Auto==='function')v3Auto();
  baciaAtualizaBotaoMDT();boxWorks.refreshResults(U);
  baciaMostraAnguloDaRampa(L.tinSurface);
  window.GeoMineSessionAutosave?.markDirty('Rampa apagada');
  toast('Rampa apagada de '+L.name+'.');
}
/* gera o MDT cortado (escavado) no limite da última bacia criada */
function baciaGeraMDTCortado(){
  const U=baciaAdotaSelecionada();
  if(!U){ toast('Selecione a camada de uma caixa (ou crie uma) antes de gerar o MDT cortado'); return; }
  showLoad && showLoad('Escavando o MDT no limite da bacia…');
  setTimeout(()=>{
    try{
      // usa a grade de TRABALHO (a mesma que gerou a bacia): mais leve e alinhada
      // ao que se vê. A grade nativa poderia ter milhões de células e travar o 3D.
      const g=U.g;
      const R=baciaEscava(g, U.ctr, U.p, U.fundoR, U.arestaR, U.daylightR, U.zFundo, U.zAresta, U.rampaInfo);
      hideLoad && hideLoad();
      if(R.nova){
        U.volumeEscavacao=R.vol;
        if(U.Lv&&U.Lv.tinSurface) U.Lv.tinSurface.volumeEscavacao=R.vol;
        if(U.Lv&&U.Lv.tinSurface) U.Lv.tinSurface.celulasVolume=R.nCel;
        const out=document.getElementById('bcOut');
        if(out) out.innerHTML+='<br><b>Superfície da bacia gerada:</b> "'+R.nova+'" (grade '+(g.cs||1).toFixed(2)+' m)<br>'+
          'Só a caixa, recortada no limite (NoData fora). Trace o perfil com esta superfície + a topografia.<br>'+
          'Volume de escavação ≈ <b>'+R.vol.toLocaleString('pt-BR',{maximumFractionDigits:0})+' m³</b> · '+
          R.nCel.toLocaleString('pt-BR')+' células';
        toast('MDT cortado gerado — volume ≈ '+R.vol.toLocaleString('pt-BR',{maximumFractionDigits:0})+' m³');
        refreshUI();
      } else { toast('Não consegui criar o raster escavado'); }
    }catch(e){ hideLoad && hideLoad(); toast('Falha ao escavar: '+(e&&e.message||e)); }
  },30);
}
/* Após a caixa: o usuário TOCA o ponto onde a rampa chega (no fundo). */
var BACIA_RAMPA=null;
function baciaArmaRampa(Lv, p, ctr, fundoR, bocaR, zFundo, zMin,relocando,historico){
  BACIA_RAMPA={historico,Lv,p,ctr,fundoR,bocaR,zFundo,zMin,relocando:!!relocando,independent:boxWorks.activeMode()==='rampa'};
  if(typeof setTool==='function') setTool('baciaRampa');
  try{ baciaRampaBackstop(); }catch(e){}
  cmdLog('Rampa: toque o ponto do FUNDO por onde a rampa deve descer; Esc pula a rampa','info');
  toast('Toque o ponto onde a rampa deve chegar (no fundo da caixa)');
  const out=document.getElementById('bcOut');
  if(out) out.innerHTML+='<br><b style="color:var(--amber)">Toque o ponto de chegada da rampa</b> (na borda do fundo).';
}
function baciaRampaBackstop(){
  if(typeof map==='undefined' || !map || !map.getContainer) return false;
  const cont=map.getContainer(); if(cont._baciaRampaBS) return true; cont._baciaRampaBS=true;
  const LIMIAR=6;
  const llDe=ev=>{ const r=cont.getBoundingClientRect();
    return map.containerPointToLatLng([ev.clientX-r.left, ev.clientY-r.top]); };
  cont.addEventListener('pointerdown', ev=>{
    if(S.tool!=='baciaRampa') return; if(ev.button===1||ev.button===2) return;
    cont._brDown={x:ev.clientX, y:ev.clientY, moved:false};
  }, true);
  cont.addEventListener('pointermove', ev=>{
    if(S.tool!=='baciaRampa'||!cont._brDown) return;
    if(Math.abs(ev.clientX-cont._brDown.x)>LIMIAR||Math.abs(ev.clientY-cont._brDown.y)>LIMIAR)
      cont._brDown.moved=true;
  }, true);
  cont.addEventListener('pointerup', ev=>{
    if(S.tool!=='baciaRampa') return;
    const d=cont._brDown; cont._brDown=null;
    if(d && d.moved) return;
    Promise.resolve(baciaRampaClick(llDe(ev))).catch(e=>{
      BACIA_RAMPA=null;
      if(!baciaRollbackRelocacao())baciaRollbackGeracaoRampa();
      hideLoad&&hideLoad(); toast('Falha na rampa: '+(e&&e.message||e));
      if(typeof setTool==='function') setTool('pan');
    });
    ev.preventDefault(); ev.stopPropagation();
  }, true);
  return true;
}
async function baciaRampaClick(latlng){
  const R=BACIA_RAMPA,U=BACIA.ultima;
  if(!R||!U||U.Lv!==R.Lv||R.gerando)return;
  if(R.porCota){
    BACIA_RAMPA=null;setTool('select');
    if(boxWorks.activeMode()!=='rampa'||document.getElementById('bcRampCriteria').value!=='elevation'||document.getElementById('bcRampMethod').value!=='map'||String(R.Lv.id)!==document.getElementById('bcWorkBox').value)return;
    const p=fromWGS(R.Lv.crs||S.workCRS,latlng.lng,latlng.lat);
    return boxWorks.guidedRamp(false,baciaChegadaOrtogonal(p[0],p[1],U.fundoR,U.ctr));
  }
  R.gerando=true;
  const historico=R.historico||baciaAntesDaRampa(U);
  const vigente=()=>R===BACIA_RAMPA&&BACIA.ultima===U&&S.projectId===historico.project&&S.layers.includes(R.Lv);
  const c=fromWGS(S.workCRS, latlng.lng, latlng.lat);
  // O toque indica o lado desejado; o pé é encaixado exatamente na borda do
  // fundo. Assim um clique alguns pixels para dentro/fora nunca deixa a rampa
  // solta nem atravessando a caixa em posição acidental.
  const chegada=baciaChegadaOrtogonal(c[0],c[1],R.fundoR,R.ctr);
  await baciaGeraRampa(R.Lv, R.p, R.ctr, R.fundoR, R.bocaR, R.zFundo, R.zMin, chegada.p, chegada.dir,vigente);
  if(!vigente())return;
  if(BACIA.ultima){delete BACIA.ultima._relocarRollback;delete BACIA.ultima._rampaTransaction;}
  BACIA_RAMPA=null;
  if(R.independent)boxWorks.surveyManual(U);
  baciaRegistraRampa(historico,'geração da rampa de limpeza');
  if(!R.independent&&baciaEncadeiaExtravasor()) return;   // caixa → rampa → extravasor, só com cliques
  if(typeof setTool==='function') setTool('pan');
}
/* Posicionamento do extravasor: o toque é projetado na aresta superior e a
   implantação é desenhada para fora da caixa. Todas as linhas compartilham
   os mesmos nós XYZ e carregam dimensões/posição nos atributos. */
var BACIA_EXT=null;
/* Verdade de campo: extravasor EXISTE quando há feições desenhadas. O bloco
   `extravasor` do tinSurface guarda também o mero pré-dimensionamento, que não
   significa peça implantada — e por ele o encadeamento nunca disparava. */
function baciaExtravasorDesenhado(L){
  return (L&&L.features||[]).some(f=>String(f&&f.props&&f.props.ORIGEM||'')==='Extravasor');
}
/* Encadeamento do projeto: terminada a caixa (e a rampa, quando houver), o
   extravasor é o passo seguinte. Se está previsto e dimensionado, o programa
   já arma o toque na aresta — o usuário clica e ele sai desenhado. */
function baciaEncadeiaExtravasor(){
  const U=BACIA.ultima;
  if(!U||baciaExtravasorDesenhado(U.Lv)) return false;
  const chk=document.getElementById('bcExtOn');
  if(!chk||!chk.checked) return false;
  let E=null;
  try{ E=baciaDimensionaExtravasor(baciaExtravasorParametros(),U.zAresta,U.zFundo); }catch(e){ return false; }
  if(!E||!E.on||!E.ok) return false;
  try{ baciaArmaExtravasor(); }catch(e){ return false; }
  return S.tool==='baciaExt';
}
function baciaArmaExtravasor(){const L=BACIA.ultima?.Lv,unplaced=rainOpenings(L?.tinSurface).find(o=>!o.pos);return rainPlacementMode(unplaced?.id||null);}
function baciaExtBackstop(){
  if(typeof map==='undefined'||!map||!map.getContainer)return false;
  const cont=map.getContainer();if(cont._baciaExtBS)return true;cont._baciaExtBS=true;
  const LIMIAR=6,llDe=ev=>{const r=cont.getBoundingClientRect();
    return map.containerPointToLatLng([ev.clientX-r.left,ev.clientY-r.top]);};
  cont.addEventListener('pointerdown',ev=>{
    if(S.tool!=='baciaExt'||ev.button===1||ev.button===2)return;
    cont._beDown={x:ev.clientX,y:ev.clientY,moved:false};
  },true);
  cont.addEventListener('pointermove',ev=>{
    if(S.tool!=='baciaExt'||!cont._beDown)return;
    if(Math.abs(ev.clientX-cont._beDown.x)>LIMIAR||Math.abs(ev.clientY-cont._beDown.y)>LIMIAR)
      cont._beDown.moved=true;
  },true);
  cont.addEventListener('pointerup',ev=>{
    if(S.tool!=='baciaExt')return;const d=cont._beDown;cont._beDown=null;
    if(!d||d.moved||ev.button>0)return;
    try{baciaExtravasorClick(llDe(ev));}catch(e){
      BACIA_EXT=null;toast('Falha ao desenhar o extravasor: '+(e&&e.message||e));
      if(typeof setTool==='function')setTool('select');
    }
    ev.preventDefault();ev.stopPropagation();
  },true);return true;
}
function baciaCamposExtravasor(L){
  const defs=[
    ['ORIGEM','C',16,0],['EXT_ID','C',36,0],['NOME_EXT','C',64,0],['TIPO','C',50,0],['TIPO_EXT','C',16,0],
    ['Q_M3S','N',12,3],['LARG_M','N',12,2],['COMP_M','N',12,2],
    ['DECL_PCT','N',9,2],['AZIMUTE','N',9,2],['COTA_INI','N',12,2],
    ['COTA_FIM','N',12,2],['POS_E','N',16,3],['POS_N','N',16,3]
  ];
  L.fields=L.fields||[];
  defs.forEach(d=>{if(!L.fields.some(f=>String(f.name).toUpperCase()===d[0]))
    L.fields.push({name:d[0],type:d[1],length:d[2],decimal:d[3]});});
}
function baciaExtravasorClick(latlng){return rainPlaceClick(latlng);}
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  const t=e.target;if(t&&/INPUT|TEXTAREA|SELECT/.test(t.tagName))return;
  if(S.tool==='baciaRampa'){
    const voltou=baciaRollbackRelocacao();BACIA_RAMPA=null;
    if(BACIA.ultima)delete BACIA.ultima._rampaTransaction;
    if(typeof setTool==='function')setTool('select');
    toast(voltou?'Relocação cancelada; rampa anterior restaurada':'Posicionamento da rampa cancelado');
  }else if(S.tool==='baciaExt'){
    BACIA_EXT=null;if(typeof setTool==='function')setTool('select');
    toast('Posicionamento do extravasor cancelado');
  }
});
/* Gera a rampa na feição da bacia. pDest é encaixado na borda do fundo e
   dirForcada é a normal externa do segmento: a chegada fica exatamente a 90°. */
async function baciaGeraRampa(Lv, p, ctr, fundoR, bocaR, zFundo, zMin, pDest, dirForcada){
  const g=p.g;
  const arestaProjeto=(BACIA.ultima&&BACIA.ultima.arestaR)
    ?BACIA.ultima.arestaR:((fundoR||[]).map(q=>q.slice()));
  let dx=pDest[0]-ctr[0], dy=pDest[1]-ctr[1]; const dn=Math.hypot(dx,dy)||1;
  const dirO=(dirForcada&&isFinite(dirForcada[0])&&isFinite(dirForcada[1]))
    ? [dirForcada[0],dirForcada[1]] : [dx/dn,dy/dn];
  const perp=[-dirO[1],dirO[0]], hw=p.rampaW/2;
  const angCorte=baciaAnguloTaludeRampa(p),tanC=Math.tan(angCorte*Math.PI/180);
  const ir=p.rampaI/100, rampaLen=p.P/ir;
  const pFundo=[pDest[0], pDest[1]];                          // pé da rampa = ponto tocado (no fundo)
  const pTopo =[pFundo[0]+dirO[0]*rampaLen, pFundo[1]+dirO[1]*rampaLen]; // sobe p/ fora até o terreno
  const feats=[];
  const pista=[
    [pFundo[0]+perp[0]*hw, pFundo[1]+perp[1]*hw],
    [pTopo[0]+perp[0]*hw,  pTopo[1]+perp[1]*hw],
    [pTopo[0]-perp[0]*hw,  pTopo[1]-perp[1]*hw],
    [pFundo[0]-perp[0]*hw, pFundo[1]-perp[1]*hw],
  ]; pista.push(pista[0].slice());
  /* A pista sobe exatamente a profundidade P: toda seção transversal é
     horizontal e o topo termina na cota da aresta da caixa. Usar a cota do
     terreno no ponto final deformava a pista e alterava a declividade pedida. */
  const zTopoPista=zFundo+p.P;
  /* Cada superfície abaixo é um polígono simples. Mantê-la como multi:true
     exigiria Z aninhado; isso fazia o coletor TIN repetir apenas o primeiro Z
     do anel. Como simples, cada vértice conserva sua cota real. */
  feats.push({geom:pista, multi:false, zg:[zFundo, zTopoPista, zTopoPista, zFundo, zFundo],
    props:{TIPO:'Rampa — pista', DECL_PCT:+p.rampaI.toFixed(1), LARG_M:+p.rampaW.toFixed(1),
           COMP_M:+rampaLen.toFixed(1), COTA_TOPO:+zTopoPista.toFixed(2), COTA_FUNDO:+zFundo.toFixed(2)}});
  const NS=Math.max(4,Math.round(rampaLen/Math.max(1,(g.cs||1))));
  const ladosInfo=[];
  for(let lado=-1; lado<=1; lado+=2){
    const bordaPista=[], bordaTopo=[], zgP=[], zgT=[];
    for(let s=0;s<=NS;s++){
      const t=s/NS; const x=pFundo[0]+dirO[0]*rampaLen*t, y=pFundo[1]+dirO[1]*rampaLen*t;
      const zPista=zFundo + p.P*t;
      const bx=x+perp[0]*lado*hw, by=y+perp[1]*lado*hw;
      const zT=sampleZbil(g,bx,by);
      /* O talude da rampa encontra a SUPERFÍCIE FINAL DA CAIXA, não o terreno
         original. Na chegada, bx/by estão sobre o fundo e zAdj=zFundo:
         rec=0, eliminando as asas/arestas que avançavam além do fundo. */
      const zCx=baciaCotaEng(bx,by,ctr,p,fundoR,arestaProjeto,bocaR,
        zFundo,zMin,isFinite(zT)?zT:Infinity);
      const zAdj=(zCx!=null&&isFinite(zCx))?zCx:(isFinite(zT)?zT:zPista);
      const prof=Math.max(0, zAdj - zPista);
      const rec=prof/(tanC||1);
      const tx=bx+perp[0]*lado*rec, ty=by+perp[1]*lado*rec;
      bordaPista.push([bx,by]); zgP.push(zPista);
      bordaTopo.push([tx,ty]);  zgT.push(zAdj);
    }
    const ring=bordaPista.concat(bordaTopo.slice().reverse()); ring.push(ring[0].slice());
    const zg=zgP.concat(zgT.slice().reverse()); zg.push(zg[0]);
    feats.push({geom:ring, multi:false, zg,
      props:{TIPO:'Rampa — talude '+(lado<0?'esq.':'dir.'), DECL_PCT:+angCorte.toFixed(1)}});
    ladosInfo.push({lado,ring:ring.map(q=>q.slice()),bp:bordaPista.map(q=>q.slice()),
      bt:bordaTopo.map(q=>q.slice()),zp:zgP.slice(),zt:zgT.slice()});
  }
  // FUNDE de verdade o limite externo da caixa com pista + taludes. Antes as
  // feições eram apenas concatenadas na mesma camada, deixando polígonos
  // sobrepostos e todas as linhas internas aparentes.
  showLoad&&showLoad('Fundindo a rampa com a caixa…');
  await ensurePolyClip();
  const fecha=r=>{
    const q=(r||[]).map(c=>[c[0],c[1]]);
    if(q.length){
      const a=q[0],b=q[q.length-1];
      if(Math.hypot(a[0]-b[0],a[1]-b[1])>1e-8) q.push(a.slice());
    }
    return q;
  };
  const base=fecha(bocaR);
  const polys=[[base]];
  const polysRampa=[];
  feats.forEach(f=>{
    const rings=(f.multi&&Array.isArray(f.geom[0][0]))?f.geom:[f.geom];
    if(rings&&rings.length){
      const poly=rings.map(fecha);
      polys.push(poly); polysRampa.push(poly);
    }
  });
  const rampaUniao=polygonClipping.union(...polysRampa.map(poly=>[poly]));
  const uniao=polygonClipping.union(...polys.map(poly=>[poly]));
  const contornos=mpToFeatures(uniao).map((f,i)=>{
    f.props=Object.assign({},f.props,{
      TIPO:'Contorno fundido',
      DECL_PCT:+p.rampaI.toFixed(1), LARG_M:+p.rampaW.toFixed(1),
      COMP_M:+rampaLen.toFixed(1), COTA_TOPO:+zTopoPista.toFixed(2),
      COTA_FUNDO:+zFundo.toFixed(2)
    });
    f.props.FID=i;
    return f;
  });
  /* Caixa e rampa são conectadas; portanto a obra deve possuir um único
     limite. Se uma operação booleana deixar algum fragmento numérico isolado,
     conserva-se o componente principal, de maior área. */
  contornos.sort((a,b)=>(b.props.AREA_M2||0)-(a.props.AREA_M2||0));
  const contorno=contornos.length?[contornos[0]]:[];
  if(!contorno.length) throw new Error('a união geométrica da caixa com a rampa ficou vazia');

  /* Reconstrói a cota do limite fundido. Os novos vértices criados nas
     interseções booleanas não existiam nas feições originais; a cota é
     interpolada no segmento de origem mais próximo. Em encontros de duas
     superfícies, prevalece a menor cota (superfície de corte/projeto). */
  const fontesZ=[];
  const incluiFonte=(ring,zs)=>{
    const r=fecha(ring); if(!r.length) return;
    let z=(zs||[]).slice();
    if(z.length===r.length-1) z.push(z[0]);
    while(z.length<r.length) z.push(z.length?z[z.length-1]:zMin);
    fontesZ.push({r,z});
  };
  incluiFonte(base,base.map(q=>{const z=sampleZbil(g,q[0],q[1]);return isFinite(z)?z:zMin;}));
  feats.forEach(f=>{
    const rs=(f.multi&&Array.isArray(f.geom[0]&&f.geom[0][0]))?f.geom:[f.geom];
    const zrs=(f.multi&&Array.isArray(f.zg&&f.zg[0]))?f.zg:[f.zg];
    rs.forEach((r,ri)=>incluiFonte(r,zrs[ri]||[]));
  });
  const zNoLimite=pt=>{
    let bd=Infinity,bz=NaN;
    fontesZ.forEach(F=>{
      for(let i=0;i<F.r.length-1;i++){
        const a=F.r[i],b=F.r[i+1],dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy;
        let t=den?((pt[0]-a[0])*dx+(pt[1]-a[1])*dy)/den:0;
        t=Math.max(0,Math.min(1,t));
        const qx=a[0]+t*dx,qy=a[1]+t*dy,d=(pt[0]-qx)**2+(pt[1]-qy)**2;
        const za=F.z[i],zb=F.z[i+1],z=isFinite(za)&&isFinite(zb)?za+t*(zb-za):(isFinite(za)?za:zb);
        if(d<bd-1e-8 || (Math.abs(d-bd)<=1e-8 && isFinite(z) && (!isFinite(bz)||z<bz))){
          bd=d;bz=z;
        }
      }
    });
    if(isFinite(bz)) return bz;
    const z=sampleZbil(g,pt[0],pt[1]); return isFinite(z)?z:zMin;
  };
  contorno.forEach(f=>{ f.zg=f.geom.map(r=>r.map(zNoLimite)); });
  // O contorno fundido elimina a sobreposição externa, mas o projeto precisa
  // continuar mostrando a caixa COMPLETA: fundo, aresta superior, pista e os
  // dois taludes. Copiamos essas superfícies 3D depois do contorno para que as
  // linhas internas fiquem visíveis e editáveis na mesma camada final.
  const internas=[];
  (Lv.features||[]).filter(f=>!/Boca|daylight/i.test(String((f.props||{}).TIPO||''))).forEach(f=>{
    const tipo=String((f.props||{}).TIPO||'');
    const zSecao=/Fundo/i.test(tipo)?zFundo:zMin;
    const rings=(f.multi&&Array.isArray(f.geom[0][0]))?f.geom:[f.geom];
    const original=[rings.map(fecha)];
    let recortada;
    try{ recortada=polygonClipping.difference(original,rampaUniao); }
    catch(_){ recortada=original; }
    recortada.forEach(poly=>internas.push({
      geom:poly,multi:true,zg:poly.map(r=>r.map(()=>zSecao)),props:Object.assign({},f.props)
    }));
  });
  const rampas=feats.map(f=>({
    geom:f.geom, multi:f.multi, zg:f.zg, props:Object.assign({},f.props)
  }));
  /* A TIN elimina XY duplicado conservando a primeira ocorrência. Colocar as
     superfícies da rampa antes das seções antigas faz a cota escavada vencer
     exatamente nas interseções; depois entram caixa e limite externo. */
  const todas=rampas.concat(internas,contorno);
  const crs = Lv.crs || S.workCRS;
  const Lnovo = addLayer({sourceLayer:Lv,
    name:'Bacia de retenção — caixa + rampa fundidas', gtype:'polygon', crs, features:todas,
    fields:[
      {name:'FID',type:'N',length:9,decimal:0},
      {name:'TIPO',type:'C',length:22,decimal:0},{name:'COTA_MIN',type:'N',length:10,decimal:2},
      {name:'COTA_FUNDO',type:'N',length:10,decimal:2},{name:'PROF_M',type:'N',length:8,decimal:2},
      {name:'AREA_M2',type:'N',length:14,decimal:1},{name:'DECL_PCT',type:'N',length:8,decimal:1},
      {name:'LARG_M',type:'N',length:8,decimal:1},{name:'COMP_M',type:'N',length:10,decimal:1},
      {name:'COTA_TOPO',type:'N',length:10,decimal:2},{name:'AREA_HA',type:'N',length:12,decimal:4},
      {name:'PERIM_M',type:'N',length:12,decimal:2}],
    color:'#c25b1a'
  });
  hideLoad&&hideLoad();
  if(Lnovo){
    Lnovo.fill=0.10; if(Lnovo.sym){Lnovo.sym.fill=0.10;}
    Lnovo._tinClipRings=contorno.flatMap(f=>f.geom.map(r=>r.map(q=>q.slice())));
    /* Descrição persistente da superfície única. O coletor TIN a usa para
       preencher o interior com cotas de projeto e impedir ligações diagonais
       entre seções que apenas se sobrepunham em planta. */
    Lnovo.tinSurface={
      kind:'bacia-rampa-v1',cs:g.cs||1,ctr:ctr.slice(),
      p:{P:p.P,angInt:p.angInt,angCorte:p.angCorte,rampaAngCorte:p.rampaAngCorte??null,bermOn:!!p.bermOn,
        talH:p.talH,bermW:p.bermW,bermMinH:p.bermMinH,talSym:!!p.talSym,bermBoca:baciaBermaBoca(p),C:p.C,L:p.L,ang:p.ang,
        extravasor:p.extravasor||null},
      fundoR:fecha(fundoR),arestaR:fecha(arestaProjeto),
      daylightR:base.map(q=>q.slice()),zFundo,zAresta:zMin,
      limites:contorno.flatMap(f=>f.geom.map(r=>r.map(q=>q.slice()))),
      rampa:{pFundo:pFundo.slice(),dirO:dirO.slice(),rampaLen,P:p.P,largura:p.rampaW,angCorte,tanC,cutSide:1/tanC,
        pista:pista.map(q=>q.slice()),lados:ladosInfo},
      extravasor:p.extravasor||null
    };
    try{ drawLayer(Lnovo); }catch(e){}
  }
  let Lsim=null;
  if(Lnovo){
    const antiga=BACIA.ultima&&BACIA.ultima.Lsim;
    if(antiga){ antiga.visible=false; try{ drawLayer(antiga); }catch(e){} }
    try{ Lsim=baciaCriaSimbolos(p,arestaProjeto,fundoR,base,zMin,zFundo,pista);if(!treePlacedAtSelection.has(Lsim))placeProductAbove(Lsim,Lnovo); }catch(e){}
    S.activeId=Lnovo.id;
  }
  // desliga a camada só-da-caixa (mantém no projeto, mas a nova é a boa)
  if(Lv){ Lv.visible=false; try{ drawLayer(Lv); }catch(e){} }
  refreshUI();
  // aponta a geometria da bacia para a NOVA camada e guarda a rampa (p/ MDT cortado)
  if(BACIA.ultima && BACIA.ultima.Lv===Lv){
    BACIA.ultima.Lv=Lnovo;
    BACIA.ultima.Lsim=Lsim;
    BACIA.ultima.rampaInfo={ pista: pista.slice(), pFundo:[pFundo[0],pFundo[1]], dirO:[dirO[0],dirO[1]], rampaLen, P:p.P };
  }
  const out=document.getElementById('bcOut');
  if(out) out.innerHTML+='<br><b>Rampa criada</b> · '+p.rampaW+' m × '+rampaLen.toFixed(1)+' m ('+p.rampaI+'%), taludes a '+angCorte+'°'+
    '<br><span style="color:var(--ink-dim)">Um único contorno externo; fundo, aresta, pista e taludes com Z por vértice, prontos para TIN e perfis.</span>';
  try{ baciaAtualizaBotaoMDT(); }catch(e){}
  toast('Caixa e rampa fundidas em uma única camada');
}

/* ==========================================================================
   RAMPA POR LINHAS DE QUEBRA — encontro real com o MDT

   A versão anterior criava polígonos de pista e dois polígonos de talude e
   depois tentava uni-los à caixa. Isso introduzia superfícies sobrepostas e
   arestas artificiais no TIN. A rampa agora é uma obra linear independente:
     • marcha sobre o MDT nas duas bordas e no eixo;
     • encontra, por bisseção, o primeiro ponto onde a cota de projeto alcança
       a cota do terreno;
     • corta cada borda na sua própria interseção;
     • cria somente linhas 3D: bordas, eixo, chegada e encontro com o terreno.
   A pista continua registrada em BACIA.ultima.rampaInfo para a geração do
   raster escavado, mas nenhum talude decorativo é criado.                    */
function baciaRampaIntersecao(g,pFundo,dirO,perp,afast,zFundo,decl,maxBase){
  const cel=Math.max(.25,Math.min(2,Math.max(g.cs||1,g.csy||g.cs||1)*.5));
  const maxD=Math.min(5000,Math.max(maxBase*4,maxBase+500,250));
  const ponto=s=>[pFundo[0]+dirO[0]*s+perp[0]*afast,
                   pFundo[1]+dirO[1]*s+perp[1]*afast];
  const amostra=s=>{
    const q=ponto(s),zt=sampleZbil(g,q[0],q[1]),zr=zFundo+decl*s;
    return {s,p:q,zt,zr,d:isFinite(zt)?zr-zt:NaN};
  };
  let ant=null,ultimo=null,melhor=null;
  for(let s=0;s<=maxD;s+=cel){
    const a=amostra(s); if(!isFinite(a.d))continue;
    ultimo=a;
    if(!melhor||Math.abs(a.d)<Math.abs(melhor.d))melhor=a;
    /* A rampa começa enterrada (d<0). A primeira mudança para d>=0 é o
       daylight real. Ignora um contato numérico no próprio pé. */
    if(ant&&ant.d<0&&a.d>=0&&a.s>cel){
      let lo=ant.s,hi=a.s;
      for(let k=0;k<24;k++){
        const mi=(lo+hi)/2,m=amostra(mi);
        if(!isFinite(m.d)){hi=mi;continue;}
        if(m.d>=0)hi=mi;else lo=mi;
      }
      const hit=amostra((lo+hi)/2);
      hit.zr=isFinite(hit.zt)?hit.zt:hit.zr; // fecha sem degrau no terreno
      return hit;
    }
    ant=a;
  }
  /* Um MDT recortado pode terminar antes do encontro. O perfil foi
     extrapolado por todo o trecho válido acima; recorta agora no ponto de
     menor diferença projeto–terreno, em vez de voltar ao comprimento teórico
     (que criava a ponta da rampa suspensa ou atravessando o terreno). */
  if(melhor) return Object.assign({},melhor,{zr:melhor.zt,fallback:true});
  const fb=amostra(Math.max(cel,Math.min(maxD,maxBase)));
  return Object.assign({},ultimo||fb,{fallback:true});
}

/* Linha de encontro do talude lateral da rampa com a superfície final.
   Em cada progressiva, parte do pé da pista e marcha transversalmente até o
   talude de corte alcançar a caixa/MDT. As pontas coincidem com a pista, por
   isso o polígono lateral é soldável ao daylight da caixa sem remendos. */
function baciaRampaTaludeLateral(g,p,ctr,fundoR,arestaR,bocaR,zFundo,zAresta,
  pFundo,dirO,perp,lado,largura,decl,comprimento,anguloInformado=p.rampaAngCorte){
  const tanC=Math.tan(baciaAnguloTaludeRampa(p,anguloInformado)*Math.PI/180);
  const ds=Math.max(.5,Math.min(2,g.cs||1));
  const dt=Math.max(.35,Math.min(1.5,(g.cs||1)*.5));
  const n=Math.max(2,Math.ceil(comprimento/ds));
  const pe=[],encontro=[],zp=[],ze=[],ss=[];
  const superficie=(x,y)=>{
    const zt=sampleZbil(g,x,y);
    const zc=baciaCotaEng(x,y,ctr,p,fundoR,arestaR,bocaR,
      zFundo,zAresta,Number.isFinite(zt)?zt:Infinity);
    return Number.isFinite(zc)?zc:(Number.isFinite(zt)?zt:NaN);
  };
  /* Avaliação numa progressiva qualquer: o mesmo cálculo do laço principal,
     encapsulado para poder BISSECAR entre progressivas quando o encontro
     cruza uma linha de quebra da caixa (crista, berma, pé). */
  const avalia=s=>{
    const zr=zFundo+decl*s;
    const bx=pFundo[0]+dirO[0]*s+perp[0]*lado*largura;
    const by=pFundo[1]+dirO[1]*s+perp[1]*lado*largura;
    const B=[bx,by];
    let z0=superficie(bx,by),hit=B.slice(),zh=zr,achou=false;
    if(Number.isFinite(z0)&&z0>zr+.02){
      let ant={d:0,gap:zr-z0,p:B.slice(),zt:z0};
      let melhor={abs:Math.abs(ant.gap),p:B.slice(),zt:z0};
      const maxT=Math.max(50,Math.min(800,(z0-zr)/(tanC||1)*6+100));
      for(let d=dt;d<=maxT;d+=dt){
        const x=bx+perp[0]*lado*d,y=by+perp[1]*lado*d;
        const zt=superficie(x,y);if(!Number.isFinite(zt))break;
        const gap=zr+tanC*d-zt;
        if(Math.abs(gap)<melhor.abs)melhor={abs:Math.abs(gap),p:[x,y],zt};
        if(ant.gap<0&&gap>=0){
          let lo=ant.d,hi=d;
          for(let k=0;k<18;k++){
            const md=(lo+hi)/2,mx=bx+perp[0]*lado*md,my=by+perp[1]*lado*md;
            const mz=superficie(mx,my),mg=zr+tanC*md-mz;
            if(!Number.isFinite(mz)||mg>=0)hi=md;else lo=md;
          }
          const dd=(lo+hi)/2;
          hit=[bx+perp[0]*lado*dd,by+perp[1]*lado*dd];
          zh=superficie(hit[0],hit[1]);if(!Number.isFinite(zh))zh=zr+tanC*dd;
          achou=true;
          break;
        }
        ant={d,gap,p:[x,y],zt};
      }
      /* Se o recorte do MDT acaba antes da troca de sinal, não recolhe a
         crista para o pé da pista. Conserva o ponto extrapolado mais próximo
         da superfície, que é geometricamente muito mais estável e evita
         triângulos verticais/"voando" na borda. */
      if(!achou&&melhor&&melhor.p){
        hit=melhor.p.slice();zh=melhor.zt;
      }
    }
    return {B,zr,hit,zh};
  };
  for(let i=0;i<=n;i++){
    const s=comprimento*i/n, a=avalia(s);
    pe.push(a.B);zp.push(a.zr);encontro.push(a.hit);ze.push(a.zh);ss.push(s);
  }
  /* SEM CORDA NAS QUEBRAS: entre duas progressivas o encontro pode atravessar
     crista, berma ou pé da caixa; a corda mergulhava até ~1 m abaixo da linha
     ("arredondamento" que não existe no projeto). Para cada linha de quebra,
     acha-se por bisseção a progressiva em que o encontro cruza o anel em
     planta e insere-se ali um vértice EXATO — o mesmo ponto XYZ da quebra. */
  try{
    const fecha=r=>{const q=(r||[]).map(c=>[c[0],c[1]]);
      if(q.length&&Math.hypot(q[0][0]-q[q.length-1][0],q[0][1]-q[q.length-1][1])>1e-8)q.push(q[0].slice());
      return q;};
    const quebras=[fecha(arestaR),fecha(fundoR)];
    if(typeof bufferPoligono==='function'&&baciaUsaBermas(p,p.P)){
      const tanI=Math.tan(p.angInt*Math.PI/180);
      const dTot=baciaTaludeDistParaH(p.P,tanI,p);
      const nB=Math.floor((p.P-1e-7)/p.talH);
      for(let k=1;k<=nB;k++){
        const h=k*p.talH,dPe=h/tanI+(k-1)*p.bermW;
        const rPe=bufferPoligono(fecha(arestaR),-Math.max(0,dTot-dPe),false,8);
        const rCr=bufferPoligono(fecha(arestaR),-Math.max(0,dTot-dPe-p.bermW),false,8);
        if(rPe&&rPe.length>2)quebras.push(fecha(rPe));
        if(rCr&&rCr.length>2)quebras.push(fecha(rCr));
      }
    }
    /* BERMAS EXTERNAS: no corte alto o encontro escala a parede externa e
       cruza os anéis de berma (offset PARA FORA da crista). Sem esses anéis
       na lista, o encontro corta as bermas em corda e os quadriláteros do
       talude varrem por baixo das linhas. O alcance vem da altura que o
       encontro realmente atinge. */
    if(typeof bufferPoligono==='function'&&baciaBermaBoca(p)>0){
      const rBb=bufferPoligono(fecha(arestaR),baciaBermaBoca(p),false,8);
      if(rBb&&rBb.length>2)quebras.push(fecha(rBb));
    }
    if(typeof bufferPoligono==='function'&&p.bermOn){
      let zeMax=-Infinity;for(let i=0;i<ze.length;i++)if(Number.isFinite(ze[i])&&ze[i]>zeMax)zeMax=ze[i];
      const hExt=zeMax-zAresta;
      if(baciaUsaBermas(p,hExt)){
        const kMax=Math.min(24,Math.floor((hExt-1e-7)/p.talH)),tanCaixa=Math.tan(p.angCorte*Math.PI/180);
        for(let k=1;k<=kMax;k++){
          const h=k*p.talH,dPe=baciaBermaBoca(p)+h/tanCaixa+(k-1)*p.bermW;
          const rPe=bufferPoligono(fecha(arestaR),dPe,false,8);
          const rCr=bufferPoligono(fecha(arestaR),dPe+p.bermW,false,8);
          if(rPe&&rPe.length>2)quebras.push(fecha(rPe));
          if(rCr&&rCr.length>2)quebras.push(fecha(rCr));
        }
      }
    }
    const ladoDe=(pt,ring)=>baciaDentro(pt[0],pt[1],ring)?-1:1;
    quebras.forEach(ring=>{
      for(let i=encontro.length-1;i>=1;i--){
        const A=encontro[i-1],B=encontro[i];
        if(ladoDe(A,ring)===ladoDe(B,ring))continue;
        let lo=ss[i-1],hi=ss[i],eLo=A,alvo=ladoDe(A,ring);
        for(let k=0;k<22;k++){
          const sm=(lo+hi)/2,am=avalia(sm);
          if(ladoDe(am.hit,ring)===alvo){lo=sm;eLo=am.hit;}else hi=sm;
        }
        const sIns=(lo+hi)/2,aIns=avalia(sIns);
        /* A bisseção em s deixa o ponto a mícrons do anel; NÃO reprojetar no
           anel (em anéis grandes o ponto mais próximo pode saltar para outro
           trecho). Se por acaso ficou longe (tangência mal detectada), pula. */
        const q=aIns.hit;
        if(baciaDistRing(q[0],q[1],ring)>Math.max(0.5,(g.cs||1)))continue;
        const zq=superficie(q[0],q[1]);
        if(Math.hypot(q[0]-A[0],q[1]-A[1])<1e-6||Math.hypot(q[0]-B[0],q[1]-B[1])<1e-6)continue;
        encontro.splice(i,0,[q[0],q[1]]);
        const colapsado=Math.hypot(q[0]-aIns.B[0],q[1]-aIns.B[1])<1e-6;
        ze.splice(i,0,colapsado?aIns.zr:(Number.isFinite(zq)?zq:aIns.zh));
        pe.splice(i,0,aIns.B);
        zp.splice(i,0,aIns.zr);
        ss.splice(i,0,sIns);
      }
    });
  }catch(e){}
  const ring=pe.concat(encontro.slice().reverse());
  const zg=zp.concat(ze.slice().reverse());
  if(ring.length){ring.push(ring[0].slice());zg.push(zg[0]);}
  return {pe,encontro,zp,ze,ring,zg,lado};
}

function baciaMaiorAnel(mp){
  const fs=mpToFeatures(mp||[]);
  fs.sort((a,b)=>(b.props&&b.props.AREA_M2||0)-(a.props&&a.props.AREA_M2||0));
  if(!fs.length)return null;
  const f=fs[0],rings=(f.multi&&Array.isArray(f.geom&&f.geom[0]&&f.geom[0][0]))?f.geom:[f.geom];
  return rings&&rings[0]?rings[0].map(q=>q.slice()):null;
}

/* Converte TODAS as feições poligonais da caixa em linhas 3D. Nos pontos em
   que aresta/daylight atravessam o corredor da rampa, divide o segmento nas
   interseções e descarta somente o trecho interno à pista. Dessa forma a
   camada final conserva fundo, aresta e encontro com o terreno, mas não deixa
   linhas antigas cruzando por cima da rampa. */
function baciaConsolidaLinhas(feats,tol){
  tol=Math.max(1e-9,+tol||1e-7);
  const grupos=new Map(),soltas=[];
  (feats||[]).forEach((f,idx)=>{
    if(!f?.geom||f.geom.length<2)return;
    const zs=f.zg||[],z0=+zs[0],z1=+zs[zs.length-1],constante=Number.isFinite(z0)&&
      Number.isFinite(z1)&&Math.abs(z0-z1)<=1e-5;
    if(!constante){soltas.push(f);return;}
    const k=String(f.props?.ORIGEM||'')+'|'+String(f.props?.TIPO||'')+'|'+z0.toFixed(4);
    if(!grupos.has(k))grupos.set(k,[]);grupos.get(k).push(f);
  });
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  for(const fs of grupos.values()){
    const pend=fs.map(f=>({geom:f.geom.map(p=>p.slice()),zg:(f.zg||[]).slice(),
      multi:false,props:{...(f.props||{})}}));
    while(pend.length){
      const cur=pend.pop();let mudou=true;
      while(mudou){
        mudou=false;
        for(let i=0;i<pend.length;i++){
          const q=pend[i],a=cur.geom[0],b=cur.geom.at(-1),c=q.geom[0],d=q.geom.at(-1);
          if(dist(b,c)<=tol){
            q.geom[0]=b.slice();q.zg[0]=cur.zg.at(-1);
            cur.geom.push(...q.geom.slice(1));cur.zg.push(...q.zg.slice(1));
          }else if(dist(b,d)<=tol){
            q.geom.reverse();q.zg.reverse();q.geom[0]=b.slice();q.zg[0]=cur.zg.at(-1);
            cur.geom.push(...q.geom.slice(1));cur.zg.push(...q.zg.slice(1));
          }else if(dist(a,d)<=tol){
            q.geom[q.geom.length-1]=a.slice();q.zg[q.zg.length-1]=cur.zg[0];
            cur.geom=q.geom.slice(0,-1).concat(cur.geom);cur.zg=q.zg.slice(0,-1).concat(cur.zg);
          }else if(dist(a,c)<=tol){
            q.geom.reverse();q.zg.reverse();q.geom[q.geom.length-1]=a.slice();q.zg[q.zg.length-1]=cur.zg[0];
            cur.geom=q.geom.slice(0,-1).concat(cur.geom);cur.zg=q.zg.slice(0,-1).concat(cur.zg);
          }else continue;
          pend.splice(i,1);mudou=true;break;
        }
      }
      soltas.push(cur);
    }
  }
  return soltas;
}
function baciaCaixaParaLinhas(Lv,pista){
  const out=[];
  const cruzT=(a,b,c,d)=>{
    const rx=b[0]-a[0],ry=b[1]-a[1],sx=d[0]-c[0],sy=d[1]-c[1];
    const den=rx*sy-ry*sx;if(Math.abs(den)<1e-12)return null;
    const qx=c[0]-a[0],qy=c[1]-a[1];
    const t=(qx*sy-qy*sx)/den,u=(qx*ry-qy*rx)/den;
    return t>1e-8&&t<1-1e-8&&u>=-1e-8&&u<=1+1e-8?t:null;
  };
  (Lv&&Lv.features||[]).forEach(f=>{
    if(String(f.props?.ORIGEM||'')==='Extravasor'){out.push(baciaClonaDados(f));return;}
    const rings=(f.multi&&Array.isArray(f.geom&&f.geom[0]&&f.geom[0][0]))?f.geom:[f.geom];
    const zrs=(f.multi&&Array.isArray(f.zg&&f.zg[0]))?f.zg:[f.zg||[]];
    rings.forEach((ring,ri)=>{
      if(!ring||ring.length<2)return;const zs=zrs[ri]||[];
      for(let i=0;i<ring.length-1;i++){
        const a=ring[i],b=ring[i+1],za=isFinite(zs[i])?zs[i]:0,zb=isFinite(zs[i+1])?zs[i+1]:za;
        const ts=[0,1];
        for(let k=0;k<pista.length-1;k++){const t=cruzT(a,b,pista[k],pista[k+1]);if(t!=null)ts.push(t);}
        ts.sort((x,y)=>x-y);
        for(let k=0;k<ts.length-1;k++){
          const t0=ts[k],t1=ts[k+1];if(t1-t0<1e-8)continue;
          const tm=(t0+t1)/2,m=[a[0]+(b[0]-a[0])*tm,a[1]+(b[1]-a[1])*tm];
          if(baciaDentro(m[0],m[1],pista))continue;
          const p0=[a[0]+(b[0]-a[0])*t0,a[1]+(b[1]-a[1])*t0];
          const p1=[a[0]+(b[0]-a[0])*t1,a[1]+(b[1]-a[1])*t1];
          out.push({geom:[p0,p1],multi:false,zg:[za+(zb-za)*t0,za+(zb-za)*t1],
            props:Object.assign({},f.props,{ORIGEM:'Caixa'})});
        }
      }
    });
  });
  /* As bermas eram geradas originalmente segmento a segmento. A consolidação
     remove as falsas lacunas de renderização sem fechar o vão real da pista. */
  return baciaConsolidaLinhas(out,1e-6);
}

function baciaProjLinha(q,linha){
  let best=null;
  for(let i=1;i<(linha||[]).length;i++){
    const a=linha[i-1],b=linha[i],dx=b[0]-a[0],dy=b[1]-a[1],dd=dx*dx+dy*dy,
      t=Math.max(0,Math.min(1,dd?((q[0]-a[0])*dx+(q[1]-a[1])*dy)/dd:0)),
      p=[a[0]+dx*t,a[1]+dy*t],d=Math.hypot(q[0]-p[0],q[1]-p[1]);
    if(!best||d<best.d)best={p,d,i,t};
  }
  return best;
}
/* Insere o ponto na própria breakline. geom e zg são alterados juntos para
   que TIN, DXF e desenho 2D recebam a mesma topologia. */
function baciaInjetaPontoLinha(geom,zg,p,z,tol){
  const b=baciaProjLinha(p,geom);if(!b||b.d>tol)return null;
  const eps=Math.max(1e-8,tol*1e-5),q=[p[0],p[1]];
  if(Math.hypot(geom[b.i-1][0]-q[0],geom[b.i-1][1]-q[1])<=eps){
    geom[b.i-1]=q;if(zg)zg[b.i-1]=z;return q;
  }
  if(Math.hypot(geom[b.i][0]-q[0],geom[b.i][1]-q[1])<=eps){
    geom[b.i]=q;if(zg)zg[b.i]=z;return q;
  }
  geom.splice(b.i,0,q);if(zg)zg.splice(b.i,0,z);return q;
}
/* Projeta e insere no anel do limite; o retorno é o MESMO nó que deve ser
   atribuído ao extremo da crista/pé. */
function baciaSoldaPontoNoAnel(ring,p,tol){
  const b=baciaProjLinha(p,ring);if(!b||b.d>tol)return null;
  const q=b.p,eps=Math.max(1e-8,tol*1e-5);
  if(Math.hypot(ring[b.i-1][0]-q[0],ring[b.i-1][1]-q[1])<=eps)return ring[b.i-1].slice();
  if(Math.hypot(ring[b.i][0]-q[0],ring[b.i][1]-q[1])<=eps)return ring[b.i].slice();
  ring.splice(b.i,0,q.slice());return q.slice();
}
/* Curva de nível exata sobre o talude lateral da rampa. Cada quadrilátero é
   triangulado como no TIN e cortado pela cota da berma; as peças são depois
   encadeadas em uma breakline contínua. */
function baciaContornoTaludeCota(tal,z,props){
  const segs=[],eps=1e-8;
  const cortaTri=vs=>{
    const pts=[];
    const add=p=>{if(!pts.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<1e-7))pts.push(p);};
    for(let k=0;k<3;k++){
      const a=vs[k],b=vs[(k+1)%3],da=a[2]-z,db=b[2]-z;
      if(Math.abs(da)<=eps)add([a[0],a[1]]);
      if(Math.abs(db)<=eps)add([b[0],b[1]]);
      if(da*db<-eps*eps){const t=(z-a[2])/(b[2]-a[2]);add([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
    }
    if(pts.length<2)return;
    let aa=pts[0],bb=pts[1],bd=Math.hypot(aa[0]-bb[0],aa[1]-bb[1]);
    for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++){
      const d=Math.hypot(pts[i][0]-pts[j][0],pts[i][1]-pts[j][1]);
      if(d>bd){bd=d;aa=pts[i];bb=pts[j];}
    }
    if(bd>1e-7)segs.push({geom:[aa,bb],zg:[z,z],multi:false,props:{...props}});
  };
  const n=Math.min(tal.pe.length,tal.encontro.length,tal.zp.length,tal.ze.length);
  for(let i=0;i<n-1;i++){
    const a=[...tal.pe[i],tal.zp[i]],b=[...tal.pe[i+1],tal.zp[i+1]],
      c=[...tal.encontro[i+1],tal.ze[i+1]],d=[...tal.encontro[i],tal.ze[i]];
    cortaTri([a,b,c]);cortaTri([a,c,d]);
  }
  return baciaConsolidaLinhas(segs,1e-5);
}
function baciaBermasDaRampa(talE,talD,caixa,p,g){
  const niveis=new Map();
  (caixa||[]).forEach(f=>{
    const tipo=String(f.props?.TIPO||'');if(!/berma/i.test(tipo)||!f.zg?.length)return;
    const z=+f.zg[0];if(!Number.isFinite(z))return;
    const k=tipo+'|'+z.toFixed(4);if(!niveis.has(k))niveis.set(k,{tipo,z,ends:[]});
    const o=niveis.get(k);o.ends.push(f.geom[0],f.geom.at(-1));
  });
  const out=[],tol=Math.max(2,(g.cs||1)*4,(p.rampaW||0)*2,(p.bermW||0)*3);
  for(const nv of niveis.values()){
    const usados=new Set();
    [[talE,'esquerdo'],[talD,'direito']].forEach(([tal,lado])=>{
      const fs=baciaContornoTaludeCota(tal,nv.z,{ORIGEM:'Rampa',CLASSE:'Berma',
        TIPO:'Berma na cota '+nv.z.toFixed(2)+' m (lado '+lado+') — talude da rampa'});
      for(const f of fs){
        let soldouCaixa=false;
        for(const j of [0,f.geom.length-1]){
          let bi=-1,bd=Infinity;
          nv.ends.forEach((q,i)=>{if(usados.has(i))return;const d=Math.hypot(q[0]-f.geom[j][0],q[1]-f.geom[j][1]);if(d<bd){bd=d;bi=i;}});
          if(bi>=0&&bd<=tol){f.geom[j]=nv.ends[bi].slice();usados.add(bi);soldouCaixa=true;}
          const q=f.geom[j],bp=baciaProjLinha(q,tal.pe),bc=baciaProjLinha(q,tal.encontro);
          const alvo=!bc||(bp&&bp.d<=bc.d)?[tal.pe,tal.zp,bp]:[tal.encontro,tal.ze,bc];
          if(alvo[2]&&alvo[2].d<=tol)baciaInjetaPontoLinha(alvo[0],alvo[1],q,nv.z,tol);
        }
        /* Uma curva sem contato com a caixa seria apenas um fragmento
           interno do TIN, não a continuação pedida da berma. */
        if(soldouCaixa)out.push(f);
      }
    });
  }
  return out;
}

/* Solda 3D das linhas de quebra da bacia.
   Em projetos antigos, as bermas foram recortadas no plano e o limite foi
   amostrado separadamente no MDT. Os XY quase coincidiam, mas as cotas
   diferiam até vários metros: em planta parecia correto e, ao orbitar, a
   crista/pé ficava literalmente voando. Para cada extremidade livre procura
   no limite/rampa o ponto de MESMA COTA, injeta esse nó no hospedeiro e faz
   ambas as linhas compartilharem o mesmo XYZ. */
function baciaSoldaQuebras3D(L){
  const D=L&&L.tinSurface,P=D&&D.p,R=D&&D.rampa;
  if(!L||L.gtype!=='line'||!D||D.kind!=='bacia-rampa-v1')
    return {changed:false,nos:0,maxXY:0,maxDZ:0};
  const fs=L.features||[],tipo=f=>String(f?.props?.TIPO||''),
    hosts=fs.filter(f=>/^(?:Limite externo|Crista do talude (?:esquerdo|direito).*encontro com terreno|Pé do talude (?:esquerdo|direito) da rampa)$/i.test(tipo(f))&&
      Array.isArray(f.geom)&&f.geom.length>1&&Array.isArray(f.zg)),
    bermas=fs.filter(f=>!baciaBermaOriginalPreservada(D,f)&&/Berma (?:externa|interna)/i.test(tipo(f))&&
      String(f?.props?.ORIGEM||'')!=='Rampa'&&Array.isArray(f.geom)&&f.geom.length>1);
  if(!hosts.length||!bermas.length)return {changed:false,nos:0,maxXY:0,maxDZ:0};
  const cs=Math.max(.1,+D.cs||1),tolNo=Math.max(1e-7,cs*1e-6),
    tolBusca=Math.max(12,cs*20,+P?.bermW*4||0,+R?.largura*2||0),grupos=new Map();
  for(const f of bermas){const k=tipo(f);if(!grupos.has(k))grupos.set(k,[]);grupos.get(k).push(f);}
  let nos=0,maxXY=0,maxDZ=0;
  /* Candidatos são interseções da polilinha hospedeira com o plano horizontal
     z = cota da berma. Não vale projetar só em XY: esse era o defeito. */
  const candidatos=z=>{
    const out=[];
    for(const f of hosts)for(let i=1;i<f.geom.length;i++){
      const za=+f.zg[i-1],zb=+f.zg[i];if(!Number.isFinite(za)||!Number.isFinite(zb))continue;
      const dz=zb-za,ea=Math.abs(za-z)<=1e-8,eb=Math.abs(zb-z)<=1e-8;
      if(ea)out.push({f,i,t:0,p:f.geom[i-1].slice(),z});
      if(eb)out.push({f,i,t:1,p:f.geom[i].slice(),z});
      if(!ea&&!eb&&(za-z)*(zb-z)<0){const t=(z-za)/dz;
        out.push({f,i,t,p:[f.geom[i-1][0]+(f.geom[i][0]-f.geom[i-1][0])*t,
          f.geom[i-1][1]+(f.geom[i][1]-f.geom[i-1][1])*t],z});}
    }
    return out;
  };
  const injetaHost=c=>{
    const f=c.f,i=c.i,p=c.p,z=c.z,eps=Math.max(1e-8,tolNo*.1);
    if(Math.hypot(f.geom[i-1][0]-p[0],f.geom[i-1][1]-p[1])<=eps){f.geom[i-1]=p.slice();f.zg[i-1]=z;return;}
    if(Math.hypot(f.geom[i][0]-p[0],f.geom[i][1]-p[1])<=eps){f.geom[i]=p.slice();f.zg[i]=z;return;}
    f.geom.splice(i,0,p.slice());f.zg.splice(i,0,z);
  };
  for(const partes of grupos.values()){
    /* Os bancos salvos são segmentados em centenas de feições de 2 pontos.
       Grau 1 identifica somente as duas extremidades construtivas da cadeia. */
    const nd=[];
    const add=(f,ix)=>{const p=f.geom[ix],z=Array.isArray(f.zg)?+f.zg[ix]:NaN;
      let n=nd.find(q=>Math.hypot(q.p[0]-p[0],q.p[1]-p[1])<=tolNo);
      if(n)n.refs.push({f,ix,z});else nd.push({p:p.slice(),refs:[{f,ix,z}]});};
    partes.forEach(f=>{add(f,0);add(f,f.geom.length-1);});
    for(const n of nd.filter(q=>q.refs.length===1)){
      const ref=n.refs[0],z=ref.z;if(!Number.isFinite(z))continue;
      let best=null;
      for(const c of candidatos(z)){const d=Math.hypot(c.p[0]-n.p[0],c.p[1]-n.p[1]);
        if(!best||d<best.d)best={...c,d};}
      if(!best||best.d>tolBusca)continue;
      /* Mede o erro Z antigo no ponto XY mais próximo apenas para diagnóstico;
         a correção usa o encontro de mesma cota calculado acima. */
      let dzAntes=0,prox=null;
      for(const f of hosts)for(let i=1;i<f.geom.length;i++){
        const a=f.geom[i-1],b=f.geom[i],dx=b[0]-a[0],dy=b[1]-a[1],dd=dx*dx+dy*dy,
          t=Math.max(0,Math.min(1,dd?((n.p[0]-a[0])*dx+(n.p[1]-a[1])*dy)/dd:0)),
          d=Math.hypot(n.p[0]-a[0]-dx*t,n.p[1]-a[1]-dy*t);
        if(!prox||d<prox.d)prox={d,z:+f.zg[i-1]+(+f.zg[i]-+f.zg[i-1])*t};}
      if(prox&&Number.isFinite(prox.z))dzAntes=Math.abs(z-prox.z);
      injetaHost(best);ref.f.geom[ref.ix]=best.p.slice();
      if(Array.isArray(ref.f.zg))ref.f.zg[ref.ix]=z;
      nos++;maxXY=Math.max(maxXY,best.d);maxDZ=Math.max(maxDZ,dzAntes);
    }
  }
  if(nos)L._baciaTopoVersion=3;
  return {changed:nos>0,nos,maxXY,maxDZ};
}

/* Reconstitui as continuações das bermas sobre os taludes laterais da rampa.
   Além de atender às novas gerações, é deliberadamente idempotente para
   reparar projetos já salvos: remove somente continuações automáticas antigas,
   calcula a curva de mesma cota no talude e a solda ao extremo da caixa e às
   linhas de pé/crista da rampa com o mesmo nó XY/Z. */
function baciaReparaLinhasExistentes(L){
  const D=L&&L.tinSurface,R=D&&D.rampa,P=D&&D.p;
  if(!L||L.gtype!=='line'||!D||D.kind!=='bacia-rampa-v1'||!P)return {changed:false,added:0};
  if(D.encaixeExtravasor)return {changed:false,added:0};
  const needsJoin=D.rampa?.sections?D.rampa.joinVersion!==1:!D.rampa&&D.cornerVersion!==1;
  if(needsJoin){
    const m=baciaMdtDaSuperficie(L);
    if(m?.d&&boxWorks.repair(L,m.d))return {changed:true,added:0,intersecao:{ok:true,nos:L.tinSurface.intersecaoNos||0}};
  }
  // As bermas da rampa por seções já foram cortadas por sua máscara de escavação.
  // O reparo legado abaixo trabalha com linhas de pé e crista do traçado anterior.
  if(R?.sections)return {changed:false,added:0};
  let bermaRecuperada=0;
  /* Versões anteriores apagavam por nome a berma inteira ao pôr a rampa.
     Reabrir esses projetos recupera só essa linha, cortada pelo corredor,
     sem mexer nas outras feições ou na simbologia escolhida. */
  if(R&&baciaBermaBoca(P)>0&&!(L.features||[]).some(f=>/^Berma da boca\b/i.test(String(f.props?.TIPO||'')))){
    const B=baciaBaseSemRampa(L,baciaMdtDaSuperficie(L)?.d||baciaGradeVazia());
    if(B){
      const fs=baciaCaixaParaLinhas({features:B.features.filter(f=>/^Berma da boca\b/i
        .test(String(f.props?.TIPO||'')))},R.corredor||R.pista||[]);
      if(fs.length){L.features.push(...fs);bermaRecuperada=fs.length;}
      D.caixaSemRampa=B;D.daylightRSemRampa=baciaClonaDados(B.tinSurface?.daylightR);
      D.rampaLocalVersion=1;
    }
  }
  let inter={changed:false,ok:false};
  /* Migração automática: projetos antigos guardavam o limite proveniente da
     união 2D. Ao abrir o projeto, localiza o MDT correspondente e refaz o
     produto construtivo pelo mesmo método da cava. A versão impede trabalho
     repetido em todo refresh. */
  if(+D.intersecaoVersion<2){
    const M=baciaMdtDaSuperficie(L);
    if(M&&M.d)try{inter=baciaAplicaIntersecaoSuperficie(L,M.d,{soldar:false});}catch(e){
      console.warn('reparo da interseção por superfície da bacia',e);}
  }
  else if(!L._baciaIntersecao){
    L._baciaIntersecao={version:2,metodo:D.intersecaoMetodo||'superfície completa da bacia × MDT',
      nos:+D.intersecaoNos||0};
  }
  if(!R)return {changed:!!inter.changed,added:0,intersecao:inter};
  const acha=re=>(L.features||[]).find(f=>re.test(String(f.props?.TIPO||''))),
    peE=acha(/^Pé do talude esquerdo da rampa$/i),
    crE=acha(/^Crista do talude esquerdo .*encontro com terreno$/i),
    peD=acha(/^Pé do talude direito da rampa$/i),
    crD=acha(/^Crista do talude direito .*encontro com terreno$/i);
  if(!peE||!crE||!peD||!crD)return {changed:!!inter.changed||bermaRecuperada>0,added:bermaRecuperada,intersecao:inter};
  const auto=f=>f&&((f._baciaAutoInter===1)||
      (String(f.props?.ORIGEM||'')==='Rampa'&&/Berma na cota .*talude da rampa/i.test(String(f.props?.TIPO||'')))),
    atuais=(L.features||[]).filter(auto),base=(L.features||[]).filter(f=>!auto(f)),
    caixa=base.filter(f=>/Berma (?:externa|interna|da boca)/i.test(String(f.props?.TIPO||''))&&
      String(f.props?.ORIGEM||'')!=='Rampa'),
    talE={pe:peE.geom,zp:peE.zg||[],encontro:crE.geom,ze:crE.zg||[]},
    talD={pe:peD.geom,zp:peD.zg||[],encontro:crD.geom,ze:crD.zg||[]},
    p={...P,rampaW:+R.largura||+R.rampaW||0},g={cs:+D.cs||1},
    novas=baciaBermasDaRampa(talE,talD,caixa,p,g)||[];
  if(novas.length){
    novas.forEach(f=>{f._baciaAutoInter=1;f.props={...(f.props||{}),ORIGEM:'Rampa',CLASSE:'Berma'};});
    L.features=base.concat(novas);
  }
  const solda=baciaSoldaQuebras3D(L),mudouAuto=novas.length>0&&atuais.length!==novas.length;
  if(novas.length&&!solda.changed)L._baciaTopoVersion=Math.max(2,+L._baciaTopoVersion||0);
  return {changed:!!inter.changed||mudouAuto||solda.changed||bermaRecuperada>0,added:novas.length+bermaRecuperada,replaced:atuais.length,
    nos:solda.nos,maxXY:solda.maxXY,maxDZ:solda.maxDZ,intersecao:inter};
}

baciaGeraRampa = async function(Lv,p,ctr,fundoR,bocaR,zFundo,zMin,pDest,dirForcada,vigente=()=>true){
  const g=p.g;
  let dx=pDest[0]-ctr[0],dy=pDest[1]-ctr[1],dn=Math.hypot(dx,dy)||1;
  const dirO=(dirForcada&&isFinite(dirForcada[0])&&isFinite(dirForcada[1]))
    ?[dirForcada[0],dirForcada[1]]:[dx/dn,dy/dn];
  const dl=Math.hypot(dirO[0],dirO[1])||1;dirO[0]/=dl;dirO[1]/=dl;
  const U=BACIA.ultima;
  if(U?.Lv===Lv&&g&&!g.vazia&&(baciaBermaBoca(p)>0||Lv.features.some(f=>encaixeExtravasor.deObra(f)&&/^Berma (interna|externa)/i.test(f.props?.TIPO||'')))){
    showLoad('Calculando o encontro da rampa com a caixa e o terreno…');
    try{
      await ensurePolyClip();
      if(!vigente())return;
      if(!canEditLayer(Lv,true))throw Error('A camada da caixa está bloqueada.');
      boxWorks.aplicarRampaReta(Lv,U,p,pDest,dirO);
    }finally{hideLoad();}
    return;
  }
  const perp=[-dirO[1],dirO[0]],hw=Math.max(.1,p.rampaW/2);
  const decl=Math.max(.0001,p.rampaI/100);
  const baseLen=Math.max(1,p.P/decl);
  const pFundo=[pDest[0],pDest[1]];

  showLoad&&showLoad('Cortando a rampa na interseção com o terreno…');
  await new Promise(r=>setTimeout(r,20));
  if(!vigente()){hideLoad&&hideLoad();return;}
  const esq=baciaRampaIntersecao(g,pFundo,dirO,perp,+hw,zFundo,decl,baseLen);
  const eixo=baciaRampaIntersecao(g,pFundo,dirO,perp,0,zFundo,decl,baseLen);
  const dir=baciaRampaIntersecao(g,pFundo,dirO,perp,-hw,zFundo,decl,baseLen);
  await ensurePolyClip();
  if(!vigente()){hideLoad&&hideLoad();return;}
  if(!canEditLayer(Lv,true))throw Error('A camada da caixa está bloqueada.');
  const peE=[pFundo[0]+perp[0]*hw,pFundo[1]+perp[1]*hw];
  const peD=[pFundo[0]-perp[0]*hw,pFundo[1]-perp[1]*hw];
  const arestaR=(BACIA.ultima&&BACIA.ultima.arestaR)||fundoR;
  const talE=baciaRampaTaludeLateral(g,p,ctr,fundoR,arestaR,bocaR,zFundo,zMin,
    pFundo,dirO,perp,+1,hw,decl,esq.s);
  const talD=baciaRampaTaludeLateral(g,p,ctr,fundoR,arestaR,bocaR,zFundo,zMin,
    pFundo,dirO,perp,-1,hw,decl,dir.s);
  const props=(tipo,comp)=>({TIPO:tipo,DECL_PCT:+p.rampaI.toFixed(2),
    LARG_M:+p.rampaW.toFixed(2),COMP_M:+comp.toFixed(2),
    COTA_INI:+zFundo.toFixed(2),COTA_FIM:+(zFundo+decl*comp).toFixed(2)});
  const featsRampa=[
    {geom:talE.pe,multi:false,zg:talE.zp,props:props('Pé do talude esquerdo da rampa',esq.s)},
    {geom:talE.encontro,multi:false,zg:talE.ze,
      props:props('Crista do talude esquerdo — encontro com terreno',esq.s)},
    {geom:[pFundo,eixo.p],multi:false,zg:[zFundo,eixo.zr],props:props('Eixo da rampa',eixo.s)},
    {geom:talD.pe,multi:false,zg:talD.zp,props:props('Pé do talude direito da rampa',dir.s)},
    {geom:talD.encontro,multi:false,zg:talD.ze,
      props:props('Crista do talude direito — encontro com terreno',dir.s)},
    {geom:[peE,pFundo,peD],multi:false,zg:[zFundo,zFundo,zFundo],
      props:Object.assign(props('Chegada no fundo',p.rampaW),{COTA_FIM:+zFundo.toFixed(2)})}
  ];
  featsRampa.forEach(f=>f.props.ORIGEM='Rampa');
  const pista=[peE,esq.p,dir.p,peD,peE.slice()];
  const fechaR=r=>{
    const q=(r||[]).map(p=>[p[0],p[1]]);
    if(q.length&&Math.hypot(q[0][0]-q[q.length-1][0],q[0][1]-q[q.length-1][1])>1e-8)
      q.push(q[0].slice());
    return q;
  };
  const baseR=fechaR(bocaR),pistaR=fechaR(pista),talER=fechaR(talE.ring),talDR=fechaR(talD.ring);
  const uniaoRampa=polygonClipping.union([[pistaR]],[[talER]],[[talDR]]);
  const corredor=baciaMaiorAnel(uniaoRampa)||pistaR;
  const uniaoTotal=polygonClipping.union([[baseR]],[[talER]],[[talDR]],[[pistaR]]);
  const limiteUnico=baciaMaiorAnel(uniaoTotal)||baseR;
  /* Solda a geometria linear no MESMO limite que recorta a superfície.
     O eixo era calculado separadamente no MDT e, em terreno irregular, seu
     último ponto podia parar alguns metros antes/depois do contorno fundido. */
  const raioLimite=(orig,vet,ring)=>{
    let best=null,bestT=Infinity;
    for(let i=0;i<ring.length-1;i++){
      const a=ring[i],b=ring[i+1],sx=b[0]-a[0],sy=b[1]-a[1];
      const den=vet[0]*sy-vet[1]*sx;if(Math.abs(den)<1e-12)continue;
      const qx=a[0]-orig[0],qy=a[1]-orig[1];
      const t=(qx*sy-qy*sx)/den,u=(qx*vet[1]-qy*vet[0])/den;
      if(t>1e-7&&u>=-1e-7&&u<=1+1e-7&&t<bestT){
        bestT=t;best=[orig[0]+vet[0]*t,orig[1]+vet[1]*t];
      }
    }
    return best;
  };
  const tolSolda=Math.max(.05,Math.min(2,(g.cs||1)*.75));
  let eixoLim=raioLimite(pFundo,dirO,limiteUnico)||
    baciaPontoMaisProximoRing(eixo.p,limiteUnico)||eixo.p;
  eixoLim=baciaSoldaPontoNoAnel(limiteUnico,eixoLim,tolSolda)||eixoLim;
  const eixoLenFinal=Math.hypot(eixoLim[0]-pFundo[0],eixoLim[1]-pFundo[1]);
  const eixoFeat=featsRampa.find(f=>/^Eixo da rampa$/i.test(String((f.props||{}).TIPO||'')));
  if(eixoFeat){
    const ze=sampleZbil(g,eixoLim[0],eixoLim[1]);
    eixoFeat.geom=[pFundo.slice(),eixoLim.slice()];
    eixoFeat.zg=[zFundo,Number.isFinite(ze)?ze:zFundo+decl*Math.hypot(eixoLim[0]-pFundo[0],eixoLim[1]-pFundo[1])];
    eixoFeat.props.COMP_M=+eixoLenFinal.toFixed(2);
    eixoFeat.props.COTA_FIM=+eixoFeat.zg[1].toFixed(2);
  }
  /* As duas bordas da pista também daylightam no limite. Antes elas eram
     calculadas numa marcha separada e podiam terminar a centímetros do anel. */
  [[talE,esq,1],[talD,dir,2]].forEach(([tal,hitP,ip])=>{
    if(!tal.pe.length)return;const j=tal.pe.length-1,
      q=baciaSoldaPontoNoAnel(limiteUnico,tal.pe[j],tolSolda);
    if(!q)return;
    tal.pe[j]=q.slice();hitP.p=q.slice();pista[ip]=q.slice();
    const z=sampleZbil(g,q[0],q[1]);if(Number.isFinite(z))tal.zp[j]=z;
  });
  /* A primeira ponta das cristas coincide com a chegada no fundo; a última
     é projetada no limite externo. Assim nenhuma linha de quebra fica com
     extremidade livre dentro da superfície. */
  [[talE,'esquerdo'],[talD,'direito']].forEach(([tal,lado])=>{
    const f=featsRampa.find(q=>new RegExp('^Crista do talude '+lado,'i')
      .test(String((q.props||{}).TIPO||'')));
    if(!f||!f.geom||!f.geom.length)return;
    f.geom[0]=(lado==='esquerdo'?peE:peD).slice();
    f.zg[0]=zFundo;
    const j=f.geom.length-1,hit=baciaSoldaPontoNoAnel(limiteUnico,f.geom[j],tolSolda);
    if(hit){
      f.geom[j]=hit;
      const zh=sampleZbil(g,hit[0],hit[1]);
      if(Number.isFinite(zh))f.zg[j]=zh;
    }
  });
  /* Guarda geométrica obrigatória: o limite fundido só é aceito se contiver
     todas as linhas de pé/crista dos taludes laterais, se as cristas nascerem
     exatamente nos pés da chegada e se terminarem no próprio limite. */
  {
    const tol=Math.max(.05,Math.min(1,(g.cs||1)*.5)),
      valida=baciaValidaQuebrasLimite(limiteUnico,talE,talD,peE,peD,tol);
    if(!valida.ok){hideLoad&&hideLoad();throw new Error('Limite da bacia inválido: '+valida.falhas.join('; '));}
  }
  const limiteZ=limiteUnico.map(q=>{
    const z=sampleZbil(g,q[0],q[1]);return Number.isFinite(z)?z:zMin;
  });
  featsRampa.push({geom:limiteUnico,multi:false,zg:limiteZ,
    props:Object.assign(props('Limite externo',eixoLenFinal),
      {ORIGEM:'Caixa + rampa'})});
  /* Só o limite antigo é substituído pelo encontro caixa+rampa. "Boca"
     também faz parte do nome da BERMA: filtrá-la apagava todo o perímetro,
     inclusive os trechos que não têm contato algum com a rampa. */
  const caixaSemSaida=encaixeExtravasor.camadaBase(Lv);
  const cadastroPreservado=caixaSemSaida.features.filter(baciaLinhaCadastro);
  const semIntersecao=baciaCaixaParaLinhas({features:caixaSemSaida.features.filter(f=>!baciaLinhaCadastro(f))},corredor).filter(f=>
    !/^(?:Crista do corte \/ encontro com terreno|Limite externo|Contorno fundido|Boca(?:\s*\/\s*daylight)?|Daylight)$/i
      .test(String((f.props||{}).TIPO||'')));
  /* Consolida também os pés/cristas das bermas. Os cílios nunca entram aqui:
     eles não são mais gerados, enquanto as linhas de quebra permanecem. */
  const Lengenharia=BACIA.ultima&&BACIA.ultima.Lsim;
  const linhasEng=Lengenharia?baciaCaixaParaLinhas(Lengenharia,corredor):[];
  /* Na camada consolidada atual, as bermas da caixa já foram incorporadas a
     semIntersecao e Lsim é nula. Usar apenas Lsim deixava a continuidade sem
     nenhuma cota de referência. A própria caixa recortada é agora a fonte
     oficial; Lsim permanece somente como compatibilidade com projetos antigos. */
  const linhasFonteBermas=linhasEng.length?linhasEng:semIntersecao;
  /* As cotas das bermas da caixa são continuadas sobre os dois taludes
     laterais da rampa. O extremo é soldado ao extremo recortado da caixa e
     simultaneamente inserido na crista ou no pé da rampa. */
  const bermasRampa=baciaBermasDaRampa(talE,talD,linhasFonteBermas,p,g);
  const feats=semIntersecao.concat(linhasEng).concat(bermasRampa).concat(featsRampa);
  /* A rampa atualiza a própria camada da caixa. Não cria camada poligonal de
     limite nem uma segunda camada de cristas/pés: todo o projeto construtivo
     permanece em UMA camada de linhas, abertas e fechadas. */
  const Lr=Lv;
  if(Lr){
    Lr.name=(String(Lr.name||'Bacia de retenção').replace(/\s+—\s+linhas.*$/i,''))+' — linhas';
    Lr.gtype='line';Lr.features=feats;
    Lr.fields=[
      {name:'ORIGEM',type:'C',length:12,decimal:0},
      {name:'TIPO',type:'C',length:50,decimal:0},
      {name:'DECL_PCT',type:'N',length:9,decimal:2},
      {name:'LARG_M',type:'N',length:9,decimal:2},
      {name:'COMP_M',type:'N',length:12,decimal:2},
      {name:'COTA_INI',type:'N',length:12,decimal:2},
      {name:'COTA_FIM',type:'N',length:12,decimal:2}
    ];
    if(Lr.features.some(f=>f.props?.ORIGEM==='Extravasor'))baciaCamposExtravasor(Lr);
    Lr._tinClipRings=[limiteUnico.map(q=>q.slice())];
    try{drawLayer(Lr);}catch(e){}
    S.activeId=Lr.id;
  }
  /* Polígono técnico apenas em memória para recortar o raster da pista.
     Não entra como feição e não aparece no painel de camadas. */
  const angCorte=baciaAnguloTaludeRampa(p),tanC=Math.tan(angCorte*Math.PI/180);
  const rampaInfo={
    pista:pista.map(q=>q.slice()),pFundo:pFundo.slice(),dirO:dirO.slice(),
    perp:perp.slice(),hw,ir:decl,sLeft:esq.s,sCenter:eixoLenFinal,sRight:dir.s,
    rampaLen:eixoLenFinal,P:decl*eixoLenFinal,largura:p.rampaW,angCorte,tanC,cutSide:1/tanC,
    corredor:corredor.map(q=>q.slice()),limiteUnico:limiteUnico.map(q=>q.slice()),
    taludes:{esq:talE.encontro.map(q=>q.slice()),dir:talD.encontro.map(q=>q.slice())},
    interseccao:limiteUnico.map(q=>q.slice()),bermasContinuadas:bermasRampa.length
  };
  if(BACIA.ultima&&BACIA.ultima.Lv===Lv){
    /* A descrição analítica fica na camada da CAIXA para que TIN, perfis e
       relatório continuem reconhecendo a superfície final. A camada nova da
       rampa permanece estritamente linear, como linha de quebra. */
    const descricaoSuperficie={
      kind:'bacia-rampa-v1',cs:g.cs||1,ctr:ctr.slice(),rampaLocalVersion:1,
      p:{P:p.P,angInt:p.angInt,angCorte:p.angCorte,rampaAngCorte:p.rampaAngCorte??null,bermOn:!!p.bermOn,
        talH:p.talH,bermW:p.bermW,bermMinH:p.bermMinH,talSym:false,bermBoca:baciaBermaBoca(p),C:p.C,L:p.L,ang:p.ang,
        extravasor:p.extravasor||null},
      fundoR:(fundoR||[]).map(q=>q.slice()),
      arestaR:(BACIA.ultima.arestaR||[]).map(q=>q.slice()),
      daylightR:limiteUnico.map(q=>q.slice()),zFundo,zAresta:zMin,
      limites:[limiteUnico.map(q=>q.slice())],
      rampa:rampaInfo,extravasor:p.extravasor||null
    };
    for(const k of ['extravasores','extravasor','chuvaCritica'])if(Lv?.tinSurface&&k in Lv.tinSurface)descricaoSuperficie[k]=baciaClonaDados(Lv.tinSurface[k]);
    descricaoSuperficie.p.extravasor=descricaoSuperficie.extravasor;
    const baseSemRampa=baciaClonaDados(BACIA.ultima._baseState);
    if(baseSemRampa?.tinSurface){
      delete baseSemRampa.tinSurface.caixaSemRampa;
      descricaoSuperficie.caixaSemRampa=baseSemRampa;
      descricaoSuperficie.daylightRSemRampa=baciaClonaDados(baseSemRampa.tinSurface.daylightR);
      descricaoSuperficie.rasterId=baseSemRampa.tinSurface.rasterId??
        ((S.rasters||[]).find(r=>r.d===g)?.id??null);
    }
    if(Lv) Lv.tinSurface=descricaoSuperficie;
    if(Lr){
      Lr.tinSurface=descricaoSuperficie;
      /* A união poligonal acima é apenas o domínio provisório necessário
         para montar a superfície. O limite definitivo vem agora do encontro
         superfície completa × MDT; depois as continuações de bermas usam os
         novos nós de crista/pé já recortados. */
      /* O daylight nasce do encontro da superfície de projeto com o TERRENO.
         Numa caixa puramente vetorial não existe terreno para encontrar: o
         limite continua sendo o da própria caixa e a rampa é gerada assim
         mesmo, em vez de abortar pedindo um MDT que o projeto não tem. */
      const semTerreno=!g||g.vazia;
      const interSup=semTerreno? {ok:false,semTerreno:true}
                               : baciaAplicaIntersecaoSuperficie(Lr,g,{soldar:false});
      if(!interSup.ok && !semTerreno){hideLoad&&hideLoad();throw new Error('Interseção da bacia com o MDT não fechou: '+
        (interSup.erro||'contato insuficiente'));}
      if(interSup.ok){
        limiteUnico.splice(0,limiteUnico.length,...interSup.ring.map(q=>q.slice()));
        rampaInfo.limiteUnico=interSup.ring.map(q=>q.slice());
        rampaInfo.interseccao=interSup.ring.map(q=>q.slice());
        BACIA.ultima.daylightR=interSup.ring.map(q=>q.slice());
      }else{
        rampaInfo.limiteUnico=limiteUnico.map(q=>q.slice());
        rampaInfo.semTerreno=true;
        BACIA.ultima.daylightR=limiteUnico.map(q=>q.slice());
        try{ cmdLog('Rampa gerada sem MDT: o limite externo é o da própria caixa (sem linha de daylight).','avisa'); }catch(e){}
      }
      const repTopo=baciaReparaLinhasExistentes(Lr);
      const interFinal=semTerreno? {ok:false} : baciaAplicaIntersecaoSuperficie(Lr,g);
      if(interFinal.ok){
        limiteUnico.splice(0,limiteUnico.length,...interFinal.ring.map(q=>q.slice()));
        rampaInfo.limiteUnico=interFinal.ring.map(q=>q.slice());
        rampaInfo.interseccao=interFinal.ring.map(q=>q.slice());
      }
      rampaInfo.cadastroPreservado=true;Lr.features.push(...cadastroPreservado);
      if(repTopo.changed)try{drawLayer(Lr);}catch(e){}
    }
    BACIA.ultima.Lrampa=Lr;
    BACIA.ultima.Lfinal=Lr;
    BACIA.ultima.rampaInfo=rampaInfo;
    BACIA.ultima.daylightR=limiteUnico.map(q=>q.slice());
    /* Não existe camada visual auxiliar: pés, cristas e bermas já estão
       incorporados à camada linear final. */
    BACIA.ultima.Lsim=null;
  }
  /* CORTE NO 3D: com a rampa, a linha de interseção vira o limite fundido
     (daylight + boca da rampa). O furo do terreno passa a apontar para a
     camada de linhas finais, cujos limites já são esse anel. */
  try{ baciaLigaFuroTerreno(g,Lr||Lv); }catch(e){}
  /* A camada linear única permanece visível e alimenta TIN, perfis e DXF. */
  if(Lv){Lv.visible=true;try{drawLayer(Lv);}catch(e){}}
  if(Lengenharia&&Lengenharia!==Lv){
    try{if(Lengenharia.llayer)map.removeLayer(Lengenharia.llayer);}catch(e){}
    const ix=S.layers.indexOf(Lengenharia);if(ix>=0)S.layers.splice(ix,1);
  }
  hideLoad&&hideLoad();refreshUI();
  const fallback=[esq,eixo,dir].some(h=>h.fallback);
  const out=document.getElementById('bcOut');
  if(out)out.innerHTML+='<br><b>Camada final da caixa e rampa criada em linhas 3D</b> · largura '+
    p.rampaW+' m · declividade '+p.rampaI+'% · eixo '+eixo.s.toFixed(1)+' m · taludes laterais a '+angCorte+'°'+
    (bermasRampa.length?'<br><b>Bermas da rampa:</b> '+bermasRampa.length+
      ' linha(s) de mesma cota unida(s) às bermas da caixa.':'')+
    '<br><span style="color:var(--ink-dim)">Inclui fundo, pés, cristas, bermas, chegada, eixo, bordas e encontro com o MDT. Somente os cílios decorativos foram retirados.</span>'+
    (fallback?'<br><span style="color:#d88900">⚠ Parte do encontro ficou fora/sem dados no MDT; nessa borda foi mantido o comprimento de projeto.</span>':'');
  try{baciaAtualizaBotaoMDT();}catch(e){}
  toast(fallback?'Camada única criada; confira a borda sem dados no MDT':'Caixa e rampa intersectadas com o MDT em uma única camada de linhas');
  return Lr;
};

/* linha de daylight: para cada vértice da boca, marcha ao longo da normal
   externa; a cota do talude de corte sobe com tan(angCorte). O ponto onde essa
   cota alcança o terreno é o daylight daquele vértice.                        */
/* linha de daylight (boca): para cada vértice da ARESTA superior (cota fixa
   zAresta), o talude de corte sobe para fora com tan(angCorte) a partir de
   zAresta. O daylight é onde essa cota alcança o terreno.
   - lado ALTO (terreno acima da aresta): há corte; marcha até cruzar.
   - lado BAIXO (terreno abaixo/igual): não há corte — o daylight coincide com
     a própria aresta (a estrutura emerge; ali seria aterro, tratado à parte).  */
function baciaDaylight(arestaR, ctr, g, zgAresta, p){
  const tanC=Math.tan(p.angCorte*Math.PI/180);
  const m=arestaR.length-1;                          // último = 1º (fechado)
  const z0=zgAresta[0];                              // cota única da aresta (zAresta)
  const cell=Math.max(0.5, g.cs||1);
  const passoD=Math.max(0.5, cell*0.5);              // passo da marcha para fora
  const maxD=800;
  /* Normal externa em cada lado e em cada vértice. Interpolar as normais ao
     longo do lado evita o salto no canto que antes ligava dois daylight por
     uma diagonal reta. */
  const normais=[];
  for(let i=0;i<m;i++){
    const A=arestaR[i],B=arestaR[i+1],dx=B[0]-A[0],dy=B[1]-A[1],L=Math.hypot(dx,dy)||1;
    let nx=-dy/L,ny=dx/L;
    const mx=(A[0]+B[0])/2,my=(A[1]+B[1])/2;
    if((mx-ctr[0])*nx+(my-ctr[1])*ny<0){nx=-nx;ny=-ny;}
    normais.push([nx,ny]);
  }
  const normVert=[];
  for(let i=0;i<m;i++){
    const a=normais[(i-1+m)%m],b=normais[i],nx=a[0]+b[0],ny=a[1]+b[1],L=Math.hypot(nx,ny)||1;
    normVert.push([nx/L,ny/L]);
  }
  // Marcha sobre o MDT e refina a interseção talude–terreno por bisseção.
  const daylightEm=(Q, nx, ny)=>{
    const ztVert=sampleZbil(g,Q[0],Q[1]);
    if(isFinite(ztVert) && ztVert <= z0 + 1e-3) return Q.slice();   // terreno ≤ aresta: sem corte
    let prevGap=null, prevPt=null,bestPt=Q.slice(),bestAbs=Infinity,lastValid=Q.slice();
    for(let d=0; d<=maxD; d+=passoD){
      const x=Q[0]+nx*d, y=Q[1]+ny*d;
      const zt=sampleZbil(g,x,y); if(!isFinite(zt)) break;
      const hAlvo=Math.max(0,zt-z0);
      const zc=z0+baciaCorteHEmDist(d,tanC,p,hAlvo);
      const gap=zc-zt;
      lastValid=[x,y];
      if(Math.abs(gap)<bestAbs){bestAbs=Math.abs(gap);bestPt=[x,y];}
      if(gap>=0 && prevGap!=null && prevGap<0){
        let lo=0,hi=1;
        for(let j=0;j<32;j++){ /* nó exato: mesmo refino da cava */
          const tt=(lo+hi)/2,xx=prevPt[0]+(x-prevPt[0])*tt,yy=prevPt[1]+(y-prevPt[1])*tt;
          const zz=sampleZbil(g,xx,yy),dd=Math.hypot(xx-Q[0],yy-Q[1]);
          const hh=Math.max(0,zz-z0),gg=z0+baciaCorteHEmDist(dd,tanC,p,hh)-zz;
          if(gg>=0)hi=tt;else lo=tt;
        }
        const tt=(lo+hi)/2;
        return [prevPt[0]+(x-prevPt[0])*tt,prevPt[1]+(y-prevPt[1])*tt];
      }
      prevGap=gap; prevPt=[x,y];
    }
    /* Se o MDT termina ou não há cruzamento dentro do alcance, conserva o
       ponto de menor diferença (ou o último ponto válido). Nunca volta
       silenciosamente à aresta, comportamento que criava o lado reto. */
    return bestAbs<Infinity?bestPt:lastValid;
  };
  const out=[];
  for(let i=0;i<m;i++){
    const A=arestaR[i], B=arestaR[i+1];
    const segLen=Math.hypot(B[0]-A[0], B[1]-A[1]);
    // densifica o lado: 1 ponto a cada ~célula (mín. 2)
    const nSub=Math.max(2, Math.ceil(segLen/cell));
    for(let s=0;s<nSub;s++){                          // inclui A, exclui B (B entra no próximo lado)
      const t=s/nSub;
      const Q=[A[0]+(B[0]-A[0])*t, A[1]+(B[1]-A[1])*t];
      const n0=normVert[i],n1=normVert[(i+1)%m];
      let nx=n0[0]*(1-t)+n1[0]*t,ny=n0[1]*(1-t)+n1[1]*t;
      const nl=Math.hypot(nx,ny)||1;nx/=nl;ny/=nl;
      out.push(daylightEm(Q, nx, ny));
    }
  }
  out.push(out[0].slice());                           // fecha o anel
  return out;
}

function drenClick(latlng){

  if(S._drenBuf&&S._drenCalculando===S._drenBuf)return;
  if(!S._drenBuf) S._drenBuf=[];
  // Guard contra DUPLO registro: um mesmo toque dispara pointerup (backstop) E
  // click (Leaflet). Sem isto, cada vértice virava um PAR de pontos a ~0,1 m,
  // que se acumulavam visualmente. Ignora um 2º disparo dentro de 350 ms.
  const agora=Date.now();
  if(S._drenLastClick && (agora-S._drenLastClick)<350) return;
  S._drenLastClick=agora;
  // snap: atrai a ponta para vértices visíveis (inclui as feições de drenagem já traçadas)
  if(S.snapOn && typeof snapLatLng==='function'){
    try{ const s=snapLatLng(latlng); if(s&&s.latlng){ latlng=s.latlng; if(s.snapped) cmdLog('↳ snap em vértice','info'); } }catch(e){}
  }
  // descarta ponto praticamente em cima do anterior (evita micro-duplicatas)
  const buf=S._drenBuf;
  if(buf.length){
    const prev=buf[buf.length-1];
    if(map.distance(prev,latlng)<0.20)return;   // < 20 cm: ignora
  }
  S._drenBuf.push([latlng.lat,latlng.lng]);
  drenRedrawTmp();
  // prévia da cota no ponto tocado
  const id=S._drenConfig?.mdt,fonte=drenProjeto.fontes().find(r=>String(r.id)===id);
  if(fonte){
    const pt=fromWGS(S.workCRS,latlng.lng,latlng.lat),d=fonte.d._full||fonte.d;
    const z=GeoMineVectorDrape.sample({r:fonte,d,crs:d.crs||d.srcCRS||fonte.crs||S.workCRS},...pt);
    cmdLog('Ponto '+buf.length+(Number.isFinite(z)?' · '+fonte.name+' · '+z.toFixed(2)+' m':''),'info');
  }
}
function drenValoresCalculados(G){
  const {z,zIni,zFim,dH,...props}=G;
  return props;
}
function drenFeicaoCalculada(resultado,cfg,tipoKey,crs,nome,anterior){
  const {geom,zg,G,obra}=resultado;
  return {...anterior,geom:geom.map(p=>drenProjeto.converter(p,S.workCRS,crs)),zg,multi:false,drenObra:obra,drenCalculo:null,
    props:{...anterior?.props,NOME:nome,TIPO:DREN_TIPOS[tipoKey].nome,REVEST:cfg.revest,
      ...drenValoresCalculados(G),MDT:obra.nome,MDT_ID:String(obra.mdt),SECAO:drenSecaoPadraoStr(tipoKey,obra.secao),
      S0_PCT:anterior?.props?.S0_PCT??null,Q_PROJ_M3S:anterior?.props?.Q_PROJ_M3S??null,V_MS:null}};
}
async function drenFinaliza(){
  const buf=S._drenBuf||[],tipoKey=S._drenTipo||'dreno';
  if(S._drenCalculando===buf)return;
  if(buf.length<2){toast('A feição precisa de ao menos dois pontos.');return;}
  const pts=buf.map(([lat,lng])=>fromWGS(S.workCRS,lng,lat));
  const camadas=S.layers,continua=S._drenCont,orig=continua?.L.features[continua.idx],nome=S._drenNome;
  const instante=JSON.stringify(buf),valido=()=>S._drenBuf===buf&&S.layers===camadas&&S.tool==='dren'&&
    (!continua||S.layers.includes(continua.L)&&continua.L.features[continua.idx]===orig);
  let resultado,cfg;
  S._drenCalculando=buf;
  try{
    cfg=drenProjeto.formulario(tipoKey);
    resultado=await drenProjeto.calcular(pts,cfg,valido);
    if(!valido()||JSON.stringify(buf)!==instante)return;
    if(continua&&!canEditLayer(continua.L,true))return;
  }catch(err){if(valido()){S._drenProximaFerramenta=null;drenProjeto.mensagem(err);}return;}
  finally{if(S._drenCalculando===buf)S._drenCalculando=null;}
  const desenho=S._drenConfig||{},existente=continua?.L||S.layers.find(l=>l.id===desenho.camadaDoTrecho);
  if(desenho.camadaDoTrecho!=null&&!existente){toast('A camada do trecho foi removida.');return;}
  if(existente&&!canEditLayer(existente,true))return;
  const feat=drenFeicaoCalculada(resultado,cfg,tipoKey,existente?.crs||S.workCRS,nome||DREN_TIPOS[tipoKey].nome+' 1',orig);
  const G=resultado.G;
  if(S._drenTmp){map.removeLayer(S._drenTmp);S._drenTmp=null;}
  const proxima=S._drenProximaFerramenta||'select';
  S._drenBuf=null;S._drenConfig=null;S._drenProximaFerramenta=null;
  setTool('select');drenProjeto.limparAviso();
  document.getElementById('btnDrenDraw').textContent='✏ Desenhar feição';
  const ativaAntes=S.activeId,L=existente||drenCamada(tipoKey,desenho.destinoNaArvore,desenho.sequencia||1);
  let idx;
  const contOk=continua&&continua.L===L&&L.features[continua.idx]===orig;
  if(contOk){
    idx=continua.idx;undoPush({t:'featpart',L,idx,before:L.features[idx]});
    L.features[idx]=feat;
  }else{
    L.features.push(feat);idx=L.features.length-1;
    if(existente)undoPush({t:'feat',L,feat});else gmUndoProduto(L,ativaAntes,false);
  }
  drenCamposMDT(L);
  S._drenCont=null; S._drenNome=null;
  // corrige nomes duplicados antigos na camada (não mexe na feição recém-salva:
  // ela já saiu com nome único; a varredura mantém a 1ª ocorrência de cada nome)
  try{ drenCorrigeDuplicados(L, DREN_TIPOS[tipoKey].nome); }catch(e){}
  try{ drawLayer(L); }catch(e){}
  S.activeId=L.id; S.selFeat={layer:L, layerId:L.id, idx};
  refreshUI();                       // <- salva na árvore de camadas como shape (vai no .ccmgis)
  drenPainelInfo(L, feat);
  if(proxima!=='select')setTool(proxima);
  toast(`${esc(feat.props.NOME||DREN_TIPOS[tipoKey].nome)} salvo: ${fmtLen(G.COMP_2D)} · decl. ${G.DECL_PCT!=null?G.DECL_PCT.toFixed(2)+'%':'—'}`);
}
function drenCamposMDT(L){
  L.fields=L.fields||[];
  for(const name of ['MDT','MDT_ID'])if(!L.fields.some(f=>(f.name||f)===name))L.fields.push({name,type:'C',length:name==='MDT'?96:32,decimal:0});
}
function drenSecaoPadraoStr(tipoKey,secao){
  const s=secao||DREN_SECAO_PAD[DREN_TIPOS[tipoKey].secao];
  if(!s||s.tipo==='nen') return '—';
  if(s.tipo==='guia')return `meio-fio · largura ${s.b} m · altura ${s.h} m`;
  if(s.tipo==='tri')  return `triangular · profundidade ${s.y} m · taludes 1:${s.z1}/1:${s.z2}`;
  if(s.tipo==='trap') return `trapezoidal · base ${s.b} m · profundidade ${s.y} m · taludes 1:${s.z1}/1:${s.z2}`;
  if(s.tipo==='ret')  return `retangular · ${s.b}×${s.y} m`;
  if(s.tipo==='circ') return `circular · Ø ${(s.D*1000).toFixed(0)} mm`+(Number.isFinite(s.rec)?` · topo interno a ${s.rec} m do MDT`:'');
  if(s.tipo==='leira') return `leira (cordão) · base ${s.b} m · altura ${s.h} m · taludes 1:${s.z1}/1:${s.z2}`;
  return '—';
}

/* --- hidráulica (Manning) ------------------------------------------------- */
/* área molhada A e perímetro molhado P em função da lâmina y (ou enchimento) */
function drenAP(sec, y){
  if(sec.tipo==='tri'){ const z1=sec.z1,z2=sec.z2;
    const A=0.5*y*y*(z1+z2); const P=y*(Math.sqrt(1+z1*z1)+Math.sqrt(1+z2*z2)); const B=y*(z1+z2);
    return {A,P,B}; }
  if(sec.tipo==='trap'){ const b=sec.b,z1=sec.z1,z2=sec.z2;
    const A=y*(b+0.5*y*(z1+z2)); const P=b+y*(Math.sqrt(1+z1*z1)+Math.sqrt(1+z2*z2)); const B=b+y*(z1+z2);
    return {A,P,B}; }
  if(sec.tipo==='ret'){ const b=sec.b;
    const A=b*y; const P=b+2*y; const B=b; return {A,P,B}; }
  if(sec.tipo==='circ'){ const D=sec.D, r=D/2;
    const yy=Math.min(y,D);
    const th=2*Math.acos(1-yy/r);                 // ângulo molhado
    const A=r*r*(th-Math.sin(th))/2; const P=r*th; const B=2*Math.sqrt(Math.max(0,yy*(D-yy)));
    return {A,P,B}; }
  return {A:0,P:0,B:0};
}
function drenManningQ(sec, y, n, S0){
  const {A,P}=drenAP(sec,y); if(A<=0||P<=0) return {Q:0,V:0,A,Rh:0};
  const Rh=A/P; const V=(1/n)*Math.pow(Rh,2/3)*Math.sqrt(Math.max(0,S0));
  return {Q:V*A, V, A, Rh};
}
/* dado Q, acha a lâmina y por bisseção (capacidade da seção) */
function drenLaminaPorQ(sec, Q, n, S0){
  const ymax = sec.tipo==='circ'? sec.D*0.98 : (sec.y||2);
  let lo=1e-4, hi=ymax;
  if(drenManningQ(sec,hi,n,S0).Q < Q) return {y:hi, cheia:true, ...drenManningQ(sec,hi,n,S0)};
  for(let i=0;i<40;i++){ const mid=(lo+hi)/2;
    if(drenManningQ(sec,mid,n,S0).Q < Q) lo=mid; else hi=mid; }
  const y=(lo+hi)/2; return {y, cheia:false, ...drenManningQ(sec,y,n,S0)};
}

/* --- desenho da SEÇÃO transversal (SVG) ----------------------------------- */
function drenDesenhaSecao(sec, y, opt){
  opt=opt||{}; const W=260, H=150, pad=22;
  // largura de topo p/ enquadrar
  let topo, alturaTot;
  if(sec.tipo==='circ'){ topo=sec.D; alturaTot=sec.D; }
  else if(sec.tipo==='tri'){ const yt=sec.y||Math.max(y||0.3,0.3); topo=yt*((sec.z1||0)+(sec.z2||0)); alturaTot=yt; }
  else if(sec.tipo==='trap'){ const yt=sec.y||Math.max(y||0.4,0.4); topo=sec.b+yt*((sec.z1||0)+(sec.z2||0)); alturaTot=yt; }
  else if(sec.tipo==='ret'){ topo=sec.b; alturaTot=sec.y||Math.max(y||0.4,0.4); }
  else if(sec.tipo==='leira'||sec.tipo==='guia'){topo=sec.b;alturaTot=sec.h;}
  else return '<div style="color:var(--ink-dim);font-size:12px">Sem seção transversal (feição linear simples).</div>';
  const esc=Math.min((W-2*pad)/Math.max(topo,1e-3), (H-2*pad)/Math.max(alturaTot,1e-3));
  const meio=(sec.tipo==='tri'||sec.tipo==='trap')?(sec.z2-sec.z1)*alturaTot/2:0;
  const cx=W/2-meio*esc, base=H-pad;
  const X=x=>cx+x*esc, Yc=yy=>base-yy*esc;   // x centrado, y para cima
  let paredes='', agua='';
  if(sec.tipo==='tri'){ const yt=alturaTot, z1=sec.z1,z2=sec.z2;
    const xL=-yt*z1, xR=yt*z2;
    paredes=`<path d="M${X(xL)},${Yc(yt)} L${X(0)},${Yc(0)} L${X(xR)},${Yc(yt)}" fill="none" stroke="#c9d1d9" stroke-width="2"/>`;
    if(y>0){ const xl=-y*z1, xr=y*z2; agua=`<path d="M${X(xl)},${Yc(y)} L${X(0)},${Yc(0)} L${X(xr)},${Yc(y)} Z" fill="#4aa3ff55" stroke="#4aa3ff" stroke-width="1"/>`; }
  } else if(sec.tipo==='trap'){ const yt=alturaTot, b=sec.b,z1=sec.z1,z2=sec.z2;
    const xLb=-b/2, xRb=b/2, xLt=-b/2-yt*z1, xRt=b/2+yt*z2;
    paredes=`<path d="M${X(xLt)},${Yc(yt)} L${X(xLb)},${Yc(0)} L${X(xRb)},${Yc(0)} L${X(xRt)},${Yc(yt)}" fill="none" stroke="#c9d1d9" stroke-width="2"/>`;
    if(y>0){ const xl=-b/2-y*z1, xr=b/2+y*z2; agua=`<path d="M${X(xl)},${Yc(y)} L${X(xLb)},${Yc(0)} L${X(xRb)},${Yc(0)} L${X(xr)},${Yc(y)} Z" fill="#4aa3ff55" stroke="#4aa3ff" stroke-width="1"/>`; }
  } else if(sec.tipo==='ret'){ const yt=alturaTot, b=sec.b;
    paredes=`<path d="M${X(-b/2)},${Yc(yt)} L${X(-b/2)},${Yc(0)} L${X(b/2)},${Yc(0)} L${X(b/2)},${Yc(yt)}" fill="none" stroke="#c9d1d9" stroke-width="2"/>`;
    if(y>0) agua=`<rect x="${X(-b/2)}" y="${Yc(y)}" width="${b*esc}" height="${y*esc}" fill="#4aa3ff55" stroke="#4aa3ff" stroke-width="1"/>`;
  } else if(sec.tipo==='leira'||sec.tipo==='guia'){
    const meia=sec.b/2,topoEsq=-meia+(sec.z1||0)*sec.h,topoDir=meia-(sec.z2||0)*sec.h;
    paredes=`<path d="M${X(-meia)},${Yc(0)} L${X(topoEsq)},${Yc(sec.h)} L${X(topoDir)},${Yc(sec.h)} L${X(meia)},${Yc(0)} Z" fill="none" stroke="#c9d1d9" stroke-width="2"/>`;
  } else if(sec.tipo==='circ'){ const r=sec.D/2;
    paredes=`<circle cx="${X(0)}" cy="${Yc(r)}" r="${r*esc}" fill="none" stroke="#c9d1d9" stroke-width="2"/>`;
    if(y>0){ const yy=Math.min(y,sec.D); const th=2*Math.acos(1-yy/r);
      const xL=-r*Math.sin(th/2), xR=r*Math.sin(th/2), yb=yy;
      agua=`<path d="M${X(xL)},${Yc(yy)} A${r*esc},${r*esc} 0 ${yy>r?1:0},1 ${X(xR)},${Yc(yy)} Z" fill="#4aa3ff55" stroke="#4aa3ff" stroke-width="1"/>`; }
  }
  // cotas de largura e lâmina
  const AP=drenAP(sec, y||0);
  const rot = y>0? `<text x="${cx}" y="14" text-anchor="middle" font-size="11" fill="#4aa3ff">lâmina ${(y).toFixed(2)} m</text>` : '';
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:280px;background:#0d1117;border:1px solid var(--line);border-radius:8px">`+
    `<line x1="${pad}" y1="${base}" x2="${W-pad}" y2="${base}" stroke="#2b323d" stroke-width="1"/>`+
    agua+paredes+rot+`</svg>`;
}

/* --- painel: dimensionar e mostrar a seção -------------------------------- */
function drenSelecaoAtual(){
  const anterior=S._drenSel,selecao=S.selFeat,camada=selecao?.layer;
  const f=camada?.features?.[selecao.idx];
  if(f && camada.gtype==='line' && S.layers.includes(camada) && !(S.msel?.items?.length>1)){
    if(anterior?.L===camada && anterior.f===f && anterior.fundo===(f.props?.S0_PCT??null) &&
       anterior.vazao===(f.props?.Q_PROJ_M3S??null))return anterior;
    if(DREN_TIPOS[camada._dren] || Object.values(DREN_TIPOS).some(t=>t.nome===f.props?.TIPO)){
      drenPainelInfo(camada,f);return S._drenSel;
    }
  }
  if(anterior){
    S._drenSel=null;
    document.getElementById('drenS0').value='';
    document.getElementById('btnDrenDim').style.display='none';
    document.getElementById('drenSecao').replaceChildren();
    document.getElementById('drenOut').textContent='Selecione uma feição de drenagem.';
  }
  return null;
}
function drenLeFundo(){
  const texto=document.getElementById('drenS0').value.trim();
  if(!texto)return null;
  if(!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(texto))return NaN;
  return Number(texto.replace(',','.'));
}
function drenGuardaFundo(sel,percentual){
  const {L,f,tipoKey}=sel,p=f.props||(f.props={});
  if((p.S0_PCT??null)===percentual)return;
  const campos=L.fields||(L.fields=[]);
  if(!campos.some(c=>(c.name||c)==='S0_PCT'))campos.push(drenCampoFundo());
  p.S0_PCT=percentual;sel.fundo=percentual;
  // A new grade invalidates the old normal depth and velocity, not the design discharge.
  p.V_MS=null;p.SECAO=drenSecaoPadraoStr(tipoKey,f.drenObra?.secao);delete f.drenCalculo;
  drenPainelInfo(L,f);
  window.GeoMineSessionAutosave?.markDirty('declividade de fundo do trecho');
}
function drenPainelInfo(L, f){
  const out=document.getElementById('drenOut'); if(!out) return;
  const p=f.props||{};
  const nova=S._drenSel?.L!==L || S._drenSel?.f!==f;
  if(nova || S._drenSel.fundo!==(p.S0_PCT??null))
    document.getElementById('drenS0').value=String(p.S0_PCT??'').replace('.',',');
  if(nova || S._drenSel.vazao!==(p.Q_PROJ_M3S??null)){
    const vazao=document.getElementById('drenQ');
    vazao.value=p.Q_PROJ_M3S??vazao.defaultValue;
  }
  const tipoKey = L._dren || Object.keys(DREN_TIPOS).find(k=>DREN_TIPOS[k].nome===p.TIPO) || 'dreno';
  if(nova)drenProjeto.carregar(tipoKey,f);
  const calculo=f.drenCalculo;
  const desatualizado=calculo && (calculo.fundo!==p.S0_PCT || calculo.vazao!==p.Q_PROJ_M3S ||
    calculo.revest!==p.REVEST || calculo.tipo!==tipoKey);
  const n=(v,d)=>v==null?'—':Number(v).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
  let html=`<div style="font-weight:600;color:var(--ink-bright)">${esc(p.NOME||p.TIPO||'Feição')}</div>`+
    (p.NOME&&p.NOME!==p.TIPO?`<div style="font-size:11px;color:var(--ink-dim);margin-bottom:2px">${esc(p.TIPO||'')}</div>`:'')+
    `<table style="border-collapse:collapse;font-size:12px;margin-top:4px">`+
    (f.drenObra?`<tr><td>MDT de trabalho</td><td>${esc(f.drenObra.nome)} · ${f.drenObra.grade==='preview'?'prévia':'original'} · ${n(f.drenObra.resolucao,3)} m</td></tr>`:'')+
    `<tr><td style="color:var(--ink-dim);padding:1px 8px 1px 0">Terreno · cota inicial → final</td><td><b>${n(p.COTA_INI,3)}</b> → <b>${n(p.COTA_FIM,3)}</b> m</td></tr>`+
    `<tr><td style="color:var(--ink-dim);padding:1px 8px 1px 0">Desnível</td><td><b>${n(p.DESNIVEL_M,3)}</b> m · ${esc(p.SENTIDO||'—')}</td></tr>`+
    `<tr><td style="color:var(--ink-dim);padding:1px 8px 1px 0">Comprimento 2D / 3D</td><td><b>${n(p.COMP_2D,2)}</b> / ${n(p.COMP_3D,2)} m</td></tr>`+
    `<tr><td style="color:var(--ink-dim);padding:1px 8px 1px 0">Declividade média do terreno (MDT)</td><td><b>${n(p.DECL_PCT,2)} %</b> · ${n(p.DECL_GR,2)}°</td></tr>`+
    (p.S0_PCT!=null && p.COMP_2D>0?`<tr><td style="color:var(--ink-dim);padding:1px 8px 1px 0">Queda de fundo no trecho</td><td>${n(p.S0_PCT*p.COMP_2D/100,3)} m</td></tr>`:'')+
    `<tr><td style="color:var(--ink-dim);padding:1px 8px 1px 0">Seção</td><td>${esc(desatualizado?drenSecaoPadraoStr(tipoKey,f.drenObra?.secao):p.SECAO||'—')}</td></tr>`+
    (p.Q_PROJ_M3S!=null?`<tr><td style="color:var(--amber);padding:1px 8px 1px 0">Q de projeto</td><td><b>${n(p.Q_PROJ_M3S,4)}</b> m³/s${p.V_MS!=null&&!desatualizado?' · V '+n(p.V_MS,2)+' m/s':''}</td></tr>`:'')+
    (desatualizado?'<tr><td colspan="2">Parâmetros alterados. Dimensione a seção para atualizar o resultado.</td></tr>':'')+
    (!calculo && p.V_MS!=null && p.S0_PCT==null?'<tr><td colspan="2">Cálculo anterior sem registro da declividade de fundo.</td></tr>':'')+
    `</table>`;
  out.innerHTML=html;
  const secDiv=document.getElementById('drenSecao');
  if(secDiv){
    const sec=f.drenObra?.secao||DREN_SECAO_PAD[DREN_TIPOS[tipoKey].secao];
    const lamina=calculo && !desatualizado?calculo.lamina:0;
    secDiv.innerHTML=drenDesenhaSecao(sec,lamina);
  }
  const btn=document.getElementById('btnDrenDim'); if(btn) btn.style.display=(DREN_TIPOS[tipoKey].secao==='nen')?'none':'block';
  S._drenSel={L,f,tipoKey,fundo:p.S0_PCT??null,vazao:p.Q_PROJ_M3S??null};
}
/* Vazão e declividade de fundo de projeto para o trecho selecionado. */
function drenDimensionar(){
  const sel=drenSelecaoAtual();if(!sel){toast('Selecione uma feição de drenagem');return;}
  const {L,f,tipoKey}=sel;
  if(!canEditLayer(L,true))return;
  const secTipo=DREN_TIPOS[tipoKey].secao;
  if(secTipo==='nen'){ toast('Esta feição não tem seção para dimensionar'); return; }
  if(secTipo==='leira'){
    const s=f.drenObra?.secao||DREN_SECAO_PAD.leira;
    toast('Leira é barreira/direcionamento — não se dimensiona por Manning. '+
          `Seção padrão: base ${s.b} m · altura ${s.h} m · taludes 1:${s.z1}/1:${s.z2}.`, 5000);
    return;
  }
  const p=f.props||{};
  const fundo=drenLeFundo();
  if(fundo===null)drenGuardaFundo(sel,null);
  if(fundo===null || !Number.isFinite(fundo) || fundo<0){
    toast('Informe a declividade de fundo de projeto em %, no sentido do escoamento.');return;
  }
  drenGuardaFundo(sel,fundo);
  if(fundo===0){
    toast('Fundo horizontal (0%). Para uma vazão positiva, Manning em regime uniforme requer declividade de fundo positiva.');return;
  }
  const S0=fundo/100;
  const Q=parseFloat(String((document.getElementById('drenQ')||{}).value).replace(',','.'));
  if(!Number.isFinite(Q)||!(Q>0)){ toast('Informe a vazão de projeto Q (m³/s)'); return; }
  const rev=p.REVEST||(document.getElementById('drenRevest')||{}).value||'Concreto liso';
  const nMan=DREN_MANNING[rev]||0.013;
  // parte da seção padrão e verifica; para tri/trap/ret ajusta a lâmina; circ acha enchimento
  const sec=f.drenObra?.secao||DREN_SECAO_PAD[secTipo];
  const r=drenLaminaPorQ(sec, Q, nMan, S0);
  const AP=drenAP(sec, r.y);
  const secStr=drenSecaoPadraoStr(tipoKey,sec)+` · lâmina ${r.y.toFixed(2)} m`+(r.cheia?' (SEÇÃO CHEIA)':'');
  f.props=Object.assign(f.props||{}, {Q_PROJ_M3S:+Q.toFixed(4), V_MS:+r.V.toFixed(3), SECAO:secStr, REVEST:rev});
  f.drenCalculo={fundo,vazao:f.props.Q_PROJ_M3S,revest:rev,tipo:tipoKey,lamina:r.y};
  try{ drawLayer(L); }catch(e){}
  refreshUI();
  drenPainelInfo(L,f);
  // relatório + seção com lâmina de projeto
  const out=document.getElementById('drenOut');
  const secDiv=document.getElementById('drenSecao');
  if(secDiv) secDiv.innerHTML=drenDesenhaSecao(sec, r.y);
  const Vadm=DREN_VADM[rev]||3.0;
  let fr='';
  if(r.cheia){
    fr='<span style="color:var(--sel,#e05252)">A seção informada não comporta o Q — está cheia. Aumente a seção ou reduza o Q.</span>';
  } else if(r.V>Vadm){
    const excesso=(r.V/Vadm-1)*100;
    fr='<span style="color:var(--sel,#e05252)">V = '+r.V.toFixed(2)+' m/s acima do admissível para '+rev+
       ' ('+Vadm.toFixed(1)+' m/s'+(excesso>0?', +'+excesso.toFixed(0)+'%':'')+') — a valeta vai erodir/ravinar.</span>'+
       '<br><span style="color:var(--ink-dim)">Nesta declividade ('+(S0*100).toFixed(1)+'%) a solução usual é <b>quebrar a energia ao longo da rampa</b>: '+
       'soleiras/barrinhas transversais a cada trecho, degraus (descida d\'água), ou lançar em bueiros de travessia a intervalos curtos '+
       'para a valeta não acumular vazão. Revestir o fundo sozinho não resolve — só transfere a erosão para a saída, onde entra o dissipador.</span>';
  } else if(r.V<0.4){
    fr='<span style="color:var(--amber)">V = '+r.V.toFixed(2)+' m/s baixa — risco de assoreamento; considere maior declividade ou seção menor.</span>';
  } else {
    fr='<span style="color:#37c0aa">V = '+r.V.toFixed(2)+' m/s dentro do admissível para '+rev+' ('+Vadm.toFixed(1)+' m/s). OK.</span>';
  }
  if(out) out.innerHTML += `<div style="border-top:1px dashed var(--line);margin-top:6px;padding-top:6px;font-size:12px">`+
    `Dimensionamento (Manning n=${nMan}) · fundo de projeto ${fundo.toLocaleString('pt-BR',{maximumSignificantDigits:15})}% · `+
    `lâmina <b>${r.y.toFixed(2)} m</b>, A=${AP.A.toFixed(3)} m², Rh=${r.Rh.toFixed(3)} m, `+
    `V=<b>${r.V.toFixed(2)} m/s</b>, Q=<b>${r.Q.toFixed(3)} m³/s</b><br>${fr}</div>`;
  toast(`Dimensionado: lâmina ${r.y.toFixed(2)} m · V ${r.V.toFixed(2)} m/s`);
}


/* ---------- integração do módulo de drenagem ---------- */
(function drenInit(){
  // popula seletores
  const selT=document.getElementById('drenTipo');
  if(selT){ selT.innerHTML=Object.keys(DREN_TIPOS).map(k=>`<option value="${k}" title="${DREN_TIPOS[k].desc.replace(/"/g,'&quot;')}">${DREN_TIPOS[k].nome}</option>`).join('');
    const cur=document.getElementById('drenTipoCurrent'),menu=document.getElementById('drenTipoMenu');
    const ico=k=>(window.HIDRO_ICONS&&HIDRO_ICONS['dren_'+k])||'<svg viewBox="0 0 24 24"><path d="M3 12h18"/></svg>';
    const curta=s=>s.length>116?s.slice(0,113)+'…':s;
    const upd=()=>{
      const k=selT.value||'dreno',d=DREN_TIPOS[k]; if(!d)return;
      const box=document.getElementById('drenTipoDesc'); if(box)box.textContent=d.desc;
      drenProjeto.secaoUI(k);
      if(cur)cur.innerHTML=`<span class="dren-type-icon">${ico(k)}</span>`+
        `<span><b>${esc(d.nome)}</b><small style="display:block;color:var(--ink-dim);font-weight:400;margin-top:2px">${esc(curta(d.desc))}</small></span>`+
        '<span aria-hidden="true">▾</span>';
      if(menu)menu.querySelectorAll('.dren-type-row').forEach(r=>r.classList.toggle('sel',r.dataset.tipo===k));
    };
    window.drenTipoVisualUpdate=upd;
    if(cur){cur.setAttribute('aria-haspopup','dialog');cur.onclick=e=>{e.stopPropagation();window.GeoMineTiffLists.abrir(selT,cur,{titulo:'Tipo de dispositivo de drenagem',amostra:(linha,o)=>{const ic=document.createElement('span');ic.className='dren-type-icon';ic.innerHTML=ico(o.value);linha.append(ic);}},e.detail===0);};}
    selT.onchange=upd; upd(); }
  const mdt=document.getElementById('drenMdtTrabalho');
  mdt.addEventListener('pointerdown',drenProjeto.atualizarMDTs);
  mdt.addEventListener('focus',drenProjeto.atualizarMDTs);
  mdt.addEventListener('change',drenProjeto.limparAviso);
  const selR=document.getElementById('drenRevest');
  if(selR) selR.innerHTML=Object.keys(DREN_MANNING).map(k=>`<option value="${k}">${k} (n=${DREN_MANNING[k]})</option>`).join('');
  // botões
  const bD=document.getElementById('btnDrenDraw');
  if(bD) bD.onclick=()=>{ if(S.tool==='dren'){ drenFinaliza(); return; }
    const t=(document.getElementById('drenTipo')||{}).value||'dreno';
    try{ if(typeof ED!=='undefined' && ED.on && typeof edLigar==='function') edLigar(false); }catch(e){}
    try{ drenBackstop(); }catch(e){}
    drenArma(t); };
  const campoFundo=document.getElementById('drenS0');
  campoFundo.oninput=()=>{
    const sel=drenSelecaoAtual(),valor=drenLeFundo();
    if(sel && (valor===null || Number.isFinite(valor)&&valor>=0) && canEditLayer(sel.L,true))drenGuardaFundo(sel,valor);
  };
  const bDim=document.getElementById('btnDrenDimBtn'); if(bDim) bDim.onclick=drenDimensionar;
  const bRc=document.getElementById('btnDrenRecalc'); if(bRc) bRc.onclick=async()=>{
    const sel=drenSelecaoAtual();if(!sel){toast('Selecione uma feição de drenagem');return;}
    if(!canEditLayer(sel.L,true))return;
    try{
      const cfg=drenProjeto.formulario(sel.tipoKey),before=structuredClone(sel.f);
      const G=await drenRecalcularProjeto(sel.L,sel.f,cfg);if(!G)return;
      undoPush({t:'featpart',L:sel.L,idx:sel.L.features.indexOf(sel.f),before});
      drenProjeto.limparAviso();refreshUI();drenPainelInfo(sel.L,sel.f);toast('Geometria recalculada no MDT '+cfg.nome);
    }catch(err){drenProjeto.mensagem(err);} };
  const bLp=document.getElementById('btnDrenLimpa'); if(bLp) bLp.onclick=()=>drenLimpaCamadas();
})();
/* init próprio da BACIA — independente do drenInit, para nunca falhar junto */
(function baciaInit(){
  try{
    boxWorks.bind();
    const bBc=document.getElementById('btnBaciaArma');
    if(bBc)bBc.onclick=()=>{ try{ baciaArma(); }catch(e){ toast('Falha: '+(e&&e.message||e)); } };
    const terreno=document.getElementById('bcMDT');
    if(terreno){
      baciaPreencheMDT();
      terreno.addEventListener('focus',baciaPreencheMDT);
      terreno.addEventListener('pointerdown',baciaPreencheMDT);
    }
    const bMdt=document.getElementById('btnBaciaMDT');
    if(bMdt) bMdt.onclick=()=>{ try{ baciaGeraMDTCortado(); }catch(e){ toast('Falha: '+(e&&e.message||e)); } };
    const bRmp=document.getElementById('btnBaciaRampa');
    if(bRmp) bRmp.onclick=()=>{ try{ baciaArmaRampaBotao(); }catch(e){ toast('Falha: '+(e&&e.message||e)); } };
    const bRel=document.getElementById('btnBaciaRelocar');
    if(bRel)bRel.onclick=()=>{try{baciaArmaRampaBotao(true);}catch(e){toast('Falha ao relocar: '+(e&&e.message||e));}};
    const bLim=document.getElementById('btnBaciaLimparRampa');
    if(bLim)bLim.onclick=()=>baciaLimpaRampa().catch(e=>toast('Falha ao apagar a rampa: '+(e.message||e)));
    const bDet=document.getElementById('btnBaciaDetalhe');
    if(bDet) bDet.onclick=()=>{ try{ baciaDetalhamento(); }catch(e){ toast('Falha no detalhamento: '+(e&&e.message||e)); } };
    const bExt=document.getElementById('btnBaciaExt');
    if(bExt)bExt.onclick=()=>{try{baciaExtravasorAtualiza();}catch(e){toast('Falha no dimensionamento: '+(e&&e.message||e));}};
    const bExtD=document.getElementById('btnBaciaExtDesenhar');
    if(bExtD)rainPositionButton(bExtD,()=>{try{rainPlacementMode(null);}catch(e){toast('Falha ao posicionar: '+(e&&e.message||e));}});
    document.getElementById('bcExtTipo').addEventListener('change',()=>{const type=document.getElementById('bcExtTipo').value;document.getElementById('bcExtHeightRow').hidden=type!=='orifRet';const c=document.getElementById('bcExtCd');if(type!=='ret'&&Number(c.value)>1)c.value='';});
    rainPositionButton(document.getElementById('bcExtMover'),()=>rainPlacementMode(document.getElementById('bcExtAlvo').value));
    document.getElementById('bcExtJusante').onchange=()=>{document.getElementById('bcExtTailRow').hidden=document.getElementById('bcExtJusante').value!=='fixed';};
    ['bcExtAltura','bcExtAdotado','bcExtCota','bcExtTipo','bcExtQ','bcExtH','bcExtCd','bcExtBL','bcExtComp','bcExtI','bcExtAz','bcExtOn'].forEach(id=>{
      const e=document.getElementById(id);if(e)e.addEventListener('change',()=>{
        try{baciaExtravasorAtualiza();baciaAtualizaBotaoMDT();}catch(_){}
      });
    });
    try{baciaExtravasorAtualiza();}catch(e){}
    try{baciaAtualizaBotaoMDT();}catch(e){}
    const bcModo=document.getElementById('bcModo');
    if(bcModo){ const sync=()=>{ const fe=bcModo.value==='feicao';
        const pr=document.getElementById('bcRetParams'), pf=document.getElementById('bcFeicParams');
        if(pr) pr.style.display=fe?'none':''; if(pf) pf.style.display=fe?'':'none';
        if(fe){ try{ baciaPreencheFeic(); }catch(e){} }
        const b=document.getElementById('btnBaciaArma');
        if(b) b.textContent = fe? '◎ Gerar bacia (do polígono)' : '◎ Gerar bacia (toque o centro)'; };
      bcModo.onchange=sync; sync();
      const selF=document.getElementById('bcFeic');
      if(selF) for(const event of ['pointerdown','focus'])selF.addEventListener(event,()=>{ try{ baciaPreencheFeic(); }catch(e){} }); }
  }catch(e){ console.warn('baciaInit:',e); }
})();
/* captura do toque p/ desenhar drenagem (mesmo padrão da inundação) */
function drenBackstop(){
  if(typeof map==='undefined' || !map || !map.getContainer) return false;
  const cont=map.getContainer(); if(cont._drenBS) return true; cont._drenBS=true;
  // Distingue CLIQUE (fixa vértice) de ARRASTE (pan do MDT). Só decide no
  // pointerup: se o ponteiro andou além do limiar, foi pan — o Leaflet já
  // moveu o mapa e nós não fixamos vértice nenhum. Se ficou parado, é clique.
  const LIMIAR=6;   // px
  cont.addEventListener('pointerdown', ev=>{
    if(S.tool!=='dren') return;
    if(ev.button===1 || ev.button===2) return;         // meio/direito: deixa o Leaflet (pan/menu)
    cont._drenDown={x:ev.clientX, y:ev.clientY, moved:false};
    // NÃO faz preventDefault aqui — deixa o Leaflet iniciar o arraste do mapa
  }, true);
  cont.addEventListener('pointermove', ev=>{
    if(S.tool!=='dren' || !cont._drenDown) return;
    if(Math.abs(ev.clientX-cont._drenDown.x)>LIMIAR || Math.abs(ev.clientY-cont._drenDown.y)>LIMIAR)
      cont._drenDown.moved=true;                        // virou arraste (pan)
  }, true);
  cont.addEventListener('pointerup', ev=>{
    if(S.tool!=='dren') return;
    const d=cont._drenDown; cont._drenDown=null;
    if(!d) return;
    if(d.moved) return;                                 // foi pan: não fixa vértice
    const r=cont.getBoundingClientRect();
    let ll; try{ ll=map.containerPointToLatLng([ev.clientX-r.left, ev.clientY-r.top]); }catch(e){ return; }
    ev.preventDefault(); ev.stopPropagation();
    drenClick(ll);
  }, true);
  return true;
}
