"""Modelling kit for Vesper. Everything is authored in millimetres.

Blender axes: +X right, -Y front, +Z up. The acoustic ring turns around Y.
A component is one rigid part of the exploded view. Every solid belongs to a
component and carries one material; export joins them per material.
"""
import bpy, bmesh, json, time
from contextlib import contextmanager
from math import sin, cos, pi, radians, sqrt, atan2, hypot
from mathutils import Vector as V, Matrix
from mathutils.bvhtree import BVHTree

MM = .001
START = time.time()
Z = 148                      # height of the ring axis
C = (0, 0, Z)
components = {}
materials = {}
frame = [Matrix.Identity(4)]

# name: (sRGB, metallic, roughness, emission)
PALETTE = {
    'porcelain':   ('ece7dc', 0, .24, 0),
    'bisque':      ('b9b3a6', 0, .62, 0),
    'graphite':    ('2c2f33', .72, .36, 0),
    'gunmetal':    ('6d6e70', .92, .30, 0),
    'steel':       ('b4b6b8', 1, .24, 0),
    'titanium':    ('b9b3aa', 1, .25, 0),
    'titaniumback':('6a6056', 1, .40, 0),
    'nickel':      ('c9c3b6', 1, .17, 0),
    'brass':       ('c39a5c', 1, .24, 0),
    'copper':      ('c46f45', 1, .27, 0),
    'gold':        ('dcb067', 1, .22, 0),
    'elastomer':   ('17181b', 0, .62, 0),
    'felt':        ('0b0c0e', 0, .95, 0),
    'void':        ('040506', 0, .90, 0),
    'spider':      ('a8622a', 0, .78, 0),
    'kapton':      ('b3641c', 0, .30, 0),
    'pcb':         ('10201f', .10, .42, 0),
    'chip':        ('131416', 0, .48, 0),
    'ceramiccap':  ('a98f6d', 0, .50, 0),
    'foil':        ('c8cacc', .9, .34, 0),
    'ink':         ('dcd8cb', .1, .50, 0),
    'vermilion':   ('e2502a', 0, .36, 0),
    'amber':       ('ff8a2a', 0, .30, 1),
    'led':         ('ffd9a0', 0, .30, 1),
}


def srgb(h):
    return [(x/255/12.92 if x <= 10 else ((x/255+.055)/1.055)**2.4) for x in bytes.fromhex(h)]


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.length_unit = 'MILLIMETERS'
    bpy.context.preferences.filepaths.save_version = 0
    for name, (col, metal, rough, emit) in PALETTE.items():
        m = bpy.data.materials.new(name)
        rgb = srgb(col)+[1.]
        m.diffuse_color = rgb
        m.metallic, m.roughness = metal, rough
        m.use_nodes = True
        n = m.node_tree.nodes.get('Principled BSDF')
        for k, v in (('Base Color', rgb), ('Metallic', metal), ('Roughness', rough),
                     ('Emission Color', rgb), ('Emission Strength', emit)):
            n.inputs[k].default_value = v
        materials[name] = m


class Component:
    def __init__(self, name, pivot=(0, 0, 0)):
        self.name, self.pivot = name, V(pivot)
        self.empty = bpy.data.objects.new(name, None)
        self.empty.empty_display_size = .006
        self.empty.location = self.pivot*MM
        bpy.context.scene.collection.objects.link(self.empty)
        self.parts = []
        components[name] = self


@contextmanager
def at(m):
    """Place everything created inside the block with matrix m (mm)."""
    frame.append(frame[-1] @ m)
    try:
        yield
    finally:
        frame.pop()


def move(x, y, z):
    return Matrix.Translation(V((x, y, z)))


def turn(deg, axis='Z'):
    return Matrix.Rotation(radians(deg), 4, axis)


def around(i, n, r, offset=0):
    """Local frame on the ring: +X points outwards, +Y stays on the ring axis."""
    a = 360*i/n+offset
    return move(*C) @ turn(-a, 'Y') @ move(r, 0, 0)


def obj(c, name, verts, faces, mat, split=38, smooth=True, weld=True, uv=None):
    m = frame[-1]
    me = bpy.data.meshes.new(name)
    me.from_pydata([((m @ V(v))-c.pivot)*MM for v in verts], [], faces)
    me.materials.append(materials[mat])
    bm = bmesh.new()
    bm.from_mesh(me)
    if weld:
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-6)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.normal_update()
    if smooth:
        limit = radians(split)
        for f in bm.faces:
            f.smooth = True
        for e in bm.edges:
            if len(e.link_faces) == 2 and e.calc_face_angle(0) > limit:
                e.smooth = False
    if uv:
        layer = bm.loops.layers.uv.new('UVMap')
        for f in bm.faces:
            for l in f.loops:
                l[layer].uv = uv(V(l.vert.co)/MM+c.pivot)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.parent = c.empty
    c.parts.append(o)
    return o


