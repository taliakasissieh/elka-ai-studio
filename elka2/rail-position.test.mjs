import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom,interiorPlan,railHeightRangeMm,railHeightFor,hasUnquotedOptions,duplicateComponent,lightingPlan} from './model.mjs';
import {geometry,wardrobeStylingPlan} from './render.mjs';
import {reviewProject} from './review.mjs';
import {buildProjectsQuote} from './projects-quote.mjs';
import {buildTechnicalPackage} from './technical-package.mjs';
import {buildComponentDrawing} from './component-drawing.mjs';
const add=(rotation=0,hanging='long',patch={})=>applyEdit(newProject('custom'),{op:'add',piece:{id:'ward',type:'wardrobe',x:1000,z:1000,w:1200,h:2600,d:600,rotation,finish:'oak',interior:{front:'open',shelves:2,drawers:0,hanging,panelMm:18},shelfHeightsMm:hanging==='long'?[1800,2200]:[1300,1900],...patch}});
const edit=(p,patch)=>applyEdit(p,{op:'update',id:'ward',patch});
test('actual short/long wardrobe rail center moves exact mesh only, true cabinet gaps and no numeric quote change across rotations',()=>{
 for(const rotation of [0,90,180,270])for(const hanging of ['short','long']){
  const p=add(rotation,hanging,{lighting:'vertical-led'}),old=JSON.stringify(p),base=interiorPlan(p.pieces[0]),range=railHeightRangeMm(p.pieces[0]);
  const value=hanging==='long'?1700:1200,custom=edit(p,{railHeightMm:value}),part=custom.pieces[0],plan=interiorPlan(part);
  assert.deepEqual(validate(custom),[]);assert.equal(railHeightFor(part),value);assert.equal(plan.rails[0].y,value);assert.deepEqual(plan.boxes,base.boxes);
  assert.equal(plan.rails[0].diameter,25);assert.equal(plan.rails[0].w,base.rails[0].w);
  assert.ok(value-12.5-range.lowerMm>=(hanging==='long'?1500:900));assert.ok(range.upperMm-value-12.5>=50);
  const faces=geometry(custom,null,.58).filter(f=>f.id==='ward'&&f.part==='hanging-rail'),ys=faces.flatMap(f=>f.vs.map(v=>v[1]));
  assert.ok(ys.length);assert.ok(Math.abs(Math.min(...ys)-(value-12.5))<1e-5);assert.ok(Math.abs(Math.max(...ys)-(value+12.5))<1e-5);
  assert.equal(estimate(custom).total,estimate(p).total);assert.ok(hasUnquotedOptions(estimate(custom)));
  const b=bom(custom);assert.equal(b.pieces[0].railEnvelope.y,value);assert.equal(b.pieces[0].railEnvelope.visualOnly,true);assert.deepEqual(b.panels,bom(p).panels);
  const light=lightingPlan(part);assert.ok(light?.segments.length);
  const styling=wardrobeStylingPlan(part);assert.ok(styling.garments.length>0);assert.ok(styling.garments.every(g=>g.railY===value&&g.railY-g.length-115>=g.floorY&&g.railY+24<=g.ceilY));
  assert.deepEqual(edit(custom,{railHeightMm:null}),p);assert.equal(JSON.stringify(p),old);
 }
});
test('strict integer bounds, actual drawer bank and shelf underside, incompatible no-hanging/resize rejection and explicit reset',()=>{
 const p=add(),range=railHeightRangeMm(p.pieces[0]),old=JSON.stringify(p);
 assert.deepEqual(range,{min:1531,max:1737,value:1531,lowerMm:18,upperMm:1800});
 for(const x of [range.min-1,range.max+1,1700.5,'1700',NaN])assert.throws(()=>edit(p,{railHeightMm:x}));
 assert.deepEqual(edit(p,{railHeightMm:range.value}),p); // automatic default is canonical absence
 const custom=edit(p,{railHeightMm:1700});assert.throws(()=>edit(custom,{shelfHeightsMm:[1650,2100]}));assert.throws(()=>edit(custom,{interior:{hanging:'none'}}));
 assert.doesNotThrow(()=>edit(custom,{interior:{hanging:'none'},railHeightMm:null}));
 assert.throws(()=>applyEdit(newProject('custom'),{op:'add',piece:{type:'base',x:0,z:0,railHeightMm:500}}));
 const drawers=add(0,'short',{interior:{front:'hinged',shelves:2,drawers:2,hanging:'short',panelMm:18},shelfHeightsMm:[1750,2200]});
 const dr=railHeightRangeMm(drawers.pieces[0]);assert.equal(dr.lowerMm,498);assert.equal(dr.min,1411);assert.equal(dr.upperMm,1750);
 assert.throws(()=>edit(drawers,{railHeightMm:1000}));assert.doesNotThrow(()=>edit(drawers,{railHeightMm:1650}));
 assert.equal(JSON.stringify(p),old);assert.deepEqual(validate(JSON.parse(JSON.stringify(custom))),[]);
 assert.equal(duplicateComponent(custom,'ward','copy').pieces[1].railHeightMm,1700);
});
test('exact rail placement preliminary technical envelope and quote scope, drawing notes, legacy no new file',()=>{
 const p=add(),custom=edit(p,{railHeightMm:1700}),q=buildProjectsQuote(custom,7000),r=reviewProject(custom,7000),pkg=buildTechnicalPackage(custom),files=new Map(pkg.files.map(x=>[x.name,x.text]));
 assert.equal(q.total,buildProjectsQuote(p,7000).total);assert.equal(q.scopeIncomplete,true);assert.equal(q.budget.fullStatus,'unknown');assert.equal(q.lines[0].railHeightMm,1700);
 assert.deepEqual(q.lines[0].unquotedOptions.find(x=>x.reason==='CUSTOM_RAIL_POSITION_SUPPORT_UNQUOTED'),{id:'ward',type:'wardrobe',railHeightMm:1700,reason:'CUSTOM_RAIL_POSITION_SUPPORT_UNQUOTED'});
 assert.ok(r.checks.some(x=>x.code==='UNQUOTED_RAIL_POSITION'));assert.ok(r.checks.some(x=>x.code==='BUDGET_INCOMPLETE'));
 assert.match(files.get('rail-envelopes.csv'),/"ward","hanging-rail","1700","0","4","1156","25"/);assert.match(files.get('README.txt'),/visual-only placement intent/);
 assert.equal(buildTechnicalPackage(p).files.some(x=>x.name==='rail-envelopes.csv'),false);
 assert.match(buildComponentDrawing(custom,'ward',{view:'inside'}).svg,/Rail center from cabinet base \(mm\): 1700/);
});
