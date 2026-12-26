"""Draws the artwork for the two circuit boards from the same layout as the 3D parts.

Red = copper under the solder mask, green = exposed gold, blue = silkscreen.
"""
from math import sin, cos, pi, radians
from pathlib import Path
import random
from PIL import Image, ImageDraw, ImageFont, ImageChops
import layout

here = Path(__file__).resolve().parent
out = here.parent/'public'/'textures'
out.mkdir(parents=True, exist_ok=True)
random.seed(24)


class Board:
    def __init__(self, w, h, px):
        self.w, self.h, self.k = w, h, px/w
        self.size = (px, round(px*h/w))
        self.layers = [Image.new('L', self.size, 0) for _ in range(3)]
        self.d = [ImageDraw.Draw(i) for i in self.layers]
        self.font = ImageFont.truetype(str(here/'build'/'vesper.ttf'), round(1.25*self.k))

    def p(self, x, y):
        return ((x+self.w/2)*self.k, (self.h/2-y)*self.k)

    def line(self, pts, width, layer=0, value=255):
        q = [self.p(*a) for a in pts]
        n = max(1, round(width*self.k))
        self.d[layer].line(q, fill=value, width=n, joint='curve')
        for x, y in (q[0], q[-1]):
            self.d[layer].ellipse((x-n/2, y-n/2, x+n/2, y+n/2), fill=value)

    def dot(self, x, y, r, layer, value=255):
        a, b = self.p(x, y)
        r *= self.k
        self.d[layer].ellipse((a-r, b-r, a+r, b+r), fill=value)

    def via(self, x, y, r=.32):
        self.dot(x, y, r+.16, 0, 0)
        self.dot(x, y, r, 1)
        self.dot(x, y, r*.45, 1, 0)

    def text(self, x, y, s, angle=0):
        box = self.font.getbbox(s)
        im = Image.new('L', (box[2]+4, box[3]+4), 0)
        ImageDraw.Draw(im).text((2, 2), s, font=self.font, fill=255)
        im = im.rotate(angle, expand=True, resample=Image.BICUBIC)
        a, b = self.p(x, y)
        at = (round(a-im.width/2), round(b-im.height/2))
        full = Image.new('L', self.size, 0)
        full.paste(im, at)
        self.layers[2] = ImageChops.lighter(self.layers[2], full)
        self.d[2] = ImageDraw.Draw(self.layers[2])

    def save(self, name):
        Image.merge('RGB', self.layers).save(out/name, quality=88, method=4)


def annular():
    b = Board(160, 160, 2048)
    pol = lambda r, a: (r*cos(a), r*sin(a))
    arc = lambda r, a0, a1: [pol(r, a0+(a1-a0)*i/40) for i in range(41)]
    # Ground pour with a clearance around every channel
    for r in [50.4+i*.75 for i in range(38)]:
        b.d[0].ellipse((*b.p(-r, r), *b.p(r, -r)), outline=70, width=2)
    for r in (72.9, 73.7, 74.5, 75.3, 76.1):
        for i in range(8):
            b.line(arc(r, i*pi/4+.03+r*.013 % .1, (i+1)*pi/4-.05), .34)
    for i in range(24):
        a = i*pi/12
        c, s = cos(a), sin(a)
        L = lambda x, y: (x*c-y*s, x*s+y*c)
        for q in range(7):
            y = -2.1+q*.7
            b.line([L(58.4, y), L(56.8, y), L(55, y*.45), L(53.4, y*.12)], .26 if q != 3 else .7)
            fan = y*1.9
            b.line([L(64.6, y), L(66, y), L(68.4, fan), L(70.4+abs(q-3)*.5, fan), L(72.9+(q % 5)*.8, fan)], .24)
            b.via(*L(72.9+(q % 5)*.8, fan), .24)
            for x in (58.55, 64.45):
                b.line([L(x-.45, y), L(x+.45, y)], .42, 1)
        for n, (x, y) in enumerate(layout.CAPS):
            for e in (-.75, .75):
                b.line([L(x-.35, y+e), L(x+.35, y+e)], .7, 1)
            b.line([L(x, y-.7*(1 if y > 0 else -1)), L(x+.3, y-1.9*(1 if y > 0 else -1))], .3)
        for x0, y0, x1, y1 in ((57.6, -3.1, 65.4, 3.1),):
            b.line([L(x0, y0), L(x1, y0), L(x1, y1), L(x0, y1), L(x0, y0)], .14, 2)
        b.text(*L(69.4, 5.6 if i % 2 else -5.6), 'U%d' % (i+1), i*15-90)
        b.dot(*L(53.4, 0), 1.6, 1)
        for y in (-5.8, 5.8):
            b.via(*L(52, y))
            b.via(*L(60.6, y*1.08))
            b.via(*L(63, y*1.1))
    b.save('board-ring.webp')