def sweep(c, name, rows, mat, loop=False, caps=(True, True), **k):
    l, n, f = len(rows[0]), len(rows), []
    for j in range(n if loop else n-1):
        a, b = j*l, ((j+1) % n)*l
        for i in range(l):
            q = (i+1) % l
            f.append((a+i, a+q, b+q, b+i))
    if not loop:
        if caps[0]:
            f.append(tuple(range(l)))
        if caps[1]:
            f.append(tuple(range((n-1)*l, n*l)))
    return obj(c, name, [v for r in rows for v in r], f, mat, **k)


def rect(w, h, r, n=5):
    r = min(r, w/2-1e-4, h/2-1e-4)
    return [(sx*(w/2-r)+r*cos(a), sy*(h/2-r)+r*sin(a))
            for j, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1)))
            for i in range(n+1) for a in ((j+i/n)*pi/2,)]


def block(c, name, p, w, h, d, r, mat, axis='z', bevel=0, n=5, steps=3, **k):
    """Rounded prism. w and h span the profile, d runs along the axis."""
    if bevel:
        q = [(bevel*sin(i*pi/2/steps), bevel*(1-cos(i*pi/2/steps))) for i in range(steps+1)]
        layers = [(-d/2+bevel-z, t) for z, t in reversed(q)]+[(d/2-bevel+z, t) for z, t in q]
    else:
        layers = [(-d/2, 0), (d/2, 0)]
    put = {'z': lambda x, y, z: (x, y, z), 'y': lambda x, y, z: (x, z, y), 'x': lambda x, y, z: (z, x, y)}[axis]
    rows = [[V(p)+V(put(x, y, z)) for x, y in rect(w-2*t, h-2*t, max(r-t, .01), n)] for z, t in layers]
    return sweep(c, name, rows, mat, **k)


def lathe(c, name, prof, mat, p=C, axis='y', N=160, split=30, **k):
    """Closed (radius, height) profile turned around an axis through p."""
    put = {'y': lambda r, d, a: (r*cos(a), d, r*sin(a)), 'z': lambda r, d, a: (r*cos(a), r*sin(a), d),
           'x': lambda r, d, a: (d, r*cos(a), r*sin(a))}[axis]
    rows = [[V(p)+V(put(r, d, i*2*pi/N)) for r, d in prof] for i in range(N)]
    return sweep(c, name, rows, mat, loop=True, split=split, **k)


def ring(c, name, r, R, y, d, mat, p=C, axis='y', N=160, e=0, **k):
    """Rectangular ring from y to y+d, with an optional edge chamfer e."""
    if e:
        prof = [(r+e, y), (R-e, y), (R, y+e), (R, y+d-e), (R-e, y+d), (r+e, y+d), (r, y+d-e), (r, y+e)]
    else:
        prof = [(r, y), (R, y), (R, y+d), (r, y+d)]
    return lathe(c, name, prof, mat, p, axis, N, **k)


def disc(c, name, p, r, d, mat, axis='y', N=48, e=0, **k):
    put = {'y': lambda x, y, z: (x, z, y), 'z': lambda x, y, z: (x, y, z), 'x': lambda x, y, z: (z, x, y)}[axis]
    lay = [(-d/2, e), (-d/2+e, 0), (d/2-e, 0), (d/2, e)] if e else [(-d/2, 0), (d/2, 0)]
    rows = [[V(p)+V(put((r-t)*cos(a), (r-t)*sin(a), z)) for a in (i*2*pi/N for i in range(N))] for z, t in lay]
    return sweep(c, name, rows, mat, **k)


def tube(c, name, path, r, mat, n=8, closed=False, **k):
    """Round wire along a polyline, using a minimally twisting frame."""
    path = [V(p) for p in path]
    m = len(path)
    rows, nrm = [], None
    for i, p in enumerate(path):
        a = path[i-1] if (i or closed) else p
        b = path[(i+1) % m] if (i < m-1 or closed) else p
        t = (b-a).normalized()
        if nrm is None:
            nrm = t.orthogonal().normalized()
        nrm = (nrm-t*nrm.dot(t)).normalized()
        bi = t.cross(nrm)
        rows.append([p+nrm*r*cos(j*2*pi/n)+bi*r*sin(j*2*pi/n) for j in range(n)])
    return sweep(c, name, rows, mat, loop=closed, split=60, **k)


