# Aba MODELAGEM (modelo geológico e de blocos)

A aba ANÁLISES passou a se chamar **MODELAGEM**. Os comandos que já existiam
(IDW², Vizinho mais próximo, Krigagem ordinária, Estatísticas e Variograma)
continuam nela, com o mesmo funcionamento. Os quatro de Medição também
continuam, e seguem "em breve", como já eram. O identificador interno da
aba segue sendo `analises`, para não perder personalizações da faixa.

O que veio do aplicativo de sondagem (`MODELAGEM 3D`) abre no painel **Modelagem
geológica**, com estas etapas:

| Etapa | O que faz |
|---|---|
| Compósitos | Regulariza as análises dos furos do projeto num comprimento fixo; também lê camada de pontos ou CSV |
| Estatística, Histograma, Dispersão, Correlação | Análise exploratória, com log, filtros e declusterização |
| Variograma | Omnidirecional ou ao longo do furo (pepita), eixos, mapas e ajuste do modelo |
| Modelo implícito | Gera o sólido fechado de uma litologia (ou de várias juntas) a partir dos furos |
| Modelo de blocos | Cria a grade, aplica restrições (superfície, sólido fechado, sólido da Cubagem, polígono) e controla cores e cortes |
| Estimativa | Krigagem ordinária, ID² ou vizinho mais próximo, com classificação |
| Validação, Swath | Validação cruzada e comparação por fatias |
| Recursos | Tonelagem e teor por corte e por classe |
| Relatório | Word com as etapas concluídas e as figuras escolhidas |

## Regras de cálculo

- Compósito: média ponderada pelo comprimento, a partir da boca do furo. Trecho
  sem análise não vira zero, só reduz a cobertura; abaixo da cobertura mínima o
  compósito não é gerado. Texto não numérico (por exemplo `<0,01`) é ignorado e
  contado na mensagem.
- Ângulos na convenção GSLIB: azimute a partir do Norte em sentido horário,
  mergulho negativo para baixo e giro. As direções lidas nos gráficos e na busca
  automática (`az/mergulho`) usam mergulho positivo para baixo; `gsAng2` troca o
  sinal ao passar uma direção para o modelo.
- Eficiência da krigagem: `KE = (C̄BB − σ²K) / C̄BB`. Classes: 1 medido,
  2 indicado, 3 inferido, pelos limites de KE e de furos informados na tela.
- Bloco sem estimativa guarda "sem valor", nunca zero, e não entra na tonelagem.
- Limite de 2.000.000 de blocos **guardados** por modelo; a grade pode ter até
  100.000.000 de células (ver "O que o modelo de blocos guarda").
- Na busca automática do variograma, alcance igual ao limite da busca aparece
  como "acima de X m (patamar não atingido)": não é um alcance medido.

O resultado é estimativa geométrica do modelo. A declaração de recursos exige
avaliação de pessoa qualificada.

## O que o modelo de blocos guarda

Pedido de 26/12/2026 ("Pq o limite é 2M de blocos?" e "pode fazer os blocos e o
fundo branco"). Até então o modelo guardava um valor para cada célula da grade,
mesmo fora do corpo: num corpo inclinado, 9 em cada 10 valores eram vazios e o
limite chegava antes de o bloco ficar pequeno.

- Em **Modelo de blocos › Guardar**, escolhe-se "só os blocos dentro de …" (o
  corpo fechado, já sugerido quando existe) ou "todos os blocos da grade". A
  linha abaixo mostra a grade e quantos blocos ficam.
- `ids` é a lista crescente das células guardadas (`null` = a grade inteira).
  `vals` e `mask` são indexados pela **posição** nessa lista, nunca pela célula.
  Para ir da posição à célula, `cellAt(m,p)`; da célula à posição, `locator(m)`,
  que devolve −1 para bloco não guardado.
- Fica guardado o bloco ativo e também o que já tem algum valor: apertar uma
  restrição não apaga teor calculado. Bloco sem valor e fora da restrição sai.
- No arquivo, `cells` traz as células em trechos (início e comprimento). Projeto
  antigo com restrição fica compacto ao abrir, com os mesmos números. Versão
  antiga da página não lê o formato novo: mantém o modelo como veio e avisa.
- A Visão 3D desenha só a casca. Acima de 130.000 faces, o desenho é feito pela
  placa de vídeo; a caixa e o toque nos blocos são calculados à parte
  (`blockInstancePicking`), porque a geometria ali é a de um bloco só.
- **Identificar bloco** (ferramenta "i" na planta, no 3D e na Cava) recebe a
  posição do bloco e mostra o número da célula na grade inteira.
- O lugar dos valores é aberto quando a estimativa é gravada, não quando começa:
  mexer na cor ou na opacidade durante a conta, ou cancelar, não altera o modelo.
- Se o corpo da restrição saiu do projeto, aplicar outro sólido como "dentro"
  pergunta se ele entra no lugar do antigo. Sem confirmar, nada é trocado.

## Modelo implícito (MODELAGEM › Modelo geológico)

Pedido de 25/12/2026: "algum algoritmo tipo que o leapfrog usa para definir o corpo de minério em função dos furos
de sonda e de uma litologia". É a primeira etapa da modelagem implícita: um corpo por vez, sem falhas nem dobras (estas
esperam o mapeamento geológico). Conta em `modeling/implicit-body-core.js` (roda num Worker), tela em
`modeling/implicit-body.js`.

