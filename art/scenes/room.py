"""What the museum's rooms share: its stone, its light, its joints."""
import sys, os; sys.path.insert(0, __file__.rsplit('/', 2)[0])
from kit import *; from mats import common; from props import *
def stock(*names):
    D = dict(
        plas=lambda: mat('plas', 'painted_plaster_wall', color=(1.0, .985, .96), sat=.35, rough=.9, nor=.35),
        floor=lambda: mat('floor', 'smooth_concrete_floor', color=(1.75, 1.7, 1.6), sat=.4, rmul=.55, nor=.2, scale=1.3),
        cast=lambda: mat('cast', 'concrete_slab_wall_02', color=(1.75, 1.7, 1.6), sat=.4, rough=.85),
        ando=lambda: mat('ando', 'painted_plaster_wall', color=(.76, .75, .73), sat=.25, rough=.62, nor=.3, scale=1.6),
        lime=lambda: mat('lime', 'plastered_wall_02', color=(1.0, .93, .8), sat=.75, rough=.78, nor=.35, scale=.6),
        clay=lambda: mat('clay', 'plastered_wall_02', color=(.62, .27, .17), sat=.55, rough=.72, nor=.3, scale=.5),
        slate=lambda: mat('slate', 'dark_rock', color=(.52, .56, .62), sat=.4, rough=.6, nor=.25, scale=.6),
        travertine=lambda: mat('travertine', 'plastered_wall_02', color=(.95, .84, .68), rough=.55, nor=.2),
        oak=lambda: mat('oak', 'oak_veneer_01', color=(1.0, .86, .68), rough=.5),
        walnut=lambda: mat('walnut', 'black_walnut_veneer_02', color=(.62, .38, .25), rough=.36, coat=.3),
        brass=lambda: mat('brass', color='#b8904e', rough=.27, metal=1),
        brassb=lambda: mat('brassb', files=brushed(), dim=(.3, .3), color=(.70, .47, .20), metal=1),
        steel=lambda: mat('steel', color='#b4b7ba', rough=.24, metal=1),
        alub=lambda: mat('alub', files=brushed(), dim=(.3, .3), color=(.72, .73, .74), metal=1),
        blacksteel=lambda: mat('blacksteel', color='#17181a', rough=.5, metal=.4),
        ceramic=lambda: mat('ceramic', color='#ece7dc', rough=.16, coat=.5),
        white=lambda: mat('white', color='#ebe8e1', rough=.5), ink=lambda: mat('ink', color='#141517', rough=.55), rubber=lambda: mat('rubber', color='#101113', rough=.75),
        glass=lambda: mat('glass', color='#dfeaea', rough=.03, alpha=.14), alab=lambda: mat('alab', color='#fff1d8', rough=.35, emit='#ffcf8e', power=.9))
    for n in names: D[n]()
def brushed():
    """Metal drawn along u: long fine scratches."""
    d = f'{CACHE}/proj'; os.makedirs(d, exist_ok=True); F = {k: f'{d}/brushed_{k}.png' for k in ('diff', 'nor', 'rough')}
    if not os.path.exists(F['rough']):
        from PIL import Image
        n = 512; r = np.random.default_rng(1); a = r.standard_normal((n, n)); fx, fy = np.meshgrid(np.fft.fftfreq(n), np.fft.fftfreq(n)); f = np.fft.fft2(a)
        s = np.fft.ifft2(f * np.exp(-(fx * n / 5) ** 2) * np.exp(-(fy * n / 190) ** 2)).real; s /= s.std(); b = np.fft.ifft2(f * np.exp(-((fx * n) ** 2 + (fy * n) ** 2) / 60)).real; b /= b.std()
        sr = lambda x: (np.clip(x, 0, 1) * 255).astype(np.uint8); gy = np.gradient(s)[0]; nz = 1 / np.sqrt(1 + (gy * .12) ** 2)
        Image.fromarray(sr(np.stack([.94 + s * .02 + b * .012] * 3, -1))).save(F['diff']); Image.fromarray(sr(np.stack([np.zeros((n, n)), gy * .12 * nz, nz], -1) * .5 + .5)).save(F['nor']); Image.fromarray(sr(.33 + s * .045 + b * .02)).save(F['rough'])
    return F
