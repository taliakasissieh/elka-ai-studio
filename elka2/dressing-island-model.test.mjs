import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom,interiorPlan,drawerOpeningHeightsFor,worktopFor,CATALOG,duplicateComponent} from './model.mjs';
import {geometry} from './render.mjs';import {cabinetOperationPlan,cabinetOperationClearance} from './cabinet-operation.mjs';import {buildTechnicalPackage} from './technical-package.mjs';import {buildProjectsQuote,projectsQuoteCsv} from './projects-quote.mjs';import {buildComponentDrawing} from './component-drawing.mjs';import {reviewProject} from './review.mjs';
const add=(rotation=0,extra={})=>applyEdit(newProject('custom'),{op:'add',piece:{id:'island',type:'dressing-island',x:1200,z:1000,rotation,finish:'oak',...extra}});
const edit=(p,patch)=>applyEdit(p,{op:'update',id:'island',patch});
test('real 35th floor family min/default/max ×4 rotations, 18mm top and actual drawer bodies/fronts no fake worktop',()=>{
 assert.equal(CATALOG.length,36);
 for(const rotation of [0,90,180,270])for(const [w,h,d] of [[800,700,450],[1200,850,700],[1800,1100,900]]){
  const p=add(rotation,{w,h,d}),piece=p.pieces[0],ip=interiorPlan(piece);
  assert.deepEqual(validate(p),[]);assert.deepEqual(ip.config,{front:'open',shelves:0,drawers:3,hanging:'none',panelMm:18});assert.equal(worktopFor(piece),null);assert.equal(ip.boxes.find(x=>x.part==='top').h,18);assert.equal(ip.boxes.find(x=>x.part==='top').y+9,h);
  const plan=cabinetOperationPlan(piece,{drawer:1});assert.equal(plan.drawers.length,3);assert.equal(plan.doors.length,0);
  for(const t of [0,1]){const faces=geometry(p,null,.58,{operations:{island:{drawer:t}}}).filter(f=>f.id==='island');for(const box of ip.boxes){const f=faces.filter(x=>x.part===box.part),ys=f.flatMap(x=>x.vs.map(v=>v[1]));assert.ok(f.length);assert.ok(Math.abs(Math.min(...ys)-(box.y-box.h/2))<1e-6);assert.ok(Math.abs(Math.max(...ys)-(box.y+box.h/2))<1e-6);}}
  const b=bom(p);assert.equal(b.panels.length,8);assert.equal(b.panels.find(x=>x.part==='top').thickness,18);assert.deepEqual(b.pieces[0].dressingIsland,{frontAccess:'local-positive-z',topBoardThicknessMm:18,shelves:0,drawers:3,preliminary:true});
 }
});
test('actual compatible cabinet edits, no kitchen/hanging/lighting/plinth; fixed openings, collision and front clearance',()=>{
 const p=add(),heights=drawerOpeningHeightsFor(p.pieces[0]),q=edit(p,{drawerOpeningHeightsMm:[heights[0]-40,heights[1]+40,heights[2]],backThicknessMm:18,handleSystem:'push-to-open'});assert.deepEqual(validate(q),[]);assert.equal(estimate(q).total,0);assert.equal(cabinetOperationPlan(q.pieces[0],{drawer:1}).drawers.length,3);
 assert.throws(()=>edit(q,{w:799}));for(const patch of [{w:1801},{d:449},{h:699},{y:10},{interior:{hanging:'short'}},{interior:{front:'sliding'}},{plinthHeightMm:100},{lighting:'vertical-led'},{partitionCenterMm:500},{worktop:{material:'quartz',thicknessMm:30}}])assert.throws(()=>edit(p,patch));
 for(const front of ['hinged','glass']){assert.throws(()=>edit(p,{interior:{front}}),/actual door zone/);const actual=edit(p,{interior:{front,shelves:1,drawers:1}});const plan=interiorPlan(actual.pieces[0]);assert.ok(plan.boxes.some(b=>/^door-\d+$/.test(b.part)&&b.material===(front==='glass'?'glass':'front')));assert.ok(cabinetOperationPlan(actual.pieces[0]).doors.length>0);assert.equal(cabinetOperationPlan(actual.pieces[0]).drawers.length,1);}
 const mixed=edit(p,{interior:{front:'hinged',shelves:1,drawers:1},shelfThicknessMm:25});assert.ok(cabinetOperationPlan(mixed.pieces[0]).doors.length>0);assert.equal(cabinetOperationPlan(mixed.pieces[0]).drawers.length,1);assert.equal(estimate(mixed).total,0);
 assert.throws(()=>applyEdit(p,{op:'add',piece:{type:'chair',x:1200,z:1000}}));const blocked=applyEdit(p,{op:'add',piece:{id:'other',type:'side-table',x:1400,z:1700,w:400,d:400,h:500}});assert.ok(cabinetOperationClearance(blocked,'island',{drawer:1}).warnings.some(x=>x.targetId==='other'));assert.ok(reviewProject(blocked).checks.some(x=>x.code==='DRESSING_ISLAND_FRONT_ACCESS'&&x.thresholdMm===900));
 assert.deepEqual(validate(JSON.parse(JSON.stringify(q))),[]);assert.equal(duplicateComponent(q,'island','copy').pieces[1].type,'dressing-island');
});
test('unquoted supply and installation never free or appliance, exact actual BOM/neutral CSV and selected SVG',()=>{
 const p=add(),q=estimate(p),print=buildProjectsQuote(p,7000),r=reviewProject(p,7000),f=new Map(buildTechnicalPackage(p,7000).files.map(x=>[x.name,x.text]));
 assert.equal(q.items[0].priceStatus,'excluded');assert.deepEqual(q.excludedItems,[{id:'island',type:'dressing-island',reason:'DRESSING_ISLAND_SUPPLY_AND_INSTALLATION_UNQUOTED'}]);assert.equal(print.scopeIncomplete,true);assert.equal(print.budget.fullStatus,'unknown');assert.equal(print.lines[0].dressingIsland.drawers,3);
 assert.ok(r.checks.some(x=>x.code==='UNQUOTED_DRESSING_ISLAND'));assert.ok(r.checks.some(x=>x.code==='BUDGET_INCOMPLETE'));assert.ok(!r.checks.some(x=>x.code==='EXCLUDED_APPLIANCES'));
 assert.match(f.get('components.csv'),/"oak","1","","excluded"/);assert.match(f.get('dressing-island-envelopes.csv'),/"local-positive-z","18","0","3"/);assert.match(projectsQuoteCsv(print),/"excluded","","DRESSING_ISLAND_SUPPLY_AND_INSTALLATION_UNQUOTED"/);assert.match(buildComponentDrawing(p,'island',{view:'inside'}).svg,/Single access face/);assert.equal(bom(p).nativeImportVerified,false);
});
