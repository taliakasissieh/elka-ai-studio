import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom} from './model.mjs';
import {geometry,detailGeometry} from './render.mjs';
import {clearGlassReflectionEligible,glassReflectionBlend,sameClearGlassPlane} from './pbr.mjs';
test('clear standard pane eligibility and Fresnel-weighted blend preserve transparent pane/frame bounds',()=>{
 for(let i=0;i<=100;i++){
  const c=i/100,a=.105+.255*(1-c)**3,p=glassReflectionBlend(a,c,1);assert.ok(p.reflection>=.075-1e-9&&p.reflection<=.28+1e-9&&p.opacity>=a&&p.opacity<.6);
  assert.equal(glassReflectionBlend(a,c,0).opacity,a);assert.equal(glassReflectionBlend(.94,c,0).opacity,.94);
  if(i>0)assert.ok(p.reflection<=glassReflectionBlend(a,(i-1)/100,1).reflection+1e-8);
 }
 for(const type of ['wardrobe','display'])for(const rotation of [0,90,180,270]){
  const base=applyEdit(newProject('custom'),{op:'add',piece:{id:'cab',type,x:1200,z:1200,w:600,d:500,h:2000,rotation,finish:'walnut',interior:{front:'glass',shelves:4,drawers:0,hanging:'none',panelMm:18}}});
  assert.deepEqual(validate(base),[]);const p=base.pieces[0],snapshot=JSON.stringify([base,estimate(base),bom(base)]);assert.ok(clearGlassReflectionEligible(p));
  for(const profile of ['bronze-smoked','soft-frosted']){const q=applyEdit(base,{op:'update',id:p.id,patch:{glazingProfile:profile}});assert.equal(clearGlassReflectionEligible(q.pieces[0]),false);}
  const open=applyEdit(base,{op:'update',id:p.id,patch:{interior:{front:'open'}}});assert.equal(clearGlassReflectionEligible(open.pieces[0]),false);
  for(const door of [0,.4,1]){const operations={cab:{door}},g=geometry(base,null,.58,{operations});const panes=g.filter(f=>f.material===5&&f.id==='cab');assert.equal(panes.length,6);assert.deepEqual(detailGeometry(base,{focusId:'cab',operations}).faces,g.filter(f=>f.id==='cab'));assert.equal(JSON.stringify([base,estimate(base),bom(base)]),snapshot);}
 }
});

test('one planar target shares only actually coplanar outward panes, not different tracks or opened angles',()=>{
 const a={normal:[0,0,1],point:[1,1,.5]};assert.equal(sameClearGlassPlane(a,{normal:[0,0,1],point:[2,1,.5]}),true);assert.equal(sameClearGlassPlane(a,{normal:[0,0,1],point:[2,1,.5005]}),true);assert.equal(sameClearGlassPlane(a,{normal:[0,0,1],point:[2,1,.518]}),false);assert.equal(sameClearGlassPlane(a,{normal:[0,0,-1],point:[2,1,.5]}),false);assert.equal(sameClearGlassPlane(a,{normal:[Math.sin(.2),0,Math.cos(.2)],point:[1,1,.5]}),false);
});
