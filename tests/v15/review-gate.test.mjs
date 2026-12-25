import test from 'node:test';
import assert from 'node:assert/strict';
import review,{REVIEW_ORIGIN as host} from '../../relay/gemini-worker/review-worker.js';
const password='fixture-only-private-review-password-never-use';
const secret='fixture-only-private-session-secret-never-use';
const req=(path,init={})=>new Request(host+path,init);
const login=(value=password,origin=host)=>req('/review/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({password:value})});
function fixture(){
 let assetCalls=0,quotaCalls=0,aiCalls=0,rateCalls=0;
 const env={V15_REVIEW_PASSWORD:password,PUBLIC_SESSION_SECRET:secret,PUBLIC_SESSIONS:'true',MULTI_PROVIDER_ENABLED:'true',GEMINI_FREE_ENABLED:'false',GROQ_FREE_ENABLED:'false',WORKERS_AI_FREE_ENABLED:'true',
   ASSETS:{fetch(r){assetCalls++;assert.equal(r.headers.get('Cookie'),null);return new Response('fixture asset',{headers:{'Cache-Control':'public,max-age=3600','Set-Cookie':'unwanted=fixture'}});}},
   AI:{run(){aiCalls++;throw Error('unexpected inference');}},
   RATE_LIMITER:{limit({key}){rateCalls++;assert.match(key,/^review-login:(ip:[0-9a-f]{24}|shared)$/);return {success:true};}},
   PUBLIC_QUOTA:{idFromName(n){return n},get(){return {fetch(_url,options){quotaCalls++;assert.ok(['review_login','session'].includes(JSON.parse(options.body).operation));return Response.json({allowed:true});}}}}
 };
 return {env,counts:()=>({assetCalls,quotaCalls,aiCalls,rateCalls})};
}
const allowed=async env=>{const r=await review.fetch(login(),env);assert.equal(r.status,303);assert.equal(r.headers.get('Location'),'/');const c=r.headers.get('Set-Cookie');assert.match(c,/Max-Age=1800; Path=\/; HttpOnly; Secure; SameSite=Strict/);return c.split(';')[0]};
test('all unauthenticated assets and APIs denied; login form is the only exception',async()=>{
 const {env,counts}=fixture();
 for(const path of ['/index.html','/js/ai-config.js','/css/elka.css','/tex/ash.jpg','/api/session','/api/health','/api/usage','/api/readiness','/api/agent/chat','/unknown'])assert.equal((await review.fetch(req(path),env)).status,401,path);
 assert.equal((await review.fetch(req('/'),env)).headers.get('Location'),'/review/login');
 const page=await review.fetch(req('/review/login'),env);assert.equal(page.status,200);assert.equal(page.headers.get('Referrer-Policy'),'same-origin');assert.equal(page.headers.get('X-ELKA-Review-Revision'),'v15-furniture-workspace-10');assert.ok(!(await page.text()).includes(password));
 assert.equal((await review.fetch(new Request('https://elsewhere.example/'),env)).status,403);
 assert.equal((await review.fetch(req('/'),{...env,V15_REVIEW_PASSWORD:'short'})).status,503);
 assert.deepEqual(counts(),{assetCalls:0,quotaCalls:0,aiCalls:0,rateCalls:0});
});
test('correct password produces short-lived signed cookie, rotation rejects it, no cookie reaches asset or API',async()=>{
 const {env,counts}=fixture(), c=await allowed(env);
 const asset=await review.fetch(req('/js/ai-config.js',{headers:{Cookie:c}}),env);assert.equal(asset.status,200);assert.equal(asset.headers.get('Referrer-Policy'),'same-origin');assert.match(asset.headers.get('Cache-Control'),/no-store/);assert.equal(asset.headers.get('Set-Cookie'),null);
 assert.equal((await review.fetch(req('/api/health',{headers:{Cookie:c,'Sec-Fetch-Site':'same-origin'}}),env)).status,401); // downstream requires its own public-session token
 assert.equal((await review.fetch(req('/js/ai-config.js',{headers:{Cookie:c+'; '+c}}),env)).status,401);
 const tampered=c.slice(0,-1)+(c.endsWith('0')?'1':'0');assert.equal((await review.fetch(req('/js/ai-config.js',{headers:{Cookie:tampered}}),env)).status,401);
 assert.equal((await review.fetch(req('/js/ai-config.js',{headers:{Cookie:c}}),{...env,V15_REVIEW_PASSWORD:password+'rotated'})).status,401);
 assert.equal((await review.fetch(req('/api/session',{method:'POST',headers:{Cookie:c}}),env)).status,403);
 assert.equal((await review.fetch(req('/review/logout',{method:'POST',headers:{Cookie:c,Origin:'https://wrong.example'}}),env)).status,403);
 const out=await review.fetch(req('/review/logout',{method:'POST',headers:{Cookie:c,Origin:host}}),env);
 assert.equal(out.status,303);assert.match(out.headers.get('Set-Cookie'),/Max-Age=0/);
 assert.equal(counts().aiCalls,0);assert.equal(counts().assetCalls,1);
});
test('login CSRF, body bound, duplicates, wrong password and unavailable/exhausted limit fail closed',async()=>{
 const {env,counts}=fixture();
 assert.equal((await review.fetch(login(password,'https://wrong.example'),env)).status,403);
 assert.equal((await review.fetch(login(password,'null'),env)).status,403);
 assert.equal((await review.fetch(req('/review/login',{method:'POST',body:new URLSearchParams({password})}),env)).status,403);
 assert.equal((await review.fetch(login('wrong'),env)).status,401);
 assert.equal((await review.fetch(req('/review/login',{method:'POST',headers:{Origin:host,'Content-Type':'application/x-www-form-urlencoded'},body:'password='+ 'x'.repeat(5000)}),env)).status,400);
 assert.equal((await review.fetch(req('/review/login',{method:'POST',headers:{Origin:host,'Content-Type':'application/x-www-form-urlencoded'},body:'password=a&password=b'}),env)).status,400);
 assert.equal((await review.fetch(login(),{...env,RATE_LIMITER:undefined})).status,503);
 assert.equal((await review.fetch(login(),{...env,RATE_LIMITER:{limit(){return {success:false}}}})).status,429);
 assert.equal((await review.fetch(login(),{...env,PUBLIC_QUOTA:undefined})).status,503);
 assert.equal(counts().aiCalls,0);assert.equal(counts().assetCalls,0);
});

test('authenticated worker chain preserves session, provider and adult consent gates; expired cookies denied',async()=>{
 const {env,counts}=fixture(), c=await allowed(env);
 const headers={Cookie:c,Origin:host,'Sec-Fetch-Site':'same-origin'};
 const session=await review.fetch(req('/api/session',{method:'POST',headers}),env);
 assert.equal(session.status,200);
 const {token}=await session.json();assert.ok(token);
 const health=await review.fetch(req('/api/health',{headers:{...headers,'X-ELKA-Session':token}}),env);
 assert.equal(health.status,200);
 assert.deepEqual((await health.json()).providers,['workers-ai']);
 const chat=await review.fetch(req('/api/agent/chat',{method:'POST',headers:{...headers,'X-ELKA-Session':token,'Content-Type':'application/json'},body:JSON.stringify({messages:[{role:'user',content:'Fixture only'}],tools:[]})}),env);
 assert.equal(chat.status,403);assert.equal((await chat.json()).code,'declined');
 const alternate=await review.fetch(new Request('https://alternate.example/',{headers:{Cookie:c}}),env);
 assert.equal(alternate.status,403);
 const original=Date.now;
 try {
   Date.now=()=>original()+1801*1000;
   assert.equal((await review.fetch(req('/js/ai-config.js',{headers:{Cookie:c}}),env)).status,401);
 } finally {Date.now=original;}
 assert.equal(counts().aiCalls,0);
 assert.equal(counts().assetCalls,0);
});

test('authenticated malformed tool history and duplicate declarations use no model reservation',async()=>{
 const {env}=fixture();let reserved=0,ai=0;
 Object.assign(env,{REVIEW_QUOTA_V2:'true',REVIEW_FINAL_ONLY:'true',WORKERS_AI_MODEL:'@cf/zai-org/glm-4.7-flash',
   AI:{async run(){ai++;return {response:'Validated fixture response'};}},
   PUBLIC_QUOTA:{idFromName(n){return n},get(){return {fetch(_url,options){const op=JSON.parse(options.body).operation;if(op==='workers-ai')reserved++;return Response.json({allowed:true});}}}}});
 const c=await allowed(env), visitor='203.0.113.7', headers={Cookie:c,Origin:host,'CF-Connecting-IP':visitor,'Content-Type':'application/json'};
 const session=await review.fetch(req('/api/session',{method:'POST',headers}),env);assert.equal(session.status,200);
 const {token}=await session.json();headers['X-ELKA-Session']=token;
 const declaration={type:'function',function:{name:'resize',description:'Fixture only',parameters:{type:'object',properties:{width:{type:'integer'}},required:['width']}}};
 const a={id:'fixture-1',type:'function',function:{name:'resize',arguments:{width:2605}}}, b={id:'fixture-2',type:'function',function:{name:'resize',arguments:'{"width":2600}'}};
 const result=call=>({role:'tool',tool_name:call.function.name,tool_call_id:call.id,content:'{"ok":true}'});
 const messages=[{role:'user',content:'Fixture only'},{role:'assistant',content:'',tool_calls:[a,b]},result(a),result(b)];
 const send=(m=messages,tools=[declaration],h=headers)=>review.fetch(req('/api/agent/chat',{method:'POST',headers:h,body:JSON.stringify({messages:m,tools,providerRoute:'workers-ai:@cf/zai-org/glm-4.7-flash',cloudConsent:'v14-multi-v1',finalOnly:true})}),env);
 assert.equal((await send(messages,[declaration],{...headers,'CF-Connecting-IP':'203.0.113.8'})).status,401);
 const noCookie={...headers};delete noCookie.Cookie;assert.equal((await send(messages,[declaration],noCookie)).status,401);
 const missing={...result(b)};delete missing.tool_call_id;
 const wrongName={...result(b),tool_name:'different'};
 const wrongArg={...b,function:{name:'resize',arguments:{width:'2600'}}};
 const unknown={...b,function:{name:'different',arguments:{width:2600}}};
 for(const [m,t] of [
   [[...messages.slice(0,-1),missing],[declaration]],
   [[...messages.slice(0,-1),wrongName],[declaration]],
   [[messages[0],{...messages[1],tool_calls:[a,wrongArg]},result(a),result(wrongArg)],[declaration]],
   [[messages[0],{...messages[1],tool_calls:[a,unknown]},result(a),result(unknown)],[declaration]],
   [messages,[declaration,declaration]]
 ]){const response=await send(m,t);assert.equal(response.status,400);assert.equal((await response.json()).code,'invalid_request');}
 assert.equal(reserved,0);assert.equal(ai,0);
 const valid=await send();assert.equal(valid.status,200);assert.equal(reserved,1);assert.equal(ai,1);
});
