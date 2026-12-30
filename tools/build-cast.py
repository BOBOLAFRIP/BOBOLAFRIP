#!/usr/bin/env python3
"""Fabrique js/cast.js : corps, vêtements et textures des personnages, à partir des données MakeHuman (CC0).

  python3 tools/build-cast.py <dossier assets du paquet npm ara3d-data>      (numpy, scipy, pillow, trimesh, embreex)
"""
import base64, gzip, io, json, os, struct, sys
import numpy as np, trimesh
from PIL import Image, ImageDraw
from scipy import ndimage as nd
A = sys.argv[1].rstrip('/') + '/'; OUT = os.path.join(os.path.dirname(__file__), '..', 'js', 'cast.js'); rng = np.random.default_rng(7)

# ---------------------------------------------------------------- lecture des données
def load(f):
    d = gzip.decompress(open(A + f, 'rb').read()); n = struct.unpack('<I', d[4:8])[0]; h = json.loads(d[8:8 + n]); b = (8 + n + 3) & ~3
    T = {'Uint16Array': '<u2', 'Uint8Array': 'u1', 'Float32Array': '<f4', 'Uint32Array': '<u4'}
    return h['meta'], {a['name']: np.frombuffer(d, T[a['type']], a['length'], b + a['offset']) for a in h['arrays']}
BM, B = load('base.pack'); TM, TG = load('targets.pack')
def body(targets):
    v = B['positions'].reshape(-1, 3).astype(float).copy()
    for name, w in targets.items():
        o, n, s = TM['targets'][name]; idx = np.cumsum(TG['idx'][o:o + n], dtype=np.uint16).astype(int) if np.any(np.diff(TG['idx'][o:o + n].astype(int)) <= 0) else TG['idx'][o:o + n].astype(int)
        d = np.stack([np.cumsum(TG[c + 'lo'][o:o + n].astype(np.uint16) | (TG[c + 'hi'][o:o + n].astype(np.uint16) << 8), dtype=np.uint16).astype(np.int16) * s for c in 'xyz'], 1); np.add.at(v, idx, d * w)
    return v
def macro(age, muscle, weight, height, prop, race='caucasian'):
    tri = lambda x, k: {'min' + k: max(0, 1 - 2 * x), 'average' + k: 1 - abs(2 * x - 1), 'max' + k: max(0, 2 * x - 1)}; out = {}
    for a, wa in age.items():
        out[f'macrodetails/{race}-male-{a}'] = wa
        for m, wm in tri(muscle, 'muscle').items():
            for w, ww in tri(weight, 'weight').items():
                k = wa * wm * ww; q = f'male-{a}-{m}-{w}'; out['macrodetails/universal-' + q] = k
                out[f'macrodetails/height/{q}-' + ('maxheight' if height > .5 else 'minheight')] = k * abs(height - .5) * 2; out[f'macrodetails/proportions/{q}-' + ('ideal' if prop > .5 else 'uncommon') + 'proportions'] = k * abs(prop - .5) * 2
    return {k: v for k, v in out.items() if v and k in TM['targets']}
def tris(fv, fu):
    fv = fv.reshape(-1, 4); fu = fu.reshape(-1, 4); t = np.concatenate([fv[:, [0, 1, 2]], fv[:, [0, 2, 3]]]).astype(int); u = np.concatenate([fu[:, [0, 1, 2]], fu[:, [0, 2, 3]]]).astype(int)
    ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2]); return t[ok], u[ok]

# ---------------------------------------------------------------- squelette réduit
def reduce(n):
    s = n[-2:] if n[-2:] in ('.L', '.R') else ''; b = n[:-2] if s else n
    if b in ('root', 'pelvis'): return 'hips'
    if b in ('spine05', 'spine04'): return 'spine'
    if b in ('spine03', 'spine02', 'breast'): return 'torso'
    if b == 'spine01': return 'chest'
    if b.startswith('neck'): return 'neck'
    for a, c in (('clavicle', 'clav'), ('shoulder', 'sh'), ('upperarm', 'arm'), ('lowerarm', 'fore'), ('wrist', 'hand'), ('metacarpal', 'hand'), ('upperleg', 'thigh'), ('lowerleg', 'shin'), ('foot', 'foot'), ('toe', 'toes')):
        if b.startswith(a): return c + s
    if b.startswith('finger'): return 'f' + b[6] + b[8] + s
    return 'head'
PARENT = {'hips': None, 'spine': 'hips', 'torso': 'spine', 'chest': 'torso', 'neck': 'chest', 'head': 'neck'}
for s in ('.R', '.L'):
    PARENT.update({'clav' + s: 'chest', 'sh' + s: 'clav' + s, 'arm' + s: 'sh' + s, 'fore' + s: 'arm' + s, 'hand' + s: 'fore' + s})
    for f in '12345':
        PARENT.update({f'f{f}1' + s: 'hand' + s, f'f{f}2' + s: f'f{f}1' + s, f'f{f}3' + s: f'f{f}2' + s})
    PARENT.update({'thigh' + s: 'hips', 'shin' + s: 'thigh' + s, 'foot' + s: 'shin' + s, 'toes' + s: 'foot' + s})
BN = list(PARENT); BI = {n: i for i, n in enumerate(BN)}
FIRST = {'hips': 'root', 'spine': 'spine05', 'torso': 'spine03', 'chest': 'spine01', 'neck': 'neck01', 'head': 'head'}
for s in ('.R', '.L'):
    FIRST.update({'clav' + s: 'clavicle' + s, 'sh' + s: 'shoulder01' + s, 'arm' + s: 'upperarm01' + s, 'fore' + s: 'lowerarm01' + s, 'hand' + s: 'wrist' + s, 'thigh' + s: 'upperleg01' + s, 'shin' + s: 'lowerleg01' + s, 'foot' + s: 'foot' + s, 'toes' + s: 'toe3-1' + s})
    for f in '12345':
        for k in '123': FIRST[f'f{f}{k}' + s] = f'finger{f}-{k}' + s
MAP = np.array([BI[reduce(b['name'])] for b in BM['bones']]); BW = np.zeros((BM['vertexCount'], len(BN)))
own = np.repeat(np.arange(BM['vertexCount']), np.diff(B['wOff'])); np.add.at(BW, (own, MAP[B['wBone']]), B['wVal']); BW /= np.maximum(BW.sum(1, keepdims=True), 1e-6)
HEADS = {b['name']: BM['joints'][b['head']] for b in BM['bones']}; TAILS = {b['name']: BM['joints'][b['tail']] for b in BM['bones']}

def rot(a, b): # rotation minimale de a vers b
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); c = np.cross(a, b); d = a @ b; K = np.array([[0, -c[2], c[1]], [c[2], 0, -c[0]], [-c[1], c[0], 0]]); return np.eye(3) + K + K @ K / (1 + d)
def euler(x, y, z):
    cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z); return np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])

