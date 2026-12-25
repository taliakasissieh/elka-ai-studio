"""Exact packaged UI editable vertical LED intent, geometry, quote/BOM, and history."""
import base64,importlib.util,json,os,pathlib,sys
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent; DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
sys.argv=[sys.argv[0],str(SRC),*sys.argv[2:]]
spec=importlib.util.spec_from_file_location('detail',SRC/'selected-detail-smoke.py')
d=importlib.util.module_from_spec(spec);spec.loader.exec_module(d);r=d.r;r.base.APP=DIST;i=d.i;click=d.click
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-v020-lighting'));OUT.mkdir(exist_ok=True)
def inspect(page,project,ident):
 return page.evaluate("""async v=>{const m=await import('/model.mjs'),r=await import('/render.mjs');const p=v.project.pieces.find(x=>x.id===v.id),before=JSON.stringify(v.project),light=m.lightingPlan(p),g=r.geometry(v.project,null,.58),q=m.estimate(v.project),bom=m.bom(v.project);return {p,light,quote:q,bom,issues:m.validate(v.project),faces:g.filter(f=>f.id===v.id),same:before===JSON.stringify(v.project)}}""",{'project':project,'id':ident})
def snap(page,ident,name,project,ops):
 click(page,page.locator('#render-selected-detail'));dlg,img,stage=d.ready(page,'enhanced',ident)
 data=img.get_attribute('src');dims=img.evaluate('e=>[e.naturalWidth,e.naturalHeight]')
 assert data==d.expected(page,project,ident,ops,width=dims[0],height=dims[1])['dataURL']
 (OUT/(name+'.png')).write_bytes(base64.b64decode(data.split(',')[1]))
 (OUT/(name+'-modal-caption.txt')).write_text(dlg.inner_text())
 click(page,dlg.get_by_role('button',name='Return to editable studio',exact=True))
 return data
