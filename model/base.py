"""The base: dial, deck, yoke, drive train, electronics, ballast and foot."""
from kit import *
from shells import ball
import layout

DIAL = (102, -13)
CX = 12


def contour(w, h, r, z, n=14):
    return [(CX+x, y, z) for x, y in rect(w, h, r, n)]


def tub(c, name, outer, inner, mat, **k):
    """Hollow shell. outer runs from the open rim to the closed face, inner runs back to the rim."""
    rows = outer+inner
    l, n, f = len(rows[0]), len(rows), []
    for j in range(n):
        if j == len(outer)-1:
            continue
        a, b = j*l, ((j+1) % n)*l
        for i in range(l):
            q = (i+1) % l
            f.append((a+i, a+q, b+q, b+i))
    a = (len(outer)-1)*l
    f.append(tuple(range(a, a+l)))
    f.append(tuple(range(a+l, a+2*l)))
    return obj(c, name, [v for r in rows for v in r], f, mat, **k)


def build(font):
    dial(font)
    deck(font)
    yoke()
    drive()
    board(font)
    cells()
    ballast(font)
    keel()
    foot(font)


def dial(font):
    D = (*DIAL, 0)
    c = Component('Dial', (*DIAL, 25))
    rows, flutes = [], 90
    for i in range(flutes*4):
        a = 2*pi*i/(flutes*4)
        k = (16.05, 16.75, 16.75, 16.05)[i % 4]
        rows.append([V(D)+V((r*cos(a), r*sin(a), z)) for r, z in
                     ((15, 25.6), (16, 25.6), (k, 26.4), (k, 32.4), (16, 33.2), (15, 33.2))])
    sweep(c, 'Fluted grip', rows, 'titanium', loop=True, split=24)
    lathe(c, 'Cap', [(.05, 33.1), (13.2, 33.1), (13.9, 33.7), (14.6, 34), (15.4, 33.9), (15.9, 33.4), (15.9, 32.6), (15, 32), (13.4, 31.8), (13.4, 26), (12.4, 26), (12.4, 31), (.05, 31)],
          'gunmetal', p=D, axis='z', N=128)
    lathe(c, 'Collet', [(3.05, 26.4), (5, 26.4), (5, 31.2), (3.05, 31.2)], 'brass', p=D, axis='z', N=48)
    block(c, 'Index', (DIAL[0], DIAL[1]+8.2, 33.2), 1.1, 7.4, .24, .5, 'vermilion', n=3)

    c = Component('DialCore', (*DIAL, 20))
    disc(c, 'Spindle', (*DIAL, 21), 3, 19.6, 'steel', axis='z', N=32, e=.4)
    for r0, r1 in ((8.4, 9.8), (3, 4.8)):
        ring(c, 'Race', r0, r1, 19.2, 4, 'steel', p=D, axis='z', N=64, e=.3)
    ring(c, 'Cage', 6.1, 7.1, 20.6, .6, 'brass', p=D, axis='z', N=48)
    for i in range(12):
        a = i*pi/6
        ball(c, (DIAL[0]+6.6*cos(a), DIAL[1]+6.6*sin(a), 21.2), 1.35, 'nickel')
    perforated(c, 'Code wheel', lambda u, v, s: (DIAL[0]+v*cos(u), DIAL[1]+v*sin(u), 17.3 if s else 16.8), [2*pi*i/60 for i in range(61)], [3, 9.4, 12.4, 13.4],
               lambda i, j: (.5, .78, 5) if j == 1 else None, 'steel', seg=8, close=(False, True))
    disc(c, 'Encoder board', (*DIAL, 13.2), 13.4, 1.4, 'pcb', axis='z', N=64)
    for i in range(3):
        with at(move(*DIAL, 0) @ turn(120*i+30)):
            block(c, 'Hall sensor', (11, 0, 15), 3, 4, 2.2, .3, 'chip', bevel=.2, n=1)
            for q in (-1.2, 0, 1.2):
                block(c, 'Sensor lead', (8.9, q, 14.1), 1.6, .4, .3, .05, 'gold', n=1)
    for i in range(3):
        with at(move(*DIAL, 0) @ turn(120*i+90)):
            disc(c, 'Post', (11, 0, 16.4), 1.3, 5, 'brass', axis='z', N=6)


