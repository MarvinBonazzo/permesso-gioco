"""Scarica texture CC0 da Poly Haven: python scripts/polyhaven.py <risoluzione> id:mappe ... (mappe = d,n,r,h,a)"""
import json, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
UA = {'User-Agent': 'PermessoGameAssets/1.0 (non-commercial build script)'}
KEYS = {'d': ['Diffuse', 'diffuse', 'col_1', 'coll1', 'Color'], 'n': ['nor_gl'], 'r': ['Rough', 'rough'], 'h': ['Displacement', 'displacement'], 'a': ['AO', 'ao']}
OUT = '.cache/ph'; os.makedirs(OUT, exist_ok=True)
def get(u):
    for k in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60) as r: return r.read()
        except Exception as e: time.sleep(2 * (k + 1)); err = e
    raise err
def one(arg):
    res = sys.argv[1]; tid, maps = (arg.split(':') + ['d,n'])[:2]
    f = json.loads(get(f'https://api.polyhaven.com/files/{tid}')); out = []
    for m in maps.split(','):
        k = next((k for k in KEYS[m] if k in f), None)
        if not k: out.append(f'{m} manca'); continue
        fm = f[k].get(res) or f[k][sorted(f[k])[0]]; e = fm.get('jpg') or fm.get('png')
        p = f'{OUT}/{tid}_{m}.{e["url"].rsplit(".",1)[1]}'
        if not os.path.exists(p): open(p, 'wb').write(get(e['url']))
        out.append(f'{m} {os.path.getsize(p)//1024}K')
    return f'{tid}: ' + ', '.join(out)
if __name__ == '__main__':
    with ThreadPoolExecutor(4) as ex:
        for r in ex.map(one, sys.argv[2:]): print(r, flush=True)
