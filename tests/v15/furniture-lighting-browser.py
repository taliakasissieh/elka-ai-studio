"""Actual local Chromium WebGL, editable glass geometry only."""
import os
from playwright.sync_api import sync_playwright
ORIGIN=os.getenv('ELKA_TEST_ORIGIN','http://127.0.0.1:8766')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    ctx=b.new_context(viewport={'width':1180,'height':820})
    ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
    pg=ctx.new_page();errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
    pg.goto(ORIGIN+'/#furniture');pg.wait_for_function("ELKA.K3D.scene()?.kind==='w12'")
    def scene():return pg.evaluate("""()=>{const s=ELKA.K3D.scene(),w=ELKA.S.fur.w12,c=ELKA.S.fur;return {tris:s.tris,picks:s.picks,panels:ELKA.W12.panels(w),model:JSON.stringify(w),lights:Array.from(s.plc),count:ELKA.W12.lightLayout(w).length,price:ELKA.furnitureLines(c).filter(l=>l.name?.en==='LED section lighting'||l.label?.en==='LED section lighting'||l.key?.startsWith('led')||l.id?.startsWith('led'))}}""")
    base=scene()
    pg.evaluate("ELKA.ACT.w12set({dataset:{k:'light',v:'1'}})")
    on=scene()
    assert on['count']>0 and on['tris']>base['tris'] and any(on['lights'])
    assert on['picks']==base['picks'] and on['panels']==base['panels']
    assert on['price'][0]['qty']==on['count'],on
    assert pg.evaluate('ELKA.ACT.w12undo()');assert scene()['model']==base['model']
    assert pg.evaluate('ELKA.ACT.w12redo()');assert scene()['model']==on['model']
    assert not errors,errors
    print('PASS actual WebGL section-local vertical LEDs, lighting/quote match, unchanged picks/panels, exact undo/redo',base['tris'],on['tris'])
    ctx.close();b.close()
