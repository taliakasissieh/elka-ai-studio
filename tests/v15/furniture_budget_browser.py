"""Actual browser; provider fixtures only. Furniture budget alternatives never auto-apply."""
import os
from playwright.sync_api import sync_playwright
from workers_ai_transaction_browser import setup,send,item,snap
from multi_turn_reliability_browser import approve

def main():
    with sync_playwright() as p:
        b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--disable-webgl'])
        relay,ctx,page=setup(b)
        req={'category':'wardrobe','widthCm':240,'heightCm':240,'depthCm':60,'material':'m-walnut','doors':'hinged','customerExplanation':'Natural walnut and hinged doors suit this spacious wardrobe.'}
        relay.script(item(calls=[('configure_furniture',req)]));old=snap(page)
        r=send(page,'Create an editable walnut wardrobe 240 by 240 by 60 cm, budget 100 JOD.',True)
        assert r.get('confirm') and r['budgetReview']['targetJOD']==100 and r['budgetReview']['gapJOD']>0
        assert snap(page)==old
        # Explicit finish remains locked; if any saving is possible, no finish is substituted.
        assert all(c['field']!='cabMat' for a in r['budgetReview']['alternatives'] for c in a['changes'])
        approve(page,r,relay,old);assert page.evaluate("ELKA.S.fur.mat==='m-walnut'")
        geom=page.evaluate('JSON.stringify(ELKA.S.fur.w12.sections)');old=snap(page)
        relay.script(item(calls=[('set_piece_finish',{'material':'m-oak','customerExplanation':'Light oak creates a bright calm look without changing storage.'}),('fit_to_budget',{'targetJOD':100,'customerExplanation':'The pricing engine compares remaining cost options for the selected finish.'})]))
        r=send(page,'Change walnut to light oak and reduce the price.')
        assert r.get('confirm') and r['budgetReview']['gapJOD']>0 and snap(page)==old,r
        assert all(c['field']!='cabMat' for a in r['budgetReview']['alternatives'] for c in a['changes'])
        approve(page,r,relay,old)
        assert page.evaluate("ELKA.S.fur.mat==='m-oak'")
        assert page.evaluate('JSON.stringify(ELKA.S.fur.w12.sections)')==geom
        assert page.evaluate('ELKA.total(ELKA.S.project)')==r['engineResult']['estimateJOD']
        page.evaluate('ELKA.S.project.budget=10000')
        prior=page.evaluate('ELKA.total(ELKA.S.project)'); old=snap(page)
        relay.script(item(calls=[('fit_to_budget',{'customerExplanation':'The existing finish is preserved while checking for lower cost options.'})]))
        r=send(page,'Reduce the price, please.')
        assert r['budgetReview']['costGoal'] and r['budgetReview']['customerBudgetJOD']==10000 and r['budgetReview']['targetJOD']==prior-1 and snap(page)==old,r
        assert page.evaluate('ELKA.S.project.budget===10000')
        ctx.close();b.close()
    print('PASS furniture budget warning, exact estimate, named finish locks and unchanged geometry')
if __name__=='__main__':main()
