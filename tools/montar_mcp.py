#!/usr/bin/env python3
"""Empacota o MCP do GeoMine para o Claude no computador (src/mcp/GeoMine.mcpb).

O .mcpb é um zip com o manifesto, o ícone e o programa de src/mcp/extensao. Ele
fica embutido na página (aba INÍCIO › MCP para Claude › Baixar MCP), por isso o
arquivo pronto é guardado no repositório: depois de mudar a extensão, rode esta
ferramenta e monte a página de novo.

    python3 -I -X utf8 tools/montar_mcp.py            # empacota
    python3 -I -X utf8 tools/montar_mcp.py --confere  # só confere se o pacote está em dia

Ao mudar o programa, aumente "version" no manifesto e VERSAO em
src/modules/integration/claude-local.js: é por elas que o painel avisa quem
instalou uma versão antiga.
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import sys
import zipfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
ORIGEM = RAIZ / "src" / "mcp" / "extensao"
SAIDA = RAIZ / "src" / "mcp" / "GeoMine.mcpb"
ARQUIVOS = ("manifest.json", "icon.png", "package.json", "server/index.js")


def empacotar() -> bytes:
    """Zip sempre igual para o mesmo conteúdo (data e permissões fixas)."""
    memoria = io.BytesIO()
    with zipfile.ZipFile(memoria, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as pacote:
        for nome in ARQUIVOS:
            item = zipfile.ZipInfo(nome, (2026, 1, 1, 0, 0, 0))
            item.compress_type = zipfile.ZIP_DEFLATED
            item.create_system = 3
            item.external_attr = 0o100644 << 16
            pacote.writestr(item, (ORIGEM / nome).read_bytes())
    return memoria.getvalue()


def em_dia() -> bool:
    if not SAIDA.exists():
        return False
    with zipfile.ZipFile(SAIDA) as pacote:
        return pacote.namelist() == list(ARQUIVOS) and all(
            pacote.read(nome) == (ORIGEM / nome).read_bytes() for nome in ARQUIVOS)


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--confere", action="store_true", help="não grava; sai com erro se o pacote estiver desatualizado")
    a = p.parse_args()
    versao = json.loads((ORIGEM / "manifest.json").read_text(encoding="utf-8"))["version"]
    if a.confere:
        if not em_dia():
            sys.exit("O pacote está desatualizado: rode tools/montar_mcp.py.")
        print(f"Pacote em dia (versão {versao}).")
        return
    dados = empacotar()
    SAIDA.write_bytes(dados)
    print(f"Gerado: {SAIDA} · versão {versao} · {len(dados)} bytes")
    print(f"SHA-256: {hashlib.sha256(dados).hexdigest()}")


if __name__ == "__main__":
    main()
