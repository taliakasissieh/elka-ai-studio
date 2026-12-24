"""Browser regression: actual editable engine, simulated model replies only."""
import json,os
from playwright.sync_api import sync_playwright
from workers_ai_transaction_browser import setup,send,snap,item
from multi_turn_reliability_browser import approve

def main():
    with sync_playwright() as p:
        b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-webgl'])
        relay,ctx,page=setup(b)
        req={'category':'wardrobe','widthCm':240,'heightCm':240,'depthCm':60,'material':'m-walnut','doors':'hinged','customerExplanation':'Natural walnut creates a practical warm wardrobe.'}
        relay.script(item(calls=[('configure_furniture',req)]));before=snap(page);r=send(page,'Create a walnut wardrobe 240 by 240 by 60 cm with hinged doors.',True);approve(page,r,relay,before)
        def resize(width,explanation='A wider wardrobe preserves existing storage with more room.',material=None):
            args={'ops':json.dumps([{'op':'setSize','W':width}]),'customerExplanation':explanation}
            if material:args['material']=material
            return args
        def rejected(args,prompt):
            old=snap(page);n=len(relay.requests);relay.script(item(calls=[('wardrobe_edit',args)]))
            r=send(page,prompt);assert r['src']=='system' and r.get('errorCode')=='invalid_proposal' and snap(page)==old,r
            assert len(relay.requests)==n+1
        rejected(resize(2603),'Make the wardrobe 2603 mm wide.')
        rejected(resize(9999),'Make the wardrobe 9999 mm wide.')
        rejected(resize(2600,material='m-oak'),'Resize the wardrobe to 260 cm only, keep walnut.')
        rejected({'ops':json.dumps([{'op':'setSize','W':2600},{'op':'set','doors':'open'}]),'material':'m-oak','customerExplanation':'The finish and internal layout are revised.'},'Resize the wardrobe to 260 cm and change to light oak.')
        old=snap(page);n=len(relay.requests);relay.script(item(calls=[('wardrobe_edit',resize(2605))]))
        r=send(page,'Resize its width to exactly 2605 mm and keep all other settings.');assert r['engineResult']['furniture']['sizeMm']==[2605,2400,600],r
        assert r['engineResult']['furniture']['sizeCm'][0]==260.5 and len(relay.requests)==n+1,r
        approve(page,r,relay,old);assert page.evaluate('ELKA.S.fur.w12.W===2605&&ELKA.S.fur.w===260.5')
        # Old rounded legacy records must not silently change the authoritative
        # dimensions, engineering panels or price on reopening.
        exact=page.evaluate("({panels:ELKA.W12.panels(ELKA.S.fur.w12),price:ELKA.total(ELKA.S.project)})")
        page.evaluate("ELKA.S.fur.w=261; ELKA.S.project.furniture.find(f=>f.id===ELKA.S.fur.id).w=261")
        assert page.evaluate('ELKA.total(ELKA.S.project)')==exact['price']
        ident=page.evaluate("ELKA.saveDesign(true).id")
        page.evaluate("id=>ELKA.ACT.recopen({dataset:{id}})",ident)
        page.wait_for_function("ELKA.S.fur?.w12?.W===2605&&ELKA.S.fur.w===260.5")
        assert page.evaluate("ELKA.W12.panels(ELKA.S.fur.w12)")==exact['panels']
        assert page.evaluate('ELKA.total(ELKA.S.project)')==exact['price']
        old=snap(page);n=len(relay.requests);relay.script(item(calls=[('wardrobe_edit',resize(2600,'I have applied the new width of 260 cm.'))]),item(content='A slightly narrower wardrobe retains the existing storage.'))
        r=send(page,'Resize its width to 260 cm.');assert r.get('engineResult') and len(relay.requests)==n+2,r
        approve(page,r,relay,old);assert page.evaluate('ELKA.S.fur.w12.W===2600')
        ctx.close();b.close()
    print('PASS exact mm, requested finish only, invalid resize rollback, no extra call for valid explanation, safe continuation otherwise')
if __name__=='__main__':main()
