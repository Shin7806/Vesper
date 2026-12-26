"""The acoustic ring: everything that stacks along the ring axis, front to back."""
from kit import *
import layout


def pleats(c):
    """120 titanium folds. The crease curves through radius and depth."""
    n, rad = 120, 30
    wave = ((0, 0), (.045, .05), (.25, .5), (.455, .95), (.5, 1), (.545, .95), (.75, .5), (.955, .05))
    grid = []
    for i in range(n):
        for u, w in wave:
            col = []
            for j in range(rad+1):
                t = j/rad
                swirl = .17*t-.06*t*t
                a = 2*pi*(i+u)/n+swirl
                r = 47.5+32*t
                bow = sin(pi*min(1, max(0, t)))
                col.append((r*cos(a), -23.2+5.2*bow+w*(.55+4.1*bow**.62), Z+r*sin(a)))
            grid.append(col)
    m = len(grid)
    for name, mat, pick in (('Fold', 'titanium', (0, 1, 2, 3)), ('Fold return', 'titaniumback', (4, 5, 6, 7))):
        verts, faces = [], []
        for i in range(m):
            if i % 8 not in pick:
                continue
            k = len(verts)
            verts.extend(grid[i]+grid[(i+1) % m])
            faces.extend((k+j, k+j+1, k+rad+2+j, k+rad+1+j) for j in range(rad))
        obj(c, name, verts, faces, mat, split=70)


def coin_edge(c, name, r, depth, y0, y1, count, mat, p=C):
    rows = []
    for i in range(count*4):
        a = 2*pi*i/(count*4)
        k = r+(0, depth, depth, 0)[i % 4]
        rows.append([V(p)+V((q*cos(a), y, q*sin(a))) for q, y in
                     ((r-1, y0), (r-.2, y0), (k, y0+.5), (k, y1-.5), (r-.2, y1), (r-1, y1))])
    sweep(c, name, rows, mat, loop=True, split=24)


def screw_ring(name, n, r, y, rear=False, offset=0):
    c = Component(name, C)
    for i in range(n):
        with at(around(i, n, r, offset) @ move(0, y, 0) @ (turn(180, 'Z') if rear else turn(0))):
            screw(c, 11, 1.75, .95, 1.15)
    return c


def seats(c, n, r, y, offset=0, sign=-1):
    for i in range(n):
        with at(around(i, n, r, offset) @ move(0, y, 0)):
            disc(c, 'Bore', (0, sign*.02, 0), 1.95, .12, 'void', N=24)
            ring(c, 'Countersink', 1.95, 2.35, -.12, .24, 'steel', (0, 0, 0), N=24)


def transducer(c):
    """Local frame: +X points outwards through the wall of the waveguide."""
    O = (0, 0, 0)
    k = dict(p=O, axis='x', N=36)
    lathe(c, 'Can', [(3.2, 38.6), (4.25, 38.6), (4.25, 43.4), (4.7, 43.6), (4.7, 44.4), (4.2, 44.7), (4.2, 48.2), (3.8, 48.7), (3.2, 48.7)], 'steel', **k)
    lathe(c, 'Seat', [(3.35, 36.9), (3.7, 36.45), (4.5, 36.45), (4.75, 36.8), (4.75, 37.5), (3.35, 37.5)], 'brass', **k)
    dome = [(3.3*sin(i*pi/16), 37.5-.95*cos(i*pi/16)+.35*sin(i*pi/8)) for i in range(9)]
    lathe(c, 'Dome', [(max(r, .02), d) for r, d in dome]+[(3.3, 38.6), (.02, 38.6)], 'titanium', split=50, **k)
    lathe(c, 'Phase plug', [(.02, 36.1), (.5, 36.35), (.85, 37), (.02, 37)], 'gunmetal', **k)
    for a in (0, 120, 240):
        with at(turn(a, 'X')):
            block(c, 'Arm', (36.72, 2.1, 0), .28, 2.8, .34, .1, 'gunmetal', n=1)
    lathe(c, 'Terminal board', [(.02, 48.4), (3.6, 48.4), (3.6, 49), (.02, 49)], 'pcb', **k)
    for y in (-1.5, 1.5):
        disc(c, 'Terminal', (49.5, y, 0), .55, 1.1, 'gold', axis='x', N=10, e=.12)


