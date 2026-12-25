"""Real v0.11 first recommendations: full living, bedroom, dressing, exact model image and handoff."""
import importlib.util,os,pathlib,sys,json,base64
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
spec=importlib.util.spec_from_file_location('pbr',APP/'pbr-smoke.py')
r=importlib.util.module_from_spec(spec);spec.loader.exec_module(r);r.base.APP=APP
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-v11-after'));OUT.mkdir(exist_ok=True)
ROOMS={'living':({'w':5000,'d':4200,'h':2700},8,{'sofa','coffee-table','side-table','lounge-chair','console','media-wall','display'}),
       'bedroom':({'w':5000,'d':4000,'h':2700},8,{'bed','bedside','bench','dresser','vanity','chair','wardrobe'}),
       'dressing':({'w':4000,'d':3300,'h':2800},6,{'wardrobe','shelving','vanity','chair','bench'})}
def click(page,loc):
 (loc.tap() if page.evaluate("navigator.maxTouchPoints>0 || matchMedia('(pointer:coarse)').matches") else loc.click())
def ready(page):
 fig=page.locator('.brief-card .brief-render');img=fig.locator('img');img.wait_for(state='visible',timeout=60000);assert fig.get_attribute('data-preview-quality')=='enhanced';return fig
def exact(page,p,width=560,height=370):
 return page.evaluate("""async v=>{const {renderDesignPreview}=await import('/preview.mjs');return (await renderDesignPreview(v.project,{width:v.width,height:v.height,view:'room',quality:'feature'})).dataURL}""",{'project':p,'width':width,'height':height})
