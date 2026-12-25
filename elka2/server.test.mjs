import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker,{createHandler,ELKA2Quota,ELKA2Planner,CONSENT} from './server.mjs';
import {newProject,estimate} from './model.mjs';
import {projectRevision,approveProposal} from './ai.mjs';
const ORIGIN='https://elka2-review.example.workers.dev', PASSWORD='fixture-password-not-real-1234567890';
function fixture(){
 const db=new DatabaseSync(':memory:');
 const storage={sql:{exec:(sql,...args)=>{const stmt=db.prepare(sql);return {toArray:()=>stmt.all(...args),...(sql.startsWith('SELECT')?{}:(stmt.run(...args),{}))};}},
   transactionSync:fn=>{db.exec('BEGIN');try{const r=fn();db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}}};
 const ledger=new ELKA2Quota({storage});
 const planner=new ELKA2Planner(),plannerCalls=[];let plannerBehaviour='normal';
 const env={ELKA2_REVIEW_ORIGIN:ORIGIN,ELKA2_ADULT_APPROVED:'true',ELKA2_FREE_PROVIDER_ENABLED:'true',ELKA2_FREE_PLAN_CONFIRMED:'true',
   ELKA2_REVIEW_PASSWORD:PASSWORD,ELKA2_SESSION_SECRET:'fixture-secret-not-real-1234567890123456789',
   ELKA2_MODEL:'@cf/zai-org/glm-4.7-flash',ELKA2_QUOTA:{idFromName:x=>x,get:()=>({fetch:(url,init)=>ledger.fetch(new Request(url,init))})},
   ELKA2_PLANNER:{idFromName:x=>x,get:()=>({fetch:async(url,init)=>{
      const request=new Request(url,init),path=new URL(url).pathname;plannerCalls.push(path);
      assert.equal(request.headers.get('Cookie'),null);assert.equal(request.headers.get('Authorization'),null);
      if(plannerBehaviour===path)throw Error('PRIVATE INTERNAL DATA');
      if(plannerBehaviour==='tamper'+path)return Response.json({revision:'wrong'});
      return planner.fetch(request);
   }})},ELKA2_RATE_LIMITER:{async limit(){return {success:true};}},ELKA2_ASSETS:{async fetch(req){assert.equal(req.headers.get('cookie'),null);return new Response('Protected fixture asset '+new URL(req.url).pathname,{headers:{'Set-Cookie':'must-not-forward=1','Cache-Control':'public','Content-Type':new URL(req.url).pathname==='/'?'text/html':'text/javascript'}});}}};
 const calls=[];let behaviour='valid';
 const h=createHandler({fixtureProvider:async(model,payload)=>{
   calls.push({model,payload});
   if(behaviour==='layout'){
     const schema=payload.tools[0].function.parameters.properties;
     assert.ok(schema.layoutCandidate.enum.includes('layout-1'));
     assert.ok(Buffer.byteLength(JSON.stringify(payload))<30000);
     return {message:{role:'assistant',content:'',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{layoutCandidate:'layout-1',edits:[],explanation:'A coordinated island layout improves working zones.'}}}]}};
   }
   if(behaviour==='bad')return {message:{role:'assistant',content:'fake',tool_calls:[]}};
   if(behaviour==='failure')throw Object.assign(Error('PRIVATE KEY/PROMPT'),{code:'provider_quota'});
   return {message:{role:'assistant',content:'',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[{op:'update',id:'component-1',patch:{finish:behaviour==='followup'?'sage':'oak'}}],explanation:'Oak gives this room a warm character.'}}}]}};
 }});
 const req=(path,body,session='',extra={})=>{
   const post=body!==undefined,r=new Request(ORIGIN+path,{method:post?'POST':'GET',headers:{Origin:ORIGIN,'Sec-Fetch-Site':'same-origin','CF-Connecting-IP':'203.0.113.7',...(session?{Cookie:session}:{}),...(post?{'Content-Type':'application/json'}:{}),...extra},...(post?{body:JSON.stringify(body)}:{})});
   return h.fetch(r,env);
 };
 const login=async()=>{const r=await req('/review/login',{password:PASSWORD});assert.equal(r.status,200);assert.match(r.headers.get('set-cookie'),/HttpOnly; Secure; SameSite=Strict/);return r.headers.get('set-cookie').split(';')[0];};
 const consent=async(s)=>{const r=await req('/api/elka2/consent',{approved:true,consent:CONSENT},s);assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0];};
 return {env,h,req,login,consent,calls,plannerCalls,planner,db,behave:v=>behaviour=v,plannerBehave:v=>plannerBehaviour=v};
}
const body=p=>({project:p,baseRevision:projectRevision(p),prompt:'Use a warmer oak finish.',scope:{allowRoomChange:false,allowRemove:false},demoOnly:true});
test('disabled by default, separate exact origin, adult private authentication and explicit consent',async()=>{
 const f=fixture();try{
   assert.equal((await worker.fetch(new Request(ORIGIN+'/api/elka2/status'),{})).status,503);
   assert.equal((await f.req('/review/login',{password:PASSWORD},'',{Origin:'https://wrong.example'})).status,403);
   assert.equal((await f.req('/review/login',{password:'wrong'})).status,401);
   assert.equal((await f.req('/api/elka2/proposal',body(newProject('kitchen')))).status,401);
   const s=await f.login();
   assert.equal((await f.req('/api/elka2/proposal',body(newProject('kitchen')),s)).status,403);
   assert.equal(f.calls.length,0);
   assert.equal((await f.req('/api/elka2/consent',{approved:true,consent:'wrong'},s)).status,403);
   const a=await f.consent(s),status=await(await f.req('/api/elka2/status',undefined,a)).json();
   assert.equal(status.consented,true);assert.equal(status.source,'fixture');assert.equal(status.remaining,3);
   const loggedOut=await f.req('/review/logout',{},a);assert.equal(loggedOut.status,200);
   assert.equal((await f.req('/api/elka2/proposal',body(newProject('kitchen')),a)).status,401,'replayed revoked cookie rejected');
   assert.equal(f.calls.length,0);
 }finally{f.db.close();}
});
test('server-owned tool, redacted bounded history, exact review; tampered/stale projects rejected before quota',async()=>{
 const f=fixture();try{
   const a=await f.consent(await f.login()),p=newProject('kitchen'),b=body(p),original=projectRevision(p);
   p.name='PRIVATE NAME';b.baseRevision=projectRevision(p);const snapshot=projectRevision(p);
   for(const invalid of [{...b,baseRevision:original},{...b,demoOnly:false},{...b,model:'paid'},{...b,tools:[]},{...b,priorRequests:Array(5).fill('x')}]){
     assert.equal((await f.req('/api/elka2/proposal',invalid,a)).status,400);
   }
   assert.equal(f.calls.length,0);
   const response=await f.req('/api/elka2/proposal',{...b,prompt:'Use oak. email me user@example.com',priorRequests:['Keep this layout.']},a);
   assert.equal(response.status,200);const j=await response.json();
   assert.equal(j.source,'fixture');assert.equal(j.review.requiresApproval,true);assert.equal(j.remaining,2);
   assert.equal(f.calls.length,1);assert.equal(f.calls[0].payload.tools.length,1);assert.equal(f.calls[0].payload.tools[0].function.name,'propose_design');
   const text=JSON.stringify(f.calls[0].payload);assert.ok(!text.includes('PRIVATE NAME')&&!text.includes(p.id)&&!text.includes('user@example.com'));
   assert.equal(projectRevision(p),snapshot);assert.deepEqual(j.review.estimate,estimate(j.review.project));assert.equal(j.review.project.pieces[0].finish,'oak');
   assert.deepEqual(approveProposal(p,j.proposal,j.review).project,j.review.project);
 }finally{f.db.close();}
});
test('persistent hard three-per-day budget, two-per-session minute, failed response counts, no retry or leak',async()=>{
 const f=fixture();try{
   const a=await f.consent(await f.login()),b=body(newProject('kitchen'));
   f.behave('bad');let r=await f.req('/api/elka2/proposal',b,a);assert.equal(r.status,502);assert.equal((await r.json()).remaining,2);
   f.behave('failure');r=await f.req('/api/elka2/proposal',b,a);assert.equal(r.status,429);let content=await r.text();assert.ok(!content.includes('PRIVATE'));assert.equal(JSON.parse(content).remaining,1);
   r=await f.req('/api/elka2/proposal',b,a);assert.equal(r.status,429);assert.equal((await r.json()).code,'rate');
   assert.equal(f.calls.length,2);
   const renewed=await f.consent(await f.login());f.behave('valid');
   r=await f.req('/api/elka2/proposal',b,renewed);assert.equal(r.status,200);assert.equal((await r.json()).remaining,0);
   r=await f.req('/api/elka2/proposal',b,renewed);assert.equal(r.status,429);assert.equal((await r.json()).code,'quota');
   assert.equal(f.calls.length,3);
 }finally{f.db.close();}
});
test('wrong configuration, billing or provider binding cannot enable the actual path',async()=>{
 const f=fixture();try{
   for(const patch of [{ELKA2_ADULT_APPROVED:'false'},{ELKA2_FREE_PLAN_CONFIRMED:'false'},{ELKA2_MODEL:'@cf/zai-org/glm-5.3'},{ELKA2_REVIEW_ORIGIN:'https://elka-gemini-v15.example.workers.dev'},{ELKA2_RATE_LIMITER:null},{ELKA2_PLANNER:null}]){
     const r=await f.h.fetch(new Request(ORIGIN+'/api/elka2/status',{headers:{Origin:ORIGIN}}),{...f.env,...patch});
     assert.equal(r.status,503);
   }
   assert.equal((await worker.fetch(new Request(ORIGIN+'/api/elka2/status',{headers:{Origin:ORIGIN}}),f.env)).status,503);
   assert.equal(f.calls.length,0);
 }finally{f.db.close();}
});

