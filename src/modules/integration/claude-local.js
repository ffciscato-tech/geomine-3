/* MCP PARA CLAUDE — o Claude instalado no computador opera o GeoMine aberto no
   navegador da mesma pessoa (pedido do usuário em 26/12/2026: "gere um arquivo
   MCP para eu compartilhar com o meu sócio para ele acessar via MCP no
   computador dele"; "já pode implementar para baixar direto. Quem quiser usar
   esse MCP já baixa o arquivo e já instala").

   O painel (aba INÍCIO › MCP para Claude) entrega o arquivo de instalar e abre a
   ligação. O arquivo é uma extensão do Claude para computador (src/mcp/extensao,
   empacotada por tools/montar_mcp.py) e vai embutido na página: baixar não
   depende de outro endereço.

     Claude ── MCP ──▶ extensão ◀── WebSocket em 127.0.0.1 ── esta página

   Sem chave: o "Compartilhar com Claude" usa o banco e a conta de serviço; aqui a
   ligação não sai do computador, e só existe depois que a pessoa toca em
   Conectar. Os pedidos seguem pelo mesmo caminho do canal da nuvem
   (claude-share.js): mesmas ações, mesmas proteções e a mesma permissão para os
   comandos por código. Uma ligação de cada vez: conectar aqui encerra o
   compartilhamento com a nuvem, e vice-versa. */
