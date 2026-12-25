"""Real browser, simulated provider only: three-call review turns, editable geometry and rollback."""
import json, os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'v13'))
import mock_relay
from mock_relay import Relay, RELAY
ORIGIN=os.getenv('ELKA_TEST_ORIGIN','http://127.0.0.1:8765')
mock_relay.ORIGIN=ORIGIN
MODEL='@cf/zai-org/glm-4.7-flash'
def item(**kw): return dict(provider='workers-ai',model=MODEL,**kw)
def setup(browser):
    relay=Relay();relay.public=True;relay.health.update(platform=True,providers=['workers-ai'])
    original=relay.envelope
    def envelope(msg, entry, body):
        for call in msg.get('tool_calls',[]):call.pop('thought_signature',None)
        return original(msg,entry,body)
    relay.envelope=envelope
    ctx=browser.new_context(viewport={'width':820,'height':1180},has_touch=True)
    ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
    ctx.route('**/js/ai-config.js',lambda r:r.fulfill(content_type='application/javascript',body='window.ELKA.AI_CONFIG='+json.dumps({'relay':RELAY,'provider':'workers-ai','publicSessions':True,'isolated':True,'sameOriginReview':True})))
    ctx.route(RELAY+'/**',relay.handle)
    page=ctx.new_page();page.goto(ORIGIN+'/#studio');page.wait_for_function("ELKA.AIP.state==='connected'");assert page.evaluate('ELKA.AIP.reviewMode')
    return relay,ctx,page
def send(page,prompt,first=False):
    if first:
        page.evaluate("text=>{window.turn=ELKA.Agent.send(text)}",prompt);page.wait_for_selector('[data-act=ai13yes]');page.click('[data-act=ai13yes]');return page.evaluate('window.turn')
    return page.evaluate("text=>ELKA.Agent.send(text)",prompt)
def snap(page):return page.evaluate("JSON.stringify([ELKA.Agent.snap(ELKA.S.project),ELKA.Mfg.rev(ELKA.S.project),ELKA.S.project.modules,ELKA.S.project.furniture,ELKA.S.undo,ELKA.S.redo])")
def check_rounds(relay,n):
    assert len(relay.requests)==n, len(relay.requests)
    assert not relay.errors,relay.errors
    sizes=[len(json.dumps(r,ensure_ascii=False,separators=(',',':')).encode()) for r in relay.requests]
    assert max(sizes)<48000,sizes
    print('Fixture payload bytes:',sizes)
def main():
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--disable-webgl'])
        relay,ctx,page=setup(b)
        req={'roomLengthCm':500,'roomWidthCm':400,'ceilingHeightCm':270,'layout':'straight','cabinetMaterial':'m-walnut','storage':'high','islandAction':'add','islandWidthCm':180,'budgetJOD':7000}
        relay.script(item(calls=[('plan_kitchen_design',req)]),item(content='Fixture model requested a walnut kitchen.'))
        reply=send(page,'Design a 5 by 4 metre kitchen, 270 cm ceiling, straight warm walnut cabinets, lots of storage, 180 cm island. My budget is 7000 JOD.',True)
        assert reply['provider']=='workers-ai' and reply['model']==MODEL,reply
        assert page.evaluate("ELKA.S.project.modules.length>5 && ELKA.S.project.cabMat==='m-walnut' && ELKA.S.project.modules.some(m=>m.type==='island' && m.w===180)"),reply
        result=json.loads(relay.tool_results()[0]['content']);assert not result.get('error'),result
        assert relay.requests[1]['providerRoute']=='workers-ai:'+MODEL
        assert relay.tool_results()[0]['tool_call_id']==[m for m in relay.requests[1]['messages'] if m.get('tool_calls')][-1]['tool_calls'][0]['id']
        check_rounds(relay,2);ctx.close()
        relay,ctx,page=setup(b)
        relay.script(item(calls=[('configure_furniture',{'category':'wardrobe','widthCm':240,'heightCm':240,'depthCm':60,'material':'m-walnut','doors':'hinged','drawers':2})]),item(calls=[('set_piece_finish',{'material':'m-oak'})]),item(content='Fixture model prepared the editable wardrobe.'))
        r=send(page,'Create a 240 x 240 x 60 cm wardrobe with hinged doors and two drawers, then show it in oak.',True)
        assert r['provider']=='workers-ai',r
        assert page.evaluate("ELKA.S.fur?.w12?.W===2400 && ELKA.S.fur?.mat==='m-oak' && ELKA.S.project.furniture.length===1"),r
        assert relay.requests[2]['finalOnly'] is True
        check_rounds(relay,3);ctx.close()
        relay,ctx,page=setup(b);before=snap(page)
        relay.script(item(calls=[('plan_kitchen_design',req)]),item(calls=[('calculate_estimate',{})]),item(calls=[('set_view',{'view':'eye'})]))
        failed=send(page,'Design a 5 by 4 metre kitchen, 270 cm ceiling, straight warm walnut cabinets, lots of storage, 180 cm island. My budget is 7000 JOD.',True)
        assert failed['src']=='system' and failed['errorCode']=='too_many_steps' and snap(page)==before,failed
        assert relay.requests[2]['finalOnly'] is True
        check_rounds(relay,3);ctx.close();b.close()
    print('PASS simulated Workers AI: composite kitchen, editable wardrobe, bounded final round and unchanged rollback')
if __name__=='__main__':main()
