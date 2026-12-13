"""Every route at phone, iPad and desktop sizes: no missing same-origin files and no broken images.
Run with the site served on port 8765: python3 tests/v13/assets_check.py"""
import os, sys
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:8765/index.html'
ROUTES = ['welcome', 'studio', 'collection', 'materials', 'inspiration', 'designs', 'furniture', 'kitchen', 'options', 'quote', 'designer', 'samples', 'moodboard', 'portfolio', 'craft', 'room', 'consult', 'assist', 'aisetup', 'staff']
bad = []
with sync_playwright() as P:
    b = P.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/google-chrome'), args=['--disable-webgl'])
    for vp in ({'width': 393, 'height': 852}, {'width': 820, 'height': 1180}, {'width': 1366, 'height': 900}):
        pg = b.new_page(viewport=vp); fails = []
        pg.on('response', lambda r: r.url.startswith('http://127.0.0.1:8765/') and r.status >= 400 and fails.append(r.url))
        pg.on('pageerror', lambda e: fails.append('pageerror ' + str(e)))
        for r in ROUTES:
            pg.goto(BASE + '#' + r); pg.wait_for_timeout(500)
            pg.evaluate("() => document.querySelectorAll('img').forEach(i => i.loading = 'eager')")
            pg.evaluate("async () => { window.scrollTo(0, document.body.scrollHeight); await new Promise(r => setTimeout(r, 300)); }")
            broken = pg.evaluate("async () => { const imgs=[...document.querySelectorAll('img')].filter(i=>i.src&&!i.src.startsWith('data:')); await Promise.all(imgs.map(i=>i.decode().catch(()=>{}))); return imgs.filter(i=>i.complete&&i.naturalWidth===0).map(i=>i.getAttribute('src')) }")
            for s in broken: bad.append('%s %dpx: broken image %s' % (r, vp['width'], s))
        for f in sorted(set(fails)): bad.append('%dpx: %s' % (vp['width'], f))
        pg.close()
    b.close()
print('\n'.join(bad) if bad else 'PASS no missing files or broken images on %d routes at 3 sizes' % len(ROUTES))
sys.exit(1 if bad else 0)
