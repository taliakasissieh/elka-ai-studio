"""One-call model-provided explanation + separate verified deterministic results."""
import os,json
from playwright.sync_api import sync_playwright
from workers_ai_transaction_browser import setup,send,snap,check_rounds,item
def main():
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--disable-webgl'])
        relay,ctx,page=setup(browser)
        req={'roomLengthCm':500,'roomWidthCm':400,'ceilingHeightCm':270,'layout':'straight','cabinetMaterial':'m-walnut','storage':'high','islandAction':'add','islandWidthCm':180,'budgetJOD':7000,'customerExplanation':'Warm walnut and ample storage provide an inviting, practical concept.'}
        relay.script(item(calls=[('plan_kitchen_design',req)]))
        r=send(page,'Design a 5 by 4 metre kitchen, 270 cm ceiling, straight warm walnut cabinets, lots of storage, 180 cm island. My budget is 7000 JOD.',True)
        assert r['provider']=='workers-ai' and r['text']==req['customerExplanation'],r
        assert r['engineResult']['estimateJOD']==page.evaluate('ELKA.total(ELKA.S.project)'),r
        assert page.evaluate("ELKA.S.project.modules.some(m=>m.type==='island' && m.w===180)"),r
        assert page.locator('#chatlog').inner_text().find('Design engine result')>=0
        check_rounds(relay,1)
        relay.script(item(calls=[('update_requirements',{'cabinetMaterial':'m-oak','customerExplanation':'Light oak makes the existing kitchen feel brighter.'})]))
        geometry=page.evaluate('JSON.stringify(ELKA.S.project.modules)')
        r=send(page,'Change the cabinet finish to light oak.')
        assert r['provider']=='workers-ai' and r.get('engineResult'),r
        assert page.evaluate("ELKA.S.project.cabMat==='m-oak'") and page.evaluate('JSON.stringify(ELKA.S.project.modules)')==geometry,r
        check_rounds(relay,2);ctx.close()
        relay,ctx,page=setup(browser);before=snap(page)
        invalid={**req,'islandWidthCm':999}
        relay.script(item(calls=[('plan_kitchen_design',invalid)]),item(content='Fixture model could not fit that request.'))
        r=send(page,'Design a kitchen with an impossibly large island.',True)
        assert r['src']=='system' and snap(page)==before,r
        assert not r.get('engineResult'),r
        check_rounds(relay,2);ctx.close()
        relay,ctx,page=setup(browser);before=snap(page)
        relay.script(item(calls=[('update_requirements',{'cabinetMaterial':'m-oak'}),('plan_kitchen_design',invalid)]),item(content='Fixture model received a validation refusal.'))
        r=send(page,'Change the finish and add an impossibly large island.',True)
        assert r['src']=='system' and snap(page)==before and not r.get('engineResult'),r
        check_rounds(relay,2);ctx.close()
        relay,ctx,page=setup(browser)
        relay.script(item(calls=[('configure_furniture',{'category':'wardrobe','widthCm':240,'heightCm':240,'depthCm':60,'material':'m-walnut','doors':'hinged','customerExplanation':'Walnut and hinged doors create a warm, practical wardrobe.'})]))
        r=send(page,'Create a 240 by 240 by 60 cm walnut hinged wardrobe.',True)
        assert r['provider']=='workers-ai' and r['engineResult']['furniture']['sizeCm']==[240,240,60],r
        assert page.evaluate("ELKA.S.fur.w12.W===2400 && ELKA.S.project.furniture[0].w12.W===2400"),r
        check_rounds(relay,1);ctx.close();browser.close()
    print('PASS one provider call each for complete kitchen, simple finish edit and wardrobe; invalid plan rollback')
if __name__=='__main__': main()
