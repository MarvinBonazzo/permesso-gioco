"""La volta della caverna, tutto intorno: gironi di roccia scansionata con le colate di lava, stalattiti e fumo. Due versioni (fuoco e ghiaccio) -> .cache/cotto/volta_{fuoco,ghiaccio}.npz"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from citta import *
import random
QUALE = sys.argv[sys.argv.index('--') + 1]; W, H = 3072, 570; rnd = random.Random(5); s = pulisci(); SC = np.load(RAD + '/.cache/inferno/scan3.npz'); IT = json.load(open(TEX + '/inferno.json')); FUOCO = QUALE == 'fuoco'
P, U, T = [], [], []
def roccia(k, lod, pos, sc, yaw, su=False, sp=False):
    p = SC[f'{k}{lod}_p'].copy(); t = SC[f'{k}{lod}_t']
    if su: p[:, 1] = -p[:, 1]; p[:, 0] *= -1
    if sp: p[:, 0] *= -1; t = t[:, ::-1]
    c, s_ = math.cos(yaw), math.sin(yaw); p = p * np.asarray(sc); p = np.stack([p[:, 0] * c + p[:, 2] * s_, p[:, 1], -p[:, 0] * s_ + p[:, 2] * c], 1) + np.asarray(pos); x, y, w, h = IT['rocce'][k]; u = SC[f'{k}{lod}_u']; b = sum(len(q) for q in P); P.append(p); U.append(np.stack([x + u[:, 0] * w, 1 - (y + (1 - u[:, 1]) * h)], 1)); T.append(t + b)
LU = []
for i in range(5):          # i gironi: ognuno più lontano e più alto
    R = 230 + 105 * i; base = -30 + 44 * i; n = int(2 * math.pi * R / 62)
    for j in range(n):
        a = (j + rnd.uniform(-.25, .25)) / n * 2 * math.pi; q = rnd.uniform(6.2, 8.6); roccia('mountainside', 0 if i < 3 else 1, (math.sin(a) * R, base - 14, -math.cos(a) * R), (q * 1.15, q * rnd.uniform(.62, .95), q), -a, rnd.random() < .4, rnd.random() < .5)
        if rnd.random() < .42: w = rnd.uniform(1.6, 5) * (1 + i * .3); LU.append((a, R - 20 - i * 3, base - 8, base + rnd.uniform(30, 62), w))
    for j in range(n * 2): LU.append((j / n * math.pi + .013, R - 36, base - 13, base - 9.5 + rnd.random() * 2, 2 * math.pi * R / n / 2 * .92))
for i in range(120):          # stalattiti
    a = rnd.uniform(0, 6.283); R = rnd.uniform(90, 620) ** 1.; q = rnd.uniform(3, 7) * (1 + R / 500); roccia('namaqualand_cliff_02' if i % 3 else 'mountainside', 1, (math.sin(a) * R, 285 + rnd.uniform(-25, 30) - R * .10, -math.cos(a) * R), (q * .55, q * rnd.uniform(2.4, 5.2), q * .6), rnd.uniform(0, 6.28), True)
for i in range(9): a = rnd.choice((-1, 1)) * rnd.uniform(.16, 2.6); R = rnd.uniform(300, 520); q = rnd.uniform(5, 8); [roccia('mountainside', 0, (math.sin(a) * R + rnd.uniform(-9, 9), -40 + k * 62, -math.cos(a) * R), (q * (1.1 - .25 * math.sin(k / 5 * math.pi)), q * 1.15, q), -a + rnd.uniform(-.5, .5), k % 2 == 1) for k in range(6)]          # pilastri
oggetto('rocce', np.concatenate(P), np.concatenate(T), np.concatenate(U), mats=[materiale('r', TEX + '/inf_rocce.png')])
n = 48; q, t = [], []
for i in range(n):
    for j in range(6):
        for a, b in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)): A, E = a / n * 6.2832, b / 6 * math.pi / 2; q.append((math.sin(A) * math.cos(E) * 760, math.sin(E) * 330 - 5, -math.cos(A) * math.cos(E) * 760))
        k = len(q) - 4; t += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
oggetto('volta', np.array(q), np.array(t), mats=[materiale('v', colore=(.09, .07, .06))])
def luce(nome, f, c): m = materiale(nome, colore=c, emetti=True); next(x for x in m.node_tree.nodes if x.type == 'EMISSION').inputs[1].default_value = f; return m
for vede in (True, False):          # le colate serpeggiano giù per la roccia; i laghi al bordo dei gironi fanno solo luce
    q, t = [], []
    for a, R, y0, y1, w in LU:
        if (y1 - y0 > 12) != vede: continue
        n = 9 if vede else 1; g = [rnd.uniform(-1, 1) for _ in range(n + 1)]; x = [sum(g[:i + 1]) * w * .55 for i in range(n + 1)]; l = [w * (.30 + .55 * (1 - i / n) ** 1.5) * rnd.uniform(.55, 1.25) if vede else w for i in range(n + 1)]; k = len(q)
        for i in range(n + 1):
            y = y0 + (y1 - y0) * i / n
            for m in (-1, 1): d = a + (x[i] * vede + m * l[i] / 2) / R; q.append((math.sin(d) * (R + 5 * i / n), y, -math.cos(d) * (R + 5 * i / n)))
        for i in range(n): j = k + i * 2; t += [(j, j + 1, j + 3), (j, j + 3, j + 2)]
    if FUOCO: ol = oggetto('colate' + str(vede), np.array(q), np.array(t), mats=[luce('colate' + str(vede), 11. if vede else 9., (1., .30, .05))]); ol.visible_camera = vede
ol = oggetto('mare', np.array([(-220, -34, -220), (220, -34, -220), (220, -34, 220), (-220, -34, 220)], float), np.array([(0, 2, 1), (0, 3, 2)]), mats=[luce('mare', 2.6 if FUOCO else 1.1, (1., .36, .10) if FUOCO else (.35, .65, 1.))]); ol.visible_camera = False
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; bg = next(x for x in w.node_tree.nodes if x.type == 'BACKGROUND'); bg.inputs[0].default_value = (1, .4, .2, 1) if FUOCO else (.4, .7, 1, 1); bg.inputs[1].default_value = 0
if not FUOCO: ol = oggetto('chiarore', np.array([(-420, 215, -420), (420, 215, -420), (420, 215, 420), (-420, 215, 420)], float), np.array([(0, 1, 2), (0, 2, 3)]), mats=[luce('chiarore', .8, (.45, .74, 1.))]); ol.visible_camera = False
c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); s.collection.objects.link(o); s.camera = o; c.type = 'PANO'; q = c if hasattr(c, 'panorama_type') else c.cycles; q.panorama_type = 'EQUIRECTANGULAR'; q.latitude_min, q.latitude_max = math.radians(-3.5), math.radians(63.3); q.longitude_min, q.longitude_max = -math.pi, math.pi; c.clip_end = 5000
o.rotation_euler = (math.pi / 2, 0, 0); s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = W, H, 100; s.cycles.samples = 96; s.cycles.use_denoising = True; s.cycles.max_bounces = 5; s.view_settings.view_transform = 'Raw' if False else s.view_settings.view_transform
v = s.view_layers[0]; v.use_pass_z = True; s.render.image_settings.media_type = 'MULTI_LAYER_IMAGE' if hasattr(s.render.image_settings, 'media_type') else 'IMAGE'; s.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; s.render.filepath = COTTO + f'/volta_{QUALE}.exr'; bpy.ops.render.render(write_still=True); print('volta', QUALE, len(np.concatenate(T)))
import OpenImageIO as oiio
i = oiio.ImageInput.open(COTTO + f'/volta_{QUALE}.exr'); g = {}; k = 0
while i.seek_subimage(k, 0):
    n = i.spec().channelnames; a = i.read_image(k, 0, 0, len(n), 'float'); g |= {c.split('.', 1)[-1]: a[..., j] for j, c in enumerate(n)}; k += 1
i.close(); np.savez(COTTO + f'/volta_{QUALE}.npz', c=np.stack([g[f'Combined.{q}'] for q in 'RGB'], -1).astype(np.float16), z=g['Depth.Z'].astype(np.float32)); os.remove(COTTO + f'/volta_{QUALE}.exr'); print('salvata')