- **Conta.** Cada trecho do furo é "dentro" ou "fora" da litologia escolhida; trecho sem descrição não é nem um nem
  outro. Cada amostra recebe a distância até o contato, medida nos eixos do corpo, e essa distância é interpolada por
  funções de base radial. O corpo é onde ela é positiva, a no máximo um alcance de um trecho da litologia e abaixo do
  terreno. A casca é sempre fechada.
- **Direção.** Azimute é a direção da camada (o mergulho cai para a direita dela). Os dois são informados juntos ou
  ficam em branco para o GeoMine procurar nos furos. A direção só entra quando melhora de verdade o acerto em furos
  escondidos; se não, o alcance é igual para todos os lados. Direção digitada nunca é trocada: com o alcance em
  branco, ele é procurado naquela direção, com folga para uns 5° de erro na medida de campo. Com dois ou três furos não
  se procura direção, mas a digitada vale.
- **Alcance.** É a distância máxima do corpo além dos furos com a litologia, e **o volume depende dele**. Em camada
  fina, na espessura, até o dobro da espessura dela. O sugerido no plano não passa de 2 vezes a distância entre furos
  (1,6 vez em corpo grosso), senão uma chaminé furada na vertical sairia em lâminas compridas.
- **Furos escondidos.** Grupos de furos são tirados e o corpo é refeito para dizer se eles cairiam dentro ou fora. O
  que veio da sugestão é procurado de novo sem esses furos; sem isso a nota sai alta demais (com litologia sorteada, a
  prova comum dá perto de 60 % e a refeita perto de 50 %, que é o acaso). A nota pede acerto nos metros da litologia,
  nos outros e na precisão, e não sai quando há poucos metros de uma das partes. A prova roda com o corpo já na tela:
  dá para gravar, gerar outro ou cancelar sem esperar, e a nota entra no sólido quando ela termina.
- **Furos repetidos.** A mesma campanha em duas camadas conta uma vez, com a descrição da camada mais nova; onde ela não
  descreve, vale a da mais antiga. O resumo diz quantos metros vieram dela. A trajetória também é a da mais nova (survey
  corrigido vale); se o furo antigo for mais fundo, o resto dele é emendado no fim do novo.
- **Terreno incompleto.** Onde o MDT não cobre, vale a cota mais próxima (borda do MDT ou boca de furo), e o
  resumo diz quanto do corpo está nessa condição, de quantas bocas veio o chão e em que cotas. Boca de galeria só deixa de
  contar com indício direto (furo que sobe íngreme, vizinha dele na mesma cota, ou furo passando logo acima dela). Nunca
  adivinhar pela inclinação: encosta e talude de cava passam de 40°. Galeria só com furos para baixo, fora do MDT, corta o
  corpo: nesse caso escolher "(não limitar)" ou completar o MDT. Terreno apagado do projeto gera aviso.
