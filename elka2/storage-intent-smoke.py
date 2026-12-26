"""Actual guided storage intent plus honest local reader availability."""
import importlib.util, os, pathlib, sys
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
spec=importlib.util.spec_from_file_location('interior_smoke',APP/'interior-smoke.py')
interior=importlib.util.module_from_spec(spec);spec.loader.exec_module(interior)
base=interior.base;base.APP=APP;click=interior.click
def run(browser,origin):
    ctx,page,external,errors=base.fresh(browser,origin)
    try:
        page.locator('#brief-kind').select_option('wardrobe')
        page.locator('#brief-storage').select_option('hanging-shelves')
        for k,v in [('width',4000),('depth',3300),('height',2800)]:
            page.locator('#brief-'+k).fill(str(v))
        click(page,page.locator('#brief-generate'))
        page.locator('.brief-card').first.wait_for(state='visible')
        ids=page.locator('[data-select-option]').evaluate_all('(es)=>es.map(x=>x.dataset.selectOption)')
        assert len(ids)==3 and page.locator('.brief-card').count()==1
        for ident in ids:
            base.select_brief_option(page,ident)
            card=page.locator('.brief-card')
            assert '0 drawers' in card.inner_text() and 'Actual cabinet fittings' in card.inner_text()
        click(page,page.locator('[data-option]').first)
        page.locator('#catalog').wait_for(state='visible')
        saved=base.save(page)
        r=page.evaluate("""async p=>{const m=await import('/model.mjs');return {errors:m.validate(p),fittings:p.pieces.map(x=>m.interiorPlan(x)?.config).filter(Boolean)}}""",saved['project'])
        assert not r['errors'] and r['fittings']
        assert all(x['drawers']==0 for x in r['fittings'])
        assert any(x['hanging']=='long' for x in r['fittings']) and sum(x['shelves'] for x in r['fittings'])>0
        read=page.locator('#read-design');read.wait_for(state='visible')
        status=page.locator('#reader-status').inner_text()
        if read.is_disabled():assert 'No local voice available' in status
        else:assert 'local device voices' in status and 'no microphone' in status
        assert page.locator('#stop-reading').is_disabled()
        assert base.save(page)==saved
        click(page,page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='rtl'
        assert any('\u0600'<=x<='\u06ff' for x in page.locator('#reader-status').inner_text())
        print('PASS guided wardrobe no drawers, actual long hanging and shelves, local reader status/AR, no playback or network')
    finally:
        ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
    with base.server() as origin,sync_playwright() as p:
        b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
        run(b,origin);b.close()
