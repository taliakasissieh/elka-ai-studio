"""Real Worker/PublicQuota and browser, scripted Workers AI only. All internet requests blocked."""
import json,mimetypes,os,subprocess
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
from workers_ai_transaction_browser import send
ROOT=Path(__file__).resolve().parents[2]
HOST='https://elka-gemini-v15.talia-kasissieh.workers.dev'
NODE=r'''
import {DatabaseSync} from 'node:sqlite';
import {createInterface} from 'node:readline';
import worker,{PublicQuota} from './relay/gemini-worker/worker.js';
console.log=(...x)=>console.error(...x);
globalThis.fetch=async()=>{throw Error('network forbidden in fixture')};
const db=new DatabaseSync(':memory:');
let attempts=0;
const plans=[['configure_furniture',{category:'wardrobe',widthCm:240,heightCm:240,depthCm:60,material:'m-walnut',doors:'hinged',customerExplanation:'Warm walnut and hinged doors suit a timeless wardrobe.'}],['wardrobe_edit',{ops:JSON.stringify([{op:'setSize',W:2600}]),material:'m-oak',customerExplanation:'السنديان الفاتح مع زيادة العرض يحافظ على التخزين الحالي.'}]];
const config={ALLOWED_ORIGINS:'https://elka-gemini-v15.talia-kasissieh.workers.dev',PUBLIC_SESSIONS:'true',MULTI_PROVIDER_ENABLED:'true',REVIEW_QUOTA_V2:'true',REVIEW_FINAL_ONLY:'true',GEMINI_FREE_ENABLED:'false',GROQ_FREE_ENABLED:'false',WORKERS_AI_FREE_ENABLED:'true',WORKERS_AI_MODEL:'@cf/zai-org/glm-4.7-flash',PUBLIC_SESSION_SECRET:'synthetic-fixture-secret-no-real-credentials',PUBLIC_REQUESTS_PER_DAY:'2',PUBLIC_REQUESTS_PER_VISITOR:'2',PUBLIC_WORKERS_AI_PER_DAY:'2',AI:{async run(){const plan=plans[attempts++];if(!plan)throw Error('Unexpected extra provider call');return {choices:[{message:{content:null,tool_calls:[{function:{name:plan[0],arguments:JSON.stringify(plan[1])}}]}}]};}}};
const storage={sql:{exec(q,...p){const s=db.prepare(q);if(q.startsWith('SELECT'))return {toArray:()=>s.all(...p)};s.run(...p);}},transactionSync(fn){db.exec('BEGIN');try{const r=fn();db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}}};
const quota=new PublicQuota({storage},config);config.PUBLIC_QUOTA={idFromName:x=>x,get:()=>({fetch:(...a)=>quota.fetch(new Request(...a))})};
for await(const line of createInterface({input:process.stdin})){
  try{const {url,method,headers,body}=JSON.parse(line);const h=new Headers(headers);if(!h.has('origin'))h.set('Origin',config.ALLOWED_ORIGINS);h.set('CF-Connecting-IP','203.0.113.7');const r=new Request(url,{method,headers:h,...(body?{body}:{})});Object.defineProperty(r,'cf',{value:{country:'JO'}});const response=await worker.fetch(r,config);process.stdout.write(JSON.stringify({status:response.status,body:await response.text(),headers:Object.fromEntries(response.headers),attempts})+'\n');}catch(e){process.stdout.write(JSON.stringify({error:String(e)})+'\n');}
}
'''
def scenario(browser):
    node=subprocess.Popen(['node','--input-type=module','-e',NODE],cwd=ROOT,stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,bufsize=1)
    ctx=browser.new_context(viewport={'width':820,'height':1180},has_touch=True)
    api=[]
    def route(r):
        u=urlparse(r.request.url)
        if u.scheme+'://'+u.netloc!=HOST:return r.abort()
        if u.path.startswith('/api/'):
            payload={'url':r.request.url,'method':r.request.method,'headers':r.request.headers,'body':r.request.post_data}
            node.stdin.write(json.dumps(payload)+'\n');node.stdin.flush();out=json.loads(node.stdout.readline());assert 'error' not in out,out
            api.append((u.path,out));return r.fulfill(status=out['status'],headers=out['headers'],body=out['body'])
        if u.path=='/js/ai-config.js':return r.fulfill(content_type='application/javascript',body='window.ELKA.AI_CONFIG='+json.dumps({'relay':HOST,'provider':'workers-ai','publicSessions':True,'isolated':True,'sameOriginReview':True}))
        f=ROOT/(u.path.lstrip('/') or 'index.html')
        if f.is_file():return r.fulfill(path=str(f),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
        return r.fulfill(status=404,body='')
    ctx.route('**/*',route)
    try:
        page=ctx.new_page();page.goto(HOST+'/#studio')
        try:page.wait_for_function("ELKA.AIP.usageState==='ready'&&ELKA.AIP.usage.remaining===2",timeout=10000)
        except Exception: print('api',[(path,res['status'],res['body'][:300]) for path,res in api]); print(page.evaluate("({state:ELKA.AIP.state,reason:ELKA.AIP.reason,usage:ELKA.AIP.usage,usageState:ELKA.AIP.usageState,review:ELKA.AIP.reviewMode})"));raise
        def usage(n):
            page.wait_for_function(f"ELKA.AIP.usageState==='ready'&&ELKA.AIP.usage.remaining==={n}")
            assert api[-1][1]['attempts']==2-n
        def approve(reply,n):
            if reply.get('confirm'):
                page.locator('.ai13confirm.live [data-act=ai13apply]').click();page.wait_for_function('!ELKA.S.aiPending')
            assert sum(path=='/api/agent/chat' for path,_ in api)==n
        r=send(page,'Create a 240 by 240 by 60 cm walnut wardrobe with hinged doors.',True);assert r.get('engineResult'),r;approve(r,1);usage(1)
        page.evaluate('ELKA.AIP.refreshUsage()');usage(1)
        before=page.evaluate("({height:ELKA.S.fur.w12.H,depth:ELKA.S.fur.w12.D,ids:ELKA.S.fur.w12.sections.map(s=>[s.id,s.items.map(i=>i.id)]),handle:ELKA.S.fur.w12.handle,light:ELKA.S.fur.w12.light})")
        page.evaluate("ELKA.S.lang='ar';ELKA.render()")
        r=send(page,'استبدل الجوز بالسنديان الفاتح، وغيّر العرض إلى ٢٦٠ سم مع الحفاظ على التقسيمات.');assert r.get('engineResult'),r;approve(r,2);usage(0)
        assert r['engineResult']['estimateJOD']==page.evaluate('ELKA.total(ELKA.S.project)'),r
        assert page.evaluate("ELKA.S.fur.w12.W===2600&&ELKA.S.fur.mat==='m-oak'&&ELKA.S.project.furniture.find(f=>f.id===ELKA.S.fur.id).w12.W===2600")
        after=page.evaluate("({height:ELKA.S.fur.w12.H,depth:ELKA.S.fur.w12.D,ids:ELKA.S.fur.w12.sections.map(s=>[s.id,s.items.map(i=>i.id)]),handle:ELKA.S.fur.w12.handle,light:ELKA.S.fur.w12.light})")
        assert after==before,(before,after)
        unchanged=page.evaluate('JSON.stringify([ELKA.S.project,ELKA.S.fur])');r=send(page,'ضيّق الخزانة.');assert r.get('errorCode')=='local_global_quota',r
        assert page.evaluate('JSON.stringify([ELKA.S.project,ELKA.S.fur])')==unchanged
        usage(0);assert api[-1][1]['attempts']==2;print('PASS actual Worker quota + browser one-call Arabic wardrobe resize and finish; exhausted quota rollback')
    finally:
        ctx.close();node.stdin.close();node.wait(timeout=10)
if __name__=='__main__':
    with sync_playwright() as p:
        b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-webgl'])
        scenario(b);b.close()
