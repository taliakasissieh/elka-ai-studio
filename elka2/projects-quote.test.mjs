import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate} from './model.mjs';
import {projectRevision} from './ai.mjs';
import {pieceDisplayLabel} from './voice.mjs';
import {buildProjectsQuote} from './projects-quote.mjs';
import {collectionConcept,COLLECTION_CATALOGUE} from './collection-catalogue.mjs';

test('exact printable data across all 11 canonical starter kinds and all 32 individual collection defaults',()=>{
 const projects=['kitchen','wardrobe','dressing','bedroom','living','office','dining','entryway','laundry','custom','full'].map(newProject);
 projects.push(...COLLECTION_CATALOGUE.map(c=>collectionConcept(c.type).project));
 for(const p of projects){
  const prior=JSON.stringify(p),native=estimate(p),q=buildProjectsQuote(p,7000);
  assert.equal(JSON.stringify(p),prior);assert.equal(q.revision,projectRevision(p));assert.equal(q.projectId,p.id);
  assert.equal(q.projectName,p.name);assert.equal(q.kind,p.kind);assert.deepEqual(q.room,p.room);
  assert.equal(q.currency,'JOD');assert.equal(q.total,native.total);assert.equal(q.rulesVersion,native.rulesVersion);
  assert.deepEqual(q.excludedItems,native.excludedItems);assert.equal(q.lines.length,p.pieces.length);
  assert.equal(q.provisional,true);assert.equal(q.status,'PROVISIONAL_NOT_AN_OFFER');assert.equal(q.manufacturingStatus,'PRELIMINARY_NOT_FOR_PRODUCTION');
  assert.match(q.note,/not official ELKA pricing/);assert.match(q.note,/site work/);assert.match(q.note,/unverified hardware/);
  for(const [i,l] of q.lines.entries()){
   const piece=p.pieces[i],line=native.items[i];
   assert.equal(l.quantity,1);assert.equal(l.id,piece.id);assert.equal(l.type,piece.type);
   assert.deepEqual(l.dimensions,{w:piece.w,d:piece.d,h:piece.h});assert.equal(l.finish,piece.finish);
   assert.equal(l.label,pieceDisplayLabel(piece,'en'));assert.equal(l.labelAr,pieceDisplayLabel(piece,'ar'));
   assert.equal(l.amount,line.amount);assert.equal(l.priceStatus,line.priceStatus??'provisional');
   assert.deepEqual(l.excludedItems,native.excludedItems.filter(x=>x.id===piece.id));
  }
  assert.equal(Math.round(q.lines.reduce((sum,l)=>sum+l.amount,0)*100)/100,q.total);
  assert.equal(q.budget.pricedScopeStatus,q.total>7000?'over':'within');
  assert.equal(q.budget.fullStatus,q.total>7000?'over-priced-reference':'unknown');
  assert.equal(q.budget.gapJOD,Math.max(0,Math.round((q.total-7000)*100)/100));
  assert.deepEqual(buildProjectsQuote(p,7000),q);
  assert.equal(buildProjectsQuote(p).budget.fullStatus,'not-set');
 }
});

test('actual selected option and appliance exclusions, exact mixed geometry/quote; within subtotal is not within furnished-room budget',()=>{
 let p=newProject('custom');p=applyEdit(p,{op:'room',patch:{w:12000,d:10000,h:2800}});
 const add=(type,x,z,fields={})=>{p=applyEdit(p,{op:'add',piece:{type,x,z,finish:'oak',...fields}})};
 add('wardrobe',0,0,{interior:{front:'sliding-mirror',shelves:2,drawers:0,hanging:'long',panelMm:18},lighting:'vertical-led'});
 add('sectional',1500,0,{sectionalHand:'right',upholsteryProfile:'boucle-taupe'});
 add('dining-table',5000,0,{tableProfile:'rounded'});
 add('display',7500,0,{glazingProfile:'bronze-smoked'});
 add('fridge',0,3000);add('oven-tower',1200,3000);add('hob-base',2400,3000);add('dishwasher',3600,3000);
 add('bed',4800,3000);add('tv',7000,3000);
 const q=buildProjectsQuote(p,50000),native=estimate(p);
 const unquoted=['unquotedFronts','unquotedLighting','unquotedTableProfiles','unquotedSectionalHands','unquotedUpholsteryProfiles','unquotedGlazingProfiles'].flatMap(k=>native[k]);
 assert.equal(unquoted.length,6);assert.deepEqual(q.unquotedOptions,unquoted);assert.equal(q.excludedItems.length,4);
 assert.equal(q.furnishingExclusions.length,2);assert.ok(q.scopeIncomplete);
 assert.equal(q.lines.find(l=>l.type==='fridge').priceStatus,'excluded');assert.equal(q.lines.find(l=>l.type==='fridge').amount,0);
 assert.equal(q.lines.find(l=>l.type==='dishwasher').priceStatus,'worktop-only');
 assert.equal(q.lines.find(l=>l.type==='wardrobe').unquotedOptions.length,2);assert.match(q.lines.find(l=>l.type==='wardrobe').label,/sliding/i);
 assert.match(q.lines.find(l=>l.type==='display').label,/bronze/i);
 assert.equal(q.lines.find(l=>l.type==='sectional').unquotedOptions.length,2);
 assert.equal(q.budget.fullStatus,'unknown');assert.equal(q.budget.pricedScopeStatus,'within');
 const over=buildProjectsQuote(p,1);assert.equal(over.budget.fullStatus,'over-priced-reference');assert.ok(over.budget.gapJOD>0);
});

