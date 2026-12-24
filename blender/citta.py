"""Attrezzi comuni ai due luoghi: rilievo delle facciate, pezzi del kit, cottura della luce, esportazione.

Sistema del gioco: x a destra, y in alto, z verso chi guarda. In Blender (x, y, z) -> (x, -z, y)."""
import bpy, sys, os, json, math
import numpy as np
from mathutils.geometry import delaunay_2d_cdt
from mathutils import Vector

QUI = os.path.dirname(os.path.abspath(__file__)); RAD = os.path.dirname(QUI)
sys.path.insert(0, os.path.join(QUI, 'foto'))
TEX = os.path.join(RAD, '.cache', 'tex'); COTTO = os.path.join(RAD, '.cache', 'cotto')
os.makedirs(COTTO, exist_ok=True)

def in_blender(p): p = np.asarray(p, float); return np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)

# --- rilievo di una facciata ------------------------------------------------------------------------------------
def _poli(f, u0, u1, h, n=12):
    t, a, b, c, d = f[:5]
    if t == 'a' and (a < u0 - 1e-6 or c > u1 + 1e-6):      # arco tagliato dal bordo (facciate specchiate)
        r = (c - a) / 2; y = d - r; b = max(b, 0); P = [(a, b), (c, b)] + [(a + r + r * math.cos(q), y + r * math.sin(q)) for q in np.linspace(0, math.pi, 2 * n + 1)]; out = []
        for x, z in P:
            x = min(max(x, u0), u1)
            if not out or math.hypot(x - out[-1][0], z - out[-1][1]) > 1e-4: out.append((x, z))
        return out
    a, c = max(a, u0), min(c, u1); b, d = max(b, 0), min(d, h)
    if c - a < .02 or d - b < .02: return None
    if t == 'a':
        r = (c - a) / 2; y = d - r
        if y <= b: y = b + .01
        return [(a, b), (c, b)] + [(a + r + r * math.cos(q), y + (d - y) * math.sin(q)) for q in np.linspace(0, math.pi, n + 1)]
    if t == 't': return [(a, b), (c, b), ((a + c) / 2, d)]
    return [(a, b), (c, b), (c, d), (a, d)]

