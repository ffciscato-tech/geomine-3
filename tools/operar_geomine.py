#!/usr/bin/env python3
"""Opera, pelo banco do GeoMine, a sessão que a pessoa compartilhou com o Claude.

Na aba INÍCIO do GeoMine, o ícone "Compartilhar com Claude" (ao lado do
"Compartilhar com ChatGPT") cria uma sessão de controle ao vivo do aparelho da
pessoa. Este script é o outro lado: grava um pedido no Firestore do projeto
geomine-3 (coleção claudeSessions/{sessão}/pedidos), o GeoMine aberto executa o
pedido na própria tela e grava a resposta (…/respostas), que é lida aqui.

Só a conta de serviço grava pedidos (as regras do Firestore recusam qualquer
navegador), e só o dono da sessão os lê. Não há e-mail nem segredo na sessão.

    python3 -I -X utf8 tools/operar_geomine.py --credencial CHAVE.json sessoes
    python3 -I -X utf8 tools/operar_geomine.py --credencial CHAVE.json interface --filtro salvar
    python3 -I -X utf8 tools/operar_geomine.py --credencial CHAVE.json comandos --filtro hidrologia
    python3 -I -X utf8 tools/operar_geomine.py --credencial CHAVE.json comando inicio:zoom-total
    python3 -I -X utf8 tools/operar_geomine.py --credencial CHAVE.json capturar --saida /tmp/tela.jpg
    python3 -I -X utf8 tools/operar_geomine.py --credencial CHAVE.json capturar --regiao 0 760 1194 74 --saida /tmp/barra.jpg
    python3 -I -X utf8 tools/operar_geomine.py --credencial CHAVE.json acionar u12
    python3 -I -X utf8 tools/operar_geomine.py --credencial CHAVE.json preencher u7 "0,25"
    python3 -I -X utf8 tools/operar_geomine.py --credencial CHAVE.json lote '[{"acao":"comando","alvo":"inicio:zoom-total"},{"acao":"capturar"}]'
    python3 -I -X utf8 tools/operar_geomine.py --credencial CHAVE.json executar tools/receitas/inventario.js
    python3 -I -X utf8 tools/operar_geomine.py --credencial CHAVE.json funcao camadas.definir_visibilidade '{"camada":"L:205","visivel":false}'

Ações (as mesmas do conector do ChatGPT, mais as marcadas com *):
  interface  controles visíveis: alvo (u1, u2…), rótulo, tipo, centro, valor, opções
  comandos   catálogo de comandos da faixa (id, nome, aba, grupo)
  comando    aciona um comando da faixa pelo id (ex.: hidrologia:determinar-cn-c)
  acionar    clica no controle (alvo devolvido por interface)
  preencher  escreve em campo, escolhe opção de lista ou marca caixa (true/false)
  tecla      atalho de teclado (ex.: Escape, Enter, ctrl+z), no alvo ou no foco
  gesto      toque, duplo, direito ou arrastar em coordenadas da janela
  mapa       o mesmo, em coordenadas do projeto (E N no CRS de trabalho)
  rolar      rola o painel sob o ponto (delta em pixels)
  capturar*  imagem JPEG da janela do GeoMine (lado maior de até 1568 px) ou, com --regiao X Y LARGURA ALTURA,
             de um recorte ampliado até 3×. O resultado traz "regiao" e "escala": um ponto (px, py) da imagem
             está em x = regiao.x + px/escala, y = regiao.y + py/escala na janela — as coordenadas de gesto.
             Painéis de compartilhamento, portão de login e campos de senha não aparecem na imagem; riscos
             finos entre os ladrilhos do mapa são da captura, não do mapa.
  atualizar  relê o resumo do projeto (camadas, CRS, grades)
  resumo*    só o resumo do projeto
  registro*  últimas linhas da caixa de comandos (mensagens e avisos)
  ler*       texto de um elemento (por id nativo, alvo ou ponto) ou do que está em destaque
  esperar*   aguarda (ms) ou até o GeoMine terminar o que está carregando
  estado*    projeto, vista, aba, janela e se há algo carregando
  encerrar*  encerra a sessão no aparelho
  executar*  COMANDO POR CÓDIGO: roda no GeoMine da pessoa o corpo de uma função assíncrona (arquivo .js) e
             devolve o que ela retornar, em um pedido só — sem toque a toque nem fotos. O script recebe
             "gm" (gm.dados, gm.pausa(ms), gm.livre(ms), gm.conferir(), gm.log(...), gm.estado(), gm.resumo())
             e "dados" (--dados), e enxerga o que a página enxerga (S, as funções do GeoMine, o DOM). A resposta
             traz "resultado" e, quando houver, "dialogos" (janelas alert/confirm/prompt, respondidas com
             --dialogos; sem resposta, confirm dá false e prompt dá null), "registro" (linhas novas da caixa
             de comandos, onde caem os avisos), "notas" (gm.log) e "erros" da página. Só roda depois que a
             pessoa permite no aparelho: no primeiro pedido o GeoMine pergunta, e a ferramenta espera o toque.
             Ensaie antes numa cópia local com tools/ensaiar_comando.cjs. Receitas prontas em tools/receitas/.
  funcao*    função nativa do conector (a lista vem em "comandos"): NOME e os parâmetros em JSON

O GeoMine precisa estar visível no aparelho (no iPad, em tela dividida com o
Claude): em segundo plano o navegador suspende a página e o pedido vence.
"""
from __future__ import annotations

