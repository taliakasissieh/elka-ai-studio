import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,interiorFor,worktopFor} from './model.mjs';
import {planOptions} from './planner.mjs';
import {proposalContract} from './ai-contract.mjs';
import {projectRevision,approveProposal} from './ai.mjs';
const kitchen={kind:'kitchen',w:5000,d:4000,h:2700,style:'luxury',budget:7000};
const response=edits=>({message:{role:'assistant',content:'',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits,explanation:'A durable work surface supports practical preparation.'}}}]}});
test('professional kitchen options differ in real wall storage and worktop materials',()=>{
  const [island,u,galley]=planOptions(kitchen);
  assert.ok(galley.project.pieces.length>island.project.pieces.length);
  assert.ok(u.project.pieces.some(p=>p.rotation===270));
  assert.deepEqual([island,u,galley].map(o=>o.review.worktopMaterials),[['quartz','granite'],['quartz'],['quartz']]);
  assert.equal(worktopFor(island.project.pieces.find(p=>p.type==='island')).material,'granite');
  assert.ok(island.project.pieces.filter(p=>p.type!=='island'&&worktopFor(p)).every(p=>worktopFor(p).material==='quartz'));
  for(const o of [island,u,galley]){
    assert.deepEqual(validate(o.project),[]);
    assert.deepEqual(o.estimate,estimate(o.project));
    assert.deepEqual(o.review.worktopMaterials,[...new Set(o.project.pieces.map(p=>worktopFor(p)?.material).filter(Boolean))]);
  }
});
test('measured storage intent yields actual no-drawer or drawer-rich editable cabinet interiors',()=>{
  for(const kind of ['wardrobe','dressing'])for(const storageIntent of ['balanced','hanging-shelves','drawer-rich']){
    const b={kind,w:4000,d:3300,h:2800,style:'warm',storageIntent,budget:3000};
    const opts=planOptions(b);assert.equal(opts.length,3);
    for(const o of opts){
      const all=o.project.pieces.map(interiorFor).filter(Boolean);
      assert.equal(o.review.storage.shelves,all.reduce((n,p)=>n+p.shelves,0));
      assert.equal(o.review.storage.drawers,all.reduce((n,p)=>n+p.drawers,0));
      assert.equal(o.review.storage.longHanging,all.filter(p=>p.hanging==='long').length);
      assert.ok(o.review.storage.longHanging>0);
      if(storageIntent==='hanging-shelves'){assert.equal(o.review.storage.drawers,0);assert.ok(o.review.storage.shelves>0);}
      if(storageIntent==='drawer-rich')assert.ok(o.review.storage.drawers>0);
      assert.deepEqual(validate(o.project),[]);assert.deepEqual(o.estimate,estimate(o.project));
    }
  }
  assert.throws(()=>planOptions({...kitchen,storageIntent:'hanging-shelves'}));
});
test('exact AI worktop configuration preserves height, real price and measured openings',()=>{
  let p=newProject('kitchen');
  p=applyEdit(p,{op:'room',patch:{features:[{id:'private-opening-id',type:'window',wall:'south',offsetMm:4200,widthMm:600,sillMm:1000,heightMm:1000}]}});
  const c=proposalContract(p,{allowRoomChange:true}),before=projectRevision(p);
  assert.equal(c.context.room.features[0].id,'opening-1');
  assert.ok(!JSON.stringify(c.context).includes('private-opening-id'));
  assert.deepEqual(c.context.pieces[0].worktop,worktopFor(p.pieces[0]));
  const r=c.read(response([{op:'update',id:'component-1',patch:{worktop:{material:'granite',thicknessMm:40}}}]),p);
  assert.deepEqual(worktopFor(r.review.project.pieces[0]),{material:'granite',thicknessMm:40});
  assert.equal(r.review.project.pieces[0].h,p.pieces[0].h);
  assert.notEqual(r.review.estimate.total,estimate(p).total);
  assert.deepEqual(r.review.estimate,estimate(r.review.project));
  assert.deepEqual(r.review.project.room.features,p.room.features);
  assert.equal(projectRevision(p),before);
  assert.deepEqual(approveProposal(p,r.envelope,r.review).project.room.features,p.room.features);
  for(const bad of [{material:'granite'},{material:'invented',thicknessMm:30},{material:'quartz',thicknessMm:25},{material:'quartz',thicknessMm:30,price:10}]){
    assert.throws(()=>c.read(response([{op:'update',id:'component-1',patch:{worktop:bad}}]),p));
  }
  assert.throws(()=>c.read(response([{op:'room',patch:{w:4500}}]),p));
  assert.throws(()=>c.read(response([{op:'room',patch:{features:[]}}]),p));
  assert.equal(projectRevision(p),before);
});
