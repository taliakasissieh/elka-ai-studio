import test from 'node:test';
import assert from 'node:assert/strict';
import {mountTableProfileControls} from './table-profile-ui.mjs';
import {newProject,applyEdit,estimate,bom,tableProfileFor,tableProfilePlan,hasUnquotedOptions} from './model.mjs';
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.events={};this.attrs={};this.disabled=false;}
 append(...nodes){this.children.push(...nodes);}
 setAttribute(name,value){this.attrs[name]=String(value);}
 addEventListener(name,fn){this.events[name]=fn;}
}
const all=(node,p)=>[...(p(node)?[node]:[]),...node.children.flatMap(c=>all(c,p))];
const byId=(node,id)=>all(node,n=>n.id===id)[0];
const byClass=(node,cls)=>all(node,n=>n.className===cls)[0];
test('manual tabletop profile is bilingual, explicit, exact, reversible and honest about the quote',async()=>{
 const saved=globalThis.document;globalThis.document={createElement:t=>new Element(t)};
 try{
  for(const [kind,type,lang] of [['dining','dining-table','en'],['living','coffee-table','ar']]){
   let project=newProject(kind),piece=project.pieces.find(p=>p.type===type);
   const original=JSON.stringify({project,quote:estimate(project),bom:bom(project)}),base=estimate(project).total;
   const calls=[];let allow=false;
   const ui=mountTableProfileControls({piece,lang,onApply:patch=>{calls.push(patch);if(!allow)return false;project=applyEdit(project,{op:'update',id:piece.id,patch});return true}});
   const select=byId(ui,'table-profile'),apply=byId(ui,'table-profile-apply'),current=byId(ui,'table-profile-current'),note=byId(ui,'table-profile-note'),status=byId(ui,'table-profile-status'),sample=byClass(ui,'table-profile-sample'),caption=byClass(ui,'table-profile-caption');
   assert.equal(ui.dir,lang==='ar'?'rtl':'ltr');assert.equal(select.value,'rectangular');assert.equal(sample.dataset.profile,'rectangular');assert.ok(apply.disabled);assert.equal(note.dataset.unquoted,'false');
   select.value='rounded';select.events.change();assert.equal(calls.length,0);assert.ok(!apply.disabled);assert.equal(note.dataset.unquoted,'true');assert.equal(sample.dataset.profile,'rounded');
   assert.match(current.textContent,lang==='ar'?/مسودة.*حواف مستديرة/:/Draft.*Rounded corners/);assert.match(note.textContent,lang==='ar'?/إذا طبّقت هذا الخيار/:/If you apply this choice/);
   const radius=tableProfilePlan({...piece,tableProfile:'rounded'}).radiusMm;
   assert.ok(caption.textContent.includes(new Intl.NumberFormat(lang==='ar'?'ar-JO':'en-JO',{maximumFractionDigits:1}).format(radius)));
   assert.equal(JSON.stringify({project,quote:estimate(project),bom:bom(project)}),original);
   await apply.events.click();assert.deepEqual(calls.at(-1),{tableProfile:'rounded'});assert.equal(status.dataset.error,'true');assert.equal(tableProfileFor(project.pieces.find(p=>p.id===piece.id)),'rectangular');assert.ok(!apply.disabled);
   allow=true;await apply.events.click();assert.equal(status.dataset.error,'false');assert.ok(apply.disabled);assert.equal(tableProfileFor(project.pieces.find(p=>p.id===piece.id)),'rounded');
   let q=estimate(project);assert.equal(q.total,base);assert.equal(q.unquotedTableProfiles[0].id,piece.id);assert.ok(hasUnquotedOptions(q));assert.equal(note.dataset.unquoted,'true');
   select.value='rectangular';select.events.change();assert.equal(note.dataset.unquoted,'true');assert.match(note.textContent,lang==='ar'?/حتى تطبّق الشكل المستطيل/:/until you apply the rectangular profile/);
   await apply.events.click();assert.deepEqual(calls.at(-1),{tableProfile:'rectangular'});assert.ok(apply.disabled);assert.equal(note.dataset.unquoted,'false');
   assert.equal(JSON.stringify({project,quote:estimate(project),bom:bom(project)}),original);
  }
  assert.equal(mountTableProfileControls({piece:{type:'chair'},onApply(){}}),null);
  assert.equal(mountTableProfileControls({onApply(){}}),null);
 }finally{globalThis.document=saved;}
});
