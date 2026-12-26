"""Actual packaged vanity drawer motion, hollow bodies, warnings and saved project.
Usage: python vanity-drawer-artifact.py [dist-directory]
Set ELKA_BROWSER=webkit for tablet WebKit. No external providers or remote changes.
"""
import base64,importlib.util,json,math,os,pathlib,sys
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
sys.argv=[sys.argv[0],str(SRC)]
spec=importlib.util.spec_from_file_location('detail',SRC/'selected-detail-smoke.py')
d=importlib.util.module_from_spec(spec);spec.loader.exec_module(d);r=d.r;r.base.APP=DIST;click=d.click
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-vanity-drawer'));OUT.mkdir(exist_ok=True)
PARTS=[f'vanity-drawer-body-{j}' for j in range(3)]
MAX_TRAVEL=306.6375
OBSTRUCTED_TRAVEL=240.3875
def state(page,project,ident,ops):
 return page.evaluate("""async v=>{const m=await import('/model.mjs'),c=await import('/cabinet-operation.mjs'),r=await import('/render.mjs');const p=v.project.pieces.find(p=>p.id===v.id),o={focusId:v.id,operations:v.ops};return {p,plan:m.vanityConceptPlan(p),quote:m.estimate(v.project),bom:m.bom(v.project),issues:m.validate(v.project),operation:c.cabinetOperationPlan(p,v.ops[v.id]??{}),clearance:c.cabinetOperationClearance(v.project,v.id,v.ops[v.id]??{}),closed:r.detailGeometry(v.project,{focusId:v.id}).faces,opened:r.detailGeometry(v.project,o).faces}}""",{'project':project,'id':ident,'ops':ops})
def pose(id,amount,parts=None):
 return {id:{'door':0,'drawer':amount,**({'drawerParts':parts} if parts is not None else {})}}
def assert_transform(val,amount,parts):
 assert not val['issues'];assert val['plan']['visualOnly'] and not val['plan']['issues']
 assert len(val['plan']['drawers'])==3 and val['operation']['conceptAssembly']
 assert not val['operation']['doors'] and len(val['operation']['drawers'])==3
 moves=val['operation']['transforms'];expected={}
 for drawer in val['plan']['drawers']:
  if drawer['part'] in parts and amount:
   expected[drawer['part']]={'kind':'translate','dz':drawer['maxExtensionMm']*amount};expected[drawer['frontPart']]=expected[drawer['part']]
 assert moves==expected
 # Actual five hollow side/back/front/bottom wall boxes (six faces each)
 # and separate external front. No top face covering the drawer opening.
 for part in PARTS:
  boxes=[f for f in val['closed'] if f.get('part')==part];assert len(boxes)==30,(part,len(boxes))
  front='vanity-drawer-'+part.rsplit('-',1)[1]
  assert len([f for f in val['closed'] if f.get('part')==front])==6
  body=next(b for b in val['plan']['boxes'] if b['part']==part);assert body['material']=='drawer' and 0<body['wallMm']<min(body['w'],body['d'],body['h'])/2
  top_y=max(v[1] for f in boxes for v in f['vs'])
  lip=[f for f in boxes if all(math.isclose(v[1],top_y,abs_tol=1e-6) for v in f['vs'])]
  assert len(lip)==4,(part,len(lip))
  area=sum((max(v[0] for v in f['vs'])-min(v[0] for v in f['vs']))*(max(v[2] for v in f['vs'])-min(v[2] for v in f['vs'])) for f in lip)
  assert 0<area<body['w']*body['d']*.35,'A flat top obscures the real hollow volume'
 assert [f for f in val['closed'] if f.get('part') not in expected]==[f for f in val['opened'] if f.get('part') not in expected]
 mirrors=[f for f in val['closed'] if f.get('part')=='vanity-mirror'];assert mirrors and all(f['material']==10 for f in mirrors)
 assert mirrors==[f for f in val['opened'] if f.get('part')=='vanity-mirror'] and 'vanity-mirror' not in moves
 angle=math.radians(val['p']['rotation'])
 for part,t in expected.items():
  before=[f for f in val['closed'] if f.get('part')==part]
  after=[f for f in val['opened'] if f.get('part')==part];assert len(before)==len(after)
  for a,b in zip(before,after):
   for x,y in zip(a['vs'],b['vs']):
    assert math.isclose(y[0]-x[0],math.sin(angle)*t['dz'],abs_tol=1e-6)
    assert math.isclose(y[1],x[1],abs_tol=1e-6)
    assert math.isclose(y[2]-x[2],math.cos(angle)*t['dz'],abs_tol=1e-6)
 return val
def snapshot(page,ident,name,project,ops):
 click(page,page.locator('#render-selected-detail'));dlg,img,stage=d.ready(page,'concept' if os.getenv('ELKA_FORCE_FALLBACK')=='1' else 'enhanced',ident)
 data=img.get_attribute('src');dims=img.evaluate('e=>[e.naturalWidth,e.naturalHeight]')
 assert data==d.expected(page,project,ident,ops,width=dims[0],height=dims[1])['dataURL']
 (OUT/(name+'.png')).write_bytes(base64.b64decode(data.split(',')[1]))
 (OUT/(name+'-caption.txt')).write_text(dlg.inner_text())
 click(page,dlg.get_by_role('button',name='Return to editable studio',exact=True))
 return data
