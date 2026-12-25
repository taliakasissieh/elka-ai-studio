"""Exact user-reported kitchen scenario: recommended measured first, real enhanced image, handoff."""
import importlib.util,os,pathlib,sys,base64,json
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
spec=importlib.util.spec_from_file_location('pbr',APP/'pbr-smoke.py')
r=importlib.util.module_from_spec(spec);spec.loader.exec_module(r);r.base.APP=APP
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-user-kitchen'));OUT.mkdir(exist_ok=True)
BRIEF={'kind':'kitchen','w':5000,'d':4000,'h':2700,'style':'warm'}
def click(page,locator):
    if page.evaluate("navigator.maxTouchPoints>0 || matchMedia('(pointer:coarse)').matches"):locator.tap()
    else:locator.click()
def state(page):
    return page.evaluate("({enhanced:window.__glContexts.length,lost:window.__glContexts.filter(x=>x.isContextLost()).length})")
def ready(page):
    figure=page.locator('.brief-card .brief-render')
    figure.locator('img').wait_for(state='visible',timeout=60000)
    page.wait_for_function("document.querySelector('.brief-card .brief-render img')?.complete")
    return figure
def run(browser,origin):
  ctx,page,external,errors,console=r.context_page(browser,origin,False,False,True)
  try:
    # Exact user entry through public UI, no budget field filled.
    click(page,page.locator('#brief-start'))
    page.locator('#brief-kind').select_option('kitchen')
    for f,k in [('width','w'),('depth','d'),('height','h')]:page.locator('#brief-'+f).fill(str(BRIEF[k]))
    page.locator('#brief-style').select_option('warm');page.locator('#brief-budget').fill('')
    expected=page.evaluate("""async b=>{const {planOptions}=await import('/planner.mjs'),m=await import('/model.mjs');return planOptions(b).map(o=>({...o,validation:m.validate(o.project),quote:m.estimate(o.project),bom:m.bom(o.project),worktopMm:o.project.pieces.filter(p=>m.worktopFor(p)).reduce((n,p)=>n+p.w,0)}))}""",BRIEF)
    assert len(expected)==3
    assert len({r.base.fingerprint(o['project']) for o in expected})==3
    first=expected[0]
    types=[p['type'] for p in first['project']['pieces']]
    assert first['id']!='wall','Compact wall still appears first'
    assert len(types)>=14 and first['worktopMm']>=5000,(first['id'],len(types),first['worktopMm'])
    assert {'hob-base','sink','fridge','oven-tower','dishwasher','island'}.issubset(types),types
    assert all(not o['validation'] and o['estimate']==o['quote'] and o['review']['factoryApproved'] is False and o['bom']['status']=='PRELIMINARY_NOT_FOR_PRODUCTION' for o in expected)
    for o in expected:
      assert any(p['type']=='hob-base' for p in o['project']['pieces']),o['id']
      assert o['review']['withinBudget'] is None
      assert all(c['meetsPlanningMinimum'] for c in o['review']['clearances'])
      assert {'fridge','oven-tower','dishwasher','hob-base'} <= {x['type'] for x in o['quote']['excludedItems']}
    assert state(page)['enhanced']==0,'Enhanced renderer began before explicit user Compare'
    click(page,page.locator('#brief-generate'))
    figure=ready(page)
    assert page.locator('.brief-card').count()==1
    assert page.locator('[data-select-option]').count()==3
    assert page.locator('[data-select-option][aria-pressed=true]').get_attribute('data-select-option')==first['id']
    assert figure.get_attribute('data-preview-quality')=='enhanced','Actual first result is not enhanced room view'
    page.wait_for_timeout(400)
    assert state(page)=={'enhanced':1,'lost':1},state(page)
    data=figure.locator('img').get_attribute('src');assert data.startswith('data:image/png;base64,')
    (OUT/'recommended.png').write_bytes(base64.b64decode(data.split(',')[1]))
    (OUT/'recommended.json').write_text(json.dumps(first,indent=2))
    # Local image and exact project, same already-loaded material map cache.
    same=page.evaluate("""async v=>{const {renderDesignPreview}=await import('/preview.mjs');return (await renderDesignPreview(v,{width:560,height:370,view:'room',quality:'feature'})).dataURL}""",first['project'])
    assert data==same,'Recommended image does not render exact canonical model'
    copy=page.locator('.brief-card').inner_text().lower()
    assert all(word in copy for word in ('refrigerator','oven','cooktop','dishwasher','excluded'))
    assert 'illustrative estimate' in page.locator('.brief-price').inner_text().lower()
    page.locator('.brief-card').screenshot(path=str(OUT/'actual-result-card.png'))
    # Compare every alternate explicitly; each new option creates only one enhanced context.
    seen={first['id']:data}
    for option in expected[1:]:
      before=state(page)['enhanced']
      click(page,page.locator(f'[data-select-option="{option["id"]}"]'))
      figure=ready(page);assert page.locator('.brief-card').count()==1
      assert state(page)['enhanced']==before+1 and state(page)['lost']==state(page)['enhanced']
      image=figure.locator('img').get_attribute('src')
      assert image not in seen.values(),option['id']
      seen[option['id']]=image
      assert page.locator('[data-option]').get_attribute('data-option')==option['id']
      exact=page.evaluate("""async v=>{const {renderDesignPreview}=await import('/preview.mjs');return (await renderDesignPreview(v,{width:560,height:370,view:'room',quality:'feature'})).dataURL}""",option['project'])
      assert exact==image
      (OUT/(option['id']+'.png')).write_bytes(base64.b64decode(image.split(',')[1]))
    before=state(page)['enhanced']
    click(page,page.locator(f'[data-select-option="{first["id"]}"]'));figure=ready(page)
    assert figure.locator('img').get_attribute('src')==data and state(page)['enhanced']==before
    click(page,page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='rtl'
    assert ready(page).locator('img').get_attribute('src')==data and state(page)['enhanced']==before
    click(page,page.locator('#lang'))
    click(page,page.locator('[data-option]'))
    page.locator('#catalog').wait_for(state='visible')
    saved=r.base.save(page);assert saved['project']['pieces']==first['project']['pieces'] and saved['project']['room']==first['project']['room']
    assert not saved.get('budget') and saved['history']==[]
    click(page,page.locator('#view-plan'))
    piece=next(p for p in saved['project']['pieces'] if p['type']=='hob-base')
    page.locator(f'#plan [data-piece="{piece["id"]}"]').first.press('Enter')
    f=page.locator('#select-panel [data-field=finish]');f.select_option('oak' if piece['finish']!='oak' else 'walnut')
    click(page,page.locator('#apply-piece'))
    edited=r.base.save(page);assert edited['history'][-1]==saved['project']
    assert r.base.fingerprint(edited['project'])==r.base.fingerprint(saved['project'])
    click(page,page.locator('#undo'));assert r.base.save(page)['project']==saved['project']
    click(page,page.locator('#redo'));assert r.base.save(page)['project']==edited['project']
    page.reload(wait_until='domcontentloaded');click(page,page.locator('#resume-project'));assert r.base.save(page)==edited
    print('PASS exact warm 5x4 no budget; first',first['id'],len(types),'pieces',first['worktopMm'],'mm worktops, actual enhanced first single context, alternatives/caching/AR, exact edit/quote/history, exclusions')
  finally:
    ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
  with r.base.server() as origin,sync_playwright() as p:
    b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
    run(b,origin);b.close()
