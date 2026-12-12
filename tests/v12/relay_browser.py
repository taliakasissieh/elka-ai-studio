"""Run against showroom/server.py. Synthetic transport, never an inference score."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--enable-unsafe-swiftshader'])
    t=b.new_page()
    errors=[]
    t.on('pageerror',lambda e:errors.append(str(e)))
    t.goto('http://127.0.0.1:8765/#studio')
    t.wait_for_function('window.ELKA?.S?.project')
    def reply(route):
        data=route.request.post_data_json
        msg={'content':'Done'}
        if data['messages'][-1]['role']=='user':
            msg={'content':'','tool_calls':[{'function':{'name':name,'arguments':args}} for name,args in actions]}
        route.fulfill(json={'message':msg})
    t.route('**/api/agent/chat',reply)
    t.evaluate("ELKA.CAP.local={model:'fixture'}")
    send="text=>ELKA.Agent.send(text,{force:'local'}).then(m=>[m.src,m.text])"
    actions=[('configure_furniture',{'category':'wardrobe'})]
    assert (r:=t.evaluate(send,'create a wardrobe'))[0]=='local',r
    snapshot='JSON.stringify([ELKA.S.project,ELKA.S.fur])'
    old=t.evaluate(snapshot)
    for actions in [[('not_allowed',{})],[('wardrobe_edit',{'ops':'bad'})],[('wardrobe_edit',{'ops':'[{"op":"removeItem","id":"missing"}]'})],[('configure_furniture',{'category':'tv'}),('unknown',{})]]:
        assert t.evaluate(send,'invalid')[0]=='system'
        assert old==t.evaluate(snapshot)
    print('PASS creation, invalid operation, malformed data, unknown ID and batch rollback')
    actions=[('wardrobe_edit',{'ops':'[{"op":"setSize","W":2600}]'})]
    assert (r:=t.evaluate(send,'make it 260 cm wide'))[0]=='local',r
    assert t.evaluate('ELKA.S.project.furniture[0].w12.W')==2600
    t.evaluate("ELKA.ACT.w12undo()")
    assert t.evaluate('ELKA.S.project.furniture[0].w12.W')!=2600
    t.evaluate("ELKA.ACT.w12redo()")
    t.evaluate("ELKA.saveDesign(true)")
    t.reload()
    t.wait_for_function('window.ELKA?.S?.project')
    assert t.evaluate('ELKA.S.fur.w12.W')==2600
    t.evaluate("ELKA.S.fur=null;ELKA.ACT.recopen({dataset:{id:'d-'+ELKA.S.project.id}})")
    assert t.evaluate("ELKA.S.fur.w12.W===2600 && ELKA.S.chat.some(m=>m.text==='make it 260 cm wide')")
    assert not errors,errors
    print('PASS linked model edit, undo, redo, refresh, reopen and history')
    t.evaluate("ELKA.go('studio')")
    t.wait_for_function("ELKA.S.route==='studio'")
    t.evaluate("ELKA.CAP.local={model:'fixture'}")
    t.unroute('**/api/agent/chat')
    t.route('**/api/agent/chat',lambda route: route.fulfill(status=429,json={'error':'unavailable'}))
    old=t.evaluate(snapshot)
    assert t.evaluate(send,'change budget to 4200 JOD')[0]=='system'
    assert old==t.evaluate(snapshot)
    print('PASS provider failure preserves geometry and budget')
    for brief, expected in [('3 metre sliding wardrobe, 250 cm high, 65 cm deep', [3000,2500,650,'sliding']),('خزانة ملابس عرض ٣ متر وارتفاع ٢٤٠ سم وعمق ٦٥ سم',[3000,2400,650,'hinged'])]:
        got=t.evaluate("s=>{ELKA.W12UI.fromText(s); const w=ELKA.S.fur.w12; return [w.W,w.H,w.D,w.doors]}",brief)
        assert got==expected,got
    print('PASS Arabic and English furniture dimensions')
