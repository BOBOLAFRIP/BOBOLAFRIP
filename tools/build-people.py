#!/usr/bin/env python3
"""Fabrique js/people.js : sept corps d'habitants et leur garde-robe, à partir des données MakeHuman (CC0).

  python3 tools/build-people.py <dossier assets du paquet npm ara3d-data> [corps…]      (numpy, scipy, pillow, trimesh, embreex)

Les vêtements ne viennent d'aucun modèle moderne : ils sont taillés ici, en projetant des surfaces sur chaque corps.
Chaque pièce porte un index complet (de près) et un index très allégé (de loin) sur les mêmes sommets.
"""
import heapq, importlib.util, multiprocessing, os, pickle, sys
import numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components as connected
HERE = os.path.dirname(os.path.abspath(__file__)); sp = importlib.util.spec_from_file_location('cast', os.path.join(HERE, 'build-cast.py')); K = importlib.util.module_from_spec(sp); sp.loader.exec_module(K)
BN, BI, BW, PARENT, B, BM = K.BN, K.BI, K.BW, K.PARENT, K.B, K.BM
OUT = os.path.join(HERE, '..', 'js', 'people.js'); NB = 13380
ease = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

# ---------------------------------------------------------------- bruit simple
def noise(p, seed=0):
    p = np.asarray(p, float); i = np.floor(p).astype(np.int64); f = p - i; f = f * f * (3 - 2 * f); out = 0
    for c in np.ndindex(*(2,) * p.shape[-1]):
        h = np.full(p.shape[:-1], seed * 7919 + 17, np.int64); w = np.ones(p.shape[:-1])
        for k, o in enumerate(c): h = (h * 31 + (i[..., k] + o) * (374761 + 6682 * k)) & 0xffffffff; w = w * (f[..., k] if o else 1 - f[..., k])
        h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff; out = out + w * ((h ^ (h >> 16)) & 0xffff) / 65535.
    return out

# ---------------------------------------------------------------- allègement : on replie des arêtes sur un sommet existant (les UV et les coutures sont gardées)
def decimate(p, t, u, target, weight=None, stop=1e9):
    p = np.asarray(p, float); T = [list(map(int, x)) for x in t]; U = [list(map(int, x)) for x in u]; at = {}
    for i, x in enumerate(T):
        for v in x: at.setdefault(v, set()).add(i)
    P = [tuple(x) for x in p]; w = np.ones(len(p)) if weight is None else weight; Q = np.zeros((len(p), 10)); a, b, c = p[t[:, 0]], p[t[:, 1]], p[t[:, 2]]; n = np.cross(b - a, c - a); ar = np.linalg.norm(n, axis=1); n = n / np.maximum(ar, 1e-12)[:, None]; d = -(n * a).sum(1); q = np.stack([n[:, 0] ** 2, n[:, 0] * n[:, 1], n[:, 0] * n[:, 2], n[:, 0] * d, n[:, 1] ** 2, n[:, 1] * n[:, 2], n[:, 1] * d, n[:, 2] ** 2, n[:, 2] * d, d * d], 1) * ar[:, None]
    for k in range(3): np.add.at(Q, t[:, k], q)
    scale = np.ptp(p, 0).max(); Q[:, [0, 4, 7]] += 1e-7 * ar.mean(); Q = Q.tolist()
    for i, x in enumerate(P): # rappel vers la place d'origine
        e = 1e-7 * ar.mean(); Q[i][3] -= e * x[0]; Q[i][6] -= e * x[1]; Q[i][8] -= e * x[2]; Q[i][9] += e * (x[0] ** 2 + x[1] ** 2 + x[2] ** 2)
    W = [float(x) for x in w]; alive = len(T); ver = {}
    def err(q, x): X, Y, Z = x; return q[0] * X * X + 2 * q[1] * X * Y + 2 * q[2] * X * Z + 2 * q[3] * X + q[4] * Y * Y + 2 * q[5] * Y * Z + 2 * q[6] * Y + q[7] * Z * Z + 2 * q[8] * Z + q[9]
    def cost(a, b): l = sum((P[a][k] - P[b][k]) ** 2 for k in range(3)); return (max(0, err(Q[a], P[b]) + err(Q[b], P[b])) + 1e-6 * l) * W[a]
    heap = []
    def near(v):
        s = set()
        for i in at[v]: s.update(T[i])
        s.discard(v); return s
    def push(v):
        for n in near(v):
            for a, b in ((v, n), (n, v)): heapq.heappush(heap, (cost(a, b), a, b, ver.get(a, 0), ver.get(b, 0)))
    for v in list(at): push(v)
    def normal(a, b, c): x, y, z = P[a], P[b], P[c]; e = [y[k] - x[k] for k in range(3)]; f = [z[k] - x[k] for k in range(3)]; return (e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0])
    while alive > target and heap:
        c, a, b, va, vb = heapq.heappop(heap)
        if a not in at or b not in at or ver.get(a, 0) != va or ver.get(b, 0) != vb: continue
        if c > stop: break
        sh = at[a] & at[b]
        if not sh or len(sh) > 2: continue
        A = [i for i in at[a]]; edge = len([1 for n in near(a) if len(at[a] & at[n]) == 1]) # a sur un bord ?
        if edge and len(sh) != 1: continue
        if len(near(a) & near(b)) != len(sh): continue
        m = {}; bad = False
        for i in sh:
            ua, ub = U[i][T[i].index(a)], U[i][T[i].index(b)]
            if m.get(ua, ub) != ub: bad = True
            m[ua] = ub
        if bad or any(U[i][T[i].index(a)] not in m for i in A): continue
        for i in A:
            if i in sh: continue
            x = T[i]; n0 = normal(*x); n1 = normal(*[b if v == a else v for v in x]); dt = sum(n0[k] * n1[k] for k in range(3)); l0 = sum(k * k for k in n0) ** .5; l1 = sum(k * k for k in n1) ** .5
            if dt < .25 * l0 * l1 or l1 < 1e-9: bad = True; break
        if bad: continue
        for i in sh:
            for v in T[i]: at[v].discard(i)
            alive -= 1
        for i in A:
            if i in sh: continue
            k = T[i].index(a); T[i][k] = b; U[i][k] = m[U[i][k]]; at[b].add(i)
        del at[a]; Q[b] = [x + y for x, y in zip(Q[a], Q[b])]; W[b] = max(W[b], W[a] * .5)
        for v in near(b) | {b}: ver[v] = ver.get(v, 0) + 1
        push(b)
        for v in near(b): push(v)
    keep = sorted({i for s in at.values() for i in s}); return np.array([T[i] for i in keep]), np.array([U[i] for i in keep])

# ---------------------------------------------------------------- outils de couture (décimètres, corps au repos bras écartés)
def sheet(P, UV, closed, out): # P[nu, nv, 3] -> maillage orienté vers l'extérieur ; out(point) donne une direction sortante
    nu, nv = P.shape[:2]; i, j = np.meshgrid(np.arange(nu - (0 if closed else 1)), np.arange(nv - 1), indexing='ij'); i = i.ravel(); j = j.ravel(); q = lambda a, b: (a % nu) * nv + b; qu = lambda a, b: a * nv + b
    t = np.concatenate([np.stack([q(i, j), q(i + 1, j), q(i + 1, j + 1)], 1), np.stack([q(i, j), q(i + 1, j + 1), q(i, j + 1)], 1)]); u = np.concatenate([np.stack([qu(i, j), qu(i + 1, j), qu(i + 1, j + 1)], 1), np.stack([qu(i, j), qu(i + 1, j + 1), qu(i, j + 1)], 1)])
    p = P.reshape(-1, 3); n = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); c = p[t].mean(1)
    if (n * out(c)).sum() < 0: t = t[:, ::-1]; u = u[:, ::-1]
    ok = np.linalg.norm(n, axis=1) > 1e-7; return dict(p=p, t=t[ok], u=u[ok], uv=UV.reshape(-1, 2))
def sub(m, keep): return dict(m, t=m['t'][keep], u=m['u'][keep])
def edges(m): # arêtes de bord, orientées, avec le triangle qui les porte
    t = m['t']; e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); f = np.tile(np.arange(len(t)), 3); k = e.min(1) * 10000000 + e.max(1); _, i, c = np.unique(k, return_index=True, return_counts=True); i = i[c == 1]; return e[i], f[i]
def lap(p, t, n, fix=None, k=1.):
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); e = np.unique(np.concatenate([e, e[:, ::-1]]), axis=0); c = np.maximum(np.bincount(e[:, 0], minlength=len(p)), 1)
    for _ in range(n):
        s = np.zeros_like(p); np.add.at(s, e[:, 0], p[e[:, 1]]); q = p * (1 - k) + s / c[:, None] * k; q[np.bincount(e[:, 0], minlength=len(p)) == 0] = p[np.bincount(e[:, 0], minlength=len(p)) == 0]; p = q if fix is None else np.where(fix[:, None], p, q)
    return p
