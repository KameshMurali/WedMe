"""Rose garlands for the Floral Romantic stationery: modelled, lit and rendered
here, so they are ours. numpy + scipy + Pillow only.

A flower is one spiral surface; everything is point-sampled into a depth buffer,
then lit once with a soft shadow and ambient occlusion."""
import sys, numpy as np
from scipy import ndimage as nd
from PIL import Image

rng = np.random.default_rng(7)
f32 = np.float32

def hexc(h):
    c = np.array([int(h[i:i+2], 16) for i in (1, 3, 5)]) / 255.0
    return c ** 2.2

def rot(ax, ay, az):
    ax, ay, az = np.radians([ax, ay, az])
    cx, sx, cy, sy, cz, sz = np.cos(ax), np.sin(ax), np.cos(ay), np.sin(ay), np.cos(az), np.sin(az)
    Rx = np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]]); Ry = np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]]); Rz = np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])
    return Rz @ Ry @ Rx

def normals(P):
    du = np.gradient(P, axis=0); dv = np.gradient(P, axis=1)
    n = np.cross(du, dv); l = np.linalg.norm(n, axis=-1, keepdims=True); l[l == 0] = 1
    return n / l

def mix(a, b, t):
    t = np.clip(t, 0, 1)[..., None]
    return a * (1 - t) + b * t

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def rose(size, px, core, mid, edge, turns=15.0, openness=1.0, seed=0, span=(0, 1)):
    r = np.random.default_rng(seed)
    nt = int(max(px * 60 * (span[1]-span[0]), 200)); nx = int(max(px * 1.6, 90))
    lo, hi = (-2 + (turns+2)*s for s in span)
    x = np.linspace(0, 1, nx)[:, None]; t = np.linspace(lo*np.pi, hi*np.pi, nt)[None, :]
    phi = (np.pi/2) * np.exp(-t/(8*np.pi)) * openness
    # Where this point stands across its petal, 0..1, and which petal it is.
    k = np.mod(3.6*t, 2*np.pi)/np.pi
    petal = np.floor(3.6*t/(2*np.pi)).astype(int) + 4
    cut = 1 - 0.5*(1.25*(1-k)**2 - 0.25)**2
    wob = r.normal(0, 1, 64)
    # Edges are never quite even: a ripple, and a petal that hangs lower.
    ripple = 0.018*np.sin(k*np.pi*3 + wob[petal]*3) * x**4
    y = (1.95653*x**2*(1.27689*x-1)**2) * np.sin(phi) * (1 + 0.25*wob[petal])
    rad = cut*(x*np.sin(phi) + y*np.cos(phi)) * (1 + 0.03*wob[(petal+1)]) + ripple
    z = cut*(x*np.cos(phi) - y*np.sin(phi)) + ripple*1.6
    # The outer lip rolls back.
    roll = smooth(0.8, 1.0, x) * smooth(3*np.pi, 12*np.pi, t)
    z = z - 0.075*roll; rad = rad + 0.02*roll
    P = np.stack([rad*np.sin(t), rad*np.cos(t), z], -1)
    N = normals(P)
    age = smooth(-2*np.pi, 13*np.pi, t) * np.ones_like(x)
    C = mix(core, mid, age*1.15)
    C = mix(C, edge, smooth(0.62, 1.0, x)*(0.22+0.6*age))
    C = C * (1 + 0.035*wob[petal])[..., None]
    # Fine veins running up the petal.
    vein = np.sin(k*np.pi*26 + 2*np.sin(x*6)) * 0.018 * smooth(0.3, 0.9, x)
    C = C * (1+vein)[..., None]
    return P*size, N, C, 0.55

