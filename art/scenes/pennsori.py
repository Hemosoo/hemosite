import sys; sys.path.insert(0, __file__.rsplit('/', 2)[0])
from kit import *; from mats import common; from props import *
def folds(x0, x1, y, z0, z1, amp=.11, per=.34, seed=0, seg=9):
    """Hung cloth: deep, uneven pleats, gathered at the top."""
    r = random.Random(seed); bm = bmesh.new(); n = int(abs(x1 - x0) / per * seg); P = []; ph = 0
    for i in range(n + 1): ph += 2 * math.pi / seg * r.uniform(.75, 1.25); P.append(ph)
    zs = [z0 + (z1 - z0) * t for t in (0, .02, .3, .6, .85, 1)]; V_ = []
    for k, z in enumerate(zs):
        a = amp * (1.12 - .35 * (k / 5)); V_.append([bm.verts.new((x0 + (x1 - x0) * i / n + .02 * math.sin(P[i] * 2 + k), y + a * math.sin(P[i] + .12 * k * math.sin(i * .13)) + .3 * a * math.sin(P[i] * 2.7 + 1), z)) for i in range(n + 1)])
    for A, B in zip(V_, V_[1:]):
        for i in range(n): bm.faces.new([A[i], A[i + 1], B[i + 1], B[i]])
    return bm
