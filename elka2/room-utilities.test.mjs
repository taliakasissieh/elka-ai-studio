import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom} from './model.mjs';
import {roomUtilityPosition,validateRoomUtilities,roomUtilityCoverage} from './room-features.mjs';
import {reviewProject} from './review.mjs';
import {geometry} from './render.mjs';
import {buildTechnicalPackage} from './technical-package.mjs';
const pts=[{id:'water-1',type:'water',wall:'north',offsetMm:1500,heightMm:400},{id:'drain-1',type:'drain',wall:'south',offsetMm:1200,heightMm:100},{id:'electric-1',type:'electrical',wall:'west',offsetMm:1400,heightMm:900},{id:'vent-1',type:'ventilation',wall:'east',offsetMm:2100,heightMm:2200}];
test('exact measured cardinal utility coordinates, no obstacle/geometry, quote/BOM changes or invented installation',()=>{
 const p=newProject('laundry'),prior=JSON.stringify(p);
 const next=applyEdit(p,{op:'room',patch:{utilities:pts}});
 assert.deepEqual(validate(next),[]);assert.deepEqual(next.room.utilities,pts);
 assert.deepEqual(pts.map(u=>roomUtilityPosition(next.room,u)),[{x:1500,z:0,y:400},{x:1200,z:2700,y:100},{x:0,z:1400,y:900},{x:3500,z:2100,y:2200}]);
 assert.deepEqual(estimate(next),estimate(p));assert.deepEqual(bom(next),bom(p));assert.deepEqual(geometry(next,null,.58),geometry(p,null,.58));
 // Water behind real sink / furniture is not physical collision.
 assert.ok(reviewProject(next).checks.some(x=>x.code==='MEASURED_UTILITY_POINTS'));
 assert.ok(!reviewProject(next).checks.some(x=>x.code==='SITE_ZONE_COLLISION'));
 assert.equal(JSON.stringify(p),prior);
 const reset=applyEdit(next,{op:'room',patch:{utilities:[]}});assert.deepEqual(reset,p);
 assert.deepEqual(JSON.parse(JSON.stringify(next)),next);
});
test('strict bounded measured points, unique IDs including room/furniture, same world position at corner, resize atomic rejection',()=>{
 const p=newProject('custom'),old=JSON.stringify(p),u={id:'u',type:'water',wall:'north',offsetMm:0,heightMm:0};
 for(const utilities of [null,{},[{}],[{...u,type:'gas'}],[{...u,wall:'ceiling'}],[{...u,offsetMm:5001}],[{...u,heightMm:2701}],[{...u,offsetMm:1.5}],[{...u,hidden:true}],[u,{...u,id:'u2',wall:'west'}],Array.from({length:25},(_,i)=>({...u,id:'u'+i,offsetMm:i}))])assert.throws(()=>applyEdit(p,{op:'room',patch:{utilities}}));
 assert.equal(JSON.stringify(p),old);
 const n=applyEdit(p,{op:'room',patch:{utilities:[{...u,id:'piece-1',offsetMm:4500,heightMm:2600}]}});
 assert.throws(()=>applyEdit(n,{op:'room',patch:{w:4000}}));assert.throws(()=>applyEdit(n,{op:'room',patch:{h:2500}}));
 const add=applyEdit(n,{op:'add',piece:{type:'chair',x:1000,z:1000,finish:'oak'}});assert.notEqual(add.pieces[0].id,'piece-1');
 assert.throws(()=>applyEdit(n,{op:'add',piece:{id:'piece-1',type:'chair',x:1000,z:1000,finish:'oak'}}));
});
test('covered opening and column are advisory measured flags, not fabricated service confirmation; exact ZIP markers',()=>{
 let p=newProject('custom');p=applyEdit(p,{op:'room',patch:{features:[{id:'window',type:'window',wall:'north',offsetMm:1000,widthMm:1000,sillMm:800,heightMm:1200}],columns:[{id:'post',x:0,z:2000,w:300,d:300}],utilities:[{id:'u1',type:'electrical',wall:'north',offsetMm:1500,heightMm:1200},{id:'u2',type:'water',wall:'west',offsetMm:2100,heightMm:500}]}});
 assert.deepEqual(validate(p),[]);
 assert.deepEqual(roomUtilityCoverage(p.room,p.room.utilities[0]),[{id:'window',type:'window'}]);assert.deepEqual(roomUtilityCoverage(p.room,p.room.utilities[1]),[{id:'post',type:'column'}]);
 const r=reviewProject(p);assert.equal(r.checks.filter(x=>x.code==='UTILITY_POINT_COVERED').length,2);assert.equal(r.counts.errors,0);
 const pkg=buildTechnicalPackage(p),files=new Map(pkg.files.map(f=>[f.name,f.text]));
 assert.deepEqual(JSON.parse(files.get('project.json')).project.room.utilities,p.room.utilities);
 assert.match(files.get('room-measurements.csv'),/"utility-electrical","u1","north","1500","0","","","","1500","","1200"/);
 assert.match(files.get('room-measurements.csv'),/"utility-water","u2","west","0","2100","","","","2100","","500"/);
 assert.match(files.get('README.txt'),/not confirmed working services/);
});