def deck(font):
    c = Component('Deck', (CX, 0, 18))
    q = [(2.6*sin(i*pi/14), 2.6*(1-cos(i*pi/14))) for i in range(8)]
    outer = [contour(236.4, 102.4, 41.2, 10.5), contour(238, 104, 42, 11.2)]+[contour(238-2*t, 104-2*t, 42-t, 22.3+z) for z, t in q]
    inner = [contour(228, 94, 37, 22.4), contour(230, 96, 38, 21.4), contour(231.6, 97.6, 38.8, 10.5)]
    tub(c, 'Deck', outer, inner, 'graphite', split=34)
    # Hairline that catches light where the deck meets the keel
    ringlike(c, 'Deck line', 238.5, 104.5, 42.2, 12.2, 12.55, 1.2, 'steel')
    text(c, 'VESPER / 01', (-46, -52.05, 17.2), 5.4, 'ink', font=font, spacing=1.12, depth=.18)
    for i, h in enumerate((2, 4.2, 6.4, 4.2, 2)):
        block(c, 'Wave', (68+i*1.75, -52.04, 17.2), .78, h, .22, .36, 'amber', 'y', n=3)
    ring(c, 'Dial well', 17.4, 19.4, 24.75, .3, 'steel', p=(*DIAL, 0), axis='z', N=96, e=.1)
    disc(c, 'Dial recess', (*DIAL, 24.86), 17.4, .12, 'void', axis='z', N=80)
    for i in range(41):
        a = radians(-120-30+i*7.5)
        with at(move(*DIAL, 0) @ turn(-150+i*7.5)):
            big = i % 5 == 0
            block(c, 'Scale', (21.8+(.5 if big else 0), 0, 24.93), 2.8 if big else 1.5, .32, .1, .12, 'ink', n=1)
    # Rear intake: lipped slots
    for i in range(37):
        x = (i-18)*3
        block(c, 'Intake lip', (x, 40, 24.93), 1.9, 10.6, .12, .9, 'steel', n=5)
        block(c, 'Intake', (x, 40, 24.98), 1.35, 10, .12, .66, 'void', n=5)
    # Ports
    block(c, 'Port plate', (0, 52.0, 17), 78, 9.6, .5, 4, 'gunmetal', 'y', bevel=.15)
    for x in (-24, 24):
        lathe(c, 'Ferrule', [(2.9, 52.1), (3.9, 52.1), (3.9, 53.1), (3.6, 53.4), (3.2, 53.4), (2.9, 53)], 'steel', p=(x, 0, 17), N=40)
        disc(c, 'Socket', (x, 52.3, 17), 2.95, .3, 'void', N=32)
        disc(c, 'Contact', (x, 52.9, 17), .7, 1, 'gold', N=16, e=.15)
    lathe_rect(c, 'USB rim', (0, 52.25, 17), 10.6, 4.6, .55, .7, 'steel')
    block(c, 'USB well', (0, 52.3, 17), 9.4, 3.5, .2, 1.7, 'void', 'y')
    block(c, 'USB tongue', (0, 52.5, 17), 6.7, .8, .5, .3, 'chip', 'y')
    for i in range(12):
        block(c, 'USB contact', (-2.75+i*.5, 52.72, 17.42), .24, .1, .3, .02, 'gold', 'y', n=1)
    text(c, 'DC', (34, 52.27, 17), 2.7, 'ink', 'rear', font, depth=.1)
    text(c, 'AUX', (-34.6, 52.27, 17), 2.7, 'ink', 'rear', font, depth=.1)
    # Underside: ribs and screw bosses seen when the deck lifts
    for x in (-70, -44, 44, 78):
        block(c, 'Rib', (x, 0, 20.6), 1.6, 92, 3.4, .4, 'graphite', n=1)
    for x, y in ((-80, -30), (-80, 30), (104, 28), (-18, -42), (42, -42), (-18, 42), (42, 42)):
        disc(c, 'Boss', (x, y, 17.4), 3, 9.6, 'graphite', axis='z', N=24)
        disc(c, 'Boss bore', (x, y, 12.58), 1.3, .1, 'void', axis='z', N=16)


def ringlike(c, name, w, h, r, z0, z1, depth, mat):
    out, inn = rect(w, h, r, 14), rect(w-2*depth, h-2*depth, r-depth, 14)
    rows = [[(CX+a[0], a[1], z0), (CX+a[0], a[1], z1), (CX+b[0], b[1], z1), (CX+b[0], b[1], z0)] for a, b in zip(out, inn)]
    sweep(c, name, rows, mat, loop=True, split=30)


def lathe_rect(c, name, p, w, h, wall, depth, mat):
    out, inn = rect(w, h, h/2-.05, 8), rect(w-2*wall, h-2*wall, h/2-wall-.05, 8)
    rows = [[(p[0]+a[0], p[1], p[2]+a[1]), (p[0]+a[0], p[1]+depth, p[2]+a[1]), (p[0]+b[0], p[1]+depth, p[2]+b[1]), (p[0]+b[0], p[1], p[2]+b[1])] for a, b in zip(out, inn)]
    sweep(c, name, rows, mat, loop=True, split=30)


