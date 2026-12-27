import {claddingFixturePosition} from './cladding-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG,newProject,applyEdit,estimate,bom} from './model.mjs';
import {cabinetOperationPlan,cabinetOperationClearance} from './cabinet-operation.mjs';
import {resolveOperablePart,planPickedCabinetOperation} from './part-operation.mjs';
const add=(p,piece)=>applyEdit(p,{op:'add',piece:{finish:'oak',rotation:0,...piece}});
const seed=()=>newProject('custom');
const witness=p=>({model:JSON.stringify(p),price:estimate(p),bom:bom(p)});
const same=(p,s)=>{assert.equal(JSON.stringify(p),s.model);assert.deepEqual(estimate(p),s.price);assert.deepEqual(bom(p),s.bom);};
const run=(p,pieceId,partId,action,operations={})=>planPickedCabinetOperation(p,{operations,pieceId,partId,action});
test('every actual canonical type and logical part resolver; body/front map one part, fixed/unknown parts never operate',()=>{
 let actual=0,floatingActual=0,dressingActual=0,blindActual=0;
 for(const c of CATALOG)for(const rotation of [0,90,180,270]){
  const room=seed(),p=add(room,{id:'unit',type:c.type,...(['wall-cladding','floating-media'].includes(c.type)?claddingFixturePosition(room.room,rotation,1000,c.type==='floating-media'?450:40):{x:1000,z:1000}),rotation}),piece=p.pieces[0],plan=cabinetOperationPlan(piece),s=witness(p);
  for(const d of plan.doors){
   const hit=resolveOperablePart(piece,d.part);assert.equal(hit.kind,'door');assert.equal(hit.part,d.part);assert.equal(hit.pieceId,'unit');if(c.type==='floating-media')floatingActual++;else if(c.type==='dressing-island')dressingActual++;else if(c.type==='blind-corner-base')blindActual++;else actual++;
  }
  for(const d of plan.drawers){
   const body=resolveOperablePart(piece,d.part),front=resolveOperablePart(piece,d.frontPart);
   assert.equal(body.kind,'drawer');assert.equal(body.part,d.part);assert.deepEqual(body,front);if(c.type==='floating-media')floatingActual++;else if(c.type==='dressing-island')dressingActual++;else if(c.type==='blind-corner-base')blindActual++;else actual++;
  }
  for(const fixed of ['side-left','shelf-1','hanging-rail','worktop','cladding-backing','cladding-slat-1','blind-front','unknown','__proto__',undefined])assert.equal(resolveOperablePart(piece,fixed),null);
  const unsupported=run(p,'unit','worktop','open');assert.equal(unsupported.reason,'UNSUPPORTED_PART');assert.equal(unsupported.changed,false);
  same(p,s);
 }
 assert.equal(actual,108);assert.equal(floatingActual,12);assert.equal(dressingActual,12);assert.equal(blindActual,4);console.log('Resolved canonical operating part fixtures:',actual+floatingActual+dressingActual+blindActual);
});
test('selected hinged leaf, existing fractional other leaves and unrelated operations remain exact; close only selected',()=>{
 let p=add(seed(),{id:'wardrobe',type:'wardrobe',x:1000,z:1000});
 p=add(p,{id:'console',type:'console',x:3200,z:1000});
 const s=witness(p),old={wardrobe:{door:.45,drawer:0,doorParts:['door-1']},console:{door:0,drawer:.3,drawerParts:['console-drawer-body-1']}},before=JSON.stringify(old);
 const result=run(p,'wardrobe','door-2','open',old);
 assert.equal(result.ok,true);assert.equal(result.reason,'OPENED_AT_EXISTING_FRACTION');assert.equal(result.fraction,.45);
 assert.equal(result.state.door,.45);assert.deepEqual(result.state.doorParts,['door-1','door-2']);
 assert.deepEqual(result.operations.console,old.console);
 const prev=cabinetOperationPlan(p.pieces[0],old.wardrobe).transforms,next=cabinetOperationPlan(p.pieces[0],result.state).transforms;
 assert.deepEqual(next['door-1'],prev['door-1']);assert.ok(next['door-2']);
 const again=run(p,'wardrobe','door-2','open',result.operations);assert.equal(again.reason,'ALREADY_OPEN');assert.equal(again.changed,false);
 const close=run(p,'wardrobe','door-2','close',result.operations);
 assert.equal(close.reason,'CLOSED');assert.equal(close.fraction,0);assert.deepEqual(close.state,old.wardrobe);
 assert.deepEqual(close.operations.console,old.console);
 assert.deepEqual(cabinetOperationPlan(p.pieces[0],close.state).transforms,prev);
 assert.equal(run(p,'wardrobe','door-2','close',close.operations).reason,'ALREADY_CLOSED');
 const last=run(p,'wardrobe','door-1','close',close.operations);assert.ok(!Object.hasOwn(last.operations,'wardrobe'));
 assert.deepEqual(last.operations.console,old.console);assert.equal(JSON.stringify(old),before);same(p,s);
});
test('ordinary drawer front/body close selected only, exact actual sibling travel and same shared fraction',()=>{
 for(const [type,first,second,rawFront] of [['drawer','drawer-1','drawer-2','drawer-front-2'],['desk','desk-drawer-0','desk-drawer-1','desk-drawer-front-1'],['console','console-drawer-body-0','console-drawer-body-1','console-drawer-1'],['vanity','vanity-drawer-body-0','vanity-drawer-body-1','vanity-drawer-1']]){
  for(const rotation of [0,90,180,270]){
   const p=add(seed(),{id:'unit',type,x:1500,z:1300,rotation}),s=witness(p),prior={unit:{door:0,drawer:.35,drawerParts:[first]}};
   const open=run(p,'unit',rawFront,'open',prior);
   assert.equal(open.reason,'OPENED_AT_EXISTING_FRACTION',JSON.stringify(open));assert.deepEqual(open.state.drawerParts,[first,second]);
   const before=cabinetOperationPlan(p.pieces[0],prior.unit).transforms,after=cabinetOperationPlan(p.pieces[0],open.state).transforms;
   for(const [k,v] of Object.entries(before))assert.deepEqual(after[k],v);
   assert.ok(after[second]);
   const close=run(p,'unit',rawFront,'close',open.operations);
   assert.deepEqual(close.state,prior.unit);same(p,s);
  }
 }
});
test('sliding mirror one actual selected part cannot replace open alternate; explicit close then open permitted',()=>{
 const p=add(seed(),{id:'slide',type:'wardrobe',x:1000,z:1000,interior:{front:'sliding-mirror',shelves:2,drawers:0,hanging:'long',panelMm:18}}),s=witness(p);
 const first=run(p,'slide','door-2','open');assert.equal(first.ok,true);assert.deepEqual(first.state.doorParts,['door-2']);
 const blocked=run(p,'slide','door-1','open',first.operations);
 assert.equal(blocked.reason,'SLIDING_OTHER_LEAF_OPEN');assert.equal(blocked.targetPart,'door-2');assert.equal(blocked.changed,false);assert.deepEqual(blocked.operations,first.operations);
 const close=run(p,'slide','door-2','close',blocked.operations);
 assert.equal(Object.keys(close.operations).length,0);
 const other=run(p,'slide','door-1','open',close.operations);assert.deepEqual(other.state.doorParts,['door-1']);same(p,s);
});
test('measured obstruction static and simultaneous moving peer conflict report exact targets, no operation changes, explicit close still available',()=>{
 let p=applyEdit(seed(),{op:'room',patch:{columns:[{id:'post',x:1000,z:1450,w:300,d:300}]}});
 p=add(p,{id:'console',type:'console',x:1000,z:1000});
 const s=witness(p),blocked=run(p,'console','console-drawer-0','open');
 assert.equal(blocked.reason,'STATIC_CLEARANCE');assert.equal(blocked.targetId,'post');assert.equal(blocked.changed,false);
 assert.ok(blocked.warnings.some(w=>w.targetId==='post'&&w.targetType==='column'));
 const clear=run(p,'console','console-drawer-1','open');assert.equal(clear.ok,true);assert.equal(clear.fraction,1);
 // Existing unsafe manual preview can be explicitly closed to resolve it.
 const prior={console:{door:0,drawer:1,drawerParts:['console-drawer-body-0','console-drawer-body-1']}};
 const close=run(p,'console','console-drawer-0','close',prior);assert.equal(close.ok,true);assert.deepEqual(close.state.drawerParts,['console-drawer-body-1']);
 same(p,s);
 for(const rotation of [0,90,180,270]){
  const poses=rotation%180===0?[[1000,1000],[1000,1650]]:[[1000,1000],[1650,1000]];
  if(rotation===180||rotation===270)poses.reverse();
  let p=add(seed(),{id:'a',type:'console',x:poses[0][0],z:poses[0][1],rotation});
  p=add(p,{id:'b',type:'console',x:poses[1][0],z:poses[1][1],rotation:(rotation+180)%360});
  const s=witness(p),first=run(p,'a','console-drawer-0','open');
  assert.equal(first.ok,true);
  assert.equal(cabinetOperationClearance(p,'b',{drawer:1,drawerParts:['console-drawer-body-1']}).warnings.length,0);
  const conflict=run(p,'b','console-drawer-1','open',first.operations);
  assert.equal(conflict.reason,'POSSIBLE_BATCH_SWEEP');assert.equal(conflict.targetId,'a');assert.equal(conflict.targetPart,'console-drawer-body-0');
  assert.equal(conflict.changed,false);assert.deepEqual(conflict.operations,first.operations);
  const safe=run(p,'b','console-drawer-0','open',first.operations);assert.equal(safe.ok,true);
  same(p,s);
 }
});
test('unknown component and invalid action fail closed; prototype-named canonical component remains own state only',()=>{
 const p=add(seed(),{id:'__proto__',type:'console',x:1000,z:1000}),s=witness(p);
 const open=run(p,'__proto__','console-drawer-0','open');
 assert.ok(Object.hasOwn(open.operations,'__proto__'));assert.equal(open.reason,'OPENED');
 assert.equal(run(p,'missing','door-1','open',open.operations).reason,'UNSUPPORTED_PART');
 assert.throws(()=>run(p,'__proto__','console-drawer-0','toggle'));assert.throws(()=>run({},'x','door-1','open'));
 same(p,s);
});
