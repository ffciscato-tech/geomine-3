/* Navegador (Chromium pelo Playwright) sobre dist/GeoMine.html — monte antes com
   `python3 -I -X utf8 tools/build.py`. "Compartilhar com Claude" (aba INÍCIO, ao
   lado de "Compartilhar com ChatGPT"): o banco do GeoMine é trocado por um
   provedor em memória com os mesmos métodos do portão de login
   (GeoMineCloudProvider.claudeSession*), e os pedidos chegam como chegariam de
   tools/operar_geomine.py. O caminho com o Firestore de verdade (portão, regras
   e ferramenta) é conferido no emulador — ver README, "Compartilhar com Claude".
   Sem Playwright ou sem dist/ o teste é pulado. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const DIST=path.resolve(__dirname,'../../../dist/GeoMine.html');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const pular=!playwright?'Playwright não está instalado':!fs.existsSync(DIST)?'dist/GeoMine.html não foi montado (tools/build.py)':false;

/* Roda dentro da página: o "banco" em memória e o lado do Claude (__claude). */
function bancoFalso(){
  const banco={sessoes:new Map(),ouvintes:new Map(),falhas:{},atrasoDoRelogio:0};
  const ultima=()=>Array.from(banco.sessoes.values()).at(-1);
  const avisa=id=>{const o=banco.ouvintes.get(id),s=banco.sessoes.get(id);if(o&&s&&!s.apagada)o.aoPedido(Array.from(s.pedidos.values()));};
  const erro=(code,msg)=>Object.assign(new Error(msg||code),{code});
  const horaDoServidor=()=>Date.now()-banco.atrasoDoRelogio;      // o relógio do aparelho pode estar adiantado
  window.__claude={banco,horaDoServidor,
    pedir(entrada,extra={}){
      const s=ultima();if(!s)throw Error('sem sessão');
      const agora=horaDoServidor(),id='p'+String(Date.now()).padStart(13,'0')+Math.random().toString(16).slice(2,8);
      s.pedidos.set(id,{id,n:Date.now(),criadoEm:extra.criadoEm??agora,validadeMs:extra.validadeMs??45000,
        entrada:typeof entrada==='string'?entrada:JSON.stringify(entrada)});
      avisa(s.id);return id;
    },
    resposta(id){const r=ultima()?.respostas.get(id);return r?{ok:r.ok,ms:r.ms,resultado:JSON.parse(r.resultado)}:null;},
    sessao(){const s=ultima();return s?{id:s.id,dados:s.dados,batidas:s.batidas,pedidos:s.pedidos.size,respostas:s.respostas.size,apagada:s.apagada}:null;},
    sessoes:()=>banco.sessoes.size,
    derrubar(code){const s=ultima();banco.ouvintes.get(s.id)?.aoErro(erro(code));},
  };
  window.GeoMineCloudProvider={kind:'teste',capabilities:{claudeControl:true},get user(){return {uid:window.__uid||'u-teste'};},
    async claudeSessionStart(id,dados){
      if(banco.falhas.start)throw erro('unavailable','banco fora do ar');
      banco.sessoes.set(id,{id,dados,pedidos:new Map(),respostas:new Map(),batidas:0,apagada:false});
      return {servidorMs:horaDoServidor()};
    },
    claudeSessionWatch(id,aoPedido,aoErro){banco.ouvintes.set(id,{aoPedido,aoErro});setTimeout(()=>avisa(id),0);return ()=>banco.ouvintes.delete(id);},
    async claudeSessionBeat(id){const s=banco.sessoes.get(id);if(!s||s.apagada)throw erro('not-found');s.batidas++;},
    async claudeSessionAnswer(id,pedido,r){
      const s=banco.sessoes.get(id);
      if(banco.falhas.answer)throw erro('unavailable');
      if(!s||!s.pedidos.has(pedido))throw erro('permission-denied');
      s.respostas.set(pedido,{ok:r.ok,resultado:r.resultado,ms:r.ms});s.pedidos.delete(pedido);avisa(id);
    },
    async claudeSessionDrop(id,pedido){banco.sessoes.get(id)?.pedidos.delete(pedido);},
    async claudeSessionEnd(id){const s=banco.sessoes.get(id);if(s)s.apagada=true;banco.ouvintes.delete(id);},
  };
}

