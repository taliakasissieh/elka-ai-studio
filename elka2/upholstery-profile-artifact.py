"""Actual packaged upholstery palettes independent of wood/geometry, no provider."""
import importlib.util,json,pathlib,sys,os
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('staging',SRC/'tabletop-styling-artifact.py')
a=importlib.util.module_from_spec(spec);spec.loader.exec_module(a)
r=a.r;d=a.d;click=a.click;store=a.store;OUT=a.OUT;FALLBACK=a.FALLBACK;CHOICE=os.getenv('ELKA_UPHOLSTERY_CASE','media')
assert CHOICE in ('media','corner')
def run(b,origin):
 ctx,p,external,errors,console=r.context_page(b,origin,FALLBACK,False,True);quality='concept' if FALLBACK else 'enhanced';sectional=CHOICE=='corner';type_='sectional' if sectional else 'sofa'
 try:
  click(p,p.locator('#brief-start'));p.locator('#brief-kind').select_option('living')
  for k,v in [('width',5000),('depth',4200),('height',2700)]:p.locator('#brief-'+k).fill(str(v))
  p.locator('#brief-style').select_option('luxury');p.locator('#brief-budget').fill('10000')
  click(p,p.locator('#brief-generate'));p.locator('.brief-card .brief-render img').wait_for(state='visible',timeout=60000)
  if p.locator('[data-option]').get_attribute('data-option')!=CHOICE:click(p,p.locator('[data-select-option='+CHOICE+']'))
  p.wait_for_function("id=>document.querySelector('[data-option]')?.dataset.option===id&&document.querySelector('.brief-render img')?.complete",arg=CHOICE,timeout=60000)
  click(p,p.locator('[data-option]'));p.locator('#catalog').wait_for(state='visible')
  original=r.base.save(p);q=original['project'];state=d.state(p,q);seat=next(x for x in q['pieces'] if x['type']==type_);ident=seat['id']
  assert state['quote']['total']==(6827.96 if sectional else 6653.32) and original['budget']==10000
  assert 'upholsteryProfile' not in seat and not state['quote'].get('unquotedUpholsteryProfiles')
  d.choose(p,next(x['id'] for x in q['pieces'] if x['type']=='coffee-table'));assert p.locator('#upholstery-profile-controls').count()==0
  d.choose(p,ident)
  if sectional:
   p.locator('#sectional-hand').select_option('right');click(p,p.locator('#sectional-hand-apply'));original=r.base.save(p);q=original['project'];state=d.state(p,q);seat=next(x for x in q['pieces'] if x['id']==ident);assert seat['sectionalHand']=='right'
  profile=p.locator('#upholstery-profile');apply=p.locator('#upholstery-profile-apply')
  assert profile.input_value()=='standard' and apply.is_disabled()
  def detail(label,project,id_=ident):
   d.choose(p,id_);click(p,p.locator('#render-selected-detail'));dlg,im,stage=d.ready(p,quality,id_);source=im.get_attribute('src');sz=im.evaluate('e=>[e.naturalWidth,e.naturalHeight]')
   assert d.expected(p,project,id_,{},width=sz[0],height=sz[1])['dataURL']==source
   store(label,source);click(p,dlg.get_by_role('button',name='Return to editable studio',exact=True));return source
  def room(label):
   click(p,p.locator('#render-current-room'));dlg,im,stage=a.ready(p,not FALLBACK,not FALLBACK,not FALLBACK)
   source=im.get_attribute('src');store(label,source);meta=p.evaluate("async()=> (await import('/pbr.mjs')).lastPhotographicRenderInfo()") if not FALLBACK else {}
   click(p,dlg.get_by_role('button',name='Return to editable studio',exact=True));return source,meta
  old_detail=detail('standard-detail',q);old_room,old_meta=room('standard-room');assert r.base.save(p)==original
  profile.select_option('linen-charcoal');assert apply.is_enabled();assert r.base.save(p)==original
  profile.select_option('standard');assert apply.is_disabled() and r.base.save(p)==original
  profile.select_option('linen-charcoal');click(p,apply);fabric=r.base.save(p);fq=fabric['project'];fs=d.state(p,fq)
  assert next(x for x in fq['pieces'] if x['id']==ident)==dict(seat,upholsteryProfile='linen-charcoal')
  assert fabric['history'][-1]==q and len(fabric['history'])==len(original['history'])+1
  assert fs['quote']['total']==state['quote']['total'] and fs['bom']['panels']==state['bom']['panels']
  assert fs['quote']['unquotedUpholsteryProfiles']==[{'id':ident,'type':type_,'upholsteryProfile':'linen-charcoal','reason':'UPHOLSTERY_PROFILE_CONFIGURATION_UNQUOTED'}]
  assert next(x for x in fs['quote']['items'] if x['id']==ident)['upholsteryProfilePriceStatus']=='unquoted-upholstery-profile'
  assert any(x['id']==ident and x['code']=='UPHOLSTERY_PROFILE_CONFIGURATION_TEMPLATE_REQUIRED' for x in fs['bom']['issues'])
  assert p.locator('[data-unquoted-upholstery-profiles=true]').is_visible() and p.locator('#studio-budget-status').get_attribute('data-state')=='incomplete'
  p.locator('#upholstery-profile-controls').screenshot(path=str(OUT/'charcoal-controls.png'))
  glyph=p.locator('#plan [data-piece='+ident+']');assert glyph.get_attribute('data-upholstery-profile')=='linen-charcoal'
  assert glyph.evaluate("g=>[...g.querySelectorAll('rect')].some(x=>x.getAttribute('fill')==='#4e504c')")
  new_detail=detail('charcoal-detail',fq);new_room,new_meta=room('charcoal-room');assert new_detail!=old_detail and new_room!=old_room
  assert r.base.save(p)==fabric and d.state(p,fq)==fs
  # Exact actual geometric faces stay in place; only upholstered appearance changes.
  geo=p.evaluate("""async v=>{const m=await import('/model.mjs'),r=await import('/render.mjs'),a=r.geometry(v.old,null,.58,{styledFurniture:false}),b=r.geometry(v.q,null,.58,{styledFurniture:false});const pts=f=>[f.vs,f.n,f.vn,f.edge,f.part,f.id],changes=a.map((f,i)=>[f,b[i]]).filter(([f,g])=>JSON.stringify(f)!==JSON.stringify(g));return {same:a.length===b.length&&a.every((f,i)=>JSON.stringify(pts(f))===JSON.stringify(pts(b[i]))),changes:changes.length,only:changes.every(([f,g])=>f.id===v.id&&f.material===4&&g.material===4),keys:[...new Set(changes.flatMap(([,g])=>Object.keys(g)))],plan:m.upholsteryProfilePlan(v.q.pieces.find(x=>x.id===v.id))}}""",{'old':q,'q':fq,'id':ident})
  assert geo['same'] and geo['changes']>100 and geo['only'] and geo['plan']['texture']=='linen',geo
  maps=p.evaluate("""async v=>{const m=await import('/pbr-materials.mjs'),p=v.q.pieces.find(x=>x.id===v.id);return{old:m.materialMapKey(4,v.old.pieces.find(x=>x.id===v.id)),new:m.materialMapKey(4,p),loaded:m.loadedMaterialMaps(),pillows:m.materialMapKey(4,p,'sofa-styling-pillow-1')}}""",{'old':q,'q':fq,'id':ident});assert maps['new']=='linen' and maps['old']==('boucle' if sectional else 'linen')
  if not FALLBACK:assert 'linen' in maps['loaded'] and 'boucle' in maps['loaded']
  geo['maps']=maps
  (OUT/'fabric-geometry.json').write_text(json.dumps(geo,indent=2));(OUT/'room-metadata.json').write_text(json.dumps([old_meta,new_meta],indent=2))
  # A real separate lounge chair chooses another palette, not the whole room.
  chair=next(x for x in fq['pieces'] if x['type']=='lounge-chair');cid=chair['id'];d.choose(p,cid);chair_before=detail('chair-standard',fq,cid)
  profile.select_option('boucle-taupe');click(p,apply);mixed=r.base.save(p);mq=mixed['project'];ms=d.state(p,mq)
  assert next(x for x in mq['pieces'] if x['id']==cid)==dict(chair,upholsteryProfile='boucle-taupe')
  assert next(x for x in mq['pieces'] if x['id']==ident)['upholsteryProfile']=='linen-charcoal' and ms['quote']['total']==state['quote']['total']
  assert len(ms['quote']['unquotedUpholsteryProfiles'])==2 and mixed['history'][-1]==fq
  chair_after=detail('chair-boucle',mq,cid);assert chair_after!=chair_before and r.base.save(p)==mixed
  chair_checked=p.evaluate("""async v=>{const r=await import('/render.mjs'),m=await import('/pbr-materials.mjs'),a=r.geometry(v.old,null,.58,{styledFurniture:false}),b=r.geometry(v.q,null,.58,{styledFurniture:false}),geo=f=>[f.vs,f.n,f.vn,f.edge,f.part,f.id];return a.length===b.length&&a.every((f,i)=>JSON.stringify(geo(f))===JSON.stringify(geo(b[i]))&&(JSON.stringify(f)===JSON.stringify(b[i])||f.id===v.id&&f.material===4&&b[i].material===4))&&m.materialMapKey(4,v.q.pieces.find(x=>x.id===v.id))==='boucle'}""",{'old':fq,'q':mq,'id':cid});assert chair_checked
  # Real dimensions/rotation/wood finish preserve independent fabric selection.
  d.choose(p,ident);p.locator('#select-panel [data-field=w]').fill(str(seat['w']-40));p.locator('#select-panel [data-field=rotation]').select_option('180');p.locator('#select-panel [data-field=finish]').select_option('oak');click(p,p.locator('#apply-piece'))
  edited=r.base.save(p);assert next(x for x in edited['project']['pieces'] if x['id']==ident)==dict(seat,upholsteryProfile='linen-charcoal',w=seat['w']-40,rotation=180,finish='oak')
  assert edited['history'][-1]==mq and d.state(p,edited['project'])['quote']['total']==(6898.1 if sectional else 6691.81)
  equal_cloth=p.evaluate("""async v=>{const r=await import('/render.mjs'),colors=q=>r.geometry(q,null,.58,{styledFurniture:false}).filter(f=>f.id===v.id&&f.material===4).map(f=>f.c);return JSON.stringify(colors(v.old))===JSON.stringify(colors(v.q))}""",{'old':mq,'q':edited['project'],'id':ident});assert equal_cloth
  click(p,p.locator('#undo'));assert r.base.save(p)['project']==mq;click(p,p.locator('#redo'));assert r.base.save(p)==edited
  click(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl' and p.locator('[data-unquoted-upholstery-profiles=true]').is_visible()
  p.reload(wait_until='domcontentloaded');click(p,p.locator('#resume-project'));assert r.base.save(p)==edited
  d.choose(p,ident);assert profile.input_value()=='linen-charcoal';profile.select_option('standard');click(p,apply)
  restored=r.base.save(p);assert 'upholsteryProfile' not in next(x for x in restored['project']['pieces'] if x['id']==ident)
  assert len(d.state(p,restored['project'])['quote']['unquotedUpholsteryProfiles'])==1 and restored['history'][-1]==edited['project']
  assert p.locator('#plan [data-piece='+ident+']').get_attribute('data-upholstery-profile') is None
  # Duplicate a custom-room seat with the third fabric palette and verify it persists.
  click(p,p.locator('#lang'));click(p,p.locator('#home'));click(p,p.locator('[data-start=custom]').first);click(p,p.locator('#view-plan'))
  p.locator('#search').fill(type_);click(p,p.locator('#catalog [data-add='+type_+']'))
  p.locator('#plan').scroll_into_view_if_needed();xy=p.evaluate("""()=>{const s=document.querySelector('#plan'),p=s.createSVGPoint();p.x=1450;p.y=875;const q=p.matrixTransform(s.getScreenCTM());return [q.x,q.y]}""");p.touchscreen.tap(*xy)
  c=r.base.save(p);assert len(c['project']['pieces'])==1;sid=c['project']['pieces'][0]['id'];d.choose(p,sid)
  profile.select_option('linen-ivory');click(p,apply);ivory=r.base.save(p);click(p,p.locator('#duplicate-piece'));dupe=r.base.save(p)
  assert len(dupe['project']['pieces'])==2 and len(dupe['history'])==len(ivory['history'])+1
  first=next(x for x in dupe['project']['pieces'] if x['id']==sid);second=next(x for x in dupe['project']['pieces'] if x['id']!=sid)
  assert all(second[k]==first[k] for k in ('type','w','d','h','rotation','finish','upholsteryProfile')) and second['upholsteryProfile']=='linen-ivory'
  assert len(d.state(p,dupe['project'])['quote']['unquotedUpholsteryProfiles'])==2
  click(p,p.locator('#undo'));assert r.base.save(p)['project']==ivory['project'];click(p,p.locator('#redo'));assert r.base.save(p)==dupe
  assert p.evaluate('window.__glContexts.every(c=>c.isContextLost())')
  print('PASS actual packaged '+type_+' and lounge chair '+quality+'; exact fabric-only geometry, standard/charcoal/boucle/ivory, independent wood/dim/turn and handedness, baseline unquoted/BOM, draft/no-op, duplicate/undo/redo/AR/reload/restore',flush=True)
 finally:ctx.close();assert not errors and not external,(errors,external)
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as pw:
  browser=pw.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(browser,origin)
  finally:browser.close()
