"""Actual wardrobe-only mirrored sliding doors: validated model, moving fronts, estimate and history."""
import importlib.util,os,pathlib,sys,base64,math
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
spec=importlib.util.spec_from_file_location('detail',APP/'selected-detail-smoke.py')
d=importlib.util.module_from_spec(spec);spec.loader.exec_module(d)
r=d.r; i=d.i; click=d.click
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-sliding-wardrobe'));OUT.mkdir(exist_ok=True)
def review(page,project,ident,ops):
 return page.evaluate("""async v=>{const m=await import('/model.mjs'),o=await import('/cabinet-operation.mjs'),r=await import('/render.mjs'),p=v.project.pieces.find(x=>x.id===v.id);const view={focusId:v.id,operations:v.ops};return {errors:m.validate(v.project),quote:m.estimate(v.project),bom:m.bom(v.project),interior:m.interiorPlan(p),plan:o.cabinetOperationPlan(p,v.ops[v.id]??{}),closed:r.detailGeometry(v.project,{focusId:v.id}),opened:r.detailGeometry(v.project,view)}}""",{'project':project,'id':ident,'ops':ops})
def faceparts(faces,part):return [x for x in faces if x.get('part')==part]
def check_pose(value,part):
 assert not value['errors']
 assert value['plan']['doorMode']=='sliding'
 assert value['plan']['selectedDoorPart']==part
 assert len(value['plan']['doors'])==2 and not value['plan']['drawers']
 transforms=value['plan']['transforms'];assert transforms[part]['kind']=='slide'
 assert abs(transforms[part]['dx'])>0 and set(transforms)=={part},transforms
 before=value['closed']['faces'];after=value['opened']['faces']
 assert faceparts(before,part)!=faceparts(after,part)
 assert [f for f in before if f.get('part')!=part]==[f for f in after if f.get('part')!=part]
 # Sliding translation only, no hinge-induced change in depth or height.
 for a,b in zip(faceparts(before,part),faceparts(after,part)):
  for u,v in zip(a['vs'],b['vs']):
   assert math.isclose(v[0]-u[0],transforms[part]['dx'],abs_tol=1e-6)
   assert math.isclose(u[1],v[1],abs_tol=1e-6)
   assert math.isclose(u[2],v[2],abs_tol=1e-6)
 return transforms[part]['dx']
