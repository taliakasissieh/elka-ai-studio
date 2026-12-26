"""Actual selected furniture detail renderer + studio budget/selection; no live AI."""
import importlib.util,os,pathlib,sys,base64,json
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
spec=importlib.util.spec_from_file_location('pbr',APP/'pbr-smoke.py')
r=importlib.util.module_from_spec(spec);spec.loader.exec_module(r);r.base.APP=APP
spec2=importlib.util.spec_from_file_location('interior',APP/'interior-smoke.py')
i=importlib.util.module_from_spec(spec2);spec2.loader.exec_module(i)
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-selected-detail'));OUT.mkdir(exist_ok=True)
def click(page,loc):
 (loc.tap() if page.evaluate("navigator.maxTouchPoints>0 || matchMedia('(pointer:coarse)').matches") else loc.click())
def choose(page,ident):
 click(page,page.locator('#view-plan'));page.locator('#piece-select').select_option(ident)
 assert page.locator('#piece-select').input_value()==ident
 assert page.locator('#render-selected-detail').is_enabled()
def state(page,project):
 return page.evaluate("""async p=>{const m=await import('/model.mjs'),a=await import('/ai.mjs');return {quote:m.estimate(p),bom:m.bom(p),revision:a.projectRevision(p)}}""",project)
def ready(page,quality,focus=None,view='detail'):
 dialog=page.locator('dialog.elka-image-presentation[open]');img=dialog.locator('.elka-image-presentation-render')
 img.wait_for(state='visible',timeout=60000)
 stage=dialog.locator('.elka-image-presentation-stage')
 assert stage.get_attribute('data-actual-view')==view and stage.get_attribute('data-preview-quality')==quality
 if focus is not None:
  assert stage.get_attribute('data-focus-id')==focus and stage.get_attribute('data-styled')=='false'
  assert dialog.locator('[data-preview-camera=detail]').get_attribute('aria-pressed')=='true'
  assert dialog.locator('.elka-styling-toggle').is_hidden()
  assert 'selected furniture only' in dialog.inner_text().lower()
 return dialog,img,stage
def expected(page,project,ident,ops,view='detail',width=1400,height=900):
 return page.evaluate("""async v=>{const {renderDesignPreview}=await import('/preview.mjs');return await renderDesignPreview(v.project,{width:v.width,height:v.height,view:v.view,az:.58,el:v.view==='perspective'?.47:.24,perspective:true,styled:false,operations:v.ops,...(v.view==='detail'?{focusId:v.id,quality:'full'}:{})})}""",{'project':project,'id':ident,'ops':ops,'view':view,'width':width,'height':height})
