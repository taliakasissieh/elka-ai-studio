import {claddingFixturePosition} from './cladding-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG,newProject,applyEdit,bounds,estimate,bom,interiorPlan} from './model.mjs';
import {detailGeometry} from './render.mjs';
import {buildComponentDrawing,supportsComponentInteriorDrawing} from './component-drawing.mjs';
const add=(type,rotation=0,fields={})=>{const p=newProject('custom');return applyEdit(p,{op:'add',piece:{id:'unit',type,...(['wall-cladding','floating-media'].includes(type)?claddingFixturePosition(p.room,rotation,1000,type==='floating-media'?450:40):{x:1000,z:1000}),rotation,finish:'oak',...fields}});};
test('all 34 actual editable types, all cardinal rotations, orthographic model face projection and exact editable envelopes',()=>{
 for(const c of CATALOG){
  let baseline;
  for(const rotation of [0,90,180,270]){
   const p=add(c.type,rotation),before=JSON.stringify(p),q=estimate(p),b=bom(p),result=buildComponentDrawing(p,'unit');
   assert.deepEqual(result.dimensions,{w:c.w,d:c.d,h:c.h});assert.equal(result.preliminary,true);assert.equal(result.nativeImportVerified,false);
   assert.deepEqual(result.views.map(v=>[v.name,v.widthMm,v.heightMm]),[['front',c.w,c.h],['side',c.d,c.h],['top',c.w,c.d]]);
   assert.match(result.svg,/PRELIMINARY — NOT FOR PRODUCTION · SCALE TO FIT/);assert.ok(!/<script|<image|https?:\/\/(?!www\.w3\.org\/2000\/svg)/i.test(result.svg));
   const raw=detailGeometry(p,{focusId:'unit'}).faces,actualParts=new Set(raw.map(f=>f.part??null));
   for(const v of result.views){assert.ok(v.faces.length>0);for(const f of v.faces){assert.ok(actualParts.has(f.part));assert.ok(f.points.every(([x,y])=>x>=-1e-4&&x<=v.widthMm+1e-4&&y>=-1e-4&&y<=v.heightMm+1e-4));}}
   // Coordinate inversion produces the same actual local drawing irrespective
   // of room rotation. Ignore color/face ordering only when equal depth ties.
   const shape=result.views.map(v=>v.faces);
   if(!baseline)baseline=shape;else for(const [i,faces] of shape.entries()){
    const remaining=[...baseline[i]];
    assert.equal(faces.length,remaining.length);
    for(const f of faces){const j=remaining.findIndex(g=>f.part===g.part&&Math.abs(f.depthMm-g.depthMm)<.001&&f.points.length===g.points.length&&f.points.every(([x,y],k)=>Math.abs(x-g.points[k][0])<.001&&Math.abs(y-g.points[k][1])<.001));assert.ok(j>=0,c.type+' '+rotation+' '+f.part);remaining.splice(j,1);}
   }
   assert.deepEqual(result.panels,b.panels.filter(x=>x.pieceId==='unit'));
   assert.equal(JSON.stringify(p),before);assert.deepEqual(estimate(p),q);assert.deepEqual(bom(p),b);
  }
 }
});
test('actual custom wardrobe interior shelf underside/18mm projected front and matching preliminary panel schedule all rotations',()=>{
 const heights=[300,700,1300];
 for(const rotation of [0,90,180,270]){
  const p=add('wardrobe',rotation,{interior:{front:'hinged',shelves:3,drawers:0,hanging:'none',panelMm:18},shelfHeightsMm:heights});
  assert.ok(supportsComponentInteriorDrawing(p.pieces[0]));
  const closed=buildComponentDrawing(p,'unit'),inside=buildComponentDrawing(p,'unit',{view:'inside'}),front=inside.views[0];
  assert.ok(closed.views[0].faces.some(f=>/^door-/.test(f.part)));
  assert.ok(!front.faces.some(f=>/^door-/.test(f.part)));
  assert.deepEqual(inside.shelfHeightsMm,heights);
  for(const [i,y] of heights.entries()){
   const faces=front.faces.filter(f=>f.part==='shelf-'+(i+1)),ys=faces.flatMap(f=>f.points.map(p=>p[1]));
   assert.ok(ys.length>0);assert.equal(Math.min(...ys),p.pieces[0].h-y-18);assert.equal(Math.max(...ys),p.pieces[0].h-y);
   assert.match(inside.svg,new RegExp('data-shelf-underside-mm="'+y+'"'));
  }
  assert.deepEqual(inside.panels.filter(x=>x.part.startsWith('shelf-')).map(x=>[x.elevationMm,x.thickness]),[[300,18],[700,18],[1300,18]]);
  const ar=buildComponentDrawing(p,'unit',{view:'inside',lang:'ar'});assert.match(ar.svg,/غير صالح للتصنيع/);assert.match(ar.svg,/ارتفاعات أسفل الرفوف/);
 }
});
test('wall cabinet elevation is shown separately from component height; invalid/missing/unsupported inner request rejected',()=>{
 const p=add('wall');const r=buildComponentDrawing(p,'unit');assert.equal(r.dimensions.h,720);assert.match(r.svg,/1450 mm/);
 const sofa=add('sofa');assert.equal(supportsComponentInteriorDrawing(sofa.pieces[0]),false);assert.throws(()=>buildComponentDrawing(sofa,'unit',{view:'inside'}));assert.throws(()=>buildComponentDrawing(sofa,'missing'));assert.throws(()=>buildComponentDrawing({},'unit'));
});
