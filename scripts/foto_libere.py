"""Scarica gli originali scelti da una lista già ottenuta con commons.py e registra autore e licenza.
   python scripts/foto_libere.py <lista> <indici separati da virgola> [larghezza]
   La larghezza deve essere una di quelle standard di Commons (1280, 1920, 3840): sono già pronte e non pesano sul sito."""
import json, os, re, sys, time, urllib.request
UA = {'User-Agent': 'PermessoGameAssets/1.0 (non-commercial build script)'}
slug, idx = sys.argv[1], [int(i) for i in sys.argv[2].split(',')]
larg = int(sys.argv[3]) if len(sys.argv) > 3 else 0
fs = [r for r in json.load(open(f'.cache/commons/{slug}.json', encoding='utf8'))['files'] if r.get('t')]
db = '.cache/foto/fonti.json'
for i in idx:
    r = fs[i]
    name = re.sub(r'\W+', '_', r['title'][5:].rsplit('.', 1)[0])[:70].strip('_')
    p = f'.cache/foto/{name}.jpg'
    url = r['url']
    if larg and r['w'] > larg: url = re.sub(r'/\d+px-', f'/{larg}px-', r['thumb'])
    if not os.path.exists(p):
        for k in range(6):
            try:
                b = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90).read(); open(p, 'wb').write(b); break
            except Exception as e:
                print('  riprovo', str(e)[:60], flush=True); time.sleep(45 * (k + 1))
        time.sleep(5)
    all_ = json.load(open(db, encoding='utf8')) if os.path.exists(db) else {}
    all_[name] = {k: r[k] for k in ('title', 'w', 'h', 'lic', 'licurl', 'by', 'page')}
    json.dump(all_, open(db, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print(i, name, os.path.getsize(p) // 1024 if os.path.exists(p) else 0, 'KB', flush=True)
