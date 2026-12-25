from room import *
def build():
    world((.86, .92, 1.0), 9.0); stock('plas', 'floor', 'cast', 'brass', 'brassb', 'steel', 'blacksteel', 'ink', 'walnut', 'travertine')
    mat('felt', 'velour_velvet', color=(.07, .15, .42), sat=0, rough=.96, nor=.4, scale=.22); mat('railpad', 'brown_leather', color=(.36, .23, .17), rough=.4, scale=.45); mat('linep', color='#c9b98f', rough=.6); mat('cardm', files=dict(diff=card_atlas()), dim=(1, 1), rough=.36, web=2048); mat('chipm', files=dict(diff=chip_atlas()), dim=(1, 1), rough=.46, web=2048)
    W = Group('walls', imp=.8); F = Group('floor', imp=1.0); P = Group('props', imp=1.6)
    RR, Z = 4.4, 4.6; n = 72
    # a round room lined in walnut fins, one round skylight over the table
    for i in range(n):
        a = i * 2 * math.pi / n; d = min(abs(a - math.pi / 2), abs(a - 3 * math.pi / 2)) * RR
        if d < .85: W.box((0, 0, 0), (.09, .26, Z - 2.5), 'walnut', .006, X=T(RR * math.cos(a), RR * math.sin(a), 2.5 + (Z - 2.5) / 2, rz=a + math.pi / 2), grain=2); continue
        W.box((0, 0, 0), (.09, .26, Z), 'walnut', .006, X=T(RR * math.cos(a), RR * math.sin(a), Z / 2, rz=a + math.pi / 2), grain=2)
    W.add(lathe([(RR + .32, 0), (RR + .32, Z)], 72), 'ink', uv='box', flip=True) if False else None
    for i in range(36):
        a = (i + .5) * 2 * math.pi / 36; d = min(abs(a - math.pi / 2), abs(a - 3 * math.pi / 2)) * RR; w = 2 * (RR + .35) * math.tan(math.pi / 36) + .02; z0 = 2.5 if d < .95 else 0; W.box((0, 0, 0), (w, .1, Z - z0), 'ink', 0, X=T((RR + .35) * math.cos(a), (RR + .35) * math.sin(a), z0 + (Z - z0) / 2, rz=a + math.pi / 2))
    W.add(lathe([(1.5, Z), (1.5, Z + .5), (RR + .6, Z + .5), (RR + .6, Z), (1.5, Z)], 72), 'plas', uv='box')
    for s in (-1, 1):
        for q in (-1.0, 1.0): W.box((q, s * (RR + 1.35), 1.3), (.2, 2.2, 2.6), 'plas', 0)
        W.box((0, s * (RR + 1.35), 2.6), (2.2, 2.2, .2), 'plas', 0); W.box((0, s * (RR + 2.4), 1.3), (2.2, .2, 2.6), 'plas', 0)
    for s in (-1, 1): light('AREA', (0, s * (RR + 1.35), 2.48), 45, '#fff3e2', 1.4, 1.6, look=(0, s * (RR + 1.35), 0))
    F.add(lathe([(RR + .6, 0), (0, 0)], 72), 'floor', uv='box'); F.box((0, 0, -.02), (1.8, 14, .02), 'floor', 0)
    # the drum it rises from
    P.add(lathe([(0, 0), (.62, 0), (.62, .03), (.6, .05), (0, .05)], 72), 'travertine', uv='box')
    for i in range(9): a = i * 2 * math.pi / 9 + .35; P.cyl((.54 * math.cos(a), .54 * math.sin(a), .05), .012, .008, 'brass', seg=6)
    P.add(lathe([(.30, .05), (.30, .09), (.2, .1), (.2, .06)], 64), 'brass', uv='keep')
    N, H, r0, r1 = 9, .76, .085, .77
    c = Group('column', dyn=True, pivot=(0, 0, 0)); c.add(lathe([(0, .06), (.16, .06), (.16, .09), (.12, .11), (.11, H - .3), (.13, H - .28), (.13, H - .16), (.05, H - .13), (0, H - .13)], 48), 'brassb', uv='box')
    for i in range(18): a = i * 2 * math.pi / 18; c.box((.118 * math.cos(a), .118 * math.sin(a), .36), (.01, .006, .5), 'ink', .002, X=T(0, 0, 0), rot=(0, 0, a))
    c.finish(); hub = Group('hub', dyn=True, pivot=(0, 0, H)); hub.add(lathe([(0, H - .02), (r0 - .002, H - .02), (r0 - .002, H - .001), (r0 - .006, H), (0, H)], 64), 'felt', uv='box'); hub.add(lathe([(r0 - .008, H - .01), (r0 - .001, H - .01), (r0 - .001, H + .0008), (r0 - .008, H + .0008)], 64), 'brass', uv='keep'); hub.finish()
    for i in range(N):
        a0 = i * 2 * math.pi / N; a1 = a0 + 2 * math.pi / N; am = (a0 + a1) / 2; e = .0018
        # hinged at the hub: felt on top, walnut under, a brass strut
        g = Group(f'petal{i}', dyn=True, pivot=(r0 * math.cos(am), r0 * math.sin(am), H - .012)); k = 14; s_ = lambda r_, q: a0 + (a1 - a0) * q + (e / r_) * (1 - 2 * q); poly = [(r_ * math.cos(s_(r_, q)), r_ * math.sin(s_(r_, q))) for r_, q in [(r0, j / 4) for j in range(5)] + [(r1, 1 - j / k) for j in range(k + 1)]]
        g.add(prism(poly, .006), 'felt', T(0, 0, H - .006), uv='box', off=(0, 0)); g.add(prism(poly, .022, .003), 'walnut', T(0, 0, H - .0285)); 
        for q in (0, 1): p0, p1 = [(r_ * math.cos(s_(r_, q)), r_ * math.sin(s_(r_, q))) for r_ in (r0, r1)]; g.add(tube([(*p0, H - .0008), (*p1, H - .0008)], .0014, 6), 'brass', uv='keep')
        arc = [(.535 * math.cos(a0 + (a1 - a0) * j / 10), .535 * math.sin(a0 + (a1 - a0) * j / 10)) for j in range(11)] + [(.542 * math.cos(a1 - (a1 - a0) * j / 10), .542 * math.sin(a1 - (a1 - a0) * j / 10)) for j in range(11)]; g.add(prism(arc, .0007), 'linep', T(0, 0, H))
        g.add(tube([(.3 * math.cos(am), .3 * math.sin(am), H - .03), (.62 * math.cos(am), .62 * math.sin(am), H - .03)], .008, 10), 'brass', uv='keep'); g.finish()
        # the rail: slides in from outside and closes the joint
        g = Group(f'rail{i}', dyn=True, pivot=((r1 + .1) * math.cos(am), (r1 + .1) * math.sin(am), H)); R_ = .98
        for prof, m in (([(R_ - .21, H - .012), (R_ - .21, H + .004), (R_ - .2, H + .01), (R_ - .145, H + .01), (R_ - .14, H + .004), (R_ - .14, H - .012)], 'walnut'), ([(R_ - .142, H - .02), (R_ - .14, H + .012), (R_ - .125, H + .038), (R_ - .09, H + .056), (R_ - .05, H + .05), (R_ - .018, H + .024), (R_ - .008, H - .012), (R_ - .02, H - .045), (R_ - .06, H - .06), (R_ - .142, H - .03)], 'railpad'), ([(R_ - .09, H - .12), (R_ - .03, H - .115), (R_ - .022, H - .06), (R_ - .05, H - .05), (R_ - .2, H - .05), (R_ - .2, H - .07)], 'walnut')):
            bm = bmesh.new(); m_ = 14; L = [[bm.verts.new((r_ * math.cos(a0 + e + (a1 - a0 - 2 * e) * j / m_), r_ * math.sin(a0 + e + (a1 - a0 - 2 * e) * j / m_), z)) for r_, z in prof] for j in range(m_ + 1)]
            for A, B in zip(L, L[1:]):
                for q in range(len(prof)): bm.faces.new([A[q], A[(q + 1) % len(prof)], B[(q + 1) % len(prof)], B[q]])
            bm.faces.new(L[0][::-1]); bm.faces.new(L[-1]); g.add(bm, m)
        g.add(tube([(.34 * math.cos(am), .34 * math.sin(am), H - .055), (.8 * math.cos(am), .8 * math.sin(am), H - .055)], .007, 10), 'steel', uv='keep'); g.finish()
    D = Group('mycards', dyn=True); playing_card(D, T(), 'back'); D.finish(); Ch = Group('chip', dyn=True); chip(Ch, T(), 1, 40); Ch.finish()
    for k in (0, 2, 3): g = Group(f'chip{k}', dyn=True); chip(g, T(), k, 40); g.finish()
    light('SUN', (0, 0, 20), 12.3, '#ffe2ba', .014, look=(1.1, 1.5, 20 - 9.0), bake='bounce')
    finish(W, F, P)
    return dict(cams=[((-1.1, -3.1, 1.75), (.15, .1, .85), 26), ((0, -3.9, 1.3), (0, 0, 1.2), 24)], probe=(0, -1.6, 1.6), lm=dict(main=(3072, 40)), exposure=-.4, extra=dict(n=N, H=H, r0=r0, r1=r1, sun=[-1.1, -1.5, 9.0]))
if __name__ == '__main__': run('petals', build, OUT)
