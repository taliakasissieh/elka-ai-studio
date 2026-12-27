import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom,doorHingeFor,interiorPlan,bounds,duplicateComponent,hasUnquotedOptions} from './model.mjs';
import {cabinetOperationPlan,cabinetOperationClearance} from './cabinet-operation.mjs';
import {planPickedCabinetOperation} from './part-operation.mjs';
import {planBatchCabinetOperations} from './batch-operation.mjs';
import {reviewProject} from './review.mjs';
import {buildProjectsQuote} from './projects-quote.mjs';
import {buildTechnicalPackage} from './technical-package.mjs';
const seed=()=>newProject('custom');
const add=(p,patch={})=>applyEdit(p,{op:'add',piece:{id:'unit',type:'base',x:1500,z:1400,finish:'oak',...patch}});
const change=(p,patch)=>applyEdit(p,{op:'update',id:'unit',patch});
test('actual single hinged and glass leaves use opposite pivot, sign and same dimensions, baseline quote and panel schedules',()=>{
 for(const rotation of [0,90,180,270])for(const front of ['hinged','glass']){
  const left=add(seed(),{rotation,interior:{front,shelves:1,drawers:0,hanging:'none',panelMm:18}}),right=change(left,{doorHinge:'right'}),p=right.pieces[0];
  const old=JSON.stringify(left),q=estimate(left),b=bom(left);
  assert.equal(doorHingeFor(left.pieces[0]),'left');assert.equal(doorHingeFor(p),'right');
  const a=cabinetOperationPlan(left.pieces[0],{door:1}),z=cabinetOperationPlan(p,{door:1});
  assert.equal(a.doors.length,1);assert.equal(z.doors.length,1);assert.equal(z.doors[0].hinge,'right');assert.equal(z.doors[0].pivotX,-a.doors[0].pivotX);assert.equal(z.doors[0].pivotZ,a.doors[0].pivotZ);
  assert.equal(a.transforms['door-1'].angleRadians,-Math.PI/2);assert.equal(z.transforms['door-1'].angleRadians,Math.PI/2);
  assert.deepEqual(interiorPlan(p),interiorPlan(left.pieces[0]));assert.deepEqual(bounds(p),bounds(left.pieces[0]));
  const qr=estimate(right),br=bom(right);assert.equal(qr.total,q.total);assert.equal(qr.items[0].doorHingePriceStatus,'unquoted-door-hardware-configuration');assert.equal(hasUnquotedOptions(qr),true);
  assert.deepEqual(qr.unquotedDoorHinges,[{id:'unit',type:'base',doorHinge:'right',reason:'CUSTOM_DOOR_HARDWARE_CONFIGURATION_UNQUOTED'}]);
  assert.deepEqual(br.pieces[0].doorHinge,{side:'right',part:'door-1',visualOnly:true});assert.ok(br.issues.some(i=>i.code==='CUSTOM_DOOR_HARDWARE_CONFIGURATION_TEMPLATE_REQUIRED'));
  const {hingeSide,...panel}=br.panels.find(x=>x.part==='door-1');assert.equal(hingeSide,'right');assert.deepEqual(panel,b.panels.find(x=>x.part==='door-1'));
  assert.deepEqual(change(right,{doorHinge:'left'}),left);assert.equal(JSON.stringify(left),old);
 }
});
test('incompatible front, multiple leaves, bad type and invalid enum reject unless explicitly reset same edit',()=>{
 let p=add(seed(),{doorHinge:'right'}),before=JSON.stringify(p);
 for(const patch of [{w:1200},{interior:{front:'open'}},{doorHinge:'up'},{doorHinge:null}])assert.throws(()=>change(p,patch));
 assert.equal(JSON.stringify(p),before);assert.throws(()=>add(seed(),{type:'wardrobe',doorHinge:'right'}));
 assert.throws(()=>add(seed(),{type:'sofa',doorHinge:'left'}));assert.throws(()=>add(seed(),{type:'drawer',doorHinge:'right'}));
 assert.throws(()=>add(seed(),{type:'wardrobe',doorHinge:'right',interior:{front:'sliding',shelves:2,drawers:0,hanging:'long',panelMm:18}}));
 const reset=change(p,{doorHinge:'left',w:1200});assert.equal(doorHingeFor(reset.pieces[0]),null);assert.ok(!Object.hasOwn(reset.pieces[0],'doorHinge'));
 const explicit={...p,pieces:[{...p.pieces[0],doorHinge:'left'}]};assert.deepEqual(validate(explicit),[]);
 const duplicated=duplicateComponent(p,'unit','copy');assert.equal(duplicated.pieces[1].doorHinge,'right');
 assert.equal(change(p,{rotation:90,x:1600}).pieces[0].doorHinge,'right');
});
test('actual reversed sweep changes nearest measured obstacle outcome all cardinal rotations; batch and selected shared checks agree',()=>{
 for(const rotation of [0,90,180,270]){
  const left=add(seed(),{rotation}),b=bounds(left.pieces[0]),i=rotation/90,c=[1,0,-1,0][i],s=[0,1,0,-1][i],cx=b.x+b.w/2,cz=b.z+b.d/2;
  const localX=-230,localZ=750,x=cx+localX*c+localZ*s-50,z=cz-localX*s+localZ*c-50;
  const blocked=applyEdit(left,{op:'room',patch:{columns:[{id:'column',x,z,w:100,d:100}]}});
  const right=change(blocked,{doorHinge:'right'});
  const l=cabinetOperationClearance(blocked,'unit',{door:1}),r=cabinetOperationClearance(right,'unit',{door:1});
  assert.ok(l.warnings.some(w=>w.targetId==='column'));assert.deepEqual(r.warnings,[]);
  assert.equal(planPickedCabinetOperation(blocked,{pieceId:'unit',partId:'door-1',action:'open'}).ok,false);
  assert.equal(planPickedCabinetOperation(right,{pieceId:'unit',partId:'door-1',action:'open'}).ok,true);
  assert.equal(planBatchCabinetOperations(blocked,{kind:'doors'}).summary.openedParts,0);
  assert.equal(planBatchCabinetOperations(right,{kind:'doors'}).summary.openedParts,1);
 }
});
test('right-hand option exact incomplete priced scope and preliminary technical panel flag, no asserted supplier hardware',()=>{
 const p=add(seed(),{doorHinge:'right'}),q=buildProjectsQuote(p,7000),r=reviewProject(p,7000),files=new Map(buildTechnicalPackage(p).files.map(x=>[x.name,x.text]));
 assert.equal(q.scopeIncomplete,true);assert.equal(q.budget.fullStatus,'unknown');assert.equal(q.lines[0].doorHinge,'right');
 assert.ok(r.checks.some(x=>x.code==='UNQUOTED_DOOR_HINGE'));assert.ok(r.checks.some(x=>x.code==='BUDGET_INCOMPLETE'));
 assert.match(files.get('panel-envelopes.csv'),/hinge_side_concept/);assert.match(files.get('panel-envelopes.csv'),/"unit-door-1"[^\r\n]*"right"/);
 assert.match(files.get('README.txt'),/hardware and fitting unquoted/);
});
