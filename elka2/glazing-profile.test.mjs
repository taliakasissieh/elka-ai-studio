import {claddingFixturePosition} from './cladding-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {INTERIOR_TYPES,GLAZING_PROFILES,glazingProfileFor,glazingProfilePlan,interiorFor,interiorPlan,newProject,applyEdit,duplicateComponent,validate,bounds,estimate,bom,hasUnquotedOptions} from './model.mjs';
import {reviewProject} from './review.mjs';
const empty=()=>({...newProject('custom'),room:{w:8000,d:8000,h:3500},pieces:[]});
const add=(p,piece)=>applyEdit(p,{op:'add',piece});
const patch=(p,id,value)=>applyEdit(p,{op:'update',id,patch:{glazingProfile:value}});
test('effective glass only; actual glass panels, dimensions and numeric estimate identical for manual appearance',()=>{
 for(const type of INTERIOR_TYPES.filter(t=>!['shoe-storage','blind-corner-base','room-divider'].includes(t)))for(const rotation of [0,90,180,270])for(const profile of ['bronze-smoked','soft-frosted']){
  const room=empty(),p=add(room,{id:'g',type,...(type==='floating-media'?claddingFixturePosition(room.room,rotation,1000,450):{x:1000,z:1000}),rotation,interior:{front:'glass',shelves:0,drawers:0,hanging:'none',panelMm:18}}),before=JSON.stringify([p,estimate(p),bom(p)]),q=patch(p,'g',profile),c=q.pieces[0],plan=glazingProfilePlan(c);
  assert.equal(glazingProfileFor(p.pieces[0]),'standard');assert.equal(glazingProfileFor(c),profile);const {color,treatment,roughness,opacity}=GLAZING_PROFILES[profile];assert.deepEqual(plan,{profile,color,treatment,roughness,opacity,visualOnly:true});
  assert.deepEqual(interiorFor(c),interiorFor(p.pieces[0]));assert.deepEqual(interiorPlan(c),interiorPlan(p.pieces[0]));assert.deepEqual(bounds(c),bounds(p.pieces[0]));assert.deepEqual({...c,glazingProfile:undefined},{...p.pieces[0],glazingProfile:undefined});
  const a=estimate(p),b=estimate(q);assert.equal(a.total,b.total);assert.equal(a.items[0].amount,b.items[0].amount);assert.deepEqual(b.unquotedGlazingProfiles,[{id:'g',type,glazingProfile:profile,reason:'GLAZING_PROFILE_CONFIGURATION_UNQUOTED'}]);assert.equal(b.items[0].glazingProfilePriceStatus,'unquoted-glazing-profile');assert.equal(hasUnquotedOptions(b),true);
  const orig=bom(p),parts=bom(q);assert.deepEqual(parts.panels,orig.panels);assert.deepEqual({...parts.pieces[0],glazingProfile:undefined},{...orig.pieces[0],glazingProfile:undefined});assert.deepEqual(parts.pieces[0].glazingProfile,plan);assert.equal(parts.nativeImportVerified,false);assert.equal(parts.status,'PRELIMINARY_NOT_FOR_PRODUCTION');assert.ok(parts.issues.some(x=>x.code==='GLAZING_PROFILE_CONFIGURATION_TEMPLATE_REQUIRED'));assert.ok(parts.issues.some(x=>x.code==='GLASS_TEMPLATE_REQUIRED'));
  assert.deepEqual(validate(JSON.parse(JSON.stringify(q))),[]);assert.equal(JSON.stringify([p,estimate(p),bom(p)]),before);assert.deepEqual(patch(q,'g','standard'),p);assert.deepEqual(estimate(patch(q,'g','standard')),a);assert.deepEqual(bom(patch(q,'g','standard')),orig);
 }
});
test('effective default display glass, explicit standard saved compatible and normalization, no hidden incompatible profile',()=>{
 const p=add(empty(),{id:'g',type:'display',x:1000,z:1000}),a=add(empty(),{id:'g',type:'display',x:1000,z:1000,glazingProfile:'standard'});assert.ok(!Object.hasOwn(a.pieces[0],'glazingProfile'));assert.equal(glazingProfileFor(p.pieces[0]),'standard');
 const saved={...p,pieces:[{...p.pieces[0],glazingProfile:'standard'}]};assert.deepEqual(validate(saved),[]);assert.deepEqual(estimate(saved),estimate(p));assert.deepEqual(bom(saved),bom(p));assert.deepEqual(glazingProfilePlan(saved.pieces[0]),{profile:'standard',color:null,treatment:null,roughness:null,opacity:null,visualOnly:true});
 for(const v of ['smoked','clear','mirror',null,1,true,{},undefined])assert.throws(()=>patch(p,'g',v),/glazing profile/);
 for(const front of ['hinged','open','sliding','sliding-mirror']){
  let q=add(empty(),{id:'w',type:'wardrobe',x:1000,z:1000,w:1200,h:2400,d:600,interior:{front:'glass',shelves:2,drawers:0,hanging:'long',panelMm:18},glazingProfile:'soft-frosted'}),before=JSON.stringify(q);
  assert.throws(()=>applyEdit(q,{op:'update',id:'w',patch:{interior:{front}}}),/glazing profile/);
  assert.throws(()=>applyEdit(q,{op:'update',id:'w',patch:{interior:{front},glazingProfile:'bronze-smoked'}}),/glazing profile/);
  assert.equal(JSON.stringify(q),before);
  q=applyEdit(q,{op:'update',id:'w',patch:{interior:{front},glazingProfile:'standard'}});assert.equal(interiorFor(q.pieces[0]).front,front);assert.ok(!Object.hasOwn(q.pieces[0],'glazingProfile'));assert.equal(glazingProfileFor(q.pieces[0]),null);assert.equal(glazingProfilePlan(q.pieces[0]),null);assert.equal(estimate(q).unquotedGlazingProfiles,undefined);
 }
 for(const type of ['sofa','chair','desk','bed','shelving','base','shoe-storage']){const q=add(empty(),{id:'x',type,x:1000,z:1000});assert.equal(glazingProfileFor(q.pieces[0]),null);for(const v of ['standard','bronze-smoked']){assert.throws(()=>patch(q,'x',v),/glazing profile/);assert.throws(()=>add(empty(),{id:'x',type,x:1000,z:1000,glazingProfile:v}),/glazing profile/);}}
});
test('atomic enter glass + profile, clone, resize/rotate/move and saved explicit standard transition',()=>{
 const p=add(empty(),{id:'g',type:'wardrobe',x:1000,z:1000,w:1200,h:2400,d:600}),q=applyEdit(p,{op:'update',id:'g',patch:{interior:{front:'glass'},glazingProfile:'soft-frosted'}});assert.equal(glazingProfileFor(q.pieces[0]),'soft-frosted');
 const duplicate=duplicateComponent(q,'g','copy');assert.equal(duplicate.pieces[1].glazingProfile,'soft-frosted');assert.deepEqual(estimate(duplicate).unquotedGlazingProfiles.map(x=>x.id),['g','copy']);
 const r=applyEdit(q,{op:'update',id:'g',patch:{x:1400,z:1800,w:1400,h:2500,rotation:90,finish:'oak'}});assert.equal(r.pieces[0].glazingProfile,'soft-frosted');assert.equal(interiorFor(r.pieces[0]).front,'glass');assert.deepEqual(bom(r).pieces[0].position,{x:1400,z:1800,y:0});assert.throws(()=>applyEdit(r,{op:'update',id:'g',patch:{w:199}}),/dimensions/);
 const std={...q,pieces:[{...q.pieces[0],glazingProfile:'standard'}]};assert.deepEqual(validate(std),[]);assert.throws(()=>applyEdit(std,{op:'update',id:'g',patch:{interior:{front:'open'}}}),/glazing profile/);assert.ok(!Object.hasOwn(applyEdit(std,{op:'update',id:'g',patch:{interior:{front:'open'},glazingProfile:'standard'}}).pieces[0],'glazingProfile'));
});
test('glazing budget incomplete, combined lighting and upholstery/sectional/table option arrays intact',()=>{
 let p=add(empty(),{id:'g',type:'display',x:0,z:0,glazingProfile:'soft-frosted',lighting:'vertical-led'});let r=reviewProject(p,10000);assert.ok(r.checks.some(c=>c.code==='UNQUOTED_GLAZING_PROFILE'));assert.ok(r.checks.some(c=>c.code==='BUDGET_INCOMPLETE'&&c.completePrice===false));assert.ok(!r.checks.some(c=>c.code==='BUDGET_WITHIN'));assert.ok(reviewProject(p,1).checks.some(c=>c.code==='BUDGET_OVER'&&c.completePrice===false));
 p=add(p,{id:'s',type:'sectional',x:4000,z:1000,sectionalHand:'right',upholsteryProfile:'boucle-taupe'});p=add(p,{id:'t',type:'coffee-table',x:5000,z:5000,tableProfile:'rounded'});p=add(p,{id:'w',type:'wardrobe',x:0,z:5000,w:1200,d:600,h:2400,interior:{front:'sliding-mirror',shelves:2,drawers:0,hanging:'long',panelMm:18}});
 const q=estimate(p);for(const key of ['unquotedGlazingProfiles','unquotedLighting','unquotedSectionalHands','unquotedUpholsteryProfiles','unquotedTableProfiles','unquotedFronts'])assert.equal(q[key].length,1,key);assert.equal(hasUnquotedOptions(q),true);assert.ok(reviewProject(p,20000).checks.some(c=>c.code==='BUDGET_INCOMPLETE'));
});
