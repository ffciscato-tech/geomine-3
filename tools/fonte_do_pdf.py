#!/usr/bin/env python3
"""Refaz a fonte que o relatório da MODELAGEM embute no PDF.

O pdfMake só desenha o que está na fonte: um símbolo ausente some sem aviso. O
recorte servido pelo Google Fonts para "latin" não traz ≥, ≤, →, subscritos nem
letras gregas, e o relatório usa todos (o "≥" das classes sumia do PDF).

    python3 -I -X utf8 tools/fonte_do_pdf.py PASTA

PASTA tem os dois arquivos originais do repositório google/fonts, ambos sob a
SIL Open Font License 1.1:
    ofl/signika/Signika[GRAD,wght].ttf      -> Signika-var.ttf
    ofl/notosans/NotoSans[wdth,wght].ttf    -> NotoSans-var.ttf
Do Noto Sans saem só as letras gregas, que a Signika quase não tem.
Precisa do pacote fontTools. As medidas da Signika não mudam.
"""
import base64
import io
import json
import re
import sys
from pathlib import Path

from fontTools import subset
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

MODELO = Path(__file__).resolve().parents[1] / "src/index.template.html"
LINHA = re.compile(r'(<script id="gsPdfFonts" type="application/json">)(.*?)(</script>)', re.S)
GREGAS = [c for c in range(0x391, 0x3CA) if c != 0x3A2]
FAIXAS = [(0x20, 0x17F), (0x192, 0x192), (0x218, 0x21B), (0x2BB, 0x2BC), (0x2C6, 0x2DD),
          (0x300, 0x304), (0x308, 0x309), (0x323, 0x323), (0x327, 0x328), (0x2002, 0x200B),
          (0x2010, 0x2044), (0x2070, 0x209C), (0x20A0, 0x20BF), (0x2100, 0x215F), (0x2190, 0x21FF),
          (0x2200, 0x22FF), (0x25A0, 0x25FF), (0xFB01, 0xFB02)]


def monta(pasta, peso):
    fonte = instantiateVariableFont(TTFont(pasta / "Signika-var.ttf"), {"wght": peso, "GRAD": 0})
    grega = instantiateVariableFont(TTFont(pasta / "NotoSans-var.ttf"), {"wght": peso, "wdth": 100})
    tem, de = fonte.getBestCmap(), grega.getBestCmap()
    escala = fonte["OS/2"].sxHeight / grega["OS/2"].sxHeight
    glifos, contornos = grega.getGlyphSet(), fonte["glyf"]
    novos, ordem = {}, fonte.getGlyphOrder()
    for codigo in GREGAS:
        if codigo in tem or codigo not in de:
            continue
        nome = "grega%04X" % codigo
        copia, saida = DecomposingRecordingPen(glifos), TTGlyphPen(None)
        glifos[de[codigo]].draw(copia)
        copia.replay(TransformPen(saida, (escala, 0, 0, escala, 0, 0)))
        novos[codigo] = nome
        ordem.append(nome)
        contornos.glyphs[nome] = saida.glyph(dropImpliedOnCurves=False)
        avanco, esquerda = grega["hmtx"][de[codigo]]
        fonte["hmtx"][nome] = (round(avanco * escala), round(esquerda * escala))
    fonte.setGlyphOrder(ordem)
    contornos.glyphOrder = ordem
    for tabela in fonte["cmap"].tables:
        if tabela.isUnicode():
            tabela.cmap.update(novos)
    opcoes = subset.Options(hinting=False, notdef_outline=True, name_IDs=["*"], glyph_names=False)
# Os mesmos recursos da fonte anterior: algarismos de tabela (a interface também a usa depois do Relatório) e
    # nenhuma troca de letra pelo contexto.
    opcoes.layout_features = [r for r in opcoes.layout_features if r != "calt"] + ["tnum"]
    corte = subset.Subsetter(opcoes)
    corte.populate(unicodes=[c for a, b in FAIXAS for c in range(a, b + 1)] + GREGAS)
    corte.subset(fonte)
    saida = io.BytesIO()
    fonte["head"].created = fonte["head"].modified = 3786825600   # data fixa: o mesmo resultado a cada vez
    fonte.recalcTimestamp = False
    fonte.save(saida)
    return saida.getvalue()


def main():
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    pasta = Path(sys.argv[1])
    fontes = {nome: monta(pasta, peso) for nome, peso in (("regular.ttf", 400), ("bold.ttf", 700))}
    texto = MODELO.read_bytes().decode("utf-8")
    if len(LINHA.findall(texto)) != 1:
        raise SystemExit("O modelo da página não tem uma única entrada gsPdfFonts.")
    dados = json.dumps({n: base64.b64encode(b).decode() for n, b in fontes.items()}, separators=(",", ":"))
    MODELO.write_bytes(LINHA.sub(lambda m: m[1] + dados + m[3], texto).encode("utf-8"))
    for nome, bruto in fontes.items():
        print(nome, len(bruto), "bytes,", len(TTFont(io.BytesIO(bruto)).getBestCmap()), "caracteres")


if __name__ == "__main__":
    main()
