"""pivots.py <name> <stage dir>: note where every moving part really hinges. Compression re-centres
parts and hides the difference in their node, so the loader needs the originals to put them back."""
import json, struct, sys, os
R = os.path.dirname(os.path.abspath(__file__)); n, D = sys.argv[1:]
d = open(f'{R}/out/{n}_raw.glb', 'rb').read(); l = struct.unpack('<I', d[12:16])[0]
nodes = json.loads(d[20:20 + l])['nodes']; p = f'{D}/{n}.json'; m = json.load(open(p))
m['pivots'] = {x['name']: [round(v, 4) for v in x.get('translation', [0, 0, 0])] for x in nodes if not x['name'].startswith('lm_')}
odd = [x['name'] for x in nodes if not x['name'].startswith('lm_') and ('rotation' in x or 'scale' in x or 'children' in x)]
json.dump(m, open(p, 'w'), separators=(',', ':')); print(n, len(m['pivots']), 'parts', 'ODD ' + str(odd) if odd else '')
