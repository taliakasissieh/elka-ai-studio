"""Run with the showroom server at 8765. Test the gallery, Arabic and model dispatch."""
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':393,'height':852},has_touch=True)
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.goto('http://127.0.0.1:8765/#welcome')
    page.locator('.rooms12 a').first.tap()
    page.wait_for_selector('.pc4')
    assert page.evaluate("ELKA.S.route==='collection' && ELKA.S.cat.cat==='storage'")
    page.click('[data-act=ccat][data-v=all]')
    assert page.evaluate("""async()=>{const imgs=[...document.querySelectorAll('.room-cover')];await Promise.all(imgs.map(i=>{i.loading='eager';return i.decode()}));return new Set(imgs.map(i=>i.src)).size===27}""")
    page.locator('.pc4-img').first.click()
    page.wait_for_selector('#modal [role=dialog]')
    page.keyboard.press('Escape')
    page.evaluate("ELKA.setLang('ar');ELKA.go('welcome')")
    page.wait_for_selector('#h-in')
    assert page.evaluate("document.documentElement.dir==='rtl' && document.documentElement.scrollWidth<=innerWidth")
    assert page.locator('#hAsk button').bounding_box()['y']<760
    print('PASS room navigation, 27 unique concepts, detail, Arabic, phone form')
    # Synthetic availability check and relay, no claim of model inference.
    page.route('**/api/health',lambda r:r.fulfill(json={'ollama':{'ok':True,'model':'test-only'}}))
    page.route('**/api/agent/chat',lambda r:r.fulfill(json={'message':{'content':'test reply'}}))
    page.reload()
    page.fill('#h-in','A 3 metre wardrobe for dresses')
    with page.expect_request('**/api/agent/chat') as sent:
        page.click('#hAsk button')
    assert sent.value.post_data_json['messages'][-1]['content']=='A 3 metre wardrobe for dresses'
    page.wait_for_function("ELKA.S.chat.some(m=>m.text==='test reply')")
    assert not errors,errors
    print('PASS first-prompt dispatch to simulated available provider')
