"""Actual local packaged glazing profile UI, real pane/door rendering, no live AI."""
import importlib.util,json,pathlib,sys,os
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('staging',SRC/'tabletop-styling-artifact.py')
a=importlib.util.module_from_spec(spec);spec.loader.exec_module(a)
r=a.r;d=a.d;click=a.click;store=a.store;OUT=a.OUT;FALLBACK=a.FALLBACK;KIND=os.getenv('ELKA_GLAZING_CASE','living')
assert KIND in ('living','dressing')
def details(p):
 if not p.locator('#workspace-details').is_visible():click(p,p.locator('#workspace-tab-details'))
 assert p.locator('#workspace-details').is_visible()
def design(p):
 if not p.locator('#workspace-design').is_visible():click(p,p.locator('#workspace-tab-design'))
 assert p.locator('#workspace-design').is_visible()
def choose(p,ident):
 design(p);d.choose(p,ident);details(p)
def run(b,origin):
 ctx,p,external,errors,console=r.context_page(b,origin,FALLBACK,False,True);quality='concept' if FALLBACK else 'enhanced';wardrobe=KIND=='dressing';typ='wardrobe' if wardrobe else 'display';choice='linear' if wardrobe else 'media';variant='soft-frosted' if wardrobe else 'bronze-smoked'
 try:
  click(p,p.locator('#brief-start'));p.locator('#brief-kind').select_option(KIND)
  for k,v in [('width',4000 if wardrobe else 5000),('depth',3300 if wardrobe else 4200),('height',2800 if wardrobe else 2700)]:p.locator('#brief-'+k).fill(str(v))
  p.locator('#brief-style').select_option('luxury');p.locator('#brief-budget').fill('10000')
  click(p,p.locator('#brief-generate'));p.locator('.brief-card .brief-render img').wait_for(state='visible',timeout=60000)
  if p.locator('[data-option]').get_attribute('data-option')!=choice:click(p,p.locator('[data-select-option='+choice+']'))
  p.wait_for_function("id=>document.querySelector('[data-option]')?.dataset.option===id&&document.querySelector('.brief-render img')?.complete",arg=choice,timeout=60000)
  click(p,p.locator('[data-option]'));p.locator('#workspace-design').wait_for(state='visible');p.locator('#viewport').wait_for(state='visible');p.evaluate('window.scrollTo(0,0)');p.screenshot(path=str(OUT/'populated-workspace.png'))
  saved=r.base.save(p);q=saved['project'];base=d.state(p,q);unit=next(x for x in q['pieces'] if x['type']==typ);ident=unit['id']
  assert base['quote']['total']==(4892.33 if wardrobe else 6653.32) and saved['budget']==10000
  assert 'glazingProfile' not in unit and unit['interior']['front']=='glass'
  choose(p,next(x['id'] for x in q['pieces'] if x['type']==('shelving' if wardrobe else 'sofa')));assert p.locator('#glazing-profile-controls').count()==0
  choose(p,ident);profile=p.locator('#glazing-profile');apply=p.locator('#glazing-profile-apply')
  assert profile.input_value()=='standard' and apply.is_disabled()
  def snap(label,project,ops={}):
   design(p);click(p,p.locator('#render-selected-detail'));dlg,img,stage=d.ready(p,quality,ident);data=img.get_attribute('src');dims=img.evaluate('e=>[e.naturalWidth,e.naturalHeight]')
   assert d.expected(p,project,ident,ops,width=dims[0],height=dims[1])['dataURL']==data
   assert ('Custom glass tint and treatment are illustrative' in dlg.inner_text())==any(x.get('glazingProfile') for x in project['pieces'])
   bounds=dlg.evaluate("""d=>{const a=d.querySelector('.elka-image-viewport').getBoundingClientRect(),b=d.querySelector('.elka-image-presentation-render').getBoundingClientRect(),z=d.getBoundingClientRect();return {viewportH:a.height,imageH:b.height,visibleH:Math.max(0,Math.min(a.bottom,b.bottom,z.bottom,innerHeight)-Math.max(a.top,b.top,z.top,0))}}""")
   assert bounds['viewportH']>=100 and bounds['imageH']>=100,bounds
   store(label,data);click(p,dlg.get_by_role('button',name='Return to editable studio',exact=True));details(p);return data
  def room(label):
   design(p);click(p,p.locator('#render-current-room'));dlg=p.locator('dialog.elka-image-presentation[open]');img=dlg.locator('.elka-image-presentation-render');img.wait_for(state='visible',timeout=60000);data=img.get_attribute('src');store(label,data)
   b=dlg.evaluate("""d=>{const a=d.querySelector('.elka-image-viewport').getBoundingClientRect(),b=d.querySelector('.elka-image-presentation-render').getBoundingClientRect(),z=d.getBoundingClientRect();return {viewportH:a.height,imageH:b.height,visibleH:Math.max(0,Math.min(a.bottom,b.bottom,z.bottom,innerHeight)-Math.max(a.top,b.top,z.top,0))}}""")
   assert b['visibleH']>=100,b
   (OUT/(label+'-bounds.json')).write_text(json.dumps(b));dlg.screenshot(path=str(OUT/(label+'-modal.png')))
   meta=p.evaluate("async()=> (await import('/pbr.mjs')).lastPhotographicRenderInfo()") if not FALLBACK else {}
   click(p,dlg.get_by_role('button',name='Return to editable studio',exact=True));details(p);return data,meta
  standard=snap('standard-detail',q);standardroom,standardmeta=room('standard-room');assert r.base.save(p)==saved
  profile.select_option(variant);assert apply.is_enabled() and r.base.save(p)==saved
  profile.select_option('standard');assert apply.is_disabled() and r.base.save(p)==saved
  profile.select_option(variant);click(p,apply);custom=r.base.save(p);cq=custom['project'];cs=d.state(p,cq)
  assert next(x for x in cq['pieces'] if x['id']==ident)==dict(unit,glazingProfile=variant)
  assert custom['history'][-1]==q and len(custom['history'])==len(saved['history'])+1 and cs['quote']['total']==base['quote']['total']
  assert cs['quote']['unquotedGlazingProfiles']==[{'id':ident,'type':typ,'glazingProfile':variant,'reason':'GLAZING_PROFILE_CONFIGURATION_UNQUOTED'}]
  assert next(x for x in cs['quote']['items'] if x['id']==ident)['glazingProfilePriceStatus']=='unquoted-glazing-profile'
  assert any(x['id']==ident and x['code']=='GLAZING_PROFILE_CONFIGURATION_TEMPLATE_REQUIRED' for x in cs['bom']['issues'])
  assert cs['bom']['panels']==base['bom']['panels'] and p.locator('[data-unquoted-glazing-profiles=true]').is_visible()
  assert p.locator('#studio-budget-status').get_attribute('data-state')=='incomplete'
  compare=p.locator('#finish-comparison');assert compare.is_visible();click(p,compare.locator(':scope > summary'));click(p,p.locator('#finish-compare-selected'))
  assert 'Selected cabinet glass finish and supplier fabrication unquoted' in compare.inner_text()
  assert r.base.save(p)==custom;click(p,compare.locator(':scope > summary'))
  assert p.locator('#plan [data-piece='+ident+']').get_attribute('data-glazing-profile')==variant
  assert p.locator('#plan [data-piece='+ident+'] [data-glazing-front=true]').get_attribute('stroke')==('#e2e6de' if wardrobe else '#8e7562')
  p.locator('#glazing-profile-controls').screenshot(path=str(OUT/'custom-controls.png'))
  customimg=snap('custom-detail',cq);customroom,custommeta=room('custom-room');assert customimg!=standard and r.base.save(p)==custom
  if FALLBACK:
   # The default native cutaway may show opaque cabinet backs. Compare actual
   # panes from the opposite model camera as well as isolated selected detail.
   alt=p.evaluate("""async v=>{const r=await import('/preview.mjs'),o={width:840,height:560,view:'perspective',az:3.72,el:.47,quality:'full'};return [await r.renderDesignPreview(v.old,o),await r.renderDesignPreview(v.q,o)]}""",{'old':q,'q':cq});assert alt[0]['quality']==alt[1]['quality']=='concept' and alt[0]['dataURL']!=alt[1]['dataURL']
   store('standard-opposite-room',alt[0]['dataURL']);store('custom-opposite-room',alt[1]['dataURL'])
  else:assert customroom!=standardroom
  # Exact canonical mesh and non-pane surfaces invariant; custom optical metadata belongs only to actual material5.
  geo=p.evaluate("""async v=>{const m=await import('/model.mjs'),r=await import('/render.mjs'),a=r.geometry(v.old,null,.58,{styledFurniture:false}),b=r.geometry(v.q,null,.58,{styledFurniture:false}),shape=f=>[f.vs,f.n,f.vn,f.edge,f.part,f.id,f.material],changed=a.map((x,i)=>[x,b[i]]).filter(([x,y])=>JSON.stringify(x)!==JSON.stringify(y));return{same:a.length===b.length&&a.every((x,i)=>JSON.stringify(shape(x))===JSON.stringify(shape(b[i]))),only:changed.every(([x,y])=>x.id===v.id&&x.material===5&&y.material===5&&y.glazing?.profile===v.variant),count:changed.length,plan:m.glazingProfilePlan(v.q.pieces.find(x=>x.id===v.id))}}""",{'old':q,'q':cq,'id':ident,'variant':variant})
  assert geo['same'] and geo['only'] and geo['count']>0 and geo['plan']['profile']==variant,geo
  if not FALLBACK:
   assert standardmeta['glazingProfiles']['panes']==0 and custommeta['glazingProfiles']=={'pieces':1,'panes':3 if wardrobe else 2,'bronzeSmoked':0 if wardrobe else 2,'softFrosted':3 if wardrobe else 0},custommeta
  (OUT/'glazing-geometry.json').write_text(json.dumps(geo,indent=2));(OUT/'room-metadata.json').write_text(json.dumps([standardmeta,custommeta],indent=2))
  design(p);click(p,p.locator('#open-doors'));ops={ident:{'door':1,'drawer':0}};opened=snap('custom-open',cq,ops);assert opened!=customimg and r.base.save(p)==custom
  if not FALLBACK: assert p.evaluate("async()=> (await import('/pbr.mjs')).lastPhotographicRenderInfo().glazingProfiles")['panes']==(3 if wardrobe else 2)
  design(p);click(p,p.locator('#close-doors'));details(p);assert r.base.save(p)==custom
  # Nonstandard panes must not silently disappear when changing to an incompatible front.
  assert p.locator('[data-glazing-reset-required=true]').is_visible()
  p.locator('#interior-front').select_option('hinged')
  if p.locator('#interior-apply').is_enabled():click(p,p.locator('#interior-apply'))
  assert r.base.save(p)==custom
  choose(p,ident);assert profile.input_value()==variant
  # Ordinary move/finish preserve manual glazing and the actual material price calculation.
  field='z' if wardrobe else 'x';p.locator('#select-panel [data-field='+field+']').fill(str(unit[field]+20));p.locator('#select-panel [data-field=finish]').select_option('oak');click(p,p.locator('#apply-piece'))
  edited=r.base.save(p);assert next(x for x in edited['project']['pieces'] if x['id']==ident)==dict(unit,glazingProfile=variant,finish='oak',**{field:unit[field]+20})
  assert edited['history'][-1]==cq and d.state(p,edited['project'])['quote']['total']!=base['quote']['total']
  click(p,p.locator('#undo'));assert r.base.save(p)['project']==cq;click(p,p.locator('#redo'));assert r.base.save(p)==edited
  click(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl' and p.locator('[data-unquoted-glazing-profiles=true]').is_visible()
  p.reload(wait_until='domcontentloaded');click(p,p.locator('#resume-project'));assert r.base.save(p)==edited
  choose(p,ident);assert profile.input_value()==variant;profile.select_option('standard');click(p,apply)
  restored=r.base.save(p);assert 'glazingProfile' not in next(x for x in restored['project']['pieces'] if x['id']==ident)
  assert not d.state(p,restored['project'])['quote'].get('unquotedGlazingProfiles')
  p.locator('#interior-front').select_option('hinged');click(p,p.locator('#interior-apply'));opaque=r.base.save(p)
  assert next(x for x in opaque['project']['pieces'] if x['id']==ident)['interior']['front']=='hinged' and p.locator('#glazing-profile-controls').count()==0
  # Custom roomy glass display duplicate preserves exact manual optical intent.
  click(p,p.locator('#lang'));click(p,p.locator('#home'));click(p,p.locator('[data-start=custom]').first);click(p,p.locator('#view-plan'))
  click(p,p.locator('#studio-library'));assert p.locator('#catalog').is_visible();p.locator('#search').fill('display');click(p,p.locator('#catalog [data-add=display]'));p.locator('#plan').scroll_into_view_if_needed()
  xy=p.evaluate("""()=>{const s=document.querySelector('#plan'),p=s.createSVGPoint();p.x=500;p.y=210;const q=p.matrixTransform(s.getScreenCTM());return [q.x,q.y]}""");p.touchscreen.tap(*xy)
  c=r.base.save(p);assert len(c['project']['pieces'])==1;sid=c['project']['pieces'][0]['id'];choose(p,sid)
  profile.select_option(variant);click(p,apply);one=r.base.save(p);click(p,p.locator('#duplicate-piece'));dupe=r.base.save(p)
  assert len(dupe['project']['pieces'])==2 and len(dupe['history'])==len(one['history'])+1
  assert all(x['glazingProfile']==variant for x in dupe['project']['pieces']) and len(d.state(p,dupe['project'])['quote']['unquotedGlazingProfiles'])==2
  click(p,p.locator('#undo'));assert r.base.save(p)['project']==one['project'];click(p,p.locator('#redo'));assert r.base.save(p)==dupe
  assert p.evaluate('window.__glContexts.every(c=>c.isContextLost())')
  print('PASS actual packaged glazing '+KIND+' '+variant+' '+quality+'; actual pane-only optics, detail/room/open, mobile image visible, unquoted/BOM, incompatible rollback/reset, finish/move/duplicate/undo/AR/reopen',flush=True)
 finally:ctx.close();assert not errors and not external,(errors,external)
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as pw:
  browser=pw.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(browser,origin)
  finally:browser.close()