import argparse
import base64
import datetime
import email.utils
import json
import secrets
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import publicar_firebase as base  # noqa: E402  (mesmo autenticador da publicação do site)

PROJETO = "geomine-3"
PERFIL = "geomine-claude/1"
VIVA_S = 100                # sessão sem sinal há mais tempo que isto é tratada como parada
LIMITE_PEDIDO = 200_000     # bytes do JSON de um pedido
LEITURAS = ("interface", "comandos", "capturar", "resumo", "registro", "ler", "estado", "esperar")
LIMITE_CODIGO_S = 600       # o GeoMine não deixa um comando por código passar disto


class Banco:
    def __init__(self, token: str, emulador: str | None):
        self.token = token
        raiz = emulador.rstrip("/") if emulador else "https://firestore.googleapis.com"
        projeto = "demo-geomine" if emulador else PROJETO
        self.nome = f"projects/{projeto}/databases/(default)/documents"
        self.docs = f"{raiz}/v1/{self.nome}"
        self.relogio = 0.0      # hora do servidor − hora desta máquina, em segundos (cabeçalho Date)

    def agora(self) -> float:
        """Hora do servidor: é com ela que as sessões marcam o último sinal."""
        return time.time() + self.relogio

    def chamar(self, metodo: str, caminho: str, corpo=None, falta_ok: bool = False):
        dados = json.dumps(corpo).encode() if corpo is not None else None
        cabecalhos = {"Authorization": f"Bearer {self.token}"}
        if dados is not None:
            cabecalhos["Content-Type"] = "application/json"
        pedido = urllib.request.Request(self.docs + caminho, data=dados, method=metodo, headers=cabecalhos)
        ultimo = None
        for tentativa in range(3):
            try:
                with urllib.request.urlopen(pedido, timeout=60) as resposta:
                    texto = resposta.read()
                    data = resposta.headers.get("Date")
                if data:
                    try:
                        self.relogio = email.utils.parsedate_to_datetime(data).timestamp() - time.time()
                    except (TypeError, ValueError):
                        pass
                return json.loads(texto) if texto.strip() else {}
            except urllib.error.HTTPError as erro:
                if falta_ok and erro.code == 404:
                    return None
                if erro.code in (429, 500, 502, 503, 504) and tentativa < 2:
                    time.sleep(0.6 * (tentativa + 1))
                    continue
                raise SystemExit(f"Falha em {metodo} {caminho.split('?')[0]}: HTTP {erro.code}\n"
                                 f"{erro.read().decode('utf-8', 'replace')[:600]}")
            except (urllib.error.URLError, TimeoutError, ConnectionError) as erro:
                ultimo = erro
                time.sleep(0.6 * (tentativa + 1))
        raise SystemExit(f"Sem resposta do banco do GeoMine em {metodo} {caminho.split('?')[0]}: {ultimo}")

    def listar(self, caminho: str, extra: str = "") -> list[dict]:
        saida, pagina = [], ""
        while True:
            consulta = "?pageSize=200" + extra + (f"&pageToken={urllib.parse.quote(pagina)}" if pagina else "")
            r = self.chamar("GET", caminho + consulta) or {}
            saida += r.get("documents", [])
            pagina = r.get("nextPageToken", "")
            if not pagina:
                return saida