def build():
    world((.004, .004, .006), 1)
    common('blacksteel', 'steel', 'rubber', 'walnut', 'iron', 'brass', 'oakd')
    mat('velvet', 'velour_velvet', color=(.75, .2, .17), rough=.9, scale=.6); mat('drape', 'velour_velvet', color=(.55, .1, .09), rough=.95, scale=.8, two=True); mat('blk', 'velour_velvet', color=(.035, .03, .035), sat=0, rough=.95, scale=.8, two=True)
    mat('boards', 'dark_wooden_planks', color=(.52, .42, .34), rmul=.62, nor=.7, scale=.9); mat('brickb', 'painted_brick', color=(.09, .09, .1), sat=0, rough=.75); mat('plas', 'painted_plaster_wall', color=(.62, .5, .38)); mat('gilt', color='#8f6a35', metal=1, rough=.38); mat('carpetr', 'dirty_carpet', color=(.5, .17, .15), scale=.7)
    mat('rope', 'hessian_380', color=(.8, .68, .5), scale=.25); mat('lampw', color='#fff', emit='#ffb26a', power=5); mat('spotlens', color='#fff', emit='#ffd9a6', power=30); mat('ghost', color='#fff', emit='#9cc0ff', power=3); mat('tape', color='#d9d4c6', rough=.8); mat('paper', color='#d9d6cd', rough=.8)
    S = Group('stage', imp=1.15); W = Group('wing', imp=1.0); C = Group('cloth', imp=.7); H = Group('house', imp=.6); Q = Group('seats', imp=.62); P = Group('props', imp=1.6)
    # stage: 14 wide, 9 deep, its front edge at y = 0, the house at -Y (1.05 below)
    S.box((0, 4.4, -.03), (22, 10.6, .06), 'boards', 0, off=(0, 0), grain=1); S.box((0, -.92, -.53), (22, .06, 1.0), 'walnut', .01)
    S.add(sweep([(0, -.04), (.05, -.04), (.07, 0), (.05, .035), (0, .035)], [(-11, -.93, 0), (11, -.93, 0)]), 'walnut', uv='keep')
    # proscenium: a plain opening with one good moulding
    for s in (-1, 1): H.box((s * 9.2, -.55, 3.6), (4.2, .7, 9.4), 'plas', .02)
    H.box((0, -.55, 7.9), (15, .7, 2.6), 'plas', .02)
    for s in (-1, 1): W.box((s * 9.2, -.17, 3.6), (4.3, .1, 9.4), 'brickb', 0)
    H.add(sweep([(0, 0), (0, .1), (.06, .16), (.12, .12), (.2, .12), (.26, .2), (.34, .2), (.38, .08), (.38, 0)], [(-7.1, -.9, -1), (-7.1, -.9, 6.6), (7.1, -.9, 6.6), (7.1, -.9, -1)], up=(0, -1, 0)), 'gilt', uv='keep')
    # house curtain drawn off, wings and borders in black, a plain back wall of brick
    for s, (a, b), k in ((-1, (-7.4, -5.35), 1), (1, (5.6, 7.4), 2)): C.add(folds(a, b, .1, .0, 7.0, .15, .38, k), 'drape')
    C.add(folds(-7.4, 7.4, .12, 5.9, 7.2, .12, .42, 3), 'drape')
    for i, y in enumerate((2.6, 5.2)):
        for s in (-1, 1): C.add(folds(s * 5.9, s * 8.0, y, 0, 7.4, .07, .3, 5 + i * 2 + s), 'blk')
        C.add(folds(-8, 8, y - .1, 5.7, 7.4, .06, .35, 11 + i), 'blk')
    W.box((0, 9.6, 3.6), (22, .2, 9), 'brickb', 0)
    for s in (-1, 1): W.box((s * 10.6, 4.4, 3.6), (.2, 11, 9), 'brickb', 0)
    # stage right: the fly rail, ropes, cleats, a ladder of shelves, a flight case, a stool
    for z in (1.1, 1.75): W.tube([(-10.25, 1.2, z), (-10.25, 8.4, z)], .035, 'iron', 10, uv='keep')
    for i in range(15):
        y = 1.5 + i * .46; W.tube([(-10.18, y, 8), (-10.18, y, 1.8), (-10.14, y + .03, 1.45), (-10.18, y, 1.1)], .013, 'rope', 8, uv='keep')
        for k in range(4): W.add(tube([(-10.12 + .02 * k, y + .055 * math.sin(a) * 1.2, 1.2 + .2 * math.cos(a) - .06) for a in [j * .628 for j in range(10)]], .011, 6, True), 'rope', uv='keep')
        W.box((-10.2, y, 1.75), (.05, .03, .16), 'iron', .006); W.box((-10.15, y + .16, 1.93), (.004, .1, .05), 'tape', 0)
    W.box((-8.95, 2.2, .42), (.62, 1.15, .72), 'blacksteel', .012)
    for z in (.08, .77):
        for a in (-1, 1): W.box((-8.95 + a * .3, 2.2, z), (.03, 1.17, .03), 'steel', .003); W.box((-8.95, 2.2 + a * .57, z), (.63, .03, .03), 'steel', .003)
    for a in (-1, 1): W.box((-8.95 + a * .3, 2.2 + .57, .42), (.03, .03, .72), 'steel', .003); W.box((-8.95 + a * .3, 2.2 - .57, .42), (.03, .03, .72), 'steel', .003)
    # on it: a pitch pipe, a folded score, a water bottle's worth of clutter kept to three things
    P.cyl((-8.9, 2.05, .785), .042, .014, 'brass', bevel=.003, seg=32); 
    for i in range(13): a = i * 2 * math.pi / 13; P.box((-8.9 + .0415 * math.cos(a), 2.05 + .0415 * math.sin(a), .792), (.004, .007, .006), 'rubber', 0)
    P.box((-8.98, 2.42, .789), (.3, .215, .012), 'paper', .001); P.box((-9.0, 2.43, .797), (.298, .212, .003), 'paper', 0, X=T(0, 0, 0))
    # taped marks where eleven people stand
    for i in range(11):
        a = math.pi * (.1 + .8 * i / 10); x, y = 3.9 * math.cos(a), 2.2 + 2.0 * math.sin(a)
        S.box((x, y, .001), (.2, .03, .002), 'tape', 0, X=T(0, 0, 0)); S.box((x, y, .0012), (.03, .2, .002), 'tape', 0)
    # the microphone
    Mi = Group('mic', set='mic', imp=1); mic_stand(Mi, T(0, 1.15, 0, rz=0), 1.55)
    # lights: a bar with a few heads; one of them on
    P.tube([(-7, 1.4, 6.3), (7, 1.4, 6.3)], .024, 'iron', 10, uv='keep')
    for i, x in enumerate((-4.6, -2.9, -1.1, 1.4, 3.1, 4.9)):
        Z = T(x, 1.4, 6.12, rx=.5 if i % 2 else -.25); P.add(lathe([(0, .19), (.06, .18), (.085, .1), (.085, -.12), (.098, -.13), (.098, -.16), (.08, -.16), (.08, -.1), (0, -.1)], 20), 'blacksteel', Z, uv='keep')
        for s in (-1, 1): P.box((s * .1, 0, .06), (.008, .03, .24), 'blacksteel', .002, X=Z)
    # ── the house: raked rows in two blocks, a balcony, the follow spot's window ──
    fl = lambda y: -1.02 + .055 * max(0, -y - 3.4) ** 1.18
    for r in range(13):
        y = -3.6 - r * .98; z = fl(y); H.box((0, y - .1, z - .25), (19, 1.0, .5), 'carpetr', 0)
        for i in range(-13, 14):
            if abs(i) in (0, 1) or abs(i) > 12: continue
            x = i * .56 + (.14 if r % 2 else -.14) * (1 if i > 0 else -1); cv = .02 * i * i * .13
            if r < 10: theatre_seat(Q, T(x, y - .3 + cv, z, rz=math.pi - i * .012), up=True)
            else: Q.box((x, y - .1 + cv, z + .62), (.48, .1, .56), 'velvet', .03)
            if i in (2, -12) or i > 1 or i < -1: seat_standard(Q, T(x - .28, y - .12 + cv, z, rz=math.pi - i * .012)) if r < 7 else None
    for s in (-1, 1): H.box((s * 9.6, -9.5, 3.8), (.3, 17.5, 10.4), 'plas', 0)
    for s in (-1, 1):
        for i in range(4):
            y = -4.2 - i * 3.2; H.box((s * 9.42, y, 2.4), (.14, .42, 6), 'plas', .02); H.box((s * 9.36, y, 1.55), (.1, .2, .3), 'gilt', .02); H.add(sphere(.075, 14, 10), 'lampw', T(s * 9.27, y, 1.62)); light('POINT', (s * 9.0, y, 1.8), 16, '#ff9f55', .1)
    H.box((0, -14.4, 3.15), (19, 5, .3), 'plas', .02)
    H.add(sweep([(0, 0), (.16, .06), (.2, .3), (.17, .62), (.22, .7), (.22, .78), (0, .78)], [(9.4, -11.9, 2.9), (4.5, -11.55, 2.9), (0, -11.45, 2.9), (-4.5, -11.55, 2.9), (-9.4, -11.9, 2.9)]), 'plas', uv='keep')
    for r in range(3):
        for i in range(-13, 14): Q.box((i * .6, -12.8 - r * .95, 3.75 + r * .4), (.5, .12, .62), 'velvet', .03)
    H.box((0, -18, 4), (19.4, .2, 11), 'plas', 0); H.box((0, -9, 8.6), (19.4, 18, .2), 'plas', 0); H.box((0, -17.86, 6.7), (1.5, .1, .7), 'blacksteel', .02); H.add(cyl(.13, .02), 'spotlens', T(.3, -17.8, 6.7, rx=math.pi / 2))
    # one follow spot from the back of the house; a cold ghost of light in the wings; the exit glow of the sconces
    # the follow spot is live in the browser; what's baked is only the light its pool throws back
    light('AREA', (0, 1.5, .03), 30, '#ffb678', 1.5, 1.2, look=(0, 1.5, 3))
    light('SPOT', (-4.6, 1.4, 6.0), 1500, '#ffb887', .08, look=(.1, 1.2, 0), angle=30, blend=.6)
    light('AREA', (-9.2, 6.4, 6.4), 260, '#86acff', .8, look=(-8.4, 2.6, 0)); light('POINT', (-10.0, 8.7, 2.1), 22, '#ffb066', .06)
    light('AREA', (0, 6.8, 6.6), 130, '#5f86d8', 7, 1.2, look=(0, 6.0, 0))
    # house lights at a glow: small warm downlights over the rows, uneven on purpose
    for x, y, k in ((-6.4, -5.2, 1), (-2.2, -6.4, .7), (2.8, -5.0, 1.1), (6.6, -6.8, .8), (-4.6, -9.4, 1), (.4, -9.9, .6), (5.0, -10.2, .9)): light('SPOT', (x, y, 8.3), 520 * k, '#ffb273', .1, look=(x * .98, y + .4, -1), angle=48, blend=1)
    for x in (-6, 0, 6): light('SPOT', (x, -13.6, 8.2), 330, '#ffb273', .1, look=(x, -13.8, 3), angle=60, blend=1)
    for g in (S, W, C, H, Q, P, Mi): g.finish()
    return dict(cams=[((-8.2, 4.4, 1.55), (-9.6, 1.6, 1.3), 28), ((-6.6, 3.9, 1.6), (.2, .9, 1.3), 30), ((-1.15, 2.9, 1.42), (.62, -4, 1.35), 28), ((2.6, -6.5, 1.0), (0, 1.2, 1.2), 32)], probe=(0, 1.6, 1.7), lm=dict(main=(4096, 40), mic=(1024, 64)), exposure=1.2)
if __name__ == '__main__': run('pennsori', build, ROOT + '/out/web/s')