def helix(r, y0, y1, turns, per=36, axis='y', p=C, phase=0):
    n = int(turns*per)
    out = []
    for i in range(n+1):
        a, h = phase+2*pi*turns*i/n, y0+(y1-y0)*i/n
        out.append(V(p)+V({'y': (r*cos(a), h, r*sin(a)), 'z': (r*cos(a), r*sin(a), h),
                           'x': (h, r*cos(a), r*sin(a))}[axis]))
    return out


def prism(c, name, outline, d0, d1, mat, axis='y', p=(0, 0, 0), bevel=0, **k):
    """Extrude any 2D outline between d0 and d1."""
    put = {'y': lambda x, y, z: (x, z, y), 'z': lambda x, y, z: (x, y, z), 'x': lambda x, y, z: (z, x, y)}[axis]
    return sweep(c, name, [[V(p)+V(put(x, y, d)) for x, y in outline] for d in (d0, d1)], mat, **k)


def gear(teeth, module, a0=0, a1=360, hub=0, steps=1):
    """2D outline of a spur gear, or of a toothed sector when a1-a0 < 360."""
    R = teeth*module/2
    full = a1-a0 >= 360
    count = teeth if full else round(teeth*(a1-a0)/360)
    pts = []
    for i in range(count):
        a = radians(a0)+2*pi*i/teeth
        w = 2*pi/teeth
        for u, r in ((.04, R-1.2*module), (.21, R-1.2*module), (.31, R), (.40, R+module*.92),
                     (.60, R+module*.92), (.69, R), (.79, R-1.2*module), (.96, R-1.2*module)):
            pts.append((r*cos(a+u*w), r*sin(a+u*w)))
    if not full:
        for i in range(13):
            a = radians(a1+(a0-a1)*i/12)
            pts.append((hub*cos(a), hub*sin(a)))
    return pts