class Man:
    def __init__(s, targets, morphs):
        s.v = body(targets); s.targets = targets; s.y0 = 0; s.meshes = []; s.morph = {k: body({**targets, **m}) for k, m in morphs.items()}
        s.uv = B['uvs'].reshape(-1, 2); s.t, s.u = tris(B['faceVerts'], B['faceUVs']); s.dead = np.zeros(len(s.v), bool)
        s.bone = {n: s.v[HEADS[FIRST[n]]].mean(0) for n in BN}
    def proxy(s, f, base=None):
        v = s.v if base is None else base; m, a = load('proxies/' + f + '.pack'); r = a['refs'].reshape(-1, 3).astype(int); w = a['weights'].reshape(-1, 3); sc = np.ones(3)
        for k, q in enumerate(m['scale']):
            if q: sc[k] = abs(v[q[0], k] - v[q[1], k]) / q[2]
        p = (v[r] * w[:, :, None]).sum(1) + a['offsets'].reshape(-1, 3) * sc
        if base is not None: return p
        fv = a['faceVerts'].reshape(-1, 4).copy(); fu = a['faceUVs'].reshape(-1, 4).copy(); q = a['faceSizes'] == 3; fv[q, 3] = fv[q, 2]; fu[q, 3] = fu[q, 2]; t, u = tris(fv, fu); s.dead[a['deleteVerts']] = True
        W = np.maximum((BW[r] * w[:, :, None]).sum(1), 0); W /= W.sum(1, keepdims=True); return dict(p=p, t=t, u=u, uv=a['uvs'].reshape(-1, 2).astype(float), W=W, file=f)
    def eyes(s): # sans la coque transparente de la cornée
        e = s.proxy('eyes_high-poly'); a = np.asarray(png('eyes_brown.png').convert('RGBA'))[..., 3]; q = e['uv'][e['u']].mean(1); k = a[np.clip(((1 - q[:, 1]) * a.shape[0]).astype(int), 0, a.shape[0] - 1), np.clip((q[:, 0] * a.shape[1]).astype(int), 0, a.shape[1] - 1)] > 60; e['t'] = e['t'][k]; e['u'] = e['u'][k]; return e
    def add(s, name, mat, m, morph=False, ao=True, limit=None): s.meshes.append(dict(m, name=name, mat=mat, morph=morph, ao=ao, limit=limit)); return m
    def skin(s, test, visible=True): # partie du corps nu : test(vertices) -> masque
        k = test(s.v); ok = k[s.t].all(1) & (~s.dead[s.t].any(1) if visible else True); return dict(p=s.v.copy(), t=s.t[ok], u=s.u[ok], uv=s.uv.astype(float), W=BW, base=True)

def normals(p, t):
    n = np.zeros_like(p); f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); [np.add.at(n, t[:, k], f) for k in range(3)]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def grid(nu, nv, closed=False):
    i, j = np.meshgrid(np.arange(nu if closed else nu - 1), np.arange(nv - 1), indexing='ij'); i = i.ravel(); j = j.ravel(); k = (i + 1) % nu; a, b, c, d = i * nv + j, k * nv + j, k * nv + j + 1, i * nv + j + 1; return np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
