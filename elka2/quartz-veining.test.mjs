import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,worktopPlan,estimate,bom,validate} from './model.mjs';
import {geometry,detailGeometry} from './render.mjs';
import {quartzVeinSample,quartzSlabUV,quartzSlabParts} from './pbr.mjs';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
test('quartz mineral appearance is periodic, restrained, bounded and deterministic',()=>{
 let dark=0,warm=0,total=0,roughMin=255,roughMax=0,min=255,max=0;
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){
  const u=x/128,v=y/128,s=quartzVeinSample(u,v,239),p=quartzVeinSample(u+1,v-1,239);assert.deepEqual(s,quartzVeinSample(u,v,239));
  s.rgb.forEach((n,k)=>{close(n,p.rgb[k]);assert.ok(n>=188&&n<=255);min=Math.min(min,n);max=Math.max(max,n);});close(s.roughness,p.roughness);assert.ok(s.roughness>=188&&s.roughness<=235);
  if(s.rgb[1]<225)dark++;if(s.rgb[0]-s.rgb[2]>2)warm++;total++;roughMin=Math.min(roughMin,s.roughness);roughMax=Math.max(roughMax,s.roughness);
 }
 assert.ok(dark/total>.01&&dark/total<.16,'restrained veins cover limited area');assert.ok(warm/total>.02&&warm/total<.25);assert.ok(max-min>20&&max-min<45);assert.ok(roughMax-roughMin>10);
 console.log('Quartz conceptual luma spread',min,max,'dark fraction',dark/total,'warm fraction',warm/total,'roughness range',roughMin,roughMax);
});
test('canonical sink/hob quartz cutout segments share exact physical local UV and seam at rotated edge; no geometry mutation',()=>{
 let checks=0;
 for(const type of ['sink','hob-base','base','island'])for(const thicknessMm of [20,30,40])for(const rotation of [0,90,180,270]){
  const q=applyEdit(newProject('custom'),{op:'add',piece:{id:'slab',type,x:1500,z:1200,rotation,finish:'oak',worktop:{material:'quartz',thicknessMm}}});
  assert.deepEqual(validate(q),[]);const p=q.pieces[0],before=JSON.stringify([q,estimate(q),bom(q)]),wp=worktopPlan(p),parts=quartzSlabParts(q).get(p.id),g=geometry(q,null,.58),f=g.filter(f=>f.id===p.id&&parts.has(f.part));assert.equal(f.length,wp.boxes.length*6);assert.equal(parts.size,wp.boxes.length);
  const a=rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a),tx=p.x+(rotation%180?p.d:p.w)/2,tz=p.z+(rotation%180?p.w:p.d)/2,world=([x,y,z])=>[tx+x*c+z*s,y,tz-x*s+z*c],base=quartzSlabUV(p,{n:[0,1,0]},world([0,p.h,0]));
  for(const face of f.filter(f=>f.n[1]>.9))for(const v of face.vs){const dx=v[0]-tx,dz=v[2]-tz,uv=quartzSlabUV(p,face,v);close(uv[0]-base[0],(dx*c-dz*s)/2200);close(uv[1]-base[1],(dx*s+dz*c)/2200);}
  const topIds=new Map();for(const face of f)for(const v of face.vs)if(Math.abs(v[1]-p.h)<1e-6){const id=v.map(x=>Math.round(x*1000)).join(',');const uv=quartzSlabUV(p,face,v);if(topIds.has(id))uv.forEach((u,i)=>close(u,topIds.get(id)[i]));else topIds.set(id,uv);checks++;}
  assert.deepEqual(detailGeometry(q,{focusId:p.id}).faces,g.filter(f=>f.id===p.id));
  assert.equal(JSON.stringify([q,estimate(q),bom(q)]),before);
 }
 assert.ok(checks>1000);
 for(const material of ['laminate','granite']){const q=applyEdit(newProject('custom'),{op:'add',piece:{id:'slab',type:'sink',x:1500,z:1200,finish:'oak',worktop:{material,thicknessMm:30}}});assert.equal(quartzSlabParts(q).size,0);}
 console.log('Actual canonical quartz top/edge vertex checks',checks);
});
