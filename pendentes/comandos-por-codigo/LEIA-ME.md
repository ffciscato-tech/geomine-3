# Comandos por código — pronto, aguardando o ok do usuário para publicar

`comandos-por-codigo.patch` é um commit inteiro (formato `git format-patch`)
que acrescenta ao "Compartilhar com Claude" a ação `executar`: o Claude manda um
trecho de código que roda dentro do GeoMine aberto no aparelho e devolve o
resultado em JSON, em vez de simular cliques. Traz também o ensaio local
(`tools/ensaiar_comando.cjs`), a primeira receita (`tools/receitas/inventario.js`),
os subcomandos `executar` e `funcao` de `tools/operar_geomine.py`, os testes e a
documentação.

**Não está aplicado nesta árvore de propósito.** A raiz do repositório
corresponde byte a byte à página no ar, e este recurso ainda não foi publicado:
em 20/12/2026 foi perguntado ao usuário se podia ser publicado e a resposta não
tinha chegado. O arquivo fica aqui só para o trabalho não se perder; nada em
`pendentes/` entra na montagem (`tools/build.py` só lê `src/`).

Quando o usuário autorizar:

```
git am pendentes/comandos-por-codigo/comandos-por-codigo.patch
git rm -r pendentes/comandos-por-codigo
python3 -I -X utf8 tools/build.py && python3 -I -X utf8 tools/preparar_hosting.py
NODE_PATH=$(npm root -g) node --test src/modules/integration/
```

e então publicar como qualquer outra mudança (ver "Publicar" no `README.md`).
Se o patch não aplicar mais (o arquivo `claude-share.js` ou o `README.md`
mudaram), use `git am -3`.

Estado em que foi guardado: aplica limpo sobre o commit `46d53ac`; os 9 testes
do canal e do zoom da Cava passam com ele aplicado; a bateria completa, feita
sobre a versão de 20/12 às 13h12, deu as mesmas falhas da versão no ar mais os
2 testes novos passando.
