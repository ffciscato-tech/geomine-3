/* Navegador (Chromium pelo Playwright) sobre dist/GeoMine.html — monte antes com
   `python3 -I -X utf8 tools/build.py`. MCP para Claude de ponta a ponta: o arquivo
   baixado pelo painel é aberto como o Claude faria, o programa dele fala MCP por
   stdio e a página se liga a ele por 127.0.0.1. O provedor de login é trocado por
   um em memória só para dar uma conta à página. Sem Playwright, dist/ ou python3 o
   teste é pulado. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),os=require('node:os'),path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const DIST=path.resolve(__dirname,'../../../dist/GeoMine.html');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const pular=!playwright?'Playwright não está instalado':!fs.existsSync(DIST)?'dist/GeoMine.html não foi montado (tools/build.py)':spawnSync('python3',['-V']).status!==0?'python3 não está disponível':false;

function mcp(programa,origem){
  const p=spawn(process.execPath,[programa],{stdio:['pipe','pipe','pipe'],env:{...process.env,GEOMINE_MCP_ORIGENS:origem,GEOMINE_MCP_SEM_NAVEGADOR:'1'}});
  const m={avisos:'',p},espera=new Map();let n=0,resto='';
  m.pronto=new Promise(ok=>p.stderr.on('data',d=>{m.avisos+=d;if(/aguardando o GeoMine/.test(m.avisos))ok();}));
  p.stdout.on('data',d=>{resto+=d;for(let k;(k=resto.indexOf('\n'))>=0;){const r=JSON.parse(resto.slice(0,k));resto=resto.slice(k+1);espera.get(r.id)?.(r);espera.delete(r.id);}});
  m.pede=(method,params)=>new Promise(ok=>{const id=++n;espera.set(id,ok);p.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n');});
  m.usa=async(name,args={})=>{
    const r=(await m.pede('tools/call',{name,arguments:args})).result,t=r.content.find(c=>c.type==='text').text;
    let json=null;try{json=JSON.parse(t);}catch(_){}
    return {erro:!!r.isError,texto:t,json,imagem:r.content.find(c=>c.type==='image')};
  };
  m.fim=()=>new Promise(ok=>{p.once('exit',ok);p.stdin.end();});
  return m;
}

test('MCP para Claude: baixar, instalar, conectar, operar e desconectar',{skip:pular,timeout:300000},async()=>{
  const servidor=http.createServer((req,res)=>{res.setHeader('content-type','text/html; charset=utf-8');fs.createReadStream(DIST).pipe(res);});
  await new Promise(ok=>servidor.listen(0,'127.0.0.1',ok));
  const origem='http://127.0.0.1:'+servidor.address().port,pasta=fs.mkdtempSync(path.join(os.tmpdir(),'geomine-mcp-'));
  const browser=await playwright.chromium.launch();let m=null,m2=null;
  try{
    const contexto=await browser.newContext({viewport:{width:1280,height:820},acceptDownloads:true}),page=await contexto.newPage(),erros=[];
    page.on('pageerror',e=>erros.push(e.message));
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
    await page.addInitScript(()=>{window.__uid='u-teste';window.GeoMineCloudProvider={kind:'teste',get user(){return window.__uid?{uid:window.__uid}:null;}};});
    await page.goto(origem+'/#mcp-claude');
    await page.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted,null,{timeout:120000});
    await page.evaluate(()=>{GeoMineSessionAutosave.cancelRestore?.('teste');});
    const estado=()=>page.evaluate(()=>document.querySelector('#gmMcpClaude [data-mcpc=estado]')?.textContent||'');
    const ate=(texto,prazo=20000)=>page.waitForFunction(t=>(document.querySelector('#gmMcpClaude [data-mcpc=estado]')?.textContent||'').includes(t),texto,{timeout:prazo});

    /* aberto pela ferramenta abrir_geomine (#mcp-claude), o painel aparece sozinho, mas não conecta sozinho */
    await page.waitForFunction(()=>document.getElementById('gmMcpClaude')?.hidden===false,null,{timeout:20000});
    assert.equal(await page.evaluate(()=>location.hash),'');assert.equal(await page.evaluate(()=>GeoMineMcp.state.conectada),false);
    await page.click('#gmMcpClaude [data-mcpc=fechar]');
    const faixa=await page.evaluate(()=>{const a=document.getElementById('gmClaudeComando'),z=document.getElementById('gmMcpClaudeComando'),r=z.getBoundingClientRect(),q=z.querySelector(':scope > span:last-child').getBoundingClientRect();
      return {vizinho:a.nextElementSibling===z,desenho:!!z.querySelector('svg'),mesmaLinha:Math.abs(a.getBoundingClientRect().top-r.top)<2,cabe:q.left>=r.left-1&&q.right<=r.right+1};});
    assert.deepEqual(faixa,{vizinho:true,desenho:true,mesmaLinha:true,cabe:true});

    /* baixar: o arquivo vem direto, sem escolher pasta, e é um pacote que o Claude entende */
    await page.click('#gmMcpClaudeComando');
    const [baixado]=await Promise.all([page.waitForEvent('download'),page.click('#gmMcpClaude [data-mcpc=baixar]')]);
    assert.equal(baixado.suggestedFilename(),'GeoMine.mcpb');
    const pacote=path.join(pasta,'GeoMine.mcpb');await baixado.saveAs(pacote);
    assert.equal(spawnSync('python3',['-I','-m','zipfile','-e',pacote,path.join(pasta,'extensao')]).status,0);
    const manifesto=JSON.parse(fs.readFileSync(path.join(pasta,'extensao/manifest.json'),'utf8'));

    /* conectar sem o Claude aberto explica o que falta */
    await page.click('#gmMcpClaude [data-mcpc=conectar]');await ate('Não encontrei o MCP');
    assert.equal(await page.evaluate(()=>GeoMineClaude.state.ativa),false);

    m=mcp(path.join(pasta,'extensao',manifesto.server.entry_point),origem);await m.pronto;
    await m.pede('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'claude-ai',title:'Claude',version:'1'}});
    assert.match((await m.usa('geomine_estado')).texto,/não está conectado/);
    await page.click('#gmMcpClaude [data-mcpc=conectar]');await ate('Conectado: Claude, na conta '+os.userInfo().username+' deste computador.');
    assert.ok(await page.evaluate(()=>document.body.classList.contains('gm-mcpc-ativo')&&!document.body.classList.contains('gm-claude-ativo')));

    /* operar */
    let r=await m.usa('geomine_estado');
    assert.equal(r.json.conectado,true);assert.equal(r.json.largura,1280);assert.equal(r.json.projeto,await page.evaluate(()=>S.projectId));
    assert.equal(await page.evaluate(()=>document.getElementById('gmMcpClaude').hidden),true,'o painel sai da frente no primeiro pedido');
    r=await m.usa('listar_comandos',{filtro:'zoom total'});assert.match(r.texto,/inicio:zoom-total/);
    r=await m.usa('executar_comando',{id:'inicio:zoom-total'});assert.equal(r.erro,false,r.texto);
    r=await m.usa('listar_interface',{filtro:'zoom'});const alvo=/(u\d+) .*Zoom In/i.exec(r.texto)[1];
    r=await m.usa('acionar',{alvo});assert.equal(r.erro,false,r.texto);
    r=await m.usa('resumo_do_projeto');assert.ok(Array.isArray(r.json.camadas));
    r=await m.usa('capturar');assert.equal(r.imagem.mimeType,'image/jpeg');assert.equal(Buffer.from(r.imagem.data,'base64').subarray(0,2).toString('hex'),'ffd8');
    r=await m.usa('lote',{passos:[{acao:'comando',alvo:'inicio:zoom-in'},{acao:'esperar',ms:100},{acao:'estado'}]});assert.deepEqual(r.json.passos.map(p=>p.ok),[true,true,true]);
    r=await m.usa('registro',{linhas:40});assert.match(r.texto,/conectado a este computador pelo MCP/);

    /* proteções: os próprios painéis e comandos de ligação ficam fora do alcance */
    for(const id of ['inicio:mcp-para-claude','inicio:compartilhar-com-claude'])assert.equal((await m.usa('executar_comando',{id})).erro,true,id);
    await page.click('#gmMcpClaudeComando');
    r=await m.usa('listar_interface',{filtro:'desconectar'});assert.doesNotMatch(r.texto,/Desconectar/);
    assert.equal((await m.usa('ler',{id:'gmMcpClaude'})).erro,true);

    /* código: a pessoa permite na tela, e só então roda */
    const codigo=m.usa('executar_codigo',{descricao:'Conta as camadas',codigo:'return {n:S.layers.length,v:dados.v}',dados:{v:7}});
    await page.waitForSelector('#gmClaudePermissao');assert.match(await page.textContent('#gmClaudePermissao'),/Conta as camadas/);
    await page.click('#gmClaudePermissao [data-claude=sim]');
    r=await codigo;assert.equal(r.erro,false,r.texto);assert.equal(r.json.resultado.v,7);

    /* trocar de projeto não derruba a ligação: o Claude passa a ver o projeto novo */
    await page.evaluate(()=>{S.projectId='gm_outro_projeto';});
    await page.waitForFunction(()=>GeoMineClaude.state.projeto==='gm_outro_projeto',null,{timeout:10000});
    r=await m.usa('geomine_estado');assert.equal(r.json.projeto,'gm_outro_projeto');

    /* o Compartilhar com Claude avisa que já há ligação, sem derrubá-la */
    await page.click('#gmClaudeComando');
    assert.match(await page.textContent('#gmClaudeCompartilhar [data-claude=estado]'),/deste computador está conectado pelo MCP/);
    assert.equal(await page.evaluate(()=>GeoMineMcp.state.conectada),true);
    // Insistir sem conseguir abrir a sessão da nuvem não deixa a pessoa sem nenhuma das duas.
    await page.evaluate(()=>{const falha=async()=>{throw Error('banco fora do ar');};Object.assign(GeoMineCloudProvider,{claudeSessionStart:falha,claudeSessionWatch:()=>()=>{},claudeSessionBeat:falha,claudeSessionAnswer:falha,claudeSessionEnd:falha});});
    await page.click('#gmClaudeCompartilhar [data-claude=tentar]');
    await page.waitForFunction(()=>/banco fora do ar.*continua conectado/.test(document.querySelector('#gmClaudeCompartilhar [data-claude=estado]').textContent),null,{timeout:10000});
    assert.equal((await m.usa('geomine_estado')).json.conectado,true);

    /* o Claude reiniciou: a página volta a se ligar sozinha */
    await m.fim();await page.waitForFunction(()=>!GeoMineMcp.state.conectada,null,{timeout:10000});
    await page.click('#gmMcpClaudeComando');await ate('Tentando reconectar');
    const painel=()=>page.textContent('#gmMcpClaude [data-mcpc=estado]'),comVersao=v=>fs.writeFileSync(path.join(pasta,'extensao/manifest.json'),JSON.stringify({...manifesto,version:v}));
    comVersao('1.0.0');                          // instalada antes e ainda serve: sem aviso para trocar
    m2=mcp(path.join(pasta,'extensao/server/index.js'),origem);await m2.pronto;
    await page.waitForFunction(()=>GeoMineMcp.state.conectada,null,{timeout:20000});await ate('Conectado:');assert.doesNotMatch(await painel(),/outra versão/);
    await m2.fim();await ate('Tentando reconectar');comVersao('0.9.0');
    m2=mcp(path.join(pasta,'extensao/server/index.js'),origem);await m2.pronto;await ate('Conectado:');assert.match(await painel(),/Há outra versão do MCP/);
    assert.equal((await m2.usa('geomine_estado')).json.conectado,true);

    /* desconectar e trocar de conta encerram */
    await page.click('#gmMcpClaudeComando');await page.click('#gmMcpClaude [data-mcpc=desconectar]');await ate('Desconectado.');
    assert.match((await m2.usa('capturar')).texto,/não está conectado/);
    await page.click('#gmMcpClaude [data-mcpc=conectar]');await ate('Conectado:');
    await page.evaluate(()=>{window.__uid='outra-conta';});await ate('A conta mudou');
    assert.match((await m2.usa('capturar')).texto,/não está conectado/);
    assert.deepEqual(erros,[]);
  }finally{
    await browser.close();servidor.close();
    if(m2)await m2.fim();else if(m&&!m.acabou)await Promise.race([m.fim(),new Promise(ok=>setTimeout(ok,1000))]);
    fs.rmSync(pasta,{recursive:true,force:true});
  }
});