def run(browser,origin):
 ctx,page,external,errors,console=r.context_page(browser,origin,False,False,True)
 try:
  click(page,page.locator('[data-start=wardrobe]').first);page.locator('#catalog').wait_for(state='visible')
  initial=r.base.save(page);ident=next(x['id'] for x in initial['project']['pieces'] if x['type']=='wardrobe')
  d.choose(page,ident);i.set_config(page,'hinged',2,2,'short')
  drawers=r.base.save(page);assert drawers['project']!=initial['project']
  click(page,page.locator('[data-front-choice=sliding-mirror]'))
  assert page.locator('#interior-front').input_value()=='sliding-mirror'
  assert page.locator('.interior-front-conflict[data-error=true]').is_visible()
  assert page.locator('#interior-drawers').input_value()=='2','Changing front silently removes drawers'
  # Invalid combination must either reject apply or disable it, preserving exact saved state.
  q=page.locator('#interior-apply')
  if q.is_enabled():
   click(page,q)
   assert page.locator('.interior-status[data-error=true]').is_visible()
  assert r.base.save(page)==drawers,'Sliding front silently discarded drawers or committed invalid model'
  d.choose(page,ident)
  i.set_config(page,'sliding-mirror',2,0,'long')
  mirrored=r.base.save(page)
  p=next(x for x in mirrored['project']['pieces'] if x['id']==ident)
  assert p['interior']=={'front':'sliding-mirror','shelves':2,'drawers':0,'hanging':'long','panelMm':18}
  assert len(mirrored['history'])==len(drawers['history'])+1
  assert mirrored['history'][-1]==drawers['project']
  closed=review(page,mirrored['project'],ident,{})
  assert not closed['errors'] and closed['quote']['provisional']
  assert any(x['id']==ident and x['reason']=='SLIDING_FRONT_HARDWARE_AND_FINISH_UNQUOTED' for x in closed['quote']['unquotedFronts'])
  assert not any(x['id']==ident for x in closed['quote']['excludedItems'])
  assert closed['bom']['status']=='PRELIMINARY_NOT_FOR_PRODUCTION' and closed['bom']['nativeImportVerified'] is False
  assert any(x['id']==ident and ('SLID' in x['code'] or 'MIRROR' in x['code']) for x in closed['bom']['issues'])
  assert len([x for x in closed['interior']['boxes'] if x['part'].startswith('door-')])==2
  assert all(x['material']=='mirror' for x in closed['interior']['boxes'] if x['part'].startswith('door-'))
  assert page.locator('#operation-drawers').count()==0
  radios=page.locator('input[type=radio][data-operation-part]')
  assert radios.count()==2 and page.locator('[data-operation-part=door-1]').is_checked()
  # A generous budget still cannot claim complete budget fit with unquoted hardware/mirror.
  page.locator('#studio-budget').fill('100000');click(page,page.locator('#studio-budget-apply'))
  assert page.locator('#studio-budget-status').get_attribute('data-state')=='incomplete'
  assert 'cannot be confirmed' in page.locator('#studio-budget-status').inner_text()
  assert page.locator('#estimate [data-unquoted-fronts=true]').is_visible()
  budgeted=r.base.save(page);assert budgeted['project']==mirrored['project'] and budgeted['history']==mirrored['history']
  click(page,page.locator('#render-selected-detail'));dialog,img,stage=d.ready(page,'enhanced',ident)
  closedimage=img.get_attribute('src')
  (OUT/'closed.png').write_bytes(base64.b64decode(closedimage.split(',')[1]))
  click(page,dialog.get_by_role('button',name='Return to editable studio',exact=True))
  ops1={ident:{'door':1,'drawer':0,'doorParts':['door-1']}}
  click(page,page.locator('#open-doors'))
  assert page.locator('#operation-doors').input_value()=='100'
  full=review(page,mirrored['project'],ident,ops1);full_dx=check_pose(full,'door-1')
  # Half-open uses the real slider and canonical transform fraction.
  page.locator('#operation-doors').fill('50')
  page.wait_for_function("document.querySelector('#operation-doors').value==='50'")
  half=review(page,mirrored['project'],ident,{ident:{'door':.5,'drawer':0,'doorParts':['door-1']}})
  assert abs(check_pose(half,'door-1')-full_dx*.5)<1e-6
  click(page,page.locator('#open-doors'))
  click(page,page.locator('#render-selected-detail'));dialog,img,stage=d.ready(page,'enhanced',ident)
  open1=img.get_attribute('src');dims=img.evaluate('e=>[e.naturalWidth,e.naturalHeight]')
  assert open1!=closedimage and open1==d.expected(page,mirrored['project'],ident,ops1,width=dims[0],height=dims[1])['dataURL']
  (OUT/'left-open.png').write_bytes(base64.b64decode(open1.split(',')[1]))
  click(page,dialog.get_by_role('button',name='Return to editable studio',exact=True))
  page.locator('[data-operation-part=door-2]').check()
  assert not page.locator('[data-operation-part=door-1]').is_checked()
  if page.locator('#open-doors').is_enabled():click(page,page.locator('#open-doors'))
  ops2={ident:{'door':1,'drawer':0,'doorParts':['door-2']}}
  second=review(page,mirrored['project'],ident,ops2);assert check_pose(second,'door-2')*full_dx<0
  click(page,page.locator('#render-selected-detail'));dialog,img,stage=d.ready(page,'enhanced',ident)
  open2=img.get_attribute('src');assert open2!=open1 and open2!=closedimage
  assert open2==d.expected(page,mirrored['project'],ident,ops2,width=dims[0],height=dims[1])['dataURL']
  (OUT/'right-open.png').write_bytes(base64.b64decode(open2.split(',')[1]))
  click(page,dialog.get_by_role('button',name='Return to editable studio',exact=True))
  click(page,page.locator('#close-doors'));assert page.locator('#operation-doors').input_value()=='0'
  assert r.base.save(page)==budgeted
  assert review(page,mirrored['project'],ident,{})['quote']==closed['quote']
  assert review(page,mirrored['project'],ident,{})['bom']==closed['bom']
  click(page,page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='rtl'
  assert 'سح' in page.locator('#interior-front option:checked').inner_text() or 'منزلق' in page.locator('#interior-front option:checked').inner_text()
  click(page,page.locator('#lang'))
  click(page,page.locator('#undo'));assert r.base.save(page)['project']==drawers['project']
  click(page,page.locator('#redo'));assert r.base.save(page)==budgeted
  page.reload(wait_until='domcontentloaded');click(page,page.locator('#resume-project'));assert r.base.save(page)==budgeted
  d.choose(page,ident);assert page.locator('#operation-doors').input_value()=='0'
  assert page.locator('[data-operation-part=door-1]').is_checked()
  assert page.evaluate('window.__glContexts.every(c=>c.isContextLost())')
  print('PASS mirrored sliding wardrobe, reject drawers, single leaf radio, 50%/100% exact translations, exact isolated PNG, unquoted front/budget warning, immutable pose/quote/BOM/history, AR, save/reopen')
 finally:
  ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
  b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
  run(b,origin);b.close()