def yoke():
    c = Component('Yoke')
    block(c, 'Isolator', (0, 0, 25.3), 166, 50, 1.2, 22.5, 'elastomer', n=10)
    block(c, 'Bridge', (0, 0, 28.3), 164, 48, 5, 22, 'gunmetal', bevel=1.3, n=12)
    block(c, 'Bridge inlay', (0, 0, 30.86), 112, 40, .2, 18, 'graphite', n=10)
    block(c, 'Neck', (0, 0, 41), 58, 33, 21, 11, 'graphite', bevel=1.6, n=10)
    for q in (-1, 1):
        for i in range(9):
            block(c, 'Neck fin', (-20+i*5, q*16.5, 41), 1.5, 14, .5, .7, 'gunmetal', 'y', n=3)
    top = [(x, 148-sqrt(92.9**2-x*x)) for x in (32-64*i/32 for i in range(33))]
    prism(c, 'Cradle', [(-27, 50.4), (27, 50.4), (32, 54.4)]+top+[(-32, 54.4)], -17, 17, 'gunmetal', split=30)
    for q in (-12.5, 0, 12.5):
        arc = lambda r: [(r*cos(a), 148+r*sin(a)) for a in (radians(-90+17-34*i/20) for i in range(21))]
        prism(c, 'Isolation pad', arc(92.95)+arc(92.25)[::-1], q-3.4, q+3.4, 'elastomer', split=30)
    for x in (-22, 22):
        for y in (-13, 13):
            disc(c, 'Cradle bolt', (x, y, 31.3), 2.6, 1.6, 'steel', axis='z', N=24, e=.3)
            disc(c, 'Bolt socket', (x, y, 32.12), 1.2, .1, 'void', axis='z', N=6)
    for s in (-1, 1):
        X, Y = s*66, s*3.4
        profile = [(14.6*cos(radians(t)), 14.6*sin(radians(t))) for t in range(-28, 209, 6)]+[(-12.4, -19.4), (12.4, -19.4)]
        for q in (-1, 1):
            lo, hi = sorted((q*8.3, q*16.7))
            prism(c, 'Cheek', profile, lo, hi, 'graphite', p=(X, Y, 50), split=30)
            face = q*8.3-(.2 if q > 0 else 0)
            ring(c, 'Bushing', 9.2, 11.2, face, .2, 'brass', p=(X, Y, 50), N=64)
            ring(c, 'Cheek line', 12.4, 12.8, q*16.7-.05, .1, 'steel', p=(X, Y, 50), N=64)
        block(c, 'Pinion slot', (X, Y, 30.86), 13.6, 15.4, .16, 1.2, 'void', n=3)
        for q in (-1, 1):
            disc(c, 'Cheek bolt', (X, Y+q*21, 31.2), 2.1, 1.4, 'steel', axis='z', N=20, e=.25)
            disc(c, 'Bolt socket', (X, Y+q*21, 31.92), 1, .1, 'void', axis='z', N=6)


def drive():
    for s, key in ((-1, 'L'), (1, 'R')):
        X, Y = s*66, s*3.4
        c = Component('Drive_'+key, (X, Y, 20))
        with at(move(X, Y, 0)):
            spur = lambda z, teeth, m, y0, y1, mat, a=0: prism(c, 'Gear', gear(teeth, m, a, a+360), y0, y1, mat, p=(0, 0, z), split=24)
            spur(32, 10, .9, -7, 7, 'steel', 18)
            spur(32, 15, .6, -11.6, -9.4, 'brass')
            spur(23, 15, .6, -11.6, -9.4, 'brass', 12)
            spur(15.8, 9, .6, -11.8, -9.2, 'steel')
            disc(c, 'Output shaft', (0, -2, 32), 1.6, 23, 'steel', N=24, e=.3)
            disc(c, 'Idler shaft', (0, -10.5, 23), 1.2, 7, 'steel', N=20, e=.2)
            disc(c, 'Motor shaft', (0, -7, 15.8), .8, 12, 'steel', N=16)
            for y in (-13.4, -8.2):
                outline = [(6.4*cos(radians(t)), 15.8+6.4*sin(radians(t))) for t in range(200, 341, 14)]+[(6, 32), (3.6, 36.4), (-3.6, 36.4), (-6, 32)]
                prism(c, 'Gearbox plate', outline, y-.6, y+.6, 'graphite', split=30)
            for x, z in ((-4.6, 12.2), (4.6, 12.2), (4.3, 33), (-4.3, 33)):
                disc(c, 'Standoff', (x, -10.8, z), .9, 6.4, 'brass', N=6)
            disc(c, 'Motor can', (0, 5.4, 15.8), 6.2, 25, 'nickel', N=48, e=.7)
            disc(c, 'Motor end', (0, 18.4, 15.8), 5.2, 1.4, 'chip', N=40, e=.3)
            for y in (-3, 13):
                ring(c, 'Motor band', 6.15, 6.4, y, 1.6, 'elastomer', p=(0, 0, 15.8), N=48)
            for x, m in ((-2.4, 'vermilion'), (2.4, 'elastomer')):
                tube(c, 'Motor wire', [(x, 18.8, 15.8), (x, 20.4, 15.8), (x*1.2, 21.6, 14.8), (x*1.5, 21.8, 12.8), (x*1.8-s*3, 20.8, 11.2), (x*2-s*9, 18, 10.8)], .62, m, n=8)


