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