def run(browser,origin,kind):
 room,count,needs=ROOMS[kind];ctx,page,external,errors,console=r.context_page(browser,origin,False,False,True)
 try:
    click(page,page.locator('#brief-start'))
    page.locator('#brief-kind').select_option(kind)
    for f,k in [('width','w'),('depth','d'),('height','h')]:page.locator('#brief-'+f).fill(str(room[k]))
    page.locator('#brief-budget').fill('')
    # Human-visible style swatches wire the native select; no provider.
    swatches=page.locator('[data-style-choice]')
    assert swatches.count()==3
    click(page,page.locator('[data-style-choice=luxury]'));assert page.locator('#brief-style').input_value()=='luxury'
    click(page,page.locator('[data-style-choice=warm]'));assert page.locator('#brief-style').input_value()=='warm'
    assert page.locator('.brief-step').count()==3
    expected=page.evaluate("""async v=>{const {planOptions}=await import('/planner.mjs'),m=await import('/model.mjs');return planOptions(v).map(o=>({...o,errors:m.validate(o.project),quote:m.estimate(o.project),bom:m.bom(o.project)}))}""",{'kind':kind,**room,'style':'warm'})
    assert len(expected)==3 and len({r.base.fingerprint(o['project']) for o in expected})==3
    first=expected[0];types={p['type'] for p in first['project']['pieces']}
    assert len(first['project']['pieces'])>=count and needs<=types,(kind,types)
    for o in expected:
      assert o['project']['room']==room and not o['errors'] and o['quote']==o['estimate']
      assert o['review']['factoryApproved'] is False and o['bom']['status']=='PRELIMINARY_NOT_FOR_PRODUCTION' and not o['bom']['nativeImportVerified']
      assert all(x['meetsPlanningMinimum'] for x in o['review']['clearances'])
    assert page.evaluate('window.__glContexts.length')==0
    click(page,page.locator('#brief-generate'));fig=ready(page)
    assert page.locator('[data-option]').get_attribute('data-option')==first['id']
    assert fig.get_attribute('data-actual-view')=='room','First recommended render is not actual indoor eye-level'
    assert page.locator('[data-select-option]').count()==3 and page.locator('.brief-card').count()==1
    assert page.evaluate('window.__glContexts.length')==1
    data=fig.locator('img').get_attribute('src');assert data==exact(page,first['project'])
    (OUT/(kind+'.png')).write_bytes(base64.b64decode(data.split(',')[1]))
    page.locator('.brief-card').screenshot(path=str(OUT/(kind+'-card.png')))
    (OUT/(kind+'.json')).write_text(json.dumps(first,indent=2))
    seen={data}
    for o in expected[1:]:
      n=page.evaluate('window.__glContexts.length')
      r.base.select_brief_option(page,o['id']);fig=ready(page)
      assert page.evaluate('window.__glContexts.length')==n+1
      image=fig.locator('img').get_attribute('src');assert image not in seen and image==exact(page,o['project']);seen.add(image)
      assert 'illustrative estimate' in page.locator('.brief-price').inner_text().lower()
    r.base.select_brief_option(page,first['id']);n=page.evaluate('window.__glContexts.length')
    click(page,page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='rtl'
    assert ready(page).locator('img').get_attribute('src')==data and page.evaluate('window.__glContexts.length')==n
    click(page,page.locator('#lang'))
    # Full actual eye-level camera view uses same project and optional presentation context.
    click(page,page.locator('[data-preview-option]'))
    dialog=page.locator('dialog.elka-image-presentation[open]');image=dialog.locator('.elka-image-presentation-render');image.wait_for(state='visible',timeout=60000)
    assert dialog.get_by_role('button',name='Eye-level room',exact=True).get_attribute('aria-pressed')=='true'
    assert dialog.locator('.elka-image-presentation-stage').get_attribute('data-actual-view')=='room'
    full=page.evaluate("""async p=>{const {renderDesignPreview}=await import('/preview.mjs');return (await renderDesignPreview(p,{width:1400,height:900,view:'room',az:.58,el:.24,perspective:true,styled:true})).dataURL}""",first['project'])
    assert image.get_attribute('src')==full
    (OUT/(kind+'-full.png')).write_bytes(base64.b64decode(full.split(',')[1]))
    click(page,dialog.get_by_role('button',name='Open editable design',exact=True));page.locator('#catalog').wait_for(state='visible')
    saved=r.base.save(page);assert saved['project']['pieces']==first['project']['pieces'] and saved['project']['room']==room
    assert not saved.get('budget') and saved['history']==[]
    # All chosen rooms are genuinely editable. Dressing test also verifies actual moving fronts on new layout.
    ptype={'living':'display','bedroom':'wardrobe','dressing':'wardrobe'}[kind]
    piece=next(p for p in saved['project']['pieces'] if p['type']==ptype);ident=piece['id']
    click(page,page.locator('#view-plan'));page.locator(f'#plan [data-piece="{ident}"]').first.press('Enter')
    f=page.locator('#select-panel [data-field=finish]');target='oak' if piece['finish']!='oak' else 'walnut'
    click(page,page.locator(f'#select-panel [data-finish-swatch={target}]'))
    assert f.input_value()==target
    assert r.base.save(page)==saved,'Finish swatch prematurely committed draft'
    click(page,page.locator('#apply-piece'))
    edited=r.base.save(page);assert edited['history'][-1]==saved['project'] and r.base.fingerprint(edited['project'])==r.base.fingerprint(saved['project'])
    assert page.evaluate("""async p=>!(await import('/model.mjs')).validate(p).length""",edited['project'])
    assert next(p['finish'] for p in edited['project']['pieces'] if p['id']==ident)==target
    newquote=page.evaluate("""async p=>(await import('/model.mjs')).estimate(p)""",edited['project'])
    assert newquote['total']>0 and newquote['total']!=first['quote']['total']
    if kind=='living':
      # Duplicate is a true transactional model edit, not an extra visual.
      click(page,page.locator('#duplicate-piece'));dup=r.base.save(page)
      assert len(dup['project']['pieces'])==len(edited['project']['pieces'])+1
      new=next(x for x in dup['project']['pieces'] if x['id'] not in {v['id'] for v in edited['project']['pieces']})
      old=next(x for x in edited['project']['pieces'] if x['id']==ident)
      assert all(new.get(k)==old.get(k) for k in ['type','w','d','h','rotation','finish','interior','worktop'])
      assert (new['x'],new['z'])!=(old['x'],old['z'])
      assert dup['history'][-1]==edited['project']
      assert page.evaluate("""async p=>!(await import('/model.mjs')).validate(p).length""",dup['project'])
      click(page,page.locator('#undo'));assert r.base.save(page)['project']==edited['project']
      click(page,page.locator('#redo'));assert r.base.save(page)['project']==dup['project']
      edited=dup
    if kind=='dressing':
      # Canonical actual wardrobe supports both moving doors and drawers after explicit configuration.
      page.locator('#interior-front').select_option('hinged');page.locator('#interior-shelves').fill('2');page.locator('#interior-drawers').fill('2');page.locator('#interior-hanging').select_option('short')
      click(page,page.locator('#interior-apply'));edited=r.base.save(page)
      click(page,page.locator('#view-3d'));click(page,page.locator('#camera-eye'))
      before=page.locator('#viewport').screenshot()
      click(page,page.locator('#open-doors'));click(page,page.locator('#open-drawers'));page.wait_for_timeout(350)
      after=page.locator('#viewport').screenshot();assert after!=before
      (OUT/'dressing-open-doors-drawers.png').write_bytes(after)
      assert r.base.save(page)==edited
      click(page,page.locator('#close-doors'));click(page,page.locator('#close-drawers'))
    click(page,page.locator('#undo'));assert r.base.save(page)['project']==edited['history'][-1]
    click(page,page.locator('#redo'));assert r.base.save(page)['project']==edited['project']
    page.reload(wait_until='domcontentloaded');click(page,page.locator('#resume-project'));assert r.base.save(page)==edited
    print('PASS richer actual',kind,first['id'],len(first['project']['pieces']),'pieces',first['quote']['total'],'JOD; all three enhanced options and exact eye-level full image/handoff/history',flush=True)
 finally:
    ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
    b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
    for kind in ROOMS:
      if not sys.argv[2:] or kind in sys.argv[2:]:run(b,origin,kind)
    b.close()