def _dentro(pol, x, y):
    s = False; j = len(pol) - 1
    for i in range(len(pol)):
        (xi, yi), (xj, yj) = pol[i], pol[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi: s = not s
        j = i
    return s

def rilievo(forme, u0, u1, h):
    """-> pos (u, v, d), uv (metri nella facciata), nor, tri, fronte (bool per vertice), uvl (dove leggere la luce cotta)"""
    poli = []; pann = []
    for f in forme:
        q = _poli(f, u0, u1, h)
        if q is None: continue
        if f[0] == 'p': poli.append((q, -.22)); pann.append(f)
        else: poli.append((q, f[5]))
    vv = [(u0, 0), (u1, 0), (u1, h), (u0, h)]; ee = [(0, 1), (1, 2), (2, 3), (3, 0)]
    for q, _ in poli:
        k = len(vv); vv += q; ee += [(k + i, k + (i + 1) % len(q)) for i in range(len(q))]
    V, E, F, *_ = delaunay_2d_cdt([Vector(p) for p in vv], ee, [], 0, 1e-4)
    V = np.array([(p.x, p.y) for p in V]); pos, uv, nor, tri, fr = [], [], [], [], []; mem = {}
    dep = []
    for f in F:
        c = V[list(f)].mean(0); d = 0.
        for q, z in poli:
            if _dentro(q, c[0], c[1]): d = z
        dep.append(d)
    def ver(i, d):
        k = (i, round(d, 4))
        if k not in mem:
            mem[k] = len(pos); pos.append((V[i][0], V[i][1], d)); uv.append(tuple(V[i])); nor.append((0, 0, 1)); fr.append(True)
        return mem[k]
    lati = {}
    for f, d in zip(F, dep):
        f = list(f); a = V[f]
        if (a[1][0] - a[0][0]) * (a[2][1] - a[0][1]) - (a[1][1] - a[0][1]) * (a[2][0] - a[0][0]) < 0: f = f[::-1]
        for i in range(1, len(f) - 1): tri.append((ver(f[0], d), ver(f[i], d), ver(f[i + 1], d)))
        for i in range(len(f)): lati.setdefault((min(f[i], f[(i + 1) % len(f)]), max(f[i], f[(i + 1) % len(f)])), []).append((d, f[i], f[(i + 1) % len(f)]))
    def lato(i, j, da, db, dentro):
        # parete fra profondità da (alta) e db (bassa); `dentro` = direzione verso il lato alto
        n = -np.array(dentro); k = len(pos); D = np.array(dentro)
        # la pietra gira nello spessore: la foto si srotola dallo spigolo verso l'interno della cornice
        for (q, d) in ((i, da), (j, da), (j, db), (i, db)):
            s = D * (.012 + min(abs(da - d), .2)); pos.append((V[q][0], V[q][1], d)); uv.append((V[q][0] + s[0], V[q][1] + s[1])); nor.append((n[0], n[1], 0)); fr.append(False)
        a, b, c = np.array(pos[k]), np.array(pos[k + 1]), np.array(pos[k + 2])
        ok = np.cross(b - a, c - a) @ np.array([n[0], n[1], 0]) > 0
        tri.extend([(k, k + 1, k + 2), (k, k + 2, k + 3)] if ok else [(k, k + 2, k + 1), (k, k + 3, k + 2)])
    for (i, j), l in lati.items():
        e = V[j] - V[i]; L = np.hypot(*e)
        if L < 1e-5: continue
        if len(l) == 2 and abs(l[0][0] - l[1][0]) > .004:
            alto = max(l, key=lambda q: q[0]); basso = min(l, key=lambda q: q[0])
            e = V[alto[2]] - V[alto[1]]; sx = np.array([-e[1], e[0]]) / np.hypot(*e)     # triangoli antiorari: l'interno sta a sinistra
            lato(i, j, alto[0], basso[0], sx)
        elif len(l) == 1 and l[0][0] > .004:
            e = V[l[0][2]] - V[l[0][1]]; sx = np.array([-e[1], e[0]]) / np.hypot(*e); lato(i, j, l[0][0], 0, sx)
    luce = {}
    for f in pann:
        _, a, b, c, d, vb = f; k = len(pos); dz = .46 * (d - vb) + .05
        n = np.array([0, dz, d - vb]); n = n / np.hypot(*n[1:])
        for (x, y, z, w) in ((a, vb + (d - vb) * .1, dz, vb), (c, vb + (d - vb) * .1, dz, vb), (c, d, .02, d), (a, d, .02, d)):
            pos.append((x, y, z)); uv.append((x, w)); nor.append(tuple(n)); fr.append(False); luce[len(pos) - 1] = (a + (x - a) * .9 + .05 * (c - a), min(h - .05, d + .12))
        tri.extend([(k, k + 1, k + 2), (k, k + 2, k + 3)])
    uvl = np.array(uv, float)
    for i, f in enumerate(fr):          # gli spessori leggono la luce appena fuori dallo spigolo, sul lato alto
        if not f and i not in luce: uvl[i] = np.array(pos[i][:2]) - np.array(nor[i][:2]) * .04
    for i, q in luce.items(): uvl[i] = q
    return np.array(pos), np.array(uv), np.array(nor), np.array(tri), np.array(fr), uvl

# --- pezzi del kit: mesh a vertici separati, un solo atlante -----------------------------------------------------
class Kit:
    """raccoglie quadrilateri con coordinate d'atlante; `zone` = nome -> (x0, y0, x1, y1) in 0..1 (y verso l'alto)"""
    def __init__(s, zone): s.z = zone; s.p, s.t, s.n, s.f = [], [], [], []
    def quad(s, a, b, c, d, zona, uv=((0, 0), (1, 0), (1, 1), (0, 1)), n=None):
        k = len(s.p); q = [np.asarray(x, float) for x in (a, b, c, d)]
        if n is None: n = np.cross(q[1] - q[0], q[3] - q[0]); n = n / (np.linalg.norm(n) + 1e-12)
        x0, y0, x1, y1 = s.z[zona]
        for v, (tu, tv) in zip(q, uv): s.p.append(v); s.t.append((x0 + (x1 - x0) * tu, y0 + (y1 - y0) * tv)); s.n.append(n)
        g = np.cross(q[1] - q[0], q[2] - q[0]) + np.cross(q[2] - q[0], q[3] - q[0])        # se la normale chiesta guarda dall'altra parte si gira la faccia, o la luce si cuocerebbe sul retro
        s.f += [(k, k + 2, k + 1), (k, k + 3, k + 2)] if g @ n < 0 else [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    def scatola(s, o, ex, ey, ez, zona, facce='frblud', uv=None):
        """o = angolo; ex, ey, ez = spigoli (vettori)"""
        o, ex, ey, ez = (np.asarray(v, float) for v in (o, ex, ey, ez)); g = uv or ((0, 0), (1, 0), (1, 1), (0, 1))
        F = dict(f=(o + ez, o + ez + ex, o + ez + ex + ey, o + ez + ey), b=(o + ex, o, o + ey, o + ex + ey), r=(o + ex + ez, o + ex, o + ex + ey, o + ex + ey + ez),
                 l=(o, o + ez, o + ez + ey, o + ey), u=(o + ey + ez, o + ey + ez + ex, o + ey + ex, o + ey), d=(o, o + ex, o + ex + ez, o + ez))
        mancino = np.dot(np.cross(ex, ey), ez) < 0          # spigoli dati alla rovescia: si gira ogni faccia, o la luce si cuocerebbe dall'interno
        for q in facce: s.quad(*(F[q][::-1] if mancino else F[q]), zona, g[::-1] if mancino else g)
    def tubo(s, punti, r, zona, n=6, chiuso=False):
        pt = [np.asarray(p, float) for p in punti]; anelli = []
        for i, p in enumerate(pt):
            t = (pt[min(i + 1, len(pt) - 1)] - pt[max(i - 1, 0)]); t = t / (np.linalg.norm(t) + 1e-9)
            a = np.cross(t, [0, 1, 0] if abs(t[1]) < .9 else [1, 0, 0]); a = a / np.linalg.norm(a); b = np.cross(t, a)
            rr = r[i] if hasattr(r, '__len__') else r
            anelli.append([p + rr * (math.cos(q) * a + math.sin(q) * b) for q in np.linspace(0, 2 * math.pi, n, endpoint=False)])
        for i in range(len(pt) - 1):
            for j in range(n):
                q = (anelli[i][j], anelli[i][(j + 1) % n], anelli[i + 1][(j + 1) % n], anelli[i + 1][j]); m = sum(q) / 4 - (pt[i] + pt[i + 1]) / 2
                nn = np.cross(q[1] - q[0], q[3] - q[0]); g = ((j / n, i / (len(pt) - 1)), ((j + 1) / n, i / (len(pt) - 1)), ((j + 1) / n, (i + 1) / (len(pt) - 1)), (j / n, (i + 1) / (len(pt) - 1)))
                if nn @ m < 0: q = q[::-1]; g = g[::-1]
                s.quad(*q, zona, g)
    def aggiungi(s, altro, M=None, T=(0, 0, 0)):
        k = len(s.p); M = np.eye(3) if M is None else np.asarray(M, float)
        s.p += [M @ p + T for p in altro.p]; s.n += [M @ n for n in altro.n]; s.t += altro.t
        inv = np.linalg.det(M) < 0; s.f += [(a + k, c + k, b + k) if inv else (a + k, b + k, c + k) for a, b, c in altro.f]

# --- Blender -----------------------------------------------------------------------------------------------------
def pulisci():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA'):
        try:
            p.compute_device_type = t; p.get_devices()
            if any(d.type == t for d in p.devices): break
        except Exception: pass
    for d in p.devices: d.use = d.type != 'CPU'
    s.cycles.device = 'GPU'; s.view_settings.view_transform = 'Standard'
    return s

def immagine(p, dati=False):
    i = bpy.data.images.load(p, check_existing=True); i.colorspace_settings.name = 'Non-Color' if dati else 'sRGB'; return i

def materiale(nome, img=None, colore=(.5, .5, .5), uv='uv', emetti=False, tile=None):
    m = bpy.data.materials.new(nome); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeEmission' if emetti else 'ShaderNodeBsdfDiffuse'); nt.links.new(b.outputs[0], o.inputs[0])
    if img:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = immagine(img) if isinstance(img, str) else img; q = nt.nodes.new('ShaderNodeUVMap'); q.uv_map = uv
        nt.links.new(q.outputs[0], t.inputs[0]); nt.links.new(t.outputs[0], b.inputs[0])
    else: b.inputs[0].default_value = (*colore, 1)
    return m

def oggetto(nome, pos, tri, uv=None, uv2=None, nor=None, mats=None, idx=None):
    """pos in coordinate di gioco"""
    me = bpy.data.meshes.new(nome); P = in_blender(pos).astype(np.float32); tri = np.asarray(tri, np.int32); n = len(tri)
    me.vertices.add(len(P)); me.vertices.foreach_set('co', P.ravel()); me.loops.add(n * 3); me.loops.foreach_set('vertex_index', tri.ravel())
    me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(n, dtype=np.int32) * 3); me.polygons.foreach_set('loop_total', np.full(n, 3, np.int32))
    for k, q in (('uv', uv), ('luce', uv2)):
        if q is not None: l = me.uv_layers.new(name=k); l.data.foreach_set('uv', np.asarray(q, np.float32)[tri.ravel()].ravel())
    for m in mats or []: me.materials.append(m)
    if idx is not None: me.polygons.foreach_set('material_index', np.asarray(idx, np.int32))
    me.update(calc_edges=True); me.validate(clean_customdata=False)
    if nor is not None: me.normals_split_custom_set_from_vertices(in_blender(nor).astype(np.float32).tolist())
    o = bpy.data.objects.new(nome, me); bpy.context.scene.collection.objects.link(o); return o

def sole_cielo(S, forza=4.2, cielo=(.42, .62, 1.0), k=1.0, ampiezza=.6, sole=(1.0, .87, .68)):
    """S = direzione verso il sole nel gioco. Il cielo è un gradiente: più chiaro all'orizzonte e attorno al sole."""
    d = bpy.data.lights.new('sole', 'SUN'); d.energy = forza; d.angle = math.radians(ampiezza); d.color = sole
    o = bpy.data.objects.new('sole', d); bpy.context.scene.collection.objects.link(o); o.rotation_euler = Vector(in_blender(S)).to_track_quat('Z', 'Y').to_euler()
    w = bpy.data.worlds.new('cielo'); bpy.context.scene.world = w; w.use_nodes = True; nt = w.node_tree; bg = next(n for n in nt.nodes if n.type == 'BACKGROUND')
    g = nt.nodes.new('ShaderNodeTexCoord'); sx = nt.nodes.new('ShaderNodeSeparateXYZ'); r = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(g.outputs['Generated'], sx.inputs[0]); nt.links.new(sx.outputs[2], r.inputs[0])
    c = np.array(cielo); e = r.color_ramp.elements; e[0].position = 0; e[0].color = (*(np.array([.95, .97, 1.0])), 1); e[1].position = 1; e[1].color = (*(c * .85), 1); m = e.new(.35); m.color = (*(c * .55 + .45 * np.array([.85, .93, 1])), 1)
    nt.links.new(r.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = k

def cuoci(ogg, img=None, passate=512, margine=6, tipo='DIFFUSE', filtro={'DIRECT', 'INDIRECT'}, uv='luce'):
    """cuoce la luce (senza il colore) nell'immagine o, se manca, nei vertici ('luce_v')"""
    s = bpy.context.scene; s.cycles.samples = passate; s.cycles.use_adaptive_sampling = False; s.cycles.max_bounces = 6; s.cycles.diffuse_bounces = 5; s.cycles.use_denoising = False; s.cycles.sample_clamp_indirect = 4
    bpy.ops.object.select_all(action='DESELECT'); ogg.select_set(True); bpy.context.view_layer.objects.active = ogg
    if img is not None:
        for m in ogg.data.materials:
            nt = m.node_tree; t = nt.nodes.get('cotto') or nt.nodes.new('ShaderNodeTexImage'); t.name = 'cotto'; t.image = img; nt.nodes.active = t
            for n in nt.nodes: n.select = n == t
        ogg.data.uv_layers.active = ogg.data.uv_layers[uv]
        bpy.ops.object.bake(type=tipo, pass_filter=filtro, margin=margine, use_clear=False, target='IMAGE_TEXTURES', uv_layer=uv)
    else:
        a = ogg.data.color_attributes.get('luce_v') or ogg.data.color_attributes.new('luce_v', 'FLOAT_COLOR', 'POINT'); ogg.data.color_attributes.active_color = a
        bpy.ops.object.bake(type=tipo, pass_filter=filtro, target='VERTEX_COLORS')
        c = np.empty(len(a.data) * 4, np.float32); a.data.foreach_get('color', c); return c.reshape(-1, 4)[:, :3]

def cuoci_quadri(ogg, kit, passate=256, stretti=(.06, .15, .28)):
    """Luce nei vertici di un Kit. Si cuoce su copie coi quadri ristretti verso il centro e si tiene il valore di mezzo:
    così gli angoli infilati dentro ad altri pezzi non diventano neri."""
    P = np.array(kit.p, float).reshape(-1, 4, 3); N = np.array(kit.n, float).reshape(-1, 4, 3); c = P.mean(1, keepdims=True); L = []
    for k in stretti:
        o = ogg.copy(); o.data = ogg.data.copy(); bpy.context.scene.collection.objects.link(o); o.data.vertices.foreach_set('co', in_blender((P + (c - P) * k + N * .012).reshape(-1, 3)).astype(np.float32).ravel()); o.data.update()
        L.append(cuoci(o, None, passate)); d = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(d)
    L = np.array(L); m = np.take_along_axis(L, np.argsort(L.sum(-1), 0)[1][None, :, None].repeat(3, -1), 0)[0]; return m

def pixel(img): a = np.empty(img.size[0] * img.size[1] * 4, np.float32); img.pixels.foreach_get(a); return a.reshape(img.size[1], img.size[0], 4)

def render(nome, occhio, mira, fov=50, w=960, h=540, passate=48):
    s = bpy.context.scene; c = bpy.data.cameras.new('cam'); o = bpy.data.objects.new('cam', c); s.collection.objects.link(o); s.camera = o; c.sensor_fit = 'VERTICAL'; c.angle = math.radians(fov); c.clip_end = 3000
    a, b = Vector(in_blender(occhio)), Vector(in_blender(mira)); o.location = a; o.rotation_euler = (b - a).to_track_quat('-Z', 'Y').to_euler()
    s.render.resolution_x, s.render.resolution_y = w, h; s.cycles.samples = passate; s.cycles.use_denoising = True; s.render.image_settings.file_format = 'JPEG'; s.render.filepath = os.path.join(RAD, 'shots', nome); s.view_settings.view_transform = 'AgX'
    bpy.ops.render.render(write_still=True); s.view_settings.view_transform = 'Standard'
