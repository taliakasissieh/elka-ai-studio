import {test} from 'node:test';import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';import {planNotchedOptions} from './notch-planner.mjs';
import {validate,estimate,interiorFor,hasUnquotedOptions} from './model.mjs';import {reviewProject} from './review.mjs';
const brief={kind:'dressing',style:'warm',w:5000,d:4000,h:2800};
function check(b,options){
 for(const o of options){assert.deepEqual(validate(o.project),[]);assert.deepEqual(estimate(o.project),o.estimate);
  const r=reviewProject(o.project);assert.equal(r.counts.errors,0);assert.ok(!r.checks.some(c=>c.severity==='warning'&&c.code!=='UNQUOTED_SLIDING_FRONTS'));
  assert.ok(o.review.clearances.every(c=>c.meetsPlanningMinimum));
  if(b.storageIntent==='hanging-shelves'){assert.ok(o.project.pieces.every(c=>['wardrobe','shelving'].includes(c.type)&&interiorFor(c).drawers===0));}
  if(b.frontPreference){assert.ok(o.project.pieces.filter(c=>c.type==='wardrobe').every(c=>interiorFor(c).front===b.frontPreference));assert.ok(hasUnquotedOptions(o.estimate));assert.notEqual(o.review.withinBudget,true);}
 }
 return options;
}
test('roomy dressed gallery uses full measured bank, distinct actual hanging and dressing programmes',()=>{
 const o=check(brief,planOptions(brief));assert.deepEqual(o.map(x=>x.id),['linear','corner','double']);assert.deepEqual(o.map(x=>x.project.pieces.length),[7,8,9]);assert.deepEqual(o.map(x=>x.review.storage.longHanging+x.review.storage.shortHanging),[3,4,5]);assert.deepEqual(o.map(x=>x.estimate.total),[5341.12,6855.81,7405.89]);assert.ok(o.every(x=>x.project.pieces.some(p=>p.type==='vanity')&&x.project.pieces.some(p=>p.type==='chair')));assert.equal(o[0].project.pieces.filter(c=>c.z===0).reduce((s,c)=>s+c.w,0),4800);
});
test('actual budgets, zero drawer and mirrored sliding, responsive dimensions and palettes',()=>{
 for(const style of ['warm','minimal'])for(const [w,d,h] of [[4500,3800,2300],[5000,4000,2800],[6000,4500,3000]])for(const i of ['balanced','drawer-rich','hanging-shelves']){const b={...brief,style,w,d,h,storageIntent:i};assert.equal(check(b,planOptions(b)).length,3);}
 const b={...brief,budget:5000},o=check(b,planOptions(b));assert.equal(o[0].id,'simpler-linear');assert.equal(o[0].estimate.total,4084.31);assert.equal(o[0].review.fullBudgetFitKnown,false);assert.equal(o[0].review.pricedSubtotalWithinTarget,true);
 const sliding={...brief,frontPreference:'sliding-mirror',budget:9000};assert.equal(check(sliding,planOptions(sliding)).length,3);
});
test('measured openings, column and L-notch remain canonical; only feasible alternatives retained',()=>{
 const b={...brief,features:[{id:'door',type:'door',wall:'north',offsetMm:1900,widthMm:900,sillMm:0,heightMm:2100}],columns:[{id:'col',x:3500,z:1500,w:400,d:400}]};const o=check(b,planOptions(b));assert.ok(o.length);for(const x of o){assert.deepEqual(x.project.room.features,b.features);assert.deepEqual(x.project.room.columns,b.columns);}
 const n={...brief,w:6500,d:5000,notch:{corner:'north-west',w:1500,d:1500}};const plans=check(n,planNotchedOptions(n));assert.ok(plans.length);for(const x of plans)assert.deepEqual(x.project.room.notch,n.notch);
});