def edit_fields(page,ident,patch):
 d.choose(page,ident)
 for key,value in patch.items():
  loc=page.locator(f'#select-panel [data-field={key}]')
  if key in ('finish','rotation'):loc.select_option(str(value))
  else:loc.fill(str(value))
 click(page,page.locator('#apply-piece'))
 return r.base.save(page)
def check_parts(page,parts):
 for part in PARTS:
  box=page.locator(f'[data-operation-part="{part}"]')
  box.check() if part in parts else box.uncheck()
  assert box.is_checked()==(part in parts)
def run(b,origin):
 ctx,page,external,errors,console=r.context_page(b,origin,os.getenv('ELKA_FORCE_FALLBACK')=='1',False,True)
 try:
  click(page,page.locator('[data-start=custom]').first);page.locator('#catalog').wait_for(state='visible')
  for typ in ('vanity','display'):
   page.locator('#search').fill(typ);click(page,page.locator(f'#catalog [data-add="{typ}"]'));click(page,page.locator('#quick-place'))
  built=r.base.save(page);ident=next(p['id'] for p in built['project']['pieces'] if p['type']=='vanity');shelf=next(p['id'] for p in built['project']['pieces'] if p['type']=='display')
  edit_fields(page,shelf,{'x':1800,'z':0,'rotation':0})
  initial=edit_fields(page,ident,{'x':0,'z':0,'rotation':0})
  assert len(initial['project']['pieces'])==2
  prior_history=len(initial['history'])
  d.choose(page,ident);assert page.locator('#operation-doors').count()==0 and page.locator('#operation-drawers').input_value()=='0'
  assert page.locator('[data-operation-part]').count()==3
  assert 'Open vanity drawers' in page.locator('#operation-controls').inner_text()
  assert all(label in page.locator('#operation-controls').inner_text() for label in ('Bottom drawer','Middle drawer','Top drawer'))
  assert 'full modeled travel' in page.locator('#operation-controls').inner_text()
  base=assert_transform(state(page,initial['project'],ident,{}),0,[])
  assert all(math.isclose(x['maxExtensionMm'],MAX_TRAVEL,abs_tol=1e-8) for x in base['plan']['drawers'])
  assert not base['clearance']['warnings']
  assert base['bom']['status']=='PRELIMINARY_NOT_FOR_PRODUCTION'
  assert any(x['id']==ident and x['code']=='ASSEMBLY_TEMPLATE_REQUIRED' for x in base['bom']['issues'])
  assert not any(x['pieceId']==ident for x in base['bom']['panels'])
  closed=snapshot(page,ident,'vanity-closed',initial['project'],{})
  check_parts(page,[PARTS[2]])
  click(page,page.locator('#half-drawers'))
  assert page.locator('#operation-drawers').input_value()=='50'
  hp=assert_transform(state(page,initial['project'],ident,pose(ident,.5,[PARTS[2]])),.5,[PARTS[2]])
  assert not hp['clearance']['warnings']
  half=snapshot(page,ident,'vanity-top-half',initial['project'],pose(ident,.5,[PARTS[2]]))
  click(page,page.locator('#open-drawers'));assert page.locator('#operation-drawers').input_value()=='100'
  one=assert_transform(state(page,initial['project'],ident,pose(ident,1,[PARTS[2]])),1,[PARTS[2]])
  assert not one['clearance']['warnings']
  single=snapshot(page,ident,'vanity-top-open',initial['project'],pose(ident,1,[PARTS[2]]))
  click(page,page.locator('#close-drawers'));check_parts(page,[PARTS[0]])
  click(page,page.locator('#half-drawers'));assert page.locator('#operation-drawers').input_value()=='50'
  lh=assert_transform(state(page,initial['project'],ident,pose(ident,.5,[PARTS[0]])),.5,[PARTS[0]])
  assert not lh['clearance']['warnings']
  bottom_half=snapshot(page,ident,'vanity-bottom-half',initial['project'],pose(ident,.5,[PARTS[0]]))
  click(page,page.locator('#open-drawers'));assert page.locator('#operation-drawers').input_value()=='100'
  bottom=snapshot(page,ident,'vanity-bottom-open',initial['project'],pose(ident,1,[PARTS[0]]))
  click(page,page.locator('#close-drawers'));check_parts(page,[PARTS[1]])
  click(page,page.locator('#half-drawers'));assert page.locator('#operation-drawers').input_value()=='50'
  assert_transform(state(page,initial['project'],ident,pose(ident,.5,[PARTS[1]])),.5,[PARTS[1]])
  middle_half=snapshot(page,ident,'vanity-middle-half',initial['project'],pose(ident,.5,[PARTS[1]]))
  click(page,page.locator('#open-drawers'));assert page.locator('#operation-drawers').input_value()=='100'
  assert_transform(state(page,initial['project'],ident,pose(ident,1,[PARTS[1]])),1,[PARTS[1]])
  middle=snapshot(page,ident,'vanity-middle-open',initial['project'],pose(ident,1,[PARTS[1]]))
  # All shortcut must select all actual drawers, even if only middle was selected.
  click(page,page.locator('#all-drawers'));assert page.locator('#operation-drawers').input_value()=='100'
  assert all(page.locator(f'[data-operation-part="{part}"]').is_checked() for part in PARTS)
  allop=assert_transform(state(page,initial['project'],ident,pose(ident,1)),1,PARTS)
  assert not allop['clearance']['warnings']
  opened=snapshot(page,ident,'vanity-all-open',initial['project'],pose(ident,1))
  assert len({closed,half,single,bottom_half,bottom,middle_half,middle,opened})==8
  assert r.base.save(page)==initial and d.state(page,initial['project'])==d.state(page,r.base.save(page)['project'])
  click(page,page.locator('#close-drawers'));assert page.locator('#operation-drawers').input_value()=='0'
  assert snapshot(page,ident,'vanity-restored',initial['project'],{})==closed
  # A real adjacent cabinet positioned beyond the closed vanity, but inside the
  # requested drawer sweep: user sees warning, not a geometry/price edit.
  blocked=edit_fields(page,shelf,{'x':0,'z':560});assert blocked['history'][-1]==initial['project']
  d.choose(page,ident);click(page,page.locator('#open-drawers'))
  bad=assert_transform(state(page,blocked['project'],ident,pose(ident,1)),1,PARTS)
  warnings=bad['clearance']['warnings']
  assert len(warnings)==3 and all(w['code']=='POSSIBLE_NEIGHBOR_SWEEP' and w['targetId']==shelf and math.isclose(w['obstructedTravelMm'],OBSTRUCTED_TRAVEL,abs_tol=1e-6) for w in warnings),warnings
  assert page.locator('.operation-advisory').get_attribute('data-warning')=='true'
  assert page.locator('.operation-warning-details li').count()==3
  assert all(label in page.locator('.operation-warning-details').inner_text() for label in ('Bottom drawer','Middle drawer','Top drawer'))
  assert 'Possible modeled obstruction' in page.locator('.operation-advisory').inner_text()
  (OUT/'vanity-obstruction.txt').write_text(page.locator('#operation-controls').inner_text())
  assert r.base.save(page)==blocked and bad['quote']['total']==base['quote']['total']
  # Actual rotation/move in roomy valid location; visual transform is rotated,
  # not wrongly translating along world Z. Real edit adds one history entry.
  rotated=edit_fields(page,ident,{'x':2600,'z':400,'rotation':90})
  assert rotated['history'][-1]==blocked['project'] and len(rotated['history'])==prior_history+2
  assert rotated['project']!=blocked['project']
  d.choose(page,ident);assert page.locator('#operation-drawers').input_value()=='0'
  check_parts(page,[PARTS[0]]);click(page,page.locator('#open-drawers'))
  rot=assert_transform(state(page,rotated['project'],ident,pose(ident,1,[PARTS[0]])),1,[PARTS[0]])
  assert not rot['clearance']['warnings'] and rot['p']['rotation']==90
  snapshot(page,ident,'vanity-rotated-single-open',rotated['project'],pose(ident,1,[PARTS[0]]))
  assert r.base.save(page)==rotated and rot['quote']['total']==base['quote']['total']
  # EN/AR and saved model never persist visualization motion state.
  click(page,page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='rtl'
  assert page.locator('#operation-drawers').input_value()=='100'
  assert any('\u0600'<=c<='\u06ff' for c in page.locator('#operation-controls').inner_text())
  assert r.base.save(page)==rotated
  page.reload(wait_until='domcontentloaded');click(page,page.locator('#resume-project'));assert r.base.save(page)==rotated
  d.choose(page,ident);assert page.locator('#operation-drawers').input_value()=='0'
  click(page,page.locator('#undo'));assert r.base.save(page)['project']==blocked['project']
  click(page,page.locator('#redo'));assert r.base.save(page)==rotated
  # Valid smaller decorative vanity must never expose fictitious drawers.
  click(page,page.locator('#lang'))
  tiny=edit_fields(page,ident,{'w':400,'d':200,'h':800})
  assert tiny['project']!=rotated['project'] and tiny['history'][-1]==rotated['project']
  d.choose(page,ident);assert page.locator('#operation-drawers').count()==0
  assert 'smaller model remains closed' in page.locator('#operation-controls').inner_text()
  tc=state(page,tiny['project'],ident,{})
  assert not tc['issues'] and not tc['operation']['supported'] and not tc['operation']['drawers']
  click(page,page.locator('#undo'));restored=r.base.save(page);assert restored['project']==rotated['project'] and restored['history']==rotated['history']
  assert page.evaluate('window.__glContexts.every(c=>c.isContextLost())')
  print('PASS vanity true hollow drawer motion: selected/half/all/closed, exact UI PNG & canonical transforms, actual warning, rotated view, immutable quote/BOM/history, AR saved closed + undo/redo',flush=True)
 finally:
  ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
  b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
  run(b,origin);b.close()
