"""Actual browser, simulated model replies only. Project/quote/approval regression."""
import json, os
from playwright.sync_api import sync_playwright
from workers_ai_transaction_browser import setup, send, snap, check_rounds, item, MODEL

def approve(page,reply,relay,before):
    if reply.get('confirm'):
        assert snap(page)==before,reply
        n=len(relay.requests)
        page.locator('.ai13confirm.live [data-act=ai13apply]').click()
        page.wait_for_function('!ELKA.S.aiPending')
        assert len(relay.requests)==n

def reject(page,reply,relay,before):
    assert reply.get('confirm') and snap(page)==before,reply
    n=len(relay.requests)
    page.locator('.ai13confirm.live [data-act=ai13keep]').click()
    page.wait_for_function('!ELKA.S.aiPending')
    assert snap(page)==before and len(relay.requests)==n

def kitchen(browser):
    relay,ctx,page=setup(browser)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    req={'roomLengthCm':500,'roomWidthCm':400,'ceilingHeightCm':270,'layout':'L','style':'modern',
         'cabinetMaterial':'m-walnut','countertopMaterial':'m-marble','storage':'high','islandAction':'add','islandWidthCm':180,'budgetJOD':7000,
         'appliances':{'fridge':True,'hob':True,'oven':True,'hood':True,'dw':True},
         'customerExplanation':'Warm walnut and marble create a timeless and useful cooking space.'}
    before=snap(page);relay.script(item(calls=[('plan_kitchen_design',req)]))
    r=send(page,'Create a modern L-shaped 5 by 4 metre kitchen, ceiling 270 cm, walnut fronts, marble worktop, high storage, fridge, oven, hob, hood and dishwasher, 180 cm island. My budget is 7000 JOD.',True)
    assert r['src']=='local' and r.get('engineResult'),r
    estimate=r['engineResult']['estimateJOD'];assert estimate>7000,r
    assert r['budgetReview']['gapJOD']==estimate-7000 and r.get('confirm'),r
    assert r['budgetReview']['targetJOD']==7000 and snap(page)==before,r
    approve(page,r,relay,before)
    assert page.evaluate("ELKA.S.project.budget===7000 && ELKA.S.project.room.L===500 && ELKA.S.project.room.W===400 && ELKA.S.project.cabMat==='m-walnut' && ELKA.S.project.modules.length>5 && ELKA.S.project.modules.some(m=>m.type==='island'&&!m.pen&&m.w===180)"),r
    assert estimate==page.evaluate('ELKA.total(ELKA.S.project)'),r
    assert r['engineResult']['quality']==page.evaluate('ELKA.designQuality(ELKA.S.project)'),r
    assert len(relay.requests)==1
    geometry=page.evaluate('JSON.stringify(ELKA.S.project.modules)');before=snap(page)
    relay.script(item(calls=[('update_requirements',{'cabinetMaterial':'m-oak'}),('fit_to_budget',{'targetJOD':7000,'customerExplanation':'Light oak retains the layout while the pricing engine evaluates savings.'})]))
    r=send(page,'Change the walnut cabinets to light oak and reduce the price but keep the existing cabinet geometry and island.')
    assert r['src']=='local' and r.get('engineResult'),r
    approve(page,r,relay,before)
    assert page.evaluate("ELKA.S.project.cabMat==='m-oak'&&ELKA.S.project.counterMat==='m-marble'&&ELKA.S.project.budget===7000"),r
    assert page.evaluate('JSON.stringify(ELKA.S.project.modules)')==geometry,r
    assert page.evaluate('ELKA.total(ELKA.S.project)')<estimate,r
    assert r['engineResult']['estimateJOD']==page.evaluate('ELKA.total(ELKA.S.project)'),r
    assert len(relay.requests)==2
    # Material-only AI edit shares the same kitchen toolbar history, costs no inference.
    oak=page.evaluate("ELKA.kitchenHistorySnapshot(ELKA.S.project,true)")
    assert page.evaluate("ELKA.ACT.kundo()")
    assert page.evaluate("ELKA.S.project.cabMat==='m-walnut'")
    assert page.evaluate("ELKA.ACT.kredo()")
    assert page.evaluate("ELKA.kitchenHistorySnapshot(ELKA.S.project,true)")==oak
    assert len(relay.requests)==2
    updated=page.evaluate('ELKA.total(ELKA.S.project)');print('PRICE',estimate,'to',updated)
    # An impossible enum and a malformed follow-up must leave live geometry intact.
    before=snap(page)
    relay.script(item(calls=[('update_requirements',{'cabinetMaterial':'unknown-mat'})]))
    r=send(page,'Change my cabinets again.')
    assert r['src']=='system' and r.get('errorCode')=='invalid_proposal' and snap(page)==before,r
    relay.script(item(calls=[('update_requirements',{'cabinetMaterial':'m-walnut'})]),{'raw':{'provider':'workers-ai','model':MODEL,'providerRoute':'workers-ai:'+MODEL,'message':{'content':17,'tool_calls':[]}}})
    r=send(page,'Switch back to natural walnut cabinetry.')
    assert r['src']=='system' and r.get('errorCode')=='invalid_response' and snap(page)==before,r
    relay.script(item(calls=[('update_requirements',{'cabinetMaterial':'m-walnut'})]),{'status':502,'raw':{'code':'invalid_response','reason':'empty_response'}})
    r=send(page,'Please use walnut fronts instead of oak.')
    assert r.get('toolPlanOnly') and r.get('confirm') and snap(page)==before,r
    reject(page,r,relay,before)
    relay.script(item(calls=[('update_requirements',{'cabinetMaterial':'m-walnut','customerExplanation':'Natural walnut gives the existing kitchen a warmer finish.'})]))
    r=send(page,'Please use walnut fronts instead of oak.')
    assert r['src']=='local' and r.get('engineResult'),r
    approve(page,r,relay,before)
    assert page.evaluate("ELKA.S.project.cabMat==='m-walnut'"),r
    assert page.evaluate('JSON.stringify(ELKA.S.project.modules)')==geometry
    assert not errors,errors
    check_rounds(relay,len(relay.requests));ctx.close()

