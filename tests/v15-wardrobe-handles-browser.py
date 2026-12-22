"""Offline handle inspector/transaction/quote/reopen regression, no provider inference."""

import os
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent.parent
http = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
Thread(target=http.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{http.server_port}/'
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/chromium'), args=['--disable-webgl'])
        page = browser.new_page(viewport={'width': 1180, 'height': 820})
        page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
        errors=[]
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(url)
        page.wait_for_function('window.ELKA && ELKA.W12UI')
        page.evaluate("""()=>{const E=ELKA,S=E.S;S.project.type='wardrobe';S.project.furniture=[];S.fur=E.newFurniture('wardrobe');S.w12s=null;E.go('furniture')}""")
        page.wait_for_selector('#w12insp')
        page.evaluate("""()=>ELKA.W12UI.select(ELKA.W12.doorsOf(ELKA.S.fur.w12)[0].id)""")
        current = """()=>{const f=ELKA.S.fur,m=f.w12,h=ELKA.furnitureLines(f).find(x=>x.label.en.startsWith('Handles:'));return {legacy:f.handle,model:m.handle,handlePrice:h.amount,panels:ELKA.W12.panels(m),qty:h.qty}}"""
        before=page.evaluate(current)
        assert before['legacy']==before['model']=='h-profile',before
        page.locator('#w12insp [data-act=fhd][data-v=h-knob]').click()
        after=page.evaluate(current)
        assert after['legacy']==after['model']=='h-knob',after
        assert after['panels']==before['panels']
        assert after['handlePrice']==after['qty']*7
        assert page.locator('#w12insp [data-act=fhd][data-v=h-knob]').get_attribute('aria-pressed')=='true'
        page.locator('[data-act=w12undo]').click()
        assert page.evaluate(current)==before
        page.locator('[data-act=w12redo]').click()
        assert page.evaluate(current)==after
        page.locator('[data-act=fadd]').first.click()
        exported=page.evaluate("""()=>{const E=ELKA,f=E.Design.build(E.S.project),c=f.native.project.furniture[0];return {handle:c.handle,model:c.w12.handle,pricing:f.pricing.totalJOD,ok:E.Design.validate(f).ok,project:f.native.project}}""")
        assert exported['model']==exported['handle']=='h-knob'
        assert exported['ok'] and exported['pricing']>0
        page.evaluate("""p=>{ELKA.S.project=p; ELKA.S.fur=null; ELKA.S.w12s=null; ELKA.go('furniture')}""",exported['project'])
        page.evaluate("""()=>ELKA.ACT.fedit({dataset:{id:ELKA.S.project.furniture[0].id}})""")
        page.wait_for_selector('#w12insp')
        page.evaluate("""()=>ELKA.W12UI.select(ELKA.W12.doorsOf(ELKA.S.fur.w12)[0].id)""")
        assert page.evaluate(current)==after
        page.locator('#w12insp [data-act=fhd][data-v=h-push]').click()
        push=page.evaluate(current)
        assert push['legacy']==push['model']=='h-push'
        assert push['handlePrice']==push['qty']*14
        assert page.evaluate("""()=>ELKA.S.project.furniture[0].w12.handle""")=='h-push'
        assert not errors,errors
        browser.close()
    print('PASS UI handle choice, quote, undo/redo, native design export/reopen, linked item consistency')
finally:
    http.shutdown()