def run(browser,origin,force_fallback=False):
 ctx,page,external,errors,console=r.context_page(browser,origin,force_fallback,False,True)
 quality='concept' if force_fallback else 'enhanced'
 try:
    click(page,page.locator('[data-start=wardrobe]').first)
    page.locator('#catalog').wait_for(state='visible')
    assert page.locator('#render-selected-detail').is_disabled()
    initial=r.base.save(page)
    ident=next(x['id'] for x in initial['project']['pieces'] if x['type']=='wardrobe')
    other=next(x['id'] for x in initial['project']['pieces'] if x['type']=='wardrobe' and x['id']!=ident)
    choose(page,ident)
    i.set_config(page,'hinged',2,2,'short')
    cabinet=r.base.save(page);s=state(page,cabinet['project'])
    # Target is editable metadata, not a geometric edit or calculated price change.
    page.locator('#studio-budget').fill('1000');click(page,page.locator('#studio-budget-apply'))
    assert page.locator('#studio-budget-status').get_attribute('data-state')=='over'
    page.locator('#studio-budget').fill('4000');click(page,page.locator('#studio-budget-apply'))
    assert page.locator('#studio-budget-status').get_attribute('data-state')=='within'
    budgeted=r.base.save(page)
    assert budgeted['budget']==4000 and budgeted['project']==cabinet['project'] and budgeted['history']==cabinet['history'] and budgeted['future']==cabinet['future']
    assert state(page,budgeted['project'])==s
    ctxnote=page.locator('.designer-form .designer-context').inner_text().lower()
    assert 'selected furniture' in ctxnote and 'wardrobe' in ctxnote and 'target budget' in ctxnote and '4,000' in ctxnote
    assert page.locator('.designer-prompt').is_disabled()
    page.locator('#studio-budget').fill('1000001');click(page,page.locator('#studio-budget-apply'))
    assert r.base.save(page)==budgeted
    page.locator('#studio-budget').fill('4000')
    # Detail CTA initially closed; exact actual closed image and render isolation.
    choose(page,ident);assert page.locator('#view-plan').get_attribute('aria-pressed')=='true'
    canvas_count=page.locator('canvas').count();count=page.evaluate('window.__glContexts.length')
    click(page,page.locator('#render-selected-detail'))
    dialog,img,stage=ready(page,quality,ident)
    closed=img.get_attribute('src')
    assert closed.startswith('data:image/png;base64,')
    if not force_fallback:assert page.evaluate('window.__glContexts.length')==count+1
    if force_fallback:assert 'simplified 3d fallback' in dialog.inner_text().lower()
    click(page,dialog.get_by_role('button',name='Close to studio',exact=True))
    assert page.locator('#view-plan').get_attribute('aria-pressed')=='true'
    assert page.locator('canvas').count()==canvas_count
    # Open a different cabinet and then the selected cabinet. Selected detail must exclude the other.
    choose(page,other);click(page,page.locator('#open-doors'));choose(page,ident)
    page.locator('[data-operation-part=door-2]').uncheck()
    page.locator('[data-operation-part=drawer-2]').uncheck()
    click(page,page.locator('#open-doors'));click(page,page.locator('#open-drawers'))
    click(page,page.locator('#view-plan'))
    assert page.locator('#viewport').get_attribute('data-operated-pieces')=='2'
    assert r.base.save(page)==budgeted
    ops={ident:{'door':1,'drawer':1,'doorParts':['door-1'],'drawerParts':['drawer-1']},other:{'door':1,'drawer':0}}
    result=page.evaluate("""async v=>{const r=await import('/render.mjs'),detail=r.detailGeometry(v.project,{focusId:v.id,operations:v.ops}),closed=r.detailGeometry(v.project,{focusId:v.id}),all=r.geometry(v.project,null,detail.az,{operations:v.ops,styledFurniture:false});return {detail,closed,selected:all.filter(f=>f.id===v.id)}}""",{'project':budgeted['project'],'id':ident,'ops':ops})
    assert result['detail']['faces'] and all(f['id']==ident for f in result['detail']['faces'])
    assert result['detail']['faces']==result['selected']
    assert result['detail']['max']!=result['closed']['max']
    for unmoved in ['door-2','drawer-2','drawer-front-2']:
      assert [x for x in result['detail']['faces'] if x['part']==unmoved]==[x for x in result['closed']['faces'] if x['part']==unmoved]
    # Actual isolated image must differ for open pose, no neighbor/staging.
    click(page,page.locator('#render-selected-detail'));dialog,img,stage=ready(page,quality,ident)
    opened=img.get_attribute('src');assert opened!=closed
    dims=img.evaluate('e=>[e.naturalWidth,e.naturalHeight]')
    assert dims==[880,1120] and stage.get_attribute('data-preview-orientation')=='portrait',dims
    bounds=dialog.evaluate("""d=>{const image=d.querySelector('.elka-image-presentation-render').getBoundingClientRect(),status=d.querySelector('.elka-image-presentation-status').getBoundingClientRect(),footer=d.querySelector('.elka-render-presentation-footer').getBoundingClientRect();return {imageBottom:image.bottom,statusTop:status.top,statusBottom:status.bottom,footerTop:footer.top}}""")
    assert bounds['imageBottom']<=bounds['statusTop']+.5 and bounds['statusBottom']<=bounds['footerTop']+.5,bounds
    exact=expected(page,budgeted['project'],ident,ops,width=dims[0],height=dims[1])
    assert exact['dataURL']==opened and exact['actualView']=='detail' and exact['quality']==quality
    assert 'visual operation only' in dialog.inner_text().lower()
    (OUT/(quality+'-selected-open.png')).write_bytes(base64.b64decode(opened.split(',')[1]))
    # A separate full model camera still contains room, same operations and geometry.
    if not force_fallback:
      click(page,dialog.locator('[data-preview-camera=perspective]'));dialog,img,stage=ready(page,quality,view='perspective')
      room=img.get_attribute('src');assert room!=opened and stage.get_attribute('data-focus-id')==''
      assert room==expected(page,budgeted['project'],ident,ops,view='perspective')['dataURL']
      click(page,dialog.locator('[data-preview-camera=detail]'));dialog,img,stage=ready(page,quality,ident)
      assert img.get_attribute('src')==opened
    click(page,dialog.get_by_role('button',name='Return to editable studio',exact=True))
    assert page.locator('#view-plan').get_attribute('aria-pressed')=='true'
    assert page.locator('canvas').count()==canvas_count
    assert page.locator('#viewport').get_attribute('data-operated-pieces')=='2'
    assert r.base.save(page)==budgeted and state(page,budgeted['project'])==s
    # Enable both second leaves while fronts open; same cabinet, actual all-front image distinct.
    page.locator('[data-operation-part=door-2]').check()
    page.locator('[data-operation-part=drawer-2]').check()
    click(page,page.locator('#view-plan'))
    allops={ident:{'door':1,'drawer':1},other:{'door':1,'drawer':0}}
    click(page,page.locator('#render-selected-detail'));dialog,img,stage=ready(page,quality,ident)
    all_image=img.get_attribute('src')
    assert all_image!=opened and all_image==expected(page,budgeted['project'],ident,allops,width=dims[0],height=dims[1])['dataURL']
    (OUT/(quality+'-selected-all-open.png')).write_bytes(base64.b64decode(all_image.split(',')[1]))
    click(page,dialog.get_by_role('button',name='Return to editable studio',exact=True))
    assert page.locator('#view-plan').get_attribute('aria-pressed')=='true'
    # Arabic labels context, selected detail and return to exact plan remain usable.
    click(page,page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='rtl'
    assert 'القطعة المحددة' in page.locator('.designer-form .designer-context').inner_text() and 'الميزانية المستهدفة' in page.locator('.designer-form .designer-context').inner_text()
    click(page,page.locator('#render-selected-detail'));dialog=page.locator('dialog.elka-image-presentation[open]');dialog.locator('.elka-image-presentation-render').wait_for(state='visible',timeout=60000)
    assert dialog.get_attribute('dir')=='rtl' and dialog.locator('.elka-image-presentation-stage').get_attribute('data-focus-id')==ident
    click(page,dialog.get_by_role('button',name='العودة إلى الاستوديو القابل للتعديل',exact=True))
    assert page.locator('#view-plan').get_attribute('aria-pressed')=='true'
    click(page,page.locator('#lang'))
    # Invalid focus cannot create a new WebGL context.
    count=page.evaluate('window.__glContexts.length')
    invalid=page.evaluate("""async p=>{const {renderDesignPreview}=await import('/preview.mjs');try{await renderDesignPreview(p,{view:'detail',focusId:'missing',width:480,height:320});return false}catch{return true}}""",budgeted['project'])
    assert invalid and page.evaluate('window.__glContexts.length')==count
    assert page.evaluate('window.__glContexts.every(c=>c.isContextLost())')
    assert page.locator('canvas').count()==canvas_count
    # Saved pose is view-only; budget remains across reload and undo/redo.
    page.reload(wait_until='domcontentloaded');click(page,page.locator('#resume-project'));assert r.base.save(page)==budgeted
    assert page.locator('#studio-budget').input_value()=='4000'
    choose(page,ident);assert page.locator('#operation-doors').input_value()=='0' and page.locator('#operation-drawers').input_value()=='0'
    click(page,page.locator('#undo'));undone=r.base.save(page);assert undone['project']==initial['project'] and undone['budget']==4000
    click(page,page.locator('#redo'));assert r.base.save(page)==budgeted
    # Clear target, no history or quote mutation.
    page.locator('#studio-budget').fill('');click(page,page.locator('#studio-budget-apply'))
    assert r.base.save(page)==cabinet
    print('PASS actual selected detail',quality,'isolated open/closed canonical furniture, exact PNG, budget/selected context, camera/plan return, AR, unchanged design/quote/BOM/history, reload closed, no canvas/context leaks')
 finally:
    ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
    b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
    run(b,origin);run(b,origin,True);b.close()