def hemd(m): # uv.y = distance au bord, en mètres
    e = np.concatenate([m['t'][:, [0, 1]], m['t'][:, [1, 2]], m['t'][:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); l = np.linalg.norm(m['p'][e[:, 0]] - m['p'][e[:, 1]], axis=1); d = np.full(len(m['p']), 1e3); d[np.unique(edges(m)[0])] = 0
    for _ in range(60): q = d.copy(); np.minimum.at(q, e[:, 0], d[e[:, 1]] + l); d = q
    return np.minimum(d, 20) * .1
def hem(m, r=.05, inside=.16): # ourlet : le bord s'arrondit et rentre, pour que le tissu ait une épaisseur
    p, W = m['p'], m['W']; e, f = edges(m)
    if not len(e): return m
    n = K.normals(p, m['t']); d = np.zeros_like(p); c = p[m['t'][f]].mean(1)
    for k in range(2): x = p[e[:, k]] - c; np.add.at(d, e[:, k], x)
    b = np.unique(e); T = np.zeros_like(p); T[:] = 0; g = p[e[:, 1]] - p[e[:, 0]]; np.add.at(T, e[:, 0], g); np.add.at(T, e[:, 1], g); T = unit(T); D = d - n * (d * n).sum(1, keepdims=True); D -= T * (D * T).sum(1, keepdims=True); D = unit(D)
    N = len(p); at = np.full(N, -1); at[b] = np.arange(len(b)); r1 = p[b] + D[b] * r * .8 - n[b] * r * .5; r2 = p[b] + D[b] * r * .2 - n[b] * r * 1.5; r3 = p[b] - D[b] * inside - n[b] * r * 1.3; M = len(b); A, C = e[:, 0], e[:, 1]; T2 = [m['t']]; U2 = [m['u']]
    # UV du bord : on reprend celles du sommet
    uvAt = np.zeros((N, 2)); uvAt[m['t'].ravel()] = m['uv'][m['u'].ravel()]; NU = len(m['uv']); cu = np.zeros(N, int); cu[m['t'].ravel()] = m['u'].ravel(); ring = [lambda v: v, lambda v: N + at[v], lambda v: N + M + at[v], lambda v: N + 2 * M + at[v]]; ringu = [lambda v: cu[v], lambda v: NU + at[v], lambda v: NU + M + at[v], lambda v: NU + 2 * M + at[v]]
    for k in range(3): a0, a1, b0, b1 = ring[k](A), ring[k](C), ring[k + 1](A), ring[k + 1](C); T2 += [np.stack([a1, a0, b0], 1), np.stack([a1, b0, b1], 1)]; a0, a1, b0, b1 = ringu[k](A), ringu[k](C), ringu[k + 1](A), ringu[k + 1](C); U2 += [np.stack([a1, a0, b0], 1), np.stack([a1, b0, b1], 1)]
    q = uvAt[b]; return dict(m, p=np.concatenate([p, r1, r2, r3]), W=np.concatenate([W, W[b], W[b], W[b]]), uv=np.concatenate([m['uv'], q, q, q]), t=np.concatenate(T2), u=np.concatenate(U2))
def tight(m): # ne garde que les sommets utilisés
    k, i = np.unique(m['t'], return_inverse=True); k2, i2 = np.unique(m['u'], return_inverse=True); o = dict(m, p=m['p'][k], W=m['W'][k], t=i.reshape(-1, 3), uv=m['uv'][k2], u=i2.reshape(-1, 3))
    return o
def cat(*ms): return K.merge(*[tight(m) for m in ms])

class Body(K.Man):
    def __init__(s, targets, morphs, stout=0):
        super().__init__(targets, morphs); s.stout = stout; b = s.bone; s.hipY = b['hips'][1]; s.neckY = b['neck'][1]; s.headY = b['head'][1]; s.tree = cKDTree(s.v[:NB]); s.full = s.skin(lambda v: np.arange(len(v)) < NB, False); s.pose()
        y = np.linspace(s.hipY - 1, s.headY, 14); z = []
        for q in y: k = (abs(s.v[:NB, 1] - q) < .35) & (abs(s.v[:NB, 0]) < 1.1); z.append((s.v[:NB][k, 2].min() + s.v[:NB][k, 2].max()) / 2 if k.any() else 0)
        s.axis = lambda Y: np.interp(Y, y, z); s.eye = np.array([0, s.v[K.HEADS['eye.L']].mean(0)[1], s.bone['head'][2]]); s.boot = .56 * np.linalg.norm(s.bone['shin.L'] - s.bone['foot.L']); s.waistY = s.hipY + 1.55 * (b['neck'][1] - s.hipY) / 4.6
    # Pose de couture : bras le long du corps
    def pose(s):
        b = s.bone; G = {}
        for n in BN:
            pr = PARENT[n]; loc = np.eye(3)
            if n[:3] == 'arm': d = b['fore' + n[3:]] - b[n]; loc = K.euler(-.04, 0, .16 if n.endswith('.L') else -.16) @ K.rot(d, np.array([0, -1., 0]))
            elif n[:4] == 'fore': d = b['hand' + n[4:]] - b[n]; e = b[n] - b['arm' + n[4:]]; loc = K.rot(e, np.array([0, -1., 0])).T @ K.euler(-.2, 0, 0) @ K.rot(d, np.array([0, -1., 0]))
            if pr is None: G[n] = (np.eye(3), np.zeros(3)); continue
            Rp, tp = G[pr]; Rn = Rp @ loc; G[n] = (Rn, Rp @ b[n] + tp - Rn @ b[n])
        s.M = np.stack([G[n][0] for n in BN]); s.T = np.stack([G[n][1] for n in BN])
    def down(s, p, W): return np.einsum('vb,bij,vj->vi', W, s.M, p) + W @ s.T
    def up(s, p, W): A = np.einsum('vb,bij->vij', W, s.M); return np.linalg.solve(A, (p - W @ s.T)[..., None])[..., 0]
    def near(s, p, k=8, only=None): # poids du corps à l'endroit le plus proche
        d, i = s.tree.query(p, k); w = 1 / (d + .05); W = (BW[i] * w[..., None]).sum(1)
        if only: W = W * np.isin(BN, only)[None]; W[W.sum(1) < 1e-6, BI['spine']] = 1
        return W / np.maximum(W.sum(1, keepdims=True), 1e-9)

ARMS = [n for n in BN if n[:3] in ('arm',) or n[:4] == 'fore' or n[:4] == 'clav' or n[:3] == 'sh.']; TRUNK = ['hips', 'spine', 'torso', 'chest']; LEGS = [a + s for a in ('thigh', 'shin') for s in ('.L', '.R')]
def tube(b, side): # repère du bras : position le long (0 épaule, 1 coude, 2 poignet), centre, angle
    A, E_, H = b.bone['arm' + side], b.bone['fore' + side], b.bone['hand' + side]
    def f(p):
        ab, eh = E_ - A, H - E_; t1 = ((p - A) @ ab) / (ab @ ab); t2 = ((p - E_) @ eh) / (eh @ eh); lo = t1 < 1; t = np.where(lo, np.minimum(t1, 1), 1 + np.maximum(t2, 0)); c = np.where(lo[:, None], A + ab * t1[:, None], E_ + eh * t2[:, None]); return t, c
    return f

# Haut : le corps lui-même, lissé puis gonflé, manches comprises
def haut(b, gap=.16, sleeve=(.10, .34), reach=1.93, seed=1, arms=True, low=None, neck=.16, tris=1500, light=190):
    v = b.v; low = b.hipY - .5 if low is None else low; keep = np.ones(len(v), bool); keep[NB:] = False; R = BW[:, [BI[x] for x in TRUNK + ARMS + LEGS + ['neck']]].sum(1) > .5; keep &= R; T = np.zeros(len(v)); C = v.copy(); arm = np.zeros(len(v)); ang = np.arctan2(v[:, 0], v[:, 2] - b.axis(v[:, 1])) * 1.5
    for s in ('.R', '.L'):
        k = BW[:, [BI['arm' + s], BI['fore' + s], BI['hand' + s]] + [BI[x] for x in BN if x[0] == 'f' and x[1] in '12345' and x.endswith(s)]].sum(1); t, c = tube(b, s)(v); m = k > .5; T[m] = t[m]; C[m] = c[m]; arm = np.maximum(arm, k); X = np.cross(b.bone['fore' + s] - b.bone['arm' + s], [0, 0, 1.]); X = unit(X); ang[m] = np.arctan2((v[m] - c[m]) @ X, (v[m] - c[m])[:, 2]) * .5
    keep &= v[:, 1] > low; keep &= ~((arm > .5) & (T > (reach if arms else .16))); zc = b.bone['neck'][2]; rn = np.hypot(v[:, 0], v[:, 2] - zc); keep &= ~((v[:, 1] > b.neckY + neck - .32 * np.clip((v[:, 2] - zc) / .9, 0, 1)) & (arm < .3)); t = b.t; u = b.u; ok = keep[t].all(1); m = dict(p=v.copy(), t=t[ok], u=u[ok], uv=np.zeros((len(b.uv), 2)), W=BW)
    g_ = connected(coo_matrix((np.ones(len(m['t']) * 2), (np.concatenate([m['t'][:, 0], m['t'][:, 1]]), np.concatenate([m['t'][:, 1], m['t'][:, 2]]))), shape=(len(v),) * 2), False)[1][m['t'][:, 0]]; m = sub(m, g_ == np.bincount(g_).argmax()) # sans îlots
    n = K.normals(v, b.t); e, _ = edges(m); rim = np.zeros(len(v), bool); rim[e.ravel()] = True; p = v.copy(); g = gap * (1 + .5 * b.stout)
    for s in ('.R', '.L'): k = rim & (T > 1) & (np.sign(v[:, 0]) == (1 if s == '.L' else -1)); p[k] += (reach - T[k])[:, None] * (b.bone['hand' + s] - b.bone['fore' + s])
    nb = np.concatenate([e, e[:, ::-1]]); cn = np.maximum(np.bincount(nb[:, 0], minlength=len(v)), 1)
    def loop(p, k=6):
        for _ in range(k): q = np.zeros_like(p); np.add.at(q, nb[:, 0], p[nb[:, 1]]); p = np.where(rim[:, None], p * .5 + q / cn[:, None] * .5, p)
        return p
    col = rim & (arm < .5) & (v[:, 1] > b.neckY - 1.2) & (abs(v[:, 0]) < 1.5) # encolure : une boucle lisse, ajustée par harmoniques
    def ronde(p, out=0):
        q = p[col] - [0, 0, zc]; f = np.arctan2(q[:, 0], q[:, 2]); A = np.stack([np.ones(len(f)), np.cos(f), np.cos(2 * f)], 1); rr = np.hypot(q[:, 0], q[:, 2]); y = A @ np.linalg.lstsq(A, q[:, 1], rcond=None)[0]; o = A @ np.linalg.lstsq(A, rr, rcond=None)[0] + out; p = p.copy(); p[col] = np.stack([np.sin(f) * o, y, np.cos(f) * o + zc], 1); return p
    p = loop(p, 10); p = ronde(p)
    for it in range(14): p = lap(p, m['t'], 2, rim, .8); d = ((p - v) * n).sum(1); p += n * np.maximum(0, g * np.where(rim & (arm < .3), .6, 1) - d)[:, None]; p = loop(p, 1)
    p = ronde(p, .03); p = lap(p, m['t'], 2, rim, .6); a = ease(.35, .8, arm); w = np.interp(T, [0, .5, 1, 1.4, 1.95], [.02, sleeve[0] * .7, sleeve[0], (sleeve[0] + sleeve[1]) / 2, sleeve[1]]); rad = p - C; p += unit(rad) * (w * a)[:, None]
    # plis : coude, aisselle, taille
    fold = np.exp(-((T - 1.02) / .3) ** 2) * np.sin(T * 26 + 1.6 * np.sin(ang * 5)) * .05 + ease(1.25, 1.9, T) * .055 * np.sin(ang * 12 + T * 3) ; fold = np.where(arm > .5, fold, 0); tw = ease(b.waistY + 1.7, b.waistY + .1, v[:, 1]) * (arm < .3); fold += tw * .06 * np.sin(np.arctan2(v[:, 0], v[:, 2]) * 11 + v[:, 1] * 1.5) + (arm < .5) * .07 * (noise(v * [1.1, .8, 1.1] + 3, seed) - .5); p += K.normals(p, m['t']) * fold[:, None]
    m['p'] = p; k = np.zeros(len(b.uv)); vi = np.zeros(len(b.uv), int); vi[m['u'].ravel()] = m['t'].ravel(); h = hemd(m); m['uv'] = np.stack([ang[vi] * .1, h[vi]], 1); W = BW.copy(); W[:, [BI[x] for x in BN if x not in TRUNK + ARMS]] = 0; W = np.where(W.sum(1, keepdims=True) > .2, W, BW); W /= W.sum(1, keepdims=True); m['W'] = W; m = tight(m); m['uv'] = m['uv']
    return m

def hull(pts, th): # rayon de l'enveloppe convexe d'un nuage (x, z) dans les directions th
    ph = np.linspace(0, 2 * np.pi, 73)[:-1]; h = (pts @ np.stack([np.sin(ph), np.cos(ph)])).max(0); c = np.cos(th[:, None] - ph[None]); return np.where(c > .08, h[None] / np.maximum(c, .08), 1e9).min(1)
def legw(b, p, soft=1.1, knee=1.):
    y = p[:, 1]; k = ease(b.hipY + .5, b.hipY - 1.3, y); kn = b.bone['shin.L'][1]; ks = ease(kn + .55, kn - .75, y) * knee; L = ease(-soft, soft, p[:, 0]); W = np.zeros((len(p), len(BN))); W[:, BI['hips']] = 1 - k
    for s, q in (('.L', L), ('.R', 1 - L)): W[:, BI['thigh' + s]] = k * q * (1 - ks); W[:, BI['shin' + s]] = k * q * ks
    up_ = ease(b.waistY - .1, b.waistY + .5, y); W[:, BI['hips']] *= 1 - up_; W[:, BI['spine']] += up_ * (1 - k); return W / W.sum(1, keepdims=True)
# Jupe, robe ou basque : une nappe tendue sur l'enveloppe des jambes, avec des plis qui s'ouvrent vers le bas
def jupe(b, over, bottom, flare=1., folds=11, amp=.09, nu=60, nv=12, top=None, seed=2, front=0):
    top = b.waistY + .1 if top is None else top; Y = top + (bottom - top) * np.linspace(0, 1, nv) ** .92; th = np.linspace(0, 2 * np.pi, nu, endpoint=False); pts = np.concatenate([b.v[:NB][BW[:NB, [BI[x] for x in ARMS]].sum(1) < .3]] + [q['p'][q['W'][:, [BI[x] for x in ARMS]].sum(1) < .35] for q in over]); R = []; cz = b.axis(top)
    armW = lambda q: q
    for y in Y:
        d = .3; s = pts[(abs(pts[:, 1] - y) < d) & (abs(pts[:, 0]) < 2.6)]; s = s if len(s) > 6 else pts[abs(pts[:, 1] - y) < .8]; R.append(hull(s[:, [0, 2]] - [0, cz], th))
    R = np.array(R).T; s = np.linspace(0, 1, nv); base = np.maximum.accumulate(R, 1); R = R * .35 + base * .65; R = np.maximum(R, base * (1 - .0 * s)); R = nd.gaussian_filter(R, (1.6, .8), mode=('wrap', 'nearest')); grow = flare * (.10 + .95 * s ** 1.25); ell = 1 + .25 * abs(np.cos(th))[:, None]; f = np.zeros((nu, nv)); u = th[:, None]
    for k, a in ((folds, 1), (int(folds * 1.7) + 1, .45), (int(folds * .45) + 1, .6)): f += a * np.sin(u * k + 1.1 * np.sin(s[None] * 2.4 + k) + k * 1.7 + 1.3 * np.sin(u * 2 + k))
    f = f / 1.6; R = R + .04 + .09 * ease(0, .25, s)[None] + np.maximum(grow - flare * .1 * ease(.2, 0, s), 0) * ell + f * (amp * (R + 1.) * ease(.02, .9, s)[None]); P = np.stack([np.sin(u) * R, np.broadcast_to(Y, R.shape) + .06 * f * s, np.cos(u) * R + cz], -1); P[:, -1, 1] += .05 * np.sin(th * 5 + 1); arc = np.concatenate([th, [2 * np.pi]]); UV = np.stack(np.meshgrid(arc * R[:, -1].mean() * .1, (Y - bottom) * .1, indexing='ij'), -1)
    m = sheet(P, UV, True, lambda c: c * [1, 0, 1] - [0, 0, cz]); m['W'] = legw(b, m['p']); return m
def braies(b, gap=.17, tris=700):
    v = b.v; foot = b.bone['foot.L'][1]; keep = np.zeros(len(v), bool); keep[:NB] = (v[:NB, 1] < b.waistY + .15) & (v[:NB, 1] > foot + .55) & (BW[:NB, [BI[x] for x in ARMS]].sum(1) < .3) & (abs(v[:NB, 0]) < 2.4); hd = BW[:, [BI[x] for x in BN if x[0] == 'f' and x[1] in '12345'] + [BI['hand.L'], BI['hand.R']]].sum(1) > .2; keep &= ~hd; ok = keep[b.t].all(1); m = dict(p=v.copy(), t=b.t[ok], u=b.t[ok], uv=np.zeros((len(v), 2)), W=BW); n = K.normals(v, b.t); p = v.copy(); y = v[:, 1]; kn = b.bone['shin.L'][1]; g = gap + .16 * ease(foot + .8, foot + 1.9, y) * ease(kn + .2, foot + 1.6, y) + .1 * ease(kn, b.hipY - .6, y); g = .04 + (g - .04) * ease(foot + b.boot * .8, foot + b.boot * 1.12, y); mid = abs(v[:, 0]) < .35
    for it in range(10): p = lap(p, m['t'], 2, None, .7); d = ((p - v) * n).sum(1); p += n * np.maximum(0, np.where(mid, .06, g) - d)[:, None]
    sd = np.sign(v[:, 0]); an = np.arctan2(v[:, 2], v[:, 0] - sd * .9); p += K.normals(p, m['t']) * (.05 * np.exp(-((y - kn) / .5) ** 2) * np.sin(y * 9 + np.sin(an * 2)) + .06 * ease(foot + 2.2, foot + .9, y) * np.sin(an * 7 + y * 2))[:, None]
    m['p'] = p; m['uv'] = np.stack([an * .1, (y - y.min()) * .1 + .2], 1); return tight(m)
# Bottes souples : pied du modèle CC0 allégé, tige moulée sur la jambe
def bottes(b, file='shoes_shoes02', tris=560):
    height = b.boot; f = tight(b.proxy(file)); f['uv'] = f['p'][:, [0, 2]] * .1; f['uv'][:, 1] = .5; f['u'] = f['t']; out = [dict(p=f['p'], t=f['t'], u=f['t'], uv=f['uv'], W=f['W'])]; legs = K.scene(b.full)
    for s in ('.R', '.L'):
        a, k = b.bone['foot' + s], b.bone['shin' + s]; ax = unit(k - a); n = 8; r = 14; y = np.linspace(.05, height, n); th = np.arange(r) / r * 2 * np.pi; O = np.broadcast_to(a + ax * y[:, None, None], (n, r, 3)); D = np.broadcast_to(np.stack([np.sin(th), 0 * th, np.cos(th)], 1), (n, r, 3)); d = K.fill(K.outer(legs, O.reshape(-1, 3).copy(), D.reshape(-1, 3).copy(), 1.7).reshape(n, r)); d = nd.gaussian_filter(d, (1, 1), mode=('nearest', 'wrap')) + .2; d += .05 * np.sin(y * 7)[:, None] * np.sin(th * 2 + y[:, None]); d[-2] += .1; d[-1] += .12
        P = (O + D * d[..., None]).transpose(1, 0, 2); UV = np.stack(np.meshgrid(np.arange(r + 1) * .025, (height - y) * .1, indexing='ij'), -1); m = sheet(P, UV, True, lambda c: c - a - ((c - a) @ ax)[:, None] * ax); w = K.rigid(len(m['p']), 'shin' + s); lo = np.tile(np.clip(1 - y / .8, 0, 1) * .8, r); w *= 1 - lo[:, None]; w[:, BI['foot' + s]] += lo; m['W'] = w; out.append(m)
    return out

# Nappes posées bras baissés, puis ramenées au repos
def solid(b, *ms): return K.scene(*[dict(p=b.down(m['p'], m['W']), t=m['t']) for m in ms])
def profile(b, S, th, rows, start, gap, far=3.6): # descend du cou en suivant l'enveloppe : [nth, rows, (rayon, hauteur)]
    c0 = np.array([0, b.neckY, b.bone['neck'][2]]); p = S.vertices[np.unique(S.faces)] - c0; ang = np.arctan2(p[:, 0], p[:, 2]); rho = np.hypot(p[:, 0], p[:, 2]); out = []
    for a in th:
        dd = np.angle(np.exp(1j * (ang - a))); k = (abs(dd) < .17) & (p[:, 1] < start[1]) & (p[:, 1] > -7) & (rho > start[0]); q = np.stack([rho[k] + gap, p[k, 1] + gap * .7], 1); q = q[np.argsort(-q[:, 1])]; cur = np.array(start, float); h = [cur]
        while True:
            c = q[q[:, 0] > cur[0] + 1e-6]
            if not len(c): break
            v = c - cur; s = np.arctan2(v[:, 1], v[:, 0]); i = np.argmax(s)
            if s[i] < -1.45: break
            cur = c[i]; h.append(cur)
        h.append(np.array([cur[0] + .16, -9.])); out.append(np.array(h))
    return c0, out
def walkdown(h, L, n): l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(h, axis=0), axis=1))]); s = np.linspace(0, L, n); return np.stack([np.interp(s, l, h[:, 0]), np.interp(s, l, h[:, 1])], 1)
def capew(b, q, armk=.75, low=0): # poids d'une nappe d'épaules (dans la pose de couture)
    sh = b.down(b.bone['arm.L'][None], K.rigid(1, 'arm.L'))[0]; W = np.zeros((len(q), len(BN))); x = abs(q[:, 0]); a = ease(sh[0] - .35, sh[0] + .55, x) * ease(sh[1] + .75, sh[1] - .35, q[:, 1]) * armk; L = q[:, 0] > 0; W[:, BI['arm.L']] = a * L; W[:, BI['arm.R']] = a * ~L; cl = ease(.25, sh[0], x) * .5 * (1 - a); W[:, BI['clav.L']] = cl * L; W[:, BI['clav.R']] = cl * ~L; r = 1 - W.sum(1); d = ease(b.waistY + 1.2, b.hipY, q[:, 1]) * low; W[:, BI['chest']] = r * (1 - d); W[:, BI['hips']] = r * d; return W
