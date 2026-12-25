import sys; sys.path.insert(0, __file__.rsplit('/', 2)[0])
from kit import *; from mats import common; from props import *
def build():
    world((.012, .013, .016), 1)
    common('blacksteel', 'steel', 'rubber', 'walnut', 'white', 'brass')
    mat('board', 'concrete_slab_wall_02', color=(.52, .53, .55), rough=.75); mat('polish', 'smooth_concrete_floor', color=(.5, .5, .52), rmul=.38, nor=.25); mat('ceil', color='#0c0d0f', rough=.9); mat('ply', 'oak_veneer_01', color=(.75, .7, .62), rough=.5); mat('ink', color='#0d0e10', rough=.5); mat('alub', color='#b9bdc1', rough=.35, metal=1); mat('frost', color='#dfe6ea', rough=.5, emit='#dfeaff', power=.9); mat('box_w', color='#fff', emit='#fff0dc', power=1.6); mat('leatherb', 'brown_leather', color=(.4, .28, .2), rough=.45, scale=.5)
    W = Group('hall', imp=.8); F = Group('floor', imp=.8); P = Group('plinth', imp=1.6); Q = Group('props', imp=1.6)
    X, Y0, Y1, Z = 6.4, -6.2, 5.2, 4.6
    F.box((0, -.5, -.05), (2 * X + .6, Y1 - Y0 + .6, .1), 'polish', 0, off=(0, 0))
    for s in (-1, 1): W.box((s * (X + .15), -.5, Z / 2), (.3, Y1 - Y0 + .6, Z), 'board', 0, off=(0, 0))
    # the far wall holds six deep-set lightboxes; the near wall has the way in
    hs = [(-5.35 + i * 1.86, -5.35 + i * 1.86 + 1.36, .95, 2.95) for i in range(6)]; W.wall(-X, X, 0, Z, Y1, .5, hs, 'board')
    for a, b, c, d in hs: W.add(sweep([(0, 0), (0, .02), (.012, .02), (.012, 0)], [(a, Y1 + .02, c), (b, Y1 + .02, c), (b, Y1 + .02, d), (a, Y1 + .02, d)][::-1], True, up=(0, -1, 0)), 'ink', uv='keep')
    bp = Group('boxes', set='proxy')
    for a, b, c, d in hs: bp.add(plane(b - a, d - c), 'box_w', T((a + b) / 2, Y1 + .2, (c + d) / 2) @ M.Rotation(math.pi / 2, 4, 'X'))
    bp.finish()
    W.wall(-X, X, 0, Z, Y0 - .3, .3, [(-1.4, 1.4, 0, 3.0)], 'board'); W.box((0, -.5, Z + .1), (2 * X + .6, Y1 - Y0 + .6, .2), 'ceil', 0)
    for i in range(7): W.box((-X + .9 + i * 1.83, -.5, Z - .14), (.14, Y1 - Y0, .3), 'ceil', .01)
    # tracks and small spots, aimed
    for x in (-2.3, 2.3): W.box((x, -.3, Z - .34), (.035, 8.6, .03), 'ink', .004)
    for x, y, tx, ty, k in ((-2.3, -2.2, -.9, .2, 1), (2.3, -2.6, 1.0, .2, 1.15), (-2.3, 1.6, -.3, .3, .5), (2.3, 2.4, .6, .3, .5)):
        d = (V((tx, ty, 1)) - V((x, y, Z - .48))).normalized(); Xl = M.Translation((x, y, Z - .48)) @ d.to_track_quat('-Z', 'Y').to_matrix().to_4x4(); W.add(lathe([(0, .1), (.03, .1), (.036, .08), (.036, -.08), (.03, -.08), (.028, -.03), (0, -.03)], 20), 'ink', Xl, uv='keep'); W.rod((x, y, Z - .34), (x, y, Z - .45), .008, 'ink', 6)
        light('SPOT', (x, y, Z - .56), 230 * k, '#ffe4c4', .04, look=(tx, ty, 1), angle=34, blend=.7)
    # a wash down each side wall, so the boards' grain reads
    for s in (-1, 1): light('AREA', (s * (X - .35), -.4, Z - .3), 95, '#ffdcb4', .12, 8.5, look=(s * (X + .3), -.4, 0))
    # ── the model's table: a long oak plinth, a brass rack along each side for the scanner ──
    P.box((0, .2, .47), (4.3, 1.75, .78), 'ply', .006, grain=0); P.box((0, .2, .04), (4.1, 1.55, .08), 'ink', 0); P.box((0, .2, .872), (4.3, 1.75, .025), 'ink', .003)
    for s in (-1, 1):
        y = .2 + s * .845; P.box((0, y, .892), (4.3, .028, .016), 'brass', .002)
        for i in range(215): P.box((-2.14 + i * .02, y, .902), (.009, .02, .006), 'brass', 0)
    P.box((-1.95, -.683, .62), (.2, .004, .12), 'white', .001)
    # the scanner: a gantry that rides the racks (moving)
    G = Group('gantry', dyn=True, pivot=(0, .2, .9))
    for s in (-1, 1):
        y = .2 + s * .845; G.box((0, y, .955), (.22, .07, .09), 'alub', .008); G.box((0, y, 1.62), (.055, .045, 1.28), 'alub', .006)
        for dx in (-.07, .07): G.cyl((dx, y - .05, .915), .017, .1, 'steel', axis='y', seg=20)
        G.box((.05, y + s * .035, 1.02), (.09, .05, .12), 'ink', .008)
    G.box((0, .2, 2.27), (.07, 1.76, .07), 'alub', .008); G.box((0, .2, 2.225), (.03, 1.6, .03), 'ink', .004); G.box((0, .2, 2.33), (.1, .3, .05), 'ink', .008)
    G.add(sweep([(-.02, 0), (-.02, .012), (.02, .012), (.02, 0)], [(.06, 1.08, 1.05), (.06, 1.08, 2.34), (.06, .4, 2.36)], up=(1, 0, 0)), 'ink', uv='keep'); G.finish()
    # a bench, and the small things on it: a loupe and an offcut of the brick
    Q.box((2.6, -2.75, .41), (1.8, .5, .07), 'leatherb', .025); 
    for x in (1.9, 3.3): Q.box((x, -2.75, .19), (.04, .44, .38), 'blacksteel', .004)
    st.dyn[-1]['x'] = 1
    for g in (W, F, P, Q): g.finish()
    return dict(cams=[((-3.6, -4.2, 1.75), (.5, .4, 1.25), 27), ((-1.6, -2.1, 1.35), (.3, .4, 1.2), 32), ((0, -8, 1.6), (0, 2, 1.7), 26)], probe=(0, -1.9, 1.5), lm=dict(main=(3072, 48)), exposure=1.3, extra=dict(boxes=hs, wall=Y1))
if __name__ == '__main__': run('projects', build, ROOT + '/out/web/s')
