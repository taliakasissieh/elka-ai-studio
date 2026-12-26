import test from 'node:test';
import assert from 'node:assert/strict';
import {deskConceptPlan,newProject,applyEdit,estimate,bom,bounds,validate} from './model.mjs';
import {cabinetOperationPlan,cabinetOperationClearance} from './cabinet-operation.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const add=(p,piece)=>applyEdit(p,{op:'add',piece});
const base=(rotation=0,x=1200,z=1200)=>add(newProject('custom'),{type:'desk',id:'desk',x,z,rotation,w:1600,h:750,d:700,finish:'walnut'});
test('shared desk concept has bounded shell/hollow body envelopes and independently moves only chosen real body and front',()=>{
 for(const [w,h,d] of [[200,150,180],[750,680,450],[1600,750,700],[3500,1200,1000]])for(const rotation of [0,90,180,270]){
  const p=add(newProject('custom'),{type:'desk',id:'desk',w,h,d,x:100,z:100,rotation,finish:'walnut'}),piece=p.pieces[0],plan=deskConceptPlan(piece),old=JSON.stringify(p),q=estimate(p),b=bom(p);
  assert.equal(plan.visualOnly,true);assert.deepEqual(plan.issues,[]);assert.equal(plan.drawers.length,3);assert.equal(new Set(plan.boxes.map(x=>x.part)).size,plan.boxes.length);
  for(const x of plan.boxes){assert.ok(x.w>0&&x.h>0&&x.d>0);assert.ok(x.x-x.w/2>=-w/2-1e-7&&x.x+x.w/2<=w/2+1e-7);assert.ok(x.y-x.h/2>=-1e-7&&x.y+x.h/2<=h+1e-7);assert.ok(x.z-x.d/2>=-d/2-1e-7&&x.z+x.d/2<=d/2+1e-7);}
  const full=cabinetOperationPlan(piece,{drawer:1}),half=cabinetOperationPlan(piece,{drawer:.5,drawerParts:['desk-drawer-1']});
  assert.equal(full.conceptAssembly,true);assert.deepEqual(full.drawers,plan.drawers);assert.equal(Object.keys(full.transforms).length,6);
  assert.deepEqual(Object.keys(half.transforms),['desk-drawer-1','desk-drawer-front-1']);
  for(const a of plan.drawers){const body=plan.boxes.find(b=>b.part===a.part),front=plan.boxes.find(b=>b.part===a.frontPart);assert.ok(body.wallMm>0&&body.w>2*body.wallMm&&body.h>body.wallMm&&body.d>2*body.wallMm);near(a.maxExtensionMm,body.d*.75);assert.deepEqual(full.transforms[a.part],full.transforms[a.frontPart]);assert.ok(front.z-front.d/2<body.z+body.d/2+1e-7);}
  near(half.transforms['desk-drawer-1'].dz,plan.drawers[1].maxExtensionMm/2);assert.deepEqual(cabinetOperationPlan(piece,{drawer:1,drawerParts:[]}).transforms,{});assert.deepEqual(cabinetOperationPlan(piece,{drawer:-4}).transforms,{});
  assert.equal(JSON.stringify(p),old);assert.deepEqual(estimate(p),q);assert.deepEqual(bom(p),b);assert.equal(b.panels.length,0);assert.ok(b.issues.some(i=>i.code==='ASSEMBLY_TEMPLATE_REQUIRED'));assert.deepEqual(validate(p),[]);
 }
});
test('actual desk drawer swept front checks all rotations, exact obstructed travel and selected drawer only',()=>{
 for(const rotation of [0,90,180,270]){
  let p=base(rotation),desk=p.pieces[0],b=bounds(desk),a=rotation*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a);
  const world=(x,z)=>[b.x+b.w/2+x*ca+z*sa,b.z+b.d/2-x*sa+z*ca];
  // Block the pedestal rather than the clear knee bay, 100mm beyond closed desk.
  const [cx,cz]=world(-600,350+100+125),w=rotation%180?250:300,d=rotation%180?300:250;
  p=add(p,{type:'shelving',id:'obstacle',x:Math.round(cx-w/2),z:Math.round(cz-d/2),w:300,d:250,h:1800,rotation});
  const c=cabinetOperationClearance(p,'desk',{drawer:1,drawerParts:['desk-drawer-1']});
  assert.equal(c.warnings.length,1);const value=c.warnings[0];assert.equal(value.part,'desk-drawer-1');assert.equal(value.targetId,'obstacle');assert.equal(value.code,'POSSIBLE_NEIGHBOR_SWEEP');near(value.obstructedTravelMm,491.25-104);
  assert.deepEqual(cabinetOperationClearance(p,'desk',{drawer:.2,drawerParts:['desk-drawer-1']}).warnings,[]);
  const all=cabinetOperationClearance(p,'desk',{drawer:1}).warnings;assert.equal(all.length,3);assert.ok(all.every(v=>Math.abs(v.obstructedTravelMm-value.obstructedTravelMm)<1e-6));
 }
});
test('room and measured doorway clearance match actual selected drawer sweep; view state does not enter estimates or export',()=>{
 const p=base(0,1000,3200);const room=cabinetOperationClearance(p,'desk',{drawer:1,drawerParts:['desk-drawer-2']}).warnings;
 assert.equal(room.length,1);assert.equal(room[0].code,'POSSIBLE_ROOM_SWEEP');near(room[0].obstructedTravelMm,491.25-104);
 const q=applyEdit(base(0,1000,2300),{op:'room',patch:{features:[{id:'entry',type:'door',wall:'south',offsetMm:1000,widthMm:900,sillMm:0,heightMm:2100}]}});
 const snapshot=JSON.stringify(q),price=estimate(q),parts=bom(q),opening=cabinetOperationClearance(q,'desk',{drawer:1,drawerParts:['desk-drawer-0']}).warnings;
 assert.equal(opening.length,1);assert.equal(opening[0].code,'POSSIBLE_OPENING_SWEEP');assert.equal(opening[0].targetId,'entry');near(opening[0].obstructedTravelMm,491.25-104);
 assert.equal(JSON.stringify(q),snapshot);assert.deepEqual(estimate(q),price);assert.deepEqual(bom(q),parts);
});

test('actual planned desk drawers remain clear in premium and compact rooms after doorway-aware orientation',async()=>{
 const {planOptions}=await import('./planner.mjs');
 for(const b of [{kind:'office',w:3800,d:3200,h:2700,style:'luxury'},{kind:'bedroom',w:4200,d:3500,h:2700,style:'warm'},{kind:'office',w:2200,d:2300,h:2700,style:'warm',features:[{id:'door',type:'door',wall:'north',offsetMm:750,widthMm:700,heightMm:2100,sillMm:0}]},{kind:'office',w:2200,d:3100,h:2700,style:'warm',features:[{id:'door',type:'door',wall:'east',offsetMm:1200,widthMm:700,heightMm:2100,sillMm:0}]}]){
  const opts=planOptions(b);assert.ok(opts.length);for(const o of opts){assert.deepEqual(validate(o.project),[]);assert.deepEqual(o.estimate,estimate(o.project));for(const d of o.project.pieces.filter(c=>c.type==='desk')){const plan=cabinetOperationPlan(d,{drawer:1});assert.equal(plan.drawers.length,3);assert.deepEqual(cabinetOperationClearance(o.project,d.id,{drawer:1}).warnings,[]);for(const part of plan.drawers)assert.deepEqual(cabinetOperationClearance(o.project,d.id,{drawer:.5,drawerParts:[part.part]}).warnings,[]);}}
 }
});
