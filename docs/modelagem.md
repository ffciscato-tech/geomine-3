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
  mergulho negativo para baixo e giro.
- Eficiência da krigagem: `KE = (C̄BB − σ²K) / C̄BB`. Classes: 1 medido,
  2 indicado, 3 inferido, pelos limites de KE e de furos informados na tela.
- Bloco sem estimativa guarda "sem valor", nunca zero, e não entra na tonelagem.
- Limite de 2.000.000 de blocos por modelo.
- Na busca automática do variograma, alcance igual ao limite da busca aparece
  como "acima de X m (patamar não atingido)": não é um alcance medido.

O resultado é estimativa geométrica do modelo. A declaração de recursos exige
avaliação de pessoa qualificada.

## Onde fica

| Arquivo em `src/modules/modeling/` | Conteúdo |
|---|---|
| `modeling-compositing.js` | `GeoMineCompositing`: regularização e leitura de tabelas |
| `modeling-geostat.js` | `GeoMineModelGeostat(host)`: estatística, variografia, krigagem, validação e relatório |
| `modeling-blocks.js` | `GeoMineBlockModel`: grade, restrições, recursos, cores, faces, CSV e gravação |
| `modeling-views.js` | Desenho na planta, na Visão 3D e no Layout; trajetória dos furos na Visão 3D |
| `solid-attributes-core.js` | Interseção do sólido com os blocos: volume, massa, médias, classes e teor de corte |
| `solid-attributes.js` | Seção "Atributos do modelo de blocos" nas Propriedades do sólido da Cubagem |
| `modeling-workspace.js` | `GeoMineModeling`: painel, estado e ligação com o projeto |

Os dados ficam em `geology.modeling` no `.ccmgis` (`composites`, `blocks`,
`activeBlock`), com os valores dos blocos compactados. A camada da árvore
(`_geology.kind === 'block-model'`) guarda só o vínculo e o estilo. Um modelo que
não puder ser lido é mantido como veio do arquivo e volta a ser gravado.

## Testes

```
node --test validation/modeling-geostat.test.cjs validation/modeling-core.test.cjs
NODE_PATH=$(npm root -g) node validation/modeling/browser.cjs [desktop|ipad|retrato] [claro]
node --test validation/solid-attributes-core.test.cjs
NODE_PATH=$(npm root -g) node validation/solid-attributes.browser.cjs [desktop|ipad] [claro]
```

O primeiro compara variografia e krigagem com as referências em Python de
`validation/modeling/`. O segundo percorre a tela inteira em `dist/GeoMine.html`
com uma campanha sintética de 36 furos.
