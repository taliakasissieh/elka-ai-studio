"""Browser smoke regression for the separate ELKA 2.0 prototype.

Serves checked-out static files only. Blocks all network except loopback assets.
No live or simulated AI provider requests are allowed in these workflow tests.
Usage: python /tmp/elka2-smoke.py /tmp/elka2-rebuild/elka2
       ELKA_BROWSER=webkit python /tmp/elka2-smoke.py <app-directory>
"""
import contextlib, functools, http.server, json, os, pathlib, sys, threading
from playwright.sync_api import sync_playwright

APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/elka2-rebuild/elka2').resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args): pass

@contextlib.contextmanager
def server():
    assert (APP/'index.html').is_file(),f'No app at {APP}'
    httpd=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(APP)))
    t=threading.Thread(target=httpd.serve_forever,daemon=True);t.start()
    try: yield f'http://127.0.0.1:{httpd.server_port}'
    finally: httpd.shutdown();httpd.server_close();t.join()

def begin(browser,origin,kind):
    context=browser.new_context(viewport={'width':int(os.getenv('ELKA_WIDTH','1280')),'height':int(os.getenv('ELKA_HEIGHT','900'))},has_touch=True)
    forbidden=[]; errors=[]
    def route(r):
        u=r.request.url
        if not u.startswith(origin+'/') or '/api/' in u or r.request.method not in ('GET','HEAD'):
            forbidden.append((r.request.method,u));return r.abort()
        r.continue_()
    context.route('**/*',route)
    page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(origin+'/',wait_until='domcontentloaded')
    page.locator(f'[data-start="{kind}"]').first.click()
    page.locator('#catalog').wait_for(state='visible')
    page.locator('#viewport').wait_for(state='visible')
    page.wait_for_function("document.querySelector('#viewport').width>300")
    page.locator('#viewport').press('Enter')
    page.locator('#select-panel [data-field=x]').wait_for(state='visible')
    assert 'not connected' in page.locator('#ai-panel').inner_text().lower(),'AI availability must be honest'
    page.locator('#view-plan').click()
    page.locator('#plan').wait_for(state='visible')
    assert page.locator('#plan svg, svg#plan').count(), 'No actual SVG plan'
    return context,page,forbidden,errors

def finish(context,forbidden,errors):
    assert not forbidden,forbidden
    assert not errors,errors
    context.close()

def ids(page):
    return page.locator('#plan [data-piece]').evaluate_all('(els)=>[...new Set(els.map(x=>x.getAttribute("data-piece")))]')

def select(page,piece_id):
    el=page.locator(f'#plan [data-piece="{piece_id}"]').first
    el.click()
    page.locator('#select-panel [data-field="x"]').wait_for(state='visible')

def visible_field(page,name):
    return page.locator(f'#select-panel [data-field="{name}"]')

def save(page):
    page.locator('#save').click()
    raw=page.evaluate("localStorage.getItem('elka2.project.v1')")
    assert raw,'Save did not persist a project'
    return json.loads(raw)

