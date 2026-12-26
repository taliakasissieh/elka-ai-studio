// Synthetic provider proposals only; the actual editable domain model and
// advisory operation review run without a provider.
import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate} from './model.mjs';
import {reviewProject} from './review.mjs';
import {proposalContract} from './ai-contract.mjs';
import {approveProposal,projectRevision} from './ai.mjs';
const msg=args=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{...args,explanation:'The furniture arrangement coordinates storage and circulation.'}}}]}});
const setup=()=>{
 const project={...newProject('bedroom'),room:{w:5000,d:4000,h:2700},pieces:[]};
 const contract=proposalContract(project),selected=contract.context.layoutCandidates.find(x=>x.canonicalLuxury);
 const geometry=contract.context.layoutGeometries.find(x=>x.id===selected.geometry),wardrobe=geometry.components.find(x=>x[1]==='wardrobe');
 const result=contract.read(msg({layoutCandidate:selected.id,edits:[]}),project);
 return {project,contract,selected,geometry,wardrobe,result,approved:approveProposal(project,result.envelope,result.review).project};
};
test('premium bedroom macro rejects collision-free refinements degrading the advertised access',()=>{
 const {project,contract,selected,geometry,wardrobe,approved}=setup();
 const original=projectRevision(project),x=wardrobe[2];
 assert.equal(reviewProject(approved).counts.warnings,0);
 const target=approved.pieces.find(p=>p.type==='wardrobe');
 const unsafe=applyEdit(approved,{op:'update',id:target.id,patch:{x:x-400}});
 assert.deepEqual(validate(unsafe),[]);
 assert.ok(reviewProject(unsafe).checks.some(c=>c.code==='BED_SIDE_ACCESS'&&c.valueMm===500));
 assert.ok(reviewProject(unsafe).checks.some(c=>c.code==='WARDROBE_FRONT_ACCESS'&&c.valueMm===500));
 for(const moved of [x-100,x-400]){
   assert.throws(()=>contract.read(msg({layoutCandidate:selected.id,edits:[{op:'update',id:wardrobe[0],patch:{x:moved}}]}),project),/bedroom concept access/);
 }
 // The generic review does not independently measure every vanity-chair
 // setback. Premium planner does: use the same oriented floor envelope.
 const chair=approved.pieces.find(p=>p.type==='chair'),chairAlias=geometry.components.find(row=>row[1]==='chair')[0];
 const obstructedChair=applyEdit(approved,{op:'update',id:chair.id,patch:{x:0,z:0}});
 assert.equal(reviewProject(obstructedChair).counts.warnings,0);
 assert.throws(()=>contract.read(msg({layoutCandidate:selected.id,edits:[{op:'update',id:chairAlias,patch:{x:0,z:0}}]}),project),/bedroom concept access/);
 assert.equal(projectRevision(project),original);
});
test('ordinary bedroom geometry cannot worsen access; existing manual shortfalls allow finish edits and improvements',()=>{
 const {approved}=setup(),i=approved.pieces.findIndex(p=>p.type==='wardrobe'),id=approved.pieces[i].id,x=approved.pieces[i].x,alias='component-'+(i+1);
 const clean=proposalContract(approved);
 assert.throws(()=>clean.read(msg({edits:[{op:'update',id:alias,patch:{x:x-400}}]}),approved),/bedroom concept access/);
 assert.throws(()=>clean.read(msg({edits:[{op:'update',id:alias,patch:{x:x-50}}]}),approved),/bedroom concept access/);
 const ordinary=applyEdit(approved,{op:'update',id,patch:{x:x-100}}),ordinaryContract=proposalContract(ordinary);
 const improvedOrdinary=ordinaryContract.read(msg({edits:[{op:'update',id:alias,patch:{x:x-50}}]}),ordinary);
 assert.equal(improvedOrdinary.review.project.pieces[i].x,x-50);
 const manual=applyEdit(approved,{op:'update',id,patch:{x:x-200}}),before=projectRevision(manual);
 assert.ok(reviewProject(manual).counts.warnings>0);
 const c=proposalContract(manual,{}, {selectedComponentIndex:i});
 const finish=c.read(msg({edits:[{op:'update',id:alias,patch:{finish:'white'}}]}),manual);
 assert.equal(finish.review.project.pieces[i].finish,'white');
 assert.equal(finish.review.project.pieces[i].x,x-200);
 assert.deepEqual(finish.review.estimate,estimate(finish.review.project));
 const improved=c.read(msg({edits:[{op:'update',id:alias,patch:{x:x-150}}]}),manual);
 assert.equal(improved.review.project.pieces[i].x,x-150);
 assert.throws(()=>c.read(msg({edits:[{op:'update',id:alias,patch:{x:x-300}}]}),manual),/bedroom concept access/);
 assert.equal(projectRevision(manual),before);
});
test('camera and operation preview state cannot enter measured AI context or proposal edits',()=>{
 const {approved}=setup(),c=proposalContract(approved),rev=projectRevision(approved);
 for(const field of ['camera','az','zoom','operations','inspectId']){
  assert.throws(()=>proposalContract({...approved,[field]:'view-only'}),/invalid trusted scope or project/);
  assert.throws(()=>c.read(msg({edits:[{op:'update',id:'component-1',patch:{[field]:'view-only'}}]}),approved),/unexpected fields/);
 }
 assert.equal(projectRevision(approved),rev);
});
test('ordinary and narrow bedroom candidates remain genuinely selectable after access checks',()=>{
 let count=0;
 for(const [w,d,measured] of [[2600,3000,false],[3100,2700,false],[3100,3350,true],[3400,4000,false],[4000,4000,true],[4800,4000,false],[5000,4000,true],[5500,4500,true]]){
  const p={...newProject('bedroom'),room:{w,d,h:2700,...(measured?{features:[{id:'door-measured',type:'door',wall:'south',offsetMm:w-1200,widthMm:900,sillMm:0,heightMm:2100}]}:{})},pieces:[]};
  const c=proposalContract(p),variants=c.context.layoutCandidates??[];
  if(w===2600)assert.equal(variants.length,0);else assert.ok(variants.length>=4);
  for(const x of variants){
   const result=c.read(msg({layoutCandidate:x.id,edits:[]}),p);
   assert.deepEqual(validate(result.review.project),[]);
   assert.deepEqual(result.review.project.room,p.room);
   assert.equal(reviewProject(result.review.project).counts.warnings,0);
   assert.deepEqual(result.review.estimate,estimate(result.review.project));
   count++;
  }
 }
 assert.ok(count>=60);
});
