"""The two crescents and their hinges. Left ends at 87 degrees, right at 65."""
from kit import *

START_DEG = -46.5


def smooth(a, b, x):
    t = max(0, min(1, (x-a)/(b-a)))
    return t*t*(3-2*t)


def smin(a, b, k):
    return (a+b-sqrt((a-b)**2+k*k))/2


def build(font):
    for s, end, key in ((-1, 87, 'L'), (1, 65, 'R')):
        side(s, end, key)


def side(s, end, key):
    X, Y = s*66, s*3.4
    P = (X, Y, 50)

    def section(deg):
        t = (max(-56, min(deg, end))+56)/(end+56)
        q = max(0, sin(pi*t))**.83
        return 105-6*q, 13+23*q-4*t, 46+26*q-12*t

    def loc(a, r, y):
        return (s*r*cos(radians(a)), Y+y, Z+r*sin(radians(a)))

    def crown(sec, x, y):
        inner, w, d = sec
        return inner+w/2+x+1.9*(1-(2*y/d)**2), y*(1+.043*(1-(2*x/w)**2))

    def cavity(a):
        return smooth(START_DEG+1, START_DEG+9, a)*(1-smooth(end-13, end-4, a))

    def opening(a):
        inner, w, d = section(a)
        return max(.5, (d/2-7)*max(.02, cavity(a)))

    def along(c, name, mat, profile, a0, a1, n, **k):
        rows = []
        for i in range(n+1):
            a = a0+(a1-a0)*i/n
            rows.append([loc(a, r, y) for r, y in profile(a)])
        return sweep(c, name, rows, mat, **k)

    # The light seam: a slot with round ends, straight from S0 to S1
    S0, S1, CAP = -32.4, end-14.8, .78

    def corner(a):
        # Corner radius. It gives way along the seam so the face always has a flat wide enough for the slot
        w = section(a)[1]
        near = smooth(-41, -34, a)*(1-smooth(end-13.4, end-4, a))
        return smin(10, (w-(.07*w+(4.2-.07*w)*near))/2, near+1e-6)

    def seam_centre(a):
        w = section(a)[1]
        lo = corner(a)-w/2
        return -smin(-lo, .11*w+1.5, 1)+1.5

    # ---- Porcelain ---------------------------------------------------------
    c = Component('Porcelain_'+key, P)
    TH = 2.7

    def skin(a, t):
        sec = section(a)
        inner, w, d = sec
        W, D = w-2*t, d-2*t
        R0 = corner(a)
        R = max(R0-t, .5)
        cav = max(.015, cavity(a))
        beyond = max(S0-a, a-S1, 0)/CAP      # 0 along the straight part, 1 at the tip of the round end
        g = 1.5 if beyond <= 1 else 0
        flat = w/2-R0
        half = min(1.5*sqrt(max(1-beyond**2, 0)) if g else 1.5, flat*.9)
        mid = max(half-flat, min(flat-half, seam_centre(a)))
        lip = min(.35, half*.6)
        o = max(.012, (d/2-7)*cavity(a))      # closes to a point, not a slit
        pts = [(-W/2, -o), (-W/2, -o-(D/2-R-o)*.5)] if D/2-R > o else [(-W/2, -o), (-W/2, -o)]
        arc = lambda cx, cy, a0: [(cx+R*cos(a0+pi/2*i/8), cy+R*sin(a0+pi/2*i/8)) for i in range(9)]
        pts += arc(-W/2+R, -D/2+R, pi)
        pts += [(mid-half, -D/2), (mid-half+lip, -D/2+g), (mid+half-lip, -D/2+g), (mid+half, -D/2)]
        pts += arc(W/2-R, -D/2+R, 1.5*pi)
        pts += [(W/2, (-D/2+R)*(1-2*i/10)) for i in range(1, 10)]
        pts += arc(W/2-R, D/2-R, 0)
        pts += arc(-W/2+R, D/2-R, pi/2)
        pts += [(-W/2, o+(D/2-R-o)*.5), (-W/2, o)] if D/2-R > o else [(-W/2, o), (-W/2, o)]
        # hollow side, collapsing to nothing towards both ends
        hx, hy = (W-2*TH)*cav, (D/2-TH)*cav
        r = max(min(R-1.5, hx/2-.01, hy-.01), .005)
        bx = -W/2+TH
        hole = lambda cx, cy, a0: [(cx+r*cos(a0+pi/2*i/5), cy+r*sin(a0+pi/2*i/5)) for i in range(6)]
        pts += [(bx, min(o, hy))]
        ins = hole(bx+r, hy-r, pi/2)[::-1]+hole(bx+hx-r, hy-r, 0)[::-1]+hole(bx+hx-r, -hy+r, 1.5*pi)[::-1]+hole(bx+r, -hy+r, pi)[::-1]
        pts += ins+[(bx, -min(o, hy))]
        return [crown(sec, x, y) for x, y in pts]
    N, rows = 128, []
    cap = [CAP*sin(pi/2*i/6) for i in range(6)]+[CAP*.9995, CAP*1.002]
    slot = [S0-q for q in cap]+[S1+q for q in cap]
    layers = [(START_DEG+(end-1.4-START_DEG)*i/N, 0) for i in range(N+1)]
    layers = sorted([(a, t) for a, t in layers if min(abs(a-q) for q in slot) > .12]+[(q, 0) for q in slot])
    for k in range(1, 7):
        h = k*pi/14
        layers.insert(0, (START_DEG-3.6*sin(h)*.5, 3.6*(1-cos(h))))
        layers.append((end-1.4+3.6*sin(h)*.5, 3.6*(1-cos(h))))
    for a, t in layers:
        rows.append([loc(a, r, y) for r, y in skin(a, t)])
    sweep(c, 'Porcelain', rows, 'porcelain', split=44)
    # Unglazed touch pad set into the tip
    inner, w, d = section(end)
    sweep(c, 'Bisque tip', [[loc(a, inner+w/2+1.2+x, y) for x, y in rect((w-5.4)*k, (d-14)*k, 1.8, 5)]
                            for a, k in ((end-1, 1), (end+.42, 1), (end+.5, .93))], 'bisque')
    # Nineteen side ports, each a dark well with a raised lip
    for i in range(19):
        a = -11.5+i*1.52
        inner, w, d = section(a)
        face = lambda y: inner+w+1.9*(1-(2*y/d)**2)
        n = 9
        for name, mat, half, y1, lift in (('Port lip', 'bisque', .40, 8.1, .06), ('Port', 'void', .27, 7.6, .11)):
            sweep(c, name, [[loc(a+q*half*(1 if j not in (0, n-1) else .55), face(-y1+2*y1*j/(n-1))+z, -y1+2*y1*j/(n-1))
                             for q, z in ((-1, -.6), (1, -.6), (1, lift), (-1, lift))] for j in range(n)], mat, split=50)

    # ---- Spine -------------------------------------------------------------
    c = Component('Spine_'+key, P)
    a0, a1 = START_DEG+7, end-13
    cells = 17
    ticks = [a0+(a1-a0)*i/cells for i in range(cells+1)]

    def web(u, v, side):
        inner, w, d = section(u)
        x = 7.4+(1.9 if side else 0)
        return loc(u, inner+x, v*(opening(u)-2.4))
    perforated(c, 'Web', web, ticks, [-1, 1], lambda i, j: (.72, .66, 4), 'graphite', seg=24)
    for a in ticks:
        inner, w, d = section(a)
        o = opening(a)
        deep = max(4, w-9)
        def frame_pt(k):
            q = k*2*pi/40
            p = 5
            g = (abs(cos(q))**p+abs(sin(q))**p)**(-1/p)
            return g*cos(q), g*sin(q)
        loop = []
        for k in range(40):
            x, y = frame_pt(k)
            R0, H0 = inner+5+deep/2, o-1.8
            row = []
            for da, f in ((-.32, 1), (.32, 1), (.32, .80), (-.32, .80)):
                fx = deep/2*(1 if f == 1 else max(.3, 1-2.4/deep*1.6))
                fy = H0*(1 if f == 1 else max(.3, 1-3.2/H0))
                row.append(loc(a+da, R0+x*fx, y*fy))
            loop.append(row)
        sweep(c, 'Former', loop, 'gunmetal', loop=True, split=40)
    for q in (-1, 1):
        along(c, 'Stringer', 'gunmetal', lambda a: [(section(a)[0]+section(a)[1]*.60+x, q*(opening(a)-3.2)+y) for x, y in rect(1.6, 1.6, .4, 2)], a0, a1, 60)
    for i in range(cells):
        a = (ticks[i]+ticks[i+1])/2
        for q in (-1, 1):
            with at(move(*loc(ticks[i]+.9, section(ticks[i])[0]+7.1, q*(opening(ticks[i])-4.6))) @ turn(-(ticks[i] if s > 0 else 180-ticks[i]), 'Y')):
                disc(c, 'Rivet', (0, 0, 0), .75, .8, 'steel', axis='x', N=12, e=.15)

    # ---- Baffle ------------------------------------------------------------
    c = Component('Baffle_'+key, P)
    count = 74 if s < 0 else 62
    us = [a0-3+(a1-a0+7)*i/count for i in range(count+1)]

    def skinmap(u, v, side):
        sec = section(u)
        r, y = crown(sec, -sec[1]/2+(2.3 if side else .9), v*(opening(u)-.9))
        return loc(u, r, y)
    vs = [-1, -.79, -.58, -.37, -.17, .17, .37, .58, .79, 1]
    perforated(c, 'Perforated baffle', skinmap, us, vs, lambda i, j: None if j == 4 else (.62, .60, 2), 'graphite', seg=8, split=40)
    for q in (-1, 1):
        along(c, 'Reed', 'brass', lambda a: [crown(section(a), -section(a)[1]/2+.75+x, q*.17*(opening(a)-.9)+q*.7+y) for x, y in rect(.7, .8, .2, 2)], a0-1, a1+2, 90)

    # ---- Light guide -------------------------------------------------------
    c = Component('Guide_'+key, P)

    def seam(a, h, b, lift):
        inner, w, d = section(a)
        return [crown((inner, w, d), seam_centre(a)+x, -d/2+1.05+y-lift) for x, y in rect(h, b, .35, 3)]
    along(c, 'Seam guide', 'amber', lambda a: seam(a, 1.5, 1.2, .35), S0+.1, S1-.1, 110)
    along(c, 'Seam trough', 'chip', lambda a: seam(a, 2.3, .3, -.30), S0-.62, S1+.62, 110)
    along(c, 'Pilot guide', 'amber', lambda a: [crown(section(a), -section(a)[1]/2+.7+x, y) for x, y in rect(1.3, 1.7, .4, 3)], a0+2, a1-2, 110)
    along(c, 'Pilot diffuser', 'ink', lambda a: [crown(section(a), -section(a)[1]/2+2.4+x, y) for x, y in rect(1.4, 3.4, .5, 3)], a0+1, a1-1, 90)
    along(c, 'Light strip', 'kapton', lambda a: [crown(section(a), -section(a)[1]/2+4.4+x, y) for x, y in rect(.35, 6.2, .1, 1)], a0, a1, 80)
    for q in (-2.4, 2.4):
        along(c, 'Strip track', 'copper', lambda a: [crown(section(a), -section(a)[1]/2+4.16+x, q+y) for x, y in rect(.1, .7, .02, 1)], a0+.5, a1-.5, 80)
    for i in range(36):
        a = a0+1.5+(a1-a0-3)*i/35
        with at(move(*loc(a, section(a)[0]+1.9+4.0, 0)) @ turn(-(a if s > 0 else 180-a), 'Y')):
            block(c, 'Package', (0, 0, 0), 2.8, 2, .9, .2, 'bisque', 'x', n=1)
            block(c, 'Die', (-.5, 0, 0), 1.8, 1.3, .1, .3, 'led', 'x', n=2)

    # ---- Hinge -------------------------------------------------------------
    c = Component('Hinge_'+key, P)
    for q in (-1, 1):
        yy = sorted((q*17.2, q*24))
        lathe(c, 'Knuckle', [(9.2, yy[0]), (14.2, yy[0]), (15, yy[0]+.8), (15, yy[1]-.8), (14.2, yy[1]), (9.2, yy[1])], 'graphite', p=(X, Y, 50), N=96)
        ring(c, 'Knuckle line', 12.2, 12.7, q*24-.1, .2, 'steel', p=(X, Y, 50), N=80)
        # Arm from the barrel to the socket that holds the porcelain
        arm = []
        for a, r in ((-43.4, 104.6), (-43.4, 121), (-49.5, 122.5)):
            x, _, z = loc(a, r, 0)
            arm.append((x-X, z-50))
        arc = [(14.6*cos(radians(t)), 14.6*sin(radians(t))) for t in range(0, 181, 12)]
        pts = [arm[0], arm[1], arm[2]]
        hull = convex([(x, z) for x, z in arc]+pts)
        prism(c, 'Arm', hull, *sorted((q*17.5, q*23.6)), 'graphite', p=(X, Y, 50), split=30)

    def socket(a, grow, y_in):
        inner, w, d = section(a)
        return [crown((inner, w, d), x, y) for x, y in rect(w+grow*2, d+grow*2, min(w*.465, 10)+grow, 8)]
    along(c, 'Socket', 'graphite', lambda a: socket(a, 1.3, 0), -48.2, -43.6, 8)
    along(c, 'Socket line', 'steel', lambda a: socket(a, 1.55, 0), -44.6, -44.1, 2)
    prism(c, 'Drive gear', gear(30, .9), -7.4, 7.4, 'brass', p=(X, Y, 50), split=24)
    for q in (-1, 1):
        ring(c, 'Gear cheek', 9, 11.4, q*7.4-(0 if q > 0 else .7), .7, 'steel', p=(X, Y, 50), N=72)
        for i in range(6):
            a = i*pi/3
            disc(c, 'Gear pin', (X+10.2*cos(a), Y+q*8.0, 50+10.2*sin(a)), .7, .5, 'graphite', N=12)
    ring(c, 'Sleeve', 7.4, 9.2, -23.8, 47.6, 'gunmetal', p=(X, Y, 50), N=64)

    # ---- Axle, bearings and spring ----------------------------------------
    c = Component('Axle_'+key, P)
    O = (X, Y, 50)
    disc(c, 'Shaft', O, 4, 62, 'steel', N=40, e=.6)
    for q in (-1, 1):
        y0 = q*20.6
        ring(c, 'Outer race', 7.9, 9.1, y0-2.4, 4.8, 'steel', p=O, N=64, e=.3)
        ring(c, 'Inner race', 4, 5.4, y0-2.4, 4.8, 'steel', p=O, N=64, e=.3)
        ring(c, 'Cage', 6.3, 7, y0-1.9, .7, 'brass', p=O, N=64)
        for i in range(10):
            a = i*pi/5
            ball(c, (X+6.65*cos(a), Y+y0, 50+6.65*sin(a)), 1.28, 'nickel')
        lathe(c, 'End cap', [(.05, q*30.2), (9.4, q*30.2), (10.8, q*29.4), (11.4, q*28), (11.4, q*25.2), (10.6, q*24.4), (.05, q*24.4)], 'gunmetal', p=O, N=96)
        lathe(c, 'Cap insert', [(2.7, q*30.6), (6.6, q*30.6), (7, q*30.2), (7, q*29.6), (2.7, q*29.6)], 'graphite', p=O, N=72)
        ring(c, 'Cap line', 8.2, 8.7, q*30.2-.1, .2, 'steel', p=O, N=72)
        hexa = [(2.7*cos(i*pi/3), 2.7*sin(i*pi/3)) for i in range(6)]
        prism(c, 'Hex socket', hexa, q*29.7, q*29.9, 'void', p=O)
        tube(c, 'Torsion spring', helix(5.7, q*9, q*16.6, 5.2, 40, 'y', O), .62, 'steel', n=8)


def ball(c, p, r, mat, n=12):
    rows = [[(p[0]+max(r*sin(t), .004)*cos(a), p[1]+r*cos(t), p[2]+max(r*sin(t), .004)*sin(a)) for a in (2*pi*i/n for i in range(n))]
            for t in (pi*j/8 for j in range(9))]
    sweep(c, 'Ball', rows, mat, split=80)


def convex(points):
    points = sorted(set((round(x, 5), round(y, 5)) for x, y in points))
    cross = lambda o, a, b: (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0])
    out = []
    for seq in (points, points[::-1]):
        part = []
        for p in seq:
            while len(part) > 1 and cross(part[-2], part[-1], p) <= 0:
                part.pop()
            part.append(p)
        out += part[:-1]
    return out