def hall(W, F, x0, x1, y0, y1, z, wall='plas', floor='floor', door_in=None, door_out=None, slab=(1.6, 1.6), gap=.02):
    """Floor in slabs with a shadow gap at the walls; doors are (x0, x1, height) in the near and far walls."""
    F.box(((x0 + x1) / 2, (y0 + y1) / 2, -.06), (x1 - x0 + 1, y1 - y0 + 5, .1), 'ink', 0)
    nx, ny = round((x1 - x0) / slab[0]), round((y1 - y0) / slab[1]); sx, sy = (x1 - x0) / nx, (y1 - y0) / ny; r = random.Random(3)
    for i in range(nx):
        for j in range(ny): F.box((x0 + (i + .5) * sx, y0 + (j + .5) * sy, -.02), (sx - .006, sy - .006, .04), floor, .0015, off=(r.uniform(0, 9), r.uniform(0, 9)))
    d = lambda h: [(h[0], h[1], 0, h[2])] if h else []
    W.wall(x0, x1, .03, z, y1, .6, d(door_out), wall); W.wall(x0, x1, .03, z, y0 - .6, .6, d(door_in), wall)
    W.wall(y0 - .6, y1 + .6, .03, z, x0, -.4, [], wall, axis='y'); W.wall(y0 - .6, y1 + .6, .03, z, x1, .4, [], wall, axis='y')
    # what lies past a doorway: a short white passage, so no edge is ever open
    for h, y, s in ((door_in, y0 - .6, -1), (door_out, y1 + .6, 1)):
        if not h: continue
        a, b, t = h; ym = y + s * 1.2; W.box(((a + b) / 2, ym, -.02), (b - a, 2.4 + .2, .04), floor, 0); W.box(((a + b) / 2, ym, t + .1), (b - a + .4, 2.4, .2), wall, 0)
        for q in (a - .1, b + .1): W.box((q, ym, t / 2), (.2, 2.4, t), wall, 0)
        W.box(((a + b) / 2, y + s * 2.5, t / 2), (b - a + .4, .2, t), wall, 0); light('AREA', ((a + b) / 2, y + s * 1.3, t - .02), 26 * (b - a), '#fff3e2', .7 * (b - a), 1.6, look=((a + b) / 2, y + s * 1.3, 0))
def beams(R, x0, x1, y0, y1, z, n, w=.32, d=.7, m='cast', axis='x'):
    """A roof of deep beams with sky between them."""
    L = (y1 - y0) if axis == 'x' else (x1 - x0)
    for i in range(n + 1):
        p = (y0 if axis == 'x' else x0) + L * i / n
        R.box(((x0 + x1) / 2, p, z + d / 2) if axis == 'x' else (p, (y0 + y1) / 2, z + d / 2), (x1 - x0 + .4, w, d) if axis == 'x' else (w, y1 - y0 + .4, d), m, .01)
def ties(g, x0, x1, y, z, axis='x', w=1.8, h=.9, s=-1):
    """Poured in panels: fine joints, and the four holes each shutter was tied through."""
    n = max(1, round((x1 - x0) / w)); m = max(1, round(z / h)); a = (x1 - x0) / n; b = z / m
    P = (lambda q, r, d: (q, y + s * d, r)) if axis == 'x' else (lambda q, r, d: (y + s * d, q, r))
    for i in range(1, n): g.box(P(x0 + i * a, z / 2, .0005), (.006, .002, z) if axis == 'x' else (.002, .006, z), 'ink', 0)
    for j in range(1, m): g.box(P((x0 + x1) / 2, j * b, .0005), (x1 - x0, .002, .006) if axis == 'x' else (.002, x1 - x0, .006), 'ink', 0)
    for i in range(n):
        for j in range(m):
            for u in (.25, .75): g.cyl(P(x0 + (i + u) * a, (j + .5) * b, .0008), .014, .002, 'ink', axis='y' if axis == 'x' else 'x', seg=10)
def finish(*gs):
    for g in gs: g.finish()
OUT = ROOT + '/out/web/s'
