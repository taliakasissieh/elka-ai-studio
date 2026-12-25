import assert from 'node:assert/strict';
import {geometry} from './render.mjs';
import {wallSegments,validateRoomFeatures} from './room-features.mjs';
const area=(f,i)=>{const y=f.vs.map(v=>v[1]),u=f.vs.map(v=>v[i]);return(Math.max(...y)-Math.min(...y))*(Math.max(...u)-Math.min(...u));};
const sides=['north','south','west','east'];let cases=0;
for(const wall of sides)for(const [type,width,height,sill]of [['window',650,750,1100],['window',1200,1000,1000],['window',2200,1200,900],['door',900,2100,0]]){
 const f={id:'measured',type,wall,offsetMm:500,widthMm:width,sillMm:sill,heightMm:height},room={w:5000,d:4000,h:2700,features:[f]},project={room,pieces:[]},before=JSON.stringify(project);assert.deepEqual(validateRoomFeatures(room),[]);
 const g=geometry(project,null,.58,{fullWalls:true}),along=['north','south'].includes(wall)?0:2,depth=along===0?2:0,wallLength=along===0?room.w:room.d,otherDepth=along===0?room.d:room.w;
 const wallFaces=g.filter(v=>v.part==='room-wall-'+wall),inner=wallFaces.filter(v=>wall==='north'?v.n[2]===1:wall==='south'?v.n[2]===-1:wall==='west'?v.n[0]===1:v.n[0]===-1);
 assert.equal(inner.reduce((sum,f)=>sum+area(f,along),0),wallLength*room.h-width*height);
 const site=g.filter(v=>v.part?.startsWith('site-'+type+'-'+f.id+'-'));assert.ok(site.length>0);
 for(const q of site){assert.equal(q.id,null);for(const v of q.vs){assert.ok(v[along]>=f.offsetMm-1e-8&&v[along]<=f.offsetMm+width+1e-8);assert.ok(v[1]>=sill-1e-8&&v[1]<=sill+height+1e-8);assert.ok(wall==='north'||wall==='west'?v[depth]>=-71&&v[depth]<=0:v[depth]>=otherDepth&&v[depth]<=otherDepth+71);}}
 if(type==='window'){
  const panes=site.filter(v=>v.material===13),expected=width>=1800?3:width>=900?2:1;
  assert.equal(new Set(panes.map(v=>v.part)).size,expected);assert.equal(panes.length,expected*6);assert.ok(site.some(v=>v.material===6));
 }else{
  assert.equal(new Set(site.map(v=>v.part)).size,3);assert.equal(site.filter(v=>v.material===13).length,0);
  assert.ok(site.every(v=>v.part.includes('jamb-')||v.part.endsWith('-head')),'portal invented leaf or threshold');
 }
 assert.equal(JSON.stringify(project),before);cases++;
}
const room={w:5000,d:4000,h:2700},g=geometry({room,pieces:[]},null,.58,{fullWalls:true});assert.ok(!g.some(f=>f.part?.startsWith('site-')));
console.log('PASS exact measured wall aperture area, one/two/three pane frames and open portals on all 4 walls, frame bounds, no invented openings, no model mutation:',cases);
