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
    t.wait_for_function("ELKA.S.route==='furniture'")
    t.unroute('**/api/agent/chat')
    t.route('**/api/agent/chat',reply)
    t.on('dialog',lambda d:d.accept())
    t.evaluate("ELKA.Voice.setMode('live')")
    t.wait_for_timeout(250)
    assert t.evaluate("ELKA.S.route==='furniture' && !document.getElementById('vdock').hidden")
    actions=[('set_piece_finish',{'material':'m-oak'})]
    assert (res:=t.evaluate(send,'Change to oak'))[0]=='local',res
    assert t.evaluate("ELKA.S.fur.mat==='m-oak'")
    import json
    section=t.evaluate('ELKA.S.fur.w12.sections[0].id')
    actions=[('wardrobe_edit',{'ops':json.dumps([{'op':'makeLong','sec':section,'use':'longDresses'}])})]
    assert (res:=t.evaluate(send,'بدي مساحة للفساتين الطويلة'))[0]=='local',res
    assert t.evaluate("ELKA.S.fur.w12.sections[0].items.some(i=>i.k==='rail' && i.use==='longDresses')")
    actions=[('wardrobe_edit',{'ops':json.dumps([{'op':'addDrawers','sec':section,'n':1}])})]
    old=t.evaluate(snapshot)
    assert t.evaluate(send,'Add a drawer under the long rail')[0]=='system'
    assert t.evaluate(snapshot)==old
    section=t.evaluate('ELKA.S.fur.w12.sections[1].id')
    count="ELKA.S.fur.w12.sections[1].items.filter(i=>i.k==='drawers').reduce((n,i)=>n+i.n,0)"
    before=t.evaluate(count)
    actions=[('wardrobe_edit',{'ops':json.dumps([{'op':'addDrawers','sec':section,'n':1}])})]
    assert (res:=t.evaluate(send,'Add a drawer in section two'))[0]=='local',res
    assert t.evaluate(count)==before+1
    assert t.evaluate("ELKA.S.fur.w12.sections[0].items.some(i=>i.k==='drawers')")
    assert not errors,errors
    print('PASS wardrobe live dock, oak, long hanging and drawer edits')
    t.evaluate("ELKA.Voice.setMode('text'); ELKA.go('studio')")
    t.wait_for_function("ELKA.S.route==='studio'")
    base,filler=t.evaluate("""()=>{
      const E=ELKA,p=E.S.project=E.newProject(); E.S.fur=null;
      p.modules=E.generateLayout(p);
      return [p.modules.find(m=>m.type==='base'&&m.x===100),p.modules.find(m=>m.type==='filler'&&m.x===150)];
    }""")
    actions=[('position_module',{'id':base['id'],'x':105,'y':0}),
             ('position_module',{'id':filler['id'],'x':100,'y':0})]
    assert (res:=t.evaluate(send,'Move the cabinet 5 cm right and shift its filler'))[0]=='local',res
    assert t.evaluate("id=>ELKA.S.project.modules.find(m=>m.id===id).x",base['id'])==105
    old=t.evaluate(snapshot)
    actions=[('position_module',{'id':base['id'],'x':155,'y':0})]
    assert t.evaluate(send,'Move it onto the sink')[0]=='system'
    assert t.evaluate(snapshot)==old
    print('PASS kitchen cabinet move and collision rollback')