def mantelet(b, over, length=2.5, gap=.14, nu=44, nv=8, start=(.68, .34), folds=9, amp=.06, op=0., tail=0, armk=.75, low=0):
    S = solid(b, *over); closed = op == 0; th = np.linspace(op, 2 * np.pi - op, nu, endpoint=not closed); c0, H = profile(b, S, th, nv, start, gap); L = length + tail * np.exp(-((np.minimum(th, 2 * np.pi - th)) / .55) ** 2); P2 = np.array([walkdown(h, l, nv) for h, l in zip(H, L)]); P2 = nd.gaussian_filter(P2, (1.3, .7, 0), mode=('wrap' if closed else 'nearest', 'nearest', 'nearest')); P2[:, 0] = start; s = np.linspace(0, 1, nv); u = th[:, None]; f = np.zeros((nu, nv))
    for k, a in ((folds, 1), (folds * 2 + 1, .5), (3, .7)): f += a * np.sin(u * k + k * 1.3 + 1.5 * np.sin(s[None] * 2.2 + k))
    P2[..., 0] += f * amp * ease(.15, .95, s) * (1 + low * 1.6) + .03; P = np.stack([np.sin(u) * P2[..., 0], P2[..., 1], np.cos(u) * P2[..., 0]], -1) + c0; UV = np.stack(np.meshgrid(np.linspace(op, 2 * np.pi - op, nu + (1 if closed else 0)) * .16 * (1 + low), (1 - s) * length * .1, indexing='ij'), -1); m = sheet(P, UV, closed, lambda c: (c - c0) * [1, .35, 1] + [0, .4, 0]); W = capew(b, m['p'], armk, low); m['p'] = b.up(m['p'], W); m['W'] = W; return m
