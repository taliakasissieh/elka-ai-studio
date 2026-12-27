import test from 'node:test';import assert from 'node:assert/strict';
import * as THREE from './vendor/three.module.min.js';
import {measuredWindowShadowPlan,cubicShadowWeights,measuredWindowShadowChunk,returnWindowLightFrame} from './pbr.mjs';
import {newProject,estimate,bom} from './model.mjs';
import {geometry} from './render.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
test('16 tap stable cubic shadow filter preserves unchanged shader paths, finite nonnegative continuous weights',()=>{
 const source=THREE.ShaderChunk.shadowmap_pars_fragment,patched=measuredWindowShadowChunk(source);
 assert.equal(THREE.ShaderChunk.shadowmap_pars_fragment,source);assert.ok(patched&&patched!==source);assert.equal(measuredWindowShadowChunk('invalid'),null);
 const mark='#if defined( SHADOWMAP_TYPE_PCF )',next='#elif defined( SHADOWMAP_TYPE_PCF_SOFT )',i=source.indexOf(mark),j=source.indexOf(next,i),a=patched.indexOf(mark),b=patched.indexOf(next,a);
 assert.equal(source.slice(0,i),patched.slice(0,a));assert.equal(source.slice(j),patched.slice(b));assert.equal((patched.slice(a,b).match(/texture2DCompare\(/g)||[]).length,16);
 for(let i=0;i<=1000;i++){const t=i/1000,w=cubicShadowWeights(t);assert.ok(w.every(x=>x>=-1e-10&&x<=1));near(w.reduce((v,x)=>v+x,0),1);}
 const low=cubicShadowWeights(0),high=cubicShadowWeights(1);near(low[3],0);near(high[0],0);for(let i=1;i<4;i++)near(high[i],low[i-1]);
});
test('concept radius from actual aperture and existing world texel scale, no model mutation or invented window',()=>{
 let checks=0;for(const w of [300,900,1600,2400,6000])for(const h of [300,950,1400,2300])for(const span of [2,4,8,15])for(const map of [1024,2048]){
  const f={type:'window',widthMm:w,heightMm:h},p=measuredWindowShadowPlan(f,span,map);assert.equal(p.samples,16);assert.ok(p.radius>=2&&p.radius<=8&&p.softnessMm>=35&&p.softnessMm<=65&&p.stride>=1&&p.stride<=3);near(p.texelMm,2*span*1000/map);checks++;
 }
 assert.equal(checks,160);assert.equal(measuredWindowShadowPlan(null,5,1024),null);assert.equal(measuredWindowShadowPlan({type:'door',widthMm:900,heightMm:2100},5,1024),null);
 const q={...newProject('custom'),room:{w:5000,d:4000,h:2700,notch:{corner:'north-west',w:1800,d:1800},features:[{id:'win',type:'window',wall:'notch-horizontal',offsetMm:200,widthMm:1200,sillMm:900,heightMm:1200}]},pieces:[]},before=JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58,{fullWalls:true})]);const beam=returnWindowLightFrame(q.room,q.room.features[0],[2.5,.675,2]);assert.ok(beam.direction[2]>0);measuredWindowShadowPlan(q.room.features[0],5,1024);assert.equal(JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58,{fullWalls:true})]),before);
});
