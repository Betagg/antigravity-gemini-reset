"""Outline share-card lettering so rasterizers cannot silently substitute system fonts.
Requires fonttools[woff] and brotli; only used when regenerating static social art.
"""
from pathlib import Path
import sys
import xml.etree.ElementTree as ET
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.varLib.instancer import instantiateVariableFont

root = Path(__file__).resolve().parent.parent
caveat = TTFont(root / 'design/fonts/Caveat.ttf')
fonts = [
    caveat,
    TTFont(root / 'public/fonts/ink-note-ui.woff2'),
    TTFont(root / 'public/fonts/wenkai-ui.woff2'),
]
for path in ['/System/Library/Fonts/AppleSDGothicNeo.ttc', '/System/Library/Fonts/Supplemental/Songti.ttc',
             *map(str, Path('/System/Library/Fonts').glob('*W3.ttc'))]:
    if Path(path).exists():
        fonts.append(TTFont(path, fontNumber=0, lazy=True))
bold = instantiateVariableFont(caveat, {'wght': 700}, inplace=False)
cmaps = [f.getBestCmap() for f in fonts]
svg_ns = 'http://www.w3.org/2000/svg'
ET.register_namespace('', svg_ns)
tree = ET.parse(sys.argv[1])

def parts(text, heavy):
    result = []
    for char in text:
        idx = next((i for i,cmap in enumerate(cmaps) if ord(char) in cmap), None)
        if idx is None:
            raise ValueError(f'Missing share-art glyph: {char!r}')
        font = bold if idx == 0 and heavy else fonts[idx]
        glyph = font.getBestCmap()[ord(char)]
        result.append((font, glyph))
    return result

for parent in tree.getroot().iter():
    for node in list(parent):
        if node.tag != f'{{{svg_ns}}}text':
            continue
        text = ''.join(node.itertext())
        size = float(node.attrib.get('font-size', 22))
        x, y = float(node.attrib.get('x', 0)), float(node.attrib.get('y', 0))
        glyphs = parts(text, node.attrib.get('font-weight') == '700')
        width = sum(font['hmtx'].metrics[name][0] * size / font['head'].unitsPerEm for font,name in glyphs)
        if node.attrib.get('text-anchor') == 'end':
            x -= width
        elif node.attrib.get('text-anchor') == 'middle':
            x -= width / 2
        attrs = {k:v for k,v in node.attrib.items() if k not in ['x','y','font-size','font-weight','text-anchor']}
        group = ET.Element(f'{{{svg_ns}}}g', attrs)
        for font,name in glyphs:
            scale = size / font['head'].unitsPerEm
            glyph_set = font.getGlyphSet()
            pen = SVGPathPen(glyph_set)
            glyph_set[name].draw(pen)
            data = pen.getCommands()
            if data:
                ET.SubElement(group, f'{{{svg_ns}}}path', {'d':data,'transform':f'translate({x:.4f} {y:.4f}) scale({scale:.7f} {-scale:.7f})'})
            x += font['hmtx'].metrics[name][0] * scale
        index = list(parent).index(node)
        parent.remove(node)
        parent.insert(index, group)
tree.write(sys.argv[2], encoding='utf-8', xml_declaration=True)
