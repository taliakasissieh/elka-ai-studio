import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom,bounds,rearWallContact,interiorPlan,drawerOpeningHeightsFor,CATALOG,duplicateComponent} from './model.mjs';
import {roomWallRuns,NOTCH_CORNERS} from './room-footprint.mjs';import {wallMountingDimensions} from './wall-mounting.mjs';import {geometry} from './render.mjs';import {cabinetOperationPlan,cabinetOperationClearance} from './cabinet-operation.mjs';
import {buildTechnicalPackage} from './technical-package.mjs';import {buildProjectsQuote,projectsQuoteCsv} from './projects-quote.mjs';import {buildComponentDrawing} from './component-drawing.mjs';import {buildDrawingPackage} from './drawing-package.mjs';import {reviewProject} from './review.mjs';
const rotation={north:0,west:90,south:180,east:270};
function place(p,run,w=900,extra={}){const d=450,x=run.dx?run.x+100:run.x+(run.nx<0?-d:0),z=run.dz?run.z+100:run.z+(run.nz<0?-d:0);return applyEdit(p,{op:'add',piece:{id:'media',type:'floating-media',x,z,w,h:400,d,rotation:rotation[run.wall],finish:'oak',...extra}});}
const rect=()=>newProject('custom');
test('actual four outer walls and all four notch corner returns, explicit y, panel mesh and real door/drawer operations',()=>{
 assert.equal(CATALOG.length,34);
 for(const corner of [null,...NOTCH_CORNERS]){
  const p=corner?applyEdit(rect(),{op:'room',patch:{notch:{corner,w:1500,d:1500}}}):rect();
  for(const run of roomWallRuns(p.room)){
   const q=place(p,run),piece=q.pieces[0],plan=interiorPlan(piece);assert.deepEqual(validate(q),[]);assert.equal(piece.y,250);assert.equal(rearWallContact(q.room,piece).id,run.id);assert.deepEqual(plan.config,{front:'hinged',shelves:1,drawers:0,hanging:'none',panelMm:18});
   const f=geometry(q,null,.58).filter(x=>x.id==='media'),ys=f.flatMap(x=>x.vs.map(v=>v[1]));assert.equal(Math.min(...ys),250);assert.equal(Math.max(...ys),650);assert.ok(cabinetOperationPlan(piece).doors.length>0);
   const r=applyEdit(q,{op:'update',id:'media',patch:{interior:{front:'open',shelves:0,drawers:2,hanging:'none',panelMm:18},backThicknessMm:18}}),ip=interiorPlan(r.pieces[0]);assert.equal(cabinetOperationPlan(r.pieces[0],{drawer:1}).drawers.length,2);const moved=geometry(r,null,.58,{operations:{media:{drawer:1}}}).filter(x=>x.id==='media'&&x.part==='drawer-1');assert.ok(moved.length>=6);assert.equal(Math.min(...moved.flatMap(x=>x.vs.map(v=>v[1]))),250+ip.boxes.find(x=>x.part==='drawer-1').y-ip.boxes.find(x=>x.part==='drawer-1').h/2);
   assert.equal(estimate(r).total,0);assert.equal(estimate(r).items[0].priceStatus,'excluded');assert.equal(bom(r).pieces[0].mounting.wallRunId,run.id);
  }
 }
});
test('strict explicit lower mounting, actual wall contact, opening/column/cladding collision and valid vertical clearance',()=>{
 const p=rect(),n=roomWallRuns(p.room).find(x=>x.id==='north'),q=place(p,n);
 for(const patch of [{y:149},{y:2400},{z:1},{w:599},{d:249},{h:299},{rotation:90}])assert.throws(()=>applyEdit(q,{op:'update',id:'media',patch}));
 const bad=structuredClone(q);delete bad.pieces[0].y;assert.ok(validate(bad).some(x=>x.includes('explicit lower mounting')));
 assert.doesNotThrow(()=>applyEdit(q,{op:'add',piece:{type:'side-table',x:100,z:0,w:300,d:300,h:200}}));assert.throws(()=>applyEdit(q,{op:'add',piece:{type:'side-table',x:100,z:0,w:300,d:300,h:300}}));assert.throws(()=>applyEdit(q,{op:'add',piece:{type:'wall-cladding',x:100,z:0,w:900,h:2400}}));
 const overlap=applyEdit(p,{op:'room',patch:{features:[{id:'window',type:'window',wall:'north',offsetMm:150,widthMm:600,sillMm:950,heightMm:1200}]}});assert.doesNotThrow(()=>place(overlap,n));assert.throws(()=>place(overlap,n,900,{y:900}),/blocks measured window/);
 const door=applyEdit(p,{op:'room',patch:{features:[{id:'door',type:'door',wall:'north',offsetMm:150,widthMm:600,sillMm:0,heightMm:2100}]}});assert.throws(()=>place(door,n),/blocks measured door/);
 const col=applyEdit(p,{op:'room',patch:{columns:[{id:'col',x:150,z:0,w:300,d:300}]}});assert.throws(()=>place(col,n),/column/);
 const under=applyEdit(q,{op:'add',piece:{id:'low',type:'side-table',x:100,z:0,w:300,d:300,h:200}}),mount=wallMountingDimensions(under.room,under.pieces[0],under.pieces);assert.equal(mount.nearestBelow.gapMm,50);assert.equal(mount.minLowerMm,150);assert.equal(mount.structuralApproval,false);
 assert.deepEqual(validate(JSON.parse(JSON.stringify(q))),[]);assert.equal(duplicateComponent(q,'media','copy').pieces[1].y,250);
});
test('unquoted never appliance/free/TV, exact mounting and cabinet panel exports, drawings and budget unknown',()=>{
 const p=place(rect(),roomWallRuns(rect().room).find(x=>x.id==='north')),q=estimate(p),print=buildProjectsQuote(p,7000),r=reviewProject(p,7000),f=new Map(buildTechnicalPackage(p,7000).files.map(x=>[x.name,x.text]));
 assert.equal(q.items[0].priceStatus,'excluded');assert.deepEqual(q.excludedItems,[{id:'media',type:'floating-media',reason:'FLOATING_MEDIA_SUPPLY_AND_INSTALLATION_UNQUOTED'}]);assert.equal(print.scopeIncomplete,true);assert.equal(print.budget.fullStatus,'unknown');assert.equal(print.lines[0].mounting.lowerMm,250);
 assert.ok(r.checks.some(x=>x.code==='UNQUOTED_FLOATING_MEDIA_MOUNTING'));assert.ok(r.checks.some(x=>x.code==='BUDGET_INCOMPLETE'));assert.ok(!r.checks.some(x=>x.code==='EXCLUDED_APPLIANCES'));
 assert.match(f.get('components.csv'),/"oak","1","","excluded"/);assert.match(f.get('floating-media-mounting.csv'),/"north","250","650","2050","900"/);assert.match(projectsQuoteCsv(print),/"excluded","","FLOATING_MEDIA_SUPPLY_AND_INSTALLATION_UNQUOTED"/);assert.match(buildComponentDrawing(p,'media',{view:'inside'}).svg,/Lower \/ upper mounting height \(mm\): 250 \/ 650/);assert.equal(buildDrawingPackage(p).manifest.wallMounting[0].lowerMm,250);assert.equal(bom(p).nativeImportVerified,false);
});
