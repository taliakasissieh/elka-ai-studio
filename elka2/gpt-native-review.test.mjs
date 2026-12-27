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
