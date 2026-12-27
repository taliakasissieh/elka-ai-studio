"""Actual local app UI; speech, microphone, and network are mocked/blocked."""
from pathlib import Path
import mimetypes
import os
import sys
from playwright.sync_api import sync_playwright

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent).resolve()
URL = 'http://voice-caption.local/'
MOCK = """(()=>{window.__a={speaks:0,cancels:0,mics:0,last:'',voices:[]};const a=window.__a;const changes=new Set();
 Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>a.voices,speak(u){a.speaks++;a.last=u.text;},cancel(){a.cancels++;},addEventListener(k,f){if(k==='voiceschanged')changes.add(f);},removeEventListener(k,f){changes.delete(f)}}});
 a.enable=()=>{a.voices=[{lang:'en-US',localService:true,name:'Mock local EN'},{lang:'ar-JO',localService:true,name:'Mock local AR'}];for(const f of changes)f();};
 Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:class{constructor(text){this.text=text}}});
 for(const key of ['SpeechRecognition','webkitSpeechRecognition'])Object.defineProperty(window,key,{configurable:true,value:class{constructor(){a.mics++;throw Error('mic prohibited')}}});})()"""


with sync_playwright() as pw:
    engine=os.getenv('ELKA_BROWSER','chromium')
    browser=pw.webkit.launch() if engine=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1440,'height':900})
    page.set_default_timeout(20000)
    errors,external=[],[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.add_init_script(MOCK)
    page.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return ['webgl','webgl2','experimental-webgl'].includes(t)?null:f.call(this,t,...a)}})()""")
    def route(r):
        u=r.request.url
        if not u.startswith(URL) or '/api/' in u or r.request.method!='GET':
            external.append(u);return r.abort()
        f=ROOT/(u[len(URL):].split('?')[0] or 'index.html')
        if not f.is_file():return r.fulfill(status=404,body='not found')
        return r.fulfill(content_type='text/javascript' if f.suffix in ('.mjs','.js') else mimetypes.guess_type(f.name)[0] or 'application/octet-stream',body=f.read_bytes())
    page.route('**/*',route)
    try:
        page.goto(URL,wait_until='domcontentloaded')
        page.locator('[data-start=kitchen]').first.click()
        page.locator('#reader-summary-label').click()
        cap=page.locator('#reader-summary-text')
        assert cap.is_visible()
        page.locator('#save').click()
        project=page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1')).project")
        canonical="""async ({pr,lang,budget})=>{const {estimate}=await import('/model.mjs'),{designSpeechSummary}=await import('/voice.mjs');return designSpeechSummary(pr,{estimate:estimate(pr),lang,budgetJOD:budget})}"""
        def check(lang,budget):
            exp=page.evaluate(canonical,{'pr':project,'lang':lang,'budget':budget})
            assert cap.inner_text()==exp
            return exp
        check('en',None)
        page.evaluate('__a.enable()')
        page.locator('#read-design').click()
        assert page.evaluate('__a.speaks')==1
        page.locator('#studio-budget').fill('7000.25');page.locator('#studio-budget-apply').click()
        exp=check('en',7000.25)
        assert 'fils' in exp and 'budget' in exp.lower() and page.evaluate('__a.cancels')>=1 and page.evaluate('__a.speaks')==1
        page.locator('#read-design').click();assert page.evaluate('__a.last')==exp
        page.locator('#lang').click();ar=check('ar-JO',7000.25);assert 'فلس' in ar and 'ميزانية' in ar
        page.locator('#studio-budget').fill('1.01');page.locator('#studio-budget-apply').click()
        exp2=check('ar-JO',1.01);assert exp2!=ar
        assert page.evaluate('__a.mics')==0 and page.evaluate('__a.speaks')==2
        assert not external and not errors,(external,errors)
        print('PASS',engine,'actual explicit EN/AR caption, exact budget and gap, active mocked audio stops on budget edit; no mic, network, auto playback')
    finally:browser.close()
