import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,bom,interiorPlan,worktopFor,worktopPlan,validate,WORKTOP_TYPES} from './model.mjs';
test('worktop slabs use exact inclusive height, full width/depth and single BOM envelope',()=>{
 for(const type of WORKTOP_TYPES){
 const p=applyEdit(newProject('custom'),{op:'add',piece:{type,x:0,z:0}}),piece=p.pieces[0];
 assert.deepEqual(worktopFor(piece),{material:'quartz',thicknessMm:30});
 const q=applyEdit(p,{op:'update',id:piece.id,patch:{worktop:{material:'granite',thicknessMm:40}}}),c=q.pieces[0],plan=worktopPlan(c);
 assert.equal(c.h,piece.h);if(type==='blind-corner-base'){assert.equal(estimate(q).total,estimate(p).total);assert.equal(estimate(q).items[0].priceStatus,'excluded');assert.equal(estimate(q).excludedItems[0].reason,'BLIND_CORNER_BASE_SUPPLY_AND_INSTALLATION_UNQUOTED');}else assert.equal(estimate(q).total,Math.round((estimate(p).total+33*c.w*c.d/1e6)*100)/100);
 const b=bom(q),row=b.panels.find(z=>z.part==='worktop');assert.equal(b.panels.filter(z=>z.part==='worktop').length,1);assert.deepEqual([row.w,row.h,row.thickness,row.material],[c.w,c.d,40,'granite']);
 assert.equal(b.nativeImportVerified,false);assert.equal(b.status,'PRELIMINARY_NOT_FOR_PRODUCTION');
 if(['hob-base','dishwasher'].includes(type)){assert.equal(b.panels.length,1);assert.ok(b.pieces[0].applianceSupplyExcluded);}else assert.equal(b.panels.find(z=>z.part==='side-left').h,c.h-40);
 for(const box of plan.boxes){assert.equal(box.y+box.h/2,c.h);assert.equal(box.y-box.h/2,c.h-40);}
 if(interiorPlan(c))assert.ok(interiorPlan(c).boxes.every(x=>x.y+x.h/2<=c.h-40));
 const area=plan.boxes.reduce((a,z)=>a+z.w*z.d,0),cut=plan.cutout;assert.equal(area,c.w*c.d-(cut?cut.w*cut.d:0));
 assert.deepEqual(row.cutout,cut);if(type==='sink')assert.ok(b.issues.some(i=>i.code==='SINK_WORKTOP_TEMPLATE_REQUIRED'));
 }
});
test('unsupported worktop edits and infeasible explicit drawer heights roll back',()=>{
 const p=newProject('kitchen'),snap=JSON.stringify(p),base=p.pieces.find(x=>x.type==='base'),wall=p.pieces.find(x=>x.type==='wall');
 for(const worktop of [{material:'bogus'},{thicknessMm:45},{untrusted:2},null])assert.throws(()=>applyEdit(p,{op:'update',id:base.id,patch:{worktop}}));
 assert.throws(()=>applyEdit(p,{op:'update',id:wall.id,patch:{worktop:{material:'quartz'}}}));
 assert.throws(()=>applyEdit(p,{op:'update',id:base.id,patch:{h:180,interior:{shelves:0,drawers:1}}}),/140 mm/);
 assert.equal(JSON.stringify(p),snap);
});
test('old tight explicit interior reopens without changing dimensions or price; opt-in validates',()=>{
 const p=newProject('custom');p.pieces.push({id:'old',type:'base',w:600,d:600,h:180,x:0,z:0,rotation:0,finish:'walnut',interior:{front:'hinged',shelves:0,drawers:1,hanging:'none',panelMm:18}});
 assert.deepEqual(validate(p),[]);assert.equal(worktopFor(p.pieces[0]),null);assert.equal(interiorPlan(p.pieces[0]).boxes.filter(x=>x.material==='drawer').length,1);
 assert.throws(()=>applyEdit(p,{op:'update',id:'old',patch:{worktop:{thicknessMm:20}}}));
 const q=applyEdit(p,{op:'update',id:'old',patch:{h:220,worktop:{thicknessMm:20}}});assert.ok(worktopFor(q.pieces[0]));
});
