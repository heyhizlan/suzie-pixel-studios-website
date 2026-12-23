"""Temporary wordmark. Lowercase "suzie" is custom drawn from round strokes; the i carries a square pixel.
"pixel studio" is outlined from Bricolage Grotesque so the SVG has no font dependency.
Replace public/brand/logo.svg (+ logo-white.svg, mark.svg) to rebrand the whole site.  Usage: python3 scripts/build-logo.py"""
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
f = instantiateVariableFont(TTFont("node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-standard-normal.woff2"), {"wght": 800, "wdth": 92, "opsz": 24})
gs, cmap, upm = f.getGlyphSet(), f.getBestCmap(), f["head"].unitsPerEm
def text(t, x, y, size, track=0):
    k = size / upm; out = []
    for ch in t:
        g = gs[cmap[ord(ch)]]; pen = SVGPathPen(gs, lambda v: f"{v:.1f}".rstrip("0").rstrip(".")); g.draw(TransformPen(pen, (k, 0, 0, -k, x, y))); out.append(pen.getCommands()); x += g.width * k + track
    return "".join(out), x
SUZIE = ("M61 41C54 27 20 26 20 45C20 63 63 53 63 74C63 94 26 94 17 79"
         "M92 34V65C92 84 128 86 130 62V34M130 62V88"
         "M158 36H196L159 87H198"
         "M226 38V88"
         "M256 64H300C301 45 291 34 278 34C263 34 254 46 254 62C254 79 265 89 280 89C289 89 296 86 300 80")
def build(main, pixel, small, name):
    a, x1 = text("pixel", 332, 50, 41); b, x2 = text("studio", 332, 89, 41); w = int(max(x1, x2) + 6)
    open(f"public/brand/{name}.svg", "w").write(
      f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -5 {w} 111" role="img"><title>Suzie Pixel Studio</title>'
      f'<path d="{SUZIE}" fill="none" stroke="{main}" stroke-width="23" stroke-linecap="round" stroke-linejoin="round"/>'
      f'<rect x="213" y="0" width="24" height="24" rx="3" fill="{pixel}" transform="rotate(12 225 12)"/><path d="{a}{b}" fill="{small}"/></svg>')
    return w
print(build("#2447F5", "#FF5946", "#10194B", "logo"), build("#FFFFFF", "#FFD84D", "#FFFFFF", "logo-white"))
S = "M69 38C61 22 24 21 24 43C24 64 73 52 73 77C73 100 30 100 20 82"
open("public/brand/mark.svg","w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="26" fill="#2447F5"/><path d="{S}" transform="translate(4 1)" fill="none" stroke="#fff" stroke-width="22" stroke-linecap="round"/><rect x="86" y="20" width="20" height="20" rx="3" fill="#FFD84D" transform="rotate(12 96 30)"/></svg>')
