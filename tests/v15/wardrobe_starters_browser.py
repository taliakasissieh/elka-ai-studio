"""Bilingual manual starter UI, no model inference."""
import os
from playwright.sync_api import sync_playwright
from workers_ai_transaction_browser import setup

with sync_playwright() as p:
    b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--disable-webgl','--no-sandbox'])
    for lang in ['en','ar']:
        relay,ctx,page=setup(b)
        page.set_viewport_size({'width':393 if lang=='en' else 820,'height':852 if lang=='en' else 1180})
        page.evaluate("""lang=>{const E=ELKA,S=E.S;S.lang=lang;S.fur=E.newFurniture('wardrobe');S.furEdit=null;S.w12s=null;E.go('furniture')}""",lang)
        page.wait_for_selector('.w12-starters')
        assert page.locator('.w12-starters h2').inner_text()==('Wardrobe design starters' if lang=='en' else 'قوالب تصميم خزائن الملابس')
        assert page.locator('[data-act=w12starter]').count()==3
        before=page.evaluate('ELKA.furnitureHistorySnapshot()')
        page.locator('[data-act=w12starter][data-v=balanced]').click()
        page.wait_for_selector('[data-act=mconfirm]')
        assert 'JOD' in page.locator('.mdl-t').inner_text() or lang=='ar'
        assert page.evaluate('ELKA.furnitureHistorySnapshot()')==before
        page.locator('[data-act=mconfirm]').click()
        assert page.evaluate("ELKA.S.fur.w12.sections.some(s=>s.kind==='long')&&ELKA.S.fur.w12.sections.some(s=>s.kind==='short')")
        after=page.evaluate('ELKA.furnitureHistorySnapshot()')
        assert after!=before and not relay.requests
        page.locator('[data-act=w12undo]').click();assert page.evaluate('ELKA.furnitureHistorySnapshot()')==before
        page.locator('[data-act=w12redo]').click();assert page.evaluate('ELKA.furnitureHistorySnapshot()')==after
        print('PASS',lang,'review, explicit apply, editable layout, undo/redo, no provider call')
        ctx.close()
    b.close()
