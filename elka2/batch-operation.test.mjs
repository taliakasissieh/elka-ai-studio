import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom} from './model.mjs';
import {cabinetOperationPlan,cabinetOperationClearance} from './cabinet-operation.mjs';
import {planBatchCabinetOperations} from './batch-operation.mjs';
const add=(p,piece)=>applyEdit(p,{op:'add',piece:{finish:'oak',rotation:0,...piece}});
const seed=()=>newProject('custom');
const witness=p=>({model:JSON.stringify(p),price:estimate(p),bom:bom(p)});
const same=(p,s)=>{assert.equal(JSON.stringify(p),s.model);assert.deepEqual(estimate(p),s.price);assert.deepEqual(bom(p),s.bom);};
function opposing(rotation){
 const p=seed(),other=(rotation+180)%360;
 const positions=rotation%180===0?[[1000,1000],[1000,1650]]:[[1000,1000],[1650,1000]];
 if(rotation===180||rotation===270)positions.reverse();
 return add(add(p,{id:'a',type:'console',x:positions[0][0],z:positions[0][1],rotation}),{id:'b',type:'console',x:positions[1][0],z:positions[1][1],rotation:other});
}
test('opposing console fronts: individually clear, jointly overlapping swept boxes; deterministic actual checked subset all cardinal rotations',()=>{
 for(const rotation of [0,90,180,270]){
  const p=opposing(rotation),s=witness(p);
  assert.deepEqual(validate(p),[]);
  assert.deepEqual(cabinetOperationClearance(p,'a',{drawer:1}).warnings,[]);
  assert.deepEqual(cabinetOperationClearance(p,'b',{drawer:1}).warnings,[]);
  const result=planBatchCabinetOperations(p,{kind:'drawers'});
  assert.equal(result.summary.openedPieces,1);assert.equal(result.summary.openedParts,2);
  assert.equal(result.summary.skippedPieces,1);assert.equal(result.summary.skippedParts,2);
  assert.deepEqual(result.opened.map(x=>x.id),['a']);
  assert.ok(result.skipped.every(x=>x.id==='b'&&x.reason==='POSSIBLE_BATCH_SWEEP'&&x.targetId==='a'&&x.targetPart));
  assert.equal(result.operations.a.drawer,1);assert.ok(!Object.hasOwn(result.operations,'b'));
  assert.deepEqual(planBatchCabinetOperations(p,{kind:'drawers'}),result);
  // A previously selected open peer takes priority; no quiet close or replacement.
  const existing={b:{door:0,drawer:1}},unchanged=JSON.stringify(existing);
  const reverse=planBatchCabinetOperations(p,{kind:'drawers',operations:existing});
  assert.equal(reverse.changed,false);assert.deepEqual(reverse.operations.b,existing.b);
  assert.equal(reverse.summary.alreadyParts,2);assert.ok(reverse.skipped.every(x=>x.id==='a'&&x.targetId==='b'));
  assert.equal(JSON.stringify(existing),unchanged);same(p,s);
 }
});

test('canonical existing static warnings skip measured column and measured doorway/room obstruction, with per-part actual reasons',()=>{
 let p=applyEdit(seed(),{op:'room',patch:{columns:[{id:'post',x:1000,z:1450,w:300,d:300}],features:[{id:'door',type:'door',wall:'south',offsetMm:3000,widthMm:900,sillMm:0,heightMm:2100}]}});
 p=add(p,{id:'column-console',type:'console',x:1000,z:1000});
 // Its front ends at z3000, door reserve starts3100; operation enters reserve.
 p=add(p,{id:'door-console',type:'console',x:2900,z:2650});
 p=add(p,{id:'wall-console',type:'console',x:1000,z:3650});
 const s=witness(p),r=planBatchCabinetOperations(p,{kind:'drawers'});
 for(const [id,targetId,targetType] of [['column-console','post','column'],['door-console','door','door'],['wall-console',null,undefined]]){
  const row=r.skipped.find(x=>x.id===id&&x.reason==='STATIC_CLEARANCE'&&x.warnings.some(w=>w.targetId===targetId&&(targetType===undefined||w.targetType===targetType)));
  assert.ok(row,JSON.stringify(r.skipped));
 }
 assert.ok(r.opened.some(x=>x.id==='column-console')); // unblocked opposite drawer remains useful.
 for(const x of r.opened)assert.equal(cabinetOperationClearance(p,x.id,r.operations[x.id]).warnings.length,0);
 same(p,s);
});

