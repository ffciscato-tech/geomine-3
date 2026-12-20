/* "Compartilhar com Claude" sem navegador: (1) as peças estão ligadas — faixa,
   manifesto, portão de login, regras do Firestore e operador da interface;
   (2) tools/operar_geomine.py conversa com o banco como o GeoMine espera, aqui
   contra um servidor local que imita o REST do Firestore (o lado do aparelho é
   simulado respondendo aos pedidos). Sem python3 a parte (2) é pulada. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),os=require('node:os');
const {execFile,spawnSync}=require('node:child_process');
const RAIZ=path.resolve(__dirname,'../../..'),le=arquivo=>fs.readFileSync(path.join(RAIZ,arquivo),'utf8');
const FERRAMENTA=path.join(RAIZ,'tools/operar_geomine.py');
const semPython=spawnSync('python3',['-I','-c','import sys;sys.exit(0 if sys.version_info>=(3,9) else 1)']).status!==0?'python3 (3.9 ou mais novo) não está disponível':false;

test('o ícone entra na aba INÍCIO logo depois do "Compartilhar com ChatGPT"',()=>{
  const faixa=le('src/core/parts/10-ribbon-ui-preferences.js');
  assert.match(faixa,/G\('Integração',\[\['compartilhar-chatgpt','Compartilhar com ChatGPT'\],\['compartilhar-claude','Compartilhar com Claude'\]\]\)/);
  assert.match(faixa,/comando\('inicio','compartilhar-claude',\(\)=>window\.GeoMineClaude\.abrir\(\)\)/);
  assert.match(faixa,/RIB_SVG\['compartilhar-claude'\]=/);
  const manifesto=JSON.parse(le('src/module-order.json')),modelo=le('src/index.template.html');
  const partes=(manifesto.modules||manifesto.assets||manifesto).filter?.(m=>/claude-share/.test(m.path||''))||[];
  assert.deepEqual(partes.map(m=>[m.kind,m.path]).sort(),[['script','modules/integration/claude-share.js'],['style','styles/modules/claude-share.css']]);
  for(const m of partes)assert.ok(modelo.includes('<!-- CCMGIS_MODULE:'+m.slot+' -->'),'marca de '+m.slot+' no modelo da página');
  // O módulo vem depois do operador da interface, que ele reutiliza.
  assert.ok(modelo.indexOf('window.GeoMineOperador=')<modelo.indexOf('<!-- CCMGIS_MODULE:'+partes.find(m=>m.kind==='script').slot+' -->'));
});

test('o operador da interface não aciona nem mostra os próprios comandos de compartilhamento',()=>{
  const modelo=le('src/index.template.html');
  const protegido=/const protegido='([^']+)'/.exec(modelo)[1];
  for(const seletor of ['[data-gm-mcp-local]','[data-command-id="inicio:compartilhar-com-chatgpt"]','[data-command-id="inicio:compartilhar-com-claude"]','#gmPortao','input[type=password]','input[type=file]'])
    assert.ok(protegido.split(',').includes(seletor),seletor+' protegido');
  assert.match(modelo,/compartilhar-com-\(chatgpt\|claude\)/,'o comando de compartilhar é recusado pelo id');
  const modulo=le('src/modules/integration/claude-share.js');
  assert.match(modulo,/box\.dataset\.gmMcpLocal='1'/,'o painel do Claude fica fora do alcance de qualquer assistente');
  // A permissão dos comandos por código é da pessoa: a chave está no painel e a pergunta também é protegida.
  assert.match(modulo,/d\.id='gmClaudePermissao';d\.dataset\.gmMcpLocal='1'/,'a pergunta dos comandos por código não pode ser respondida por um assistente');
  assert.match(modulo,/data-claude="porcodigo"/);
  // Só dois caminhos ligam a permissão, e os dois são toques da pessoa: a chave do painel e o botão Permitir.
  assert.deepEqual(modulo.match(/permitirCodigo\([^)]*\)/g),['permitirCodigo(e.target.checked)','permitirCodigo(sim)','permitirCodigo(true)']);
  assert.match(modulo,/d\.querySelector\('\[data-claude=sim\]'\)\.onclick=\(\)=>\{\s*permitirCodigo\(true\);/);
  assert.match(modulo,/ignoreElements:el=>el\.matches\?\.\(op\.protegido\)/,'a captura omite o que é protegido');
});

test('portão de login: a sessão é do aparelho; os pedidos nunca são gravados pelo navegador',()=>{
  const portao=le('web/gate.template.html');
  assert.match(portao,/capabilities:\{[^}]*claudeControl:true/);
  for(const metodo of ['claudeSessionStart','claudeSessionWatch','claudeSessionBeat','claudeSessionAnswer','claudeSessionDrop','claudeSessionEnd'])
    assert.match(portao,new RegExp('\\b'+metodo+'\\('),metodo);
  const inicio=portao.slice(portao.indexOf('async claudeSessionStart'),portao.indexOf('claudeSessionWatch('));
  assert.doesNotMatch(inicio,/email/i,'a sessão não guarda e-mail');
  assert.match(inicio,/uid:u\.uid, perfil:'geomine-claude\/1'/);
  // Em 'pedidos' o navegador só escuta e apaga; em 'respostas' só grava.
  const usos=[...portao.matchAll(/(\w+)\((?:collection|doc)\(db, 'claudeSessions', id, '(pedidos|respostas)'/g)].map(m=>m[1]+':'+m[2]).sort();
  assert.deepEqual(usos,['delete:pedidos','deleteDoc:pedidos','onSnapshot:pedidos','set:respostas'],JSON.stringify(usos));
});

test('regras do Firestore: só a conta de serviço grava pedidos e lê respostas',()=>{
  const regras=le('firestore.rules');
  const bloco=regras.slice(regras.indexOf('match /claudeSessions/{sessionId}'));
  assert.ok(bloco.length>200,'bloco claudeSessions');
  const trecho=nome=>{const i=bloco.indexOf('match /'+nome+'/{pedidoId}');return bloco.slice(i,bloco.indexOf('}',bloco.indexOf('{',i+20))+1);};
  assert.match(trecho('pedidos'),/allow create, update: if false;/);
  assert.match(trecho('pedidos'),/allow read, delete: if ownsClaudeSession\(sessionId\);/);
  assert.match(trecho('respostas'),/allow read, update, delete: if false;/);
  assert.match(trecho('respostas'),/exists\(\/databases\/\$\(database\)\/documents\/claudeSessions\/\$\(sessionId\)\/pedidos\/\$\(pedidoId\)\)/);
  assert.match(bloco,/allow list: if false;/,'ninguém lista as sessões pelo navegador');
  assert.match(regras,/function ownsClaudeSession\(sessionId\)[\s\S]{0,200}isCcmUser\(\)[\s\S]{0,200}\.data\.uid == request\.auth\.uid/);
});

/* ---------- tools/operar_geomine.py contra um Firestore de mentira ---------- */
const BASE='/v1/projects/demo-geomine/databases/(default)/documents';
function banco(){
  const b={sessoes:new Map(),pedidos:[],respostas:new Map(),apagados:[],aoPedido:null,cabecalhos:[]};
  const carimbo=segundosAtras=>new Date(Date.now()-segundosAtras*1000).toISOString();
  b.sessao=(id,codigo,segundosAtras,extra={})=>b.sessoes.set(id,{fields:{uid:{stringValue:'uid-'+id},perfil:{stringValue:'geomine-claude/1'},
    codigo:{stringValue:codigo},projeto:{stringValue:'gm_teste'},nome:{stringValue:extra.nome||'Projeto de teste'},aparelho:{stringValue:extra.aparelho||'iPad · Safari · 1194×834'},
    operando:{booleanValue:false},criadaEm:{timestampValue:carimbo(segundosAtras+60)},vistaEm:{timestampValue:carimbo(segundosAtras)}}});
  b.responder=(pid,ok,resultado)=>b.respostas.set(pid,{fields:{ok:{booleanValue:ok},resultado:{stringValue:JSON.stringify(resultado)},ms:{integerValue:'12'},em:{timestampValue:carimbo(0)}}});
  b.servidor=http.createServer((req,res)=>{
    let corpo='';req.on('data',d=>corpo+=d);req.on('end',()=>{
      const u=new URL(req.url,'http://x'),caminho=decodeURIComponent(u.pathname);
      b.cabecalhos.push(req.headers.authorization||'');
      const manda=(status,dados)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify(dados));};
      if(!caminho.startsWith(BASE))return manda(404,{error:{code:404}});
      const resto=caminho.slice(BASE.length),nome=p=>'projects/demo-geomine/databases/(default)/documents'+p;
      let m;
      if(req.method==='POST'&&resto===':commit'){
        const escrita=JSON.parse(corpo).writes[0];
        m=/\/claudeSessions\/([^/]+)\/pedidos\/([^/]+)$/.exec(escrita.update.name);
        const pedido={sid:m[1],pid:m[2],escrita,entrada:JSON.parse(escrita.update.fields.entrada.stringValue)};
        b.pedidos.push(pedido);if(b.aoPedido)b.aoPedido(pedido);
        return manda(200,{writeResults:[{}],commitTime:carimbo(0)});
      }
      if(req.method==='GET'&&resto==='/claudeSessions')
        return manda(200,{documents:[...b.sessoes].map(([id,d])=>({name:nome('/claudeSessions/'+id),...d}))});
      if((m=/^\/claudeSessions\/([^/]+)\/(pedidos|respostas)\/([^/]+)$/.exec(resto))){
        if(req.method==='DELETE'){b.apagados.push(m[2]+'/'+m[3]);if(m[2]==='respostas')b.respostas.delete(m[3]);return manda(200,{});}
        if(req.method==='GET'&&m[2]==='respostas'){const d=b.respostas.get(m[3]);return d?manda(200,{name:nome(resto),...d}):manda(404,{error:{code:404,status:'NOT_FOUND'}});}
      }
      manda(400,{error:{code:400,message:'rota não prevista: '+req.method+' '+resto}});
    });
  });
  return b;
}
function roda(url,...args){
  return new Promise(pronto=>execFile('python3',['-I','-X','utf8',FERRAMENTA,'--emulador',url,...args],{timeout:60000,maxBuffer:20e6},
    (erro,saida,avisos)=>pronto({codigo:erro?erro.code:0,saida,avisos})));
}