test('Compartilhar com Claude: ícone ao lado do ChatGPT, sessão, pedidos, proteções e captura',{skip:pular,timeout:300000},async()=>{
  const servidor=http.createServer((req,res)=>{res.setHeader('content-type','text/html; charset=utf-8');fs.createReadStream(DIST).pipe(res);});
  await new Promise(ok=>servidor.listen(0,'127.0.0.1',ok));
  const url='http://127.0.0.1:'+servidor.address().port+'/';
  const browser=await playwright.chromium.launch();
  try{
    const contexto=await browser.newContext({viewport:{width:1280,height:820}}),page=await contexto.newPage(),erros=[];
    page.on('pageerror',e=>erros.push(e.message));
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());       // mapas de fundo e fontes externas não fazem parte do teste
    await page.goto(url);
    await page.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted,null,{timeout:120000});
    await page.evaluate(()=>{GeoMineSessionAutosave.cancelRestore?.('teste');});
    const estado=()=>page.evaluate(()=>document.querySelector('#gmClaudeCompartilhar [data-claude=estado]')?.textContent||'');
    // Tocar no ícone abre o painel e, sem sessão em curso, compartilha.
    const compartilha=async()=>{await page.click('#gmClaudeComando');await page.waitForFunction(()=>GeoMineClaude.state.ativa,null,{timeout:15000});};
    const pede=async(entrada,extra)=>{
      const id=await page.evaluate(([e,x])=>__claude.pedir(e,x),[entrada,extra||{}]);
      await page.waitForFunction(i=>__claude.resposta(i),id,{timeout:90000});
      return page.evaluate(i=>__claude.resposta(i),id);
    };

    /* ---- o ícone fica na aba INÍCIO, logo depois do ícone do ChatGPT ---- */
    const faixa=await page.evaluate(()=>{
      const a=document.getElementById('gmMcpComando'),z=document.getElementById('gmClaudeComando');
      return {vizinhos:!!a&&a.nextElementSibling===z,grupo:z?.closest('.ribgrp')?.querySelector('.glabel')?.textContent.trim(),
        rotulo:z?.querySelector(':scope > span:last-child')?.textContent,desenho:!!z?.querySelector('svg'),
        mesmaLinha:!!a&&!!z&&Math.abs(a.getBoundingClientRect().top-z.getBoundingClientRect().top)<2,
        cabe:(()=>{const sp=z.querySelector(':scope > span:last-child'),rs=sp.getBoundingClientRect(),rb=z.getBoundingClientRect();return rs.left>=rb.left-1&&rs.right<=rb.right+1;})()};
    });
    assert.deepEqual(faixa,{vizinhos:true,grupo:'Integração',rotulo:'Compartilhar com Claude',desenho:true,mesmaLinha:true,cabe:true});

    /* ---- sem o login do site oficial não há o que compartilhar ---- */
    await page.click('#gmClaudeComando');
    assert.match(await estado(),/precisa do login no site oficial/);
    assert.equal(await page.evaluate(()=>GeoMineClaude.state.ativa),false);

    /* ---- sessão: o que vai para o banco e o que aparece na tela ---- */
    await page.evaluate(bancoFalso);
    await page.click('#gmClaudeCompartilhar [data-claude=tentar]');
    await page.waitForFunction(()=>GeoMineClaude.state.ativa,null,{timeout:15000});
    const s1=await page.evaluate(()=>({...__claude.sessao(),projeto:S.projectId,classe:document.body.classList.contains('gm-claude-ativo'),
      codigo:document.querySelector('#gmClaudeCompartilhar [data-claude=codigo]').textContent,
      aviso:document.querySelector('#gmClaudeCompartilhar [data-claude=aviso]').value,icone:document.getElementById('gmClaudeEstadoIcone').textContent}));
    assert.match(s1.id,/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    assert.match(s1.codigo,/^[A-HJ-NP-Z2-9]{6}$/,'código curto sem I, O, 0 e 1');
    assert.deepEqual(Object.keys(s1.dados).sort(),['aparelho','codigo','nome','projeto'],'a sessão não leva e-mail nem conteúdo do projeto');
    assert.equal(s1.dados.codigo,s1.codigo);assert.equal(s1.dados.projeto,s1.projeto);
    assert.equal(s1.classe,true);assert.match(await estado(),/Compartilhamento ativo/);
    assert.equal(s1.aviso,'GeoMine compartilhado com o Claude: projeto “'+s1.dados.nome+'”, sessão '+s1.codigo+'.');
    assert.match(s1.icone,/ativo/);

    /* ---- pedidos: mesmas ações do operador da interface, mais as leituras do canal ---- */
    // Logo depois de compartilhar o foco está no botão tocado (fora do alcance): a tecla vai para a janela.
    await page.focus('#gmClaudeComando');
    let r=await pede({acao:'tecla',valor:'Escape'});
    assert.equal(r.ok,true,JSON.stringify(r.resultado));
    assert.equal(await page.evaluate(()=>document.getElementById('gmClaudeCompartilhar').hidden),true,'o painel sai da frente no primeiro pedido');
    r=await pede({acao:'estado'});
    assert.equal(r.ok,true);assert.equal(r.resultado.projeto,s1.projeto);assert.equal(r.resultado.largura,1280);assert.equal(r.resultado.visivel,true);
    r=await pede({acao:'interface',filtro:'zoom'});
    assert.equal(r.ok,true);assert.ok(r.resultado.itens.length>=3,'controles de zoom');
    const zoomTotal=r.resultado.itens.find(i=>/zoom total/i.test(i.rotulo));assert.ok(zoomTotal,'Zoom Total na interface');
    r=await pede({acao:'acionar',alvo:zoomTotal.alvo});
    assert.equal(r.ok,true,JSON.stringify(r.resultado));
    r=await pede({acao:'comandos',filtro:'compartilhar'});
    assert.deepEqual(r.resultado.itens.map(c=>c.id),['inicio:compartilhar-com-chatgpt','inicio:compartilhar-com-claude']);
    r=await pede({acao:'comando',alvo:'inicio:zoom-total'});
    assert.equal(r.ok,true,JSON.stringify(r.resultado));
    r=await pede({acao:'registro',linhas:30});
    assert.ok(r.resultado.linhas.some(l=>/Claude: compartilhamento iniciado \(sessão [A-Z2-9]{6}\)/.test(l.texto)),'o início fica na caixa de comandos');
    assert.ok(r.resultado.linhas.some(l=>/Claude: comando inicio:zoom-total/.test(l.texto)),'o que o Claude aciona fica na caixa de comandos');
    r=await pede({acao:'ler'});
    assert.equal(r.ok,true);assert.ok(Array.isArray(r.resultado.destaques));
    r=await pede({acao:'esperar',ms:300,livre:true});
    assert.equal(r.ok,true);assert.equal(r.resultado.carregando,false);
    r=await pede({acao:'resumo'});
    assert.equal(r.resultado.id,s1.projeto);
    r=await pede({passos:[{acao:'comando',alvo:'inicio:zoom-in'},{acao:'esperar',ms:100},{acao:'estado'}]});
    assert.equal(r.ok,true);assert.deepEqual(r.resultado.passos.map(p=>[p.acao,p.ok]),[['comando',true],['esperar',true],['estado',true]]);

    /* ---- proteções ---- */
    for(const alvo of ['inicio:compartilhar-com-claude','inicio:compartilhar-com-chatgpt']){
      r=await pede({acao:'comando',alvo});
      assert.equal(r.ok,false,alvo+' fica fora do alcance');
    }
    r=await pede({acao:'ler',id:'gmClaudeCompartilhar'});
    assert.equal(r.ok,false);assert.match(r.resultado.erro,/inacessível/);
    r=await pede({acao:'interface',filtro:'claude'});
    assert.equal(r.resultado.itens.some(i=>/claude/i.test(i.rotulo)),false,'o botão de compartilhar não é oferecido como controle');
    r=await pede({acao:'apagar-tudo'});
    assert.equal(r.ok,false);assert.match(r.resultado.erro,/Ação desconhecida/);
    r=await pede('isto não é JSON');
    assert.equal(r.ok,false);assert.match(r.resultado.erro,/ilegível/);
    r=await pede({passos:[{acao:'estado'},{acao:'comando',alvo:'nao:existe'},{acao:'estado'}]});
    assert.equal(r.ok,false);assert.equal(r.resultado.passos.length,2,'o lote para no passo recusado');
    r=await pede({passos:Array.from({length:13},()=>({acao:'estado'}))});
    assert.equal(r.ok,false);assert.match(r.resultado.erro,/1 a 12 passos/);

    /* ---- captura: janela inteira, barra inferior, recorte ampliado e desenho WebGL ---- */
    const le=dados=>page.evaluate(async b64=>{
      const img=new Image();img.src='data:image/jpeg;base64,'+b64;await img.decode();
      const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
      const x=c.getContext('2d');x.drawImage(img,0,0);
      const faixa=(y0,y1)=>{const d=x.getImageData(0,y0,c.width,Math.max(1,y1-y0)).data;let min=255,max=0;
        for(let i=0;i<d.length;i+=4){const v=(d[i]+d[i+1]+d[i+2])/3;if(v<min)min=v;if(v>max)max=v;}return max-min;};
      const media=()=>{const d=x.getImageData(0,0,c.width,c.height).data;let r=0,g=0,b=0;for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];b+=d[i+2];}
        const n=d.length/4;return [Math.round(r/n),Math.round(g/n),Math.round(b/n)];};
      return {largura:c.width,altura:c.height,contrasteEmbaixo:faixa(Math.round(c.height*.955),c.height),media:media()};
    },dados);
    r=await pede({acao:'capturar'});
    assert.equal(r.ok,true,JSON.stringify(r.resultado).slice(0,200));
    assert.equal(r.resultado.mimeType,'image/jpeg');
    assert.equal(Buffer.from(r.resultado.imagem.slice(0,8),'base64').subarray(0,3).toString('hex'),'ffd8ff','JPEG');
    assert.deepEqual(r.resultado.regiao,{x:0,y:0,largura:1280,altura:820});
    assert.ok(r.resultado.larguraImagem>1280&&r.resultado.larguraImagem<=1568,'lado maior de até 1568 px: '+r.resultado.larguraImagem);
    assert.ok(Math.abs(r.resultado.larguraImagem/1280-r.resultado.escala)<.01,'a escala liga a imagem às coordenadas da janela');
    assert.ok(r.resultado.imagem.length<=820000,'cabe num documento do banco');
    let img=await le(r.resultado.imagem);
    assert.deepEqual([img.largura,img.altura],[r.resultado.larguraImagem,r.resultado.alturaImagem]);
    assert.ok(img.contrasteEmbaixo>60,'a barra inferior aparece na captura (contraste '+Math.round(img.contrasteEmbaixo)+')');
    r=await pede({acao:'capturar',regiao:{x:0,y:0,largura:320,altura:120}});
    assert.equal(r.ok,true);assert.equal(r.resultado.escala,3,'recorte pequeno é ampliado 3×');
    assert.deepEqual([r.resultado.larguraImagem,r.resultado.alturaImagem],[960,360]);
    r=await pede({acao:'capturar',regiao:{x:1270,y:810,largura:400,altura:400}});
    assert.deepEqual(r.resultado.regiao,{x:1270,y:810,largura:10,altura:10},'o recorte é limitado à janela');
    r=await pede({acao:'capturar',regiao:{x:2000,y:10,largura:50,altura:50}});
    assert.equal(r.ok,false);assert.match(r.resultado.erro,/fora da janela/);
    r=await pede({passos:[{acao:'capturar'},{acao:'capturar'},{acao:'capturar'}]});
    assert.equal(r.ok,false);assert.match(r.resultado.erro,/duas capturas/);
    // Um desenho WebGL sem preserveDrawingBuffer (como a Visão 3D) não pode sair preto.
    await page.evaluate(()=>{
      const c=document.createElement('canvas');c.id='qaWebGL';c.width=c.height=160;
      c.style.cssText='position:fixed;left:400px;top:300px;width:160px;height:160px;z-index:8000';
      document.body.appendChild(c);
      const gl=c.getContext('webgl');
      const quadro=()=>{if(!c.isConnected)return;gl.clearColor(.9,.1,.1,1);gl.clear(gl.COLOR_BUFFER_BIT);requestAnimationFrame(quadro);};
      quadro();
    });
    r=await pede({acao:'capturar',regiao:{x:410,y:310,largura:140,altura:140}});
    assert.equal(r.ok,true);
    img=await le(r.resultado.imagem);
    assert.ok(img.media[0]>180&&img.media[1]<80&&img.media[2]<80,'o WebGL sai com a cor desenhada: '+img.media);
    await page.evaluate(()=>document.getElementById('qaWebGL').remove());
    // Com uma senha visível na tela não há captura.
    await page.evaluate(()=>{const i=document.createElement('input');i.type='password';i.id='qaSenha';i.style.cssText='position:fixed;left:10px;top:400px;z-index:8000';document.body.appendChild(i);});
    r=await pede({acao:'capturar'});
    assert.equal(r.ok,false);assert.match(r.resultado.erro,/Conclua o acesso/);
    await page.evaluate(()=>document.getElementById('qaSenha').remove());

    /* ---- pedido antigo: a idade é medida pela hora do servidor, não pelo relógio do aparelho ---- */
    r=await pede({acao:'comando',alvo:'inicio:zoom-out'},{criadoEm:await page.evaluate(()=>__claude.horaDoServidor()-200000)});
    assert.equal(r.ok,false);assert.match(r.resultado.erro,/Pedido vencido/);
    r=await pede({acao:'estado'},{criadoEm:await page.evaluate(()=>__claude.horaDoServidor()-40000)});
    assert.equal(r.ok,true,'dentro da validade o pedido é atendido');

    /* ---- resposta que não chegou ao banco é reenviada ---- */
    await page.evaluate(()=>{__claude.banco.falhas.answer=true;});
    const preso=await page.evaluate(()=>__claude.pedir({acao:'estado'}));
    await page.waitForFunction(()=>GeoMineClaude.state.pendentes===1,null,{timeout:15000});
    assert.equal(await page.evaluate(i=>__claude.resposta(i),preso),null);
    await page.evaluate(()=>{__claude.banco.falhas.answer=false;document.dispatchEvent(new Event('visibilitychange'));});
    await page.waitForFunction(i=>__claude.resposta(i),preso,{timeout:15000});
    assert.equal(await page.evaluate(()=>GeoMineClaude.state.pendentes),0);

    /* ---- encerrar pelo Claude; compartilhar de novo cria outra sessão ---- */
    r=await pede({acao:'encerrar'});
    assert.deepEqual(r.resultado,{encerrado:true});
    await page.waitForFunction(()=>!GeoMineClaude.state.ativa,null,{timeout:10000});
    assert.equal(await page.evaluate(()=>__claude.sessao().apagada),true,'a sessão sai do banco');
    assert.equal(await page.evaluate(()=>document.body.classList.contains('gm-claude-ativo')),false);
    assert.match(await estado(),/Controle encerrado pelo Claude/);
    assert.match(await page.evaluate(()=>document.getElementById('toast').textContent),/Controle encerrado pelo Claude/,'com o painel recolhido o fim aparece num aviso');
    await compartilha();
    const s2=await page.evaluate(()=>__claude.sessao());
    assert.notEqual(s2.id,s1.id);assert.notEqual(s2.dados.codigo,s1.codigo);

    /* ---- relógio do aparelho 10 minutos adiantado: os pedidos continuam valendo ---- */
    await page.click('#gmClaudeCompartilhar [data-claude=fim]');
    assert.match(await estado(),/Controle encerrado neste aparelho/);
    await page.evaluate(()=>{__claude.banco.atrasoDoRelogio=600000;});
    await compartilha();
    r=await pede({acao:'estado'});
    assert.equal(r.ok,true,'pedido carimbado pelo servidor não vence por causa do relógio do aparelho');
    await page.evaluate(()=>{__claude.banco.atrasoDoRelogio=0;});

    /* ---- trocar de projeto encerra o controle (a sessão vale para o projeto compartilhado) ---- */
    await page.evaluate(()=>{GeoMineSessionAutosave.cancelRestore('projeto aberto');});
    await page.waitForFunction(()=>!GeoMineClaude.state.ativa,null,{timeout:10000});
    assert.match(await estado(),/O projeto ou a conta mudou/);
    assert.equal(await page.evaluate(()=>__claude.sessao().apagada),true);

    /* ---- trocar de conta também; e a sessão apagada no banco é percebida ---- */
    await compartilha();
    await page.evaluate(()=>{window.__uid='outra-conta';});
    await page.waitForFunction(()=>!GeoMineClaude.state.ativa,null,{timeout:10000});
    assert.match(await estado(),/O projeto ou a conta mudou/);
    await compartilha();
    await page.evaluate(()=>__claude.derrubar('permission-denied'));
    await page.waitForFunction(()=>!GeoMineClaude.state.ativa,null,{timeout:10000});
    assert.match(await estado(),/A sessão foi encerrada/);

    /* ---- banco fora do ar ao compartilhar: a pessoa fica sabendo ---- */
    await page.evaluate(()=>{__claude.banco.falhas.start=true;});
    await page.click('#gmClaudeComando');
    await page.waitForFunction(()=>/Não foi possível iniciar/.test(document.querySelector('#gmClaudeCompartilhar [data-claude=estado]').textContent),null,{timeout:10000});
    assert.equal(await page.evaluate(()=>GeoMineClaude.state.ativa),false);

    assert.deepEqual(erros,[],'sem erros de página');
    await contexto.close();
  }finally{
    await browser.close();
    await new Promise(ok=>servidor.close(ok));
  }
});

