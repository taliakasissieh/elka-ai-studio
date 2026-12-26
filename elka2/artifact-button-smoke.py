"""Smoke the packaged ELKA website, not the source checkout.

Usage: python artifact-button-smoke.py [dist-directory] [--browser chromium|webkit]
       [--viewport phone|tablet|desktop|both] [--fallback] [--screenshots directory]

Requires Playwright and an installed browser. CHROMIUM_PATH can select a local
Chromium binary; PLAYWRIGHT_BROWSERS_PATH selects the installed WebKit location.
No inference, network service, production or credentials are involved.
"""
import argparse, base64, contextlib, http.server, json, os, pathlib, threading
from playwright.sync_api import sync_playwright

@contextlib.contextmanager
def serve(directory):
    class Handler(http.server.SimpleHTTPRequestHandler):
        def __init__(self,*a,**k):super().__init__(*a,directory=str(directory),**k)
        def log_message(self,*a):pass
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:yield f'http://127.0.0.1:{server.server_port}'
    finally:server.shutdown();server.server_close()

def scenario(browser,origin,width,height,fallback=False,out=None,organized=False,zoom=False):
    touch=width<=900
    context=browser.new_context(viewport={'width':width,'height':height},has_touch=touch,accept_downloads=True)
    context.add_init_script("""(()=>{const old=HTMLCanvasElement.prototype.getContext;window.__qaEnhancedContexts=[];HTMLCanvasElement.prototype.getContext=function(kind,...args){if(kind==='webgl2'&&DISABLE)return null;const c=old.call(this,kind,...args);if(kind==='webgl2'&&c&&!window.__qaEnhancedContexts.includes(c))window.__qaEnhancedContexts.push(c);return c}})()""".replace('DISABLE','true' if fallback else 'false'))
    page=context.new_page();errors=[];console=[];failed=[];requests=[];external=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:console.append((m.type,m.text)))
    def response(res):
        if res.status>=400:failed.append((res.status,res.url))
        else:requests.append((res.status,res.url,res.headers.get('content-type','')))
    page.on('response',response)
    page.on('requestfailed',lambda req:failed.append(('requestfailed',req.url,req.failure)))
    def route(req):
        if req.request.url.startswith(origin+'/') and req.request.method in ('GET','HEAD') and '/api/' not in req.request.url:req.continue_()
        else:external.append(req.request.url);req.abort()
    context.route('**/*',route)
    def tap(locator):(locator.tap(timeout=90000) if touch else locator.click(timeout=90000))
    label=f'{width}x{height}'+('-fallback' if fallback else '')
    try:
        page.goto(origin+'/',wait_until='domcontentloaded')
        # A missing static import can abort all app startup while static markup
        # still appears intact. Wait for actual JS-mounted UI before interaction.
        page.locator('#elka-brief').wait_for(state='visible',timeout=15000)
        page.locator('#elka-showroom').wait_for(state='attached',timeout=15000)
        tap(page.locator('#nav-collections'));assert page.locator('#collections-page').is_visible()
        assert page.locator('#collections-tab-furniture').get_attribute('aria-selected')=='true'
        assert page.locator('#collection-catalogue').is_visible()
        if touch:
            tap(page.locator('#collections-tab-rooms'));assert page.locator('#elka-showroom').is_visible()
        tap(page.locator('#nav-discover'));assert not page.locator('#collections-page').is_visible()
        if out:page.screenshot(path=str(out/f'{label}-home.png'))
        tap(page.locator('#nav-projects'));assert page.locator('#nav-projects').get_attribute('aria-current')=='page'
        assert page.locator('#projects-mount').is_visible()
        tap(page.locator('#nav-discover'));assert page.locator('#nav-discover').get_attribute('aria-current')=='page'
        tap(page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='rtl'
        tap(page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='ltr'
        tap(page.locator('#brief-start'));page.locator('#brief-kind').select_option('kitchen')
        for key,value in [('width',5000),('depth',4000),('height',2700)]:page.locator('#brief-'+key).fill(str(value))
        page.locator('#brief-style').select_option('warm');page.locator('#brief-budget').fill('')
        before_contexts=page.evaluate('window.__qaEnhancedContexts.length')
        if touch:assert before_contexts==0,'Unexpected background enhanced rendering before Compare'
        tap(page.locator('#brief-generate'))
        figure=page.locator('.brief-card .brief-render');img=figure.locator('img')
        img.wait_for(state='visible',timeout=60000);assert page.locator('[data-select-option]').count()>=2
        if fallback:assert figure.get_attribute('data-preview-quality')=='concept'
        else:assert figure.get_attribute('data-preview-quality') in ('enhanced','concept')
        chosen=page.locator('[data-option]').get_attribute('data-option')
        expected=page.evaluate("""async id=>{const {planOptions}=await import('/planner.mjs'),m=await import('/model.mjs');const o=planOptions({kind:'kitchen',w:5000,d:4000,h:2700,style:'warm'}).find(x=>x.id===id);return {pieces:o.project.pieces,room:o.project.room,quote:m.estimate(o.project),errors:m.validate(o.project)}}""",chosen)
        assert not expected['errors']
        if organized:
            assert page.locator('.brief-selected-summary').is_visible()
            target=[840,560] if touch else [960,640]
            page.wait_for_function("dims=>{const e=document.querySelector('.brief-card .brief-render');return e?.dataset.previewWidth===String(dims[0])&&e?.dataset.previewHeight===String(dims[1])}",arg=target)
            assert img.evaluate('e=>[e.naturalWidth,e.naturalHeight]')==target
            assert page.locator('.brief-render-resolution').is_visible()
            all_options=page.evaluate("""async ()=>{const {planOptions}=await import('/planner.mjs');return planOptions({kind:'kitchen',w:5000,d:4000,h:2700,style:'warm'}).map(o=>({id:o.id,room:o.project.room,pieces:o.project.pieces}))}""")
            for option in all_options:
                plan=page.locator(f"[data-select-option='{option['id']}'] > svg.brief-mini")
                assert plan.count()==1 and plan.get_attribute('aria-hidden')=='true'
                rows=plan.locator('rect').evaluate_all("es=>es.map(e=>['x','y','width','height'].map(k=>Number(e.getAttribute(k))))")
                expected_rows=[[0,0,option['room']['w'],option['room']['d']]]
                for piece in sorted(option['pieces'],key=lambda p:p.get('y',0)):
                    rotated=piece['rotation'] in (90,270);expected_rows.append([piece['x'],piece['z'],piece['d'] if rotated else piece['w'],piece['w'] if rotated else piece['d']])
                assert rows==expected_rows,(option['id'],rows,expected_rows)
            first_src=img.get_attribute('src');initial_contexts=page.evaluate('window.__qaEnhancedContexts.length')
            if touch and figure.get_attribute('data-preview-quality')=='enhanced':assert initial_contexts==before_contexts+1
            alternative=next(o for o in all_options if o['id']!=chosen)
            tap(page.locator(f"[data-select-option='{alternative['id']}']"))
            figure.locator('img').wait_for(state='visible',timeout=60000)
            assert page.locator('.brief-featured').get_attribute('data-selected-option')==alternative['id']
            assert figure.locator('img').get_attribute('src')!=first_src
            second_contexts=page.evaluate('window.__qaEnhancedContexts.length')
            if touch and figure.get_attribute('data-preview-quality')=='enhanced':assert second_contexts==initial_contexts+1
            tap(page.locator(f"[data-select-option='{chosen}']"));img.wait_for(state='visible',timeout=60000)
            assert img.get_attribute('src')==first_src
            if touch:assert page.evaluate('window.__qaEnhancedContexts.length')==second_contexts
            tap(page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='rtl' and img.get_attribute('src')==first_src
            tap(page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='ltr' and img.get_attribute('src')==first_src
            if touch:assert page.evaluate('window.__qaEnhancedContexts.length')==second_contexts,'Language/cached option caused extra PBR'
            assert page.evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'),'Horizontal overflow'
        if out:
            page.locator('.brief-card').screenshot(path=str(out/f'{label}-comparison.png'))
            (out/f'{label}-room-card.png').write_bytes(base64.b64decode(img.get_attribute('src').split(',')[1]))
        tap(page.locator('[data-option]'));page.locator('#workspace-design').wait_for(state='visible')
        assert page.locator('#catalog').is_hidden();tap(page.locator('#studio-library'));assert page.locator('#catalog').is_visible()
        tap(page.locator('#workspace-tab-design'));assert page.locator('#workspace-design').is_visible()
        assert page.locator('#viewport').is_visible() and page.locator('#plan').is_hidden()
        tap(page.locator('#view-plan'));assert page.locator('#plan').is_visible() and page.locator('#viewport').is_hidden()
        tap(page.locator('#save'));saved=page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
        assert saved['project']['pieces']==expected['pieces'] and saved['project']['room']==expected['room']
        assert page.evaluate("async p=>(await import('/model.mjs')).estimate(p)",saved['project'])==expected['quote']
        tap(page.locator('#render-current-room'))
        dialog=page.locator('dialog.elka-image-presentation[open]');img=dialog.locator('.elka-image-presentation-render')
        img.wait_for(state='visible',timeout=60000)
        quality=dialog.locator('.elka-image-presentation-stage').get_attribute('data-preview-quality')
        assert quality in ('concept','enhanced') and (not fallback or quality=='concept'),quality
        image=img.get_attribute('src');assert image.startswith('data:image/png')
        if zoom:
            fit=dialog.locator('[data-preview-zoom=fit]');actual=dialog.locator('[data-preview-zoom=actual]');viewport=dialog.locator('.elka-image-viewport')
            assert fit.get_attribute('aria-pressed')=='true' and viewport.get_attribute('data-zoom')=='fit'
            ctx_count=page.evaluate('window.__qaEnhancedContexts.length')
            tap(actual)
            assert actual.get_attribute('aria-pressed')=='true' and fit.get_attribute('aria-pressed')=='false' and viewport.get_attribute('data-zoom')=='actual'
            assert img.get_attribute('src')==image and page.evaluate('window.__qaEnhancedContexts.length')==ctx_count,'Zoom generated another image/render'
            dimensions=img.evaluate('e=>({w:e.naturalWidth,h:e.naturalHeight,cssW:e.getBoundingClientRect().width,cssH:e.getBoundingClientRect().height})')
            assert abs(dimensions['w']-dimensions['cssW'])<2 and abs(dimensions['h']-dimensions['cssH'])<2,dimensions
            bounds=viewport.evaluate('e=>({sw:e.scrollWidth,cw:e.clientWidth,sh:e.scrollHeight,ch:e.clientHeight})')
            assert bounds['sw']>bounds['cw'] or bounds['sh']>bounds['ch'],bounds
            viewport.evaluate('e=>{e.scrollLeft=Math.min(100,e.scrollWidth-e.clientWidth);e.scrollTop=Math.min(100,e.scrollHeight-e.clientHeight)}')
            assert viewport.evaluate('e=>e.scrollLeft>0||e.scrollTop>0'),'Actual-size viewport cannot pan'
            old_scroll=viewport.evaluate('e=>[e.scrollLeft,e.scrollTop]')
            viewport.press('ArrowLeft' if old_scroll[0]>0 else 'ArrowUp')
            new_scroll=viewport.evaluate('e=>[e.scrollLeft,e.scrollTop]')
            assert new_scroll!=old_scroll,'Keyboard pan did not move actual-pixel viewport'
            assert img.get_attribute('src')==image
            if out:dialog.screenshot(path=str(out/f'{label}-zoom.png'))
        if out:
            (out/f'{label}-room-render.png').write_bytes(base64.b64decode(image.split(',')[1]))
            dialog.screenshot(path=str(out/f'{label}-modal.png'))
        with page.expect_download(timeout=20000) as item:tap(dialog.locator('[data-preview-save]'))
        assert item.value.suggested_filename=='ELKA-render.png'
        assert item.value.path().read_bytes()==base64.b64decode(image.split(',')[1])
        if zoom:
            tap(fit)
            assert fit.get_attribute('aria-pressed')=='true' and viewport.get_attribute('data-zoom')=='fit'
            assert img.get_attribute('src')==image and page.evaluate('window.__qaEnhancedContexts.length')==ctx_count
            assert viewport.evaluate('e=>e.scrollLeft===0&&e.scrollTop===0'),'Fit did not reset viewport scrolling'
        tap(dialog.get_by_role('button',name='Return to editable studio',exact=True))
        assert page.locator('#plan').is_visible() and page.locator('#viewport').is_hidden()
        assert page.locator('dialog[open]').count()==0 and page.locator('#save').is_enabled()
        # Verify backdrop/top-layer cleanup with a real user action, not only DOM.
        tap(page.locator('#save'))
        assert page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")==saved
        if out:page.screenshot(path=str(out/f'{label}-studio.png'))
        assert page.evaluate('window.__qaEnhancedContexts.every(c=>c.isContextLost())'),'Enhanced context not released'
        assert not failed and not errors and not external,(failed,errors,external)
        assert not [m for m in console if m[0]=='error'],console
        modules=[(u,m) for _,u,m in requests if u.split('?')[0].endswith('.mjs')]
        assert modules and any(u.endswith('/ai-contract.mjs') for u,m in modules),modules
        assert all('javascript' in m for u,m in modules),modules
        print(f'PASS packaged artifact {label}: nav, EN/AR, Compare, canonical edit, {quality} render, exact download, modal cleanup; {len(modules)} modules HTTP/MIME valid; no errors or requests outside local site',flush=True)
    except Exception:
        print('PACKAGED ARTIFACT FAIL',label,json.dumps({'failed':failed,'console':console,'errors':errors,'external':external}),flush=True)
        raise
    finally:
        if out:(out/f'{label}-report.json').write_text(json.dumps({'failed':failed,'requests':requests,'console':console,'errors':errors,'external':external},indent=2))
        context.close()

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('artifact',nargs='?',type=pathlib.Path,default=pathlib.Path(__file__).parent/'elka2-review-dist')
    parser.add_argument('--browser',choices=['chromium','webkit'],default=os.getenv('ELKA_BROWSER','chromium'))
    parser.add_argument('--viewport',choices=['phone','tablet','desktop','both'],default='both')
    parser.add_argument('--fallback',action='store_true')
    parser.add_argument('--organized',action='store_true',help='Assert organized measured comparison with 840×560 touch preview and all real alternative plans.')
    parser.add_argument('--zoom',action='store_true',help='Assert original-image Fit / Actual-size zoom and exact download without a new renderer.')
    parser.add_argument('--screenshots',type=pathlib.Path)
    args=parser.parse_args();artifact=args.artifact.resolve()
    if not (artifact/'index.html').is_file():parser.error(f'No packaged index.html in {artifact}; build the artifact first.')
    if args.screenshots:args.screenshots.mkdir(parents=True,exist_ok=True)
    sizes=[(393,852),(820,1180)] if args.viewport=='both' else ([(393,852)] if args.viewport=='phone' else [(820,1180)] if args.viewport=='tablet' else [(1280,900)])
    with serve(artifact) as origin,sync_playwright() as pw:
        for width,height in sizes:
            # Separate browser per viewport to avoid leaking GPU contexts across
            # Safari-engine runs on resource-limited CI/cloud runners.
            if args.browser=='webkit':browser=pw.webkit.launch()
            else:
                binary=os.getenv('CHROMIUM_PATH') or ('/tmp/chromium' if pathlib.Path('/tmp/chromium').is_file() else None)
                browser=pw.chromium.launch(executable_path=binary,args=['--disable-dev-shm-usage'])
            try:scenario(browser,origin,width,height,args.fallback,args.screenshots,args.organized,args.zoom)
            finally:browser.close()
if __name__=='__main__':main()