def perforated(c, name, mapping, us, vs, hole, mat, seg=16, split=32, close=(True, True), **k):
    """Plate with one opening per cell. mapping(u, v, side) gives the two faces.

    hole(i, j) returns (half_u, half_v, squareness) as fractions of the cell or None.
    """
    verts, faces = [], []

    def add(u, v, s):
        verts.append(mapping(u, v, s))
        return len(verts)-1
    nu, nv = len(us)-1, len(vs)-1
    for i in range(nu):
        for j in range(nv):
            u0, u1, v0, v1 = us[i], us[i+1], vs[j], vs[j+1]
            um, vm, hu, hv = (u0+u1)/2, (v0+v1)/2, (u1-u0)/2, (v1-v0)/2
            h = hole(i, j)
            edge = [[], []]
            inner = [[], []]
            for q in range(seg):
                a = (q+.5)*2*pi/seg
                x, y = cos(a), sin(a)
                m = 1/max(abs(x), abs(y))
                for s in (0, 1):
                    edge[s].append(add(um+hu*x*m, vm+hv*y*m, s))
                    if h:
                        p = h[2]
                        g = (abs(x)**p+abs(y)**p)**(-1/p)
                        inner[s].append(add(um+hu*h[0]*x*g, vm+hv*h[1]*y*g, s))
            corners = [[add(um+hu*sx, vm+hv*sy, s) for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1))] for s in (0, 1)]
            for q in range(seg):
                r = (q+1) % seg
                corner = None
                if (q+1) % (seg//4) == seg//8:
                    corner = ((q+1)//(seg//4)) % 4
                for s in (0, 1):
                    e = [edge[s][q]]+([corners[s][corner]] if corner is not None else [])+[edge[s][r]]
                    if h:
                        faces.append(tuple(e+[inner[s][r], inner[s][q]]))
                if h:
                    faces.append((inner[0][q], inner[0][r], inner[1][r], inner[1][q]))
            if not h:
                for s in (0, 1):
                    loop = []
                    for q in range(seg):
                        loop.append(edge[s][q])
                        if (q+1) % (seg//4) == seg//8:
                            loop.append(corners[s][((q+1)//(seg//4)) % 4])
                    faces.append(tuple(loop))
            # Walls on the outer border of the plate.
            for side, test in ((0, i == nu-1 and close[0]), (1, j == nv-1 and close[1]),
                               (2, i == 0 and close[0]), (3, j == 0 and close[1])):
                if test:
                    q0 = side*seg//4-seg//8
                    run = [[], []]
                    for s in (0, 1):
                        run[s] = [corners[s][(side+3) % 4]]+[edge[s][(q0+t) % seg] for t in range(seg//4)]+[corners[s][side % 4]]
                    for t in range(len(run[0])-1):
                        faces.append((run[0][t], run[0][t+1], run[1][t+1], run[1][t]))
    return obj(c, name, verts, faces, mat, split=split, **k)


def screw(c, length=9, head=1.7, shaft=.95, hh=1.1, mat='steel', pitch=.42, thread=True):
    """Six-lobe machine screw. Head sits at y=0 facing -Y, shaft runs to +Y."""
    O = (0, 0, 0)
    lobe = lambda r: [(r*(1+.16*cos(6*a))*cos(a), r*(1+.16*cos(6*a))*sin(a)) for a in (i*2*pi/36 for i in range(36))]
    circle = lambda r: [(r*cos(a), r*sin(a)) for a in (i*2*pi/36 for i in range(36))]
    rows = [(circle(shaft), hh), (circle(head), hh), (circle(head), .28), (circle(head-.28), 0),
            (lobe(head*.5), 0), (lobe(head*.46), hh*.72)]
    sweep(c, 'Screw head', [[(x, y, z) for x, z in o] for o, y in rows], mat, split=30)
    core = shaft*.82 if thread else shaft
    disc(c, 'Screw shaft', (0, hh+(length-hh)/2, 0), core, length-hh, mat, N=16, e=.12)
    if thread:
        turns = (length-hh-.8)/pitch
        tube(c, 'Thread', helix(core, hh+.4, length-.4, turns, 14, 'y', O), shaft-core+.05, mat, n=4)


def text(c, body, p, size, mat, face='front', font=None, spacing=1.0, depth=.12, align='CENTER'):
    cu = bpy.data.curves.new('Engraving', 'FONT')
    cu.body, cu.align_x, cu.align_y = body, align, 'CENTER'
    cu.size, cu.space_character = size, spacing
    cu.resolution_u = 4
    cu.extrude = depth/2
    if font:
        cu.font = bpy.data.fonts.load(font, check_existing=True)
    o = bpy.data.objects.new('Mark', cu)
    bpy.context.scene.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o, do_unlink=True)
    R = {'front': turn(90, 'X'), 'rear': turn(180, 'Z') @ turn(90, 'X'), 'top': Matrix.Identity(4),
         'bottom': turn(180, 'X')}[face]
    me.transform(R)
    verts = [v.co+V(p) for v in me.vertices]
    faces = [tuple(f.vertices) for f in me.polygons]
    bpy.data.meshes.remove(me)
    return obj(c, body, verts, faces, mat, smooth=False)


def bake_occlusion(c, rays=18, reach=16):
    """Local occlusion in vertex colour. It travels with the part when it explodes."""
    verts, polys = [], []
    for o in c.parts:
        k = len(verts)
        verts.extend(v.co.copy() for v in o.data.vertices)
        polys.extend([k+i for i in f.vertices] for f in o.data.polygons)
    tree = BVHTree.FromPolygons(verts, polys)
    dirs = []
    for i in range(rays):
        z = (i+.5)*2/rays-1
        a = i*2.39996323
        dirs.append(V((cos(a)*sqrt(1-z*z), sin(a)*sqrt(1-z*z), z)))
    reach *= MM
    cast = tree.ray_cast
    for o in c.parts:
        me = o.data
        layer = me.color_attributes.new(name='Occlusion', type='BYTE_COLOR', domain='POINT')
        me.color_attributes.active_color = layer
        out = [1.]*(len(me.vertices)*4)
        for v in me.vertices:
            n = v.normal
            start = v.co+n*.00008
            total = hit = 0
            for d in dirs:
                w = d.dot(n)
                if w < .05:
                    continue
                total += w
                t = cast(start, d, reach)[3]
                if t is not None:
                    hit += w*(1-t/reach)
            k = 1-.9*hit/total if total else 1
            out[v.index*4:v.index*4+3] = (k, k, k)
        layer.data.foreach_set('color', out)


def join_by_material(c):
    groups = {}
    for o in c.parts:
        groups.setdefault(o.data.materials[0].name, []).append(o)
    c.parts = []
    for mat, objects in groups.items():
        if any(o.data.uv_layers for o in objects):
            for o in objects:
                if not o.data.uv_layers:
                    o.data.uv_layers.new(name='UVMap')
        if len(objects) > 1:
            with bpy.context.temp_override(active_object=objects[0], selected_editable_objects=objects,
                                           selected_objects=objects):
                bpy.ops.object.join()
        o = objects[0]
        o.name = o.data.name = c.name+'.'+mat
        c.parts.append(o)


def report():
    total = 0
    for c in components.values():
        t = sum(sum(len(f.vertices)-2 for f in o.data.polygons) for o in c.parts)
        total += t
        print('PART %-16s %7d tris %3d materials' % (c.name, t, len({o.data.materials[0].name for o in c.parts})))
    print('TOTAL %d tris, %.1fs' % (total, time.time()-START))


def export(path):
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=False,
                              export_animations=False, export_vertex_color='ACTIVE',
                              export_all_vertex_colors=False, export_tangents=False,
                              export_cameras=False, export_lights=False)
