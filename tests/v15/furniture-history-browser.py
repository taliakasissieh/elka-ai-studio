"""Actual browser editor, simulated AI provider. No live inference."""
import json,os
from playwright.sync_api import sync_playwright
from workers_ai_transaction_browser import setup,send,snap,item
from multi_turn_reliability_browser import approve

def main():
    with sync_playwright() as p:
        b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-webgl'])
        relay,ctx,page=setup(b);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        # Exact undo before provider consent (empty kitchen stack).
        empty=page.evaluate("ELKA.Agent.send('undo')")
        assert empty['historyApplied'] is False and len(relay.requests)==0,empty
        req={'category':'wardrobe','widthCm':240,'heightCm':240,'depthCm':60,'material':'m-walnut','doors':'hinged','customerExplanation':'Natural walnut creates a practical warm wardrobe.'}
        relay.script(item(calls=[('configure_furniture',req)]));old=snap(page)
        r=send(page,'Create a walnut wardrobe 240 by 240 by 60 cm with hinged doors.',True);approve(page,r,relay,old)
        page.evaluate("ELKA.go('furniture')")
        page.wait_for_selector('.w12-library-grid')
        assert page.locator('.w12-library-grid button').count()==10
        def state():
            return page.evaluate("JSON.stringify([ELKA.S.fur,ELKA.S.project.furniture.find(f=>f.id===ELKA.S.fur.id),ELKA.total(ELKA.S.project),ELKA.W12.panels(ELKA.S.fur.w12),ELKA.Mfg.rev(ELKA.S.project)])")
        def depth(a,c):assert page.evaluate('[ELKA.S.w12s.undo.length,ELKA.S.w12s.redo.length]')==[a,c]
        A=state();depth(0,0);n=len(relay.requests)
        field=page.locator('[data-w12in=W]');field.fill('245.5');field.press('Tab')
        page.wait_for_function('ELKA.S.fur.w12.W===2455 && ELKA.S.project.furniture.find(f=>f.id===ELKA.S.fur.id).w12.W===2455')
        B=state();depth(1,0)
        page.locator('details.ctl').filter(has=page.locator('[data-act=fmat]')).locator('summary').click()
        page.locator('[data-act=fmat][data-v=m-oak]').click()
        C=state();depth(2,0);assert C!=B
        assert page.evaluate("ELKA.Agent.send('undo')")['historyApplied'] is True;assert state()==B;depth(1,1)
        assert page.evaluate("ELKA.Agent.send('تراجع')")['historyApplied'] is True;assert state()==A;depth(0,2)
        assert page.evaluate("ELKA.Agent.send('redo')")['historyApplied'] is True;assert state()==B
        assert page.evaluate("ELKA.Agent.send('إعادة التغيير')")['historyApplied'] is True;assert state()==C;depth(2,0)
        assert len(relay.requests)==n
        assert page.evaluate("ELKA.historyCommandKind('redo the kitchen in green')===null")
        # One genuine-model-shaped fixture turn is one full linked history entry.
        args={'ops':json.dumps([{'op':'setSize','W':2605}]),'material':'m-walnut','customerExplanation':'Walnut and the requested exact width preserve the existing storage.'}
        relay.script(item(calls=[('wardrobe_edit',args)]));old=snap(page)
        r=send(page,'Resize to exactly 2605 mm and change the finish to walnut.');approve(page,r,relay,old)
        assert page.evaluate("ELKA.S.fur.w12.W===2605&&ELKA.S.fur.mat==='m-walnut'"),r
        D=state();depth(3,0);assert page.evaluate('ELKA.ACT.w12undo()');assert state()==C
        assert page.evaluate('ELKA.ACT.w12redo()');assert state()==D;depth(3,0)
        ident=page.evaluate("ELKA.saveDesign(true).id")
        page.reload();page.wait_for_function('window.ELKA&&ELKA.W12UI')
        page.evaluate("id=>ELKA.ACT.recopen({dataset:{id}})",ident);page.wait_for_selector('.w12-library-grid')
        assert state()==D;depth(3,0)
        assert page.evaluate('ELKA.ACT.w12undo()');assert state()==C
        assert page.evaluate('ELKA.ACT.w12redo()');assert state()==D
        # New linked piece never inherits old piece's history.
        first=page.evaluate("ELKA.S.fur.id");first_piece=page.evaluate("JSON.stringify(ELKA.S.fur)")
        page.locator('.w12-library-grid [data-v=tv]').click();page.wait_for_function("ELKA.S.fur.cat==='tv'");depth(0,0)
        assert page.evaluate('ELKA.ACT.w12undo()') is False
        page.locator('[data-act=fadd]').click()
        assert page.evaluate("ELKA.S.furEdit===ELKA.S.fur.id && ELKA.S.project.furniture.length===2")
        assert page.locator('#w12SavedPieces .flist li').count()==2
        # Switch back, original design remains byte-identical.
        page.locator('#w12SavedPieces [data-act=fedit][data-id="'+first+'"]').click()
        assert page.evaluate("JSON.stringify(ELKA.S.fur)")==first_piece
        assert page.evaluate('ELKA.ACT.w12undo()') is False
        assert len(relay.requests)==n+1,relay.requests
        assert not errors,errors
        ctx.close()
        relay,ctx,page=setup(b)
        page.goto(page.url.split('#')[0]+'#welcome');page.locator('.ws15-release a[href="#furniture"]').click()
        page.locator('.w12-library-grid [data-v=tv]').click()
        page.locator('[data-act=fadd]').click()
        assert page.evaluate("ELKA.S.project.type==='tv'&&ELKA.S.project.draft===false&&ELKA.S.furEdit===ELKA.S.fur.id")
        rec=page.evaluate("ELKA.saveDesign(true).id");page.evaluate("id=>ELKA.ACT.recopen({dataset:{id}})",rec)
        page.wait_for_selector('.w12-library-grid')
        assert len(relay.requests)==0
        ctx.close();b.close()
    print('PASS full W12 linked history, exact bilingual undo/redo, AI edit, saved reload, piece boundary, ten templates, no history AI usage')
if __name__=='__main__':main()
