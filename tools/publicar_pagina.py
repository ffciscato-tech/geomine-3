#!/usr/bin/env python3
"""Publica só a página do GeoMine (/index.html), conservando os outros arquivos do site.

O site tem arquivos que não nascem deste repositório (ícones, dados de chuva da ANA…).
Uma versão nova montada só com a pasta public/ os apagaria. Aqui a versão nova é uma
CÓPIA da que está no ar, com a troca apenas do /index.html — o mesmo que faz o programa
dos pacotes de atualização feitos por fora (geomine-publicar.zip).

Uso:
    # página montada neste repositório (tools/build.py + tools/preparar_hosting.py)
    python3 -I -X utf8 tools/publicar_pagina.py --credencial CHAVE.json --mensagem "O que mudou" --live

    # pacote de atualização feito por fora, já extraído numa pasta (revisao.json + index.html)
    python3 -I -X utf8 tools/publicar_pagina.py --credencial CHAVE.json --pacote PASTA --live

Sem --live nada é publicado no site: a versão nova é criada, conferida e, com --previa,
posta num canal de prévia. A publicação só acontece se o site ainda estiver na versão de
partida (publishedSha256 de CURRENT_RELEASE.json, ou a base registrada no pacote); se
alguém publicou no meio do caminho, para e avisa. A chave e o token nunca são impressos.
"""
from __future__ import annotations

import argparse
import gzip
import hashlib
import importlib.util
import json
import time
import urllib.parse
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
_spec = importlib.util.spec_from_file_location("publicar_firebase", Path(__file__).with_name("publicar_firebase.py"))
pub = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pub)

UPLOAD_HOST = "upload-firebasehosting.googleapis.com"


def exige(ok: bool, mensagem: str) -> None:
    if not ok:
        raise SystemExit("PAROU: " + mensagem)


