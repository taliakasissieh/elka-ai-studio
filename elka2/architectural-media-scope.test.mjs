import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,validate} from './model.mjs';
import {reviewProject} from './review.mjs';
import {prepareCritiqueComparison,critiqueCopy} from './design-critique-ui.mjs';
test('architectural wall components explicitly unquoted, both languages, media front access actual not invented',()=>{
 const empty={...newProject('living'),pieces:[]},a=applyEdit(empty,{op:'add',piece:{id:'floating',type:'floating-media',x:1000,z:0,w:1800,d:450,h:400,y:250,rotation:0,finish:'oak'}}),b=applyEdit(a,{op:'add',piece:{id:'cladding',type:'wall-cladding',x:0,z:0,w:900,h:2400,rotation:0,finish:'walnut'}}),p=applyEdit(b,{op:'add',piece:{id:'table',type:'coffee-table',x:1400,z:1250,w:800,d:500,h:400,rotation:0,finish:'oak'}});
 assert.deepEqual(validate(p),[]);
 const q=estimate(p),r=reviewProject(p,9000),clear=r.clearances.find(x=>x.pieceId==='floating'&&x.code==='STORAGE_FRONT_ACCESS');assert.equal(clear.mm,800);
 assert.deepEqual(q.excludedItems.map(x=>x.type),['floating-media','wall-cladding']);assert.ok(q.total>0);assert.ok(r.checks.some(x=>x.code==='BUDGET_INCOMPLETE'&&JSON.stringify(x).includes('floating media cabinet and cladding')));
 const c=prepareCritiqueComparison([{id:'architecture',project:p,estimate:q}],{kind:'living',budget:9000});assert.equal(c.options[0].critique.pricing.fullBudgetFitKnown,false);
 const en=critiqueCopy(c,0,'en').lines.join(' '),ar=critiqueCopy(c,0,'ar').lines.join(' ');assert.match(en,/Floating media cabinet.*not quoted/);assert.match(en,/Fluted cladding boards.*not quoted/);assert.match(en,/Smallest media \/ storage front gap: 800 mm/);assert.match(ar,/الخزانة المعلقة/);assert.match(ar,/ألواح الكسوة المخددة/);
 const close=applyEdit(p,{op:'update',id:'table',patch:{z:1200}});assert.ok(reviewProject(close,9000).checks.some(x=>x.code==='STORAGE_FRONT_ACCESS'&&x.valueMm===750&&x.pieceId==='floating'));
});
