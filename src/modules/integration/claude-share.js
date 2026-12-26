/* COMPARTILHAR COM O CLAUDE — controle ao vivo do GeoMine pelo Claude
   (pedido do usuário em 14/12/2026: "crie um para você operar, com um ícone da
   barra de início ao lado do ícone de compartilhamento com o ChatGPT").

   O conector do ChatGPT (fim de index.template.html) liga o GeoMine a um
   servidor hospedado no ChatGPT, com login do ChatGPT; o Claude não entra lá.
   Aqui a ponte é o banco do próprio GeoMine (Firestore do projeto geomine-3):

     aparelho ── cria ───────────────▶ claudeSessions/{sessão}           (uid, projeto, código)
     Claude   ── grava ──────────────▶ claudeSessions/{sessão}/pedidos   (só a conta de serviço)
     aparelho ── lê, executa e grava ─▶ claudeSessions/{sessão}/respostas (uma por pedido)

   Quem executa é o mesmo operador da interface do conector do ChatGPT
   (GeoMineOperador): mesmas ações e mesmas proteções — portão de login, senhas,
   seletores de arquivo, links externos e os próprios comandos de
   compartilhamento ficam fora do alcance. O lado do Claude é
   tools/operar_geomine.py. O acesso ao banco fica no portão de login
   (web/gate.template.html, GeoMineCloudProvider.claudeSession*).

   A sessão vale para a conta, o projeto e a carga do projeto em que foi
   aberta: trocar de projeto ou de conta encerra o controle.

   COMANDOS POR CÓDIGO (20/12/2026 — "não seria melhor e mais rápido mexer pelos
   comandos, já que você tem o código?"; "vamos focar no MCP para operar o
   GeoMine"). Operar toque a toque é lento: cada passo é um pedido, e o Claude só
   vê o resultado por fotos da tela. A ação "executar" recebe o corpo de uma
   função assíncrona, roda na página e devolve o resultado num pedido só. Quem
   manda continua sendo só a conta de serviço, numa sessão que a pessoa abriu.
   Como o código alcança tudo o que a página alcança (as proteções do operador
   não valem para ele), só roda depois que a pessoa permite neste aparelho — na
   pergunta que aparece no primeiro pedido ou no painel — e cada comando fica na
   caixa de comandos com a descrição que veio no pedido. Durante o comando as
   janelas do navegador (alert, confirm, prompt) não abrem: são respondidas com
   o que veio em "dialogos" e relatadas na resposta.
   As funções nativas do conector MCP (funcoesGeoMine, no operador) também
   chegam por aqui: "comando" com alvo "funcao:<nome>" e "parametros".

   CLAUDE DESTE COMPUTADOR (26/12/2026) — o MCP instalado no computador da pessoa
   (claude-local.js) usa este mesmo canal: "conectarLocal" recebe uma ligação com
   os métodos do banco (claudeSession*), e os pedidos chegam por 127.0.0.1 em vez
   do Firestore. Como quem opera é o Claude da própria pessoa, no computador dela,
   essa sessão acompanha a troca de projeto e não vence por falta de pedidos;
   trocar de conta, desconectar ou recarregar a página a encerra. */
