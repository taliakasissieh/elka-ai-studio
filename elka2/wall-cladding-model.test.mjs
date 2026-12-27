import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom,bounds,claddingPlan,claddingWallContact,CATALOG,duplicateComponent} from './model.mjs';
import {roomWallRuns,NOTCH_CORNERS} from './room-footprint.mjs';
import {buildTechnicalPackage} from './technical-package.mjs';import {buildProjectsQuote,projectsQuoteCsv} from './projects-quote.mjs';import {reviewProject} from './review.mjs';import {revisionDifference} from './revision-history.mjs';
const rotation={north:0,west:90,south:180,east:270};
function place(p,run,w=1200,h=2400,finish='oak'){const shift=100;const x=run.dx?run.x+shift:run.x+(run.nx<0?-40:0),z=run.dz?run.z+shift:run.z+(run.nz<0?-40:0);return applyEdit(p,{op:'add',piece:{id:'cladding',type:'wall-cladding',x,z,w,h,d:40,rotation:rotation[run.wall],finish}});}
const rect=()=>newProject('custom');
test('actual all four outer walls and four notch corners/returns, precise 18+22 geometry, integer slat edges and panel count',()=>{
 assert.equal(CATALOG.length,36);
 for(const corner of [null,...NOTCH_CORNERS]){
  const p=corner?applyEdit(rect(),{op:'room',patch:{notch:{corner,w:1500,d:1500}}}):rect();
  for(const run of roomWallRuns(p.room)){
   const q=place(p,run,1201),piece=q.pieces[0],cp=claddingPlan(piece);
   assert.deepEqual(validate(q),[]);assert.equal(claddingWallContact(q.room,piece).id,run.id);assert.equal(cp.slatCount,15);assert.equal(cp.boxes.length,16);assert.equal(cp.boxes[0].d,18);
   const back=cp.boxes[0];assert.equal(back.z-back.d/2,-20);assert.equal(back.z+back.d/2,-2);
   for(const [i,s] of cp.boxes.slice(1).entries()){assert.equal(s.z-s.d/2,-2);assert.equal(s.z+s.d/2,20);assert.equal(s.h,piece.h);assert.equal(s.w,45);assert.equal(s.x-s.w/2+piece.w/2,cp.slatLeftMm[i]);assert.ok(Number.isInteger(cp.slatLeftMm[i]));if(i)assert.ok(cp.slatLeftMm[i]-cp.slatLeftMm[i-1]>=45);assert.ok(cp.slatLeftMm[i]>=0&&cp.slatLeftMm[i]+45<=piece.w);}
   const b=bom(q);assert.equal(b.panels.length,16);assert.equal(b.panels[0].thickness,18);assert.ok(b.panels.slice(1).every(v=>v.thickness===22&&v.w===45));assert.equal(b.pieces[0].cladding.wallRunId,run.id);assert.equal(b.nativeImportVerified,false);
  }
 }
});
test('strict whole rear edge contact, no floating, invalid dimensions, site openings/columns and touching furniture',()=>{
 const p=rect(),q=place(p,roomWallRuns(p.room).find(r=>r.id==='north'));
 for(const patch of [{z:1},{y:10},{d:41},{w:399},{h:599},{rotation:90}])assert.throws(()=>applyEdit(q,{op:'update',id:'cladding',patch}));
 assert.throws(()=>applyEdit(q,{op:'add',piece:{type:'bedside',x:200,z:0}}));assert.doesNotThrow(()=>applyEdit(q,{op:'add',piece:{type:'bedside',x:200,z:40}}));
 const measured=applyEdit(p,{op:'room',patch:{features:[{id:'win',type:'window',wall:'north',offsetMm:200,widthMm:600,sillMm:950,heightMm:1200}]}});
 assert.throws(()=>place(measured,roomWallRuns(measured.room).find(r=>r.id==='north')),/blocks measured window/);
 const column=applyEdit(p,{op:'room',patch:{columns:[{id:'col',x:200,z:0,w:300,d:300}]}});assert.throws(()=>place(column,roomWallRuns(column.room).find(r=>r.id==='north')),/column/);
 const notch=applyEdit(rect(),{op:'room',patch:{notch:{corner:'north-west',w:1500,d:1500},features:[{id:'inner',type:'door',wall:'notch-horizontal',offsetMm:200,widthMm:700,sillMm:0,heightMm:2100}]}});assert.throws(()=>place(notch,roomWallRuns(notch.room).find(r=>r.id==='notch-horizontal')),/blocks measured door/);
 assert.deepEqual(validate(JSON.parse(JSON.stringify(q))),[]);const d=duplicateComponent(q,'cladding','copy');assert.equal(claddingWallContact(d.room,d.pieces[1]).id,'north');const resized=applyEdit(q,{op:'update',id:'cladding',patch:{w:1600}});assert.equal(claddingPlan(resized.pieces[0]).slatCount,20);assert.ok(revisionDifference(q,resized).pieces.modified[0].changes.some(x=>x.key==='claddingSlatCount'));
});
test('unquoted cladding never appliance or free, exact technical CSV and projects CSV blank price',()=>{
 const p=place(rect(),roomWallRuns(rect().room).find(r=>r.id==='north')),q=estimate(p),print=buildProjectsQuote(p,7000),r=reviewProject(p,7000),f=new Map(buildTechnicalPackage(p,7000).files.map(x=>[x.name,x.text]));
 assert.equal(q.items[0].priceStatus,'excluded');assert.deepEqual(q.excludedItems,[{id:'cladding',type:'wall-cladding',reason:'FLUTED_CLADDING_SUPPLY_AND_INSTALLATION_UNQUOTED'}]);assert.equal(print.scopeIncomplete,true);assert.equal(print.budget.fullStatus,'unknown');assert.equal(print.lines[0].cladding.slatCount,15);
 assert.ok(r.checks.some(x=>x.code==='UNQUOTED_FLUTED_CLADDING'));assert.ok(r.checks.some(x=>x.code==='BUDGET_INCOMPLETE'));assert.ok(!r.checks.some(x=>x.code==='EXCLUDED_APPLIANCES'));
 assert.match(f.get('components.csv'),/"oak","1","","excluded"/);assert.match(f.get('cladding-envelopes.csv'),/"north","18","22","45","15","80"/);assert.match(f.get('panel-envelopes.csv'),/"cladding-backing","1200","2400","18"/);assert.match(f.get('panel-envelopes.csv'),/"cladding-slat-1","45","2400","22"/);assert.match(projectsQuoteCsv(print),/"excluded","","FLUTED_CLADDING_SUPPLY_AND_INSTALLATION_UNQUOTED"/);
});
