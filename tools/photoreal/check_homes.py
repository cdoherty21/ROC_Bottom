"""Every generated home stands on its own ground, is solid where the map says it is, and leaves its road clear: python3 tools/photoreal/check_homes.py   (needs the lit buildings and the map)"""
import json, math, sys
from pathlib import Path
import homes, terrain
OUT = Path(__file__).resolve().parents[2]/'photoreal'


def inside(p, R):
    r = False
    for (a, b), (c, d) in zip(R, R[1:]):
        if (b > p[1]) != (d > p[1]) and p[0] < (c-a)*(p[1]-b)/(d-b)+a: r = not r
    return r


if __name__ == '__main__':
    S = []; bad = []; n = 0
    for c in json.loads((OUT/'index.json').read_text())['cells']:
        for m in json.loads((OUT/f'cells/{c}.json').read_text()): S += [(m['base']+s.get('low', s.get('foot', 0)), m['base']+s['top'], s['ring'], min(p[0] for p in s['ring']), max(p[0] for p in s['ring']), min(p[1] for p in s['ring']), max(p[1] for p in s['ring'])) for s in m['solids']]
    at = lambda p: [s for s in S if s[3] <= p[0] <= s[4] and s[5] <= p[1] <= s[6] and inside(p, s[2])]
    for a in homes.areas():
        for k, h in a['homes'].items():
            n += 1; P = h['points']; c = homes.middle(P); c = c if inside(c, [*P, P[0]]) else tuple((P[0][i]*.6+P[1][i]*.2+P[-1][i]*.2) for i in (0, 1)); g = terrain.height(*c)
            if not any(lo < g+.9 and hi > g+1.9 for lo, hi, *_ in at(c)): bad.append((k, 'not solid at walking height'))
            if h['style'] != 'Garage' and any(lo < terrain.height(*h['road'])+1.8 for lo, *_ in at(h['road'])): bad.append((k, 'blocks its road'))
    print(n, 'homes and garages checked,', len(bad), 'wrong', bad[:20]); sys.exit(bool(bad))
