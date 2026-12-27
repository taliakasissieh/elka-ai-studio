import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom,interiorPlan,shoeStoragePlan,CATALOG,duplicateComponent,worktopFor} from './model.mjs';
import {geometry} from './render.mjs';import {cabinetOperationPlan,cabinetOperationClearance} from './cabinet-operation.mjs';import {buildTechnicalPackage} from './technical-package.mjs';import {buildProjectsQuote,projectsQuoteCsv} from './projects-quote.mjs';import {buildComponentDrawing} from './component-drawing.mjs';import {reviewProject} from './review.mjs';
const add=(rotation=0,extra={})=>applyEdit(newProject('custom'),{op:'add',piece:{id:'shoe',type:'shoe-storage',x:1200,z:1000,rotation,finish:'oak',...extra}});
const edit=(p,patch)=>applyEdit(p,{op:'update',id:'shoe',patch});
test('actual 36th family all rotations × min/default/max, actual level shelves and hinge operation, no props or flap',()=>{
 assert.equal(CATALOG.length,37);for(const rotation of [0,90,180,270])for(const [w,h,d] of [[600,900,320],[900,1200,350],[1500,1800,450]]){
  const p=add(rotation,{w,h,d}),piece=p.pieces[0],ip=interiorPlan(piece),s=shoeStoragePlan(piece);
  assert.deepEqual(validate(p),[]);assert.deepEqual(ip.config,{front:'open',shelves:4,drawers:0,hanging:'none',panelMm:18});assert.equal(worktopFor(piece),null);assert.equal(s.shelfDepthMm,d-8);assert.ok(s.minClearGapMm>=150);assert.equal(s.shelfCount,4);
  const faces=geometry(p,null,.58).filter(f=>f.id==='shoe');for(const box of ip.boxes){const f=faces.filter(x=>x.part===box.part),ys=f.flatMap(x=>x.vs.map(v=>v[1]));assert.ok(f.length);assert.ok(Math.abs(Math.min(...ys)-(box.y-box.h/2))<1e-6);assert.ok(Math.abs(Math.max(...ys)-(box.y+box.h/2))<1e-6);}
  assert.equal(cabinetOperationPlan(piece).doors.length,0);assert.equal(cabinetOperationPlan(piece).drawers.length,0);assert.equal(bom(p).panels.length,9);
  const q=edit(p,{interior:{front:'hinged'},backThicknessMm:18}),qp=interiorPlan(q.pieces[0]),qs=shoeStoragePlan(q.pieces[0]);assert.equal(qs.shelfDepthMm,d-36);assert.equal(qs.minClearGapMm,s.minClearGapMm);assert.ok(cabinetOperationPlan(q.pieces[0],{door:1}).doors.length>0);assert.ok(qp.boxes.some(b=>/^door-\d+$/.test(b.part)&&b.material==='front'));assert.equal(estimate(q).total,0);
 }
});
test('strict real level shelf count and clearance, custom board thickness, no unsupported glass/drawer/flap/hanging or capacities',()=>{
 const p=add(),q=edit(p,{interior:{front:'hinged',shelves:5},shelfThicknessMm:25,backThicknessMm:18,handleSystem:'push-to-open'});assert.deepEqual(validate(q),[]);assert.equal(shoeStoragePlan(q.pieces[0]).shelfCount,5);assert.equal(shoeStoragePlan(q.pieces[0]).shelfDepthMm,314);assert.ok(shoeStoragePlan(q.pieces[0]).minClearGapMm>=150);assert.equal(estimate(q).total,0);
 const narrow=add(0,{w:600,h:900,d:320});assert.throws(()=>edit(narrow,{shelfThicknessMm:36}),/150 mm clear/);assert.throws(()=>edit(narrow,{interior:{shelves:5}}),/150 mm clear/);assert.doesNotThrow(()=>edit(narrow,{interior:{shelves:3,front:'hinged'},shelfThicknessMm:36,backThicknessMm:18,doorHinge:'right'}));
 for(const patch of [{w:599},{w:1501},{h:899},{d:319},{d:451},{y:1},{interior:{front:'glass'}},{interior:{front:'sliding'}},{interior:{drawers:1}},{interior:{hanging:'short'}},{interior:{shelves:0}},{interior:{shelves:9}},{lighting:'vertical-led'},{worktop:{material:'quartz',thicknessMm:30}},{plinthHeightMm:100},{partitionCenterMm:500}])assert.throws(()=>edit(p,patch));
 assert.deepEqual(validate(JSON.parse(JSON.stringify(q))),[]);assert.equal(duplicateComponent(q,'shoe','copy').pieces[1].type,'shoe-storage');
 const hinged=edit(p,{interior:{front:'hinged'}}),blocked=applyEdit(hinged,{op:'add',piece:{id:'other',type:'side-table',x:1400,z:1350,w:400,d:400,h:500}});assert.ok(reviewProject(blocked).checks.some(x=>x.code==='SHOE_STORAGE_FRONT_ACCESS'&&x.thresholdMm===800));assert.ok(cabinetOperationClearance(blocked,'shoe',{door:1}).warnings.some(x=>x.targetId==='other'));
});
test('unquoted not appliance or free, exact board and clear gap schedule, selected SVG and incomplete budget',()=>{
 const p=add(),q=estimate(p),print=buildProjectsQuote(p,7000),r=reviewProject(p,7000),f=new Map(buildTechnicalPackage(p,7000).files.map(x=>[x.name,x.text]));
 assert.deepEqual(q.excludedItems,[{id:'shoe',type:'shoe-storage',reason:'SHOE_STORAGE_SUPPLY_AND_INSTALLATION_UNQUOTED'}]);assert.equal(q.items[0].priceStatus,'excluded');assert.equal(print.scopeIncomplete,true);assert.equal(print.budget.fullStatus,'unknown');assert.equal(print.lines[0].shoeStorage.shelfCount,4);
 assert.ok(r.checks.some(x=>x.code==='UNQUOTED_SHOE_STORAGE'));assert.ok(r.checks.some(x=>x.code==='BUDGET_INCOMPLETE'));assert.ok(!r.checks.some(x=>x.code==='EXCLUDED_APPLIANCES'));
 assert.match(f.get('components.csv'),/"oak","1","","excluded"/);assert.match(f.get('shoe-storage-envelopes.csv'),/"open","4","18","342","218"/);assert.match(f.get('panel-envelopes.csv'),/"shelf-1","864","342","18"/);assert.match(projectsQuoteCsv(print),/"excluded","","SHOE_STORAGE_SUPPLY_AND_INSTALLATION_UNQUOTED"/);assert.match(buildComponentDrawing(p,'shoe',{view:'inside'}).svg,/Level shelves \/ usable depth \/ minimum clear gap \(mm\): 4 \/ 342 \/ 218/);assert.equal(bom(p).nativeImportVerified,false);
});
