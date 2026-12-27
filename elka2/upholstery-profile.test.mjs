import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,duplicateComponent,UPHOLSTERY_PROFILE_TYPES,UPHOLSTERY_PROFILES,upholsteryProfileFor,upholsteryProfilePlan,sectionalPlan,sectionalPlanFootprints,bounds,estimate,bom,hasUnquotedOptions,validate} from './model.mjs';
import {reviewProject} from './review.mjs';
const empty=()=>({...newProject('custom'),room:{w:8000,d:8000,h:3500},pieces:[]});
const add=(p,piece)=>applyEdit(p,{op:'add',piece});
const patch=(p,id,value)=>applyEdit(p,{op:'update',id,patch:{upholsteryProfile:value}});
test('manual upholstery profile changes only conceptual cloth specification, preserves actual dimensions/price and assembly',()=>{
 for(const type of UPHOLSTERY_PROFILE_TYPES.filter(t=>t!=='platform-bed'))for(const [w,d,h] of [[200,180,150],[200,2500,3000],[3500,180,150],[2200,950,800],[3500,2500,3000]])for(const rotation of [0,90,180,270])for(const profile of ['linen-ivory','boucle-taupe','linen-charcoal']){
 const p=add(empty(),{id:'u',type,x:1000,z:1000,w,d,h,rotation,finish:'walnut',...(type==='sectional'?{sectionalHand:'right'}:{})}),before=JSON.stringify([p,estimate(p),bom(p)]),q=patch(p,'u',profile),c=q.pieces[0];
 assert.equal(upholsteryProfileFor(p.pieces[0]),'standard');assert.equal(upholsteryProfileFor(c),profile);assert.deepEqual(upholsteryProfilePlan(c),{profile,texture:UPHOLSTERY_PROFILES[profile].texture,color:UPHOLSTERY_PROFILES[profile].color,visualOnly:true});
 assert.deepEqual(bounds(c),bounds(p.pieces[0]));assert.deepEqual({...c,upholsteryProfile:undefined},{...p.pieces[0],upholsteryProfile:undefined});
 if(type==='sectional'){assert.deepEqual(sectionalPlan(c),sectionalPlan(p.pieces[0]));assert.deepEqual(sectionalPlanFootprints(c),sectionalPlanFootprints(p.pieces[0]));}
 const a=estimate(p),b=estimate(q);assert.equal(a.total,b.total);assert.equal(a.items[0].amount,b.items[0].amount);assert.deepEqual(a.unquotedSectionalHands,b.unquotedSectionalHands);assert.deepEqual(b.unquotedUpholsteryProfiles,[{id:'u',type,upholsteryProfile:profile,reason:'UPHOLSTERY_PROFILE_CONFIGURATION_UNQUOTED'}]);assert.equal(b.items[0].upholsteryProfilePriceStatus,'unquoted-upholstery-profile');assert.equal(hasUnquotedOptions(b),true);
 const parts=bom(q);assert.equal(parts.panels.length,0);assert.equal(parts.nativeImportVerified,false);assert.equal(parts.status,'PRELIMINARY_NOT_FOR_PRODUCTION');assert.deepEqual(parts.pieces[0].upholsteryProfile,upholsteryProfilePlan(c));assert.ok(parts.issues.some(x=>x.code==='UPHOLSTERY_PROFILE_CONFIGURATION_TEMPLATE_REQUIRED'));assert.ok(parts.issues.some(x=>x.code==='ASSEMBLY_TEMPLATE_REQUIRED'));
 assert.deepEqual(validate(JSON.parse(JSON.stringify(q))),[]);assert.equal(JSON.stringify([p,estimate(p),bom(p)]),before);assert.deepEqual(patch(q,'u','standard'),p);assert.deepEqual(estimate(patch(q,'u','standard')),a);assert.deepEqual(bom(patch(q,'u','standard')),bom(p));
 }
});
test('saved explicit standard is legacy compatible, manual normalization and invalid profiles/types atomic',()=>{
 const p=add(empty(),{id:'u',type:'sofa',x:1000,z:1000}),q=add(empty(),{id:'u',type:'sofa',x:1000,z:1000,upholsteryProfile:'standard'});assert.ok(!Object.hasOwn(q.pieces[0],'upholsteryProfile'));
 const saved={...p,pieces:[{...p.pieces[0],upholsteryProfile:'standard'}]};assert.deepEqual(validate(saved),[]);assert.deepEqual(estimate(saved),estimate(p));assert.deepEqual(bom(saved),bom(p));assert.deepEqual(upholsteryProfilePlan(saved.pieces[0]),{profile:'standard',texture:null,color:null,visualOnly:true});
 for(const v of ['leather','LINEN-IVORY',null,1,true,{},undefined])assert.throws(()=>patch(p,'u',v),/upholstery profile/);
 for(const type of ['chair','bench','bed','desk','wardrobe','coffee-table']){const z=add(empty(),{id:'u',type,x:1000,z:1000});assert.equal(upholsteryProfileFor(z.pieces[0]),null);assert.equal(upholsteryProfilePlan(z.pieces[0]),null);for(const v of ['standard','linen-ivory']){assert.throws(()=>patch(z,'u',v),/upholstery profile/);assert.throws(()=>add(empty(),{id:'u',type,x:1000,z:1000,upholsteryProfile:v}),/upholstery profile/);}}
});
test('duplicate, resize, rotate, move and independent timber finish preserve selected cloth',()=>{
 const p=add(empty(),{id:'u',type:'sectional',x:1000,z:1000,sectionalHand:'right',upholsteryProfile:'linen-charcoal'}),q=duplicateComponent(p,'u','copy');assert.equal(q.pieces[1].upholsteryProfile,'linen-charcoal');assert.equal(q.pieces[1].sectionalHand,'right');assert.deepEqual(estimate(q).unquotedUpholsteryProfiles.map(x=>x.id),['u','copy']);assert.equal(bom(q).issues.filter(x=>x.code==='UPHOLSTERY_PROFILE_CONFIGURATION_TEMPLATE_REQUIRED').length,2);
 const r=applyEdit(p,{op:'update',id:'u',patch:{x:2000,z:1800,w:2500,d:1500,rotation:90,finish:'oak'}});assert.equal(r.pieces[0].upholsteryProfile,'linen-charcoal');assert.equal(r.pieces[0].sectionalHand,'right');assert.equal(r.pieces[0].finish,'oak');assert.deepEqual(bom(r).pieces[0].position,{x:2000,z:1800,y:0});assert.throws(()=>applyEdit(r,{op:'update',id:'u',patch:{w:199}}),/dimensions/);
});
test('upholstery unquoted budget alone and with right chaise, rounded table, LED and sliding',()=>{
 const p=add(empty(),{id:'u',type:'sofa',x:1000,z:1000,upholsteryProfile:'linen-ivory'}),r=reviewProject(p,10000);assert.ok(r.checks.some(c=>c.code==='UNQUOTED_UPHOLSTERY_PROFILE'));assert.ok(r.checks.some(c=>c.code==='BUDGET_INCOMPLETE'&&c.completePrice===false));assert.ok(!r.checks.some(c=>c.code==='BUDGET_WITHIN'));assert.ok(reviewProject(p,1).checks.some(c=>c.code==='BUDGET_OVER'&&c.completePrice===false));
 let q=add(p,{id:'s',type:'sectional',x:4000,z:1000,sectionalHand:'right',upholsteryProfile:'boucle-taupe'});q=add(q,{id:'t',type:'coffee-table',x:5000,z:5000,tableProfile:'rounded'});q=add(q,{id:'w',type:'wardrobe',x:0,z:5000,w:1200,d:600,h:2400,interior:{front:'sliding-mirror',shelves:2,drawers:0,hanging:'long',panelMm:18},lighting:'vertical-led'});
 const quote=estimate(q);assert.equal(quote.unquotedUpholsteryProfiles.length,2);assert.equal(quote.unquotedSectionalHands.length,1);assert.equal(quote.unquotedTableProfiles.length,1);assert.equal(quote.unquotedFronts.length,1);assert.equal(quote.unquotedLighting.length,1);assert.equal(hasUnquotedOptions(quote),true);assert.ok(reviewProject(q,10000).checks.some(c=>c.code==='BUDGET_INCOMPLETE'));
});
