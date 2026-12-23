"""Cerca su Wikimedia Commons foto con licenza libera e ne scarica anteprime e dati (autore, licenza).
   python scripts/commons.py lista <file con una categoria per riga>
   python scripts/commons.py scarica <larghezza> "File:Nome.jpg" ...
"""
import json, os, re, sys, time, urllib.parse, urllib.request, html
OUT = '.cache/commons'
UA = {'User-Agent': 'PermessoGameAssets/1.0 (non-commercial build script)'}
API = 'https://commons.wikimedia.org/w/api.php?'
OK = re.compile(r'^(cc0|public domain|pd|cc[ -]by([ -]sa)?[ -][0-9.]+)', re.I)

def get(url, raw=False, tries=6):
    wait = 8
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                b = r.read()
            if raw: return b
            d = json.loads(b)
            if 'error' in d: raise RuntimeError(d['error'].get('code'))
            return d
        except Exception as e:
            ra = getattr(e, 'headers', None) and e.headers.get('Retry-After')
            w = max(wait, int(ra)) if ra and str(ra).isdigit() else wait
            print('  riprovo', str(e)[:60], 'attesa', w, flush=True); time.sleep(min(w, 120)); wait *= 2
    return None

def strip(s): return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', s or ''))).strip()

def info(pages):
    out = []
    for p in pages:
        ii = (p.get('imageinfo') or [None])[0]
        if not ii: continue
        m = ii.get('extmetadata', {})
        lic = strip(m.get('LicenseShortName', {}).get('value'))
        out.append(dict(title=p['title'], w=ii['width'], h=ii['height'], lic=lic, licurl=strip(m.get('LicenseUrl', {}).get('value')), by=strip(m.get('Artist', {}).get('value'))[:120], url=ii['url'], thumb=ii.get('thumburl'), page=ii['descriptionurl'], date=strip(m.get('DateTimeOriginal', {}).get('value'))[:20]))
    return out

if sys.argv[1] == 'lista':
    for cat in [l.strip() for l in open(sys.argv[2], encoding='utf8') if l.strip()]:
        slug = re.sub(r'\W+', '_', cat)[:60]
        dst = f'{OUT}/{slug}.json'
        if os.path.exists(dst): continue
        q = dict(action='query', format='json', generator='categorymembers', gcmtitle='Category:' + cat, gcmtype='file', gcmlimit='50', prop='imageinfo', iiprop='url|size|extmetadata', iiurlwidth='360', maxlag='5')
        res, cont = [], {}
        for _ in range(4):
            d = get(API + urllib.parse.urlencode({**q, **cont}))
            if not d: break
            res += info((d.get('query') or {}).get('pages', {}).values())
            cont = d.get('continue') or {}
            time.sleep(5)
            if not cont: break
        sub = get(API + urllib.parse.urlencode(dict(action='query', format='json', list='categorymembers', cmtitle='Category:' + cat, cmtype='subcat', cmlimit='100', maxlag='5'))) or {}
        subs = [s['title'][9:] for s in (sub.get('query') or {}).get('categorymembers', [])]
        json.dump(dict(cat=cat, files=res, subs=subs), open(dst, 'w', encoding='utf8'), ensure_ascii=False, indent=0)
        good = [r for r in res if OK.match(r['lic']) and max(r['w'], r['h']) >= 2000]
        print(f'{cat}: {len(res)} file, {len(good)} buoni; sotto: {", ".join(subs)[:300]}', flush=True)
        time.sleep(5)
elif sys.argv[1] == 'scarica':
    width = int(sys.argv[2])
    for t in sys.argv[3:]:
        q = dict(action='query', format='json', titles=t, prop='imageinfo', iiprop='url|size|extmetadata', maxlag='5')
        if width: q['iiurlwidth'] = str(width)
        d = get(API + urllib.parse.urlencode(q))
        r = info(d['query']['pages'].values())[0]
        name = re.sub(r'\W+', '_', t[5:].rsplit('.', 1)[0])[:70] + '.jpg'
        b = get(r['thumb'] if width and r['w'] > width else r['url'], raw=True)
        open(f'{OUT}/{name}', 'wb').write(b)
        db = f'{OUT}/_scaricati.json'
        all_ = json.load(open(db, encoding='utf8')) if os.path.exists(db) else {}
        all_[name] = r; json.dump(all_, open(db, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
        print(name, r['w'], r['h'], r['lic'], r['by'], len(b) // 1024, 'KB', flush=True)
        time.sleep(1.5)
