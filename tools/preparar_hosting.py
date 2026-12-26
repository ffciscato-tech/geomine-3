"""Recria public/index.html a partir do dist e do gate de autenticação do GeoMine.

O portão tem três partes, separadas em web/gate.template.html pelas marcas
<!-- GEOMINE_APP_SHELL --> e <!-- GEOMINE_APP_MODULES -->: a entrada (estilo e
formulário), que é a primeira coisa do corpo da página; a conta em uso, antes
dos últimos módulos; e o script de sessão, depois deles. O template do
aplicativo marca os lugares com <!-- GEOMINE_GATE:OPEN -->,
<!-- GEOMINE_GATE:HEAD --> e <!-- GEOMINE_GATE:SCRIPT --> (no dist, que não tem
portão, as marcas ficam como comentários).
"""
from pathlib import Path
import json

OPEN = "<!-- GEOMINE_GATE:OPEN -->"
HEAD = "<!-- GEOMINE_GATE:HEAD -->"
SCRIPT = "<!-- GEOMINE_GATE:SCRIPT -->"
SHELL = "<!-- GEOMINE_APP_SHELL -->"
SPLIT = "<!-- GEOMINE_APP_MODULES -->"

def main():
    base = Path(__file__).resolve().parents[1]
    html = (base / "dist/GeoMine.html").read_text(encoding="utf-8")
    gate = (base / "web/gate.template.html").read_text(encoding="utf-8")
    config = json.loads((base / "web/firebase-config.json").read_text(encoding="utf-8"))
    if gate.count("__FIREBASE_CONFIG__") != 1:
        raise ValueError("Marcador de configuração do Firebase ausente ou duplicado")
    gate = gate.replace("__FIREBASE_CONFIG__", json.dumps(config, ensure_ascii=False, indent=2))
    if any(gate.count(mark) != 1 for mark in (SHELL, SPLIT)) or any(html.count(mark) != 1 for mark in (OPEN, HEAD, SCRIPT)):
        raise ValueError("Marcas do portão ausentes ou duplicadas (entrada, conta, script ou divisões do gate)")
    entry, rest = gate.split(SHELL)
    head, script = rest.split(SPLIT)
    destination = base / "public/index.html"
    destination.write_bytes(html.replace(OPEN, entry).replace(HEAD, head).replace(SCRIPT, script).encode("utf-8"))
    print(destination)

if __name__ == "__main__":
    main()
