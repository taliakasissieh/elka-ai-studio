import {test} from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,validate} from './model.mjs';
import {planOptions} from './planner.mjs';import {approveProposal,projectRevision,validateLaundryQuote} from './ai.mjs';import {proposalContract,finishCostOptions,worktopCostOptions} from './ai-contract.mjs';
import {prepareCritiqueComparison,critiqueCopy} from './design-critique-ui.mjs';
const tool=(edits,extra={})=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits,explanation:'A complete organised laundry concept with separate utility functions.',...extra}}}]}});
test('actual three guided laundry alternatives report unquoted equipment and services, and full layout macro stays measured',()=>{
 const brief={kind:'laundry',w:3500,d:2700,h:2700,style:'warm',budget:7000},options=planOptions(brief),r=prepareCritiqueComparison(options,brief);
 assert.equal(options.length,3);assert.ok(r.allDistinctSpatialPlans);
 for(const o of r.options){const c=o.critique;assert.equal(c.hardValid,true);assert.equal(c.programme.metrics.washerAllowances,1);assert.equal(c.programme.metrics.dryerAllowances,1);assert.equal(c.programme.metrics.washingZones,1);assert.equal(c.pricing.fullBudgetFitKnown,false);assert.equal(c.pricing.excluded.filter(x=>/^(washer|dryer)-space$/.test(x.type)).length,2);assert.ok(c.pricing.illustrative.includes('LAUNDRY_APPLIANCE_SERVICES_UNVERIFIED'));assert.ok(c.access.clearances.filter(x=>x.code==='LAUNDRY_FRONT_ACCESS').every(x=>x.gapMm>=900));}
 assert.match(critiqueCopy(r,0).lines.join(' '),/plumbing, drainage, ventilation, electrical and installation are not quoted/);
 assert.match(critiqueCopy(r,0,'ar').lines.join(' '),/الصرف والتهوية/);
 const blank={...options[0].project,pieces:[]},c=proposalContract(blank,{}, {budgetJOD:7000});
 assert.ok(c.context.layoutCandidates.length>=3);assert.ok(c.context.layoutCandidates.every(x=>x.quoteIncomplete&&x.budgetFitKnown===false&&x.laundryServicesUnquoted));
 const selected=c.context.layoutCandidates[0],result=c.read(tool([],{layoutCandidate:selected.id}),blank),approved=approveProposal(blank,result.envelope,result.review).project;
 assert.deepEqual(approved.room,blank.room);assert.deepEqual(validate(approved),[]);assert.deepEqual(result.review.estimate,estimate(approved));
 const tampered=structuredClone(result.review.estimate);tampered.excludedItems=tampered.excludedItems.filter(x=>x.type!=='washer-space');assert.throws(()=>validateLaundryQuote(approved,tampered),/laundry appliance supply exclusions/);
 assert.ok(Buffer.byteLength(JSON.stringify({context:c.context,tool:c.tool}))<48000);
});
test('measured laundry access guard rejects new shortfall, allows safe finish and existing improvement',()=>{
 const p=applyEdit({...newProject('laundry'),pieces:[],room:{w:3500,d:1800,h:2700}},{op:'add',piece:{id:'private-washer',type:'washer-space',x:0,z:0,w:600,d:650,h:850,rotation:0,finish:'walnut'}});
 const c=proposalContract(p,{}, {budgetJOD:7000});assert.equal(c.context.currentDesign.laundryConceptAccess[0].gapMm,1150);assert.equal(c.context.designContext.currentPricedScopeWithinTarget,null);assert.ok(!JSON.stringify(c.context).includes('private-washer'));
 assert.throws(()=>c.read(tool([{op:'update',id:'component-1',patch:{z:300}}]),p),/laundry concept front access/);
 const valid=c.read(tool([{op:'update',id:'component-1',patch:{z:100}}]),p);assert.equal(valid.review.project.pieces[0].z,100);
 const bad=applyEdit(p,{op:'update',id:p.pieces[0].id,patch:{z:300}}),old=proposalContract(bad);
 assert.equal(old.read(tool([{op:'update',id:'component-1',patch:{finish:'white'}}]),bad).review.project.pieces[0].z,300);
 assert.equal(old.read(tool([{op:'update',id:'component-1',patch:{z:275}}]),bad).review.project.pieces[0].z,275);
 assert.throws(()=>old.read(tool([{op:'update',id:'component-1',patch:{z:325}}]),bad),/laundry concept front access/);
 assert.throws(()=>c.read(tool([{op:'update',id:'component-1',patch:{z:100}}],{explanation:'The laundry fits your budget.'}),p),/laundry appliance supplies/);
});
test('measured column laundry remains edit-only; finish and worktop budget comparisons remain incomplete',()=>{
 const brief={kind:'laundry',w:3500,d:2700,h:2700,style:'warm',features:[{id:'win',type:'window',wall:'north',offsetMm:0,widthMm:1200,sillMm:1000,heightMm:1000},{id:'door',type:'door',wall:'south',offsetMm:2600,widthMm:900,sillMm:0,heightMm:2100}],columns:[{id:'post',x:3200,z:1400,w:200,d:200}]};
 const options=planOptions(brief),p=options[0].project,rev=projectRevision(p),c=proposalContract(p,{allowRemove:true},{budgetJOD:7000});
 assert.equal(c.context.layoutCandidates,undefined);assert.equal(c.context.room.columns[0].id,'column-1');assert.equal(c.context.designContext.currentPricedScopeWithinTarget,null);
 for(const comparison of [finishCostOptions(p,{budgetJOD:7000}),worktopCostOptions(p,{budgetJOD:7000})].filter(Boolean))assert.ok(comparison.options.every(o=>o.quoteIncomplete&&o.pricedScopeWithinTarget===null));
 const n=p.pieces.findIndex(p=>p.type==='base'),r=c.read(tool([{op:'update',id:'component-'+(n+1),patch:{finish:'charcoal'}}]),p);
 assert.deepEqual(r.review.project.room,p.room);assert.equal(projectRevision(p),rev);
});
