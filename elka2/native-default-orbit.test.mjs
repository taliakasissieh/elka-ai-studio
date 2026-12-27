import assert from 'node:assert/strict';
import {defaultNativeOrbit,geometry} from './render.mjs';
import {estimate,bom,validate} from './model.mjs';
import {planOptions} from './planner.mjs';
const base={az:.58,el:.47};
let cases=0;
for(const kind of ['kitchen','wardrobe','dressing','bedroom','dining','office','entryway','living'])for(const option of planOptions({kind,style:'luxury',w:5000,d:4200,h:2700,budget:10000})){
 const p=option.project,state=JSON.stringify([p,estimate(p),bom(p)]),media=p.pieces.find(p=>p.type==='media-wall'),pose=defaultNativeOrbit(p);
 if(kind!=='living'||!media)assert.deepEqual(pose,base);
 else assert.ok(Math.cos(pose.az-media.rotation*Math.PI/180)>=.65);
 assert.equal(pose.el,.47);assert.equal(JSON.stringify([p,estimate(p),bom(p)]),state);assert.deepEqual(validate(p),[]);cases++;
}
for(const rotation of [0,90,180,270]){
 const p={kind:'living',room:{w:5000,d:4200,h:2700},pieces:[{id:'m',type:'media-wall',rotation,w:2800,d:420,h:2500,x:1000,z:1000,finish:'charcoal'}]},before=JSON.stringify(p),a=defaultNativeOrbit(p);
 assert.ok(Math.cos(a.az-rotation*Math.PI/180)>=.65);assert.equal(a.el,.47);assert.deepEqual(defaultNativeOrbit(p),a);
 assert.equal(JSON.stringify(p),before);assert.ok(geometry(p,null,a.az).some(f=>f.id==='m'));cases++;
}
assert.deepEqual(defaultNativeOrbit(null),base);
console.log('PASS',cases,'native initial front-facing media orbit and unchanged non-target categories; no model/geometry/quote mutation');
