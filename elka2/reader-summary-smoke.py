"""Actual local app UI; speech, microphone, and network are mocked/blocked."""
from pathlib import Path
import mimetypes
import os
import sys
from playwright.sync_api import sync_playwright

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent).resolve()
URL = 'http://voice-caption.local/'
MOCK = """(()=>{window.__a={speaks:0,cancels:0,mics:0,last:'',voices:[]};const a=window.__a;let change=null;
 Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>a.voices,speak(u){a.speaks++;a.last=u.text;},cancel(){a.cancels++;},addEventListener(k,f){if(k==='voiceschanged')change=f;},removeEventListener(){}}});
 a.enable=()=>{a.voices=[{lang:'en-US',localService:true,name:'Mock local EN'},{lang:'ar-JO',localService:true,name:'Mock local AR'}];change?.();};
 Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:class{constructor(text){this.text=text}}});
 for(const key of ['SpeechRecognition','webkitSpeechRecognition'])Object.defineProperty(window,key,{configurable:true,value:class{constructor(){a.mics++;throw Error('mic prohibited')}}});})()"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/tmp/chromium'), args=['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width':1440,'height':900})
    page.set_default_timeout(15000)
    errors, external = [], []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.add_init_script(MOCK)
    def route(r):
        u = r.request.url
        if not u.startswith(URL) or '/api/' in u or r.request.method != 'GET':
            external.append(u)
            return r.abort()
        f = ROOT / (u[len(URL):].split('?')[0] or 'index.html')
        if not f.is_file():
            return r.fulfill(status=404, body='not found')
        typ = 'text/javascript' if f.suffix in ('.mjs','.js') else mimetypes.guess_type(f.name)[0] or 'application/octet-stream'
        r.fulfill(content_type=typ, body=f.read_bytes())
    page.route('**/*', route)
    try:
        page.goto(URL, wait_until='domcontentloaded')
        page.locator('[data-start=living]').first.click()
        assert page.locator('#reader-controls').count() == 1
        read = page.locator('#read-design')
        details = page.locator('#reader-summary')
        caption = page.locator('#reader-summary-text')
        assert read.is_disabled()
        assert 'Read the summary text below' in page.locator('#reader-status').inner_text()
        page.locator('#reader-summary-label').click()
        assert caption.is_visible()
        page.locator('#save').click()
        project = page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1')).project")
        canonical = """async ({pr,lang})=>{const {estimate}=await import('/model.mjs'),{designSpeechSummary}=await import('/voice.mjs');return designSpeechSummary(pr,{estimate:estimate(pr),lang})}"""
        assert caption.inner_text() == page.evaluate(canonical, {'pr':project,'lang':'en'})
        assert page.evaluate('__a.speaks') == 0
        page.evaluate('__a.enable()')
        assert read.is_enabled()
        read.click()
        assert page.evaluate('__a.last') == caption.inner_text()
        page.locator('#lang').click()
        assert details.evaluate('e=>e.open') and caption.get_attribute('dir') == 'rtl'
        expected_ar = page.evaluate(canonical, {'pr':project,'lang':'ar-JO'})
        assert caption.inner_text() == expected_ar and 'دينار أردني' in expected_ar
        assert page.evaluate('__a.cancels') == 1 and page.evaluate('__a.speaks') == 1
        read.click()
        assert page.evaluate('__a.last') == caption.inner_text()
        page.locator('#view-plan').click()
        choices = page.locator('#piece-select option').evaluate_all('(els)=>els.filter(e=>e.value).map(e=>e.value)')
        page.locator('#piece-select').select_option(choices[0])
        field = page.locator('#select-panel [data-field=w]')
        field.fill(str(int(field.input_value()) - 10))
        page.locator('#apply-piece').click()
        assert details.evaluate('e=>e.open') and caption.inner_text() != expected_ar
        assert page.evaluate('__a.cancels') == 2 and page.evaluate('__a.speaks') == 2 and page.evaluate('__a.mics') == 0
        assert not external and not errors, (external, errors)
        print('PASS local summary text without a local voice; exact EN/AR playback transcript; language/edit refresh and stop; no mic, external requests or automatic playback.')
    finally:
        browser.close()
