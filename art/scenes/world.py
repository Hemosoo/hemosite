"""The whole tabletop, in one model. python world.py still [scale] [cams] | bake [scale] [sets]"""
import sys, os; H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.dirname(H)]
from stock import *; import kit
import stock as stock_, campus, works, studio, hall, den, city
SUN = V((-.52, -.62, .59)).normalized()   # where it stands for the bounce: over the river, afternoon
CAMS = dict(
    title=((-55.6, -26.6, 1.5), (-37, -12, 7.5), 22), penn=((-47.5, -27.4, 1.35), (-34.5, -10, 7.4), 24), grate=((-29.5, -24.6, 1.6), (-24, -24.4, -1), 24), tunnel=((-23.9, -14, -3.7), (-23.6, 6, -3.9), 22),
    sort=((-36.6, 9.4, 2.3), (-27, 19, 2.6), 21), exch=((-27.5, 6.2, 8.6), (-28.6, 20, 7.9), 24), press=((-36.6, 8.8, 13.3), (-25, 16, 13.0), 23), section=((-29, -1.5, 9), (-29, 20, 8.6), 20), belt=((-13.8, 14.2, 11.0), (-6, 14, 7.0), 24),
    studio=((8.6, 12.4, 2.35), (.4, 19.5, 1.7), 21), foyer=((31, 45.5, 2.4), (31, 30, 4.2), 24), house=((31.4, 25.4, 3.0), (30.7, 10, 3.6), 24), stage=((31.4, 13.4, 2.6), (31, -20, 3.4), 24), court=((34.6, -11.8, 1.9), (30.6, -20.6, 3.9), 24), drop=((31, -20.42, 5.2), (31.02, -20.4, -6), 18),
    lounge=((33.6, -19.0, -3.9), (28.6, -21.6, -4.75), 22), passage=((21.5, -16.9, -4.0), (9, -16.6, -4.0), 24), roof=((8.5, -20.5, 50.2), (-3.5, -6, 44.6), 22), over=((22, -62, 60), (-6, 0, 6), 26), corner=((-70, -60, 44), (-10, 0, 4), 30), north=((12, 58, 34), (6, 10, 4), 24))
SETS = dict(ground=(3072, 2048), campus=(2560, 1536), city=(3072, 1536), tower=(2048, 1536), works=(4096, 1536), studio=(3072, 2048), theatre=(3072, 1024), gym=(3072, 1536), den=(3072, 0))   # lamp map, day map
PROBES = dict(ground=(-14, -26, 6), campus=(-36, -26, 5), city=(16, -30, 9), tower=(2, -22, 30), works=(-29, 12.5, 8.4), studio=(3, 14.4, 4.2), theatre=(31, 20, 4.4), gym=(31, -9, 4.2), den=(31, -19, -3.6))
def build(only=None):
    stock(); I = {}
    campus.college(); campus.gatehouse(); campus.green(); campus.tunnel()
    works.shell(); works.sorting(); I['desks'] = works.exchange(); I['rolls'] = works.press(); I['belt'] = works.bridge()
    studio.shell(); studio.bench(); studio.around()
    hall.theatre(); hall.foyer(); hall.gym(); hall.shellout()
    den.lounge(); den.passage(); den.tower(); city.slab(); city.streets(); city.houses(); city.tram(); city.ball()
    # the hall's two halves carry a map each
    for o in list(st.sets.pop('hall')): st.sets.setdefault('gym' if o.name == 'gym' else 'theatre', []).append(o)
    np.array(stock_.CRUMBS, np.float32).tofile(f'{ROOT}/out/web/s/world_crumbs.bin')
    I['track'] = [[round(p[0], 2), round(p[1], 2)] for p in city.TRACK]; I['sun'] = [round(v, 4) for v in SUN]
    return I
