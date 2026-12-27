import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,bounds,estimate,validate} from './model.mjs';import {proposeMeasuredCopy} from './measured-copy.mjs';
test('exact measured clone all 4 physical edges rotated with configuration preserved, no input mutation',()=>{
 let p=newProject('custom');
 p=applyEdit(p,{op:'add',piece:{id:'ward',type:'wardrobe',x:2200,z:1500,rotation:90,w:1200,d:600,h:2400,finish:'oak',interior:{front:'open',shelves:2,drawers:0,hanging:'none',panelMm:18},shelfHeightsMm:[300,1000],lighting:'vertical-led'}});
 const source=p.pieces[0],b=bounds(source),before=JSON.stringify(p);
 for(const [direction,x,z]of [['north',2200,1500-b.d-80],['south',2200,1500+b.d+80],['east',2200+b.w+80,1500],['west',2200-b.w-80,1500]]){
  const r=proposeMeasuredCopy(p,'ward','new',{direction,gapMm:80});assert.ok(r.valid,direction);assert.deepEqual(r.copy,{...source,id:'new',x,z});assert.deepEqual(r.nextProject.pieces,[source,r.copy]);assert.equal(r.beforeJOD,estimate(p).total);assert.equal(r.afterJOD,estimate(r.nextProject).total);assert.equal(r.deltaJOD,Math.round((r.afterJOD-r.beforeJOD)*100)/100);assert.equal(r.quoteIncomplete,true);assert.deepEqual(validate(r.nextProject),[]);
 }
 assert.equal(JSON.stringify(p),before);
 assert.equal(proposeMeasuredCopy(p,'ward','ward',{direction:'east',gapMm:0}).reason,'DUPLICATE_ID');
 assert.equal(proposeMeasuredCopy(p,'ward','new',{direction:'east',gapMm:1001}).valid,false);
});
test('exact collision, wall, notch and measured door reserve blocked; no alternative placement or source changes',()=>{
 const p0=applyEdit(newProject('custom'),{op:'room',patch:{notch:{corner:'north-west',w:1200,d:1200},features:[{id:'door',type:'door',wall:'south',offsetMm:2000,widthMm:900,sillMm:0,heightMm:2100}]}});
 let p=applyEdit(p0,{op:'add',piece:{id:'chair',type:'chair',x:1300,z:0,finish:'oak'}});
 const old=JSON.stringify(p);
 assert.equal(proposeMeasuredCopy(p,'chair','copy',{direction:'north',gapMm:0}).valid,false);
 assert.equal(proposeMeasuredCopy(p,'chair','copy',{direction:'west',gapMm:0}).valid,false);
 p=applyEdit(p,{op:'add',piece:{id:'blocker',type:'chair',x:1800,z:0,finish:'oak'}});
 assert.equal(proposeMeasuredCopy(p,'chair','copy',{direction:'east',gapMm:0}).valid,false);
 const q=applyEdit(p0,{op:'add',piece:{id:'seat',type:'chair',x:2000,z:2550,finish:'oak'}});
 assert.equal(proposeMeasuredCopy(q,'seat','copy',{direction:'south',gapMm:0}).valid,false);
 assert.notEqual(JSON.stringify(p),old);
});
test('copy preview includes actual furnishing scope even when every component has a demo reference',()=>{
 let p={...newProject('custom'),kind:'office'};
 p=applyEdit(p,{op:'add',piece:{id:'chair',type:'chair',x:100,z:100,finish:'oak'}});
 const r=proposeMeasuredCopy(p,'chair','new',{direction:'east',gapMm:10});
 assert.equal(r.valid,true);assert.equal(r.quoteIncomplete,true);
});