def smooth(m, n, keep=0):
    e = np.concatenate([m['t'][:, [0, 1]], m['t'][:, [1, 2]], m['t'][:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); cnt = np.maximum(np.bincount(e[:, 0], minlength=len(m['p'])), 1)
    for _ in range(n): s = np.zeros_like(m['p']); np.add.at(s, e[:, 0], m['p'][e[:, 1]]); m['p'] = m['p'] * keep + (1 - keep) * s / cnt[:, None]
def scene(*ms): return trimesh.Trimesh(np.concatenate([m['p'] for m in ms]), np.concatenate([m['t'] + o for m, o in zip(ms, np.cumsum([0] + [len(m['p']) for m in ms[:-1]]))]), process=False)
def outer(mesh, o, d, far, miss=np.nan): # distance du dernier impact avant `far`
    loc, ray, _ = mesh.ray.intersects_location(o, d, multiple_hits=True); r = np.full(len(o), -1.); k = np.linalg.norm(loc - o[ray], axis=1); ok = k < far; np.maximum.at(r, ray[ok], k[ok]); r[r < 0] = miss; return r
def fill(r):
    if np.isnan(r).any(): i = nd.distance_transform_edt(np.isnan(r), return_distances=False, return_indices=True); r = r[tuple(i)]
    return r
def rigid(n, bone): W = np.zeros((n, len(BN))); W[:, BI[bone]] = 1; return W
# Plaque moulée sur ce qu'il y a dessous. c : centre, X/Y/Z : repère (Z vers l'extérieur), au/av : demi-angles ; cyl : rayons parallèles le long de Y sur ±av
def plate(mesh, c, X, Y, Z, au, av, bone, gap=.05, thick=.12, far=3, n=34, cyl=False, soft=2.2, cut=.35):
    e = np.concatenate([np.linspace(-1, 1, n - 6)]); g = np.concatenate([[-1.02, -1.012, -1.0], e[1:-1] * .965, [1.0, 1.012, 1.02]]); prof = lambda a: np.where(np.abs(a) > 1.015, -.6, np.where(np.abs(a) > 1.008, .15, np.where(np.abs(a) > .99, .78, 1.)))
    U, V = np.meshgrid(g, g, indexing='ij'); u = U * np.sqrt(1 - cut * np.clip(V, -1, 1) ** 2); v = V * np.sqrt(1 - cut * np.clip(U, -1, 1) ** 2); a = u * au
    if cyl: o = c + Y * (v * av)[..., None]; d = np.sin(a)[..., None] * X + np.cos(a)[..., None] * Z
    else: b = v * av; o = np.broadcast_to(c, a.shape + (3,)); d = (np.cos(b) * np.sin(a))[..., None] * X + np.sin(b)[..., None] * Y + (np.cos(b) * np.cos(a))[..., None] * Z
    r = fill(outer(mesh, o.reshape(-1, 3).copy(), d.reshape(-1, 3).copy(), far).reshape(a.shape)); s = nd.gaussian_filter(r, soft, mode='nearest'); s += np.maximum(0, nd.maximum_filter(r - s, 5)) * .85; s = nd.gaussian_filter(s, 1.2, mode='nearest')
    h = np.minimum(prof(U), prof(V)); ridge = .03 * np.exp(-((np.maximum(abs(U), abs(V)) - .84) / .03) ** 2); p = o + d * (s + gap + thick * h + ridge)[..., None]; k = len(g); t = grid(k, k); q = p.reshape(-1, 3); arc = r.mean() * .1
    uv = np.stack([u * au * arc, v * (av * .1 if cyl else av * arc)], -1).reshape(-1, 2)
    if (np.cross(q[t[0, 1]] - q[t[0, 0]], q[t[0, 2]] - q[t[0, 0]]) @ d.reshape(-1, 3)[t[0, 0]]) < 0: t = t[:, ::-1]
    return dict(p=q, t=t, u=t, uv=uv, W=rigid(len(q), bone))
# Sangle : ruban projeté sur le vêtement, le long de points donnés
def strap(mesh, pts, width, axis, src, n=60, lift=.06):
    pts = np.array(pts, float); k = np.linspace(0, len(pts) - 1, n); c = np.stack([np.interp(k, np.arange(len(pts)), pts[:, i]) for i in range(3)], 1); c = nd.gaussian_filter1d(c, 2, axis=0, mode='nearest'); P = []; L = 0
    rows = np.array([-1, -.94, -.8, 0, .8, .94, 1]); up = np.array([-.5, .7, 1, 1, 1, .7, -.5]); T = np.gradient(c, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    o = np.stack([np.zeros(n), np.interp(c[:, 1], *axis[0]), np.interp(c[:, 1], *axis[1])], 1); d = c - o; d /= np.linalg.norm(d, axis=1, keepdims=True); S = np.cross(T, d); S /= np.linalg.norm(S, axis=1, keepdims=True); r = np.zeros((n, 7))
    for j, w in enumerate(rows): q = c + S * w * width; e = q - o; e /= np.linalg.norm(e, axis=1, keepdims=True); r[:, j] = fill(outer(mesh, o, e, 3.2)); 
    r = nd.gaussian_filter(nd.maximum_filter(r, (3, 3)), (1.6, 1), mode='nearest'); p = np.stack([o + (lambda e: e / np.linalg.norm(e, axis=1, keepdims=True))(c + S * w * width - o) * (r[:, j] + lift * up[j])[:, None] for j, w in enumerate(rows)], 1)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]) * .1; uv = np.stack(np.meshgrid(s, rows * width * .1, indexing='ij'), -1).reshape(-1, 2); t = grid(n, 7); q = p.reshape(-1, 3)
    if np.cross(q[t[9, 1]] - q[t[9, 0]], q[t[9, 2]] - q[t[9, 0]]) @ d[t[9, 0] // 7] < 0: t = t[:, ::-1]
    near = trimesh.proximity.closest_point(scene(src), q)[2] if False else None; from scipy.spatial import cKDTree; W = src['W'][cKDTree(src['p']).query(q, 4)[1]].mean(1); return dict(p=q, t=t, u=t, uv=uv, W=W)
def merge(*ms):
    o = np.cumsum([0] + [len(m['p']) for m in ms]); q = np.cumsum([0] + [len(m['uv']) for m in ms]); return dict(p=np.concatenate([m['p'] for m in ms]), W=np.concatenate([m['W'] for m in ms]), uv=np.concatenate([m['uv'] for m in ms]), t=np.concatenate([m['t'] + a for m, a in zip(ms, o)]), u=np.concatenate([m['u'] + a for m, a in zip(ms, q)]))

# ---------------------------------------------------------------- textures
TEX = {}
def png(n): return Image.open(A + 'textures/' + n)
def put(name, im, q=84):
    b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6, alpha_quality=90); TEX[name] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode(); print(f'  {name} {im.size} {len(b.getvalue()) // 1024} Ko')
def parts(m): # îlots d'UV : numéro par triangle
    p = np.arange(len(m['uv']))
    for _ in range(400):
        lo = p[m['u']].min(1); q = p.copy(); [np.minimum.at(q, m['u'][:, k], lo) for k in range(3)]
        if (q == p).all(): break
        p = q
    return p[m['u'][:, 0]]
def region(m, sel, size, grow=6):
    im = Image.new('L', (size, size)); d = ImageDraw.Draw(im); U = m['uv'][m['u'][sel]] * [1, -1] + [0, 1]; [d.polygon([tuple(q * size) for q in t], fill=255) for t in U]; return nd.binary_dilation(np.array(im) > 0, iterations=grow) if grow else np.array(im) > 0
def crop(m, box, dst): # recadre l'atlas : box en pixels d'image (0..1, y vers le bas)
    u = m['uv'].copy(); u[:, 1] = 1 - u[:, 1]; k = np.unique(m['u']); q = u[k]; ins = (q[:, 0] >= box[0] - .002) & (q[:, 0] <= box[2] + .002) & (q[:, 1] >= box[1] - .002) & (q[:, 1] <= box[3] + .002); z = (q[ins] - box[:2]) / (np.array(box[2:]) - box[:2]) * (np.array(dst[2:]) - dst[:2]) + dst[:2]; u[k[ins]] = z; u[:, 1] = 1 - u[:, 1]; m['uv'] = u; return ins.mean()
def bump(lum, k, sig=6): # relief de la peau tiré des détails fins de la photo
    h = lum - nd.gaussian_filter(lum, sig); h = nd.gaussian_filter(np.clip(h, -.12, .12), .7); x = nd.sobel(h, 1) * -k; y = nd.sobel(h, 0) * k; l = np.sqrt(x * x + y * y + 1); return Image.fromarray((np.stack([x / l, y / l, 1 / l], -1) * 127.5 + 127.5).astype(np.uint8))
arr = lambda im: np.asarray(im.convert('RGB'), float) / 255
img = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
LUM = np.array([.3, .59, .11])

def strands():
    W = 512; im = Image.new('RGBA', (W * 2, W * 2), (150, 146, 138, 0)); d = ImageDraw.Draw(im)
    for lock in range(4):
        cx = W * 2 * (lock + .5) / 4
        for i in range(150):
            a = rng.normal(0, .3); x0 = cx + a * 130; end = W * 2 * (1 - .42 * rng.random() ** 1.5 - abs(a) * .25); tip = cx + a * 60 + rng.normal(0, 22); w = rng.uniform(8, 30); f = rng.uniform(2, 6); ph = rng.uniform(0, 6); c = int(rng.uniform(120, 245)); pts = [(x0 + (tip - x0) * s ** 1.6 + np.sin(s * f + ph) * w * s, end * s) for s in np.linspace(0, 1, 26)]
            for k in range(25): d.line([pts[k], pts[k + 1]], fill=(c, c, int(c * .96), 255), width=max(1, int(6 * (1 - k / 25) + 1.5)))
    return im.resize((512, 512), Image.LANCZOS)

# ---------------------------------------------------------------- export
b64 = lambda a: base64.b64encode(a.tobytes()).decode()
def export(man, height):
    lo = min(m['p'][np.unique(m['t']), 1].min() for m in man.meshes); hi = man.v[man.t].reshape(-1, 3)[:, 1].max(); K = height / (hi - lo); f = lambda p: (p - [0, lo, 0]) * K
    solid = [m for m in man.meshes if m['ao'] is True]; sc = trimesh.Trimesh(np.concatenate([f(m['p']) for m in solid]), np.concatenate([m['t'] + o for m, o in zip(solid, np.cumsum([0] + [len(m['p']) for m in solid[:-1]]))]), process=False); out = []; total = 0
    i = np.arange(72) + .5; a = i * 2.39996; r = np.sqrt(i / 72); H = np.stack([np.cos(a) * r, np.sin(a) * r, np.sqrt(1 - i / 72)], 1)
    for m in man.meshes:
        p = f(m['p']); key = m['t'].ravel().astype(np.int64) * 1000000 + m['u'].ravel(); k, inv = np.unique(key, return_inverse=True); vi = k // 1000000; ui = k % 1000000; n = m['N'] if 'N' in m else normals(p, m['t'])
        used = np.unique(vi); N = n[used]; X = np.cross(N, np.where(np.abs(N[:, 1:2]) < .9, [[0, 1, 0]], [[1, 0, 0]])); X /= np.linalg.norm(X, axis=1, keepdims=True); Y = np.cross(N, X); D = (H[None, :, 0:1] * X[:, None] + H[None, :, 1:2] * Y[:, None] + H[None, :, 2:3] * N[:, None]).reshape(-1, 3); O = np.repeat(p[used] + N * .0025, 72, 0)
        loc, ray, _ = sc.ray.intersects_location(O, D, multiple_hits=False); hit = np.zeros(len(O)); hit[ray] = np.clip(1 - np.linalg.norm(loc - O[ray], axis=1) / .22, 0, 1) ** .6; ao = np.ones(len(p)); ao[used] = 1 - hit.reshape(-1, 72).mean(1) * .92
        e = m['t'][:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2); s = np.zeros(len(p)); c = np.zeros(len(p)); np.add.at(s, e[:, 0], ao[e[:, 1]]); np.add.at(c, e[:, 0], 1); ao = np.where(c > 0, ao * .5 + s / np.maximum(c, 1) * .5, ao)
        W = m['W'][vi]; bi = np.argsort(-W, 1)[:, :4]; bw = np.take_along_axis(W, bi, 1); bw = np.round(bw / bw.sum(1, keepdims=True) * 255); bw[:, 0] += 255 - bw.sum(1); P = p[vi]; o = P.min(0); q = P.max(0) - o; uv = m['uv'][ui]; uo = uv.min(0); us = np.maximum(uv.max(0) - uo, 1e-6)
        d = dict(name=m['name'], mat=m['mat'], n=len(vi), o=[round(x, 6) for x in o], s=[round(x, 6) for x in q], uo=[round(x, 6) for x in uo], us=[round(x, 6) for x in us], p=b64(np.round((P - o) / np.maximum(q, 1e-9) * 65535).astype('<u2')), nr=b64(np.round(n[vi] * 127).astype('i1')), uv=b64(np.round((uv - uo) / us * 65535).astype('<u2')), ao=b64(np.round(np.clip(ao[vi], 0, 1) * 255).astype('u1')), bi=b64(bi.astype('u1')), bw=b64(bw.astype('u1')), i=b64(inv.astype('<u2')))
        assert len(vi) < 65536
        if m['morph']:
            d['mo'] = {}
            for name, base in man.morph.items():
                q2 = base if m.get('base') else man.proxy(m['file'], base); dv = (q2 - m['p'])[vi] * K; s2 = max(abs(dv).max(), 1e-6); d['mo'][name] = [round(float(s2), 6), b64(np.round(dv / s2 * 127).astype('i1'))]
        out.append(d); total += len(vi); print(f"  {m['name']:10} {len(vi):6} sommets {len(m['t']):6} triangles")
    print('  total', total, 'sommets'); g = lambda x: [round(float(c), 5) for c in f(np.asarray(x))]
    return dict(bones=[[n, BN.index(PARENT[n]) if PARENT[n] else -1, *g(man.bone[n])] for n in BN], meshes=out, anchors={k: g(x) for k, x in man.anchors.items()}, height=height)

E = 'expression/units/caucasian/'; BLINK = {E + 'eye-left-closure': 1, E + 'eye-right-closure': 1}; TALK = {E + 'mouth-open': .55, E + 'mouth-part-later': .4}; ANGRY = {E + 'eyebrows-left-down': .9, E + 'eyebrows-right-down': .9, E + 'eye-left-slit': .4, E + 'eye-right-slit': .4}
Xa, Ya, Za = np.eye(3)
def pick(*w): return lambda v: BW[:, [BI[x] for x in w]].sum(1) > .02
def torsoaxis(man): # axe du buste : profondeur du centre selon la hauteur
    y = np.linspace(man.bone['hips'][1], man.bone['head'][1], 12); z = []
    for q in y: s = man.v[:13380]; k = (abs(s[:, 1] - q) < .35) & (abs(s[:, 0]) < 1.2); z.append((s[k, 2].min() + s[k, 2].max()) / 2 if k.any() else 0)
    return ((y, np.zeros(12) + 0), (y, np.array(z))), None

# ================================================================ LE PILOTE
def pilote():
    print('pilote'); m = Man({**macro({'young': .72, 'old': .28}, .66, .47, .56, .8), 'head/head-square': .25, 'chin/chin-prominent-incr': .25, 'nose/nose-hump-incr': .2, 'cheek/l-cheek-bones-incr': .35, 'cheek/r-cheek-bones-incr': .35, 'cheek/l-cheek-volume-decr': .3, 'cheek/r-cheek-volume-decr': .3}, dict(blink=BLINK, talk=TALK)); b = m.bone
    suit = m.proxy('outfit_male_casualsuit05'); boots = m.proxy('shoes_shoes02'); hair = m.proxy('hair_short01'); sole = boots['p'][:, 1].min()
    # couleurs : blouson orange, tee-shirt sombre, pantalon kaki foncé
    src = arr(png('outfit_male_casualsuit05.jpg')); L = src @ LUM; isl = parts(suit); out = np.zeros_like(src); kinds = {}
    for i in np.unique(isl):
        sel = isl == i; core = region(suit, sel, 2048, 0); core = nd.binary_erosion(core, iterations=4); c = src[core].mean(0) if core.any() else np.zeros(3); kind = 'jean' if c[2] > c[0] * 1.12 else 'chemise' if c[0] > c[1] * 1.22 else 'blouson'; kinds[i] = kind; k = region(suit, sel, 2048); l = L[k]; md = np.median(L[core]) if core.any() else .3; n = l / max(md, .02)
        if kind == 'blouson': col = np.array([.46, .165, .045]) * np.clip(n, .25, 1.9)[:, None] ** 1.25
        elif kind == 'jean': col = np.array([.20, .195, .18]) * np.clip(n, .3, 1.6)[:, None] ** .75
        else: s = nd.gaussian_filter(L, 9)[k]; col = np.array([.115, .13, .15]) * (.85 + .3 * np.clip(l - s, -.3, .3))[:, None]
        out[k] = col
    worn = nd.gaussian_filter(rng.random((2048, 2048)), 26); worn = (worn - worn.min()) / np.ptp(worn); grain = nd.gaussian_filter(rng.random((2048, 2048)), 1) - .5; out = out * (.8 + .4 * worn)[..., None] * (1 + grain * .5)[..., None]; put('tenue', img(out), 82); put('tenueN', png('outfit_male_casualsuit05_normal.jpg').convert('RGB'), 86)
    face = m.skin(lambda v: BW[:, [BI['head'], BI['neck'], BI['chest']]].sum(1) > .5); box = (.63, .17, 1, .86); fl = face['uv'][face['u']]; keep = (fl[..., 0] > .63).all(1) & (1 - fl[..., 1] > .17).all(1) & (1 - fl[..., 1] < .86).all(1); face['t'] = face['t'][keep]; face['u'] = face['u'][keep]; crop(face, box, (0, 0, 1, 1))
    sk = png('skin_young_caucasian_male.jpg').convert('RGB').crop([int(x * 2048) for x in box]); a = arr(sk); a = a * [.56, .50, .475]; put('peauP', img(a), 88); put('peauPN', bump(arr(sk) @ LUM, 5), 84)
    pants = np.array([kinds[i] == 'jean' for i in isl]); under = m.skin(lambda v: np.ones(len(v), bool), False); legs = scene(under); torso = scene(suit)
    # bottes montantes et bas de pantalon resserré
    shafts = []; cut = sole + 2.4
    for s in ('.R', '.L'):
        f, k = b['foot' + s], b['shin' + s]; n = 36; r = 40; ax = (k - f) / np.linalg.norm(k - f); y = np.linspace(.15, 3.25, n); th = np.arange(r) / r * 2 * np.pi; O = f + ax * y[:, None, None]; O = np.broadcast_to(O, (n, r, 3)); D = np.stack([np.sin(th), 0 * th, np.cos(th)], 1); D = np.broadcast_to(D, (n, r, 3)); d = fill(outer(legs, O.reshape(-1, 3).copy(), D.reshape(-1, 3).copy(), 1.6).reshape(n, r)); d = nd.gaussian_filter(d, (2, 2), mode=('nearest', 'wrap')) + .17
        d += (.035 * np.sin(y * 9 + np.sin(th[:, None] * 2) * 1.2).T * np.exp(-y / 1.1)[:, None]); d[y > 2.95] += .05; d[-1] -= .12; p = (O + D * d[..., None]).transpose(1, 0, 2).reshape(-1, 3); t = grid(r, n, True); t = t if np.cross(p[t[5, 1]] - p[t[5, 0]], p[t[5, 2]] - p[t[5, 0]]) @ (p[t[5, 0]] - f - ax * (ax @ (p[t[5, 0]] - f))) > 0 else t[:, ::-1]; W = rigid(len(p), 'shin' + s); low = np.tile(np.clip(1 - y / .9, 0, 1) * .8, r); W *= 1 - low[:, None]; W[:, BI['foot' + s]] += low
        uv = np.stack(np.meshgrid(th * .06, y * .1, indexing='ij'), -1).reshape(-1, 2); shafts.append(dict(p=p, t=t, u=t, uv=uv, W=W)); side = suit['p'][:, 0] * (1 if s == '.L' else -1) > 0
        q = suit['p']; h = (q - f) @ ax; c = f + ax * h[:, None]; rad = np.linalg.norm(q - c, axis=1); lim = np.interp(h, y, d.min(1)) - .05; z = side & (h < 3.7) & (h > .3) & np.isin(np.arange(len(q)), np.unique(suit['t'][pants])); w = np.clip((3.7 - h) / .55, 0, 1); suit['p'] = np.where(z[:, None], c + (q - c) * ((1 - w) + w * np.minimum(1, lim / rad))[:, None], q)
    low = (suit['p'][suit['t'], 1] < cut - .15).all(1) & pants; suit['t'] = suit['t'][~low]; suit['u'] = suit['u'][~low]; m.add('peau', 'peauP', face, True); m.add('tenue', 'tenue', suit)
    st = arr(png('outfit_shoes02.jpg')); put('bottes', img(np.clip(st * [.8, .72, .62], 0, 1)).resize((1024, 1024)), 82); m.add('bottes', 'bottes', boots)
    # gants : la main, épaissie de quelques millimètres
    fing = [x for x in BN if x[0] == 'f' and x[1] in '12345'] + ['hand.L', 'hand.R']; g = m.skin(lambda v: BW[:, [BI[x] for x in fing]].sum(1) > .35, False); n = normals(g['p'], g['t']); smooth(g, 1, .5); g['p'] = g['p'] + n * .045; g['uv'] = g['uv'] * 1.6; cuffs = []
    body2 = scene(suit, g)
    for s in ('.R', '.L'):
        h, k = b['hand' + s], b['fore' + s]; ax = (k - h) / np.linalg.norm(k - h); X = np.cross(ax, Ya); X /= np.linalg.norm(X); Z = np.cross(X, ax); n = 14; r = 34; y = np.linspace(-.28, .72, n); th = np.arange(r) / r * 2 * np.pi; O = np.broadcast_to(h + ax * y[:, None, None], (n, r, 3)); D = np.broadcast_to(np.sin(th)[:, None] * X + np.cos(th)[:, None] * Z, (n, r, 3)); d = fill(outer(body2, O.reshape(-1, 3).copy(), D.reshape(-1, 3).copy(), .9).reshape(n, r)); d = nd.gaussian_filter(nd.maximum_filter(d, 3, mode=('nearest', 'wrap')), (1.5, 1.5), mode=('nearest', 'wrap')) + .05; d[0] -= .12; d[-1] -= .1; d[[1, -2]] += .03; p = (O + D * d[..., None]).transpose(1, 0, 2).reshape(-1, 3); t = grid(r, n, True); q = p[t[3]]; t = t if np.cross(q[1] - q[0], q[2] - q[0]) @ (q[0] - h - ax * (ax @ (q[0] - h))) > 0 else t[:, ::-1]; W = rigid(len(p), 'fore' + s); wl = np.tile(np.clip(.6 - y, 0, 1), r); W *= 1 - wl[:, None]; W[:, BI['hand' + s]] += wl; cuffs.append(dict(p=p, t=t, u=t, uv=np.stack(np.meshgrid(th * .035, y * .1, indexing='ij'), -1).reshape(-1, 2), W=W))
    m.add('cuir', 'cuir', merge(g, *cuffs, *shafts)); ax, _ = torsoaxis(m); S = scene(suit); plates = []
    for s, q in (('.R', -1), ('.L', 1)):
        sh = b['arm' + s]; el = b['fore' + s]; d = (el - sh) / np.linalg.norm(el - sh); Z = np.array([q * .5, .86, .04]); Z -= d * (Z @ d); Z /= np.linalg.norm(Z); X = np.cross(d, Z); plates.append(plate(S, sh + d * .1, X, -d, Z, 1.2, .95, 'arm' + s, .07, .13, 2.2)); w = b['hand' + s]; e = (w - el) / np.linalg.norm(w - el); Z = np.array([0., .75, .35]); Z -= e * (Z @ e); Z /= np.linalg.norm(Z); plates.append(plate(S, el + (w - el) * .56, np.cross(e, Z), -e, Z, 1.25, .72, 'fore' + s, .05, .1, 1.3, cyl=True)); k = b['shin' + s]; pl = plate(S, k + [0, .1, -.1], Xa, Ya, Za, .85, .5, 'shin' + s, .05, .12, 1.6); pl['W'][:, BI['shin' + s]] = .5; pl['W'][:, BI['thigh' + s]] = .5; plates.append(pl)
    zc = np.interp(b['torso'][1] + 1.2, ax[1][0], ax[1][1]); plates.append(plate(S, np.array([0, b['torso'][1] + 1.35, zc]), -Xa, Ya, -Za, .62, .82, 'chest', .05, .14, 3, soft=4)); m.add('plaques', 'armure', merge(*plates))
    n = b['neck'][1]; h = b['hips'][1]; fz = 1.6; straps = [strap(S, [[q * .75, h + 1.7, -1.5], [q * .95, n - .75, -1.3], [q * .98, n - .05, -.1], [q * .92, n - .8, 1.5], [q * .86, h + 2.6, 1.8], [q * 1.15, h + 1.75, 1.4], [q * 1.7, h + 1.5, .2], [q * 1.2, h + 1.6, -1.3]], .2, ax, suit, 90) for q in (-1, 1)] + [strap(S, [[-.95, h + 3.15, 1.8], [0, h + 3.1, 2.2], [.95, h + 3.15, 1.8]], .12, ax, suit, 24, .09)]; m.add('sangles', 'sangle', merge(*straps))
    m.add('yeux', 'yeuxP', m.eyes(), ao=False); m.add('sourcils', 'sourcilsP', m.proxy('eyebrows_eyebrow010'), True, False); m.add('cils', 'cils', m.proxy('eyelashes_eyelashes02'), True, False); m.add('cheveux', 'cheveuxP', hair, ao=1)
    put('oeilP', png('eyes_brown.png').convert('RGB').resize((512, 512)), 86); put('sourcils', png('eyebrows_eyebrow010.png').convert('RGBA'), 80); put('cils', png('eyelashes_eyelashes02.png').convert('RGBA').resize((512, 512)), 80); put('cheveuxP', png('hair_short01_dye.png').convert('RGBA').resize((1024, 1024), Image.LANCZOS), 82)
    back = outer(S, np.array([[0, b['torso'][1] + 1.35, zc]]), np.array([[0, 0, -1.]]), 3)[0]; fr = outer(S, np.array([[0, h + 3.1, zc]]), np.array([[0, 0, 1.]]), 3)[0]; tmp = m.v[BM['joints'][[x for x in BM['bones'] if x['name'] == 'temporalis01.L'][0]['head']]].mean(0); m.anchors = dict(dos=[0, b['torso'][1] + 1.35, zc - back], poitrine=[0, h + 3.1, zc + fr], cou=[0, n + .15, b['neck'][2]], oreille=[m.v[:13380][(abs(m.v[:13380, 1] - b['head'][1] - .55) < .25)][:, 0].max(), b['head'][1] + .5, b['head'][2] - .1]); return export(m, 1.80)

# ================================================================ ORSO
def orso():
    print('orso'); m = Man({**macro({'old': 1}, .42, .55, .42, .5), 'nose/nose-scale-horiz-incr': .4, 'nose/nose-volume-incr': .5, 'eyes/l-eye-bag-incr': .6, 'eyes/r-eye-bag-incr': .6, 'head/head-age-incr': .7, 'cheek/l-cheek-bones-incr': .4, 'cheek/r-cheek-bones-incr': .4}, dict(blink=BLINK, talk=TALK)); b = m.bone
    robe = m.proxy('outfit_mindfront_kimono'); shoes = m.proxy('shoes_shoes02'); hat = m.proxy('hat_fedora01'); hair = m.proxy('hair_long01'); hc = m.bone['head'] + [0, .8, .1]; hat['p'] = hc + (hat['p'] - hc) * [1.07, 1.05, 1.07]; rim = np.percentile(hat['p'][:, 1], 30); top = hair['p'][hair['t']][..., 1].max(1) > rim + .02; hair['t'] = hair['t'][~top]; hair['u'] = hair['u'][~top]; src = arr(png('outfit_mindfront_kimono.jpg').resize((2048, 2048), Image.LANCZOS)); L = src @ LUM; isl = parts(robe); out = np.zeros_like(src); big = np.bincount(isl)
    for i in np.unique(isl):
        sel = isl == i; k = region(robe, sel, 2048, 12); trim = robe['uv'][robe['u'][sel]].reshape(-1, 2); belt = min(np.ptp(trim[:, 0]), np.ptp(trim[:, 1])) < .06; n = np.clip(L[k] / np.median(L[k]), .5, 1.5); out[k] = np.array([.30, .20, .115] if belt else [.255, .235, .17]) * n[:, None]
    w = nd.gaussian_filter(rng.random((2048, 2048)), 30); w = (w - w.min()) / np.ptp(w); thread = nd.gaussian_filter(rng.random((2048, 2048)), (0, 3)) + nd.gaussian_filter(rng.random((2048, 2048)), (3, 0)) - 1; put('robe', img(out * (.72 + .55 * w)[..., None] * (1 + thread * .9)[..., None]), 80); put('robeN', png('outfit_mindfront_kimono_normal.jpg').convert('RGB').resize((1024, 1024), Image.LANCZOS), 86)
    fing = [x for x in BN if x[0] == 'f' and x[1] in '12345'] + ['hand.L', 'hand.R', 'fore.L', 'fore.R']; sk = m.skin(lambda v: (BW[:, [BI['head'], BI['neck'], BI['chest']]].sum(1) > .5) | (BW[:, [BI[x] for x in fing]].sum(1) > .5)); U = sk['uv'][sk['u']]; U[..., 1] = 1 - U[..., 1]; inb = lambda q: ((U[..., 0] >= q[0]) & (U[..., 0] <= q[2]) & (U[..., 1] >= q[1]) & (U[..., 1] <= q[3])).all(1); H, G = (.63, .17, 1, .86), (.33, .79, .75, 1.); ih = inb(H); ig = inb(G) & ~ih; ok = ih | ig; sk['t'] = sk['t'][ok]; sk['u'] = sk['u'][ok]
    # l'avant-bras partage l'atlas du buste : on ne garde que visage et mains
    im = png('skin_old_caucasian_male.jpg').convert('RGB'); a = im.crop([int(x * 2048) for x in H]); c = im.crop([int(x * 2048) for x in G]); at = Image.new('RGB', (a.width, a.height + c.height)); at.paste(a, (0, 0)); at.paste(c.resize((a.width, c.height)), (0, a.height)); f = a.height / at.height; uv = sk['uv'].copy(); q = uv.copy(); q[:, 1] = 1 - q[:, 1]
    hid = np.unique(sk['u'][ih[ok]]); gid = np.unique(sk['u'][ig[ok]]); uv[hid] = np.stack([(q[hid, 0] - H[0]) / (H[2] - H[0]), 1 - (q[hid, 1] - H[1]) / (H[3] - H[1]) * f], 1); uv[gid] = np.stack([(q[gid, 0] - G[0]) / (G[2] - G[0]), 1 - f - (q[gid, 1] - G[1]) / (G[3] - G[1]) * (1 - f)], 1); sk['uv'] = uv; t = arr(at) * [.52, .46, .415]; put('peauO', img(t), 88); put('peauON', bump(arr(at) @ LUM, 8), 84)
    m.add('peau', 'peauO', sk, True); m.add('robe', 'robe', robe); m.add('chaussures', 'bottes', shoes); m.add('chapeau', 'chapeau', hat); h = arr(png('outfit_fedora01.jpg').resize((512, 512))); l = h @ LUM; put('chapeau', img(np.array([.34, .215, .115]) * np.clip(l / np.median(l), .3, 1.8)[..., None]), 82); put('chapeauN', png('outfit_fedora01_normal.jpg').convert('RGB').resize((512, 512)), 84)
    # barbe : mèches plantées sur la mâchoire
    j = lambda n: m.v[HEADS[n]].mean(0); mouth = (m.v[TAILS['oris01']].mean(0) + m.v[TAILS['oris05']].mean(0)) / 2; p = m.v; nrm = normals(p, m.t); R = p - mouth; hw = abs(j('oris03.L')[0] - 0) + .25; head = BW[:, BI['head']] > .6; z0 = b['head'][2]
    ang = np.arctan2(abs(p[:, 0]), p[:, 2] - z0); under = R[:, 1] < -.18 - .0 * ang; cheek = (R[:, 1] < .05 + .55 * np.clip(ang - .45, 0, 1)) & (ang > .5) & (ang < 1.45); chin = under & (ang < 1.45); mou = (R[:, 1] > .12) & (R[:, 1] < .36) & (abs(R[:, 0]) < hw + .12) & (ang < .8); zone = head & (chin | cheek | mou) & (R[:, 1] > -.95) & (nrm[:, 1] > -.93)
    ft = m.t[zone[m.t].all(1) & ~m.dead[m.t].any(1)]; vis = outer(scene(dict(p=m.v, t=m.t)), p[ft].mean(1) + nrm[ft].mean(1) * .06, nrm[ft].mean(1), 1.5); ft = ft[np.isnan(vis)]; area = np.linalg.norm(np.cross(p[ft[:, 1]] - p[ft[:, 0]], p[ft[:, 2]] - p[ft[:, 0]]), axis=1); P = []; Nm = []; T = []; UV = []; Wt = []; N = 820
    for f_ in rng.choice(len(ft), N, p=area / area.sum()):
        r1, r2 = rng.random(2); r1 = np.sqrt(r1); bc = np.array([1 - r1, r1 * (1 - r2), r1 * r2]); o = bc @ p[ft[f_]]; nn = bc @ nrm[ft[f_]]; rel = o - mouth; mst = rel[1] > .1; an = np.arctan2(abs(o[0]), o[2] - z0); ln = (.62 if mst else np.interp(an, [0, .5, 1.45], [2.5, 1.9, .55])) * rng.uniform(.75, 1.15); side = np.sign(o[0] + rng.normal(0, .05)); d = nn * (.55 if not mst else .4) + np.array([side * (.85 if mst else .1), -.55 if mst else -.75, .1]); d /= np.linalg.norm(d); wd = np.cross(d, nn); wd = wd / np.linalg.norm(wd) + rng.normal(0, .22, 3); wd /= np.linalg.norm(wd); w = rng.uniform(.13, .2) * (.75 if mst else 1); col = rng.integers(4); q = o - nn * .03; base = len(P); seg = 7
        for k in range(seg):
            s = k / (seg - 1); nb = nn * (1 - .5 * s) + np.array([o[0] * .35, .1, .55]) + wd * 0; nb /= np.linalg.norm(nb); Nm += [nb - wd * .35, nb + wd * .35]; ww = w * (1 - .35 * s); P += [q - wd * ww, q + wd * ww]; UV += [[(col + .06) / 4, 1 - s], [(col + .94) / 4, 1 - s]]; Wt += [BW[ft[f_][0]] * (1 - .0) + 0] * 2; d = d + np.array([-o[0] * .16 * (0 if mst else 1), -.42, .03 if s < .5 else -.02]); d /= np.linalg.norm(d); q = q + d * ln / seg
            if k < seg - 1: i = base + k * 2; T += [[i, i + 1, i + 3], [i, i + 3, i + 2]]
    m.add('barbe', 'barbe', dict(p=np.array(P), N=np.array(Nm) / np.linalg.norm(np.array(Nm), axis=1, keepdims=True), t=np.array(T), u=np.array(T), uv=np.array(UV), W=np.array(Wt)), ao=1); put('barbe', strands(), 82); m.add('cheveux', 'cheveuxO', hair, ao=1); put('cheveuxO', png('hair_long01_dye.png').convert('RGBA').resize((1024, 1024), Image.LANCZOS), 80)
    m.add('yeux', 'yeuxO', m.eyes(), ao=False); m.add('sourcils', 'sourcilsO', m.proxy('eyebrows_eyebrow010'), True, False); put('oeilO', png('eyes_brownlight.png').convert('RGB').resize((512, 512)), 86)
    # cape : enveloppe tendue sur la pose finale, puis tombée droite avec des plis
    G = {}; pose = dict(ORSO)
    for n in BN:
        pr = PARENT[n]; loc = np.eye(3)
        if n[:3] == 'arm': d = b['fore' + n[3:]] - b[n]; loc = euler(*pose['arm' + n[3:]]) @ rot(d, np.array([0, -1., 0]))
        elif n[:4] == 'fore': d = b['hand' + n[4:]] - b[n]; e = b[n] - b['arm' + n[4:]]; loc = rot(e, np.array([0, -1., 0])).T @ euler(*pose['fore' + n[4:]]) @ rot(d, np.array([0, -1., 0]))
        if pr is None: G[n] = (np.eye(3), np.zeros(3)); continue
        Rp, tp = G[pr]; Rn = Rp @ loc; G[n] = (Rn, Rp @ b[n] + tp - Rn @ b[n])
    M = np.stack([G[n][0] for n in BN]); Tr = np.stack([G[n][1] for n in BN]); skinned = lambda q, W: np.einsum('vb,bij,vj->vi', W, M, q) + W @ Tr; allp = np.concatenate([skinned(robe['p'][np.unique(robe['t'])], robe['W'][np.unique(robe['t'])])]); c0 = np.array([0, b['neck'][1] - .35, b['neck'][2] + .05]); q = allp - c0; ang = np.arctan2(q[:, 0], q[:, 2]); rho = np.hypot(q[:, 0], q[:, 2]); nth = 150; th = np.linspace(.36, 2 * np.pi - .36, nth); ns = 46; prof = []
    for a_ in th:
        dd = np.angle(np.exp(1j * (ang - a_))); k = (abs(dd) < .16) & (q[:, 1] < .9) & (q[:, 1] > -5.8); pts = np.stack([rho[k] + .16, q[k, 1] + .12], 1); start = np.array([.78, .42]); pts = pts[pts[:, 0] > .6]; pts = pts[np.argsort(-pts[:, 1])]; hull = [start]; cur = start; an = 0.
        while True: # enveloppe convexe : du cou vers le point le plus écarté
            cand = pts[(pts[:, 0] > cur[0] + 1e-6)]; 
            if not len(cand): break
            v = cand - cur; s = np.arctan2(v[:, 1], v[:, 0]); i = np.argmax(s); 
            if s[i] < -1.5: break
            cur = cand[i]; hull.append(cur)
        end = 5.6 if abs(np.angle(np.exp(1j * a_))) > 1.2 else 5.2; hull.append(np.array([cur[0] + .22, -end])); hull = np.array(hull); l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(hull, axis=0), axis=1))]); s = np.linspace(0, l[-1], ns); prof.append(np.stack([np.interp(s, l, hull[:, 0]), np.interp(s, l, hull[:, 1])], 1))
    prof = nd.gaussian_filter(np.array(prof), (4, 1.2, 0), mode='nearest'); s = np.linspace(0, 1, ns); fold = np.zeros((nth, ns)); u_ = np.linspace(0, 1, nth)
    for k, am in ((17, .11), (29, .05), (9, .09)): fold += am * np.sin(u_[:, None] * k * 6.283 + 1.3 * np.sin(s * 3 + k) + k)
    prof[..., 0] += fold * np.clip((s - .3) / .5, 0, 1) ** 1.2 * 1.35 + .02; P = np.stack([np.sin(th)[:, None] * prof[..., 0], prof[..., 1], np.cos(th)[:, None] * prof[..., 0]], -1) + c0; t = grid(nth, ns); P = P.reshape(-1, 3); out = P[t[900, 0]] - c0; out[1] = 0; t = t if np.cross(P[t[900, 1]] - P[t[900, 0]], P[t[900, 2]] - P[t[900, 0]]) @ out > 0 else t[:, ::-1]; W = np.zeros((len(P), len(BN))); lowr = np.clip((c0[1] - P[:, 1] - 1) / 3.5, 0, 1); W[:, BI['chest']] = 1 - lowr; W[:, BI['hips']] = lowr; uv = np.stack(np.meshgrid(u_ * 1.9, s * .75, indexing='ij'), -1).reshape(-1, 2); cape = dict(p=P, t=t, u=t, uv=uv, W=W); m.add('cape', 'cape', cape, ao=2)
    m.anchors = dict(cou=[0, b['neck'][1], b['neck'][2]], broche=[0, 0, 0]); return export(m, 1.74)