def leaf(size, px, base, light, width=0.3, fold=0.35, curl=0.5, seed=0, teeth=0.035, veins=True):
    r = np.random.default_rng(seed)
    n = int(np.clip(px*2.0, 160, 1300)); m = int(np.clip(px*1.4, 100, 900))
    u = np.linspace(0, 1, n)[:, None]; v = np.linspace(-1, 1, m)[None, :]
    w = width*np.sin(np.pi*u**0.86)**0.95*(1-0.22*u)
    saw = 1 - teeth*(np.mod(u*17, 1.0))*smooth(0.05, 0.2, u)
    X = v*w*saw; Y = u*np.ones_like(v)
    Z = fold*np.abs(v)*w - curl*(u-0.35)**2*0.8 + 0.05*r.normal()*v*w*4
    ang = np.pi*(u*8.5 - np.abs(v)*1.7)
    ridge = np.sin(ang)
    if veins: Z = Z + 0.0035*ridge*(1-np.abs(v)*0.5) 
    Z = Z + 0.03*np.sin(u*9+r.uniform(0,6))*np.abs(v)*w*2
    P = np.stack([X, Y, Z*np.ones_like(X)], -1)
    N = normals(P)
    t = 0.45 + 0.13*ridge*(1 if veins else 0) + 0.25*np.abs(v) + 0.1*u
    C = mix(base, light, t)
    C = mix(C, light*1.25, np.exp(-(v/0.045)**2)*0.6)
    return P*size, N, C, 0.35

def tube(pts, radius, col, px):
    pts = np.array(pts, float); s = np.linspace(0, 1, len(pts))
    from scipy.interpolate import CubicSpline
    cs = CubicSpline(s, pts); n = int(np.clip(px*2.2, 200, 5000)); q = np.linspace(0, 1, n)
    c = cs(q); d = cs(q, 1); d /= np.linalg.norm(d, axis=1, keepdims=True)
    a = np.cross(d, [0.0, 0.0, 1.0]); a /= np.linalg.norm(a, axis=1, keepdims=True)+1e-9; b = np.cross(d, a)
    k = np.linspace(0, 2*np.pi, 40)[None, :, None]; rr = radius*(1-0.55*q)[:, None, None]
    N = np.cos(k)*a[:, None] + np.sin(k)*b[:, None]
    P = c[:, None] + N*rr
    return P, N, np.broadcast_to(col, P.shape).copy(), 0.3

def ball(size, px, col, light):
    n = int(np.clip(px*3, 60, 400)); a = np.linspace(0, np.pi, n)[:, None]; b = np.linspace(0, 2*np.pi, n*2)[None, :]
    N = np.stack([np.sin(a)*np.cos(b), np.sin(a)*np.sin(b), np.cos(a)*np.ones_like(b)], -1)
    return N*size, N, mix(col, light, 0.5+0.5*N[..., 1]), 0.5