test('whole-room mixed category supported/unsupported counts; selected sliding alternate preserved, one-leaf honest; close all does not alter model',()=>{
 let p=seed();
 p=add(p,{id:'slide',type:'wardrobe',x:0,z:0,interior:{front:'sliding-mirror',shelves:2,drawers:0,hanging:'long',panelMm:18}});
 p=add(p,{id:'hinged',type:'wardrobe',x:1200,z:0});
 p=add(p,{id:'drawer',type:'drawer',x:2400,z:0});
 p=add(p,{id:'sofa',type:'sofa',x:1000,z:2600});
 const s=witness(p),prior={slide:{door:.5,drawer:0,doorParts:['door-2']},drawer:{door:0,drawer:.5,drawerParts:['drawer-2']}},priorText=JSON.stringify(prior);
 const doors=planBatchCabinetOperations(p,{kind:'doors',operations:prior});
 assert.equal(doors.operations.slide.door,1);assert.deepEqual(doors.operations.slide.doorParts,['door-2']);
 assert.deepEqual(doors.operations.drawer,prior.drawer);
 assert.equal(doors.summary.openedParts,3);
 assert.ok(doors.skipped.some(x=>x.id==='slide'&&x.reason==='SLIDING_ONE_LEAF'&&x.parts[0]==='door-1'));
 assert.ok(doors.unsupported.some(x=>x.id==='sofa'));
 const drawers=planBatchCabinetOperations(p,{kind:'drawers',operations:doors.operations});
 assert.equal(drawers.operations.drawer.drawer,1);assert.equal(drawers.operations.drawer.drawerParts.length,3);
 assert.deepEqual(drawers.operations.hinged,doors.operations.hinged);
 assert.deepEqual(drawers.operations.slide,doors.operations.slide);
 const closed=planBatchCabinetOperations(p,{kind:'close',operations:drawers.operations});
 assert.equal(closed.changed,true);assert.equal(closed.summary.closedPieces,3);assert.equal(Object.keys(closed.operations).length,0);
 assert.equal(planBatchCabinetOperations(p,{kind:'close',operations:closed.operations}).changed,false);
 assert.equal(JSON.stringify(prior),priorText);same(p,s);
});

test('existing fractional operation cannot be silently closed or changed if full motion would cross measured reserve',()=>{
 let p=applyEdit(seed(),{op:'room',patch:{columns:[{id:'post',x:1000,z:1450,w:300,d:300}]}});
 p=add(p,{id:'console',type:'console',x:1000,z:1000});
 const s=witness(p),prior={console:{door:0,drawer:.25,drawerParts:['console-drawer-body-0']}};
 assert.equal(cabinetOperationClearance(p,'console',prior.console).warnings.length,0);
 const r=planBatchCabinetOperations(p,{kind:'drawers',operations:prior});
 assert.equal(r.changed,false);assert.deepEqual(r.operations.console,prior.console);
 assert.ok(r.skipped.some(x=>x.reason==='STATIC_CLEARANCE'));
 assert.ok(r.skipped.some(x=>x.reason==='SHARED_FRACTION'));
 same(p,s);
});
test('no-op unsupported and invalid project/action are explicit; identifier prototype names handled without mutation',()=>{
 const p=add(seed(),{id:'__proto__',type:'console',x:1000,z:1000}),s=witness(p);
 const r=planBatchCabinetOperations(p,{kind:'drawers'});
 assert.equal(Object.hasOwn(r.operations,'__proto__'),true);assert.equal(r.summary.openedParts,2);
 assert.equal(planBatchCabinetOperations(p,{kind:'doors'}).summary.unsupportedPieces,1);
 assert.throws(()=>planBatchCabinetOperations(p,{kind:'all'}));assert.throws(()=>planBatchCabinetOperations({}, {kind:'doors'}));
 same(p,s);
});
test('large model is explicitly bounded per action; continuing preserves previous openings and advances remaining actual parts',()=>{
 let p=seed();p={...p,room:{w:20000,d:20000,h:2700},pieces:Array.from({length:45},(_,i)=>({id:'p'+i,type:'dresser',x:(i%15)*1100,z:Math.floor(i/15)*1800,w:600,d:500,h:1200,rotation:0,finish:'oak',interior:{front:'hinged',shelves:0,drawers:6,hanging:'none',panelMm:18}}))};
 assert.deepEqual(validate(p),[]);const s=witness(p),first=planBatchCabinetOperations(p,{kind:'drawers'});
 assert.equal(first.summary.openedPieces,20);assert.equal(first.summary.openedParts,120);assert.equal(first.summary.skippedPieces,25);
 assert.ok(first.skipped.every(x=>x.reason==='BATCH_LIMIT'&&x.parts.length===6));
 const second=planBatchCabinetOperations(p,{kind:'drawers',operations:first.operations});
 assert.equal(second.summary.alreadyPieces,20);assert.equal(second.summary.openedPieces,20);assert.equal(second.summary.skippedPieces,5);
 const third=planBatchCabinetOperations(p,{kind:'drawers',operations:second.operations});
 assert.equal(third.summary.alreadyPieces,40);assert.equal(third.summary.openedPieces,5);assert.equal(third.summary.skippedPieces,0);
 for(const [id,state] of Object.entries(first.operations))assert.deepEqual(third.operations[id],state);
 same(p,s);
});
