import {claddingFixturePosition} from './cladding-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG,newProject,applyEdit,validate,estimate,bom,handleSystemFor,interiorPlan,duplicateComponent,hasUnquotedOptions} from './model.mjs';
import {cabinetOperationPlan,cabinetOperationClearance} from './cabinet-operation.mjs';
import {planBatchCabinetOperations} from './batch-operation.mjs';
import {reviewProject} from './review.mjs';
import {buildProjectsQuote} from './projects-quote.mjs';
import {buildTechnicalPackage} from './technical-package.mjs';
const make=(type='base',rotation=0,patch={})=>{const p=newProject('custom');return applyEdit(p,{op:'add',piece:{id:'unit',type,...(['wall-cladding','floating-media'].includes(type)?claddingFixturePosition(p.room,rotation,1000,type==='floating-media'?450:40):{x:1000,z:1000}),rotation,finish:'oak',...patch}});};
const change=(p,patch)=>applyEdit(p,{op:'update',id:'unit',patch});
test('actual compatible cabinet types only, all cardinal rotations, exact same geometry plan/operation/sweeps/price',()=>{
 let eligible=0;
 for(const c of CATALOG)for(const rotation of [0,90,180,270]){
  const p=make(c.type,rotation),piece=p.pieces[0],ip=interiorPlan(piece),before=JSON.stringify(p),supported=!!(ip&&['hinged','open'].includes(ip.config.front)&&ip.boxes.some(b=>b.material==='front'&&/^(door-\d+|drawer-front-\d+)$/.test(b.part)));
  assert.equal(handleSystemFor(piece),supported?'standard':null);
  if(!supported){assert.throws(()=>change(p,{handleSystem:'push-to-open'}));continue;}
  const updated=change(p,{handleSystem:'push-to-open'}),q=estimate(updated),b=bom(updated);
  assert.equal(handleSystemFor(updated.pieces[0]),'push-to-open');
  assert.deepEqual(interiorPlan(updated.pieces[0]),ip);assert.equal(q.total,estimate(p).total);
  for(const fraction of [.0,.5,1]){
   const state={door:fraction,drawer:fraction};
   assert.deepEqual(cabinetOperationPlan(updated.pieces[0],state),cabinetOperationPlan(piece,state));
   assert.deepEqual(cabinetOperationClearance(updated,'unit',state),cabinetOperationClearance(p,'unit',state));
  }
  assert.deepEqual(planBatchCabinetOperations(updated,{kind:'doors'}),planBatchCabinetOperations(p,{kind:'doors'}));
  const parts=ip.boxes.filter(b=>b.material==='front'&&/^(door-\d+|drawer-front-\d+)$/.test(b.part)).map(b=>b.part);
  assert.deepEqual(b.pieces[0].handleSystem,{system:'push-to-open',visualOnly:true,parts});
  assert.deepEqual(b.panels.filter(x=>x.handleSystem).map(x=>x.part),parts);
  assert.equal(hasUnquotedOptions(q),true);assert.deepEqual(q.unquotedHandleSystems,[{id:'unit',type:c.type,handleSystem:'push-to-open',reason:'PUSH_TO_OPEN_HARDWARE_CONFIGURATION_UNQUOTED'}]);
  assert.deepEqual(change(updated,{handleSystem:'standard'}),p);assert.equal(JSON.stringify(p),before);eligible++;
 }
 assert.ok(eligible>20);
 console.log('Actual compatible default type/rotation fixtures:',eligible);
});
test('open drawer front supported but open no drawers, glass/sliding and concept assembly reject; explicit same-edit reset permits intended transition',()=>{
 let p=make('base',0,{handleSystem:'push-to-open'}),before=JSON.stringify(p);
 for(const patch of [{interior:{front:'glass'}},{interior:{front:'open',drawers:0}},{handleSystem:'unknown'},{handleSystem:null}])assert.throws(()=>change(p,patch));
 assert.equal(JSON.stringify(p),before);
 assert.doesNotThrow(()=>change(p,{handleSystem:'standard',interior:{front:'glass'}}));
 const open=make('drawer',0,{interior:{front:'open',drawers:3,shelves:0,hanging:'none',panelMm:18},handleSystem:'push-to-open'});
 assert.equal(handleSystemFor(open.pieces[0]),'push-to-open');
 assert.throws(()=>change(open,{interior:{drawers:0}}));
 assert.throws(()=>make('wardrobe',0,{interior:{front:'sliding',shelves:2,drawers:0,hanging:'long',panelMm:18},handleSystem:'push-to-open'}));
 for(const t of ['console','desk','vanity','sofa'])assert.throws(()=>make(t,0,{handleSystem:'push-to-open'}));
 const explicit={...p,pieces:[{...p.pieces[0],handleSystem:'standard'}]};assert.deepEqual(validate(explicit),[]);
 assert.equal(duplicateComponent(p,'unit','copy').pieces[1].handleSystem,'push-to-open');
 assert.equal(change(p,{rotation:90,x:1200}).pieces[0].handleSystem,'push-to-open');
});
test('custom right hinge and handleless visual intent coexist without changing operation, incomplete quote and exact neutral technical flag',()=>{
 const p=make('base',0,{doorHinge:'right'}),custom=change(p,{handleSystem:'push-to-open'}),q=estimate(custom),r=reviewProject(custom,7000),quote=buildProjectsQuote(custom,7000);
 assert.equal(q.total,estimate(p).total);assert.equal(q.unquotedDoorHinges.length,1);assert.equal(q.unquotedHandleSystems.length,1);
 assert.equal(quote.scopeIncomplete,true);assert.equal(quote.budget.fullStatus,'unknown');assert.equal(quote.lines[0].handleSystem,'push-to-open');
 assert.ok(r.checks.some(x=>x.code==='UNQUOTED_HANDLE_SYSTEM'));assert.ok(r.checks.some(x=>x.code==='BUDGET_INCOMPLETE'));
 assert.deepEqual(cabinetOperationPlan(custom.pieces[0],{door:1}),cabinetOperationPlan(p.pieces[0],{door:1}));
 const files=new Map(buildTechnicalPackage(custom).files.map(x=>[x.name,x.text]));
 assert.match(files.get('panel-envelopes.csv'),/hinge_side_concept.*handle_system_concept/);
 assert.match(files.get('panel-envelopes.csv'),/"unit-door-1"[^\r\n]*"right","push-to-open"/);
 assert.match(files.get('README.txt'),/handleless visual intent only/);
});
