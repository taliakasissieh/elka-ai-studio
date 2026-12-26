import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG,newProject,applyEdit,validate,estimate,bom,bounds} from './model.mjs';
import {geometry} from './render.mjs';
import {planOptions} from './planner.mjs';
import {reviewProject} from './review.mjs';
import {collectionConcept,filterCollectionCatalogue} from './collection-catalogue.mjs';
const roles=['washer-space','dryer-space'];
test('two distinct actual editable supplier-excluded envelopes, exact mesh bounds in cardinal rotation, no production panels',()=>{
 assert.equal(CATALOG.length,32);
 for(const type of roles){
  const {entry,project,piece}=collectionConcept(type);assert.equal(entry.amount,0);assert.equal(entry.priceStatus,'excluded');assert.equal(entry.category,'laundry');
  assert.deepEqual([piece.w,piece.d,piece.h],[600,650,850]);
  for(const rotation of [0,90,180,270])for(const [w,d,h] of [[450,500,700],[600,650,850],[900,900,1100]]){
   const p=applyEdit(newProject('custom'),{op:'add',piece:{id:'appliance',type,x:1000,z:1000,rotation,w,d,h,finish:'oak'}});
   assert.deepEqual(validate(p),[]);const b=bounds(p.pieces[0]),vs=geometry(p,null,.58).filter(f=>f.id==='appliance').flatMap(f=>f.vs);
   assert.ok(vs.length>200);
   for(const [x,y,z] of vs)assert.ok(x>=b.x-1e-6&&x<=b.x+b.w+1e-6&&y>=-1e-6&&y<=h+1e-6&&z>=b.z-1e-6&&z<=b.z+b.d+1e-6);
   const q=estimate(p),m=bom(p);assert.equal(q.total,0);assert.equal(q.items[0].priceStatus,'excluded');assert.equal(q.excludedItems[0].reason,type==='washer-space'?'WASHER_SUPPLY_EXCLUDED':'DRYER_SUPPLY_EXCLUDED');
   assert.equal(m.panels.length,0);assert.equal(m.nativeImportVerified,false);assert.ok(m.pieces[0].applianceSupplyExcluded);assert.ok(m.issues.some(i=>i.code==='LAUNDRY_APPLIANCE_SERVICES_TEMPLATE_REQUIRED'));
  }
  assert.throws(()=>applyEdit(project,{op:'update',id:piece.id,patch:{w:400}}));
 }
 assert.deepEqual(filterCollectionCatalogue({category:'laundry'}).map(c=>c.type),['base','drawer','sink','wall','tall','shelving',...roles]); // Utility category includes the six actual compatible cabinetry families, not just appliance envelopes.
});
test('complete two laundry topologies and compact room; budget incomplete, actual measured access',()=>{
 const p=newProject('laundry');assert.deepEqual(validate(p),[]);assert.equal(p.pieces.length,7);
 const base={kind:'laundry',w:3500,d:2700,h:2700,style:'warm',budget:7000};
 const options=planOptions(base);assert.equal(options.length,3);assert.equal(options[0].id,'laundry-linear');assert.ok(options.some(o=>o.id==='laundry-parallel'));
 for(const o of options){
  assert.deepEqual(validate(o.project),[]);for(const t of [...roles,'sink','tall','wall','base'])assert.ok(o.project.pieces.some(p=>p.type===t));
  assert.ok(o.review.clearances.every(c=>c.gapMm>=900));assert.equal(o.review.withinBudget,null);
  const q=reviewProject(o.project,7000);assert.ok(q.checks.some(c=>c.code==='BUDGET_INCOMPLETE'));assert.ok(q.checks.some(c=>c.code==='LAUNDRY_APPLIANCE_SERVICES_UNVERIFIED'));assert.ok(!q.checks.some(c=>c.code==='BUDGET_WITHIN'));
 }
 assert.equal(planOptions({...base,w:2100}).length,2);assert.equal(planOptions({...base,w:1000,d:1200}).length,0);
 assert.equal(planOptions({...base,budget:100})[0].review.withinBudget,false);
});
test('measured window/door/columns remain exact, collision and working-front minimum rechecked',()=>{
 const base={kind:'laundry',w:3500,d:2700,h:2700,style:'warm',budget:7000,features:[{id:'win',type:'window',wall:'north',offsetMm:0,widthMm:1200,sillMm:1000,heightMm:1000},{id:'door',type:'door',wall:'south',offsetMm:2600,widthMm:900,sillMm:0,heightMm:2100}],columns:[{id:'post',x:3200,z:1400,w:200,d:200}]};
 const options=planOptions(base);assert.equal(options.length,1);assert.equal(options[0].id,'laundry-parallel');
 for(const o of options){assert.deepEqual(o.project.room.features,base.features);assert.deepEqual(o.project.room.columns,base.columns);assert.deepEqual(validate(o.project),[]);assert.ok(o.review.clearances.every(x=>x.gapMm>=900));}
 const blocked={...base,columns:[{id:'middle',x:0,z:1000,w:2100,d:350}]};
 assert.equal(planOptions(blocked).length,0);
});
test('washer/dryer front slab, ring and opaque cover have distinct visible depth planes at every size and rotation',()=>{
 for(const type of roles)for(const rotation of [0,90,180,270])for(const [w,d,h] of [[450,500,700],[600,650,850],[900,900,1100]]){
  const p=applyEdit(newProject('custom'),{op:'add',piece:{id:'appliance',type,x:1000,z:1000,rotation,w,d,h,finish:'oak'}});
  const b=bounds(p.pieces[0]),cx=b.x+b.w/2,cz=b.z+b.d/2,a=rotation*Math.PI/180;
  const localZ=v=>(v[0]-cx)*Math.sin(a)+(v[2]-cz)*Math.cos(a);
  const faces=geometry(p,null,.58).filter(f=>f.id==='appliance');
  const max=part=>Math.max(...faces.filter(f=>f.part===part).flatMap(f=>f.vs.map(localZ)));
  const slab=max('laundry-face'),ring=max('laundry-door-illustration'),cover=max('laundry-drum-illustration');
  assert.ok(slab+2<ring && ring+2<cover,[type,rotation,slab,ring,cover]);assert.ok(Math.abs(cover-d/2)<1e-6);
  assert.ok(faces.filter(f=>f.part==='laundry-drum-illustration').every(f=>f.material===0),'opaque illustration, not a misleading transparent appliance drum');
 }
});
