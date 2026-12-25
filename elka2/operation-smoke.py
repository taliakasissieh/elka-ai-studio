"""Actual workspace camera and view-only moving cabinet front regression."""
import importlib.util, os, pathlib, sys, hashlib
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
spec=importlib.util.spec_from_file_location('interior',APP/'interior-smoke.py')
i=importlib.util.module_from_spec(spec);spec.loader.exec_module(i);base=i.base;base.APP=APP;click=i.click
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-motion-images'));OUT.mkdir(exist_ok=True)
def capture(page,label):
    canvas=page.locator('#viewport');canvas.wait_for(state='visible')
    page.wait_for_timeout(350)
    data=canvas.screenshot();(OUT/(label+'.png')).write_bytes(data)
    return hashlib.sha256(data).hexdigest()
def range_value(page,kind,n):
    r=page.locator('#operation-'+kind)
    # Keyboard is the native accessible range interaction, not direct model mutation.
    r.focus();r.press('Home')
    if n==100:r.press('End')
    elif n:
      for _ in range(100):
       if int(r.input_value())>=n:break
       r.press('ArrowRight')
       page.wait_for_function("kind=>!document.querySelector('#operation-'+kind).disabled",arg=kind)
    assert int(r.input_value())==n,(kind,n,r.input_value())
def select_piece(page,ident):
    click(page,page.locator('#view-plan'))
    page.locator(f'#plan [data-piece="{ident}"]').first.press('Enter')
    click(page,page.locator('#view-3d'))
    page.locator('#operation-controls').wait_for(state='visible')
def review(page,project):
    return page.evaluate("""async p=>{const m=await import('/model.mjs');return {errors:m.validate(p),price:m.estimate(p),bom:m.bom(p)}}""",project)
def run(browser,origin):
    ctx,page,external,errors=base.fresh(browser,origin)
    try:
        click(page,page.locator('[data-start=wardrobe]').first)
        page.locator('#catalog').wait_for(state='visible')
        initial=base.save(page)
        ident=next(p['id'] for p in initial['project']['pieces'] if p['type']=='wardrobe')
        i.select_piece(page,ident)
        # Actual canonical configured cabinet has both doors and drawers.
        i.set_config(page,'hinged',2,2,'short')
        edited=base.save(page)
        baseline=review(page,edited['project']);assert not baseline['errors']
        select_piece(page,ident)
        assert page.locator('#operation-doors').input_value()=='0'
        assert page.locator('#operation-drawers').input_value()=='0'
        click(page,page.locator('#camera-orbit'))
        closed=capture(page,'orbit-closed')
        range_value(page,'doors',50)
        mid=capture(page,'orbit-door-half')
        click(page,page.locator('#open-doors'))
        assert page.locator('#operation-doors').input_value()=='100'
        opened=capture(page,'orbit-door-open')
        assert len({closed,mid,opened})==3,'Fractional door movement did not change real viewport'
        range_value(page,'drawers',50)
        midpoint=capture(page,'orbit-drawer-half')
        click(page,page.locator('#open-drawers'));assert page.locator('#operation-drawers').input_value()=='100'
        both=capture(page,'orbit-doors-drawers-open')
        assert len({opened,midpoint,both})==3,'Fractional drawer movement did not change real viewport'
        assert page.locator('.operation-advisory').is_visible()
        assert 'clearance' in page.locator('.operation-advisory').inner_text().lower()
        assert base.save(page)==edited and review(page,edited['project'])==baseline,'View-only motion changed project price/BOM/history'
        other=next(p['id'] for p in edited['project']['pieces'] if p['id']!=ident and p['type']=='wardrobe')
        select_piece(page,other)
        assert page.locator('#operation-doors').input_value()=='0'
        select_piece(page,ident)
        assert page.locator('#operation-doors').input_value()=='100' and page.locator('#operation-drawers').input_value()=='100'
        # Explicit full presentation must render exactly the same moved model.
        click(page,page.locator('#render-current-room'))
        dialog=page.locator('dialog.elka-image-presentation[open]');img=dialog.locator('.elka-image-presentation-render')
        img.wait_for(state='visible',timeout=60000)
        expected=page.evaluate("""async v=>{const {renderDesignPreview}=await import('/preview.mjs');return (await renderDesignPreview(v.project,{width:1400,height:900,view:'room',az:.58,el:.24,perspective:true,styled:true,operations:{[v.id]:{door:1,drawer:1}}})).dataURL}""",{'project':edited['project'],'id':ident})
        assert img.get_attribute('src')==expected,'Full render lost actual operation state'
        assert 'visual operation only' in dialog.inner_text().lower()
        (OUT/'full-open-render.png').write_bytes(__import__('base64').b64decode(expected.split(',')[1]))
        click(page,dialog.get_by_role('button',name='Return to editable studio',exact=True))
        assert base.save(page)==edited
        assert page.locator('#operation-doors').input_value()=='100' and page.locator('#operation-drawers').input_value()=='100'
        # Actual editor viewport changes for each preset, never opens static presentation substitute.
        hashes=[]
        for preset in ('eye','front','top','left','right','back','orbit'):
            click(page,page.locator('#camera-'+preset))
            assert page.locator('#camera-'+preset).get_attribute('aria-pressed')=='true'
            assert page.locator('#viewport').is_visible()
            hashes.append(capture(page,'camera-'+preset))
        assert len(set(hashes))==7,'Workspace camera views are not distinct'
        # Orbit keyboard/pointer continue to work.
        page.locator('#viewport').press('ArrowRight')
        assert capture(page,'camera-orbit-rotated')!=hashes[-1]
        click(page,page.locator('#camera-reset'))
        click(page,page.locator('#close-doors'));click(page,page.locator('#close-drawers'))
        assert page.locator('#operation-doors').input_value()=='0' and page.locator('#operation-drawers').input_value()=='0'
        assert base.save(page)==edited
        # The UI is bilingual and retains view state across language change (not persisted in project).
        click(page,page.locator('#open-doors'));click(page,page.locator('#lang'))
        assert page.locator('html').get_attribute('dir')=='rtl'
        assert any('\u0600'<=c<='\u06ff' for c in page.locator('#operation-controls').inner_text())
        assert base.save(page)==edited
        click(page,page.locator('#lang'))
        # Save/reload must reopen closed, no animation state in project/history.
        page.reload(wait_until='domcontentloaded');click(page,page.locator('#resume-project'))
        assert base.save(page)==edited
        select_piece(page,ident)
        assert page.locator('#operation-doors').input_value()=='0' and page.locator('#operation-drawers').input_value()=='0'
        click(page,page.locator('#undo'));assert base.save(page)['project']==initial['project']
        click(page,page.locator('#redo'));assert base.save(page)['project']==edited['project']
        print('PASS real hinged fronts and drawers fractional/closed/open, live editor seven cameras and orbit, unchanged quote/BOM/history, EN/AR, reload closed/undo-redo',flush=True)
    finally:
        ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
    with base.server() as origin,sync_playwright() as p:
        b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
        run(b,origin);b.close()
