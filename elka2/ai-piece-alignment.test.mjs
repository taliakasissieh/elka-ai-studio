import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,bom,bounds} from './model.mjs';
import {proposePieceAlignment} from './plan-movement.mjs';
import {proposalContract,finishCostOptions} from './ai-contract.mjs';
import {projectRevision,approveProposal} from './ai.mjs';

const tool=edits=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits,explanation:'A lighter finish preserves the current layout.'}}}]}});
test('furniture-relative alignment previews are detached; exact commit updates the selected alias and preserves reference',()=>{
 const p=newProject('kitchen'),i=p.pieces.findIndex(x=>x.type==='island'),piece=p.pieces[i],reference=p.pieces.find(x=>x.type==='sink'),refBounds=bounds(reference),focus={budgetJOD:5000,selectedComponentIndex:i};
 const revision=projectRevision(p),baseline=proposalContract(p,{},focus),quote=estimate(p),materials=bom(p),comparison=finishCostOptions(p,focus);
 const pending=baseline.read(tool([{op:'update',id:'component-'+(i+1),patch:{finish:'white'}}]),p);
 assert.ok(pending.review.requiresApproval);
 const rejected=proposePieceAlignment(p,piece.id,piece.id,'align-west',0);
 assert.equal(rejected.valid,false);assert.equal(rejected.nextProject,null);
 const preview=proposePieceAlignment(p,piece.id,reference.id,'east',100);
 assert.equal(preview.valid,true);assert.equal(preview.changed,true);
 assert.equal(preview.x,refBounds.x+refBounds.w+100);assert.equal(preview.z,piece.z);
 const aligned=proposePieceAlignment(p,piece.id,reference.id,'align-west',0);
 assert.ok(aligned.valid&&aligned.changed);assert.equal(aligned.x,refBounds.x);assert.equal(aligned.z,piece.z);
 assert.equal(projectRevision(p),revision);
 assert.deepEqual(proposalContract(p,{},focus).context,baseline.context);
 assert.deepEqual(proposalContract(p,{},focus).tool,baseline.tool);
 assert.deepEqual(estimate(p),quote);assert.deepEqual(bom(p),materials);assert.deepEqual(finishCostOptions(p,focus),comparison);
 // A detached preview is not a commit: the existing review remains usable.
 assert.equal(approveProposal(p,pending.envelope,pending.review).project.pieces[i].finish,'white');
 // The actual studio commits an exact canonical update once on approval.
 const next=applyEdit(p,{op:'update',id:piece.id,patch:{x:preview.x,z:preview.z}});
 assert.deepEqual(next,preview.nextProject);
 assert.notEqual(projectRevision(next),revision);
 assert.deepEqual(next.pieces.map((x,j)=>j===i?{...x,x:piece.x,z:piece.z}:x),p.pieces);
 assert.deepEqual(next.pieces.find(x=>x.id===reference.id),reference);
 assert.deepEqual(next.room,p.room);assert.deepEqual(estimate(next),quote);
 const updatedMaterials=structuredClone(materials),bomPiece=updatedMaterials.pieces.find(x=>x.id===piece.id);
 assert.ok(bomPiece);bomPiece.position.x=preview.x;bomPiece.position.z=preview.z;assert.deepEqual(bom(next),updatedMaterials);
 const fresh=proposalContract(next,{},focus);
 assert.equal(fresh.context.pieces[i].x,preview.x);assert.equal(fresh.context.pieces[i].z,preview.z);
 assert.equal(fresh.context.designContext.selectedComponent,'component-'+(i+1));
 assert.deepEqual(fresh.context.pieces.filter((_,j)=>j!==i),baseline.context.pieces.filter((_,j)=>j!==i));
 assert.deepEqual(fresh.tool,baseline.tool);assert.deepEqual(finishCostOptions(next,focus),comparison);
 assert.throws(()=>baseline.read(tool([{op:'update',id:'component-'+(i+1),patch:{finish:'white'}}]),next),/changed/);
 assert.throws(()=>approveProposal(next,pending.envelope,pending.review),/stale/);
 const noOp=proposePieceAlignment(next,piece.id,reference.id,'east',100);
 assert.ok(noOp.valid);assert.equal(noOp.changed,false);assert.equal(projectRevision(noOp.nextProject),projectRevision(next));
 assert.deepEqual(proposalContract(noOp.nextProject,{},focus).context,fresh.context);
});
