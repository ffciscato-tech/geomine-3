# GeoMine — instruções de trabalho

GIS web da CCM, publicado em https://geomine-3.web.app/ (projeto Firebase
`geomine-3`). Leia o `README.md` para a organização do código e os requisitos
permanentes.

- **Idioma:** responda sempre em português.
- **Fonte do código:** este repositório é a versão de referência. A pasta
  `GeoMine/atual` do Google Drive ficou desatualizada em 12/11/2026 e não deve
  ser usada para publicar.
- **Editar:** só arquivos dentro de `src/` (e `web/` para o portão de login).
  `dist/` e `public/index.html` são gerados.
- **Montar:** `python3 -I -X utf8 tools/build.py` e
  `python3 -I -X utf8 tools/preparar_hosting.py`.
- **Testar:** abra `dist/GeoMine.html` por um servidor local com Playwright
  (emulação de iPad e desktop, temas claro e escuro) antes de publicar. O login
  Google não funciona fora do site oficial; `dist/` não tem o portão de login.
- **Publicar:** o usuário autorizou em 12/11/2026 publicar direto no site
  oficial toda correção ou melhoria que ele pedir, depois de testada, avisando
  o que foi publicado. Antes de publicar, confirme que o site ainda corresponde
  ao `publishedSha256` de `CURRENT_RELEASE.json`; se não corresponder, pare e
  avise. Use `tools/publicar_pagina.py --live` (troca só a página e conserva os
  outros arquivos do site; `publicar_firebase.py --live` apagaria os que não
  estão em `public/`) e depois `tools/registrar_publicacao.py`. Mudanças que o
  usuário não pediu continuam exigindo confirmação.
- **Projeto alterado a pedido:** preserve o `projectId`, grave o arquivo novo na
  mesma pasta do Drive e entregue também pelo banco do GeoMine com
  `tools/enviar_atualizacao_projeto.py --live` (ver "Entrega pelo banco do
  GeoMine" no `README.md`), para a versão nova aparecer ao atualizar a página.
- **Operar o GeoMine do usuário:** quando ele tocar em INÍCIO › Compartilhar
  com Claude (ícone ao lado do "Compartilhar com ChatGPT"), opere a tela dele
  com `tools/operar_geomine.py --credencial <chave>` (`sessoes`, `capturar`,
  `interface`, `comando`, `acionar`, `preencher`, `lote`…; ver "Compartilhar com
  Claude" no `README.md`). Olhe a tela (`capturar`) antes de agir e depois de
  cada passo que a muda, faça só o que ele pediu e avise o que foi feito. O
  GeoMine precisa estar visível no aparelho dele.
- **Comandos por código:** para tarefas de vários passos prefira
  `operar_geomine.py executar SCRIPT.js` (um pedido só, resultado em JSON, sem
  toque a toque) ou `funcao NOME '{…}'` (funções nativas). O script roda na
  página dele com tudo o que ela alcança: ensaie antes numa cópia local do
  projeto com `tools/ensaiar_comando.cjs`, dê uma descrição clara (ele a vê no
  aparelho e precisa permitir no primeiro comando), comece por leitura
  (`tools/receitas/inventario.js`), não salve nem apague nada que ele não tenha
  pedido e confira o resultado antes de avisar que ficou pronto.
- **Segredos:** nunca grave chaves, tokens ou senhas no repositório, em
  relatórios ou em logs, nem peça que sejam colados no chat.