test('ferramenta: lista as sessões, grava o pedido como o GeoMine espera e devolve a resposta',{skip:semPython,timeout:120000},async()=>{
  const b=banco();await new Promise(ok=>b.servidor.listen(0,'127.0.0.1',ok));
  const url='http://127.0.0.1:'+b.servidor.address().port;
  try{
    let r=await roda(url,'sessoes');
    assert.equal(r.codigo,0,r.avisos);assert.match(r.saida,/Nenhuma sessão compartilhada/);
    r=await roda(url,'estado');
    assert.equal(r.codigo,1);assert.match(r.avisos,/Nenhuma sessão ativa\. No GeoMine, a pessoa precisa tocar em INÍCIO › Compartilhar com Claude/);

    b.sessao('11111111-1111-4111-8111-111111111111','ABC234',8);
    b.sessao('22222222-2222-4222-8222-222222222222','XYZ789',4000,{nome:'Projeto antigo'});
    r=await roda(url,'sessoes');
    assert.match(r.saida,/ABC234\s+ativa\s+visto há\s+\d+ s\s+iPad · Safari · 1194×834\s+Projeto de teste/);
    assert.match(r.saida,/XYZ789\s+sem sinal\s+visto há\s+67 min/);

    // pedido simples: uma sessão ativa dispensa o código
    b.aoPedido=p=>b.responder(p.pid,true,{projeto:'gm_teste',vista:'map',visivel:true});
    r=await roda(url,'estado');
    assert.equal(r.codigo,0,r.avisos);assert.deepEqual(JSON.parse(r.saida),{projeto:'gm_teste',vista:'map',visivel:true});
    const p1=b.pedidos.at(-1);
    assert.equal(p1.sid,'11111111-1111-4111-8111-111111111111');
    assert.match(p1.pid,/^p\d{13}[0-9a-f]{6}$/);
    assert.deepEqual(p1.entrada,{acao:'estado'});
    assert.deepEqual(Object.keys(p1.escrita.update.fields).sort(),['entrada','n','validadeMs']);
    assert.equal(p1.escrita.update.fields.validadeMs.integerValue,'45000');
    assert.deepEqual(p1.escrita.currentDocument,{exists:false});
    assert.deepEqual(p1.escrita.updateTransforms,[{fieldPath:'criadoEm',setToServerValue:'REQUEST_TIME'}],'a idade do pedido é carimbada pelo servidor');
    assert.ok(b.apagados.includes('respostas/'+p1.pid),'a resposta lida sai do banco');
    assert.ok(b.cabecalhos.every(c=>c==='Bearer owner'),'no emulador não vai credencial nenhuma');

    // montagem das ações a partir da linha de comando
    const entradas=[];b.aoPedido=p=>{entradas.push(p.entrada);b.responder(p.pid,true,{});};
    for(const args of [['comando','inicio:zoom-total'],['acionar','u12'],['preencher','u7','0,25'],['tecla','ctrl+z','--alvo','u3'],['gesto','100','200,5'],
      ['mapa','409860','7436045','--tipo','duplo'],['gesto','10','20','--tipo','arrastar','--ate','30','40'],['rolar','50','60','-120'],['registro','--linhas','5'],
      ['ler','--id','hCnProduct'],['ler','--ponto','5','6','--max','900'],['esperar','--ms','1500','--livre'],['interface','--filtro','salvar','--inicio','80'],
      ['capturar','--regiao','0','760','1194','74'],['lote','[{"acao":"estado"},{"acao":"capturar"}]','--continuar'],['pedir','{"acao":"resumo"}']]){
      r=await roda(url,'--cru',...args);assert.equal(r.codigo,0,args.join(' ')+' → '+r.avisos);
    }
    assert.deepEqual(entradas,[{acao:'comando',alvo:'inicio:zoom-total'},{acao:'acionar',alvo:'u12'},{acao:'preencher',alvo:'u7',valor:'0,25'},{acao:'tecla',valor:'ctrl+z',alvo:'u3'},
      {acao:'gesto',x:100,y:200.5},{acao:'mapa',x:409860,y:7436045,gesto:'duplo'},{acao:'gesto',x:10,y:20,gesto:'arrastar',ateX:30,ateY:40},{acao:'rolar',x:50,y:60,valor:'-120'},
      {acao:'registro',linhas:5},{acao:'ler',id:'hCnProduct'},{acao:'ler',x:5,y:6,max:900},{acao:'esperar',ms:1500,livre:true},{acao:'interface',filtro:'salvar',inicio:80},
      {acao:'capturar',regiao:{x:0,y:760,largura:1194,altura:74}},{passos:[{acao:'estado'},{acao:'capturar'}],continuar:true},{acao:'resumo'}]);

    // captura: a imagem vai para arquivo e não polui a saída
    const pasta=fs.mkdtempSync(path.join(os.tmpdir(),'geomine-claude-')),jpg=path.join(pasta,'tela.jpg'),bytes=Buffer.from([0xff,0xd8,0xff,0xe0,1,2,3,4,5]);
    b.aoPedido=p=>b.responder(p.pid,true,{mimeType:'image/jpeg',imagem:bytes.toString('base64'),larguraImagem:1568,alturaImagem:1095,escala:1.313,regiao:{x:0,y:0,largura:1194,altura:834}});
    r=await roda(url,'capturar','--saida',jpg);
    assert.equal(r.codigo,0,r.avisos);
    const visto=JSON.parse(r.saida);
    assert.deepEqual(fs.readFileSync(jpg),bytes);
    assert.equal(visto.arquivo,jpg);assert.equal(visto.bytes,bytes.length);assert.equal('imagem' in visto,false);assert.equal(visto.escala,1.313);

    // interface resumida em linhas
    b.aoPedido=p=>b.responder(p.pid,true,{projeto:'gm_teste',vista:'map',aba:'inicio',crs:'EPSG:31983',largura:1194,altura:834,zoom2D:13,total:2,inicio:0,proximoInicio:null,
      itens:[{alvo:'u1',tipo:'button',rotulo:'Salvar',centro:[240,120],habilitado:true},{alvo:'u2',tipo:'select',rotulo:'Produto',centro:[900,300],idNativo:'hCnProduct',valor:'c',habilitado:false,opcoes:[{valor:'cn',rotulo:'CN'},{valor:'c',rotulo:'C'}]}]});
    r=await roda(url,'interface');
    assert.match(r.saida,/controles 1–2 de 2/);assert.match(r.saida,/u1\s+button\s+Salvar\s+@\[240, 120\]/);
    assert.match(r.saida,/u2\s+select\s+Produto\s+@\[900, 300\]\s+#hCnProduct\s+= 'c'\s+\(desabilitado\)/);assert.match(r.saida,/opções: cn=CN \| c=C/);

    // recusa do GeoMine: código de saída 2 e o motivo
    b.aoPedido=p=>b.responder(p.pid,false,{erro:'Comando indisponível nesta sessão.'});
    r=await roda(url,'comando','inicio:compartilhar-com-claude');
    assert.equal(r.codigo,2);assert.match(r.saida,/RECUSADO pelo GeoMine: Comando indisponível nesta sessão\./);

    // GeoMine em segundo plano: sem resposta, o pedido sai da fila e a ferramenta explica
    b.aoPedido=null;
    r=await roda(url,'--espera','5','comando','inicio:zoom-out');
    assert.equal(r.codigo,1);assert.match(r.avisos,/O GeoMine não respondeu em 5 s \(último sinal há \d+ s\)\. Ele precisa estar visível no aparelho/);
    assert.ok(b.apagados.includes('pedidos/'+b.pedidos.at(-1).pid),'o pedido sem resposta é retirado');

    // duas sessões ativas: é preciso dizer qual (o código que aparece no painel do GeoMine)
    b.sessao('33333333-3333-4333-8333-333333333333','QRS567',3,{aparelho:'Android · Chrome · 1280×800'});
    b.aoPedido=p=>b.responder(p.pid,true,{ok:1});
    r=await roda(url,'estado');
    assert.equal(r.codigo,1);assert.match(r.avisos,/Há mais de uma sessão ativa; escolha com --sessao CODIGO/);assert.match(r.avisos,/QRS567/);assert.match(r.avisos,/ABC234/);
    r=await roda(url,'--sessao','qrs567','estado');
    assert.equal(r.codigo,0,r.avisos);assert.equal(b.pedidos.at(-1).sid,'33333333-3333-4333-8333-333333333333');
    r=await roda(url,'--sessao','ZZZZZZ','estado');
    assert.equal(r.codigo,1);assert.match(r.avisos,/Não há sessão com o código ZZZZZZ/);
  }finally{
    await new Promise(ok=>b.servidor.close(ok));
  }
});

test('ferramenta: comandos por código (executar) e funções nativas (funcao)',{skip:semPython,timeout:180000},async()=>{
  const b=banco();await new Promise(ok=>b.servidor.listen(0,'127.0.0.1',ok));
  const url='http://127.0.0.1:'+b.servidor.address().port;
  const pasta=fs.mkdtempSync(path.join(os.tmpdir(),'geomine-claude-codigo-'));
  const grava=(nome,conteudo)=>{const arquivo=path.join(pasta,nome);fs.writeFileSync(arquivo,conteudo);return arquivo;};
  // Como roda(), com o script chegando pela entrada padrão.
  const rodaCom=(entrada,...args)=>new Promise(pronto=>{
    const filho=execFile('python3',['-I','-X','utf8',FERRAMENTA,'--emulador',url,...args],{timeout:60000,maxBuffer:20e6},
      (erro,saida,avisos)=>pronto({codigo:erro?erro.code:0,saida,avisos}));
    filho.stdin.end(entrada);
  });
  try{
    b.sessao('11111111-1111-4111-8111-111111111111','ABC234',5);
    const ultimo=()=>b.pedidos.at(-1),validade=()=>ultimo().escrita.update.fields.validadeMs.integerValue;

    /* ---- o pedido: código, descrição, dados, respostas às janelas e tempo ---- */
    b.aoPedido=p=>b.responder(p.pid,true,{resultado:{camadas:3},ms:41});
    const conta=grava('conta_camadas.js','\n// Conta as camadas do projeto\nreturn {camadas:S.layers.length};\n');
    let r=await roda(url,'executar',conta);
    assert.equal(r.codigo,0,r.avisos);assert.deepEqual(JSON.parse(r.saida),{resultado:{camadas:3},ms:41});
    assert.deepEqual(ultimo().entrada,{acao:'executar',codigo:fs.readFileSync(conta,'utf8'),descricao:'Conta as camadas do projeto',limiteMs:60000});
    assert.equal(validade(),'75000','o pedido vale pelo tempo do comando e mais uma folga');

    // comentário em bloco como descrição; sem comentário, vale o nome do arquivo
    r=await roda(url,'executar',grava('bloco.js','/* Lista os sólidos */\nreturn 1'));
    assert.equal(ultimo().entrada.descricao,'Lista os sólidos');
    r=await roda(url,'executar',grava('sem_comentario.js','return 1 // fim'));
    assert.equal(ultimo().entrada.descricao,'sem_comentario');

    const dados=grava('dados.json','{"nomes":["Caixa 1","Caixa 2"]}');
    r=await roda(url,'--espera','20','executar',conta,'--descricao','  Renomeia as caixas  ','--dados','@'+dados,'--dialogos','[true,"Novo nome",false]','--limite','300');
    assert.equal(r.codigo,0,r.avisos);
    assert.deepEqual(ultimo().entrada,{acao:'executar',codigo:fs.readFileSync(conta,'utf8'),descricao:'Renomeia as caixas',limiteMs:300000,
      dados:{nomes:['Caixa 1','Caixa 2']},dialogos:[true,'Novo nome',false]});
    assert.equal(validade(),'315000');
    r=await roda(url,'executar',conta,'--dados','{"cota":812.5}','--limite','2.5');
    assert.deepEqual(ultimo().entrada.dados,{cota:812.5});assert.equal(ultimo().entrada.limiteMs,2500);
    assert.equal(validade(),'45000','um comando curto não encurta a espera normal');

    // pela entrada padrão
    r=await rodaCom('return gm.estado()','executar','-');
    assert.equal(r.codigo,0,r.avisos);assert.deepEqual(ultimo().entrada,{acao:'executar',codigo:'return gm.estado()',descricao:'comando',limiteMs:60000});

    // enganos na linha de comando não chegam ao GeoMine
    const feitos=b.pedidos.length;
    for(const [args,motivo] of [[[grava('vazio.js','  \n')],/O script está vazio/],[[conta,'--limite','0'],/--limite vai de 1 a 600 segundos/],[[conta,'--limite','601'],/--limite vai de 1 a 600 segundos/],
      [[conta,'--dialogos','{"a":1}'],/--dialogos é uma lista JSON/],[[conta,'--dados','{cota'],/Não consegui ler --dados como JSON/],[[conta,'--dados','@'+path.join(pasta,'falta.json')],/Não consegui ler --dados como JSON/]]){
      r=await roda(url,'executar',...args);
      assert.equal(r.codigo,1,args.join(' '));assert.match(r.avisos,motivo);
    }
    assert.equal(b.pedidos.length,feitos);

    /* ---- em lote: a espera soma os comandos por código e as esperas ---- */
    r=await roda(url,'lote','[{"acao":"executar","descricao":"a","codigo":"return 1","limiteMs":120000},{"acao":"esperar","ms":5000},{"acao":"estado"}]');
    assert.equal(validade(),'155000');

    /* ---- a pessoa ainda não permitiu: a ferramenta espera o toque e repete o pedido ---- */
    const pedida={erro:'Comandos por código ainda não foram permitidos neste aparelho. A pergunta está na tela do GeoMine: repita o pedido depois que a pessoa tocar em Permitir.',permissao:'pedida'};
    let estados=0;const vistos=[];
    b.aoPedido=p=>{
      vistos.push(p.entrada.acao);
      if(p.entrada.acao==='estado')return b.responder(p.pid,true,{projeto:'gm_teste',comandosPorCodigo:++estados>=2});
      if(estados<2)return b.responder(p.pid,false,pedida);
      b.responder(p.pid,true,{resultado:'feito',ms:7,registro:[{tipo:'ok',texto:'Camada criada.'}]});
    };
    r=await roda(url,'executar',conta);
    assert.equal(r.codigo,0,r.avisos);
    assert.match(r.avisos,/O GeoMine perguntou à pessoa se permite comandos por código\. Aguardando o toque em Permitir \(até 120 s\)/);
    assert.deepEqual(vistos,['executar','estado','estado','executar']);
    assert.deepEqual(JSON.parse(r.saida),{resultado:'feito',ms:7,registro:[{tipo:'ok',texto:'Camada criada.'}]});

    // sem esperar (--aguarda-permissao 0): devolve a recusa na hora, com o motivo
    vistos.length=0;b.aoPedido=p=>{vistos.push(p.entrada.acao);b.responder(p.pid,false,pedida);};
    r=await roda(url,'executar',conta,'--aguarda-permissao','0');
    assert.equal(r.codigo,2);assert.deepEqual(vistos,['executar']);
    assert.match(r.saida,/RECUSADO pelo GeoMine: Comandos por código ainda não foram permitidos neste aparelho/);assert.match(r.saida,/"permissao": "pedida"/);

    // a pessoa tocou em "Agora não": não adianta esperar
    vistos.length=0;b.aoPedido=p=>{vistos.push(p.entrada.acao);b.responder(p.pid,false,{erro:'A pessoa não permitiu comandos por código nesta sessão.',permissao:'recusada'});};
    r=await roda(url,'executar',conta);
    assert.equal(r.codigo,2);assert.deepEqual(vistos,['executar']);assert.match(r.saida,/RECUSADO pelo GeoMine: A pessoa não permitiu/);assert.match(r.saida,/"permissao": "recusada"/);

    /* ---- o comando falhou: sai o motivo e o que ele juntou até ali ---- */
    b.aoPedido=p=>b.responder(p.pid,false,{erro:'O comando falhou: camada não encontrada',ms:12,dialogos:[{tipo:'confirm',texto:'Apagar a camada?',resposta:false}],
      registro:[{tipo:'avisa',texto:'Nada selecionado.'}],pilha:'Error: camada não encontrada\n    at eval (eval at rodarCodigo)'});
    r=await roda(url,'executar',conta);
    assert.equal(r.codigo,2);assert.match(r.saida,/^RECUSADO pelo GeoMine: O comando falhou: camada não encontrada$/m);
    const detalhes=JSON.parse(r.saida.slice(r.saida.indexOf('\n')+1));
    assert.deepEqual(Object.keys(detalhes).sort(),['dialogos','ms','pilha','registro']);assert.equal(detalhes.dialogos[0].texto,'Apagar a camada?');

    // o GeoMine aberto no aparelho é de antes dos comandos por código: a ferramenta diz o que fazer
    b.aoPedido=p=>b.responder(p.pid,false,{erro:'Ação desconhecida.'});
    r=await roda(url,'executar',conta);
    assert.equal(r.codigo,2);assert.match(r.saida,/RECUSADO pelo GeoMine: Ação desconhecida\./);
    assert.match(r.avisos,/é de antes dos comandos por código: peça para a pessoa recarregar a página e compartilhar de novo/);

    /* ---- funções nativas do conector ---- */
    b.aoPedido=p=>b.responder(p.pid,true,{ok:true});
    r=await roda(url,'funcao','camadas.definir_visibilidade','{"camada":"L:205","visivel":false}');
    assert.equal(r.codigo,0,r.avisos);
    assert.deepEqual(ultimo().entrada,{acao:'comando',alvo:'funcao:camadas.definir_visibilidade',parametros:{camada:'L:205',visivel:false}});
    r=await roda(url,'funcao','camadas.listar_feicoes');
    assert.deepEqual(ultimo().entrada,{acao:'comando',alvo:'funcao:camadas.listar_feicoes',parametros:{}});
    r=await roda(url,'funcao','topografia.gerar_perfil','@'+grava('perfil.json','{"mdt":"R:7","pontos":[[1,2],[3,4]]}'));
    assert.deepEqual(ultimo().entrada.parametros,{mdt:'R:7',pontos:[[1,2],[3,4]]});
    r=await roda(url,'funcao','camadas.listar_feicoes','[1,2]');
    assert.equal(r.codigo,1);assert.match(r.avisos,/Os parâmetros da função são um objeto JSON/);

    b.aoPedido=p=>b.responder(p.pid,true,{total:1,inicio:0,proximoInicio:null,itens:[{id:'inicio:zoom-total',nome:'Zoom total',aba:'INÍCIO',grupo:'Navegar'}],
      funcoesNativas:['camadas.listar_feicoes','camadas.definir_visibilidade','mapa.enquadrar_camada','topografia.gerar_perfil']});
    r=await roda(url,'comandos');
    assert.match(r.saida,/inicio:zoom-total\s+Zoom total\s+INÍCIO › Navegar/);
    assert.match(r.saida,/funções nativas \(use 'funcao NOME PARAMETROS'\): camadas\.listar_feicoes, camadas\.definir_visibilidade, mapa\.enquadrar_camada, topografia\.gerar_perfil/);
  }finally{
    await new Promise(ok=>b.servidor.close(ok));
    fs.rmSync(pasta,{recursive:true,force:true});
  }
});
