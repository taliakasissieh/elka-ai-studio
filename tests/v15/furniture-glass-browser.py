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
    def scene():return pg.evaluate("()=>({tris:ELKA.K3D.scene().tris,picks:ELKA.K3D.scene().picks.filter(p=>p.kind==='door').map(p=>[p.id,p.g,p.x,p.y,p.z]),panels:ELKA.W12.panels(ELKA.S.fur.w12),model:JSON.stringify(ELKA.S.fur.w12)})")
    base=scene()
    pg.evaluate("ELKA.ACT.w12set({dataset:{k:'doors',v:'glass'}})")
    glass=scene()
    assert glass['tris']>base['tris'],(base['tris'],glass['tris'])
    assert glass['picks']==base['picks'],(base['picks'],glass['picks'])
    assert pg.evaluate("()=>{const s=ELKA.K3D.scene();ELKA.K3D.setGroup(s.picks.find(p=>p.kind==='door').g,true);return !!s.picks.find(p=>p.kind==='door')}")
    assert pg.evaluate("JSON.stringify(ELKA.S.fur.w12)")==glass['model']
    assert pg.evaluate("ELKA.W12.panels(ELKA.S.fur.w12)")==glass['panels']
    assert pg.evaluate('ELKA.ACT.w12undo()');assert scene()['model']==base['model']
    assert pg.evaluate('ELKA.ACT.w12redo()');assert scene()['model']==glass['model']
    assert not errors,errors
    print('PASS actual WebGL framed glass, same animated door picks, exact undo/redo',base['tris'],glass['tris'])
    ctx.close();b.close()
