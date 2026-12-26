"""Exports VESPER at the narrowest and widest master of Science Gothic as matching outlines."""
import json
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
root = Path(__file__).resolve().parent.parent
src = root/'node_modules/@fontsource-variable/science-gothic/files/science-gothic-latin-full-normal.woff2'


def outlines(width):
    f = instantiateVariableFont(TTFont(src), {'wght': 235, 'wdth': width, 'CTRS': 0, 'slnt': 0}, overlap=False)
    glyphs, cmap, em = f.getGlyphSet(), f.getBestCmap(), f['head'].unitsPerEm
    x, out = 0, []
    for ch in 'VESPER':
        name = cmap[ord(ch)]
        pen = DecomposingRecordingPen(glyphs)
        glyphs[name].draw(pen)
        contours, cur = [], []
        for op, a in pen.value:
            if op == 'moveTo':
                cur = [a[0]]
            elif op == 'lineTo':
                cur.append(a[0])
            elif op == 'qCurveTo':
                pts = list(a)
                for i in range(len(pts)-1):
                    c = pts[i]
                    e = pts[i+1] if i == len(pts)-2 else ((pts[i][0]+pts[i+1][0])/2, (pts[i][1]+pts[i+1][1])/2)
                    s = cur[-1]
                    for k in range(1, 7):
                        t = k/6
                        cur.append(tuple((1-t)**2*s[q]+2*t*(1-t)*c[q]+t*t*e[q] for q in (0, 1)))
            elif op in ('closePath', 'endPath'):
                contours.append([[round((p[0]+x)/em, 4), round(p[1]/em, 4)] for p in cur])
        out.append(contours)
        x += glyphs[name].width+em*.03
    return out, x/em


narrow, wn = outlines(50)
wide, ww = outlines(200)
same = all(len(a) == len(b) and all(len(p) == len(q) for p, q in zip(a, b)) for a, b in zip(narrow, wide))
assert same, 'masters are not compatible'
path = root/'src/content/wordmark.json'
path.write_text(json.dumps({'narrow': narrow, 'wide': wide, 'widths': [wn, ww]}, separators=(',', ':')))
print('wordmark ok', path.stat().st_size//1024, 'KB', wn, ww)