def valor(campo: dict | None):
    """Valor Python de um campo do Firestore (REST)."""
    if not campo:
        return None
    if "stringValue" in campo:
        return campo["stringValue"]
    if "integerValue" in campo:
        return int(campo["integerValue"])
    if "doubleValue" in campo:
        return float(campo["doubleValue"])
    if "booleanValue" in campo:
        return bool(campo["booleanValue"])
    if "timestampValue" in campo:
        texto = campo["timestampValue"].replace("Z", "+00:00")
        if "." in texto:                       # o Firestore manda até nanossegundos
            inteiro, resto = texto.split(".", 1)
            fracao, fuso = resto[:-6], resto[-6:]
            texto = f"{inteiro}.{(fracao + '000000')[:6]}{fuso}"
        return datetime.datetime.fromisoformat(texto).timestamp()
    return None


def sessoes(banco: Banco) -> list[dict]:
    saida, documentos = [], banco.listar("/claudeSessions")
    agora = banco.agora()
    for d in documentos:
        f = d.get("fields", {})
        if valor(f.get("perfil")) != PERFIL:
            continue
        vista = valor(f.get("vistaEm")) or 0
        saida.append({
            "id": d["name"].rsplit("/", 1)[-1], "codigo": valor(f.get("codigo")) or "", "nome": valor(f.get("nome")) or "",
            "projeto": valor(f.get("projeto")) or "", "aparelho": valor(f.get("aparelho")) or "",
            "criada": valor(f.get("criadaEm")) or 0, "vista": vista, "idade": max(0.0, agora - vista),
            "operando": bool(valor(f.get("operando"))),
        })
    saida.sort(key=lambda s: -s["vista"])
    return saida


def tempo(segundos: float) -> str:
    if segundos < 90:
        return f"{segundos:.0f} s"
    if segundos < 5400:
        return f"{segundos / 60:.0f} min"
    return f"{segundos / 3600:.1f} h"


def escolher(banco: Banco, codigo: str | None) -> dict:
    todas = sessoes(banco)
    vivas = [s for s in todas if s["idade"] <= VIVA_S]
    if codigo:
        alvo = [s for s in todas if s["codigo"].upper() == codigo.strip().upper()]
        if not alvo:
            raise SystemExit(f"Não há sessão com o código {codigo.strip().upper()}. Confira com 'sessoes'.")
        return alvo[0]
    if len(vivas) == 1:
        return vivas[0]
    if not vivas:
        paradas = f" Há {len(todas)} sessão(ões) sem sinal recente (veja 'sessoes')." if todas else ""
        raise SystemExit("Nenhuma sessão ativa. No GeoMine, a pessoa precisa tocar em INÍCIO › Compartilhar com Claude "
                         "e deixar o GeoMine visível." + paradas)
    raise SystemExit("Há mais de uma sessão ativa; escolha com --sessao CODIGO:\n" + tabela(vivas))


def tabela(lista: list[dict]) -> str:
    linhas = []
    for s in lista:
        estado = "ativa" if s["idade"] <= VIVA_S else "sem sinal"
        linhas.append(f"  {s['codigo'] or '------'}  {estado:9}  visto há {tempo(s['idade']):>7}  "
                      f"{s['aparelho'] or 'aparelho ?':22}  {s['nome'] or '(sem nome)'}")
    return "\n".join(linhas)


