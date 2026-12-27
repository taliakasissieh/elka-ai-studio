import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,bom,interiorPlan,validate} from './model.mjs';
import {cabinetOperationClearance} from './cabinet-operation.mjs';
import {reviewProject} from './review.mjs';
import {planOptions} from './planner.mjs';
const put=(p,id,type,x,z,rotation=0,extra={})=>applyEdit(p,{op:'add',piece:{id,type,x,z,rotation,...extra}});
test('exact rotated seam and narrow nominal door sweep avoids padded false warnings but detects overlap',()=>{
 for(const rotation of [0,90,180,270]){
  let p=put(newProject('custom'),'selected','base',1800,1800,rotation);
  const adjacent=rotation%180===0?[[1200,1800],[2400,1800]]:[[1800,1200],[1800,2400]];
  p=put(p,'seam-a','base',...adjacent[0],rotation);p=put(p,'seam-b','base',...adjacent[1],rotation);
  assert.deepEqual(cabinetOperationClearance(p,'selected',{door:1}).warnings,[]);
  const front=(gap)=>({0:[1800,2400+gap],90:[2400+gap,1800],180:[1800,1200-gap],270:[1200-gap,1800]})[rotation];
  const exact=put(p,'opposing','base',...front(560),rotation);
  assert.deepEqual(cabinetOperationClearance(exact,'selected',{door:1}).warnings,[]);
  const blocked=put(p,'opposing','base',...front(550),rotation);
  assert.ok(cabinetOperationClearance(blocked,'selected',{door:1}).warnings.some(w=>w.targetId==='opposing'&&w.code==='POSSIBLE_NEIGHBOR_SWEEP'));
 }
});
test('measured opening zones use actual sweep and vertical range; review uses same operation warning',()=>{
 const how=(type,sillMm,heightMm,z)=>{
  let p=applyEdit(newProject('custom'),{op:'room',patch:{features:[{id:'opening',type,wall:'south',offsetMm:1000,widthMm:900,sillMm,heightMm}]}});
  p=put(p,'cab','base',1000,z);assert.deepEqual(validate(p),[]);return p;
 };
 const door=how('door',0,2100,2500),window=how('window',200,600,3300),high=how('window',1450,900,3300);
 for(const [p,type] of [[door,'door'],[window,'window']]){
  const snap=JSON.stringify(p),price=estimate(p),b=bom(p);
  assert.equal(cabinetOperationClearance(p,'cab',{}).warnings.length,0);
  const op=cabinetOperationClearance(p,'cab',{door:1});assert.ok(op.warnings.some(w=>w.code==='POSSIBLE_OPENING_SWEEP'&&w.targetId==='opening'&&w.targetType===type));
  assert.ok(reviewProject(p).checks.some(w=>w.code==='POSSIBLE_OPENING_SWEEP'&&w.pieceId==='cab'&&w.nearestId==='opening'));
  assert.equal(JSON.stringify(p),snap);assert.deepEqual(estimate(p),price);assert.deepEqual(bom(p),b);
 }
 assert.ok(!cabinetOperationClearance(high,'cab',{door:1}).warnings.some(w=>w.code==='POSSIBLE_OPENING_SWEEP'));
});
test('measured galley island physical aisle is not reduced twice by an already clear doorway reserve',()=>{
 const features=[{id:'window',type:'window',wall:'north',offsetMm:1500,widthMm:1600,sillMm:950,heightMm:1200},{id:'door',type:'door',wall:'south',offsetMm:2000,widthMm:900,sillMm:0,heightMm:2100}];
 const o=planOptions({kind:'kitchen',w:5000,d:4000,h:2700,style:'warm',features})[0];assert.equal(o.id,'galley-island-r90');
 const r=reviewProject(o.project),island=o.project.pieces.find(p=>p.type==='island');
 assert.deepEqual(r.clearances.filter(c=>c.pieceId===island.id).map(c=>c.mm),[1100,1100,1450,1450]);
 assert.ok(r.checks.some(c=>c.code==='DOOR_RESERVE_BUFFER'&&c.direction==='south'&&c.valueMm===200&&c.severity==='info'));
 assert.ok(!r.checks.some(c=>c.code==='ISLAND_CLEARANCE'&&c.severity==='warning'));
});
test('long dress no-drawer wardrobe retains 18mm panels and exact lower rail clearance during inspection',()=>{
 let p=put(newProject('custom'),'robe','wardrobe',0,0,0,{interior:{front:'hinged',shelves:2,drawers:0,hanging:'long',panelMm:18}});
 const c=p.pieces[0],ip=interiorPlan(c),bottom=ip.boxes.find(b=>b.part==='bottom'),rail=ip.rails[0];
 assert.ok(rail.y-rail.diameter/2-(bottom.y+bottom.h/2)>=1500);
 assert.ok(ip.boxes.filter(x=>x.part.startsWith('shelf-')).every(x=>x.h===18));assert.equal(cabinetOperationClearance(p,'robe',{door:1,drawer:1}).drawers.length,0);
 const snap=JSON.stringify(p),e=estimate(p),b=bom(p);reviewProject(p);
 assert.equal(JSON.stringify(p),snap);assert.deepEqual(estimate(p),e);assert.deepEqual(bom(p),b);
});
