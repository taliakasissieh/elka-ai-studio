import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,bom,validate} from './model.mjs';
import {proposeGroupMove} from './plan-movement.mjs';
import {proposalContract,finishCostOptions} from './ai-contract.mjs';
import {projectRevision,approveProposal} from './ai.mjs';

const tool=edits=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits,explanation:'A lighter finish preserves the current dining composition.'}}}]}});
test('one atomic group move synchronizes the exact AI snapshot and invalidates earlier proposals',()=>{
 const original=newProject('dining'),i=original.pieces.findIndex(p=>p.type==='dining-table'),table=original.pieces[i];
 // Explicit manual profile is also protected through translation.
 const p=applyEdit(original,{op:'update',id:table.id,patch:{tableProfile:'rounded'}});
 const ids=p.pieces.filter(x=>['dining-table','chair'].includes(x.type)).map(x=>x.id),selected=new Set(ids),focus={budgetJOD:5000,selectedComponentIndex:i};
 const revision=projectRevision(p),baseline=proposalContract(p,{},focus),quote=estimate(p),materials=bom(p),comparison=finishCostOptions(p,{budgetJOD:5000});
 const pending=baseline.read(tool([{op:'update',id:'component-'+(i+1),patch:{finish:'white'}}]),p);
 const bad=proposeGroupMove(p,ids,20000,0);
 assert.equal(bad.valid,false);assert.equal(bad.nextProject,null);
 const zero=proposeGroupMove(p,ids,0,0);
 assert.ok(zero.valid);assert.equal(zero.changed,false);assert.equal(projectRevision(zero.nextProject),revision);
 const preview=proposeGroupMove(p,ids,100,150);
 assert.ok(preview.valid&&preview.changed);assert.deepEqual(preview.moves,ids.map(id=>{const piece=p.pieces.find(x=>x.id===id);return {id,oldX:piece.x,oldZ:piece.z,x:piece.x+100,z:piece.z+150};}));
 assert.notEqual(preview.nextProject,p);assert.equal(projectRevision(p),revision);
 assert.deepEqual(proposalContract(p,{},focus).context,baseline.context);assert.deepEqual(estimate(p),quote);assert.deepEqual(bom(p),materials);
 assert.equal(approveProposal(p,pending.envelope,pending.review).project.pieces[i].finish,'white');
 // The manual UI commits the one canonical final snapshot, not sequential moves.
 const next=preview.nextProject;assert.deepEqual(validate(next),[]);assert.notEqual(projectRevision(next),revision);
 assert.deepEqual(next.room,p.room);
 assert.deepEqual(next.pieces,p.pieces.map(x=>selected.has(x.id)?{...x,x:x.x+100,z:x.z+150}:x));
 const movedTable=next.pieces[i];assert.equal(movedTable.tableProfile,'rounded');
 for(const id of ids){const a=p.pieces.find(x=>x.id===id),b=next.pieces.find(x=>x.id===id);assert.equal(a.x-p.pieces[i].x,b.x-movedTable.x);assert.equal(a.z-p.pieces[i].z,b.z-movedTable.z);}
 assert.deepEqual(estimate(next),quote);assert.deepEqual(finishCostOptions(next,{budgetJOD:5000}),comparison);
 const expectedBOM=structuredClone(materials);for(const entry of expectedBOM.pieces)if(selected.has(entry.id)){entry.position.x+=100;entry.position.z+=150;}
 assert.deepEqual(bom(next),expectedBOM);
 const fresh=proposalContract(next,{},focus);
 assert.deepEqual(fresh.context.pieces,baseline.context.pieces.map((x,j)=>selected.has(p.pieces[j].id)?{...x,x:x.x+100,z:x.z+150}:x));
 assert.deepEqual(fresh.tool,baseline.tool);assert.equal(fresh.context.designContext.selectedComponent,'component-'+(i+1));
 assert.equal(fresh.context.designContext.currentPricedScopeWithinTarget,null);assert.deepEqual(fresh.context.currentDesign.unquotedTableProfiles,baseline.context.currentDesign.unquotedTableProfiles);
 assert.throws(()=>baseline.read(tool([{op:'update',id:'component-'+(i+1),patch:{finish:'white'}}]),next),/changed/);
 assert.throws(()=>approveProposal(next,pending.envelope,pending.review),/stale/);
 const noOp=proposeGroupMove(next,ids,0,0);assert.ok(noOp.valid);assert.equal(noOp.changed,false);
 assert.equal(projectRevision(noOp.nextProject),projectRevision(next));assert.deepEqual(proposalContract(noOp.nextProject,{},focus).context,fresh.context);
});
