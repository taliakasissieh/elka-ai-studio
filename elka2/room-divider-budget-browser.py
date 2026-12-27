"""Actual local room-divider + cabinetry price scope: never appliance or free.
No provider, external requests, or runtime GPU.
"""
from pathlib import Path
import sys,mimetypes,os,functools,http.server,threading
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1]).resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
URL=f'http://127.0.0.1:{server.server_port}/'
def run(b,w,h,lang):
 p=b.new_page(viewport={'width':w,'height':h},has_touch=w<1180,is_mobile=w<1180);errors=[];external=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script("""const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return original.call(this,t,...args)}""")
 def route(r):
  if r.request.url.startswith(URL) and '/api/' not in r.request.url and r.request.method in ('GET','HEAD'):return r.continue_()
  external.append(r.request.url);r.abort()
 p.route('**/*',route);p.goto(URL,wait_until='domcontentloaded')
 if lang=='ar':p.locator('#lang').click()
 p.locator('[data-start=custom]').click();p.locator('#studio-library').click()
 for t in ['room-divider','base']:
  if not p.locator('#catalog').is_visible():p.locator('#studio-library').click()
  p.locator('#catalog-category').select_option('all')
  p.locator(f'#catalog [data-add={t}]').click();p.locator('#quick-place').click()
 p.locator('#workspace-edit-selected').click()
 p.locator('#studio-budget').fill('7000');p.locator('#studio-budget-apply').click()
 def save():
  p.locator('#save').click();return p.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 data=save();assert len(data['project']['pieces'])==2 and data['budget']==7000
 q=p.evaluate("""async p=>(await import('/model.mjs')).estimate(p)""",data['project'])
 assert q['total']>0 and len(q['excludedItems'])==1 and q['excludedItems'][0]['type']=='room-divider'
 assert p.locator('#estimate [data-room-divider-excluded=true]').is_visible() and not p.locator('#estimate [data-appliances-excluded=true]').count()
 assert p.locator('#studio-budget-status').get_attribute('data-state')=='incomplete'
 assert ('Open divider supply' if lang=='en' else 'توريد فاصل الغرفة المفتوح') in p.locator('#studio-budget-status').inner_text()
 row=p.locator('#estimate .price-row').filter(has_text='room divider' if lang=='en' else 'فاصل غرفة')
 assert row.count()==1 and ('unquoted' if lang=='en' else 'غير مسعّرين') in row.inner_text() and '0 JOD' not in row.inner_text()

 for k in ['finish','worktop']:
  panel=p.locator(f'#{k}-comparison')
  if not panel.evaluate('e=>e.open'):panel.locator('summary').first.click()
  p.locator(f'#{k}-compare-room').click()
  assert panel.locator('.finish-comparison-option').count()>0
  txt=panel.locator('.finish-comparison-exclusions').inner_text()
  assert ('Open divider supply' if lang=='en' else 'فاصل الغرفة المفتوح') in txt and ('Appliance supply excluded' if lang=='en' else 'توريد الأجهزة مستثنى') not in txt
  assert all(x=='unknown' for x in panel.locator('.finish-comparison-option').evaluate_all('es=>es.map(e=>e.dataset.budget)'))
  assert save()==data
 assert not errors and not external,(errors,external)
 print(f'PASS {w}x{h} {lang}: room divider excluded scope separate from appliances, actual finish and worktop priced-reference comparisons, exact working snapshot unchanged',flush=True)
 p.close()
try:
 with sync_playwright() as pw:
  b=pw.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-gpu','--disable-dev-shm-usage'])
  run(b,820,1180,'ar') if os.getenv('ELKA_BROWSER')=='webkit' else run(b,393,852,'en');b.close()
finally:server.shutdown();server.server_close()