def headr(b, S, Y, th, zc, far=2.6): o = np.stack([np.zeros((len(th), len(Y))), np.broadcast_to(Y, (len(th), len(Y))), np.full((len(th), len(Y)), zc)], -1); d = np.broadcast_to(np.stack([np.sin(th), 0 * th, np.cos(th)], 1)[:, None], o.shape); return K.outer(S, o.reshape(-1, 3).copy(), d.reshape(-1, 3).copy(), far).reshape(len(th), len(Y))
# Capuche ou voile : une ouverture ovale devant le visage, le tissu couvre la tête puis tombe sur les épaules
def capuche(b, inner, over, gap=.22, wide=1.02, length=2.1, peak=.5, nu=40, nh=15, nv=6, amp=.05, high=.62, chin=-.95, hair=.12):
    S = solid(b, *over); H = b.eye; zc = H[2]; hs = K.scene(*inner); topv = max(m['p'][np.unique(m['t'])][:, 1].max() for m in inner); Yt = topv + gap + .12; y0 = b.neckY + .34; yc = H[1] + (high + chin) / 2; hh = (high - chin) / 2
    nh += 3; yb = np.concatenate([np.array([.005, .05, .13, .25, .42, .62, .82]) * (yc + hh + .02 - Yt) + Yt, yc + hh * np.cos(np.linspace(.0, np.pi, nh - 9)), [yc - hh - .14]]); nh = len(yb); s = np.linspace(0, 1, nu)
    a = wide * np.sqrt(np.clip(1 - ((yb - yc) / hh) ** 2, 0, 1)); th = a[None] + (2 * np.pi - 2 * a[None]) * s[:, None]; T0 = np.linspace(0, 2 * np.pi, 72, endpoint=False); R0 = K.fill(headr(b, hs, yb, T0, zc)); R0 = np.where(yb[None] > topv - .03, .1, R0); raw0 = R0.copy(); skull = np.maximum.accumulate(R0[:, ::1], 1); R0 = np.maximum(R0, nd.gaussian_filter(skull, (2, 0), mode='wrap') * np.where(yb < H[1], .93, 0)[None]); R0 = nd.gaussian_filter(nd.maximum_filter(R0, (5, 1), mode='wrap'), (2.5, .9), mode=('wrap', 'nearest')); pol = lambda A: np.stack([np.interp(th[:, j] % (2 * np.pi), np.append(T0, 2 * np.pi), np.append(A[:, j], A[0, j])) for j in range(nh)], 1); R = pol(R0); raw0 = pol(raw0)
    dome = np.sqrt(np.clip((Yt - yb) / .9, 0, 1)); R = R * np.minimum(1, dome * 1.15 + .05) + gap * np.minimum(1, dome * 1.4); R = np.maximum(R, raw0 + .13 * (yb < topv)[None]); ys = topv - .42; js = int(np.argmin(abs(yb - ys))); hi = yb > yb[js]; R = np.where(hi[None], np.maximum(R[:, js:js + 1] * np.sqrt(np.clip(1 - ((yb - yb[js]) / (Yt - yb[js])) ** 2, 0, 1))[None], raw0 + .12 * (yb < topv - .05)[None]), R); bk = np.exp(-((th - np.pi) / .75) ** 2); up_ = ease(H[1] - 1.1, H[1] + .5, yb) * ease(Yt + .2, Yt - .5, yb); R += peak * bk * up_[None] * .55; edge = np.minimum(s, 1 - s)[:, None]; R += .07 * np.exp(-(edge / .03) ** 2) * (a > .2)[None]; lo = ease(H[1] - .3, H[1] - 1.1, yb); R += amp * 1.4 * np.sin(th * 7 + yb[None] * 2.5) * (.3 + lo[None]); yy = yb[None] + peak * bk * ease(H[1], Yt, yb)[None] * .15
    P = np.stack([np.sin(th) * R, np.broadcast_to(yy, R.shape), np.cos(th) * R + zc], -1); thl = np.linspace(0, 2 * np.pi, nu); c0, Hh = profile(b, S, thl, nv, (.72, .34), .31); Q = []
    for i in range(nu): # du menton aux épaules
        st = np.array([np.hypot(P[i, -1, 0], P[i, -1, 2] - c0[2]), P[i, -1, 1] - c0[1]]); h = Hh[i]; h = h[h[:, 1] < st[1] - .1]; h = h[h[:, 0] > st[0] * .9] if (h[:, 0] > st[0] * .9).any() else h[-1:]; Q.append(walkdown(np.concatenate([[st], h]), length, nv + 1)[1:])
    Q = np.array(Q); Q = nd.gaussian_filter(Q, (1.4, .6, 0), mode='nearest'); q = (Q[0] + Q[-1]) / 2; Q[0] = Q[-1] = q; f = np.sin(thl[:, None] * 9 + np.linspace(0, 2, nv)[None]) * amp * ease(0, 1, np.linspace(0, 1, nv))[None]; Q[..., 0] += f; P2 = np.stack([np.sin(thl)[:, None] * Q[..., 0], Q[..., 1], np.cos(thl)[:, None] * Q[..., 0]], -1) + c0; P = np.concatenate([P, P2], 1); P[-1, :3] = P[0, :3] # couture du dessus
    for j in range(P.shape[1]):
        if j >= nh - 1 or a[min(j, nh - 1)] < .02: P[-1, j] = P[0, j] = (P[0, j] + P[-1, j]) / 2
    nj = P.shape[1]; dist = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P[nu // 2], axis=0), axis=1))]); V = np.broadcast_to((dist[-1] - dist) * .1, (nu, nj)).copy(); V = np.minimum(V, np.where(np.arange(nj)[None] < nh, np.where(np.concatenate([a, np.zeros(nj - nh)])[None] > .02, edge * 6.283 * 1.1 * .1, 9), 9)); UV = np.stack([np.broadcast_to(s[:, None] * .7, (nu, nj)), V], -1)
    m = sheet(P, UV, False, lambda c: c - np.stack([0 * c[:, 0], np.minimum(c[:, 1], H[1]), np.full(len(c), zc)], 1) + [0, .2, 0]); q = m['p']; W = capew(b, q, .7); kh = ease(b.neckY + .45, H[1] - .35, q[:, 1]); kn = ease(b.neckY - .1, b.neckY + .5, q[:, 1]) * (1 - kh); W = W * (1 - kh - kn)[:, None]; W[:, BI['head']] += kh; W[:, BI['neck']] += kn; m['p'] = b.up(q, W); m['W'] = W; return weld(m)
def weld(m, e=1e-4): # soude les sommets confondus (les UV restent séparées)
    k = np.round(m['p'] / e).astype(np.int64); _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); t = inv.reshape(-1)[m['t']]; ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2]); return dict(m, p=m['p'][i], W=m['W'][i], t=t[ok], u=m['u'][ok])
