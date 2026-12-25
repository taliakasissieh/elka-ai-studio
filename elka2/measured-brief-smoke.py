"""Actual measured brief openings before Compare; no real service or network."""
import importlib.util, os, pathlib, sys, json, base64
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
spec=importlib.util.spec_from_file_location('pbr',APP/'pbr-smoke.py')
r=importlib.util.module_from_spec(spec);spec.loader.exec_module(r);r.base.APP=APP
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-measured'));OUT.mkdir(exist_ok=True)
BRIEF={'kind':'kitchen','w':5000,'d':4000,'h':2700,'style':'warm'}
def click(page,locator):
    if page.evaluate("navigator.maxTouchPoints>0 || matchMedia('(pointer:coarse)').matches"):locator.tap()
    else:locator.click()
def open_brief(page):
    click(page,page.locator('#brief-start'))
    page.locator('#brief-kind').select_option('kitchen')
    for f,k in [('width','w'),('depth','d'),('height','h')]:page.locator('#brief-'+f).fill(str(BRIEF[k]))
    page.locator('#brief-style').select_option('warm');page.locator('#brief-budget').fill('')
    click(page,page.locator('#brief-openings summary'))
    assert page.locator('[data-edit-opening]').count()==0
def fill(page,kind,wall,offset,width,height,sill=0):
    page.locator('#brief-opening-type').select_option(kind)
    page.locator('#brief-opening-wall').select_option(wall)
    for name,val in [('offset',offset),('width',width),('height',height)]:
        page.locator('#brief-opening-'+name).fill(str(val))
    if kind=='window':page.locator('#brief-opening-sill').fill(str(sill))
    else:assert page.locator('#brief-opening-sill').is_disabled() and page.locator('#brief-opening-sill').input_value()=='0'
def add(page,*args):
    fill(page,*args);click(page,page.locator('#brief-opening-add'))
def check_plan(page,selector,features):
    scope=page.locator(selector)
    assert scope.locator('[data-opening]').count()==len(features)
    for f in features:
        g=scope.locator(f'[data-opening="{f["id"]}"]')
        line=g.locator('line').first
        n=lambda k:int(line.get_attribute(k))
        assert (n('x1'),n('y1'),n('x2'),n('y2'))==(f['offsetMm'],0 if f['wall']=='north' else 4000,f['offsetMm']+f['widthMm'],0 if f['wall']=='north' else 4000)
        if f['type']=='door':
            z=g.locator('rect').first
            assert tuple(int(z.get_attribute(k)) for k in ['x','y','width','height'])==(2000,3100,900,900)
def ready(page):
    fig=page.locator('.brief-card .brief-render');fig.locator('img').wait_for(state='visible',timeout=60000)
    return fig
