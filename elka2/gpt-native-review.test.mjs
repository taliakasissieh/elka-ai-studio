import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareNativeReview,validateNativeReview} from './gpt-native-review.mjs';
import {estimate,validate} from './model.mjs';
const answer=(finish='charcoal')=>({edits:[{op:'update',id:'component-2',patch:{finish}}],explanation:'The contrasting finish complements the warm oak sofa.'});
test('fixed native request is bounded, synthetic and contains no credentials, external tools, or undocumented JSON mode',()=>{
 const {model,payload,baseRevision}=prepareNativeReview();
 assert.equal(model,'@cf/openai/gpt-oss-120b');assert.equal(payload.max_tokens,1024);assert.equal(payload.stream,false);
 assert.deepEqual(Object.keys(payload).sort(),['max_tokens','messages','stream','temperature']);
 assert.deepEqual(payload.messages.map(x=>x.role),['system','user']);
 assert.ok(!JSON.stringify(payload).includes('fixed-chair'));assert.ok(baseRevision);
});
for(const finish of ['oak','charcoal'])test('native fixture '+finish+' resolves against the real editable project and canonical quote',()=>{
 const r=validateNativeReview({response:JSON.stringify(answer(finish))});
 assert.equal(r.source,'offline-native-protocol-fixture');assert.equal(r.review.project.pieces[1].finish,finish);
 assert.equal(r.review.project.pieces[0].finish,'oak');assert.equal(r.review.project.pieces[1].x,3200);
 assert.deepEqual(r.review.estimate,estimate(r.review.project));assert.deepEqual(validate(r.review.project),[]);
 assert.equal(r.review.requiresApproval,true);
});
test('rejects malformed, extra or unsafe content with no mutation of the base project',()=>{
 const revision=prepareNativeReview().baseRevision;
 const wrong=[
 {response:'not json'}, {response:'```json\n'+JSON.stringify(answer())+'\n```'},
 {response:JSON.stringify({...answer(),price:1})},
 {response:JSON.stringify(answer('invented'))},
 {response:JSON.stringify({...answer(),edits:[{op:'remove',id:'component-2'}]})},
 {response:JSON.stringify({...answer(),edits:[{op:'update',id:'component-1',patch:{finish:'charcoal'}}]})},
 {response:JSON.stringify({...answer(),edits:[{op:'update',id:'component-2',patch:{finish:'charcoal',x:100}}]})},
 {response:JSON.stringify({...answer(),edits:[...answer().edits,...answer().edits]})},
 {response:JSON.stringify(answer()),error:'provider error'},
 {response:'x'.repeat(6001)}, {response:answer()}
 ];
 for(const v of wrong)assert.throws(()=>validateNativeReview(v),/invalid_response/);
 assert.equal(prepareNativeReview().baseRevision,revision);
});

const chat=(final=JSON.stringify(answer()))=>({id:'chatcmpl-fixture',object:'chat.completion',model:'@cf/openai/gpt-oss-120b',choices:[{index:0,message:{role:'assistant',content:final,reasoning_content:'NEVER EXPOSE REASONING',refusal:null,tool_calls:null},finish_reason:'stop'}],usage:{prompt_tokens:1200,completion_tokens:70,total_tokens:1270}});
for(const finish of ['oak','charcoal'])test('documented Chat Completions final content resolves exact synthetic design '+finish,()=>{
 const r=validateNativeReview(chat(JSON.stringify(answer(finish))));
 assert.equal(r.review.project.pieces[1].finish,finish);
 assert.equal(r.review.project.pieces[0].finish,'oak');
 assert.deepEqual(r.review.estimate,estimate(r.review.project));
 assert.equal(r.review.requiresApproval,true);
 assert.ok(!JSON.stringify(r).includes('NEVER EXPOSE REASONING'));
});
test('Chat Completions rejects ambiguous, interrupted, unsafe or non-final native outputs',()=>{
 const invalid=[
  r=>{r.response=JSON.stringify(answer());},r=>{r.choices=[];},r=>{r.choices.push(r.choices[0]);},
  r=>{r.choices[0].index=1;},r=>{r.choices[0].finish_reason='length';},
  r=>{r.choices[0].finish_reason='content_filter';},r=>{r.choices[0].finish_reason='tool_calls';},
  r=>{r.choices[0].message.role='user';},r=>{r.choices[0].message.content=null;},
  r=>{r.choices[0].message.refusal='refused';},r=>{r.choices[0].message.tool_calls=[{id:'unexpected'}];},
  r=>{r.choices[0].message.function_call={name:'unexpected'};},
  r=>{r.choices[0].message.content=JSON.stringify({...answer(),price:0});},
  r=>{r.choices[0].message.content=JSON.stringify(answer('unsupported'));},
  r=>{r.choices[0].message.content='x'.repeat(6001);},r=>{r.error='error';}
 ];
 for(const change of invalid){const raw=chat();change(raw);assert.throws(()=>validateNativeReview(raw),/invalid_response/);}
 const reasoningOnly=chat(null);reasoningOnly.choices[0].message.reasoning_content=JSON.stringify(answer());
 assert.throws(()=>validateNativeReview(reasoningOnly),/invalid_response/);
});
