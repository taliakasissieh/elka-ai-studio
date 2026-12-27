import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom,interiorPlan,interiorFor,worktopPlan,plinthPlan,plinthHeightFor,drawerOpeningHeightsFor,hasUnquotedOptions,duplicateComponent} from './model.mjs';
import {geometry} from './render.mjs';import {cabinetOperationPlan} from './cabinet-operation.mjs';import {buildTechnicalPackage} from './technical-package.mjs';import {buildProjectsQuote,projectsQuoteCsv} from './projects-quote.mjs';import {buildComponentDrawing} from './component-drawing.mjs';import {revisionDifference} from './revision-history.mjs';import {reviewProject} from './review.mjs';
const add=(type,rotation=0,extra={})=>applyEdit(newProject('custom'),{op:'add',piece:{id:'cab',type,x:1000,z:1000,w:800,d:600,h:900,rotation,finish:'oak',...extra}});
const edit=(p,patch)=>applyEdit(p,{op:'update',id:'cab',patch});
const part=b=>b.part.startsWith('plinth-');
function overlap(a,b){return ['x','y','z'].every((axis,i)=>Math.abs(a[axis]-b[axis])<(a[['w','h','d'][i]]+b[['w','h','d'][i]])/2-1e-8);}
test('base and drawer × all rotations × 4 actual plinth heights, exact butt joints, body + worktop height, operation and price',()=>{
 for(const type of ['base','drawer'])for(const rotation of [0,90,180,270])for(const h of [60,80,100,120]){
  const p=add(type,rotation),q=edit(p,{plinthHeightMm:h}),a=interiorPlan(p.pieces[0]),b=interiorPlan(q.pieces[0]),boards=b.boxes.filter(part),body=b.boxes.filter(x=>!part(x));
  assert.deepEqual(validate(q),[]);assert.equal(plinthHeightFor(p.pieces[0]),0);assert.deepEqual(plinthPlan(q.pieces[0]),{heightMm:h,setbackMm:70,boardThicknessMm:18,bodyHeightMm:900-30-h});assert.deepEqual(interiorFor(q.pieces[0]),interiorFor(p.pieces[0]));assert.deepEqual(worktopPlan(q.pieces[0]),worktopPlan(p.pieces[0]));
  assert.equal(boards.length,4);assert.ok(boards.every(x=>x.y===h/2&&x.h===h));assert.equal(Math.max(...boards.map(x=>x.z+x.d/2)),300-70);assert.equal(Math.min(...boards.map(x=>x.z-x.d/2)),-300);
  for(const [i,x] of boards.entries())for(const y of boards.slice(i+1))assert.ok(!overlap(x,y));for(const x of boards)for(const y of body)assert.ok(!overlap(x,y));assert.equal(Math.min(...body.map(x=>x.y-x.h/2)),h);assert.equal(Math.max(...body.map(x=>x.y+x.h/2)),870);
  const f=geometry(q,null,.58).filter(x=>x.id==='cab'&&x.part?.startsWith('plinth-')),ys=f.flatMap(x=>x.vs.map(v=>v[1]));assert.equal(Math.min(...ys),0);assert.equal(Math.max(...ys),h);
  assert.deepEqual(cabinetOperationPlan(q.pieces[0],{drawer:1}).drawers,cabinetOperationPlan(p.pieces[0],{drawer:1}).drawers);
  assert.equal(estimate(q).total,estimate(p).total);assert.ok(hasUnquotedOptions(estimate(q)));const m=bom(q);assert.equal(m.panels.filter(part).length,4);assert.ok(m.panels.filter(part).every(x=>x.thickness===18));assert.deepEqual(edit(q,{plinthHeightMm:0}),p);
 }
});
test('custom back/shelf remain, fixed drawer bank requires explicit reset or new valid heights, invalid types/depth and duplicate',()=>{
 const p=add('drawer',0,{backThicknessMm:18}),old=drawerOpeningHeightsFor(p.pieces[0]),custom=edit(p,{drawerOpeningHeightsMm:[old[0]-20,old[1]+20,old[2]]});assert.throws(()=>edit(custom,{plinthHeightMm:100}),/unchanged automatic drawer bank/);
 const q=edit(custom,{plinthHeightMm:100,drawerOpeningHeightsMm:[]});assert.equal(q.pieces[0].backThicknessMm,18);assert.notEqual(drawerOpeningHeightsFor(q.pieces[0]).reduce((a,b)=>a+b),old.reduce((a,b)=>a+b));assert.deepEqual(validate(JSON.parse(JSON.stringify(q))),[]);assert.equal(duplicateComponent(q,'cab','copy').pieces[1].plinthHeightMm,100);
 for(const v of [50,90,121,'100',null])assert.throws(()=>edit(p,{plinthHeightMm:v}));assert.throws(()=>edit(q,{d:299}));assert.throws(()=>applyEdit(newProject('custom'),{op:'add',piece:{type:'wardrobe',x:1000,z:1000,plinthHeightMm:100}}));
});
test('exact technical plinth panels and schedule, quote CSV/history and selected SVG, explicit unpriced scope',()=>{
 const p=add('base'),q=edit(p,{plinthHeightMm:100}),quote=estimate(q),m=bom(q),pkg=buildTechnicalPackage(q,7000),f=new Map(pkg.files.map(x=>[x.name,x.text]));assert.deepEqual(quote.unquotedPlinths,[{id:'cab',type:'base',plinthHeightMm:100,reason:'CUSTOM_RECESSED_PLINTH_CONFIGURATION_UNQUOTED'}]);assert.ok(m.issues.some(x=>x.code==='CUSTOM_RECESSED_PLINTH_TEMPLATE_REQUIRED'));assert.match(f.get('plinth-envelopes.csv'),/"100","70","18","770"/);assert.match(f.get('panel-envelopes.csv'),/"plinth-side-left","494","100","18"/);assert.match(f.get('components.csv'),/custom_recessed_plinth_height_mm/);
 const print=buildProjectsQuote(q,7000);assert.equal(print.lines[0].plinthHeightMm,100);assert.equal(print.budget.fullStatus,'unknown');assert.match(projectsQuoteCsv(print),/recessed_plinth_height_mm/);assert.match(buildComponentDrawing(q,'cab').svg,/Plinth height \/ front setback \/ body height \(mm\): 100 \/ 70 \/ 770/);assert.ok(revisionDifference(p,q).pieces.modified[0].changes.some(x=>x.key==='plinthHeightMm'));assert.ok(reviewProject(q,7000).checks.some(x=>x.code==='BUDGET_INCOMPLETE'));assert.ok(!buildTechnicalPackage(p).files.some(x=>x.name==='plinth-envelopes.csv'));
});