def measured(browser,origin):
 ctx,page,external,errors,console=r.context_page(browser,origin,False,False,True)
 try:
    open_brief(page)
    # Outside wall is rejected and unfinished draft cannot accidentally Compare.
    add(page,'window','north',4500,1600,1200,950)
    assert page.locator('#brief-opening-status').get_attribute('data-error')=='true' and page.locator('[data-edit-opening]').count()==0
    click(page,page.locator('#brief-generate'))
    assert page.locator('.brief-card').count()==0
    assert 'unfinished opening' in page.locator('#brief-opening-status').inner_text().lower()
    click(page,page.locator('#brief-opening-discard'))
    add(page,'window','north',1400,1600,1200,950)
    ids=page.locator('[data-edit-opening]').evaluate_all('(e)=>e.map(x=>x.dataset.editOpening)')
    assert len(ids)==1;wid=ids[0]
    click(page,page.locator(f'[data-edit-opening="{wid}"]'))
    page.locator('#brief-opening-offset').fill('1500');click(page,page.locator('#brief-opening-add'))
    assert page.locator('[data-edit-opening]').evaluate_all('(e)=>e.map(x=>x.dataset.editOpening)')==[wid]
    # Same-wall overlap explicitly rejected, then add actual separate south door.
    add(page,'window','north',1600,1000,1000,1000)
    assert 'overlaps' in page.locator('#brief-opening-status').inner_text().lower()
    assert page.locator('[data-edit-opening]').count()==1
    click(page,page.locator('#brief-opening-discard'))
    add(page,'door','south',2000,900,2100)
    ids=page.locator('[data-edit-opening]').evaluate_all('(e)=>e.map(x=>x.dataset.editOpening)')
    assert len(ids)==2 and ids[0]==wid;did=ids[1]
    features=[{'id':wid,'type':'window','wall':'north','offsetMm':1500,'widthMm':1600,'sillMm':950,'heightMm':1200},{'id':did,'type':'door','wall':'south','offsetMm':2000,'widthMm':900,'sillMm':0,'heightMm':2100}]
    check_plan(page,'.brief-opening-diagram',features)
    # Shrinking measured room invalidates opening, keeps exact entries instead of clamping/deleting.
    page.locator('#brief-width').fill('2900')
    click(page,page.locator('#brief-generate'))
    assert page.locator('.brief-card').count()==0 and page.locator('#brief-opening-status').get_attribute('data-error')=='true'
    page.locator('#brief-width').fill('5000')
    check_plan(page,'.brief-opening-diagram',features)
    expected=page.evaluate("""async b=>{const {planOptions}=await import('/planner.mjs'),m=await import('/model.mjs'),g=await import('/render.mjs'),f=await import('/room-features.mjs');return planOptions(b).map(o=>({...o,errors:m.validate(o.project),quote:m.estimate(o.project),bom:m.bom(o.project),zones:f.validateRoomFeatures(o.project.room,o.project.pieces),faces:g.geometry(o.project,null,.58,{fullWalls:true}).filter(x=>x.part?.startsWith('room-wall-')||x.part?.startsWith('site-window-')||x.part?.startsWith('site-door-'))}))}""",{**BRIEF,'features':features})
    assert len(expected)==3
    first=expected[0]
    assert first['review']['orientationDegrees']!=0
    assert first['review']['kitchenCompleteness']['completeCore'],first['review']['kitchenCompleteness']
    assert 'hob-base' in {p['type'] for p in first['project']['pieces']},'Recommended measured kitchen lacks cooking zone'
    for o in expected:
      assert o['project']['room']=={'w':5000,'d':4000,'h':2700,'features':features}
      assert not o['errors'] and not o['zones'] and o['quote']==o['estimate']
      assert o['review']['measuredFeatures']==2 and o['bom']['status']=='PRELIMINARY_NOT_FOR_PRODUCTION'
      assert all(v['meetsPlanningMinimum'] for v in o['review']['clearances'])
      assert all(p['id'] not in ids for p in o['bom']['pieces']) and all(p['id'] not in ids for p in o['quote']['items'])
      for f in features:
        wall=[x for x in o['faces'] if x['part']=='room-wall-'+f['wall']]
        assert wall
        for x in wall:
          xx=[v[0] for v in x['vs']];yy=[v[1] for v in x['vs']]
          assert not(min(xx)<f['offsetMm']+f['widthMm'] and max(xx)>f['offsetMm'] and min(yy)<f['sillMm']+f['heightMm'] and max(yy)>f['sillMm']),'wall mesh closes exact aperture'
        frame=[x for x in o['faces'] if x['part'].startswith('site-'+f['type']+'-'+f['id']+'-')]
        assert frame and all(x.get('id') is None for x in frame),'Measured site frame missing or counted as furniture'
        for x in frame:
          for xx,yy,zz in x['vs']:
            assert f['offsetMm']-.01<=xx<=f['offsetMm']+f['widthMm']+.01 and f['sillMm']-.01<=yy<=f['sillMm']+f['heightMm']+.01
    assert len({r.base.fingerprint(o['project']) for o in expected})==3
    assert page.evaluate('window.__glContexts.length')==0
    click(page,page.locator('#brief-generate'));fig=ready(page)
    assert fig.get_attribute('data-preview-quality')=='enhanced'
    assert page.evaluate('window.__glContexts.length')==1
    assert page.locator('[data-option]').get_attribute('data-option')==first['id']
    assert '2' in page.locator('.brief-measured-openings-count').inner_text()
    check_plan(page,'.brief-plan',features)
    data=fig.locator('img').get_attribute('src')
    independent=page.evaluate("""async p=>{const m=await import('/preview.mjs');return (await m.renderDesignPreview(p,{width:840,height:560,view:'room',quality:'feature'})).dataURL}""",first['project'])
    assert data==independent
    (OUT/'recommended-measured.png').write_bytes(base64.b64decode(data.split(',')[1]))
    (OUT/'recommended-measured.json').write_text(json.dumps({k:v for k,v in first.items() if k!='faces'},indent=2))
    page.locator('.brief-card').screenshot(path=str(OUT/'measured-card.png'))
    # Actual view image must change if the measured openings are removed even on same geometry.
    without=page.evaluate("""async project=>{const p=structuredClone(project);delete p.room.features;const {renderDesignPreview}=await import('/preview.mjs');return (await renderDesignPreview(p,{width:840,height:560,view:'room',quality:'feature'})).dataURL}""",first['project'])
    assert without!=data
    seen={data}
    for o in expected[1:]:
      n=page.evaluate('window.__glContexts.length')
      r.base.select_brief_option(page,o['id']);fig=ready(page)
      assert page.evaluate('window.__glContexts.length')==n+1
      image=fig.locator('img').get_attribute('src');assert image not in seen;seen.add(image)
      if not o['review']['kitchenCompleteness']['completeCore']:
        assert 'partial' in page.locator('.brief-card').inner_text().lower() and 'cooking' in page.locator('.brief-card').inner_text().lower()
      check_plan(page,'.brief-plan',features)
    r.base.select_brief_option(page,first['id'])
    before=page.evaluate('window.__glContexts.length')
    click(page,page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='rtl'
    assert ready(page).locator('img').get_attribute('src')==data and page.evaluate('window.__glContexts.length')==before
    click(page,page.locator('#lang'))
    click(page,page.locator('[data-option]'))
    page.locator('#catalog').wait_for(state='visible')
    saved=r.base.save(page);assert saved['project']['room']==first['project']['room'] and saved['project']['pieces']==first['project']['pieces']
    click(page,page.locator('#view-plan'));check_plan(page,'#plan',features)
    assert page.locator(f'#plan [data-door-reserve="{did}"]').count()==1
    assert page.locator(f'#plan [data-opening-width-label="{wid}"]').text_content()=='1600 mm'
    assert page.locator(f'#plan [data-opening-width-label="{did}"]').text_content()=='900 mm'
    quote=page.evaluate("""async p=>{const m=await import('/model.mjs');return m.estimate(p)}""",saved['project']);assert quote==first['quote']
    piece=next(p for p in saved['project']['pieces'] if p['type']=='hob-base')
    page.locator(f'#plan [data-piece="{piece["id"]}"]').first.press('Enter')
    f=page.locator('#select-panel [data-field=finish]');f.select_option('oak' if piece['finish']!='oak' else 'walnut');click(page,page.locator('#apply-piece'))
    edited=r.base.save(page);assert edited['history'][-1]==saved['project'] and edited['project']['room']==saved['project']['room']
    click(page,page.locator('#undo'));assert r.base.save(page)['project']==saved['project']
    click(page,page.locator('#redo'));assert r.base.save(page)['project']==edited['project']
    page.reload(wait_until='domcontentloaded');click(page,page.locator('#resume-project'));assert r.base.save(page)==edited
    print('PASS exact measured north window and south door before Compare,',first['id'],len(first['project']['pieces']),'pieces, validated rotated designs, actual enhanced PNG and aperture meshes, no blocked door/lost IDs, quote/BOM/history/reopen/AR')
 finally:
    ctx.close();assert not external,external;assert not errors,errors
def blocked(browser,origin):
 ctx,page,external,errors,console=r.context_page(browser,origin,False,False,True)
 try:
    open_brief(page)
    # Valid gross measured apertures surrounding entire room; no cabinetry can be fitted without obstruction.
    for wall in ['north','south','west','east']:add(page,'window',wall,0,5000 if wall in ['north','south'] else 4000,2500,0)
    assert page.locator('[data-edit-opening]').count()==4
    click(page,page.locator('#brief-generate'))
    page.wait_for_function("document.querySelector('.brief-status').textContent.includes('No layout')")
    assert 'measured openings' in page.locator('.brief-status').inner_text().lower()
    assert page.locator('.brief-card').count()==0 and page.evaluate('window.__glContexts.length')==0
    assert page.evaluate("localStorage.getItem('elka2.project.v1')") is None
    print('PASS valid but blocked room: no invented or invalid fallback, no render or committed project')
 finally:
    ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
    b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
    measured(b,origin);blocked(b,origin);b.close()