def pedir(banco: Banco, sessao: dict, entrada, espera: float) -> dict:
    """Grava o pedido, espera a resposta e limpa os dois documentos."""
    texto = json.dumps(entrada, ensure_ascii=False, separators=(",", ":"))
    if len(texto.encode("utf-8")) > LIMITE_PEDIDO:
        raise SystemExit("Pedido grande demais.")
    agora = int(time.time() * 1000)
    pid = f"p{agora:013d}{secrets.token_hex(3)}"
    raiz = f"/claudeSessions/{sessao['id']}"
    # criadoEm é carimbado pelo servidor: o GeoMine mede a idade do pedido sem depender do relógio de ninguém.
    banco.chamar("POST", ":commit", {"writes": [{
        "update": {"name": f"{banco.nome}{raiz}/pedidos/{pid}", "fields": {
            "n": {"integerValue": str(agora)},
            "validadeMs": {"integerValue": str(int(espera * 1000))},
            "entrada": {"stringValue": texto},
        }},
        "currentDocument": {"exists": False},
        "updateTransforms": [{"fieldPath": "criadoEm", "setToServerValue": "REQUEST_TIME"}],
    }]})
    limite, pausa, achado = time.time() + espera, 0.25, None
    while time.time() < limite:
        achado = banco.chamar("GET", f"{raiz}/respostas/{pid}", falta_ok=True)
        if achado:
            break
        time.sleep(pausa)
        pausa = min(1.0, pausa * 1.25)
    if not achado:
        # O pedido sai da fila para não ser executado depois, fora de hora.
        banco.chamar("DELETE", f"{raiz}/pedidos/{pid}")
        achado = banco.chamar("GET", f"{raiz}/respostas/{pid}", falta_ok=True)   # a resposta pode ter chegado no meio
        if not achado:
            atual = next((s for s in sessoes(banco) if s["id"] == sessao["id"]), None)
            if not atual:
                raise SystemExit("A sessão foi encerrada no aparelho. Peça para compartilhar de novo.")
            raise SystemExit(f"O GeoMine não respondeu em {espera:.0f} s (último sinal há {tempo(atual['idade'])}). "
                             "Ele precisa estar visível no aparelho; em segundo plano ou com a tela bloqueada a página fica suspensa.")
    banco.chamar("DELETE", f"{raiz}/respostas/{pid}")
    campos = achado.get("fields", {})
    try:
        resultado = json.loads(valor(campos.get("resultado")) or "null")
    except json.JSONDecodeError:
        resultado = {"erro": "Resposta ilegível."}
    return {"ok": bool(valor(campos.get("ok"))), "ms": valor(campos.get("ms")), "resultado": resultado}


def guardar_imagem(resultado: dict, destino: str | None) -> str | None:
    """Tira a imagem (base64) do resultado e grava em arquivo; devolve o caminho."""
    if not isinstance(resultado, dict) or not isinstance(resultado.get("imagem"), str):
        return None
    dados = base64.b64decode(resultado.pop("imagem"))
    caminho = Path(destino) if destino else Path(tempfile.gettempdir()) / f"geomine-claude-{int(time.time())}.jpg"
    caminho.parent.mkdir(parents=True, exist_ok=True)
    caminho.write_bytes(dados)
    resultado["arquivo"] = str(caminho)
    resultado["bytes"] = len(dados)
    return str(caminho)


def curto(texto, n: int = 60) -> str:
    texto = " ".join(str(texto if texto is not None else "").split())
    return texto if len(texto) <= n else texto[: n - 1] + "…"


