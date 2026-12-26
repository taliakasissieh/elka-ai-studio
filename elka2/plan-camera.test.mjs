import assert from 'node:assert/strict';
import {PLAN_PADDING_MM,PLAN_ZOOM_LEVELS,initialPlanCamera,planCameraViewBox,updatePlanCamera} from './plan-camera.mjs';
const eps=1e-8;
assert.equal(PLAN_PADDING_MM,260);assert.deepEqual(PLAN_ZOOM_LEVELS,[1,1.5,2,3,4]);
let cases=0;
const eq=(a,b)=>assert.ok(Math.abs(a-b)<eps,a+' != '+b);
function verify(room,camera){const [x,z,w,d]=planCameraViewBox(room,camera),width=room.w+520,depth=room.d+520;
 assert.ok([x,z,w,d].every(Number.isFinite));eq(w,width/camera.zoom);eq(d,depth/camera.zoom);eq(w/d,width/depth);
 assert.ok(x>=-260-eps&&z>=-260-eps&&x+w<=room.w+260+eps&&z+d<=room.d+260+eps);
 if(camera.zoom===1)assert.deepEqual([x,z,w,d],[-260,-260,width,depth]);
 return [x,z,w,d];
}
for(const [w,d] of [[5000,4000],[1000,1000],[1000,20000],[20000,1000],[20000,20000],[3333,1777]]){
 const room={w,d,h:2700,features:[{id:'door',wall:'north',widthMm:900}]},snapshot=JSON.stringify(room),initial=initialPlanCamera(room);assert.deepEqual(initial,{zoom:1,cx:w/2,cz:d/2});verify(room,initial);
 for(const zoom of PLAN_ZOOM_LEVELS){
  let camera=updatePlanCamera(room,initial,{type:'zoom',zoom});eq(camera.cx,w/2);eq(camera.cz,d/2);const initialView=verify(room,camera);
  for(const direction of ['left','right','up','down']){
   const before=JSON.stringify(camera),next=updatePlanCamera(room,camera,{type:'pan',direction,fraction:.20}),view=verify(room,next);assert.equal(JSON.stringify(camera),before);
   if(zoom>1){if(direction==='left')assert.ok(view[0]<initialView[0]);if(direction==='right')assert.ok(view[0]>initialView[0]);if(direction==='up')assert.ok(view[1]<initialView[1]);if(direction==='down')assert.ok(view[1]>initialView[1]);}
   // Pan indefinitely until each edge is reached; no virtual space beyond
   // the full original padded fit can become visible.
   let clamped=next;for(let i=0;i<30;i++)clamped=updatePlanCamera(room,clamped,{type:'pan',direction,fraction:.24});
   const box=verify(room,clamped);
   if(direction==='left')eq(box[0],-260);if(direction==='right')eq(box[0]+box[2],w+260);
   if(direction==='up')eq(box[1],-260);if(direction==='down')eq(box[1]+box[3],d+260);
   const still=updatePlanCamera(room,clamped,{type:'pan',direction});assert.deepEqual(still,clamped);cases++;
  }
  // Actual rotated footprint is provided by the caller. Test an explicit
  // non-square footprint and exact center across both model axes.
  const fw=Math.min(350,w/3),fd=Math.min(800,d/3),bounds={x:w/2-fw/2,z:d/2-fd/2,w:fw,d:fd};
  const centered=updatePlanCamera(room,camera,{type:'center',bounds});eq(centered.cx,w/2);eq(centered.cz,d/2);verify(room,centered);
  const corner=updatePlanCamera(room,camera,{type:'center',bounds:{x:w-fw,z:d-fd,w:fw,d:fd},zoom:4}),box=verify(room,corner);
  assert.ok(box[0]+box[2]/2<=w-fw/2+eps&&box[1]+box[3]/2<=d-fd/2+eps,'selected center clamped only as needed');
  const fitted=updatePlanCamera(room,corner,{type:'fit'});assert.deepEqual(fitted,initial);verify(room,fitted);cases+=3;
 }
 assert.equal(JSON.stringify(room),snapshot,'Room/features are untouched');
}
const room={w:5000,d:4000},initial=initialPlanCamera(room),zoom=updatePlanCamera(room,initial,{type:'zoom',zoom:3}),center=updatePlanCamera(room,zoom,{type:'center',bounds:{x:1300,z:900,w:350,d:800}});
assert.deepEqual(center,{zoom:3,cx:1475,cz:1300});const zoomed=updatePlanCamera(room,center,{type:'zoom',zoom:4});assert.deepEqual(zoomed,{zoom:4,cx:1475,cz:1300});
const moved=updatePlanCamera(room,zoomed,{type:'pan',direction:'down'});eq(moved.cz,1300+(room.d+520)/4*.24);eq(moved.cx,1475);
verify({w:1000,d:1000},updatePlanCamera({w:1000,d:1000},moved,{type:'zoom',zoom:4}));
for(const bad of [null,{w:0,d:1000},{w:1000,d:Infinity},{w:1000.5,d:2000},{w:Number.MAX_SAFE_INTEGER,d:1000}])assert.throws(()=>initialPlanCamera(bad));
for(const bad of [null,{zoom:2,cx:NaN,cz:10},{zoom:0,cx:10,cz:10},{zoom:'2',cx:10,cz:10}])assert.throws(()=>planCameraViewBox(room,bad));
for(const bad of [null,{type:'zoom',zoom:2.1},{type:'pan',direction:'south'},{type:'pan',direction:'right',fraction:0},{type:'pan',direction:'left',fraction:Infinity},{type:'center',bounds:{x:-1,z:0,w:200,d:200}},{type:'center',bounds:{x:4900,z:0,w:200,d:200}},{type:'center',bounds:{x:0,z:0,w:0,d:200}},{type:'center',bounds:{x:0,z:0,w:200,d:200},zoom:9},{type:'unknown'}])assert.throws(()=>updatePlanCamera(room,initial,bad));
console.log('PASS',cases,'bounded zoom/pan/center/fit cases, extreme aspect/room sizes, all invalid values rejected, view-only immutable room and camera');
