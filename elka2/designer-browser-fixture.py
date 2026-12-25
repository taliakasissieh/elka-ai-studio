"""REAL browser DOM + local proposal rendering. Synthetic service only; never live AI."""
import importlib.util, os, pathlib, sys
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
spec=importlib.util.spec_from_file_location('pbr',APP/'pbr-smoke.py')
pbr=importlib.util.module_from_spec(spec);spec.loader.exec_module(pbr);pbr.base.APP=APP
def click(page,locator):
    if page.evaluate("navigator.maxTouchPoints>0 || matchMedia('(pointer:coarse)').matches"):locator.tap()
    else:locator.click()
def browser_fixture(browser,origin):
    ctx,page,external,errors,console=pbr.context_page(browser,origin,False,True,True)
    try:
      page.evaluate("""async()=>{
        const m=await import('/model.mjs'),a=await import('/ai.mjs'),{mountDesignerPanel}=await import('/designer-panel.mjs'),
        {mountPresentation}=await import('/presentation.mjs'),{renderDesignPreview}=await import('/preview.mjs');
        const f=window.__fixture={project:m.newProject('wardrobe'),lang:'en',requests:0,applies:0,mode:'valid',server:{source:'fixture',model:'qa-test-only',enabled:true,adultAuthenticated:false,consented:false,remaining:3}};
        for(const href of ['/designer-panel.css','/presentation.css','/presentation-v05.css']){const link=document.createElement('link');link.rel='stylesheet';link.href=href;document.head.append(link);}
        const presentation=mountPresentation({renderPreview:renderDesignPreview,getLanguage:()=>f.lang,onEdit:()=>{}});
        f.panel=mountDesignerPanel({testOnly:true,getProject:()=>f.project,getLanguage:()=>f.lang,
            service:{status:async()=>({...f.server}),proposal:async payload=>{
              f.requests++;f.last=structuredClone(payload);f.server.remaining--;if(f.mode==='delay')await new Promise(resolve=>f.resolve=resolve);
              const one=payload.project.pieces[0],edits=f.mode==='scope'?[{op:'remove',id:one.id}]:[{op:'update',id:one.id,patch:{finish:one.finish==='oak'?'walnut':'oak'}}];
              const proposal={version:1,projectId:payload.project.id,baseRevision:a.projectRevision(payload.project),edits,explanation:'A warmer timber finish for visual balance.'};
              return {source:'fixture',model:'qa-test-only',proposal,remaining:f.server.remaining};
            }},
            onPrepare:proposal=>a.validateProposal(f.project,proposal),
            onPreview:(candidate,title,details)=>presentation.show(candidate,title,details),
            onApply:(proposal,review)=>{const next=a.approveProposal(f.project,proposal,review);f.project=next.project;f.applies++;return true;}
        });document.body.append(f.panel);
        f.initial=structuredClone(f.project);
      }""")
      panel=page.locator('.designer-panel')
      send=panel.get_by_role('button',name='Request design proposal',exact=True)
      refresh=panel.get_by_role('button',name='Check server access',exact=True)
      assert send.is_disabled() and 'TEST FIXTURE' in panel.inner_text()
      click(page,refresh);assert send.is_disabled()
      assert page.evaluate('__fixture.requests')==0
      page.evaluate("__fixture.server.adultAuthenticated=true")
      click(page,refresh);assert send.is_disabled()
      assert 'consent' in panel.inner_text().lower()
      page.evaluate("__fixture.server.consented=true;__fixture.server.remaining=0")
      click(page,refresh);assert send.is_disabled() and '0' in panel.locator('.designer-quota').inner_text()
      page.evaluate("__fixture.server.remaining=3")
      click(page,refresh);assert send.is_enabled()
      panel.locator('textarea').fill('Change the wardrobe to light oak.')
      click(page,send)
      review=panel.locator('.designer-review');review.wait_for(state='visible')
      assert 'not applied' in review.inner_text().lower()
      assert 'not live AI' in panel.inner_text()
      apply=review.get_by_role('button',name='Apply reviewed changes',exact=True)
      assert apply.is_disabled()
      assert page.evaluate('JSON.stringify(__fixture.project)===JSON.stringify(__fixture.initial)')
      assert page.evaluate('__fixture.last.demoOnly && !__fixture.last.scope.allowRoomChange && !__fixture.last.scope.allowRemove')
      click(page,review.get_by_role('button',name='Preview proposed design',exact=True))
      dialog=page.locator('dialog.elka-image-presentation[open]')
      img=dialog.locator('.elka-image-presentation-render');img.wait_for(state='visible',timeout=60000)
      assert img.get_attribute('src').startswith('data:image/png;base64,') and 'Test proposal' in dialog.inner_text()
      assert page.evaluate('JSON.stringify(__fixture.project)===JSON.stringify(__fixture.initial)')
      click(page,dialog.get_by_role('button',name='Close preview',exact=True));assert apply.is_enabled()
      click(page,apply);assert review.is_hidden()
      assert page.evaluate("__fixture.applies===1 && __fixture.requests===1 && __fixture.project.pieces[0].finish==='oak'")
      # A second synthetic proposal deliberately exceeds requested remove scope; no partial commit.
      page.evaluate("__fixture.mode='scope';__fixture.after=structuredClone(__fixture.project)")
      panel.locator('textarea').fill('Change cabinet colour.')
      click(page,send)
      page.wait_for_function("document.querySelector('.designer-status').textContent.includes('valid editable proposal')")
      assert review.is_hidden() and page.evaluate('JSON.stringify(__fixture.project)===JSON.stringify(__fixture.after)')
      assert page.evaluate('__fixture.requests===2 && __fixture.applies===1')
      assert '1' in panel.locator('.designer-quota').inner_text()
      # Leaving the workspace invokes cancel: late provider result cannot show or apply.
      page.evaluate("__fixture.mode='delay';__fixture.server.remaining=1")
      click(page,refresh)
      panel.locator('textarea').fill('Make another revision.')
      click(page,send)
      page.wait_for_function("typeof __fixture.resolve==='function'")
      page.evaluate("__fixture.panel.cancel();__fixture.resolve()")
      page.wait_for_timeout(100)
      assert review.is_hidden() and send.is_disabled()
      assert page.evaluate('__fixture.requests===3 && __fixture.applies===1 && JSON.stringify(__fixture.project)===JSON.stringify(__fixture.after)')
      click(page,refresh);assert send.is_disabled()
      page.evaluate("__fixture.lang='ar';__fixture.panel.setLanguage()")
      assert any('\u0600'<=ch<='\u06ff' for ch in panel.inner_text())
      print('PASS actual browser fixture: adult auth+consent+quota fail closed, explicit test-only source, real PNG before explicit apply, valid edit, out-of-scope rollback, late cancelled response ignored, Arabic, no live service')
    finally:
      ctx.close();assert not external,external;assert not errors,errors
def static_app(browser,origin):
    ctx,page,external,errors=pbr.base.fresh(browser,origin)
    try:
        click(page,page.locator('[data-start=wardrobe]').first)
        page.locator('#catalog').wait_for(state='visible')
        panel=page.locator('.designer-panel')
        assert 'not connected' in panel.inner_text().lower()
        assert panel.get_by_role('button',name='Request design proposal',exact=True).is_disabled()
        assert panel.locator('textarea').is_disabled()
        assert panel.get_by_role('button',name='Check server access',exact=True).is_hidden()
        print('PASS actual static ELKA app: disabled designer and zero API requests')
    finally:
        ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
    with pbr.base.server() as origin,sync_playwright() as p:
        b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
        static_app(b,origin);browser_fixture(b,origin);b.close()
