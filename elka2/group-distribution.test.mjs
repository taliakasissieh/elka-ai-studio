import test from 'node:test';import assert from 'node:assert/strict';import {newProject,applyEdit,estimate,bom,validate} from './model.mjs';import {proposeGroupDistribution} from './group-distribution.mjs';
const add=(p,id,x,z,rotation=0)=>applyEdit(p,{op:'add',piece:{type:'chair',id,x,z,rotation,finish:'oak'}});
test('exact horizontal gaps with one mm remainder, anchors and all other fields preserved',()=>{
 const p=add(add(add(add(newProject('custom'),'a',0,0),'b',800,0,90),'c',2101,0),'unselected',3000,1500),prior=JSON.stringify(p);
 const r=proposeGroupDistribution(p,['c','b','a'],'x');assert.ok(r.valid&&r.changed);assert.deepEqual(r.gaps,[526,525]);assert.deepEqual(r.moves.map(m=>[m.id,m.x,m.z]),[['a',0,0],['b',1026,0],['c',2101,0]]);
 assert.deepEqual(r.nextProject,{...p,pieces:p.pieces.map(x=>x.id==='b'?{...x,x:1026}:x)});assert.deepEqual(estimate(r.nextProject),estimate(p));assert.deepEqual(bom(r.nextProject).panels,bom(p).panels);assert.deepEqual(bom(r.nextProject).pieces,bom(p).pieces.map(row=>row.id==='b'?{...row,position:{...row.position,x:1026}}:row));assert.deepEqual(validate(r.nextProject),[]);assert.equal(JSON.stringify(p),prior);
 assert.equal(proposeGroupDistribution(r.nextProject,['a','b','c'],'x').changed,false);
});
test('vertical projected spacing, ties, overlap and insufficient span fail atomically',()=>{
 const p=add(add(add(newProject('custom'),'a',0,0),'b',800,900),'c',1600,2300);
 const r=proposeGroupDistribution(p,['a','b','c'],'z');assert.ok(r.valid&&r.changed);assert.deepEqual(r.gaps,[600,600]);assert.equal(r.nextProject.pieces[1].z,1150);assert.equal(r.nextProject.pieces[1].x,800);
 const tie=add(p,'d',0,3000);assert.equal(proposeGroupDistribution(tie,['a','d','b'],'x').reason,'AMBIGUOUS_ORDER');
 const short=add(add(add(newProject('custom'),'a',0,0),'b',100,800),'c',200,1600);assert.equal(proposeGroupDistribution(short,['a','b','c'],'x').reason,'INSUFFICIENT_SPAN');
 const collision=add(add(add(add(newProject('custom'),'a',0,0),'b',800,0),'c',2100,0),'block',1350,0);assert.equal(proposeGroupDistribution(collision,['a','b','c'],'x').reason,'PLACEMENT_BLOCKED');
});