def mostrar_interface(r: dict) -> None:
    m = r.get("mapa2D") or {}
    print(f"projeto {r.get('projeto')} · vista {r.get('vista')} · aba {r.get('aba')} · CRS {r.get('crs')} · "
          f"janela {r.get('largura')}×{r.get('altura')} · zoom {r.get('zoom2D')}")
    if m:
        print(f"mapa 2D na janela: x {m.get('x'):.0f} y {m.get('y'):.0f} · {m.get('largura'):.0f}×{m.get('altura'):.0f} · "
              f"limites (EPSG:4326) O {m.get('oeste'):.6f} S {m.get('sul'):.6f} L {m.get('leste'):.6f} N {m.get('norte'):.6f}")
    fim = r.get("inicio", 0) + len(r.get("itens", []))
    print(f"controles {r.get('inicio', 0) + 1 if r.get('itens') else 0}–{fim} de {r.get('total')}"
          + (f" · continue com --inicio {r['proximoInicio']}" if r.get("proximoInicio") is not None else ""))
    for i in r.get("itens", []):
        linha = f"  {i.get('alvo'):>5}  {curto(i.get('tipo'), 10):10}  {curto(i.get('rotulo'), 52):52}  @{i.get('centro')}"
        if i.get("quadro") and i["quadro"] != "GeoMine":
            linha += f"  [{curto(i['quadro'], 18)}]"
        if i.get("idNativo"):
            linha += f"  #{i['idNativo']}"
        if "valor" in i:
            linha += f"  = {curto(i['valor'], 40)!r}"
        if not i.get("habilitado", True):
            linha += "  (desabilitado)"
        if i.get("destinoVista"):
            linha += f"  → vista {i['destinoVista']}"
        print(linha)
        if i.get("opcoes"):
            print("         opções: " + " | ".join(f"{o.get('valor')}={curto(o.get('rotulo'), 30)}" for o in i["opcoes"]))


def mostrar_comandos(r: dict) -> None:
    fim = r.get("inicio", 0) + len(r.get("itens", []))
    print(f"comandos {r.get('inicio', 0) + 1 if r.get('itens') else 0}–{fim} de {r.get('total')}"
          + (f" · continue com --inicio {r['proximoInicio']}" if r.get("proximoInicio") is not None else ""))
    for c in r.get("itens", []):
        print(f"  {c.get('id'):48}  {curto(c.get('nome'), 40):40}  {c.get('aba')} › {c.get('grupo')}")
    if r.get("funcoesNativas"):
        print("funções nativas (use 'funcao NOME PARAMETROS'): " + ", ".join(r["funcoesNativas"]))


def mostrar(entrada: dict, resposta: dict, cru: bool, saida: str | None) -> None:
    resultado = resposta["resultado"]
    passos = resultado.get("passos") if isinstance(resultado, dict) and isinstance(resultado.get("passos"), list) else None
    if passos is not None:
        for k, p in enumerate(passos):
            if isinstance(p, dict) and isinstance(p.get("resultado"), dict):
                destino = saida
                if destino and k and sum(1 for q in passos[:k] if isinstance(q.get("resultado"), dict) and "arquivo" in q["resultado"]):
                    destino = str(Path(saida).with_name(f"{Path(saida).stem}-{k + 1}{Path(saida).suffix}"))
                guardar_imagem(p["resultado"], destino)
    elif isinstance(resultado, dict):
        guardar_imagem(resultado, saida)
    if not resposta["ok"]:
        erro = resultado.get("erro") if isinstance(resultado, dict) else resultado
        print(f"RECUSADO pelo GeoMine: {erro}")
        if isinstance(entrada, dict) and entrada.get("acao") == "executar" and str(erro).startswith("Ação desconhecida"):
            print("O GeoMine aberto no aparelho é de antes dos comandos por código: peça para a pessoa recarregar a página "
                  "e compartilhar de novo.", file=sys.stderr)
        if passos:
            print(json.dumps(passos, ensure_ascii=False, indent=1))
        elif isinstance(resultado, dict) and len(resultado) > 1:
            # um comando por código que falhou conta o que juntou até ali (janelas, registro, pilha)
            print(json.dumps({k: v for k, v in resultado.items() if k != "erro"}, ensure_ascii=False, indent=1))
        raise SystemExit(2)
    acao = entrada.get("acao") if isinstance(entrada, dict) else None
    if not cru and acao == "interface" and isinstance(resultado, dict):
        mostrar_interface(resultado)
    elif not cru and acao == "comandos" and isinstance(resultado, dict):
        mostrar_comandos(resultado)
    else:
        print(json.dumps(resultado, ensure_ascii=False, indent=1))


def numero(texto: str) -> float:
    return float(str(texto).replace(",", "."))


