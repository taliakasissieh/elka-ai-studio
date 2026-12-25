import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,interiorPlan,estimate,bom,validate,SLIDING_FRONTS} from './model.mjs';
import {cabinetOperationPlan,cabinetOperationClearance} from './cabinet-operation.mjs';
function wardrobe(rotation=0,extra={}){
 return applyEdit(newProject('custom'),{op:'add',piece:{id:'robe',type:'wardrobe',x:100,z:100,rotation,...extra}});
}
test('two actual overlapping sliding wardrobe leaves have separate internal tracks, exact panel envelopes and unquoted surcharge',()=>{
 for(const front of SLIDING_FRONTS)for(const rotation of [0,90,180,270]){
  const p=wardrobe(rotation),q=applyEdit(p,{op:'update',id:'robe',patch:{interior:{front,shelves:2,drawers:0,hanging:'long',panelMm:18}}}),piece=q.pieces[0],ip=interiorPlan(piece);
  assert.deepEqual(validate(q),[]);assert.deepEqual(ip.sliding,{trackReserveMm:44,leafOverlapMm:40});
  const [left,right]=ip.boxes.filter(b=>/^door-/.test(b.part));assert.deepEqual([left.part,right.part],['door-1','door-2']);
  assert.equal(left.w,600);assert.equal(right.w,600);assert.equal(left.x+left.w/2-(right.x-right.w/2),40);assert.deepEqual([left.track,right.track],[1,2]);
  assert.equal(left.z-right.z,26);assert.equal(left.d,18);assert.equal(right.d,18);assert.equal(left.material,front==='sliding-mirror'?'mirror':'front');
  assert.ok(ip.boxes.filter(b=>/^shelf-/.test(b.part)).every(b=>b.z+b.d/2<=right.z-right.d/2));
  const bottom=ip.boxes.find(b=>b.part==='bottom'),rail=ip.rails[0];assert.ok(rail.y-rail.diameter/2-(bottom.y+bottom.h/2)>=1500);
  const hinged=applyEdit(p,{op:'update',id:'robe',patch:{interior:{front:'hinged',shelves:2,drawers:0,hanging:'long',panelMm:18}}});
  const e=estimate(q);assert.equal(e.total,estimate(hinged).total);assert.equal(e.items[0].frontPriceStatus,'unquoted-sliding-front');assert.deepEqual(e.unquotedFronts,[{id:'robe',type:'wardrobe',front,reason:'SLIDING_FRONT_HARDWARE_AND_FINISH_UNQUOTED'}]);assert.equal(e.excludedItems.length,0);assert.match(e.note,/unquoted/);
  const m=bom(q);assert.equal(m.status,'PRELIMINARY_NOT_FOR_PRODUCTION');assert.equal(m.nativeImportVerified,false);assert.deepEqual(m.pieces[0].sliding,ip.sliding);
  const leafPanels=m.panels.filter(b=>/^door-/.test(b.part));assert.equal(leafPanels.length,2);assert.ok(leafPanels.every(b=>b.envelopeOnly&&b.w===600&&b.thickness===18));assert.ok(m.issues.some(i=>i.code==='SLIDING_TRACK_AND_HARDWARE_TEMPLATE_REQUIRED'));
  if(front==='sliding-mirror')assert.ok(m.issues.some(i=>i.code==='MIRROR_FRONT_TEMPLATE_REQUIRED'));
 }
});
test('single selected leaf slides exactly on its own track at every fraction without mutating quote or geometry',()=>{
 for(const rotation of [0,90,180,270]){
  const p=wardrobe(rotation,{interior:{front:'sliding-mirror',drawers:0}}),c=p.pieces[0],snap=JSON.stringify(p),e=estimate(p),b=bom(p);
  for(const amount of [0,.25,.5,1]){
   const def=cabinetOperationPlan(c,{door:amount}),selected=cabinetOperationPlan(c,{door:amount,doorParts:['door-2','door-1']});
   assert.equal(def.doorMode,'sliding');assert.equal(def.selectedDoorPart,'door-1');assert.equal(selected.selectedDoorPart,'door-2');
   assert.equal(def.doors[0].maxSlideMm,560);assert.equal(def.doors[1].maxSlideMm,-560);
   assert.deepEqual(def.transforms,amount?{'door-1':{kind:'slide',dx:560*amount}}:{});
   assert.deepEqual(selected.transforms,amount?{'door-2':{kind:'slide',dx:-560*amount}}:{});
   assert.deepEqual(cabinetOperationClearance(p,'robe',{door:amount}).warnings,[]);
  }
  assert.deepEqual(cabinetOperationPlan(c,{door:1,doorParts:[]}).transforms,{});
  assert.equal(JSON.stringify(p),snap);assert.deepEqual(estimate(p),e);assert.deepEqual(bom(p),b);
 }
});
test('invalid width, depth, external drawers or non-wardrobe front reject atomically; old estimates stay unchanged',()=>{
 const p=wardrobe(0,{interior:{drawers:1,shelves:0,hanging:'none'}}),snap=JSON.stringify(p);
 for(const patch of [{interior:{front:'sliding'}},{w:1199,interior:{front:'sliding',drawers:0}},{d:599,interior:{front:'sliding-mirror',drawers:0}},{interior:{front:'sliding',drawers:0,panelMm:20}}])assert.throws(()=>applyEdit(p,{op:'update',id:'robe',patch}));
 assert.equal(JSON.stringify(p),snap);
 const k=newProject('kitchen'),e=estimate(k);assert.ok(!Object.hasOwn(e,'unquotedFronts'));assert.ok(e.items.every(i=>!Object.hasOwn(i,'frontPriceStatus')));
 assert.throws(()=>applyEdit(k,{op:'update',id:k.pieces[0].id,patch:{interior:{front:'sliding',drawers:0}}}));
});
