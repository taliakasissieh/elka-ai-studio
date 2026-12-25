import os
from playwright.sync_api import sync_playwright
from workers_ai_transaction_browser import setup
with sync_playwright() as pw:
    b=pw.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-webgl'])
    relay,ctx,page=setup(b)
    result=page.evaluate("""()=>{const E=ELKA,S=E.S,p=S.project;Object.assign(p,{type:'kitchen',draft:false,room:{L:600,W:500,H:280,doors:[],windows:[],plumbing:'N'},cabMat:'m-oak',counterMat:'m-quartz',budget:7000,locks:{cabMat:true},req:{materials:{cabMat:{id:'m-oak',locked:true}}},manual:false});p.modules=E.generateLayout(p);const before=E.kitchenHistorySnapshot(p,true);const options=E.designOptions(p);const info=options.map(o=>({id:o.id,layout:o.q.layout,finish:o.q.cabMat,amount:o.total,exact:E.total(o.q)===o.total,err:[...E.validate(o.q),...E.Kit12.analyse(o.q).issues].filter(i=>i.sev==='err').length,shape:JSON.stringify(o.q.modules.map(m=>[m.type,m.run,m.x,m.y,m.w,m.d,m.rot]).sort()),drawers:o.st.drawers,actual:o.q.modules.reduce((n,m)=>n+E.kitchenFrontConfig(m,o.q).drawers,0)}));const unchanged=before===E.kitchenHistorySnapshot(p,true);const pick=options[0];p.budget=6999;const stale=!E.applyDesignOption(pick);p.budget=7000;const apply=E.applyDesignOption(pick);const restore=E.kitchenHistoryRestore(S.undo.at(-1));return {info,unchanged,stale,apply,restore,restored:before===E.kitchenHistorySnapshot(p,true)}}""")
    print([{k:v for k,v in x.items() if k!="shape"} for x in result["info"]])
    assert len(result['info'])>=2 and len({x['shape'] for x in result['info']})==len(result['info']),result
    assert all(x['finish']=='m-oak' and x['exact'] and x['err']==0 and x['drawers']==x['actual'] for x in result['info']),result
    assert all(result[k] for k in ['unchanged','stale','apply','restore','restored']),result
    page.evaluate("ELKA.go('options')")
    page.wait_for_selector('.o4-card,.o4-grid .o4')
    assert page.locator('.o4-grid .o4').count()==len(result['info'])
    assert 'distinct layouts' in page.locator('.opt4 .page-h').inner_text()
    assert not relay.requests
    ctx.close();b.close()
print('PASS distinct engine-validated layouts, finish lock, actual priced runners, stale apply refused, full history, no provider calls')
