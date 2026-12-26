import assert from 'node:assert/strict';
import {geometry,detailGeometry} from './render.mjs';
import {photographicCameraPose,photographicViewInfo} from './pbr.mjs';
import {validate,estimate,bom} from './model.mjs';
import {planOptions} from './planner.mjs';
const base=planOptions({kind:'living',style:'luxury',w:5000,d:4200,h:2700,budget:10000}).find(o=>o.id==='media').project,plain=structuredClone(base),col={id:'pillar',x:4100,z:2800,w:350,d:350};
const withColumns=(project,columns)=>({...structuredClone(project),room:{...structuredClone(project.room),columns}});
const q=withColumns(base,[col]),before=JSON.stringify([q,estimate(q),bom(q)]),same=JSON.stringify([base,estimate(base),bom(base)]);assert.deepEqual(validate(q),[]);
let faces=0,cameras=0;
for(const az of [0,.58,Math.PI/2,Math.PI,Math.PI*1.5])for(const fullWalls of [false,true]){
 const a=geometry(base,null,az,{fullWalls}),b=geometry(q,null,az,{fullWalls}),columns=b.filter(f=>f.part==='site-column-pillar');
 assert.equal(columns.length,6);assert.deepEqual(a,b.filter(f=>f.part!=='site-column-pillar'));assert.ok(columns.every(f=>f.id===null&&f.material===7&&Math.hypot(...f.n)===1));
 const vs=columns.flatMap(f=>f.vs);for(const [axis,min,max] of [[0,col.x,col.x+col.w],[1,0,q.room.h],[2,col.z,col.z+col.d]]){assert.equal(Math.min(...vs.map(v=>v[axis])),min);assert.equal(Math.max(...vs.map(v=>v[axis])),max);}
 assert.deepEqual(geometry(withColumns(base,[]),null,az,{fullWalls}),a);faces+=columns.length;
}
for(const p of base.pieces)assert.deepEqual(detailGeometry(base,{focusId:p.id}),detailGeometry(q,{focusId:p.id}));
assert.deepEqual(estimate(q),estimate(base));const aBom=bom(base),bBom=bom(q);assert.deepEqual(aBom.panels,bBom.panels);assert.deepEqual(aBom.pieces,bBom.pieces);
const clear=(pose,project)=>{for(const c of project.room.columns||[]){const [x,y,z]=pose.position;assert.ok(x<=c.x/1000-.16+1e-8||x>=(c.x+c.w)/1000+.16-1e-8||z<=c.z/1000-.16+1e-8||z>=(c.z+c.d)/1000+.16-1e-8,'camera outside actual column with clearance');}};
for(const [width,height]of [[840,560],[880,560],[1400,900]])for(const seatingFocus of [false,true]){
 const opts={width,height,seatingFocus},p=photographicCameraPose(q,opts),info=photographicViewInfo(q,opts),old=photographicCameraPose(base,opts);assert.deepEqual(old,photographicCameraPose(withColumns(base,[]),opts));clear(p,q);assert.equal(info.inside,p.inside);
 if(seatingFocus){assert.ok(p.seatingFocus);assert.notDeepEqual(p.position,old.position);}
 cameras++;
}
// Full-width measured solids hide the actual sofa's front. No special seating
// focus may claim success from rays through these physical site obstacles.
const blocked=withColumns(base,[{id:'c1',x:0,z:1000,w:2500,d:400},{id:'c2',x:2500,z:1000,w:2500,d:400}]);assert.deepEqual(validate(blocked),[]);for(const [width,height]of [[840,560],[1400,900]]){const o={width,height,seatingFocus:true},p=photographicCameraPose(blocked,o);assert.equal(p.seatingFocus,null);assert.deepEqual(p,photographicCameraPose(blocked,{...o,seatingFocus:false}));clear(p,blocked);cameras++;}
const tight={id:'tight',name:'No inside camera',kind:'custom',room:{w:1200,d:1200,h:2700,columns:[{id:'c',x:0,z:0,w:1200,d:900}]},pieces:[]};assert.deepEqual(validate(tight),[]);const impossible=photographicCameraPose(tight,{width:840,height:560});assert.equal(impossible.inside,false);assert.equal(photographicViewInfo(tight,{width:840,height:560}).actualView,'room-cutaway');clear(impossible,tight);cameras++;
assert.equal(JSON.stringify([q,estimate(q),bom(q)]),before);assert.equal(JSON.stringify([base,estimate(base),bom(base)]),same);
console.log('PASS',faces,'exact column faces across room/cutaway angles, all isolated details and furniture unchanged;',cameras,'camera safety/occlusion/default cases incl impossible honest cutaway');
