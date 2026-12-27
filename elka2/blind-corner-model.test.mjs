import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom,interiorPlan,blindCornerPlan,CATALOG,duplicateComponent,worktopPlan} from './model.mjs';
import {cabinetOperationPlan,cabinetOperationClearance} from './cabinet-operation.mjs';
import {buildTechnicalPackage} from './technical-package.mjs';
import {buildProjectsQuote,projectsQuoteCsv} from './projects-quote.mjs';
import {geometry} from './render.mjs';import {buildComponentDrawing} from './component-drawing.mjs';
import {reviewProject} from './review.mjs';
const add=(rotation=0,extra={})=>applyEdit(newProject('custom'),{op:'add',piece:{id:'corner',type:'blind-corner-base',x:1200,z:1000,rotation,finish:'oak',...extra}});
const edit=(p,patch)=>applyEdit(p,{op:'update',id:'corner',patch});
test('actual blind panel and one real operable leaf, 12 min/default/max cardinal configurations, worktop and cabinet dimensions',()=>{
 assert.equal(CATALOG.length,37);
 for(const rotation of [0,90,180,270])for(const [w,h,d] of [[900,750,550],[1100,820,600],[1500,950,700]]){
  const p=add(rotation,{w,h,d}),piece=p.pieces[0],ip=interiorPlan(piece),s=blindCornerPlan(piece),wp=worktopPlan(piece);
  assert.deepEqual(validate(p),[]);assert.deepEqual(ip.config,{front:'hinged',shelves:1,drawers:0,hanging:'none',panelMm:18});
  assert.equal(s.blindFrontWidthMm,w-36-500-4);assert.equal(s.accessDoorWidthMm,496);assert.equal(s.accessBayStartFromLeftMm,w-18-500);assert.equal(s.bodyHeightMm,h-30);assert.equal(wp.boxes[0].y+wp.boxes[0].h/2,h);
  const fixed=ip.boxes.find(b=>b.part==='blind-front'),leaf=ip.boxes.find(b=>b.part==='door-1');assert.equal(leaf.x-leaf.w/2-(fixed.x+fixed.w/2),4);
  assert.equal(fixed.material,'panel');assert.equal(leaf.material,'front');
  for(const side of ['left','right']){const q=edit(p,{doorHinge:side}),op=cabinetOperationPlan(q.pieces[0],{door:1});assert.deepEqual(op.doors.map(d=>d.part),['door-1']);assert.equal(op.doors[0].hinge,side);assert.deepEqual(Object.keys(op.transforms),['door-1']);assert.equal(op.drawers.length,0);}
  const faces=geometry(p,null,.58).filter(f=>f.id==='corner');for(const box of [...ip.boxes,...wp.boxes]){const f=faces.filter(x=>x.part===box.part),ys=f.flatMap(x=>x.vs.map(v=>v[1]));assert.ok(f.length);assert.ok(Math.abs(Math.min(...ys)-(box.y-box.h/2))<1e-6);assert.ok(Math.abs(Math.max(...ys)-(box.y+box.h/2))<1e-6);}
  assert.equal(bom(p).panels.length,9);assert.equal(estimate(p).total,0);
 }
});
test('strict compatibility, actual bay-only access, checked operation and immutable persistence',()=>{
 const p=add(),q=edit(p,{interior:{shelves:2},shelfThicknessMm:25,backThicknessMm:18,worktop:{material:'granite',thicknessMm:40},handleSystem:'push-to-open',doorHinge:'right'});
 assert.equal(blindCornerPlan(q.pieces[0]).shelfCount,2);assert.equal(blindCornerPlan(q.pieces[0]).bodyHeightMm,780);assert.equal(estimate(q).total,0);assert.deepEqual(validate(JSON.parse(JSON.stringify(q))),[]);
 assert.equal(duplicateComponent(q,'corner','copy').pieces[1].type,'blind-corner-base');
 for(const patch of [{w:899},{w:1501},{h:749},{d:549},{d:701},{y:1},{interior:{front:'open'}},{interior:{front:'glass'}},{interior:{front:'sliding'}},{interior:{drawers:1}},{interior:{hanging:'short'}},{interior:{shelves:3}},{lighting:'vertical-led'},{plinthHeightMm:100},{partitionCenterMm:500}])assert.throws(()=>edit(p,patch));
 assert.doesNotThrow(()=>edit(p,{interior:{shelves:0}}));
 const blocked=applyEdit(p,{op:'add',piece:{id:'other',type:'side-table',x:1900,z:1600,w:350,d:350,h:750}}),blindOnly=applyEdit(p,{op:'add',piece:{id:'other',type:'side-table',x:1200,z:1600,w:350,d:350,h:750}});
 assert.ok(reviewProject(blocked).checks.some(x=>x.code==='BLIND_CORNER_FRONT_ACCESS'&&x.thresholdMm===900));assert.ok(cabinetOperationClearance(blocked,'corner',{door:1}).warnings.some(x=>x.targetId==='other'));assert.ok(!reviewProject(blindOnly).checks.some(x=>x.code==='BLIND_CORNER_FRONT_ACCESS'));assert.ok(!cabinetOperationClearance(blindOnly,'corner',{door:1}).warnings.some(x=>x.targetId==='other'));
});
test('unquoted cabinet not appliance or free; exact preliminary technical panel and quote scope',()=>{
 const p=add(),q=estimate(p),print=buildProjectsQuote(p,7000),r=reviewProject(p,7000),f=new Map(buildTechnicalPackage(p,7000).files.map(x=>[x.name,x.text]));
 assert.deepEqual(q.excludedItems,[{id:'corner',type:'blind-corner-base',reason:'BLIND_CORNER_BASE_SUPPLY_AND_INSTALLATION_UNQUOTED'}]);assert.equal(q.items[0].priceStatus,'excluded');assert.equal(print.scopeIncomplete,true);assert.equal(print.budget.fullStatus,'unknown');
 assert.equal(print.lines[0].blindCorner.accessDoorWidthMm,496);
 assert.ok(r.checks.some(x=>x.code==='UNQUOTED_BLIND_CORNER_BASE'));assert.ok(r.checks.some(x=>x.code==='BUDGET_INCOMPLETE'&&/blind-corner cabinet supply/.test(x.detail)&&/خزانة الزاوية/.test(x.detailAr)));assert.ok(!r.checks.some(x=>x.code==='EXCLUDED_APPLIANCES'));
 assert.match(f.get('components.csv'),/"oak","1","","excluded"/);assert.match(f.get('blind-corner-envelopes.csv'),/"560","500","582","496","750","1","790"/);assert.match(f.get('panel-envelopes.csv'),/"blind-front","560","750","18"/);assert.match(projectsQuoteCsv(print),/"excluded","","BLIND_CORNER_BASE_SUPPLY_AND_INSTALLATION_UNQUOTED"/);assert.equal(bom(p).nativeImportVerified,false);assert.match(buildComponentDrawing(p,'corner',{view:'inside'}).svg,/Fixed blind front \/ nominal access bay \/ actual leaf width \(mm\): 560 \/ 500 \/ 496/);
});
test('door-side front access and fixed-side clearance are exact in all four rotations',()=>{
 for(const rotation of [0,90,180,270]){
  const p=add(rotation),piece=p.pieces[0],ip=interiorPlan(piece),door=ip.boxes.find(b=>b.part==='door-1'),blind=ip.boxes.find(b=>b.part==='blind-front');
  const rotated=rotation%180!==0,cx=piece.x+(rotated?piece.d:piece.w)/2,cz=piece.z+(rotated?piece.w:piece.d)/2,i=rotation/90,ca=[1,0,-1,0][i],sa=[0,1,0,-1][i];
  function fixture(part){const x=part.x,z=piece.d/2+200;return applyEdit(p,{op:'add',piece:{id:'obstacle',type:'side-table',x:Math.round(cx+x*ca+z*sa-150),z:Math.round(cz-x*sa+z*ca-150),w:300,d:300,h:750}});}
  const blocked=fixture(door),clear=fixture(blind),w=reviewProject(blocked).checks.find(x=>x.code==='BLIND_CORNER_FRONT_ACCESS');
  assert.equal(w.valueMm,50);assert.equal(w.direction,['south','east','north','west'][i]);assert.ok(!reviewProject(clear).checks.some(x=>x.code==='BLIND_CORNER_FRONT_ACCESS'));
  assert.ok(cabinetOperationClearance(blocked,'corner',{door:1}).warnings.some(x=>x.targetId==='obstacle'));
  assert.ok(!cabinetOperationClearance(clear,'corner',{door:1}).warnings.some(x=>x.targetId==='obstacle'));
 }
});
