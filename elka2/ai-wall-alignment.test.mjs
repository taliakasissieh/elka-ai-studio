import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,bom} from './model.mjs';
import {proposeWallAlignment} from './plan-movement.mjs';
import {proposalContract,finishCostOptions} from './ai-contract.mjs';
import {projectRevision,approveProposal} from './ai.mjs';

const tool=edits=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits,explanation:'A lighter finish preserves the current layout.'}}}]}});
test('wall alignment preview is detached; only committed exact position invalidates bound AI review',()=>{
 const p=newProject('kitchen'),i=p.pieces.findIndex(x=>x.type==='island'),piece=p.pieces[i],focus={budgetJOD:5000,selectedComponentIndex:i};
 const revision=projectRevision(p),baseline=proposalContract(p,{},focus),quote=estimate(p),materials=bom(p),comparison=finishCostOptions(p,focus);
 const pending=baseline.read(tool([{op:'update',id:'component-'+(i+1),patch:{finish:'white'}}]),p);
 assert.ok(pending.review.requiresApproval);
 const rejected=proposeWallAlignment(p,piece.id,'north',100);
 assert.equal(rejected.valid,false);assert.equal(rejected.nextProject,null);
 const preview=proposeWallAlignment(p,piece.id,'east',100);
 assert.equal(preview.valid,true);assert.equal(preview.changed,true);
 assert.equal(preview.x,p.room.w-piece.w-100);assert.equal(preview.z,piece.z);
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
 const noOp=proposeWallAlignment(next,piece.id,'east',100);
 assert.ok(noOp.valid);assert.equal(noOp.changed,false);assert.equal(projectRevision(noOp.nextProject),projectRevision(next));
 assert.deepEqual(proposalContract(noOp.nextProject,{},focus).context,fresh.context);
});

test('manual measured return alignment adds no provider tool or wall field',()=>{
 let p=applyEdit(newProject('custom'),{op:'room',patch:{notch:{corner:'north-west',w:1600,d:900}}});
 p=applyEdit(p,{op:'add',piece:{id:'chair',type:'chair',x:100,z:1800}});
 const before=proposalContract(p),r=proposeWallAlignment(p,'chair','notch-horizontal',100);
 assert.equal(r.valid,true);assert.equal(proposeWallAlignment(p,'chair','north',1000).valid,false);
 assert.deepEqual(proposalContract(r.nextProject).tool,before.tool);
 assert.throws(()=>before.read(tool([{op:'update',id:'component-1',patch:{wall:'notch-horizontal'}}]),p),/patch|field|unsupported|invalid/i);
});
