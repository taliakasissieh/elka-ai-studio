"""Actual packaged optional tabletop staging in premium living/dining.
ELKA_TABLE_KIND=living|dining, ELKA_BROWSER=webkit, ELKA_FORCE_FALLBACK=1.
All furniture, dimensions, quote and BOM remain canonical; no external inference.
"""
import base64,importlib.util,json,os,pathlib,sys
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve();sys.argv=[sys.argv[0],str(SRC)]
spec=importlib.util.spec_from_file_location('detail',SRC/'selected-detail-smoke.py');d=importlib.util.module_from_spec(spec);spec.loader.exec_module(d);r=d.r;r.base.APP=DIST;click=d.click
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-tabletop-styling'));OUT.mkdir(exist_ok=True)
FALLBACK=os.getenv('ELKA_FORCE_FALLBACK')=='1';KIND=os.getenv('ELKA_TABLE_KIND','dining')
assert KIND in ('living','dining')
def store(name,data):(OUT/(name+'.png')).write_bytes(base64.b64decode(data.split(',')[1]))
def ready(p,styled,table,display):
 dlg=p.locator('dialog.elka-image-presentation[open]');im=dlg.locator('.elka-image-presentation-render');stage=dlg.locator('.elka-image-presentation-stage')
 p.wait_for_function("""v=>{const s=document.querySelector('dialog[open] .elka-image-presentation-stage');return s?.getAttribute('aria-busy')==='false'&&s.dataset.styled===String(v.styled)&&s.dataset.tableStyling===String(v.table)&&s.dataset.displayStyling===String(v.display)}""",arg={'styled':styled,'table':table,'display':display},timeout=60000)
 im.wait_for(state='visible',timeout=60000)
 assert stage.get_attribute('data-preview-quality')==('concept' if FALLBACK else 'enhanced')
 assert stage.get_attribute('data-storage-styling')=='false'
 return dlg,im,stage
def english(dlg,show):
 text=dlg.inner_text();assert ('Table settings and tabletop accessories are illustrative styling only' in text)==show
 if show:assert 'not included in the estimate or BOM' in text and 'not proof of seating capacity' in text
 return text
def ret(p,dlg,saved):
 click(p,dlg.get_by_role('button',name='Return to editable studio',exact=True));assert r.base.save(p)==saved