def furniture(browser):
    relay,ctx,page=setup(browser)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.evaluate("ELKA.S.lang='ar'; ELKA.render()")
    req={'category':'wardrobe','widthCm':240,'heightCm':240,'depthCm':60,'material':'m-walnut','doors':'hinged','customerExplanation':'الجوز الطبيعي مع الأبواب المفصلية يعطي الخزانة طابعاً دافئاً وعملياً.'}
    relay.script(item(calls=[('configure_furniture',req)]));before=snap(page)
    r=send(page,'صمّم خزانة جوز بعرض ٢٤٠ وارتفاع ٢٤٠ وعمق ٦٠ سم بأبواب مفصلية.',True)
    assert r['src']=='local' and r.get('engineResult') and 'الجوز' in r['text'],r
    approve(page,r,relay,before)
    assert page.evaluate("ELKA.S.fur.w12.W===2400 && ELKA.S.fur.w12.H===2400 && ELKA.S.fur.w12.D===600 && ELKA.S.fur.mat==='m-walnut'"),r
    assert r['engineResult']['estimateJOD']==page.evaluate('ELKA.total(ELKA.S.project)')
    geometry=page.evaluate("JSON.stringify(ELKA.S.fur.w12.sections)");before=snap(page)
    relay.script(item(calls=[('set_piece_finish',{'material':'m-oak','customerExplanation':'السنديان الفاتح يجعل الخزانة أكثر إشراقاً بدون تغيير تقسيماتها.'})]))
    r=send(page,'غيّر الخشب إلى سنديان فاتح مع الاحتفاظ بالتقسيمات الداخلية.')
    assert r['src']=='local' and r.get('engineResult'),r
    approve(page,r,relay,before)
    assert page.evaluate("ELKA.S.fur.mat==='m-oak' && ELKA.S.project.furniture.find(f=>f.id===ELKA.S.fur.id).mat==='m-oak'"),r
    assert page.evaluate('JSON.stringify(ELKA.S.fur.w12.sections)')==geometry,r
    before=snap(page)
    relay.script(item(calls=[('wardrobe_edit',{'ops':json.dumps([{'op':'setSize','W':2600}])})]),item(content='تمت مراجعة عرض الخزانة وفق القياس المطلوب.'))
    r=send(page,'غيّر العرض إلى ٢٦٠ سم مع الاحتفاظ بالتقسيمات.')
    assert r['src']=='local',r;approve(page,r,relay,before)
    assert page.evaluate("ELKA.S.fur.w12.W===2600 && ELKA.S.project.furniture.find(f=>f.id===ELKA.S.fur.id).w12.W===2600"),r
    check_rounds(relay,4);assert not errors,errors;ctx.close()
    relay,ctx,page=setup(browser)
    req={'category':'custom','widthCm':150,'heightCm':200,'depthCm':60,'material':'m-oak','doors':'hinged','customerExplanation':'An oak storage cabinet suits a compact flexible room.'}
    relay.script(item(calls=[('configure_furniture',req)]));before=snap(page)
    r=send(page,'Make custom oak storage cabinetry with hinged doors, 150 by 200 by 60 cm.',True)
    assert r['src']=='local',r;approve(page,r,relay,before)
    assert page.evaluate("ELKA.S.fur.cat==='custom'&&ELKA.S.fur.w12.W===1500&&ELKA.S.fur.mat==='m-oak'&&ELKA.total(ELKA.S.project)>0"),r
    assert not relay.errors,relay.errors;ctx.close()

def main():
    with sync_playwright() as p:
        b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--disable-webgl'])
        kitchen(b);furniture(b);b.close()
    print('PASS simulated multi-turn kitchen budget, finish edits, rollback, recovery and bilingual editable furniture')
if __name__=='__main__': main()
