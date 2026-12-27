import {test} from 'node:test';import assert from 'node:assert/strict';
import {prepareCritiqueComparison,critiqueCopy} from './design-critique-ui.mjs';
import {planOptions} from './planner.mjs';import {projectRevision} from './ai.mjs';
test('actual three dining concepts provide bilingual neutral functional summaries and detailed scope',()=>{
 const brief={kind:'dining',w:4500,d:4500,h:2700,style:'luxury',budget:3000},options=planOptions(brief),before=options.map(o=>projectRevision(o.project));
 const c=prepareCritiqueComparison(options,brief);assert.equal(c.options.length,3);assert.ok(c.allDistinctSpatialPlans);
 for(const [i,n] of [4,6,6].entries()){
  const en=critiqueCopy(c,i,'en'),ar=critiqueCopy(c,i,'ar');
  assert.match(en.summary,new RegExp(n+' table-facing chairs'));assert.match(ar.summary,/كراسٍ تواجه الطاولة/);
  assert.match(en.lines.join(' '),/full quote and total budget fit are unconfirmed/);assert.match(ar.lines.join(' '),/عرض السعر الكامل/);
  assert.match(en.lines.join(' '),/differs in furniture programme/);assert.match(en.lines.join(' '),/human judgments/);
 }
 assert.deepEqual(options.map(o=>projectRevision(o.project)),before);
 const dup={...options[0],id:'same-plan',project:structuredClone(options[0].project)};
 dup.project.pieces.forEach(p=>p.finish='white');
 const d=prepareCritiqueComparison([options[0],dup],brief);assert.match(critiqueCopy(d,1).lines.join(' '),/not established as a different spatial layout/);
});
test('unavailable and invalid critique fail honestly; exact guided hanging and shelf requirements check real wardrobe fittings',()=>{
 assert.equal(prepareCritiqueComparison([],{}),null);assert.match(critiqueCopy(null,0,'en').summary,/unavailable/);assert.match(critiqueCopy(null,0,'ar').summary,/غير متاحة/);
 const brief={kind:'wardrobe',w:4000,d:3300,h:2800,style:'luxury',storageIntent:'hanging-shelves'},options=planOptions(brief);assert.ok(options.length);
 const c=prepareCritiqueComparison(options,brief);assert.ok(c.options.every(o=>o.critique.mandatorySatisfied));
 assert.match(critiqueCopy(c,0,'en').lines.join(' '),/Specified storage requirements met/);
 const invalid=structuredClone(options[0]);invalid.project.pieces[0].x=-1;
 assert.match(critiqueCopy(prepareCritiqueComparison([invalid],brief),0).summary,/Geometry issue/);
});
test('actual bedroom alternatives report the smallest computed passage and wardrobe gap in both languages',()=>{
 const brief={kind:'bedroom',w:5500,d:4500,h:2700,style:'warm',budget:7000},options=planOptions(brief),c=prepareCritiqueComparison(options,brief);
 const revs=options.map(x=>projectRevision(x.project));
 for(let i=0;i<options.length;i++){const en=critiqueCopy(c,i,'en').lines,ar=critiqueCopy(c,i,'ar').lines,clear=c.options[i].critique.access.clearances;
  for(const [code,label,arLabel] of [['BED_SIDE_ACCESS','Smallest bed-side passage','أصغر ممر بجانب السرير'],['BED_FOOT_ACCESS','Smallest bed-foot passage','أصغر ممر أمام السرير'],['WARDROBE_FRONT_ACCESS','Smallest wardrobe-front gap','أصغر خلوص أمام الخزانة']]){
   const n=Math.min(...clear.filter(x=>x.code===code).map(x=>x.gapMm));assert.ok(Number.isFinite(n));
   const f=new Intl.NumberFormat('en-JO').format(n),a=new Intl.NumberFormat('ar-JO').format(n);
   assert.ok(en.some(x=>x.startsWith(label+': '+f+' mm')&&x.includes('not certified')));
   assert.ok(ar.some(x=>x.startsWith(arLabel+': '+a+' مم')&&x.includes('غير معتمد')));
  }
 }
 assert.deepEqual(options.map(x=>projectRevision(x.project)),revs);
});

test('actual roomy laundry folding spans and minimum work-front clearances appear in both languages',()=>{
 const brief={kind:'laundry',w:5000,d:4000,h:2700,style:'warm',budget:4000},options=planOptions(brief),c=prepareCritiqueComparison(options,brief);
 const revs=options.map(x=>projectRevision(x.project));
 for(let i=0;i<options.length;i++){const value=Math.min(...c.options[i].critique.access.clearances.filter(x=>x.code==='LAUNDRY_FRONT_ACCESS').map(x=>x.gapMm));
  const en=critiqueCopy(c,i,'en'),ar=critiqueCopy(c,i,'ar'),f=new Intl.NumberFormat('en-JO').format(value),a=new Intl.NumberFormat('ar-JO').format(value);
  assert.ok(en.lines.some(x=>x.startsWith('Smallest laundry work-front gap: '+f+' mm')&&x.includes('900 mm concept target')&&x.includes('not certified')));
  assert.ok(ar.lines.some(x=>x.startsWith('أصغر خلوص أمام وحدات الغسيل: '+a+' مم')&&x.includes('غير معتمد')));
  assert.ok(c.options[i].critique.programme.metrics.prepRunMm>=2300);
 }
 assert.deepEqual(options.map(x=>projectRevision(x.project)),revs);
});

