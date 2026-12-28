"""Render the packaged Heritage chat in desktop/mobile Chromium. All requests are
local static assets or explicit test-only fixtures; no live provider or device claim."""
from pathlib import Path
import sys,os,http.server,threading,functools,mimetypes
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
DIST=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parent/'elka2-review-dist'
PROOF=Path(os.environ.get('ELKA_UX_PROOF','/tmp'))
PROOF.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(DIST)))
threading.Thread(target=server.serve_forever,daemon=True).start()
URL=f'http://127.0.0.1:{server.server_port}/'
PRIVATE='https://elka2-ai-review.talia-kasissieh.workers.dev/'

def run(browser,w,h,lang,reduced,private=False):
    page=browser.new_page(viewport={'width':w,'height':h},is_mobile=w<1180,has_touch=w<1180,reduced_motion='reduce' if reduced else 'no-preference')
    errors=[];external=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.add_init_script("""const previous=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...args){if(kind==='webgl'||kind==='webgl2'||kind==='experimental-webgl')return null;return previous.call(this,kind,...args)};""")
    def route(r):
        u=r.request.url
        if private and u.startswith(PRIVATE) and r.request.method=='GET' and '/api/' not in u:
            path=(DIST/(urlsplit(u).path.lstrip('/') or 'index.html')).resolve()
            if path.is_relative_to(DIST) and path.is_file():
                return r.fulfill(path=str(path),content_type=mimetypes.guess_type(path)[0])
        if not private and u.startswith(URL) and '/api/' not in u and r.request.method in ('GET','HEAD'):return r.continue_()
        external.append(u);r.abort()
    page.route('**/*',route)
    page.goto(PRIVATE if private else URL,wait_until='domcontentloaded')
    if lang=='ar':page.locator('#lang').click()
    label=page.locator('#heritage-design-mode').inner_text()
    assert (('صلاحية' if lang=='ar' else 'AI access checked in Studio') if private else ('غير متصل' if lang=='ar' else 'AI is offline')) in label,label
    if private:
        assert not external and not errors,(external,errors)
        page.close()
        print('PASS simulated private review origin; neutral bilingual status, no service request',lang)
        return
    page.locator('#heritage-custom-start').click()
    page.locator('#studio').wait_for(state='visible')
    if page.locator('#workspace-tab-chat').is_visible():page.locator('#workspace-tab-chat').click()
    panel=page.locator('.designer-panel');panel.wait_for(state='visible')
    guidance=panel.locator('.designer-guidance');title=guidance.locator('summary');body=guidance.locator('.designer-guidance-body')
    assert not guidance.evaluate('e=>e.open') and not body.is_visible()
    assert title.bounding_box()['height']>=44
    assert panel.locator('.designer-form>.designer-privacy').is_visible()
    send=panel.locator('button[type=submit]')
    assert send.is_disabled()
    before=send.evaluate('e=>e.getBoundingClientRect().top-e.closest(".designer-panel").getBoundingClientRect().top')
    title.focus();page.keyboard.press('Enter')
    assert guidance.evaluate('e=>e.open') and body.is_visible()
    after=send.evaluate('e=>e.getBoundingClientRect().top-e.closest(".designer-panel").getBoundingClientRect().top')
    assert after-before>100,(before,after)
    title.focus();page.keyboard.press('Enter')
    assert not body.is_visible() and send.is_disabled()
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    # Actual mounted DOM with explicitly test-only response, keeping production CSS cascade.
    page.evaluate("""async lang=>{const m=await import('/model.mjs'),{mountDesignerPanel}=await import('/designer-panel.mjs');
    const f=window.__uxFixture={project:m.newProject('wardrobe'),server:{source:'fixture',model:'qa-test-only',enabled:true,adultAuthenticated:false,consented:false,remaining:3},calls:0};
    f.panel=mountDesignerPanel({testOnly:true,getProject:()=>f.project,getLanguage:()=>lang,
      service:{status:async()=>({...f.server}),proposal:async()=>{f.calls++;return {source:'fixture',model:'qa-test-only',remaining:2,advisory:{answer:'Warm timber and ivory form a calm palette.'}}}},
      localActions:['design','plan','estimate','library','materials','compare'],onNavigateLocal:()=>true,onHistory:()=>true});
    document.querySelector('#ai-panel').replaceChildren(f.panel); }""",lang)
    panel=page.locator('.designer-panel');send=panel.locator('button[type=submit]');refresh=panel.locator('.designer-refresh')
    assert send.is_disabled();refresh.click();assert send.is_disabled()
    page.evaluate('__uxFixture.server.adultAuthenticated=true');refresh.click();assert send.is_disabled()
    page.evaluate('__uxFixture.server.consented=true');refresh.click()
    panel.locator('.designer-prompt').fill('Which finishes offer a calm contrast?' if lang=='en' else 'ما التشطيبات التي تحقق تباينًا هادئًا؟')
    assert send.is_enabled()
    send.click()
    user=panel.locator('.designer-user');user.wait_for(state='visible')
    panel.locator('.designer-advisory').wait_for(state='visible')
    result=user.evaluate("""e=>{const rgb=c=>c.match(/[0-9.]+/g).map(Number).slice(0,3), lum=c=>rgb(c).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0),fg=getComputedStyle(e.querySelector('.designer-message-text')).color,bg=getComputedStyle(e).backgroundColor,l=[lum(fg),lum(bg)].sort((a,b)=>b-a);return {fg,bg,contrast:(l[0]+.05)/(l[1]+.05),animation:getComputedStyle(e).animationName}}""")
    assert result['contrast']>=4.5,result
    assert result['animation']==('none' if reduced else 'elka-chat-arrival'), result
    assert page.evaluate('__uxFixture.calls===1')
    assert not errors and not external,(errors,external)
    user.scroll_into_view_if_needed()
    page.screenshot(path=str(PROOF/f'elka-heritage-chat-{w}-{lang}.png'))
    print(f'PASS {w}x{h} {lang} reduced={reduced}: collapsed help saves {after-before:.0f}px; user message contrast {result["contrast"]:.2f}:1; auth/consent gating, motion and local fixture passed',flush=True)
    page.close()

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
    for w,h,lang,reduced in [(393,852,'en',False),(393,852,'ar',True),(820,1180,'en',False),(1440,900,'en',False)]:
        run(browser,w,h,lang,reduced)
    for lang in ('en','ar'):run(browser,393,852,lang,False,private=True)
    browser.close()
server.shutdown()
