#!/usr/bin/env node
/* Ensaia um comando por código numa cópia local do GeoMine, antes de mandá-lo
   ao aparelho da pessoa com `tools/operar_geomine.py executar`.

   Abre dist/GeoMine.html (monte antes com tools/build.py) no Chromium do
   Playwright, opcionalmente carrega uma CÓPIA do projeto (.ccmgis) pelo mesmo
   campo do "Abrir projeto", e roda o script com o mesmo executor do canal
   (GeoMineClaude.ensaiar): mesmo objeto gm, mesmas respostas às janelas do
   navegador, mesmo relato (resultado, dialogos, registro, notas, erros).
   Nada sai desta máquina: não há login, banco nem Drive na página local.

     NODE_PATH=$(npm root -g) node tools/ensaiar_comando.cjs SCRIPT.js [opções]

     --projeto ARQ.ccmgis     cópia do projeto a abrir antes do comando
     --dados JSON|@arq.json   valor entregue ao script em "dados"
     --dialogos JSON          respostas às janelas do navegador, na ordem
     --limite S               segundos que o script pode levar (padrão 60, máximo 600)
     --aparelho ipad|desktop|LARGURAxALTURA   (padrão ipad: 1194×834 com toque)
     --tema claro|escuro      (padrão: o do GeoMine, escuro)
     --foto SAIDA.png         imagem da janela depois do comando
     --depois OUTRO.js        outro script, rodado em seguida na mesma página (repetível):
                              serve para conferir o que o primeiro deixou
     --espera-projeto S       segundos de espera pela abertura do projeto (padrão 900)
     --rede                   deixa a página buscar mapas de fundo e fontes na internet
     --pagina ARQ.html        outra montagem (padrão dist/GeoMine.html)

   A saída é o JSON de cada comando, na ordem. Código de saída: 0 quando todos
   terminaram bem, 2 quando algum falhou, 1 em erro de uso ou da própria página. */
