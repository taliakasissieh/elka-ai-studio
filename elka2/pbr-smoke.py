"""ELKA 2.0 enhanced renderer: model fidelity, camera, lifecycle and honest fallback."""
import importlib.util, json, os, pathlib, sys
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/elka2-repo/elka2').resolve()
spec=importlib.util.spec_from_file_location('guided_smoke',APP/'guided-smoke.py')
base=importlib.util.module_from_spec(spec);spec.loader.exec_module(base);base.APP=APP

def context_page(browser,origin,disable_webgl2=False,fixture=True,touch=True):
    ctx=browser.new_context(viewport={'width':int(os.getenv('ELKA_WIDTH','1280')) if touch else 1280,'height':int(os.getenv('ELKA_HEIGHT','900')) if touch else 900},has_touch=touch)
    forbidden=[];errors=[];console=[]
    def route(r):
        u=r.request.url
        if not u.startswith(origin+'/') or '/api/' in u or r.request.method not in ('GET','HEAD'):
            forbidden.append((r.request.method,u));return r.abort()
        if u==origin+'/__qa__':
            return r.fulfill(content_type='text/html',body='<!doctype html><html><body><main>Renderer QA</main></body></html>')
        r.continue_()
    ctx.route('**/*',route)
    ctx.add_init_script("""(()=>{const original=HTMLCanvasElement.prototype.getContext;window.__glRequests=[];window.__glContexts=[];window.__gl1Contexts=[];HTMLCanvasElement.prototype.getContext=function(type,...args){window.__glRequests.push(type);if(type==='webgl2'&&DISABLE)return null;const result=original.call(this,type,...args);if(type==='webgl2'&&result&&!window.__glContexts.includes(result))window.__glContexts.push(result);if(['webgl','experimental-webgl'].includes(type)&&result&&!window.__gl1Contexts.includes(result))window.__gl1Contexts.push(result);return result}})()""".replace('DISABLE','true' if disable_webgl2 else 'false'))
    page=ctx.new_page()
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:console.append((m.type,m.text)))
    page.goto(origin+('/__qa__' if fixture else '/'),wait_until='domcontentloaded')
    return ctx,page,forbidden,errors,console

STATS="""async url=>{
    if(typeof url!=='string'||!url.startsWith('data:image/png;base64,'))throw Error('Expected local PNG data URL');
    const img=new Image();img.src=url;await img.decode();
    const c=document.createElement('canvas');c.width=80;c.height=50;
    const ctx=c.getContext('2d');ctx.drawImage(img,0,0,80,50);
    const rgba=ctx.getImageData(0,0,80,50).data;let hash=2166136261,opaque=0;const colors=new Set();
    for(let i=0;i<rgba.length;i+=4){if(rgba[i+3]>16)opaque++;colors.add([rgba[i]>>3,rgba[i+1]>>3,rgba[i+2]>>3].join(','));for(let j=0;j<4;j++){hash^=rgba[i+j];hash=Math.imul(hash,16777619)}}
    return {width:img.naturalWidth,height:img.naturalHeight,colors:colors.size,opaque,hash:hash>>>0}
}"""