def run(b,origin):
 ctx,p,external,errors,console=r.context_page(b,origin,FALLBACK,False,True)
 try:
  room={'w':5000,'d':4200,'h':2700} if KIND=='living' else {'w':4500,'d':4500,'h':2700};choice='media' if KIND=='living' else 'service';price=6653.32 if KIND=='living' else 4816.96;count=9 if KIND=='living' else 10
  click(p,p.locator('#brief-start'));p.locator('#brief-kind').select_option(KIND)
  for a,key in [('width','w'),('depth','d'),('height','h')]:p.locator('#brief-'+a).fill(str(room[key]))
  p.locator('#brief-style').select_option('luxury');p.locator('#brief-budget').fill('')
  data=p.evaluate("""async v=>{const {planOptions}=await import('/planner.mjs'),m=await import('/model.mjs'),a=await import('/architectural-scene.mjs');const o=planOptions(v.brief).find(o=>o.id===v.choice);return {project:o.project,quote:m.estimate(o.project),bom:m.bom(o.project),issues:m.validate(o.project),tablePlan:a.tableStylingPlan(o.project)}}""",{'brief':dict(kind=KIND,style='luxury',**room),'choice':choice})
  assert not data['issues'] and data['quote']['total']==price and len(data['project']['pieces'])==count
  cabinets=[x for x in data['project']['pieces'] if x['type']=='display'];assert len(cabinets)==2
  table=next(x for x in data['project']['pieces'] if x['type']==('coffee-table' if KIND=='living' else 'dining-table'))
  if KIND=='dining':assert (table['w'],table['d'])==(2200,1100) and sum(x['type']=='chair' for x in data['project']['pieces'])==6
  else:assert (table['w'],table['d'])==(1400,650)
  assert len(data['tablePlan']['settings'])==(6 if KIND=='dining' else 0)
  assert len(data['tablePlan']['coffee'])==(1 if KIND=='living' else 0)
  assert len(data['tablePlan']['props'])==(31 if KIND=='dining' else 3)
  if KIND=='dining':assert len({s['chairId'] for s in data['tablePlan']['settings']})==6 and all(s['tableId']==table['id'] for s in data['tablePlan']['settings'])
  assert p.evaluate('window.__glContexts.length')==0
  click(p,p.locator('#brief-generate'));p.locator('.brief-card .brief-render img').wait_for(state='visible',timeout=60000)
  if p.locator('[data-option]').get_attribute('data-option')!=choice:
   click(p,p.locator('[data-select-option="'+choice+'"]'))
   p.wait_for_function("""id=>document.querySelector('[data-option]')?.dataset.option===id&&document.querySelector('.brief-card .brief-render img')?.complete""",arg=choice,timeout=60000)
   p.locator('.brief-card .brief-render img').wait_for(state='visible',timeout=60000)
  store(KIND+'-card',p.locator('.brief-card .brief-render img').get_attribute('src'))
  click(p,p.locator('[data-preview-option]'));dlg,im,stage=ready(p,not FALLBACK,not FALLBACK,not FALLBACK)
  actual=stage.get_attribute('data-actual-view');assert actual in (('perspective',) if FALLBACK else ('room','room-cutaway'))
  styled=im.get_attribute('src');store(KIND+'-styled',styled);(OUT/'styled-caption.txt').write_text(english(dlg,not FALLBACK))
  if not FALLBACK:
   meta=p.evaluate("async()=> (await import('/pbr.mjs')).lastPhotographicRenderInfo()")
   assert meta['tableStyling']=={'pieces':1,'objects':31 if KIND=='dining' else 3,'settings':6 if KIND=='dining' else 0,'coffeeTables':1 if KIND=='living' else 0} and meta['displayStyling']['pieces']==2,meta
   print(KIND,'Actual table diagnostic',json.dumps(meta['tableStyling']),'independent display',json.dumps(meta['displayStyling']),'view',actual,flush=True)
   dlg.locator('.elka-styling-toggle input').uncheck();dlg,im,stage=ready(p,False,False,False)
   pure=im.get_attribute('src');assert pure!=styled;store(KIND+'-pure',pure);english(dlg,False)
   for style,image in [(True,styled),(False,pure)]:
    exact=p.evaluate("""async v=>{const r=await import('/preview.mjs'),pbr=await import('/pbr.mjs');const result=await r.renderDesignPreview(v.p,{width:1400,height:900,view:'room',az:.58,el:.24,perspective:true,styled:v.styled});return {result,info:pbr.lastPhotographicRenderInfo()}}""",{'p':data['project'],'styled':style})
    assert exact['result']['dataURL']==image and exact['result']['tableStyling']==style and exact['result']['displayStyling']==style,exact['info']
    assert (exact['info']['tableStyling']['pieces']>0)==style
   # Isolate only new tabletop styling (not the existing room or cabinet display).
   independent=p.evaluate("""async q=>{const m=await import('/model.mjs'),r=await import('/preview.mjs'),b=await import('/pbr.mjs');const before=JSON.stringify([q,m.estimate(q),m.bom(q)]),opts={width:1400,height:900,view:'room',az:.58,el:.24,perspective:true,styled:true,tableStyling:false},result=await r.renderDesignPreview(q,opts);return {result,info:b.lastPhotographicRenderInfo(),same:before===JSON.stringify([q,m.estimate(q),m.bom(q)])}}""",data['project'])
   assert independent['same'] and independent['result']['quality']=='enhanced' and not independent['result']['tableStyling'] and independent['result']['displayStyling']
   assert independent['info']['displayStyling']['pieces']==2 and independent['info']['tableStyling']['pieces']==0
   assert independent['result']['dataURL']!=styled;store(KIND+'-table-only-off',independent['result']['dataURL'])
  click(p,dlg.get_by_role('button',name='Open editable design',exact=True));p.locator('#catalog').wait_for(state='visible')
  saved=r.base.save(p);assert saved['project']['pieces']==data['project']['pieces'] and saved['project']['room']==data['project']['room'] and not saved['history']
  verify=d.state(p,saved['project']);assert verify['quote']==data['quote'] and verify['bom']['panels']==data['bom']['panels']
  d.choose(p,table['id']);click(p,p.locator('#render-selected-detail'));dlg,im,stage=ready(p,False,False,False)
  assert stage.get_attribute('data-actual-view')=='detail';english(dlg,False);store('table-detail-empty',im.get_attribute('src'));ret(p,dlg,saved)
  d.choose(p,cabinets[0]['id']);click(p,p.locator('#open-doors'));assert p.locator('#operation-doors').input_value()=='100'
  click(p,p.locator('#render-current-room'));dlg,im,stage=ready(p,False,False,False);english(dlg,False)
  store(KIND+'-operated-empty',im.get_attribute('src'));ret(p,dlg,saved)
  click(p,p.locator('#close-doors'));assert p.locator('#operation-doors').input_value()=='0'
  click(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl'
  click(p,p.locator('#render-current-room'));dlg,im,stage=ready(p,not FALLBACK,not FALLBACK,not FALLBACK)
  ar=dlg.inner_text();assert ('تنسيق المائدة وإكسسوارات أسطح الطاولات للعرض التوضيحي فقط' in ar)==(not FALLBACK)
  (OUT/'arabic-caption.txt').write_text(ar);store(KIND+'-ar',im.get_attribute('src'))
  p.keyboard.press('Escape');dlg.wait_for(state='hidden');assert r.base.save(p)==saved
  click(p,p.locator('#lang'))
  if KIND=='dining' and not FALLBACK:
   # Rotating a real aligned chair away from the table must remove exactly
   # its own setting, not fabricate an arbitrary number of places.
   chairid=data['tablePlan']['settings'][0]['chairId'];chair=next(x for x in saved['project']['pieces'] if x['id']==chairid)
   d.choose(p,chairid);p.locator('#select-panel [data-field=rotation]').select_option(str((chair['rotation']+180)%360));click(p,p.locator('#apply-piece'))
   turned=r.base.save(p);assert turned['history'][-1]==saved['project']
   plan=p.evaluate("async q=>(await import('/architectural-scene.mjs')).tableStylingPlan(q)",turned['project'])
   assert len(plan['settings'])==5 and len(plan['props'])==26 and chairid not in [s['chairId'] for s in plan['settings']]
   assert d.state(p,turned['project'])['quote']==verify['quote']
   click(p,p.locator('#render-current-room'));dlg,im,stage=ready(p,True,True,True);english(dlg,True)
   diagnostic=p.evaluate("async()=> (await import('/pbr.mjs')).lastPhotographicRenderInfo()")
   assert diagnostic['tableStyling']=={'pieces':1,'objects':26,'settings':5,'coffeeTables':0},diagnostic
   print('Actual wrong-facing chair table diagnostics',json.dumps(diagnostic['tableStyling']),flush=True)
   store('dining-five-settings',im.get_attribute('src'));ret(p,dlg,turned)
   click(p,p.locator('#undo'));assert r.base.save(p)['project']==saved['project']
  # Real manual finish edit, not optional props: exact canonical transaction.
  d.choose(p,table['id']);finish='oak' if table['finish']!='oak' else 'walnut'
  p.locator('#select-panel [data-field=finish]').select_option(finish);click(p,p.locator('#apply-piece'))
  edited=r.base.save(p);assert edited['history'][-1]==saved['project'] and len(edited['history'])==1
  assert next(x for x in edited['project']['pieces'] if x['id']==table['id'])==dict(table,finish=finish)
  assert all(x==next(y for y in edited['project']['pieces'] if y['id']==x['id']) for x in saved['project']['pieces'] if x['id']!=table['id'])
  assert d.state(p,edited['project'])['quote']['total']!=verify['quote']['total']
  click(p,p.locator('#undo'));assert r.base.save(p)['project']==saved['project'];click(p,p.locator('#redo'));assert r.base.save(p)==edited
  p.reload(wait_until='domcontentloaded');click(p,p.locator('#resume-project'));assert r.base.save(p)==edited
  assert p.evaluate('window.__glContexts.every(c=>c.isContextLost())')
  print('PASS actual packaged '+KIND+' tabletop styled/pure/detailed, independent display, operation and fallback skips, EN/AR, exact same model/quote/BOM/history through views, actual finish edit/undo/redo/reopen. Fallback='+str(FALLBACK),flush=True)
 finally:ctx.close();assert not external and not errors,(external,errors)
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
  b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
