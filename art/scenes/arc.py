from room import *
def build():
    world((.86, .92, 1.0), 7.5); stock('plas', 'floor', 'cast', 'brass', 'steel', 'alub', 'blacksteel', 'ink', 'oak', 'travertine', 'white')
    mat('ballm', files=basketball(), dim=(1, 1), web=1536); mat('oakf', 'laminate_floor_02', color=(1.1, .95, .78), rmul=.5, nor=.3, res='2k', web=1536)
    W = Group('walls', imp=.7); F = Group('floor', imp=1.0); R = Group('roof', imp=.4); P = Group('props', imp=1.6)
    X0, X1, Y0, Y1, Z = -5.0, 4.4, -13.5, 3.4, 7.8
    hall(W, F, X0, X1, Y0, Y1, Z, door_in=(-4.2, -2.6, 2.7), door_out=(-.6, .6, 2.3))
    F.box(((X0 + X1) / 2, (Y0 + Y1) / 2, .006), (X1 - X0 - .5, Y1 - Y0 - .5, .012), 'oakf', .002, off=(0, 0), grain=1)
    # light from a run of tall slots high in the left wall's edge of the roof, thrown across onto the right wall
    R.box((1.2, -5, Z + .3), (7.4, 18, .6), 'cast', 0); R.box((-4.95, -5, Z + .3), (.4, 18, .6), 'cast', 0)
    for i in range(5): R.box((-3.65, -13.6 + i * 4.3, Z + .3), (2.4, .3, .6), 'cast', .004)
    hoop(P, T(0, 0, 0), wall=Y1 - .43)
    # the track the rings stand on, let into the floor
    P.box((0, -3.5, .02), (.16, 6.6, .02), 'ink', .003)
    for s in (-1, 1): P.box((s * .055, -3.5, .033), (.012, 6.6, .008), 'brass', .002)
    P.box((0, -7.9, .5), (.42, .42, 1.0), 'travertine', .01); P.add(lathe([(.06, 0), (.075, .004), (.07, .03), (.06, .03)], 40), 'brass', T(0, -7.9, 1.0), uv='keep')
    light('SUN', (0, 0, 20), 13.6, '#ffe0b6', .010, look=(6.2, 2.0, 20 - 6.0), bake='bounce')
    finish(W, F, R, P)
    b = Group('ball', dyn=True); b.add(sphere(.1195, 64, 36), 'ballm', uv='keep'); b.finish()
    c = Group('foot', dyn=True); c.box((0, 0, .03), (.2, .13, .05), 'alub', .008, grain=1); c.cyl((0, 0, .05), .017, .05, 'brass', bevel=.004); c.finish()
    return dict(cams=[((-3.6, -9.8, 1.5), (1.0, -1.6, 2.5), 24), ((-3.2, -4.2, 1.2), (.6, -.4, 2.7), 26)], probe=(-.6, -4.4, 2.2), lm=dict(main=(3072, 40)), exposure=-.7, extra=dict(sun=[-6.2, -2.0, 6.0]))
if __name__ == '__main__': run('arc', build, OUT)