(function(root){
'use strict';
if(root.GeoMineClaude)return;
const BATIDA_MS=25000,VERIFICA_MS=2500,SINAL_MS=70000,ATIVIDADE_MIN_MS=1200,INATIVIDADE_MS=60*60000,TRAVA_LOCAL_MS=2*60000;
const LIMITE_RESPOSTA=950000,TOLERANCIA_MS=30000,TOLERANCIA_SEM_RELOGIO_MS=120000,MAX_PASSOS=12,MAX_ESPERA_MS=60000;
// Captura: lado maior da imagem, ampliação máxima de uma região e tamanho (em base64) que cabe num documento do banco.
const CAPTURA_LADO=1568,CAPTURA_AMPLIA=3,CAPTURA_MAX=820000,CAPTURA_QUALIDADES=[.82,.68,.54,.4];
const ALFABETO='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // sem I, O, 0 e 1: o código é ditado e digitado
const ACOES_DO_OPERADOR=['interface','comandos','comando','acionar','preencher','tecla','gesto','mapa','rolar','atualizar'];
const GESTOS=['toque','duplo','direito','arrastar'];
// Comando por código: tempo padrão e máximo de um comando, e onde fica a permissão dada neste aparelho.
const CODIGO_PADRAO_MS=60000,CODIGO_MAX_MS=10*60000,CODIGO_CHAVE='geomine.claude.comandos-por-codigo.v1';
const FuncaoAssincrona=Object.getPrototypeOf(async function(){}).constructor;
let sessao=null,box=null,pergunta=null,codigoNaMemoria=false;

const provedor=()=>{const p=root.GeoMineCloudProvider;return p&&typeof p.claudeSessionStart==='function'?p:null;};
/* De onde vêm os pedidos da sessão: o banco do GeoMine ou a ligação com o Claude deste computador. */
const fonte=s=>s.local||provedor();
const conta=()=>{try{return root.GeoMineCloudProvider?.user?.uid||null;}catch(_){return null;}};
const geracao=()=>root.GeoMineSessionAutosave?.state?.generation;
const projetoAtual=()=>S.projectId?String(S.projectId):'';
const nomeDoProjeto=()=>{try{return nomeDoProjetoMcp();}catch(_){return 'Projeto sem título';}};
const elemento=id=>box.querySelector('[data-claude="'+id+'"]');
const hora=()=>new Date().toTimeString().slice(0,5);
const pausa=ms=>new Promise(pronto=>setTimeout(pronto,ms));
const carregando=()=>!!document.getElementById('loading')?.classList.contains('on');

function novoCodigo(){
  const sorte=crypto.getRandomValues(new Uint8Array(6));
  return Array.from(sorte,b=>ALFABETO[b%ALFABETO.length]).join('');
}
function aparelho(){
  const ua=navigator.userAgent||'',toque=navigator.maxTouchPoints>1;
  const sistema=/iPad/.test(ua)||(/Macintosh/.test(ua)&&toque)?'iPad':/iPhone/.test(ua)?'iPhone':/Android/.test(ua)?'Android':
    /Windows/.test(ua)?'Windows':/Macintosh|Mac OS X/.test(ua)?'Mac':/Linux/.test(ua)?'Linux':'Aparelho';
  const navegador=/Edg\//.test(ua)?'Edge':/CriOS|Chrome\//.test(ua)?'Chrome':/FxiOS|Firefox\//.test(ua)?'Firefox':/Safari\//.test(ua)?'Safari':'navegador';
  return sistema+' · '+navegador+' · '+innerWidth+'×'+innerHeight;
}
const aviso=s=>'GeoMine compartilhado com o Claude: projeto “'+s.nome+'”, sessão '+s.codigo+'.';

/* ---------- painel ---------- */
function painel(){
  if(box)return;
  box=document.createElement('section');box.id='gmClaudeCompartilhar';box.hidden=true;
  box.dataset.gmMcpLocal='1';                    // nenhum assistente opera este painel
  box.setAttribute('aria-label','Compartilhar com Claude');
  box.innerHTML='<div class="gm-claude-tit"><strong>Compartilhar com Claude</strong><button type="button" data-claude="fechar" aria-label="Recolher painel">×</button></div>'+
    '<strong data-claude="nome"></strong><p role="status" aria-live="polite" data-claude="estado"></p>'+
    '<div data-claude="partilha" hidden><p class="gm-claude-codigo">Sessão <b data-claude="codigo"></b></p>'+
    '<label>Aviso para colar na conversa com o Claude<input data-claude="aviso" readonly></label>'+
    '<button type="button" class="tbtn" data-claude="copiar">Copiar aviso</button> <button type="button" class="tbtn" data-claude="enviar">Compartilhar aviso</button>'+
    '<p class="gm-claude-nota">Deixe o GeoMine visível enquanto o Claude opera (no iPad, em tela dividida). Este painel se recolhe quando ele começa; o que ele faz aparece na caixa de comandos.</p></div>'+
    '<p class="gm-claude-nota" data-claude="ultima" hidden></p>'+
    '<label class="gm-claude-liga"><input type="checkbox" data-claude="porcodigo"><span>Permitir comandos por código</span></label>'+
    '<p class="gm-claude-nota" data-claude="porcodigo-nota"></p>'+
    '<div class="gm-claude-acoes"><button type="button" class="tbtn" data-claude="tentar">Compartilhar de novo</button> <button type="button" class="tbtn" data-claude="fim">Encerrar controle</button></div>';
  document.body.appendChild(box);
  elemento('fechar').onclick=()=>{box.hidden=true;};
  elemento('copiar').onclick=async()=>{
    const campo=elemento('aviso');
    try{await navigator.clipboard.writeText(campo.value);toast('Aviso copiado. Cole na conversa com o Claude.');}
    catch(_){campo.select();toast(document.execCommand('copy')?'Aviso copiado. Cole na conversa com o Claude.':'Selecione e copie o aviso.');}
  };
  elemento('enviar').hidden=!navigator.share;
  elemento('enviar').onclick=()=>navigator.share({title:'GeoMine',text:elemento('aviso').value}).catch(e=>{if(e.name!=='AbortError')toast('Use Copiar aviso.');});
  elemento('tentar').onclick=()=>abrir(true);
  elemento('fim').onclick=()=>encerrar('Controle encerrado neste aparelho.');
  elemento('porcodigo').onchange=e=>permitirCodigo(e.target.checked);
}
/* ---------- permissão dos comandos por código ----------
   Fica neste aparelho (localStorage): quem liga é a pessoa, no painel ou na
   pergunta que o primeiro comando faz aparecer. Nenhum assistente alcança o
   painel nem a pergunta (data-gm-mcp-local), então a permissão não pode ser
   dada pelo próprio controle remoto. */
function codigoPermitido(){
  try{const v=root.localStorage.getItem(CODIGO_CHAVE);if(v!=null||!codigoNaMemoria)return v==='1';}catch(_){}
  return codigoNaMemoria;
}
function permitirCodigo(sim){
  sim=!!sim;codigoNaMemoria=sim;
  try{if(sim)root.localStorage.setItem(CODIGO_CHAVE,'1');else root.localStorage.removeItem(CODIGO_CHAVE);}catch(_){}
  // A pessoa abriu o painel para mexer na chave: ele sai da frente de novo no próximo pedido.
  if(sessao){sessao.codigoRecusado=false;sessao.recolheu=false;}
  if(sim)fecharPergunta();
  try{cmdLog('Claude: comandos por código '+(sim?'permitidos':'desligados')+' neste aparelho.','info');}catch(_){}
  marcas();
}
function fecharPergunta(){if(pergunta){pergunta.remove();pergunta=null;}}
function perguntar(s,descricao){
  if(pergunta)return;
  const d=document.createElement('section');pergunta=d;
  d.id='gmClaudePermissao';d.dataset.gmMcpLocal='1';      // nenhum assistente responde por ela
  d.setAttribute('role','alertdialog');d.setAttribute('aria-label','Comandos por código do Claude');
  d.innerHTML='<strong>Claude: comandos por código</strong>'+
    '<p>O Claude pediu para executar um comando do GeoMine por código neste projeto<span data-claude="oque"></span>.</p>'+
    '<p>É mais rápido que operar toque a toque: ele chama as funções do GeoMine direto e pode criar, alterar e apagar camadas.</p>'+
    '<div class="gm-claude-acoes"><button type="button" class="tbtn" data-claude="nao">Agora não</button><button type="button" class="tbtn" data-claude="sim">Permitir</button></div>'+
    '<p class="gm-claude-nota">A permissão vale neste aparelho. Para desligar, toque em Compartilhar com Claude.</p>';
  if(descricao)d.querySelector('[data-claude=oque]').textContent=': “'+descricao+'”';
  d.querySelector('[data-claude=sim]').onclick=()=>{
    permitirCodigo(true);
    try{toast('Comandos por código permitidos. O Claude já pode executar.');}catch(_){}
  };
  d.querySelector('[data-claude=nao]').onclick=()=>{
    fecharPergunta();
    if(sessao===s)s.codigoRecusado=true;
    try{cmdLog('Claude: comandos por código recusados nesta sessão.','info');}catch(_){}
  };
  document.body.appendChild(d);
}
function estado(texto){
  if(!box)return;
  const campo=elemento('estado');
  if(campo.textContent!==texto)campo.textContent=texto;
}
function conectada(s){
  if(s?.local)return sessao===s&&s.ouvindo&&s.local.ligada;
  return !!s&&sessao===s&&s.ouvindo&&navigator.onLine!==false&&Date.now()-s.sinalEm<=SINAL_MS;
}
const estaOperando=s=>s.emExecucao>0||performance.now()<s.atividadeAte;
function marcas(){
  if(sessao?.local)try{sessao.aoMudar();}catch(_){}
  const s=sessao?.local?null:sessao,ativa=conectada(s),operando=ativa&&estaOperando(s);
  document.body.classList.toggle('gm-claude-ativo',ativa);
  document.body.classList.toggle('gm-claude-operando',operando);
  const descricao=operando?'Claude operando o GeoMine.':ativa?'Compartilhamento com o Claude ativo.':'Compartilhamento inativo.';
  const resumo=document.getElementById('gmClaudeEstadoIcone');
  if(resumo&&resumo.textContent!==descricao){
    resumo.textContent=descricao;
    const dica=document.querySelector('#ribHoverTip .gm-claude-dica');
    if(dica)dica.textContent=descricao;
  }
  if(!box)return;
  const porCodigo=codigoPermitido(),chave=elemento('porcodigo'),nota=elemento('porcodigo-nota');
  if(chave.checked!==porCodigo)chave.checked=porCodigo;
  const explica=porCodigo?'Ligado: o Claude executa funções do GeoMine direto neste projeto, sem toque a toque.':'Desligado: o Claude só opera a tela, toque a toque.';
  if(nota.textContent!==explica)nota.textContent=explica;
  if(ativa)estado(operando?descricao:'Compartilhamento ativo. O Claude já pode operar este projeto.');
  elemento('partilha').hidden=!ativa;
  elemento('fim').hidden=!s;elemento('tentar').hidden=!!s;
  if(ativa){
    if(elemento('codigo').textContent!==s.codigo)elemento('codigo').textContent=s.codigo;
    if(elemento('aviso').value!==aviso(s))elemento('aviso').value=aviso(s);
  }
  const ultima=elemento('ultima');
  ultima.hidden=!s||!s.ultimaAcao;
  if(s&&s.ultimaAcao&&ultima.textContent!==s.ultimaAcao)ultima.textContent=s.ultimaAcao;
}

/* ---------- sessão ---------- */
function atual(s){return s.local?sessao===s&&s.conta===conta():sessao===s&&projetoAtual()===s.projeto&&s.geracao===geracao()&&s.conta===conta();}
async function manterTelaAcesa(s){
  // Com a tela bloqueada o navegador suspende a página e os pedidos vencem.
  try{
    if(!navigator.wakeLock||document.hidden||s.trava||s.pedindoTrava)return;
    s.pedindoTrava=true;
    const trava=await navigator.wakeLock.request('screen');
    s.pedindoTrava=false;
    if(sessao!==s){trava.release().catch(()=>{});return;}
    s.trava=trava;trava.addEventListener('release',()=>{if(s.trava===trava)s.trava=null;});
  }catch(_){s.pedindoTrava=false;}
}
/* Devolve a promessa da retirada da sessão do banco (quem sai da conta espera por ela). */
function encerrar(motivo,opcoes){
  const s=sessao,apagar=!opcoes||opcoes.apagar!==false;
  let retirada=Promise.resolve();
  if(s){
    sessao=null;fecharPergunta();
    clearInterval(s.batida);clearInterval(s.verificacao);clearTimeout(s.timerIcone);clearTimeout(s.timerTrava);clearTimeout(s.religar);
    try{s.parar&&s.parar();}catch(_){}
    try{s.trava&&s.trava.release().catch(()=>{});}catch(_){}
    if(apagar&&s.criada)try{retirada=Promise.resolve(fonte(s)?.claudeSessionEnd(s.id)).catch(()=>{});}catch(_){}
    try{cmdLog('Claude: compartilhamento encerrado.','info');}catch(_){}
  }
  marcas();
  if(s?.local){
    try{s.aoEncerrar(motivo);}catch(_){}
    if(box&&!box.hidden)estado('Compartilhamento inativo.');
  }
  else if(box&&motivo)estado(motivo);
  // Com o painel recolhido a pessoa fica sabendo por um aviso que o controle terminou.
  if(s&&motivo&&!s.local&&(!box||box.hidden)&&!(opcoes&&opcoes.calado))try{toast(motivo);}catch(_){}
  return retirada;
}
function escutar(s){
  const p=fonte(s);if(!p||sessao!==s)return;
  try{s.parar&&s.parar();}catch(_){}
  s.parar=p.claudeSessionWatch(s.id,lista=>receber(s,lista),erro=>{
    if(sessao!==s)return;
    s.ouvindo=false;marcas();
    if(s.local){religar(s);return;}
    const codigo=String(erro?.code||'');
    if(/permission-denied|not-found|unauthenticated/.test(codigo)){
      encerrar('A sessão foi encerrada. Toque em Compartilhar de novo para iniciar outra.',{apagar:false});return;
    }
    estado('Sem ligação com o banco do GeoMine. Tentando de novo…');
    religar(s);
  });
}
function religar(s){clearTimeout(s.religar);s.religar=setTimeout(()=>{if(sessao===s&&atual(s))escutar(s);},5000);}
const mudou=s=>s.local?'A conta mudou. Toque em Conectar para ligar o Claude de novo.':'O projeto ou a conta mudou. Compartilhe o projeto aberto para iniciar outra sessão.';
/* A sessão deste computador segue o projeto aberto: os alvos da tela recomeçam e o Claude fica sabendo do nome novo. */
function acompanhar(s){
  const projeto=projetoAtual(),nome=nomeDoProjeto(),carga=geracao();
  if(projeto!==s.projeto||carga!==s.geracao)s.executar=root.GeoMineOperador.criar();
  else if(nome===s.nome)return;
  s.projeto=projeto;s.geracao=carga;s.nome=nome;
  s.local.atualizar({projeto,nome});
}
async function bater(s){
  if(sessao!==s)return;
  if(!atual(s)){encerrar(mudou(s));return;}
  if(!s.local&&Date.now()-s.ultimoPedidoEm>INATIVIDADE_MS){encerrar('Compartilhamento encerrado depois de uma hora sem pedidos do Claude.');return;}
  const p=fonte(s);if(!p)return;
  try{
    await p.claudeSessionBeat(s.id,s.emExecucao>0);
    if(sessao!==s)return;
    s.sinalEm=Date.now();marcas();void reenviar(s);
  }catch(erro){
    if(sessao!==s)return;
    if(/permission-denied|not-found/.test(String(erro?.code||''))){
      encerrar('A sessão foi encerrada. Toque em Compartilhar de novo para iniciar outra.',{apagar:false});return;
    }
    marcas();
    if(!s.local&&!conectada(s))estado(navigator.onLine===false?'Sem conexão com a internet.':'Sem ligação com o banco do GeoMine. Tentando de novo…');
  }
}
function verificar(s){
  if(sessao!==s)return;
  if(!atual(s)){encerrar(mudou(s));return;}
  if(s.local)acompanhar(s);
  marcas();
  if(!s.local&&navigator.onLine===false)estado('Sem conexão com a internet.');
}
function novaSessao(quem){
  return {id:crypto.randomUUID(),codigo:novoCodigo(),projeto:projetoAtual(),nome:nomeDoProjeto(),conta:quem,geracao:geracao(),
    criada:false,ouvindo:false,sinalEm:0,ultimoPedidoEm:Date.now(),emExecucao:0,atividadeAte:0,ultimaAcao:'',relogio:null,
    fila:[],vistos:new Set(),pendentes:new Map(),drenando:false,executar:root.GeoMineOperador.criar()};
}
function manter(s){
  s.criada=true;s.sinalEm=Date.now();
  escutar(s);
  s.batida=setInterval(()=>void bater(s),BATIDA_MS);
  s.verificacao=setInterval(()=>verificar(s),VERIFICA_MS);
}
/* Claude deste computador: "local" tem os métodos do banco e as linhas abertas em 127.0.0.1 (claude-local.js).
   A sessão só passa a valer depois que o MCP atende: procurar não derruba o compartilhamento que estiver em curso. */
async function conectarLocal(local,avisos){
  if(!root.GeoMineOperador?.criar)throw Error('O operador da interface não está disponível nesta versão.');
  const s=novaSessao(conta());
  s.local=local;s.relogio=0;s.aoMudar=avisos.aoMudar;s.aoEncerrar=avisos.aoEncerrar;
  await local.claudeSessionStart(s.id,{codigo:s.codigo,projeto:s.projeto,nome:s.nome,aparelho:aparelho()});
  if(s.conta!==conta()){void local.claudeSessionEnd(s.id);throw Error(mudou(s));}
  if(sessao)encerrar(sessao.local?'Conectado em outra ligação.':'Compartilhamento encerrado: o Claude deste computador foi conectado.');
  sessao=s;manter(s);acompanhar(s);
  try{cmdLog('Claude: conectado a este computador pelo MCP (janela '+s.codigo+').','info');}catch(_){}
  marcas();
}
async function abrir(forcar){
  painel();box.hidden=false;
  const doChatGPT=document.getElementById('gmMcpCompartilhar');if(doChatGPT)doChatGPT.hidden=true;   // um painel de cada vez
  elemento('nome').textContent=nomeDoProjeto();
  if(sessao?.local?.ligada&&!forcar){
    marcas();
    estado('O Claude deste computador está conectado pelo MCP. Compartilhar de novo encerra essa ligação e abre uma sessão para a conversa na nuvem.');
    return;
  }
  // A ligação com o Claude deste computador só cai depois que a sessão da nuvem abrir.
  const daqui=sessao?.local?sessao:null;
  if(!daqui&&sessao&&atual(sessao)&&!forcar){marcas();void manterTelaAcesa(sessao);return;}
  if(!daqui&&sessao)encerrar('Reiniciando o compartilhamento…');
  const p=provedor();
  if(!p){estado('O compartilhamento com o Claude precisa do login no site oficial do GeoMine (geomine-3.web.app).');marcas();return;}
  if(!root.GeoMineOperador?.criar){estado('O operador da interface não está disponível nesta versão.');marcas();return;}
  const quem=conta();
  if(!quem){estado('Entre com a sua conta CCM para compartilhar com o Claude.');marcas();return;}
  const s=novaSessao(quem);
  if(!daqui)sessao=s;
  marcas();
  estado('Iniciando o compartilhamento…');
  if(!daqui)void manterTelaAcesa(s);             // ainda dentro do toque
  const antes=Date.now();
  let criacao=null;
  try{
    criacao=await p.claudeSessionStart(s.id,{codigo:s.codigo,projeto:s.projeto,nome:s.nome,aparelho:aparelho()});
  }catch(erro){
    if(sessao===s)encerrar('Não foi possível iniciar o compartilhamento: '+(erro?.message||erro),{apagar:false});
    else if(daqui&&(sessao===daqui||!sessao))estado('Não foi possível iniciar o compartilhamento: '+(erro?.message||erro)+(sessao?.local.ligada?'. O Claude deste computador continua conectado.':''));
    return;
  }
  if(daqui&&(sessao===daqui||!sessao)&&s.conta===conta()){
    if(sessao)encerrar('Desconectado: o GeoMine foi compartilhado com uma conversa na nuvem.');
    sessao=s;void manterTelaAcesa(s);
  }
  if(sessao!==s){try{Promise.resolve(p.claudeSessionEnd(s.id)).catch(()=>{});}catch(_){}return;}
  // Quanto o relógio do servidor difere do deste aparelho (a gravação aconteceu entre "antes" e agora).
  if(criacao&&Number.isFinite(criacao.servidorMs))s.relogio=criacao.servidorMs-(antes+Date.now())/2;
  manter(s);
  try{cmdLog('Claude: compartilhamento iniciado (sessão '+s.codigo+').','info');}catch(_){}
  marcas();
}

/* ---------- pedidos ---------- */
function receber(s,lista){
  if(sessao!==s)return;
  if(!s.ouvindo){s.ouvindo=true;s.sinalEm=Date.now();}
  for(const q of lista.slice().sort((a,b)=>a.n-b.n||(a.id<b.id?-1:a.id>b.id?1:0))){
    if(s.vistos.has(q.id))continue;
    s.vistos.add(q.id);s.fila.push({...q,projeto:projetoAtual(),geracao:geracao()});
  }
  if(s.vistos.size>600)for(const id of Array.from(s.vistos).slice(0,s.vistos.size-400))if(!s.pendentes.has(id))s.vistos.delete(id);
  marcas();void drenar(s);
}
async function drenar(s){
  if(s.drenando)return;
  s.drenando=true;
  try{
    while(sessao===s&&s.fila.length)await atender(s,s.fila.shift());
  }finally{s.drenando=false;}
}
function iniciarAtividade(s){
  // No computador a ligação dura o dia todo: a tela só fica acesa durante os pedidos e um pouco depois.
  if(s.local){clearTimeout(s.timerTrava);void manterTelaAcesa(s);}
  clearTimeout(s.timerIcone);s.emExecucao++;s.atividadeAte=performance.now()+ATIVIDADE_MIN_MS;marcas();}
function finalizarAtividade(s){
  s.emExecucao--;
  if(sessao!==s||s.emExecucao)return;
  if(s.local)s.timerTrava=setTimeout(()=>{if(!s.emExecucao)try{s.trava?.release().catch(()=>{});}catch(_){}},TRAVA_LOCAL_MS);
  const restante=s.atividadeAte-performance.now();
  if(restante>0)s.timerIcone=setTimeout(()=>{if(sessao===s)marcas();},restante+1);
  else marcas();
}
function nomeDaAcao(a){
  if(Array.isArray(a?.passos))return a.passos.length+' passos ('+a.passos.slice(0,4).map(p=>String(p?.acao||'?')).join(', ')+(a.passos.length>4?'…':'')+')';
  const acao=String(a?.acao||'?');
  if(acao==='executar')return 'comando por código — '+(String(a.descricao==null?'':a.descricao).replace(/\s+/g,' ').trim().slice(0,120)||'sem descrição');
  return acao+(a?.alvo&&acao==='comando'?' '+String(a.alvo).slice(0,60):'');
}
/* O motivo de uma recusa, com o que o comando por código juntou até falhar. */
function recusa(erro){
  const extra=erro&&erro.detalhes&&typeof erro.detalhes==='object'?erro.detalhes:null;
  return {erro:String(erro?.message||erro).slice(0,500),...extra};
}
async function atender(s,q){
  const inicio=performance.now();
  let resposta,encerrarDepois=false,entrada=null;
  s.ultimoPedidoEm=Date.now();
  if(!s.recolheu){
    // O painel cobre parte da tela que o Claude vai operar: sai da frente no primeiro pedido.
    s.recolheu=true;
    const aberto=s.local?document.getElementById('gmMcpClaude'):box;
    if(aberto&&!aberto.hidden){
      aberto.hidden=true;
      if(!s.avisou){s.avisou=true;try{toast('Claude conectado. Toque em '+(s.local?'MCP para Claude':'Compartilhar com Claude')+' para ver o estado ou encerrar.');}catch(_){}}
    }
  }
  if(s.local){
    if(!s.local.pendente(q.id))return;                // o Claude desistiu antes de chegar a vez deste pedido
    acompanhar(s);
  }
  iniciarAtividade(s);
  try{
    try{entrada=JSON.parse(q.entrada);}catch(_){throw Error('Pedido ilegível.');}
    // A idade do pedido é medida pela hora do servidor: o relógio do aparelho pode estar adiantado ou atrasado.
    const idade=Date.now()+(s.relogio||0)-q.criadoEm;
    if(q.criadoEm>0&&q.validadeMs>0&&idade>q.validadeMs+(s.relogio==null?TOLERANCIA_SEM_RELOGIO_MS:TOLERANCIA_MS))
      throw Error('Pedido vencido: o GeoMine estava em segundo plano quando ele chegou.');
    const conferir=()=>{
      if(sessao!==s||!atual(s))throw Error('Sessão encerrada.');
      if(!s.local)return;
      if(!s.local.pendente(q.id))throw Error('Pedido cancelado pelo Claude.');      // para entre os passos e dentro das esperas
      // A ligação segue a troca de projeto; o pedido, não: foi feito olhando o projeto que estava aberto.
      if(projetoAtual()!==q.projeto||geracao()!==q.geracao)
        throw Error('O projeto aberto mudou durante o pedido (agora: “'+nomeDoProjeto()+'”). O resto não foi feito: confira com geomine_estado antes de repetir.');
    };
    // Dá tempo de pintar o ícone antes de um comando síncrono ocupar a tela.
    if(!document.hidden)await pausa(32);
    conferir();
    let resultado,ok=true;
    if(entrada&&Array.isArray(entrada.passos)){
      resultado=await emLote(s,entrada,conferir);ok=resultado.passos.every(p=>p.ok);
      if(!ok)resultado.erro='Um passo foi recusado: '+String(resultado.passos.find(p=>!p.ok)?.resultado?.erro||'');
      encerrarDepois=ok&&entrada.passos.some(p=>p&&p.acao==='encerrar');
    }else{
      resultado=await umaAcao(s,entrada,conferir);
      encerrarDepois=entrada?.acao==='encerrar';
    }
    const texto=JSON.stringify(resultado===undefined?null:resultado),bytes=new TextEncoder().encode(texto).length;
    if(bytes>LIMITE_RESPOSTA)throw Error('Resposta grande demais ('+Math.round(bytes/1024)+' KB). Peça menos de cada vez.');
    resposta={ok,resultado:texto};
  }catch(erro){
    resposta={ok:false,resultado:JSON.stringify(recusa(erro))};
  }finally{
    finalizarAtividade(s);
  }
  resposta.ms=performance.now()-inicio;
  if(sessao===s){
    s.ultimaAcao='Último pedido do Claude ('+hora()+'): '+nomeDaAcao(entrada)+(resposta.ok?'':' — recusado');
    try{
      const leitura=entrada&&!Array.isArray(entrada.passos)&&['interface','comandos','capturar','resumo','registro','ler','estado','esperar','atualizar'].includes(entrada.acao);
      if(!leitura)cmdLog('Claude: '+nomeDaAcao(entrada)+(resposta.ok?'':' — recusado: '+(JSON.parse(resposta.resultado).erro||'')),resposta.ok?'info':'avisa');
    }catch(_){}
    marcas();
  }
  s.pendentes.set(q.id,resposta);
  await reenviar(s);
  if(encerrarDepois&&sessao===s)encerrar('Controle encerrado pelo Claude.');
}
/* Grava as respostas que ainda não chegaram ao banco (a primeira tentativa pode cair sem rede). */
async function reenviar(s){
  const p=fonte(s);if(!p||s.reenviando)return;
  s.reenviando=true;
  try{
    for(const [id,resposta] of Array.from(s.pendentes)){
      try{await p.claudeSessionAnswer(s.id,id,resposta);s.pendentes.delete(id);}
      catch(erro){
        // O Claude desistiu de esperar e retirou o pedido: a resposta não tem mais destino.
        if(/permission-denied|not-found|invalid-argument/.test(String(erro?.code||'')))s.pendentes.delete(id);
        else if((resposta.tentativas=(resposta.tentativas||0)+1)>=6)s.pendentes.delete(id);
      }
    }
  }finally{s.reenviando=false;}
}
async function emLote(s,entrada,conferir){
  const passos=entrada.passos;
  if(!passos.length||passos.length>MAX_PASSOS)throw Error('Um lote tem de 1 a '+MAX_PASSOS+' passos.');
  const capturas=passos.filter(p=>p&&p.acao==='capturar').length;
  if(capturas>2)throw Error('No máximo duas capturas por lote.');
  const saida=[];
  for(const passo of passos){
    conferir();
    try{saida.push({ok:true,acao:String(passo?.acao||''),resultado:await umaAcao(s,passo,conferir,capturas)});}
    catch(erro){
      saida.push({ok:false,acao:String(passo?.acao||''),resultado:recusa(erro)});
      if(entrada.continuar!==true)break;
    }
    await pausa(60);
  }
  return {passos:saida};
}
function numero(v,nome){
  const n=typeof v==='string'?Number(v.replace(',','.')):Number(v);
  if(v==null||v===''||!Number.isFinite(n))throw Error('Informe '+nome+'.');
  return n;
}
function texto(v,nome,max){
  if(v==null)throw Error('Informe '+nome+'.');
  return String(v).slice(0,max||200);
}
/* Só chega ao operador o que ele espera receber, com os tipos certos. */
function paraOOperador(a){
  const acao=a.acao,e={acao};
  if(acao==='interface'||acao==='comandos'){
    e.filtro=String(a.filtro==null?'':a.filtro).slice(0,200);
    const inicio=Math.floor(Number(a.inicio));e.inicio=Number.isFinite(inicio)&&inicio>0?inicio:0;
  }else if(acao==='comando'){
    e.alvo=texto(a.alvo,'o alvo');
    // Função nativa do conector (funcoesGeoMine): os parâmetros seguem em JSON, como o operador espera.
    if(e.alvo.startsWith('funcao:'))e.valor=typeof a.valor==='string'?a.valor.slice(0,20000):JSON.stringify(a.parametros==null?{}:a.parametros).slice(0,20000);
  }else if(acao==='acionar')e.alvo=texto(a.alvo,'o alvo');
  else if(acao==='preencher'){e.alvo=texto(a.alvo,'o alvo');e.valor=texto(a.valor,'o valor',20000);}
  else if(acao==='tecla'){e.valor=texto(a.valor,'a tecla',40);if(a.alvo!=null)e.alvo=texto(a.alvo,'o alvo');}
  else if(acao==='gesto'||acao==='mapa'){
    e.x=numero(a.x,'x');e.y=numero(a.y,'y');e.gesto=a.gesto==null?'toque':String(a.gesto);
    if(!GESTOS.includes(e.gesto))throw Error('Gesto desconhecido.');
    if(e.gesto==='arrastar'){e.ateX=numero(a.ateX,'ateX');e.ateY=numero(a.ateY,'ateY');}
  }else if(acao==='rolar'){e.x=numero(a.x,'x');e.y=numero(a.y,'y');e.valor=String(numero(a.valor,'o deslocamento'));}
  return e;
}
function estadoDaTela(){
  const aviso=document.getElementById('toast');
  return {projeto:projetoAtual(),nome:nomeDoProjeto(),vista:S._view,aba:typeof RIB_CAT_ATUAL==='string'?RIB_CAT_ATUAL:null,crs:S.workCRS||null,
    largura:innerWidth,altura:innerHeight,visivel:!document.hidden,carregando:carregando(),
    textoDoCarregamento:carregando()?String(document.getElementById('loadTxt')?.textContent||'').slice(0,200):null,
    aviso:aviso&&aviso.classList.contains('show')?String(aviso.textContent||'').slice(0,400):null,
    alteracoesNaoSalvas:!!root.GeoMineSessionAutosave?.state?.dirty,camadas:(S.layers?.length||0)+(S.rasters?.length||0),
    comandosPorCodigo:codigoPermitido(),...(sessao?.codigoRecusado?{codigoRecusado:true}:null)};
}
function registro(a){
  const n=Math.max(1,Math.min(200,Math.floor(Number(a.linhas))||20));
  const linhas=typeof CMD==='object'&&Array.isArray(CMD.linhas)?CMD.linhas.slice(-n):[];
  return {linhas:linhas.map(l=>({hora:l.hh,tipo:l.tipo,texto:String(l.msg).slice(0,600)}))};
}
function ler(s,a){
  const op=s.executar,max=Math.max(200,Math.min(60000,Math.floor(Number(a.max))||6000));
  const limpo=t=>String(t||'').replace(/[ \t ]+/g,' ').replace(/\s*\n\s*/g,'\n').trim();
  const umElemento=el=>{
    if(!el||!op.visivel(el)||!op.permitido(el))throw Error('Elemento inacessível.');
    const campo=el.matches('input,textarea,select');
    const conteudo=campo?(el.type==='checkbox'||el.type==='radio'?String(el.checked):el.tagName==='SELECT'?(el.selectedOptions[0]?.text||''):el.value):el.innerText;
    const inteiro=limpo(conteudo);
    return {id:el.id||null,tipo:el.tagName.toLowerCase(),texto:inteiro.slice(0,max),cortado:inteiro.length>max};
  };
  if(a.id!=null)return umElemento(document.getElementById(String(a.id)));
  if(a.alvo!=null)return umElemento(op.alvo(String(a.alvo)));
  if(a.x!=null||a.y!=null){
    const x=numero(a.x,'x'),y=numero(a.y,'y');
    if(x<0||y<0||x>=innerWidth||y>=innerHeight)throw Error('Ponto fora da janela do GeoMine.');
    let el=document.elementFromPoint(x,y);
    while(el&&el!==document.body&&limpo(el.innerText).length<2)el=el.parentElement;
    return umElemento(el);
  }
  // Sem alvo: o que está em destaque na tela (aviso, carregamento e janelas abertas).
  const destaques=[];
  for(const el of document.querySelectorAll('dialog[open],[role=dialog],.modal.on,.gmp-window,.feat-menu')){
    if(!op.visivel(el)||!op.permitido(el))continue;
    const t=limpo(el.innerText);if(t)destaques.push({id:el.id||null,texto:t.slice(0,Math.min(max,2500)),cortado:t.length>Math.min(max,2500)});
    if(destaques.length>=6)break;
  }
  return {...estadoDaTela(),destaques};
}
async function esperar(a,conferir){
  const ms=Math.max(0,Math.min(MAX_ESPERA_MS,Math.floor(Number(a.ms))||0)),inicio=performance.now();
  if(a.livre===true){
    // "Livre" = sem carregamento na tela por 400 ms seguidos.
    let calmo=0;
    while(performance.now()-inicio<ms){
      conferir();
      calmo=carregando()?0:calmo+100;
      if(calmo>=400)break;
      await pausa(100);
    }
  }else{
    while(performance.now()-inicio<ms){conferir();await pausa(Math.min(250,ms-(performance.now()-inicio)));}
  }
  return {esperou:Math.round(performance.now()-inicio),carregando:carregando()};
}
/* ---------- comandos por código ----------
   O pedido traz o corpo de uma função assíncrona que recebe (gm, dados):
     gm.dados      o mesmo valor de "dados"
     gm.pausa(ms)  espera; gm.livre(ms) espera o GeoMine terminar o que está carregando
                   (as duas lançam como gm.conferir)
     gm.conferir() lança se a sessão acabou ou o tempo do comando venceu (para laços longos)
     gm.log(...)   anotação devolvida em "notas"
     gm.estado()   o mesmo da ação "estado"; gm.resumo() o resumo do projeto
   O que ela devolve volta em "resultado" (precisa ser JSON). Junto vão as
   janelas do navegador respondidas, as linhas novas da caixa de comandos (os
   avisos do GeoMine passam por lá) e os erros da página durante o comando. */
function janelasDaPagina(){
  const lista=[root];
  for(const w of lista){
    let quadros=[];
    try{quadros=Array.from(w.document.querySelectorAll('iframe'));}catch(_){}
    for(const f of quadros){try{const c=f.contentWindow;if(c&&c.document&&!lista.includes(c))lista.push(c);}catch(_){}}
  }
  return lista;
}
function textoSeguro(v){
  if(typeof v==='string')return v;
  try{const t=JSON.stringify(v);return t===undefined?String(v):t;}catch(_){return String(v);}
}
let codigoEmCurso=false;
async function rodarCodigo(a,conferir){
  const codigo=typeof a.codigo==='string'?a.codigo:'';
  if(!codigo.trim())throw Error('Informe o código do comando.');
  const limite=Math.max(1000,Math.min(CODIGO_MAX_MS,Math.floor(Number(a.limiteMs))||CODIGO_PADRAO_MS));
  // Um de cada vez, mesmo de sessões diferentes: dois trocariam as janelas do navegador um por cima do outro.
  if(codigoEmCurso)throw Error('Ainda há um comando por código anterior rodando no GeoMine. Espere ele terminar e repita.');
  let funcao;
  try{funcao=new FuncaoAssincrona('gm','dados',codigo);}
  catch(erro){throw Error('Código com erro de sintaxe: '+String(erro?.message||erro).slice(0,300));}
  const respostas=Array.isArray(a.dialogos)?a.dialogos.slice(0,40):[],dialogos=[],notas=[],erros=[];
  const temRegistro=typeof CMD==='object'&&Array.isArray(CMD.linhas),marco=temRegistro?CMD.linhas.at(-1):null,inicio=performance.now();
  let vencido=false,relogio=0;
  const vivo=()=>{conferir();if(vencido)throw Error('Tempo do comando esgotado.');};
  const vale=()=>{try{vivo();return true;}catch(_){return false;}};
  const anota=(tipo,mensagem,resposta)=>{
    if(dialogos.length<60)dialogos.push({tipo,texto:String(mensagem==null?'':mensagem).slice(0,400),...(resposta===undefined?null:{resposta})});
  };
  // As janelas do navegador travariam a página à espera de um toque: respondem pelo que veio no pedido.
  const trocas=janelasDaPagina().map(w=>{
    const antes={w,alert:w.alert,confirm:w.confirm,prompt:w.prompt};
    try{
      // Encerrada a sessão (ou trocado o projeto), quem está perguntando é a pessoa: a janela é a dela.
      w.alert=m=>{if(!vale())return antes.alert.call(w,m);anota('alert',m);};
      w.confirm=m=>{if(!vale())return antes.confirm.call(w,m);const r=respostas.length?respostas.shift()===true:false;anota('confirm',m,r);return r;};
      w.prompt=(m,padrao)=>{
        if(!vale())return antes.prompt.call(w,m,padrao);
        const v=respostas.length?respostas.shift():null,r=v==null||v===false?null:v===true?String(padrao==null?'':padrao):String(v);
        anota('prompt',m,r);return r;
      };
    }catch(_){}
    return antes;
  });
  const aoErro=e=>{if(erros.length<20)erros.push(String(e?.message||e?.reason?.message||e?.reason||'erro').slice(0,300));};
  root.addEventListener('error',aoErro);root.addEventListener('unhandledrejection',aoErro);
  const gm={dados:a.dados,conferir:vivo,
    pausa:async ms=>{
      const fim=performance.now()+Math.max(0,Number(ms)||0);
      do{vivo();await pausa(Math.min(250,Math.max(0,fim-performance.now())));}while(performance.now()<fim);
      vivo();
    },
    livre:async ms=>!(await esperar({ms:ms==null?30000:ms,livre:true},vivo)).carregando,
    log:(...partes)=>{if(notas.length<200)notas.push(partes.map(textoSeguro).join(' ').slice(0,600));},
    estado:estadoDaTela,resumo:()=>resumoProjetoMcp()};
  let valor,falha=null;
  codigoEmCurso=true;
  try{
    valor=await Promise.race([Promise.resolve().then(()=>funcao.call(root,gm,a.dados)),
      new Promise((_,recusar)=>{relogio=setTimeout(()=>{
        vencido=true;
        recusar(Error('O comando não terminou em '+Math.round(limite/1000)+' s. Ele pode continuar rodando no GeoMine: confira o estado antes de repetir.'));
      },limite);})]);
  }catch(erro){falha=erro||Error('falha sem mensagem');}
  finally{
    codigoEmCurso=false;clearTimeout(relogio);
    root.removeEventListener('error',aoErro);root.removeEventListener('unhandledrejection',aoErro);
    for(const t of trocas)for(const k of ['alert','confirm','prompt'])try{t.w[k]=t[k];}catch(_){}
  }
  const extras={ms:Math.round(performance.now()-inicio)};
  if(dialogos.length)extras.dialogos=dialogos;
  if(notas.length)extras.notas=notas;
  if(temRegistro){
    const novas=CMD.linhas.slice(marco?CMD.linhas.lastIndexOf(marco)+1:0).slice(-60);
    if(novas.length)extras.registro=novas.map(l=>({tipo:l.tipo,texto:String(l.msg).slice(0,400)}));
  }
  if(erros.length)extras.erros=erros;
  if(falha){
    const pilha=String(falha.stack||'').split('\n').slice(0,6).join('\n').slice(0,900);
    throw Object.assign(Error('O comando falhou: '+String(falha.message||falha).slice(0,400)),{detalhes:{...extras,...(pilha?{pilha}:null)}});
  }
  let limpo;
  try{const t=JSON.stringify(valor);limpo=t===undefined?null:JSON.parse(t);}
  catch(erro){throw Object.assign(Error('O resultado do comando não pôde ser lido (precisa ser JSON): '+String(erro?.message||erro).slice(0,200)),{detalhes:extras});}
  return {resultado:limpo,...extras};
}
function executarCodigo(s,a,conferir){
  const descricao=String(a.descricao==null?'':a.descricao).replace(/\s+/g,' ').trim().slice(0,160);
  if(!descricao)throw Error('Informe a descrição do comando: é ela que a pessoa vê na caixa de comandos.');
  if(typeof a.codigo!=='string'||!a.codigo.trim())throw Error('Informe o código do comando.');
  if(!codigoPermitido()){
    if(s.codigoRecusado)throw Object.assign(Error('A pessoa não permitiu comandos por código nesta sessão. Ela pode ligar em Compartilhar com Claude › Permitir comandos por código.'),{detalhes:{permissao:'recusada'}});
    perguntar(s,descricao);
    throw Object.assign(Error('Comandos por código ainda não foram permitidos neste aparelho. A pergunta está na tela do GeoMine: repita o pedido depois que a pessoa tocar em Permitir.'),{detalhes:{permissao:'pedida'}});
  }
  return rodarCodigo(a,conferir);
}
/* ---------- captura ----------
   A imagem é o que o Claude enxerga do GeoMine. Usa o mesmo html2canvas e as
   mesmas proteções do conector do ChatGPT (portão, painéis de compartilhamento
   e senhas ficam fora), com três diferenças: lado maior de até 1568 px, recorte
   ampliado de uma região e duas correções feitas só na cópia que o html2canvas
   desenha — os ícones da faixa e a barra inferior saíam errados. */
function prepararCopia(doc){
  const janela=doc.defaultView;
  /* O html2canvas mede cada elemento com style.transform='none'. Uma regra com
     !important (os ícones da faixa) resiste a isso e a transformação acaba
     aplicada duas vezes; na cópia a regra perde a prioridade. */
  const soltar=regras=>{
    for(const regra of regras){
      try{
        if(regra.style&&regra.style.getPropertyPriority('transform')==='important')
          regra.style.setProperty('transform',regra.style.getPropertyValue('transform'),'');
      }catch(_){}
      try{if(regra.cssRules&&regra.cssRules.length)soltar(regra.cssRules);}catch(_){}
    }
  };
  for(const folha of doc.styleSheets){try{soltar(folha.cssRules);}catch(_){}}
  /* O html2canvas corta um elemento fixo pelo painel com overflow:hidden em que
     ele está (a barra inferior fica dentro de #main). Na cópia o elemento passa
     a ser filho direto de <body>: fixo é relativo à janela, a posição não muda.
     Se o estilo dependia do lugar e o retângulo mudou, ele volta para onde estava. */
  const fixos=[];
  for(const el of doc.body.querySelectorAll('*')){
    if(janela.getComputedStyle(el).position!=='fixed'||el.parentElement===doc.body)continue;
    for(let pai=el.parentElement;pai&&pai!==doc.body;pai=pai.parentElement){
      const e=janela.getComputedStyle(pai);
      if(e.position==='fixed')break;
      if(e.position!=='static'&&(e.overflowX!=='visible'||e.overflowY!=='visible')){fixos.push(el);break;}
    }
  }
  for(const el of fixos){
    const antes=el.getBoundingClientRect(),pai=el.parentNode,vizinho=el.nextSibling;
    if(!antes.width||!antes.height)continue;
    doc.body.appendChild(el);
    const depois=el.getBoundingClientRect();
    if(Math.abs(antes.left-depois.left)>1||Math.abs(antes.top-depois.top)>1||Math.abs(antes.width-depois.width)>1||Math.abs(antes.height-depois.height)>1)
      pai.insertBefore(el,vizinho);
  }
}
/* Um desenho WebGL (Visão 3D e os outros visualizadores 3D) só pode ser copiado
   logo depois de desenhado; fora dessa hora a cópia sai preta. Devolve a foto
   de cada tela WebGL visível, para entrar na cópia que o html2canvas desenha. */
async function fotografarWebGL(op){
  const telas=[];
  for(const tela of document.querySelectorAll('canvas')){
    if(!op.visivel(tela)||tela.width<8||tela.height<8)continue;
    try{
      if(tela.getContext('2d'))continue;         // tela comum: o html2canvas copia sozinho
      const gl=tela.getContext('webgl2')||tela.getContext('webgl');
      if(gl)telas.push({tela,fixa:!!gl.getContextAttributes()?.preserveDrawingBuffer,foto:null});
    }catch(_){}
  }
  if(!telas.length)return telas;
  const copiar=tela=>{
    const c=document.createElement('canvas');c.width=tela.width;c.height=tela.height;
    c.getContext('2d').drawImage(tela,0,0);return c;
  };
  const vazia=c=>{
    const m=document.createElement('canvas');m.width=m.height=24;
    const x=m.getContext('2d',{willReadFrequently:true});x.drawImage(c,0,0,24,24);
    const d=x.getImageData(0,0,24,24).data;
    for(let i=0;i<d.length;i+=4)if(d[i+3]&&(d[i]|d[i+1]|d[i+2]))return false;
    return true;
  };
  // A Visão 3D principal é redesenhada agora mesmo e copiada no mesmo instante.
  try{
    if(typeof V3==='object'&&V3&&V3.ren&&V3.scene&&V3.cam){
      const principal=telas.find(t=>t.tela===V3.ren.domElement);
      if(principal){V3.ren.render(V3.scene,V3.cam);principal.foto=copiar(principal.tela);}
    }
  }catch(_){}
  for(const t of telas)if(!t.foto&&t.fixa)try{t.foto=copiar(t.tela);}catch(_){}
  // As outras são copiadas ao fim de um quadro de animação, depois de o visualizador ter desenhado.
  for(let quadro=0;quadro<10&&!document.hidden&&telas.some(t=>!t.foto);quadro++){
    await Promise.race([new Promise(pronto=>setTimeout(()=>requestAnimationFrame(pronto),0)),pausa(150)]);
    for(const t of telas)if(!t.foto)try{const c=copiar(t.tela);if(!vazia(c))t.foto=c;}catch(_){}
  }
  return telas.filter(t=>t.foto);
}
async function capturar(s,a,conferir,partilha){
  const op=s.executar;
  if(typeof html2canvas!=='function')throw Error('Captura indisponível nesta versão.');
  if(op.documentos().some(({doc})=>Array.from(doc.querySelectorAll('input[type=password]')).some(op.visivel)))
    throw Error('Conclua o acesso à conta no aparelho antes de capturar o GeoMine.');
  let x=0,y=0,largura=innerWidth,altura=innerHeight;
  const recorte=a.regiao!=null;
  if(recorte){
    const r=a.regiao;
    if(!r||typeof r!=='object')throw Error('Informe a região como x, y, largura e altura.');
    x=Math.max(0,Math.floor(numero(r.x,'x')));y=Math.max(0,Math.floor(numero(r.y,'y')));
    largura=Math.min(innerWidth-x,Math.ceil(numero(r.largura,'a largura')));altura=Math.min(innerHeight-y,Math.ceil(numero(r.altura,'a altura')));
    if(largura<8||altura<8)throw Error('Região fora da janela do GeoMine ou pequena demais.');
  }
  // Janela inteira: até 1568 px no lado maior (2× no máximo). Região: ampliada até 3×, para ler letra miúda.
  const escala=Math.min(recorte?CAPTURA_AMPLIA:2,CAPTURA_LADO/Math.max(largura,altura));
  const fotos=await fotografarWebGL(op);
  conferir();
  fotos.forEach((f,k)=>f.tela.setAttribute('data-gm-claude-foto',String(k)));
  let tela;
  try{
    tela=await html2canvas(document.body,{scale:escala,width:largura,height:altura,x:scrollX+x,y:scrollY+y,
      windowWidth:innerWidth,windowHeight:innerHeight,logging:false,allowTaint:false,useCORS:true,imageTimeout:2500,backgroundColor:'#ffffff',
      ignoreElements:el=>el.matches?.(op.protegido)||el.tagName==='NOSCRIPT',
      onclone:doc=>{
        prepararCopia(doc);
        fotos.forEach((f,k)=>{
          try{
            const copia=doc.querySelector('canvas[data-gm-claude-foto="'+k+'"]');
            if(copia)copia.getContext('2d')?.drawImage(f.foto,0,0,copia.width,copia.height);
          }catch(_){}
        });
      }});
  }finally{
    fotos.forEach(f=>f.tela.removeAttribute('data-gm-claude-foto'));
  }
  conferir();
  // A resposta inteira tem de caber num documento do banco: a qualidade cede antes do tamanho.
  const teto=Math.floor(CAPTURA_MAX/Math.max(1,partilha||1));
  let dados='',qualidade=0,quadro=tela;
  for(let volta=0;volta<3&&!dados;volta++){
    for(const q of CAPTURA_QUALIDADES){
      const d=quadro.toDataURL('image/jpeg',q);
      if(d.length<=teto){dados=d;qualidade=q;break;}
    }
    if(!dados){
      const menor=document.createElement('canvas');
      menor.width=Math.max(1,Math.round(quadro.width*.72));menor.height=Math.max(1,Math.round(quadro.height*.72));
      menor.getContext('2d').drawImage(quadro,0,0,menor.width,menor.height);
      quadro=menor;
    }
  }
  if(!dados)throw Error('Vista muito grande para a captura.');
  return {mimeType:'image/jpeg',imagem:dados.split(',')[1],larguraJanela:innerWidth,alturaJanela:innerHeight,
    larguraImagem:quadro.width,alturaImagem:quadro.height,regiao:{x,y,largura,altura},
    escala:Math.round(quadro.width/largura*1000)/1000,qualidade};
}
async function umaAcao(s,a,conferir,capturasNoLote){
  if(!a||typeof a!=='object'||Array.isArray(a)||typeof a.acao!=='string')throw Error('Pedido inválido.');
  conferir();
  switch(a.acao){
    case 'capturar':return capturar(s,a,conferir,capturasNoLote);
    case 'resumo':return resumoProjetoMcp();
    case 'estado':return estadoDaTela();
    case 'registro':return registro(a);
    case 'ler':return ler(s,a);
    case 'esperar':return esperar(a,conferir);
    case 'executar':return executarCodigo(s,a,conferir);
    case 'encerrar':return {encerrado:true};
  }
  if(!ACOES_DO_OPERADOR.includes(a.acao))throw Error('Ação desconhecida.');
  if(a.acao==='tecla'&&a.alvo==null){
    /* Sem alvo, a tecla vai para o foco. Logo depois de compartilhar o foco ainda
       está no botão que a pessoa tocou (ou no portão de login, já fechado), fora
       do alcance do operador: a tecla então vai para a janela do GeoMine. Campo
       protegido que esteja visível (uma senha) continua recusando a tecla. */
    const foco=document.activeElement;
    if(foco&&foco!==document.body&&foco.tagName!=='IFRAME'&&(!s.executar.visivel(foco)||foco.closest('#gmClaudeComando,#gmMcpComando,#gmMcpClaudeComando,#gmClaudeCompartilhar,#gmMcpCompartilhar,#gmMcpClaude')))
      try{foco.blur();}catch(_){}
  }
  const resultado=await s.executar(paraOOperador(a),conferir);
  // O Claude deste computador não tem o código à mão: recebe o que cada função nativa faz e os parâmetros dela.
  if(a.acao==='comandos'&&s.local)resultado.funcoes=root.GeoMineOperador.funcoes;
  if(a.acao==='atualizar'){try{resultado.resumo=resumoProjetoMcp();}catch(erro){resultado.aviso=String(erro?.message||erro).slice(0,300);}}
  return resultado;
}

/* ---------- ciclo de vida ---------- */
function boot(){
  if(!document.getElementById('gmClaudeEstadoIcone')){
    const resumo=document.createElement('span');resumo.id='gmClaudeEstadoIcone';resumo.hidden=true;resumo.textContent='Compartilhamento inativo.';
    document.body.appendChild(resumo);
  }
  // Um painel de compartilhamento de cada vez: abrir o do ChatGPT recolhe este.
  document.addEventListener('click',e=>{if(box&&!box.hidden&&e.target?.closest?.('#gmMcpComando'))box.hidden=true;},true);
  root.addEventListener('offline',()=>{if(sessao&&!sessao.local){marcas();estado('Sem conexão com a internet.');}});
  root.addEventListener('online',()=>{const s=sessao;if(s){escutar(s);void bater(s);}});
  document.addEventListener('visibilitychange',()=>{const s=sessao;if(s&&!document.hidden){if(!s.local||s.emExecucao)void manterTelaAcesa(s);void bater(s);}});
  root.addEventListener('pagehide',e=>{if(sessao&&!e.persisted)encerrar('Controle encerrado.',{calado:true});});
  // A permissão dos comandos por código vale para o aparelho: outra aba pode ter ligado ou desligado.
  root.addEventListener('storage',e=>{if(e.key===CODIGO_CHAVE){codigoNaMemoria=e.newValue==='1';if(codigoNaMemoria)fecharPergunta();marcas();}});
}
/* "ensaiar" roda um comando por código nesta página, sem sessão: é o mesmo
   executor do canal, para os testes e para ensaiar um comando numa cópia local
   (tools/ensaiar_comando.cjs) antes de mandá-lo ao aparelho da pessoa. */
root.GeoMineClaude={abrir,conectarLocal,get local(){return sessao?.local||null;},encerrar:motivo=>encerrar(motivo||'Controle encerrado neste aparelho.'),
  ensaiar:a=>rodarCodigo(a&&typeof a==='object'?a:{},()=>{}).then(r=>({ok:true,...r}),erro=>({ok:false,...recusa(erro)})),
  get state(){const s=sessao;return s?{ativa:conectada(s),codigo:s.codigo,projeto:s.projeto,local:!!s.local,operando:estaOperando(s),fila:s.fila.length,pendentes:s.pendentes.size,comandosPorCodigo:codigoPermitido()}:{ativa:false,comandosPorCodigo:codigoPermitido()};}};
if(document.body)boot();else document.addEventListener('DOMContentLoaded',boot,{once:true});
})(window);