def coiffe(b, inner, rows, nu=30, relief=None, tilt=.0, zoff=0., uvk=1.): # chapeau tourné : rows = (rayon relatif au crâne ou absolu, hauteur au-dessus des yeux)
    H = b.eye; S = K.scene(*inner); th = np.linspace(0, 2 * np.pi, nu, endpoint=False); zc = H[2] + .02; Y = np.linspace(H[1] + .25, H[1] + .75, 5); r = nd.gaussian_filter1d(np.nanmax(K.fill(headr(b, S, Y, th, zc)), 1), 1.2, mode='wrap'); P = []; V = []
    for k, (a, add, y) in enumerate(rows): R = r * a + add; q = np.stack([np.sin(th) * R, np.full(nu, H[1] + y), np.cos(th) * R + zc], 1); q[:, 1] += tilt * (q[:, 2] - zc); P.append(q)
    P = np.stack(P, 1)
    if relief is not None: P = relief(P, th, np.array([0, H[1], zc]))
    l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P[0], axis=0), axis=1))]) * .1 * uvk; UV = np.stack(np.meshgrid(np.linspace(0, 6.283, nu + 1) * .09, l, indexing='ij'), -1); m = sheet(P, UV, True, lambda c: c - H + [0, .3, 0]); m['W'] = K.rigid(len(m['p']), 'head'); return m
sansbras = lambda ms: [sub(m, m['W'][:, [BI[x] for x in ARMS]].sum(1)[m['t']].max(1) < .35) for m in ms] # le tissu ne se tend pas sur les bras
def ceinture(b, over, y=None, h=.24, pouch=1, nu=40):
    S = K.scene(*sansbras(over)); y = b.waistY + .02 if y is None else y; th = np.linspace(0, 2 * np.pi, nu, endpoint=False); zc = b.axis(y); rows = np.array([-1, -.92, 0, .92, 1]) * h; up_ = np.array([-.1, .04, .06, .04, -.1]); o = np.stack([np.zeros((nu, 5)), y + np.broadcast_to(rows, (nu, 5)), np.full((nu, 5), zc)], -1); d = np.broadcast_to(np.stack([np.sin(th), 0 * th, np.cos(th)], 1)[:, None], o.shape); r = K.fill(K.outer(S, o.reshape(-1, 3).copy(), d.reshape(-1, 3).copy(), 2.6).reshape(nu, 5)); r = np.minimum(r, np.median(r) * 1.5); r = nd.gaussian_filter(nd.maximum_filter(r, (1, 3)), (1.2, 1.5), mode=('wrap', 'nearest')); rr = r + up_; P = o + d * rr[..., None]; UV = np.stack(np.meshgrid(np.linspace(0, 6.283, nu + 1) * .15, (rows + h) * .1, indexing='ij'), -1); m = sheet(P, UV, True, lambda c: c * [1, 0, 1] - [0, 0, zc]); m['W'] = b.near(m['p'], 12, TRUNK); parts = [m]
    front = lambda a: np.array([np.sin(a), 0, np.cos(a)]) * np.interp(a % 6.283, np.append(th, 6.283), np.append(rr[:, 2], rr[0, 2])) + [0, y, zc]
    if pouch: # besace arrondie sur la hanche, et bout de ceinture qui pend
        a = 5.35; c = front(a); n = np.array([np.sin(a), 0, np.cos(a)]); X = np.array([n[2], 0, -n[0]]); i, j = np.meshgrid(np.linspace(0, 2 * np.pi, 11)[:-1], np.linspace(-1, 1, 6), indexing='ij'); sq = lambda v, e: np.sign(v) * abs(v) ** e; w = np.sqrt(np.clip(1 - j ** 2, 0, 1)) ** .5; q = c + X * (sq(np.cos(i), .6) * w * .52)[..., None] + n * (.1 + sq(np.sin(i), .7) * w * .2)[..., None] + np.array([0, 1, 0]) * (j * .48 - .42)[..., None]; s = sheet(q, np.stack(np.meshgrid(np.linspace(0, .3, 11), np.linspace(.03, .13, 6), indexing='ij'), -1), True, lambda z: z - q.reshape(-1, 3).mean(0)); s['W'] = K.rigid(len(s['p']), 'hips'); parts.append(s)
        a = .32; k = np.linspace(0, 1, 6); c = front(a); q = np.stack([np.stack([np.full(6, c[0] + e * .1), c[1] - k * 1.5, np.full(6, c[2] + .06 + .0 * e) + .12 * k + .03 * np.sin(k * 5)], 1) for e in (-1, 1)]); s = sheet(q, np.stack(np.meshgrid([0, .03], k * .15, indexing='ij'), -1), False, lambda z: z * 0 + [0, 0, 1.]); s['W'] = legw(b, s['p']); parts.append(s)
    return cat(*parts)
def tablier(b, over, bib=True, bottom=None, nu=15, nv=16, wide=1.02, gap=.1):
    S = K.scene(*sansbras(over)); bottom = b.bone['shin.L'][1] - .9 if bottom is None else bottom; top = b.waistY + (2.1 if bib else .15); Y = np.linspace(top, bottom, nv); a = np.interp(Y, [bottom, b.waistY - .2, b.waistY + .25, b.waistY + .6, top], [wide * .92, wide * 1.12, wide * 1.12, .72, .6]); s = np.linspace(-1, 1, nu); th = s[:, None] * a[None]; zc = b.axis(b.waistY); o = np.stack([np.zeros(th.shape), np.broadcast_to(Y, th.shape), np.full(th.shape, zc)], -1); d = np.stack([np.sin(th), 0 * th, np.cos(th)], -1); r = K.fill(K.outer(S, o.reshape(-1, 3).copy(), d.reshape(-1, 3).copy(), 5).reshape(th.shape)); r = nd.gaussian_filter(nd.maximum_filter(r, (3, 3)), (1.2, 1.2), mode='nearest'); low = ease(b.waistY, bottom, Y); r = r + gap + low * (.05 * np.sin(s[:, None] * 9 + 1) + .08); P = o + d * r[..., None]; UV = np.stack(np.meshgrid(s * .22, np.linspace(0, (top - bottom) * .1, nv), indexing='ij'), -1); UV[..., 1] = np.minimum(np.minimum(UV[..., 1], (top - bottom) * .1 - UV[..., 1]), (1 - abs(s))[:, None] * .22); m = sheet(P, UV, False, lambda c: c * [1, 0, 1] - [0, 0, zc]); W = legw(b, m['p']); W2 = b.near(m['p'], 12, TRUNK); k = ease(b.waistY - .1, b.waistY + .5, m['p'][:, 1])[:, None]; m['W'] = W * (1 - k) + W2 * k; return m