def main():
    w, h = layout.BOARD
    b = Board(w, h, 2048)
    for i in range(int(w/1.5)):
        b.line([(-w/2+i*1.5, -h/2+1.4), (-w/2+i*1.5, h/2-1.4)], .06, 0, 60)
    x, y, a, _ = layout.PROCESSOR
    # Length-matched buses between processor and memory
    for mx, my, ma, mb in layout.MEMORY:
        side = 1 if mx > x else -1
        for i in range(12):
            yy = my-5+i*.9
            x0, x1 = x+side*(a/2+.2), mx-side*(ma/2+.2)
            pts, n = [(x0, y-5+i*.9)], 5+(i % 3)*2
            for k in range(n):
                t = (k+.5)/n
                pts.append((x0+(x1-x0)*t, (y-5+i*.9)+(yy-(y-5+i*.9))*t+(.22 if k % 2 else -.22)))
            pts.append((x1, yy))
            b.line(pts, .2)
    for i in range(16):
        px = x-7+i*.93
        ty = 1+(i % 4)*1.4
        b.line([(px, y+a/2), (px, ty), (px+(i-8)*.9, ty+5), (px+(i-8)*.9, 34-(i % 5)*2)], .24)
        b.via(px+(i-8)*.9, 34-(i % 5)*2)
        b.line([(px, y-a/2), (px, -25-(i % 4)*1.6), (px+(i-8)*1.4, -34+(i % 3))], .24)
        b.via(px+(i-8)*1.4, -34+(i % 3))
    for (rx, ry, _, _), (ix, iy, _, _) in zip(layout.REGULATORS, layout.INDUCTORS):
        b.line([(rx, ry), (ix, iy)], 2.6)
        b.line([(ix, iy), (ix+3.4, iy)], 2.6)
        b.line([(rx-3, ry), (rx-6, ry-1)], 1.4)
        for i in range(6):
            for q in (-1, 1):
                b.line([(rx-2.25+i*.9, ry+q*3), (rx-2.25+i*.9, ry+q*3.8)], .44, 1)
    for cx, cy, r in layout.CANS:
        b.line([(cx, cy-r-1), (cx, cy+r+1)], 1.6)
        b.line([(cx-r-.4, cy-r-.4), (cx+r+.4, cy-r-.4), (cx+r+.4, cy+r+.4), (cx-r-.4, cy+r+.4), (cx-r-.4, cy-r-.4)], .15, 2)
    for i, (sx, sy, d) in enumerate(layout.SMALL):
        for q in (-.75, .75):
            px, py = (sx, sy+q) if d else (sx+q, sy)
            b.line([(px-.25, py), (px+.25, py)], .8, 1)
    for sx, sy, sw, sh in layout.SHIELDS:
        e = .5
        b.line([(sx-sw/2-e, sy-sh/2-e), (sx+sw/2+e, sy-sh/2-e), (sx+sw/2+e, sy+sh/2+e), (sx-sw/2-e, sy+sh/2+e), (sx-sw/2-e, sy-sh/2-e)], .55, 1)
    for name, items in (('U', (layout.PROCESSOR, *layout.MEMORY, *layout.REGULATORS)), ('L', layout.INDUCTORS)):
        for i, (px, py, pw, ph) in enumerate(items):
            m = .7
            b.line([(px-pw/2-m, py-ph/2-m), (px+pw/2+m, py-ph/2-m), (px+pw/2+m, py+ph/2+m), (px-pw/2-m, py+ph/2+m), (px-pw/2-m, py-ph/2-m)], .14, 2)
            b.text(px, py+ph/2+1.7, name+str(i+1))
    for i in range(130):
        b.via(random.uniform(-w/2+3, w/2-3), random.uniform(-h/2+3, h/2-3), .2)
    e = 1
    b.line([(-w/2+e+3, -h/2+e), (w/2-e-3, -h/2+e)], .8, 1)
    b.line([(-w/2+e+3, h/2-e), (w/2-e-3, h/2-e)], .8, 1)
    b.save('board-main.webp')


annular()
main()
for f in sorted(out.glob('board-*.webp')):
    print(f.name, f.stat().st_size//1024, 'KB')