test('exact revision changes for geometry/name/options while budget changes do not mutate revision; detached snapshot and invalid inputs',()=>{
 const p=newProject('living'),before=JSON.stringify(p),q=buildProjectsQuote(p,7000);
 const moved=applyEdit(p,{op:'update',id:p.pieces[0].id,patch:{x:p.pieces[0].x+10}});
 assert.notEqual(buildProjectsQuote(moved,7000).revision,q.revision);
 assert.notEqual(buildProjectsQuote(moved,7000).revisionLabel,q.revisionLabel);
 assert.equal(buildProjectsQuote(p,4000).revision,q.revision);
 assert.notEqual(buildProjectsQuote({...p,name:'Revised concept'},7000).revision,q.revision);
 q.room.w=9999;q.lines[0].dimensions.w=99;assert.equal(JSON.stringify(p),before);
 for(const x of [0,-1,Infinity,NaN,1000001,'7000',{},[]])assert.throws(()=>buildProjectsQuote(p,x));
 assert.throws(()=>buildProjectsQuote({}));assert.throws(()=>buildProjectsQuote(null));
});

test('all valid local model sizes remain quotable beyond AI-specific revision-size cap',()=>{
 let p=newProject('custom');
 p=applyEdit(p,{op:'room',patch:{w:20000,d:20000,h:2800}});
 const pieces=Array.from({length:250},(_,i)=>({id:('piece-'+i+'-').padEnd(100,'x'),type:'wardrobe',x:(i%25)*700,z:Math.floor(i/25)*800,w:600,d:600,h:2400,rotation:0,finish:'oak',interior:{front:'hinged',shelves:2,drawers:0,hanging:'long',panelMm:18}}));
 p={...p,pieces};assert.deepEqual(validate(p),[]);
 const q=buildProjectsQuote(p,7000);assert.equal(q.lines.length,250);assert.equal(q.total,estimate(p).total);
 assert.ok(q.revision.length>64000);assert.throws(()=>projectRevision(p));
});

test('local measured room quote preserves exact saved geometry and current revision after later edits',()=>{
 let p=newProject('custom');
 p=applyEdit(p,{op:'room',patch:{
  features:[{id:'north-window',type:'window',wall:'north',offsetMm:1500,widthMm:1600,sillMm:950,heightMm:1200}],
  columns:[{id:'site-column',x:2200,z:1000,w:300,d:300}]
 }});
 p=applyEdit(p,{op:'add',piece:{id:'cabinet',type:'wardrobe',x:0,z:0,finish:'oak'}});
 const snapshot=JSON.parse(JSON.stringify({project:p,history:[],future:[],budget:7000}));
 const q=buildProjectsQuote(snapshot.project,snapshot.budget),original=q.revision;
 assert.deepEqual(q.room,p.room);assert.equal(q.lines.length,1);assert.equal(q.lines[0].id,'cabinet');
 const edited=applyEdit(p,{op:'update',id:'cabinet',patch:{w:1300}});
 const next=buildProjectsQuote(edited,7000);assert.notEqual(next.revision,original);assert.notEqual(next.total,q.total);
 assert.equal(buildProjectsQuote(snapshot.project,snapshot.budget).revision,original);
 assert.deepEqual(buildProjectsQuote(snapshot.project,snapshot.budget),q);
});
test('custom shelf exact heights and unquoted machining remain explicit with unchanged panel-count reference',()=>{
 let p=newProject('custom');p=applyEdit(p,{op:'add',piece:{id:'ward',type:'wardrobe',x:1000,z:1000,finish:'oak',interior:{front:'open',shelves:3,drawers:0,hanging:'none',panelMm:18}}});
 const base=buildProjectsQuote(p,7000);p=applyEdit(p,{op:'update',id:'ward',patch:{shelfHeightsMm:[300,700,1300]}});
 const q=buildProjectsQuote(p,7000);assert.equal(q.total,base.total);assert.equal(q.scopeIncomplete,true);assert.equal(q.budget.fullStatus,'unknown');
 assert.deepEqual(q.lines[0].shelfHeightsMm,[300,700,1300]);assert.deepEqual(q.lines[0].unquotedOptions,[{id:'ward',type:'wardrobe',shelfHeightsMm:[300,700,1300],reason:'CUSTOM_SHELF_POSITION_MACHINING_UNQUOTED'}]);assert.match(q.note,/machining, attachment and support verification are not included/);
});