ORSO = {'arm.R': (-.55, 0, -.16), 'fore.R': (-.95, 0, 0), 'arm.L': (-.05, 0, .13), 'fore.L': (-.25, 0, 0)}

# ================================================================ LE GARDIEN
def gardien():
    print('gardien'); m = Man({**macro({'young': .55, 'old': .45}, 1, .6, .75, .9), 'head/head-square': .5, 'chin/chin-prominent-incr': .5, **ANGRY}, {}); b = m.bone; robe = m.proxy('outfit_wdg_mycenaean_tunic'); m.dead[:] = m.dead; ax, _ = torsoaxis(m)
    q = m.skin(lambda v: np.ones(len(v), bool)); drape = robe; st = merge(dict(q, uv=q['uv']), drape); m.add('pierre', 'pierre', st); S = scene(st); pl = []; h = b['hips'][1]; n = b['neck'][1]
    for s, k in (('.R', -1), ('.L', 1)):
        sh = b['arm' + s]; el = b['fore' + s]; w = b['hand' + s]; d = (el - sh) / np.linalg.norm(el - sh); Z = np.array([k * .62, .72, .06]); Z -= d * (Z @ d); Z /= np.linalg.norm(Z)
        for i, (o, au, av) in enumerate(((-.1, 1.35, .75), (.75, 1.2, .5), (1.35, 1.1, .42))): pl.append(plate(S, sh + d * (.2 + o), np.cross(d, Z), -d, Z, au, av, 'arm' + s, .3 - i * .09, .16, 2.4, cyl=i > 0))
        e = (w - el) / np.linalg.norm(w - el); Z = np.array([0., .75, .35]); Z -= e * (Z @ e); Z /= np.linalg.norm(Z); pl.append(plate(S, el + (w - el) * .56, np.cross(e, Z), -e, Z, 2.4, .85, 'fore' + s, .06, .12, 1.5, cyl=True)); kn, f = b['shin' + s], b['foot' + s]; d = (f - kn) / np.linalg.norm(f - kn); pl.append(plate(S, kn + (f - kn) * .45, Xa, -d, Za, 1.7, 1.75, 'shin' + s, .06, .13, 1.6, cyl=True)); pl.append(plate(S, kn + [0, .15, 0], Xa, Ya, Za, .95, .6, 'shin' + s, .12, .15, 1.8))
    pl.append(plate(S, np.array([0, h + 3.6, .1]), Xa, Ya, Za, 1.15, 1.15, 'chest', .08, .15, 3, cyl=True, soft=3)); pl.append(plate(S, np.array([0, h + 3.6, .1]), -Xa, Ya, -Za, 1.1, 1.2, 'chest', .08, .15, 3, cyl=True, soft=3)); pl.append(plate(S, np.array([0, h + .7, .05]), Xa, Ya, Za, 3.05, .3, 'hips', .1, .16, 2.6, cyl=True, cut=0))
    hd = b['head'] + [0, .72, .1]; pl.append(plate(S, hd, Xa, -Za * 1., Ya, 1.75, 1.42, 'head', .1, .13, 2.2, n=44, cut=.25)); 
    for k in (-1, 1): pl.append(plate(S, hd + [0, -.5, 0], np.array([0, 0, -k * 1.]), Ya, np.array([k * 1., 0, 0]), .62, .62, 'head', .08, .1, 1.6))
    m.add('bronze', 'bronze', merge(*pl)); j = lambda n: m.v[HEADS[n]].mean(0); m.add('yeux', 'braise', m.eyes(), ao=False); m.anchors = dict(tete=[0, hd[1], hd[2]], casque=[0, hd[1] + outer(S, np.array([hd]), np.array([[0, 1., 0]]), 3)[0], hd[2]], poitrine=[0, h + 3.6, .1 + outer(S, np.array([[0, h + 3.6, .1]]), np.array([[0, 0, 1.]]), 3)[0]]); return export(m, 3.5)

def main():
    data = dict(pilote=pilote(), orso=orso(), gardien=gardien()); data['tex'] = TEX; s = json.dumps(data, separators=(',', ':')); open(OUT, 'w').write('// Fabriqué par tools/build-cast.py à partir des données MakeHuman (CC0). Ne pas modifier à la main.\nwindow.HO.CAST=' + s + ';\n'); print('cast.js', len(s) // 1024, 'Ko')
if __name__ == '__main__': main()
