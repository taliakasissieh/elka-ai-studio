"""Bilingual progress and interrupted-turn reasons with simulated AI only."""
import json, os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'v13'))
import mock_relay
from mock_relay import Relay, RELAY
ORIGIN = os.getenv('ELKA_TEST_ORIGIN', 'http://127.0.0.1:8765')
mock_relay.ORIGIN = ORIGIN

def scenario(browser, lang, code, status):
    relay = Relay()
    relay.public = True
    relay.health.update(platform=True, providers=['gemini', 'groq', 'workers-ai'])
    context = browser.new_context(viewport={'width':393, 'height':852}, has_touch=True)
    context.route('**/*', lambda r:r.continue_() if r.request.url.startswith(ORIGIN + '/') else r.abort())
    context.route('**/js/ai-config.js', lambda r:r.fulfill(content_type='application/javascript', body='window.ELKA.AI_CONFIG='+json.dumps({'relay':RELAY,'provider':'gemini','publicSessions':True})))
    context.add_init_script(f"localStorage.setItem('elka.lang','{lang}')")
    def route(r):
        if r.request.url.endswith('/api/agent/chat') and len(relay.requests) == 1:
            relay.hold=True
        relay.handle(r,r.request)
    context.route(RELAY+'/**', route)
    page=context.new_page(); page.goto(ORIGIN+'/#studio')
    page.wait_for_function("ELKA.AIP.state==='connected'")
    before=page.evaluate("JSON.stringify(ELKA.Agent.snap(ELKA.S.project))")
    relay.script({'provider':'gemini','calls':[('update_requirements', {'cabinetMaterial':'m-walnut'})]})
    page.evaluate("() => {window.turn=ELKA.Agent.send('Use walnut')}")
    page.wait_for_selector('[data-act=ai13yes]'); assert not relay.requests
    page.click('[data-act=ai13yes]')
    page.wait_for_function("document.querySelector('.ai15-progress')?.textContent.includes(ELKA.t('ai15.progress.checking'))")
    assert page.locator('.ai15-progress[role=status]').count()==1
    assert page.evaluate("JSON.stringify(ELKA.Agent.snap(ELKA.S.project))")==before
    assert len(relay.held)==1
    held,cors,_=relay.held.pop();relay.hold=False
    held.fulfill(status=status,headers=cors,json={'code':code})
    result=page.evaluate('window.turn')
    assert result['src']=='system' and result['errorCode']==code
    assert page.locator('.ai15-progress').count()==0
    card=page.locator('.ai15-error').last
    assert page.evaluate(f"ELKA.t('ai15.error.{code}')") in card.inner_text()
    assert page.evaluate("JSON.stringify(ELKA.Agent.snap(ELKA.S.project))")==before
    assert len(relay.requests)==2
    second=page.evaluate("ELKA.Agent.send('Try again')")
    assert second['src']=='system' and second['errorCode']==code and len(relay.requests)==2
    page.locator('.ai15-error').last.locator('button').click()
    assert page.locator('#modal [data-v=guided]').is_visible()
    assert not relay.errors
    context.close()
    print(f'PASS {lang}: tool-check progress, {code} explanation, explicit guidance, unchanged design')

with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--disable-webgl'])
    scenario(b,'en','timeout',504)
    scenario(b,'ar','quota',429)
    b.close()
