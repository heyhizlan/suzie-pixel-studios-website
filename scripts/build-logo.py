"""Temporary wordmark. Lowercase "suzie" is custom drawn from round strokes; the i carries a square, outlined pixel.
"pixel studio" is outlined from Paytone One so the SVG has no font dependency.
Replace public/brand/logo.svg (+ mark.svg, icon.svg) to rebrand the whole site.  Usage: python3 scripts/build-logo.py"""
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
f = TTFont("node_modules/@fontsource/paytone-one/files/paytone-one-latin-400-normal.woff2")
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
INK, ORANGE, PIXEL = "#211D16", "#FFCFB1", "#FF9A68"
a, x1 = text("pixel", 330, 47, 43, -.6); b, x2 = text("studio", 330, 90, 43, -.6); w = int(max(x1, x2) + 6)
open("public/brand/logo.svg", "w").write(
  f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -8 {w} 114" role="img"><title>Suzie Pixel Studio</title>'
  f'<path d="{SUZIE}" fill="none" stroke="{INK}" stroke-width="21.5" stroke-linecap="round" stroke-linejoin="round"/>'
  f'<rect x="212" y="-1" width="25" height="25" rx="4" fill="{PIXEL}" stroke="{INK}" stroke-width="5" transform="rotate(12 225 12)"/><path d="{a}{b}" fill="{INK}"/></svg>')
print("logo viewBox", w, "x 114")
S = "M69 38C61 22 24 21 24 43C24 64 73 52 73 77C73 100 30 100 20 82"
mark = lambda r: (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="{r}" fill="{ORANGE}"/><path d="{S}" transform="translate(4 1)" fill="none" stroke="{INK}" stroke-width="23" stroke-linecap="round"/>'
  f'<rect x="85" y="19" width="20" height="20" rx="3" fill="#FFE494" stroke="{INK}" stroke-width="5" transform="rotate(12 95 29)"/></svg>')
for path in ("public/brand/mark.svg", "public/icon.svg"): open(path, "w").write(mark(26))