test('roomy dressing island review exposes computed real drawer access and excluded quote without a budget-fit claim',()=>{
 const brief={kind:'dressing',w:5000,d:4000,h:2700,style:'luxury',budget:8000},options=planOptions(brief),c=prepareCritiqueComparison(options,brief);
 const i=options.findIndex(o=>o.project.pieces.some(x=>x.type==='dressing-island'));assert.ok(i>=0);
 const value=Math.min(...c.options[i].critique.access.clearances.filter(x=>x.code==='DRESSING_ISLAND_FRONT_ACCESS').map(x=>x.gapMm));
 assert.ok(Number.isFinite(value)&&value>=900);
 const en=critiqueCopy(c,i,'en').lines,ar=critiqueCopy(c,i,'ar').lines,f=new Intl.NumberFormat('en-JO').format(value),a=new Intl.NumberFormat('ar-JO').format(value);
 assert.ok(en.some(x=>x.startsWith('Smallest dressing-island drawer-front gap: '+f+' mm')&&x.includes('not certified')));
 assert.ok(ar.some(x=>x.startsWith('أصغر خلوص أمام أدراج جزيرة غرفة الملابس: '+a+' مم')&&x.includes('غير معتمد')));
 assert.ok(en.some(x=>x.includes('Dressing island supply')&&x.includes('not quoted')));assert.ok(ar.some(x=>x.includes('توريد جزيرة غرفة الملابس')&&x.includes('غير مسعّرة')));
 assert.equal(c.options[i].critique.pricing.fullBudgetFitKnown,false);
});

test('roomy shoe cabinet review exposes actual front gap and excluded price before selection, not a capacity or budget-fit claim',()=>{
 const brief={kind:'entryway',w:5000,d:4000,h:2700,style:'luxury',budget:4000},options=planOptions(brief),c=prepareCritiqueComparison(options,brief);
 const indexes=options.map((o,i)=>o.project.pieces.some(x=>x.type==='shoe-storage')?i:-1).filter(i=>i>=0);assert.equal(indexes.length,2);
 for(const i of indexes){
  const value=Math.min(...c.options[i].critique.access.clearances.filter(x=>x.code==='SHOE_STORAGE_FRONT_ACCESS').map(x=>x.gapMm));assert.ok(Number.isFinite(value)&&value>=800);
  const en=critiqueCopy(c,i,'en').lines,ar=critiqueCopy(c,i,'ar').lines,f=new Intl.NumberFormat('en-JO').format(value),a=new Intl.NumberFormat('ar-JO').format(value);
  assert.ok(en.some(x=>x.startsWith('Smallest shoe cabinet front gap: '+f+' mm')&&x.includes('not certified')));
  assert.ok(ar.some(x=>x.startsWith('أصغر خلوص أمام خزانة الأحذية: '+a+' مم')&&x.includes('غير معتمد')));
  assert.ok(en.some(x=>x.includes('Shoe cabinet supply')&&x.includes('not quoted')));assert.ok(ar.some(x=>x.includes('توريد خزانة الأحذية')&&x.includes('غير مسعّرة')));
  assert.equal(c.options[i].critique.pricing.fullBudgetFitKnown,false);
 }
});

test('optional real blind-corner kitchen reports actual right-leaf measured gap and unquoted complete price',()=>{
 const brief={kind:'kitchen',w:6000,d:4500,h:2700,style:'luxury',budget:9000},options=planOptions(brief),c=prepareCritiqueComparison(options,brief),i=options.findIndex(o=>o.project.pieces.some(p=>p.type==='blind-corner-base'));assert.ok(i>=0);
 const value=Math.min(...c.options[i].critique.access.clearances.filter(x=>x.code==='BLIND_CORNER_FRONT_ACCESS').map(x=>x.gapMm));assert.equal(value,950);
 const en=critiqueCopy(c,i,'en').lines,ar=critiqueCopy(c,i,'ar').lines;
 assert.ok(en.some(x=>x.startsWith('Smallest blind-corner access-leaf front gap: 950 mm')&&x.includes('not certified')));
 assert.ok(ar.some(x=>x.startsWith('أصغر خلوص أمام درفة خزانة الزاوية: '+new Intl.NumberFormat('ar-JO').format(value)+' مم')&&x.includes('غير معتمد')));
 assert.ok(en.some(x=>x.includes('Blind-corner cabinet')&&x.includes('not quoted')&&x.includes('supplier review')));assert.equal(c.options[i].critique.pricing.fullBudgetFitKnown,false);
});