(function(root){
'use strict';
if(root.GeoMineMcp)return;
const ARQUIVO='__GEOMINE_MCPB__',NOME='GeoMine.mcpb',VERSAO='1.0.1';         // VERSAO acompanha src/mcp/extensao/manifest.json
const AINDA_SERVEM=['1.0.0'];                                                 // já instaladas que não precisam ser trocadas
const PORTAS=[47831,47832,47833,47834,47835],PROTOCOLO='geomine-local.1',PERFIL='geomine-local/1',CAMINHO='/geomine';
const PROCURA_MS=90000,OLA_MS=6000,RONDA_MS=10000,TOQUE='#mcp-claude';
let box=null,ligacao=null,conectando=false,tentativa=0,responderConta=null;

const elemento=id=>box.querySelector('[data-mcpc="'+id+'"]');
const ua=()=>navigator.userAgent||'';
const doDedo=()=>/iPad|iPhone|Android/.test(ua())||(/Macintosh/.test(ua())&&navigator.maxTouchPoints>1);
const safari=()=>/Safari\//.test(ua())&&!/Chrome|Chromium|CriOS|Edg|FxiOS|Android/.test(ua());

/* ---------- ligação ----------
   Tem os mesmos métodos do banco no portão de login (claudeSession*): para o
   canal, tanto faz de onde vêm os pedidos. Cada cópia da extensão que o Claude
   abre fica em uma porta; a página se liga a todas as da mesma pessoa. 127.0.0.1
   é comum a todas as contas do computador (troca rápida de usuário, área de
   trabalho remota): o programa diz de qual conta é, e a página só se apresenta
   — e só aceita pedidos — da conta com que a ligação começou. */
function criarLigacao(aoMudar,escolherConta){
  const linhas=new Map(),pedidos=new Map();       // porta → linha · id → {porta, q}
  let dados=null,ouvinte=null,fechada=false,procurando=null,dono=null,ronda=0;
  const abertas=()=>Array.from(linhas.values()).filter(l=>l.aceita);
  const aceitar=l=>{
    if(l.aceita)return;
    l.aceita=true;enviar(l,{t:'ola',perfil:PERFIL,...dados,visivel:!document.hidden});
    aoMudar();
  };
  const entregar=()=>{if(ouvinte)ouvinte.aoPedido(Array.from(pedidos.values(),p=>p.q));};
  const enviar=(l,m)=>{if(l&&l.ws.readyState===1)l.ws.send(JSON.stringify(m));};
  const caiu=()=>Object.assign(Error('Sem ligação com o Claude deste computador.'),{code:'unavailable'});
  function ligar(porta,limite){
    if(fechada||linhas.has(porta))return Promise.resolve(!!linhas.get(porta)?.pronta);
    return new Promise(pronto=>{
      let ws;
      try{ws=new WebSocket('ws://127.0.0.1:'+porta+CAMINHO,PROTOCOLO);}catch(_){pronto(false);return;}
      const linha={ws,pronta:false,aceita:false,cliente:'',versao:'',usuario:''};
      linhas.set(porta,linha);
      // Na primeira vez o navegador pergunta à pessoa: a abertura espera a resposta dela.
      let prazo=setTimeout(()=>sair(),limite);
      const sair=()=>{
        clearTimeout(prazo);pronto(false);
        if(linhas.get(porta)!==linha)return;
        linhas.delete(porta);
        for(const [id,p] of pedidos)if(p.porta===porta)pedidos.delete(id);
        try{ws.close();}catch(_){}
        if(linha.aceita&&!fechada){
          entregar();aoMudar();
          if(!abertas().length&&ouvinte)ouvinte.aoErro(caiu());
        }
      };
      linha.sair=sair;
      ws.onopen=()=>{clearTimeout(prazo);prazo=setTimeout(sair,OLA_MS);};     // espera o programa se apresentar
      ws.onclose=sair;ws.onerror=()=>{};
      ws.onmessage=e=>{
        let m;try{m=JSON.parse(e.data);}catch(_){sair();return;}
        if(!linha.pronta){
          if(m?.t!=='ola'||m.perfil!==PERFIL){sair();return;}        // outro programa atende nesta porta
          linha.usuario=String(m.usuario||'').slice(0,80);
          if(dono!==null&&linha.usuario!==dono){sair();return;}      // Claude de outra conta deste computador
          clearTimeout(prazo);
          linha.pronta=true;linha.cliente=String(m.cliente||'').slice(0,60);linha.versao=String(m.versao||'').slice(0,20);
          if(dono!==null)aceitar(linha);
          pronto(true);return;
        }
        if(m.t==='cliente'){linha.cliente=String(m.cliente||'').slice(0,60);aoMudar();return;}
        if(!linha.aceita)return;
        if(m.t==='pedido'&&typeof m.id==='string'&&typeof m.entrada==='string'){
          const id=porta+':'+m.id;
          pedidos.set(id,{porta,q:{id,n:Number(m.n)||Date.now(),criadoEm:Number(m.criadoEm)||0,validadeMs:Number(m.validadeMs)||0,entrada:m.entrada}});
          entregar();
        }else if(m.t==='retirar')pedidos.delete(porta+':'+m.id);
      };
    });
  }
  /* Procura a extensão em todas as portas; responde assim que a primeira atender. */
  function procurar(limite){
    if(procurando)return procurando;
    procurando=new Promise(ok=>{
      const todas=PORTAS.map(p=>ligar(p,limite).then(sim=>{if(sim)ok(true);return sim;}));
      Promise.all(todas).then(r=>ok(r.some(Boolean)));
    }).finally(()=>{procurando=null;});
    return procurando;
  }
  return {
    get ligada(){return abertas().length>0;},
    get clientes(){return Array.from(new Set(abertas().map(l=>l.cliente||'Claude')));},
    get versoes(){return abertas().map(l=>l.versao);},
    get conta(){return dono||'';},
    pendente:id=>pedidos.has(id),
    atualizar(novos){dados={...dados,...novos};for(const l of abertas())enviar(l,{t:'sinal',...novos,visivel:!document.hidden});},
    async claudeSessionStart(id,d){
      dados=d;
      if(!await procurar(PROCURA_MS)||fechada)throw caiu();
      await new Promise(ok=>setTimeout(ok,400));                      // as outras cópias atendem logo depois da primeira
      const contas=()=>Array.from(new Set(Array.from(linhas.values()).filter(l=>l.pronta).map(l=>l.usuario)));
      if(!contas().length||fechada)throw caiu();
      let escolhida=contas()[0];
      if(contas().length>1)escolhida=await escolherConta(contas());
      if(escolhida==null||fechada)throw caiu();
      dono=escolhida;
      for(const l of Array.from(linhas.values()))if(l.pronta){if(l.usuario===dono)aceitar(l);else l.sair();}
      if(!abertas().length&&(!await procurar(OLA_MS)||fechada))throw caiu();     // a escolha demorou e o programa desistiu
      // O Claude pode abrir outra cópia do programa a qualquer momento, e a janela dele costuma cobrir esta página.
      ronda=setInterval(()=>{if(abertas().length)void procurar(OLA_MS);},RONDA_MS);
      return {servidorMs:null};
    },
    claudeSessionWatch(id,aoPedido,aoErro){
      const eu=ouvinte={aoPedido,aoErro};
      (abertas().length?Promise.resolve(true):procurar(OLA_MS)).then(sim=>{
        if(ouvinte!==eu||fechada)return;
        if(sim)entregar();else aoErro(caiu());
      });
      return ()=>{if(ouvinte===eu)ouvinte=null;};
    },
    async claudeSessionBeat(id,operando){
      if(!abertas().length)throw caiu();
      for(const l of abertas())enviar(l,{t:'sinal',operando,visivel:!document.hidden});
    },
    async claudeSessionAnswer(id,pedido,r){
      const p=pedidos.get(pedido);if(!p)return;                       // o Claude desistiu de esperar
      pedidos.delete(pedido);
      enviar(linhas.get(p.porta),{t:'resposta',id:p.q.id.slice(String(p.porta).length+1),ok:r.ok===true,resultado:String(r.resultado||''),ms:Math.max(0,Math.round(Number(r.ms)||0))});
    },
    async claudeSessionEnd(){
      fechada=true;ouvinte=null;pedidos.clear();clearInterval(ronda);
      for(const [porta,l] of Array.from(linhas)){linhas.delete(porta);try{l.ws.close(1000);}catch(_){}}
      aoMudar();
    },
  };
}

/* ---------- painel ---------- */
function painel(){
  if(box)return;
  box=document.createElement('section');box.id='gmMcpClaude';box.hidden=true;
  box.dataset.gmMcpLocal='1';                    // nenhum assistente opera este painel
  box.setAttribute('aria-label','MCP para Claude');
  box.innerHTML='<div class="gm-claude-tit"><strong>MCP para Claude</strong><button type="button" data-mcpc="fechar" aria-label="Recolher painel">×</button></div>'+
    '<p>O Claude instalado no computador passa a ver e operar o GeoMine aberto nele, com a conta de quem está usando.</p>'+
    '<ol><li><b>Instale.</b> Baixe o arquivo e abra-o: o Claude mostra a tela de instalação.'+
    '<button type="button" class="tbtn" data-mcpc="baixar">Baixar MCP</button></li>'+
    '<li data-mcpc="passo2"><b>Conecte.</b> Deixe o Claude aberto e toque em Conectar. Se o navegador perguntar, permita o acesso a este dispositivo.'+
    '<button type="button" class="tbtn" data-mcpc="conectar">Conectar</button> <button type="button" class="tbtn" data-mcpc="desconectar" hidden>Desconectar</button></li></ol>'+
    '<p role="status" aria-live="polite" data-mcpc="estado"></p><div class="gm-mcpc-contas" data-mcpc="contas" hidden></div>'+
    '<p class="gm-claude-nota">Funciona no Claude para Windows, Mac e Linux (Ubuntu e Debian), com o Chrome ou o Edge. O arquivo não leva senha nem chave: cada pessoa entra com a própria conta CCM.</p>';
  document.body.appendChild(box);
  elemento('fechar').onclick=()=>{box.hidden=true;};
  elemento('baixar').onclick=()=>{baixar().catch(e=>{console.error(e);toast('Não foi possível baixar o arquivo: '+(e?.message||e));});};
  elemento('conectar').onclick=()=>void conectar();
  elemento('desconectar').onclick=()=>desconectar();
}
function estado(texto){if(box&&elemento('estado').textContent!==texto)elemento('estado').textContent=texto;}
const ativa=()=>!!ligacao&&root.GeoMineClaude?.local===ligacao;
function marcas(){
  const sim=ativa()&&ligacao.ligada,s=root.GeoMineClaude?.state,operando=sim&&!!s?.operando;
  document.body.classList.toggle('gm-mcpc-ativo',sim);
  document.body.classList.toggle('gm-mcpc-operando',operando);
  const resumo=document.getElementById('gmMcpClaudeEstado'),dica=operando?'Claude operando o GeoMine.':sim?'Conectado ao Claude deste computador.':'Desconectado.';
  if(resumo&&resumo.textContent!==dica){
    resumo.textContent=dica;
    const balao=document.querySelector('#ribHoverTip .gm-mcpc-dica');if(balao)balao.textContent=dica;
  }
  if(!box)return;
  const longe=doDedo();
  elemento('conectar').hidden=longe||ativa();elemento('conectar').disabled=conectando;
  elemento('desconectar').hidden=!ativa()&&!conectando;
  if(sim){
    const velha=ligacao.versoes.some(v=>v&&v!==VERSAO&&!AINDA_SERVEM.includes(v));
    estado('Conectado: '+ligacao.clientes.join(', ')+(ligacao.conta?', na conta '+ligacao.conta+' deste computador':'')+'. Peça ao Claude, por exemplo: “veja o projeto aberto no GeoMine e liste as camadas”.'+
      (velha?' Há outra versão do MCP neste GeoMine: baixe e instale de novo.':''));
  }else if(ativa())estado('O Claude foi fechado ou reiniciado. Tentando reconectar…');
  else if(longe&&!conectando)estado('Neste aparelho dá para baixar o arquivo e enviar a quem vai usar. A conexão é feita no computador.');
}
function abrir(){
  painel();
  for(const id of ['gmMcpCompartilhar','gmClaudeCompartilhar']){const o=document.getElementById(id);if(o)o.hidden=true;}   // um painel de cada vez
  box.hidden=false;
  if(!ativa()&&!conectando&&!doDedo())estado('Desconectado.');
  marcas();
}
async function baixar(){
  const bytes=Uint8Array.from(atob(ARQUIVO.slice(ARQUIVO.indexOf(',')+1)),c=>c.charCodeAt(0));
  const arquivo=new Blob([bytes],{type:'application/octet-stream'});
  // No iPad e no celular a folha de compartilhar deixa mandar o arquivo a outra pessoa; no computador, vai direto para Downloads.
  if(doDedo()){await download(arquivo,NOME,{skipPicker:true});return;}
  const a=document.createElement('a');a.href=URL.createObjectURL(arquivo);a.download=NOME;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  toast('MCP baixado: abra o arquivo '+NOME+' para instalar no Claude.');
}
/* O que dizer quando ninguém atendeu: o motivo muda com o navegador e com a permissão. */
async function motivoDaFalha(){
  if(safari())return 'O Safari não deixa o site falar com o Claude deste computador. Abra o GeoMine no Chrome ou no Edge.';
  let porPerguntar=false;
  for(const nome of ['loopback-network','local-network-access','local-network']){
    try{
      const {state}=await navigator.permissions.query({name:nome});
      if(state==='denied')return 'O navegador está bloqueando o acesso a este dispositivo. Libere nas permissões do site (ícone à esquerda do endereço) e toque em Conectar.';
      porPerguntar||=state==='prompt';
    }catch(_){}
  }
  // Pergunta fechada sem resposta e MCP que não existe chegam iguais à página.
  return 'Não encontrei o MCP neste computador. Confira se ele foi instalado e se o Claude está aberto, e toque em Conectar.'+
    (porPerguntar?' Se o navegador perguntou pelo acesso a este dispositivo, escolha Permitir.':'');
}
/* Há Claude aberto em mais de uma conta deste computador: a pessoa diz qual é a dela. */
function escolherConta(contas){
  return new Promise(ok=>{
    const campo=elemento('contas');
    responderConta=conta=>{responderConta=null;campo.hidden=true;campo.replaceChildren();ok(conta);};
    for(const conta of contas){
      const b=document.createElement('button');b.type='button';b.className='tbtn';b.textContent=conta||'sem nome';
      b.onclick=()=>responderConta?.(conta);campo.append(b);
    }
    campo.hidden=false;box.hidden=false;
    estado('O Claude está aberto em mais de uma conta deste computador. Escolha a sua.');
  });
}
async function conectar(){
  painel();
  if(conectando||ativa())return;
  if(!root.GeoMineClaude?.conectarLocal){estado('O canal do Claude não está disponível nesta versão.');return;}
  const vez=++tentativa,minha=criarLigacao(()=>{if(ligacao===minha)marcas();},escolherConta);
  conectando=true;ligacao=minha;marcas();
  estado('Procurando o Claude neste computador… Se o navegador perguntar, permita o acesso.');
  let falha=null;
  try{await root.GeoMineClaude.conectarLocal(minha,{aoMudar:()=>{if(ligacao===minha)marcas();},aoEncerrar:motivo=>{if(ligacao===minha){ligacao=null;marcas();estado(motivo||'Desconectado.');}}});}
  catch(e){falha=e;}
  if(vez!==tentativa)return;
  conectando=false;
  if(falha){
    ligacao=null;void minha.claudeSessionEnd();marcas();
    const motivo=falha.code==='unavailable'?await motivoDaFalha():String(falha.message||falha);
    if(vez===tentativa&&!ligacao)estado(motivo);
    return;
  }
  marcas();
}
function desconectar(){
  tentativa++;conectando=false;responderConta?.(null);
  const minha=ligacao;
  if(ativa())root.GeoMineClaude.encerrar('Desconectado.');
  else{ligacao=null;void minha?.claudeSessionEnd();marcas();estado('Desconectado.');}
}

function boot(){
  if(!document.getElementById('gmMcpClaudeEstado')){
    const resumo=document.createElement('span');resumo.id='gmMcpClaudeEstado';resumo.hidden=true;resumo.textContent='Desconectado.';
    document.body.appendChild(resumo);
  }
  document.addEventListener('click',e=>{if(box&&!box.hidden&&e.target?.closest?.('#gmMcpComando,#gmClaudeComando'))box.hidden=true;},true);
  document.addEventListener('visibilitychange',()=>{if(ativa())ligacao.atualizar({});});
  // Aberto pela ferramenta abrir_geomine: mostra o painel depois do login. Conectar continua sendo um toque da pessoa.
  if(location.hash===TOQUE){
    try{history.replaceState(history.state,'',location.pathname+location.search);}catch(_){}
    let voltas=0;
    const espera=setInterval(()=>{
      if(root.GeoMineCloudProvider?.user?.uid){clearInterval(espera);setTimeout(abrir,800);}
      else if(++voltas>900)clearInterval(espera);
    },1000);
  }
}
root.GeoMineMcp={abrir,baixar,get state(){return {conectada:ativa()&&ligacao.ligada,conectando,clientes:ativa()?ligacao.clientes:[],versao:VERSAO};}};
if(document.body)boot();else document.addEventListener('DOMContentLoaded',boot,{once:true});
})(window);
