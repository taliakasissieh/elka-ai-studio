import {claddingFixturePosition} from './cladding-fixture.mjs';
import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom,interiorPlan,INTERIOR_TYPES,shelfThicknessFor,shelfElevationsMm,railHeightFor,hasUnquotedOptions,duplicateComponent,worktopFor} from './model.mjs';
import {geometry} from './render.mjs';
import {buildTechnicalPackage} from './technical-package.mjs';
import {buildProjectsQuote} from './projects-quote.mjs';
import {buildComponentDrawing} from './component-drawing.mjs';
import {reviewProject} from './review.mjs';
const add=(type,extra={})=>{const p=newProject('custom');return applyEdit(p,{op:'add',piece:{id:'shelf-unit',type,...(type==='floating-media'?claddingFixturePosition(p.room,extra.rotation??0,1000,500):{x:1000,z:1000}),w:1200,d:type==='shoe-storage'?350:type==='floating-media'?500:600,h:type==='blind-corner-base'?820:type==='shoe-storage'?1200:['floating-media','dressing-island'].includes(type)?900:type==='wall'?800:1400,finish:'oak',interior:{front:type==='blind-corner-base'?'hinged':'open',shelves:2,drawers:0,hanging:'none',panelMm:18},...extra}});};
const update=(p,patch)=>applyEdit(p,{op:'update',id:'shelf-unit',patch});
const shelf=b=>/^shelf-\d+$/.test(b.part);
test('all fourteen cabinet types and four rotations with actual shelves: exact 25/36mm mesh, same non-shelf geometry, same baseline price and exact panels',()=>{
 let count=0;for(const type of INTERIOR_TYPES.filter(t=>t!=='room-divider'))for(const rotation of [0,90,180,270])for(const st of [25,36]){
  const p=add(type,{rotation}),prior=interiorPlan(p.pieces[0]),q=update(p,{shelfThicknessMm:st}),plan=interiorPlan(q.pieces[0]),id=q.pieces[0].id;
  assert.equal(shelfThicknessFor(p.pieces[0]),18);assert.equal(shelfThicknessFor(q.pieces[0]),st);assert.deepEqual(validate(q),[]);
  assert.deepEqual(plan.boxes.filter(b=>!shelf(b)),prior.boxes.filter(b=>!shelf(b)));assert.deepEqual(plan.rails,prior.rails);
  const faces=geometry(q,null,.58).filter(f=>f.id===id),ys=plan.boxes.filter(shelf).map(b=>{const v=faces.filter(f=>f.part===b.part).flatMap(f=>f.vs.map(x=>x[1]));return Math.max(...v)-Math.min(...v);});
  assert.ok(ys.every(x=>Math.abs(x-st)<1e-6));assert.equal(ys.length,2);
  assert.equal(estimate(q).total,estimate(p).total);assert.ok(hasUnquotedOptions(estimate(q)));
  const b=bom(q),base=bom(p);assert.deepEqual(b.panels.filter(x=>!shelf(x)),base.panels.filter(x=>!shelf(x)));assert.ok(b.panels.filter(shelf).every(x=>x.thickness===st));assert.equal(b.pieces[0].shelfThicknessMm,st);assert.ok(b.issues.some(x=>x.code==='CUSTOM_SHELF_THICKNESS_TEMPLATE_REQUIRED'));
  assert.deepEqual(update(q,{shelfThicknessMm:18}),p);count++;
 }assert.equal(count,112);
});
test('actual custom undersides and rail retained, drawer bank actual geometry preserved, tighter clearance rejects atomically',()=>{
 const p=add('wardrobe',{h:2600,interior:{front:'open',shelves:2,drawers:0,hanging:'long',panelMm:18},shelfHeightsMm:[1800,2200],railHeightMm:1700});
 const q=update(p,{shelfThicknessMm:36}),b=interiorPlan(q.pieces[0]);assert.deepEqual(shelfElevationsMm(q.pieces[0]),[1800,2200]);assert.equal(railHeightFor(q.pieces[0]),1700);
 assert.ok(b.boxes.filter(shelf).every(x=>x.h===36));assert.equal(estimate(q).total,estimate(p).total);
 const drawers=add('wardrobe',{h:2600,interior:{front:'hinged',shelves:2,drawers:2,hanging:'short',panelMm:18}}),thick=update(drawers,{shelfThicknessMm:36});assert.deepEqual(interiorPlan(thick.pieces[0]).boxes.filter(b=>!shelf(b)),interiorPlan(drawers.pieces[0]).boxes.filter(b=>!shelf(b)));
 const tight=add('wardrobe',{h:900,shelfHeightsMm:[300,418]}),snapshot=JSON.stringify(tight);assert.throws(()=>update(tight,{shelfThicknessMm:25}));assert.equal(JSON.stringify(tight),snapshot);
 const actual=update(p,{shelfThicknessMm:25});assert.throws(()=>update(actual,{interior:{shelves:0},shelfHeightsMm:[]}));assert.doesNotThrow(()=>update(actual,{interior:{shelves:0},shelfHeightsMm:[],shelfThicknessMm:18}));
 assert.deepEqual(validate(JSON.parse(JSON.stringify(q))),[]);assert.equal(duplicateComponent(q,'shelf-unit','copy').pieces[1].shelfThicknessMm,36);
});
test('strict allowlist, non-shelf rejection, implicit worktop stays present, exact technical/drawing/quote incomplete scope',()=>{
 for(const x of [0,19,24,35,37,'25',null])assert.throws(()=>update(add('wardrobe'),{shelfThicknessMm:x}));
 assert.throws(()=>applyEdit(newProject('custom'),{op:'add',piece:{id:'sofa',type:'sofa',x:0,z:0,shelfThicknessMm:25}}));
 assert.throws(()=>update(add('wardrobe',{interior:{front:'open',shelves:0,drawers:0,hanging:'none',panelMm:18}}),{shelfThicknessMm:25}));
 let p=add('base');delete p.pieces[0].worktop;assert.deepEqual(validate(p),[]);const q=update(p,{shelfThicknessMm:36});assert.deepEqual(worktopFor(q.pieces[0]),worktopFor(p.pieces[0]));assert.equal(estimate(q).total,estimate(p).total);assert.deepEqual(update(q,{shelfThicknessMm:18}),p);
 const quote=estimate(q),rows=quote.unquotedShelfThicknesses,print=buildProjectsQuote(q,7000);assert.deepEqual(rows,[{id:'shelf-unit',type:'base',shelfThicknessMm:36,reason:'CUSTOM_SHELF_THICKNESS_CONFIGURATION_UNQUOTED'}]);assert.equal(print.scopeIncomplete,true);assert.equal(print.budget.fullStatus,'unknown');assert.equal(print.lines[0].shelfThicknessMm,36);
 const review=reviewProject(q,7000);assert.ok(review.checks.some(x=>x.code==='UNQUOTED_SHELF_THICKNESS'));assert.ok(review.checks.some(x=>x.code==='BUDGET_INCOMPLETE'));
 const docs=buildTechnicalPackage(q,7000).files;assert.match(docs.find(x=>x.name==='README.txt').text,/Custom shelf board thickness/);const panels=docs.find(x=>x.name==='panel-envelopes.csv').text;assert.match(panels,/"shelf-1","1164","592","36"/);assert.equal(JSON.parse(docs.find(x=>x.name==='project.json').text).estimate.unquotedShelfThicknesses[0].shelfThicknessMm,36);
 const drawing=buildComponentDrawing(q,'shelf-unit',{view:'inside'});assert.match(drawing.svg,/Shelf board envelope thickness \(mm\): 36/);assert.ok(drawing.panels.filter(shelf).every(x=>x.thickness===36));
});
