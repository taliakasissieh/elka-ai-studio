"""Standalone isolated review usage UI fixture for ELKA (no provider calls)."""
import json, mimetypes, os, time
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[2]
HOST = 'https://elka-gemini-v15.talia-kasissieh.workers.dev'
CHROME = os.getenv('CHROMIUM_PATH', '/tmp/chromium')
def scenario(browser, lang):
    calls=[]; usage={'scope':'elka','resetAt':1893456000000,'remaining':2,'limit':3,'providers':[{'provider':'gemini','remaining':1,'limit':2,'resetAt':1893456000000}],'providerUsage':'unknown'}
    state={'status':200}
    ctx=browser.new_context(viewport={'width':393,'height':852},timezone_id='Asia/Amman',locale='ar-JO' if lang=='ar' else 'en-GB')
    ctx.add_init_script(f"localStorage.setItem('elka.lang','{lang}')")
    def route(r):
        u=urlparse(r.request.url)
        if u.scheme+'://'+u.netloc!=HOST: return r.abort()
        path=u.path
        if path=='/api/session': return r.fulfill(json={'token':'fixture-session','expiresAt':int(time.time()*1000)+1800000})
        if path=='/api/usage':
            assert r.request.headers.get('x-elka-session')=='fixture-session'
            calls.append(dict(usage))
            return r.fulfill(status=state['status'],json=usage if state['status']==200 else {'code':'review_required'})
        if path=='/api/health': return r.fulfill(json={'ok':True,'provider':'gemini','model':'mock','platform':True,'providers':['gemini'],'ollama':{'ok':True,'model':'ELKA AI'}})
        if path=='/api/agent/chat': raise AssertionError('unexpected inference')
        if path=='/js/ai-config.js': return r.fulfill(content_type='application/javascript',body='window.ELKA.AI_CONFIG='+json.dumps({'relay':HOST,'provider':'gemini','publicSessions':True,'isolated':True,'sameOriginReview':True}))
        f=ROOT/(path.lstrip('/') or 'index.html')
        if f.is_file(): return r.fulfill(path=str(f), content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
        return r.fulfill(status=404,body='')
    ctx.route('**/*',route)
    pg=ctx.new_page(); pg.goto(HOST+'/#welcome')
    pg.wait_for_function("ELKA.AIP.usageState==='ready'")
    assert len(calls)==1
    pg.locator('.ai13home-status').click()
    panel=pg.locator('[data-ai15usage]')
    assert panel.is_visible()
    assert pg.evaluate("ELKA.t('ai15.usage.remaining',{remaining:2,limit:3})") in panel.inner_text()
    assert pg.evaluate("ELKA.t('ai15.usage.providerUnknown')") in panel.inner_text()
    assert 'Gemini' in panel.inner_text()
    usage['remaining']=1
    pg.evaluate("ELKA.AIP.ok()")
    pg.wait_for_function("ELKA.AIP.usage?.remaining===1")
    state['status']=401
    pg.evaluate("ELKA.AIP.fail('local_visitor_quota')")
    pg.wait_for_function("ELKA.AIP.usageState==='unknown'")
    assert pg.evaluate("ELKA.AIP.usage===null")
    assert pg.evaluate("ELKA.t('ai15.usage.unknown')") in panel.inner_text()
    pg.evaluate("ELKA.closeModal();ELKA.ACT.ai13chip()")
    assert pg.evaluate("ELKA.t('ai15.error.local_visitor_quota')") in pg.locator('#modal').inner_text()
    assert pg.locator('#modal [data-v=guided]').get_attribute('aria-checked')=='false'
    assert len(calls)>=3
    ctx.close();print(f'PASS {lang} review usage, reset, authenticated refresh, unknown and visitor quota')
with sync_playwright() as P:
    b=P.chromium.launch(executable_path=CHROME,args=['--disable-webgl'])
    for lang in ['en','ar']: scenario(b,lang)
    b.close()