def board(font):
    c = Component('Board', (0, 0, 16))
    w, h = layout.BOARD
    z = 17
    uv = lambda p: (p.x/w+.5, p.y/w+.5)
    block(c, 'Main board', (0, 0, z-.8), w, h, 1.6, 4, 'pcb', n=4, uv=uv)
    chip = lambda x, y, a, b, t, m='chip', r=.3, e=.18: block(c, 'Package', (x, y, z+t/2), a, b, t, r, m, bevel=e, n=2, steps=2)
    for x, y, a, b in layout.SHIELDS:
        block(c, 'Shield can', (x, y, z+1.4), a, b, 2.8, 1.2, 'foil', bevel=.4, n=3)
        for i in range(int(a/3)-1):
            for j in range(int(b/3)-1):
                disc(c, 'Shield vent', (x-(int(a/3)-2)*1.5+i*3, y-(int(b/3)-2)*1.5+j*3, z+2.82), .5, .06, 'void', axis='z', N=10)
    x, y, a, b = layout.PROCESSOR
    chip(x, y, a, b, 1.5)
    chip(x, y, a-4, b-4, 2.1, 'nickel', 1)
    for x, y, a, b in layout.MEMORY:
        chip(x, y, a, b, 1.2)
        disc(c, 'Pin one', (x-a/2+1.1, y+b/2-1.1, z+1.22), .35, .05, 'ink', axis='z', N=10)
    for x, y, a, b in layout.REGULATORS:
        chip(x, y, a, b, 1.2)
        for i in range(6):
            for q in (-1, 1):
                block(c, 'Lead', (x-2.25+i*.9, y+q*3.4, z+.2), .4, 1, .4, .08, 'steel', n=1)
    for x, y, a, b in layout.INDUCTORS:
        chip(x, y, a, b, 3.2, 'gunmetal', 1, .4)
        disc(c, 'Core', (x, y, z+3.22), 1.9, .08, 'chip', axis='z', N=24)
    for x, y, r in layout.CANS:
        disc(c, 'Capacitor can', (x, y, z+3), r-.4, 5.4, 'foil', axis='z', N=32, e=.45)
        block(c, 'Capacitor base', (x, y, z+.4), r*2, r*2, .8, .8, 'chip', n=2)
        prism(c, 'Polarity', [(x+(r-.5)*cos(t), y+(r-.5)*sin(t)) for t in (radians(-50+i*10) for i in range(11))], z+5.66, z+5.74, 'chip', 'z')
    for x, y, d in layout.SMALL:
        a, b = (1, 1.7) if d else (1.7, 1)
        block(c, 'Ceramic capacitor', (x, y, z+.45), a, b, .9, .1, 'ceramiccap', n=1)
        for q in (-1, 1):
            block(c, 'End cap', (x+(0 if d else q*.72), y+(q*.72 if d else 0), z+.46), a*(1.05 if d else .3), b*(.3 if d else 1.05), .95, .05, 'steel', n=1)
    # Connectors along the rear edge line up with the ports in the deck
    block(c, 'USB receptacle', (0, 35.2, z+1.7), 9, 8, 3.3, 1.4, 'steel', bevel=.3, n=4)
    for x in (-24, 24):
        block(c, 'Jack body', (x, 34.4, z+2.6), 8, 9.4, 5.2, .5, 'chip', bevel=.3, n=1)
        disc(c, 'Jack barrel', (x, 39.6, z+2.6), 2.8, 2.4, 'steel', N=28, e=.2)
    for x in (-46, 46):
        block(c, 'Ribbon connector', (x, 34 if x < 0 else -32, z+1), 4, 8, 2, .3, 'bisque', bevel=.15, n=1)
    for x, y in ((-45.5, -34.5), (45.5, -34.5), (-45.5, 34.5), (45.5, 34.5)):
        ring(c, 'Ground ring', 1.4, 2.6, z-.02, .1, 'gold', p=(x, y, 0), axis='z', N=28)
        disc(c, 'Mounting bore', (x, y, z+.04), 1.4, .06, 'void', axis='z', N=20)
    text(c, 'VESPER', (-3, -33, z+.02), 3.4, 'ink', 'top', font, depth=.05)


