import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom,platformBedPlan,CATALOG,duplicateComponent,interiorPlan,worktopFor,upholsteryProfileFor,bounds} from './model.mjs';
import {cabinetOperationPlan} from './cabinet-operation.mjs';
import {buildTechnicalPackage} from './technical-package.mjs';
import {buildProjectsQuote,projectsQuoteCsv} from './projects-quote.mjs';
const add=(rotation=0,extra={})=>applyEdit(newProject('custom'),{op:'add',piece:{id:'platform',type:'platform-bed',x:1200,z:800,rotation,finish:'oak',...extra}});
const edit=(p,patch)=>applyEdit(p,{op:'update',id:'platform',patch});
test('39th family exact six visual assembly boxes and measured mattress within whole H across 12 cardinal/dimension cases',()=>{
 assert.equal(CATALOG.length,39);
 for(const rotation of [0,90,180,270])for(const [w,h,d] of [[1000,400,1900],[1900,520,2100],[2400,700,2400]]){
  const p=add(rotation,{w,h,d}),piece=p.pieces[0],s=platformBedPlan(piece);
  assert.deepEqual(validate(p),[]);assert.equal(s.headboard,false);assert.equal(s.overallHeightMm,h);assert.equal(s.feetCount,4);
  assert.equal(s.mattressWidthMm,w-100);assert.equal(s.mattressDepthMm,d-100);assert.equal(s.baseHeightMm,h-240);
  assert.equal(s.boxes.length,6);assert.deepEqual(s.boxes.map(b=>b.part),['platform-foot-1','platform-foot-2','platform-foot-3','platform-foot-4','platform-base','platform-mattress']);
  const [base,mattress]=s.boxes.slice(-2);assert.equal(base.w,w);assert.equal(base.d,d);assert.equal(base.y-base.h/2,40);assert.equal(base.y+base.h/2,mattress.y-mattress.h/2);assert.equal(mattress.y+mattress.h/2,h);
  for(const foot of s.boxes.slice(0,4)){assert.equal(foot.y-foot.h/2,0);assert.equal(foot.y+foot.h/2,base.y-base.h/2);assert.equal(Math.abs(foot.x),w/2-80);assert.equal(Math.abs(foot.z),d/2-80);}
  assert.deepEqual(bounds(piece),{x:1200,z:800,w:rotation%180?d:w,d:rotation%180?w:d});assert.equal(interiorPlan(piece),null);assert.equal(worktopFor(piece),null);assert.equal(cabinetOperationPlan(piece).supported,false);assert.equal(bom(p).panels.length,0);assert.equal(estimate(p).total,0);
 }
});
test('strict dimensions and unsupported cabinet fields, actual upholstery profile, duplicate/restore immutable',()=>{
 const p=add(),q=edit(p,{upholsteryProfile:'boucle-taupe'});
 assert.equal(upholsteryProfileFor(q.pieces[0]),'boucle-taupe');assert.deepEqual(platformBedPlan(q.pieces[0]),platformBedPlan(p.pieces[0]));assert.equal(estimate(q).total,0);
 assert.deepEqual(validate(JSON.parse(JSON.stringify(q))),[]);assert.equal(duplicateComponent(q,'platform','copy').pieces[1].type,'platform-bed');
 for(const patch of [{w:999},{w:2401},{h:399},{h:701},{d:1899},{d:2401},{y:1},{interior:{front:'open'}},{lighting:'none'},{backThicknessMm:8},{shelfThicknessMm:18},{drawerOpeningHeightsMm:[]},{doorHinge:'left'},{handleSystem:'standard'},{worktop:{material:'quartz',thicknessMm:30}},{plinthHeightMm:0},{partitionCenterMm:700},{tableProfile:'rounded'},{sectionalHand:'right'},{upholsteryProfile:'invalid'}])assert.throws(()=>edit(p,patch),undefined,JSON.stringify(patch));
 assert.equal(Object.hasOwn(edit(q,{upholsteryProfile:'standard'}).pieces[0],'upholsteryProfile'),false);
});
test('unquoted family not appliance/free, actual assembly CSV instead of invented panel cut list, Projects quote and bedding excluded',()=>{
 const p=add(),q=estimate(p),print=buildProjectsQuote(p,7000),b=bom(p),f=new Map(buildTechnicalPackage(p,7000).files.map(x=>[x.name,x.text]));
 assert.deepEqual(q.excludedItems,[{id:'platform',type:'platform-bed',reason:'PLATFORM_BED_SUPPLY_AND_INSTALLATION_UNQUOTED'}]);assert.equal(q.items[0].priceStatus,'excluded');assert.equal(print.scopeIncomplete,true);assert.equal(print.budget.fullStatus,'unknown');
 assert.equal(print.lines[0].platformBed.mattressHeightMm,200);assert.equal(print.furnishingExclusions[0].reason,'ILLUSTRATED_BEDDING_NOT_SEPARATELY_QUOTED');
 assert.match(f.get('components.csv'),/"oak","1","","excluded"/);assert.match(f.get('platform-bed-assembly-envelopes.csv'),/"platform-base","0","180","0","1900","280","2100","upholstery"/);assert.match(f.get('platform-bed-assembly-envelopes.csv'),/"platform-mattress","0","420","0","1800","200","2000","mattress"/);assert.equal(f.get('panel-envelopes.csv').trim().split('\r\n').length,1);
 assert.match(projectsQuoteCsv(print),/"excluded","","PLATFORM_BED_SUPPLY_AND_INSTALLATION_UNQUOTED/);assert.equal(b.nativeImportVerified,false);assert.ok(b.issues.some(i=>i.code==='PLATFORM_BED_ASSEMBLY_SUPPORT_AND_UPHOLSTERY_TEMPLATE_REQUIRED'));
});
