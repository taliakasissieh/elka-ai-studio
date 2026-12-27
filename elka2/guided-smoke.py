"""ELKA2 measured design options: genuine geometry, browser workflows and no AI/network."""
import contextlib, functools, http.server, json, os, pathlib, sys, threading
from playwright.sync_api import sync_playwright

APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/elka2-rebuild/elka2').resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
@contextlib.contextmanager
def server():
    httpd=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(APP)))
    t=threading.Thread(target=httpd.serve_forever,daemon=True);t.start()
    try:yield f'http://127.0.0.1:{httpd.server_port}'
    finally:httpd.shutdown();httpd.server_close();t.join()

def fresh(browser,origin):
    context=browser.new_context(viewport={'width':int(os.getenv('ELKA_WIDTH','1280')),'height':int(os.getenv('ELKA_HEIGHT','900'))},has_touch=os.getenv('ELKA_TOUCH','1')=='1')
    external=[];errors=[]
    def route(r):
        u=r.request.url
        if not u.startswith(origin+'/') or '/api/' in u or r.request.method not in ('GET','HEAD'):
            external.append((r.request.method,u));return r.abort()
        r.continue_()
    context.route('**/*',route)
    page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(origin+'/',wait_until='domcontentloaded')
    return context,page,external,errors

def save(page):
    page.locator('#save').click()
    raw=page.evaluate("localStorage.getItem('elka2.project.v1')")
    assert raw,'No saved measured project'
    return json.loads(raw)

def fingerprint(project):
    return json.dumps(sorted(
        [tuple(p.get(k,0) for k in ('type','x','z','y','w','d','h','rotation')) for p in project['pieces']]
    ),separators=(',',':'))

def verify_project(page,project,expected_room):
    assert project['room']==expected_room,project['room']
    assert project['pieces'],'Alternative cannot be empty'
    results=page.evaluate("""async p=>{const m=await import('/model.mjs');return {errors:m.validate(p),quote:m.estimate(p),bom:m.bom(p)}}""",project)
    assert not results['errors'],results
    assert results['quote']['provisional'] and results['quote']['currency']=='JOD' and results['quote']['total']>0
    assert results['bom']['status']=='PRELIMINARY_NOT_FOR_PRODUCTION'
    assert 'provisional' in page.locator('#estimate').inner_text().lower()
    return results['quote']['total']

def edit_save_reload(page,project):
    page.locator('#view-plan').click()
    chosen=project['pieces'][0]
    page.locator(f'#plan [data-piece="{chosen["id"]}"]').first.press('Enter')
    finish=page.locator('#select-panel [data-field=finish]')
    before=finish.input_value()
    alternate=next(x for x in finish.locator('option').evaluate_all('(els)=>els.map(e=>e.value)') if x!=before)
    finish.select_option(alternate);page.locator('#apply-piece').click()
    saved=save(page)
    assert saved['project']['id']==project['id']
    assert fingerprint(saved['project'])==fingerprint(project),'Finish edit changed measured geometry'
    assert next(p['finish'] for p in saved['project']['pieces'] if p['id']==chosen['id'])==alternate
    assert saved['history'] and saved['history'][-1]==project
    page.reload(wait_until='domcontentloaded');page.locator('#resume-project').click();page.locator('#view-plan').click()
    assert save(page)==saved,'Reload lost chosen option or edit history'
    page.locator('#undo').click();assert save(page)['project']==project
    page.locator('#redo').click();assert save(page)['project']==saved['project']

def fill_brief(page,kind,room,style='warm',budget=2000):
    page.locator('#elka-brief').wait_for(state='visible')
    page.locator('#brief-kind').select_option(kind)
    for field,key in [('width','w'),('depth','d'),('height','h')]:
        page.locator('#brief-'+field).fill(str(room[key]))
    page.locator('#brief-style').select_option(style)
    page.locator('#brief-budget').fill(str(budget))
    button=page.locator('#brief-generate')
    (button.tap() if page.evaluate("navigator.maxTouchPoints>0 || matchMedia('(pointer:coarse)').matches") else button.click())

def select_brief_option(page,ident):
    button=page.locator(f'[data-select-option="{ident}"]')
    if button.get_attribute('aria-pressed')!='true':
        (button.tap() if page.evaluate("navigator.maxTouchPoints>0 || matchMedia('(pointer:coarse)').matches") else button.click())
    assert page.locator(f'[data-select-option="{ident}"]').get_attribute('aria-pressed')=='true'
    assert page.locator('[data-option]').get_attribute('data-option')==ident