test('Safari navigation: adult login, explicit bilingual native consent/manual path, protected assets and revoked logout',async()=>{
 const f=fixture();try{
   const nav=(path,cookie='')=>f.h.fetch(new Request(ORIGIN+path,{headers:cookie?{Cookie:cookie}:{}}),f.env);
   const root=await nav('/');assert.equal(root.status,200);assert.match(await root.text(),/Eligible adult account owner only/);
   assert.equal((await nav('/app.mjs')).status,401);
   const login=await f.h.fetch(new Request(ORIGIN+'/review/login',{method:'POST',headers:{Origin:ORIGIN,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({password:PASSWORD})}),f.env);
   assert.equal(login.status,303);assert.equal(login.headers.get('location'),'/review/consent');
   const cookie=login.headers.get('set-cookie').split(';')[0];
   const notice=await nav('/review/consent',cookie);assert.equal(notice.status,200);const noticeHtml=await notice.text();assert.match(noticeHtml,/Continue manually without cloud AI/);assert.match(noticeHtml,/صاحب الحساب البالغ/);
   assert.equal((await (await f.req('/api/elka2/status',undefined,cookie)).json()).consented,false);
   const protectedRoot=await nav('/',cookie);assert.equal(protectedRoot.status,200);assert.match(await protectedRoot.text(),/Protected fixture asset/);assert.match(protectedRoot.headers.get('cache-control'),/no-store/);assert.equal(protectedRoot.headers.get('set-cookie'),null);assert.match(protectedRoot.headers.get('content-security-policy'),/connect-src 'self'/);assert.match(protectedRoot.headers.get('content-security-policy'),/frame-ancestors 'none'/);
   assert.equal((await nav('/app.mjs',cookie)).status,200);
   assert.equal((await nav('/api/elka2/status',cookie)).status,403,'API cannot use navigation exception');
   const oldSafari=await f.h.fetch(new Request(ORIGIN+'/api/elka2/status',{headers:{Cookie:cookie,Referer:ORIGIN+'/'}}),f.env);
   assert.equal(oldSafari.status,200);
   const badReferer=await f.h.fetch(new Request(ORIGIN+'/api/elka2/status',{headers:{Cookie:cookie,Referer:'https://wrong.example/'}}),f.env);
   assert.equal(badReferer.status,403);
   const form=(path,fields,origin=ORIGIN,token=cookie)=>f.h.fetch(new Request(ORIGIN+path,{method:'POST',headers:{Origin:origin,Cookie:token,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(fields)}),f.env);
   assert.equal((await form('/review/consent',{approved:'true',consent:CONSENT},'https://wrong.example')).status,403);
   assert.equal((await form('/review/consent',{approved:'true',consent:'wrong'})).status,403);
   assert.equal((await (await f.req('/api/elka2/status',undefined,cookie)).json()).consented,false);
   const accepted=await form('/review/consent',{approved:'true',consent:CONSENT});
   assert.equal(accepted.status,303);assert.equal(accepted.headers.get('location'),'/');
   const acceptedCookie=accepted.headers.get('set-cookie').split(';')[0];
   assert.equal((await (await f.req('/api/elka2/status',undefined,acceptedCookie)).json()).consented,true);
   assert.equal((await nav('/',acceptedCookie)).status,200);
   assert.equal((await nav('/review/consent')).status,401);
   const out=await form('/review/logout',{logout:'1'},ORIGIN,acceptedCookie);
   assert.equal(out.status,303);assert.equal(out.headers.get('location'),'/');assert.match(out.headers.get('set-cookie'),/Max-Age=0/);
   assert.equal((await nav('/app.mjs',acceptedCookie)).status,401);assert.equal((await nav('/app.mjs',cookie)).status,401);assert.equal(f.calls.length,0);
 }finally{f.db.close();}
});

test('authenticated consent-gated full layout consumes exactly one quota attempt, then supports normal follow-up',async()=>{
 const f=fixture();try{
   const p=newProject('kitchen'),a=await f.consent(await f.login()),original=projectRevision(p);
   const b={...body(p),prompt:'Replace with a complete kitchen island composition.',scope:{allowRemove:true,allowRoomChange:false}};
   f.behave('layout');
   const response=await f.req('/api/elka2/proposal',b,a);assert.equal(response.status,200);
   const j=await response.json();
   assert.equal(j.source,'fixture');assert.equal(j.remaining,2);assert.equal(f.calls.length,1);assert.deepEqual(f.plannerCalls,['/prepare','/resolve']);
   assert.ok(j.proposal.layout.prefixCount>12);assert.ok(j.review.project.pieces.length>=16);
   assert.equal(projectRevision(p),original);assert.deepEqual(j.review.project.room,p.room);
   assert.deepEqual(j.review.estimate,estimate(j.review.project));
   const approved=approveProposal(p,j.proposal,j.review).project;
   f.behave('followup');
   const next=await f.req('/api/elka2/proposal',body(approved),a),n=await next.json();
   assert.equal(next.status,200);assert.equal(n.remaining,1);assert.equal(f.calls.length,2);
   assert.equal(n.proposal.layout,undefined);assert.equal(n.review.project.pieces[0].id,approved.pieces[0].id);
   assert.deepEqual(n.review.estimate,estimate(n.review.project));
   assert.equal(f.calls[1].payload.tools[0].function.parameters.properties.layoutCandidate,undefined);
 }finally{f.db.close();}
});

test('internal planner binding fails closed before quota; failed resolve consumes the already attempted generation only',async()=>{
 const f=fixture();try{
   const a=await f.consent(await f.login()),p=newProject('kitchen'),b=body(p);
   for(const behaviour of ['/prepare','tamper/prepare']){
     f.plannerBehave(behaviour);const r=await f.req('/api/elka2/proposal',b,a);
     assert.equal(r.status,503);const j=await r.json();assert.equal(j.code,'planner_unavailable');assert.ok(!JSON.stringify(j).includes('PRIVATE'));
     assert.equal(f.calls.length,0);assert.equal((await(await f.req('/api/elka2/status',undefined,a)).json()).remaining,3);
   }
   f.plannerBehave('/resolve');
   const r=await f.req('/api/elka2/proposal',b,a);assert.equal(r.status,503);
   const j=await r.json();assert.equal(j.code,'planner_unavailable');assert.equal(j.remaining,2);assert.equal(f.calls.length,1);
   f.plannerBehave('tamper/resolve');
   const next=await f.req('/api/elka2/proposal',b,a);assert.equal(next.status,503);assert.equal((await next.json()).remaining,1);
   assert.equal(f.calls.length,2);assert.equal(f.plannerCalls.filter(x=>x==='/resolve').length,2);
   // Public routes cannot reach the compute class, even with an authenticated session.
   assert.equal((await f.req('/prepare',{project:p,baseRevision:projectRevision(p),scope:b.scope},a)).status,404);
   assert.equal((await f.req('/resolve',{project:p,baseRevision:projectRevision(p),scope:b.scope,result:{}},a)).status,404);
   assert.equal(f.calls.length,2);
 }finally{f.db.close();}
});
test('planner has exact internal route, bounded payload, strict scope/revision and never touches storage',async()=>{
 const planner=new ELKA2Planner({storage:new Proxy({},{get(){throw Error('must not persist design');}})},new Proxy({},{get(){throw Error('must not access environment or provider');}}));
 const p=newProject('kitchen'),input={project:p,baseRevision:projectRevision(p),scope:{allowRemove:true,allowRoomChange:false}};
 const request=(path,value,host='https://planner.internal')=>planner.fetch(new Request(host+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)}));
 assert.equal((await request('/prepare',input,'https://public.example')).status,404);
 assert.equal((await request('/prepare?query=1',input)).status,404);
 assert.equal((await request('/prepare',{...input,baseRevision:'wrong'})).status,400);
 assert.equal((await request('/prepare',{...input,scope:{...input.scope,extra:true}})).status,400);
 assert.equal((await request('/prepare',{...input,password:'never-forward'})).status,400);
 assert.equal((await request('/prepare',{...input,project:{...p,name:'x'.repeat(200000)}})).status,400);
 const prepared=await request('/prepare',input);assert.equal(prepared.status,200);const j=await prepared.json();
 assert.equal(j.revision,input.baseRevision);assert.equal(j.tool.function.name,'propose_design');
 assert.ok(!JSON.stringify(j.context).includes(p.id));
 const invalid=await request('/resolve',{...input,result:{message:{role:'assistant',tool_calls:[]}}});assert.equal(invalid.status,400);
 assert.equal((await invalid.json()).code,'invalid_response');
});

// workerd treats top-level named exports as entrypoints/DO classes. Never
// expose non-handler protocol constants or unit-test factories from its entry.
test('runtime module exports only fetch handler and Durable Object classes',async()=>{
 const runtime=await import('./worker-entry.mjs');
 assert.deepEqual(Object.keys(runtime).sort(),['ELKA2Planner','ELKA2Quota','default']);
 assert.equal(runtime.default,worker);
 assert.equal(typeof runtime.default.fetch,'function');
 assert.equal(runtime.ELKA2Planner,ELKA2Planner);
 assert.equal(runtime.ELKA2Quota,ELKA2Quota);
});
