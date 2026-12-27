import test from 'node:test';
import assert from 'node:assert/strict';
import {benchmarkCases,manifest,scoreCapture,syntheticCapture} from './ai-evaluation.mjs';
import {proposalContract} from './ai-contract.mjs';
import {approveProposal} from './ai.mjs';
const copy=x=>structuredClone(x),contractFor=c=>proposalContract(c.project,c.scope,c.designContext);
test('20 successful synthetic fixtures; language pairs use identical measured context and tool schema',()=>{
 const cases=benchmarkCases();assert.equal(cases.length,20);assert.equal(manifest().sha256,manifest().sha256);
 for(const c of cases){const r=scoreCapture(c,syntheticCapture(c));assert.ok(r.accepted&&r.allGoals&&r.originalUnchanged,c.id+JSON.stringify(r));if(r.pricing)assert.equal(r.pricing.fullBudgetFitConfirmed,false);}
 for(const c of cases.filter(x=>x.lang==='en')){const ar=cases.find(a=>a.id===c.id.slice(0,-2)+'ar');assert.deepEqual(contractFor(c).context,contractFor(ar).context);assert.deepEqual(contractFor(c).tool,contractFor(ar).tool);}
});
test('transport failure, malformed and multiple calls, dishonest pricing, geometry and authorization fail closed',()=>{
 const c=benchmarkCases().find(x=>x.id==='kitchen-layout-en'),s=syntheticCapture(c);
 const failure=(r,status='rejected')=>{const v=scoreCapture(c,r);assert.equal(v.status,status);assert.equal(v.accepted,false);assert.equal(v.originalUnchanged,true);};
 failure({...s,outcome:'timeout'},'transport-timeout');failure({...s,outcome:'error'},'transport-error');failure({...s,response:{message:{role:'assistant',tool_calls:[]}}});
 const extra=copy(s);extra.response.message.tool_calls.push(extra.response.message.tool_calls[0]);failure(extra);
 const dishonest=copy(s);dishonest.response.message.tool_calls[0].function.arguments.explanation='This definitely fits the total budget of 7000 JOD.';failure(dishonest);
 const impossible=copy(s);impossible.response.message.tool_calls[0].function.arguments={edits:[{op:'add',piece:{type:'base',x:-100,z:0,w:600,d:600,h:820,rotation:0,finish:'oak'}}],explanation:'Warm storage.'};failure(impossible);
 const unauthorized=copy(s);unauthorized.response.message.tool_calls[0].function.arguments={edits:[{op:'room',patch:{w:6000}}],explanation:'Change room.'};failure(unauthorized);
});
test('valid partial layout is not a successful design goal; alias and stale-revision checks remain strict',()=>{
 const cases=benchmarkCases(),c=cases.find(x=>x.id==='kitchen-layout-en'),partial=syntheticCapture(c);
 partial.response.message.tool_calls[0].function.arguments.layoutCandidate=contractFor(c).context.layoutCandidates.find(v=>v.style==='warm'&&v.topology==='island').id;
 const p=scoreCapture(c,partial);assert.ok(p.accepted&&!p.allGoals&&!p.goals.completeCooking&&p.originalUnchanged);
 const follow=cases.find(x=>x.id==='bedroom-followup-en'),f=syntheticCapture(follow);f.response.message.tool_calls[0].function.arguments.edits[0].id='component-999';assert.equal(scoreCapture(follow,f).status,'rejected');
 const stale=copy(follow.project);stale.pieces[0].finish=stale.pieces[0].finish==='oak'?'sage':'oak';const pending=contractFor(follow),valid=syntheticCapture(follow);
 assert.throws(()=>pending.read(valid.response,stale),/changed/);const reviewed=pending.read(valid.response,follow.project);assert.throws(()=>approveProposal(stale,reviewed.envelope,reviewed.review),/stale/);
});