def cheveux(b, file, tris, light, lift=0): m = tight(b.proxy(file)); W = m['W'] * np.isin(BN, ['head', 'neck', 'chest', 'clav.L', 'clav.R', 'torso'])[None]; W[W.sum(1) < .05, BI['head']] = 1; m['W'] = W / W.sum(1, keepdims=True); m['t'], m['u'] = decimate(m['p'], m['t'], m['u'], tris); m['lt'], m['lu'] = decimate(m['p'], m['t'], m['u'], light); return m
# Barbe : mèches plantées sur la mâchoire (comme celle d'Orso, mais moins nombreuses et plus larges)
def barbe(b, N=170, long=1., seed=5):
    rng = np.random.default_rng(seed); j = lambda n: b.v[K.HEADS[n]].mean(0); mouth = (b.v[K.TAILS['oris01']].mean(0) + b.v[K.TAILS['oris05']].mean(0)) / 2; p = b.v; nrm = K.normals(p, b.t); R = p - mouth; hw = abs(j('oris03.L')[0]) + .25; head = BW[:, BI['head']] > .6; z0 = b.bone['head'][2]; ang = np.arctan2(abs(p[:, 0]), p[:, 2] - z0); under = R[:, 1] < -.18; cheek = (R[:, 1] < -.02 + .5 * np.clip(ang - .6, 0, 1)) & (ang > .5) & (ang < 1.4); mou = (R[:, 1] > .12) & (R[:, 1] < .36) & (abs(R[:, 0]) < hw + .12) & (ang < .8); zone = head & (cheek | (under & (ang < 1.45)) | mou) & (R[:, 1] > -.95) & (nrm[:, 1] > -.93); zone[NB:] = False; ft = b.t[zone[b.t].all(1)]; vis = K.outer(K.scene(b.full), p[ft].mean(1) + nrm[ft].mean(1) * .06, nrm[ft].mean(1), 1.5); ft = ft[np.isnan(vis)]; area = np.linalg.norm(np.cross(p[ft[:, 1]] - p[ft[:, 0]], p[ft[:, 2]] - p[ft[:, 0]]), axis=1); P = []; Nm = []; T = []; UV = []; Wt = []; L = []
    for q_, f_ in enumerate(rng.choice(len(ft), N, p=area / area.sum())):
        r1, r2 = rng.random(2); r1 = np.sqrt(r1); bc = np.array([1 - r1, r1 * (1 - r2), r1 * r2]); o = bc @ p[ft[f_]]; nn = bc @ nrm[ft[f_]]; rel = o - mouth; mst = rel[1] > .1; an = np.arctan2(abs(o[0]), o[2] - z0); ln = (.55 if mst else np.interp(an, [0, .5, 1.45], [1.5, 1.0, .28]) * long) * rng.uniform(.8, 1.15); sd = np.sign(o[0] + rng.normal(0, .05)); d = nn * (.27 if not mst else .3) + np.array([sd * (.85 if mst else .08), -.55 if mst else -.8 - .5 * ease(.6, 1.2, an), .1]); d /= np.linalg.norm(d); wd = np.cross(d, nn); wd = wd / np.linalg.norm(wd) + rng.normal(0, .2, 3); wd /= np.linalg.norm(wd); w = rng.uniform(.24, .34) * (.55 if mst else 1); col = rng.integers(4); q = o - nn * .03; base = len(P); seg = 4
        for k in range(seg):
            s = k / (seg - 1); nb = nn * (1 - .5 * s) + np.array([o[0] * .35, .1, .55]); nb /= np.linalg.norm(nb); Nm += [nb - wd * .3, nb + wd * .3]; ww = w * (1 - .35 * s); P += [q - wd * ww, q + wd * ww]; UV += [[(col + .06) / 4, 1 - s], [(col + .94) / 4, 1 - s]]; Wt += [BW[ft[f_][0]]] * 2; d = d + np.array([-o[0] * .16 * (0 if mst else 1), -.5, .02]); d /= np.linalg.norm(d); q = q + d * ln / (seg - 1)
            if k < seg - 1:
                i = base + k * 2; T += [[i, i + 1, i + 3], [i, i + 3, i + 2]]
                if q_ % 5 == 0: L += [[i, i + 1, i + 3], [i, i + 3, i + 2]]
    return dict(p=np.array(P), N=unit(np.array(Nm)), t=np.array(T), u=np.array(T), lt=np.array(L), lu=np.array(L), uv=np.array(UV), W=np.array(Wt))

