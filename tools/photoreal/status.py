"""Which buildings follow real pictures and which are estimates: python3 tools/photoreal/status.py   writes docs/BUILDING_STATUS.md

Every record carries a mark, `basis`: photos, records (estimate from public records, no picture seen) or invented (story). A home fixed from a picture gets "basis": "photos" in areas/look.json."""
import collections, json, pathlib, re
import homes
HERE = pathlib.Path(__file__).resolve().parent
guess = lambda t: ' '.join(q.strip() for q in re.split(r'(?<=[.;])\s+', t) if re.search(r'estimate|approximat|not seen|repeat|copies|guess|plain stand-in|simplified', q, re.I))


def main():
    P = dict(json.loads((HERE/'places.json').read_text())['buildings']); own = {f.stem: json.loads(f.read_text()) for f in (HERE/'sites').glob('*.json')}; P.update({k: d['place'] for k, d in own.items()}); names = dict(re.findall(r"^ {4}'(\w+)': dict\(.*?name=['\"](.+?)['\"],", (HERE/'gamepack.py').read_text(), re.M))
    for k in own: m = re.search(r"SITE = dict\(.*?name=['\"](.+?)['\"], ", (HERE/f'sites/{k}.py').read_text()); names[k] = m.group(1) if m else P[k]['address']
    look = json.loads((HERE/'areas/look.json').read_text()); row = json.loads((HERE/'records/crescentroad.json').read_text())['houses']; seen = lambda i: look.get(i, {}).get('basis') == 'photos'
    A = [('Crescent Road, Fairport', list(row))]
    for a in homes.areas():
        S = collections.defaultdict(list); [S[h['street']].append(i) for i, h in a['homes'].items() if h['style'] != 'Garage']; A += [(f"{s}, {a['town']}", S[s]) for s in sorted(S)]
    n = sum(len(v) for _, v in A); real = sum(seen(i) for _, v in A for i in v); B = {b: sorted((names.get(k, k), k) for k, p in P.items() if p['basis'] == b) for b in ('photos', 'invented')}
    out = ['# Real pictures or estimate?', '', 'Made by `python3 tools/photoreal/status.py`; do not edit by hand. The same mark shows in the game on the building card (the ⓘ button beside a building).', '',
           '| Mark | Meaning | Count |', '|---|---|---|', f"| Built from real pictures | At least the main front follows photographs or video of that building | {len(B['photos'])} buildings, {real} homes |", f'| Estimate | Real outline, style, year and size from public records; no picture was used for its looks | {n-real} homes |', f"| Invented | Made for the story | {len(B['invented'])} |", '| Plain map shape | Not built yet | everything else |', '',
           '## Estimates to fix when pictures arrive', '', 'One picture of the front is enough to fix a home. Put what it shows in `tools/photoreal/areas/look.json` under the map id, with `"basis": "photos"`.', '', '| Street | Homes | Fixed from pictures |', '|---|---|---|', *[f'| {s} | {len(v)} | {sum(map(seen, v))} |' for s, v in sorted(A)], '',
           '## Built from real pictures, with the parts that are still estimates', '', '| Building | Still estimated |', '|---|---|', *[f"| {a} (`{k}`) | {guess(P[k].get('evidence', '')) or 'nothing noted'} |" for a, k in B['photos']], '', '## Invented', '', *[f'- {a} (`{k}`)' for a, k in B['invented']], '']
    (HERE.parents[1]/'docs/BUILDING_STATUS.md').write_text('\n'.join(out)); print(len(B['photos']), 'from pictures', n, 'homes', real, 'of them from pictures')


if __name__ == '__main__': main()