def cells():
    c = Component('Cells', (0, 0, 12))
    for x in (-50, 42):
        w, h = 82, 58
        block(c, 'Pouch', (x, -4, 12.2), w, h, 5, 3, 'foil', bevel=1.5, n=4, steps=4)
        block(c, 'Seal', (x, -4, 10.6), w+4, h+1, .4, 1.5, 'foil', n=3)
        block(c, 'Tape', (x, -4, 12.2), 12, h+.5, 5.16, 3, 'kapton', bevel=1.4, n=4)
        block(c, 'Protection board', (x, 28.4, 12), 34, 6, 1, .5, 'pcb')
        for i in range(5):
            block(c, 'Cell part', (x-12+i*6, 28.4, 12.9), 3, 2, .9, .1, 'chip', n=1)
        for q, m in ((-1, 'vermilion'), (1, 'elastomer')):
            block(c, 'Tab', (x+q*11, 26, 12), 5, 5, .3, .3, 'nickel', n=1)
            tube(c, 'Lead', [(x+q*3, 31, 12.4), (x+q*3, 33.4, 12.8), (x*.72+q*2, 36, 13), (x*.42+q*2, 36.6, 13.2), (x*.3+q*2, 34.5, 14)], .8, m, n=8)


def ballast(font):
    c = Component('Ballast', (CX, 0, 7))
    us, vs = [-88+i*200/16 for i in range(17)], [-34+i*17 for i in range(5)]
    perforated(c, 'Counterweight', lambda u, v, s: (u, v, 8.8 if s else 5.2), us, vs,
               lambda i, j: (.62, .72, 4) if not (5 <= i <= 10 and 1 <= j <= 2) and (i+j) % 2 else None, 'brass', seg=16)
    text(c, 'VESPER', (CX, 0, 8.86), 13, 'graphite', 'top', font, depth=.12)
    for x in (-82, 106):
        for y in (-25.5, 25.5):
            disc(c, 'Bolt', (x, y, 9.3), 2.7, 1.6, 'steel', axis='z', N=28, e=.3)
            disc(c, 'Bolt socket', (x, y, 10.12), 1.3, .1, 'void', axis='z', N=6)


def keel():
    c = Component('Keel', (CX, 0, 6))
    outer = [contour(231, 97, 38.6, 10.4), contour(236, 102, 41.4, 10.4), contour(237, 103, 42, 9.6), contour(237, 103, 42, 6), contour(235, 101, 41, 4.4), contour(232, 98, 39.6, 3.6)]
    inner = [contour(228, 94, 37.4, 4.8), contour(229, 95, 38, 5.2), contour(230, 96, 38.2, 9.8)]
    tub(c, 'Keel', outer, inner, 'gunmetal', split=34)
    for i in range(11):
        block(c, 'Floor rib', (-78+i*18, 0, 4.95), 1.2, 84, .5, .2, 'gunmetal', n=1)
    for x, y in ((-80, -30), (-80, 30), (104, 28), (-18, -42), (42, -42), (-18, 42), (42, 42)):
        disc(c, 'Boss', (x, y, 7.4), 3.6, 5, 'gunmetal', axis='z', N=24, e=.3)
        disc(c, 'Boss bore', (x, y, 9.92), 1.5, .08, 'void', axis='z', N=16)


def foot(font):
    c = Component('Foot', (CX, 0, 2))
    block(c, 'Foot', (CX, 0, 2), 227, 95, 3.6, 38, 'elastomer', bevel=1, n=14)
    for k in range(5):
        w = 10+k*8
        ringlike(c, 'Tread', 220-w*2, 88-w*1.6 if 88-w*1.6 > 14 else 14, max(6, 36-w*.8), 0, .25, 1.6, 'elastomer')
    for x, y in ((-80, -30), (-80, 30), (104, 28), (-18, -38), (42, -38), (-18, 38), (42, 38)):
        disc(c, 'Foot screw', (x, y, .5), 2.4, .5, 'steel', axis='z', N=24, e=.15)
        disc(c, 'Foot screw socket', (x, y, .22), 1.1, .08, 'void', axis='z', N=6)