class Scene:
    def __init__(s, w, h, ss=2):
        s.w, s.h, s.ss, s.items = w*ss, h*ss, ss, []
    def add(s, fn, args, kw, at, R=np.eye(3), extent=1.0):
        s.items.append((fn, args, kw, np.array(at, float), R))
    def pts(s, it):
        fn, args, kw, at, R = it
        P, N, C, sss = fn(*args, **kw)
        P = (P.reshape(-1, 3) @ R.T + at).astype(f32); N = (N.reshape(-1, 3) @ R.T).astype(f32)
        return P, N, C.reshape(-1, 3).astype(f32), sss
    def render(s):
        W, H, k = s.w, s.h, s.ss
        L = np.array([-0.42, 0.55, 0.72]); L /= np.linalg.norm(L)
        # Light-space axes.
        a = np.cross(L, [0, 1, 0]); a /= np.linalg.norm(a); b = np.cross(a, L); A = np.stack([a, b, L])
        q = 0.5*k; off = 0.35*max(W, H)*0.5
        SW, SH = int(W*0.5+2*off), int(H*0.5+2*off)
        sm = np.full(SW*SH, -1e9, f32); zb = np.full(W*H, -1e9, f32)
        nb = np.zeros((W*H, 3), f32); cb = np.zeros((W*H, 3), f32); mb = np.zeros(W*H, f32)
        c0 = np.array([W/2/k, H/2/k, 0])
        for it in s.items:
            P, N, C, sss = s.pts(it)
            Q = (P - c0) @ A.T.astype(f32)
            ix = (Q[:, 0]*q + SW/2).astype(int); iy = (Q[:, 1]*q + SH/2).astype(int)
            ok = (ix >= 0) & (ix < SW) & (iy >= 0) & (iy < SH)
            np.maximum.at(sm, iy[ok]*SW+ix[ok], Q[ok, 2])
            ix = (P[:, 0]*k).astype(int); iy = (H-1-(P[:, 1]*k)).astype(int)
            ok = np.where((ix >= 0) & (ix < W) & (iy >= 0) & (iy < H))[0]
            idx = iy[ok]*W+ix[ok]; z = P[ok, 2]; o = np.argsort(z, kind="stable"); ok = ok[o]; idx = idx[o]; z = z[o]
            win = z > zb[idx]; ok, idx, z = ok[win], idx[win], z[win]
            zb[idx] = z; nb[idx] = N[ok]; cb[idx] = C[ok]; mb[idx] = sss
        zb = zb.reshape(H, W); nb = nb.reshape(H, W, 3); cb = cb.reshape(H, W, 3); mb = mb.reshape(H, W)
        # A gap between samples shows the surface behind: give it back its own.
        for _ in range(2):
            up = nd.grey_closing(zb, 5 if k > 1 else 3); bad = (up - zb > 1.6) & (zb > -1e8)
            _, (iy, ix) = nd.distance_transform_edt(bad, return_indices=True)
            for buf in (zb, nb, cb, mb): buf[bad] = buf[iy[bad], ix[bad]]
        hit = zb > -1e8
        # Pinholes left by the sampling: take the nearest neighbour's.
        solid = nd.binary_closing(hit, iterations=2)
        holes = solid & ~hit
        if holes.any():
            _, (iy, ix) = nd.distance_transform_edt(~hit, return_indices=True)
            for buf in (zb, nb, cb, mb): buf[holes] = buf[iy[holes], ix[holes]]
        hit = solid
        nb[nb[..., 2] < 0] *= -1
        for c in range(3): nb[..., c] = nd.gaussian_filter(nb[..., c], 0.7*k/2)
        nb /= np.linalg.norm(nb, axis=-1, keepdims=True)+1e-6
        yy, xx = np.nonzero(hit)
        P = np.stack([(xx+0.5)/k, (H-1-yy+0.5)/k, zb[hit]], -1)
        Q = (P - c0) @ A.T
        sm = sm.reshape(SH, SW); sm2 = nd.maximum_filter(sm, 3)
        lit = np.zeros(len(P))
        r = np.random.default_rng(1)
        S = 14
        for i in range(S):
            ang = i*2.39996; rad = np.sqrt((i+0.5)/S)*5.0
            ix = np.clip(Q[:, 0]*q+SW/2+rad*np.cos(ang), 0, SW-1).astype(int); iy = np.clip(Q[:, 1]*q+SH/2+rad*np.sin(ang), 0, SH-1).astype(int)
            lit += np.clip(1-(sm2[iy, ix]-Q[:, 2]-3.0)/5.0, 0, 1)
        lit /= S
        # Ambient occlusion: how far below its surroundings a point lies.
        floor = np.where(hit, zb, np.nan); base = np.nanmin(floor)
        zz = np.where(hit, zb, base); ao = np.ones((H, W))
        for sig, st in ((3, .05), (9, .028), (26, .014)):
            wt = nd.gaussian_filter(hit.astype(float), sig*k/2)+1e-6
            bl = nd.gaussian_filter(np.where(hit, zb, 0), sig*k/2)/wt
            ao *= np.exp(-np.clip(bl-zz, 0, 60)*st)
        ao = ao[hit]; N = nb[hit]; C = cb[hit]; m = mb[hit]
        nl = N @ L
        dif = np.clip((nl+m*0.6)/(1+m*0.6), 0, 1)
        V = np.array([0, 0, 1.0]); Hh = (L+V)/np.linalg.norm(L+V)
        spec = np.clip(N @ Hh, 0, 1)**26*0.05
        sky = 0.5+0.5*N[:, 1]
        sun = np.array([1.0, .95, .89]); amb = np.array([.88, .82, .83])
        shade = (dif*(0.18+0.82*lit))[:, None]*sun*0.92 + ((0.40+0.22*sky)*ao)[:, None]*amb
        # Light that has been through a petal comes out warmer.
        warm = (m*(1-ao)*0.35)[:, None]*np.array([1.0, .58, .52])
        out = C*(shade+warm) + (spec*lit)[:, None]
        rgb = np.zeros((H, W, 3)); rgb[hit] = out
        al = hit.astype(float)
        def down(a): return a.reshape(H//k, k, W//k, k, -1).mean((1, 3))
        al = down(al)[..., 0]; rgb = down(rgb)/np.maximum(al, 1e-4)[..., None]
        rgb = np.clip(rgb, 0, None); rgb = rgb/(1+rgb*0.10)
        rgb = np.clip(rgb, 0, 1)**(1/2.2)
        return Image.fromarray((np.dstack([rgb, al])*255+0.5).astype(np.uint8), "RGBA")

# --- The planting --------------------------------------------------------------
BLUSH = (hexc("#d98d90"), hexc("#efc0bf"), hexc("#fdeae4"))
IVORY = (hexc("#e3b3a4"), hexc("#f3dfd4"), hexc("#fffaf4"))
DUSK = (hexc("#86414f"), hexc("#b87480"), hexc("#dba9ae"))
SAGE = (hexc("#55654f"), hexc("#8b9a80")); GREY = (hexc("#7c8b80"), hexc("#b3beb0")); STEM = hexc("#6d7259")

def flower(sc, x, y, z, size, tone, tilt=(-28, 10), spin=0, turns=15.0, open_=1.0, seed=0):
    R = rot(tilt[0], tilt[1], 0) @ rot(0, 0, spin)
    # A full rose has a second, tighter one at its heart.
    parts = [(1.0, 0.0, 0, turns, open_)] + ([(0.6, 0.12, 50, 13.0, 0.8), (0.33, 0.2, 110, 9.0, 0.62)] if turns > 9 else [])
    for i, (k, up, turn, tn, op) in enumerate(parts):
        RR = R @ rot(0, 0, turn); at = np.array([x, y, z]) + R @ np.array([0, 0, up*size])
        n = max(1, int(size*k/28))
        for j in range(n):
            sc.add(rose, (size*k, size*k*sc.ss, *tone), dict(turns=tn, openness=op, seed=seed+i*17, span=(j/n, (j+1)/n)), at, RR)
def frond(sc, x, y, z, ang, size, tone=SAGE, lift=20, seed=0, **kw):
    R = rot(0, 0, ang-90) @ rot(lift, rng.uniform(-22, 22), 0)
    sc.add(leaf, (size, size*sc.ss, *tone), dict(seed=seed, **kw), (x, y, z), R)


def bezier(p, n):
    p = np.array(p, float); t = np.linspace(0, 1, n)[:, None]
    return (1-t)**3*p[0]+3*(1-t)**2*t*p[1]+3*(1-t)*t*t*p[2]+t**3*p[3]

def spray(sc, p, z, leaves, big, small, tone=SAGE, seed=0, bud=None, start=0.12, spread=52, thick=2.2, **kw):
    """A stem with its leaves in turn, and a bud at the tip if it is given one."""
    r = np.random.default_rng(seed); c = bezier(p, 60)
    zz = z + 14*np.sin(np.linspace(0, np.pi, 60))
    sc.add(tube, (np.c_[c, zz], thick, STEM, np.linalg.norm(np.diff(c, axis=0), axis=1).sum()*sc.ss), {}, (0, 0, 0))
    for i in range(leaves):
        a = start + (1-start)*i/max(1, leaves-1); j = min(int(a*59), 58)
        d = c[j+1]-c[j]; ang = np.degrees(np.arctan2(d[1], d[0])); size = big + (small-big)*a
        if i == leaves-1 and not bud: side = 0
        else: side = 1 if i % 2 else -1
        frond(sc, c[j, 0], c[j, 1], zz[j]+r.uniform(-3, 5), ang+side*(spread*(1-0.35*a)+r.uniform(-9, 9)), size*r.uniform(.88, 1.12), tone, lift=r.uniform(4, 30), seed=seed*31+i, **kw)
    if bud:
        size, tn = bud; d = c[-1]-c[-3]; ang = np.degrees(np.arctan2(d[1], d[0]))
        budding(sc, *c[-1], zz[-1]+6, ang, size, tn, seed)

def closed(size, px, core, mid, edge, seed=0):
    """A bud that has not opened: three petals wrapped round each other."""
    n = int(px*4); m = int(px*7)
    v = np.linspace(0, 1, n)[:, None]; a = np.linspace(0, 2*np.pi, m)[None, :]
    s3 = np.mod(3*a/(2*np.pi) + 1.15*v + seed*.37, 1.0)
    rr = 0.34*np.sin(np.pi*np.clip(v, 0, 1)**0.72)**0.8*(1-0.2*v) * (0.86+0.2*s3)
    P = np.stack([rr*np.cos(a), v*np.ones_like(a), rr*np.sin(a)], -1); N = normals(P)
    C = mix(core, mid, 0.25+0.8*s3); C = mix(C, edge, smooth(0.8, 1, s3)*0.7)
    return P*size, N, C, 0.5

def budding(sc, x, y, z, ang, size, tone, seed=0):
    R = rot(0, 0, ang-90) @ rot(22, 0, 0)
    sc.add(closed, (size*1.25, size*sc.ss, *tone), dict(seed=seed), (x, y, z), R)
    for k in (-30, 4, 32):
        frond(sc, x-np.cos(np.radians(ang))*size*.1, y-np.sin(np.radians(ang))*size*.1, z+size*.32, ang+k, size*.8, SAGE, lift=26, seed=seed+k+90, width=.17, teeth=0, veins=False)

EUC = dict(width=.4, teeth=0, fold=.12, curl=.25, veins=False)
FINE = dict(width=.3, teeth=0.02, fold=.3)

def corner(ss=2):
    S = 1100; M = 90; sc = Scene(S+M, S+M, ss); t = S
    # Behind: long sprays along each edge, then shorter ones filling between.
    spray(sc, [(230, t-190), (460, t-60), (700, t-70), (1010, t-150)], -60, 21, 118, 40, SAGE, 1, (34, BLUSH))
    spray(sc, [(190, t-240), (60, t-470), (80, t-700), (150, t-1000)], -60, 21, 118, 40, SAGE, 2, (32, IVORY))
    spray(sc, [(260, t-250), (450, t-190), (640, t-210), (800, t-330)], -40, 15, 84, 34, GREY, 3, **EUC)
    spray(sc, [(240, t-280), (190, t-470), (230, t-640), (330, t-790)], -40, 15, 84, 34, GREY, 4, **EUC)
    spray(sc, [(260, t-260), (370, t-370), (450, t-450), (570, t-510)], -50, 12, 104, 44, SAGE, 5, (28, DUSK))
    spray(sc, [(120, t-120), (60, t-80), (30, t-60), (10, t-10)], -70, 5, 90, 50, SAGE, 6)
    spray(sc, [(300, t-120), (420, t-60), (520, t-30), (690, t-34)], -70, 13, 88, 36, GREY, 8, **EUC)
    spray(sc, [(110, t-300), (50, t-420), (30, t-520), (34, t-700)], -70, 13, 88, 36, GREY, 9, **EUC)
    for i, (x, y, a, z) in enumerate([(330, 80, 60, 118), (90, 330, 215, 112), (395, 250, -18, 120), (250, 400, -75, 116), (60, 90, 135, 120)]):
        frond(sc, x, t-y, -14, a, z, SAGE, lift=16, seed=40+i)
    flower(sc, 205, t-205, 34, 150, BLUSH, (-20, 14), 10, seed=3)
    flower(sc, 408, t-150, 12, 104, IVORY, (-30, 24), 70, seed=5)
    flower(sc, 150, t-414, 12, 100, IVORY, (-42, 6), 160, seed=8)
    flower(sc, 338, t-330, 20, 82, DUSK, (-36, 26), 30, seed=6)
    flower(sc, 556, t-118, -6, 62, DUSK, (-30, 34), 110, seed=12)
    flower(sc, 112, t-556, -6, 58, BLUSH, (-56, 4), 200, seed=14)
    r = np.random.default_rng(4)
    for cx, cy in ((488, 214), (250, 486), (320, 66), (52, 300)):
        for i in range(6):
            sc.add(ball, (r.uniform(5, 9), 20, hexc("#9c5a63"), hexc("#dba6a6")), {}, (cx+r.uniform(-26, 26), t-cy+r.uniform(-24, 24), 18+r.uniform(0, 16)))
    # Room above and to the left, so no leaf is cut where it hangs over an edge.
    sc.items = [(fn, a, k, at+np.array([M, 0, 0]), R) for fn, a, k, at, R in sc.items]
    return sc

def swag(ss=2):
    W, H = 1500, 430; sc = Scene(W, H, ss); c = W/2; top = H-70
    for s in (-1, 1):
        X = lambda v: c + s*v
        k = 10 if s > 0 else 0
        spray(sc, [(X(90), top-90), (X(300), top-150), (X(500), top-70), (X(715), top+16)], -50, 24, 98, 34, SAGE, 21+k, (26, BLUSH if s > 0 else IVORY))
        spray(sc, [(X(80), top-60), (X(240), top-20), (X(400), top+20), (X(560), top+16)], -56, 17, 76, 32, GREY, 22+k, **EUC)
        spray(sc, [(X(70), top-130), (X(190), top-240), (X(330), top-250), (X(450), top-200)], -52, 16, 78, 30, GREY, 23+k, **EUC)
        spray(sc, [(X(40), top-150), (X(90), top-240), (X(140), top-290), (X(215), top-300)], -54, 10, 84, 36, SAGE, 24+k)
        spray(sc, [(X(40), top-60), (X(80), top), (X(130), top+30), (X(200), top+30)], -54, 9, 80, 38, SAGE, 25+k)
        flower(sc, X(152), top-108+6*s, 6, 88, IVORY, (-26, 22*s), 60+k*7, seed=30+k)
        flower(sc, X(276), top-112-6*s, -6, 62, DUSK if s > 0 else BLUSH, (-26, 30*s), 10+k*9, seed=31+k)
        flower(sc, X(376), top-92, -14, 42, BLUSH if s > 0 else DUSK, (-26, 38*s), 100+k*5, seed=33+k)
        r = np.random.default_rng(50+k)
        for cx, cy in ((215, 52), (330, 150), (96, 212)):
            for i in range(5):
                sc.add(ball, (r.uniform(4, 7.5), 18, hexc("#9c5a63"), hexc("#dba6a6")), {}, (X(cx+r.uniform(-20, 20)), top-cy+r.uniform(-18, 18), 14+r.uniform(0, 12)))
    flower(sc, c, top-104, 34, 122, BLUSH, (-22, 0), 0, seed=3)
    return sc

def wreath(ss=3):
    S = 640; sc = Scene(S, S, ss); c = S/2; R = 236
    at = lambda deg, r=R: (c + r*np.cos(np.radians(deg)), c + r*np.sin(np.radians(deg)))
    for s in (-1, 1):
        for part, (a0, a1, tone, big, small, n, dr) in enumerate([(0, 92, SAGE, 104, 76, 13, 0), (62, 156, SAGE, 84, 38, 15, 2), (20, 124, GREY, 72, 44, 13, -8)]):
            A = [-90 + s*(a0+(a1-a0)*f) for f in (0, 1)]
            h = 4/3*np.tan(np.radians((a1-a0)/4)); r = R+dr
            p0, p3 = np.array(at(A[0], r)), np.array(at(A[1], r))
            tan = lambda d: s*np.array([-np.sin(np.radians(d)), np.cos(np.radians(d))])
            spray(sc, [p0, p0+tan(A[0])*h*r, p3-tan(A[1])*h*r, p3], -30-part*6, n, big, small, tone, 60+part+(10 if s > 0 else 0), None, spread=44, thick=2.6, **(EUC if tone is GREY else {}))
        flower(sc, *at(-90+s*27), 6, 62, IVORY, (-18, 20*s), 40+s*30, seed=70+s)
        flower(sc, *at(-90+s*50), -4, 42, DUSK if s > 0 else BLUSH, (-14, 26*s), 80, seed=73+s)
    flower(sc, *at(-90, R-2), 22, 84, BLUSH, (-18, 0), 0, seed=3)
    return sc

if __name__ == "__main__":
    import time
    for name in sys.argv[1:]:
        t0 = time.time(); im = globals()[name](); im = im.render(); im.save(f"{name}.png"); print(name, im.size, round(time.time()-t0))