'use strict';
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
function uso(motivo) {
  if (motivo) console.error(motivo);
  console.error('Uso: node tools/ensaiar_comando.cjs SCRIPT.js [--projeto ARQ.ccmgis] [--dados JSON|@arq] [--dialogos JSON] [--limite S]\n' +
    '       [--aparelho ipad|desktop|LARGURAxALTURA] [--tema claro|escuro] [--foto SAIDA.png] [--depois OUTRO.js] [--rede] [--pagina ARQ.html]');
  process.exit(1);
}
function argumentos(lista) {
  const a = { scripts: [], limite: 60, aparelho: 'ipad', tema: null, esperaProjeto: 900, rede: false, pagina: path.join(RAIZ, 'dist/GeoMine.html') };
  const comValor = { '--projeto': 'projeto', '--dados': 'dados', '--dialogos': 'dialogos', '--limite': 'limite', '--aparelho': 'aparelho', '--tema': 'tema',
    '--foto': 'foto', '--espera-projeto': 'esperaProjeto', '--pagina': 'pagina' };
  for (let i = 0; i < lista.length; i++) {
    const item = lista[i];
    if (item === '--rede') a.rede = true;
    else if (item === '--depois') { if (lista[i + 1] == null) uso('Falta o arquivo de --depois.'); a.scripts.push(lista[++i]); }
    else if (Object.hasOwn(comValor, item)) { if (lista[i + 1] == null) uso('Falta o valor de ' + item + '.'); a[comValor[item]] = lista[++i]; }
    else if (item.startsWith('--')) uso('Opção desconhecida: ' + item);
    else if (!a.script) a.script = item;
    else uso('Só um script por vez (use --depois para o seguinte).');
  }
  if (!a.script) uso();
  a.scripts.unshift(a.script);
  a.limite = Number(a.limite); a.esperaProjeto = Number(a.esperaProjeto);
  if (!(a.limite >= 1 && a.limite <= 600)) uso('--limite vai de 1 a 600 segundos.');
  if (!(a.esperaProjeto > 0)) uso('--espera-projeto é um número de segundos.');
  if (a.tema != null && !['claro', 'escuro'].includes(a.tema)) uso('--tema é claro ou escuro.');
  return a;
}
function jsonOuArquivo(texto, nome) {
  try { return JSON.parse(texto.startsWith('@') ? fs.readFileSync(texto.slice(1), 'utf8') : texto); }
  catch (erro) { uso('Não consegui ler ' + nome + ' como JSON: ' + erro.message); }
}
function janela(aparelho) {
  // iPad Pro de 11" deitado, como o Safari o apresenta; o toque liga os caminhos de tablet do GeoMine.
  if (aparelho === 'ipad') return { viewport: { width: 1194, height: 834 }, hasTouch: true, isMobile: false,
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15' };
  if (aparelho === 'desktop') return { viewport: { width: 1366, height: 900 } };
  const m = /^(\d{3,4})x(\d{3,4})$/i.exec(aparelho);
  if (!m) uso('--aparelho é ipad, desktop ou LARGURAxALTURA.');
  return { viewport: { width: Number(m[1]), height: Number(m[2]) } };
}

(async () => {
  const a = argumentos(process.argv.slice(2));
  for (const arquivo of [a.pagina, ...a.scripts, ...(a.projeto ? [a.projeto] : [])])
    if (!fs.existsSync(arquivo)) uso('Não existe: ' + arquivo + (arquivo === a.pagina ? ' (monte com python3 -I -X utf8 tools/build.py)' : ''));
  const codigos = a.scripts.map(arquivo => fs.readFileSync(arquivo, 'utf8'));
  const dados = a.dados == null ? undefined : jsonOuArquivo(a.dados, '--dados');
  const dialogos = a.dialogos == null ? undefined : jsonOuArquivo(a.dialogos, '--dialogos');
  if (dialogos !== undefined && !Array.isArray(dialogos)) uso('--dialogos é uma lista JSON, na ordem em que as janelas aparecem.');
  let playwright;
  try { playwright = require(process.env.GEOMINE_PLAYWRIGHT || 'playwright'); }
  catch (_) { uso('O Playwright não foi encontrado. Rode com NODE_PATH=$(npm root -g) ou aponte GEOMINE_PLAYWRIGHT para o módulo.'); }

  const servidor = http.createServer((req, res) => { res.setHeader('content-type', 'text/html; charset=utf-8'); fs.createReadStream(a.pagina).pipe(res); });
  await new Promise(ok => servidor.listen(0, '127.0.0.1', ok));
  const navegador = await playwright.chromium.launch({ args: ['--js-flags=--max-old-space-size=8192', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let saida = 0;
  try {
    const contexto = await navegador.newContext({ ...janela(a.aparelho), deviceScaleFactor: 1, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
    const pagina = await contexto.newPage(), errosDaPagina = [];
    pagina.setDefaultTimeout(0);
    pagina.on('pageerror', e => errosDaPagina.push(String(e && e.message || e).slice(0, 300)));
    // Fora do comando (na abertura do projeto) as janelas do navegador são aceitas; dentro dele quem responde é o executor.
    pagina.on('dialog', d => { console.error('janela do navegador fora do comando (' + d.type() + '): ' + d.message().slice(0, 200)); d.accept().catch(() => {}); });
    if (!a.rede) await pagina.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await pagina.goto('http://127.0.0.1:' + servidor.address().port + '/');
    await pagina.waitForFunction(() => window.GeoMineSessionAutosave?.state?.booted, null, { timeout: 180000 });
    await pagina.evaluate(() => { try { GeoMineSessionAutosave.cancelRestore?.('ensaio'); } catch (_) {} });
    if (await pagina.evaluate(() => typeof window.GeoMineClaude?.ensaiar) !== 'function')
      throw Error('Esta montagem não tem os comandos por código (GeoMineClaude.ensaiar). Monte de novo com tools/build.py.');
    if (a.tema) await pagina.evaluate(tema => applyTheme(tema, BG_DEF[tema]), a.tema === 'claro' ? 'light' : 'dark');

    if (a.projeto) {
      const tamanho = fs.statSync(a.projeto).size, inicio = Date.now();
      console.error('abrindo ' + path.basename(a.projeto) + ' (' + (tamanho / 1048576).toFixed(1) + ' MB)…');
      const marco = await pagina.evaluate(() => CMD.linhas.length);
      await pagina.setInputFiles('#projIn', a.projeto);
      // A abertura termina com um aviso, que também cai na caixa de comandos.
      const fim = await pagina.waitForFunction(n => {
        const linha = CMD.linhas.slice(n).find(l => /^Projeto aberto|^Não foi possível abrir/.test(String(l.msg)));
        return linha ? String(linha.msg) : null;
      }, marco, { timeout: a.esperaProjeto * 1000, polling: 250 }).then(h => h.jsonValue());
      if (!/^Projeto aberto/.test(fim)) throw Error('O GeoMine não abriu o projeto: ' + fim);
      // Depois do aviso ainda há camadas sendo desenhadas: espera a tela sossegar.
      await pagina.evaluate(async () => {
        const carregando = () => !!document.getElementById('loading')?.classList.contains('on');
        for (let calmo = 0, voltas = 0; calmo < 5 && voltas < 600; voltas++) { calmo = carregando() ? 0 : calmo + 1; await new Promise(r => setTimeout(r, 100)); }
      });
      console.error('projeto aberto em ' + ((Date.now() - inicio) / 1000).toFixed(1) + ' s: ' +
        await pagina.evaluate(() => (S.layers?.length || 0) + ' camadas vetoriais, ' + (S.rasters?.length || 0) + ' superfícies, ' + (S.solidos?.length || 0) + ' sólidos'));
    }

    for (const [k, codigo] of codigos.entries()) {
      const r = await pagina.evaluate(x => GeoMineClaude.ensaiar(x),
        { codigo, limiteMs: Math.round(a.limite * 1000), ...(k === 0 && dados !== undefined ? { dados } : null), ...(k === 0 && dialogos !== undefined ? { dialogos } : null) });
      if (codigos.length > 1) console.log('// ' + a.scripts[k]);
      console.log(JSON.stringify(r, null, 1));
      if (!r.ok) { saida = 2; break; }
    }
    if (a.foto) {
      await pagina.screenshot({ path: a.foto, type: /\.jpe?g$/i.test(a.foto) ? 'jpeg' : 'png' });
      console.error('foto: ' + a.foto);
    }
    if (errosDaPagina.length) console.error('erros da página (' + errosDaPagina.length + '): ' + errosDaPagina.slice(0, 8).join(' | '));
  } catch (erro) {
    console.error('Ensaio interrompido: ' + String(erro && erro.message || erro).slice(0, 800));
    saida = 1;
  } finally {
    await navegador.close().catch(() => {});
    await new Promise(ok => servidor.close(ok));
  }
  process.exit(saida);
})();
