import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG,newProject,applyEdit,validate,estimate,bom,interiorFor,interiorPlan,INTERIOR_TYPES} from './model.mjs';
test('legacy starter quote totals preserved; real interior edits update model price and preliminary panel envelopes',()=>{
 const totals={kitchen:3252.4,wardrobe:2517,dressing:3430.2,bedroom:1870,living:3941.6,office:1260,dining:2753.2,custom:0,full:3252.4};
 for(const [kind,total]of Object.entries(totals))assert.equal(estimate(newProject(kind)).total,total,kind);
 const p=newProject('wardrobe'),id=p.pieces[0].id,before=JSON.stringify(p);
 const next=applyEdit(p,{op:'update',id,patch:{interior:{front:'open',shelves:2,drawers:0,hanging:'long',panelMm:18}}});assert.equal(estimate(next).total,2445);
 const glass=applyEdit(next,{op:'update',id,patch:{interior:{front:'glass'}}});assert.equal(estimate(glass).total,2646.6);
 const g=glass.pieces[0],plan=interiorPlan(g),B=bom(glass);assert.deepEqual(interiorFor(g),{front:'glass',shelves:2,drawers:0,hanging:'long',panelMm:18});
 assert.equal(plan.boxes.filter(b=>b.part.startsWith('shelf-')).length,2);assert.equal(plan.boxes.filter(b=>b.material==='glass').length,2);assert.equal(plan.rails.length,1);
 assert.ok(plan.rails[0].y-plan.rails[0].diameter/2-18>=1500);
 assert.equal(B.panels.filter(b=>b.pieceId===id&&b.part.startsWith('shelf-')).length,2);assert.ok(B.issues.some(b=>b.id===id&&b.code==='GLASS_TEMPLATE_REQUIRED'));
 assert.ok(B.issues.some(b=>b.id===id&&b.code==='HANGING_HARDWARE_TEMPLATE_REQUIRED'));assert.equal(B.nativeImportVerified,false);assert.equal(JSON.stringify(p),before);
});
test('invalid/malformed interior edits roll back; unrelated furniture cannot gain cabinet config',()=>{
 const p=newProject('wardrobe'),id=p.pieces[0].id,snap=JSON.stringify(p);
 for(const interior of [null,{front:'mirror'},{panelMm:19},{shelves:13},{shelves:1.1},{drawers:7},{hanging:'extra'},{price:1},{shelves:12,drawers:6,hanging:'long'}])assert.throws(()=>applyEdit(p,{op:'update',id,patch:{interior}}));
 assert.throws(()=>applyEdit(p,{op:'update',id,patch:{d:280,interior:{hanging:'long'}}}));assert.equal(JSON.stringify(p),snap);
 const living=newProject('living'),sofa=living.pieces.find(p=>p.type==='sofa');assert.throws(()=>applyEdit(living,{op:'update',id:sofa.id,patch:{interior:{shelves:2}}}));
});
test('1800 default cabinet interiors fit canonical cabinet dimensions',()=>{
 let count=0;for(const type of INTERIOR_TYPES.filter(t=>!['floating-media','dressing-island','shoe-storage','blind-corner-base','room-divider'].includes(t)))for(const w of [200,600,1200,2400])for(const h of [150,300,500,720,820,1200,1800,2400,3000])for(const d of [180,350,500,600,900]){
   const p={id:'test',type,w,h,d,x:0,z:0,rotation:0,finish:'oak'},v=interiorPlan(p);assert.equal(v.issues.length,0,type+' '+[w,h,d]);count++;
   for(const b of v.boxes){assert.ok(b.w>0&&b.h>0&&b.d>0);assert.ok(b.x-b.w/2>=-w/2-.001&&b.x+b.w/2<=w/2+.001);assert.ok(b.y-b.h/2>=-.001&&b.y+b.h/2<=h+.001);assert.ok(b.z-b.d/2>=-d/2-.001&&b.z+b.d/2<=d/2+.001);}
 }
 assert.equal(count,1800);
});

test('64 actual valid mounted floating cabinet defaults fit their canonical outer envelope',()=>{
 let count=0;for(const w of [600,1200,1800,3000])for(const h of [300,500,720,900])for(const d of [250,350,500,550]){
  const p=applyEdit(newProject('custom'),{op:'add',piece:{type:'floating-media',x:1000,z:0,w,h,d}}),v=interiorPlan(p.pieces[0]);assert.deepEqual(validate(p),[]);assert.deepEqual(v.issues,[]);
  assert.equal(p.pieces[0].y,250);for(const b of v.boxes){assert.ok(b.w>0&&b.h>0&&b.d>0);assert.ok(b.x-b.w/2>=-w/2-.001&&b.x+b.w/2<=w/2+.001);assert.ok(b.y-b.h/2>=-.001&&b.y+b.h/2<=h+.001);assert.ok(b.z-b.d/2>=-d/2-.001&&b.z+b.d/2<=d/2+.001);}count++;
 }assert.equal(count,64);
});


test('27 canonical valid dressing island defaults fit actual floor-standing envelope',()=>{
 let count=0;for(const w of [800,1200,1800])for(const h of [700,850,1100])for(const d of [450,700,900]){
  const p=applyEdit(newProject('custom'),{op:'add',piece:{type:'dressing-island',x:1000,z:1000,w,h,d}}),v=interiorPlan(p.pieces[0]);assert.deepEqual(validate(p),[]);assert.deepEqual(v.issues,[]);assert.equal(p.pieces[0].y??0,0);assert.equal(v.config.drawers,3);
  for(const b of v.boxes){assert.ok(b.w>0&&b.h>0&&b.d>0);assert.ok(b.x-b.w/2>=-w/2-.001&&b.x+b.w/2<=w/2+.001);assert.ok(b.y-b.h/2>=-.001&&b.y+b.h/2<=h+.001);assert.ok(b.z-b.d/2>=-d/2-.001&&b.z+b.d/2<=d/2+.001);}count++;
 }assert.equal(count,27);
});

test('27 canonical valid shoe storage defaults retain at least 150mm clear gaps and 280mm usable shelf depth',()=>{
 let count=0;for(const w of [600,900,1500])for(const h of [900,1200,1800])for(const d of [320,350,450]){
  const p=applyEdit(newProject('custom'),{op:'add',piece:{type:'shoe-storage',x:1000,z:1000,w,h,d}}),v=interiorPlan(p.pieces[0]);assert.deepEqual(validate(p),[]);assert.deepEqual(v.issues,[]);assert.equal(p.pieces[0].y??0,0);assert.equal(v.config.drawers,0);assert.equal(v.config.shelves,4);
  const shelves=v.boxes.filter(b=>/^shelf-\d+$/.test(b.part));assert.equal(shelves.length,4);
  let start=18;for(const b of shelves){assert.ok(b.y-b.h/2-start>=150&&b.d>=280);start=b.y+b.h/2;}assert.ok(h-18-start>=150);
  for(const b of v.boxes){assert.ok(b.w>0&&b.h>0&&b.d>0);assert.ok(b.x-b.w/2>=-w/2-.001&&b.x+b.w/2<=w/2+.001);assert.ok(b.y-b.h/2>=-.001&&b.y+b.h/2<=h+.001);assert.ok(b.z-b.d/2>=-d/2-.001&&b.z+b.d/2<=d/2+.001);}count++;
 }assert.equal(count,27);
});