def workspace(browser,origin,kind):
    ctx,page,forbidden,errors=begin(browser,origin,kind)
    try:
        initial=ids(page)
        estimate=page.locator('#estimate').inner_text()
        entry=page.locator(f'#catalog [data-add="{'wardrobe' if kind=='wardrobe' else 'base'}"]').first
        entry.wait_for(state='visible')
        svg=page.locator('svg#plan, #plan svg').first
        # Click a clear point in the plan rather than programmatically changing the model.
        for fx,fy in ((.5,.5),(.65,.6),(.35,.65),(.6,.3)):
            entry.click()
            box=svg.bounding_box()
            svg.click(position={'x':box['width']*fx,'y':box['height']*fy})
            now=ids(page)
            if len(now)>len(initial):break
        else: raise AssertionError('Cannot place catalogue item in available room')
        assert len(now)==len(initial)+1,(initial,now)
        new=next(x for x in now if x not in initial)
        assert page.locator('#estimate').inner_text()!=estimate,'Quote did not update after adding a piece'
        select(page,new)
        old_x=visible_field(page,'x').input_value()
        old_z=visible_field(page,'z').input_value()
        old_w=visible_field(page,'w').input_value()
        # A real validated numeric editor change should persist exact placement.
        moved=False
        for delta in (100,-100,50,-50):
            visible_field(page,'x').fill(str(float(old_x)+delta))
            page.locator('#apply-piece').click()
            select(page,new)
            moved_x=visible_field(page,'x').input_value()
            if float(moved_x)!=float(old_x):
                moved=True;break
        assert moved,'Move was not applied through piece inspector'
        assert visible_field(page,'z').input_value()==old_z and visible_field(page,'w').input_value()==old_w
        page.locator('#undo').click();select(page,new)
        assert float(visible_field(page,'x').input_value())==float(old_x),'Undo did not restore position'
        page.locator('#redo').click();select(page,new)
        assert float(visible_field(page,'x').input_value())==float(moved_x),'Redo did not restore moved position'
        # Change another property (finish), with a meaningful distinct choice.
        finish_field=visible_field(page,'finish')
        if finish_field.count() and finish_field.evaluate('e=>e.tagName')=='SELECT':
            choices=finish_field.locator('option').evaluate_all('(els)=>els.map(e=>e.value).filter(Boolean)')
            previous=finish_field.input_value()
            alternate=next((x for x in choices if x!=previous),None)
            assert alternate,'No alternate catalogue finish'
            finish_field.select_option(alternate);page.locator('#apply-piece').click();select(page,new)
            assert visible_field(page,'finish').input_value()==alternate
        saved=save(page)
        visible_field(page,'x').fill('999999');page.locator('#apply-piece').click()
        assert page.locator('#status').get_attribute('data-error')=='true'
        assert save(page)==saved,'Invalid placement changed project/history'
        assert 'provisional' in page.locator('#estimate').inner_text().lower()
        page.reload(wait_until='domcontentloaded')
        if page.locator('#resume-project').is_visible():page.locator('#resume-project').click()
        elif page.locator('#studio').is_visible():
            if page.locator('#workspace-more-tools summary').is_visible() and not page.locator('#workspace-more-tools').evaluate('e=>e.open'):page.locator('#workspace-more-tools summary').click()
            page.locator('#load').click()
        page.locator('#view-plan').click()
        page.locator('#plan').wait_for(state='visible')
        assert new in ids(page),'Saved piece missing after reload'
        select(page,new)
        assert float(visible_field(page,'x').input_value())==float(moved_x)
        assert save(page)==saved,'Save/reload changed model or history contents'
        assert saved['project']['pieces'] and any(x['id']==new for x in saved['project']['pieces'])
        assert all(x['id']==saved['project']['id'] for x in saved['history']+saved['future']),'Cross-project saved history'
        # Language changes must preserve the same project and accessible controls.
        page.locator('#lang').click()
        assert page.locator('html').get_attribute('lang')=='ar'
        assert page.locator('html').get_attribute('dir')=='rtl'
        assert new in ids(page)
        page.locator('#lang').click()
        assert page.locator('html').get_attribute('lang')=='en'
        assert page.locator('html').get_attribute('dir')=='ltr'
        # Remove the placed item through the actual inspector.
        select(page,new);page.locator('#remove-piece').click()
        assert new not in ids(page),'Remove action did not remove piece'
        page.locator('#undo').click()
        assert new in ids(page),'Undo did not restore deleted piece'
        page.locator('#redo').click()
        assert new not in ids(page),'Redo did not re-remove piece'
        print(f'PASS {kind}: add, select, move, finish edit, undo/redo, quote, save/reload, EN/AR, remove')
    finally:
        finish(ctx,forbidden,errors)

def main():
    with server() as origin,sync_playwright() as p:
        engine=os.getenv('ELKA_BROWSER','chromium')
        if engine=='webkit': browser=p.webkit.launch()
        else:
            exe=os.getenv('CHROMIUM_PATH','/tmp/chromium' if pathlib.Path('/tmp/chromium').is_file() else '/usr/bin/chromium')
            browser=p.chromium.launch(executable_path=exe,args=['--disable-dev-shm-usage'])
        for kind in ('kitchen','wardrobe'):
            workspace(browser,origin,kind)
        browser.close()
    print('PASS browser workspace startup and no external/API requests')
if __name__=='__main__':main()
