"""Actual browser; provider fixtures only. No cross-project pending/undo or late edits."""
import os
from playwright.sync_api import sync_playwright
from workers_ai_transaction_browser import setup,send,item,snap
from multi_turn_reliability_browser import approve

def main():
    with sync_playwright() as p:
        b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--disable-webgl'])
        relay,ctx,page=setup(b)
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        req={'roomLengthCm':500,'roomWidthCm':400,'ceilingHeightCm':270,'layout':'straight','cabinetMaterial':'m-walnut','storage':'high','islandAction':'add','islandWidthCm':180,'customerExplanation':'Natural walnut creates a warm and practical kitchen.'}
        relay.script(item(calls=[('plan_kitchen_design',req)]));old=snap(page)
        r=send(page,'Make a walnut kitchen 500 by 400 cm with a 180 cm island.',True);approve(page,r,relay,old)
        saved=page.evaluate("ELKA.saveDesign(true).id");old=snap(page)
        assert page.evaluate('!!ELKA.AIUndo.top()')
        relay.script(item(calls=[('plan_kitchen_design',{'islandAction':'remove','customerExplanation':'Removing the island creates an open central circulation area.'})]))
        r=send(page,'Remove the island from the current kitchen.')
        assert r.get('confirm') and snap(page)==old
        assert page.evaluate("ELKA.persistAIChat().at(-1).text.includes(ELKA.t('ai13.done.superseded'))")
        # Reopen an identical snapshot: pending approval cannot commit, and undo cleared.
        page.evaluate("id=>ELKA.ACT.recopen({dataset:{id}})",saved)
        assert page.evaluate("!ELKA.S.aiPending&&!ELKA.AIUndo.top()&&!ELKA.AIUndo.redo.length")
        assert page.evaluate("ELKA.S.project.modules.some(m=>m.type==='island')")
        # A late result against identical snapshot is discarded, not executed.
        relay.hold=True;relay.script(item(content='Old project response must not appear.'))
        page.evaluate("()=>{window.late=ELKA.Agent.send('Please change the fronts to oak.')}")
        page.wait_for_function("ELKA.Agent.busy()")
        for _ in range(80):
            if relay.held:break
            page.wait_for_timeout(50)
        assert relay.held
        page.evaluate("id=>ELKA.ACT.recopen({dataset:{id}})",saved);reopened=snap(page)
        relay.release()
        assert page.evaluate("window.late") is None
        assert snap(page)==reopened
        assert page.evaluate("!ELKA.S.chat.some(m=>m.text?.includes('Old project response'))")
        # Demo round-trip does not lose the editor or manual geometry history.
        page.evaluate("ELKA.S.fur=ELKA.newFurniture('wardrobe');ELKA.S.furEdit=ELKA.S.fur.id;ELKA.S.undo=['fixture'];ELKA.S.redo=['redo'];")
        editor=page.evaluate("JSON.stringify([ELKA.S.fur,ELKA.S.furEdit,ELKA.S.undo,ELKA.S.redo])")
        page.evaluate("ELKA.Demo.start();ELKA.Demo.stop()")
        assert page.evaluate("JSON.stringify([ELKA.S.fur,ELKA.S.furEdit,ELKA.S.undo,ELKA.S.redo])")==editor
        # Start a fresh project: no chat, pending/undo state or old voice replay.
        page.evaluate("ELKA.Voice.setMode('voice'); ELKA.Voice.set('speaking'); ELKA.Voice.lastSpoken={text:'Old project'};ELKA.ACT.newproj();ELKA.ACT.mconfirm()")
        assert page.evaluate("!ELKA.S.chat.some(m=>!m.greet)&&!ELKA.S.furEdit&&!ELKA.S.aiPending&&!ELKA.AIUndo.top()&&!ELKA.Voice.lastSpoken"),page.evaluate("({chat:ELKA.S.chat,fur:ELKA.S.fur,furEdit:ELKA.S.furEdit,pending:!!ELKA.S.aiPending,undo:!!ELKA.AIUndo.top(),voice:ELKA.Voice.lastSpoken})")
        assert page.evaluate("ELKA.S.project.modules.length===0")
        page.wait_for_timeout(800)
        assert page.evaluate("ELKA.Voice.mode==='text'&&ELKA.Talk.stoppedByUser&&ELKA.Voice.state!=='listening'")
        assert not errors,errors
        ctx.close();b.close()
    print('PASS identical-project reopen cancels confirmation and late reply; new project isolates chat, geometry, undo and speech')
if __name__=='__main__':main()