def lights(day, sun, lamps):
    bg = [n for n in bpy.context.scene.world.node_tree.nodes if n.type == 'BACKGROUND'][0]; bg.inputs['Strength'].default_value = .9 * day
    for o in bpy.data.objects:
        if o.type == 'LIGHT': o.hide_render = not (sun if o in st.live else lamps)
    for m in bpy.data.materials:
        b = m.node_tree and m.node_tree.nodes.get('Principled BSDF')
        if b and m.name in ('lit', 'bulb', 'cool'): b.inputs['Emission Strength'].default_value = (st.man[m.name]['_p'] if lamps else 0) * (lamps if lamps else 0)
def main():
    mode = sys.argv[1]; k = float(sys.argv[2]) if len(sys.argv) > 2 else 1; pick = sys.argv[3].split(',') if len(sys.argv) > 3 else None
    reset(); world((.80, .88, 1.0), .9); I = build(); light('SUN', tuple(SUN * 100), 4.2, '#ffe9cc', .012, look=(0, 0, 0), bake='bounce')
    for m, p in (('lit', 5.5), ('bulb', 60), ('cool', 16)): st.man[m]['_p'] = p
    log('built', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'), 'faces', {s: sum(len(o.data.polygons) for o in v) for s, v in st.sets.items()})
    if mode == 'still':
        inside = ('tunnel', 'sort', 'exch', 'press', 'house', 'stage', 'foyer', 'court', 'drop', 'lounge', 'passage')
        for c in pick or CAMS:
            c, _, t = c.partition(':'); t = t or ('dusk' if c in inside or c in ('roof', 'over') else 'day')
            lights(*{'day': (1, True, .5), 'dusk': (.05, False, 1), 'noon': (1, True, 0)}[t]); still(f'{ROOT}/out/w_{c}.jpg', *CAMS[c], size=(int(960 * k), int(540 * k)), spp=int(20 * k) + 8, exposure={'day': -.4, 'dusk': .9, 'noon': -.4}[t])
        return
    dst = f'{ROOT}/out/web/s'; parts = {}; order = pick or list(SETS)
    # every set is unwrapped each time, so any one of them can be baked again alone
    for s in SETS: st.sets[s] = [unwrap(st.sets[s], .0018)]
    log('unwrapped'); cache = f'{ROOT}/out/world'; os.makedirs(cache, exist_ok=True)
    for s in order:
        o = st.sets[s][0]; nl, nd = SETS[s]; lights(0, False, 1); np.save(f'{cache}/{s}_l.npy', _bake_(o, int(nl * k), 40 if nl > 2600 else 48))
        if nd: lights(1, False, 0); a = _bake_(o, int(nd * k), 40); lights(0, True, 0); a = a + kit._bake(o, int(nd * k), 40, 4, only='INDIRECT', live=True); np.save(f'{cache}/{s}.npy', a)
        # what its shiny things reflect
        if s in ('ground', 'campus', 'city', 'tower'): lights(1, True, 0)
        else: lights(1, True, 1)
        probe(f'{dst}/world_{s}_env.hdr', PROBES[s], size=(512, 256), spp=128)
    log('sets done')
    if len(order) == len(SETS) or 'finish' in sys.argv: finish(I, dst, cache)
def _bake_(o, n, spp): return kit._bake(o, n, spp, 4)
def finish(I, dst, cache):
    lm, lm2 = {}, {}; objs = []
    for s in SETS:
        o = st.sets[s][0]; o.name = f'lm_{s}'; o.data.uv_layers.active = o.data.uv_layers['UV0']; objs.append(o); lm2[s] = save_lm(np.load(f'{cache}/{s}_l.npy'), f'{dst}/world_{s}_l.webp', 84)
        lm[s] = save_lm(np.load(f'{cache}/{s}.npy'), f'{dst}/world_{s}.webp', 84) if SETS[s][1] else 0
    export('world', dst, {}, None, dict(I, lm=lm, lm2=lm2, probes={k: list(v) for k, v in PROBES.items()}), more=objs)
if __name__ == '__main__': main()
