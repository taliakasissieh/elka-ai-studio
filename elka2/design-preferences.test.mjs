import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeStyleProfile,styleProfileContext} from './design-preferences.mjs';
import {newProject,estimate} from './model.mjs';
import {proposalContract,validateDesignContext} from './ai-contract.mjs';
import {projectRevision,approveProposal} from './ai.mjs';
test('only bounded deliberate style choices are accepted, with no profile or identity information',()=>{
 assert.equal(normalizeStyleProfile({}),null);
 const v={priority:'function',palette:'walnut-ivory',style:'warm-contemporary',storage:'balanced'};
 assert.deepEqual(normalizeStyleProfile(v),{style:'warm-contemporary',palette:'walnut-ivory',storage:'balanced',priority:'function'});
 for(const input of [{instagram:'private-id'},{profileURL:'https://example.invalid'}, {style:'arbitrary prompt'}, {style:['warm-contemporary']},{style:'warm-contemporary',name:'private'}, {'__proto__':{style:'warm-contemporary'}},Object.defineProperty({},'style',{get(){throw Error('must not execute')}})]){
  assert.throws(()=>normalizeStyleProfile(input),/Invalid style profile/);
 }
 const c=styleProfileContext(v);
 assert.deepEqual(c.paletteSuggestion,{anchor:'walnut',support:'white',accent:'sand'});
 assert.match(c.instruction,/latest explicit request/);assert.match(c.instruction,/preserve everything else/);
});
test('style profile remains advisory and cannot override canonical measured geometry or exact edit scope',()=>{
 const p=newProject('kitchen'),revision=projectRevision(p);
 const profile={style:'modern-classic',palette:'charcoal-oak',priority:'value'};
 const c=proposalContract(p,{allowRoomChange:false,allowRemove:false},{budgetJOD:7000,selectedComponentIndex:0,styleProfile:profile});
 assert.deepEqual(c.context.designContext.stylePreferences.choices,profile);
 assert.equal(c.context.designContext.selectedComponent,'component-1');
 assert.equal(c.context.designContext.targetBudgetJOD,7000);
 assert.equal(c.context.designContext.stylePreferences.paletteSuggestion.anchor,'oak');
 assert.match(c.context.designContext.stylePreferences.priorityDirection,/Do not invent savings/);
 const answer={edits:[{op:'update',id:'component-1',patch:{finish:'white'}},{op:'update',id:'component-2',patch:{finish:'oak'}}],explanation:'A light face and natural timber bring balance.'};
 const raw={message:{role:'assistant',content:'',tool_calls:[{type:'function',function:{name:'propose_design',arguments:answer}}]}};
 const r=c.read(raw,p);
 assert.equal(projectRevision(p),revision);assert.deepEqual(r.review.project.room,p.room);
 assert.deepEqual(r.review.project.pieces.slice(2),p.pieces.slice(2));assert.deepEqual(r.review.estimate,estimate(r.review.project));
 assert.equal(approveProposal(p,r.envelope,r.review).project.pieces[0].finish,'white');
 for(const bad of [{styleProfile:{}},{styleProfile:{palette:'unsupported'}},{styleProfile:{style:'warm-contemporary',instagram:'abc'}}])assert.throws(()=>validateDesignContext(p,bad));
});
