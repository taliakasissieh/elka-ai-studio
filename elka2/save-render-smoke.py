"""Save exact actual local preview bytes from the real studio; no AI/network."""
import base64,hashlib,importlib.util,os,pathlib,sys
from playwright.sync_api import sync_playwright

APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
spec=importlib.util.spec_from_file_location('pbr',APP/'pbr-smoke.py')
r=importlib.util.module_from_spec(spec);spec.loader.exec_module(r);r.base.APP=APP

def run(browser,origin,ar=False,fallback=False):
    os.environ['ELKA_WIDTH']='820' if ar else '393'
    os.environ['ELKA_HEIGHT']='1180' if ar else '852'
    ctx,page,external,errors,_=r.context_page(browser,origin,fallback,False,True)
    try:
        if ar:page.locator('#lang').tap()
        page.locator('[data-start=wardrobe]').first.tap()
        page.locator('#catalog').wait_for(state='visible')
        page.locator('#view-plan').tap()
        saved=r.base.save(page)
        ident=next(p['id'] for p in saved['project']['pieces'] if p['type']=='wardrobe')
        page.locator('#piece-select').select_option(ident)
        page.locator('#render-selected-detail').tap()
        dialog=page.locator('dialog.elka-image-presentation[open]')
        img=dialog.locator('.elka-image-presentation-render')
        save=dialog.locator('[data-preview-save]')
        img.wait_for(state='visible',timeout=60000)
        assert save.is_enabled() and save.inner_text()==('حفظ صورة العرض' if ar else 'Save render')
        assert dialog.get_attribute('dir')==('rtl' if ar else 'ltr')
        stage=dialog.locator('.elka-image-presentation-stage')
        assert stage.get_attribute('data-preview-quality')==('concept' if fallback else 'enhanced')
        src=img.get_attribute('src');assert src.startswith('data:image/png;base64,')
        nctx=page.evaluate('window.__glContexts.length')
        with page.expect_download() as received:save.tap()
        download=received.value
        assert download.suggested_filename=='ELKA-render.png'
        data=pathlib.Path(download.path()).read_bytes()
        assert data==base64.b64decode(src.split(',')[1]),'Unexpected downloaded bytes'
        assert page.evaluate('window.__glContexts.length')==nctx,'Save created extra renderer'
        assert ('تم طلب تنزيل الصورة' if ar else 'Image download requested') in dialog.locator('.elka-image-presentation-status').inner_text()
        dialog.get_by_role('button',name='العودة إلى الاستوديو القابل للتعديل' if ar else 'Return to editable studio',exact=True).tap()
        assert r.base.save(page)==saved,'Save changed project or history'
        print('PASS exact',('Arabic tablet' if ar else 'English phone'),('simplified' if fallback else 'enhanced'),'render image download',len(data),'bytes',hashlib.sha256(data).hexdigest(),'unchanged model/history, no extra renderer')
    finally:
        ctx.close();assert not external,external;assert not errors,errors

if __name__=='__main__':
    with r.base.server() as origin,sync_playwright() as p:
        browser=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        try:
            run(browser,origin);run(browser,origin,ar=True,fallback=True)
        finally:browser.close()
