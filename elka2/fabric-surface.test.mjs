import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,bom,validate} from './model.mjs';
import {geometry,detailGeometry} from './render.mjs';
import {fabricSurfacePlan,fabricSurfaceUV} from './pbr.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} differs from ${b}`);
test('actual furniture fabric receives bounded fine weave/sheen, no priced/optional geometry changes',()=>{
 let faces=0,pieces=0;
 for(const type of ['bed','sofa','sectional','lounge-chair','chair','bench'])for(const rotation of [0,90,180,270])for(const profile of ['standard','linen-charcoal','boucle-taupe']){
  if(!['sofa','sectional','lounge-chair'].includes(type)&&profile!=='standard')continue;
  const q=applyEdit(applyEdit(newProject('custom'),{op:'room',patch:{w:6000,d:6000,h:3000}}),{op:'add',piece:{id:'furn',type,x:1200,z:1200,rotation,finish:'charcoal',...(profile!=='standard'?{upholsteryProfile:profile}:{})}});
  assert.deepEqual(validate(q),[]);const snap=JSON.stringify([q,estimate(q),bom(q)]),furn=q.pieces[0],g=geometry(q,null,.58,{styledFurniture:true}),f=g.filter(f=>f.id===furn.id),selected=f.filter(f=>fabricSurfacePlan(furn,f));assert.ok(selected.length>0);
  for(const v of selected){const plan=fabricSurfacePlan(furn,v);assert.ok(['linen','boucle'].includes(plan.texture));assert.ok(plan.density>=6&&plan.density<=10&&plan.roughness>=.85&&plan.roughness<=.95&&plan.bumpScale<.001&&plan.sheen>0&&plan.sheen<.8&&plan.sheenRoughness>.65&&plan.sheenRoughness<.9);if(profile!=='standard')assert.equal(plan.texture,profile.startsWith('boucle')?'boucle':'linen');for(const p of v.vs)assert.ok(fabricSurfaceUV(furn,v,p,plan.density).every(Number.isFinite));faces++;}
  for(const v of g.filter(v=>v.material!==4||v.id==null||/^(bed-bedding-|bed-mattress$|sofa-styling-|wardrobe-style-)/.test(v.part||'')))assert.equal(fabricSurfacePlan(v.id===furn.id?furn:null,v),null);
  assert.equal(JSON.stringify([q,estimate(q),bom(q)]),snap);assert.deepEqual(detailGeometry(q,{focusId:furn.id}).faces,geometry(q,null,.58,{focusId:furn.id,styledFurniture:false}));pieces++;
 }
 assert.ok(faces>10000&&pieces===48);console.log('Actual upholstery pieces',pieces,'fabric faces',faces);
});
test('fabric physical local UV scale survives all exact cardinal rotations and translation',()=>{
 for(const rotation of [0,90,180,270]){
  const p={id:'x',type:'bed',w:1900,d:2100,h:1100,x:450,z:700,rotation},a=rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a),tx=p.x+(rotation%180?p.d:p.w)/2,tz=p.z+(rotation%180?p.w:p.d)/2,world=([x,y,z])=>[tx+x*c+z*s,y,tz-x*s+z*c];
  const front={material:4,n:[s,0,c],part:'bed-headboard-channel-0'},plan=fabricSurfacePlan(p,front),uv=fabricSurfaceUV(p,front,world([100,200,0]),plan.density);near(uv[0],.1*plan.density);near(uv[1],.2*plan.density);
  const top={material:4,n:[0,1,0],part:'bed-upholstered-base'},t=fabricSurfaceUV(p,top,world([100,200,150]),plan.density);near(t[0],.1*plan.density);near(t[1],.15*plan.density);
 }
});
