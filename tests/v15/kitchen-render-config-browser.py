"""Actual WebGL: editable kitchen fronts and selectable lighting."""
import os
from playwright.sync_api import sync_playwright
ORIGIN=os.getenv('ELKA_TEST_ORIGIN','http://127.0.0.1:8765')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    ctx=b.new_context(viewport={'width':1180,'height':820},has_touch=True)
    ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
    pg=ctx.new_page();errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
    pg.goto(ORIGIN+'/#welcome');pg.wait_for_function('window.ELKA && ELKA.K3D && ELKA.KLibrary')
    assert pg.locator('.ws15-release').is_visible()
    pg.evaluate("""()=>{const E=ELKA,S=E.S,p=S.project;p.type='kitchen';p.draft=false;p.room={L:600,W:450,H:270,doors:[],windows:[],plumbing:'unknown'};p.answered.dims=true;p.modules=[{id:'hob',type:'hob',w:60,d:60,x:0,y:0,rot:0,run:'N'},{id:'oven',type:'oven',w:60,d:60,x:80,y:0,rot:0,run:'N'},{id:'tall',type:'tall',w:80,d:60,x:160,y:0,rot:0,run:'N'},{id:'fridge',type:'fridge',w:90,d:60,x:260,y:0,rot:0,run:'N'},{id:'isl',type:'island',w:180,d:90,x:200,y:210,rot:0,run:'I'}];p.manual=true;p.lighting={};S.k3=true;S.wsTab='design';E.go('studio')}""")
    pg.wait_for_function("ELKA.K3D.scene()?.kind==='kitchen' && ELKA.K3D.stats?.canvas")
    snap=pg.evaluate("JSON.stringify(ELKA.S.project.modules)")
    off=pg.evaluate("()=>({tris:ELKA.K3D.scene().tris,total:ELKA.total(ELKA.S.project)})")
    pg.evaluate("()=>{ELKA.S.project.lighting.pendants=true;ELKA.K3D.build(ELKA.S.project)}")
    on=pg.evaluate("()=>({tris:ELKA.K3D.scene().tris,total:ELKA.total(ELKA.S.project)})")
    assert on['tris']>off['tris'] and on['total']>off['total'],(off,on)
    assert pg.evaluate("JSON.stringify(ELKA.S.project.modules)")==snap
    pg.evaluate("()=>{ELKA.S.project.lighting.pendants=false;ELKA.K3D.build(ELKA.S.project)}")
    assert pg.evaluate("ELKA.K3D.scene().tris")==off['tris']
    assert not errors,errors
    print('PASS actual editable WebGL kitchen, selected pendants add geometry and price only while enabled',off,on)
    ctx.close();b.close()