# ---------------------------------------------------------------- peau : visage et mains seulement
H, G, C_ = (.63, .17, 1, .86), (.33, .79, .75, 1.), (.2, .02, .56, .24) # visage, mains, cou
HAUTC = [BI[x] for x in ('head', 'neck', 'chest', 'torso', 'clav.L', 'clav.R', 'sh.L', 'sh.R')]
def peau(b, tex, tone, name, alt=None, tris=3500, light=330, size=(512, 1408)):
    fing = [x for x in BN if x[0] == 'f' and x[1] in '12345'] + ['hand.L', 'hand.R', 'fore.L', 'fore.R']; top = b.skin(lambda v: (BW[:, HAUTC].sum(1) > .5) | (BW[:, [BI[x] for x in fing]].sum(1) > .5)); U = top['uv'][top['u']].copy(); U[..., 1] = 1 - U[..., 1]; inb = lambda q: ((U[..., 0] >= q[0]) & (U[..., 0] <= q[2]) & (U[..., 1] >= q[1]) & (U[..., 1] <= q[3])).all(1); ih = inb(H); ig = inb(G) & ~ih; ic = inb(C_); hand = BW[:, [BI[x] for x in fing if x[:4] != 'fore']].sum(1); fw = np.zeros(len(b.v), bool)
    for s in ('.R', '.L'): t, c = tube(b, s)(b.v); fw |= (t > 1.72) & (BW[:, [BI[x] for x in fing if x.endswith(s)]].sum(1) > .5)
    ig &= fw[top['t']].all(1); ic &= (BW[:, HAUTC].sum(1) > .5)[top['t']].all(1); ok = ih | ig | ic; top['t'] = top['t'][ok]; top['u'] = top['u'][ok]; from PIL import Image; at, y, uv = None, 0, top['uv'].copy(); q = uv.copy(); q[:, 1] = 1 - q[:, 1]
    def atlas(file): # visage, mains et cou réunis dans une seule image
        im = K.png(file).convert('RGB').resize((2048, 2048)); L = [im.crop([int(x * 2048) for x in q]) for q in (H, G, C_)]; o = Image.new('RGB', (L[0].width, sum(x.height for x in L))); y = 0
        for x in L: o.paste(x.resize((o.width, x.height)), (0, y)); y += x.height
        return o, L
    at, (a, c, d) = atlas(tex)
    for pic, box, sel in ((a, H, ih), (c, G, ig), (d, C_, ic)):
        g = np.unique(top['u'][sel[ok]]); uv[g] = np.stack([(q[g, 0] - box[0]) / (box[2] - box[0]), 1 - (y + (q[g, 1] - box[1]) / (box[3] - box[1]) * pic.height) / at.height], 1); y += pic.height
    top['uv'] = uv
    teinte = lambda im, tone: (lambda x: (lambda l: l + (x - l) * (.62 if tone[0] > .8 else .92))((x @ K.LUM)[..., None]) * tone * (1.25 if tone[0] > .8 else 1))(K.arr(im.resize(size, Image.LANCZOS))); t = teinte(at, tone); K.put('peau_' + name, K.img(t), 84); ratio = None
    if alt: t2 = teinte(atlas(alt[0])[0], alt[1]); K.put('peau_' + name + '2', K.img(t2), 84); f2 = size[1] * 6 // 10; ratio = (t2[60:f2, 200:].mean((0, 1)) / t[60:f2, 200:].mean((0, 1))).round(3).tolist()
    b.ratio = ratio; K.put('peau_' + name + 'N', K.bump(K.arr(at) @ K.LUM, 6).resize((size[0] // 2, size[1] // 2)), 80)
    # les traits du visage gardent leurs sommets, l'arrière du crâne est très allégé
    v = b.v; j = lambda n: v[K.HEADS[n]].mean(0); eye = (j('eye.L') + j('eye.R')) / 2 if 'eye.L' in K.HEADS else b.bone['head'] + [0, .8, 1]; mouth = (v[K.TAILS['oris01']].mean(0) + v[K.TAILS['oris05']].mean(0)) / 2; w = np.ones(len(v)); hd = BW[:, BI['head']] > .5; fr = hd & (v[:, 2] > b.bone['head'][2] + .45); w[fr] = 5; ex = abs(j('eye.L')[0]) if 'eye.L' in K.HEADS else .32
    for q, r, k in ((np.array([ex, eye[1], eye[2]]), .30, 40), (np.array([-ex, eye[1], eye[2]]), .30, 40), (mouth, .42, 26)): w[hd] = np.maximum(w[hd], k * ease(r * 1.35, r * .8, np.linalg.norm((v[hd] - q) * [1, 1.25, .8], axis=1)))
    w[hd & (v[:, 2] < b.bone['head'][2] + .1)] = .25; w[hand > .4] = .8; T, U = decimate(v, top['t'], top['u'], tris, w); LT, LU = decimate(v, T, U, light, np.where(fr, 3, np.where(hand > .4, .5, 1)))
    px = np.asarray(K.img(t)); h_, w_ = px.shape[:2]; flou = np.stack([nd.gaussian_filter(px[..., k].astype(float), 9) for k in range(3)], -1); X = np.clip((uv[:, 0] * w_).astype(int), 0, w_ - 1); Y = np.clip(((1 - uv[:, 1]) * h_).astype(int), 0, h_ - 1); top['vc'] = flou[Y, X]; return dict(top, t=T, u=U, lt=LT, lu=LU, N=K.normals(v, b.t), base=True, morph=True)

def bouche(b): # fond sombre derrière les lèvres : sans lui, une bouche entrouverte laisse voir le décor
    v = b.v; j = lambda n: v[K.HEADS[n]].mean(0); c = (v[K.TAILS['oris01']].mean(0) + v[K.TAILS['oris05']].mean(0)) / 2; hw = abs(j('oris03.L')[0]) * 2.1
    f = v[(BW[:, BI['head']] > .5) & (v[:, 2] > c[2] - .7) & (abs(v[:, 1] - c[1]) < .6) & (K.normals(v, b.t)[:, 2] > .25)]; tr = cKDTree(f[:, :2]); P = []
    for y in np.linspace(-.26, .16, 5):
        for x in np.linspace(-1, 1, 9): q = np.array([x * hw * (1 - (y / .3) ** 2 * .3), c[1] + y]); _, i = tr.query(q, 5); P.append([*q, min(f[i, 2].min(), c[2]) - .16])
    i, k = np.meshgrid(np.arange(4), np.arange(8), indexing='ij'); a = (i * 9 + k).ravel(); t = np.concatenate([np.stack([a, a + 1, a + 10], 1), np.stack([a, a + 10, a + 9], 1)]); W = np.zeros((45, BW.shape[1])); W[:, BI['head']] = 1
    return dict(p=np.array(P), W=W, uv=np.array([[.705, .725]]), t=t, u=np.zeros_like(t)) # couleur de la pupille

# ---------------------------------------------------------------- export
b64 = K.b64
def export(b, parts, height, name):
    solid_ = [m for n, m in parts.items() if n in ('peau', 'haut', b.under, 'bottes')]; lo = min(m['p'][np.unique(m['t']), 1].min() for m in [parts['bottes']]); hi = b.v[b.t].reshape(-1, 3)[:, 1].max(); k_ = height / (hi - lo); f = lambda p: (p - [0, lo, 0]) * k_; sc = K.scene(*[dict(p=f(m['p']), t=m['t']) for m in solid_]); i = np.arange(48) + .5; a = i * 2.39996; r = np.sqrt(i / 48); HS = np.stack([np.cos(a) * r, np.sin(a) * r, np.sqrt(1 - i / 48)], 1); out = {}; tot = 0
    for nm, m in parts.items():
        p = f(m['p']); t, u, lt, lu = m['t'], m['u'], m['lt'], m['lu']; key = t.ravel().astype(np.int64) * 1000000 + u.ravel(); k, inv = np.unique(key, return_inverse=True); vi = k // 1000000; ui = k % 1000000; at = {q: i for i, q in enumerate(k.tolist())}; li = np.array([at[q] for q in (lt.ravel().astype(np.int64) * 1000000 + lu.ravel()).tolist()], '<u2')
        n = m['N'] if 'N' in m else K.normals(p, t); used = np.unique(vi); N = unit(n[used]); X = np.cross(N, np.where(np.abs(N[:, 1:2]) < .9, [[0, 1, 0]], [[1, 0, 0]])); X = unit(X); Y = np.cross(N, X); D = (HS[None, :, 0:1] * X[:, None] + HS[None, :, 1:2] * Y[:, None] + HS[None, :, 2:3] * N[:, None]).reshape(-1, 3); O = np.repeat(p[used] + N * .004, 48, 0); loc, ray, _ = sc.ray.intersects_location(O, D, multiple_hits=False); hit = np.zeros(len(O)); hit[ray] = np.clip(1 - np.linalg.norm(loc - O[ray], axis=1) / .2, 0, 1) ** .6; ao = np.ones(len(p)); ao[used] = 1 - hit.reshape(-1, 48).mean(1) * .9; ao = lap(ao[:, None], t, 1, None, .5)[:, 0]
        if nm in ('haut', 'jupe', 'basque', 'braies', 'gilet', 'cape', 'mantelet', 'capuche', 'voile'): ao = np.clip(ao, .25, 1)
        W = m['W'][vi]; bi = np.argsort(-W, 1)[:, :4]; bw = np.take_along_axis(W, bi, 1); bw = np.round(bw / bw.sum(1, keepdims=True) * 255); bw[:, 0] += 255 - bw.sum(1); P = p[vi]; o = P.min(0); q = np.maximum(P.max(0) - o, 1e-6); uv = m['uv'][ui]; uo = uv.min(0); us = np.maximum(uv.max(0) - uo, 1e-6); assert len(vi) < 65536
        d = dict(n=len(vi), o=[round(float(x), 5) for x in o], s=[round(float(x), 5) for x in q], uo=[round(float(x), 5) for x in uo], us=[round(float(x), 5) for x in us], p=b64(np.round((P - o) / q * 65535).astype('<u2')), nr=b64(np.round(unit(n[vi]) * 127).astype('i1')), uv=b64(np.round((uv - uo) / us * 65535).astype('<u2')), ao=b64(np.round(np.clip(ao[vi], 0, 1) * 255).astype('u1')), bi=b64(bi.astype('u1')), bw=b64(bw.astype('u1')), i=b64(inv.astype('<u2')), li=b64(li))
        if 'vc' in m: d['vc'] = b64(np.round(np.clip(m['vc'][ui], 0, 255)).astype('u1'))
        if m.get('morph'):
            d['mo'] = {}
            for mn, base in b.morph.items(): q2 = base if m.get('base') else b.proxy(m['file'], base)[m['keep']]; dv = (q2 - m['p'])[vi] * k_; s2 = max(abs(dv).max(), 1e-6); d['mo'][mn] = [round(float(s2), 6), b64(np.round(dv / s2 * 127).astype('i1'))]
        out[nm] = d; tot += len(vi); print(f'  {nm:10} {len(vi):5} sommets {len(t):5} / {len(lt):4} triangles')
    print('  total', tot); g = lambda x: [round(float(c), 5) for c in f(np.asarray(x))]; return dict(bones=[[n, BN.index(PARENT[n]) if PARENT[n] else -1, *g(b.bone[n])] for n in BN], parts=out, height=height, alt=b.ratio, eye=round(float((b.eye[1] - lo) * k_), 4))
def finish(m, tris, light, r=.05, inside=.16, hemmed=True): # ourlet, normales fines, puis deux niveaux de détail
    m = tight(m); n0 = len(m['p']); e = np.unique(edges(m)[0])
    if hemmed: m = hem(m, r, inside)
    w = np.ones(len(m['p'])); w[n0:] = 12; w[e] = 12; m['N'] = K.normals(m['p'], m['t']) # l'ourlet reste net
    if tris and len(m['t']) > tris: m['t'], m['u'] = decimate(m['p'], m['t'], m['u'], tris, w)
    m['lt'], m['lu'] = decimate(m['p'], m['t'], m['u'], light); return m

# ================================================================ Les sept corps
E = K.E; BLINK, TALK = K.BLINK, {**K.TALK, E + 'mouth-open': .42}; JOIE = {E + 'mouth-corner-puller': .75, E + 'eyebrows-left-up': .25, E + 'eyebrows-right-up': .25}
def macro(sex, age, muscle, weight, height, prop, race='caucasian'):
    TM = K.TM['targets']; tri = lambda x, k: {'min' + k: max(0, 1 - 2 * x), 'average' + k: 1 - abs(2 * x - 1), 'max' + k: max(0, 2 * x - 1)}; out = {}
    for a, wa in age.items():
        out[f'macrodetails/{race}-{sex}-{a}'] = wa
        for m, wm in tri(muscle, 'muscle').items():
            for w, ww in tri(weight, 'weight').items(): k = wa * wm * ww; q = f'{sex}-{a}-{m}-{w}'; out['macrodetails/universal-' + q] = k; out[f'macrodetails/height/{q}-' + ('maxheight' if height > .5 else 'minheight')] = k * abs(height - .5) * 2; out[f'macrodetails/proportions/{q}-' + ('ideal' if prop > .5 else 'uncommon') + 'proportions'] = k * abs(prop - .5) * 2
    return {k: v for k, v in out.items() if v and k in TM}
both = lambda n, v: {f'{n.split("/")[0]}/{s}-{n.split("/")[1]}': v for s in 'lr'}
VA = {'nose/nose-scale-horiz-incr': .55, 'nose/nose-volume-incr': .45, 'chin/chin-width-incr': .6, 'mouth/mouth-scale-horiz-incr': .35, **both('cheek/cheek-volume-incr', .55)}
VB = {'nose/nose-hump-incr': .6, 'nose/nose-scale-vert-incr': .3, 'chin/chin-prominent-incr': .5, 'chin/chin-height-incr': .4, **both('cheek/cheek-bones-incr', .6), **both('cheek/cheek-volume-decr', .5)}
SKIN = [.62, .575, .55]
PEOPLE = dict(
    lise=dict(alt=('skin_young_asian_female.jpg', [.62, .57, .53]), t={**macro('female', {'young': 1}, .45, .42, .5, .75), 'head/head-oval': .3}, tex='skin_young_caucasian_female.jpg', tone=SKIN, h=1.67, hair=dict(tresse='hair_braid01', long='hair_long01'), brow='eyebrows_eyebrow010'),
    aminata=dict(alt=('skin_middleage_caucasian_female.jpg', SKIN), t={**macro('female', {'young': .72, 'old': .28}, .5, .55, .6, .7, 'african')}, tex='skin_middleage_african_female.jpg', tone=[.95, .95, .92], h=1.72, hair=dict(chignon='hair_rehmanpolanski_hair_bun_brown', crepu='hair_afro01'), brow='eyebrows_eyebrow010'),
    odette=dict(alt=('skin_old_african_female.jpg', [.88, .97, 1.]), t={**macro('female', {'young': .12, 'old': .88}, .4, .62, .35, .5), 'head/head-round': .3}, tex='skin_old_caucasian_female.jpg', tone=SKIN, h=1.58, stout=.6, hair=dict(chignon='hair_rehmanpolanski_hair_bun_brown'), brow='eyebrows_eyebrow010'),
    tom=dict(alt=('skin_young_african_male.jpg', [1., 1., .97]), t={**macro('male', {'young': 1}, .5, .42, .55, .7), 'head/head-oval': .2}, tex='skin_young_caucasian_male2.jpg', tone=SKIN, h=1.77, hair=dict(court='hair_short02', meche='hair_short04'), brow='eyebrows_eyebrow010'),
    bao=dict(alt=('skin_middleage_caucasian_male.jpg', SKIN), t={**macro('male', {'young': .55, 'old': .45}, .78, .66, .5, .6, 'asian'), 'head/head-square': .35}, tex='skin_middleage_asian_male.jpg', tone=[.6, .55, .51], h=1.74, stout=.5, hair=dict(ras='hair_short02', meche='hair_short04'), brow='eyebrows_eyebrow010', beard=.6),
    issa=dict(alt=('skin_old_caucasian_male.jpg', SKIN), t={**macro('male', {'young': .1, 'old': .9}, .42, .42, .55, .6, 'african')}, tex='skin_old_african_male.jpg', tone=[1.0, 1.0, .97], h=1.75, hair=dict(ras='hair_short02'), brow='eyebrows_eyebrow010', beard=1.0),
    mia=dict(alt=('skin_young_african_female.jpg', [1., 1., .97]), t={**macro('female', {'child': 1}, .5, .5, .5, .6), 'head/head-round': .2}, tex='skin_young_caucasian_female2.jpg', tone=SKIN, h=1.28, child=1, hair=dict(carre='hair_bob02', meche='hair_short04'), brow='eyebrows_eyebrow010'))

def make(name):
    d = PEOPLE[name]; print(name, flush=True); child = d.get('child'); female = name in ('lise', 'aminata', 'odette'); b = Body(d['t'], dict(blink=BLINK, talk=TALK, joie=JOIE, va=VA, vb=VB), d.get('stout', 0)); P = {}
    b.under = 'jupe' if female else 'braies'; P['peau'] = peau(b, d['tex'], d['tone'], name, d.get('alt'), 3000 if not child else 2800)
    print('  oeil', (b.eye - b.bone['head']).round(2), 'sommet du crâne', round(b.v[b.t[BW[b.t[:, 0], BI['head']] > .5]].reshape(-1, 3)[:, 1].max() - b.eye[1], 2)); e = b.proxy('eyes_low-poly'); e = K.merge(tight(e), bouche(b)); e = tight(e); e.update(lt=e['t'][:0], lu=e['u'][:0], N=K.normals(e['p'], e['t'])); 
    br = []; 
    for f, kind in ((d['brow'], 'sourcils'), ('eyelashes_eyelashes02', 'cils')): q = b.proxy(f); keep, inv = np.unique(q['t'], return_inverse=True); q = dict(p=q['p'][keep], W=q['W'][keep], uv=q['uv'], u=q['u'], t=inv.reshape(-1, 3), file=f, keep=keep, morph=True); q.update(lt=q['t'][:0], lu=q['u'][:0]); P[kind] = q
    P['yeux'] = e; hairs = []
    for k, f in d['hair'].items(): P['h_' + k] = cheveux(b, f, 1900 if f != 'hair_braid01' else 2300, 190); hairs.append(P['h_' + k])
    if d.get('beard'): P['barbe'] = barbe(b, 190 if d['beard'] > .8 else 150, d['beard'])
    raw = haut(b); foot = b.bone['foot.L'][1]; sole = foot - .8; long = jupe(b, [raw], foot - .15, 1.1 if female else .75, 12, .085); short = jupe(b, [raw], b.bone['shin.L'][1] + (.9 if not child else .5), .8, 9, .075, 48, 8)
    P['haut'] = finish(raw, 1500, 170, .05, .1 if not child else .05); P['jupe'] = finish(long, 0, 120, .06); P['basque'] = finish(short, 0, 80, .06)
    P['braies'] = finish(braies(b), 760, 110)
    bt = bottes(b); s = tight(bt[0]); s['N'] = K.normals(s['p'], s['t']); s['t'], s['u'] = decimate(s['p'], s['t'], s['u'], 520); sh = [hem(x, .06, .1) for x in bt[1:]]
    for x in sh: x['N'] = K.normals(x['p'], x['t'])
    q = K.merge(tight(s), *[tight(x) for x in sh]); q['N'] = K.normals(q['p'], q['t']); q['lt'], q['lu'] = decimate(q['p'], q['t'], q['u'], 90); P['bottes'] = q
    skirt = long if female else short; P['ceinture'] = finish(ceinture(b, [raw, skirt]), 0, 60, hemmed=False)
    if not child: P['tablier'] = finish(tablier(b, [raw, long if female else short]), 0, 40, .04, .06)
    gil = haut(b, .27, arms=False, low=b.waistY - .25, neck=-.12, seed=4); P['gilet'] = finish(gil, 620, 80, .05, .06)
    skinp = b.full; head = [dict(p=b.v, t=b.t[(BW[b.t[:, 0], BI['head']] > .5) & (b.t < NB).all(1)])]; tor = [raw, skinp]; hh = head + [hairs[0]]
    P['mantelet'] = finish(mantelet(b, [raw, gil], 2.7 if not child else 2., tail=1.2, folds=8), 0, 90, .06)
    if not child and not female: P['basquine'] = finish(jupe(b, [raw], b.bone['shin.L'][1] + .9, .3, 7, .05, 40, 8), 0, 70, .06) # sous une cape
    if not child: P['cape'] = finish(mantelet(b, [raw, gil, long, short], 10.6 * (b.neckY - sole) / 13.6, .2, 40, 13, op=.5, armk=.35, low=1, folds=10, amp=.09), 0, 120, .06)
    P['capuche'] = finish(capuche(b, head, [raw, gil]), 0, 150, .07, .2)
    if female or name in ('issa',): P['voile'] = finish(capuche(b, head, [raw, gil], .13, .84, 1.9, .12, high=.70, chin=-.86, amp=.035), 0, 150, .05, .14)
    if not female or name == 'aminata':
        def wrap(Q, th, c): k = np.linspace(0, 1, Q.shape[1])[None]; a = th[:, None]; w = np.sin((k * 4.2 + .32 * np.cos(a) + .5) * 2 * np.pi + .4 * np.sin(a * 2)); r = abs(w) ** .5 * np.sign(w); m = ease(0, .12, k) * ease(1, .86, k); n = unit((Q - c) * [1, .55, 1]); return Q + n * (r * .085 * m + .05 * m * np.exp(-(np.angle(np.exp(1j * a)) / .5) ** 2))[..., None]
        P['turban'] = finish(coiffe(b, head, [(1, .0, .28), (1.06, .1, .30), (1.1, .2, .42), (1.12, .24, .56), (1.12, .26, .70), (1.12, .25, .84), (1.08, .23, .98), (1.03, .2, 1.1), (.95, .15, 1.21), (.82, .1, 1.3), (.62, .05, 1.37), (.36, 0, 1.41), (.02, 0, 1.43)], 30, wrap, .22), 0, 90, .04, .1)
    straw = lambda Q, th, c: Q + np.stack([0 * Q[..., 0], (.05 * np.sin(th * 2 + 1) + .03 * np.sin(th * 5))[:, None] * np.linspace(1, 0, Q.shape[1])[None] ** 3, 0 * Q[..., 0]], -1)
    P['paille'] = finish(coiffe(b, head, [(1.0, 1.55, .36), (1.0, 1.2, .43), (1.0, .8, .50), (1.0, .4, .55), (1.02, .1, .57), (1.02, .09, .75), (1.0, .06, 1.0), (.95, .02, 1.22), (.8, 0, 1.38), (.45, 0, 1.45), (.02, 0, 1.46)], 28, straw, .06), 0, 80, .05, .08)
    fur = lambda Q, th, c: Q + unit(Q - c) * (.05 * (noise(Q * 3.1, 3) - .5))[..., None]
    P['toque'] = finish(coiffe(b, head, [(1.0, .05, .12), (1.1, .2, .14), (1.14, .27, .3), (1.13, .27, .48), (1.08, .2, .62), (1.03, .1, .66), (1.02, .12, .9), (.98, .08, 1.15), (.85, .02, 1.34), (.5, 0, 1.45), (.02, 0, 1.48)], 26, fur, .2), 0, 70, .05, .08)
    return export(b, P, d['h'], name)

def main():
    from PIL import Image
    only = sys.argv[2:]; cache = os.environ.get('CACHE'); data = {}; tex = {}
    global one
    def one(n):
        f = cache and f'{cache}/{n}.pkl'
        if f and os.path.exists(f) and only and n not in only: return pickle.load(open(f, 'rb'))
        K.TEX.clear(); r = make(n), dict(K.TEX)
        if f: pickle.dump(r, open(f, 'wb'))
        return r
    names = [n for n in PEOPLE if cache or not only or n in only]
    with multiprocessing.get_context('fork').Pool(int(os.environ.get('JOBS', 2))) as pool:
        for n, (d, t) in zip(names, pool.map(one, names, 1)): data[n] = d; tex.update(t)
    K.TEX.clear()
    for n in ('braid01', 'long01', 'rehmanpolanski_hair_bun_brown', 'afro01', 'short02', 'short04', 'bob02'): im = K.png(f'hair_{n}_dye.png').convert('RGBA'); im = im.resize((512, 512), Image.LANCZOS); K.put('h_' + n.split('_')[0], im, 76)
    K.put('barbe', K.strands().resize((256, 256), Image.LANCZOS), 80); K.put('sourcils', K.png('eyebrows_eyebrow010.png').convert('RGBA').resize((256, 256)), 80); K.put('cils', K.png('eyelashes_eyelashes02.png').convert('RGBA').resize((256, 256)), 80); K.put('oeil', K.png('eyes_brown.png').convert('RGB').resize((512, 512)), 84); K.put('oeilB', K.png('eyes_lightblue.png').convert('RGB').resize((512, 512)), 84); tex.update(K.TEX); data = dict(who=data, tex=tex)
    s = K.json.dumps(data, separators=(',', ':')); open(OUT, 'w').write('// Fabriqué par tools/build-people.py à partir des données MakeHuman (CC0). Ne pas modifier à la main.\nwindow.HO.PEOPLE=' + s + ';\n'); print('people.js', len(s) // 1024, 'Ko')
if __name__ == '__main__': main()
