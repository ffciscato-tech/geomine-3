# GeoMine

Código-fonte do GeoMine, o GIS web da CCM publicado em https://geomine-3.web.app/
(projeto Firebase `geomine-3`).

A raiz deste repositório corresponde à versão publicada em 26/12/2026 às 17h04
(horário de Brasília), e a montagem feita a partir daqui reproduz o site byte a
byte:

| Arquivo gerado | SHA-256 |
|---|---|
| `dist/GeoMine.html` | `fe39dc155830fdbdad734bd766d68545a3e9d2c36aa8ca81abb259c4a5c513ce` |
| `public/index.html` | `3b5eec050ca50767e6e66baa3bf1e467c211b5a08c8d99621974d12cada7225c` |

Os mesmos valores estão em `CURRENT_RELEASE.json` (`distSha256` e
`publishedSha256`), junto com o histórico de publicações e validações.

**Aba MODELAGEM.** A antiga ANÁLISES reúne agora o banco de furos, compósitos,
variografia 3D, modelo implícito, modelo de blocos, krigagem, validação e tonelagem por teor de
corte (`src/modules/modeling/`). Regras de cálculo, gravação no projeto e testes:
`docs/modelagem.md`.

**Versão 2.0.** Desde 26/12/2026 o programa se apresenta como GeoMine 2.0. O nome
fica em `window.GEOMINE_NOME` (`src/core/parts/01-bootstrap-crs-state-command.js`)
e se repete, por ser HTML fixo, no `<title>` de `src/index.template.html` e em
`web/gate.template.html`; `modeling-report.test.cjs` acusa se os três divergirem.
O campo `app` dos arquivos de projeto (ALAGIS, CCMGIS, CCMGeoCampo) é formato de
arquivo, não nome do programa, e não muda com a versão.