def montar(a: argparse.Namespace):
    """Entrada do pedido a partir da linha de comando."""
    c = a.comando
    if c == "lote":
        fonte = a.passos
        if fonte.startswith("@"):
            fonte = Path(fonte[1:]).read_text(encoding="utf-8")
        passos = json.loads(fonte)
        if isinstance(passos, dict) and "passos" in passos:
            return passos
        if not isinstance(passos, list) or not passos:
            raise SystemExit("O lote é uma lista JSON de ações.")
        return {"passos": passos, **({"continuar": True} if a.continuar else {})}
    if c == "pedir":
        return json.loads(a.json)
    e: dict = {"acao": c}
    if c in ("interface", "comandos"):
        e["filtro"] = a.filtro or ""
        if a.inicio:
            e["inicio"] = a.inicio
    elif c in ("comando", "acionar"):
        e["alvo"] = a.alvo
    elif c == "preencher":
        e["alvo"], e["valor"] = a.alvo, a.valor
    elif c == "tecla":
        e["valor"] = a.valor
        if a.alvo:
            e["alvo"] = a.alvo
    elif c in ("gesto", "mapa"):
        e["x"], e["y"] = numero(a.x), numero(a.y)
        if a.tipo != "toque":
            e["gesto"] = a.tipo
        if a.tipo == "arrastar":
            if a.ate is None:
                raise SystemExit("Arrastar precisa de --ate X Y.")
            e["ateX"], e["ateY"] = numero(a.ate[0]), numero(a.ate[1])
    elif c == "rolar":
        e["x"], e["y"], e["valor"] = numero(a.x), numero(a.y), str(a.delta)
    elif c == "capturar":
        if a.regiao:
            x, y, largura, altura = (numero(v) for v in a.regiao)
            e["regiao"] = {"x": x, "y": y, "largura": largura, "altura": altura}
    elif c == "registro":
        e["linhas"] = a.linhas
    elif c == "ler":
        if a.id:
            e["id"] = a.id
        if a.alvo:
            e["alvo"] = a.alvo
        if a.ponto:
            e["x"], e["y"] = numero(a.ponto[0]), numero(a.ponto[1])
        if a.max:
            e["max"] = a.max
    elif c == "esperar":
        e["ms"] = a.ms
        if a.livre:
            e["livre"] = True
    elif c == "executar":
        codigo = sys.stdin.read() if a.script == "-" else Path(a.script).read_text(encoding="utf-8")
        if not codigo.strip():
            raise SystemExit("O script está vazio.")
        e["codigo"] = codigo
        e["descricao"] = (a.descricao or descricao_do_script(codigo) or ("comando" if a.script == "-" else Path(a.script).stem)).strip()
        if not 1 <= a.limite <= LIMITE_CODIGO_S:
            raise SystemExit(f"--limite vai de 1 a {LIMITE_CODIGO_S} segundos.")
        e["limiteMs"] = int(a.limite * 1000)
        if a.dados is not None:
            e["dados"] = json_ou_arquivo(a.dados, "--dados")
        if a.dialogos is not None:
            e["dialogos"] = json_ou_arquivo(a.dialogos, "--dialogos")
            if not isinstance(e["dialogos"], list):
                raise SystemExit("--dialogos é uma lista JSON, na ordem em que as janelas aparecem.")
    elif c == "funcao":
        parametros = json_ou_arquivo(a.parametros, "os parâmetros") if a.parametros is not None else {}
        if not isinstance(parametros, dict):
            raise SystemExit("Os parâmetros da função são um objeto JSON.")
        return {"acao": "comando", "alvo": "funcao:" + a.nome, "parametros": parametros}
    return e


def json_ou_arquivo(texto: str, nome: str):
    try:
        return json.loads(Path(texto[1:]).read_text(encoding="utf-8") if texto.startswith("@") else texto)
    except (OSError, json.JSONDecodeError) as erro:
        raise SystemExit(f"Não consegui ler {nome} como JSON: {erro}")