def alternatives(page,kind,room,style='warm',budget=2000):
    fill_brief(page,kind,room,style,budget)
    page.wait_for_function("document.querySelectorAll('[data-select-option]').length===3")
    expected=page.evaluate("""async b=>{const m=await import('/planner.mjs');return m.planOptions(b)}""",{'kind':kind,**room,'style':style,'budget':budget})
    assert len(expected)==3,expected
    assert len(set(fingerprint(o['project']) for o in expected))==3
    option_ids=[]
    mini_fingerprints=[]
    for i,o in enumerate(expected):
        select_brief_option(page,o['id'])
        card=page.locator('.brief-card');assert card.count()==1
        assert card.locator('[data-option]').get_attribute('data-option')==o['id']
        option_ids.append(o['id'])
        assert card.locator('svg.brief-mini').count()==1
        geometry=card.locator('svg.brief-mini rect').evaluate_all("(es)=>es.map(e=>['x','y','width','height','fill-opacity'].map(k=>e.getAttribute(k)))")
        assert len(geometry)==len(o['project']['pieces'])+1,(geometry,o)
        mini_fingerprints.append(json.dumps(geometry))
        assert 'illustrative estimate' in card.locator('.brief-price').inner_text().lower()
        # Exact quote from authoritative deterministic model; no guessed figures.
        price=page.evaluate("(n)=>new Intl.NumberFormat('en-JO',{style:'currency',currency:'JOD',maximumFractionDigits:2}).format(n)",o['estimate']['total'])
        assert price==card.locator('.brief-price strong').inner_text(),(price,card.inner_text())
        if o['estimate']['total']>budget:
            gap=page.evaluate("(n)=>new Intl.NumberFormat('en-JO',{style:'currency',currency:'JOD',maximumFractionDigits:2}).format(n)",o['estimate']['total']-budget)
            assert gap in card.locator('.brief-over').inner_text()
        else:assert card.locator('.brief-within').count()==1
    assert len(set(mini_fingerprints))==3
    assert 'not ai-generated' in page.locator('#elka-brief').inner_text().lower()
    page.locator('#lang').click()
    assert page.locator('html').get_attribute('dir')=='rtl'
    assert page.locator('[data-select-option]').evaluate_all('(els)=>els.map(e=>e.dataset.selectOption)')==option_ids
    assert page.locator('#brief-width').input_value()==str(room['w'])
    page.locator('#lang').click()
    assert page.locator('html').get_attribute('dir')=='ltr'
    return expected

def choice(browser,origin,kind,room,index):
    ctx,page,external,errors=fresh(browser,origin)
    try:
        expected=alternatives(page,kind,room)
        o=expected[index]
        select_brief_option(page,o['id'])
        page.locator(f'[data-option="{o["id"]}"]').click()
        page.locator('#catalog').wait_for(state='visible')
        saved=save(page)
        project=saved['project']
        assert project['kind']==kind
        assert fingerprint(project)==fingerprint(o['project'])
        assert project['name']==o['project']['name']
        assert saved['history']==[] and saved['future']==[]
        assert saved.get('budget')==2000, saved
        assert 'target 2000 JOD' in page.locator('#project-review').inner_text()
        assert verify_project(page,project,room)==o['estimate']['total']
        edit_save_reload(page,project)
        print(f'PASS {kind} {o["id"]}: real option selected, edited, saved, reloaded, undo/redo')
    finally:
        ctx.close();assert not external,external;assert not errors,errors

def impossible(browser,origin):
    ctx,page,external,errors=fresh(browser,origin)
    try:
        alternatives(page,'kitchen',{'w':5000,'d':4000,'h':2700})
        page.locator('#brief-width').fill('1000')
        assert page.locator('.brief-card').count()==0,'Stale alternatives remain after changing measurements'
        page.locator('#brief-depth').fill('1000');page.locator('#brief-height').fill('1800')
        button=page.locator('#brief-generate')
        (button.tap() if page.evaluate("navigator.maxTouchPoints>0 || matchMedia('(pointer:coarse)').matches") else button.click())
        page.wait_for_function("document.querySelector('.brief-status').textContent.includes('No layout')")
        assert page.locator('.brief-card').count()==0
        assert page.locator('[data-option]').count()==0
        assert page.locator('#studio').is_hidden()
        assert page.evaluate("localStorage.getItem('elka2.project.v1')") is None
        print('PASS impossible room: explicit refusal, no stale alternatives, no committed project')
    finally:
        ctx.close();assert not external,external;assert not errors,errors

def preserve_dirty(browser,origin):
    ctx,page,external,errors=fresh(browser,origin)
    try:
        expected=alternatives(page,'kitchen',{'w':5000,'d':4000,'h':2700})
        select_brief_option(page,expected[0]['id'])
        page.locator(f'[data-option="{expected[0]["id"]}"]').click()
        baseline=save(page)
        page.locator('#project-name').fill('Unsaved measured concept')
        page.locator('#project-name').press('Tab')
        page.locator('#home').click()
        assert page.locator('#continue-project').is_visible()
        denied=[]
        def cancel(dialog):denied.append(dialog.type);dialog.dismiss()
        select_brief_option(page,expected[1]['id'])
        page.once('dialog',cancel)
        page.locator(f'[data-option="{expected[1]["id"]}"]').click()
        assert denied==['confirm'],denied
        assert page.locator('#studio').is_hidden()
        page.locator('#continue-project').click()
        assert page.locator('#project-name').input_value()=='Unsaved measured concept'
        assert json.loads(page.evaluate("localStorage.getItem('elka2.project.v1')"))==baseline
        saved=save(page)
        assert saved['project']['id']==baseline['project']['id']
        assert fingerprint(saved['project'])==fingerprint(baseline['project'])
        assert saved['project']['name']=='Unsaved measured concept'
        assert saved['history'][-1]==baseline['project'] and saved['budget']==2000
        print('PASS dirty home, declined replacement, continue current preserves model/history/budget')
    finally:
        ctx.close();assert not external,external;assert not errors,errors

def main():
    with server() as origin,sync_playwright() as p:
        browser=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
        kitchen={'w':5000,'d':4000,'h':2700}
        for index in range(3):choice(browser,origin,'kitchen',kitchen,index)
        choice(browser,origin,'wardrobe',{'w':4000,'d':3300,'h':2800},1)
        choice(browser,origin,'bedroom',{'w':5000,'d':4000,'h':2700},1)
        impossible(browser,origin)
        preserve_dirty(browser,origin)
        browser.close()
    print('PASS guided alternatives workflow and no external/API calls')
if __name__=='__main__':main()
