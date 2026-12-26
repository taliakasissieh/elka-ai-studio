"""Actual local return-opening project import, plan comparison, export/reopen across fresh browser contexts. No GPU/provider."""
import os,sys,pathlib,importlib.util,json,csv,io,zipfile
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s);c=s.c;tap=c.tap
LANG=os.getenv('ELKA_LANG','en');OUT=c.OUT
FEATURES=[dict(id='return-window',type='window',wall='notch-horizontal',offsetMm=200,widthMm=600,sillMm=950,heightMm=1100),dict(id='return-door',type='door',wall='notch-vertical',offsetMm=200,widthMm=800,sillMm=0,heightMm=2100)]
ROOM=dict(w=6000,d=5000,h=2700,notch=dict(corner='north-west',w=1500,d=1200),features=FEATURES)
PROJECT=dict(id='fixture-measured-living',name='Measured return openings',kind='living',room=ROOM,pieces=[])
PACKET=json.dumps(dict(format='ELKA-2.0-concept-v1',manufacturingStatus='PRELIMINARY_NOT_FOR_PRODUCTION',project=PROJECT,budgetJOD=7000)).encode()
def setup(b,origin):
 ctx,p,errors,external,failed=c.context(b,origin);ctx.route('blob:'+origin+'/**',lambda r:r.continue_())
 p.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...a)}})()""");p.reload(wait_until='domcontentloaded')
 if LANG=='ar':tap(p,p.locator('#lang'))
 return ctx,p,errors,external,failed
def open_file(p,raw):
 tap(p,p.locator('#nav-projects'));seen=[]
 p.once('dialog',lambda d:(seen.append(d.message),d.accept()))
 p.locator('#import-concept-file').set_input_files(dict(name='elka-concept.json',mimeType='application/json',buffer=raw))
 p.locator('#studio').wait_for(state='visible');assert seen
 return c.save(p)
def expand(p,sel):
 x=p.locator(sel)
 if not x.evaluate('e=>e.open'):tap(p,x.locator('summary'))
def marks(p,root):
 for ident,expected in [('return-window',[200,1200,800,1200]),('return-door',[1500,200,1500,1000])]:
  g=p.locator(root+' [data-opening='+ident+']');assert g.count()==1
  line=g.locator('line').first;assert [float(line.get_attribute(k)) for k in ('x1','y1','x2','y2')]==expected
  if ident=='return-door':
   rect=g.locator('[data-door-reserve=return-door]');assert [float(rect.get_attribute(k)) for k in ('x','y','width','height')]==[1500,200,800,800]
def local_download(p,selector,name):
 with p.expect_download(timeout=90000) as ev:tap(p,p.locator(selector))
 path=OUT/name;ev.value.save_as(str(path));return path
def run(b,origin):
 ctx,p,errors,external,failed=setup(b,origin)
 try:
  a=open_file(p,PACKET);assert a['project']['room']==ROOM and a['budget']==7000 and not a['project']['pieces']
  tap(p,p.locator('#view-plan'));marks(p,'#plan')
  expand(p,'#room-footprint');p.locator('#footprint-shape').select_option('rectangle');assert p.locator('#footprint-apply').is_disabled() and c.save(p)==a
  expand(p,'#notch-layout-comparison');p.locator('#notch-layout-style').select_option('warm');tap(p,p.locator('#notch-layout-generate'))
  p.wait_for_function("!document.querySelector('#notch-layout-generate').disabled",timeout=90000)
  cards=p.locator('[data-notch-layout]');assert cards.count()==3
  for card in cards.all():
   key=card.get_attribute('data-notch-layout');marks(p,'[data-notch-layout='+json.dumps(key)+']')
  p.screenshot(path=str(OUT/'return-measured-alternatives.png'))
  p.once('dialog',lambda d:d.accept());tap(p,p.locator('[data-notch-apply]').first)
  chosen=c.save(p);assert chosen['project']['room']==ROOM and chosen['project']['pieces'] and chosen['budget']==7000 and chosen['history'][-1]==a['project']
  tap(p,p.locator('#view-plan'));marks(p,'#plan')
  if p.locator('#workspace-more-tools summary').is_visible() and not p.locator('#workspace-more-tools').evaluate('e=>e.open'):tap(p,p.locator('#workspace-more-tools summary'))
  # Exact actual local concept and both technical/drawing exports.
  raw=local_download(p,'#export','measured-return-concept.json').read_bytes();q=json.loads(raw);assert q['project']==chosen['project'] and q['budgetJOD']==7000
  tech=local_download(p,'#export-technical','measured-return-technical.zip')
  with zipfile.ZipFile(tech) as z:
   assert z.testzip() is None
   data=json.loads(z.read('project.json'));assert data['project']==chosen['project'] and data['roomFootprint']['structuralApproval'] is False
   rows={x['id']:x for x in csv.DictReader(io.StringIO(z.read('room-measurements.csv').decode()))}
   for fid,coords,normal in [('return-window',[200,1200,800,1200],[0,1]),('return-door',[1500,200,1500,1000],[1,0])]:
    row=rows[fid];assert row['opening_offset_basis']=='return-local-min-axis'
    assert [int(row[k]) for k in ('x_mm','z_mm','opening_end_x_mm','opening_end_z_mm')]==coords
    assert [int(row[k]) for k in ('opening_inward_normal_x','opening_inward_normal_z')]==normal
  tap(p,p.locator('#drawing-package-open'));draw=local_download(p,'#drawing-package-download','measured-return-drawings.zip')
  with zipfile.ZipFile(draw) as z:
   assert z.testzip() is None
   data=json.loads(z.read('measurements.json'));assert data['project']==chosen['project']
   openings={x['id']:x for x in data['measurements']['openings']}
   for fid,start,end in [('return-window',dict(x=200,z=1200),dict(x=800,z=1200)),('return-door',dict(x=1500,z=200),dict(x=1500,z=1000))]:
    assert openings[fid]['start']==start and openings[fid]['end']==end and openings[fid]['offsetBasis']=='return-local-min-axis'
   elevations={x['wall']:x for x in data['drawings'] if x['view']=='room-elevation'}
   assert any(a['id']=='return-window' and a['runId']=='notch-horizontal' for a in elevations['north']['openings'])
   assert any(a['id']=='return-door' and a['runId']=='notch-vertical' for a in elevations['west']['openings'])
  tap(p,p.locator('#drawing-package-close'))
  tap(p,p.locator('#undo'));assert c.save(p)['project']==a['project'];tap(p,p.locator('#redo'));assert c.save(p)==chosen
  assert not errors and not external and not failed,(errors,external,failed)
 finally:ctx.close()
 ctx2,p2,err2,ext2,failed2=setup(b,origin)
 try:
  assert p2.evaluate("!localStorage.getItem('elka2.project.v1')")
  copied=open_file(p2,raw);assert copied['project']['id']!=chosen['project']['id'] and copied['project']['room']==ROOM and copied['project']['pieces']==chosen['project']['pieces'] and copied['budget']==7000 and not copied['history']
  tap(p2,p2.locator('#view-plan'));marks(p2,'#plan')
  assert not err2 and not ext2 and not failed2,(err2,ext2,failed2)
  print('PASS',c.ENGINE,c.WIDTH,LANG,'return aperture exact imported model, blocked rectangle reset, three truthful plan alternatives, actual apply/UndoRedo, exact local JSON+2 ZIP exports and fresh-context import; no GPU/provider',flush=True)
 finally:ctx2.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