**De onde vem esta versão.** Em 02/12/2026 às 15h57 o site foi devolvido, a
pedido do usuário, à publicação de 01/12/2026 às 23h01 (commit `5fab1c1`), e de
lá em diante foi publicado por fora deste repositório. Em 08/12/2026 o código
da página no ar foi trazido de volta para cá com `tools/sincronizar_do_site.py`
(877 trechos em 48 arquivos sobre a base de 01/12 às 23h01). O que este
repositório publicou em 02/12/2026 depois das 23h01 de 01/12 (commits
`5fab1c1..417bbe9`: ajustes da aba Cava daquele dia, o módulo "Publicar
apresentação" feito aqui e os testes correspondentes) **não está nesta
árvore** — continua só no histórico do git. A versão de fora tem os seus
próprios ajustes da aba Cava e o seu próprio "Publicar apresentação". A página publicada por fora embute o motor da aba Cava no
modo `script` (só `</script` é escapado); `src/module-order.json` acompanha.
Em 12/12/2026 às 19h52 foi publicado daqui um pacote de atualização feito por
fora ("Hidrologia · fonte dos coeficientes C por cliente e projeto"), e o código
da página publicada foi trazido para cá do mesmo jeito (608 trechos em 49
arquivos sobre a árvore de 08/12; a marca de abertura do bloco `asset-007`
ganhou `id="geomine-geotiff-library"` no manifesto).
Em 12/12/2026 às 21h12 foi publicado daqui (commit `f59220c`) o ajuste de
Hidrologia › Determinar CN / C pela ortofoto: o painel de geração do C termina
na etapa 4 "Área e geração" (a consulta do C médio ficou nas propriedades do
polígono e no menu da feição) e "Gerar C" mantém a camada e baixa um GeoTIFF
Float32 de uma banda com o C de cada célula, também disponível pelo botão
"Baixar GeoTIFF do C" (`GeoMineCZonal.tiffFile` / `downloadTiff`, em
`src/modules/hydrology/rational-zones.js`; testes em
`src/modules/hydrology/rational-c-geotiff*.test.cjs`).
Em 14/12/2026 às 15h01 o site voltou a ser publicado por fora, sobre a versão
de 12/12 às 21h12, e o código foi trazido para cá do mesmo jeito (285 trechos em
21 arquivos). Essa versão acrescenta "Compartilhar com ChatGPT" na aba INÍCIO
(grupo Integração: controle ao vivo da interface pelo conector GeoMine MCP, com
o operador e a captura de tela embutidos no fim de `src/index.template.html`),
"Exportar MCP", e no C pela ortofoto os polígonos de exclusão, os grupos de
enquadramento, a faixa FHWA e os cartões 5 "Polígonos de exclusão" e 6
"Configuração" (classificação incompleta passa a ser recusada); o GeoTIFF do C
continua, e os testes dele foram ajustados ao painel novo.
Às 17h01 do mesmo dia houve outra publicação por fora, sobre a das 15h01, também
trazida para cá (56 trechos em 10 arquivos): nas bacias de contenção, o cartão
"Geometria do extravasor" (traçado pelo MDT ou pelo eixo do projeto, corte
lateral, seção e cotas, "Desenhar extravasor" e "Desfazer extravasor"), e Zoom
In/Zoom Out agindo também na Visão 3D, com a aproximação ancorada no ponto
indicado da cena. Os testes do repositório dão o mesmo resultado nas duas.
Sobre ela foi publicada daqui, às 17h19, a versão (commit `86582af`) que
acrescenta "Compartilhar com Claude" ao lado do "Compartilhar com ChatGPT" (veja
"Compartilhar com Claude (controle ao vivo)" abaixo). Uma próxima atualização
feita por fora precisa partir da página que está no ar, como as anteriores:
montada sobre a das 17h01, ela tiraria esse recurso do site.
De 14/12 a 20/12/2026 o site foi publicado por fora mais de cem vezes, sempre
sobre a página no ar (o "Compartilhar com Claude" continua inteiro); a última
foi em 20/12 às 13h12 (versão `1fdc7984939de7e6` do Hosting). Em 20/12 o código
foi trazido para cá do mesmo jeito (1563 trechos em 94 arquivos sobre a árvore
de 14/12 às 17h19). Entre o que a versão de fora acrescenta: escadas
hidráulicas com uma aba por escada, perfil, muretas e gabiões; caixas de
retenção com rampa de limpeza e extravasor pela linha-guia; na aba Cava, as
abas "Bruta" e "Recortada" de cada desenho; "Barragens" e "Dique"; resultados
inseridos acima da seleção na árvore de camadas; salvamento incremental no
Google Drive; ajustes de Layout, GEOMEC, cotas CAD e simbologia; e, no operador
da interface, as **funções nativas** do conector MCP (`funcoesGeoMine`, no fim
de `src/index.template.html`: listar feições, visibilidade, enquadrar camada e
gerar perfil, chamadas por `comando` com alvo `funcao:<nome>` e os parâmetros
em JSON). A bateria do repositório dá 449 de 663 nessa versão (515 na de 14/12):
as falhas novas estão em testes de módulos que a versão de fora alterou sem
ajustar os testes (retomada da sessão, importação e religação de TIFF, cor da
ortofoto, prévia 3D).
Sobre ela foi publicada daqui, em 20/12 às 14h30, a correção da aba Cava pedida
nesse dia (commit `51c5e73`, versão `5ae8e4daf462826c` do Hosting): trocar de
aba — Bruta/Recortada ou outro desenho — conserva o zoom e a posição da vista
(veja "Na aba Cava, trocar de aba não mexe no zoom" nos requisitos). Como
sempre, uma próxima atualização feita por fora precisa partir da página que
está no ar; montada sobre a das 13h12, ela desfaria essa correção.
Os textos abaixo descrevem a base de 01/12: onde a versão de fora mudou o
comportamento, vale o código.

Esta versão parte da publicada às 15h12 (commit `3d24d76`, vinda da pasta
`GeoMine/atual` do Google Drive) e acrescenta as novas janelas de propriedades
(veja "Janelas de propriedades" abaixo). **A pasta `GeoMine/atual` do Drive
ainda não tem essa mudança**: antes de publicar a partir dela, traga os
arquivos alterados deste repositório, senão a publicação desfaz as janelas
novas.

## Montar

Edite somente arquivos dentro de `src/`. Os HTML de `dist/` e `public/` são
saídas geradas, não entram no git e nunca devem ser alterados à mão.

```bash
python3 -I -X utf8 tools/build.py            # gera dist/GeoMine.html (uso offline)
python3 -I -X utf8 tools/preparar_hosting.py # gera public/index.html (com login Google)
sha256sum dist/GeoMine.html public/index.html
```

## Publicar

```bash
python3 -I -X utf8 tools/publicar_pagina.py --previa          # cria a versão e põe numa prévia; não mexe no site
python3 -I -X utf8 tools/publicar_pagina.py --live --mensagem "O que mudou"   # site no ar
python3 -I -X utf8 tools/publicar_pagina.py --pacote PASTA --live   # pacote feito por fora (revisao.json + index.html)
```

**Publica-se só a página.** O site tem arquivos que não nascem deste
repositório — ícones, `ana-pluviometricas.json`, `ana-chuvas-*.zip` (em
12/12/2026 eram 20 arquivos no site contra 8 em `public/`). Por isso
`tools/publicar_pagina.py` cria a versão nova como **cópia da que está no ar**
e troca apenas o `/index.html`, conferindo antes e depois: a página no ar tem
de ser a de partida (`publishedSha256` de `CURRENT_RELEASE.json`, ou a base
registrada no pacote), os demais arquivos e a configuração do Hosting têm de
ficar idênticos, e a página pública tem de passar a ser a nova. Se alguém
publicou no meio do caminho, para sem ativar nada. É o mesmo procedimento do
programa que vem nos pacotes de atualização feitos por fora
(`geomine-publicar.zip`, pensado para o Google Cloud Shell).

`tools/publicar_firebase.py` monta uma versão **só com a pasta `public/`**:
serve para canais de prévia (`--canal`) e, com `--live`, **recusa-se a
publicar** enquanto o site tiver arquivos que `public/` não tem — publicaria
um site sem eles. O workflow `.github/workflows/firebase-hosting.yml` (push na
branch `main`, segredo `FIREBASE_SERVICE_ACCOUNT_GEOMINE_3`) usa essa mesma
montagem e tem o mesmo risco: não o religue sem trocar o passo de publicação.

A credencial é a chave JSON de uma conta de serviço do projeto, informada por
`--credencial`, por `GOOGLE_APPLICATION_CREDENTIALS` ou por
`FIREBASE_SERVICE_ACCOUNT` (conteúdo do JSON; é o jeito que sobrevive à troca
da máquina da sessão). A chave padrão do projeto (`firebase-adminsdk`)
funciona com estes scripts; com o Firebase CLI ela é recusada por falta de uma
permissão de consulta de serviços. A chave nunca entra no repositório.

Antes de publicar, confirme que o site no ar ainda corresponde ao
`publishedSha256` de `CURRENT_RELEASE.json`. Se não corresponder, alguém
publicou de outro lugar e este repositório está desatualizado: traga a página
do ar com `tools/sincronizar_do_site.py` antes de mexer.

## Requisitos permanentes

- **Resolução nativa por padrão.** Todo GeoTIFF importado, ortofoto ou MDT, deve
  abrir já na resolução original, lido por tiles, sem exigir que a pessoa ative
  essa opção. A prévia reduzida só pode aparecer enquanto o original não está
  disponível. Qualquer mudança na importação precisa preservar esse padrão
  (`S.orthoHD` e `S.orthoDispFull` na ortofoto; `demHD` e `dispFull` no MDT).
- **Janelas de propriedades só com controles.** Nas janelas de propriedades da
  ortofoto (`#imgModal`), da camada vetorial (`#lpModal`) e do MDT
  (`#rasModal`), **o nome e o botão Renomear ficam sempre visíveis**, numa
  linha logo abaixo do cabeçalho (o usuário não encontrou o Renomear quando
  ele ficava dentro do painel do **i**; pedido de 14/11/2026: essa opção tem de
  aparecer sempre nas propriedades). O botão **i** do cabeçalho abre só os
  dados de leitura (arquivo, CRS, tamanho, datas), que ficam recolhidos. Os
  textos de cada seção ficam no **i** ao lado do título. Na janela ficam só os
  controles, com botões do tamanho do texto (nada de largura total) e as seções
  pouco usadas recolhidas. Layout aprovado em 12/11/2026 e compactado em
  seguida a pedido: fonte de 12 px, controles de 28 px de altura e espaços
  rentes ao texto. Não voltar a aumentar.
- **Lixeira com grupos.** Na seleção múltipla da árvore de camadas, grupos
  inteiros também podem ser marcados (chave `G:`+id em `S._layerMulti`).
  Excluir um grupo marcado exclui o grupo, os subgrupos e tudo o que está
  dentro, depois de uma confirmação que lista o que será apagado.
- **Caneta sem pressão e "botão direito" na tela.** O botão direito nunca
  depende de pressão (a Apple Pencil USB-C não tem esse sensor). Com dedo ou
  caneta: um toque seleciona, dois toques na camada abrem as propriedades e
  segurar parado por meio segundo vale como botão direito (menu da árvore,
  propriedades da feição no mapa ou concluir o comando em andamento). Para
  quem prefere não esperar, o botão ◨ (ícone de mouse) da barra de baixo arma
  o botão direito: o próximo toque numa feição ou numa linha da árvore vale
  como botão direito, e o botão se desarma sozinho. Com a caneta em contato, a
  palma apoiada na tela não conta como segundo toque nem cancela o "segurar"
  (`touch-workspace.js`; pedido do usuário em 14/11/2026).
- **Desenho à mão livre (mãozinha ao lado do ✓).** Com o modo ligado e uma
  ferramenta de traçado ativa, arrastar a caneta sobre o mapa desenha: o traço
  vira vértices enxutos no mesmo rascunho dos toques ponto a ponto, e o ✓
  conclui como sempre. Vale para linha e polígono do CAD, feição de drenagem
  (com a cota do MDT em cada vértice), régua por pontos (distância 2D/3D ao
  longo do traço) e seleção por polígono (laço: seleciona ao levantar). Regras
  (`modules/cad/freehand-drawing.js`; pedido do usuário em 14/11/2026):
  - a caneta desenha e os dedos movem o mapa; com a caneta em contato, a palma
    não desenha nem move o mapa. Num aparelho em que nunca se usou caneta, um
    dedo desenha e dois dedos navegam; no computador, o botão esquerdo desenha;
  - um toque curto continua criando um vértice; traço que começa na ponta do
    rascunho emenda sem repetir o vértice; o ímã vale na primeira e na última
    ponta; o modo ortogonal não entra no traço nem no fechamento do polígono;
  - desfazer tira o traço inteiro (Ctrl/Alt+Z ou "Desfazer" do menu •••);
  - com o modo ligado, segurar a caneta parada não conclui o comando (ela está
    começando um traço): conclua pelo ✓ ou pelo botão ◨; a caixa de
    comprimento/ângulo do CAD só aparece com o mouse;
  - o Perfil fica de fora: cada vértice dele ganha um rótulo (A, B, C…);
  - o modo começa desligado e fica guardado por aparelho
    (`geomine.maoLivre.v1`). Desligado, nada muda no desenho.
- **Caneta no papel do mouse** (`modules/ui/pen-mouse.js`; pedido do usuário em
  14/11/2026: "fazer todo o papel do mouse com a caneta"). Sem mouse, a caneta
  faz o papel dele e os dedos continuam sendo o toque:
  - arrastar com a caneta não move o mapa (isso é com os dedos), como o botão
    esquerdo do mouse: na seta desenha a caixa de seleção (janela ou
    cruzando), move a feição já selecionada — inclusive pelo interior — e
    arrasta as alças de vértice;
  - nas ferramentas de clique (ponto, linha, polígono, drenagem, régua,
    perfil, informação, área contribuinte, barramento, inundação, lâmina,
    ponto cotado), encostar e arrastar é mirar: as coordenadas, a mira do ímã
    e a prévia do segmento acompanham a ponta, e o ponto entra onde a caneta é
    levantada. O toque curto continua valendo como clique;
  - com a caneta em contato no mapa, a palma não move o mapa nem dá zoom;
  - a caixa de comprimento/ângulo do CAD vai para o canto do mapa quando a
    caneta levanta (com o mouse ela acompanha o cursor);
  - botão direito: segurar meio segundo ou o botão ◨. Com a mão livre ligada,
    o traço tem a vez nas ferramentas que ela atende;
  - vem ligado e fica guardado por aparelho (`geomine.canetaMouse.v1`); o menu
    ••• › "Caneta: voltar a arrastar o mapa" devolve o comportamento antigo.
  O que a caneta não substitui: a roda do mouse (o zoom é com dois dedos ou
  pelos botões de zoom), o botão do meio (mover o mapa é com os dedos) e as
  dicas que aparecem ao passar o mouse.
  Técnica: o Leaflet embutido (1.9.4) recebe a caneta como toque nativo. Só o
  arrasto e a pinça do MAPA (`map.dragging._draggable._onDown` e
  `map.touchZoom._onTouchStart`) passam a ignorá-la, e isso só é aplicado
  quando uma caneta toca o mapa; os marcadores arrastáveis não mudam. Ao
  atualizar o Leaflet, conferir esses dois pontos.
- **Layout: arrastar o mapa dentro da moldura não refaz a folha a cada
  movimento.** O conteúdo já desenhado (grupo `#loMapContent`, dentro do
  recorte da moldura) acompanha o ponteiro na hora, e a folha é refeita uma
  única vez, ao soltar, com fundo e ortofoto na resolução de sempre. Antes,
  cada movimento baixava o fundo de satélite e recortava a ortofoto de novo, e
  com ortofoto grande o gesto travava (relato do usuário em 14/11/2026).
  Moldura, grade, legenda, escala e norte ficam parados durante o gesto e são
  acertados no redesenho. No toque de um dedo, o gesto dentro da moldura é do
  mapa e não da rolagem da folha; dois dedos seguem com o navegador
  (`18-lidar-layout-extensions.js`). Não voltar a chamar `buildLayout()`
  durante o arrasto. Cuidados que não podem ser desfeitos (a primeira versão,
  das 13h27, quebrou o Layout no iPad com ortofoto grande):
  - nenhuma referência à folha é guardada entre um quadro e outro — o grupo é
    sempre lido da tela, senão a folha anterior inteira (ortofoto e fundo)
    fica presa na memória depois de cada arrasto;
  - enquanto o mapa é arrastado, um redesenho em curso é descartado, para a
    folha não ser trocada no meio do gesto (isso interrompe o toque);
  - um novo toque encerra um gesto que tenha ficado sem o seu "soltar".
- **Fundo do Layout que não carrega não derruba a folha nem a saída.** Cada
  tile do fundo tem três tentativas. Se ainda faltar algum (ou o fundo
  inteiro), a folha é desenhada assim mesmo, com o aviso no painel "Fundo do
  Layout" — antes, um único tile perdido impedia o redesenho inteiro: a folha
  não atualizava, a escala não era aplicada e o Copiar falhava. A saída
  (Copiar, PNG, PDF, SVG) leva o que a tela mostra: se a alta resolução do
  fundo não vier inteira, usa a captura da tela quando ela está completa e,
  em último caso, sai com o fundo incompleto e um aviso a cada saída
  (`captureBasemap` e `buildLayout` em `17-layout-printing.js`). Não voltar a
  lançar erro por tile perdido: o usuário ficou sem conseguir copiar a figura
  que estava vendo (14/11/2026).
- **Copiar no iPad com um toque.** No WebKit do iPad/iPhone a gravação na
  área de transferência é iniciada dentro do toque e recebe a imagem por uma
  promessa (`ClipboardItem` com promessa), só em PNG. No caminho antigo a
  primeira gravação era sempre recusada (gerar a figura demora mais que a
  ativação do toque) e era preciso tocar em Copiar de novo. Nos outros
  navegadores segue o blob pronto com PNG+HTML, que é o que o Google Docs
  consegue colar (`copyLayoutIMG`).
- **Dicas dos comandos no toque** (`modules/ui/touch-tips.js`; pedido do
  usuário em 14/11/2026: "não consegui ver o texto flutuante de cada
  comando"). No tablet não existe "passar o mouse". Segurar o dedo ou a caneta
  parados por meio segundo sobre um botão mostra a dica dele — a mesma do
  mouse — e, ao soltar, o comando **não** é executado; o toque normal continua
  executando. Ficam de fora o mapa e as linhas da árvore de camadas (botões
  delas inclusive): ali, segurar já é o botão direito. No modo de toque o CSS
  (`body.gm-touch-ui`) desliga a seleção de texto dos botões para o iPad não
  abrir a lupa por cima da dica. A dica do mouse no desktop não mudou.
- **Engrenagem do Layout com o nome de cada ajuste.** O painel "Ajustes do
  layout" mostra, ao lado do ícone, o nome curto de cada barra ("Texto das
  coordenadas", "Comprimento da escala"…), em duas colunas na tela larga e uma
  na estreita. Os ajustes que não agem no modo atual aparecem apagados: na
  prancha A4/A3, "Largura da figura", "Altura da figura", "Fonte da cartela" e
  "Título da cartela". "Colunas da legenda" só tem efeito quando a legenda tem
  mais de uma coluna. Não voltar ao painel só de ícones: no tablet o nome é a
  única forma de saber o que cada barra faz.
- **Coordenadas do Layout: texto padrão de 1× e faixa justa ao texto.** A faixa
  reservada às coordenadas em cada borda acompanha o tamanho do texto
  (`layoutCoordBand`: altura do texto + 1,8 mm, entre 3 e 21,8 mm). Antes era
  fixa em 8 mm: com o texto padrão sobravam mais de 5 mm em branco entre as
  coordenadas e o limite da margem, e o texto não passava de 6,5 mm. Enquanto
  a barra "Texto das coordenadas" anda, só o texto é trocado; a folha é
  refeita uma única vez, 450 ms depois de a barra parar, para ajustar a faixa.
  O tamanho padrão passou de 0,7× (1,5 mm) para 1× (2,2 mm, o corpo do texto
  da legenda). Projetos e pranchas gravados no padrão antigo passam ao novo ao
  abrir; quem já tinha escolhido outro tamanho continua com o seu. A marca
  `coordV` (em `layout` e em cada prancha, `f.loCoordV`) indica que o tamanho
  foi gravado já com o padrão novo — aí vale o que está gravado, inclusive
  0,7×. Não remover a marca nem voltar à faixa fixa.
- **Só o toque vale como clique nas ferramentas de ponto.** No tablet, o
  reforço de toque de `06-map-tools-snap.js` (drenagem, área contribuinte,
  barramento, lâmina e inundação) convertia qualquer `touchend` em clique:
  mover o mapa com um dedo ou dar zoom com dois deixava um ponto solto no
  traçado. Agora o `touchend` só vale quando o dedo não saiu do lugar (12 px)
  e não houve segundo dedo. Não voltar a aceitar o fim de um arrasto como
  clique.
- **Botão direito na árvore traz a lixeira e os demais símbolos.** Os símbolos
  de ação de cada linha (cadeado, propriedades, remover) ficam à direita e, no
  painel estreito do iPad, saem da área visível. O botão direito — ou o toque
  longo — abre um menu com as mesmas ações, cada uma com o seu símbolo:
  mostrar/ocultar, zoom, congelar, tabela de atributos, copiar e colar estilo,
  propriedades e, por último e em vermelho, **excluir** (lixeira). Vale para
  camada vetorial, superfície/ortofoto e grupo (`treeMenuLayer`,
  `treeMenuRaster` e `treeMenuGroup` em `15-layer-tree-crs-ui.js`). Um item
  novo no menu sempre leva símbolo.
- **Retomada automática: falha de gravação vira aviso, e sobras são limpas.**
  A retomada (`workspace-resume.js`) grava a sessão em blocos no IndexedDB. No
  iPad, com o armazenamento do navegador cheio, o `idbSet` rejeitava com
  `null` e o tratamento do erro quebrava em `e.name`: aparecia a caixa
  vermelha "PROMISE REJEITADA: null is not an object" (caso de 14/11/2026).
  Agora o `idbSet` sempre rejeita com um erro de verdade (e termina quando a
  transação é abortada), e a retomada mostra o motivo ("armazenamento do
  navegador cheio", com o uso no registro de comandos). Na partida, `sweep()`
  apaga os blocos de gravações interrompidas — recarregar a página ou ter a
  aba descartada no meio de uma gravação deixava dezenas de MB sem dono a cada
  vez. Só saem blocos que nenhum ponteiro referencia, desta aba ou de abas já
  fechadas; um bloco sem ponteiro nunca pode ser retomado.
- **Caixa de comandos discreta.** No rodapé, a caixa tem altura automática:
  barra, andamento do carregamento (quando há), as últimas linhas do histórico
  e o campo de comando. Minimizada (botão ▾), mostra só a barra e o andamento
  do carregamento, e continua assim ao carregar arquivos, recarregar a página
  ou abrir projetos. Nada deve forçar uma altura fixa nem reabri-la sozinha
  (`CMD.alt` em `01-bootstrap-crs-state-command.js`; classes `.cmd-auto` e
  `.cmd-min` em `app.css`).

- **Apagar vale para a seleção inteira.** Com duas ou mais feições selecionadas
  (caixa, polígono, ou soma com Shift/Ctrl e "Somar à seleção"), todo caminho de
  apagar remove todas elas: tecla Delete, lixeira da barra do mapa, "Apagar
  seleção" do menu do botão direito, "Excluir feição" do CAD e do editor de
  vetores e "Apagar selecionadas" da caixa de seleção (pedido de 19/11/2026:
  "quando eu selecionar várias feições e apagá-las todas devem ser apagadas").
  Todos passam por `mselDelete()` (`08-selection-and-drawing.js`): nada é
  apagado se alguma camada da seleção estiver congelada, o Ctrl+Z desfaz uma
  camada por vez e, nas camadas de cava/DCE paramétricos, a exclusão de cristas
  e pés fica registrada na receita, para a próxima bancada não trazê-las de
  volta. Com **uma** feição selecionada a lixeira continua só armando a
  borracha (toque na feição para apagar), porque uma feição pode estar
  selecionada sem a pessoa ter clicado nela — ao terminar um desenho ou ao
  reabrir o projeto. Na aba **Cava** a lixeira é outro comando ("Limpar tudo
  da cava/DCE") e não mudou.
- **A lixeira também apaga pedaços de raster.** Pedido de 22/11/2026, print
  IMG_0243 com os pedaços soltos do "DCE 1 — MDT recortado · 0,20" circulados:
  "também devo poder apagar pedaços raster". Com a lixeira armada no Mapa 2D, o
  toque num pedaço — a região conexa de células com valor em volta do ponto (8
  vizinhos) — transforma o pedaço em NoData (`modules/raster/raster-pieces.js`,
  chamado do ramo `del` de `onMapClick`). Regras: (1) **feição primeiro**: o
  toque numa linha, num ponto ou num polígono com preenchimento visível continua
  apagando a feição, e o toque que fica *junto* de uma feição sem acertá-la não
  apaga nada — quem errou a linha por pouco não pode perder um pedaço do MDT;
  se ali embaixo há um pedaço solto, um aviso diz para tocar longe das linhas
  (aproximar o mapa ou ocultar a camada). Polígono sem preenchimento visível não
  bloqueia pelo interior. (2) Vale o raster visível mais alto com célula sob o
  ponto; a folga do dedo (22 px no toque, 10 px no mouse) só serve para pedaço
  solto de raster apagável, para acertar uma lasca de poucos pixels. (3) **Só
  superfícies geradas no GeoMine e guardadas inteiras no projeto** (MDT
  recortado da cava/DCE e demais grades em memória). MDT importado continua
  sendo lido do arquivo original na resolução nativa — apagar células só na
  grade de trabalho deixaria tela, perfil e projeto em desacordo — e é recusado
  com aviso, assim como o TIN. (4) Raster de um pedaço só não sai por aqui (a
  camada é excluída na árvore); pedaço com mais da metade das células é o corpo
  principal e pede confirmação. (5) Ctrl+Z repõe as mesmas cotas (`undoPush` com
  `t:'rasterpiece'`, tratado em `doUndo`); acima de 2 milhões de células o
  pedaço não cabe no desfazer e a pergunta avisa antes. (6) No MDT recortado, o
  volume, as células e a área do corte (`r.src.volumes`, `d.cutVolume` e
  `resultadoCorte` do desenho) acompanham o pedaço apagado e o desfazer; o
  volume do pedaço é medido contra o MDT de origem. (7) O projeto salvo depois
  reabre sem o pedaço. As linhas da Recortada que estiverem sobre o pedaço não
  saem junto: são feições e saem pela seleção ou pela própria lixeira. Testes em
  `raster-pieces.test.cjs`.
- **O que é apagado numa cava/DCE continua apagado.** A camada que a aba Cava
  gera ("… — Bruta"; até 28/11/2026 havia também a de preenchimento) é reescrita
  pelo motor a cada publicação, e o salvamento automático publica meio segundo
  depois de qualquer alteração; por isso tudo o que se apagava nelas voltava
  sozinho. Desde 19/11/2026 cada feição publicada leva uma chave estável
  (`_cava2Key`; os anéis são contados de fora para dentro, como o motor faz
  com as bermas editadas, para a chave seguir a mesma crista ou pé quando o
  número de bancadas muda) e `publicaDesenho` (`cava2-workspace.js`) compara a
  camada com o que ela mesma recebeu da última vez: o que saiu entra em
  `apagadas` no registro do desenho (vai para o projeto) e deixa de ser
  redesenhado no Mapa 2D, no Layout e no 3D; o que reapareceu por Ctrl+Z sai da
  lista. O botão **↺ N** da barra de desenhos traz tudo de volta; "Limpar
  desenho" e um limite novo zeram a lista. O motor da aba Cava, os volumes e a
  camada Recortada continuam usando o desenho paramétrico inteiro (a Recortada
  só é refeita quando o desenho ou o MDT mudam).
- **As camadas da cava/DCE já nascem em grupos.** Pedido de 22/11/2026:
  "quando for gerar a Cava, já gera em um grupo, Cava ou PDE, DCE1 bruto e DCE1
  cortado, já em grupos". Cada desenho tem dois subgrupos — "<nome> — Bruta"
  (linhas e interseção com o MDT) e "<nome> — Recortada"
  (o corte congelado) — dentro do grupo do tipo: **Cava** para cavas, **PDE**
  para pilhas (`CAVA2_GRUPO_RAIZ`, em `cava2-workspace.js`). Um grupo que a
  pessoa já tenha criado com esse nome é aproveitado; se estiver vazio, passa a
  ficar onde as camadas estão. Regras: (1) cada camada é agrupada **uma vez**,
  quando nasce — ou, em projeto anterior, ao abrir, e só se estiver solta na
  raiz. Depois a árvore é de quem usa: camada arrastada para outro lugar não é
  puxada de volta (`d.grupos.feito`, no registro do desenho, que vai para o
  projeto junto com os ids dos grupos). (2) Grupo novo não ganha chave própria
  na pilha: aparece onde as camadas estão, e a ordem de desenho do mapa não
  muda. (3) O **MDT recortado continua junto do MDT de origem**: a ordem da
  árvore é a ordem de desenho, e um raster no alto da árvore cobriria as
  camadas de baixo. (4) A Recortada nova não herda mais o grupo da Bruta; a
  que já existe fica onde estiver a cada novo corte. (5) Excluir o desenho
  leva os subgrupos que ficaram vazios, e o Ctrl+Z os traz de volta com as
  camadas no mesmo lugar; o grupo do tipo fica. (6) **O desenho novo não segue
  a seleção da árvore** (20/12/2026, print IMG_1051: "a aba DCE 13 aparece nas
  camadas como DCE 1 C recortada"). Os resultados dos outros comandos entram
  acima da camada ou do grupo selecionado; na aba Cava a "seleção" é quase
  sempre a camada do desenho anterior, e desde a publicação de 14/12 o desenho
  novo nascia **dentro do grupo dele** — a Bruta do segundo desenho ia para o
  "— Recortada" do primeiro. Agora os dois subgrupos nascem sempre direto no
  grupo do tipo (`cava2GrupoVariante` não recebe mais `treeDestination`, e a
  camada Bruta é criada com `treeDestination:null` em `publicaDesenho`); só a
  camada **dentro** do subgrupo usa o destino da árvore. Quem quiser o desenho
  em outro lugar arrasta o grupo depois (regra 1). Teste em
  `mining/cava2-grupos-do-desenho.browser.test.cjs`.
- **Visão 3D e perspectivas sempre em fundo branco.** Pedido de 26/12/2026
  ("Faça sempre com fundo branco as imagens, por exemplo as perspectivas devem
  serem em fundos branco nunca preto"). A cena não segue mais o tema da tela:
  `v3dCurrentBg()` devolve branco nos dois temas, e a lista de fundos só tem
  Branco, Cinza claro e Personalizado. Projeto gravado com o fundo do tema abre
  em branco. Vale também para as prévias (furos, malhas e modelo implícito).
- **Modelo de blocos guarda só os blocos do corpo.** O limite de 2 milhões conta
  os blocos guardados, não a grade. Ver "O que o modelo de blocos guarda" em
  `docs/modelagem.md`. Testes: `validation/compact-blocks.test.cjs` e
  `validation/blocks-3d.browser.cjs`.
- **Fatia da cava entre duas cotas, com estéril/minério ao vivo.** Pedido de
  23/12/2026 ("eu quero ver as plantas cortadas … quando eu arrastar as linhas …
  poder ver qual é a relação estéril-minério … tem que ser dinâmica"). O botão
  "Fatia entre duas cotas" da aba Cava abre uma barra com **Topo** e **Base**
  (passo de 1 m, régua e valor digitado). O Topo começa 10 m acima do ponto mais
  alto do MDT e a Base 10 m abaixo do fundo do corpo (ou da cava, se mais funda),
  arredondados para múltiplos de 5 para fora (363 → **375**). "De cima" mostra o
  corte no Topo e "De baixo" o corte na Base; a planta **não é espelhada**. Na
  fatia aparecem os blocos cortados, a projeção do corpo, a cava como casca e a
  projeção dos furos. Contas em `mining/cava-slice-core.js`, tela em
  `mining/cava-slice.js`; a escolha fica no desenho (`fatia`). Só existe na Cava
  Bruta e desligada não muda nada. Testes: `validation/cava-slice-core.test.cjs`
  e `validation/cava-slice.browser.cjs`.
- **A fatia só muda o que se vê; o arrasto é sempre o da cava inteira.** Pedidos
  de 23/12/2026 ("tem que respeitar a hierarquia … não pode nenhum ponto travado"
  e "tem que sempre movimentar o resto que não está aparecendo"). Arrastar com a
  fatia ligada dá, ponto por ponto, a mesma geometria que sem ela: linhas de cima
  e de baixo, rampa e retorno acompanham. Três regras valem com ou sem fatia, na
  cava e no DCE: (1) um arrasto que começa em cima de um botão da linha (❄, ✂, ⊙,
  lixeira) pega o vértice que está por baixo — o toque continua sendo do botão;
  (2) o limite desenhado anda junto com a linha de fora, nunca se solta dela;
  (3) se um modo de arrasto deixa linhas inteiras paradas, os outros são tentados
  e só trocam a solução se não criarem talude mais íngreme nem aresta invertida
  (`linhasParadas` e `facesComDefeito`). Junto de retorno de rampa ainda há
  arrastos em que parte das linhas não anda por falta de espaço.
- **O ângulo do talude só muda quando a pessoa muda o parâmetro.** Pedidos de
  23/12/2026: "o talude não pode passar de 33°", "o ângulo de talude da rampa
  nunca muda" e "não tem sentido mudar o ângulo de talude a não ser que eu
  diga". Face, talude ao lado da rampa, largura e inclinação da pista são fixos
  em qualquer arrasto, com ou sem linha congelada. Cada quadro do arrasto
  redesenha as linhas pela receita do desenho (`planejaDeslocamento`,
  `planejaPelaReceita`, `planejaLinhas`) e a medida é conferida em `naMedida` e
  `rampaForaDaMedida`. Onde não há espaço, o vértice vai **até o último ponto
  que cabe** e a barra diz quanto andou, em que cotas e por quê. Um projeto
  gravado já fora da medida abre como está e não pode piorar (`faltaAceita`).
- **Linha congelada anda sozinha; ao descongelar, tudo se refaz.** Pedido de
  23/12/2026 (print IMG_1166): "quando congelar uma linha as demais não devem
  ser arrastadas, porém quando eu descongelar sim, todas devem ser modificadas
  respeitando a edição anterior". (1) Arrastar uma linha congelada move só ela e
  a outra borda da **mesma face** (sem isso o talude mudaria); vale também com o
  ❄ de um lado. (2) Arrastar uma linha livre leva as livres daquele lado e a
  rampa, e a congelada não sai do lugar. (3) Descongelar (`descongelaLinhas` →
  `refazAoDescongelar` → `refazTrecho`) refaz as outras linhas, a rampa e os
  taludes a partir da linha editada, que fica onde foi deixada; o desfazer volta
  a congelar. Se só a rampa não couber, o começo dela desliza até 3 m ao longo
  da linha e a barra avisa. Esta regra substitui a de 28/11/2026 ("a
  descongelada fica e só obedece à próxima linha movida"). Testes:
  `cava2/cava-linha-congelada-sozinha.test.cjs` e
  `cava2/cava-descongela.test.cjs`.
- **Desenho dividido em blocos arrasta pela mesma regra.** Pedidos de
  24/12/2026 ("veja os erros de arraste", "veja na rampa", no DCE Final dividido
  na cota 70). Dividido com o ✂ ou com "Encerrar nesta bancada", o desenho ainda
  era levado ponto a ponto: o vértice parava antes, bancadas ficavam para trás e
  o bloco seguinte ganhava dentes ao lado da chegada da rampa, com o talude mais
  íngreme que o do projeto. Agora cada bloco sai da receita (`condicoesDasLinhas`
  aceita blocos; `planejaLinhas` planeja também as continuações): (1) o bloco
  descongelado acompanha a linha em que se apoia — o limite intacto é tirado de
  novo dela, o editado guarda a distância que tinha (`planejaContinuacao`); (2)
  o bloco congelado não sai do lugar e o anterior para ao encostar nele
  (`cabeNoBlocoAnterior`); (3) arrastar o limite de um bloco leva o bloco, e
  mexer num bloco não move o anterior; (4) o desenho que o arrasto antigo deixou
  deformado é refeito do limite no primeiro arrasto (`linhasDoLimite`), e o
  desfazer devolve. Teste: `cava2/cava-dividido-arrasto.test.cjs`.
- **Linha congelada não trava as de dentro quando o bloco começa com o retorno na
  chegada da rampa.** Pedido de 24/12/2026 ("depois que eu congelo uma linha, eu
  não consigo movimentar mais nenhum vértice no interior dela"). O arrasto refaz
  o desenho pela receita e só segue se ela devolver o que está na tela; (1) a
  receita esquecia o retorno na chegada (`entradaComRetornoNaChegada`), e todo
  vértice daquele bloco e do anterior era recusado; (2) os pontos do arco mudavam
  o número dos vértices (`limiteComRetorno`), e andava um vértice trocado; (3) com
  retorno na última cota, a linha do topo não aceitava posição própria
  (`anotaSemRampa`); (4) o primeiro arrasto de uma linha de dentro abria um
  talude apertado ao lado da boca da rampa e mexia até 6 m na linha congelada:
  a face fora do trecho arrastado fica exatamente como está (`facesParadas`);
  (5) o ponto da curva da rampa, que não leva nada consigo, diz de quem é em vez
  de "vértice movido"; (6) o desenho gravado depois do arrasto é o que vale ao
  recalcular e reabrir (`chaveDoDesenho`). Teste:
  `cava2/cava-retorno-na-chegada-arrasto.test.cjs`.
- **A barra da cota e a interseção de um desenho que perdeu o MDT.** 24/12/2026, print do iPad com o DCE Final: "não vi
  mais a barra onde podia alterar o z da cava ou dce e a intersecção ir se ajustando automaticamente". O desenho guarda o
  número do MDT; importado de novo, o MDT ganha outro número, a barra sumia, a interseção parava e escolher o mesmo MDT de
  trabalho não religava. Agora `religaMdtPerdido` (`cava2-workspace.js`) passa o desenho para o MDT de trabalho, para o que
  os outros desenhos usam ou para o único que o cobre, avisando na tela; o MDT só apagado continua anotado, e o
  Desfazer traz a ligação de volta. Ligar um MDT não muda a cota de um desenho pronto (nem para arredondar): só ganha cota
  o que nunca teve. Sem MDT nenhum a barra fica no lugar, apagada, com "Escolher MDT". E com a barra em movimento a
  interseção é refeita a cada quadro (`setWorkElevation` liga o contato ao vivo), não só quando ela para. Teste:
  `cava2-mdt-religado.browser.test.cjs`.
- **Signika em todo o GeoMine.** Pedido de 24/12/2026 (print IMG_1183: "as
  caixas de comando estão em Arial"). O Safari não passa a fonte do campo para o
  botão "Escolher Arquivo" (`::file-selector-button` em `app.css`), e módulos
  soltos escreviam Arial, system-ui ou monospace no código. O mapa publicado
  leva a fonte embutida, porque abre sem internet. Ficam de fora os sinais que
  são ícone (×, +, ✓), os símbolos de mapa, o estilo da apresentação exportada e
  as listas de fonte que a pessoa escolhe. Teste: `styles/fonte-signika.test.cjs`.
- **Nenhum talude acima do ângulo ao lado da boca da rampa.** Pedido de
  24/12/2026 ("pode corrigir o talude da R3, não pode passar de 33°"). A reta
  atrás da saída da rampa cortava o canto da linha de partida e a linha seguinte
  ficava com o canto inteiro: a face entre as duas saía com 46° (até 61° em
  formas de prova). Agora, no gerador: (1) `aplicaInicioInterno` escolhe a reta
  que cabe no talude e `faixaCorredorInt` afasta a pista nas curvas — só quando o
  traçado normal sai apertado (`retaNoTalude`, `pistaNoTalude`) e só se largura,
  inclinação e número de lances não mudam; (2) `taludesDentroDoProjeto` confere o
  desenho pronto: move o canto (`abreFacesFechadas`, `recuaDaPista`) ou, se é um
  degrau inteiro fora do lugar, recua a linha de dentro pela paralela da de fora
  (`recuaPeloContorno`). A face pode ficar centímetros mais suave e a berma ceder
  até 20 cm num canto ao lado da pista; mais íngreme, não. Linha congelada não se
  move, e a face congelada fora do trecho arrastado fica como está na tela
  (`planejaLinhas`). Um desenho gravado com talude apertado é corrigido ao abrir;
  o que está na medida abre exatamente como foi gravado. O corrigido passa a ser
  o gravado: congelar ou descongelar depois não o refaz. O recorte sai com 2 mm de
  folga: sem ela, um canto podia ficar onde estava. Continua só com o aviso na tela
  a rampa que começa num lado curto demais para abrir a boca. Testes:
  `cava2/cava-talude-na-boca-da-rampa.test.cjs` e
  `cava2/cava-concordancia-da-partida.test.cjs`.
- **Retorno da rampa em qualquer lance.** Pedido de 24/12/2026 ("em qualquer lance que eu clico ela não vira", com o
  aviso "retorno fora do alcance da rampa"). A curva nova inverte a rampa dali em diante e deixava os retornos antigos
  longe da pista; o comando contava as curvas, via a mesma quantidade e desfazia tudo. `marcaRetornoNoLance` guarda cada
  retorno que existe no lance dele e traça tudo junto; se algum não cabe mais no caminho novo, ele sai e a nota diz qual.
  No desenho editado à mão (`_edicaoLivre`) ou com a marca de uma linha descongelada, a rampa é traçada de novo sobre as
  linhas da tela sem o recorte antigo (`linhasDaTela`, a mesma receita do arrasto). O toque no patamar vira ali; no lance
  que já vira, a nota manda tocar na curva para tirar; a marca de um retorno só responde no lance dela e até 15 m (visto
  de longe, o toque ao lado tirava o retorno do outro). **O retorno é feito e a nota avisa** (24/12/2026, à noite: "antes
  estava funcionando muito bem, agora não consigo fazer o retorno em nenhum trecho"): primeiro se procura o caminho em
  que nenhum talude passa do ângulo do projeto e nenhuma bancada sai; não havendo, fica o de menor falta, e a nota diz
  "Atenção: …" com as cotas e o ângulo. Só é recusado, sem mudar nada nem deixar um Desfazer vazio, o que não tem como ser
  desenhado naquele lance (com o nome da linha congelada, se é ela que impede).
  O retorno na chegada de um trecho encerrado (`alternaRetornoNaChegada`) segue a mesma regra, e a curva deixou de ser
  recusada com "a linha da bancada não passa pela chegada do lance" quando a reta da chegada entra na linha quase rente ao
  degrau (`retornoDaRampa` olha o meio de cada trecho da reta, não 2 mm depois do corte).
  Quando o começo do bloco seguinte está congelado e as linhas de baixo não têm como abrir para a rampa (ou ela passaria
  por baixo dele), o comando pergunta se pode descongelá-lo (`retornoDescongelandoOBloco`): sem o sim nada muda; com o
  sim ele acompanha a rampa, no mesmo desfazer. O começo criado por "Continuar bermas" difere da linha de apoio só na boca
  da rampa, e antes disso volta a ser ela (`acertaComecoDosBlocos`); editado, fica onde está e a nota avisa. O desenho em
  que as linhas não abriram para a pista (`linhasSemAbrir`) nunca é aceito.
  Num desenho dividido (✂), marcar ou tirar um retorno também confere os blocos de cima (`blocosDeCima`): a rampa e os
  retornos de lá continuam, o que não couber sai com aviso, e a recusa devolve tudo ao lugar.
  Teste: `cava2/cava-retorno-em-qualquer-lance.browser.test.cjs`.
- **Selecionar uma linha não desenha rampa.** Pedido de 24/12/2026 (print IMG_1187: "só quis selecionar a linha e ele
  desenhou a rampa"). O ícone da continuação (`b_escolher`), ao lado do lápis, agia na hora sobre a linha selecionada; e,
  armado, continuava valendo depois de tocar em Editar: a linha tocada em seguida virava um bloco novo, com rampa. Tocar em
  Editar desarma a escolha, e a continuação, o encerrar (`b_parar`) e a ✂ perguntam antes (`confirmaContinuacao`), como a
  lixeira e o ⊙ já faziam; recusar deixa a linha selecionada e o desenho como estava. O nome do ícone passou a dizer o que
  ele faz: "Continuar bermas a partir de uma linha (abre bloco novo, com rampa)".
  Teste: `cava2/cava-selecionar-nao-desenha.browser.test.cjs`.
- **MINERAÇÃO › Cava sem o comando "Cava Paramétrica".** Pedido de 24/12/2026: ele só abria a aba Cava. O atalho `cava2`
  continua registrado para projetos antigos, e a Cava ótima passa a dizer "Usar na aba Cava".
- **Segunda rampa numa bancada, em qualquer forma.** Pedidos de 24/12/2026
  ("quando eu clico em editar vértice ou berma, ele cria uma rampa"; "tem que
  ser resolvido para todos os demais problemas da rampa… para todas as outras
  possíveis configurações, não somente para essa"). (1) A ferramenta de rampa
  vale para UMA rampa: iniciada a rampa, volta para Editar
  (`voltaAEditarDepoisDaRampa`); antes ficava ligada, com as mesmas alças do
  Editar, e cada toque numa linha iniciava outra. (2) Atrás da saída, a reta de
  concordância só tira a cunha que a largura da pista explica
  (`retaJuntoDaLinha`): não atravessa mais uma reentrância do contorno com um
  lado reto de dezenas ou centenas de metros. (3) O lance completa o comprimento
  em volta de um bico: o teto do arco cresce com o giro dos cantos
  (`tetoDoArcoDoLance`) e o passo do ajuste não oscila mais. (4) A bancada é
  recortada pela pista em toda posição (`combinaBancada`): sai a ponta de linha
  sem largura, o recorte que virava furo é refeito com os contornos costurados e
  a lasca de centímetros não conta como segunda peça — antes, quase metade das
  posições ficava com o talude uma largura de pista mais íngreme, ao acaso do
  arredondamento. (5) O que ainda não cabe é dito (`avisoDeRampaSobreRampa`):
  quando um lance de uma rampa corre no mesmo trecho de um lance da outra, em
  outra bancada, o desenho avisa a rampa, as cotas e quantos metros o talude ao
  lado da pista ficou apertado. (6) Um lance da rampa principal por cima de um
  lance da segunda rampa, em outra bancada (`principalSobreAsPartidas`): a
  segunda rampa já usava a linha da cota quando passava por cima da principal; o
  contrário deixava a pista da principal uma largura fora do lugar, com o talude
  4 a 10 m apertado (uma em cada quatro posições). Agora a ordem se inverte
  nesse caso: o desenho é montado sem a principal, com as outras rampas, e a
  principal é traçada de novo sobre ele, somando as larguras. Só troca as linhas
  e os lances que mudam de fato (as linhas de fora da linha de partida ficam
  ponto por ponto), só quando a medida melhora, e guarda o de antes
  (`antesDasPartidas`, `principalSemPartidas`) para apagar a segunda rampa
  devolver o desenho exato. A partida guarda a linha em que nasceu mesmo longe
  de qualquer rampa (`item.apoio`, a milímetros da linha lisa): no desenho sem a
  principal ela nasce da linha dele. (7) O aviso é conferido também no desenho
  pronto, depois da ligação dos pés entre lances — antes o talude ao lado de uma
  pista podia ficar 1 a 2 m apertado sem aviso. Varredura de 420 posições (5
  formas, pilha e cava): talude ao lado da pista mais de 1 m apertado em 225 na
  versão de 08h51, 111 na de 11h02 e 25 agora, todas com aviso (octógono e
  redondo: nenhuma). **Pendente:** os 25 casos avisados — a segunda rampa por
  cima da principal com sobra de 1 a 3 m, o topo que não comporta as duas
  rampas e a ponta estreita de um bico; pedem o traçado das rampas juntas,
  bancada por bancada. A versão do traçado das partidas subiu (14 para uma
  rampa; 18/19 com mais de uma): o desenho gravado com a antiga é refeito ao
  abrir. Teste: `cava2/cava-rampa-adicional.test.cjs` (falha nas versões de
  24/12 08h51 e 11h02).
- **A interseção acompanha o arrasto, com o MDT e com o minério.** Pedido de
  23/12/2026: "sempre que arrastar a intersecção deve ser atualizada com o MDT e
  com o corpo de minério/modelo de blocos". A cada quadro a tela mostra o
  contato com o terreno e a linha **Cava × minério** (roxa) numa prévia mais
  grossa; ao soltar entra a linha exata (`aoVivo` em `mining/cava-slice.js`,
  contas em `cava-slice-core.js`). Na fatia, o limite do minério aparece no Topo
  e na Base com traços diferentes, mais o maior alcance do intervalo, tracejado.
  Teste: `validation/cava-live.browser.cjs`.
- **A cava segue num corpo só, e avisa quando se divide.** As bancadas de cada
  desenho descem por um fundo único: quando um estreitamento separa a cava (ou a
  pilha) em duas, ela continua na parte maior e a outra para naquela cota. Nesse
  trecho a fatia, a seção e a Recortada usam regras diferentes para a parte
  parada e os volumes não batem (cerca de 9 % no exemplo de Babbitt). O painel
  da Cava avisa a cota e a área (`ladoQueAcabou`); a outra parte se desenha em
  separado. Teste: `cava2/cava-se-divide-aviso.test.cjs`.
- **A caixa de comandos não cobre a barra da fatia.** Aberta no rodapé, ela
  empurra a barra para cima (`lift` em `mining/cava-slice.js`).
- **Propriedades do sólido com os atributos do modelo de blocos.** Pedido de
  23/12/2026 ("aquele sólido tem que melhorar as propriedades, todos os
  atributos do modelo de blocos"). A janela do sólido da Cubagem mostra, para um
  modelo da MODELAGEM ou um CSV importado em MINERAÇÃO › Blocos: volume, massa,
  média, mínimo e máximo de cada atributo numérico, volume por classe dos
  atributos de texto, teor de corte e exportação em CSV. Bloco cortado pela
  borda do sólido conta só a parte de dentro. Os sólidos da Cubagem também
  servem de restrição na MODELAGEM. Os atributos do CSV importado passam a ficar
  no projeto. Contas em `modeling/solid-attributes-core.js`, tela em
  `modeling/solid-attributes.js`. Testes:
  `validation/solid-attributes-core.test.cjs` e
  `validation/solid-attributes.browser.cjs`.
- **Modelo implícito** (chamado "Corpo por litologia" até 26/12/2026). Pedido de 25/12/2026 (corpo de minério a partir dos
  furos e de uma litologia, "tipo que o leapfrog usa"). MODELAGEM › Modelo
  geológico › Modelo implícito gera o sólido fechado por funções de base
  radial, com direção sugerida pelos furos ou digitada, alcance máximo e limite
  no terreno, e confere em furos escondidos. Falhas e dobras ficam para depois
  do mapeamento geológico. Regras em `docs/modelagem.md`. Testes:
  `validation/implicit-body-core.test.cjs`, `validation/implicit-body.browser.cjs`
  e `validation/implicit-body-review.browser.cjs`.
- **Cava ótima.** Pedido de 23/12/2026 ("quero que a gente faça uma cava ótima
  com comandos. Pode ser com pseudoflow"). MINERAÇÃO › Cava ótima calcula a cava
  final e as cavas aninhadas de um modelo da MODELAGEM ou do CSV importado em
  MINERAÇÃO › Blocos, com sub-blocos ou não.
  - **Nada é presumido.** Preço, custos, recuperação, densidades, relação e a
    unidade do teor são digitados; campo vazio vira aviso. Só o talude (33°), os
    fatores (0,3 a 1, passo 0,1) e o agrupamento vêm preenchidos. Não preencher
    valores de mercado aqui.
  - **Critérios.** *Maior valor*: preço × fator de receita, menos lavra por
    tonelada movida e processo por tonelada de minério; sem teor de corte
    digitado, vale o que paga o processo. *Maior recuperação*: sem preço, o maior
    metal com a relação estéril/minério até o limite informado; quando a série de
    cavas dá um salto, a tela diz quanto metal uma cava melhor ainda poderia ter.
  - **Talude e terreno.** O ângulo digitado é o talude geral, igual em todas as
    direções, e nenhuma parede passa dele. O MDT manda: bloco acima do terreno
    não conta, bloco cortado conta a parte de dentro, e onde o MDT não tem cota a
    cava não entra. Dá para limitar por polígono e por cota mínima.
  - **Resultado.** Tabela por fator, contorno e curvas da parede na planta e no
    3D (prévia, que some ao fechar a janela), CSV. *Calcular não grava nada*:
    "Adicionar ao projeto" cria o contorno (com os números nos atributos), as
    curvas e o sólido entre o terreno e a cava; "Usar na aba Cava" leva a
    boca, numa cota só, para um desenho novo, sem mexer em face, berma e altura
    (avisa se aberturas separadas se juntaram nesse contorno ou ficaram de fora).
    O sólido é liso e tem o volume dos blocos, mas troca pedaços de bloco na
    parede: as toneladas dele nas Propriedades podem diferir um pouco da tabela
    (2% de minério no caso de teste). A tabela é a do cálculo.
  - **Tamanho.** A conta roda num Worker, com andamento e Cancelar. Modelo grande
    é agrupado (2 × 2 × 1, 2 × 2 × 2…) quando a rede passa de 9 milhões de blocos
    no PC ou 3,5 milhões no tablet, e a tela avisa.
  - **Por código.** Função nativa `mineracao.cava_otima` (ver "Funções nativas")
    e `GeoMineOptimalPit.calcular({...})`, `adicionar`, `levarParaCava`.
  - **Fora desta versão.** Talude por setor ou por rocha, custo que cresce com a
    profundidade, vários metais, fases com largura mínima de lavra, valor no
    tempo (VPL) e gravação da fase em cada bloco.
  Contas em `mining/optimal-pit-core.js` (pseudoflow de Hochbaum, arcos
  implícitos), tela em `mining/optimal-pit.js`. Testes:
  `validation/optimal-pit-core.test.cjs` (1000 cavas iguais às de um fluxo máximo
  independente) e `validation/optimal-pit.browser.cjs`. Detalhes em
  `docs/modelagem.md`.
- **Na aba Cava, o MDT ligado na árvore aparece sobre o fundo, e a barra dos
  desenhos é baixa.** Pedido de 22/11/2026 (print IMG_0239: "DIMINUIR" sobre a
  barra "＋ Nova · abas · fundo" e a camada DEM, com o olho ligado, apontada com
  "não aparece aqui"). Eram dois defeitos. (1) O quadro da aba Cava pintava as
  imagens do projeto e **depois** o fundo de satélite, que as cobria: o MDT só
  aparecia com "Sem fundo". Agora o fundo é pintado primeiro
  (`desenhaContexto`, em `cava-pilha-v106.html`) e as superfícies vêm por cima,
  de baixo para cima da árvore, com a opacidade da camada, como no Mapa 2D.
  Quando o fundo é a ortofoto principal do projeto, o que a árvore põe abaixo
  dela continua por baixo (`belowBasemap`, em `contextoDasCamadas`). (2) O
  projeto adia o desenho das camadas ocultas ao abrir, e o MDT de origem fica
  oculto enquanto a variante Recortada está ativa; ao voltar para a Bruta (ou
  excluir a Recortada) só a marca "visível" era religada — olho ligado e nada
  no Mapa 2D nem na aba Cava. `cava2GaranteDesenhoDoRaster` faz o desenho
  adiado e devolve o overlay ao mapa. A barra dos desenhos passou de 45 para
  32 px no toque (34 → 30 px com mouse), a altura da barra de ferramentas logo
  abaixo. Não voltar a pintar o fundo depois das imagens.
- **No desenho recortado, toda ponta de trecho de rampa tem a sua aresta.**
  Print IMG_0276 (23/11/2026), DCE 1 — Recortada na aba Cava: "ainda saindo sem
  essa aresta", apontando o começo de um trecho de rampa no patamar. A ponta em
  que o trecho chega numa berma coincide com a crista (ou o pé) daquele nível e
  o anel fechado já a desenha; a ponta em que ele sai da berma não é borda de
  anel nenhum, e a rampa parecia começar no meio da berma, sem linha. O corte
  agora recebe também essas arestas transversais (`cava2ArestasDeRampa`, em
  `feicoesFechadasParaIntersecao`): uma linha "Rampa" de borda a borda, só nas
  pontas que nenhum anel cobre (sem linha dobrada), cortada pelo MDT como as
  outras. Retorno em gancho não tem quebra de inclinação e fica de fora. Vale
  para pilha e cava; o desenho já recortado só ganha a aresta ao cortar de novo.
- **Interseção apagada: o desenho bruto fica inteiro naquele trecho.** Pedido
  de 22/11/2026, print IMG_0237 com um laço pequeno de interseção circulado
  junto à rampa: "essas pequenas intersecções se eu apagá-las o desenho bruto
  deve ser mantido". Cada linha de contato publicada (camada "Interseção — …" e
  a Recortada) leva a chave `I|…`, e a camada guarda, da última publicação, 24
  pontos e o comprimento de cada linha (`cava2Contatos`). A linha que some vira
  um registro em `contatosApagados` do desenho (vai para o projeto); a que volta
  por Ctrl+Z sai dele. Na prévia a linha casada com um registro não volta. No
  **Cortar**, `GeoMineCavaTerrain.faces` rotula as regiões mantidas e cortadas
  do projeto (a pista conta, inclusive o trecho que sai do anel de fora) e
  `heal` decide: a região cortada vizinha da linha apagada passa a seguir o
  desenho bruto (cristas, pés, rampa e MDT recortado de 0,20 m). **Apagar uma
  interseção nunca retira desenho.** A primeira versão (15h14) retirava a
  "ilha" pequena do lado mantido, e as cristas, pés e bordas de rampa dela
  sumiam do corte — print IMG_0240, "quando cortei essas linhas sumiram".
  Desde as 16h07, quando o lado mantido é uma ilha pequena (menor que a vizinha
  e que 10% de tudo o que fica), nada muda no corte: o desenho ali já é o bruto
  e a linha só deixa de ser desenhada. A medida é sobre a área mantida: com o
  DCE da CSN na cota 315 o laço de 17 mil m² era 77% do que ficava e não pode
  ser tratado como ilha. A linha apagada não é redesenhada nem na prévia nem
  na Recortada. A máscara vai para o `rasterize` e, por uma troca
  temporária de `sampleZbil`, para o corte das cristas e pés. O casamento é
  geométrico (comprimento entre 0,5× e 2× e 80% dos pontos a menos de
  max(0,5 m; ¼ da célula; 2% do comprimento)); linha sem dois lados claros não
  muda o corte, com aviso. Apagar na Recortada registra e avisa para cortar de
  novo (o corte não é refeito sozinho: o raster de 0,20 m e o arquivo .ccmgis
  são pesados). O ↺ conta e traz de volta também as linhas de contato; "Limpar
  desenho" e um limite novo zeram o registro. Sem nada apagado o corte é
  idêntico ao anterior (conferido com a CSN: mesmo volume, mesmas células e
  feições). Testes em `cava2-terrain-contact.test.cjs`.
  **Religado em 20/12/2026** (print IMG_1059, dois buracos circulados na
  superfície recortada do FASE 1: "esses buracos que ficaram no meio da feição
  do DCE foi porque eu apaguei a intersecção. Quando eu apagar a intersecção, é
  sinal que eu não quero que ela apareça. Então não pode fazer nada ali, não
  pode deixar um buraco, tem que deixar como se fosse normal"). A chamada de
  `faces`/`heal` tinha saído do Recortar na versão publicada por fora em 08/12:
  o motor seguia testado, mas ninguém o chamava, e apagar o laço só tirava a
  linha — o buraco ficava. Voltou em `cava2RecortaSuperficieNoMdt` (a máscara
  segue em `C._cava2CutSurface.mask` para o `rasterize`) e ganhou dois elos que
  a versão de 08/12 exige: `preparaSolidoDoRecorte` não esvazia a célula da
  superfície que a máscara cobre (ali não há material, mas há projeto), e
  `linhasDoSolido` deixa as cristas, pés e rampas passarem por ela. **O sólido
  não muda** (naquele trecho o projeto está do lado de dentro do terreno); a
  "ilha" de material cercada por um laço apagado continua como na versão de
  08/12 (sai do sólido). Vale apagando na Bruta ou na Recortada; o buraco fecha
  no **próximo Recortar** (o aviso da tela agora diz isso). Medido em pilha e em
  cava: 0 célula vazia onde eram 113 a 441, crista e pé inteiros (10,4 m na
  Bruta e na Recortada), volume idêntico. Teste de navegador em
  `mining/cava2-intersecao-apagada-sem-buraco.browser.test.cjs` (falha na
  versão de 20/12 20h49, passa com a correção).
- **Na aba Cava, a linha selecionada tem um ❄ de cada lado: o lado congelado
  fica totalmente congelado e o outro, totalmente livre. O ângulo do talude
  nunca varia: a única coisa que muda é o tamanho da berma.** Três pedidos de
  22/11/2026. Print IMG_0247: "no momento que eu selecionei uma linha, vão
  aparecer dois botõezinhos, um de cada lado, para escolher qual lado eu quero
  congelar … tudo que estiver daquele lado vai ser movimentado". Depois da primeira versão: "a
  gente tem que partir do princípio sempre que o ângulo de talude não pode
  variar … a única coisa que varia é o tamanho da berma … tem que aparecer a
  opção de congelar os dois lados". Depois da segunda: "quando eu apagar um vértice da
  linha que eu selecionei, as linhas congeladas não podem mudar … alguns
  pontos só se movem em uma direção; eles têm que estar livres. A parte que eu
  selecionei para movimentar tem que estar totalmente livre; a parte que ficou
  congelada, totalmente congelada". Vale para qualquer crista ou pé, da cava e
  do DCE. Regras, em `cava-pilha-v106.html` (`bermaDaLinha`, `planoDoLado`,
  `editaPorSementes`, `fixaAnel`, `alcasDoAnel`): (1) toda linha é borda de
  uma **berma** — a dela, ou, na linha do topo, a que fica depois do talude — e
  os **dois ❄ valem sempre**; o resultado depende só do lado congelado, não de
  qual das duas linhas da berma foi clicada; (2) **❄ de fora**: anda a borda de
  dentro da berma, com tudo o que está por dentro; **❄ de dentro**: anda a
  borda de fora, com tudo o que está por fora e a linha desenhada; (3) a berma
  editada vira uma **junta**: a borda de dentro dela ganha contorno próprio
  (`bermas._travas`, com `S` = `Sin`), e dali para dentro o desenho nasce desse
  contorno, não da linha desenhada. O projeto fica em blocos separados sempre
  por uma berma, nunca por um talude; (4) **mover, apagar (duplo toque) e
  inserir (+) vértice** são feitos na semente do bloco da linha que anda, em
  **qualquer direção**; o lado congelado não é tocado (0,00 m nos testes); (5)
  os outros blocos do lado que anda acompanham por transporte (`campoEntre`),
  e o que o transporte não fechar vai para a largura de uma berma; (6) a linha
  que fica aparece em azul e a que anda em **laranja**, com os vértices e os
  "+" dela; no dedo, pega-se por um vértice ou pela própria linha (vale o
  vértice mais próximo). **Todo canto da linha livre é vértice** (print
  IMG_0254: "ainda tem vértices que não aparecem; têm que aparecer todos eles
  para que eu possa mexer"): o afastamento das linhas cria cantos que não vêm
  de nenhum vértice da linha desenhada, e no contorno da junta cada um ganha
  rótulo próprio (`rotulaJunta`). Com o ❄ de fora a junta nasce já na escolha
  do lado, para todos aparecerem antes do primeiro arrasto; enquanto nada for
  editado ela não muda o desenho, não aparece marcada e some ao soltar o lado.
  **Para o lado de fora vale igual** (print IMG_0256: "veja agora para o lado
  de fora"): com o ❄ de dentro a linha livre é a borda de fora da berma, presa
  pelo talude à linha seguinte para fora; essa linha (o pé do talude) ganha o
  contorno próprio do lado livre (`juntaDoLado`), também já na escolha do lado.
  Os cantos da linha livre que ainda nascem do afastamento, sem vértice próprio
  na semente, são de arrastar e de apagar do mesmo jeito: o movimento do canto
  vira um campo de deslocamento aplicado à semente (`campoDoCanto`, em
  `editaPorSementes`), iterado até o canto parar onde foi solto. Os vértices
  que o gerador repõe nas linhas vêm da semente do bloco (`Eref`), não sempre
  da linha desenhada; cada vértice do contorno tem rótulo único; e o desenho
  gravado da linha congelada não é refeito ao criar a junta (refazê-lo deixava
  a linha livre empurrá-la até 0,5 m). O ↺ fica fora da linha, além do ❄ do
  lado congelado, para não ser tocado no lugar de um vértice. **Pontos da
  rampa e arrasto longo** ("arrume tudo, inclusive os pontos da rampa"): com
  um lado congelado, todo ponto do desenho da linha livre em que ela vira (12°
  ou mais) é de arrastar, inclusive os cantos do entalhe da rampa; quando o
  campo de deslocamento não acha vértice na semente que responda por ele, o
  ponto da parede atrás da rampa ganha um vértice e é ele que anda. O arrasto
  é feito **em etapas** do tamanho de uma berma (`arrastaPorPassos`): a cada
  passo o resto do lado livre acompanha, então a linha não bate na berma
  seguinte antes de ela sair do lugar (um arrasto de 26 m parava a 15 m do
  dedo); o passo que não cabe tenta meio passo e um quarto, e o que não faz o
  vértice avançar é desfeito — o arrasto **vai até onde cabe** em vez de ser
  recusado inteiro, e a barra diz quanto andou e por quê parou. Com o ❄ de
  dentro, o "+" entra também nas linhas de fora, para elas acompanharem por
  inteiro. **As outras linhas do lado livre seguem na mesma proporção**
  (prints IMG_0259 e IMG_0260: "quando estou arrastando para fora … todas as
  linhas que estão para fora devem seguir na mesma proporção"). Com o ❄ de
  dentro, só a linha desenhada (a mais de fora) era deslocada; as linhas entre
  ela e a linha livre são paralelas dela, e o avanço de um canto encolhe a cada
  banco para dentro — num arrasto de 24 m as de fora andavam ~20 m e a berma
  junto da linha livre caía de 8,7 m para 2 m (em 8 de 25 vértices de teste
  chegava a 0,3 m). Dar a todas "o mesmo deslocamento" também espreme (as
  laterais de um canto puxado ficam mais inclinadas: berma de 8 m caindo para
  1,3 m). Agora **cada banco de fora tem o seu contorno** (uma junta em cada
  berma de fora, marcada `segue`, criada na primeira edição) e cada contorno
  acompanha o do banco de dentro **mantendo a distância a ele**
  (`acompanhaParalelo`, usado por `transportaParaFora`): o vértice de fora em
  frente a um vértice de dentro guarda a distância às duas arestas dele, o que
  está em frente a uma aresta gira junto com ela, e onde o de dentro tem um
  vértice que mexeu e o de fora não tem nenhum em frente, o de fora ganha um.
  O talude de cada banco continua exato e as bermas de fora ficam com a
  largura que tinham (8 → 8 m nos vértices comuns do teste); num canto saliente
  as linhas de fora andam um pouco mais que a linha puxada, que é o que as
  mantém paralelas. As linhas de fora acompanham **a cada tentativa do
  cálculo**, e o contorno do banco nunca é empurrado mais que o triplo do que
  a linha respondeu (num bico ou canto do entalhe da rampa o cálculo empurrava
  o contorno 50 m para a linha andar 3,6 m, escondido pelo desenho). Uma edição
  com lado congelado é recusada, com o motivo — e o arrasto para no último
  passo que coube —, quando: um banco deixaria de caber; **o lado congelado
  mudaria** (conferido linha por linha, folga de 0,3 m: a projeção da entrada
  da rampa é reacomodada olhando o projeto inteiro e chegou a redesenhar 10 m
  de uma linha congelada); **um talude ficaria mais íngreme** que o projeto
  (`taludeApertado`: mais de 20 m novos de talude a menos de 60% da largura);
  ou um vértice de contorno que andou ficaria a menos de meia berma da linha
  de fora dele. O arrasto por passos não passa mais pela conferência final de
  "linha fixada atropelada" (as juntas de fora nascem durante a edição e a
  medida de antes não as tinha: o arrasto era desfeito sem motivo e a escolha
  do lado se perdia). A rampa não acompanha o contorno: junto dela o arrasto
  vai menos longe. **Vértice não some** (print
  IMG_0255: "dependendo do movimento os vértices somem"): o gerador conserta
  sozinho uma linha que se dobra sobre si mesma ou passa da vizinha (corta o
  laço, tira o bico, empurra para dentro), e os vértices do trecho cortado
  sumiam, com o contorno gravado ainda dobrado por baixo. Agora o vértice que
  encosta na linha congelada fica gravado onde o desenho o deixou (berma
  mínima de 0,3 m); a edição que ainda assim faria a linha se dobrar ou perder
  vértices é recusada com o motivo; e um contorno que já esteja dobrado é
  saneado ao abrir — o laço sai e o cruzamento vira vértice (`saneiaJunta`);
  (7) uma edição que faria a linha passar por cima da
  vizinha da berma, ou as linhas se cruzarem, é recusada com o motivo; (8) a
  junta aparece em azul fino com "berma ✎", vai com o projeto, com o desfazer e
  com a cadeia de blocos, e o **↺** de qualquer das duas linhas da berma (ou
  R/Delete) devolve a berma ao nominal; (9) sem ❄, num desenho que já tem
  juntas, o arrasto mexe só no bloco daquela linha. A tecla F (trava antiga)
  continua como era. Limites conhecidos: a âncora da rampa de um bloco não
  acompanha o contorno dele; um "+" dentro do entalhe da rampa muda o entalhe.
  Testes em `cava2/cava-lado.test.cjs`.
- **Na aba Cava há um ✓ e uma mãozinha sobre o desenho, como no modo 2D.**
  Pedido de 22/11/2026. O **✓** é o "terminado": fecha o desenho em
  curso (limite ou polígono de seleção) ou encerra a edição da linha (solta a
  seleção e o lado congelado); sem nada em curso, volta para Mover. A
  **mãozinha** move a vista **sem trocar de ferramenta**: a linha selecionada
  e o lado congelado continuam (a ferramenta Mover da barra desmarca tudo).
  No 2D a mãozinha é o desenho à mão livre; na aba Cava ela é o mover a vista,
  que é o que a mão já significa na barra de lá.
- **Na aba Cava, a linha selecionada tem também o ✂, que divide o desenho ali.**
  Pedido de 23/11/2026, print IMG_0278: "ali também deve aparecer mais um botão
  além do congelamento, um botão que servirá para dividir o desenho; se eu
  clicar nele a rampa acaba ali e a partir daquele ponto eu posso continuar o
  desenho com outro ângulo de talude ou direção da rampa". O motor já dividia em
  blocos encadeados (`limiteDeLinhaExistente`, o "⊙ Escolher linha existente"
  do painel); o ✂ é a porta de entrada junto da linha, ao lado do ❄ de fora
  (`botoesDeLado`, `divideNaSelecao`, `podeDividirNaSelecao`). O bloco atual
  passa a terminar na linha, com a rampa dele; a linha vira o limite de um bloco
  novo, que leva as bancadas que faltavam, fica selecionado e tem ângulo, berma
  e rampa próprios ("Início da rampa" marca onde a rampa dele começa). As linhas
  do trecho anterior não se movem. O botão só aparece onde sobra bancada dos
  dois lados (nem na linha desenhada, nem na última) e some enquanto um ❄ está
  aceso, para não ganhar o toque dos vértices da linha livre. Se a continuação
  não fecha a partir daquela linha, a divisão é desfeita com aviso; o desfazer
  junta de novo. A tesoura é desenhada no canvas (o caractere vira emoji no
  iPad). Testes em `cava2/cava-divide.test.cjs`.
  **A rampa do bloco novo começa no ponto tocado** (24/11/2026, prints
  IMG_0281/0282). O usuário primeiro pediu que a linha tocada fosse sempre a
  que anda no ❄ e a de partida no ✂, e em seguida reduziu o pedido: "deixar
  somente a rampa para iniciar na linha selecionada e o resto continua como
  estava … no caso de uma pilha o melhor é a rampa iniciar da crista e não do
  pé". Perguntado, escolheu: só o ponto de partida, e só no bloco criado pelo
  ✂. Então: o ✂ grava como início da rampa (R) do bloco novo o ponto da linha
  em que a pessoa tocou para selecioná-la (`pontoTocadoNaSelecao`, passado a
  `limiteDeLinhaExistente(partida)`); o motor projeta esse ponto na linha de
  partida do bloco. Antes o R caía no primeiro vértice da linha (no teste, a
  116 m do toque) e tinha de ser marcado depois com "Início da rampa", que
  continua valendo para mudar. **Não mudou, e não mude sem pedido:** o ❄
  continua movendo a borda da berma do lado livre (o talude não muda de
  ângulo); a linha de partida do bloco continua sendo a de `linhaDePartida`
  (abre a berma quando a linha tocada é do tipo contrário); a rampa continua
  nascendo no pé da pilha, depois da berma; "⊙ Escolher linha existente" não
  define R.
- **Na Visão 3D, linha que está acima do terreno aparece nítida, mesmo com a
  superfície translúcida.** Reclamação de 23/11/2026, print IMG_0279: "na visão
  3D aparece que todas as linhas estão abaixo da superfície". O MDT entra com
  80% de opacidade (`style.opacity` 0,8), e superfície com transparência é
  desenhada na passada dos transparentes, depois de todas as linhas; como as
  linhas não gravavam profundidade, a superfície era misturada por cima de
  TODAS — o desenho inteiro parecia enterrado, inclusive a pilha que está acima
  do terreno. Regras: (1) linha opaca grava profundidade (`depthWrite` em
  `screen-lines-3d.js` e nos materiais de linha de `v3BuildVectors`): a que
  está na frente da superfície fica nítida, a que está atrás continua aparecendo
  através dela, e com a superfície a 100% a que está atrás some; linha
  semitransparente não grava; (2) nas vistas laterais, em que as linhas são
  desenhadas por cima (`v3LinhasSempreVisiveis`), elas entram na passada dos
  transparentes, depois da superfície, e o modo é reaplicado quando os vetores
  são refeitos com a câmera ainda na pose lateral (`V3._linhasPorCima`) — antes
  ele se perdia calado na primeira atualização de camada. Não volte as linhas
  para `depthWrite:false` sem trocar a ordem de desenho da superfície. Testes
  em `visualization/screen-lines-3d.test.cjs` e
  `core/parts/3d-linhas-superficie.test.cjs`.
- **O que foi salvo é o que volta ao recarregar.** Reclamação de 24/11/2026:
  "não consigo carregar a última versão que eu salvei; eu salvo, mas as
  modificações não ficam salvas" (curvas de 1 m importadas e MDT gerado delas).
  O Salvar chegava ao Drive (arquivo de 224,6 MB, gravado minutos antes), mas a
  recarga não lia o Drive: mostrava o **ponto de retomada** guardado no aparelho
  (`workspace-resume.js`), que tinha limite de 200 MB e ficara parado na última
  versão que coube. Com a autorização do Drive vencida, o ponto antigo voltava
  sem aviso nenhum. Regras:
  1. **Um ponto de retomada nunca é mais antigo que o arquivo.** Ele deixa de
     valer (`supersede`) assim que o projeto é gravado (Salvar com sucesso) e
     quando o conteúdo em tela veio do arquivo na partida. Antes ele só era
     trocado quando o novo terminava de gravar; se o novo não cabia, ou a página
     era recarregada no meio, voltava o antigo. Sem ponto de retomada, a recarga
     abre a versão do arquivo. Falha de gravação **sem** Salvar no meio continua
     conservando o ponto anterior (é o melhor que existe do trabalho não salvo).
  2. **O limite local acompanha o que o Salvar aceita**: 400 MB (o Salvar grava
     a resolução nativa sem perguntar até 250 MB no tablet e 380 MB no
     computador). Não baixar um sem o outro.
  3. **Projeto que não cabe não é regravado em laço.** Antes, acima do limite, o
     GeoMine serializava e gravava ~200 MB no armazenamento do navegador, apagava
     e recomeçava, sem parar (medido: ~370 blocos por segundo). Agora tenta de
     novo só quando o projeto mudou, e no máximo a cada dois minutos; um Salvar
     que caiba destrava na hora. F5 não fica preso quando a cópia não pode ser
     guardada.
  4. **Sem cópia local e sem conseguir ler o Drive sozinho, o GeoMine oferece
     abrir** (`offerDrive` em `project-tab-session.js`): caixa "Abrir a versão
     salva no Google Drive", porque a janela do Google só abre a partir de um
     toque. Antes a página ficava em branco, calada.
  5. **Ponto de retomada tirado sobre uma revisão do Drive anterior à última
     que a aba gravou ou abriu não vale** (`stale`), nem com edições: a revisão
     do Drive só cresce e o registro da aba guarda a última. É o que desfaz os
     pontos antigos deixados nos aparelhos pela versão anterior.
  Testes em `validation/workspace-resume.test.cjs` e
  `validation/project-tab-session-drive.test.cjs`.
- **Importar um TIFF nunca é recusado pelo tamanho do projeto.** Pedido de
  24/12/2026: "não consigo importar o MDT", "por que sempre lê o projeto
  inteiro?", "não pode ter esse limite de 200 MB". No tablet, com alterações não
  salvas, o GeoMine copiava o projeto todo antes de cada TIFF
  (`import-recovery.js`) e, acima de 200 MB, recusava a importação até salvar.
  Regras: o ponto de retomada desta aba, estando em dia
  (`GeoMineWorkspaceResume.protects()`), já é a proteção e nada é lido de novo;
  com alteração mais nova, é ele que se atualiza; a cópia própria da importação
  só entra quando a retomada não pode guardar naquele momento, e não tem teto; se
  nenhuma cópia couber no aparelho, a importação **segue** e um aviso (uma vez por
  projeto aberto) lembra de salvar no fim. Nada disso pergunta coisa alguma.
  Testes em `src/modules/persistence/import-recovery.browser.test.cjs`.
- **O projeto abre por partes; o texto inteiro nunca é montado.** Pedido de
  24/12/2026: "quando tento abrir, dá um aviso e a página é atualizada". Com 506 MB,
  o projeto virava um texto único (2 bytes por letra, por causa dos acentos), depois
  objetos com as grades ainda em texto e só então grades: no motor do Safari a página
  passava de 3,8 GB e o iPad a encerrava. `project-stream.js` recebe os bytes em
  blocos: as grades vão direto para `Float32Array` e as feições entram em lotes de
  1 MB (pico de 1,8 GB no mesmo projeto sintético). Usam esse leitor o Drive
  (`readText` com `project:true` e `GeoMineDriveParts.loadProject`, que interpreta
  enquanto baixa e confere cada bloco), o arquivo do aparelho acima de 32 MB, a
  retomada e as cópias do navegador. O resultado é o do `JSON.parse`; `d.z` pode
  chegar a `loadProject` já como `Float32Array` (`b64ToF32` aceita). Arquivo cortado
  ou bloco diferente do salvo é recusado e o projeto aberto fica como estava.
  A retomada codifica uma grade por vez (`projectData({gradesSobDemanda:true})`) e
  não tenta gravar um projeto que já se sabe maior que o teto dela.
  Testes: `src/modules/persistence/project-stream.test.cjs` e
  `project-stream.browser.test.cjs`.
- **A régua mede nos dois modos; na aba Cava a Seção A–A′ fica no botão de
  linha.** Print IMG_0266 (23/11/2026), com a régua da barra de baixo circulada
  e "MEDIÇÃO" escrito à mão: "essa ferramenta de medição aqui no modo cava está
  como perfil, tem que ser medição nos dois modos". Até então a régua e o botão
  de linha armavam a mesma seção. Agora a régua abre na aba Cava o **mesmo
  painel "Régua" do modo 2D**, em "Distância por pontos": os pontos são marcados
  no desenho da cava (o motor os guarda e desenha — ferramenta `medir`,
  `desenhaMedicao`, `encaixeDaMedicao` em `cava-pilha-v106.html`) e o painel
  calcula como sempre: distância horizontal e 3D, cotas, desnível e
  declividade, por trecho e no total. Com "Grudar em vértices e linhas" ligado
  o ponto encaixa nas linhas do projeto e leva a **cota da linha**; solto, usa
  a fonte de cota do painel, que ali começa no MDT de trabalho do desenho. O ↺
  desfaz o último ponto, Esc limpa e mantém a régua armada, o ✕ fecha e devolve
  a aba à seleção; escolher outra ferramenta encerra a régua; a régua armada
  acompanha a troca de aba (2D ↔ Cava) com a medição zerada. A ponte está em
  `cava2-workspace.js` (`abreReguaDaCava`, `recebeMedicaoDaCava`,
  `sincronizaReguaDaCava`), com três ganchos em
  `09-measurement-properties-cad.js` e um em `switchView`.
- **Na aba Cava, a Seção A–A′ (botão de linha) tem de fazer sentido.**
  Print IMG_0245 (22/11/2026), com a régua da barra de baixo circulada e o
  painel "Seção A–A′ · L = 19 m · z: 315 a 405 m · EV 0,04×": "esta seção
  (imagem) não tem sentido — apareceu quando cliquei aqui". O painel desenhava
  só o projeto e incluía sempre a cota de trabalho na faixa vertical; numa
  linha de 19 m no alto de uma pilha de 90 m saía um bloco achatado. Regras, em
  `quadroDaSecao` e `desenhaSecPainel` (`cava-pilha-v106.html`): (1) dois
  perfis — o **projeto**, só onde a linha passa por ele, e o **terreno**, do
  MDT de trabalho —, com aterro (projeto acima) e corte (abaixo) entre eles;
  (2) a faixa de cotas é a dos perfis ao longo da linha; a cota de trabalho só
  entra se estiver perto, senão vira nota no título; (3) a figura **nunca é
  achatada**: sem caber em 1:1, encolhe por igual e fica centrada; o exagero
  vertical só aumenta (inteiro, até 10×); (4) linha curta sobre aterro alto: o
  terreno faria a figura virar uma coluna de poucos pixels, então a faixa fica
  só com o projeto e o terreno vai para o título; (5) o título traz a medida
  da linha — distância, desnível de A para A′ e inclinação — e, cabendo, as
  cotas de cada perfil. Testes em `cava2/cava-secao.test.cjs`. (Na época a
  régua armava esta seção; desde 23/11/2026 quem a arma é o botão de linha.)
- **Raspão: onde o contato deu a superfície como mantida, a linha e o MDT
  recortado ficam.** Print IMG_0244 (22/11/2026, 17h40), com dois trechos
  circulados na chegada da rampa à berma: "ainda não aparece a linha, ela
  continua sendo apagada". Causa: três medidas diferentes do mesmo contato. A
  linha de interseção sai de uma malha de ¾ de célula do MDT (9 m num MDT de
  12,5 m); as cristas, pés e rampas eram cortados ponto a ponto a cada 0,75 m;
  o MDT recortado, a cada 0,20 m. Onde o terreno só raspa por cima do pé de uma
  bancada, o contato não via nada — ou via uma lente de 1 m no meio do trecho —
  e mesmo assim a linha sumia por vários metros e a grade abria um furo, sem
  nenhuma interseção que a pessoa pudesse apagar. Reproduzido com uma faixa de
  terreno de 1 m de largura, 40 cm acima do pé, por 30 m: 28,5 m de pé
  apagados sem interseção por perto; depois da correção, nenhum, e o volume do
  corte não muda. Regras, em `cava2RecortaSuperficieNoMdt` e em
  `cava2-terrain-contact.js`: (1) **o contato manda**: no ponto coberto por uma
  face mantida (`GeoMineCavaTerrain.cover`), a linha fica enquanto o terreno a
  cobrir por até `cava2Raspao(g)` — 10% da célula do MDT, entre 0,30 e 1,25 m —,
  e a célula do MDT recortado também (`rasterize` com `graze`); essa célula não
  soma volume. Bolsão mais fundo continua cortando como antes. (2) **Laço
  pequeno apagado vale pelo próprio polígono** (`heal`): uma lente de 1 ou 2 m
  de largura não cabe na grade de regiões de 1 m, ficava "sem dois lados
  claros" e nada mudava; agora, dentro de um laço fechado pequeno (até 10% do
  mantido, a mesma fração que define uma ilha) vale o projeto. (3) **Arco
  aberto** — o contato de uma lasca costuma sair assim, com as duas pontas
  sobre o pé da bancada — é fechado pela corda entre as pontas. (4) Laço que
  cerca um pedaço **mantido** (ilha) continua sem mexer em nada. (5) Os pedaços
  menores do mesmo bolsão, vizinhos da mesma linha apagada, acompanham o
  principal. Sem nada apagado e sem raspão o corte é o mesmo de antes (CSN,
  cota 350: mesmas feições, mesmo volume, 237 células de 0,20 m a mais na
  borda). Não voltar a cortar linha ou célula por comparação direta com o
  terreno onde a face é mantida. Testes em `cava2-terrain-contact.test.cjs`.
- **Interseção da cava/DCE com o MDT: faixa exata entre os anéis e rampa dentro
  do cálculo.** Pedido de 22/11/2026, com o print da pilha da CSN (Cantagalo):
  "veja se as interseções com a rampa estão bem feitas". Não estavam, por dois
  motivos. (1) A superfície de projeto entre um pé e a crista seguinte era
  montada ligando os dois anéis **pelo comprimento de arco**; junto de cantos
  e dos degraus que a rampa abre nos anéis a faixa torcia e a linha
  "Interseção" ganhava dentes falsos e se partia em pedaços. (2) A rampa não
  entrava no cálculo: a faixa de cada bancada era um talude único do pé à
  crista, e a linha não passava onde as linhas da própria rampa encontram o
  terreno. Desde então `GeoMineCavaTerrain.intersect`
  (`cava2-terrain-contact.js`) triangula exatamente a região entre os dois
  anéis (a malha é só suporte) e tira a cota de uma função da faixa
  (`bandSurface`): razão das distâncias aos dois anéis — a regra que o motor
  usa na seção (`cotaEm`) —, medida pelas retas das arestas nos cantos, para
  as faces seguirem planas até a aresta de encontro. Rampa
  (`cava2RampasParaIntersecao`, `cava2-workspace.js`): dentro da pista vale o
  greide dela; ao lado, o talude conserva o ângulo da face (anel de fora →
  borda de fora, borda de dentro → anel de dentro); o patamar entre dois
  trechos fica na cota da chegada; o começo de um trecho que ainda corre sobre
  a berma também conta. Sem triangulação ou com anéis não aninhados vale a
  faixa antiga. Medido no MDT de Cantagalo (12,5 m) com uma pilha de 8
  bancadas e rampa, contra uma superfície de referência calculada à parte: o
  desvio da linha caiu de 10–12 m (95% dos pontos; máximo 17–25 m) para
  0,3–0,5 m (máximo 2,9 m); das 14 pontas das linhas de rampa cortadas no
  terreno, 12 ficavam a mais de 1 m da interseção (até 22,7 m) e agora todas
  ficam a menos de 0,35 m; o volume do corte passou de +1,0% para +0,2% em
  relação à referência. Não alterar a regra da faixa sem repetir essa
  conferência (`cava2-terrain-contact.test.cjs` tem os casos de resposta
  exata: canto, degrau, rampa em pilha e em cava, patamar, rampa sobre a
  berma).
- **Importar lê os arquivos do Surpac: strings (`.str`) e superfícies
  (`.dtm` + `.str`).** Pedido de 22/11/2026 ("ele deve importar nativamente tb
  arquivos do surpac como strings e dtm"). Vale no ＋ Importar, no
  arrastar-e-soltar e dentro de `.zip`
  (`modules/data-sources/surpac-import.js`, chamado pelo `handleFiles`):
  - **`.str` (ou `.stx`) sozinho vira vetores.** Cada segmento de string é uma
    linha com a cota de cada vértice (`zg`) e os campos `STRING`, `SEGMENTO`,
    `D1`, `D2`… (descrições do Surpac, na posição em que vieram; coluna toda
    vazia não vira campo) e `COTA` (só quando a linha é de nível). String
    fechada continua fechada, como linha — as ferramentas de limite aceitam
    linha fechada. Com 2 a 12 strings a camada já entra colorida por `STRING`,
    como no Surpac. Arquivo inteiro em Z = 0 entra sem cota. Ponto isolado e
    nuvem de pontos gravada como uma string só vão para uma camada de pontos
    com `COTA`.
  - **`.dtm` com o `.str` de mesmo nome vira Superfície TIN**, triângulo por
    triângulo, sem retriangular nem reamostrar (`malhaCriaSuperficieTIN`, o
    mesmo destino das malhas OBJ/PLY/STL). O `.dtm` só guarda a topologia, e
    por isso o par: o `.str` do par não vira também camada de vetores (para
    ter as strings, importe o `.str` sozinho). Uma superfície por objeto do
    Surpac, juntando as trisolations abertas; sólido fechado (`closed=yes`, ou
    faces que se anulam em planta) fica de fora, com aviso — é assunto da
    Geologia ▸ Superfícies / Sólidos Surpac. Sem o `.str` na seleção, o
    GeoMine procura o nome citado no cabeçalho do `.dtm`, depois a pasta de
    trabalho concedida e, por fim, pede o arquivo numa caixa compacta que abre
    o seletor dentro do toque (exigência do iPad). Par trocado é recusado pela
    topologia, sem criar nada.
  - **O Surpac não grava o CRS**: as coordenadas entram no CRS de trabalho,
    como no DXF, e a mensagem diz isso. Dois avisos, sem bloquear: nome de
    arquivo que cita um datum diferente do projeto (os arquivos da CCM trazem
    "sad69" no nome; entre SAD69 e SIRGAS 2000 são dezenas de metros) e
    coordenadas locais (fora da faixa UTM), que o mapa em UTM não consegue
    mostrar — nesse caso a vista do mapa não é levada para o polo. Projeto em
    graus com arquivo em metros é recusado.
  - **Um leitor só.** Os bytes são lidos pelo `GeoMineSurpacReader`
    (`modules/geology/surpac-reader.js`), o mesmo da Geologia e das
    sondagens; a importação geral usa a leitura compacta em vetores tipados
    (`compactSTR`, `compactDTM`, `compactPair`), que não cria um objeto por
    registro. Formato binário conferido em 12 conjuntos reais do Drive da CCM
    contra um leitor independente: no `.str`, cabeçalho e registro de eixo em
    texto, 5 zeros e registros `[nº da string u32][Y f64][X f64][Z f64]
    [descrição NUL]` em big-endian, com um registro nulo no fim de cada
    segmento e `END` no último; no `.dtm`, cabeçalho `nome.str,…`, uma seção
    de strings própria e registros de objeto, trisolation e triângulo (3 nós +
    3 vizinhos), terminando em 8 bytes `0xFF`. **O nó do triângulo é a posição
    do registro no `.str`, contando os terminadores de segmento** — pular os
    terminadores embaralha a malha. A seção de strings do `.dtm` quase sempre
    traz só o `END`, mas o Surpac também grava ali pontos que os triângulos
    não indexam (3 dos 9 pares reais): o leitor antigo recusava esses arquivos
    com "END ausente", inclusive na Geologia. O `.dtm` em texto aceita a linha
    `0, 0.000, 0.000, 0.000, END` depois do cabeçalho.
  - **Linha ou nuvem** (`surpacPareceNuvem`): o arquivo não diz, e ligar uma
    nuvem ponto a ponto dá um novelo. Só vira pontos com prova forte: viradas
    de mais de 120° em ≥ 25% dos vértices **e** trechos que se cruzam (nuvem
    em ordem qualquer), ou ≥ 11 pontos por célula 3D de 4 passos de lado numa
    string espalhada por ≥ 6 células e com < 20% de viradas bruscas (nuvem em
    fileiras: grade, varredura, malha de furos). Na dúvida fica linha, que é o
    erro que se vê e se conserta com Extrair vértices → pontos. Nos arquivos
    reais: curvas e limites têm 0 cruzamento, até 20% de viradas bruscas e 2 a
    5 pontos por célula; nuvens, 40–56% de viradas e mais de 16 pontos por
    célula. Limites conhecidos, que ficam como linha: nuvem em fileiras com
    menos de ~100 pontos e grade regular em planta sobre parede íngreme.
  - **Tamanho.** Leitura de até 256 MB por arquivo e 8 milhões de registros ou
    triângulos; camada vetorial até 2 milhões de pontos (o teto das nuvens
    LiDAR). Medido com pares sintéticos: 2 milhões de triângulos em ~7 s e
    3,9 milhões em ~14 s (a leitura leva 0,1–0,3 s; o resto é o desenho da
    malha, igual ao de qualquer TIN); nuvem de 1 milhão de pontos como
    vetores em ~6 s, com ~0,5 GB de memória — para nuvem grande, o caminho
    leve é o par, como superfície.
  - Testes: `surpac-reader.test.cjs` e `surpac-import.test.cjs`, com arquivos
    sintéticos. **Arquivos reais do Drive não entram no repositório.**
- **GEOTECNIA calcula estabilidade de taludes, e os resultados das seções
  aparecem na aba de vista GEOMEC.** Pedido de 22/11/2026 ("vamos deixar essa
  aba funcional com a maior precisão possível para análise da estabilidade de
  taludes, siga como exemplo o geoslope… crie uma aba para a geomecânica… pode
  chamar a aba de GEOMEC onde a gente consiga ver os resultados gráficos das
  seções"). Na faixa, Talude, Seção Geotécnica, Estabilidade (FS), NA, Análise
  Sísmica e Relatório Geotécnico funcionam; Dreno, a instrumentação e
  Deformação continuam "em breve". A aba GEOMEC fica ao lado de 2D, Cava,
  Visão 3D e Layout, em cards numerados. O que não pode regredir (detalhes e
  conferências na seção **GEOMEC**, mais abaixo):
  - **A seção sai do MDT na resolução nativa**, pelo mesmo caminho do Perfil
    (`gridBruto` + `GeoMineLongitudinalComparison.sample`): passo igual à
    menor célula das superfícies usadas (mínimo de 0,25 m), TIN pelo triângulo.
  - **O fator de segurança não depende de onde caem os pontos da busca nem do
    sentido em que a linha foi traçada.** A busca tem a malha geral de entrada
    e saída **e** janelas em cada par crista–pé do terreno; sem as janelas, a
    ruptura de bancada era achada num alinhamento e pulada no outro (1,05 ×
    0,96 na mesma seção de três bancadas). Não tirar as janelas nem afrouxar o
    teste "talude em bancadas…" de `slope-stability.test.cjs`.
  - **A ruptura crítica é a menor entre todos os portes** (local,
    intermediária, global): os refinos das candidatas concorrem na classe em
    que caíram.
  - **Nenhuma classe de porte some da tabela** quando há superfície válida
    nela (auditoria de 23/11/2026, pilha com c′ = 0: o refino achatava o arco
    até raspar os pés dos bancos, a superfície deixava de valer na análise
    final e o FS global não aparecia). O motor recua do ponto refinado em
    direção à melhor da triagem. Não afrouxar o teste "pilha sem coesão em
    bancadas…" de `slope-stability.test.cjs`.
  - **O cálculo roda em segundo plano** (Web Worker montado com o próprio texto
    do motor): a tela não trava e uma alteração no meio do cálculo o
    interrompe. Sem Worker, calcula na própria página.
  - **O projeto guarda as seções e só o resumo do cálculo** (chave `geomec`);
    os resultados pesados são refeitos ao abrir a aba.
  - **Toda seção cortada no mapa tem sempre a sua camada** na aba Camadas
    ("Seção geotécnica S-01", grupo "Seções geotécnicas"; pedido de 23/11/2026:
    "as seções geomecânicas devem ficar todas como camadas na aba camadas"). A
    camada que falta é criada ao abrir o projeto, ao abrir a aba GEOMEC e a cada
    cálculo; é atualizada a cada cálculo e sai com a seção. Para tirar da lista,
    exclui-se a seção; para só esconder, o olho da camada. Seção paramétrica
    (sem linha no mapa) não tem camada.
  - **Sobrecarga no card 4: início (m) · compr. (m) · carga (kPa)**, com
    rótulo. Início digitado leva a carga inteira (o comprimento não muda) e a
    carga fica sempre dentro da seção; o projeto continua guardando `x1`, `x2`
    e `q` (`GM.defineCarga`, `GM.vistaCarga`). **Sem setas de passo:** as
    duplas ▼ ▲ embaixo dos campos foram pedidas e retiradas no mesmo dia
    (23/11/2026: "pode tirar as setas de rolagem, ficaram ruins"). Não repor
    sem pedido; mover a carga é pelo arrasto na figura ou pelos campos.
  - **Na busca automática a figura não mostra as faixas de entrada e saída.**
    Eram duas linhas, verde e laranja, acompanhando o terreno de ponta a ponta,
    sem nome e sem legenda; o usuário perguntou duas vezes o que eram (23/11 e
    25/11/2026, print IMG_0285: "por que essas linhas?") e mandou tirar. As
    faixas só aparecem quando "Entrada e saída" está em "faixas no desenho",
    que é quando servem: têm nome e alças de arrastar (`GM.desenhaSecao`,
    `op.faixas`). Não repor na busca automática. Teste em
    `geotech/geomec-canvas.test.cjs`.
  - **Seção primeiro, depois a estabilidade e o NA** (pedido de 22/11/2026, à
    tarde, com o print da faixa: "A seção geotécnica deve vir em primeiro,
    depois estabilidade e o nível de água eu devo poder escolher o pior caso
    para analisar o FS lembrando que a seção deve levar em consideração a
    topografia (vetorial ou mdt) e os perfis do PDE, caso quero analisar a
    estabilidade de um talude que não esta in situ seleciono somente o perfil
    topográfico, buscar em bancos de dados os fatores de angulo de atrito e de
    coesão para diferentes litologias"). Na faixa: Seção Geotécnica,
    Estabilidade (FS), NA, Talude, Dreno.
  - **Em cada card da seção nova escolhe-se primeiro o tipo: imagem ou
    vetorial.** Pedido de 22/11/2026, com o print dos três cards: "a topografia
    tenho que poder escolher se será imagem ou vetorial, se for imagem aparecer
    as opções e vetorial tb, o mesmo vale para a superfície de análise e
    superfícies de contato". Os cards são 1 Topografia, 2 Superfície de análise
    (Nenhuma · Imagem · Vetorial) e 3 Superfícies de contato, iguais e lado a
    lado; as opções só aparecem depois do tipo e só entra o que cruza a linha.
    Ficam de fora camadas 2D gravadas com z = 0 e as camadas de apoio do DCE
    (prévia da interseção, preenchimentos). Os botões Criar e Cancelar ficam ao
    lado do título, para a caixa de comandos não os cobrir.
  - **A prévia da seção nova só mostra o que está escolhido nos cards, e
    raster sem cota não é opção.** Print IMG_0267 (23/11/2026), com a prévia
    mostrando o MDT, uma ortofoto lida como cota (0 a 170 "m") e a DCE com a
    superfície de análise em "Nenhuma": "aqui só aparecer as imagens e
    arquivos selecionados nos cards; ortofoto não tem dado de elevação;
    somente aparecer nos perfis as linhas que a gente tem interesse". A prévia
    desenhava tudo o que cruzava a linha. Agora (`GM.seriesDaPrevia`,
    `geomec-core.js`) entram só a topografia, a superfície de análise e os
    contatos marcados, mais a linha na distância informada; com isso a faixa
    de cotas é a do perfil, e a legenda vai para o canto em que cobre menos
    pontos. E um raster que não mede cota não entra nas listas
    (`GM.rasterSemCota`, além do `GeoMineChannelDEM.isElevation`): ortofoto ou
    mosaico pelo nome, ou imagem de uma banda — todas as células amostradas
    inteiras de 0 a 255 e nome sem MDT/MDE/DEM/cota. Um MDT de cotas inteiras
    com nome de MDT continua valendo. O que ficou de fora é listado numa nota
    ("Sem dado de cota, fora das listas: …").
  - **A seção pega exatamente o que os perfis mostram: nada é prolongado nem
    estimado.** Print IMG_0268 (23/11/2026), com o primeiro talude da pilha
    circulado: "essa parte do perfil está saindo mais inclinada". Uma primeira
    correção (10h31) prolongava a face do talude até o terreno; o usuário
    recusou: "tem que pegar exatamente o que os perfis mostram, não esticar nem
    estimar nada". A superfície da seção é o maior (pilha) ou o menor (cava)
    entre o perfil do projeto e o do terreno; ela era medida só nas estações —
    as do MDT (12,5 m naquele projeto) e os cruzamentos das linhas do desenho —
    e ligada por retas, e onde os perfis trocam de lugar entre duas estações
    essa reta não era nenhum dos dois. Regras, em `GM.encaixaProjetoNoTerreno`
    (`geomec-core.js`): (1) onde o projeto cruza o terreno, o cruzamento é uma
    estação; (2) onde o perfil do projeto começa ou acaba fora do terreno (o
    pé do desenho bruto acima do terreno; na cava, a crista abaixo dele), o
    terreno vai até ali como ele é e o projeto começa ali como ele é — fica o
    **degrau** que os dois perfis mostram (antes saía uma reta de 67° ou 81°
    numa pilha de 34°); (3) onde a **linha da seção acaba dentro do desenho**
    (ponta dentro do contorno de alguma linha dele), o perfil do projeto
    termina no último traço cruzado e depois não há dado da superfície: a
    seção vai só até esse traço (antes caía para o terreno que está por baixo
    do aterro, e o FS saía absurdo — 0,05 num teste). O degrau e o
    encurtamento ficam gravados na seção (`s.degraus`, `s.encurtada`), são
    avisados ao cortar e ficam no ⓘ do card 1 ("Esta seção"), não no corpo
    do card: o texto de origem da seção — comprimento, pontos, passo, fontes,
    degrau — saiu de lá a pedido (23/11/2026, texto circulado: "esse texto não
    precisa"). Não prolongar faces, não supor
    superfície onde o perfil não tem dado.
  - **A sobrecarga é de arrastar na figura da seção.** Print IMG_0269
    (23/11/2026), com a carga de 50 kPa circulada: "essa carga aqui eu devo
    poder arrastar com o mouse, com caneta, para definir o local". O corpo (a
    faixa das setas) leva a carga inteira sem mudar o comprimento; a bolinha
    de cada ponta muda o início ou o fim; nada sai dos limites da seção
    (`GM.arrastaCarga`, `GM.alvo` com `alcasCarga`). Numa carga mais estreita
    que o dedo, o meio continua levando a carga inteira. Os campos "de" e
    "até" do card 4 acompanham durante o arrasto e o cálculo refaz ao soltar.
    Vale para mouse, caneta e dedo (eventos de ponteiro); com o mouse, o
    cursor muda sobre a carga. As alças não aparecem na figura exportada nem
    enquanto se edita o NA ou a superfície à mão.
  - **A seção nova pede 1 Topografia, 2 Projeto e 3 Contatos.** Topografia é
    um MDT/TIN **ou** curvas de nível (qualquer camada de linhas com cota no
    vértice ou em campo COTA/Z/ELEV). Projeto é o desenho do DCE/cava (as
    linhas "— Bruta"), um PDE importado com cota ou um MDT do projeto; pilha =
    maior entre projeto e topografia, com a topografia virando o contato
    pilha/fundação; cava = o menor dos dois. "Nenhum" deixa só a topografia
    (talude natural). Os cruzamentos das linhas com cota entram como estações,
    para crista e pé ficarem exatos.
  - **Água com condição de cálculo e pior caso**: NA desenhado, seco, NA
    crítico (o desenhado elevado de Δ, sem passar do terreno), saturado (NA no
    terreno) e "pior caso entre as marcadas", que calcula cada condição e
    fica com o menor FS, mostrando a tabela. FS mínimo por condição (1,50
    normal; 1,30 crítico e saturado, como na NBR 13029:2017 para pilhas) e o
    botão "NA no contato pilha/fundação".
  - **Banco de litologias com faixa e fonte em cada linha** (`geomec-litologias.js`):
    não colocar valor sem fonte; onde a fonte só dá o típico, a linha não tem
    faixa.
- **Opacidade do preenchimento em 0% é transparente.** Pedido de 21/11/2026,
  com o print de um polígono laranja opaco e a barra "Opacidade do
  preenchimento" em 0%. O polígono sem preenchimento visível — hachura
  "nenhuma" ou cor sólida com 0% — é criado com `fill:false`, para o interior
  não capturar cliques; nesse caso o Leaflet não escreve `fill-opacity`, e
  `applyHatch` (`05-layer-model-symbology.js`) recolocava a cor sólida, que
  saía 100% opaca. `applyHatch` usa agora o mesmo teste do desenho e da
  seleção (`polygonFillVisible`): sem preenchimento visível fica só o
  contorno. A amostra da camada e das classes na árvore (`swatchCSS`) e o
  quadrinho da legenda do Layout (`legendPolyHollow`, em
  `17-layout-printing.js`) seguem a mesma regra: 0% é vazado, com a cor do
  contorno. Não mudou: hachura de padrão com 0% continua desenhando o padrão,
  e a legenda continua usando 70% para as cores sólidas com preenchimento.
- **Hachura com espaçamento, espessura do traço e direção.** Pedido de
  21/11/2026 ("aqui também deve ter a função de editar a espessura da linha,
  além do espaçamento, e a direção em graus; pode ser com barras de
  arrastar"). O estilo do polígono tem, ao lado de `hatchScale`
  (espaçamento), `hatchWeight` (multiplicador do traço, 0,25–8×, padrão 1) e
  `hatchAngle` (graus no sentido anti-horário, 0–180, padrão 0). Valem na
  camada (`sym`), na classe e na feição, e vão no projeto com a simbologia.
  Limites e desenho ficam num só lugar, em `05-layer-model-symbology.js`:
  `hatchWeightOf`, `hatchAngleOf`, `hatchVariantKey` (sufixo do identificador
  do padrão, vazio nos valores padrão — projeto antigo desenha igual),
  `hatchRotateAttr` e `hatchBodyAtSpacing(padrão, cor, espaçamento,
  espessura)`. O mapa (`applyHatch`), o Layout e a legenda (`layoutHatch`) e
  a prévia do "Estilo da feição" usam essas mesmas rotinas; o giro é um
  `patternTransform`, então vale para qualquer padrão, inclusive as
  litologias. Na janela de propriedades e no "Estilo da feição" os três
  ajustes são barras de arrastar com o número ao lado (`GeoMineStyleSliders`
  passou a aceitar barras com unidade: × e °). A amostra da camada na árvore
  continua indicando só que há hachura (listra fixa), sem a direção.
- **Escolha visual da hachura compacta.** Pedido de 22/11/2026 ("esses ícones
  podem ser menores também"). Em `alagislithologyvisualpickerstyles.css` os
  cartões têm cerca de 30 px de altura, com amostra de 30×22 (eram 53 px e
  50×39), e a janela tem 480 px: os 32 padrões cabem sem rolar no iPad. A
  amostra é desenhada maior e reduzida no `::before` — à metade em tela de
  alta densidade, a 75% nas demais, onde meio pixel some — para o padrão
  continuar reconhecível. No script, as opções soltas (Sólido, Sem
  preenchimento) ficam num grupo só, "Sem hachura", em vez de um título
  repetido para cada uma; as amostras de Diagonal ╱ e ╲ deixaram de sair em
  branco (o rótulo usa ╱ e ╲, não / e \); e a janela nunca passa da borda de
  baixo da tela. O botão da hachura nas janelas de estilo passou de 50 para
  38 px.
- **Cards numerados.** Desde 18/11/2026 as ferramentas do GeoMine são
  apresentadas em cards numerados, na ordem em que a pessoa trabalha (pedido
  de 19/11/2026: o que for criado ou reorganizado segue esse padrão). Um card é
  `<section class="gm-work-card">` com o cabeçalho `.gm-card-heading` (número
  em `.gm-card-step`, título em `<b>` e a ajuda no **ⓘ**,
  `details.gm-card-info`). `src/modules/ui/panel-cards.js` numera em sequência
  só os cards visíveis de cada janela, então um card escondido não deixa
  buraco na numeração. Painéis com cards escritos à mão (bacia, escada
  hidráulica e estrada) ficam fora da divisão automática desse módulo.
- **Textos explicativos ficam no ⓘ do card.** Pedido de 19/11/2026, sobre a
  janela do Perfil Longitudinal: "esses textos podem ficar escondidos no botão
  i". Nos cards montados automaticamente (`panel-cards.js`) as dicas estáticas
  — `.hint` sem `id`, sem controles, fora de resultados (`.hout`) e de blocos
  `<details>` — ficam ocultas, e o ⓘ do cabeçalho mostra uma cópia delas,
  agrupadas pelo nome do campo escrito em `data-gm-help` na própria dica (o
  nome não é deduzido do rótulo vizinho: a dedução erra quando a dica fecha um
  grupo inteiro de campos). Nada é movido: a dica original continua no lugar,
  com a classe `gm-card-help-text` e oculta por CSS, de modo que o módulo dono
  segue mostrando, escondendo e reescrevendo o que é dele, e a cópia
  acompanha — as dicas do modo raster somem no modo vetorial, as do resultado
  só existem depois de gerar, e sem nenhuma dica aplicável o ⓘ não aparece.
  Avisos de estado e resultados (com `id` ou dentro de `.hout`) nunca são
  escondidos. Texto gerado por código entra na regra recebendo a classe
  `gm-card-help-text` na origem (as duas listas de fontes do perfil, em
  `25-geoprocessing-tin.js`). A regra está ligada só no painel de perfis
  (`helpHosts='#sidePerfis'`: Perfil Longitudinal, Perfil Transversal, Seções
  Transversais e Estabilidade de talude). Para ligar em outra ferramenta,
  acrescente o seletor e confira os textos um a um.
- **O menu de texto do aparelho nunca fica por cima dos comandos do GeoMine.**
  Pedido de 19/11/2026, com o print do iPad mostrando "Colar / Selecionar /
  Selecionar Tudo / Ferramentas de Escrita / Formatar" sobre o menu da feição.
  O iPad monta esse menu a partir do cursor de texto ou da seleção que estiver
  viva na página; ele não depende do evento `contextmenu`, então cancelar o
  evento não basta. A causa encontrada foi um cursor esquecido numa célula da
  tabela de atributos (`td contenteditable`, o único conteúdo editável do
  aplicativo): `clearNativeEditing` só removia seleção não colapsada, e o
  cursor é justamente uma seleção colapsada; o WebKit conserva o cursor de um
  `contenteditable` quando o clique seguinte cai em área sem seleção de texto
  (o mapa); e a tabela fechada continua na página, com altura zero. Regras,
  em `installNativeContextGuard` (`src/modules/ui/touch-workspace.js`) e em
  `13-attribute-table.js`: (1) todo clique secundário fora de um campo de
  texto — botão direito, `contextmenu` do iPad, toque longo — encerra a edição
  que ficou em outro lugar: tira o foco do campo e remove cursor e seleção,
  em qualquer ponto da tela e também da aba Cava para a página de fora; (2) um
  campo que perde o foco de verdade não deixa cursor para trás (com a janela
  em segundo plano o cursor espera a volta); (3) fechar a tabela de atributos
  por qualquer caminho grava a célula e solta o cursor. Dentro de um campo de
  texto o menu do aparelho continua valendo — é por ele que se cola um valor
  no iPad — e o texto selecionado no histórico de comandos continua
  selecionado ao receber o clique direito. Não mude um menu do GeoMine para
  `contenteditable="false"` esperando resolver isto: o menu do aparelho vem do
  cursor que ficou em outro elemento, não do menu clicado. Este comportamento
  só existe no WebKit do iPad; fora dele o que se testa é o estado que o
  provoca (elemento focado e seleção do documento com o menu do GeoMine
  aberto). O mecanismo foi conferido no código-fonte do WebKit:
  `clearSelectionIfNeeded` (`FocusController.cpp`) não limpa a seleção de um
  `contenteditable` quando o foco muda depois de um clique;
  `prepareSelectionForContextMenuWithLocationInView` (`WebPageIOS.mm`) sempre
  manda apresentar o menu no clique secundário e no toque longo, sem mexer na
  seleção quando o ponto está em área `user-select:none`; e
  `canPerformActionForWebView` (`WKContentViewInteraction.mm`) só habilita
  Colar, Selecionar, Selecionar Tudo e Formatar com cursor ou seleção viva —
  sem eles o menu não tem o que mostrar.
- **Lixeira ligada na subaba Recortada da Cava.** Pedido de 28/11/2026, print
  IMG_0300, com a lixeira da barra circulada, desligada: "botão não está apto,
  tenho que poder apagar aqui também quando quiser". Na Recortada o módulo
  desliga os botões do motor fora de uma lista curta (`liberados`, em
  `aplicaVarianteCava`), porque o corte é um resultado congelado; a lixeira
  entrou na lista. (1) Ali ela **apaga a Recortada daquele desenho** — as linhas
  recortadas e o MDT recortado — depois de uma pergunta, pelo caminho comum
  (`deleteVectorLayer`/`deleteRaster`), então o Desfazer do app (na aba 2D) traz
  tudo de volta e um novo Recortar refaz o corte. (2) **A Bruta não é tocada**: o
  clique é interceptado antes de chegar ao "Limpar desenho" do motor, que
  apagaria o desenho inteiro. O nome do botão muda com a subaba ("Limpar
  desenho" / "Apagar a Recortada"). (3) A subaba Recortada só existe enquanto o
  resultado existe (`renderAbas` usa `resultadoCavaDisponivel`); antes, apagado
  o resultado pela árvore, ficava uma aba que não abria nada. (4) No projeto que
  só tem a Recortada (`somenteRecortada`, o pacote exportado do desenho) a
  lixeira continua desligada: não há Bruta para onde voltar, e a exclusão segue
  pela árvore de camadas. Teste em `mining/cava2-lixeira-recortada.test.cjs`.
- **Lixeira num desenho vazio exclui o desenho.** Pedido de 28/11/2026, print
  IMG_0301, subaba "Bruta DCE 2" com a dica "Limpar desenho" à vista: "e aqui
  não está funcionando". Um desenho sem limite não tem o que limpar e, como
  também não tem camada na árvore, não havia por onde excluí-lo: a aba vazia
  ficava para sempre. Agora, com o desenho **já vazio**, a lixeira exclui o
  próprio desenho (a aba) e abre o vizinho, sem pergunta (`removeDesenhoVazio`).
  Com limite ou bancadas ela continua sendo o "Limpar desenho" de sempre — a aba
  fica, o aviso diz que um segundo toque a exclui. Vazio é sem nada mesmo
  (`desenhoSemNada`): sem limite no motor, sem limite sendo desenhado (aí a
  lixeira só cancela o traçado; o motor informa por `__api.drawingInProgress`),
  sem camada gerada, sem interseção e sem Recortada. O nome do botão acompanha:
  "Limpar desenho" / "Excluir este desenho vazio". Testes no mesmo arquivo.
- **O ✕ da aba ativa da Cava exclui a aba.** Pedido de 20/12/2026, print
  IMG_1059 com as abas "Bruta DCE 1 A", "Bruta FINAL", "Recortada FINAL",
  "Bruta FASE 1" e "Recortada FASE 1": "e também de poder apagar as abas das
  feições brutas geradas". Cada Recortar de um desenho que já tem recorte gera
  uma revisão com a sua aba Bruta; a Recortada saía pela lixeira, mas a Bruta só
  saía limpando o desenho e tocando de novo na lixeira — e, com Recortada, não
  saía (pela árvore de camadas saía, levando a aba da Recortada junto). A aba
  ativa ganhou um **✕** ao lado do ✎ (`excluiAbaAtual`). (1) **Na Bruta** ele
  exclui a Bruta (`excluiBruta`): a aba, as camadas da Bruta e o grupo vazio
  dela. **A Recortada, o MDT recortado e o sólido não são tocados**: o registro
  vira "só Recortada" (`somenteRecortada` + `brutaExcluida`, gravados no
  projeto; a receita do desenho fica guardada nele) e a aba da Recortada
  continua, com a lixeira ligada e o Recortar desligado. Sem Recortada o
  desenho sai inteiro; aba vazia sai sem pergunta. (2) **Na Recortada** é a
  lixeira da subaba; num desenho cuja Bruta já foi excluída a aba sai junto com
  os produtos. (3) Pergunta antes, dizendo o que sai e o que fica, e **um
  Desfazer repõe** aba, camadas e grupo: o do app (`cava2RawDeleted`, em
  `doUndo`) ou o ↶ da barra da Cava, que fica ligado na aba que sobrou enquanto
  essa exclusão for a última ação. (4) A "Lixeira" da barra continua igual
  (limpa o desenho; vazio, exclui). De passagem: o ✎ (e o ✕) nasciam
  desligados depois de um Recortar, porque as abas eram desenhadas com o
  recorte em curso — agora são redesenhadas ao fim dele. Teste de navegador em
  `mining/cava2-excluir-aba.browser.test.cjs`.
- **Rampa da Cava/DCE: a inclinação pedida vale em todo o trajeto, não na
  média.** Pedido de 28/11/2026, print IMG_0303 (régua marcando +14,20 % entre
  dois pontos de uma rampa de 12 %): "não é a média da inclinação, é a
  inclinação toda; não pode ter pontos com 18 % e outros com 8 %. Podemos
  admitir 12,1, 11,99, 12,2, 11,98". A auditoria do motor
  (`cava-pilha-v106.html`) achou cinco causas, todas corrigidas:
  (1) **cota pelo eixo.** A cota de cada seção era proporcional ao avanço sobre
  a linha-guia da bancada; o eixo da rampa não anda no mesmo passo que ela
  (migra entre afastamentos e, nos cantos, percorre mais ou menos chão). A
  média do trecho fechava e a inclinação local ia de 9 % a 22 % em janelas de
  5 m. Agora a cota é proporcional ao comprimento **real do eixo** até a seção
  (`faixaCorredorInt`).
  (2) **sem dobra no canto.** Em canto vivo virado para o lado de dentro, a
  paralela da borda se cruzava (vai e volta de 2 a 14 m) e o eixo, ponto médio,
  herdava a dobra: caminho que não existe, contado no comprimento. As amostras
  do canto passam a valer a **quina de verdade** da borda de dentro e a pista
  vira um leque em torno dela (`limpaBordaDeDentro`: vale com o canto no meio,
  no começo ou no fim do trecho; o par borda de fora/borda de dentro é
  mantido, nenhum ponto é criado ou retirado).
  (3) **partida reta quando há canto entre dois trechos.** A aresta de partida
  "colinear com a chegada do trecho anterior" deitava sobre a pista (3·W
  adiante) e as seções seguintes voltavam até 40 m. Acima de 60° de inclinação
  a partida é a seção reta comum.
  (4) **comprimento do trecho medido de verdade.** A iteração que acerta o
  comprimento usava `compEixo`, que descarta o maior segmento quando ele destoa
  do passo — feita para um salto de costura que hoje não existe — e jogava
  fora 6 a 7 m legítimos depois de um canto: o trecho saía com 9,4 % numa rampa
  de 10 %, ou batia no teto e ficava com 13 % numa de 12 %. Agora vale o
  comprimento que o próprio trecho mediu (`corr.eixoL`), com tolerância de
  0,1 % (12 % fica entre 11,99 e 12,01).
  (5) **o aviso diz o trecho e o número**, e só para trecho que ficou no
  desenho: "rampa não cabe no perímetro — trecho da cota 60 à 70 encurtado:
  14,5 % no eixo (pedido 12 %)". Isso continua acontecendo onde a rampa
  realmente não cabe (último banco de uma pilha de topo pequeno); antes as
  dobras escondiam o número (aparecia 12,1 %).
  O painel de resultados da aba Cava mostra a auditoria do que foi gerado:
  "Inclinação no eixo (mín–máx)", em janelas de 5 m, e "Nas bordas (mín–máx
  em 10 m)". **O que não muda:** cada seção da pista é uma linha de
  nível (borda de fora, eixo e borda de dentro na mesma cota) — o corte pelo
  MDT depende disso (`cava2-terrain-contact.js`). Por isso, num canto vivo, a
  borda de dentro sobe o mesmo desnível num caminho mais curto e fica mais
  íngreme que o eixo (e a de fora, mais suave): é geometria, não erro, e
  aparece no painel e num aviso; para suavizar, arredonda-se o canto do
  desenho. A inclinação de projeto é a do **eixo**. Não troque a regra por
  "cada linha sobe no próprio ritmo": a seção deixaria de ser nivelada (até
  1,3 m de desnível transversal num canto de 90°).
  **Régua › 2 pontos sobre linhas:** dois pontos da mesma linha medem **pelo
  traço**. `measDistAoLongo` comparava o objeto da feição, que muda quando a
  camada é regravada entre os dois toques (as camadas da Cava/DCE são
  republicadas a cada alteração e no salvamento automático): a medida caía na
  corda reta, que numa curva encurta a distância e infla a declividade (28 %
  no caso de teste, onde o traço dá 12,0 %). Agora vale mesma camada, mesmo
  índice de feição e mesmo anel, com a geometria atual da camada.
  Testes: `mining/cava2/cava-rampa-inclinacao.test.cjs` (qualquer janela de
  5 m do eixo com a inclinação pedida, em reta, canto no meio, no começo e no
  fim do trecho, duas quinas e partida depois de canto) e
  `validation/regua-pelo-traco.test.cjs`. Projeto já salvo: as linhas da
  camada Bruta são regeradas quando o desenho é aberto na aba Cava; a Recortada
  é um corte congelado e só muda recortando de novo.
- **Linhas das bancadas sempre com vértices retos — nada de transição
  suavizada.** Pedido de 28/11/2026, print IMG_0306 (aba Cava, dois pontos
  circulados junto de uma "berma ✎"): "essas suavizações aqui não devem
  aparecer; e quando eu edito, suavizado; sempre tem que ser com vértices
  retos". O motor (`cava-pilha-v106.html`) fazia curva em dois lugares:
  (1) **abertura da rampa na costura.** Quando a rampa completa uma volta, as
  linhas das bancadas e a própria pista recuam uma largura de rampa antes da
  boca. Esse recuo era um cosseno ("sem quinas"), desenhado em cada linha com
  13 pontos extras: um "S" de dezenas de metros. Agora é **uma reta entre dois
  vértices** — onde a abertura começa e a costura — em `anelComRampaInt` (linhas)
  e em `faixaCorredorInt` (bordas e eixo da pista, com amostra exata no começo
  da abertura). O comprimento da abertura não mudou; as linhas passaram de ~20
  para ~8 vértices.
  (2) **berma editada.** O alargamento de uma berma arrastada usava um perfil
  suave (smoothstep) nos vértices que caíam dentro da janela da edição; agora é
  sempre a tenda reta — zero num vizinho, o valor cheio no vértice arrastado,
  zero no outro vizinho (`offsetBermaVar`).
  (3) **linha congelada (❄, marcada "berma ✎") de projeto já gravado.** O
  desenho final de cada junta fica guardado no projeto ponto a ponto
  (`_travas[].P`), com as 13 amostras da curva antiga — sem tratar, justamente
  as linhas do print continuariam curvas. Na regeneração, o desenho gravado sem
  a marca `reto` é solto e refeito a partir do contorno da junta (`S`, que é o
  que a mantém no lugar e não tem curva), uma vez, e regravado com a marca
  (`soltaDesenhoAntigo`, `repinaJuntas`, `fixaAnel`). Medido num projeto com
  quatro juntas gravado pela versão anterior: fora da abertura da rampa a linha
  fica onde estava (maior diferença 6 cm); na abertura, até 1,3 m (a curva
  contra a reta).
  Não volte a amostrar curva nem a usar perfil suave em linha de bancada: canto
  é vértice. Continuam curvos, de propósito: o retorno em gancho (arco com o
  raio de curva pedido) e a linha de interseção com o terreno (é o terreno).
  A inclinação da rampa continua constante no eixo (a auditoria foi repetida)
  e o arrasto de vértices não mudou (120 arrastos do mesmo vértice, com os dois
  ❄, deram o mesmo resultado antes e depois). Os dois vértices da abertura
  passam a ser cantos de verdade: com um ❄ ligado aparecem como pontos de
  arrastar, como os demais pontos da rampa. No topo de uma pilha em que a rampa
  já não cabe, o último banco pode caber ou não de forma diferente da versão
  anterior (o aviso "rampa não cabe" / "a linha exterior comporta só…" continua
  dizendo o que ficou).
  Teste em `mining/cava2/cava-vertices-retos.test.cjs`. Projeto já salvo: as
  linhas são regeradas quando o desenho é aberto na aba Cava; a Recortada só
  muda recortando de novo.
- **O 2D mostra as mesmas linhas da aba Cava.** Print IMG_0312 de 29/11/2026:
  "linhas não aparecem — somente no modo 2D; no modo Cava elas aparecem". A
  camada "… — Bruta" recebia cada crista e cada pé **cortado** onde passava por
  dentro de um trecho de rampa, e da rampa só as duas bordas e o eixo; a aba
  Cava traça o anel inteiro e o contorno fechado de cada trecho. No 2D a rampa
  parecia começar no ar, no meio da berma (147 m de linha a menos num desenho de
  teste de 6 bancadas). Agora `feicoesCartograficasDoDesign` publica o anel
  **inteiro e fechado** — só o de fora de cada bloco é aberto, e só na boca da
  entrada externa, como a aba Cava desenha — e, para cada trecho, as travessas
  do começo e do fim que nenhum anel já desenha (`cava2ArestasDeRampa`, as mesmas
  da Recortada; chaves `L|rampa|bloco|trecho|inicio` e `…|fim`). Com o anel
  inteiro no 2D, selecionar uma crista ou um pé para "Nova … da linha
  selecionada" pega a linha toda. Quem tinha apagado **pedaços** de um anel no
  esquema antigo: na primeira publicação o registro é convertido
  (`cava2ConverteApagadasDeAnel`, marca `aneisInteiros` no desenho) — o anel só
  continua apagado se todos os pedaços dele estavam; se sobrava algum, volta
  inteiro. Teste em `mining/cava2-linhas-2d-iguais.test.cjs`.
- **Linhas sem bico ("spikes não podem aparecer").** Mesmo print. Três causas:
  (1) **afastamento** — uma aresta curta ao lado de um canto some antes da
  distância pedida e saía ao contrário: a linha passava do canto e voltava (3 a
  6 m). Com um vértice quase alinhado antes do canto (os vértices repostos sobre
  a linha ficam assim) nada se cruza, e desde o afastamento exato de 28/11 o
  "desdobra" não rodava mais quando a linha tinha outro cruzamento. Agora
  `afastaExato` retira a aresta que inverte, na ordem em que elas somem, e põe
  o canto no encontro das paralelas vizinhas (`resolveInversoes`); o chanfro de
  canto muito agudo vale só para o canto que o afastamento contorna por fora;
  e as contas são feitas perto da origem (em UTM o arredondamento escondia o
  defeito que num desenho perto da origem não aparecia). **Conferência dentro
  do próprio `offsetU`**: o resultado exato só vale se toda aresta for paralela
  exata de uma aresta da origem, nada ficar a menos da distância pedida e o
  contorno encolher de fato (`defeitosDoAfastamento`); senão vale o cálculo
  publicado até então, guardado sem mudança em `afastaComoAntes` — num anel
  quase fechando o desenho sai igual ao de antes. Medido em 3.498 afastamentos
  de 46 desenhos: 16,9 km de aresta fora da paralela exata → 4,8 km; melhor em
  363 casos, pior em nenhum.
  (2) **degrau da chegada da rampa** — as pontas do degrau vinham prontas e a
  linha era emendada nelas pela ordem do arco, largando os vértices a menos de
  uma "margem" do corte. Com a chegada inclinada (perto de um canto do
  contorno), a linha passava da reta do degrau e voltava, e um canto de verdade
  do contorno virava uma corda de dezenas de metros. Agora as pontas do degrau
  são os **encontros** da reta com a linha recuada e com a intocada
  (`encaixaCorte`, dentro de `anelComRampaInt`); o que passa da reta sai, o
  canto largado volta com a identidade; se a reta dada não encontra as linhas
  do anel, vale o corte natural; e se a área do anel mudar mais de 20–25 %,
  fica o de antes.
  (3) **rampa que quase fecha a volta** — o comprimento da janela na linha
  recuada era a diferença entre duas projeções e dava ~0 em vez da volta
  inteira: o anel saía com poucos m² e o desenho era truncado com o aviso de
  que "a parede fecha" (`voltaCerta`).
  Em 62 desenhos de teste (inclusive 48 sorteados em UTM) os bicos caíram de 158
  para 49; os que restam estão no último anel ou no último trecho de rampa,
  onde a rampa não cabe, e numa cunha legítima do contorno. Nenhum desenho perde
  bancada; quatro ganham uma. Inclinação da rampa idêntica. Auditorias no
  rascunho: `bicos-audit.cjs`, `offs-compara.cjs`. Testes em
  `mining/cava2/cava-sem-bicos.test.cjs`.
- **A Interseção apagada volta quando o limite muda.** Pedido de 29/11/2026:
  "agora não está aparecendo a linha de interseção", na aba Cava e no 2D, depois
  de o DCE ter sido redesenhado. Apagar a camada "Interseção — …" marca a saída
  como excluída pelo usuário (`suppressedOutputs.intersection`), e a marca ficava
  para sempre na receita do desenho: sobrevivia a salvar, reabrir e redesenhar.
  Agora ela vale para o limite que existia quando a camada foi apagada
  (`suppressedLimitKey`, chave das linhas desenhadas dos blocos): com o mesmo
  limite a interseção continua apagada; com outro limite, ou um vértice dele
  movido, volta a ser dinâmica (`cava2SoltaIntersecaoSeLimiteMudou`, chamada em
  `publicaCorteMdt`). Marca antiga, sem chave, é solta na primeira conferência —
  é o que traz a interseção de volta nos projetos já gravados. As saídas do
  Recortar não mudam. Teste em `mining/cava2-intersecao-volta.test.cjs`.
- **A interseção não é produto do Recortar.** Pedido de 29/11/2026 (prints
  IMG_0317 e IMG_0320): "a linha ainda não está aparecendo … ainda sem a linha
  de interseção", com o MDT de trabalho escolhido. Causa: a migração
  `migraSaidasRecortadasAusentes`, feita para projetos que guardam a receita de
  um Recortar sem os produtos dele (a Recortada apagada), marcava como excluídas
  pelo usuário **todas** as saídas, a interseção dinâmica junto, e fazia isso a
  cada abertura do projeto, sempre com a chave do limite daquele momento. Um DCE
  que já tinha sido recortado e teve a Recortada apagada ficava sem a camada
  "Interseção" para sempre, na aba Cava e no 2D: a marca antiga era solta e a
  migração a punha de novo. Agora: (1) a migração marca só os produtos do
  Recortar (linhas recortadas, áreas, MDT recortado); (2) uma vez por desenho
  (`intersecaoRevista`, gravado na receita; desenho novo já nasce revisto) a
  marca de interseção excluída é solta na abertura, venha de onde vier — até
  aqui ela não era confiável —, e daí em diante vale a regra de sempre: camada
  "Interseção" apagada continua apagada enquanto o limite não muda; (3) quem
  apagou a camada tem dois caminhos à vista para trazê-la de volta sem mexer no
  limite: **escolher o MDT de trabalho** (mesmo que seja o mesmo) e o botão
  **↺** da barra dos desenhos, que passa a contar a camada Interseção apagada
  ("↺ 1") e a devolvê-la junto com as feições apagadas. Testes em
  `mining/cava2-intersecao-nao-e-do-recorte.test.cjs` e
  `mining/cava2-intersecao-volta.test.cjs`.
- **Aba Cava: linha de fora como limite.** Pedido de 29/11/2026: o DCE "inicia em
  uma linha de pé; faça a linha de crista, para fora, e essa linha eu usarei
  como limite … crista da bancada de baixo, pois é um DCE". Botão novo na barra
  da aba Cava (quadrado com seta para fora, antes da lixeira): cria, por
  afastamento exato de **uma berma para fora e na mesma cota**, a linha do tipo
  contrário — crista de baixo no DCE, pé de cima na cava — e ela passa a ser a
  linha desenhada do bloco (`abreLinhaDeFora`). O gerador abre a berma para
  dentro e o primeiro pé cai em cima da linha antiga: as linhas que já existiam
  não saem do lugar (se saíssem mais de 0,25 m, é desfeito e avisado). Bermas
  editadas e linhas congeladas passam para a geração seguinte. Só no primeiro
  bloco e uma vez. O seletor CRISTA/PÉ do painel está aposentado (escondido):
  não oriente o usuário a usá-lo. Teste em
  `mining/cava2/cava-linha-de-fora.test.cjs`.
- **Recomeçar um desenho a partir de uma linha.** Pedido de 28/11/2026: "eu devo
  poder selecionar qual linha eu quero usar … começar uma nova cava, e tudo que
  foi desenhado antes vai apagado; eu devo poder recomeçar sempre que eu
  quiser". Dois caminhos:
  (1) **na aba Cava**, com uma linha selecionada (ferramenta de editar, sem ❄
  ligado), a **seta roxa** junto do ❄ de dentro: depois da pergunta, a linha
  vira a linha de partida do desenho, na cota e com o papel (crista ou pé) que
  tinha; bancadas, rampa, continuações, bermas editadas e linhas congeladas são
  apagadas e as bancadas são geradas de novo a partir dela com os parâmetros do
  painel (`recomecaDaSelecao`); um desfazer devolve;
  (2) **no "＋ Nova"**, as opções "Nova cava/DCE da linha selecionada no 2D": a
  feição selecionada na aba 2D (linha ou polígono, inclusive uma linha da
  Recortada) vira o limite de um desenho novo, na cota dela
  (`novoDesenhoDaFeicao`; a importação existia sem botão). Linha aberta é
  fechada por uma reta entre as pontas. Sem feição selecionada, avisa e não
  cria aba vazia. Teste em `mining/cava2/cava-recomeca.test.cjs`.
- **Apagar a camada de um desenho da Cava pergunta antes.** Apagar a camada
  "… — Bruta" na árvore de Camadas apaga também o desenho editável inteiro
  (limite, bancadas, rampa, edições e a aba), de propósito — senão o motor
  republicaria a camada. Em 28/11/2026 uma cava bruta foi perdida assim, durante
  uma exclusão de camadas marcadas, e o projeto foi salvo em seguida (o desfazer
  só vale até recarregar). Agora `deleteVectorLayer` pergunta antes, dizendo o
  nome do desenho e o que sai; com "Cancelar" nada é apagado, e na exclusão de
  várias marcadas a camada do desenho fica e é informada como mantida. A
  Recortada continua com a pergunta própria. Teste em
  `validation/cava-pergunta-ao-apagar-camada.test.cjs`.
- **Aba Cava: descongelar a linha sem que ela volte.** Pedido de 28/11/2026:
  "a linha descongelada fica onde está, mas deverá obedecer a nova linha que será
  realizada, para assim ir ajustando todo o desenho; ela não deve nunca voltar à
  posição inicial". Uma linha congelada (❄, "berma ✎") é uma junta com contorno
  próprio; o ↺ a solta e devolve a berma ao padrão (a linha volta). O botão novo
  — um **❄ riscado**, além do ↺, na linha que tem junta congelada — só marca a
  junta como `solta`: o contorno fica (a linha não sai do lugar), a marca azul e
  o rótulo somem, ela deixa de bloquear o arrasto das outras linhas ("passaria
  por cima de uma linha fixada") e, quando outra linha é movida sem ❄, é levada
  junto pelo mesmo deslocamento (`transportaParaDentro` com filtro; se não
  couber, fica onde estava). Com um ❄ ligado noutra linha vale o de sempre: o
  lado que anda leva as juntas dele. Editar de novo a própria linha com ❄ volta
  a congelá-la. Uma junta ainda congelada entre a linha movida e a descongelada
  segura o movimento (é o que congelar significa). Teste em
  `mining/cava2/cava-descongela.test.cjs`. **Desde 23/12/2026 as outras linhas já
  se refazem no momento em que se descongela** (ver "Linha congelada anda
  sozinha").
- **Aba Cava: descongelar à vista.** Pedido de 29/11/2026 (print IMG_0322):
  "tem que aparecer a opção de descongelamento das linhas que outrora foram
  congeladas quando clico no ícone de selecionar linhas". O ❄ riscado só
  aparecia depois de acertar com o dedo exatamente a linha congelada, e a 94 px
  dela. Com a ferramenta de selecionar/editar linhas ligada (botão da barra da
  aba Cava, seta ou vértices da barra de baixo, "escolher linha"):
  cada linha congelada (junta ainda não solta, inclusive as dos bancos que só
  acompanharam) fica em azul mais grosso e ganha o seu **❄ riscado em cima
  dela**, no trecho visível mais perto do meio da tela, a 22 px ou mais dos
  vértices e dos "+" e a 30 px dos outros botões (`botoesDeDescongelar`, o mesmo
  cálculo para o desenho e para o toque) — um toque descongela aquela linha; ao
  lado do ✓ e da mãozinha aparece **"Descongelar todas (N)"** (`b_descongelar`),
  que descongela todas de uma vez, e sem nenhuma congelada diz "Nenhuma linha
  congelada", apagado, para a opção nunca parecer sumida. O toque no ❄ riscado
  vem depois dos vértices e dos "+" e antes da seleção da linha; no "escolher
  linha" ele descongela e não vira limite. Com um lado congelado na seleção, ou
  durante um arrasto, os botões das linhas não aparecem (os vértices da linha
  laranja mandam). Junto foi corrigido o que fazia a descongelada **não
  acompanhar** em alguns arrastos: quando, com ela acompanhando, o desenho
  passava a comportar uma bancada a mais, isso era tratado como "não coube" e a
  linha ficava parada sem aviso. Agora só perder bancada é "não coube" (e é
  avisado); as juntas são contadas a partir da linha desenhada, então uma
  bancada a mais na ponta não as desloca. Testes em
  `mining/cava2/cava-descongela-a-vista.test.cjs` e
  `mining/cava2/cava-descongela.test.cjs`.
- **Aba Cava: o ímã (snap) e o ORTO valem também no desenho da cava.** Pedido de
  29/11/2026 (print IMG_0316, com a janela "Snap e desenho ortogonal" aberta
  sobre a aba Cava e o R sendo marcado junto de um canto): "snap tem que
  funcionar no modo Cava também". As opções da barra de baixo só valiam no mapa
  2D. O motor passa a pedi-las ao GIS a cada toque (`setSnapSource`, função
  `opcoesDoImaParaACava` da ponte — sem sincronização: o que está marcado na
  janela é o que vale): ligar/desligar, vértice, ponto médio, extremidade,
  ponto mais próximo da linha, centro da feição, alcance e ORTO (F8 dentro da
  aba pede o ORTO ao GIS). **Alvos:** o próprio desenho (linhas-base, cristas,
  pés, rampas) e as camadas do 2D que a aba mostra como referência (cada item de
  contexto leva `layerId`; em "só a camada ativa" vale a camada ativa da árvore,
  e o desenho quando é ele a camada ativa). **Onde vale:** desenhar o limite
  (a prévia já mostra o alvo), marcar o início da rampa (o R gruda no vértice ou
  no meio do lado da linha-base tocada; sem alvo ao alcance fica o ponto mais
  próximo, como antes), traçar a seção A–A′ e arrastar vértices da linha-base e
  das linhas com ❄. **Regras, as do 2D:** alvo discreto ganha do ponto na linha;
  tolerância em pixels (15 no mouse, 22 no dedo — o dedo parado chega aos
  comandos como "mouse", então vale a hora do último toque); com o ORTO o ímã só
  afina a distância, não solta o eixo (desenho: último vértice; arrasto: posição
  inicial); um anel verde-água marca onde grudou. **No arrasto:** o bloco
  arrastado e as continuações dele não atraem, e as linhas do próprio desenho
  que já estavam ao alcance do vértice quando ele foi pego não o seguram (o
  limite de um bloco de continuação nasce a uma berma da última linha do bloco
  de fora; sem isso um ajuste pequeno saltava para ela). As camadas do 2D atraem
  sempre, salvo o lado sobre o qual o vértice já está. Curvas de nível longas
  são percorridas por caixas de 48 pontos. A régua continua com o "Grudar"
  próprio do painel; as guias de vértices (paralela/perpendicular) ainda não
  existem na aba Cava. Teste em `mining/cava2/cava-ima.test.cjs`.
- **Começo e chegada da rampa: degrau reto, e só afastamentos exatos.** Pedido de
  29/11/2026 (print IMG_0315, aba Cava junto do R): "ainda offsets errados" — a
  crista e o pé ao lado do 1º trecho fora do paralelo, com um degrau atravessado.
  Medido com o gerador rodando sem tela, em 2.205 posições do R (cinco contornos,
  cava e pilha, os dois sentidos, linha desenhada como crista e como pé): em 59 a
  70 % dos desenhos havia linha que não era paralela à linha desenhada nem degrau
  — 108 a 152 km de linha fora do afastamento. Cinco causas, todas no motor
  (`cava-pilha-v106.html`):
  (1) **Projeção física da entrada — desligada** (`ENTRADA_FISICA=false`). Ela
  refazia as linhas antes do R como faces de uma pista prolongada para fora do
  limite (abaixo da base): tirava *todas* as bancadas do afastamento por centenas
  de metros, com erro crescendo a cada banco (0,7 m no 1º, 2,3 m no 5º — o recuo
  inteiro saía multiplicado pelo cosseno do ângulo da pista), era recusada em 4
  de cada 5 posições do R (aviso "Projeção da entrada: não foi possível…",
  ficando a abertura oblíqua) e, num bloco de dentro, herdava a do bloco de fora
  — a origem mais provável do print. As linhas das bancadas são sempre paralelas
  à linha desenhada. A pista de acesso para fora do limite continua desenhada
  (`projetaEntradaExterna`); o código da projeção ficou no arquivo, sem uso.
  (2) **Abertura oblíqua de 4 larguras antes do R** — só continua onde a
  *estrada* passa (volta fechada, em que a pista precisa desse comprimento para
  trocar de faixa). Onde ela não passa o começo da janela é um degrau reto
  (`ABERTURA_RETA`, `reta`).
  (3) **O degrau do começo, no lugar exato** (`portalExato`, e em `geraDesign`
  `portalDe`/`bocaR`/`tBoca`/`recBoca`): perpendicular ao lado por onde a rampa
  sai e, em cada linha de dentro, a mesma distância para trás que a linha recuou
  para dentro — o talude e a berma contornam a ponta da pista. (Com todos os
  degraus no alinhamento do R o pé encostava na crista ao longo do degrau: berma
  zero ali, e a guarda entortava o degrau do pé em até 5 m.) Canto saliente antes do
  degrau: não há degrau, só o canto onde o lado sem rampa encontra a paralela
  recuada — nada de diagonal de canto a canto (fazia bico). Em desenho fundo,
  quando o recuo do degrau alcança a chegada da rampa, a volta é dada por fechada
  (`montaAnel`, `janAnt`), como quando a estrada cruza a costura.
  (4) **Chegada a menos de uma largura de um canto.** O ponto de dentro do degrau
  fica na paralela recuada do lado em que a rampa chega, prolongada até o degrau
  se preciso (`noLadoDeChegada`); sem reta dada, o degrau é a perpendicular do
  próprio lado. Antes o ponto sumia e a linha virava uma corda reta do começo da
  rampa até a chegada (dezenas a centenas de metros), ou o degrau atravessava
  para o lado seguinte. Canto sem bico também ali (`semBico`).
  (5) **Guarda e cantos.** `garanteDentro` só retira como bico ponto que ela
  mesma empurrou (`despika(P, so)`): bastava um ponto andar 0,3 m para o
  tira-bico apagar qualquer canto de menos de 60° da linha inteira — a ponta de
  um contorno agudo virava uma diagonal, e a linha seguinte desabava junto. E o
  vértice de um canto dentro da janela vai para o canto de mesmo rótulo da linha
  recuada (`nos`/`entreNos`, fração do arco de nó a nó), não para um ponto a
  decímetros dele.
  **Resultado, mesmas 2.205 posições:** linha fora do afastamento 108–152 km →
  10–20 km; desenhos com alguma aresta fora 59–70 % → 7–12 %; avisos sobre a
  entrada 339–376 → 7–11 (só "Entrada reta: o prolongamento cruza outra
  parede"). Em 298 desenhos de conferência: linhas que se cruzam 2 → 0, bicos
  177 → 105, e 10 bancadas a mais passam a caber. **O que resta** é do topo de
  desenho que fecha — o último pé quando um braço do contorno some, e o trecho
  em que a rampa não cabe (com aviso) — e já existia.
  **Projeto já gravado:** as linhas livres são regeradas ao abrir o desenho na
  aba Cava. As congeladas (❄) têm o desenho gravado: a marca passou a `reto:2`,
  o desenho com a marca antiga é solto e refeito uma vez a partir do contorno da
  junta, e o estado da rampa guardado nela (`est`) ganha a posição do degrau
  (`esc`) — o resto dele não muda. A linha congelada fica onde estava, salvo
  junto do começo da rampa (até uma largura de rampa) e onde uma ponta aguda era
  cortada (passa a ter a ponta, como as linhas de fora dela). A Recortada só
  muda recortando de novo.
  Não volte a ligar a projeção da entrada, a pôr todos os degraus no alinhamento
  do R, nem a rodar o tira-bico na linha inteira: cada um desses tira linhas do
  afastamento. Teste em `mining/cava2/cava-degrau-do-comeco.test.cjs` (o medidor
  está no próprio teste: toda aresta é paralela a um lado da linha desenhada, no
  afastamento do banco mais um número inteiro de larguras de rampa, ou é um
  degrau reto entre duas dessas paralelas).
- **Salvar mostra o tempo de cada etapa.** Ao terminar (gravado ou não), o
  painel Comandos recebe uma linha "Salvar — tempo de cada etapa" com: preparar
  o Drive, conferir os rasters, montar o arquivo (MB), enviar ao Google Drive
  (MB, Mbps, nº de partes, retomadas, parte mais lenta) e cópia de recuperação
  no aparelho. Serve para dizer onde a demora está antes de mexer em qualquer
  coisa (`alagis-130-gravacao-por-partes.js`, `drive-project-save.js`).
- **Aba Cava: o limite de um bloco de continuação é uma linha congelada — e
  descongelado acompanha o trecho anterior.** Pedido de 29/11/2026 (print
  IMG_0326, desenho dividido em dois blocos, ferramenta de selecionar linhas
  ligada): "só que ainda não aparece o botão de descongelar" — o botão dizia
  "Nenhuma linha congelada". Dividir o desenho (✂), "Escolher linha e continuar
  bermas" e "Encerrar nesta bancada" criam um bloco de continuação que não
  acompanha mais o que vem antes: mover o trecho anterior deixava o bloco parado
  (medido: a berma entre os dois indo de 8 m para 40 m num arrasto de 25 m). É a
  linha "que outrora foi congelada" de um desenho dividido, e só as juntas do ❄
  eram enxergadas pelo botão. Agora: (1) **o limite de todo bloco de continuação
  ainda preso conta como linha congelada** (`blocoCongelado`, `linhasCongeladas`):
  com a ferramenta ligada fica em azul inteiro (sem esmaecer por bloco inativo
  nem por estar abaixo do MDT), ganha o ❄ riscado em cima dele e entra no
  "Descongelar todas (N)"; (2) **descongelado** (`o.solto`, gravado no estado do
  desenho como `sl:1` só quando é), o bloco fica exatamente onde está e, a cada
  geração, é levado junto quando a linha em que se apoia mudou — a mais de dentro
  do bloco anterior na cota dele (`linhaDeApoio`, `acompanhaBlocoAnterior`,
  `geraSeguindo`, chamados no `regen`; vale para vértice movido, ❄, parâmetro,
  qualquer coisa; as continuações dele vêm atrás). **Limite que ninguém editou**
  (é a linha de partida que o ✂ criou): passa a ser a linha de partida tirada da
  linha nova — o afastamento exato, como se o desenho fosse dividido agora.
  **Limite já editado:** cada vértice guarda a distância que tinha à linha de
  apoio (`acompanhaParalelo`, o das linhas de fora do ❄), o formato fica e ele
  nunca volta ao afastamento nominal; as duas formas da linha de apoio são
  pareadas por alinhamento de sequência (`alinhaFormas`) porque um canto pode
  trocar de dono, sumir ou nascer com o movimento. O R e os retornos vão pelo
  deslocamento ali; as juntas descongeladas do bloco vêm atrás; **as congeladas
  ficam**. (3) Se com o bloco junto o desenho perderia bancadas, o limite se
  dobraria, encostaria na linha de apoio ou passaria por cima de uma linha
  congelada dele, **o bloco fica onde estava** e o motivo aparece — e ele não
  fica devendo o movimento. (4) A resposta de descongelar e esse aviso aparecem
  numa **nota sobre o desenho** (`cv_nota`, some sozinha): no iPad a barra de
  status fica escondida atrás do painel de comandos. A linha de apoio guardada
  (`o._apoio`) não vai para o projeto nem para o desfazer — ao reabrir ou
  desfazer é tirada de novo do desenho, sem mover nada; por isso o que se moveu
  com o bloco congelado não é cobrado depois. Bloco novo nasce congelado, como
  sempre; o desfazer volta a congelar. Medido em 624 movimentos (4 formas, pilha
  e cava, 2 níveis de divisão, cada vértice do limite de fora puxado −20, −10,
  +10 e +25 m): limite intacto, acompanhou em 617 (4 perderiam bancadas, 3 não
  mexiam na linha de apoio); limite editado, em 578 — nas formas regulares em
  todos, com a berma entre os blocos igual até 1 cm; numa forma com reentrância
  pequena 40 foram recusados com aviso. Testes em
  `mining/cava2/cava-bloco-descongela.test.cjs` (o gerador inteiro, sem tela) e
  `mining/cava2/cava-descongela-a-vista.test.cjs`.
- **Aba Cava: lixeira da linha — apaga a linha selecionada e todas as
  posteriores.** Pedido de 28/11/2026: "a possibilidade de apagar uma linha de
  crista ou de pé e como consequência todas as linhas posteriores serão apagadas
  também". Com uma linha selecionada (ferramenta de editar, sem ❄ ligado) aparece
  uma lixeira vermelha junto dos ❄, do lado oposto ao ✂. Ela pergunta antes e
  então o bloco passa a terminar na linha anterior (`apagaDaSelecaoEmDiante`, a
  mesma conta de altura do ✂); as continuações (blocos depois dele), as bermas
  editadas e as linhas congeladas das bancadas apagadas saem junto; as linhas
  anteriores não mudam; um desfazer devolve tudo. "Posteriores" = geradas depois
  dela (para cima na pilha, para baixo na cava). Quando a linha que sobraria é a
  borda de dentro de uma berma, ela sai também: o desenho termina na linha do
  banco. A pergunta é feita pela página, porque o quadro da aba Cava não tem
  permissão de abrir janelas (`confirm` dentro dele devolve "não" calado).
  Teste em `mining/cava2/cava-apaga-linha.test.cjs`.
- **GEOMEC: camada de seção apagada continua apagada.** Pedido de 28/11/2026
  (print IMG_0310): "eu apago essas camadas com as seções geotécnicas, mas
  quando atualizo a página elas aparecem novamente". Desde 23/11 toda seção
  cortada no mapa ganhava a sua camada sempre que as camadas eram conferidas —
  inclusive a que o usuário tinha acabado de apagar. Agora a seção guarda que a
  camada dela já existiu (`camadaNoMapa`, gravado com o projeto): a que já
  existiu e não está mais lá foi apagada de propósito e **não é recriada
  sozinha**. A seção continua no GEOMEC, com o cálculo; **Ver no mapa** recria a
  camada, e seção nova ou duplicada nasce com a sua. Seção de projeto antigo que
  nunca teve camada continua ganhando uma. Teste em
  `geotech/geomec-camada-apagada.test.cjs`.
- **Afastamento exato entre as linhas das bancadas (offset).** Pedido de
  28/11/2026, prints IMG_0307/0308 ("está errado aqui"): "tem que ter sempre a
  equivalência, o offset certinho, respeitando o ângulo de talude e os vértices;
  não pode inventar nada, sair nada que não esteja coerente". Regra: **toda
  aresta de uma linha é paralela a uma aresta da linha vizinha, na distância
  exata da face (altura ÷ tangente do talude) ou da berma**; um vértice é um
  vértice da linha de origem ou o encontro de duas paralelas. Três defeitos no
  motor (`cava-pilha-v106.html`) quebravam isso em contornos irregulares, mesmo
  sem rampa (65 arestas fora de paralelo nos casos de teste, até 13 m a menos
  que a face pedida; agora zero):
  (1) quando uma aresta curta some ou um braço estreito fecha, as paralelas se
  cruzam; a limpeza cortava no primeiro cruzamento e ficava com "o pedaço de
  maior área" — sobravam ganchos. `limpaAfastamento` divide o contorno em todos
  os cruzamentos (e toques) e fica só com o laço do lado certo (número de
  voltas);
  (2) os vértices de uma aresta que sumiu continuam na linha, repostos no mesmo
  ponto (`reporHandles`); o afastamento seguinte tratava dois pontos iguais como
  uma aresta de direção qualquer. `offsetU` usa os vizinhos distintos: vértices
  coincidentes são um canto só;
  (3) `garanteDentro` rodava o "tira-bico" sempre e apagava a ponta legítima de
  um braço estreito; agora a linha que já está certa não é tocada.
  Consequência: em contorno que afunila, o topo pode comportar mais bancos do
  que antes (a linha deixava de "caber" por causa do defeito), e o braço
  estreito afina banco a banco até a ponta. Não troque essas rotinas por
  simplificação, suavização ou escolha "pelo maior": o teste
  `mining/cava2/cava-afastamento-exato.test.cjs` confere a paralela exata.
  A janela da rampa e a berma editada continuam sendo as únicas exceções à
  distância nominal.
- **Linhas da Cava/DCE pretas no 2D, iguais às da aba Cava.** Pedido de
  28/11/2026: "a representação no 2D também deve ser preta, nada de linha de
  outras cores; a mesma que eu vejo no modo Cava tem que ser no modo 2D". A aba
  Cava já desenhava em preto tudo o que fica abaixo do MDT e usava as cores das
  categorias no resto; no 2D a pilha saía com crista cinza-azulada, pé cinza e
  rampa azul, e a cava em tons de marrom. Agora **todas as categorias das
  camadas de linha da Cava/DCE são pretas** (`cava2DefinicoesLinha`, em
  `cava2-workspace.js`): Limite exterior, Crista, Pé, Rampa, Retorno e
  Interseção, na Bruta, na Interseção e na Recortada, com o rótulo de cota
  também preto. Como o estilo da aba Cava vem dessas mesmas categorias
  (`estilosDoDesenho`), os dois modos ficam iguais. O que distingue as linhas é
  o traço: limite exterior grosso, crista cheia, pé tracejado e fino, rampa
  fina. Projeto já gravado: ao abrir, as cores antigas dessas camadas são
  trocadas por preto antes mesmo de a aba Cava carregar (`cava2LinhasPretas`,
  chamada em `aplicaEstadoProjeto`); só troca cor que era padrão de versão
  anterior — uma cor escolhida de propósito numa categoria fica. Não crie
  categoria de linha da Cava com outra cor. Não é linha da Cava, e continua
  com a cor própria: realce da régua e da seleção, o marcador e o rótulo "R" da
  rampa dentro da aba Cava, e o aviso vermelho de "fecha aqui". Teste em
  `mining/cava2-linhas-pretas.test.cjs`.
- **A aba selecionada fica destacada, nos dois temas.** Pedido de 28/11/2026,
  print IMG_0298, com a aba Cava circulada: "a aba que eu estiver selecionada
  tem que estar destacado". No tema claro a regra das abas
  (`body.light .a3-view-tab`) era mais específica que a do destaque
  (`.a3-view-tab.on`) e o apagava: a aba aberta ficava igual às outras, só com a
  borda azul. O mesmo acontecia com as abas dos desenhos dentro da Cava
  (`.cava2-design-tab.on`), que no tema claro são todas brancas. Agora a aba de
  vista aberta (2D, Cava, Visão 3D, Layout, GEOMEC, Licenças) é azul com texto
  branco nos dois temas, e a do desenho aberto é azul no tema claro (no escuro
  continua sendo a branca). Ao criar uma regra de tema claro para um controle
  com estado selecionado, crie também a do estado selecionado. Teste em
  `validation/aba-selecionada-destacada.test.cjs`.
- **Cava/DCE sem preenchimentos.** Pedido de 28/11/2026, print IMG_0297, com o
  grupo "DCE 1 — Bruta · preenchimento e rampas" circulado na árvore e o polígono
  cinza do topo da pilha circulado no desenho: "estes preenchimentos são
  desnecessários". (1) A camada de polígonos "… — Bruta · preenchimento e rampas"
  (Área projetada, Topo/Fundo, Rampa, Retorno) **não é mais gerada**; a que vier
  de um projeto anterior é retirada ao abrir o projeto e ao publicar o desenho
  (`cava2RetiraPreenchimentos`, em `cava2-workspace.js`), junto com o
  "preenchimento cortado pelo MDT", que já não era gerado. (2) O motor da aba
  Cava (`cava-pilha-v106.html`, `desenhaObjeto`) **não pinta mais a área do
  projeto, o topo/fundo nem a pista da rampa**: tapavam a imagem e o MDT por
  baixo do desenho. (Perguntado se a pista sombreada devia ficar, o usuário
  respondeu "pode excluir".) Da rampa ficam as bordas, o eixo e as setas de
  sentido; o nome do bloco continua no centro. (3) Não é retirado: as linhas das camadas Bruta e Recortada,
  polígonos da própria pessoa e o preenchimento de um corte congelado de projeto
  antigo (produto da pessoa, não saída reescrita pelo motor). (4)
  `feicoesPreenchimentoDoDesign` continua existindo: as pistas de rampa do corte
  pelo MDT saem dela. Teste em `mining/cava2-sem-preenchimento.test.cjs`.
- **Na aba Cava, trocar de aba não mexe no zoom.** Pedido de 20/12/2026, print
  das 13h39 no projeto de Cantagalo, com as abas "Bruta DCE 1 A", "Recortada
  DCE 1 A", "Bruta DCE 1 B"…: "toda a vez que mudo de aba na cava ele muda o
  zoom". `aplicaDesenho` (`cava2-workspace.js`) terminava sempre em "Ajustar
  vista ao desenho", inclusive na troca de aba. Agora o toque numa aba de
  desenho (Bruta ou Recortada) e a escolha na lista de desenhos **conservam a
  escala e a posição da vista** (`trocaDesenho(id, variante, true)`:
  `vistaDaCava` antes de trocar e `setView({…, vistaManual:true})` depois),
  mesmo que a vista estivesse no enquadramento automático. Se o desenho
  escolhido ficar fora da vista, a vista não pula: aparece o aviso "… está fora
  da vista. Toque em Ajustar vista ao desenho para enquadrar." Continuam
  enquadrando, de propósito: desenho novo, cópia de linha para outro desenho,
  abrir a Bruta pela árvore de camadas (`abreBrutaNaCava`),
  `CCMGISCava2.selectDesign`/`selectVariant` e a abertura do projeto. Não
  acrescente outro `trocaDesenho(…, true)` nem tire o terceiro argumento dos
  dois que existem. Teste em `mining/cava2-troca-de-aba-zoom.browser.test.cjs`.
- **Na aba Cava, o retorno inverte o sentido da rampa e as linhas seguintes
  acompanham.** Pedido de 20/12/2026, prints IMG_1043, IMG_1044 e IMG_1046 (uma
  DCE de 5 bancadas, rampa de 10 m a 10 %): "o algoritmo deve entender que o
  sentido da rampa muda a partir dali [e] todas as feições que virão na
  sequência deverão seguir o novo desenho com o retorno"; "tem que ser assim e
  poder fazer com raio menor que 10 — até o momento com raio menor que 10 ele
  buga"; "quando eu coloquei um retorno a rampa deve mudar o sentido de horário
  para anti-horário e vice-versa"; o raio digitado "é interno". Antes o gancho
  era só um desenho por cima da pista: a rampa seguia no mesmo sentido e as
  cristas e pés não o contornavam. Agora (`retornoDaRampa`, chamada por
  `geraDesignCompleto`): (1) toca-se no **lance** em que a rampa deve virar
  (rampa do painel ou rota R1, R2…); o gancho nasce no **fim desse lance**,
  plano, no patamar da bancada; (2) dali em diante a rampa segue no **sentido
  contrário** e cada crista e cada pé é o afastamento exato da linha que
  contorna o patamar; (3) o "Raio mín. de curva" do painel é, no retorno, o
  **raio interno** da curva (a borda de fora tem esse raio mais a largura da
  rampa); qualquer valor serve — abaixo da metade do espaço entre as duas
  pernas (a berma) vale essa metade, e o aviso diz o raio usado; (4) vários
  retornos fazem zigue-zague, um por lance; no último lance a curva fica na chegada, para o
  bloco seguinte; quando não cabe, a
  marca não fica e a nota diz o motivo; (5) tocar no gancho seleciona o
  retorno, e a lixeira ao lado dele o tira (ver o item seguinte);
  (6) no começo da rampa de baixo a linha do retorno abre em reta, com o
  comprimento da concordância de uma partida, e os lados dessa abertura ficam
  em `est.retorno.abertura` para o passe final dos afastamentos não a desfazer.
  Sem marca de retorno o desenho é idêntico ao de antes. Não volte a desenhar o
  gancho por cima de uma rampa que segue no mesmo sentido, nem a tratar o raio
  do painel como raio do eixo no retorno. Teste em
  `mining/cava2/cava-retorno.test.cjs`.
- **Na aba Cava, o retorno se tira pela lixeira, e o desenho volta a como era
  antes dele.** Pedido de 24/12/2026: "devo poder retirar um retorno; quando
  clicar no retorno deve aparecer o símbolo da lixeira para que eu possa
  excluí-lo, e ele volta para o estado pré-retorno". Com as ferramentas Retorno
  e Editar, tocar na curva, no ↺ dela ou de novo no lance que já vira só
  **seleciona** (`selecionaRetorno`; antes o toque na curva já apagava): a curva
  fica laranja, com a lixeira por fora dela (`lixeiraDoRetorno`, a mesma conta no
  desenho e no toque), e nada muda. A lixeira ou a tecla Delete chamam
  `apagaRetorno`: (1) se nada mudou desde que o retorno foi marcado, volta o
  passo exato de antes (`retornosFeitos`, conferido por `fotoDoDesenho`), com os
  outros retornos e o bloco seguinte; (2) senão (o desenho foi mexido, ou o
  projeto foi reaberto), `marcaRetornoNoLance` com `tira` refaz o desenho sem ele:
  primeiro com todos os outros retornos no lugar; se a linha congelada do bloco
  seguinte deixaria o talude fora da medida, pergunta se pode descongelá-la; só
  depois tira outro retorno, e a nota diz qual. O bloco que um retorno descongelou
  fica com `solto: 2` e guarda em `presa` o contorno que tinha (no projeto, `sl: 2`
  e `pr`): tirado o retorno, ele volta a ficar congelado ali
  (`recongelaOBlocoDoRetorno`). **Marca que ficou sem retorno não aparece** (pedido
  de 25/12/2026: "onde tem retorno marcado e não existe o retorno, eles não devem
  ficar aparecendo"): `retornosNaTela` só devolve os retornos que têm curva no
  desenho, com a numeração contada entre eles, e o painel não mostra o aviso "fora
  do alcance da rampa" dessas marcas. Elas continuam no projeto e voltam com o
  retorno se a rampa voltar àquele lance. Na ferramenta Retorno, tocar onde não há
  lance para virar não deixa marca. Na ferramenta Editar, a linha mais perto do toque que o meio da pista continua ganhando da
  curva. Teste em `mining/cava2/cava-retorno-lixeira.browser.test.cjs`.
- **Na aba Cava, a berma nunca sai mais estreita que a do projeto, e descongelar
  refaz todas as linhas ou nenhuma.** Pedidos de 25/12/2026, prints IMG_1189 a
  IMG_1191: "ainda está gerando geometrias fora do padrão como bermas sem
  espessura"; "eu congelei uma linha e depois descongelei, porém as alterações que
  fiz com a linha congelada não se mantiveram e nem voltaram para onde estavam
  originalmente". Eram três origens: (1) a linha gravada que um trecho traz consigo
  ficava parada enquanto a de fora chegava nela, e só a berma zerada era recusada.
  Agora `planejaLinhas` alarga a linha até a berma do projeto (`comBermaInteira`,
  medida por `larguraDaBerma`) ou para o arrasto com esse motivo, e confere todas as
  bermas do trecho, também na prévia. Ao lado de uma linha **congelada** a berma
  varia, mas não passa da metade da do projeto; (2) ao descongelar, quando a edição
  não cabia nas linhas de fora, elas andavam só uma parte (75 %, 50 %, 25 %) e a
  rampa ia junto. Agora é tudo ou nada (`refazTrecho`): ou todas acompanham a
  edição, ou nada sai do lugar e a nota diz por quê; (3) a emenda do retorno com a
  linha era uma reta sem limite de comprimento, que num contorno puxado para dentro
  cortava até 300 m do desenho, e um arrasto de poucos metros fazia as linhas de
  dentro pularem dezenas. Agora fecha inclinada, perto da linha
  (`emendaDoRetorno`, `portalDoRetorno`). A berma que volta à medida refaz a rampa
  ao lado: a referência da medida passa a ser esse desenho sem arrasto
  (`F.alargada`); contra o da tela, milímetros prendiam metade dos vértices. O pé
  que começa um lance também deixou de fazer um dente (`peNaPartidaSeguinte`).
  Não volte a aplicar parte de uma edição ao descongelar. Teste em
  `mining/cava2/cava-berma-inteira.browser.test.cjs`.
- **Na aba Cava, puxar de novo o mesmo vértice nunca o leva para trás.** O segundo
  arrasto é refeito a partir da forma de antes do primeiro (assim voltar o vértice
  devolve exatamente as linhas de antes). Num desenho com a rampa apertada esse
  caminho parava a 1,6 m da origem, e o vértice, que estava a 45 m dela, saltava
  para trás ou era recusado como "talude mais íngreme". Quando a origem leva menos
  longe do que o vértice já está, o arrasto parte da posição em que ele está
  (`arrastaEdicaoLivre`, `arrastaDaqui`), também na prévia. Teste:
  `mining/cava2/cava-vertice-nao-volta.browser.test.cjs`.
- **Na aba Cava, com uma linha congelada, puxar um vértice move só ele.** Pedido de
  25/12/2026, print IMG_1192: "quando eu congelar, eu tenho que arrastar somente o
  vértice, e as linhas têm que se ajeitar em função daquele vértice que eu
  arrastei". Eram duas origens: (1) as linhas saíam da receita sem a edição, e o que
  o arrasto anterior tinha deixado na linha pulava junto; agora cada linha parte do
  que está na tela (`verticesDaFonte`, `cadeiasDaFonte`), com a rampa desenhada como
  estava (`linhaDaSemente` com `exata`) e a crista da tela na conta do talude
  (`cristaParada`); (2) quando o vértice sozinho não cabia, a região inteira era
  movida. Agora `planejaPelaReceita` tenta primeiro o vértice só (`comUmVertice`) e
  para no último ponto em que ele cabe, com o motivo. Quando é a rampa que o para, a
  busca tenta os outros caminhos do mesmo vértice antes de parar (parava em 0,5 m de
  3,7 m junto da boca da rampa); nenhum caminho leva um lado inteiro, porque isso
  arrastava o vértice vizinho. As congeladas e as de fora não se movem; as de dentro
  refazem o vértice par. Só os cantos em que a rampa chega andam juntos: são a
  própria pista. Vértice criado com a linha congelada ganha o par nas outras ao
  descongelar (`comVerticesDaEdicao`). `cristasDaTela`, `cristaParada` e
  `cadeiasNaLinha` ficam junto do gerador porque há testes que carregam só aquele
  trecho. Com congeladas dos dois lados, a linha gravada saía em degrau no começo da
  pista, encostava na congelada e quase nenhum vértice saía do lugar (publicado às
  11h51 e corrigido em seguida): `ajustaAfastamentosDasBancadas` agora refaz ali a
  concordância com os vértices puxados no lugar (`paralelaPuxada`,
  `soNoTrechoDaRampa`), e o pé de uma face com a crista congelada sai da própria
  crista (`semente.presa`). O canto em que a pista deixa a linha fica parado quando se
  puxa o vértice da ponta (`prendeCantosDaPista`), e com ele a partida da rampa. Só
  com o vértice puxado encostado na rampa ela anda com ele, e então a passagem da
  pista nas congeladas acompanha. `nat`, `pares` e `presa` não vão para o arquivo
  (`comApoio`). Teste: `mining/cava2/cava-congelada-so-o-vertice.browser.test.cjs`.
- **Na aba Cava, com a crista congelada, todo ponto do pé alarga a berma, e toda quina
  tem ponto.** Pedidos de 25/12/2026 (print IMG_1194 e sessão compartilhada): "eu tenho
  que ter essa liberdade de aumentar a berma em qualquer ponto" e "o programa gera
  vértices onde não precisa e gera quinas, ângulos que não têm ponto para ser editável".
  Depois de um retorno a linha que se vê é a da rampa, e a gravada passa longe dela:
  puxar, pôr ("+") ou apagar ali era recusado como "recorte da rampa", ou caía na linha
  que não se vê. Agora: (1) as três coisas valem na linha da tela (`planejaAnel`,
  `comUmVertice`; quando a gravada é que encosta na crista, só a da rampa leva o vértice);
  (2) `alcasDoAnel` mostra um ponto em toda quina a partir de 1,5° (`ANGULO_DE_ALCA`) e
  nenhum no meio de uma reta, salvo os que a pessoa pôs com o "+" (`bermas._mais`, que
  vai para o arquivo; `numeraOsPostos` os repete nas linhas de dentro até a próxima
  congelada; onde já há uma quina, o par é ela); (3) o ponto no meio de uma reta
  acompanha a ponta dela (`retasEsticadas`), em vez de virar quina. **O patamar pode
  crescer:** quando alargar a berma leva o fim de um lance para cima de uma quina, o
  retorno (`comLugarParaOsRetornos`) ou o talude ao lado (`comTaludeNosLances`) não
  cabiam e o arrasto era recusado; agora o patamar plano antes daquele lance fica mais
  comprido, com aviso. Largura, inclinação, raio e taludes não mudam, e nada antes dele
  sai do lugar (`pistaDesde`, `igualAntesDe`); se mudasse, o arrasto é recusado. A busca é
  cara: `BUSCAS_DE_PATAMAR` tentativas por desenho e o dobro por arrasto, nenhuma na
  prévia. Busca interrompida vale como "não cabe", para reabrir dar o mesmo desenho.
  O vértice recém-solto continua com alça mesmo alinhado com os vizinhos (`alcaSolta`).
  No canto em que um lance começa, o vértice colado nele vai junto (parado, a pista
  dobrava ali e nasciam dois pontos). No recorte da rampa, uma resposta a mais de meia
  largura do dedo não vale. Ao descongelar, o recuo que devolve a berma ao projeto só
  vale se não estreitar outra berma; senão tudo fica como está na tela (`refazTrecho`).
  Sobras conhecidas: os pontos do recorte da própria rampa andam até onde a largura e a
  inclinação dela deixam, às vezes com o vértice vizinho; nas linhas de dentro, ao lado da
  rampa, continuam os degraus de cerca de 1 m que já havia. Teste:
  `mining/cava2/cava-alarga-a-berma.browser.test.cjs`.
- **Aba Cava: mudar a configuração mantém a geometria do projeto.** Pedidos de
  25/12/2026 (IMG_1197 e IMG_1199): "sempre que mude uma configuração como
  apagar uma rampa a geometria se mantenha sempre conforme a de projeto, salvo
  quando eu não modifiquei". Com linhas editadas, trocar berma, talude, largura
  ou inclinação da rampa, apagar ou desligar a rampa, descongelar e reabrir
  levam a edição para a medida nova: berma e talude ficam os do projeto, menos
  onde a pessoa arrastou. Cada retorno fica no lance dele, e voltar ao valor
  antigo devolve o mesmo desenho. A linha congelada não anda; se a medida nova
  não couber ao lado dela, o desenho sai e a tela avisa. Desenho gravado com
  bermas tortas pela versão anterior volta à medida ao abrir. Teste:
  `mining/cava2/cava-mantem-projeto.browser.test.cjs`.
- **O talude não varia com o arrasto.** O usuário chegou a aprovar que o próprio
  arrasto deixasse o talude mais suave e **anulou em 25/12/2026** ("pode anular"). Nunca
  foi publicado. O talude é sempre o do projeto; o vértice para no último ponto que cabe.
- **Na aba Cava, o bico da crista depois do retorno não trava mais o vértice agudo.**
  Pedido de 24/12/2026 (print IMG_1186). Ao puxar um vértice perto do retorno, a
  crista de cima podia nascer com uma ponta até 10 m para dentro da pista, e o
  arrasto parava como "talude mais íngreme", embora o desenho coubesse.
  `semBico` corta da crista a faixa que o talude ocupa ao lado da pista
  (`faixasAoLadoDaPista`) e leva o recuo às linhas seguintes (`recuaPeloContorno`);
  só vale se nada piora. E a borda de dentro da pista guarda a largura inteira também
  na quina de um canto curto (`limpaBordaDeDentro`, passo 4; faltas de até 5 cm, que
  são da curva medida por cordas, ficam como estão). Quando a curva de um lance de
  baixo recua a linha depois que a pista de cima foi traçada, o desenho é refeito com a
  pista medida também da linha recuada (`linhasRecuadas`): era a trava que sobrava no
  vértice mais agudo do print, puxado para fora.
- **Na aba Cava, a pista não faz zigue-zague no degrau do retorno.** 25/12/2026. O
  acerto da quina acima (publicado às 11h51) fazia a pista ir e voltar em cima do
  degrau que a linha do retorno leva para dentro, em desenhos com a rampa vinda de
  fora do limite. O gerador só reconhecia esse caso pela inclinação perdida. Agora mede
  também quanto a pista vai e volta (`vaiEVem`; acima de 60° é defeito): tenta primeiro
  afastar a pista, com a berma na largura do projeto, e só se nem com os acertos finais
  ela couber a linha do retorno abre inclinada, com o aviso (`semRetaExterna`). Sobra
  conhecida: no desenho do print, dois arrastos para dentro param antes do dedo (4,7 e
  2,7 m de 5 m), porque a rampa e o retorno não cabem. **O recuo do bico não conta o
  lance que vem de fora do limite** (25/12/2026, tarde): ali é terreno, não há talude, e
  a faixa medida dele empurrava as linhas até a ponta de outro lance, o que descartava o
  acerto inteiro (limite em cunha com retorno no canto agudo: faltavam 8,7 m de talude,
  hoje 0,4 m na emenda da curva). O bico só é cortado com mais de 35 cm de falta
  (`taludesDentroDoProjeto`): com 8 cm, um bloco já desenhado abria com as linhas 30 m
  fora do lugar para ganhar centímetros. Depois do corte, o recuo de canto que estreitaria a
  berma em mais de 5 cm é recusado (`menorBerma`). Sobras conhecidas: até 33 cm em um ou dois metros da
  dobra da pista em alguns arrastos (34,8° no pior caso medido), e a quina da boca da
  rampa num canto muito agudo, com menos de 70 cm de altura. Teste:
  `mining/cava2/cava-pista-lisa-no-retorno.browser.test.cjs`.
- **Na aba Cava, a berma tem sempre a largura do projeto; só muda onde a pessoa
  arrasta à mão o pé ou a crista dela, e a rampa começa sempre onde a pessoa
  tocou.** Pedido de 25/12/2026: "as bermas sempre têm que respeitar a largura de
  projeto, salvo quando eu arrastar manualmente o pé ou a crista de uma berma" e
  "a rampa deve começar sempre onde eu clico". O começo da rampa **não** é
  levado para a interseção com o terreno: ela pode começar enterrada. O que mudou
  no traçado: (1) atrás da saída de um retorno a linha é paralela à de fora em
  todo o contorno (a berma abria até 13 m por 50 m); (2) o patamar entre dois
  lances guarda a berma inteira também num canto do contorno
  (`saidaComPatamar`); (3) quando a crista recua para o talude ao lado da pista
  não passar do ângulo, o pé que faz par com ela anda junto, e a crista de cima
  atrás dele (`bermasNaParalela`, seguido de `abreFacesFechadas`); (4) o degrau pequeno na saída do retorno some só se tiver
  altura de verdade (`semDente`: um "dente" de 4 cm girava a linha e o passe
  final deixava de reconhecê-la como paralela); (5) uma linha gravada espremida
  contra a vizinha, sem nada congelado ao lado, volta à receita no primeiro
  arrasto (`linhasDaTela`, `bermaForaDaMedida`); (6) a linha do retorno tem dois
  traçados possíveis no começo da rampa de baixo (o degrau ou a reta das linhas de
  fora) e fica o que deixa menos berma fora da largura (`geraDesignComRetorno`,
  `retaDoRetorno`); (7) o pé do patamar em cima de uma dobra guarda a berma até a
  quina da crista (`patamarNaDobra`); (8) na chegada de cada lance o pé não
  encosta mais na crista: `ligaPesEntreLances`, que leva o degrau da linha de
  dentro para a partida do lance seguinte, só valia na pilha com a rampa começada
  numa linha, e passou a valer também na rampa do painel que entra de fora do
  limite e em toda cava (eram 0,14 a 0,30 m em toda a largura da pista). O
  lance não sai mais em cima de um canto, onde a pista giraria parada já subindo ou
  descendo e o talude ao lado dela passaria do ângulo (`saidaComPatamar`); quando a
  saída anda para depois do canto, a pista parte reta, sem copiar a direção da
  chegada do lance anterior, que ficou do outro lado dele. A linha do fundo da
  última bancada que a rampa espreme até se cruzar sai do desenho, com o aviso de
  que a última bancada não cabe mais. O bloco de continuação perde o lance que saía da linha, e
  por isso nasce da linha de antes desse patamar (`semOPatamar`), senão a rampa
  dele começava em cima do recorte. Só num caso a berma do retorno abre, com
  aviso: a rampa do painel que entra de fora do limite e, depois do retorno, passa
  por cima do próprio começo; com a largura do projeto a pista dobraria 90° ali
  (`semRetaExterna`). Uma curva comum, em que a borda de dentro só encurta o caminho,
  não abre a berma: fica o aviso da curva. Desenho gravado antes disso com
  linha **congelada** conserva o traçado antigo até ser descongelado
  (`bermas._emenda`: 1 = antigo, 2 = novo; `emendaNova`), senão a linha congelada
  andaria. Sobra conhecida: com dois retornos, onde uma rampa passa por cima da
  saída do outro retorno, um pé pode ficar com um bico (berma de até 16 m por
  30 m), igual ao que já acontecia. Teste em
  `mining/cava2/cava-berma-na-largura.browser.test.cjs`.
- **Na aba Cava, mover um vértice não muda o talude nem a berma: a reta de
  concordância atrás da saída de uma rota é uma só.** Pedido de 20/12/2026,
  prints IMG_1053 e IMG_1054 (DCE 13, 8 bancadas de 10 m a 33°, berma de 5 m,
  rota R1 de 10 m a 10 % nascendo na primeira bancada): "qualquer movimento
  que eu faça distorce o ângulo de talude e a largura da berma, isso não pode
  ocorrer". Quando a rampa nasce numa bancada, a linha de partida recebe,
  atrás da saída, uma **reta de concordância** (paralela à borda interna da
  pista, terminando no canto de dentro da saída) no lugar do degrau reto. As
  linhas de cima abriam cada uma a sua, achada por conta própria
  (`concordanciaDaBancada`): com o limite um pouco diferente a reta de uma
  linha caía de um jeito e a da seguinte de outro, e entre elas o talude
  chegava a 7,7 m no lugar de 15,4 m e a berma a 1,9 m no lugar de 5 m — a
  cada vértice movido o defeito mudava de lugar. Agora
  (`aplicaInicioInterno`, `concordanciaExata`, `abreBancadaNoInicio`, em
  `cava-pilha-v106.html`): (1) a reta é **uma só**: a que a linha de partida
  recebe é repetida em cada linha de cima **na distância exata** (a face ou a
  berma nominal), terminando onde encontra o lado recuado daquela linha; (2)
  **ou todas, ou nenhuma**: se a linha seguinte tem começo de janela e não
  consegue receber a mesma reta, a tentativa é recusada e a linha de partida
  fica com a tentativa seguinte de `partidaDoNovoBloco` (corda em torno do
  canto) ou com o degrau reto — nunca uma linha com a reta e a de cima sem
  ela; (3) quando o lado recuado acaba antes de a reta chegar a ele, a reta
  termina onde cruza o anel, só no arranjo comum (depois do degrau e antes da
  chegada da rampa); (4) `bancadaContida` só conta **cruzamento de verdade**:
  lados sobrepostos, que é o que o afastamento exato produz, deixaram de
  reprovar a linha por arredondamento (em coordenadas UTM dava cruzamento
  falso em metade dos arranjos); (5) a versão do traçado das partidas subiu
  (`versaoPartidas`, em `geraDesign`: 9/8/7/6 → 13/12/11/10), então o desenho
  gravado no projeto pelo motor anterior é **refeito ao abrir** — as bermas
  editadas à mão e as linhas congeladas continuam valendo, só as partidas são
  redesenhadas. Conferido com o desenho do pedido (4 instantâneos refeitos:
  nenhuma face nem berma fora da medida) e na tela, com 88 arrastos de
  vértice em iPad e computador, temas claro e escuro. **Sobras conhecidas**,
  que já existiam e não vêm desta regra: (a) na emenda do pé entre um lance
  da rampa e o seguinte (`ligaPesEntreLances`/`peNaPartidaSeguinte`) um ponto
  pode ficar até 8 cm fora da paralela, e a crista do topo sai com até 19 cm
  a menos numa ponta de um lado longo (3 dos 88 arrastos); (b) com retorno
  marcado, quando dois vértices do limite ficam muito próximos num canto, uma
  crista acima do retorno podia sair com um bico de uns 3 m (1 arranjo nos 88
  arrastos) — **corrigido em 20/12/2026**, ver abaixo. Não
  volte a deixar cada linha achar a sua reta, nem a aceitar a reta na linha
  de partida sem a repetir na de cima. Teste em
  `mining/cava2/cava-concordancia-da-partida.test.cjs`.
  **Aresta que quase some no afastamento (20/12/2026, a sobra (b)).** Uma
  aresta curta do limite, entre dois lados longos, encolhe a cada linha
  afastada; quando sobra 1 ou 2 cm dela, `afastaExato` juntava as duas pontas
  com `dedup`, que guarda a **primeira**. O lado seguinte passava a sair dessa
  ponta e não da outra: deixava de ser paralelo ao lado de origem (medido: 4 mm
  num lado de 125 m; 3 mm em 44 m no desenho do pedido). Sozinho isso é
  invisível, mas a conferência do afastamento (`defeitosDoAfastamento`)
  reprovava a linha inteira e valia o cálculo anterior (`afastaComoAntes`), que
  no mesmo canto, com um vértice do limite a poucos metros, deixava um **bico
  de 3,1 m** na crista. Agora o grupo de vértices a menos de 5 cm vira o
  **encontro das retas dos dois lados vizinhos** (`fundeCantos`, em
  `cava-pilha-v106.html`) — que é o que a linha afastada é de fato quando a
  aresta some —, e os dois lados continuam paralelas exatas. Se as retas não se
  encontram junto do grupo (lados quase alinhados) fica a primeira ponta, como
  antes; vértices exatamente coincidentes não mudam. Conferido: forma sintética
  do teste (desvio de 0,0039 m e bico de 3,108 m antes; 2·10⁻¹³ m e nenhum bico
  depois); 108 formas de regressão e a varredura de rotas junto dos cantos
  idênticas à versão anterior; 400 movimentos sorteados de vértice no desenho
  do pedido (22 → 20 arranjos com alguma medida fora, nenhum novo). Não volte a
  juntar essas pontas pela primeira. Teste em
  `mining/cava2/cava-afastamento-exato.test.cjs` ("aresta que quase some").
- **Baixar satélite (GIS › Serviços e bases).** O satélite do mapa de fundo
  vira a camada de imagem do projeto **sem reamostrar**: os quadros do provedor
  são emendados pixel a pixel e os limites gravados são as bordas desses pixels.
  A resolução padrão é a mais fina que o aparelho monta numa imagem só (iPad:
  16,7 milhões de pixels; computador: 64 milhões) e a janela diz quando isso
  fica abaixo da máxima do provedor. Com polígono, fora dele a imagem é
  transparente. Se já existe imagem no mapa, o padrão é **guardar a nova sem
  trocar a do mapa**. Detalhes em "Baixar satélite", abaixo.

  **Copiar o limite copia o desenho tal e qual (20/12/2026).** Pedido: "quando eu
  copio, ele devia copiar tal e qual está no arquivo. Só que ele copia sem os
  retornos da rampa". Em ＋ Nova › copiar linha de outro desenho, a linha de
  limite (marcada "(limite)" na lista) levada para um desenho do mesmo tipo
  duplica o desenho inteiro — rampas, retornos, linhas congeladas e ajustes —,
  como "Todas as linhas". Uma linha de dentro, ou a cópia para outro tipo,
  continua começando um desenho novo com os parâmetros do painel. Teste:
  `src/modules/mining/cava2-copia-tal-e-qual.browser.test.cjs`.

  **O desenho que o arrasto deixou é o que fica (20/12/2026, pedido "sempre tenho
  que poder mexer os vértices").** Num desenho com rampa que parte de uma
  bancada (`_rampas.itens`), o arrasto aceito de um vértice de bancada gravava
  o desenho certo, mas o `regen()` seguinte o descartava: `geraDesign` esperava
  a versão do traçado manual (13) e o desenho gravado trazia a da tela
  (10/11/12), então as partidas eram refeitas a partir das linhas "antes das
  partidas" — que o arrasto só transporta, sem projetar — e as linhas voltavam
  sem o encaixe da rampa e fora da medida (no DCE 13: 12 de 12 arrastos com lado
  congelado, lado congelado mudando até 25 m, e 8 de 8 sem; já era assim antes
  de 20/12). Agora o arrasto grava com `VERSAO_PARTIDAS_MANUAL` e o desenho
  volta como está; `guardaFormaDoArraste` só usa o cache como forma de antes
  quando ele é o desenho da tela (o segundo arrasto do mesmo vértice trocava
  linhas congeladas pelas do traçado antigo, 34 cm). Conhecido, não resolvido:
  a pista do lado que anda é levada pelo campo do arrasto e, com o vértice
  junto da rampa, pode sair da largura (medido 7,3–12 m onde são 10 m); e parte
  dos arrastos aceitos ainda deixa talude fora da medida perto do vértice.
  Teste: `src/modules/mining/cava2-arrasto-nao-refaz-partidas.browser.test.cjs`.

  **Vértice ao lado de linha congelada anda (20/12/2026, print IMG_1058).** A
  recusa "não há espaço para manter o ângulo e a continuidade das bancadas" não
  era falta de espaço: `projetaLinhasDaFace` desistia por alças coincidentes
  num canto, trecho reto feito de pedaços e aresta curta que some (no DCE 13,
  44,8 % de 39.280 arrastos com lado congelado). Depois que os dois modos de
  sempre recusam, o arrasto de bancada tenta o **modo firme** (`apoiosFirmes`);
  se o destino não cabe, o vértice **anda até onde cabe** (bisseção em
  `aplicaDeslocamentoLivre` sobre `planejaDeslocamentoLivre`) e a nota diz
  quanto andou e o que o segurou. O que já era aceito sai idêntico. Medido: de
  448 arrastos, 247 → 446 aceitos; na tela (iPad e desktop, claro e escuro), 95
  de 96, lado congelado sem mudança em todos. Conhecido: parte dos arrastos
  aceitos (antigos e novos) deixa alguns metros de talude fora da medida junto
  do vértice. Teste: `cava2/cava-vertice-ao-lado-da-congelada.test.cjs`.
  **Fotografar o projeto não é editar (21/12/2026, "O comando abrir no iPad
  nao esta abrindo nada").** Com um desenho na aba Cava, `snapshot()` republica
  o desenho a cada `projectData()` e o redesenho da camada contava como edição:
  a cópia de retomada fotografava, via o projeto "mudar" e recomeçava sem parar
  (≈2 "edições" por segundo com o GeoMine parado), e o Abrir do Google Drive,
  que desiste em silêncio quando o projeto muda durante a escolha do arquivo,
  não abria nada. A republicação da fotografia só conta como edição quando a
  camada publicada sai diferente. Teste:
  `cava2-fotografia-nao-edita.browser.test.cjs`.
  **Modo amplo do arrasto (21/12/2026, "eu vejo que tem espaço para
  movimentar").** Medido no desenho real (linha com ❄ fora, 31 alças, 4
  direções, 2 a 14 m): 371 → 382 de 496 arrastos inteiros, nenhum perdido. Três
  bloqueios falsos: ponto sem alça colado ao vértice ficava parado (origem do
  "degrau") e agora acompanha em proporção (`planejaDeslocamentoLivre`); aresta
  curta que some entre lados quase paralelos (`apoiosFirmes(...,amplo)`); corda
  de berma em cunha que não acompanhava a vizinha (`projetaLinhasDaFace`). Os
  modos "paralelo amplo" e "suave amplo" só entram depois que os antigos
  recusam, e passam por `arestaInvertida` e `taludeMaisIngreme`. **Não
  resolvido:** 52 bloqueios "o talude entre as cotas … ficaria mais íngreme":
  há espaço em planta, mas a linha de cima não acompanha (lance de rampa ao
  lado, cantos quase colineares, face já fora da medida); os demais (62) são
  reais (berma de 5 m, ponta do retorno). Teste:
  `cava2/cava-modo-amplo.test.cjs`.

  **Redesenhar a partir da linha editada (21/12/2026, requisito permanente:
  "Tem que sempre respeitar as linhas que eu modifiquei para ele recomeçar o
  desenho ou redesenhar a partir dali").** Com o lado de fora congelado (❄), a
  linha arrastada vira semente (`bermas._sementes`: `linhas[g]` e, em desenho
  já salvo, `finais[g]` = a linha da tela como está, sem entalhar a rampa de
  novo) e as bancadas de dentro, os lances e o retorno são GERADOS a partir
  dela (`planejaRedesenho`). O que o redesenho não faz inteiro (borda da rampa,
  linha que entraria na pista, lance que alargaria mais de 3 m) segue para o
  modo antigo, sem recusa nova. Medido nos dois desenhos reais salvos: inteiros
  382 → 417 e 365 → 396; ~80 % dos arrastos pelo redesenho, com o vértice onde
  o dedo o deixou, lado congelado idêntico, pista 9,7–16,2 m e greide
  8,9–10,6 % (modo antigo: 1–24 m e até 24 %). Custo: ~0,15–0,2 s por arrasto
  no computador. **Não resolvido:** `finais` só vale com retorno na cota da
  linha arrastada; arrasto SEM lado congelado seguido de mudança do número de
  bancadas ainda volta ao desenho antigo; a nota do arrasto diz quando o que
  segura é o arco do retorno (`cruzaArcoDeRetorno`). Testes:
  `cava2/cava-redesenha-da-linha-editada.test.cjs`,
  `cava2/cava-nota-do-retorno.test.cjs`.

  **Área de linha fechada nas propriedades (21/12/2026).** Em camada de
  linhas, a feição cujo primeiro vértice coincide com o último mostra, além do
  comprimento, a área que cerca (m² e ha) no painel de propriedades e no quadro
  de medida (`measureFeature`: `areaFechada`, `fechadas`). Linha aberta não
  mostra área. Teste: `src/core/parts/area-linha-fechada.browser.test.cjs`.

  **Hachura sólida e hachura editável nas propriedades (21/12/2026).** O
  comando Hachura CAD ganhou o padrão "Sólida": preenche o contorno em vez de
  traçar (`pattern:'solid'` em `f.cadHatches`, sem `segments`; o mapa e o
  Layout preenchem os anéis fechados da própria feição com
  `cadHatchSolidRings`, então mover ou editar o contorno leva o preenchimento).
  Em camada nova, a sólida é uma feição de linha com o contorno e a hachura
  vinculada; a de traços guarda o contorno em `f.cadHatchDef` (`rings`,
  `anchor`). Com uma hachura selecionada, o painel de propriedades mostra o
  cartão "Hachura" (padrão, cor, ângulo, espaço, traço, opacidade) e "Aplicar à
  hachura" a refaz no mesmo contorno (`ppCadHatchApply`; Ctrl+Z desfaz).
  Hachura de traços criada antes desta versão em camada própria não guarda o
  contorno e precisa ser criada de novo; hachura de traços girada depois de
  criada é refeita no contorno sem o giro. Teste:
  `src/modules/cad/hachura-solida-e-propriedades.browser.test.cjs`.

## Organização

| Caminho | Conteúdo |
|---|---|
| `src/index.template.html` | Estrutura do documento |
| `src/module-order.json` | Contrato e ordem de montagem |
| `src/core/parts/` | Núcleo legado dividido em partes ordenadas |
| `src/modules/` | Recursos por domínio (blasting, cad, environmental, mining, raster, ui...) |
| `src/styles/`, `src/assets/`, `src/vendor/`, `src/services/` | Estilos, imagens, bibliotecas embarcadas e serviços auxiliares |
| `tools/` | `build.py`, `preparar_hosting.py`, `publicar_firebase.py` e utilitários |
| `web/` | Portão de login (`gate.template.html`), configuração do Firebase e logotipos |
| `public/` | Licenças servidas junto com o site; `index.html` é gerado |
| `validation/` | Relatórios e testes das validações de cada entrega |
| `firestore.rules`, `firestore.indexes.json`, `storage.rules` | Regras da colaboração em nuvem |
| `docs/` | Notas técnicas por funcionalidade |
| `reference/HASHES.sha256` | Hashes de proveniência da versão-base histórica |

## Projeto sempre na versão mais recente

Quem atualiza um projeto por fora do GeoMine (por exemplo o Claude, pelo
conector do Google Drive) só consegue **criar um arquivo novo** na pasta, não
sobrescrever o original. Por isso, para um projeto aberto pelo comando
**Abrir do Google Drive**, o GeoMine procura na mesma pasta do Drive o arquivo
`.ccmgis` mais recente com o **mesmo `projectId`** e abre esse arquivo:

- ao recarregar a página, sozinho, enquanto a sessão do Drive estiver válida
  (cerca de 50 minutos depois da última autorização);
- ao tocar em **↻** ao lado do nome do projeto, sempre.

Edições locais não salvas nunca são substituídas: o GeoMine mantém o que está
no aparelho e avisa que há versão mais nova. Um arquivo escolhido à mão no
seletor é aberto como pedido, com um aviso se a pasta tiver versão mais nova.

Regras para quem grava a versão nova: salve na **mesma pasta** do arquivo que
está aberto e **preserve o `projectId`** do projeto (ele fica no começo do
JSON). O nome do arquivo é livre.

### Cópia do projeto grande no aparelho

Pedido de 25/12/2026: "quando o arquivo é maior que 500 MB ele faz o download do
Google Drive toda a vez, não tem como ficar temporário no iPad, e depois de alguns
dias sem abrir ele volta pro Drive". O que vem do Drive com 16 MB ou mais fica
também no armazenamento do navegador (`persistence/project-local-copy.js`,
`window.GeoMineProjectCopy`), em pedaços de 8 MB:

- O **índice** do projeto (o `.ccmgis` pequeno, com a versão) vem sempre do Drive;
  por isso nunca abre uma versão antiga, e quem perdeu o acesso ao arquivo não
  abre pela cópia. Só os pacotes da pasta de dados, que não mudam depois de
  gravados, saem do aparelho.
- Depois de um Salvar o pacote enviado já fica guardado; de uma versão nova só se
  baixa o que mudou. Download interrompido continua de onde parou, e um pedaço que
  não confere é baixado de novo.
- A cópia sai depois de **7 dias** sem abrir o projeto. Se faltar espaço, sai
  primeiro a mais antiga; se o aparelho não deixar guardar, o projeto abre pelo
  Drive como antes. O próprio navegador também pode apagar o armazenamento.
- O original é sempre o do Drive: a cópia não guarda edição não salva.

Teste em `persistence/project-local-copy.browser.test.cjs`.

### Entrega pelo banco do GeoMine (não depende do Drive)

No iPad o projeto costuma ser aberto pelo seletor de arquivos, e um arquivo
escolhido assim é uma cópia: o navegador não tem como enxergar o Drive ao
recarregar. Por isso, quem altera um projeto por fora **também entrega a versão
nova pelo Firestore do GeoMine** (escolha do usuário em 14/11/2026):

    python3 -I -X utf8 tools/enviar_atualizacao_projeto.py --credencial CHAVE.json \
        --projeto Projeto_alterado.ccmgis --email <conta do dono> \
        --nota "o que foi alterado, em uma frase" --live

- O GeoMine aberto com a conta do dono confere o banco ao carregar a página, ao
  voltar para a aba e a cada minuto (`src/modules/persistence/project-updates.js`;
  leitura em `web/gate.template.html`, métodos `projectUpdateHead` e
  `projectUpdatePart`). Há também o comando **Carregar atualização do projeto**
  na busca de comandos.
- Só vale para o projeto que está aberto e tem o **mesmo `projectId`**.
- Só é oferecida a atualização enviada **depois** do conteúdo carregado (data
  do arquivo aberto, do último Salvar ou da última atualização aplicada).
- Sem alterações não salvas no aparelho, carrega sozinha e avisa. Com
  alterações não salvas, **pergunta antes**: carregar substitui o projeto
  inteiro, e o que foi feito só no aparelho se perderia.
- Coleção `projectUpdates/{sha256("e-mail\nprojectId")}` com as partes em
  `parts/` (projeto em ZIP, até 700 KB por parte). Só o dono lê; ninguém grava
  pelo navegador (`firestore.rules`). Cada envio substitui o anterior.
- O arquivo novo no Drive continua sendo criado: é o registro durável, e o que
  os colegas abrem. O e-mail do dono nunca é gravado no repositório nem em logs.
- Regras do Firestore: `tools/publicar_regras_firestore.py` (compara, publica
  e permite voltar). Antes de publicar, teste no emulador local
  (`firebase emulators:start --only firestore --project demo-geomine`, envie um
  projeto com `--emulador http://127.0.0.1:8085` e rode
  `node validation/regras-firestore-atualizacoes.emulador.cjs`).

O código está em `src/modules/persistence/drive-project-source.js` (`latest`)
e `project-tab-session.js` (`reopen`). A leitura da pasta usa o escopo
`drive.readonly`, pedido em `web/gate.template.html`; sem ele o GeoMine
continua abrindo só o arquivo vinculado.

## Compartilhar com Claude (controle ao vivo)

Pedido do usuário em 14/12/2026: "crie um para você operar, com um ícone da
barra de início ao lado do ícone de compartilhamento com o ChatGPT". O conector
do ChatGPT (fim de `src/index.template.html`) liga o GeoMine a um servidor
hospedado no ChatGPT, com o login de lá; o Claude não entra nele. Este canal usa
o banco do próprio GeoMine (Firestore do projeto `geomine-3`).

**No GeoMine** — aba INÍCIO, grupo Integração, ícone **Compartilhar com
Claude**, logo depois do "Compartilhar com ChatGPT":

- Tocar no ícone cria a sessão do aparelho e abre o painel com o **código da
  sessão** (6 caracteres) e o aviso pronto para colar na conversa com o Claude.
- O ícone mostra o estado: filete verde = compartilhando, âmbar = o Claude
  operando. O painel se recolhe no primeiro pedido (para não cobrir a tela que
  está sendo operada); tocar no ícone o reabre. O que o Claude aciona fica
  registrado na caixa de comandos ("Claude: comando …").
- A sessão vale para a conta, o projeto e a carga do projeto em que foi aberta:
  abrir outro projeto, criar um novo ou trocar de conta **encerra o controle**.
  Também encerram: "Encerrar controle" no painel, o próprio Claude, uma hora sem
  pedidos e fechar ou recarregar a página.
- O GeoMine precisa ficar **visível** enquanto o Claude opera (no iPad, em tela
  dividida): em segundo plano o navegador suspende a página, e o pedido vence
  sem ser executado. Com a sessão ativa a tela não apaga sozinha.
- Só funciona no site oficial, com o login: fora dele o painel explica isso.

**Do lado do Claude** — `tools/operar_geomine.py`, com a chave da conta de
serviço (a mesma da publicação):

    python3 -I -X utf8 tools/operar_geomine.py --credencial CHAVE.json sessoes
    python3 -I -X utf8 tools/operar_geomine.py --credencial CHAVE.json capturar --saida tela.jpg
    python3 -I -X utf8 tools/operar_geomine.py --credencial CHAVE.json interface --filtro salvar
    python3 -I -X utf8 tools/operar_geomine.py --credencial CHAVE.json comando hidrologia:determinar-cn-c
    python3 -I -X utf8 tools/operar_geomine.py --credencial CHAVE.json lote '[{"acao":"acionar","alvo":"u12"},{"acao":"esperar","ms":4000,"livre":true},{"acao":"capturar"}]'

Com uma sessão ativa o código é dispensável; com mais de uma, `--sessao CODIGO`.
Ações: `interface`, `comandos`, `comando`, `acionar`, `preencher`, `tecla`,
`gesto`, `mapa`, `rolar` e `atualizar` (as do conector do ChatGPT), mais
`capturar`, `resumo`, `estado`, `registro` (caixa de comandos), `ler` (texto de
um elemento), `esperar`, `encerrar` e `lote` (até 12 passos em um pedido). A
ajuda do script (`--help`) descreve cada uma. `limpar` apaga sessões paradas.

**Comandos por código** (20/12/2026 — "não seria melhor e mais rápido mexer
pelos comandos, já que você tem o código?"; "vamos focar no MCP para operar o
GeoMine"). Operar toque a toque é lento: cada passo é um pedido, e o Claude só
vê o resultado por fotos da tela. A ação `executar` manda o corpo de uma função
assíncrona, que roda na página do GeoMine da pessoa e devolve o resultado em um
pedido só:

    python3 -I -X utf8 tools/operar_geomine.py --credencial CHAVE.json executar tools/receitas/inventario.js
    python3 -I -X utf8 tools/operar_geomine.py --credencial CHAVE.json executar meu_comando.js --dados '{"grupo":"CAIXA 01 SW"}' --limite 300
    python3 -I -X utf8 tools/operar_geomine.py --credencial CHAVE.json funcao camadas.definir_visibilidade '{"camada":"L:205","visivel":false}'

- O script recebe `gm` e `dados` (o JSON de `--dados`) e enxerga o que a página
  enxerga: `S`, as funções do GeoMine, o DOM. `gm.pausa(ms)`, `gm.livre(ms)`
  (espera o GeoMine terminar o que está carregando), `gm.conferir()` (lança se a
  sessão acabou ou o tempo venceu — para laços longos), `gm.log(...)`,
  `gm.estado()` e `gm.resumo()`. O que ele devolve com `return` precisa ser JSON.
- A resposta traz `resultado` e, quando houver, `dialogos`, `registro` (as
  linhas novas da caixa de comandos — os avisos do GeoMine passam por lá),
  `notas` (`gm.log`), `erros` da página e `ms`. Se o script falha, a ferramenta
  sai com código 2 e mostra o motivo, o que ele juntou até ali e a pilha.
- **Permissão da pessoa, por aparelho.** O código alcança tudo o que a página
  alcança (as proteções do operador não valem para ele); por isso só roda
  depois que a pessoa permite: no primeiro pedido o GeoMine mostra a pergunta
  "Claude: comandos por código", com a descrição do comando e os botões "Agora
  não" e "Permitir", e a ferramenta espera o toque (`--aguarda-permissao`, 120 s)
  e repete o pedido. A mesma permissão é a chave "Permitir comandos por código"
  do painel. Fica guardada no aparelho (`localStorage`); a pergunta e o painel
  têm `data-gm-mcp-local`, então nenhum assistente consegue permitir a si mesmo.
  "Agora não" vale até o fim da sessão. `estado` devolve `comandosPorCodigo`.
- **Rastro.** Todo comando leva uma descrição (o primeiro comentário do script
  ou `--descricao`), que aparece na pergunta, no painel ("Último pedido…") e na
  caixa de comandos: "Claude: comando por código — <descrição>".
- **Janelas do navegador.** Durante o comando, `alert`, `confirm` e `prompt`
  (também os dos quadros de mesma origem, como o da Cava) não abrem — travariam
  a página à espera de um toque. São respondidas, na ordem, pelo que veio em
  `--dialogos` (`true`/`false` para confirm, texto para prompt; sem resposta,
  confirm dá `false` e prompt dá `null`) e relatadas em `dialogos`.
- **Limites.** 60 s por comando (`--limite`, até 600). Vencido o tempo, a
  resposta volta como falha, mas o que o script já disparou pode continuar
  rodando na página: confira o estado antes de repetir. Pedido de até 200 KB e
  resposta de até 950 KB (um documento do Firestore). Em `lote`, `executar` é um
  passo como os outros, mas a ferramenta não espera a permissão.
- **Ensaio.** `tools/ensaiar_comando.cjs SCRIPT.js --projeto COPIA.ccmgis` roda o
  mesmo executor (`GeoMineClaude.ensaiar`) numa cópia local do GeoMine, sem
  login, banco nem Drive: o comando é ensaiado numa cópia do projeto antes de ir
  para o aparelho da pessoa. `--depois OUTRO.js` confere o que o primeiro deixou;
  `--foto` grava a janela. Receitas prontas ficam em `tools/receitas/`
  (`inventario.js`: camadas por grupo, tipos, contagens e volumes dos sólidos).
- **Funções nativas.** As do conector MCP (`funcoesGeoMine`, no operador — hoje
  `camadas.listar_feicoes`, `camadas.definir_visibilidade`,
  `mapa.enquadrar_camada`, `topografia.gerar_perfil` e `mineracao.cava_otima`)
  também chegam por aqui:
  `funcao NOME '{…}'`. A lista vem no fim de `comandos`. Não pedem a permissão
  dos comandos por código: têm parâmetros validados e fazem só aquilo.
  `mineracao.cava_otima` abre o painel, calcula e devolve a tabela; só grava com
  `"adicionar":true` ou `"usarNaCava":true`. Em modelo grande, aumente a espera:
  `--espera 300 funcao mineracao.cava_otima @parametros.json`. Exemplo de
  parâmetros (sem preço): `{"teor":"FE","unidadeTeor":"%",
  "criterio":"recuperacao","relacaoMaxima":2,"corte":30,
  "atributoDensidade":"SG","densidadeEsteril":2.6,"mdt":"MDT"}` — os números são
  os que a pessoa informar, nunca um palpite.
- O GeoMine aberto antes de a página ganhar o recurso responde "Ação
  desconhecida." a `executar`; a ferramenta avisa que é preciso recarregar.

**Como trafega**

    aparelho ── cria ───────────────▶ claudeSessions/{sessão}            uid, projeto, nome, aparelho, código
    Claude   ── grava ──────────────▶ claudeSessions/{sessão}/pedidos    só a conta de serviço
    aparelho ── lê, executa e grava ─▶ claudeSessions/{sessão}/respostas  uma por pedido; o pedido sai no mesmo ato

- Regras (`firestore.rules`): a sessão é criada, renovada e apagada só pelo
  dono (`uid`), e ninguém lista sessões pelo navegador; **nenhum navegador grava
  pedido** (nem o do dono) e nenhum lê resposta — só a conta de serviço. A sessão
  não guarda e-mail.
- Quem executa é o mesmo operador da interface do conector do ChatGPT
  (`GeoMineOperador`), com as mesmas proteções: portão de login, campos de
  senha, seletores de arquivo, links para fora e os próprios comandos de
  compartilhamento ficam fora do alcance, e não aparecem na captura.
- A idade de cada pedido é medida pela hora do servidor (o pedido é carimbado
  pelo Firestore e o aparelho compara com a hora do servidor que recebeu ao
  criar a sessão): relógio adiantado ou atrasado no aparelho não atrapalha.
  Pedido sem resposta é retirado da fila pela ferramenta; se sobrar um antigo,
  o GeoMine o recusa como vencido em vez de executá-lo fora de hora.
- O aparelho renova a sessão a cada 25 s; sem sinal há mais de 100 s a
  ferramenta a trata como parada.

**Captura** (`capturar`): é o que o Claude enxerga. Usa o html2canvas já
embutido na página, com lado maior de até 1568 px e, com `--regiao X Y LARGURA
ALTURA`, um recorte ampliado até 3×. O resultado traz `regiao` e `escala`: o
ponto (px, py) da imagem está em `x = regiao.x + px/escala`,
`y = regiao.y + py/escala` na janela, que são as coordenadas de `gesto`. Três
correções são feitas só na cópia que o html2canvas desenha (a captura do
conector do ChatGPT não foi alterada): os ícones da faixa (a regra com
`transform … !important` era aplicada duas vezes), a barra inferior (elemento
fixo dentro de `#main`, que tem `overflow:hidden`) e os desenhos WebGL (Visão
3D), copiados logo depois de desenhados — fora dessa hora saem pretos. Riscos
finos entre os ladrilhos do mapa são da captura, não do mapa. A resposta inteira
cabe em um documento do Firestore (1 MiB): a qualidade do JPEG cede antes.

**Arquivos**: `src/modules/integration/claude-share.js` (sessão, pedidos,
captura, comandos por código), `src/styles/modules/claude-share.css`, o ícone e
o comando em `src/core/parts/10-ribbon-ui-preferences.js`, o acesso ao banco em
`web/gate.template.html` (`GeoMineCloudProvider.claudeSession*`),
`firestore.rules`, `tools/operar_geomine.py`, `tools/ensaiar_comando.cjs` e
`tools/receitas/`.

**Testes**: `src/modules/integration/claude-share.test.cjs` (peças ligadas,
regras e a ferramenta contra um Firestore de mentira) e
`claude-share.browser.test.cjs` (página montada, com o banco em memória: sessão,
pedidos, proteções, captura, relógio adiantado, troca de projeto e de conta; e
os comandos por código: permissão pela pergunta e pela chave do painel, pergunta
fora do alcance do operador, execução com `dados` e `gm`, janelas do navegador
da página e de um quadro, falhas de sintaxe, de execução, de tempo e de tamanho,
lote, funções nativas e `ensaiar`). As
regras de verdade são conferidas no emulador
(`firebase emulators:start --only firestore,auth --project demo-geomine` e
`node validation/regras-firestore-claude.emulador.cjs`, 48 casos). Em 14/12/2026
o caminho inteiro — `public/index.html` com o portão, login por e-mail no
emulador de autenticação, regras e `operar_geomine.py --emulador` — foi
exercitado no Chromium em desktop (tema escuro) e em iPad emulado (tema claro),
e o módulo com o banco em memória também no WebKit (WebKitGTK 2.52.6 pelo
WebDriver), inclusive a captura da tela e de um desenho WebGL. O login Google e o
Safari do iPad só existem no site oficial: a primeira sessão de verdade é a do
usuário.

**Custos e limites**: cada pedido custa poucas leituras e duas gravações no
Firestore, e a sessão aberta grava um sinal a cada 25 s (plano Spark: 50 mil
leituras e 20 mil gravações por dia). Sem a chave da conta de serviço no
ambiente o Claude não consegue operar.

## MCP para Claude (o Claude no computador de cada pessoa)

Pedidos do usuário em 26/12/2026: "gere um arquivo MCP para eu compartilhar com
o meu sócio para ele acessar via MCP no computador dele" e "já pode implementar
para baixar direto. Quem quiser usar esse MCP já baixa o arquivo e já instala".
O "Compartilhar com Claude" depende da chave da conta de serviço, que é de
administrador e não pode ir para o computador de ninguém. Este caminho **não tem
chave**: o Claude instalado no computador fala direto com o GeoMine aberto no
navegador da mesma pessoa, com o login dela.

    Claude ── MCP (stdio) ──▶ extensão ◀── WebSocket em 127.0.0.1 ── página do GeoMine

**Para usar** — aba INÍCIO, grupo Integração, **MCP para Claude**:

1. **Baixar MCP** entrega `GeoMine.mcpb` (vai embutido na página). Abrir o arquivo
   mostra a tela de instalação do Claude; também dá para arrastá-lo para a janela
   do Claude ou usar Configurações › Extensões › Configurações avançadas ›
   Instalar extensão. O Claude já traz o Node: não se instala mais nada. No iPad o
   arquivo sai pela folha de compartilhar, para mandar a outra pessoa.
2. **Conectar**, com o Claude aberto. Na primeira vez o Chrome e o Edge perguntam
   se o site pode acessar este dispositivo (Local Network Access): é preciso
   permitir. O Safari não deixa um site falar com programas do computador, e a
   página diz isso.

Funciona no Claude para Windows, Mac e Linux. O aplicativo para Linux é beta e só
existe para Ubuntu 22.04+ e Debian 12+; a instalação do `.mcpb` nele não foi testada
(26/12/2026). Se falhar, o Claude Code usa o mesmo programa: extrair o `.mcpb` (é um
zip) e `claude mcp add --scope user geomine -- node /caminho/server/index.js`, com
Node 18 ou mais novo. A pessoa precisa ter conta CCM para entrar no GeoMine. Em organizações com a lista de extensões permitidas ligada, um
administrador precisa incluir a extensão. O Claude na web e no celular não usa
extensões; para o ChatGPT existe o "Compartilhar com ChatGPT".

**Como funciona**

- `src/mcp/extensao/server/index.js` é o programa: um arquivo, sem dependências.
  Atende só em 127.0.0.1, na primeira porta livre de 47831 a 47835 (o Claude pode
  abrir mais de uma cópia, e a página se liga a todas), e só aceita as origens
  `geomine-3.web.app` e `geomine-3.firebaseapp.com`. `GEOMINE_MCP_ORIGENS` libera
  outra origem nos testes. 127.0.0.1 é comum a todas as contas do computador: o
  programa diz de qual conta é, a página só se liga às cópias da mesma conta e, se
  houver mais de uma no momento de conectar, pergunta qual é a da pessoa.
- O Claude para computador abandona uma ferramenta em cerca de 4 minutos. Por isso
  nenhum pedido passa de 225 s, e um código vai até 200 s.
- `src/modules/integration/claude-local.js` é o painel e a ligação. A ligação tem
  os mesmos métodos do banco (`claudeSession*`) e entra no canal de
  `claude-share.js` por `GeoMineClaude.conectarLocal`: mesmas ações, mesmas
  proteções e a mesma permissão para comandos por código, dada na tela. Uma
  ligação de cada vez: conectar aqui encerra o compartilhamento com a nuvem, e
  vice-versa.
- A conexão só nasce do toque em Conectar. Ela acompanha a troca de projeto (é o
  Claude da própria pessoa) e volta sozinha quando o Claude reinicia; trocar de
  conta, desconectar ou recarregar a página a encerra. Já um **pedido** vale só para
  o projeto em que chegou: se o projeto muda no meio, o resto dele não é feito.
  Cancelar no Claude também para o lote e o código entre um passo e outro (em laço
  longo, o código precisa de `gm.pausa` ou `gm.conferir`).
- Um comando por código de cada vez, mesmo de ligações diferentes. Encerrada a
  ligação, as perguntas do navegador voltam a ser respondidas pela pessoa.
- A calculadora de campo monta JavaScript com o texto digitado. Pelo assistente ela
  só aceita contas (`fcSoConta`, em `13-attribute-table.js`); sem isso serviria para
  rodar código sem a permissão. Vale para os três canais.
- Ferramentas: `geomine_estado`, `abrir_geomine`, `capturar`,
  `resumo_do_projeto`, `listar_comandos`, `executar_comando`, `funcao_nativa`,
  `listar_interface`, `acionar`, `preencher`, `tecla`, `gesto`, `rolar`, `ler`,
  `registro`, `esperar`, `lote` e `executar_codigo`. Com mais de uma janela do
  GeoMine conectada, a ferramenta pede o código da janela em vez de adivinhar.
  `listar_comandos` traz os parâmetros das funções nativas.

**Mudou a extensão?** Aumente `version` em `src/mcp/extensao/manifest.json` e
`VERSAO` em `claude-local.js`, rode `python3 -I -X utf8 tools/montar_mcp.py` e
monte a página. Quem instalou a versão anterior vê no painel o aviso para baixar
de novo.

**Testes**: `claude-local.test.cjs` (pacote em dia, programa por stdio e
WebSocket, origens recusadas, permissão, cancelamento, queda, várias janelas) e
`claude-local.browser.test.cjs` (página montada: baixar, abrir o pacote,
conectar, operar, proteções, troca de projeto e de conta, Claude reiniciado; e o
que a revisão de 26/12/2026 mostrou ser possível e não pode voltar). O
aplicativo do Claude não roda neste ambiente: a instalação nele é a única parte
que só se confere no computador de alguém.

## Área contribuinte no ponto (Hidro)

O comando **Área Contribuinte** (faixa Hidrologia, também aberto pelo ícone de
mancha de inundação) delimita toda a área que drena até um exutório marcado no
mapa, sobre uma linha de fluxo ou em qualquer ponto do MDT.

- **Sempre o TIFF nativo.** O cálculo usa só as cotas e o georreferenciamento
  do `.tif` do MDT, célula por célula: nenhuma grade reduzida, média de cotas
  ou arredondamento entra no resultado. A grade guardada no projeto serve para
  desenhar o mapa, nunca para medir. Não existe método alternativo no painel.
  Se o TIFF inteiro cabe na memória, é roteado de uma vez (`routeGrid` e
  `analyzeRouted`: direção e acumulação de fluxo D8, reaproveitadas nos pontos
  seguintes); senão, usa a janela que cresce a montante (`analyze`).
- **Sem o `.tif` aberto na sessão a ferramenta não calcula.** Explica o motivo
  e oferece **Localizar MDT original**, que abre o seletor de arquivo daquele
  MDT e reabre o painel depois de vincular.
- **Religar o `.tif` original não pode recusar o arquivo certo.** A grade
  guardada no projeto não reproduz a do TIFF ao mícron (a altura da célula
  deixava de ser gravada quando diferia da largura em até 0,1 mm). Em
  `rasterVerifyLegacyPreview`, diferença de extensão de até uma célula da
  prévia é a mesma área; quem prova a identidade é a conferência das cotas.
  Quando essa prova não pode rodar (prévia amostrada, caso do iPad), vale o
  tamanho em bytes gravado no projeto ou, sem ele, a confirmação da pessoa.
  Outra área ou outro CRS continuam recusados, com a diferença em metros na
  mensagem. Teste: `node validation/legacy-preview-verification.test.cjs`.
- **Quem escolhe um `.tif` compatível não pode ficar sem MDT (requisito
  permanente).** Três situações faziam `religaFonte` recusar o arquivo com um
  aviso de segundos, e o Hidro continuava dizendo que o MDT "não está aberto":
  o arquivo não era o mesmo gravado no projeto (há MDTs de mesmo nome e
  resoluções diferentes no Drive); o tamanho em bytes diferia do gravado; ou o
  projeto tinha sido regravado depois do último vínculo. Agora, nesses casos,
  o arquivo passa pela conferência de CRS e área
  (`rasterVerifyLegacyPreview` com `otherFile`) e a pessoa responde a uma
  pergunta que mostra os dois tamanhos e resoluções. Aceitando, o arquivo vira
  o original da camada (`srcDims` passa a ser o dele) e o Hidro o reconhece;
  recusando, nada muda. Nada é vinculado em silêncio. Toda recusa fica em
  `r._recusaOriginal` (não é gravada no projeto) e aparece escrita na janela
  do MDT e no painel da área contribuinte. Teste:
  `node validation/mdt-native-relink.test.cjs`.
- **MDT carregado pela pessoa é o nativo; diferença vira pergunta, nunca
  recusa (requisito permanente, 13/11/2026).** O `.tif` que a pessoa escolhe
  para uma camada de MDT é tratado como o nativo dela. Se ele difere da
  superfície gravada no projeto (outra área, outro CRS, outras cotas, outras
  dimensões), `religaFonte` mostra a diferença com as duas resoluções lado a
  lado e pergunta "Quer continuar?" (`substitui`). Continuando, a grade da
  camada é trocada pela do arquivo, como numa importação (`trocaGrade`): nome
  e estilo ficam, e mapa, cotas e Hidro passam a usar o arquivo. Só não
  vincula quando a pessoa responde que não, ou quando o arquivo não é um MDT
  (imagem de várias bandas, sem georreferência, ilegível) — e o motivo fica
  escrito em `r._recusaOriginal`. O programa não pode dizer que "não há MDT
  nativo" depois de a pessoa ter carregado um.
- **Mesmo terreno vincula sem pergunta.** Quando o projeto não guardou a
  identidade do arquivo (projeto convertido do QGIS, prévia feita de outra
  resolução, cópia com outro tamanho), `rasterVerifyLegacyPreview` devolve
  `terrain()`: lê do TIFF só as janelas que cobrem 36 células da prévia e
  compara as cotas. Mesma área, mesmo CRS e diferença mediana de até 1 m (80 %
  dos pontos a até 3 m): o arquivo é vinculado direto, mantendo a prévia, sem
  reler o arquivo inteiro. Cotas diferentes: é outro MDT, e vale a pergunta do
  item anterior. Sem amostras suficientes: pergunta simples com as duas
  resoluções.
- **Autorização do Drive no iPad (`driveAccess` em `web/gate.template.html`).**
  A janela do Google abre em outra guia e o iPad põe o GeoMine em espera; as
  duas tarefas de rede que o SDK fazia depois de abrir a janela estouravam o
  tempo (`auth/network-request-failed`, seguido da asserção "Pending promise
  was never set"). `aqueceJanelaGoogle` faz essas tarefas antes (2,5 s depois
  do login e a cada falha) e apaga a conferência de origem que falhou, que o
  SDK guardava e repetia. As falhas chegam com mensagem em português e não
  contam como recusa da permissão de leitura. Não dá para testar fora do site
  oficial: confirmar no iPad a cada mudança aqui.
- **Reamostragem por escolha na área contribuinte (pedido do usuário,
  13/11/2026).** O painel tem o interruptor "Reamostrar o MDT para o cálculo"
  (padrão `.gmp-sw`) e a lista de células (fatores inteiros da célula nativa).
  Desligado, vale a regra de sempre: cotas do TIFF nativo. Ligado, o cálculo
  usa `coarsen(native,fator)` (média das cotas) e, cabendo na memória, a
  direção e a acumulação D8 da grade inteira, guardadas para os pontos
  seguintes. O resultado e o atributo `METODO` dizem "REAMOSTRADO por
  escolha". A escolha fica em `geomine.hidro.reamostragem.v1`. `coarsen` lê o
  TIFF em pedaços de até 2.048 colunas: janelas largas estouravam o limite de
  32 MiB do leitor no iPad. O raio de busca do talvegue é o da versão que
  funcionou em 12/11 (dedo, 3 células, 3 m com linha; até 40 m): uma redução
  para 8 m junto à linha foi publicada às 09h34 e desfeita a pedido do
  usuário. Não mexer nessa regra sem um caso reproduzido. Teste de referência (terreno sintético de 0,25 m,
  ponto no talvegue): 64,0 ha na grade de 0,5 m e 66,0 ha na de 1 m.
- **D8 já calculado como base da área contribuinte (pedido do usuário,
  13/11/2026).** Quando o Hidro tem direção de fluxo nesta sessão
  (`S.hidro.dem.dir`, ou a grade de origem de uma acumulação, `_d8Source`), o
  campo "MDT" do painel ganha o grupo "D8 já calculado (sem reler o MDT)".
  Escolhido, `clickD8` converte os receptores com
  `GeoMineContinuousCatchment.routeReceivers` e delimita por
  `analyzeRouted`: mesmo snap, mesmo raio de busca do talvegue e mesmo
  contorno, sem ler nenhuma cota. A direção do Hidro não é gravada no projeto:
  depois de recarregar a página é preciso gerá-la de novo para a opção
  aparecer. Com MDT bruto as depressões são sumidouros e a bacia sai cortada
  (o painel avisa). Referência no terreno sintético de 1 m: 56,16 ha pelo D8
  preenchido contra 56,13 ha pelo MDT.
- **As setas do D8 não participam do snap.** A camada "Direção de fluxo D8 —
  setas" é uma amostra da grade espalhada pelo mapa e tem "fluxo" no nome:
  roubava o ponto da linha de fluxo de verdade (`isArrows`/`snapLines` em
  `point-catchment.js`).
- **Ctrl+Z desfaz a área contribuinte.** Cada bacia gerada entra na pilha de
  desfazer (`catchmentresult`, tratado por `GeoMinePointCatchment.undo`); antes
  o atalho pulava a bacia e desfazia uma ação mais antiga. O atalho vale como
  Ctrl+Z, Cmd+Z e Alt+Z (`gmUndoShortcut`, que usa a tecla física quando o
  teclado do iPad entrega "Ω"), e só é deixado para o campo quando o foco está
  num campo de digitação — interruptores e botões não engolem o atalho.
- **Salvar grava direto no Google Drive quando não há seletor de arquivos.**
  Definido pelo usuário em 14/11/2026: no iPad, Salvar grava sozinho EM CIMA
  do arquivo que estava aberto, sem download, e Salvar Como mostra todas as
  pastas do Drive (`drive-project-save.js`, chamado por
  `alagis-130-gravacao-por-partes.js`).
  - O original é o arquivo vinculado à aba (projeto aberto pelo Drive) ou, para
    projeto aberto pelo seletor do aparelho, o arquivo de mesmo nome e mesmo
    `projectId` no Drive; com cópias iguais vale a de mesmo tamanho, e só se a
    dúvida persistir a pessoa escolhe. Depois do primeiro Salvar o vínculo fica
    guardado na aba.
  - A gravação usa a permissão ampla do Drive (`driveAccess(true,{write:true})`
    no portão), escolhida pelo usuário para dispensar a indicação do arquivo.
    A janela do Google reaparece quando a autorização de 55 minutos vence. No
    iPad, o usuário relatou (14/11/2026) que essa janela falhava no Safari e
    funciona bem no Chrome.
  - **O acesso ao Drive vale para o aparelho, não só para a aba** (22/11/2026:
    "quando vou salvar um projeto ele abre outra janela"). O acesso ficava
    guardado só na aba (`sessionStorage`). O iPad descarta a aba do GeoMine
    quando falta memória e essa guarda pode ir junto: o projeto voltava da
    cópia local e o Salvar seguinte abria de novo a janela do Google, mesmo
    minutos depois de autorizar; abrir o GeoMine em outra aba fazia o mesmo,
    sempre.
    Agora o acesso fica também no `localStorage` (`geomine.drive.access.v2`,
    `driveGuardado` no portão), pelo mesmo prazo de 55 minutos, e qualquer aba
    da mesma conta o aproveita. Sair da conta, trocar de conta ou o Google
    recusar o acesso (HTTP 401) apaga-o em todos os lugares. Continuam abrindo
    a janela do Google, porque o limite é dele: a primeira gravação de cada
    aparelho (pede a permissão de gravar) e toda operação no Drive feita mais
    de 55 minutos depois da última autorização — inclusive o primeiro Salvar
    depois de recarregar a página com a autorização vencida.
  - **Uma autorização serve para abrir e salvar** (pedido do usuário em
    14/11/2026: "não precisa abrir uma aba do Firebase quando clico em
    salvar"). O acesso de leitura obtido ao abrir não servia para gravar, e o
    primeiro Salvar abria a aba de autorização outra vez. Quem já autorizou a
    gravação neste aparelho (`geomine.drive.gravacao.v1` no `localStorage`,
    por conta) passa a recebê-la em toda autorização do Drive; quem nunca
    salvou continua sendo perguntado só pela leitura. Se o Google recusar a
    gravação pedida junto, a marca sai e a tentativa seguinte pede só a
    leitura. Limite que não depende do GeoMine: o Google só deixa um acesso
    valer por uma hora, e renová-lo sem janela exigiria guardar no servidor
    uma autorização permanente do Drive (não existe hoje).
  - Envio retomável em partes de 8 MB, com andamento, nova tentativa em queda
    de rede e conferência do tamanho gravado. Se o arquivo foi alterado no
    Drive depois da versão aberta, pergunta antes de gravar por cima.
  - **Salvar Como usa uma janela do próprio GeoMine**
    (`drive-folder-browser.js`), não o seletor de pastas do Google. O seletor
    do Google abria grande, atrás das barras do GeoMine, e listava todas as
    pastas do Drive misturadas (pedido do usuário em 14/11/2026: "mais bonita
    e funcional"). A janela é compacta, abre na pasta do projeto, mostra o
    caminho, navega por Meu Drive e pelos drives compartilhados, busca pasta
    pelo nome, cria pasta, lista os projetos que já existem ali e pede o nome
    do arquivo no mesmo lugar. O seletor de arquivos do Google continua só no
    Abrir do Google Drive, agora acima das barras (`.picker-dialog` em
    `app.css`).
  - **Salvar nunca vira download** (reforçado pelo usuário em 14/11/2026:
    "como no Word, no AutoCAD, no QGIS"). Se o Drive falhar, o Salvar avisa o
    motivo e as alterações continuam em tela; só saem por download o comando
    explícito **Baixar cópia do projeto**, na busca de comandos, e o
    **Salvar Como › Neste iPad**, que a pessoa escolhe (abaixo).
  - **Salvar Como pergunta o destino** (25/12/2026: "a opção de salvar como tem
    que ter a opção também de salvar no computador ou no iPad"). Com a conta do
    Google ligada, a janela **Salvar como** (a mesma das imagens,
    `GeoMineProjectOpenSource.open({imagem:{titulo,aparelho,…}})`) oferece
    **Google Drive** ou **Neste computador / Neste iPad**; o Salvar simples não
    pergunta nada, e sem conta ligada tudo segue como antes. O que muda por
    aparelho (`alagis-130-gravacao-por-partes.js`):
    - *Computador (Chrome/Edge):* a caixa do sistema escolhe a pasta e o nome; o
      projeto em tela passa a ser esse arquivo e os próximos Salvar gravam nele.
    - *iPad, e navegador sem essa caixa:* o navegador não regrava arquivo local.
      O GeoMine prepara a cópia e abre **Guardar no iPad** (`entregaNoAparelho`):
      nome, **Escolher a pasta…** (folha do sistema, "Salvar em Arquivos") ou
      **Guardar em Downloads**. O projeto em tela continua ligado ao arquivo de
      onde veio, com as alterações ainda por salvar, e a cópia leva outro
      `projectFileBranch`, para o Salvar dela nunca cair em cima do original.
    Conferido por `salvar-como-destino.browser.test.cjs`.
  - **Escolher arquivo no iPad abre sempre a janela do GeoMine** (25/12/2026, print
    IMG_1193: "na janela de opções sempre o mesmo formato e não o nativo do mac").
    `src/modules/ui/file-source.js` intercepta todo campo de arquivo e mostra as
    opções no formato do GeoMine, no lugar do menu cinza do sistema. Android e
    computadores não mudam. Só a opção **Fotos**, oferecida onde o campo pede uma
    imagem, ainda abre o menu do iPad: o Safari não dá outro caminho até as fotos.
    Conferido por `ui/file-source.browser.test.cjs`.
    **Listas de opções** (pedido de 25/12/2026): todo `<select>` já abria a lista do
    GeoMine (título, busca e opções; `abrirEscolha`/`protegerCampos` em
    `src/modules/raster/missing-originals.js`, também dentro da aba Cava). Escapavam as
    três de várias linhas da calculadora de campos, que o iPad transforma em campo com a
    lista dele e onde a escolha não inseria nada na expressão. Uma lista nova que escape
    faz falhar `raster/select-lists.browser.test.cjs`. **Não crie outro mecanismo.**
  - Projeto novo (que não veio de um arquivo): o primeiro Salvar pede a pasta
    do Drive e o nome; os seguintes gravam nesse arquivo.
  - Nada de perguntas no caminho: o Salvar no Drive não pede "pasta de
    projeto" para os rasters. **A janela "Resolução das superfícies ao salvar"
    só aparece quando precisa** (22/11/2026; regra do usuário: superfícies
    sempre na resolução nativa). Antes ela abria no primeiro Salvar de todo
    projeto acima de 60 MB no tablet (180 MB no computador) e em todo Salvar
    Como, com a nativa já marcada. Agora a nativa é gravada sem perguntar
    enquanto couber com folga: até 250 MB no tablet e no celular, até 380 MB
    no computador. A janela continua em dois casos: projeto acima desse peso
    (pergunta uma vez por projeto no Drive e guarda a resposta em
    `geomine.salvar.resolucao.v1:`; Salvar Como pergunta de novo) e projeto
    para o qual a pessoa já escolheu uma resolução reduzida neste aparelho (o
    Salvar segue usando a escolha; o Salvar Como pergunta, para ela poder
    voltar à nativa).
  - Ao recarregar a página, autorização do Drive vencida não é erro: o projeto
    volta do que está guardado no aparelho, sem aviso na tela
    (`drive/authorization-needed`). Com a autorização válida e nada novo no
    Drive, também não baixa o projeto de novo.
  - Em navegador de mesa com seletor de arquivos o Salvar continua gravando no
    arquivo local, como antes.
- **No iPad, o Abrir do Google Drive usa uma janela do próprio GeoMine.**
  Pedido de 22/11/2026, com o print do seletor do Google (grade de miniaturas
  com todo tipo de arquivo misturado): "essa janela tem que ser bem mais
  organizada, aparecer as opções de pastas com estrela, arquivos recentes e
  sempre ficar memorizada a última pasta que abri… para PC não precisa".
  `GeoMineDriveFolderBrowser.pick()` (`drive-folder-browser.js`) é a mesma
  janela compacta do Salvar Como, em dois cards numerados:
  - **1 · Onde procurar:** atalhos Recentes, Com estrela, Meu Drive e Drives
    compartilhados, e busca por nome. Recentes mostra primeiro o que foi aberto
    neste aparelho (`geomine.drive.recentes.v1:<conta>`) e depois os
    modificados no Drive.
  - **2 · Escolha o projeto:** caminho da pasta e lista só de pastas e
    projetos (inclusive o projeto que chegou como `.ccmgis.txt`); um toque no
    arquivo abre. Na escolha do original de um raster (`drive-originals.js`) a
    mesma janela lista só pastas e TIFF.
  - **A última pasta visitada fica guardada** no aparelho, por conta
    (`geomine.drive.navegacao.v1` para projetos e
    `geomine.drive.navegacao.originais.v1` para originais), e a janela abre
    nela; se a pasta sumiu, abre na do último projeto e, por fim, em Meu Drive.
  - A estrela das pastas pode ser posta e tirada na própria janela quando a
    conta já autorizou a gravação (primeiro Salvar); sem isso a estrela só
    aparece, parada, nas pastas que já a têm.
  - "Seletor do Google" continua no rodapé. No computador o Abrir do Drive
    segue com o seletor do Google, como antes (`GeoMineDriveProject.pick`
    decide por `fsApiOK()`).
  - A janela leva `data-gm-no-dirty`: `session-autosave.js` não conta a busca
    como edição do projeto. Sem isso, digitar na busca marcava o projeto como
    alterado e o Abrir descartava em silêncio o arquivo escolhido.
- **No iPad, exportar grava direto na pasta do projeto no Google Drive.**
  Pedido de 22/11/2026 ("quando vou salvar um projeto ele abre outra janela",
  com o print da prancha em PDF no Layout). Sem seletor de arquivos para
  escrita, toda exportação virava download e o Chrome do iPad abria a barra
  "Salvar…" e a caixa "Salvar em…" (Arquivos / Drive), para o arquivo ainda
  cair fora da pasta do projeto. Agora `download()` (`16-vector-export.js`)
  entrega o arquivo a `GeoMineDriveSave.saveExport` (`drive-project-save.js`)
  quando o aparelho é móvel, o navegador não tem `showSaveFilePicker` e a aba
  está vinculada a um projeto do Drive (aberto pelo Drive ou já salvo nele).
  - Vale para toda exportação que passa por `download()`: PDF, PNG e SVG da
    prancha, shapefile, CSV, relatórios. Não vale para **Baixar cópia do
    projeto**, que é download de propósito.
  - A pasta é a do arquivo do projeto. Exportar de novo com o mesmo nome
    regrava o arquivo que o GeoMine criou para este projeto (marcas
    `appProperties.geomineExport` e `geomineProject`; o Drive guarda as
    versões). Arquivo de mesmo nome vindo de outro lugar ou de outro projeto
    nunca é trocado: a exportação sai como "nome (2)", e é esse que passa a
    ser regravado.
  - A autorização é a do Salvar. Nas exportações do Layout ela é pedida logo
    no toque (`layoutExportDriveReady`), antes de gerar a prancha a 300 dpi,
    porque a geração demora mais do que o toque vale para o navegador. Se a
    autorização venceu e o toque já passou, uma caixa do GeoMine pede um toque
    (Autorizar e gravar no Drive / Baixar pelo navegador / Cancelar) em vez de
    deixar o navegador bloquear a janela do Google.
  - Projeto sem vínculo com o Drive, computador com seletor de arquivos e
    Android com folha de compartilhar continuam como antes. Se o Drive falhar
    (sem permissão na pasta, rede), o GeoMine avisa o motivo e a exportação
    segue pelo navegador, para não se perder.
- **Layout: ícone Compartilhar.** Pedido de 22/11/2026 ("aqui deve ter um
  ícone de opção de compartilhamento", com o print do Layout no iPad). O botão
  `#btnLoShare`, ao lado de Exportar na barra do Layout, abre a folha de
  compartilhar do aparelho (WhatsApp, e-mail, AirDrop, Salvar em Arquivos…)
  com o PDF da prancha aberta (`shareLayoutPDF` em `17-layout-printing.js`). Só
  aparece onde o navegador compartilha arquivos (`navigator.canShare`).
  - O navegador só abre a folha de compartilhar dentro de um toque, e gerar a
    prancha a 300 dpi demora mais do que o toque vale. Se o PDF desta prancha
    já está pronto (acabou de ser exportado ou compartilhado e nada mudou), a
    folha abre no próprio toque. Senão o PDF é gerado e, se o toque venceu, a
    caixa "Prancha pronta para compartilhar" pede o toque que abre a folha.
  - O PDF pronto fica guardado em `_loPDF` e é descartado junto com a imagem
    do Copiar (`loBlobInvalida`), sempre que a prancha é redesenhada.
  - Exportar → PDF e Compartilhar geram o mesmo arquivo (`layoutPDFFile`).
    Compartilhar não grava no Drive nem baixa nada por conta própria.
- **Camadas de resultado entram no desfazer.** Comandos que só criam uma
  camada nova (Mesclar, Dissolver, curvas de nível, bacias, direção de fluxo e
  os demais de `25-geoprocessing-tin.js` e `19-hydrology-and-flooding.js`)
  chamam `addLayer({undo:true,...})`. A camada é anotada em `S._undoProdutos`
  com o mesmo contador de ordem de `S.undo`, e o Ctrl+Z a remove quando ela é a
  ação mais recente; camadas criadas juntas pelo mesmo comando saem juntas.
  Os módulos de mineração, que têm histórico próprio, não usam essa marca.
- **O marcador da área contribuinte fica no ponto marcado.** Quando o ímã gruda
  o toque na linha de fluxo, o marcador fica em cima da linha, e não no centro
  da célula usada como exutório: na grade de 1,8 m do D8 do Hidro o centro da
  célula fica até 0,9 m ao lado da linha, e com zoom alto o ponto parecia ter
  saído do lugar (caso do usuário em 14/11/2026). A célula de escoamento usada
  continua nos atributos (`E_CELULA`, `N_CELULA`, `AJUSTE_MDT`) e no texto do
  resultado. Vale para o D8 pronto e para o cálculo pelo MDT.
- **O marcador da área contribuinte é temporário.** Ele mostra o ponto
  marcado enquanto o cálculo roda e por cerca de 6 segundos depois do
  resultado, e então se apaga sozinho. Sai na hora quando o painel é fechado,
  quando outro ponto vai ser marcado e quando a área é desfeita. Antes ficava
  no mapa indefinidamente (pedido do usuário em 14/11/2026).
- **Cada área contribuinte registra o exutório na camada "Exutórios".** A
  ferramenta antiga de bacia deixava cada exutório numa camada de pontos
  única; esta a substituiu e deixou de fazer isso (pedido do usuário em
  14/11/2026: "não vejo mais a camada de ponto com os exutórios").
  `registerOutlet` grava o ponto marcado (em cima da linha, quando o ímã
  grudou) com os campos da camada antiga (`NOME`, `E`, `N`, `AREA_M2`,
  `AREA_HA`, `ACUM_CEL`, `COTA`, `DESLOC_M`), numa camada "Exutórios" que o
  projeto já tenha ou numa nova, no grupo do MDT. Ctrl+Z tira a área e o
  ponto dela. É uma camada comum (liga e desliga na árvore); o marcador
  temporário continua sumindo sozinho.
- **Aviso quando a célula usada fica longe do ponto.** O ajuste ao talvegue
  procura a célula de maior escoamento num raio que acompanha o dedo na tela
  (maior com o mapa afastado); perto de uma confluência ela pode estar em
  outra linha de escoamento, e a bacia sai a de outro exutório (relato do
  usuário em 14/11/2026). O raio não foi mexido; quando o ajuste passa de 3 m
  (ou 3 células), o resultado avisa e orienta a aproximar o zoom
  (`farNote`). Ainda falta reproduzir o caso real para decidir se a regra de
  escolha da célula muda.
- **Grade-guia: cava a montante cortada pela janela de análise.** MDT que não
  cabe inteiro na memória é roteado numa janela que cresce em volta do
  exutório, e as bordas da janela funcionam como saídas falsas. Uma depressão
  grande a montante (cava) cortada pela borda escoava para a borda em vez de
  transbordar para o exutório: a bacia ficava "interna e estável" em duas
  janelas seguidas sem a cava e sem tudo o que drena para ela (88% de fora
  num terreno de teste; 15 de 240 exutórios em terrenos aleatórios). A grade
  do MDT que o projeto guarda em memória (a de tela) é roteada inteira uma
  vez (`routeGuide`) e, quando a regra de sempre aceita uma bacia, diz o que
  mais drena para dentro dela (`guideNeed`); se isso passa da janela, a
  janela é ampliada e o cálculo é refeito nas cotas nativas. A guia só indica
  onde olhar — nenhuma cota dela entra no resultado — e a janela ampliada
  contém a anterior, então a bacia nunca sai menor do que saía. Se a janela
  pedida não cabe na memória, a pessoa escolhe entre a grade agregada e a
  bacia nativa com o aviso de que pode estar incompleta (`CONFERENCIA`).
  Limites conhecidos: a guia não enxerga ligações que só existem na resolução
  nativa, e uma bacia menor que uma célula da guia fica sem conferência (a
  célula da guia sob o exutório não entra sozinha: junto de uma confluência
  ela costuma ser a do rio maior e daria alarme falso). Em terrenos
  aleatórios de teste: erros em 4 de 160 exutórios com guia 4× e 10 de 120
  com guia 9×, contra 17 e 15 da regra antiga; em nenhum caso a bacia saiu
  menor que a da regra antiga nem com células a mais que a da grade inteira.
  Teste de ponta a ponta com MDT sintético de 4.400 × 4.400 células (cava a
  montante): 8,2 ha antes, 69,3 ha depois, igual à grade inteira.
- **Snap na linha de fluxo segue o ímã.** Com o ímã ligado (`S.snapOn`), o
  toque gruda na linha visível mais próxima a até a tolerância do snap das
  outras ferramentas (`SNAP_PX` = 15 px; 24 px no toque), em qualquer zoom; o
  limite antigo de 10 m no terreno dava ~2 px na vista geral e o dedo nunca
  acertava. Linhas de drenagem (pelo nome) e a camada selecionada têm
  preferência, mas qualquer linha visível serve
  (`point-catchment-snap.js`). Ímã desligado: vale o ponto tocado. O
  resultado diz qual linha foi usada ou por que não houve snap.
- **Exutório no talvegue.** O toque, ou o ponto projetado numa linha vetorial,
  quase nunca cai na célula exata por onde o escoamento passa no MDT, e uma
  célula de encosta ao lado devolve só alguns metros quadrados. Por isso
  `locateOutlet` (`continuous-catchment-engine.js`) procura, num raio pequeno
  (o dedo, ao menos 3 células, no máximo 40 m), a linha de escoamento dominante
  e move o ponto para a célula **mais próxima** dela, sem descer o rio. O
  marcador e o resultado mostram o exutório usado e o ajuste em metros.
- **Bacias grandes.** Se a bacia não cabe na memória do aparelho no TIFF
  nativo, a ferramenta pergunta antes de fazer qualquer outra coisa. Só com o
  aceite explícito ela calcula numa grade com média das cotas (`coarsen` em
  `point-catchment.js`), e o resultado e o atributo `METODO` saem marcados como
  NÃO NATIVO. Recusando, nada é calculado.
- **Grade do projeto sem arredondamento.** Na importação, a altura da célula
  (`csy`) é guardada sempre que difere da largura, sem limiar, para a extensão
  da grade reproduzir a do TIFF.

Testes do motor: `node src/modules/hydrology/continuous-catchment.test.cjs` e
`node src/modules/hydrology/point-catchment.test.cjs`.

## Visão 3D: imagem sobre o terreno

Pedido de 01/12/2026 (print 24132): "incluir na vista 3D a renderização da
imagem de satélite ou ortofoto". A cena já sabia vestir um MDT com uma ortofoto
(`r._v3.tex==='orto'` + `r._v3.ortoId`, `drapeDoMDT` em
`21-profiles-and-3d.js`), mas a escolha ficava escondida nas propriedades do
MDT. Agora há dois caminhos na própria Visão 3D:

- **Botão "Imagem sobre o terreno"** na barra de ícones (`#btnV3Image`,
  `v3ImagemAlterna`): liga a imagem em todos os terrenos visíveis e, tocado de
  novo, volta às cores do relevo. Usa a imagem visível na árvore de camadas ou,
  sem nenhuma visível, a primeira do projeto. Sem imagem no projeto, avisa.
- **Item 4 do painel "Superfície e limite"** (`#v3QuickImage`): escolhe a
  imagem de uma superfície, ou "sem imagem".

Vale para ortofoto importada e para a imagem do Baixar satélite (as duas entram
em `listaOrtofotosCarregadas()`). **Só o terreno recebe imagem**
(`v3TerrenoRecebeImagem`): cava, pilha, estrada e o MDT recortado (terreno +
obra) continuam com a aparência própria, para a foto antiga não ser pintada por
cima da obra. A escolha vai com o projeto, em `r._v3`.


**Volume do sólido sem dupla leitura (01/12/2026, print IMG_0369).** A árvore
mostrava "608.916 m³" (608 mil e 916, no padrão brasileiro), que foi lido como
608,9 m³. A partir de mil m³ o volume sai por extenso — "608,9 mil m³",
"1,41 milhão de m³" (`solVolCurto`) — e nas propriedades vai junto o número
inteiro (`solVolCompleto`).

**Sólido desligado continua desligado (01/12/2026).** "No 3D quando desligo o
sólido ele continua ligado": `v3AbaSync`, que roda a cada sincronização da cena
(atualizar, trocar de aba), religava o grupo do sólido à força. Agora cada
grupo de sólido fica como o olho da árvore manda (`sol.visible`); só um grupo
de cubagem sem sólido registrado continua sempre visível.

## Projeto novo: a pasta de trabalho é a mesma do Salvar

Pedido de 01/12/2026 (print 24135, janela "Novo projeto CCMGIS"): "quando
escolher a pasta de trabalho nessa janela deve ser a mesma do Google". No
tablet e no iPad o Salvar grava no Google Drive, mas a janela do projeto novo
abria o seletor de pastas do aparelho.

- Onde o Salvar usa o Drive (`GeoMineDriveSave.available()` e `fsApiOK()`
  falso), **Selecionar pasta no Google Drive** abre a mesma janela de pastas do
  Salvar Como (`GeoMineDriveFolderBrowser.open({folderOnly:true})`: sem o campo
  de nome, botão "Usar esta pasta"). A pasta é obrigatória para criar.
- A escolha vai com o projeto (`S.projectMeta.driveFolder = {id, name, path}`) e
  o **primeiro Salvar grava nela sem perguntar** (`newProjectFolder` em
  `GeoMineDriveSave.prepare`). Se já houver arquivo com o mesmo nome, ou a
  pasta não existir mais, abre o Salvar Como já nessa pasta.
- No computador, onde o Salvar usa a pasta do aparelho, nada mudou: continua a
  pasta local com `ALAGIS/rasters`.
- No Drive não é criada a pasta `ALAGIS/rasters`: os TIFF originais são
  procurados no Drive pelo nome (seção abaixo).


**"Com estrela" na janela de pastas (01/12/2026, print IMG_0374).** A janela
de pastas do Drive usada no Salvar Como e na pasta de trabalho ganhou o atalho
**★ Com estrela** (`showStarred` em `drive-folder-browser.js`), que lista as
pastas e os atalhos de pasta marcados com estrela; a janela Abrir já tinha. A
estrela continua sendo posta na janela Abrir ou no próprio Google Drive.

## A pasta de trabalho local chama-se GEOMINE

Pedido de 01/12/2026: "por que quando crio uma pasta geomine ele cria
subpastas com o nome alagis?… troque tudo". ALAGIS era o nome antigo do
programa e continuava escrito no código da pasta de trabalho
(`11-geotiff-project-workspace.js`).

- Pasta nova ganha `GEOMINE/rasters`. **Quem já tem `ALAGIS/rasters` continua
  sendo lido e gravado nela**: nada é movido nem renomeado no disco. A regra é
  de `projectRootDir`: procura `GEOMINE`; não havendo, usa a `ALAGIS` que
  existir; só sem nenhuma das duas `GEOMINE` é criada.
- O caminho gravado no projeto sai de `projectRasterPath(nome)`, com o nome da
  pasta em uso. Os caminhos antigos (`ALAGIS/rasters/x.tif`) continuam
  valendo: quem lê aceita os dois prefixos (`PROJECT_RASTER_PATH`).
- **Não foi trocado, de propósito:** `app:'ALAGIS'` dentro do arquivo
  `.ccmgis`, os tipos `ALAGIS_PROJECT_DATABASE`/`ALAGIS_RASTER_DATABASE` e o
  banco local `ALAGIS_WORKSPACE`. São identificadores do formato; trocá-los
  faria projetos gravados deixarem de abrir.
- Os textos da janela Novo projeto passaram a dizer GeoMine e GEOMINE/rasters.

## Originais buscados no Google Drive

O projeto guarda só a prévia dos rasters; os TIFF originais do MDT e da
ortofoto ficam no Drive. Para a pessoa não ter de procurá-los a cada aparelho,
`src/modules/persistence/drive-originals.js`:

- ao abrir ou retomar um projeto, depois da procura no próprio aparelho,
  procura no Drive cada original que falta pelo **nome** e pelo **tamanho em
  bytes** gravados no projeto (`names`, `expectedSize`, `find`);
- baixa o arquivo para o armazenamento do aparelho e o entrega ao mesmo
  caminho de conferência e vínculo de quem escolhe à mão
  (`rasEscolherNativoAgora(r,{file})`, `ortoReligarTIFF`). O módulo não decide
  que um arquivo "serve";
- não baixa sozinho arquivos acima de 1,5 GB nem quando falta espaço; aí o
  botão **Buscar no Google Drive** faz isso a pedido;
- sem o tamanho gravado e com mais de um arquivo de mesmo nome, não escolhe:
  pede o arquivo.

Depende da sessão do Drive (cerca de 50 minutos depois da última autorização)
e do escopo `drive.readonly`. Nada é gravado, movido ou apagado no Drive.

**Seletor já na pasta.** O seletor de arquivos do sistema (iPad, Chrome) não
aceita pasta inicial vinda de uma página. O seletor do Google Drive do próprio
GeoMine aceita: `pick({parent})` em `drive-project-source.js` abre na pasta do
último projeto aberto pelo Drive, e **Escolher no Drive…** abre na pasta onde
o último original foi encontrado.

## Estradas (Civil)

O painel **CIVIL → Estrada** (`#secCivil`) tem seis cards, na ordem do projeto.
Os três primeiros aparecem sempre; o 4 e o 5 quando há um traçado escolhido; o
6 depois de confirmar o alinhamento.

| Card | Conteúdo | Onde está o código |
|---|---|---|
| 1 Estrada e terreno | estrada em edição, nome e MDT | `roads.js` |
| 2 Critérios de projeto | largura, raio mínimo, rampa máxima; taludes, bancadas e bermas | `roads.js` (`readParams`) |
| 3 Traçado pelo MDT | pontos A e B, três opções comparadas por corte e aterro | `road-alternatives.js` |
| 4 Alinhamento horizontal | tabela de curvas com o raio de cada uma, mover PIs no mapa | `road-geometry.js`, `road-curves.js` |
| 5 Alinhamento vertical | perfil resumido, tabela de PVIs com o L de cada curva, perfil completo, confirmar | `road-geometry.js`, `road-editor.js` |
| 6 Corredor e volumes | taludes até o terreno e cubagem por seções | `corridor.js` |

Todos os arquivos ficam em `src/modules/civil/`. Ao escolher uma opção o painel
continua aberto e os cards 4 e 5 aparecem; o perfil completo abre pelo card 5 e,
ao fechar, devolve o painel.

**Alinhamento horizontal.** O eixo é a poligonal dos PIs
(`horizontalControls`, do ponto A ao B) concordada por curvas circulares
(`civCurvasTangentes`). Cada PI interno guarda o raio da sua curva em `r`;
sem `r` vale o raio mínimo dos critérios. O raio nunca é reduzido para a curva
caber: a rotina recusa e diz qual vértice não comporta. O card mostra, por
curva, deflexão e lado, R, tangente T, desenvolvimento D, estacas do PC e do PT
(metros desde A) e "cabe até", o maior raio que ainda cabe com os vizinhos como
estão (`GeoMineRoadGeometry.horizontalElements`, com as mesmas condições da
rotina que traça). Um raio menor que o mínimo dos critérios não é aceito; se o
mínimo subir depois, as curvas menores ficam sinalizadas e nada muda sozinho.

**Alinhamento vertical.** O greide é `verticalDesign`: PVIs com `u` (posição de
0 a 1 no eixo), cota `z`, comprimento `L` da parábola e `fixed`. O card mostra,
por PVI, estaca, cota, a rampa que chega e a que sai, o tipo (côncava ou
convexa), K = L ÷ |diferença das rampas em %| e o maior L que cabe
(`verticalElements`, com as condições de `GeoMineRoadEditor.vertical`). O resumo
traz a rampa máxima contra o limite, o menor K com o PVI e o maior corte e o
maior aterro no eixo. O perfil completo (`road-editor.js`) desenha terreno,
greide, corte, aterro, a rampa de cada tangente, o trecho de cada curva
vertical e as estacas; cotas, estacas e novos PVIs continuam sendo editados
nele.

**Uma só rotina aplica tudo.** Os cards chamam `GeoMineRoadEditor.update` e o
arrasto dos PIs no mapa e o perfil chamam `apply`: as mesmas conferências (eixo
dentro do MDT, rampa máxima, curvas que cabem, camadas desbloqueadas) e o mesmo
histórico de Desfazer, que vale enquanto a estrada, o MDT e o projeto forem os
mesmos — fechar o perfil não o apaga.

**O que não é calculado.** Velocidade de projeto, distância de visibilidade,
superelevação, superlargura e curva de transição. As tabelas descrevem a
geometria; a verificação de norma é do projetista. O campo "Passo do greide"
saiu da tela em 19/11/2026 porque nenhum cálculo o usa mais (continua no
formulário, oculto, para os projetos gravados).

Testes: `node src/modules/civil/road-geometry.test.cjs` (raio por curva e os
elementos das duas tabelas, conferidos contra as rotinas que traçam o eixo e o
greide).

## GEOMEC (estabilidade de taludes)

A faixa **GEOTECNIA** abre a aba de vista **GEOMEC** (`data-view="geomec"`,
`#gmGeomecWorkspace`), que ocupa a área do mapa como as Licenças. Enquanto ela
está aberta, o painel de Propriedades da camada sai de cena para a seção ganhar
largura; em área com menos de 700 px os cards viram uma gaveta (botão ☰).

| Arquivo (`src/modules/geotech/`) | Papel |
|---|---|
| `slope-stability.js` | Motor de equilíbrio-limite (`GeoMineSlope`), sem DOM |
| `geomec-core.js` | Seções, montagem do modelo, cálculo, estudos, projeto e a thread de cálculo (`GeoMineGeomecInterno`) |
| `geomec-canvas.js` | Desenho da seção em escala 1:1 e o que há debaixo do ponteiro |
| `geomec-graficos.js` | Gráficos dos resultados e o corpo livre da fatia |
| `geomec-workspace.js` | A tela: cards, interações, mapa, saídas (`GeoMineGeomec`) |
| `styles/modules/geomec.css` | Estilo da aba |
| `geomec-litologias.js` | Banco de litologias (φ′, c′, γ; σci e mi de rochas) com faixa e fonte |

**Cards.** 1 Seção (nome, sentido, FS admissível, base do modelo, recalcular a
cada alteração) · 2 Camadas e materiais · 3 Água (NA) · 4 Cargas, sismo e trinca ·
5 Superfície de ruptura · 6 Estudos · 7 Saída. Cada um tem o ⓘ com a
explicação.

**De onde vem a seção.** *Seção Geotécnica* arma a ferramenta `geomecSecao`:
dois toques no mapa (com ímã), acima da crista e além do pé. Com uma única
fonte de cota cruzando a linha a seção nasce direto; senão a aba mostra a
prévia das escolhidas ao longo da linha e três cards iguais. Em cada um escolhe-se
primeiro o **tipo** — *Imagem* (MDT, TIN, superfície raster) ou *Vetorial*
(linhas com cota) — e só então aparecem as opções daquele tipo
(`candidatos(papel, tipo)`; `sugere` dá a melhor de cada tipo: na topografia
por imagem, a superfície que fica por cima na maior parte da linha, nunca o
MDT recortado se houver outra). Os cards: **1 Topografia** (MDT/TIN na resolução
nativa ou curvas de nível — camada de linhas com Z nos vértices, `zg`, ou num
campo COTA/Z/ELEV/ELEVACAO…; entre duas curvas a cota é linear), **2 Superfície
de análise** (nenhuma, o desenho do DCE/cava — camada com `DESIGN_ID` e `PROJETO`, de
preferência a "— Bruta" —, um PDE importado com cota ou um MDT do projeto;
pilha ou cava) e **3 Superfícies de contato** (topo da rocha, camada fraca;
o que foi marcado num tipo continua marcado ao trocar para o outro; o terceiro
tipo, *Distância*, está descrito abaixo). A sugestão é a
topografia de trabalho (nunca o MDT recortado, se houver outro) e, como
projeto, o desenho que a linha cruza. Pilha: superfície = maior entre projeto
e topografia, e a topografia sob o projeto vira o primeiro contato (camadas
"Pilha (PDE)" e "Fundação", com valores de partida do banco). Cava: o menor
dos dois. Os cruzamentos das linhas com cota (`GM.perfilVetorial`) entram como
estações, além das do MDT. Onde a topografia não tem cota vale o contato mais
alto; contato que não passa abaixo do terreno é ignorado, com aviso. As linhas são
simplificadas com tolerância de 2 cm (ou 1/2500 do desnível). *Talude* cria um
talude paramétrico (bancadas, altura, ângulo da face, berma). **Cada seção
cortada no mapa tem a sua camada** ("Seção geotécnica S-01", no grupo **Seções
geotécnicas**; pedido de 22/11/2026: "cada seção geotécnica deve gerar uma
camada para ficar exposta na aba camadas"): a linha da seção, com rótulo do
nome e do FS, e o trecho entre a entrada e a saída da ruptura crítica colorido
pela classe do fator de segurança (campos GEOMEC, SECAO, TIPO, FS, CONDICAO,
CLASSE). A camada nasce com a seção (também ao duplicar e no "Ver no mapa"), é
atualizada a cada cálculo e ao renomear a seção, e sai quando a seção é
excluída. Desde 23/11/2026 ("as seções geomecânicas devem ficar todas como
camadas na aba camadas") **toda** seção cortada no mapa tem sempre a sua
camada: a que falta — seção de projeto anterior, ou camada apagada — é criada
de novo ao abrir o projeto, ao abrir a aba GEOMEC e a cada cálculo
(`sincronizaMapa`). Seção paramétrica não tem linha no mapa e fica sem camada.
A marca `_geomecSecao` vai para o projeto; em projeto antigo a camada é
achada pelas feições (todas com o mesmo GEOMEC). A camada única de antes,
"Seções geomecânicas", dá lugar a uma camada por seção.

**Contato por distância.** Pedido de 22/11/2026: "no caso de não haver uma
superfície de contato embaixo da topografia, eu devo poder dizer que distância
considerar, tipo 5 metros, e fazer uma linha". O contato é uma linha paralela
a uma referência, *h* metros abaixo dela, **medidos na vertical** (como a
profundidade de um furo), e vira o topo de uma camada nova
(`GM.novaCamadaProfundidade(sec, h, ref)`; `fonte:{tipo:'profundidade', h,
ref}`). Dois lugares: (1) na seção nova, o card 3 tem o tipo **Distância** —
campo "m abaixo da topografia", com a linha já desenhada na prévia; quando
nenhuma superfície de contato cruza a linha, o card abre nesse tipo; (2) na
seção existente, o card 2 tem a linha "distância (m) · abaixo de… · ＋ camada",
e a camada criada mostra a distância num campo que pode ser alterado
(`GM.mudaProfundidade`). Referências (`GM.referenciasContato`, a primeira é a
de partida): a **topografia** — na pilha, o contato pilha/fundação (a linha
segue o terreno natural também sob a pilha); na cava, a topografia original,
que a seção passa a guardar em `s.natural`, com a linha limitada pela
escavação; no talude natural, o próprio terreno —, a **superfície do talude**
quando há projeto, e o **topo de cada contato** que a seção já tem. A camada
entra na ordem das cotas médias, logo abaixo da referência. No talude
paramétrico o contato acompanha o terreno quando a geometria é refeita. Seção
de cava criada antes desta versão não tem `s.natural`: nela a referência é a
superfície escavada.

**Água (card 3).** A linha desenhada (horizontal por cota, editada no desenho
ou "no contato pilha/fundação") e a **condição do cálculo**: NA desenhado
(com o ru dos materiais), seco (sem água e sem ru), NA crítico (o desenhado
elevado de Δ — padrão 20% do desnível — sem subir acima do terreno onde estava
abaixo dele, `GM.elevaNA`; leva o ru), saturado (NA na superfície, sem ru) ou
**pior caso entre as marcadas**: cada condição vai para a thread de cálculo,
uma de cada vez (o andamento aparece no topo), e fica a de menor FS
(`GM.combinaPior`), com a tabela no card, no Resumo e no relatório. Os estudos
usam a condição que governou. FS mínimo: o admissível da seção para seco e
desenhado; 1,30 para crítico e saturado (editáveis), como a NBR 13029:2017
para pilhas — 1,50 com o NA normal no contato pilha/fundação e 1,30 com o NA
elevado no maciço. Tocar no nome de uma condição passa a calcular só ela.

**Painel de resultados recolhível (29/11/2026, print IMG_0334).** Pedido, com o
fim da fileira de abas circulado: "inclua um botão de recolher… para que essa
aba seja recolhida também". O botão ▾ no fim da fileira (`#gmgResRec`) esconde
o corpo do painel e a seção ocupa a altura toda; ▴ devolve. Tocar numa aba com
o painel recolhido abre-o. O estado fica no aparelho
(`geomine.geomec.resRecolhido`).

**Três cliques na camada da seção abrem a seção no GEOMEC (29/11/2026, print
IMG_0333).** Pedido: "quando eu der 3 cliques sobre a camada da seção
geomecânica, a seção deve abrir aqui na aba de geomecânica… se estiver na aba
2D, deve dar zoom na aba 2D". A seção daquela camada vira a ativa do GEOMEC
(`GeoMineGeomec.abreDaCamada`, chamada pela ação de zoom da árvore em
`15-layer-tree-crs-ui.js`). Com o GEOMEC na tela ela aparece com o que já foi
estudado e a árvore não dá zoom no mapa escondido; nas outras abas vale o zoom
de sempre, e a seção já fica escolhida para quando o GEOMEC for aberto. Com
uma seção nova em preparo, nada troca.

**O banco de litologias continua com a escolha visual (29/11/2026, print
IMG_0337).** Ao tirar as rochas, a lista do GEOMEC deixou de ser reconhecida
pelo seletor visual (`features/alagislithologyvisualpickerscript.js`, que
exigia "calcário", "gnaisse" e "basalto" entre as opções) e caiu na lista
simples do iPad. Pedido: "não era para aparecer uma lista, era para ficar como
estava antes, com os ícones… só tirar a parte de rochas". Agora todo
`select[data-bib]` é visual, e os materiais depositados e solos têm desenho
próprio (blocos para estéril de rocha e pedregulho, grãos para areia e rejeito
arenoso, lâminas para silte, lama e argila…) em vez do quadro cinza. As regras
novas vêm depois das de rocha, para não mudar o seletor de hachuras.

**Aba Ensaios — geometria que atinge o FS mínimo (29/11/2026).** Pedido: "ir
alterando os ângulos de talude, a largura da berma e a altura do talude para
chegar numa otimização do fator de segurança… deixar fixo o ângulo de talude e
a altura da bancada; aí você me dá a berma que permita o fator de segurança
mínimo que eu digito". Vale para talude paramétrico; numa seção cortada no
mapa a aba oferece criar um paramétrico com os materiais dela (`parametricoDe`).

- Cada grandeza (ângulo da face, altura da bancada, berma) tem um cadeado:
  fechado = valor fixo; aberto = faixa. **Uma aberta**: 7 valores na faixa,
  depois 4 bisseções onde o FS cruza a meta e o arredondamento **para o lado
  seguro** (berma para cima, ângulo para baixo, 0,1), recalculado; curva
  FS × grandeza com a linha da meta. **Duas abertas**: tabela 6 × 6 de FS; a
  apontada é a de **maior ângulo geral** entre as que atendem; tocar numa
  célula escolhe outra. **Nenhuma**: o FS daquela geometria. Três: recusado.
- **A altura total não muda.** Mudando a altura da bancada muda o número de
  bancadas, e a altura usada é a total dividida por ele (`GM.geometriaEnsaio`).
- **O ensaio não toca na seção** nem no resultado dela (`GM.fsGeometria`
  calcula numa cópia). "Aplicar" cria outra seção; a original fica.
- Mostra também o **FS de uma bancada isolada** (classe "local" da busca), que
  não muda com a berma: é o teto do ganho de alargar berma.
- Meta inalcançável na faixa: diz isso e mostra o maior FS, sem forçar número.
- A configuração (`s.ensaio`) vai com o projeto; o resultado, não.
- **Os materiais são os do card 2 da seção, e só eles** (print IMG_0336:
  "os testes que saem no ensaio não podem ser com outras litologias").
  `GM.fsGeometria` copia a seção inteira e só troca a geometria; o teste
  confere que, na geometria da seção, o ensaio dá o mesmo FS que o cálculo
  dela, e que mudar um material da seção muda o ensaio. O resultado lista os
  materiais e o método com que foi calculado; mudar um material apaga o ensaio.
- No teste: 5 bancadas de 10 m a 34°, estéril compactado, FS mínimo 1,50 →
  berma 8,8 m (FS 1,509; com 8,5 m, 1,493). Cerca de 4 s no desktop; a tabela
  de duas grandezas, 12 s.

**Rochas por nome fora da escolha (29/11/2026, print IMG_0332).** Pedido: "faz
sentido ter essa análise do maciço rochoso, considerando que para fazer uma
análise de estabilidade tem que ter medição da direção, dos mergulhos, das
famílias de juntas, presença de água? Aqui eu acho que seria mais do solo
mesmo, ou material depositado". O GEOMEC é equilíbrio-limite por fatias em
seção 2D: serve a solo, aterro, estéril, rejeito e pilha; maciço são rompe
pelas descontinuidades, que a seção não representa. As 17 rochas Hoek–Brown
continuam em `GM.LITOLOGIAS` marcadas `oculta` (seção já gravada mantém nota e
fonte), mas `GM.biblioteca()` — o que o seletor e a tabela mostram — não as
traz, e "Hoek–Brown" só aparece no campo Resistência de material que já o usa.
No lugar entrou **"Rocha de fundação (resistente — a ruptura não passa)"**
(modelo `rocha`), que não é oferecida nem aceita na primeira camada. O grupo
das juntas virou "Fundação: rocha resistente e camadas fracas". O motor de
Hoek–Brown e os testes dele não foram mexidos.

**Banco de litologias.** O seletor de cada material e a aba "Litologias"
(busca e "usar" no material escolhido) trazem 50 linhas: solos residuais e
naturais, estéril/rejeito/enrocamento, solos USCS compactados, rochas por
Hoek–Brown (σci pela classe de resistência, mi ± desvio de Marinos & Hoek) e
descontinuidades. Cada linha tem valor típico, faixa quando a fonte publica e
a fonte: NAVFAC DM-7.02; Marinos & Hoek (2000/2001) e Hoek (2007); ensaios
publicados em solos de gnaisse (RJ, SC) e GeoRio (2014); estéreis de PDE do
Quadrilátero Ferrífero; Leps (1970) e Hawley & Cunning (2017); Barton &
Choubey (1977); Skempton (1985); Terzaghi & Peck; a biblioteca anterior do
GeoMine. Aplicar uma litologia guarda o papel da camada no nome ("Fundação —
…"). São valores de partida: o card lembra de confirmar com ensaios.

**Motor.** Método das fatias na formulação geral (GLE, Fredlund e Krahn, 1977),
a mesma família do SLOPE/W: para cada λ há um fator de segurança que fecha os
momentos (Fm) e outro que fecha as forças (Ff). Bishop simplificado é Fm com
λ = 0; Janbu simplificado, Ff com λ = 0 (o corrigido multiplica por f0);
Spencer e Morgenstern–Price são Fm = Ff com função entre fatias constante e
meia-senoide; Ordinário só em superfície circular. Resistência por
Mohr–Coulomb, não drenada (Su, com ganho em profundidade), Hoek–Brown
generalizado (2002), enrocamento (atrito que cai com o logaritmo da tensão),
envoltória por pontos e rocha impenetrável (a superfície escorrega por cima
dela). Linha freática com lâmina d'água sobre o terreno, ru por material,
sobrecargas, sismo pseudo-estático (kh, kv) e trinca de tração com água.
Os vértices do terreno, dos contatos, da água e das cargas sempre viram divisa
de fatia, e também os cruzamentos da base com os contatos e com a água.

**Busca.** Círculos por entrada e saída: malha geral de 22 × 22 pares e 10
flechas (36 × 36 × 14 na varredura fina) **mais** janelas em cada par crista–pé
(`quebras` e `janelas` do motor). Triagem por Bishop, refino dos seis melhores
por Nelder–Mead com o método escolhido, e a melhor superfície de cada porte:
local (desnível até 1/3 do da seção), intermediária e global. A otimização não
circular parte do círculo crítico e dos de cada porte, troca cada um por uma
poligonal e move os vértices enquanto o fator de segurança cai (sem curvatura
reversa acima de 5° e com a base entre −50° e 88°); não se aplica a Bishop nem
ao Ordinário. A superfície também pode ser testada à mão, arrastando a
entrada, a saída e o fundo, com o fator de segurança ao vivo.

**Resultados.** Resumo (todos os métodos, λ, f0, geometria da superfície, FS
por porte, avisos de tração) · FS × λ · tensões na base · forças entre fatias ·
corpo livre e polígono de forças de cada fatia (toque na fatia) · FS × porte
com todas as superfícies tentadas · sensibilidade (±20%) · probabilidade (Monte
Carlo de 2.000 sorteios, com semente fixa) · sismo (FS × kh e aceleração de
escoamento ky) · retroanálise (pares c′–φ′ com FS = 1) · tabela e gráfico de
todas as seções. Saída em PNG, CSV das fatias e relatório em PDF (A4, 300 dpi,
pelo `buildPDFmulti` do Layout).

**Conferências do motor** (todas em `slope-stability.test.cjs`):

| Caso | Referência | GeoMine |
|---|---|---|
| ACADS 1(a), talude homogêneo | FS 1,00 (árbitros do estudo) | Bishop 0,985 · Spencer 0,984 · Morgenstern–Price 0,984 · Janbu corrigido 0,986 · Janbu 0,935 · Ordinário 0,942 |
| φ = 0 num círculo dado | c·R·arco ÷ momento do peso | igual até a 5ª casa (1,47489 × 1,47490) |
| Talude infinito | fórmulas fechadas, com coesão, sismo e ru | iguais |
| Ruptura plana (Hoek e Bray) | 1,27097, e 1,09403 com sismo | iguais por Janbu, Spencer e Morgenstern–Price |
| Talude submerso | peso submerso | igual |
| Ábaco de Taylor, φ = 0 | Ns 0,261 / 0,219 / 0,191 / 0,181 (90°, 75°, 60°, 45°) | dentro de ±0,002 |
| Seção espelhada | mesmo fator de segurança | idêntico |
| Equilíbrio de cada fatia | resultante nula | resíduo abaixo de 10⁻¹² kN/m |
| Bishop e Spencer | fórmulas clássicas escritas à parte | coincidem |
| Hoek–Brown (σci 50, mi 10, GSI 45, D 0,7) | mb 0,4870 · s 3,453·10⁻⁴ · a 0,5081 | iguais |
| Bancadas, 5 comprimentos de crista × 2 sentidos, 9 taludes | mesmo FS crítico | diferença máxima de 0,01% |

`geomec-core.test.cjs` cobre a montagem da seção (terreno incompleto, contatos,
vírgula decimal), os estudos, o projeto e a thread de cálculo.

**Tempo** (medido no Chromium deste ambiente): talude de três bancadas, 0,2 a
0,4 s; seção de MDT com três camadas e água, 0,3 a 0,8 s; com a otimização não
circular, 1 a 2 s.

**Limites conhecidos.** A seção é reta (dois pontos). A água é uma linha
freática: não há rede de fluxo. O sismo é pseudo-estático. A probabilidade e a
sensibilidade usam a superfície em análise, fixa. O contato vem de superfícies
do projeto ou de uma cota; desenhar um contato livre na seção ainda não existe.
Parâmetros de resistência são os informados: a biblioteca de materiais traz
valores típicos, que não substituem ensaio.

## Publicador (GIS › Publicar)

Pedido de 28/11/2026, print IMG_0296, com o grupo "Referenciamento" da faixa GIS
circulado: "essa aba aqui não precisa, podemos trocar para colocar um publisher,
onde possa mandar para o cliente em HTML as camadas que quero exportar, por
exemplo o MDT, o DCE cortado e a ortofoto, lembrando que a ortofoto por padrão
vai sempre drapeada na superfície. Aí você pode colocar algumas feições de
medidas de inclinação, sempre no estilo cards".

**O que faz.** GIS › Publicar › **Publicar HTML** abre uma janela compacta em
cinco cards (Publicação, Superfícies, Ortofoto, Linhas e pontos, Qualidade e
tamanho) e gera **um arquivo `.html` com tudo dentro**. Ao terminar, o aviso
"Publicação pronta" oferece **Abrir em nova guia** e **Gravar o HTML**. O arquivo abre em qualquer
navegador, **sem internet, sem login e sem o GeoMine**, em telefone, tablet ou
computador.

| Arquivo (`src/modules/publish/`) | Papel |
|---|---|
| `publisher.js` | janela, leitura das camadas do projeto, prévia e gravação (`GeoMinePublisher`) |
| `publisher-pack.js` | empacotamento e montagem da página, sem tela (`GeoMinePublisherPack`) |
| `viewer.html` | esqueleto e estilo da página entregue |
| `viewer-core.js` | contas do visualizador, sem tela (`GeoMinePubCore`) |
| `viewer-app.js` | cena 3D, cards e medidas do visualizador |

O `tools/build.py` incorpora no módulo, por `embed_files`, o visualizador e as
bibliotecas que ele usa (three.js r128, OrbitControls e
`visualization/screen-lines-3d.js`); o publicador só junta essas peças com os
dados. A gravação passa pelo `download()` comum das exportações: seletor de
arquivo no computador, pasta do projeto no Google Drive no iPad.

**Regras que não podem regredir**

- **A publicação abre em guia nova, nunca dentro da guia do GeoMine** (pedido de
  29/11/2026, repetido no mesmo dia: "ainda está abrindo no mesmo local do
  GeoMine"). Não há quadro de prévia por cima do app. O HTML gerado é guardado
  no banco local do aparelho (IndexedDB `geomine-publicacao`, as 2 últimas) e
  o botão é um **link de verdade** (`target=_blank`) para
  `publicacao.html?p=chave` — arquivo estático em `public/`, versionado, que lê
  o HTML e o escreve no lugar dele. Link tocado sempre abre guia nova, também
  no Chrome do iPad; abrir por programa dependia de bloqueador de pop-up e a
  guia saía com o endereço do GeoMine. Recarregar a guia funciona. A página não
  tem portão de login e não busca nada: só mostra o que este aparelho guardou.
  Sem o site (arquivo solto) ou sem banco local, vale o modo antigo
  (`abreNovaGuia`). Para testar o `dist/`, ponha `public/publicacao.html` ao
  lado dele.
- **Arquivo para celular e WhatsApp** (pedido de 29/11/2026: "quando eu envio
  o HTML no WhatsApp não abre no celular… deve ter menos de 10 MB"). O limite
  é do aplicativo que abre o arquivo no telefone. A opção "Para celular e
  WhatsApp: arquivo abaixo de 10 MB" (card 5, lembrada no aparelho) gera do
  ajuste mais rico ao mais leve (`PASSOS_CEL`: pontos da malha, lado da imagem,
  qualidade do JPEG) e fica com o primeiro que couber em 9,5 MB; o aviso final
  diz a célula e o lado usados. Se nem o mais leve couber, avisa para publicar
  menos superfícies ou camadas — o programa da página sozinho pesa cerca de 1 MB.
- **Gravar o HTML diz o que aconteceu** no próprio aviso (`#gpubEstado`): onde
  gravou, download iniciado, cancelado ou o motivo da falha.
- **Cores** (mesmo pedido): o terreno sai na escala hipsométrica do GeoMine
  (`C.HIPSO`, conferida em teste contra `HIPSO` de `20-raster-dem.js`), com a
  luz fazendo o relevo sombreado; a obra (cava, pilha, DCE) sai em cinza
  (`C.COR_OBRA`) — a cor marrom padrão da Visão 3D não vai para o arquivo.
- **O arquivo não busca nada fora dele.** Nenhum `src`/`href` externo, nenhuma
  fonte, nenhum mapa de fundo. (O "Publicar" antigo de INÍCIO, em
  `17-layout-printing.js`, depende de CDN e continua existindo; não foi mexido.)
- **A ortofoto vai sempre drapeada sobre o terreno** e vem ligada; no arquivo o
  cliente pode desligá-la para ver as cores por cota. O encaixe é uma
  transformação afim medida onde a imagem e o terreno se encontram (`P.afim`),
  então serve também quando a imagem está noutro sistema de coordenadas. A foto
  nunca é pintada sobre a obra.
- **Ortofoto com partes transparentes** (recortada por polígono no Baixar
  satélite, ou com borda sem dado): a imagem vai em JPEG, que não tem
  transparência, então o publicador manda junto uma máscara de onde não há foto
  (`P.semImagem`, até 512 células de lado, com folga de uma célula) e preenche o
  vazio com um cinza neutro. No visualizador, triângulo que toca a parte sem
  foto fica nas cores por cota (`C.semImagem`). Sem isso o vazio sairia preto,
  manchado sobre o terreno. Imagem toda opaca não ganha máscara.
- **As medidas são feitas sobre a malha publicada**, pela mesma face triangular
  que a tela desenha (`C.alturaEm`), e não mudam com o exagero vertical. O card
  mostra a célula da malha. São três: inclinação entre dois pontos (%, graus,
  1V:nH, desnível, distâncias, rumo), inclinação do terreno no ponto (método de
  Horn 3 × 3, com o rumo do caimento) e perfil entre dois pontos (gráfico,
  desnível, inclinação média e máxima por superfície). No teste, as faces de uma
  pilha projetada a 34° medem 34°.
- **Malha.** O padrão ("Normal") limita cada superfície a 1,2 milhão de pontos,
  o que um telefone aguenta; a janela diz a célula resultante e a nativa, e
  oferece "Nativa". A redução pula células inteiras (nunca reamostra) e a grade
  fica exatamente no passo: a borda que não cai no passo sai, em vez de a grade
  ser esticada. As cotas vão em 16 bits entre a menor e a maior (passo de
  milímetros).
- **MDT recortado de cava ou pilha** (`src.kind==='cava2-clipped'`): é uma grade
  só, com terreno e projeto. O publicador marca como **obra** o que mudou em
  relação ao MDT de origem (cor sólida, sem foto) e, se o MDT de origem for
  publicado junto, **esconde o terreno original onde o recorte o cobre por
  inteiro** (`P.ocultaSob`) — sem isso as duas malhas brigariam na tela e, numa
  cava, o terreno original taparia o fundo. O terreno escondido continua com
  cota: é com ela que o perfil mostra o chão original por baixo da pilha. O MDT
  de origem de um recorte visível já vem marcado na janela.
- **Linhas com cota própria ficam na cota**; sem cota, pousam no terreno. Cores,
  espessuras, tracejado e categorias (Crista, Pé, Rampa…) vêm do estilo da
  camada; feição oculta por categoria ou filtro não é publicada.
- **Os dois arquivos do módulo vivem dentro de um bloco de programa da página.**
  Um fechamento de bloco escrito por extenso — até num comentário — corta o
  módulo ao meio sem erro nenhum (aconteceu em 28/11/2026); o teste
  `publisher-pack.test.cjs` proíbe.
- **Os cards da janela são os do app** (`.gm-work-card` + `.gm-card-heading`):
  sem eles o `panel-cards.js` embrulha a janela inteira num card "Configuração".
- **Faixa GIS.** O grupo "Publicar" substitui "Referenciamento", cujos cinco
  comandos eram só "em breve". Eles continuam com destino no catálogo
  (`command-catalog.js`, laço sobre `refer`), para a auditoria não os devolver
  às abas de origem.

Testes: `publish/viewer-core.test.cjs` (contas) e
`publish/publisher-pack.test.cjs` (empacotamento e página).

## Baixar satélite (GIS › Serviços e bases)

Pedido de 28/11/2026: "também no GIS a opção de baixar a imagem de ortofoto que
esteja carregada para uma camada de imagem, na resolução máxima, com a opção de
ser somente dentro de um polígono de escolha". Perguntado de qual imagem se
tratava, a resposta foi "o satélite do mapa de fundo".

**O que faz.** GIS › Serviços e bases › **Baixar satélite** abre uma janela
compacta em quatro cards:

1. **Origem** — Satélite (Google), Satélite (Esri) ou Híbrido (Google); vem
   escolhido o fundo que está ligado no mapa.
2. **Área** — área visível no mapa, o polígono selecionado, uma camada de
   polígonos inteira ou a área de um MDT. Com polígono aparece "Só dentro do
   polígono (fora dele fica transparente)", já marcado; desmarcado, baixa o
   retângulo que envolve o polígono.
3. **Resolução** — um item por nível do provedor, com o tamanho do pixel no
   terreno e o tamanho da imagem. Vem escolhido o mais fino que cabe no
   aparelho; os que não cabem aparecem desligados.
4. **Camada de imagem** — nome e, se já existe uma imagem no mapa, o destino:
   guardar para a Visão 3D e o Publicador (padrão) ou mostrar no mapa no lugar
   da atual.

| Arquivo (`src/modules/data-sources/`) | Papel |
|---|---|
| `satellite-image-core.js` | contas dos quadros, sem tela nem rede (`GeoMineSatImageCore`) |
| `satellite-image.js` | janela, download, montagem e entrega da camada (`GeoMineSatImage`) |

O estilo da janela está no fim de `styles/modules/publisher.css` (ela usa os
mesmos cards do Publicador).

**Regras que não podem regredir**

- **Nada é reamostrado.** `C.plano` trabalha em pixels inteiros do provedor; cada
  quadro de 256 px é desenhado na sua posição e os limites da camada
  (`_llbounds`) são as bordas dos pixels do canto. O teste de navegador confere
  uma marca de 4 px em cada quadro.
- **A camada tem a forma de uma ortofoto reaberta do projeto**: pixels em Web
  Mercator (`_warpWM`), cantos em `_llbounds`, `b` = retângulo que a envolve no
  CRS de trabalho. É assim que o Mapa 2D, o Layout, a Visão 3D, a aba Cava e o
  Publicador já sabem lê-la; nenhum deles foi mexido para isto.
- **`src.file` termina em `.jpg`, `.webp` ou `.png`.** É o que diz a
  `missing-originals.js`/`original-sources.js` que não existe GeoTIFF original
  para religar; sem a extensão o app pediria o "arquivo original" da imagem.
- **Limite por aparelho** (`C.limiteDoAparelho`): 16,7 milhões de pixels em
  tablet e telefone (limite da tela de desenho do iPad), 64 milhões no
  computador. Além disso a tela de desenho é testada de verdade antes do
  download (`tela()`): se o aparelho a recusar, o comando desce um nível e
  avisa. Não aumente o limite do iPad sem testar no aparelho: acima dele a
  página pode ser encerrada por falta de memória, com perda do que não foi
  salvo.
- **Recorte por polígono.** A máscara é preenchida por número de voltas com os
  anéis orientados por `C.orienta`: dentro de cada feição o furo fica de fora, e
  feições sobrepostas se somam (com a regra par-ímpar no conjunto a
  sobreposição viraria buraco). Os quadros sem nenhum pedaço dentro do polígono
  não são baixados (`C.quadros(p,aneis)`). A imagem recortada precisa de
  transparência: WebP onde o navegador grava WebP, PNG no iPad — mais pesada; a
  inteira vai em JPEG.
- **Já existe imagem no mapa.** O app mostra uma imagem por vez (`S.img`); as
  demais ficam em `S.ortofotos`, escolhíveis na Visão 3D e no Publicador, e são
  gravadas com o projeto. O padrão é guardar a nova sem trocar a do mapa,
  porque a troca tira do mapa uma ortofoto que pode estar ligada ao GeoTIFF
  nativo. Trocar é escolha explícita no card 4, e a anterior fica guardada.
- **Falhas.** Cada quadro tem três tentativas. Faltando qualquer quadro, nada é
  criado (imagem com buraco não entra no projeto) e a janela fica aberta para
  tentar de novo — o navegador guarda os quadros que já vieram. Sem resposta
  nenhuma do provedor, o comando desiste depois de 12 quadros. "Parar" durante o
  download não altera nada.
- **Endereços dos quadros** vêm do próprio mapa de fundo (`baseLayers[...]._url`,
  `subdomains`, `maxNativeZoom`, em `06-map-tools-snap.js`), com o servidor
  escolhido como o Leaflet escolhe, para aproveitar o que o navegador já baixou.
  Trocar o provedor do mapa troca o do comando.
- **Onde o provedor não tem imagem própria no nível pedido, ele entrega o nível
  anterior ampliado**; a janela diz isso. O comando não tenta adivinhar o nível
  real.
- **Termos de uso.** A imagem é do provedor (Google ou Esri). O comando existe
  para uso no projeto; antes de repassar a imagem a terceiros, confira os termos
  do provedor.

**Limite conhecido, fora deste comando.** Na Visão 3D do app, com a textura
"Ortofoto drapejada", uma imagem menor que o MDT estica os pixels da borda sobre
o resto do terreno, e a parte transparente de uma imagem recortada deixa o
terreno invisível. Já era assim com qualquer imagem menor que o MDT. No
Publicador isso não acontece (fora da foto o terreno fica nas cores por cota).
Para a Visão 3D, a opção "Área do MDT" do card 2 cobre a superfície inteira.

Testes: `data-sources/satellite-image-core.test.cjs` (contas) e
`publish/publisher-pack.test.cjs` (máscara de transparência). O provedor não é
alcançável do ambiente de desenvolvimento: o teste de navegador responde os
quadros localmente (`page.route`), então o download contra o Google e o Esri de
verdade só se confirma no aparelho.

## Janelas de propriedades

As três janelas usam o mesmo conjunto de classes, definido no fim de
`src/styles/app.css` (bloco `.gmp`):

| Classe | Papel |
|---|---|
| `.gmp` | marca a janela (`<div class="modal gmp">`) |
| `.gmp-info` | faixa sempre visível abaixo do cabeçalho, com o nome e o Renomear |
| `.gmp-i` + `.gmp-leitura` | botão **i** do cabeçalho e os dados de leitura que ele abre |
| `details.gmp-sec` | seção recolhível; `data-gmp-sec` é a chave com que o navegador lembra se ficou aberta |
| `.gmp-st` | resumo ao lado do título da seção (preenchido por `gmpStatus(id, texto, tipo)`) |
| `.gmp-row`, `.gmp-g2` | linha com rótulo e campo lado a lado; grade de dois campos |
| `.gmp-sw` | caixa de marcar desenhada como interruptor |
| `.gmp-f` | rodapé fixo com as ações da janela |

O comportamento está em `src/core/parts/09b-properties-help.js`: `gmpOpen(id)`
é chamado ao abrir cada janela, o botão **i** de uma seção usa o balão de ajuda
que já existia e `data-help-from` aceita vários ids, para reunir num balão os
textos de leitura da seção. Os ids dos controles não mudaram.

Na janela vetorial, as ações que dependem da seleção (continuar desenho,
restaurar estilo, sondagens) ficam visíveis em `#lpAcoes`; use
`lpInfoRender(L)` para atualizar o painel do **i** e essa faixa juntos. Na
janela do MDT, as abas Estilo e Dados estão no próprio HTML e
`src/modules/raster/raster-panel-tabs.js` só troca a aba visível.

## Volume, corte, seleção, limpeza, cotas e sistema (24/12/2026)

Seis correções da auditoria de 24/12/2026, pedidas uma a uma:

- **Relatório por bancada cobre o corpo inteiro.** Os níveis saem de
  `relNiveis` (parte 23): começam na cota mais baixa do corpo e terminam na mais
  alta, nos dois modos. O que fica abaixo da praça mais baixa vira a linha
  "Fundo"; no modo manual as bancadas de H ficam alinhadas à cota informada, para
  cima e para baixo dela, e o campo vazio quer dizer o fundo do corpo. A soma das
  linhas é o volume do corpo.
- **Teor igual ao corte é minério.** Os teores são guardados em 32 bits (0,7 vira
  0,69999999) e o corte digitado tem 64: toda comparação usa `Math.fround` dos
  dois lados. Vale para recursos, fatia da cava, cava ótima e propriedades do
  sólido. Teste: `validation/teor-igual-ao-corte.test.cjs`.
- **A seleção segue a feição, não a posição.** `gmSelecaoAncora()` (parte 09)
  guarda qual feição está selecionada e reencontra o índice depois que o Ctrl+Z
  ou a Limpeza mudam a lista; se ela saiu, a seleção é desfeita. Quem mexer em
  `L.features` com `splice` deve usá-la.
- **Limpeza de duplicatas.** Feição repetida é a que coincide em posição, cota,
  atributos e estilo (numeradores como FID não contam); a que só coincide na
  posição é listada e fica. Superfície repetida tem a mesma grade **e** as mesmas
  cotas; camada repetida, o mesmo sistema e as mesmas feições. Camada congelada
  não é mexida, e camadas de Cava/DCE não entram na comparação entre camadas. A
  tolerância é sempre em metros, também em camada em graus. Tudo é **uma** ação
  do desfazer, que devolve feições, vértices, cotas e a ordem da árvore.
- **Linha 3D guarda a cota de cada vértice** nas edições do Editor e do CAD:
  vértice inserido ou ponta aparada recebe a cota interpolada, ponta estendida
  segue a rampa do último trecho (no Editor, a cota da ponta), inverter leva as
  cotas junto e "Δz" **soma** o valor às cotas existentes. Edição que muda a
  quantidade de vértices passa por `edCotasDoTracado` (parte 27).
- **Camada em WGS84/UTM reabre no próprio sistema.** Os 120 fusos EPSG:326xx/327xx
  ficam em `CRS_DEFS`; `crsConhecido` lhes dá nome só quando são usados, para não
  encher as listas. Sistema que o GeoMine não conhece é avisado na janela de
  comandos. O `.prj` do shapefile e o projeto do QGIS saem com o fuso certo.

Testes das cinco partes de tela:
`validation/bancadas-selecao-limpeza-cotas.browser.test.cjs`.

Mais duas, achadas durante essas correções e pedidas em seguida (testes em
`validation/prj-sad69-e-ordem-da-arvore.browser.test.cjs`):

- **Shapefile em SAD69 e Córrego Alegre sai com o próprio sistema.** `prjText`
  (parte 02) usa, para eles, o mesmo texto da exportação em lote
  (`GeoMineBatchExport.prjText`); antes o `.prj` dizia latitude/longitude WGS84.
  Vale também para o projeto do QGIS.
- **Quem volta com o Ctrl+Z volta ao seu lugar na árvore.** A exclusão guarda a
  ordem de `S.stack` (`arvore`) e `gmArvoreVolta` põe cada item logo depois de
  quem estava antes dele: superfície, camada e desenho da Cava com os grupos. Se a
  árvore foi rearrumada nesse meio-tempo, a arrumação nova é mantida. Um comando
  que exclua por conta própria (`undoPush({t:'layer'…})`) deve gravar `arvore`.

Fusos UTM ao norte do Equador (Roraima, Amapá e norte do Pará; testes em
`validation/fusos-do-norte.browser.test.cjs`):

- **Leitura do `.prj`.** `guessCRSfromPRJ` (parte 01) lia todo fuso como do sul.
  `prjFusoNorte` decide pelo "false northing" (0 no norte, 10.000.000 no sul) e
  pela letra do fuso; sem nenhum dos dois, vale o sul. Reconhece SIRGAS 2000,
  SAD69 e WGS84 nos nomes do OGC e nos do QGIS/ArcGIS.
- **Gravação.** `prjText` escrevia SIRGAS 18N a 22N como "12S" a "16S". Agora sai
  o fuso certo, também no projeto do QGIS. Os arquivos antigos continuam abrindo
  no GeoMine no lugar certo, porque 31960 + 12 a 16 são os códigos do norte; em
  outros programas eles precisam ser exportados de novo.
- **Sistemas novos:** SIRGAS 11N a 17N, 23N (EPSG 6210) e 24N (6211) e SAD69 18N
  a 22N (29168 a 29172). Só entram nas listas quando um arquivo os usa.

Shapefiles em WGS84 e SAD69 do QGIS e do ArcGIS (testes em
`validation/prj-qgis-arcgis.browser.test.cjs`):

- **Nomes do `.prj`.** Esses programas gravam `WGS_1984`, `SAD_1969` e
  `GCS_South_American_1969`; `guessCRSfromPRJ` só conhecia `WGS 84` e `SAD69`, e
  a camada entrava, sem aviso, com o sistema do projeto.
- **Policônica do Brasil (SAD69) e Web Mercator** são lidas pelo que são, nos
  dois formatos; antes viravam latitude/longitude. Uma projeção em metros que o
  GeoMine não conhece nunca é lida como latitude/longitude.
- **Policônica do Brasil em SIRGAS 2000 (EPSG:5880)**, das bases atuais do IBGE:
  não existia no GeoMine e era lida como SIRGAS geográfica, a milhares de
  quilômetros. Agora é lida, gravada (avulsa, em lote e no projeto do QGIS) e está
  na lista de sistemas, como a de SAD69 (EPSG:29101).
- **Conversão na entrada** (`addLayer`, parte 05): SAD69 geográfica sai do
  próprio datum, e não do WGS84 (dezenas de metros de diferença); Web Mercator
  entra no sistema do projeto, porque nela áreas e comprimentos são distorcidos.

## Uma única linha de código

Este repositório mantém somente a versão publicada. As cópias antigas foram
retiradas da árvore e continuam recuperáveis pelo histórico do git:

- **Base de 06/11/2026** (`GeoMine/src` do Drive, com a etapa de
  compartimentação que não chegou à versão publicada): commit `29d224a`, pasta
  `arquivo/base-2026-11-06/`.
- **Árvore não oficial com placas de 02/09/2026**: commit `29d224a`, pasta
  `reference/nao_oficial_com_placas_2026-09-02/`.
- **Projetos auxiliares de hospedagem** (`cloud/`, protótipo Next.js, e
  `firebase/`, portão por Cloud Functions): commit `12c7c22`.

Para consultar uma delas: `git show 29d224a:arquivo/base-2026-11-06/README.md`
ou `git checkout 29d224a -- arquivo/`.

Os HTML monolíticos de referência (acima de 2 MB) e os pacotes `.zip` de
entregas antigas ficaram só no Drive.