/* O que a revisão do MCP mostrou ser possível em 26/12/2026 e não pode voltar. */
test('MCP para Claude: a permissão do código não se contorna, cancelar para o que começou e só vale o Claude da própria conta',{skip:pular,timeout:300000},async()=>{
  const servidor=http.createServer((req,res)=>{res.setHeader('content-type','text/html; charset=utf-8');fs.createReadStream(DIST).pipe(res);});
  await new Promise(ok=>servidor.listen(0,'127.0.0.1',ok));
  const origem='http://127.0.0.1:'+servidor.address().port,pasta=fs.mkdtempSync(path.join(os.tmpdir(),'geomine-mcp-'));
  const EXTENSAO=path.resolve(__dirname,'../../mcp/extensao'),PROGRAMA=path.join(EXTENSAO,'server/index.js');
  const browser=await playwright.chromium.launch(),programas=[];
  const abrirMcp=async programa=>{const m=mcp(programa,origem);programas.push(m);await m.pronto;await m.pede('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'claude-ai',title:'Claude',version:'1'}});return m;};
  try{
    const page=await(await browser.newContext({viewport:{width:1280,height:820}})).newPage(),erros=[];page.on('pageerror',e=>erros.push(e.message));
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
    await page.addInitScript(()=>{window.GeoMineCloudProvider={kind:'teste',get user(){return {uid:'u-teste'};}};
      window.__trava=0;Object.defineProperty(navigator,'wakeLock',{value:{request:async()=>{window.__trava++;return {addEventListener(){},release:async()=>{}};}}});});
    await page.goto(origem);await page.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted,null,{timeout:120000});
    await page.evaluate(()=>{GeoMineSessionAutosave.cancelRestore?.('teste');});
    const m=await abrirMcp(PROGRAMA);
    await page.click('#gmMcpClaudeComando');await page.click('#gmMcpClaude [data-mcpc=conectar]');await page.waitForFunction(()=>GeoMineMcp.state.conectada,null,{timeout:20000});
    assert.equal(await page.evaluate(()=>window.__trava),0,'só conectar não segura a tela acesa');
    const permitido=()=>page.evaluate(()=>GeoMineClaude.state.comandosPorCodigo||!!window.__rodou);

    /* nome de coluna com HTML, vindo de um arquivo */
    const geo={type:'FeatureCollection',features:[[-45,-20],[-45.01,-20.01]].map((coordinates,i)=>({type:'Feature',properties:{COTA:i+1,'<img src=x onerror="window.__rodou=1">':1},geometry:{type:'Point',coordinates}}))};
    await page.setInputFiles('#fileIn',[{name:'Furos.geojson',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(geo))}]);
    await page.waitForFunction(()=>S.layers.length>0,null,{timeout:20000});await page.waitForTimeout(800);
    assert.equal(await page.evaluate(()=>Array.from(document.querySelectorAll('#stLabel option')).some(o=>o.value.startsWith('<img'))),true,'a coluna aparece com o nome dela');
    assert.equal(await permitido(),false);

    /* calculadora de campo: o assistente escreve contas, não programas */
    await page.evaluate(()=>{openAttr();document.getElementById('btnAddField').click();});await page.waitForSelector('#fcExpr');
    const alvo=async id=>new RegExp('(u\\d+) .*#'+id+'\\b').exec((await m.usa('listar_interface',{filtro:id})).texto)[1];
    const expr=await alvo('fcExpr'),testar=await alvo('fcTestar'),previa=()=>page.textContent('#fcPrev');
    for(const valor of ["(window.__rodou=1,1)","abs.constructor('window.__rodou=1')()","''.constructor.constructor('window.__rodou=1')()","1/*'*/+(window.__rodou=1)+/*'*/1","/'/+(window.__rodou=1)+/'/",
      "1<!--'\n+(window.__rodou=1)//'","'a'['constructor']","`${window.__rodou=1}`","\\u0077indow","Math.abs=1","Math.abs>>=1","Math.abs++","()=>1","V","this","new Date"]){
      const r=await m.usa('preencher',{alvo:expr,valor});assert.equal(r.erro,true,valor);assert.match(r.texto,/só escreve contas/);
    }
    // Mesmo que o texto já esteja no campo, o toque do assistente não o executa; o da pessoa, sim.
    await page.fill('#fcExpr','(window.__rodou=1,7)');await m.usa('acionar',{alvo:testar});assert.match(await previa(),/Expressão recusada/);assert.equal(await permitido(),false);
    await page.click('#fcTestar');assert.match(await previa(),/^1: 7/);await page.evaluate(()=>{delete window.__rodou;});
    for(const [valor,certo] of [['"COTA"*2 - 1','1: 1\n2: 3'],["se(\"COTA\">=2, 'alto', 'baixo')",'1: baixo\n2: alto'],["juntar('F-', \"COTA\", '/', $ID)",'1: F-1/1\n2: F-2/2'],['arredondar(Math.sqrt("COTA")*10/3, 1)','1: 3.3\n2: 4.7'],
      ['"COTA"==1 ? \'a\' : \'b\'','1: a\n2: b'],["(\"COTA\"/4).toFixed(2)",'1: 0.25\n2: 0.50'],['("COTA" + -1) / 2 != 0 && "COTA"<3','1: não\n2: sim']]){
      assert.equal((await m.usa('preencher',{alvo:await alvo('fcTipo'),valor:'C'})).erro,false);
      const r=await m.usa('preencher',{alvo:expr,valor});assert.equal(r.erro,false,valor+' '+r.texto);
      await m.usa('acionar',{alvo:testar});assert.ok((await previa()).startsWith(certo),valor+' → '+await previa());
    }
    assert.deepEqual(await page.evaluate(()=>Object.values(FC_FUNCOES).filter(f=>!fcSoConta(f+'1)'))),[],'as funções da lista são aceitas');
    await page.click('#fcX');

    /* funções nativas: o Claude vê os parâmetros antes de usar */
    let r=await m.usa('listar_comandos',{filtro:'gerar_perfil'});assert.match(r.texto,/eixo \(obrigatório\)/);assert.match(r.texto,/bilinear \| vizinho/);
    r=await m.usa('funcao_nativa',{nome:'topografia.gerar_perfil',parametros:{}});assert.match(r.texto,/Informe o parâmetro eixo\..*listar_comandos/);

    /* cancelar no Claude para o lote e o código que já começaram */
    const chamar=(id,name,args)=>m.p.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method:'tools/call',params:{name,arguments:args}})+'\n');
    const cancelar=id=>m.p.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/cancelled',params:{requestId:id}})+'\n');
    chamar('c1','lote',{passos:[{acao:'esperar',ms:2500,fixo:true},{acao:'comando',alvo:'funcao:camadas.definir_visibilidade',parametros:{camada:await page.evaluate(()=>'L:'+S.layers[0].id),visivel:false}}]});
    await page.waitForFunction(()=>GeoMineClaude.state.operando,null,{timeout:5000});await page.waitForTimeout(400);cancelar('c1');await page.waitForTimeout(2800);
    assert.equal(await page.evaluate(()=>S.layers[0].visible!==false),true,'o passo seguinte ao cancelamento não roda');

    /* "Agora não": o Claude fica sabendo na hora */
    const quando=Date.now(),recusado=m.usa('executar_codigo',{descricao:'Conta as camadas',codigo:'return 1'});
    await page.waitForSelector('#gmClaudePermissao');await page.click('#gmClaudePermissao [data-claude=nao]');
    r=await recusado;assert.equal(r.erro,true);assert.match(r.texto,/não permitiu comandos por código/);assert.ok(Date.now()-quando<10000);
    await page.evaluate(()=>localStorage.setItem('geomine.claude.comandos-por-codigo.v1','1'));
    chamar('c2','executar_codigo',{descricao:'Laço longo',codigo:'window.__voltas=0;for(let i=0;i<60;i++){window.__voltas=i;await gm.pausa(200);}'});
    await page.waitForFunction(()=>window.__voltas>1,null,{timeout:10000});cancelar('c2');await page.waitForTimeout(600);
    const parou=await page.evaluate(()=>window.__voltas);await page.waitForTimeout(700);assert.equal(await page.evaluate(()=>window.__voltas),parou,'o laço para');
    assert.equal((await m.usa('geomine_estado')).json.conectado,true);

    /* um pedido vale para o projeto em que chegou: trocar de projeto para o resto, sem mexer no novo */
    chamar('c3','lote',{passos:[{acao:'esperar',ms:2500,fixo:true},{acao:'comando',alvo:'funcao:camadas.definir_visibilidade',parametros:{camada:await page.evaluate(()=>'L:'+S.layers[0].id),visivel:false}}]});
    const naFila=m.usa('executar_codigo',{descricao:'Muda o nome',codigo:"S.layers[0].name='FEITO PARA OUTRO';return S.projectId"});
    await page.waitForFunction(()=>GeoMineClaude.state.fila>0,null,{timeout:5000});await page.evaluate(()=>{S.projectId='gm_projeto_novo';});
    r=await naFila;assert.equal(r.erro,true);assert.match(r.texto,/O projeto aberto mudou/);
    assert.deepEqual(await page.evaluate(()=>[S.layers[0].visible!==false,S.layers[0].name]),[true,'Furos']);
    assert.equal((await m.usa('geomine_estado')).json.projeto,'gm_projeto_novo','a ligação segue o projeto novo');

    /* código ainda rodando quando a pessoa desconecta: a pergunta volta a ser dela e outro código espera */
    const perguntas=[];page.on('dialog',d=>{perguntas.push(d.message());void d.dismiss();});await page.evaluate(()=>{window.__confirm=window.confirm;});
    chamar('c4','executar_codigo',{descricao:'Demora sem conferir',codigo:'await new Promise(ok=>setTimeout(ok,5000));window.__fim=1;',dialogos:[true]});
    await page.waitForFunction(()=>window.confirm!==window.__confirm,null,{timeout:5000});
    await page.click('#gmMcpClaudeComando');await page.click('#gmMcpClaude [data-mcpc=desconectar]');await page.click('#gmMcpClaude [data-mcpc=conectar]');await page.waitForFunction(()=>GeoMineMcp.state.conectada,null,{timeout:4000});
    assert.equal(await page.evaluate(()=>confirm('Descartar?')),false);assert.deepEqual(perguntas,['Descartar?']);
    r=await m.usa('executar_codigo',{descricao:'Outro',codigo:'return 1',dialogos:[true]});assert.match(r.texto,/código anterior rodando/);
    await page.waitForFunction(()=>window.__fim===1,null,{timeout:8000});await page.waitForTimeout(100);
    assert.equal(await page.evaluate(()=>window.confirm===window.__confirm),true,'a janela do navegador volta a ser a original');
    r=await m.usa('executar_codigo',{descricao:'Outro',codigo:"return confirm('ok?')",dialogos:[true]});assert.equal(r.json.resultado,true,r.texto);
    assert.ok(await page.evaluate(()=>window.__trava)>0,'com pedidos, a tela fica acesa');

    /* o Claude de outra conta deste computador não se liga sozinho; com os dois abertos, a pessoa escolhe */
    fs.cpSync(EXTENSAO,path.join(pasta,'outra'),{recursive:true});
    const outro=path.join(pasta,'outra/server/index.js'),texto=fs.readFileSync(outro,'utf8'),trocado=texto.replace('return os.userInfo().username;',"return 'outra-conta';");
    assert.notEqual(trocado,texto);fs.writeFileSync(outro,trocado);
    const b=await abrirMcp(outro),igual=await abrirMcp(PROGRAMA);
    const ligou=async(q,prazo)=>{for(const fim=Date.now()+prazo;Date.now()<fim;await new Promise(ok=>setTimeout(ok,300)))if((await q.usa('geomine_estado')).json?.conectado)return true;return false;};
    assert.equal(await ligou(igual,14000),true,'outra cópia da mesma conta se liga sozinha');assert.equal(await ligou(b,1500),false,'a da outra conta, não');
    await page.click('#gmMcpClaudeComando');await page.click('#gmMcpClaude [data-mcpc=desconectar]');await page.click('#gmMcpClaude [data-mcpc=conectar]');
    await page.waitForSelector('#gmMcpClaude [data-mcpc=contas] button');
    assert.equal((await b.usa('geomine_estado')).json,null,'antes da escolha ninguém recebe o projeto');assert.equal((await m.usa('geomine_estado')).json,null);
    await page.click('#gmMcpClaude [data-mcpc=contas] button:text-is("outra-conta")');await page.waitForFunction(()=>GeoMineMcp.state.conectada,null,{timeout:10000});
    assert.equal((await b.usa('geomine_estado')).json.conectado,true);assert.equal((await m.usa('geomine_estado')).json,null);
    await page.click('#gmMcpClaudeComando');await page.click('#gmMcpClaude [data-mcpc=desconectar]');await page.click('#gmMcpClaude [data-mcpc=conectar]');
    await page.waitForSelector('#gmMcpClaude [data-mcpc=contas] button');await page.click('#gmMcpClaude [data-mcpc=desconectar]');
    assert.equal(await page.textContent('#gmMcpClaude [data-mcpc=estado]'),'Desconectado.');assert.equal(await page.evaluate(()=>document.querySelector('#gmMcpClaude [data-mcpc=contas]').hidden),true);
    assert.deepEqual(erros,[]);
  }finally{
    await browser.close();servidor.close();await Promise.all(programas.map(q=>Promise.race([q.fim(),new Promise(ok=>setTimeout(ok,1000))])));
    fs.rmSync(pasta,{recursive:true,force:true});
  }
});