def direct(browser,origin,force_fallback=False):
    ctx,page,external,errors,console=context_page(browser,origin,force_fallback)
    try:
        results=page.evaluate("""async ({statsSource,forceFallback})=>{
          const stats=eval('('+statsSource+')');
          const {newProject,applyEdit,validate}=await import('/model.mjs');
          const {renderPhotographicPreview,preloadMaterialMaps}=await import('/pbr.mjs');
          // Exact same decoded local map cache for direct and wrapper renders.
          if(typeof preloadMaterialMaps==='function')await preloadMaterialMaps();
          const {renderDesignPreview}=await import('/preview.mjs');
          const p=newProject('kitchen'),original=JSON.stringify(p),canvasBefore=document.querySelectorAll('canvas').length;
          const island=p.pieces.find(x=>x.type==='island');
          const finish=applyEdit(p,{op:'update',id:island.id,patch:{finish:'charcoal'}});
          const dims=applyEdit(p,{op:'update',id:island.id,patch:{w:island.w+200}});
          if(validate(finish).length||validate(dims).length)throw Error('Invalid fixture model');
          const rows=[];
          for(const [name,project,view] of [['room',p,'room'],['perspective',p,'perspective'],['front',p,'front'],['overhead',p,'overhead'],['finish',finish,'room'],['width',dims,'room']]){
            const opts={width:480,height:320,view};
            const result=await renderDesignPreview(project,opts);
            rows.push({name,quality:result.quality,actualView:result.actualView,...await stats(result.dataURL)});
          }
          let directQuality='threw',directHash=null;
          try {const result=renderPhotographicPreview(p,{width:480,height:320,view:'room'});directHash=(await stats(result)).hash;directQuality='enhanced';}catch(e){if(!forceFallback)throw e;}
          // Render repeated frames to exercise disposal; no preview canvas may remain.
          for(let i=0;i<4;i++)await renderDesignPreview(p,{width:320,height:240,view:i%2?'front':'room'});
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
          return {rows,directQuality,directHash,mutation:JSON.stringify(p)!==original,canvasBefore,canvasAfter:document.querySelectorAll('canvas').length,
            requests:window.__glRequests,contexts:window.__glContexts.length,lost:window.__glContexts.filter(x=>x.isContextLost()).length,webgl1:window.__gl1Contexts.length};
        }""",{'statsSource':STATS,'forceFallback':force_fallback})
        assert not results['mutation'],results
        assert results['canvasAfter']==results['canvasBefore'],results
        rows={r['name']:r for r in results['rows']}
        for r in rows.values():
            assert r['width']==480 and r['height']==320,r
            assert r['opaque']>3000 and r['colors']>=8,r
            assert r['quality']==('concept' if force_fallback else 'enhanced'),r
        assert rows['finish']['hash']!=rows['room']['hash'],'Finish does not affect actual preview'
        assert rows['width']['hash']!=rows['room']['hash'],'Width does not affect actual preview'
        assert len({rows[n]['hash'] for n in ('room','perspective','front','overhead')})>=(3 if force_fallback else 4),rows
        if force_fallback:
            assert results['directQuality']=='threw' and results['contexts']==0,results
            assert rows['room']['actualView']=='perspective',rows
            assert 'webgl' in results['requests'] or '2d' in results['requests']
        else:
            assert results['directQuality']=='enhanced' and results['directHash']==rows['room']['hash'],results
            assert rows['room']['actualView']=='room',rows
            assert results['contexts']>=1 and results['lost']==results['contexts'],results
        assert not any('too many active webgl contexts' in msg.lower() for _,msg in console),console
        print('PASS', 'forced WebGL2-off concept fallback' if force_fallback else 'actual enhanced PBR WebGL2',
              'room/cameras/finish/dimensions, no model mutation, canvas cleanup, context loss',
              f"({results['lost']}/{results['contexts']} enhanced contexts released; {results['webgl1']} actual WebGL1 contexts)")
    finally:
        ctx.close();assert not external,external;assert not errors,errors

