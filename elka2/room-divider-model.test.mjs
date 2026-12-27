import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom,interiorPlan,roomDividerPlan,CATALOG,duplicateComponent,backThicknessFor,worktopFor} from './model.mjs';
import {cabinetOperationPlan} from './cabinet-operation.mjs';
import {buildTechnicalPackage} from './technical-package.mjs';
import {buildProjectsQuote,projectsQuoteCsv} from './projects-quote.mjs';
import {buildComponentDrawing} from './component-drawing.mjs';
import {geometry} from './render.mjs';
const add=(rotation=0,extra={})=>applyEdit(newProject('custom'),{op:'add',piece:{id:'divider',type:'room-divider',x:1200,z:1000,rotation,finish:'oak',...extra}});
const edit=(p,patch)=>applyEdit(p,{op:'update',id:'divider',patch});
test('actual open front/rear 38th family, 16 min/odd/default/max cardinal configurations, integer split bays and exact mesh/panel envelopes',()=>{
 assert.equal(CATALOG.length,38);
 for(const rotation of [0,90,180,270])for(const [w,h,d] of [[900,1200,300],[1601,1801,401],[1600,1800,400],[2200,2400,500]]){
  const p=add(rotation,{w,h,d}),piece=p.pieces[0],ip=interiorPlan(piece),s=roomDividerPlan(piece);
  assert.deepEqual(validate(p),[]);assert.deepEqual(ip.config,{front:'open',shelves:3,drawers:0,hanging:'none',panelMm:18});
  assert.equal(s.dividerCenterMm,Math.floor(w/2));assert.equal(s.leftClearMm+s.rightClearMm,w-54);assert.equal(s.leftClearMm,Math.floor(w/2)-27);assert.equal(s.shelfDepthMm,d);assert.ok(s.minClearGapMm>=150);
  assert.equal(backThicknessFor(piece),null);assert.equal(worktopFor(piece),null);assert.deepEqual(ip.boxes.map(b=>b.part),['side-left','side-right','top','bottom','partition-vertical','shelf-1-left','shelf-1-right','shelf-2-left','shelf-2-right','shelf-3-left','shelf-3-right']);
  assert.ok(ip.boxes.every(b=>b.z===0&&b.d===d));assert.equal(ip.boxes.length,11);
  assert.equal(cabinetOperationPlan(piece,{door:1,drawer:1}).supported,false);assert.equal(bom(p).panels.length,11);assert.equal(estimate(p).total,0);
  const faces=geometry(p,null,.58).filter(f=>f.id==='divider');
  for(const box of ip.boxes){const f=faces.filter(x=>x.part===box.part);assert.equal(f.length,6);const ys=f.flatMap(x=>x.vs.map(v=>v[1]));assert.ok(Math.abs(Math.min(...ys)-(box.y-box.h/2))<1e-6);assert.ok(Math.abs(Math.max(...ys)-(box.y+box.h/2))<1e-6);}
  assert.equal(faces.length,66);
 }
});
test('strict supported fields and actual clearance, exact shelf thickness/level changes, immutable duplication and persistence',()=>{
 const p=add(),q=edit(p,{interior:{shelves:5},shelfThicknessMm:36});
 assert.equal(roomDividerPlan(q.pieces[0]).shelfLevels,5);assert.equal(roomDividerPlan(q.pieces[0]).shelfBoardThicknessMm,36);assert.equal(bom(q).panels.length,15);assert.equal(estimate(q).total,0);assert.deepEqual(validate(JSON.parse(JSON.stringify(q))),[]);
 assert.equal(duplicateComponent(q,'divider','copy').pieces[1].type,'room-divider');
 const small=add(0,{w:900,h:1200,d:300});assert.throws(()=>edit(small,{interior:{shelves:6},shelfThicknessMm:36}),/150 mm clear/);
 for(const patch of [{w:899},{w:2201},{h:1199},{d:299},{d:501},{y:1},{interior:{front:'hinged'}},{interior:{front:'glass'}},{interior:{front:'sliding'}},{interior:{drawers:1}},{interior:{hanging:'short'}},{interior:{shelves:0}},{interior:{shelves:7}},{lighting:'vertical-led'},{lighting:'none'},{backThicknessMm:18},{backThicknessMm:8},{drawerOpeningHeightsMm:[]},{doorHinge:'left'},{handleSystem:'standard'},{worktop:{material:'quartz',thicknessMm:30}},{plinthHeightMm:100},{partitionCenterMm:700}])assert.throws(()=>edit(p,patch),undefined,JSON.stringify(patch));
 assert.equal(roomDividerPlan(edit(q,{shelfThicknessMm:18}).pieces[0]).shelfBoardThicknessMm,18);assert.equal(p.pieces[0].interior,undefined);
});
test('unquoted family not appliance or free; exact preliminary technical panels, drawing and Projects quote',()=>{
 const p=add(),q=estimate(p),print=buildProjectsQuote(p,7000),f=new Map(buildTechnicalPackage(p,7000).files.map(x=>[x.name,x.text]));
 assert.deepEqual(q.excludedItems,[{id:'divider',type:'room-divider',reason:'ROOM_DIVIDER_SUPPLY_AND_INSTALLATION_UNQUOTED'}]);assert.equal(q.items[0].priceStatus,'excluded');assert.equal(print.scopeIncomplete,true);assert.equal(print.budget.fullStatus,'unknown');assert.equal(print.lines[0].roomDivider.shelfLevels,3);
 assert.match(f.get('components.csv'),/"oak","1","","excluded"/);assert.match(f.get('room-divider-envelopes.csv'),/"800","18","773","773","3","18","400","427"/);assert.match(f.get('panel-envelopes.csv'),/"shelf-1-left","773","400","18"/);assert.match(projectsQuoteCsv(print),/"excluded","","ROOM_DIVIDER_SUPPLY_AND_INSTALLATION_UNQUOTED"/);assert.match(buildComponentDrawing(p,'divider').svg,/Two-sided open shelf levels \/ left and right clear bays \/ depth \/ gap \(mm\): 3 \/ 773 \/ 773 \/ 400 \/ 427/);assert.equal(bom(p).nativeImportVerified,false);
});
