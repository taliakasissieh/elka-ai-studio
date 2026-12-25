"""UI-only budget card fixture. All external requests blocked; no live AI."""
import os, json, mimetypes
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
ORIGIN='http://elka-budget.fixture'
with sync_playwright() as P:
    b=P.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-webgl'])
    for lang in ('en','ar'):
        ctx=b.new_context(viewport={'width':393,'height':852},has_touch=True)
        ctx.add_init_script(f"localStorage.setItem('elka.lang','{lang}')")
        def route(r):
            u=urlparse(r.request.url)
            if u.scheme+'://'+u.netloc!=ORIGIN: return r.abort()
            f=ROOT/(u.path.lstrip('/') or 'index.html')
            if f.is_file(): return r.fulfill(path=str(f),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
            return r.fulfill(status=404,body='')
        ctx.route('**/*',route)
        pg=ctx.new_page();pg.goto(ORIGIN+'/#studio')
        pg.wait_for_selector('#chatlog')
        pg.evaluate("""() => {
          const E=ELKA;const m={id:'budget-fixture',role:'assistant',src:'local',text:'Fixture',confirm:{reasons:['budget','incomplete_reply'],before:0,after:8100},budgetReview:{targetJOD:7000,estimateJOD:8100,gapJOD:1100,beforeJOD:0,minimumJOD:7600,requiresApproval:true,locked:['cabMat','island'],changes:[{field:'lighting.plinth',from:true,to:false}],alternatives:[{estimateJOD:7600,savingsJOD:500,changes:[{field:'counterMat',from:'m-quartz',to:'m-granite'},{field:'lighting.inside',from:true,to:false}]}]}};
          E.S.chat.push(m);E.S.aiPending={msgId:m.id};E.Agent.paint();
        }""")
        card=pg.locator('.ai15-budget')
        assert card.count()==1 and card.is_visible()
        for k in ('proposed','target','estimate','over','locked','alternatives','altHint','field.interiorLight','selectedProposed','field.plinth'):
            assert pg.evaluate(f"ELKA.t('ai15.budget.{k}')") in card.inner_text(),k
        for n in (7000,8100,1100,7600,500):
            assert pg.evaluate('(n)=>ELKA.m(n)',n) in card.inner_text(),n
        assert pg.locator('[data-act=ai13apply]').count()==1
        assert pg.evaluate("ELKA.t('ai13.why.c.incomplete_reply')") in pg.locator('.ai13confirm.live').inner_text()
        assert card.locator('button').count()==0
        pg.evaluate("ELKA.S.chat.at(-1).confirm.done='applied';ELKA.S.aiPending=null;ELKA.Agent.paint()")
        assert pg.evaluate("ELKA.t('ai15.budget.actual')") in card.inner_text()
        assert pg.evaluate("ELKA.t('ai15.budget.selectedApplied')") in card.inner_text()
        pg.evaluate("ELKA.S.chat.at(-1).budgetReview.alternatives=[];ELKA.Agent.paint()")
        assert pg.evaluate("ELKA.t('ai15.budget.noCandidate')") in card.inner_text()
        assert pg.locator('.ai15-budget-alts ol').count()==0
        assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth')
        ctx.close();print(f'PASS {lang} exact budget gap, locks, candidates, confirmation and no-fake status')
    b.close()
