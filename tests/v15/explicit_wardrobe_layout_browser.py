"""Simulated provider, actual wardrobe geometry/price + transaction rollback."""
import os
from playwright.sync_api import sync_playwright
from workers_ai_transaction_browser import setup,send,snap,item
from multi_turn_reliability_browser import approve

def state(page):
    return page.evaluate("JSON.stringify([ELKA.S.project,ELKA.S.fur,ELKA.S.furEdit,ELKA.S.w12s?.undo||[],ELKA.S.w12s?.redo||[],ELKA.S.undo,ELKA.S.redo])")
def main():
    with sync_playwright() as p:
        b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-webgl'])
        relay,ctx,page=setup(b)
        modes=['shelves','long','short','shelves']
        req={'category':'wardrobe','widthCm':240,'heightCm':250,'depthCm':60,'material':'m-oak','doors':'hinged','drawers':0,'wardrobeLayout':modes,'customerExplanation':'Oak shelves flank separate long and short hanging areas for easy access.'}
        prompt='Create a 240 by 250 by 60 cm light oak wardrobe, hinged doors, exactly four left-to-right sections: shelves, long dress hanging, short shirt hanging, shelves; no drawers.'
        relay.script(item(calls=[('configure_furniture',req)]));before=snap(page)
        r=send(page,prompt,True);assert r.get('engineResult'),r;approve(page,r,relay,before)
        assert len(relay.requests)==1,relay.requests
        actual=page.evaluate("""()=>{const E=ELKA,S=E.S,c=S.fur,w=c.w12,l=S.project.furniture.find(f=>f.id===c.id);return {modes:w.sections.map(s=>s.kind),size:[w.W,w.H,w.D],drawers:w.sections.flatMap(s=>s.items).filter(i=>i.k==='drawers').length,rails:w.sections.map(s=>s.items.filter(i=>i.k==='rail').map(i=>i.use)),material:c.mat,linked:S.furEdit===c.id&&JSON.stringify(l)===JSON.stringify(c),errors:E.W12.errors(w,{ceiling:S.project.room.H*10}),total:E.total(S.project),piece:E.furnitureLines(c).reduce((a,x)=>a+x.amount,0)}}""")
        assert actual['modes']==modes and actual['size']==[2400,2500,600],actual
        assert actual['drawers']==0 and actual['rails']==[[],['longDresses'],['shirts'],[]],actual
        assert actual['material']=='m-oak' and actual['linked'] and not actual['errors'],actual
        assert r['engineResult']['estimateJOD']==actual['total']>0,r
        assert r['engineResult']['furniture']['pieceGoodsJOD']==actual['piece'],r
        for override in ({'category':'custom'},{'drawers':2},{'heightCm':160},{'depthCm':30},{'widthCm':240.3},{'material':'m-walnut'},{'wardrobeLayout':['shelves','unknown']},{'wardrobeLayout':[]}):
            old=state(page);n=len(relay.requests);relay.script(item(calls=[('configure_furniture',{**req,**override})]))
            r=send(page,'Create another wardrobe with the same requested light oak, drawer-free shelf/long/short/shelf arrangement.');assert r['src']=='system' and r.get('errorCode')=='invalid_proposal',r
            assert state(page)==old,(override,r)
            assert len(relay.requests)==n+1,(override,len(relay.requests),n)
        assert not relay.errors,relay.errors;ctx.close();b.close()
    print('PASS exact one-call drawer-free explicit wardrobe layout; invalid requirements atomic')
if __name__=='__main__':main()
