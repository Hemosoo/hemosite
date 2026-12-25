from room import *
def build():
    world((.86, .92, 1.0), 8.0); stock('plas', 'floor', 'cast', 'brass', 'steel', 'alub', 'blacksteel', 'ink', 'oak', 'glass', 'travertine', 'ando')
    W = Group('walls', imp=.7); F = Group('floor', imp=1.0); R = Group('roof', imp=.4); P = Group('props', imp=1.4)
    X0, X1, Y0, Y1, Z = -6.4, 6.4, -9.6, 5.6, 5.0
    hall(W, F, X0, X1, Y0, Y1, Z, wall='ando', door_in=(-1.1, 1.1, 2.7), door_out=(3.6, 5.2, 2.7))
    ties(W, X0, X1, Y1, Z); ties(W, Y0, Y1, X0, Z, 'y', s=1); ties(W, Y0, Y1, X1, Z, 'y', s=-1)
    # light only from the left, along the wall, so the glass has a dark room behind it
    R.box((1.1, -2, Z + .3), (11.2, 16.4, .6), 'cast', 0); R.box((-6.45, -2, Z + .3), (.5, 16.4, .6), 'cast', 0)
    for i in range(12): R.box((-5.3, -9.4 + i * 1.36, Z + .3), (2.1, .16, .6), 'cast', .004)
    # the bed the plates run on: black steel, two brass rails, a scale
    P.box((0, -.6, .075), (.92, 9.4, .15), 'ink', .006)
    for s in (-1, 1): P.box((s * .26, -.6, .165), (.035, 9.2, .03), 'brass', .004)
    for i in range(93): P.box((.40, -5.2 + i * .1, .1515), (.05 if i % 5 else .1, .004, .002), 'brass', 0)
    N = 6; PW, PH = 3.0, 1.7
    for i in range(N):
        y = -3.6 + i * 1.2; g = Group(f'plate{i}', dyn=True, pivot=(0, y, .18))
        g.box((0, y, .215), (.68, .34, .07), 'alub', .008, grain=0); g.cyl((0, y, .25), .075, .06, 'brass', bevel=.006, seg=40); g.box((0, y, .345), (1.5, .07, .075), 'alub', .008, grain=0)
        for s in (-1, 1): g.box((s * .55, y, .40), (.12, .06, .09), 'brass', .008); [g.cyl((s * .55 + q, y - .035, .41), .009, .01, 'steel', axis='y', seg=6) for q in (-.03, .03)]
        g.box((0, y, .38 + PH / 2), (PW, .016, PH), 'glass', .003)
        for s in (-1, 1): g.box((s * PW / 2, y, .38 + PH / 2), (.004, .017, PH), 'glass', 0)
        g.finish()
    P.box((-4.6, -4.6, .4), (.5, 2.2, .07), 'oak', .008, grain=1)
    for q in (-5.4, -3.8): P.box((-4.6, q, .18), (.42, .06, .36), 'oak', .006, grain=2)
    light('SUN', (0, 0, 20), 11.9, '#ffe6c4', .012, look=(3.6, 3.0, 20 - 7.0), bake='bounce')
    finish(W, F, R, P)
    return dict(cams=[((-3.4, -7.4, 1.6), (.3, -.6, 1.2), 25), ((0, -9, 1.35), (0, 0, 1.3), 30)], probe=(0, -3, 1.6), lm=dict(main=(2048, 48)), exposure=-.7, extra=dict(plates=[N, PW, PH, .38], sun=[-3.6, -3.0, 7.0]))
if __name__ == '__main__': run('passes', build, OUT)
