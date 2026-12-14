/* ==========================================================================
   PAINEL DO RASTER EM DUAS ABAS
   ESTILO é o cotidiano; DADOS é entrada e saída de arquivo (pasta de trabalho,
   curvas, exportação e reprojeção). As abas e as seções estão no próprio HTML
   da janela (index.template.html); este módulo só troca a aba visível e avisa
   quando o arquivo original não está acessível.
   A exibição é sempre nativa e automática: os controles de resolução herdados
   ficam fora da tela. A escolha do arquivo fica no cabeçalho das propriedades.
   O nome e os dados de leitura ficam no botão i do cabeçalho; Aplicar, Zoom,
   Hidro e Remover ficam no rodapé, fora das abas, por valerem para as duas.
   ========================================================================== */
(function(){
  const barra=document.getElementById('rasAbas');
  const caixas={est:document.getElementById('rasAba_est'), dad:document.getElementById('rasAba_dad')};
  if(!barra||!caixas.est||!caixas.dad) return;
  const aviso=document.getElementById('rasNativeAviso'),
        status=document.getElementById('rasNativeStatus'),
        religar=document.getElementById('rasNativeReconnect');
  religar.onclick=()=>{if(rasCur)void window.GeoMineRasterSourceUI.choose(rasCur,'raster');};
  window.GeoMineNativeRasterPanel={refresh(r){
    const d=r.d,fonte=rasterGradeDaFonte(d);
    document.getElementById('rasFonteOriginal').hidden=!!r.tinPuro;
    const grade=rasterMedidaDaCelula(d.cs,d.csy||d.cs,d.crs||d.srcCRS||S.workCRS);
    const previa=!r.tinPuro&&rasterTemPrevia(d,fonte);
    document.getElementById('rasResolucaoProjeto').textContent=(previa?'Prévia do projeto: ':'Grade do projeto: ')+grade;
    document.getElementById('rasResolucaoNoMapa').innerHTML=previa?'Exibição no mapa 2D: '+estadoMapaMDTHTML(r)+botaoPixelsMDT(r,fonte):'';
    religar.textContent=fonte?.origem==='tiff'?'Trocar arquivo original':'Selecionar arquivo original';
    const rotulo=fonte?.origem==='tiff'?'GeoTIFF original':fonte?.origem==='memoria'?'Grade integral em memória':'Original informado no projeto (a conferir)';
    const nome=fonte?.origem==='tiff'&&(r._projectSourceRaw?.name||r.srcName);
    document.getElementById('rasResolucaoOriginal').textContent=fonte
      ?rotulo+': '+rasterMedidaDaCelula(fonte.cs,fonte.csy,fonte.crs)+(nome?' · '+nome:'')
      :'GeoTIFF original: selecione o arquivo para conferir a resolução.';
    const recusa=r._recusaOriginal?.mensagem;
    const falta=!(d._img0||d._full)&&rasterPrecisaFonteTela(d);
    if(status)status.textContent=recusa?'Último arquivo escolhido não foi vinculado: '+recusa:
      falta?'A camada está usando a prévia do projeto. Selecione o arquivo original para acessar a resolução nativa.':'';
    if(aviso)aviso.hidden=!!r.tinPuro||(!recusa&&!falta);
  }};

  window.rasAbaSel=function(id){
    Object.keys(caixas).forEach(k=>{
      const on=k===id;
      caixas[k].style.display=on?'':'none';
      const bt=barra.querySelector(`[data-aba="${k}"]`);
      if(bt){ bt.classList.toggle('on',on); bt.setAttribute('aria-pressed',String(on)); }
    });
  };
  barra.addEventListener('click',e=>{
    const bt=e.target.closest('[data-aba]'); if(!bt) return;
    e.preventDefault(); rasAbaSel(bt.dataset.aba);
  });
  rasAbaSel('est');
  /* Reabrir o modal sempre volta para Estilo: é o que se procura em 9 de cada
     10 aberturas, e manter a última aba faria o usuário achar que o painel
     mudou de conteúdo sozinho. */
  const bt=document.getElementById('rasClose');
  if(bt) bt.addEventListener('click',()=>{ try{ rasAbaSel('est'); }catch(e){} });
})();
