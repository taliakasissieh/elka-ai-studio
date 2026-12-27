"""Actual local app UI; speech, microphone, and network are mocked/blocked."""
from pathlib import Path
import mimetypes
import os
import sys
from playwright.sync_api import sync_playwright

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent).resolve()
URL = 'http://voice-caption.local/'
MOCK = """(()=>{window.__a={speaks:0,cancels:0,mics:0,last:'',voices:[]};const a=window.__a;const changes=new Set();
 Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>a.voices,speak(u){a.speaks++;a.last=u.text;},cancel(){a.cancels++;},addEventListener(k,f){if(k==='voiceschanged')changes.add(f);},removeEventListener(){}}});
 a.enable=()=>{a.voices=[{lang:'en-US',localService:true,name:'Mock local EN'},{lang:'ar-JO',localService:true,name:'Mock local AR'}];for(const cb of changes)cb();};
 Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:class{constructor(text){this.text=text}}});
 for(const key of ['SpeechRecognition','webkitSpeechRecognition'])Object.defineProperty(window,key,{configurable:true,value:class{constructor(){a.mics++;throw Error('mic prohibited')}}});})()"""

with sync_playwright() as pw:
    browser = pw.webkit.launch() if os.getenv("ELKA_BROWSER")=="webkit" else pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/tmp/chromium'), args=['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width':1440,'height':900})
    page.set_default_timeout(15000)
    errors, external = [], []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.add_init_script(MOCK)
    page.add_init_script("const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...args){return ['webgl','webgl2','experimental-webgl'].includes(k)?null:g.call(this,k,...args)}")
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
        selected_read=page.locator('#read-selected');selected_caption=page.locator('#reader-selected-text')
        assert selected_read.is_disabled()
        page.locator('#reader-selected-label').click()
        assert 'Select one furniture piece' in selected_caption.inner_text()
        page.locator('#view-plan').click()
        choices=page.locator('#piece-select option').evaluate_all('(els)=>els.filter(e=>e.value).map(e=>e.value)')
        page.locator('#piece-select').select_option(choices[0])
        assert selected_read.is_disabled() and 'Selected furniture:' in selected_caption.inner_text()
        page.locator('#save').click()
        project=page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1')).project")
        canonical="""async ({pr,lang,id})=>{const {selectedFurnitureSpeechSummary}=await import('/voice.mjs');return selectedFurnitureSpeechSummary(pr,{selectedId:id,lang})}"""
        assert selected_caption.inner_text()==page.evaluate(canonical,{'pr':project,'lang':'en','id':choices[0]})
        assert page.evaluate('__a.speaks')==0
        page.evaluate('__a.enable()')
        selected_read.click()
        assert page.evaluate('__a.last')==selected_caption.inner_text()
        assert page.locator('#read-design').is_disabled()
        page.locator('#piece-select').select_option(choices[1])
        assert page.evaluate('__a.cancels')==1 and page.evaluate('__a.speaks')==1
        assert selected_caption.inner_text()==page.evaluate(canonical,{'pr':project,'lang':'en','id':choices[1]})
        selected_read.click()
        page.locator('#lang').click()
        assert page.evaluate('__a.cancels')==2 and page.evaluate('__a.speaks')==2
        assert page.locator('#reader-selected-summary').evaluate('e=>e.open')
        assert selected_caption.inner_text()==page.evaluate(canonical,{'pr':project,'lang':'ar-JO','id':choices[1]})
        selected_read.click()
        assert page.evaluate('__a.last')==selected_caption.inner_text()
        page.locator('#stop-reading').click()
        assert page.evaluate('__a.cancels')==3 and page.evaluate('__a.speaks')==3
        assert page.locator('#reader-controls').count()==1 and page.evaluate('__a.mics')==0
        assert not external and not errors,(external,errors)
        print('PASS selected canonical EN/AR caption, no voice fallback, explicit same reader, selection/language stop, zero auto speech/mic/external.')
    finally:
        browser.close()
