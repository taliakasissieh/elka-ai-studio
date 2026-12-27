import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,consoleConceptPlan,estimate,bom,bounds} from './model.mjs';
import {cabinetOperationPlan,cabinetOperationClearance} from './cabinet-operation.mjs';
import {reviewProject} from './review.mjs';
const add=(p,piece)=>applyEdit(p,{op:'add',piece});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
const inside=(b,p)=>{assert.ok(b.x-b.w/2>=-p.w/2-1e-8&&b.x+b.w/2<=p.w/2+1e-8);assert.ok(b.z-b.d/2>=-p.d/2-1e-8&&b.z+b.d/2<=p.d/2+1e-8);assert.ok(b.y-b.h/2>=-1e-8&&b.y+b.h/2<=p.h+1e-8)};
const consoleAt=(rotation=0,spec={})=>add(newProject('custom'),{id:'console',type:'console',x:1700,z:1400,rotation,...spec});
test('shared console body/front geometry maintains exact envelope and original front IDs; minimum viable concept',()=>{
 for(const [w,d,h] of [[400,250,400],[1200,350,800],[2500,700,1000]]) {
  const p=consoleAt(0,{w,d,h}),c=p.pieces[0],plan=consoleConceptPlan(c),before=JSON.stringify([p,estimate(p),bom(p)]);
  assert.equal(plan.visualOnly,true);assert.deepEqual(plan.issues,[]);assert.equal(plan.boxes.length,14);assert.equal(new Set(plan.boxes.map(b=>b.part)).size,14);
  assert.deepEqual(plan.drawers.map(x=>[x.part,x.frontPart]),[['console-drawer-body-0','console-drawer-0'],['console-drawer-body-1','console-drawer-1']]);
  for(const b of plan.boxes)inside(b,c);
  for(const d of plan.drawers){const body=plan.boxes.find(b=>b.part===d.part),front=plan.boxes.find(b=>b.part===d.frontPart);assert.equal(body.material,'drawer');assert.equal(front.material,'front');assert.ok(body.wallMm>0&&2*body.wallMm<Math.min(body.w,body.d,body.h));near(d.maxExtensionMm,body.d*.75);assert.ok(body.z+body.d/2>front.z-front.d/2);assert.ok(body.z+body.d/2<front.z+front.d/2);assert.ok(body.x+body.w/2<front.x+front.w/2&&body.x-body.w/2>front.x-front.w/2);}
  const [left,right]=plan.drawers.map(x=>plan.boxes.find(b=>b.part===x.part));assert.ok(left.x+left.w/2<right.x-right.w/2);
  assert.equal(JSON.stringify([p,estimate(p),bom(p)]),before);assert.equal(bom(p).panels.length,0);assert.equal(bom(p).status,'PRELIMINARY_NOT_FOR_PRODUCTION');assert.equal(bom(p).nativeImportVerified,false);assert.ok(bom(p).issues.some(i=>i.code==='ASSEMBLY_TEMPLATE_REQUIRED'));
 }
 const tiny=consoleAt(0,{w:399,d:250,h:400}).pieces[0];assert.equal(consoleConceptPlan(tiny).boxes.length,14);assert.equal(consoleConceptPlan(tiny).drawers.length,0);assert.ok(consoleConceptPlan(tiny).issues.length);assert.equal(cabinetOperationPlan(tiny,{drawer:1}).supported,false);
 for(const patch of [{w:400,d:249,h:400},{w:400,d:250,h:399},{w:200,d:180,h:150}])assert.equal(cabinetOperationPlan(consoleAt(0,patch).pieces[0],{drawer:1}).supported,false);
});
test('selected left/right hollow drawer and front translate together, independent operation and closed data',()=>{
 const p=consoleAt(),c=p.pieces[0],plan=consoleConceptPlan(c),before=JSON.stringify([p,estimate(p),bom(p)]);
 for(const d of plan.drawers)for(const drawer of [0,.5,1]){
 const op=cabinetOperationPlan(c,{drawer,drawerParts:[d.part]});assert.equal(op.supported,true);assert.equal(op.conceptAssembly,true);assert.equal(op.assemblyType,'console');assert.equal(op.doors.length,0);
 if(drawer===0)assert.deepEqual(op.transforms,{});else{assert.deepEqual(Object.keys(op.transforms).sort(),[d.part,d.frontPart].sort());near(op.transforms[d.part].dz,d.maxExtensionMm*drawer);assert.deepEqual(op.transforms[d.part],op.transforms[d.frontPart]);}
 }
 assert.equal(Object.keys(cabinetOperationPlan(c,{drawer:1}).transforms).length,4);assert.deepEqual(cabinetOperationPlan(c,{drawer:1,drawerParts:['unknown']}).transforms,{});
 assert.deepEqual(cabinetOperationClearance(p,c.id,{drawer:1}).warnings,[]);assert.equal(JSON.stringify([p,estimate(p),bom(p)]),before);
});
test('exact numeric named drawer sweep obstruction across rotations, moving away clears',()=>{
 for(const rotation of [0,90,180,270]){
  let p=consoleAt(rotation),c=p.pieces[0],b=bounds(c),d=consoleConceptPlan(c).drawers[0],theta=rotation*Math.PI/180,ca=Math.cos(theta),sa=Math.sin(theta);
  const point=(x,z)=>[Math.round(b.x+b.w/2+x*ca+z*sa-100),Math.round(b.z+b.d/2-x*sa+z*ca-100)];
  let [x,z]=point(-c.w*.23,c.d/2+200);
  p=add(p,{id:'block',type:'side-table',w:200,d:200,h:800,x,z});
  const r=cabinetOperationClearance(p,c.id,{drawer:1});
  assert.equal(r.warnings.length,1);assert.equal(r.warnings[0].code,'POSSIBLE_NEIGHBOR_SWEEP');assert.equal(r.warnings[0].part,d.part);assert.equal(r.warnings[0].targetId,'block');
  near(r.warnings[0].obstructedTravelMm,d.maxExtensionMm-(100+c.d*.0125));
  assert.deepEqual(cabinetOperationClearance(p,c.id,{drawer:1,drawerParts:['console-drawer-body-1']}).warnings,[]);
  assert.equal(reviewProject(p).checks.find(c=>c.code==='POSSIBLE_NEIGHBOR_SWEEP').obstructedTravelMm,r.warnings[0].obstructedTravelMm);
  [x,z]=point(-c.w*.23,c.d/2+400);p=applyEdit(p,{op:'update',id:'block',patch:{x,z}});
  assert.deepEqual(cabinetOperationClearance(p,c.id,{drawer:1}).warnings,[]);
 }
});
test('measured doorway sweep and room bounds use real fronts and exact clearance',()=>{
 let p=add(newProject('custom'),{id:'console',type:'console',x:1000,z:2650});
 p=applyEdit(p,{op:'room',patch:{features:[{id:'door',type:'door',wall:'south',offsetMm:1000,widthMm:900,sillMm:0,heightMm:2100}]}});
 const op=cabinetOperationClearance(p,'console',{drawer:1});
 assert.ok(op.warnings.every(x=>x.code==='POSSIBLE_OPENING_SWEEP'&&x.targetId==='door'&&x.obstructedTravelMm>0));assert.equal(op.warnings.length,2);
 const wall=add(newProject('custom'),{id:'console',type:'console',x:1000,z:3650});
 const warn=cabinetOperationClearance(wall,'console',{drawer:1}).warnings;assert.equal(warn.length,2);assert.ok(warn.every(x=>x.code==='POSSIBLE_ROOM_SWEEP'&&x.obstructedTravelMm>0));
});
