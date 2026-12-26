import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createFinishComparison} from './finish-comparison-ui.mjs';
import {newProject,applyEdit,estimate,bom,interiorFor} from './model.mjs';
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.events={};this.disabled=false;}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,fn){this.events[k]=fn;}
}
const find=(node,p)=>p(node)?node:node.children.map(c=>find(c,p)).find(Boolean);
const all=(node,p)=>[...(p(node)?[node]:[]),...node.children.flatMap(c=>all(c,p))];
test('cabinet finish comparison states incomplete glass appearance quote and never edits the project',()=>{
 let project=newProject('wardrobe'),id=project.pieces[0].id;
 project=applyEdit(project,{op:'update',id,patch:{finish:'walnut',interior:{...interiorFor(project.pieces[0]),front:'glass'},glazingProfile:'bronze-smoked',lighting:'vertical-led'}});
 const before=JSON.stringify([project,estimate(project),bom(project)]),root={createElement:t=>new Element(t)},ui=createFinishComparison({root});
 for(const lang of ['en','ar']){
  ui.update({project,budgetJOD:10000,selectedId:id,lang,currentQuote:estimate(project)});
  find(ui.element,n=>n.id==='finish-compare-selected').events.click();
  const excl=find(ui.element,n=>n.className==='finish-comparison-exclusions');
  assert.ok(excl);
  assert.match(excl.textContent,lang==='ar'?/تشطيب زجاج الخزائن المحدد وتصنيعه لدى المورد غير مسعّران/:/Selected cabinet glass finish and supplier fabrication unquoted/);
  assert.match(excl.textContent,lang==='ar'?/الأسلاك والتركيب غير مسعّرة/:/wiring and installation unquoted/);
  const cards=all(ui.element,n=>n.className==='finish-comparison-option');assert.ok(cards.length);
  assert.ok(cards.every(c=>c.dataset.budget==='unknown'));
  assert.equal(JSON.stringify([project,estimate(project),bom(project)]),before);
 }
});
