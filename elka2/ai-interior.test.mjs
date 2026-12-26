import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,interiorFor} from './model.mjs';
import {proposalContract} from './ai-contract.mjs';
import {projectRevision,validateProposal,approveProposal} from './ai.mjs';
const initial={front:'hinged',shelves:1,drawers:0,hanging:'short',panelMm:18};
const revised={front:'open',shelves:2,drawers:1,hanging:'long',panelMm:18};
const explanation='Open shelving and long hanging support a practical wardrobe arrangement.';
function manual(){
  const p=newProject('wardrobe');
  return applyEdit(p,{op:'update',id:p.pieces[0].id,patch:{interior:initial}});
}
const result=edits=>({message:{role:'assistant',content:'',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits,explanation}}}]}});
const direct=(p,edits)=>({version:1,projectId:p.id,baseRevision:projectRevision(p),edits,explanation});
test('manual cabinet interior then genuine structured proposal; exact config and price',()=>{
  const defaults=newProject('wardrobe');
  assert.deepEqual(proposalContract(defaults).context.pieces[0].interior,interiorFor(defaults.pieces[0]));
  const p=manual(),before=projectRevision(p),id=p.pieces[0].id,c=proposalContract(p);
  assert.deepEqual(c.context.pieces[0].interior,initial);
  const schema=c.tool.function.parameters.properties.edits.items.properties.patch.properties.interior;
  assert.deepEqual(schema.required,['front','shelves','drawers','hanging','panelMm']);
  assert.deepEqual(schema.properties.panelMm.enum,[18]);
  const proposal=c.read(result([{op:'update',id:'component-1',patch:{interior:revised}}]),p);
  const actual=proposal.review.project.pieces[0];
  assert.deepEqual(actual.interior,revised);
  assert.deepEqual([actual.id,actual.type,actual.w,actual.d,actual.h,actual.x,actual.z,actual.finish],
    [id,p.pieces[0].type,p.pieces[0].w,p.pieces[0].d,p.pieces[0].h,p.pieces[0].x,p.pieces[0].z,p.pieces[0].finish]);
  assert.equal(projectRevision(p),before);
  assert.equal(proposal.review.requiresApproval,true);
  assert.deepEqual(proposal.review.estimate,estimate(proposal.review.project));
  assert.notEqual(proposal.review.estimate.total,estimate(p).total);
  assert.deepEqual(validate(proposal.review.project),[]);
  assert.deepEqual(approveProposal(p,proposal.envelope,proposal.review).project.pieces[0].interior,revised);
});
test('interior invalid values, incomplete fields, unsupported furniture and stale change fail atomically',()=>{
  const p=manual(),before=projectRevision(p),id=p.pieces[0].id,c=proposalContract(p);
  for(const bad of [{...revised,panelMm:19},{...revised,shelves:13},{...revised,drawers:-1},{...revised,front:'invented'},{...revised,hanging:'unknown'},{...revised,price:10},{front:'glass'},{...revised,shelves:4.5}]){
    const edits=[{op:'update',id,patch:{finish:'sage'}},{op:'update',id,patch:{interior:bad}}];
    assert.throws(()=>validateProposal(p,direct(p,edits)));assert.equal(projectRevision(p),before);
    assert.throws(()=>c.read(result([{op:'update',id:'component-1',patch:{interior:bad}}]),p));assert.equal(projectRevision(p),before);
  }
  const shallow={...revised,hanging:'long'};
  assert.throws(()=>validateProposal(p,direct(p,[{op:'update',id,patch:{d:350,interior:shallow}}])));
  assert.equal(projectRevision(p),before);
  const living=newProject('living'),lc=proposalContract(living);
  const sofaIndex=living.pieces.findIndex(x=>x.type==='sofa');assert.ok(sofaIndex>=0);
  assert.throws(()=>lc.read(result([{op:'update',id:'component-'+(sofaIndex+1),patch:{interior:revised}}]),living));
  const proposed=c.read(result([{op:'update',id:'component-1',patch:{interior:revised}}]),p);
  const modified=applyEdit(p,{op:'update',id,patch:{interior:{...initial,front:'glass'}}});
  assert.throws(()=>c.read(result([{op:'update',id:'component-1',patch:{interior:revised}}]),modified),/changed/);
  assert.throws(()=>approveProposal(modified,proposed.envelope,proposed.review),/stale/);
});
test('AI add exact wardrobe interior through server-owned tool remains provisional',()=>{
  const p=newProject('custom'),c=proposalContract(p),before=projectRevision(p);
  const piece={type:'wardrobe',w:1200,d:600,h:2400,x:0,z:0,rotation:0,finish:'oak',interior:initial};
  const r=c.read(result([{op:'add',piece}]),p);
  assert.equal(projectRevision(p),before);
  assert.deepEqual(r.review.project.pieces[0].interior,initial);
  assert.equal(r.review.estimate.provisional,true);
  assert.deepEqual(r.review.estimate,estimate(r.review.project));
  assert.throws(()=>c.read(result([{op:'add',piece:{...piece,type:'desk'}}]),p));
});
