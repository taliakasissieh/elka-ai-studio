// Browser-native form/cookie regression. All requests stay in a local TLS fixture.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, extname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:https';
import review, { REVIEW_ORIGIN } from '../../relay/gemini-worker/review-worker.js';
const { chromium, webkit }=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const password='fixture-only-review-password-not-a-real-secret';
const secret='fixture-only-session-secret-not-a-real-secret';
const tmp=mkdtempSync(join(tmpdir(),'elka-review-tls-'));
execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',join(tmp,'key.pem'),'-out',join(tmp,'cert.pem'),'-days','1','-subj','/CN=localhost'],{stdio:'ignore'});
execFileSync(process.execPath,['relay/gemini-worker/build-v15-review.mjs']);
const dist=resolve('relay/gemini-worker/review-dist');
let ai=0, legacy=false, local, posts=[];
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'};
const env={V15_REVIEW_PASSWORD:password,PUBLIC_SESSION_SECRET:secret,PUBLIC_SESSIONS:'true',MULTI_PROVIDER_ENABLED:'true',GEMINI_FREE_ENABLED:'false',GROQ_FREE_ENABLED:'false',WORKERS_AI_FREE_ENABLED:'true',
 ASSETS:{fetch(req){assert.equal(req.headers.get('Cookie'),null);const name=new URL(req.url).pathname;const file=resolve(dist,'.'+(name==='/'?'/index.html':name));if(!file.startsWith(dist+'/')||!existsSync(file))return new Response('missing',{status:404});return new Response(readFileSync(file),{headers:{'Content-Type':mime[extname(file)]||'application/octet-stream'}});}},
 AI:{run(){ai++;throw Error('unexpected live inference');}},
 RATE_LIMITER:{limit(){return {success:true};}},
 PUBLIC_QUOTA:{idFromName(n){return n},get(){return {fetch(){return Response.json({allowed:true});}}}}
};
const server=createServer({key:readFileSync(join(tmp,'key.pem')),cert:readFileSync(join(tmp,'cert.pem'))},async(req,res)=>{
 try {
  const headers=new Headers(req.headers);
  const origin=headers.get('origin');
  if(req.method==='POST')posts.push({path:req.url,origin});
  // The local TLS host substitutes for the exact deployed HTTPS host; no header is
  // invented, and only the actual local Origin is mapped. Null/foreign remain denied.
  if(origin===local)headers.set('Origin',REVIEW_ORIGIN);
  const chunks=[];for await(const chunk of req)chunks.push(chunk);
  const body=Buffer.concat(chunks);
  const r=await review.fetch(new Request(REVIEW_ORIGIN+req.url,{method:req.method,headers,...(body.length?{body}:{})}),env);
  const h=Object.fromEntries(r.headers);
  if(legacy&&h['content-type']?.includes('text/html'))h['referrer-policy']='no-referrer';
  res.writeHead(r.status,h);
  res.end(Buffer.from(await r.arrayBuffer()));
 } catch(e){res.writeHead(500);res.end('Fixture failure: '+e.message);}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));local='https://127.0.0.1:'+server.address().port;
let browser;
try {
 const engine=process.env.ELKA_BROWSER==='webkit'?webkit:chromium;
 browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']}:{});
 const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844}});
 await context.route('**/*',route=>route.request().url().startsWith(local+'/')?route.continue():route.abort());
 const page=await context.newPage();
 const submit=async value=>{await page.locator('input[name=password]').fill(value);await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.locator('button[type=submit]').click()]);};
 legacy=true;await page.goto(local+'/');await submit(password);
 assert.equal(posts.at(-1).origin,'null');assert.match(await page.locator('body').innerText(),/"code":"origin"/);
 assert.equal((await context.cookies()).length,0);console.log('Reproduced original native form failure: Origin:null, 403, no cookie');
 legacy=false;await page.goto(local+'/');await submit('wrong-fixture');assert.match(await page.locator('body').innerText(),/Sign-in unsuccessful/);
 await submit(password);await page.waitForURL(local+'/');assert.equal(posts.filter(p=>p.path==='/review/login').at(-1).origin,local);
 assert.equal(await page.title(),'ELKA AI');
 const c=(await context.cookies()).find(x=>x.name==='__Host-elka-review');
 assert.ok(c?.secure&&c.httpOnly&&c.sameSite==='Strict'&&c.path==='/');
 assert.ok(!(await page.evaluate(()=>document.cookie)).includes('__Host-elka-review'));
 const result=await page.evaluate(async()=>{
  const session=await fetch('/api/session',{method:'POST',credentials:'same-origin'});
  const {token}=await session.json();
  const health=await fetch('/api/health',{headers:{'X-ELKA-Session':token},credentials:'same-origin'});
  const denied=await fetch('/api/agent/chat',{method:'POST',headers:{'Content-Type':'application/json','X-ELKA-Session':token},body:JSON.stringify({messages:[{role:'user',content:'Fixture only'}],tools:[]})});
  return {session:session.status,health:health.status,providers:(await health.json()).providers,consent:denied.status};
 });
 assert.deepEqual(result,{session:200,health:200,providers:['workers-ai'],consent:403});
 await page.reload({waitUntil:'domcontentloaded'});assert.equal(await page.title(),'ELKA AI');
 await Promise.all([page.waitForURL(local+'/review/login'),page.locator('form[action="/review/logout"] button').click()]);
 assert.equal(posts.filter(p=>p.path==='/review/logout').at(-1).origin,local);
 assert.ok(!(await context.cookies()).some(x=>x.name==='__Host-elka-review'));
 const protectedResponse=await page.request.get(local+'/js/ai-config.js');assert.equal(protectedResponse.status(),401);
 assert.equal(ai,0);console.log('PASS: native login, actual V15 HTML, secure cookie, reload, authenticated session/health, consent denial, logout, protected assets');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));rmSync(tmp,{recursive:true,force:true});}