def run(b,origin):
 ctx,page,external,errors,console=r.context_page(b,origin,False,False,True)
 try:
  click(page,page.locator('[data-start=wardrobe]').first);page.locator('#catalog').wait_for(state='visible')
  original=r.base.save(page);ident=next(p['id'] for p in original['project']['pieces'] if p['type']=='wardrobe')
  d.choose(page,ident);i.set_config(page,'glass',2,0,'long')
  pre=r.base.save(page);base=inspect(page,pre['project'],ident)
  assert base['light'] is None and not base['quote'].get('unquotedLighting')
  page.locator('#studio-budget').fill('100000');click(page,page.locator('#studio-budget-apply'))
  assert page.locator('#studio-budget-status').get_attribute('data-state')=='within'
  before=r.base.save(page)
  unlit=snap(page,ident,'unlit',before['project'],{})
  page.locator('#interior-lighting').select_option('vertical-led')
  assert page.locator('.interior-lighting-notice').is_visible()
  assert r.base.save(page)==before,'LED draft committed before Apply'
  click(page,page.locator('#interior-apply'));lit=r.base.save(page)
  check=inspect(page,lit['project'],ident)
  assert check['same'] and not check['issues'] and check['p']['lighting']=='vertical-led'
  assert check['p']['interior']==base['p']['interior']
  assert lit['history'][-1]==before['project'] and len(lit['history'])==len(before['history'])+1
  assert check['quote']['total']==base['quote']['total']
  assert check['quote']['unquotedLighting']==[{'id':ident,'type':'wardrobe','lighting':'vertical-led','reason':'LED_AND_INSTALLATION_UNQUOTED'}]
  assert page.locator('#estimate [data-unquoted-lighting=true]').is_visible()
  assert page.locator('#studio-budget-status').get_attribute('data-state')=='incomplete'
  light=check['light'];assert light['visualOnly'] and light['kelvin']==3000 and len(light['segments'])>=4
  assert {s['side'] for s in light['segments']}=={'left','right'}
  assert all(s['y1']>s['y0'] and s['widthMm']==8 for s in light['segments'])
  assert any(x['id']==ident and x['code']=='LIGHTING_ELECTRICAL_TEMPLATE_REQUIRED' for x in check['bom']['issues'])
  assert check['bom']['panels']==base['bom']['panels'] and check['bom']['status']=='PRELIMINARY_NOT_FOR_PRODUCTION'
  assert next(p['lighting'] for p in check['bom']['pieces'] if p['id']==ident)==light
  parts={f.get('part') for f in check['faces']}
  assert {s['part'] for s in light['segments']}<=parts,(light,parts)
  assert [f for f in check['faces'] if f.get('part') not in {s['part'] for s in light['segments']}]==base['faces']
  on=snap(page,ident,'lit',lit['project'],{});assert on!=unlit
  meta=page.evaluate("async()=> (await import('/pbr.mjs')).lastPhotographicRenderInfo()")
  assert meta['cabinetLighting']=={'requested':1,'visible':1,'illuminated':1,'mode':'surface-lines+local-diffuse'},meta
  # Closed opaque cabinet should not illuminate its exterior; verify actual diagnostics.
  opaque=page.evaluate("""async v=>{const m=await import('/model.mjs'),p=await import('/pbr.mjs'),r=await import('/preview.mjs');const q=m.applyEdit(v.project,{op:'update',id:v.id,patch:{interior:{front:'hinged'}}});const off=m.applyEdit(q,{op:'update',id:v.id,patch:{lighting:'none'}});const opts={view:'detail',focusId:v.id,width:480,height:620,quality:'full'};const closed=await r.renderDesignPreview(q,opts),closedInfo=p.lastPhotographicRenderInfo(),unlit=await r.renderDesignPreview(off,opts);const opened=await r.renderDesignPreview(q,{...opts,operations:{[v.id]:{door:1,drawer:0}}}),openInfo=p.lastPhotographicRenderInfo();return {closed,closedInfo,unlit,opened,openInfo}}""",{'project':lit['project'],'id':ident})
  assert opaque['closedInfo']['cabinetLighting']['visible']==0 and opaque['closedInfo']['cabinetLighting']['illuminated']==0
  assert opaque['openInfo']['cabinetLighting']['illuminated']==1
  assert opaque['closed']['quality']==opaque['opened']['quality']=='enhanced'
  assert opaque['opened']['dataURL']!=opaque['closed']['dataURL']
  for key in ['closed','opened']: (OUT/('opaque-'+key+'.png')).write_bytes(base64.b64decode(opaque[key]['dataURL'].split(',')[1]))
  print('Opaque closed/open metadata',opaque['closedInfo']['cabinetLighting'],opaque['openInfo']['cabinetLighting'],flush=True)
  click(page,page.locator('#open-doors'));ops={ident:{'door':1,'drawer':0}}
  opened=snap(page,ident,'lit-open',lit['project'],ops);assert opened!=on
  assert r.base.save(page)==lit
  click(page,page.locator('#close-doors'))
  # Incompatible drawers must not silently remove lighting or mutate model.
  page.locator('#interior-drawers').fill('1');page.locator('#interior-drawers').press('Tab')
  assert page.locator('#interior-lighting').input_value()=='vertical-led'
  assert page.locator('.interior-lighting-conflict[data-error=true]').is_visible()
  if page.locator('#interior-apply').is_enabled():click(page,page.locator('#interior-apply'))
  assert r.base.save(page)==lit
  # Explicitly turn off LED and add drawer in one validated revision.
  page.locator('#interior-lighting').select_option('none')
  click(page,page.locator('#interior-apply'));nolight=r.base.save(page)
  off=inspect(page,nolight['project'],ident)
  assert off['p'].get('lighting','none')=='none' and off['p']['interior']['drawers']==1
  assert off['light'] is None and not off['quote'].get('unquotedLighting')
  assert nolight['history'][-1]==lit['project']
  click(page,page.locator('#undo'));assert r.base.save(page)['project']==lit['project']
  click(page,page.locator('#redo'));assert r.base.save(page)['project']==nolight['project']
  click(page,page.locator('#undo'));again=r.base.save(page);assert again['project']==lit['project']
  click(page,page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='rtl'
  assert 'LED' in page.locator('#estimate [data-unquoted-lighting=true]').inner_text()
  assert page.locator('#studio-budget-status').get_attribute('data-state')=='incomplete'
  page.reload(wait_until='domcontentloaded');click(page,page.locator('#resume-project'));assert r.base.save(page)==again
  d.choose(page,ident);assert page.locator('#interior-lighting').input_value()=='vertical-led'
  assert page.locator('#operation-doors').input_value()=='0'
  assert page.evaluate('window.__glContexts.every(c=>c.isContextLost())')
  # A fresh unsupported furniture has no lighting control.
  click(page,page.locator('#home'));click(page,page.locator('[data-start=living]').first)
  page.locator('#catalog').wait_for(state='visible')
  living=r.base.save(page);sofa=next(p for p in living['project']['pieces'] if p['type']=='sofa')
  d.choose(page,sofa['id']);assert page.locator('#interior-lighting').count()==0
  print('PASS packaged editable LED intent, actual geometry',len(light['segments']),'segments + real lit/open PNG, no phantom panels, unquoted budget, incompatible rollback/explicit disable, history/reopen/AR',flush=True)
 finally:
  ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
  b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
  run(b,origin);b.close()
