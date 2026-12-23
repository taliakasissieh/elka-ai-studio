"""Regression for the actual private-review Safari enum failure; provider replies are simulated."""
import json, os
from playwright.sync_api import sync_playwright
from workers_ai_transaction_browser import setup, send, check_rounds, item

def validate_schema(node):
    if isinstance(node, dict):
        if 'enum' in node:
            assert isinstance(node['enum'], list) and node['enum'], node
        for value in node.values():
            validate_schema(value)
    elif isinstance(node, list):
        for value in node:
            validate_schema(value)

def audit(relay):
    for request in relay.requests:
        validate_schema(request.get('tools', []))
    schemas={t['function']['name']:t['function']['parameters'] for t in relay.requests[0]['tools']}
    for name in ('plan_kitchen_design','update_requirements'):
        styles=schemas[name]['properties']['style']['enum']
        assert 'modern' in styles and 'industrial' in styles and 'luxury' in styles,styles
        assert 'warm' not in styles and 'japandi' not in styles,styles
    assert 'wardrobe' in schemas['configure_furniture']['properties']['category']['enum']

def snapshot(page):
    return page.evaluate("JSON.stringify([ELKA.S.project,ELKA.S.fur,ELKA.S.furEdit,ELKA.S.undo,ELKA.S.redo])")

def main():
    with sync_playwright() as p:
        if os.getenv('ELKA_BROWSER')=='webkit':
            browser=p.webkit.launch()
        else:
            browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--disable-webgl'])
        relay,ctx,page=setup(browser)
        errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
        req={'roomLengthCm':500,'roomWidthCm':400,'ceilingHeightCm':270,'layout':'straight','style':'modern',
             'cabinetMaterial':'m-walnut','storage':'high','islandAction':'add','islandWidthCm':180,'budgetJOD':7000,
             'appliances':{'fridge':True,'hob':True,'oven':True,'hood':True},'lighting':{'plinth':True,'inCabinet':True,'pendants':False},
             'customerExplanation':'Warm walnut and modern lines make the design inviting and practical.'}
        relay.script(item(calls=[('plan_kitchen_design',req)]))
        r=send(page,'Design a modern 5 by 4 metre kitchen with 270 cm ceiling, straight walnut cabinets, high storage, fridge, hob, oven, hood, plinth and inside lighting, 180 cm island, budget 7000 JOD.',True)
        assert r['src']=='local' and r.get('engineResult'),r
        if r.get('confirm'):
            n=len(relay.requests); page.locator('.ai13confirm.live [data-act=ai13apply]').click(); page.wait_for_function('!ELKA.S.aiPending'); assert len(relay.requests)==n
        assert page.evaluate("""()=>{const p=ELKA.S.project;return p.style==='modern'&&p.storage==='high'&&p.layout==='straight'&&p.cabMat==='m-walnut'&&p.appliances.oven&&p.lighting.plinth&&p.lighting.inside&&p.modules.some(m=>m.type==='island'&&m.w===180)}"""),r
        assert r['engineResult']['estimateJOD']==page.evaluate('ELKA.total(ELKA.S.project)'),r
        audit(relay)
        geometry=page.evaluate('JSON.stringify(ELKA.S.project.modules)')
        relay.script(item(calls=[('update_requirements',{'style':'industrial','customerExplanation':'Industrial accents offer a stronger character.'})]))
        r=send(page,'Make the existing kitchen industrial style.')
        assert r['src']=='local' and r.get('engineResult') and page.evaluate("ELKA.S.project.style==='industrial'"),r
        assert page.evaluate('JSON.stringify(ELKA.S.project.modules)')==geometry
        before=snapshot(page)
        for bad in ({'style':'japandi'},{'lighting':{'plinth':True,'unlisted':True}},{'storage':'impossible'}):
            relay.script(item(calls=[('update_requirements',{'cabinetMaterial':'m-oak',**bad})]))
            failed=send(page,'Change the current kitchen configuration.')
            assert failed['src']=='system' and failed.get('errorCode')=='invalid_proposal',failed
            assert snapshot(page)==before,failed
        audit(relay)
        check_rounds(relay,5)
        assert not errors,errors
        ctx.close()
        relay,ctx,page=setup(browser)
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        relay.script(item(calls=[('configure_furniture',{'category':'wardrobe','widthCm':240,'heightCm':240,'depthCm':60,'material':'m-walnut','doors':'hinged','customerExplanation':'Walnut and hinged doors create a warm practical wardrobe.'})]))
        r=send(page,'Create a 240 by 240 by 60 cm walnut hinged wardrobe.',True)
        assert r['src']=='local' and page.evaluate("ELKA.S.fur?.w12?.W===2400 && ELKA.S.fur.w12.doors==='hinged'"),r
        audit(relay)
        relay.script(item(calls=[('wardrobe_edit',{'ops':json.dumps([{'op':'set','light':True}])})]),item(content='Interior lighting makes storage easier to use.'))
        r=send(page,'Turn on the wardrobe interior lighting.')
        assert r['src']=='local' and page.evaluate('ELKA.S.fur.w12.light'),r
        before=snapshot(page)
        relay.script(item(calls=[('wardrobe_edit',{'ops':json.dumps([{'op':'set','doors':'invalid'}])})]))
        r=send(page,'Change the wardrobe door system.')
        assert r['src']=='system' and snapshot(page)==before,r
        audit(relay)
        check_rounds(relay,4)
        assert not errors,errors
        ctx.close();browser.close()
    print('PASS provider-shaped enum, kitchen style/nested fields, wardrobe JSON operations, invalid schema rollback and outgoing schemas')
if __name__=='__main__': main()
