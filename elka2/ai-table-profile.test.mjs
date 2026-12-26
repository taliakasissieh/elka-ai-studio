import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,bom,bounds} from './model.mjs';
import {proposalContract,finishCostOptions} from './ai-contract.mjs';
import {approveProposal,projectRevision,validateTableProfileQuote,validateManualTableProfilePreservation} from './ai.mjs';
const tool=(edits,explanation='A lighter finish preserves the tabletop and current design.')=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits,explanation}}}]}});
test('manual rounded dining and coffee tables preserve exact profile, aliases and incomplete price on AI updates',()=>{
 for(const [kind,type] of [['dining','dining-table'],['living','coffee-table']]){
  const original=newProject(kind),i=original.pieces.findIndex(p=>p.type===type),id=original.pieces[i].id,alias='component-'+(i+1);
  const p=applyEdit(original,{op:'update',id,patch:{tableProfile:'rounded'}}),revision=projectRevision(p),baseline=estimate(original);
  assert.equal(estimate(p).total,baseline.total);assert.deepEqual(bounds(p.pieces[i]),bounds(original.pieces[i]));
  const context=proposalContract(p,{allowRemove:true},{budgetJOD:10000,selectedComponentIndex:i});
  assert.equal(context.context.layoutCandidates,undefined);assert.equal(context.context.pieces[i].tableProfile,'rounded');
  assert.equal(context.context.designContext.quoteIncomplete,true);assert.equal(context.context.designContext.currentPricedScopeWithinTarget,null);
  assert.deepEqual(context.context.currentDesign.unquotedTableProfiles,[{component:alias,tableProfile:'rounded',reason:'ROUNDED_TABLE_MACHINING_UNQUOTED'}]);
  assert.ok(!JSON.stringify(context.context).includes(id));
  assert.equal(context.tool.function.parameters.properties.edits.items.properties.patch.properties.tableProfile,undefined);
  assert.equal(context.tool.function.parameters.properties.edits.items.properties.piece.properties.tableProfile,undefined);
  for(const patch of [{finish:'white'},{w:p.pieces[i].w-20}]){
   const response=context.read(tool([{op:'update',id:alias,patch}]),p),q=approveProposal(p,response.envelope,response.review).project;
   assert.equal(q.pieces[i].id,id);assert.equal(q.pieces[i].tableProfile,'rounded');
   assert.deepEqual(q.pieces.filter((_,j)=>j!==i),p.pieces.filter((_,j)=>j!==i));
   assert.deepEqual(response.review.estimate,estimate(q));assert.ok(bom(q).issues.some(x=>x.id===id&&x.code==='ROUNDED_TABLE_MACHINING_TEMPLATE_REQUIRED'));
   assert.equal(response.review.estimate.items[i].tableProfilePriceStatus,'unquoted-rounded-table-profile');
   assert.deepEqual(response.review.estimate.unquotedTableProfiles,[{id,type,tableProfile:'rounded',reason:'ROUNDED_TABLE_MACHINING_UNQUOTED'}]);
   assert.throws(()=>context.read(tool([{op:'update',id:alias,patch}]),q),/changed/);
   const bad=structuredClone(response.review);delete bad.estimate.unquotedTableProfiles;
   assert.throws(()=>validateTableProfileQuote(bad.project,bad.estimate),/table profile quote/);
   assert.throws(()=>approveProposal(p,response.envelope,bad),/changed after review/);
  }
  for(const edits of [[{op:'remove',id:alias}],[{op:'update',id:alias,patch:{tableProfile:'rectangular'}}],[{op:'add',piece:{type,w:600,d:600,h:750,x:0,z:2000,rotation:0,finish:'oak',tableProfile:'rounded'}}]])
   assert.throws(()=>context.read(tool(edits),p),/table profile|unexpected fields/);
  assert.throws(()=>context.read(tool([{op:'update',id:alias,patch:{finish:'white'}}],'This option fits your budget.'),p),/unquoted table profile/);
  const altered=structuredClone(p);delete altered.pieces[i].tableProfile;
  assert.throws(()=>validateManualTableProfilePreservation(p,altered),/manual table profile/);
  assert.equal(projectRevision(p),revision);
  const reset=applyEdit(p,{op:'update',id,patch:{tableProfile:'rectangular'}});
  assert.equal(reset.pieces[i].tableProfile,undefined);
  assert.equal(estimate(reset).unquotedTableProfiles,undefined);
  assert.ok(proposalContract(reset,{allowRemove:true}).context.layoutCandidates?.length);
 }
});
test('finish-cost guidance never certifies a rounded-table budget; rectangular explicit persisted setting stays exact',()=>{
 const start=newProject('dining'),i=start.pieces.findIndex(p=>p.type==='dining-table'),id=start.pieces[i].id;
 const p=applyEdit(start,{op:'update',id,patch:{tableProfile:'rounded'}}),focus={budgetJOD:10000},comparison=finishCostOptions(p,focus);
 assert.ok(comparison?.options.length);assert.equal(comparison.exclusions.unquotedTableProfiles,true);
 for(const row of comparison.options){assert.ok(row.quoteIncomplete&&!row.budgetFitKnown);assert.equal(row.pricedScopeWithinTarget,null);assert.ok(row.pricedSubtotalUnderTarget);}
 assert.equal(finishCostOptions(start,focus).exclusions.unquotedTableProfiles,undefined);
 const explicit=structuredClone(start);explicit.pieces[i].tableProfile='rectangular';
 const c=proposalContract(explicit),r=c.read(tool([{op:'update',id:'component-'+(i+1),patch:{finish:'white'}}]),explicit);
 assert.equal(r.review.project.pieces[i].tableProfile,'rectangular');assert.equal(r.review.estimate.unquotedTableProfiles,undefined);
 const bad=structuredClone(r.review.project);delete bad.pieces[i].tableProfile;
 assert.throws(()=>validateManualTableProfilePreservation(explicit,bad),/manual table profile/);
});