- **Célula.** A automática cresce sozinha quando a malha passaria do limite de triângulos; a digitada é respeitada.
- **Projeto em graus** é recusado antes de calcular: distâncias e volumes precisam de sistema em metros.
- **Gravação.** O sólido entra como malha fechada, igual a um importado: planta, 3D, seções, modelo de blocos, fatia
  da Cava e cava ótima. Os parâmetros ficam em `geology.modeling.body` e a procedência em `source` da malha.
- **Por código.** `GeoMineModeling.corpo.calcular({litologias:['…'], azimute, mergulho, giro, alcance:[a,b,c],
  terreno})`, `.resultado()` e `.gravar()`. Um pedido recusado não altera os parâmetros guardados.

## Relatório (PDF, Word e Google Docs)

- `gsReportBuild()` monta o conteúdo uma vez; `gsReportPDF`, `gsDocxBuild` (Word e
  Google Docs) e `gsReportPreview` só o desenham.
- Tabela do Word: larguras fixas calculadas por `gsDocxTable` pelo conteúdo de
  cada coluna. Número nunca é partido em duas linhas; se a tabela não cabe, a
  letra diminui. Sem largura fixa, Word e LibreOffice dividem por igual e quebram
  tonelagens de nove algarismos.
- Fonte do PDF: embutida em `src/index.template.html` (`gsPdfFonts`). O gerador
  de PDF **omite sem aviso** o caractere que a fonte não tem. A fonte é a Signika
  com as letras gregas da Noto Sans (ambas OFL 1.1), refeita por
  `tools/fonte_do_pdf.py`. Faltam emojis e marcas como ✓ e ▲.
- Cobertura mínima do compósito é gravada em porcentagem (50 = 50 %).
- Testes: `src/modules/modeling/modeling-report.test.cjs`.

## Cava ótima (MINERAÇÃO › Cava ótima)

Usa os modelos desta aba e o CSV importado em MINERAÇÃO › Blocos.

- **Valor do bloco** (critério de valor), com fator de receita `f`:
  `minério · (f · preço · recuperação · teor − processo) − lavra · toneladas`.
  Bloco abaixo do corte paga só a lavra. Sem corte digitado, o corte é o teor em
  que a receita paga o processo. O valor da tabela é sempre com `f = 1`, na moeda
  dos preços digitados.
- **Maior recuperação**: maior metal contido com estéril/minério até o limite. É
  resolvida por uma série de cavas ótimas (relaxação de Lagrange). O resultado
  nunca passa do limite; quando a série dá um salto, a tela informa o teto do
  metal que outra cava poderia alcançar. Em modelos pequenos conferidos por força
  bruta, 49 de 60 deram a melhor cava possível.
- **Talude**: para tirar um bloco é preciso tirar todos os que têm o centro dentro
  do cone do ângulo digitado, em todas as direções. O padrão de arcos reproduz o
  cone inteiro, sem aproximação, com blocos de qualquer proporção.
- **Terreno**: a fração do bloco abaixo do MDT vem da média ponderada das cotas nos
  cantos (e no meio, quando a área permite). A cava pode abrir além do modelo; ali
  a rocha é estéril com a densidade do estéril.
- **Sub-blocos**: o CSV é levado à grade do bloco-pai. Em cada um, os sub-blocos
  acima do corte são minério, com a sua densidade; o resto é estéril. Importação
  com amostra dos blocos é recusada, porque faltaria tonelagem.
- **Casca**: superfície lisa que envolve o fundo dos blocos, com o mesmo volume e
  nenhuma face acima do ângulo. Em cava de poucos blocos o volume pode diferir; a
  tela mostra a diferença.
- **Solução**: pseudoflow (Hochbaum) com arcos implícitos, num Worker. As cavas
  aninhadas são resolvidas umas dentro das outras.

Tempo no navegador, 8 cavas a 33°, blocos de 10 × 10 × 5 m, num computador de
4 núcleos em nuvem (o tablet é mais lento; não foi medido):

| Modelo | Blocos | Corpo concentrado | Teor espalhado no modelo todo |
|---|---|---|---|
| 50 × 50 × 20 | 50 mil | 1 s | 1 s |
| 80 × 80 × 30 | 192 mil | 1 s | 2 s |
| 120 × 120 × 40 | 576 mil | 2 s | 8 s |
| 200 × 200 × 50 | 2 milhões | 4 s | 33 s |

