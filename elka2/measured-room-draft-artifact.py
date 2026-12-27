"""Actual measured opening/column/utility/footprint draft retention. No GPU/provider."""
import os,sys,pathlib,importlib.util
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s);c=s.c;tap=c.tap
LANG=os.getenv('ELKA_LANG','en')
def run(browser,origin):
 ctx,p,errors,external,failed=c.context(browser,origin)
 p.add_init_script("(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()");p.reload(wait_until='domcontentloaded')
 if LANG=='ar':tap(p,p.locator('#lang'))
 tap(p,p.locator('[data-start=custom]').first);tap(p,p.locator('#view-plan'))
 def expand(section):
  panel=p.locator('#room-'+section)
  if not panel.evaluate('e=>e.open'):tap(p,panel.locator('summary'))
 def fill(prefix,values):
  for k,v in values.items():
   field=p.locator('#'+prefix+'-'+k)
   if field.evaluate('e=>e.tagName')=='SELECT':field.select_option(str(v))
   else:field.fill(str(v))
 def values(prefix,keys):return {k:p.locator('#'+prefix+'-'+k).input_value() for k in keys}
 def flip():tap(p,p.locator('#lang'))
 def roundtrip():tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-current-open'))
 expand('features')
 # First add form is also retained through view-only redraw.
 a=dict(type='window',wall='north',offset='500',width='1200',sill='950',height='1100')
 fill('feature',a);flip();assert values('feature',a)==a;flip()
 tap(p,p.locator('#feature-apply'));first=c.save(p);ident=first['project']['room']['features'][0]['id']
 b=dict(type='door',wall='south',offset='2000',width='900',height='2100')
 fill('feature',b);assert p.locator('#feature-sill').is_disabled() and p.locator('#feature-sill').input_value()=='0'
 tap(p,p.locator('#feature-apply'));two=c.save(p);ids=[f['id'] for f in two['project']['room']['features']];assert ids[0]==ident and len(ids)==2
 def edit_open(i):tap(p,p.locator('#room-features .room-feature-list li').nth(i).locator('button').first)
 edit_open(0);tap(p,p.locator('#feature-apply'));assert c.save(p)==two and not p.locator('#studio-unsaved').is_visible()
 # Edit the first record, retain exact pending values and edit identity through language/navigation.
 p.locator('#feature-width').fill('1300');flip();assert p.locator('#feature-width').input_value()=='1300' and p.locator('#feature-cancel').is_visible();flip();roundtrip()
 assert p.locator('#feature-width').input_value()=='1300' and p.locator('#feature-cancel').is_visible()
 assert c.save(p)==two;tap(p,p.locator('#feature-apply'));modified=c.save(p)
 assert [f['id'] for f in modified['project']['room']['features']]==ids
 assert modified['project']['room']['features'][0]['widthMm']==1300 and modified['project']['room']['features'][1]==two['project']['room']['features'][1]
 assert modified['history']==two['history']+[two['project']]
 # Cancel an existing draft after redraw, no model mutation.
 edit_open(1);p.locator('#feature-offset').fill('2200');flip();assert p.locator('#feature-cancel').is_visible();tap(p,p.locator('#feature-cancel'));assert not p.locator('#feature-cancel').is_visible() and c.save(p)==modified;flip()
 expand('columns');col=dict(x='2200',z='1900',w='300',d='300');fill('column',col);tap(p,p.locator('#column-apply'));column=c.save(p);cid=column['project']['room']['columns'][0]['id']
 tap(p,p.locator('[data-column-edit="'+cid+'"]'));p.locator('#column-x').fill('2300');flip();assert p.locator('#column-x').input_value()=='2300' and p.locator('#column-cancel').is_visible();flip();roundtrip()
 assert p.locator('#column-cancel').is_visible() and p.locator('#column-x').input_value()=='2300'
 tap(p,p.locator('#column-apply'));col2=c.save(p);assert col2['project']['room']['columns']==[{'id':cid,'x':2300,'z':1900,'w':300,'d':300}] and col2['history']==column['history']+[column['project']]
 expand('utilities');u=dict(type='electrical',wall='east',offsetMm='400',heightMm='1200');fill('utility',u);tap(p,p.locator('#utility-apply'));utility=c.save(p);uid=utility['project']['room']['utilities'][0]['id']
 tap(p,p.locator('[data-utility-edit="'+uid+'"]'));p.locator('#utility-offsetMm').fill('500');flip();roundtrip();assert p.locator('#utility-offsetMm').input_value()=='500' and p.locator('#utility-cancel').is_visible();flip()
 tap(p,p.locator('#utility-apply'));util2=c.save(p);assert util2['project']['room']['utilities']==[{'id':uid,'type':'electrical','wall':'east','offsetMm':500,'heightMm':1200}] and util2['history']==utility['history']+[utility['project']]
 expand('footprint');n=dict(shape='notch',corner='south-east',w='1000',d='1000');fill('footprint',n);flip();roundtrip();assert values('footprint',n)==n and p.locator('#footprint-preview [data-footprint-draft=true]').count()==1;flip()
 p.locator('#room-footprint').scroll_into_view_if_needed();p.screenshot(path=str(c.OUT/'retained-room-shape-draft.png'))
 assert c.save(p)==util2;tap(p,p.locator('#footprint-apply'));notched=c.save(p);assert notched['project']['room']['notch']=={'corner':'south-east','w':1000,'d':1000} and notched['history']==util2['history']+[util2['project']]
 # A real canonical revision invalidates old draft state, and Undo/Redo exact.
 tap(p,p.locator('[data-column-edit="'+cid+'"]'));p.locator('#column-x').fill('2400');tap(p,p.locator('#undo'))
 assert not p.locator('#column-cancel').is_visible() and p.locator('#column-x').input_value()==''
 assert c.save(p)['project']==util2['project'];tap(p,p.locator('#redo'));assert c.save(p)==notched
 p.reload(wait_until='domcontentloaded');tap(p,p.locator('#resume-project'));assert c.save(p)==notched
 assert not errors and not external and not failed,(errors,external,failed)
 print('PASS',c.ENGINE,c.WIDTH,LANG,'actual opening add/edit/no-op/order/cancel, column/utility edit IDs, notch draft language/navigation, canonical exact one-step commits and UndoRedo/reopen')
 ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
