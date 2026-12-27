import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,drawerOpeningHeightsFor} from './model.mjs';
import {buildProjectsQuote,projectsQuoteCsv} from './projects-quote.mjs';

function rows(csv){
 assert.equal(csv.charCodeAt(0),0xfeff);
 // Independent tiny quoted-CSV parser, including embedded quotes/newlines.
 const output=[];let row=[],cell='',quoted=false;
 for(let i=1;i<csv.length;i++){
  const c=csv[i];
  if(c==='"'){if(quoted&&csv[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}
  else if(c===','&&!quoted){row.push(cell);cell='';}
  else if(c==='\r'&&!quoted&&csv[i+1]==='\n'){row.push(cell);output.push(row);row=[];cell='';i++;}
  else cell+=c;
 }
 assert.equal(quoted,false);assert.equal(row.length,0);const header=output.shift();
 return output.map(r=>{assert.equal(r.length,header.length);return Object.fromEntries(header.map((k,i)=>[k,r[i]]));});
}
test('CSV quotes exact canonical JOD subtotal and separate budget summary with blank excluded supply',()=>{
 const p=newProject('kitchen'),before=JSON.stringify(p),q=buildProjectsQuote(p,7000),csv=projectsQuoteCsv(q),[sum,...components]=rows(csv);
 assert.equal(sum.row_type,'summary');assert.equal(sum.total_priced_reference_jod,estimate(p).total.toFixed(2));assert.equal(sum.budget_target_jod,'7000.00');assert.equal(sum.full_budget_status,q.budget.fullStatus);assert.equal(sum.status,'PROVISIONAL_NOT_AN_OFFER');
 assert.equal(components.length,p.pieces.length);assert.equal(components.reduce((a,r)=>a+Math.round(100*Number(r.priced_amount_jod)),0),Math.round(q.total*100));
 for(const [i,r] of components.entries()){assert.equal(r.component_id,p.pieces[i].id);assert.equal(r.label_ar,q.lines[i].labelAr);assert.equal(r.total_priced_reference_jod,'');assert.equal(r.priced_amount_jod,q.lines[i].priceStatus==='excluded'?'':q.lines[i].amount.toFixed(2));}
 assert.equal(JSON.stringify(p),before);assert.equal(projectsQuoteCsv(q),csv);
});
test('CSV always has summary for empty room; safe spreadsheet text and embedded delimiters',()=>{
 const names=['=1+1','  @SUM(1)','+cmd','-2+2','\tformula','Text, "quoted"\nsecond','مرحبا'];
 for(const name of names){const p={...newProject('custom'),name},q=buildProjectsQuote(p),r=rows(projectsQuoteCsv(q));assert.equal(r.length,1);assert.equal(r[0].project,/^[\s]*[=+\-@]|^[\t\r\n]/u.test(name)?"'"+name:name);assert.equal(r[0].budget_target_jod,'');assert.equal(r[0].full_budget_status,'not-set');}
 assert.throws(()=>projectsQuoteCsv({}));
});
test('custom drawer exact heights and unquoted hardware scope appear with unchanged subtotal',()=>{
 let p=newProject('custom');p=applyEdit(p,{op:'add',piece:{id:'cabinet',type:'drawer',x:0,z:0,finish:'oak'}});
 const before=buildProjectsQuote(p,7000),m=p.pieces[0]; 
 const requested=drawerOpeningHeightsFor(m).slice();requested[0]-=20;requested[1]+=20; 
 p=applyEdit(p,{op:'update',id:m.id,patch:{drawerOpeningHeightsMm:requested}});
 const q=buildProjectsQuote(p,7000),[summary,line]=rows(projectsQuoteCsv(q));
 assert.equal(q.total,before.total);assert.equal(summary.full_budget_status,'unknown');assert.match(summary.scope_codes,/CUSTOM_DRAWER_OPENING_CONFIGURATION_UNQUOTED/);assert.equal(line.drawer_opening_heights_mm,requested.join(';'));assert.match(line.scope_codes,/CUSTOM_DRAWER_OPENING_CONFIGURATION_UNQUOTED/);
});
