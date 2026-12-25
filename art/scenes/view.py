from room import *
def build():
    world((.86, .92, 1.0), 5.5); stock('plas', 'floor', 'cast', 'brass', 'lime', 'clay', 'travertine', 'oak', 'ink')
    mat('paint', 'painted_plaster_wall', color=(1.0, .985, .96), sat=.35, rough=.9, nor=.35)
    W = Group('walls', imp=.7); F = Group('floor', imp=1.0); R = Group('roof', imp=.4); C = Group('cols', imp=1.2)
    X0, X1, Y0, Y1, Z = -9.0, 9.0, -11.0, 9.0, 6.2
    hall(W, F, X0, X1, Y0, Y1, Z, wall='paint', door_in=(-7.6, -6.0, 2.7))
    beams(R, X0, X1, Y0, Y1, Z, 14, .36, .8)
    # what stands in the way: slabs, posts and one arch, each at its own depth, none of them saying anything alone
    S = [(-6.3, 5.6, 1.5, .5, 4.6), (-4.4, 1.2, .9, .9, 3.5), (-3.2, 6.6, 1.1, .4, 5.4), (-2.15, -1.6, .5, .5, 2.7), (-1.3, 3.4, 1.3, .45, 4.3), (.2, .2, .6, .6, 3.1), (1.0, 6.0, 1.7, .5, 5.2), (2.15, -2.3, .42, .42, 2.45), (2.9, 2.6, 1.0, .5, 3.9), (4.5, 5.2, 1.2, 1.2, 4.7), (4.35, .3, .7, .7, 3.2), (6.6, 3.2, 1.6, .5, 4.4), (-6.0, -1.0, .7, .7, 2.9), (6.3, -1.6, .55, .55, 2.6)]
    for i, (x, y, w, d, h) in enumerate(S): C.box((x, y, h / 2), (w, d, h), 'paint', .012, off=(i * .7, i * .3)); C.box((x, y, .012), (w + .03, d + .03, .024), 'brass', 0)
    F.add(lathe([(.19, .001), (.17, .001)], 48), 'brass', T(0, -8.2, 0), uv='keep')
    light('SUN', (0, 0, 20), 11.9, '#ffe2ba', .012, look=(5.2, 3.6, 20 - 7.6), bake='bounce')
    finish(W, F, R, C)
    return dict(cams=[((0, -8.2, 1.62), (0, 2, 2.3), 24), ((-6.4, -7.6, 1.6), (1, 1, 1.9), 24)], probe=(0, -4.6, 1.8), lm=dict(main=(3072, 40)), exposure=-.7, extra=dict(eye=[0, -8.2, 1.62], sun=[-5.2, -3.6, 7.6]))
if __name__ == '__main__': run('view', build, OUT)
