"""Actual WebGL furniture preview smoke, using local Chrome/SwiftShader only."""
import os
from playwright.sync_api import sync_playwright
ORIGIN=os.getenv('ELKA_TEST_ORIGIN','http://127.0.0.1:8765')
def main():
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        ctx=browser.new_context(viewport={'width':390,'height':844},device_scale_factor=3,has_touch=True)
        ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
        page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(ORIGIN+'/#welcome')
        page.wait_for_function('window.ELKA && ELKA.K3D && ELKA.W12UI')
        page.evaluate("""()=>{const E=ELKA;E.S.project.type='wardrobe';E.S.fur=E.newFurniture('wardrobe');E.S.w12s=null;E.go('furniture')}""")
        page.wait_for_function("ELKA.K3D.scene()?.kind === 'w12' && ELKA.K3D.stats?.canvas")
        before=page.evaluate("""()=>{const E=ELKA,w=E.S.fur.w12;return JSON.stringify([w,E.W12.panels(w),E.K3D.scene().picks])}""")
        def check(mode,limit):
            page.evaluate('mode=>ELKA.K3D.quality(mode)',mode)
            info=page.evaluate("""()=>{const E=ELKA,s=E.K3D.scene(),b=s.bbox,cv=document.querySelector('#w12v canvas'),r=cv.getBoundingClientRect();const points=[];for(const x of [b.x0,b.x1])for(const y of [0,b.y1])for(const z of [b.z0,b.z1])points.push(E.K3D.project([x,y,z]));return {stats:E.K3D.stats,rect:[r.width,r.height],points,hasShadows:s.light.vp.every(Number.isFinite),tris:s.tris};}""")
            assert info['stats']['canvas'][0]*info['stats']['canvas'][1]<=limit,info
            assert info['tris']>100 and info['hasShadows'],info
            assert all(pt and 0<=pt['x']<=info['rect'][0] and 0<=pt['y']<=info['rect'][1] for pt in info['points']),info
            assert page.evaluate("()=>{const E=ELKA,w=E.S.fur.w12;return JSON.stringify([w,E.W12.panels(w),E.K3D.scene().picks])}")==before
            print(mode,info['stats']['canvas'],'DPR',info['stats']['dpr'],'MSAA',info['stats']['antialias'])
        check('auto',1800000);check('high',3200000);check('lite',1800000)
        assert not errors,errors
        ctx.close();browser.close()
    print('PASS actual WebGL camera, resolution caps, quality controls and unchanged model/parts/picks')
if __name__=='__main__':main()
