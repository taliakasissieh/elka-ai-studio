"""Real Chromium/WebKit UI; no live inference or simulated model required."""
import os
from playwright.sync_api import sync_playwright
from workers_ai_transaction_browser import setup

def run(b, lang):
    relay,ctx,page=setup(b)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.evaluate("""lang=>{const E=ELKA,S=E.S,p=S.project;S.lang=lang; p.type='kitchen'; p.draft=false;p.room={L:500,W:400,H:270,doors:[],windows:[],plumbing:'unknown'};p.answered.dims=true;p.modules=[{id:'baseline',type:'base',w:60,d:60,x:0,y:0,rot:0,run:'N'}];p.manual=false;S.undo=[];S.redo=[];S.k3=false;S.wsTab='design';E.render()}""",lang)
    page.wait_for_selector('#plan2d svg')
    def state():return page.evaluate("JSON.stringify([ELKA.S.project.modules,ELKA.total(ELKA.S.project),ELKA.Mfg.rev(ELKA.S.project),ELKA.S.project.manual])")
    def choose(code):
        page.locator('[data-act=libopen]').click()
        page.locator('[data-lib-search]').fill(code)
        card=page.locator('.elka-lib-card:visible').filter(has_text=code)
        assert card.count()==1,(code,card.count())
        card.click()
        page.wait_for_selector('#plan2d svg')
    def tap(x,y):
        pos=page.evaluate("""([x,y])=>{const svg=document.querySelector('#plan2d svg'),p=svg.createSVGPoint();p.x=x;p.y=y;const q=p.matrixTransform(svg.getScreenCTM());return {x:q.x,y:q.y}}""",[x,y])
        page.touchscreen.tap(pos['x'],pos['y'])
    def depth(a,c):assert page.evaluate('[ELKA.S.undo.length,ELKA.S.redo.length]')==[a,c]
    A=state();assert page.locator("#ws15Access").is_visible();choose('B-60');tap(150,10);B=state();assert B!=A;depth(1,0)
    choose('D-60');tap(270,10);C=state();assert C!=B;depth(2,0)
    assert page.evaluate("ELKA.S.project.modules.length===3 && new Set(ELKA.S.project.modules.map(m=>m.id)).size===3 && ELKA.S.project.extras.length===0")
    choose('B-60');tap(150,10);assert state()==C;depth(2,0)
    page.locator('[data-act=libcancel]').click()
    assert page.locator('#ws15Access [data-act=kredo]').count()==1
    page.locator('#ws15Access [data-act=kundo]').click();assert state()==B;depth(1,1)
    page.locator('#ws15Access [data-act=kundo]').click();assert state()==A;depth(0,2)
    page.locator('#ws15Access [data-act=kredo]').click();assert state()==B;depth(1,1)
    page.locator('#ws15Access [data-act=kredo]').click();assert state()==C;depth(2,0)
    page.locator('#ws15Access [data-act=kundo]').click();assert state()==B
    choose('B-80');tap(300,10);assert state()!=B and state()!=C;depth(2,0)
    assert page.locator('#ws15Access [data-act=kredo]').is_disabled()
    # A room edit is one complete revision, not old cabinets with new room dimensions.
    prior=page.evaluate("ELKA.kitchenHistorySnapshot(ELKA.S.project,true)")
    page.evaluate("()=>{const el=document.querySelector('[data-room=L]');el.value='550';el.dispatchEvent(new Event('change',{bubbles:true}))}")
    changed=page.evaluate("ELKA.kitchenHistorySnapshot(ELKA.S.project,true)")
    assert changed!=prior and page.evaluate('ELKA.S.project.room.L')==550
    page.locator('#ws15Access [data-act=kundo]').click()
    assert page.evaluate("ELKA.kitchenHistorySnapshot(ELKA.S.project,true)")==prior
    page.locator('#ws15Access [data-act=kredo]').click()
    assert page.evaluate("ELKA.kitchenHistorySnapshot(ELKA.S.project,true)")==changed
    result=page.evaluate("()=>{const E=ELKA,S=E.S,U=E.AIUndo; U.stack=[];U.redo=[];const before=E.aiState();S.project.cabMat='m-walnut';U.push('fixture AI finish',before);S.project.modules[0].w=70;const tools=[];E.AI13.addTools(tools,[]);const r=tools.find(t=>t.name==='undo_last_ai_change').execute({});return {r,width:S.project.modules[0].w}}")
    assert result['r']['ok'] is False and result['width']==70,result
    result=page.evaluate("()=>{const E=ELKA,S=E.S,U=E.AIUndo;U.stack=[];U.redo=[];const before=E.aiState();S.project.cabMat='m-oak';const id=U.push('fixture AI finish',before);const u=U.undo(id);const r=U.redoLast();return {u,r,mat:S.project.cabMat}}")
    assert result['u']['ok'] and result['r']['ok'] and result['mat']=='m-oak',result
    result=page.evaluate("()=>{const E=ELKA,S=E.S,U=E.AIUndo;U.undo(U.top().id);S.project.modules[0].w=75;const r=U.redoLast();return {r,width:S.project.modules[0].w}}")
    assert not result['r'].get('ok') and result['width']==75,result
    assert len(relay.requests)==0,relay.requests
    assert not errors,errors
    ctx.close()

def desktop(b):
    relay,ctx,page=setup(b)
    page.set_viewport_size({'width':1700,'height':1000})
    page.evaluate("""()=>{const E=ELKA,S=E.S,p=S.project;S.lang='en';p.type='kitchen';p.draft=false;p.room={L:500,W:400,H:270,doors:[],windows:[],plumbing:'unknown'};p.answered.dims=true;p.modules=[{id:'baseline',type:'base',w:60,d:60,x:0,y:0,rot:0,run:'N'}];p.manual=true;S.undo=[];S.redo=[];S.k3=false;S.wsTab='design';S.wsPane.right=true;E.render()}""")
    page.locator('[data-act=libopen]').click()
    page.locator('[data-lib-search]').fill('B-60')
    source=page.locator('.elka-lib-card:visible').filter(has_text='B-60')
    svg=page.locator('#plan2d svg');pos=page.evaluate("""()=>{const s=document.querySelector('#plan2d svg'),p=s.createSVGPoint();p.x=150;p.y=10;const q=p.matrixTransform(s.getScreenCTM()),r=s.getBoundingClientRect();return {x:q.x-r.x,y:q.y-r.y}}""")
    source.drag_to(svg,target_position=pos)
    assert page.evaluate('ELKA.S.project.modules.length')==2
    page.locator('.ws-tool').click(position={'x':5,'y':5})
    page.keyboard.press('Control+z');assert page.evaluate('ELKA.S.project.modules.length')==1
    page.keyboard.press('Control+Shift+z');assert page.evaluate('ELKA.S.project.modules.length')==2
    assert len(relay.requests)==0
    ctx.close()

def main():
    with sync_playwright() as p:
        b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--disable-webgl'])
        for lang in ['en','ar']:run(b,lang)
        desktop(b);b.close()
    print('PASS bilingual searchable parametric library, tap placement, rejection, quote/manufacturing revisions, multi-step undo/redo, no AI usage')
if __name__=='__main__':main()