def fallback_ui(browser,origin):
    ctx,page,external,errors,console=context_page(browser,origin,True,fixture=False,touch=False)
    try:
        base.fill_brief(page,'kitchen',{'w':5000,'d':4000,'h':2700},'warm',3000)
        page.wait_for_function("document.querySelectorAll('.brief-render[data-preview-state=ready][data-preview-quality=concept]').length===1")
        assert page.locator('.brief-render[data-preview-quality=enhanced]').count()==0
        assert 'enhanced render unavailable' in page.locator('.brief-render').first.inner_text().lower()
        assert page.locator('.brief-render[data-preview-reason=enhanced-unavailable]').count()==1
        assert page.locator('[data-select-option]').count()==3
        base.select_brief_option(page,'island')
        page.locator('[data-preview-option=island]').click()
        dialog=page.locator('dialog.elka-image-presentation[open]')
        img=dialog.locator('.elka-image-presentation-render');img.wait_for(state='visible')
        page.wait_for_function("document.querySelector('.elka-image-presentation-render').complete")
        assert 'simplified 3d fallback' in dialog.inner_text().lower()
        stage=dialog.locator('.elka-image-presentation-stage');assert stage.get_attribute('data-preview-quality')=='concept'
        assert stage.get_attribute('data-actual-view')=='perspective'
        assert 'room view unavailable' in dialog.inner_text().lower()
        assert 'not a photograph' in dialog.inner_text().lower()
        assert not page.evaluate("localStorage.getItem('elka2.project.v1')")
        dialog.get_by_role('button',name='Open editable design',exact=True).click()
        saved=base.save(page);p=saved['project']
        assert p['kind']=='kitchen' and p['room']=={'w':5000,'d':4000,'h':2700}
        assert any(x['type']=='island' for x in p['pieces']) and saved['budget']==3000
        assert not page.evaluate("window.__glContexts.length"),'Enhanced WebGL2 context created despite explicit disabled fixture'
        print('PASS actual fallback UI: truthful card/presentation labels and same editable island model/budget')
    finally:
        ctx.close();assert not external,external;assert not errors,errors

def mobile_ui(browser,origin):
    ctx,page,external,errors,console=context_page(browser,origin,False,fixture=False,touch=True)
    try:
        assert page.evaluate("window.__glContexts.length")==0,'Enhanced GPU work before explicit Compare'
        base.fill_brief(page,'kitchen',{'w':5000,'d':4000,'h':2700},'warm',3000)
        page.wait_for_function("document.querySelectorAll('.brief-render[data-preview-state=ready][data-preview-quality=enhanced]').length===1")
        assert page.locator('[data-select-option]').count()==3
        assert page.evaluate("window.__glContexts.length")==1,'Compare rendered more than one alternative'
        selected=page.locator('[data-select-option][aria-pressed=true]').get_attribute('data-select-option')
        others=page.locator('[data-select-option]').evaluate_all('(es)=>es.map(x=>x.dataset.selectOption)')
        alternate='island' if selected!='island' else next(x for x in others if x!='island')
        base.select_brief_option(page,alternate)
        page.wait_for_function("document.querySelectorAll('.brief-render[data-preview-state=ready][data-preview-quality=enhanced]').length===1")
        assert page.evaluate("window.__glContexts.length")==2,'Explicit alternate did not render exactly once'
        if alternate!='island':
            base.select_brief_option(page,'island')
            assert page.evaluate("window.__glContexts.length")==2,'Cached recommended layout rendered again'
        page.locator('[data-preview-option=island]').tap()
        dialog=page.locator('dialog.elka-image-presentation[open]')
        dialog.locator('.elka-image-presentation-render').wait_for(state='visible')
        stage=dialog.locator('.elka-image-presentation-stage')
        assert stage.get_attribute('data-preview-quality')=='enhanced'
        assert stage.get_attribute('data-actual-view')=='room'
        assert 'enhanced materials and lighting' in dialog.inner_text().lower()
        assert page.evaluate("window.__glContexts.length")>=1
        dialog.get_by_role('button',name='Open editable design',exact=True).tap()
        saved=base.save(page);assert saved['budget']==3000 and any(x['type']=='island' for x in saved['project']['pieces'])
        print('PASS actual touch UI: zero enhanced contexts until Compare, single featured layout and explicit alternate, exact full model/budget')
    finally:
        ctx.close();assert not external,external;assert not errors,errors

def main():
    with base.server() as origin,sync_playwright() as p:
        b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
        direct(b,origin,False);direct(b,origin,True);fallback_ui(b,origin);mobile_ui(b,origin)
        b.close()
if __name__=='__main__':main()
