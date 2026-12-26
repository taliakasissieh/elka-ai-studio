"""Actual heritage navigation, local-only text brief and independent saved projects."""
import pathlib,sys,os,importlib.util
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
spec=importlib.util.spec_from_file_location('detail',APP/'selected-detail-smoke.py')
d=importlib.util.module_from_spec(spec);spec.loader.exec_module(d);r=d.r
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-heritage-nav'));OUT.mkdir(exist_ok=True)
def overflow(page):return page.evaluate('document.documentElement.scrollWidth-document.documentElement.clientWidth')
def nav(page,key):
 d.click(page,page.locator('#nav-'+key));assert page.locator('#nav-'+key).get_attribute('aria-current')=='page'
def run(browser,origin):
 ctx,page,external,errors,console=r.context_page(browser,origin,False,False,True)
 try:
  page.locator('.heritage-cover img').wait_for(state='visible')
  page.wait_for_function("document.querySelector('.heritage-cover img').complete")
  assert page.locator('.heritage-cover img').evaluate('e=>e.naturalWidth>0')
  width=page.evaluate('innerWidth')
  expected='portrait.webp' if width<=650 else 'kitchen.webp'
  assert page.locator('.heritage-cover img').evaluate('e=>e.currentSrc').endswith(expected)
  assert 'not an editable model' in page.locator('.heritage-cover figcaption').inner_text().lower()
  assert overflow(page)<=1
  assert page.evaluate('window.__glContexts.length')==0
  page.screenshot(path=str(OUT/'home-en.png'))
  nav(page,'collections');assert page.locator('#elka-showroom').is_visible()
  assert page.evaluate('window.__glContexts.length')==0
  nav(page,'projects');assert 'no saved designs yet' in page.locator('#projects-mount').inner_text().lower()
  nav(page,'discover')
  prompt='A walnut kitchen with a stone island, within 7000 JOD'
  page.locator('#home-design-prompt').fill(prompt);d.click(page,page.locator('#home-design-start'))
  assert page.locator('#brief-design-note').input_value()==prompt
  assert page.locator('#home-design-prompt').input_value()==prompt
  assert page.evaluate('window.__glContexts.length')==0
  page.locator('#brief-kind').select_option('kitchen')
  for f,num in [('width',5000),('depth',4000),('height',2700),('budget',7000)]:page.locator('#brief-'+f).fill(str(num))
  page.locator('#brief-style').select_option('warm')
  d.click(page,page.locator('#brief-generate'));page.locator('.brief-render img').wait_for(state='visible',timeout=60000)
  assert page.evaluate('window.__glContexts.length')==1
  d.click(page,page.locator('[data-option]'));page.locator('#catalog').wait_for(state='visible')
  assert page.locator('.designer-prompt').input_value()==prompt
  assert page.locator('.designer-prompt').is_disabled(),'Static website must not claim online AI access'
  assert page.locator('#plan').is_hidden() and page.locator('#viewport').is_visible(),'3D view erroneously retains visible 2D SVG'
  page.evaluate('window.scrollTo(0,0)')
  viewport=page.locator('#viewport').bounding_box()
  assert viewport and viewport['width']>=250 and viewport['height']>=250,viewport
  assert viewport['y']<page.evaluate('innerHeight')-120,'3D viewport not prominently visible on studio entry'
  d.click(page,page.locator('#view-plan'));assert page.locator('#plan').is_visible() and page.locator('#viewport').is_hidden()
  d.click(page,page.locator('#view-3d'));assert page.locator('#plan').is_hidden() and page.locator('#viewport').is_visible()
  page.locator('#project-name').fill('QA Kitchen');page.locator('#project-name').press('Tab')
  a=r.base.save(page);aid=a['project']['id'];assert a['budget']==7000
  page.screenshot(path=str(OUT/'studio-en.png'))
  nav(page,'projects');assert page.locator(f'[data-saved-project="{aid}"]').is_visible()
  d.click(page,page.locator('[data-start=wardrobe]').first);page.locator('#catalog').wait_for(state='visible')
  page.locator('#project-name').fill('QA Wardrobe');page.locator('#project-name').press('Tab')
  b=r.base.save(page);bid=b['project']['id'];assert bid!=aid
  nav(page,'projects');assert page.locator('[data-saved-project]').count()==2
  assert page.locator(f'[data-saved-project="{aid}"]').inner_text().startswith('QA Kitchen')
  d.click(page,page.locator(f'[data-open-saved="{aid}"]'));assert r.base.save(page)==a
  nav(page,'projects');d.click(page,page.locator(f'[data-duplicate-saved="{aid}"]'))
  c=r.base.save(page);cid=c['project']['id']
  assert cid not in (aid,bid) and c['project']['pieces']==a['project']['pieces'] and c['project']['room']==a['project']['room']
  assert c['budget']==a['budget'] and c['history']==[] and c['future']==[]
  nav(page,'projects');assert page.locator('[data-saved-project]').count()==3
  d.click(page,page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='rtl' and overflow(page)<=1
  page.screenshot(path=str(OUT/'projects-ar.png'))
  nav(page,'discover');page.screenshot(path=str(OUT/'home-ar.png'))
  page.reload(wait_until='domcontentloaded');nav(page,'projects');assert page.locator('[data-saved-project]').count()==3
  d.click(page,page.locator(f'[data-open-saved="{bid}"]'));assert r.base.save(page)==b
  assert overflow(page)<=1
  assert page.evaluate('window.__glContexts.every(c=>c.isContextLost())')
  print('PASS heritage original local image, honest no-AI prompt draft to disabled composer, navigable local projects, two independent saved rooms and duplicate, AR/resize/reload, no background PBR or external requests')
 finally:
  ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
  b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  run(b,origin);b.close()