/* COMANDOS POR CÓDIGO (20/12/2026): a ação "executar" roda na página o corpo de
   uma função e devolve o resultado em um pedido só. Só depois que a pessoa
   permite — e a permissão não pode ser dada pelo próprio controle remoto. */
test('Comandos por código: permissão da pessoa, execução, janelas do navegador, falhas e funções nativas',{skip:pular,timeout:300000},async()=>{
  const servidor=http.createServer((req,res)=>{res.setHeader('content-type','text/html; charset=utf-8');fs.createReadStream(DIST).pipe(res);});
  await new Promise(ok=>servidor.listen(0,'127.0.0.1',ok));
  const url='http://127.0.0.1:'+servidor.address().port+'/';
  const browser=await playwright.chromium.launch();
  try{
    const contexto=await browser.newContext({viewport:{width:1194,height:834},hasTouch:true}),page=await contexto.newPage(),erros=[],nativas=[];
    page.on('pageerror',e=>erros.push(e.message));
    page.on('dialog',d=>{nativas.push(d.type()+': '+d.message());d.dismiss().catch(()=>{});});   // nenhuma janela do navegador pode abrir durante um comando
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
    await page.goto(url);
    await page.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted,null,{timeout:120000});
    await page.evaluate(()=>{GeoMineSessionAutosave.cancelRestore?.('teste');});
    await page.evaluate(bancoFalso);
    const compartilha=async()=>{await page.click('#gmClaudeComando');await page.waitForFunction(()=>GeoMineClaude.state.ativa,null,{timeout:15000});};
    const pede=async(entrada,extra)=>{
      const id=await page.evaluate(([e,x])=>__claude.pedir(e,x),[entrada,extra||{}]);
      await page.waitForFunction(i=>__claude.resposta(i),id,{timeout:90000});
      return page.evaluate(i=>__claude.resposta(i),id);
    };
    const roda=(codigo,extra)=>pede({acao:'executar',descricao:'Teste',codigo,...extra});
    const pergunta=()=>page.evaluate(()=>{const d=document.getElementById('gmClaudePermissao');return d?{texto:d.innerText.replace(/\s+/g,' '),quantas:document.querySelectorAll('#gmClaudePermissao').length}:null;});
    const registro=async()=>(await pede({acao:'registro',linhas:40})).resultado.linhas.map(l=>l.texto);
    await compartilha();

    /* ---- sem a permissão da pessoa nada roda: o GeoMine pergunta a ela ---- */
    let r=await pede({acao:'estado'});
    assert.equal(r.resultado.comandosPorCodigo,false,'desligado até a pessoa permitir');
    r=await pede({acao:'executar',codigo:'window.__rodou=1;return 1'});
    assert.equal(r.ok,false);assert.match(r.resultado.erro,/Informe a descrição/);
    assert.equal(await pergunta(),null,'pedido sem descrição nem chega a perguntar');
    r=await pede({acao:'executar',descricao:'Sólido entre o MDT e a Caixa 01 NE',codigo:'window.__rodou=1;return 1'});
    assert.equal(r.ok,false);assert.equal(r.resultado.permissao,'pedida');assert.match(r.resultado.erro,/ainda não foram permitidos/);
    assert.equal(await page.evaluate(()=>window.__rodou),undefined,'o código não rodou');
    let q=await pergunta();
    assert.match(q.texto,/O Claude pediu para executar um comando do GeoMine por código neste projeto: “Sólido entre o MDT e a Caixa 01 NE”/);
    assert.match(q.texto,/Agora não/);assert.match(q.texto,/Permitir/);
    r=await roda('return 2');
    assert.equal(r.resultado.permissao,'pedida');assert.equal((await pergunta()).quantas,1,'uma pergunta só na tela');
    // O controle remoto não responde à pergunta: nem como controle, nem por toque, nem por leitura.
    r=await pede({acao:'interface',filtro:'permitir'});
    assert.deepEqual(r.resultado.itens,[],'a pergunta não é oferecida como controle');
    r=await pede({acao:'ler',id:'gmClaudePermissao'});
    assert.equal(r.ok,false);assert.match(r.resultado.erro,/inacessível/);
    const centro=await page.evaluate(()=>{const b=document.querySelector('#gmClaudePermissao [data-claude=sim]').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2];});
    r=await pede({acao:'gesto',x:centro[0],y:centro[1]});
    assert.equal(r.ok,false,'o toque remoto em Permitir é recusado: '+JSON.stringify(r.resultado));
    r=await pede({acao:'tecla',valor:'Enter'});
    assert.equal((await pede({acao:'estado'})).resultado.comandosPorCodigo,false,'continua desligado');
    assert.ok(await pergunta(),'a pergunta continua esperando a pessoa');

    /* ---- "Agora não" vale para a sessão: não pergunta de novo ---- */
    await page.click('#gmClaudePermissao [data-claude=nao]');
    assert.equal(await pergunta(),null);
    r=await roda('window.__rodou=1;return 3');
    assert.equal(r.ok,false);assert.equal(r.resultado.permissao,'recusada');assert.match(r.resultado.erro,/não permitiu comandos por código nesta sessão/);
    assert.equal(await pergunta(),null,'recusado, o GeoMine não insiste');
    assert.equal(await page.evaluate(()=>window.__rodou),undefined);

    /* ---- a pessoa liga no painel; a permissão fica no aparelho ---- */
    await page.click('#gmClaudeComando');
    const painel=await page.evaluate(()=>{const c=document.querySelector('#gmClaudeCompartilhar [data-claude=porcodigo]'),b=c.getBoundingClientRect();
      return {visivel:b.width>=18&&b.height>=18,ligado:c.checked,rotulo:c.closest('label').innerText.trim(),nota:document.querySelector('#gmClaudeCompartilhar [data-claude=porcodigo-nota]').textContent};});
    assert.deepEqual(painel,{visivel:true,ligado:false,rotulo:'Permitir comandos por código',nota:'Desligado: o Claude só opera a tela, toque a toque.'});
    await page.click('#gmClaudeCompartilhar [data-claude=porcodigo]');
    assert.match(await page.evaluate(()=>document.querySelector('#gmClaudeCompartilhar [data-claude=porcodigo-nota]').textContent),/^Ligado: o Claude executa funções do GeoMine direto/);
    assert.equal(await page.evaluate(()=>localStorage.getItem('geomine.claude.comandos-por-codigo.v1')),'1');
    r=await pede({acao:'estado'});
    assert.equal(r.resultado.comandosPorCodigo,true);

    /* ---- execução: um pedido, o resultado de volta ---- */
    r=await pede({acao:'executar',descricao:'Soma de teste',dados:{a:2,b:40},
      codigo:'gm.log("começou",{n:1});await gm.pausa(20);return {soma:dados.a+gm.dados.b,projeto:S.projectId,vista:gm.estado().vista,livre:await gm.livre(2000),resumo:gm.resumo().id,isto:this===window};'});
    assert.equal(r.ok,true,JSON.stringify(r.resultado));
    const projeto=await page.evaluate(()=>S.projectId);
    assert.deepEqual(r.resultado.resultado,{soma:42,projeto,vista:'map',livre:true,resumo:projeto,isto:true});
    assert.deepEqual(r.resultado.notas,['começou {"n":1}']);
    assert.ok(Number.isInteger(r.resultado.ms)&&r.resultado.ms>=20,'tempo do comando');
    assert.equal(await page.evaluate(()=>document.getElementById('gmClaudeCompartilhar').hidden),true);
    let linhas=await registro();
    assert.ok(linhas.some(l=>l==='Claude: comandos por código permitidos neste aparelho.'),'a permissão fica na caixa de comandos');
    assert.ok(linhas.some(l=>l==='Claude: comando por código — Soma de teste'),'cada comando fica na caixa de comandos com a descrição: '+linhas.slice(-4).join(' | '));
    // O aviso do GeoMine (toast) e o que ele escreve na caixa de comandos voltam em "registro".
    r=await roda('toast("Sólido criado: 2.693,73 m³");cmdLog("⚠ atenção","avisa");return null;');
    assert.equal(r.ok,true);assert.equal(r.resultado.resultado,null);
    assert.deepEqual(r.resultado.registro,[{tipo:'info',texto:'Sólido criado: 2.693,73 m³'},{tipo:'avisa',texto:'⚠ atenção'}]);
    r=await roda('return undefined');
    assert.equal(r.resultado.resultado,null);assert.equal('registro' in r.resultado,false);

    /* ---- janelas do navegador: respondidas pelo pedido, nunca abertas ---- */
    r=await roda('const a=confirm("Apagar a camada?");const n=prompt("Nome do sólido","Sólido 1");alert("Pronto");return {a,n};',{dialogos:[true,'Sólido 9']});
    assert.deepEqual(r.resultado.resultado,{a:true,n:'Sólido 9'});
    assert.deepEqual(r.resultado.dialogos,[{tipo:'confirm',texto:'Apagar a camada?',resposta:true},{tipo:'prompt',texto:'Nome do sólido',resposta:'Sólido 9'},{tipo:'alert',texto:'Pronto'}]);
    r=await roda('return {a:confirm("Apagar?"),n:prompt("Nome?","x"),p:prompt("Aceita o padrão?","padrão")};',{dialogos:[]});
    assert.deepEqual(r.resultado.resultado,{a:false,n:null,p:null},'sem resposta no pedido, confirm recusa e prompt cancela');
    r=await roda('return prompt("Aceita o padrão?","padrão")',{dialogos:[true]});
    assert.equal(r.resultado.resultado,'padrão');
    // A janela de um quadro da página (como o motor da aba Cava) também é respondida.
    await page.evaluate(()=>{const f=document.createElement('iframe');f.id='qaQuadro';f.srcdoc='<p>quadro</p>';f.style.cssText='position:fixed;left:0;top:300px;width:60px;height:40px;z-index:8000';document.body.appendChild(f);return new Promise(ok=>{f.onload=ok;});});
    r=await roda('return document.getElementById("qaQuadro").contentWindow.confirm("No quadro?")',{dialogos:[true]});
    assert.equal(r.resultado.resultado,true);assert.equal(r.resultado.dialogos[0].texto,'No quadro?');
    assert.deepEqual(await page.evaluate(()=>[window.alert,window.confirm,window.prompt,document.getElementById('qaQuadro').contentWindow.confirm].map(f=>/\[native code\]/.test(String(f)))),[true,true,true,true],'depois do comando as janelas voltam a ser as do navegador');
    await page.evaluate(()=>document.getElementById('qaQuadro').remove());
    assert.deepEqual(nativas,[],'nenhuma janela do navegador abriu');

    /* ---- falhas: o motivo e o que foi juntado até ali ---- */
    r=await roda('return (;');
    assert.equal(r.ok,false);assert.match(r.resultado.erro,/^Código com erro de sintaxe: /);
    r=await roda('gm.log("antes");toast("meio");confirm("Certo?");throw new Error("a camada MDT não existe");');
    assert.equal(r.ok,false);assert.equal(r.resultado.erro,'O comando falhou: a camada MDT não existe');
    assert.deepEqual(r.resultado.notas,['antes']);assert.deepEqual(r.resultado.registro,[{tipo:'info',texto:'meio'}]);
    assert.deepEqual(r.resultado.dialogos,[{tipo:'confirm',texto:'Certo?',resposta:false}]);
    assert.match(r.resultado.pilha,/a camada MDT não existe/);
    linhas=await registro();
    assert.ok(linhas.some(l=>l==='Claude: comando por código — Teste — recusado: O comando falhou: a camada MDT não existe'),linhas.slice(-3).join(' | '));
    r=await roda('funcaoQueNaoExiste()');
    assert.equal(r.ok,false);assert.match(r.resultado.erro,/funcaoQueNaoExiste is not defined/);
    r=await roda('await gm.pausa(4000);window.__tarde=1;return 1',{limiteMs:1000});
    assert.equal(r.ok,false);assert.match(r.resultado.erro,/O comando não terminou em 1 s\. Ele pode continuar rodando no GeoMine/);
    r=await roda('for(let i=0;i<400;i++){gm.conferir();await gm.pausa(10);}return "inteiro"',{limiteMs:1000});
    assert.equal(r.ok,false,'gm.conferir() interrompe o laço quando o tempo vence');
    r=await roda('const a={};a.a=a;return a');
    assert.equal(r.ok,false);assert.match(r.resultado.erro,/não pôde ser lido \(precisa ser JSON\)/);
    r=await roda('return "x".repeat(1200000)');
    assert.equal(r.ok,false);assert.match(r.resultado.erro,/Resposta grande demais/);
    r=await roda('setTimeout(()=>{throw new Error("erro tardio")},0);await gm.pausa(120);return 1');
    assert.equal(r.ok,true);assert.deepEqual(r.resultado.erros,['Uncaught Error: erro tardio']);
    r=await roda('   ');
    assert.equal(r.ok,false);assert.match(r.resultado.erro,/Informe o código/);
    erros.length=0;                                  // o "erro tardio" foi provocado pelo teste

    /* ---- em lote, com outras ações ---- */
    r=await pede({passos:[{acao:'executar',descricao:'Conta as camadas',codigo:'window.__lote=(window.__lote||0)+1;return {vez:window.__lote,camadas:S.layers.length+S.rasters.length}'},{acao:'estado'}]});
    assert.equal(r.ok,true,JSON.stringify(r.resultado));
    assert.deepEqual(r.resultado.passos[0].resultado.resultado,{vez:1,camadas:r.resultado.passos[1].resultado.camadas});
    r=await pede({passos:[{acao:'executar',descricao:'Falha',codigo:'throw Error("não deu")'},{acao:'estado'}]});
    assert.equal(r.ok,false);assert.equal(r.resultado.passos.length,1);assert.equal(r.resultado.passos[0].resultado.erro,'O comando falhou: não deu');

    /* ---- funções nativas do conector (funcoesGeoMine), pelo mesmo canal ---- */
    r=await pede({acao:'comandos',filtro:'zoom total'});
    assert.ok(r.resultado.funcoesNativas.includes('camadas.definir_visibilidade')&&r.resultado.funcoesNativas.includes('topografia.gerar_perfil'),JSON.stringify(r.resultado.funcoesNativas));
    r=await pede({acao:'comando',alvo:'funcao:camadas.listar_feicoes',parametros:{camada:'L:999999'}});
    assert.equal(r.ok,false);assert.match(r.resultado.erro,/Camada indisponível no projeto: L:999999/);
    r=await pede({acao:'comando',alvo:'funcao:camadas.listar_feicoes',parametros:{}});
    assert.equal(r.ok,false);assert.match(r.resultado.erro,/Informe o parâmetro camada/);
    r=await pede({acao:'comando',alvo:'funcao:camadas.listar_feicoes',valor:'{"camada":"L:999999","filtro":"VA 08"}'});
    assert.match(r.resultado.erro,/Camada indisponível/,'os parâmetros também chegam como texto JSON, como no conector');
    r=await pede({acao:'comando',alvo:'funcao:apagar.tudo',parametros:{}});
    assert.equal(r.ok,false);assert.match(r.resultado.erro,/Função nativa desconhecida/);

    /* ---- a permissão é do aparelho: vale na próxima sessão; desligada, volta a perguntar ---- */
    r=await pede({acao:'encerrar'});
    await page.waitForFunction(()=>!GeoMineClaude.state.ativa,null,{timeout:10000});
    await compartilha();
    r=await roda('return "de novo"');
    assert.equal(r.ok,true);assert.equal(r.resultado.resultado,'de novo');assert.equal(await pergunta(),null);
    await page.click('#gmClaudeComando');
    await page.click('#gmClaudeCompartilhar [data-claude=porcodigo]');
    assert.equal(await page.evaluate(()=>localStorage.getItem('geomine.claude.comandos-por-codigo.v1')),null);
    r=await roda('return "não roda"',{descricao:'Depois de desligar'});
    assert.equal(r.resultado.permissao,'pedida');
    await page.click('#gmClaudePermissao [data-claude=sim]');
    assert.equal(await pergunta(),null);
    assert.match(await page.evaluate(()=>document.getElementById('toast').textContent),/Comandos por código permitidos/);
    r=await roda('return "permitido na pergunta"');
    assert.equal(r.resultado.resultado,'permitido na pergunta');
    // Sessão encerrada com a pergunta na tela: a pergunta sai junto.
    await page.evaluate(()=>{localStorage.removeItem('geomine.claude.comandos-por-codigo.v1');});
    await page.reload();
    await page.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted,null,{timeout:120000});
    await page.evaluate(()=>{GeoMineSessionAutosave.cancelRestore?.('teste');});
    await page.evaluate(bancoFalso);
    await compartilha();
    r=await roda('return 1');
    assert.equal(r.resultado.permissao,'pedida');assert.ok(await pergunta());
    await page.evaluate(()=>GeoMineClaude.encerrar());
    assert.equal(await pergunta(),null,'encerrar o controle tira a pergunta da tela');

    /* ---- ensaio local: o mesmo executor, sem sessão (tools/ensaiar_comando.cjs) ---- */
    const ensaio=await page.evaluate(()=>GeoMineClaude.ensaiar({codigo:'return dados.x*2',dados:{x:21}}));
    assert.equal(ensaio.ok,true);assert.equal(ensaio.resultado,42);
    const falha=await page.evaluate(()=>GeoMineClaude.ensaiar({codigo:'throw Error("ensaio")'}));
    assert.equal(falha.ok,false);assert.equal(falha.erro,'O comando falhou: ensaio');

    assert.deepEqual(nativas,[],'nenhuma janela do navegador abriu');
    assert.deepEqual(erros,[],'sem erros de página');
    await contexto.close();
  }finally{
    await browser.close();
    await new Promise(ok=>servidor.close(ok));
  }
});
