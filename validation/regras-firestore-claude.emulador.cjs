// Testa no emulador as regras de claudeSessions (controle ao vivo pelo Claude):
// só o dono cria, renova e encerra a própria sessão; pedido só pela conta de serviço;
// resposta só do dono e só para pedido existente; ninguém de fora lê nem grava.
//
//   firebase emulators:start --only firestore --project demo-geomine     (porta 8085, com firestore.rules)
//   node validation/regras-firestore-claude.emulador.cjs
const crypto = require('crypto');
const RAIZ = 'http://127.0.0.1:8085/v1/projects/demo-geomine/databases/(default)/documents';
const NOME = 'projects/demo-geomine/databases/(default)/documents';
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (uid, email, verified = true) => b64({ alg: 'none', typ: 'JWT' }) + '.' + b64({
  sub: uid, user_id: uid, email, email_verified: verified, iss: 'https://securetoken.google.com/demo-geomine',
  aud: 'demo-geomine', iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600,
  firebase: { identities: { email: [email] }, sign_in_provider: 'password' } }) + '.';
const ADMIN = 'owner';

async function req(metodo, caminho, tok, corpo) {
  const r = await fetch(RAIZ + caminho, { method: metodo, headers: { ...(tok ? { Authorization: 'Bearer ' + tok } : {}), 'Content-Type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined });
  let body = null; try { body = await r.json(); } catch (_) {}
  return { status: r.status, body };
}
const texto = v => ({ stringValue: v });
// Gravação como o SDK do navegador faz: campos + carimbos do servidor, no mesmo ato.
const commit = (tok, writes) => req('POST', ':commit', tok, { writes });
const doc = caminho => NOME + caminho;
const carimbos = campos => campos.map(c => ({ fieldPath: c, setToServerValue: 'REQUEST_TIME' }));

function sessao(uid, extra = {}) {
  return { uid: texto(uid), perfil: texto('geomine-claude/1'), codigo: texto('K7M2QX'), projeto: texto('gm_teste_claude'),
    nome: texto('Projeto de teste'), aparelho: texto('iPad · Safari · 1194×834'), operando: { booleanValue: false }, ...extra };
}
const criaSessao = (tok, id, campos) => commit(tok, [{ update: { name: doc('/claudeSessions/' + id), fields: campos },
  updateTransforms: carimbos(['criadaEm', 'vistaEm']), currentDocument: { exists: false } }]);
const bate = (tok, id, campos, mascara = ['operando']) => commit(tok, [{ update: { name: doc('/claudeSessions/' + id), fields: campos },
  updateMask: { fieldPaths: mascara }, updateTransforms: carimbos(['vistaEm']), currentDocument: { exists: true } }]);
const responde = (tok, id, pedido, campos = { ok: { booleanValue: true }, resultado: texto('{"ok":1}'), ms: { integerValue: '12' } }, apagaPedido = true) => commit(tok, [
  { update: { name: doc('/claudeSessions/' + id + '/respostas/' + pedido), fields: campos }, updateTransforms: carimbos(['em']) },
  ...(apagaPedido ? [{ delete: doc('/claudeSessions/' + id + '/pedidos/' + pedido) }] : [])]);
const pedido = n => ({ fields: { n: { integerValue: String(n) }, criadoEm: { integerValue: String(Date.now()) }, validadeMs: { integerValue: '45000' }, entrada: texto('{"acao":"estado"}') } });

(async () => {
  const dono = token('u1', 'Dono@ccmeng.net'), colega = token('u2', 'colega@ccmeng.net'), fora = token('u3', 'dono@gmail.com'), naoVerif = token('u1', 'dono@ccmeng.net', false);
  const id = crypto.randomUUID(), outra = crypto.randomUUID(), doColega = crypto.randomUUID();
  const casos = [];
  const caso = (nome, esperado, r) => casos.push([nome, esperado, r]);

  caso('sem login não cria sessão', 403, await criaSessao(null, outra, sessao('u1')));
  caso('conta de fora (@gmail) não cria sessão', 403, await criaSessao(fora, outra, sessao('u3')));
  caso('e-mail não verificado não cria sessão', 403, await criaSessao(naoVerif, outra, sessao('u1')));
  caso('dono não cria sessão em nome de outro uid', 403, await criaSessao(dono, outra, sessao('u2')));
  caso('código fora do padrão é recusado', 403, await criaSessao(dono, outra, sessao('u1', { codigo: texto('abc') })));
  caso('perfil desconhecido é recusado', 403, await criaSessao(dono, outra, sessao('u1', { perfil: texto('outro/1') })));
  caso('campo a mais (e-mail) é recusado', 403, await criaSessao(dono, outra, sessao('u1', { email: texto('dono@ccmeng.net') })));
  caso('id de sessão fora do padrão é recusado', 403, await criaSessao(dono, 'sessao-curta', sessao('u1')));
  caso('sessão sem carimbo do servidor é recusada', 403, await req('PATCH', '/claudeSessions/' + outra, dono, { fields: { ...sessao('u1'), criadaEm: { timestampValue: '2026-01-01T00:00:00Z' }, vistaEm: { timestampValue: '2026-01-01T00:00:00Z' } } }));
  caso('dono cria a própria sessão', 200, await criaSessao(dono, id, sessao('u1')));
  caso('colega cria a sessão dele', 200, await criaSessao(colega, doColega, sessao('u2')));

  caso('dono lê a própria sessão', 200, await req('GET', '/claudeSessions/' + id, dono));
  caso('colega não lê a sessão de outro', 403, await req('GET', '/claudeSessions/' + id, colega));
  caso('conta de fora não lê a sessão', 403, await req('GET', '/claudeSessions/' + id, fora));
  caso('sem login não lê a sessão', 403, await req('GET', '/claudeSessions/' + id, null));
  caso('ninguém lista as sessões', 403, await req('GET', '/claudeSessions', dono));

  caso('dono renova o sinal de vida', 200, await bate(dono, id, { operando: { booleanValue: true } }));
  caso('dono não troca o projeto da sessão', 403, await bate(dono, id, { projeto: texto('gm_outro') }, ['projeto']));
  caso('dono não troca o código da sessão', 403, await bate(dono, id, { codigo: texto('ZZZZZZ') }, ['codigo']));
  caso('dono não passa a sessão para outro uid', 403, await bate(dono, id, { uid: texto('u2') }, ['uid']));
  caso('colega não renova a sessão de outro', 403, await bate(colega, id, { operando: { booleanValue: false } }));

  caso('dono NÃO cria pedido (só a conta de serviço)', 403, await req('POST', '/claudeSessions/' + id + '/pedidos?documentId=p0000000000001aaaaaa', dono, pedido(1)));
  caso('colega não cria pedido na sessão de outro', 403, await req('POST', '/claudeSessions/' + id + '/pedidos?documentId=p0000000000001bbbbbb', colega, pedido(1)));
  caso('sem login não cria pedido', 403, await req('POST', '/claudeSessions/' + id + '/pedidos?documentId=p0000000000001cccccc', null, pedido(1)));
  caso('conta de serviço cria o pedido', 200, await req('POST', '/claudeSessions/' + id + '/pedidos?documentId=p0000000000002aaaaaa', ADMIN, pedido(2)));
  caso('conta de serviço cria outro pedido', 200, await req('POST', '/claudeSessions/' + id + '/pedidos?documentId=p0000000000003aaaaaa', ADMIN, pedido(3)));
  caso('dono lista os pedidos da própria sessão', 200, await req('GET', '/claudeSessions/' + id + '/pedidos', dono));
  caso('dono lê um pedido', 200, await req('GET', '/claudeSessions/' + id + '/pedidos/p0000000000002aaaaaa', dono));
  caso('colega não lista os pedidos de outro', 403, await req('GET', '/claudeSessions/' + id + '/pedidos', colega));
  caso('colega não lê pedido de outro', 403, await req('GET', '/claudeSessions/' + id + '/pedidos/p0000000000002aaaaaa', colega));
  caso('dono não altera o pedido', 403, await req('PATCH', '/claudeSessions/' + id + '/pedidos/p0000000000002aaaaaa', dono, pedido(9)));

  caso('colega não responde pedido de outro', 403, await responde(colega, id, 'p0000000000002aaaaaa'));
  caso('resposta sem pedido correspondente é recusada', 403, await responde(dono, id, 'p0000000000009zzzzzz', undefined, false));
  caso('resposta com campo a mais é recusada', 403, await responde(dono, id, 'p0000000000002aaaaaa', { ok: { booleanValue: true }, resultado: texto('{}'), ms: { integerValue: '1' }, extra: texto('x') }));
  caso('resposta com resultado que não é texto é recusada', 403, await responde(dono, id, 'p0000000000002aaaaaa', { ok: { booleanValue: true }, resultado: { integerValue: '1' }, ms: { integerValue: '1' } }));
  caso('dono responde e retira o pedido no mesmo ato', 200, await responde(dono, id, 'p0000000000002aaaaaa'));
  caso('o pedido respondido saiu da fila', 404, await req('GET', '/claudeSessions/' + id + '/pedidos/p0000000000002aaaaaa', ADMIN));
  caso('conta de serviço lê a resposta', 200, await req('GET', '/claudeSessions/' + id + '/respostas/p0000000000002aaaaaa', ADMIN));
  caso('dono não lê a resposta de volta', 403, await req('GET', '/claudeSessions/' + id + '/respostas/p0000000000002aaaaaa', dono));
  caso('dono não regrava a resposta (o pedido já saiu)', 403, await responde(dono, id, 'p0000000000002aaaaaa', undefined, false));
  caso('dono não apaga a resposta', 403, await req('DELETE', '/claudeSessions/' + id + '/respostas/p0000000000002aaaaaa', dono));
  caso('colega não apaga pedido de outro', 403, await req('DELETE', '/claudeSessions/' + id + '/pedidos/p0000000000003aaaaaa', colega));
  caso('dono descarta um pedido da própria sessão', 200, await req('DELETE', '/claudeSessions/' + id + '/pedidos/p0000000000003aaaaaa', dono));

  caso('colega não encerra a sessão de outro', 403, await req('DELETE', '/claudeSessions/' + id, colega));
  caso('dono encerra a própria sessão', 200, await req('DELETE', '/claudeSessions/' + id, dono));
  caso('sem a sessão, o dono não lista mais os pedidos', 403, await req('GET', '/claudeSessions/' + id + '/pedidos', dono));
  caso('regras antigas continuam: atualização de projeto alheia negada', 403, await req('GET', '/projectUpdates/' + 'a'.repeat(64), fora));
  caso('regras antigas continuam: sala inexistente negada', 403, await req('GET', '/rooms/salaQualquer123', colega));

  // limpeza do que o teste deixou
  await req('DELETE', '/claudeSessions/' + id + '/respostas/p0000000000002aaaaaa', ADMIN);
  await req('DELETE', '/claudeSessions/' + doColega, ADMIN);

  let falhas = 0;
  for (const [nome, esperado, r] of casos) {
    const ok = r.status === esperado; if (!ok) falhas++;
    console.log((ok ? 'ok     ' : 'FALHOU ') + nome + ' → HTTP ' + r.status + (ok ? '' : ' (esperado ' + esperado + ') ' + JSON.stringify(r.body).slice(0, 300)));
  }
  console.log(falhas ? falhas + ' FALHA(S)' : 'todos os ' + casos.length + ' casos passaram');
  process.exit(falhas ? 1 : 0);
})();