def descricao_do_script(codigo: str) -> str:
    """Primeiro comentário do script: é o que a pessoa lê na caixa de comandos do GeoMine."""
    for linha in codigo.splitlines():
        linha = linha.strip()
        if not linha:
            continue
        if linha.startswith("//"):
            return linha.lstrip("/ ").strip()[:160]
        if linha.startswith("/*"):
            return linha.lstrip("/* ").split("*/")[0].strip()[:160]
        break
    return ""


def tempo_do_pedido(entrada, espera: float) -> float:
    """Quanto esperar pela resposta: o pedido pode trazer esperas e comandos por código demorados."""
    passos = entrada.get("passos") if isinstance(entrada, dict) and isinstance(entrada.get("passos"), list) else [entrada]
    soma = 0.0
    for q in passos:
        if not isinstance(q, dict):
            continue
        if q.get("acao") == "esperar":
            soma += float(q.get("ms", 0)) / 1000
        elif q.get("acao") == "executar":
            soma += min(LIMITE_CODIGO_S, float(q.get("limiteMs", 60000)) / 1000)
    return max(espera, soma + (30 if len(passos) > 1 else 15)) if soma else espera


def pedir_com_permissao(banco: Banco, sessao: dict, entrada, espera: float, aguarda: float) -> dict:
    """Pedido; se o GeoMine perguntar à pessoa pelos comandos por código, espera o toque e repete."""
    resposta = pedir(banco, sessao, entrada, espera)
    resultado = resposta["resultado"]
    if resposta["ok"] or not isinstance(resultado, dict) or resultado.get("permissao") != "pedida" or aguarda <= 0:
        return resposta
    print(f"O GeoMine perguntou à pessoa se permite comandos por código. Aguardando o toque em Permitir (até {aguarda:.0f} s)…",
          file=sys.stderr, flush=True)
    fim = time.time() + aguarda
    while time.time() < fim:
        time.sleep(3)
        try:
            estado = pedir(banco, sessao, {"acao": "estado"}, 20)
        except SystemExit:
            continue                      # GeoMine fora da frente por um instante: tenta de novo até o prazo
        if estado["ok"] and isinstance(estado["resultado"], dict) and estado["resultado"].get("comandosPorCodigo"):
            return pedir(banco, sessao, entrada, espera)
    return resposta


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--credencial")
    p.add_argument("--sessao", help="código da sessão (aparece no painel do GeoMine); dispensável quando só há uma ativa")
    p.add_argument("--espera", type=float, default=45, help="segundos de espera pela resposta (padrão 45)")
    p.add_argument("--cru", action="store_true", help="mostra o JSON da resposta, sem resumir")
    p.add_argument("--emulador", help="URL do emulador do Firestore, para testes (ex.: http://127.0.0.1:8085)")
    sub = p.add_subparsers(dest="comando", required=True)
    sub.add_parser("sessoes", help="lista as sessões compartilhadas")
    limpar = sub.add_parser("limpar", help="apaga sessões sem sinal e restos de pedidos")
    limpar.add_argument("--horas", type=float, default=6, help="sem sinal há mais de N horas (padrão 6)")
    for nome in ("interface", "comandos"):
        q = sub.add_parser(nome)
        q.add_argument("--filtro", default="")
        q.add_argument("--inicio", type=int, default=0)
    for nome in ("comando", "acionar"):
        sub.add_parser(nome).add_argument("alvo")
    q = sub.add_parser("preencher")
    q.add_argument("alvo")
    q.add_argument("valor")
    q = sub.add_parser("tecla")
    q.add_argument("valor")
    q.add_argument("--alvo")
    for nome in ("gesto", "mapa"):
        q = sub.add_parser(nome)
        q.add_argument("x")
        q.add_argument("y")
        q.add_argument("--tipo", choices=("toque", "duplo", "direito", "arrastar"), default="toque")
        q.add_argument("--ate", nargs=2, metavar=("X", "Y"))
    q = sub.add_parser("rolar")
    q.add_argument("x")
    q.add_argument("y")
    q.add_argument("delta", type=int)
    q = sub.add_parser("capturar")
    q.add_argument("--saida", help="arquivo .jpg de destino")
    q.add_argument("--regiao", nargs=4, metavar=("X", "Y", "LARGURA", "ALTURA"),
                   help="recorte da janela, em coordenadas da janela (ampliado até 3×)")
    for nome in ("atualizar", "resumo", "estado", "encerrar"):
        sub.add_parser(nome)
    sub.add_parser("registro").add_argument("--linhas", type=int, default=20)
    q = sub.add_parser("ler")
    q.add_argument("--id", help="id nativo do elemento (o #id mostrado por interface)")
    q.add_argument("--alvo", help="alvo devolvido por interface")
    q.add_argument("--ponto", nargs=2, metavar=("X", "Y"))
    q.add_argument("--max", type=int, default=0)
    q = sub.add_parser("esperar")
    q.add_argument("--ms", type=int, default=1000)
    q.add_argument("--livre", action="store_true", help="espera o GeoMine terminar o que está carregando (até --ms)")
    q = sub.add_parser("executar", help="comando por código: roda um script no GeoMine da pessoa, em um pedido só")
    q.add_argument("script", help="arquivo .js com o corpo de uma função assíncrona (recebe gm e dados); - lê da entrada padrão")
    q.add_argument("--descricao", help="o que o comando faz (a pessoa vê na caixa de comandos); padrão: o primeiro comentário do script")
    q.add_argument("--dados", help="JSON entregue ao script em 'dados', ou @arquivo.json")
    q.add_argument("--dialogos", help="lista JSON com as respostas às janelas do navegador, na ordem (confirm: true/false; prompt: texto)")
    q.add_argument("--limite", type=float, default=60, help="segundos que o script pode levar (padrão 60, máximo 600)")
    q.add_argument("--aguarda-permissao", type=float, default=120, dest="aguarda_permissao",
                   help="segundos de espera pelo toque em Permitir, quando o GeoMine pergunta (padrão 120; 0 não espera)")
    q = sub.add_parser("funcao", help="função nativa do conector (veja 'comandos')")
    q.add_argument("nome", help="ex.: camadas.listar_feicoes")
    q.add_argument("parametros", nargs="?", help="objeto JSON, ou @arquivo.json")
    q = sub.add_parser("lote", help="várias ações em um pedido só")
    q.add_argument("passos", help="lista JSON de ações, ou @arquivo.json")
    q.add_argument("--saida", help="arquivo .jpg da captura do lote")
    q.add_argument("--continuar", action="store_true", help="não para no primeiro passo recusado")
    q = sub.add_parser("pedir", help="pedido em JSON, como o GeoMine recebe")
    q.add_argument("json")
    q.add_argument("--saida")
    a = p.parse_args()

    token = "owner" if a.emulador else base.emitir_token(base.carregar_chave(a.credencial))
    banco = Banco(token, a.emulador)

    if a.comando == "sessoes":
        todas = sessoes(banco)
        print(tabela(todas) if todas else "Nenhuma sessão compartilhada com o Claude.")
        return
    if a.comando == "limpar":
        apagadas = 0
        for d in banco.listar("/claudeSessions", "&showMissing=true"):
            sid = d["name"].rsplit("/", 1)[-1]
            campos = d.get("fields")
            vista = valor((campos or {}).get("vistaEm")) or 0
            if campos and banco.agora() - vista < a.horas * 3600:
                continue
            for parte in ("pedidos", "respostas"):
                for filho in banco.listar(f"/claudeSessions/{sid}/{parte}", "&mask.fieldPaths=n"):
                    banco.chamar("DELETE", f"/claudeSessions/{sid}/{parte}/{filho['name'].rsplit('/', 1)[-1]}")
            if campos:
                banco.chamar("DELETE", f"/claudeSessions/{sid}")
            apagadas += 1
        print(f"{apagadas} sessão(ões) parada(s) apagada(s).")
        return

    entrada = montar(a)
    sessao = escolher(banco, a.sessao)
    espera = tempo_do_pedido(entrada, max(5.0, a.espera))
    resposta = pedir_com_permissao(banco, sessao, entrada, espera, getattr(a, "aguarda_permissao", 0))
    mostrar(entrada, resposta, a.cru, getattr(a, "saida", None))


if __name__ == "__main__":
    main()