def sha(dados: bytes) -> str:
    return hashlib.sha256(dados).hexdigest()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--credencial", help="caminho da chave JSON da conta de serviço")
    parser.add_argument("--pacote", type=Path, help="pasta com revisao.json e index.html de um pacote feito por fora")
    parser.add_argument("--pagina", type=Path, help="página a publicar (padrão: public/index.html)")
    parser.add_argument("--base-sha256", help="sha256 que a página no ar precisa ter (padrão: publishedSha256 de CURRENT_RELEASE.json)")
    parser.add_argument("--mensagem", default="", help="mensagem registrada no release")
    parser.add_argument("--previa", action="store_true", help="publica antes num canal de prévia (previa-pagina, 24 h)")
    parser.add_argument("--live", action="store_true", help="publica no site no ar")
    parser.add_argument("--raiz", type=Path, default=RAIZ)
    args = parser.parse_args()

    raiz = args.raiz.resolve()
    projeto = json.loads((raiz / ".firebaserc").read_text(encoding="utf-8"))["projects"]["default"]
    site = f"projects/{projeto}/sites/{projeto}"
    vivo = site + "/channels/live"
    url_publica = f"https://{projeto}.web.app/"

    base_versao = None
    if args.pacote:
        revisao = json.loads((args.pacote / "revisao.json").read_text(encoding="utf-8"))
        html = (args.pacote / "index.html").read_bytes()
        exige(revisao.get("validationStatus") == "passed" and sha(html) == revisao["sha256"],
              "a página do pacote não corresponde ao registro que veio com ele.")
        base_sha, mensagem = revisao["base"]["sha256"], args.mensagem or revisao.get("releaseMessage", "")
        base_versao = revisao["base"]["version"].rsplit("/", 1)[1]
    else:
        html = (args.pagina or raiz / "public" / "index.html").read_bytes()
        base_sha = args.base_sha256 or json.loads((raiz / "CURRENT_RELEASE.json").read_text(encoding="utf-8"))["publishedSha256"]
        mensagem = args.mensagem
    novo_sha = sha(html)

    def pagina_publica() -> str:
        pedido = urllib.request.Request(url_publica, headers={"Cache-Control": "no-cache"})
        with urllib.request.urlopen(pedido, timeout=300) as resposta:
            return sha(resposta.read())

    hosting = pub.Hosting(pub.emitir_token(pub.carregar_chave(args.credencial)))

    def api(caminho: str, metodo: str = "GET", corpo=None, **consulta):
        return hosting.chamar(metodo, f"{pub.API}/{caminho}" + ("?" + urllib.parse.urlencode(consulta) if consulta else ""), corpo)

    def arquivos(versao: str) -> dict[str, str]:
        saida: dict[str, str] = {}
        pagina = ""
        while True:
            r = api(versao + "/files", pageSize=1000, status="ACTIVE", **({"pageToken": pagina} if pagina else {}))
            saida.update((f["path"], f["hash"]) for f in r.get("files", []))
            pagina = r.get("nextPageToken")
            if not pagina:
                return saida

    def versao_no_ar() -> str:
        return api(vivo)["release"]["version"]["name"]

    atual = pagina_publica()
    if atual == novo_sha:
        print("O site já está nesta página: nada a publicar.")
        return
    exige(atual == base_sha, "o site não está mais na versão de partida (alguém publicou depois). Sincronize antes de publicar.")
    viva = versao_no_ar()
    viva_id = viva.rsplit("/", 1)[-1]
    exige(base_versao is None or viva_id == base_versao, "a versão no ar não é a que o pacote usou como base.")
    config0, antes = api(viva).get("config"), arquivos(viva)
    exige("/index.html" in antes, "a versão no ar não tem /index.html.")
    print(f"Versão no ar: {viva_id} ({len(antes)} arquivos)", flush=True)

    operacao = api(site + "/versions:clone", "POST", {"sourceVersion": viva, "finalize": False})
    nome, limite = operacao["name"], time.monotonic() + 600
    while not operacao.get("done"):
        exige(time.monotonic() < limite, "o Firebase não concluiu a cópia da versão a tempo.")
        time.sleep(2)
        operacao = api(nome)
    exige("error" not in operacao, "erro do Firebase ao copiar a versão: " + str(operacao.get("error", {}).get("message")))
    nova = operacao["response"]["name"]
    nova_id = nova.rsplit("/", 1)[-1]
    exige(nova_id != viva_id and api(nova).get("config") == config0 and arquivos(nova) == antes,
          "a versão copiada não ficou igual à que está no ar.")

    comprimido = gzip.compress(html, compresslevel=9, mtime=0)
    h = sha(comprimido)
    r = api(nova + ":populateFiles", "POST", {"files": {"/index.html": h}})
    pedidos = r.get("uploadRequiredHashes", [])
    exige(all(x == h for x in pedidos), "o Firebase pediu arquivos inesperados.")
    if pedidos:
        alvo = urllib.parse.urlsplit(r["uploadUrl"])
        exige(alvo.scheme == "https" and alvo.netloc == UPLOAD_HOST and f"/sites/{projeto}/versions/" in alvo.path and not alvo.query,
              "endereço de envio inesperado.")
        hosting.chamar("POST", r["uploadUrl"].rstrip("/") + "/" + h, binario=comprimido)
    exige(arquivos(nova) == dict(antes, **{"/index.html": h}), "os arquivos da versão nova diferem do esperado.")
    api(nova, "PATCH", {"status": "FINALIZED"}, updateMask="status")
    exige(api(nova).get("config") == config0, "a configuração do Hosting mudou.")
    print(f"Versão nova {nova_id}: {len(antes)} arquivos, só o /index.html trocado ({len(comprimido)} bytes comprimidos). Ainda não publicada.", flush=True)

    if args.previa:
        canal = f"sites/{projeto}/channels/previa-pagina"
        try:
            dados = api(canal)
        except SystemExit:
            dados = api(f"sites/{projeto}/channels", "POST", {"ttl": "86400s"}, channelId="previa-pagina")
        api(canal + "/releases", "POST", {"message": ("Previa: " + mensagem)[:200]}, versionName=nova)
        exige(api(canal)["release"]["version"]["name"].rsplit("/", 1)[-1] == nova_id, "o canal de prévia não ficou com a versão nova.")
        print("Prévia:", dados.get("url"), flush=True)

    if not args.live:
        print("Nada foi publicado no site (faltou --live).")
        return

    exige(pagina_publica() == base_sha and versao_no_ar() == viva, "o site mudou durante a preparação. A versão nova não foi ativada.")
    release = api(vivo + "/releases", "POST", {"message": mensagem} if mensagem else {}, versionName=nova)
    print(f"Release: {release['name'].rsplit('/', 1)[-1]}  ({release.get('releaseTime')})", flush=True)
    for _ in range(20):
        if pagina_publica() == novo_sha:
            exige(versao_no_ar().rsplit("/", 1)[-1] == nova_id, "o canal mudou durante a conferência final.")
            print(f"Publicado e conferido: {url_publica} serve a página nova (sha256 {novo_sha}).")
            return
        time.sleep(3)
    raise SystemExit("O Firebase aceitou a publicação, mas a página pública ainda não mostra a versão nova (cache). Confira de novo em instantes.")


if __name__ == "__main__":
    main()