def build(font):
    # ---- Bezel -------------------------------------------------------------
    c = Component('Bezel', C)
    lathe(c, 'Front bezel', [(80.4, -21.6), (80.4, -26.6), (81.4, -28.2), (82.6, -28.7), (87.6, -28.7), (89, -28.1), (89.6, -26.6),
                             (89.6, -20.4), (90.6, -19.8), (90.6, -18.2), (85, -18.2), (84.4, -19), (84.4, -21.6)], 'graphite', N=256)
    coin_edge(c, 'Coin edge', 89.9, .75, -25.9, -20.7, 220, 'gunmetal')
    ring(c, 'Diamond-cut lip', 81.1, 82.1, -28.86, .5, 'steel', N=256, e=.12)
    ring(c, 'Outer lip', 88.4, 88.9, -28.66, .5, 'steel', N=256, e=.1)
    ring(c, 'Gasket', 80.6, 84.2, -21.7, 1.1, 'elastomer')
    seats(c, 12, 85.2, -28.7, 15)
    for i in range(72):
        with at(around(i, 72, 87.45)):
            block(c, 'Minute mark', (0, -28.72, 0), .9 if i % 6 else 1.3, .24, .1, .1, 'ink', 'y', n=1)

    screw_ring('ScrewsFront', 12, 85.2, -29.05, offset=15)

    # ---- Diaphragm ---------------------------------------------------------
    c = Component('Diaphragm', C)
    pleats(c)
    lathe(c, 'Rim', [(78.6, -24.4), (79.2, -24.9), (80.2, -24.9), (80.2, -21.7), (78.6, -21.7)], 'brass', N=256)
    lathe(c, 'Throat', [(39.4, -18), (39.4, -26), (40.2, -27.7), (41.6, -28.6), (45.6, -28.6), (47.4, -27.6), (48.6, -25.4), (48.6, -21),
                        (47.4, -20), (45, -20), (44, -18)], 'graphite', N=200)
    ring(c, 'Throat polish', 40.9, 42.2, -28.75, .5, 'steel', N=200, e=.14)
    ring(c, 'Throat line', 44.7, 45.15, -28.72, .4, 'brass', N=200)
    for i in range(48):
        with at(around(i, 48, 47.2)):
            disc(c, 'Rivet', (0, -27.75, 0), .34, .5, 'brass', N=10, e=.1)

    # ---- Suspension --------------------------------------------------------
    c = Component('Surround', C)
    rows, N = [], 288
    for i in range(N):
        a = 2*pi*i/N
        amp = 3.9+.22*cos(a*72)
        prof = [(71.6, -17.2), (73.4, -17.2)]
        prof += [(77.4-4*cos(t), -17.2-amp*sin(t)) for t in (pi*k/12 for k in range(1, 12))]
        prof += [(81.4, -17.2), (83.6, -17.2), (83.6, -16.5), (81, -16.5)]
        prof += [(77.4+3.35*cos(t), -16.6-(amp-.7)*sin(t)) for t in (pi*k/12 for k in range(1, 12))]
        prof += [(73.6, -16.5), (71.6, -16.5)]
        rows.append([(C[0]+r*cos(a), y, Z+r*sin(a)) for r, y in prof])
    sweep(c, 'Roll', rows, 'elastomer', loop=True, split=50)
    ring(c, 'Clamp ring', 82, 84.2, -16.4, 1.4, 'gunmetal', e=.2)
    for i in range(24):
        with at(around(i, 24, 83.1, 7.5)):
            disc(c, 'Clamp pin', (0, -17.4, 0), .5, .5, 'steel', N=12, e=.1)

    # ---- Voice coil --------------------------------------------------------
    c = Component('Coil', C)
    us = [2*pi*i/36 for i in range(37)]
    tubemap = lambda r0, r1: (lambda u, v, s: ((r1 if s else r0)*cos(u), v, Z+(r1 if s else r0)*sin(u)))
    perforated(c, 'Former', tubemap(61.5, 61.95), us, [-17.5, -12.4], lambda i, j: (.34, .5, 2), 'kapton', seg=16, close=(False, True))
    ring(c, 'Former skirt', 61.5, 61.95, -12.4, 11.6, 'kapton', N=144)
    tube(c, 'Winding', helix(62.3, -10.8, -1.6, 27, 88), .172, 'copper', n=5)
    for y in (-11.4, -1.3):
        ring(c, 'Collar', 61.9, 63, y, .4, 'nickel', N=144)
    for s in (-1, 1):
        with at(move(*C) @ turn(-90+s*16, 'Y')):
            path = [(62.4, -11.2, 0), (63.5, -13, .2), (66, -14.4, .7), (69.4, -13.4, 0), (72.4, -11.4, -.5), (75.4, -11.6, 0)]
            fine = []
            for i in range(len(path)-1):
                p0, p1, p2, p3 = (V(path[max(0, min(len(path)-1, i+q))]) for q in (-1, 0, 1, 2))
                for q in range(8):
                    t = q/8
                    fine.append(.5*((2*p1)+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t**3))
            tube(c, 'Tinsel lead', fine, .55, 'copper', n=8)
            block(c, 'Solder tab', (77, -11.6, 0), 4.4, 2.6, .5, .5, 'gold', 'y')

    # ---- Spider ------------------------------------------------------------
    c = Component('Spider', C)
    wave = lambda r: -13.6+1.25*sin((r-50.5)*2*pi/4.1)*min(1, (r-49)/3, (79.5-r)/3)
    rr = [49.6+29.4*i/44 for i in range(45)]
    lathe(c, 'Corrugation', [(r, wave(r)-.18) for r in rr]+[(r, wave(r)+.18) for r in reversed(rr)], 'spider', N=180, split=60)
    ring(c, 'Inner collar', 48.6, 51, -14.2, 1.2, 'bisque', e=.2)
    ring(c, 'Outer collar', 78, 81, -14.3, 1.5, 'bisque', e=.2)

    # ---- Magnets -----------------------------------------------------------
    c = Component('Magnets', C)
    for i in range(24):
        a0, a1 = 2*pi*i/24+.014, 2*pi*(i+1)/24-.014
        rows = []
        for k, t in ((0, .8), (0.0, .25), (.02, 0), (.25, 0), (.5, 0), (.75, 0), (.98, 0), (1, .25), (1, .8)):
            a = a0+(a1-a0)*k
            rows.append([((70.6+x)*cos(a), -4.5+y, Z+(70.6+x)*sin(a)) for x, y in rect(11.6-2*t, 9-2*t, .9, 3)])
        sweep(c, 'Segment', rows, 'nickel', split=28)
        with at(around(i, 24, 70.6, 7.5)):
            disc(c, 'Pole mark', (0, -9.03, 0), .85, .1, 'vermilion' if i % 2 else 'ink', N=16)
    lathe(c, 'Pole piece', [(52.4, 1), (52.4, -7.4), (53.4, -8.6), (59.6, -8.6), (60.6, -7.6), (60.6, 1)], 'steel', N=180)
    perforated(c, 'Back plate', lambda u, v, s: (v*cos(u), 3.6 if s else 1, Z+v*sin(u)), [2*pi*i/36 for i in range(37)], [61.4, 66, 78.6],
               lambda i, j: (.5, .5, 2) if j == 0 else None, 'steel', seg=16, close=(False, True))
    ring(c, 'Plate land', 52.4, 61.4, 1, 2.6, 'steel', N=180)

    # ---- Emitters ----------------------------------------------------------
    c = Component('Emitters', C)
    cells = [2*pi*(i-.5)/24 for i in range(25)]
    perforated(c, 'Waveguide', tubemap(37, 43), cells, [-6.6, 6.6], lambda i, j: (.86, .72, 2), 'gunmetal', seg=24, close=(False, True))
    for s in (-1, 1):
        lathe(c, 'Barrel', [(37, s*6.6), (43, s*6.6), (43, s*9), (42, s*9.6), (42, s*11), (43, s*11.6), (43, s*13.4), (42, s*14), (42, s*15.4), (43, s*16),
                            (43, s*18), (45.6, s*18.4), (45.6, s*21), (44.8, s*21.6), (38, s*21.6), (37, s*20.8)], 'gunmetal', N=180)
        ring(c, 'Flange polish', 39.6, 40.4, s*21.6-(.16 if s > 0 else .24), .4, 'steel', e=.1)
        ring(c, 'Damping line', 36.72, 37.2, s*13-.6, 1.2, 'brass')
        for i in range(24):
            with at(around(i, 24, 0, 7.5)):
                disc(c, 'Set screw', (36.98, s*4.6, 0), .55, .2, 'steel', axis='x', N=12)
        for i in range(48):
            with at(around(i, 48, 0)):
                block(c, 'Horn slot', (36.96, s*16.6, 0), 3.6, .9, .16, .4, 'void', 'x', n=3)
    for i in range(24):
        with at(around(i, 24, 0)):
            transducer(c)

    # ---- Flex circuit ------------------------------------------------------
    c = Component('Flex', C)
    perforated(c, 'Kapton', tubemap(49.9, 50.15), cells, [-6.6, 6.6], lambda i, j: (.24, .47, 2), 'kapton', seg=16, close=(False, True))
    for y in (-5.8, -5.1, -4.4, 4.2, 4.9, 5.6):
        ring(c, 'Track', 50.1, 50.24, y, .3, 'copper', N=144)
    for i in range(24):
        with at(around(i, 24, 0)):
            for y in (-1.5, 1.5):
                lathe(c, 'Land', [(.65, 50.1), (1.2, 50.1), (1.2, 50.32), (.65, 50.32)], 'gold', p=(0, y, 0), axis='x', N=20)
            for z in (-3.4, 3.4):
                block(c, 'Damping resistor', (50.55, z*.1, z), 1.9, 1, .7, .1, 'chip', 'x', n=1)
                block(c, 'Resistor end', (50.55, z*.1+1.0, z), .35, 1.04, .72, .05, 'steel', 'x', n=1)
                block(c, 'Resistor end', (50.55, z*.1-1.0, z), .35, 1.04, .72, .05, 'steel', 'x', n=1)
    with at(move(*C) @ turn(90, 'Y')):
        tail = [(50.1, 5.5), (50.6, 7), (52.5, 8.4), (56, 8.8), (60, 7.6), (63.5, 6.6), (68, 6.5)]
        sweep(c, 'Tail', [[(x+dx, y, z) for dx, z in ((0, -6), (0, 6), (.22, 6), (.22, -6))] for x, y in tail], 'kapton', split=60)
        for z in range(-5, 6):
            sweep(c, 'Tail track', [[(x+.25, y-.06, z+q) for q in (-.2, .2)]+[(x+.25, y+.02, z+.2), (x+.25, y+.02, z-.2)] for x, y in tail], 'copper', split=60)
        block(c, 'Stiffener', (68, 6.4, 0), 4, 13, .5, .3, 'chip', 'y')

    # ---- Housing -----------------------------------------------------------
    c = Component('Housing', C)
    us48 = [2*pi*i/48 for i in range(49)]
    perforated(c, 'Vented barrel', tubemap(84, 91.2), us48, [-11.5, 11.5], lambda i, j: (.55, .82, 6), 'graphite', seg=24, close=(False, True))
    for s in (-1, 1):
        lathe(c, 'Flange', [(82, s*18.8), (89.4, s*18.8), (91.6, s*17.4), (92.2, s*16.4), (92.2, s*13.6), (91.2, s*12.9), (91.2, s*11.5), (84, s*11.5), (82.6, s*13)],
              'graphite', N=256)
        ring(c, 'Turned line', 91, 92.45, s*15-.35, .7, 'steel', N=256, e=.12)
        ring(c, 'Channel', 84.6, 85.2, s*18.8-(.1 if s > 0 else .2), .3, 'void', N=200)
        for i in range(12):
            with at(around(i, 12, 85.2, 15)):
                disc(c, 'Threaded bore', (0, s*18.84, 0), 1.05, .12, 'void', N=20)
                ring(c, 'Insert', 1.05, 1.7, s*18.84-.08, .16, 'brass', (0, 0, 0), N=20)
    for i in range(192):
        with at(around(i, 192, 82.2)):
            block(c, 'Fin', (0, 0, 0), 3.4, .5, 21, .2, 'copper', 'y', n=1)
    ring(c, 'Fin collar', 80.4, 81, -11, 22, 'copper', N=192)

    # ---- Logic board -------------------------------------------------------
    c = Component('Logic', C)
    uv = lambda p: (p.x/160+.5, (p.z-Z)/160+.5)
    perforated(c, 'Annular board', lambda u, v, s: (v*cos(u), 9.6 if s else 8, Z+v*sin(u)), [2*pi*(i-.5)/24 for i in range(25)], [49.6, 75.4, 79.4],
               lambda i, j: (.17, .42, 2) if j == 1 and i % 3 == 0 else None, 'pcb', seg=16, close=(False, True), uv=uv)
    for i in range(24):
        with at(around(i, 24, 0)):
            r = layout.DRIVER_R
            block(c, 'Driver', (r, 7.35, 0), 5.2, 5.2, 1.1, .15, 'chip', 'y', bevel=.12, n=1, steps=1)
            disc(c, 'Pin one', (r-1.9, 6.79, -1.9), .28, .06, 'ink', N=10)
            for q in range(7):
                for s in (-1, 1):
                    block(c, 'Lead', (r+s*2.95, 7.82, -2.1+q*.7), .9, .34, .3, .08, 'steel', 'y', n=1)
            for x, z in layout.CAPS:
                block(c, 'Ceramic capacitor', (x, 7.55, z), .9, 1.0, .85, .1, 'ceramiccap', 'y', n=1)
                for s in (-1, 1):
                    block(c, 'Capacitor end', (x, 7.55, z+s*.72), .94, .44, .9, .08, 'steel', 'y', n=1)
            disc(c, 'Output pad', (53.4, 7.96, 0), 1.15, .14, 'gold', N=20)
    for i in range(12):
        with at(around(i, 12, 0, 7.5)):
            if i in layout.INDUCTOR:
                block(c, 'Inductor', (71, 6.5, 0), 6, 6, 3, .8, 'gunmetal', 'y', bevel=.35, n=3)
                disc(c, 'Inductor core', (71, 4.96, 0), 2, .1, 'chip', N=24)
            elif i in layout.ELECTROLYTIC:
                disc(c, 'Capacitor can', (71, 5.6, 0), 2.6, 4.6, 'foil', N=28, e=.35)
                disc(c, 'Capacitor base', (71, 7.7, 0), 3, .6, 'chip', N=8)
                block(c, 'Polarity mark', (72.6, 3.26, 0), 1.5, 3, .06, .3, 'chip', 'y', n=1)
    with at(move(*C) @ turn(90, 'Y')):
        block(c, 'Signal processor', (60, 7, 0), 13, 13, 1.7, .3, 'chip', 'y', bevel=.2, n=2)
        block(c, 'Heat lid', (60, 5.95, 0), 9.6, 9.6, .5, 1, 'nickel', 'y', bevel=.18, n=3)
        block(c, 'Connector', (68.4, 7, 0), 3.4, 14, 2, .3, 'bisque', 'y', n=2)
        for q in range(13):
            block(c, 'Contact', (66.4, 7.7, -5.4+q*.9), 1, .4, .3, .06, 'gold', 'y', n=1)
        block(c, 'Oscillator', (60, 7.3, 10.6), 3.2, 2.4, 1.2, .4, 'steel', 'y', bevel=.15, n=2)
    text(c, 'VESPER / 01', (0, 7.95, Z+77.4), 1.9, 'ink', font=font, depth=.06)

    # ---- Heat spreader -----------------------------------------------------
    c = Component('Spreader', C)
    perforated(c, 'Copper plate', lambda u, v, s: (v*cos(u), 11.7 if s else 10.6, Z+v*sin(u)), [2*pi*i/36 for i in range(37)], [50.4, 57.5, 64.5, 79],
               lambda i, j: (.5, .62, 3) if j == 1 else None, 'copper', seg=16, close=(False, True))
    for i in range(96):
        with at(around(i, 96, 71.4)):
            block(c, 'Radial fin', (0, 13.7, 0), 13, .55, 4, .25, 'copper', 'y', n=1)
    a = [radians(96+348*i/120) for i in range(121)]
    tube(c, 'Heat pipe', [(68.4*cos(q), 9.3, Z+68.4*sin(q)) for q in a], 1.45, 'nickel', n=12)
    for i in range(8):
        with at(around(i, 8, 68.4, 22.5)):
            block(c, 'Pipe clip', (0, 8.5, 0), 6.4, 4, .8, .6, 'steel', 'y', bevel=.2, n=2)
            for s in (-1, 1):
                block(c, 'Clip leg', (s*2.6, 9.6, 0), 1.2, 4, 2, .3, 'steel', 'y', n=1)

    # ---- Rear plate --------------------------------------------------------
    c = Component('RearPlate', C)
    lathe(c, 'Rear frame', [(38, 21.8), (40, 16.4), (47, 16.4), (47, 22.4), (81, 22.4), (81, 16.4), (88.6, 16.4), (88.6, 18.9), (90.8, 19.2), (90.8, 22.4), (89.6, 24.6),
                            (87.4, 25.9), (82.6, 25.9), (81, 24.4), (81, 23.6), (47, 23.6), (47, 25), (45.8, 25.9), (40.4, 25.9), (38, 24)], 'graphite', N=256)
    ring(c, 'Dust cloth', 46.8, 81.2, 23.55, .2, 'felt')
    for i in range(108):
        rows = []
        for q in range(9):
            t = q/8
            r, a = 46.4+35*t, 2*pi*i/108+.30*t-.10*t*t
            w = .30+.16*t
            rows.append([(r*cos(a)-z*sin(a), y, Z+r*sin(a)+z*cos(a)) for z, y in ((-w, 23.5), (w, 23.5), (w, 25.1), (w*.4, 25.5), (-w*.4, 25.5), (-w, 25.1))])
        sweep(c, 'Grille blade', rows, 'gunmetal', split=30)
    for r in (59, 70):
        ring(c, 'Tie ring', r, r+.7, 23.9, .9, 'gunmetal', N=200)
    for r in (43, 82.9):
        ring(c, 'Turned line', r, r+.6, 25.75, .35, 'steel', N=220, e=.1)
    seats(c, 12, 85.2, 25.9, 15, 1)
    words = 'ACOUSTIC FIELD INSTRUMENT'
    for i, ch in enumerate(words):
        if ch != ' ':
            a = 90+(i-(len(words)-1)/2)*2.05
            with at(move(*C) @ turn(-a+90, 'Y')):
                text(c, ch, (0, 25.98, 87.9), 1.7, 'ink', 'rear', font, depth=.1)

    screw_ring('ScrewsRear', 12, 85.2, 26.25, rear=True, offset=15)
