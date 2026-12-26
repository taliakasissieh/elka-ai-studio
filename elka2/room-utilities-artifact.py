"""Actual local packaged measured utility marker workflow; no WebGL, AI/provider or external calls."""
import importlib.util,pathlib,sys,os,json,csv,io,zipfile
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent
DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('collections',SRC/'collections-artifact.py');c=importlib.util.module_from_spec(spec);spec.loader.exec_module(c)
OUT=c.OUT
def tap(p,l):
 l.tap(timeout=18000) if c.TOUCH else l.click(timeout=18000)
def pane(p,name):
 if not p.locator('#workspace-'+name).is_visible():tap(p,p.locator('#workspace-tab-'+name))
def editor(p):
 pane(p,'design');d=p.locator('#room-utilities')
 if not d.evaluate('e=>e.open'):tap(p,d.locator('summary'))
 return d
def fill(p,kind,wall,offset,height):
 editor(p);p.locator('#utility-type').select_option(kind);p.locator('#utility-wall').select_option(wall)
 p.locator('#utility-offsetMm').fill(str(offset));p.locator('#utility-heightMm').fill(str(height))
def marker(p,uid,xyz):
 pane(p,'design');tap(p,p.locator('#view-plan'))
 m=p.locator('#plan [data-room-utility='+json.dumps(uid)+']');m.wait_for(state='visible')
 values=[float(m.get_attribute(k)) for k in ['data-utility-x','data-utility-z','data-utility-height-mm']]
 assert values==xyz,values
 assert [float(m.locator('circle').get_attribute(k)) for k in ['cx','cy']]==xyz[:2]
 return m
def evaluate(p,project):
 return p.evaluate("""async q=>{const m=await import('/model.mjs'),r=await import('/render.mjs');return {estimate:m.estimate(q),bom:m.bom(q),geometry:r.geometry(q,null,.58),errors:m.validate(q)}}""",project)
def run(b,origin):
 ctx,p,errors,external,failed=c.context(b,origin);p.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...a)}})()""");p.reload(wait_until='domcontentloaded')
 try:
  p.set_default_timeout(18000)
  tap(p,p.locator('[data-start=kitchen]').first);initial=c.save(p);print('started',flush=True);before=evaluate(p,initial['project'])
  fill(p,'water','north',1500,400);print('draft',flush=True)
  assert c.save(p)==initial,'Utility draft changed canonical project'
  tap(p,p.locator('#utility-apply'));print('applied',flush=True);saved=c.save(p);q=saved['project'];u=q['room']['utilities'][0];uid=u['id']
  assert {k:u[k] for k in ['type','wall','offsetMm','heightMm']}=={'type':'water','wall':'north','offsetMm':1500,'heightMm':400}
  assert saved['history'][-1]==initial['project'] and len(saved['history'])==len(initial['history'])+1
  assert evaluate(p,q)==before,'Measured point changed geometry, quote, BOM or validity'
  m=marker(p,uid,[1500,0,400]);assert 'Water reference' in m.text_content() and '400' in m.text_content()
  p.locator('#plan').scroll_into_view_if_needed();p.screenshot(path=str(OUT/'utility-marker-en.png'))
  # Edit the very same existing marker, preserving ID and no new geometry.
  editor(p);tap(p,p.locator('[data-utility-edit='+json.dumps(uid)+']'));fill(p,'drain','west',2200,125);tap(p,p.locator('#utility-apply'))
  changed=c.save(p);assert changed['project']['room']['utilities']==[{'id':uid,'type':'drain','wall':'west','offsetMm':2200,'heightMm':125}]
  assert changed['history'][-1]==saved['project'] and evaluate(p,changed['project'])==before
  marker(p,uid,[0,2200,125])
  tap(p,p.locator('#undo'));assert c.save(p)['project']==saved['project'];marker(p,uid,[1500,0,400])
  tap(p,p.locator('#redo'));assert c.save(p)['project']==changed['project'];marker(p,uid,[0,2200,125])
  # Actual local saved project reopened through Projects workflow.
  snap=c.save(p);tap(p,p.locator('#nav-projects'));tap(p,p.locator('[data-open-saved='+json.dumps(snap['project']['id'])+']'));assert c.save(p)==snap
  # Invalid duplicate marker rejected without project/history changes.
  fill(p,'electrical','west',2200,125);tap(p,p.locator('#utility-apply'));assert c.save(p)==snap
  # Actual download, CRC/JSON and exact measured utility CSV coordinates.
  if p.locator('#workspace-more-tools summary').is_visible() and not p.locator('#workspace-more-tools').evaluate('e=>e.open'):p.locator('#workspace-more-tools summary').click()
  pane(p,'design');button=p.locator('#export-technical')
  with p.expect_download(timeout=90000) as info:tap(p,button)
  target=OUT/'utility-technical.zip';info.value.save_as(str(target))
  with zipfile.ZipFile(target) as z:
   assert z.testzip() is None;data=json.loads(z.read('project.json'));assert data['project']==snap['project'] and data['estimate']==before['estimate'] and data['bom']==before['bom']
   row=next(r for r in csv.DictReader(io.StringIO(z.read('room-measurements.csv').decode())) if r['id']==uid)
   assert row['kind']=='utility-drain' and row['wall']=='west'
   assert [int(row[k]) for k in ['x_mm','z_mm','offset_mm','utility_height_from_floor_mm']]==[0,2200,2200,125]
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl'
  m=marker(p,uid,[0,2200,125]);assert 'صرف' in m.text_content() and '125' in m.text_content()
  editor(p);assert 'الخدمات' in p.locator('#room-utilities summary').inner_text()
  p.screenshot(path=str(OUT/'utility-marker-ar.png'))
  assert c.save(p)==snap
  # Remove is actual edit and undo restores one identical existing marker.
  tap(p,p.locator('[data-utility-remove='+json.dumps(uid)+']'));removed=c.save(p);assert 'utilities' not in removed['project']['room'];assert removed['project']==initial['project']
  tap(p,p.locator('#undo'));assert c.save(p)['project']==snap['project']
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',c.ENGINE,c.WIDTH,'actual EN/AR utility add/edit/remove, exact 2D point, save/history/download, unchanged geometry/estimate/BOM, no remote requests',flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
