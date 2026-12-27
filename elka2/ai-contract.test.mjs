import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate} from './model.mjs';
import {proposalContract} from './ai-contract.mjs';
import {approveProposal,projectRevision} from './ai.mjs';
const response=(edits,extra={})=>({message:{role:'assistant',content:'',tool_calls:[{id:'test-call',type:'function',function:{name:'propose_design',arguments:{edits,explanation:'A warmer finish and flexible seating support the living space.',...extra}}}]}});
const sofa={type:'sofa',w:2200,d:950,h:800,x:0,z:0,rotation:0,finish:'oak'};
const chair={type:'lounge-chair',w:860,d:860,h:800,x:3200,z:1700,rotation:90,finish:'walnut'};
const start=()=>applyEdit(newProject('custom'),{op:'add',piece:{...sofa,id:'manual-piece'}});
test('real catalogue, opaque IDs, no project name or identity sent to the model',()=>{
  const p=start();p.name='private-project-name';const c=proposalContract(p);
  const serialized=JSON.stringify(c.context);
  assert.ok(!serialized.includes(p.id)&&!serialized.includes(p.name)&&!serialized.includes('manual-piece'));
  assert.equal(c.context.pieces[0].id,'component-1');
  assert.equal(c.context.pieces[0].w,2200);
  assert.ok(c.tool.function.parameters.properties.edits.items.properties.piece.properties.type.enum.includes('sofa'));
  assert.deepEqual(c.tool.function.parameters.properties.edits.items.properties.op.enum,['add','update']);
});
test('multi-turn manual and AI edits preserve real geometry, linked identity, actual price and approval',()=>{
  let p=start(),before=projectRevision(p),c=proposalContract(p);
  const first=c.read(response([{op:'update',id:'component-1',patch:{finish:'charcoal'}},{op:'add',piece:chair}]),p);
  assert.equal(projectRevision(p),before);assert.equal(first.review.requiresApproval,true);
  assert.equal(first.review.project.pieces[0].id,'manual-piece');
  assert.equal(first.review.project.pieces[1].type,'lounge-chair');
  assert.equal(first.review.project.pieces[1].rotation,90);
  assert.deepEqual(first.review.estimate,estimate(first.review.project));
  p=approveProposal(p,first.envelope,first.review).project;
  p=applyEdit(p,{op:'update',id:'manual-piece',patch:{finish:'oak'}});
  assert.throws(()=>c.read(response([{op:'update',id:'component-1',patch:{finish:'walnut'}}]),p),/changed/);
  c=proposalContract(p);
  const next=c.read(response([{op:'update',id:'component-2',patch:{x:3400,z:1900,finish:'sage'}}]),p);
  assert.equal(next.review.project.pieces[1].id,p.pieces[1].id);
  assert.equal(next.review.project.pieces[1].x,3400);assert.equal(next.review.project.pieces[1].z,1900);
  assert.equal(next.review.project.pieces[0].finish,'oak');
  assert.deepEqual(next.review.estimate,estimate(next.review.project));
  assert.deepEqual(validate(next.review.project),[]);
});
test('wrong action, identity, price, type, duplicate call, collisions and stale snapshot fail atomically',()=>{
  const p=start(),orig=projectRevision(p),c=proposalContract(p);
  for(const edits of [
    [{op:'room',patch:{w:8000}}],[{op:'remove',id:'component-1'}],
    [{op:'update',id:'manual-piece',patch:{finish:'white'}}],
    [{op:'update',id:'component-1',patch:{finish:'white',price:1}}],
    [{op:'update',id:'component-1',patch:{finish:'m-oak'}}],
    [{op:'add',piece:{...chair,id:'custom'}}],
    [{op:'add',piece:{...chair,type:'invented'}}],
    [{op:'update',id:'component-1',patch:{finish:'white'}},{op:'add',piece:{...chair,x:100,z:100}}]
  ]){
    assert.throws(()=>c.read(response(edits),p));assert.equal(projectRevision(p),orig);
  }
  assert.throws(()=>c.read(response([{op:'add',piece:chair}],{price:1}),p));
  const twice=response([{op:'add',piece:chair}]);twice.message.tool_calls.push(twice.message.tool_calls[0]);assert.throws(()=>c.read(twice,p));
  assert.throws(()=>c.read(response([{op:'add',piece:chair}]),{...p,name:'edited'}),/changed/);
});
test('explicit trusted scope permits remove and measured room changes only with mandatory review',()=>{
  const p=start(),c=proposalContract(p,{allowRemove:true,allowRoomChange:true});
  const r=c.read(response([{op:'remove',id:'component-1'},{op:'room',patch:{w:6000}}]),p);
  assert.equal(r.review.project.room.w,6000);assert.equal(r.review.project.pieces.length,0);
  assert.equal(r.review.requiresApproval,true);assert.equal(p.pieces.length,1);
});
