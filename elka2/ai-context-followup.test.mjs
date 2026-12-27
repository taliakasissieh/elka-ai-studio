import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate} from './model.mjs';
import {proposalContract,validateDesignContext,validateClarification} from './ai-contract.mjs';
import {projectRevision,approveProposal} from './ai.mjs';
const tool=args=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:args}}]}});
test('active target and selected visual focus are optional, exact and derived from the bound project',()=>{
 const p=newProject('kitchen');p.pieces[0].id='original-private-id';p.name='PRIVATE PROJECT';
 const def=proposalContract(p);assert.equal(def.context.designContext,undefined);
 const budget=7000,snapshot=projectRevision(p),c=proposalContract(p,{allowRemove:true},{budgetJOD:budget,selectedComponentIndex:0});
 assert.deepEqual(c.context.designContext.targetBudgetJOD,budget);
 assert.equal(c.context.designContext.currentPricedScopeGapJOD,Math.max(0,Math.round((estimate(p).total-budget)*100)/100));
 assert.equal(c.context.designContext.selectedComponent,'component-1');
 assert.ok(!JSON.stringify(c.context).includes('original-private-id'));
 assert.ok(!JSON.stringify(c.context).includes('PRIVATE PROJECT'));
 for(const candidate of c.context.layoutCandidates){
  const warm=c.context.layoutCandidates.find(x=>x.geometry===candidate.geometry&&x.style==='warm');
  assert.equal(candidate.warmPaletteReferenceGapJOD,Math.max(0,Math.round((warm.pricedSubtotalJOD-budget)*100)/100));
 }
 assert.equal(projectRevision(p),snapshot);
 for(const context of [{},{budgetJOD:NaN},{budgetJOD:Infinity},{budgetJOD:1e6+1},{budgetJOD:0},{selectedComponentIndex:'0'},{selectedComponentIndex:p.pieces.length},{selectedId:'original-private-id'},null,[]]){
  assert.throws(()=>validateDesignContext(p,context));
 }
 const follow=proposalContract(p,{}, {selectedComponentIndex:0});
 const r=follow.read(tool({edits:[{op:'update',id:'component-1',patch:{finish:'oak'}}],explanation:'Oak lightens the selected cabinet.'}),p);
 const after=approveProposal(p,r.envelope,r.review).project;
 assert.deepEqual(after.pieces.slice(1),p.pieces.slice(1));
 assert.equal(after.pieces[0].id,p.pieces[0].id);
 assert.deepEqual(r.review.estimate,estimate(after));
 assert.throws(()=>follow.read(tool({edits:[],explanation:'',clarification:'Should we keep the current layout?'}),after),/changed/);
});

test('clarification is one plain non-editing model question and cannot be used for quotes or private data',()=>{
 const p=newProject('kitchen'),c=proposalContract(p,{allowRemove:true}),revision=projectRevision(p);
 for(const question of ['Should we keep the existing island?','هل نحتفظ بالجزيرة الحالية؟','Would a narrower island suit your layout?','Should the island be 1800 mm wide?']){
  const result=c.read(tool({edits:[],explanation:'',clarification:question}),p);
  assert.deepEqual(result,{clarification:{question}});
 }
 for(const question of ['Please change the island.','First? Second?','Which option <script> works?','Visit https://example.com?','What is your phone number?','What is your home address?','ما رقم الهاتف؟','Is the budget 7000 JOD?','Is this approved?','Does user@example.com work?','Call 0791234567?','short?','x'.repeat(301)+'?']){
  assert.throws(()=>validateClarification(question),undefined,question);
 }
 for(const args of [
  {edits:[],explanation:'A proposed design.',clarification:'Should we keep the existing island?'},
  {edits:[],explanation:'',layoutCandidate:'layout-1',clarification:'Should we keep the existing island?'},
  {edits:[{op:'update',id:'component-1',patch:{finish:'oak'}}],explanation:'',clarification:'Should we keep the existing island?'},
  {edits:[],explanation:''}
 ]){
  assert.throws(()=>c.read(tool(args),p));assert.equal(projectRevision(p),revision);
 }
});
