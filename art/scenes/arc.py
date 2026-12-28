from room import *
def build():
    """The gym. Navy block as high as a hand could ever reach, a maple floor, a pair of red doors."""
    world((.90, .93, 1.0), 17); mat('plas', 'painted_plaster_wall', color=(1.22, 1.17, 1.06), sat=.35, rough=.9, nor=.35); stock('plas', 'floor', 'cast', 'brass', 'steel', 'alub', 'blacksteel', 'ink', 'white')
    mat('ballm', files=basketball(), dim=(1, 1), web=1536); mat('oakf', 'laminate_floor_02', color=(1.35, 1.02, .70), rmul=.42, nor=.25, res='2k', web=1536); mat('navyf', 'laminate_floor_02', color=(.055, .10, .34), rmul=.42, nor=.2, res='2k', web=1536)
    mat('navyw', files=cmu(), dim=(1.6, 1.6), color='#1d3170', rough=.42); mat('line', color='#efece2', rough=.4); mat('redd', color='#a51d22', rough=.42)
    mat('knit', color='#2f9fc4', rough=.62); mat('foam', color='#f0eee6', rough=.5); mat('lining', color='#101318', rough=.9); mat('lace', color='#f3f1ea', rough=.7); mat('gum', color='#e2582a', rough=.5)
    W = Group('walls', imp=.7); F = Group('floor', imp=1.0); R = Group('roof', imp=.4); P = Group('props', imp=1.6)
    X0, X1, Y0, Y1, Z = -5.0, 4.4, -13.5, 3.4, 7.8; H = 3.95
    hall(W, F, X0, X1, Y0, Y1, Z, door_in=(-4.2, -2.6, 2.7), door_out=(-.6, .6, 2.3))
    F.box(((X0 + X1) / 2, (Y0 + Y1) / 2, .006), (X1 - X0 - .1, Y1 - Y0 - .1, .012), 'oakf', .002, off=(0, 0), grain=1)
    for x in (X0 + .012, X1 - .012): W.box((x, (Y0 + Y1) / 2, H / 2), (.024, Y1 - Y0, H), 'navyw', 0)
    for a, b, z0 in ((X0, -.6, 0), (.6, X1, 0), (-.6, .6, 2.3)): W.box(((a + b) / 2, Y1 - .012, (z0 + H) / 2), (b - a, .024, H - z0), 'navyw', 0)
    for a, b, z0 in ((X0, -4.2, 0), (-2.6, X1, 0), (-4.2, -2.6, 2.7)): W.box(((a + b) / 2, Y0 + .012, (z0 + H) / 2), (b - a, .024, H - z0), 'navyw', 0)
    for i in (0, 1): P.box((-2.75 + i * .93, Y1 - .05, 1.08), (.91, .05, 2.16), 'redd', .004); P.box((-2.75 + i * .93, Y1 - .10, 1.0), (.66, .05, .05), 'steel', .01)
    # the key, its lines, the arc
    z = .0135; yb, yf = 1.575, -4.2; hw = 2.44; l = .05
    F.box((0, (yb + yf) / 2, z), (hw * 2, yb - yf, .002), 'navyf', 0, off=(0, 0), grain=1)
    for x in (-hw, hw): F.box((x, (yb + yf) / 2, z + .001), (l, yb - yf + l, .002), 'line', 0)
    F.box((0, yf, z + .001), (hw * 2, l, .002), 'line', 0); F.box((0, yb, z + .001), (X1 - X0 - .1, l, .002), 'line', 0)
    for r0, a0, a1, y in ((1.83, 1, 2, yf), (6.75, 1.04, 1.96, 0), (1.25, 1, 2, 0)): F.add(prism(arc_pts(0, y, r0, a0 * math.pi, a1 * math.pi, 72) + arc_pts(0, y, r0 - l, a1 * math.pi, a0 * math.pi, 72), .002), 'line', T(0, 0, z + .0005))
    # light from a run of tall slots high in the left wall's edge of the roof, thrown across onto the right wall
    R.box((1.2, -5, Z + .3), (7.4, 18, .6), 'cast', 0); R.box((-4.95, -5, Z + .3), (.4, 18, .6), 'cast', 0)
    for i in range(5): R.box((-3.65, -13.6 + i * 4.3, Z + .3), (2.4, .3, .6), 'cast', .004)
    hoop(P, T(0, 0, 0), wall=Y1 - .43)
    # where the next ball waits
    P.box((0, -7.9, .5), (.42, .42, 1.0), 'line', .01); P.add(lathe([(.06, 0), (.075, .004), (.07, .03), (.06, .03)], 40), 'brass', T(0, -7.9, 1.0), uv='keep')
    light('SUN', (0, 0, 20), 13.6, '#ffe0b6', .010, look=(6.2, 1.7, 20 - 3.95), bake='bounce'); light('AREA', (-3.2, -7.5, 6.2), 420, '#fff2e2', 2.6, look=(1.2, -1.5, .4))
    finish(W, F, R, P)
    b = Group('ball', dyn=True); b.add(sphere(.1195, 64, 36), 'ballm', uv='keep'); b.finish()
    # hung up for good: each shoe on its own lace, from the rim
    for n, dz, yaw in (('shoe0', -.36, 2.5), ('shoe1', -.50, .7)):
        g = Group(n, dyn=True); e = high_top(g, T(0, 0, dz, rz=yaw) @ M.Rotation(math.radians(62), 4, 'Y') @ M.Scale(1.12, 4) @ T(-.115, 0, -.150)); q0 = V((0, 0, 0))
        for q in (-1, 1): g.add(tube([tuple(e), tuple(e.lerp(q0, .33) + V((.012 * q, .010 * q, 0))), tuple(e.lerp(q0, .7) + V((.012 * q, .004 * q, 0))), (.010 * q, -.012, 0), (.004 * q, 0, .014)], .0028, 6), 'lace')
        g.finish()
    return dict(cams=[((-3.05, -6.35, 1.3), (.72, -.65, 2.42), 19), ((-3.2, -4.2, 1.2), (.6, -.4, 2.7), 26)], probe=(-.6, -4.4, 2.2), lm=dict(main=(3072, 40)), exposure=-.45, extra=dict(sun=[-6.2, -1.7, 3.95]))
if __name__ == '__main__': run('arc', build, OUT)