É uma cava econômica de projeto conceitual: um só ângulo de talude geral, sem
rampa, sem largura mínima de fundo, sem custo por profundidade e sem valor no
tempo. O desenho operacional é feito depois, na Cava Paramétrica.

## Onde fica

| Arquivo em `src/modules/modeling/` | Conteúdo |
|---|---|
| `modeling-compositing.js` | `GeoMineCompositing`: regularização e leitura de tabelas |
| `modeling-geostat.js` | `GeoMineModelGeostat(host)`: estatística, variografia, krigagem, validação e relatório |
| `implicit-body-core.js` | `GeoMineImplicitBodyCore`: modelo implícito, direção sugerida e prova em furos escondidos; o próprio texto é a fonte do Worker |
| `implicit-body.js` | `GeoMineImplicitBody(host)`: painel do modelo implícito, prévia e gravação do sólido |
| `modeling-blocks.js` | `GeoMineBlockModel`: grade, restrições, recursos, cores, faces, CSV e gravação |
| `modeling-views.js` | Desenho na planta, na Visão 3D e no Layout; trajetória dos furos na Visão 3D |
| `solid-attributes-core.js` | Interseção do sólido com os blocos: volume, massa, médias, classes e teor de corte |
| `solid-attributes.js` | Seção "Atributos do modelo de blocos" nas Propriedades do sólido da Cubagem |
| `modeling-workspace.js` | `GeoMineModeling`: painel, estado e ligação com o projeto |
| `../mining/optimal-pit-core.js` | `GeoMineOptimalPitCore`: valor, precedência, pseudoflow, cavas aninhadas e casca; o próprio texto é a fonte do Worker |
| `../mining/optimal-pit.js` | `GeoMineOptimalPit`: painel, leitura do modelo e do MDT, prévia, projeto, Cava Paramétrica e chamada por código |

Os dados ficam em `geology.modeling` no `.ccmgis` (`composites`, `blocks`,
`activeBlock`), com os valores dos blocos compactados. A camada da árvore
(`_geology.kind === 'block-model'`) guarda só o vínculo e o estilo. Um modelo que
não puder ser lido é mantido como veio do arquivo e volta a ser gravado.

## Testes

```
node --test validation/modeling-geostat.test.cjs validation/modeling-core.test.cjs
NODE_PATH=$(npm root -g) node validation/modeling/browser.cjs [desktop|ipad|retrato] [claro]
node --test validation/compact-blocks.test.cjs
NODE_PATH=$(npm root -g) node validation/blocks-3d.browser.cjs [ipad] [claro]
NODE_PATH=$(npm root -g) node validation/modeling/blocks-review.browser.cjs [claro]
NODE_PATH=$(npm root -g) node validation/modeling/block-info.browser.cjs [ipad] [claro]
node validation/implicit-body-core.test.cjs
NODE_PATH=$(npm root -g) node validation/implicit-body.browser.cjs [desktop|ipad|retrato] [claro] [--fotos PASTA]
NODE_PATH=$(npm root -g) node validation/implicit-body-review.browser.cjs [ipad] [claro]
node --test validation/solid-attributes-core.test.cjs
NODE_PATH=$(npm root -g) node validation/solid-attributes.browser.cjs [desktop|ipad] [claro]
node --test validation/optimal-pit-core.test.cjs
NODE_PATH=$(npm root -g) node validation/optimal-pit.browser.cjs [desktop|ipad] [claro] [--fotos PASTA]
```

O primeiro compara variografia e krigagem com as referências em Python de
`validation/modeling/`. O segundo percorre a tela inteira em `dist/GeoMine.html`
com uma campanha sintética de 36 furos.

Os da cava ótima comparam o ótimo com um fluxo máximo independente (Dinic, com
todos os pares de blocos do cone), medem o talude em todas as direções, conferem a
casca fechada e percorrem a tela: campos vazios, tabela, planta, 3D, projeto, Cava
Paramétrica, cancelar, CSV com sub-blocos e função nativa. Os preços deles são só
de teste.

Os do modelo implícito usam corpos inventados de forma conhecida (camada fina, elipsoide, esfera, tubos) e
comparam volume, direção, número de pedaços e casca fechada; o de revisão refaz na tela cada defeito achado em
26/12/2026.
