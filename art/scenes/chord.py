from room import *
def build():
    world((.86, .92, 1.0), 13.0); stock('plas', 'floor', 'cast', 'brass', 'steel', 'blacksteel', 'ink', 'oak', 'ceramic', 'ando')
    W = Group('walls', imp=.8); F = Group('floor', imp=1.0); P = Group('plate', imp=1.4)
    RR, Z = 6.6, 8.2; n = 24
    # a round room of tall concrete staves, a wide eye in its roof
    for i in range(n):
        a = i * 2 * math.pi / n + math.pi / n; w = 2 * RR * math.tan(math.pi / n)
        if i in (5, 6, 17, 18): z0 = 2.7
        else: z0 = 0
        W.box((0, 0, 0), (w - .02, .3, Z - z0), 'ando', .01, X=T(RR * math.cos(a), RR * math.sin(a), z0 + (Z - z0) / 2, rz=a + math.pi / 2), off=(i * 1.73 % 5, i * .37 % 3))
    W.add(lathe([(2.3, Z), (2.3, Z + .7), (RR + .6, Z + .7), (RR + .6, Z), (2.3, Z)], 72), 'cast', uv='box')
    for s in (-1, 1): W.box((0, s * (RR + 1.6), 1.35), (3.8, 2.6, 2.7 + .0), 'ink', 0) if False else None; W.box((-1.05 * 1.85, s * (RR + 1.1), 1.4), (.4, 2.2, 2.8), 'plas', 0); W.box((1.05 * 1.85, s * (RR + 1.1), 1.4), (.4, 2.2, 2.8), 'plas', 0); W.box((0, s * (RR + 1.1), 2.85), (4.2, 2.2, .3), 'plas', 0); W.box((0, s * (RR + 2.3), 1.4), (4.2, .2, 2.8), 'plas', 0)
    for s in (-1, 1): light('AREA', (0, s * (RR + 1.2), 2.68), 70, '#fff3e2', 2.6, 1.6, look=(0, s * (RR + 1.2), 0))
    F.add(lathe([(1.99, 0), (0, 0)], 72), 'floor', uv='box'); F.add(lathe([(RR + .4, 0), (2.0, 0)], 72), 'floor', uv='box'); F.box((0, 0, -.02), (4, 18, .02), 'floor', 0)
    # the plate under it all: black, on a brass foot, dished a finger's depth
    P.add(lathe([(0, .30), (1.86, .30), (1.88, .325), (1.92, .325), (1.93, .29), (1.9, .25), (0, .25)], 96), 'ink', uv='keep'); P.add(lathe([(0, 0), (.5, 0), (.5, .02), (.16, .06), (.12, .25), (0, .25)], 48), 'brass', uv='keep')
    # the four rings the voices hang from
    for r in (.8, 1.35, 1.95, 2.6):
        P.add(tube([(r * math.cos(a), r * math.sin(a), 7.55) for a in [i * 2 * math.pi / 96 for i in range(96)]], .016, 8, True), 'steel', uv='keep')
    for i in range(8): a = i * math.pi / 4 + .2; P.rod((.8 * math.cos(a), .8 * math.sin(a), 7.55), (2.62 * math.cos(a), 2.62 * math.sin(a), 7.55), .012, 'steel', 6); P.rod((2.6 * math.cos(a), 2.6 * math.sin(a), 7.55), (2.75 * math.cos(a), 2.75 * math.sin(a), 8.25), .006, 'steel', 6)
    light('SUN', (0, 0, 20), 14.3, '#ffe2ba', .012, look=(2.6, 3.2, 20 - 8.6), bake='bounce')
    finish(W, F, P)
    return dict(cams=[((-2.4, -5.6, 1.55), (.3, 0, 2.7), 23), ((0, -4.4, .9), (0, 0, 4.6), 20)], probe=(0, -2.6, 2.4), lm=dict(main=(3072, 48)), exposure=-.8, extra=dict(rings=[.8, 1.35, 1.95, 2.6], top=7.55, plate=[1.86, .302], sun=[-2.6, -3.2, 8.6]))
if __name__ == '__main__': run('chord', build, OUT)
