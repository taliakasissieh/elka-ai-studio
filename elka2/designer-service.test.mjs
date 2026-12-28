import test from 'node:test';
import assert from 'node:assert/strict';
import {createReviewDesignerService,ADULT_REVIEW_ORIGIN} from './designer-service.mjs';
test('owner preview and all unrelated origins have no service and zero network calls',()=>{
 let calls=0;const fetchImpl=()=>{calls++;throw Error('unexpected');};
 for(const origin of ['https://elka-atelier-20.heroicpine9.chatgpt.site','http://localhost','https://elka-gemini-v15.talia-kasissieh.workers.dev','https://elka2-ai-review.talia-kasissieh.workers.dev.evil.test',undefined])assert.equal(createReviewDesignerService({origin,fetchImpl}),null);
 assert.equal(calls,0);
});
test('review adapter uses only same-origin contract with cookies, no client provider secret or credentials',async()=>{
 const calls=[],service=createReviewDesignerService({origin:ADULT_REVIEW_ORIGIN,fetchImpl:async(path,init)=>{
 calls.push({path,init});return Response.json({adultAuthenticated:true,consented:true,source:'workers-ai',remaining:2});}});
 const signal=new AbortController().signal;assert.equal((await service.status({signal})).remaining,2);
 await service.proposal({demoOnly:true,prompt:'Demo living room'},{signal});
 assert.deepEqual(calls.map(c=>[c.path,c.init.method]),[['/api/elka2/status','GET'],['/api/elka2/proposal','POST']]);
 for(const {init}of calls){assert.equal(init.credentials,'same-origin');assert.equal(init.redirect,'error');assert.equal(init.signal,signal);assert.equal(init.headers.Authorization,undefined);}
 assert.equal(JSON.parse(calls[1].init.body).demoOnly,true);
});
test('server rejection cannot be interpreted as an authorized proposal',async()=>{
 const s=createReviewDesignerService({origin:ADULT_REVIEW_ORIGIN,fetchImpl:async()=>Response.json({code:'consent_required',remaining:3},{status:403})});
 await assert.rejects(()=>s.proposal({demoOnly:true}),e=>e.code==='consent_required'&&e.remaining===3);
});

test('only safe enumerated diagnostics are carried from the server; arbitrary provider data is dropped',async()=>{const requestId='12345678-1234-1234-1234-123456789abc';for(const diagnostic of ['json_format','PRIVATE RAW DATA']){const s=createReviewDesignerService({origin:ADULT_REVIEW_ORIGIN,fetchImpl:async()=>Response.json({code:'invalid_response',remaining:1,requestId,diagnostic,raw:'SECRET'},{status:502})});await assert.rejects(()=>s.proposal({demoOnly:true}),e=>e.code==='invalid_response'&&e.remaining===1&&e.requestId===requestId&&e.diagnostic===(diagnostic==='json_format'?diagnostic:null)&&!JSON.stringify(e).includes('SECRET'));}});
