import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom,worktopPlan,interiorPlan} from './model.mjs';
test('cooktop and dishwasher allowances have meaningful model dimensions, exact slab geometry and explicit supply exclusions',()=>{
 let p=applyEdit(newProject('custom'),{op:'add',piece:{type:'hob-base',x:100,z:0}});
 p=applyEdit(p,{op:'add',piece:{type:'dishwasher',x:900,z:0}});
 const [hob,dw]=p.pieces;assert.deepEqual(validate(p),[]);assert.equal(interiorPlan(hob),null);assert.equal(interiorPlan(dw),null);
 const top=worktopPlan(hob);assert.deepEqual(top.cutout,{w:560,d:490,x:0,z:0});assert.equal(top.boxes.reduce((a,b)=>a+b.w*b.d,0),hob.w*hob.d-560*490);
 assert.equal(worktopPlan(dw).cutout,null);assert.equal(worktopPlan(dw).boxes[0].w,600);
 const e=estimate(p);assert.equal(e.total,415);assert.deepEqual(e.items.map(i=>i.priceStatus),['cabinet-only','worktop-only']);assert.deepEqual(e.excludedItems.map(i=>i.reason),['COOKTOP_SUPPLY_EXCLUDED','DISHWASHER_SUPPLY_EXCLUDED']);
 const b=bom(p);assert.equal(b.nativeImportVerified,false);assert.equal(b.status,'PRELIMINARY_NOT_FOR_PRODUCTION');assert.equal(b.panels.length,2);assert.ok(b.panels.every(x=>x.part==='worktop'));assert.deepEqual(b.panels[0].cutout,top.cutout);assert.ok(b.issues.some(i=>i.code==='HOB_CABINET_APPLIANCE_AND_VENTILATION_TEMPLATE_REQUIRED'));assert.ok(b.issues.some(i=>i.code==='DISHWASHER_APPLIANCE_AND_SERVICES_TEMPLATE_REQUIRED'));
 const q=applyEdit(p,{op:'update',id:dw.id,patch:{h:900,finish:'oak'}});assert.equal(estimate(q).total,e.total); // only slab price, not appliance height or cabinet finish.
 const r=applyEdit(p,{op:'update',id:dw.id,patch:{worktop:{material:'granite',thicknessMm:40}}});assert.equal(estimate(r).total,426.88);
 const snap=JSON.stringify(p);assert.throws(()=>applyEdit(p,{op:'update',id:hob.id,patch:{w:599}}),/cooking cabinet/);assert.throws(()=>applyEdit(p,{op:'update',id:hob.id,patch:{d:549}}),/cooking cabinet/);assert.throws(()=>applyEdit(p,{op:'update',id:dw.id,patch:{w:449}}),/dishwasher space/);assert.equal(JSON.stringify(p),snap);
});
