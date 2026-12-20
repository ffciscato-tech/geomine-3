// Inventário do projeto: camadas por grupo, tipos, contagens e o que está selecionado
/* Receita de comando por código (só leitura). Uso:
     python3 -I -X utf8 tools/operar_geomine.py --credencial CHAVE.json executar tools/receitas/inventario.js
     node tools/ensaiar_comando.cjs tools/receitas/inventario.js --projeto COPIA.ccmgis
   Com --dados '{"grupo":"Caixa"}' só entram os grupos cujo caminho contém o texto;
   com --dados '{"tipo":"sólido"}' só as camadas desse tipo (vetor, raster, ortofoto, sólido, WMS). */
const pedido = dados || {};
const semAcento = t => String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const filtroGrupo = semAcento(pedido.grupo), filtroTipo = semAcento(pedido.tipo);
const resumo = gm.resumo();
const selecionadas = new Set(Array.from(S._layerMulti || []));
const porChave = new Map(treeSelectableNodes().map(n => [nodeKey(n.t, n.id), n]));
const totais = {}, grupos = new Map();
for (const c of resumo.camadas) {
  totais[c.tipo] = (totais[c.tipo] || 0) + 1;
  const caminho = c.grupos.length ? c.grupos.join(' › ') : '(sem grupo)';
  if (filtroGrupo && !semAcento(caminho).includes(filtroGrupo)) continue;
  if (filtroTipo && semAcento(c.tipo) !== filtroTipo) continue;
  const linha = { id: c.id, nome: c.nome, tipo: c.tipo };
  if (!c.visivel) linha.oculta = true;
  if (selecionadas.has(c.id)) linha.selecionada = true;
  if (c.geometria) linha.geometria = c.geometria;
  if (c.feicoes != null) linha.feicoes = c.feicoes;
  const grade = c.gradeOriginal || c.gradeProjeto;
  if (grade) linha.grade = grade.colunas + '×' + grade.linhas + ' · ' + (grade.resolucao || grade.passoX);
  if (c.crs && c.crs !== resumo.crs) linha.crs = c.crs;
  const o = porChave.get(c.id)?.o;
  if (c.tipo === 'sólido' && o) {
    // O que o sólido guarda varia com a origem (entre superfícies, cava, importado): só números soltos.
    for (const k of ['volume', 'vol', 'corte', 'aterro', 'area'])
      if (Number.isFinite(o[k])) linha[k] = Math.round(o[k] * 100) / 100;
  }
  if (!grupos.has(caminho)) grupos.set(caminho, []);
  grupos.get(caminho).push(linha);
}
// Grupos vazios também existem na árvore (um destino recém-criado, por exemplo).
for (const g of S.groups || []) {
  const caminho = groupPath(g.id).map(p => p.name).join(' › ');
  if (!grupos.has(caminho) && (!filtroGrupo || semAcento(caminho).includes(filtroGrupo)) && !filtroTipo) grupos.set(caminho, []);
}
const estado = gm.estado();
return {
  projeto: { id: resumo.id, nome: resumo.nome, crs: resumo.crs },
  vista: estado.vista,
  alteracoesNaoSalvas: estado.alteracoesNaoSalvas,
  totais,
  grupos: Array.from(grupos, ([caminho, camadas]) => ({ grupo: caminho, camadas })),
};
