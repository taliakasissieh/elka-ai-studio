"""Actual local app UI; speech, microphone, and network are mocked/blocked."""
from pathlib import Path
import mimetypes
import os
import sys
from playwright.sync_api import sync_playwright

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent).resolve()
URL = 'http://voice-caption.local/'
MOCK = """(()=>{window.__a={speaks:0,cancels:0,mics:0,pauses:0,resumes:0,paused:false,speaking:false,last:'',voices:[],previous:null,current:null};const a=window.__a;let change=null;
 Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>a.voices,get paused(){return a.paused},get speaking(){return a.speaking},get pending(){return false},speak(u){if(a.paused)throw Error('paused queue');a.speaks++;a.last=u.text;a.speaking=true;a.previous=a.current;a.current={end:u.onend,error:u.onerror};},cancel(){a.cancels++;a.speaking=false;},pause(){a.pauses++;a.paused=true;},resume(){a.resumes++;a.paused=false;},addEventListener(k,f){if(k==='voiceschanged')change=f;},removeEventListener(){}}});
 a.enable=()=>{a.voices=[{lang:'en-US',localService:true,name:'Mock local EN'},{lang:'ar-JO',localService:true,name:'Mock local AR'}];change?.();};
 Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:class{constructor(text){this.text=text}}});
 for(const key of ['SpeechRecognition','webkitSpeechRecognition'])Object.defineProperty(window,key,{configurable:true,value:class{constructor(){a.mics++;throw Error('mic prohibited')}}});})()"""

with sync_playwright() as pw:
    browser = pw.webkit.launch() if os.getenv('ELKA_BROWSER') == 'webkit' else pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/tmp/chromium'), args=['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width':1440,'height':900})
    page.set_default_timeout(15000)
    errors, external = [], []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.add_init_script(MOCK)
    # This fixture tests local speech lifecycle, not graphics; force Canvas2D.
    page.add_init_script("""(()=>{const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return old.call(this,t,...a)}})()""")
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
        pause=page.locator('#pause-reading'); stop=page.locator('#stop-reading'); assert pause.is_disabled()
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
        assert pause.is_enabled() and stop.is_enabled()
        pause.click()
        assert pause.inner_text() == 'Resume' and read.is_disabled() and stop.is_enabled()
        pause.click()
        assert pause.inner_text() == 'Pause' and page.evaluate('__a.speaks') == 1
        pause.click()
        page.locator('#lang').click()
        assert details.evaluate('e=>e.open') and caption.get_attribute('dir') == 'rtl'
        expected_ar = page.evaluate(canonical, {'pr':project,'lang':'ar-JO'})
        assert caption.inner_text() == expected_ar and 'دينار أردني' in expected_ar
        assert page.evaluate('__a.cancels') == 1 and page.evaluate('__a.speaks') == 1
        read.click()
        assert page.evaluate('__a.last') == caption.inner_text()
        page.evaluate('__a.previous.end(); __a.previous.error({error:"interrupted"})')
        assert pause.is_enabled() and stop.is_enabled()
        pause.click()
        assert pause.inner_text() == 'متابعة'
        page.locator('#view-plan').click()
        choices = page.locator('#piece-select option').evaluate_all('(els)=>els.filter(e=>e.value).map(e=>e.value)')
        page.locator('#piece-select').select_option(choices[0])
        field = page.locator('#select-panel [data-field=w]')
        field.fill(str(int(field.input_value()) - 10))
        page.locator('#apply-piece').click()
        assert details.evaluate('e=>e.open') and caption.inner_text() != expected_ar
        assert page.evaluate('__a.cancels') == 2 and page.evaluate('__a.speaks') == 2 and page.evaluate('__a.mics') == 0
        assert not external and not errors, (external, errors)
        # Desktop to iPad-sized compact view hides the Details controls.
        read.click();pause.click()
        page.set_viewport_size({'width':820,'height':1180})
        page.wait_for_function('__a.cancels === 3')
        page.locator('#workspace-tab-details').click()
        assert read.is_enabled() and pause.is_disabled()
        read.click();pause.click()
        page.locator('#workspace-tab-design').click()
        page.wait_for_function('__a.cancels === 4')
        page.locator('#workspace-tab-details').click()
        assert read.is_enabled() and pause.is_disabled()
        assert page.evaluate('__a.speaks') == 4
        assert page.evaluate('__a.mics') == 0
        assert not external and not errors, (external, errors)
        print('PASS native mock pause/resume same utterance; delayed events ignored, language/edit and compact pane/resize stop while paused; exact EN/AR caption; zero mic/external/restart.')
    finally:
        browser.close()
