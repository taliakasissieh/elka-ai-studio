import test from 'node:test';
import assert from 'node:assert/strict';
import {mountGlazingProfileControls} from './glazing-profile-ui.mjs';
import {newProject,applyEdit,estimate,bom,glazingProfileFor,glazingProfilePlan,hasUnquotedOptions,bounds} from './model.mjs';
class Element{constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.events={};this.attrs={};this.style={};this.disabled=false;} append(...nodes){this.children.push(...nodes);} setAttribute(k,v){this.attrs[k]=String(v);} addEventListener(k,f){this.events[k]=f;}}
const all=(node,p)=>[...(p(node)?[node]:[]),...node.children.flatMap(c=>all(c,p))],byId=(n,id)=>all(n,x=>x.id===id)[0],byClass=(n,cls)=>all(n,x=>x.className===cls)[0];
test('effective glass appearance choices explicit, bilingual, reversible and quote incomplete',async()=>{
 const saved=globalThis.document;globalThis.document={createElement:t=>new Element(t)};
 try{
 for(const [type,lang,choice] of [['display','en','bronze-smoked'],['wardrobe','ar','soft-frosted']]){
  let project=applyEdit(newProject('custom'),{op:'add',piece:{id:'glass',type,x:500,z:500,w:1000,d:600,h:2200,rotation:90,finish:'walnut',...(type==='wardrobe'?{interior:{front:'glass',shelves:4,drawers:0,hanging:'none',panelMm:18}}:{})}}),piece=project.pieces[0];
  const snapshot=JSON.stringify({project,quote:estimate(project),bom:bom(project)}),base=estimate(project).total,rect=bounds(piece);let allowed=false;const calls=[];
  const ui=mountGlazingProfileControls({piece,lang,onApply:patch=>{calls.push(patch);if(!allowed)return false;project=applyEdit(project,{op:'update',id:piece.id,patch});return true}});
  assert.equal(ui.dir,lang==='ar'?'rtl':'ltr');const select=byId(ui,'glazing-profile'),apply=byId(ui,'glazing-profile-apply'),note=byId(ui,'glazing-profile-note'),current=byId(ui,'glazing-profile-current'),status=byId(ui,'glazing-profile-status'),sample=byClass(ui,'glazing-profile-swatch'),pane=byClass(ui,'glazing-profile-pane');
  assert.equal(select.value,'standard');assert.ok(apply.disabled);assert.equal(note.dataset.unquoted,'false');
  select.value=choice;select.events.change();assert.equal(calls.length,0);assert.ok(!apply.disabled);assert.equal(note.dataset.unquoted,'true');
  const plan=glazingProfilePlan({...piece,glazingProfile:choice});assert.equal(sample.dataset.glazingProfile,choice);assert.equal(sample.dataset.treatment,plan.treatment);assert.equal(pane.style.backgroundColor,plan.color);assert.match(current.textContent,lang==='ar'?/مسودة/:/Draft/);
  assert.equal(JSON.stringify({project,quote:estimate(project),bom:bom(project)}),snapshot);
  await apply.events.click();assert.deepEqual(calls.at(-1),{glazingProfile:choice});assert.equal(status.dataset.error,'true');assert.equal(glazingProfileFor(project.pieces[0]),'standard');
  allowed=true;await apply.events.click();assert.ok(apply.disabled);assert.equal(glazingProfileFor(project.pieces[0]),choice);assert.equal(project.pieces[0].finish,'walnut');assert.deepEqual(bounds(project.pieces[0]),rect);
  const q=estimate(project);assert.equal(q.total,base);assert.equal(q.unquotedGlazingProfiles[0].id,piece.id);assert.ok(hasUnquotedOptions(q));assert.throws(()=>applyEdit(project,{op:'update',id:piece.id,patch:{interior:{front:'hinged'}}}),/glazing/);
  select.value='standard';select.events.change();assert.equal(note.dataset.unquoted,'true');assert.match(note.textContent,lang==='ar'?/حتى تطبّق المظهر القياسي/:/until you apply Standard/);
  await apply.events.click();assert.deepEqual(calls.at(-1),{glazingProfile:'standard'});assert.ok(apply.disabled);assert.equal(note.dataset.unquoted,'false');assert.equal(pane.style.backgroundColor,'');
  assert.equal(JSON.stringify({project,quote:estimate(project),bom:bom(project)}),snapshot);assert.doesNotThrow(()=>applyEdit(project,{op:'update',id:piece.id,patch:{interior:{front:'hinged'}}}));
 }
 assert.equal(mountGlazingProfileControls({piece:{type:'wardrobe'},onApply(){}}),null);assert.equal(mountGlazingProfileControls({piece:{type:'chair'},onApply(){}}),null);
 }finally{globalThis.document=saved;}
});
