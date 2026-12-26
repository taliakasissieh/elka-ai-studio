import test from 'node:test';
import assert from 'node:assert/strict';
import {mountUpholsteryProfileControls} from './upholstery-profile-ui.mjs';
import {newProject,applyEdit,estimate,bom,upholsteryProfileFor,upholsteryProfilePlan,hasUnquotedOptions,bounds} from './model.mjs';
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.events={};this.attrs={};this.style={};this.disabled=false;}
 append(...nodes){this.children.push(...nodes);}
 setAttribute(name,value){this.attrs[name]=String(value);}
 addEventListener(name,fn){this.events[name]=fn;}
}
const all=(node,p)=>[...(p(node)?[node]:[]),...node.children.flatMap(c=>all(c,p))];
const byId=(node,id)=>all(node,n=>n.id===id)[0],byClass=(node,cls)=>all(node,n=>n.className===cls)[0];
test('manual fabric appearance is explicit, bilingual, independent and unquoted until restored',async()=>{
 const saved=globalThis.document;globalThis.document={createElement:t=>new Element(t)};
 try{
  for(const [type,w,d,h,lang,choice] of [['sofa',2200,950,800,'en','linen-ivory'],['sectional',2900,1750,850,'ar','boucle-taupe'],['lounge-chair',860,860,800,'en','linen-charcoal']]){
   let project=applyEdit(newProject('custom'),{op:'add',piece:{id:'seat',type,x:500,z:500,w,d,h,rotation:0,finish:'walnut',...(type==='sectional'?{sectionalHand:'right'}:{})}}),piece=project.pieces[0];
   const original=JSON.stringify({project,quote:estimate(project),bom:bom(project)}),base=estimate(project).total,rect=bounds(piece);
   const calls=[];let allow=false;const ui=mountUpholsteryProfileControls({piece,lang,onApply:patch=>{calls.push(patch);if(!allow)return false;project=applyEdit(project,{op:'update',id:piece.id,patch});return true}});
   const select=byId(ui,'upholstery-profile'),apply=byId(ui,'upholstery-profile-apply'),current=byId(ui,'upholstery-profile-current'),note=byId(ui,'upholstery-profile-note'),status=byId(ui,'upholstery-profile-status'),swatch=byClass(ui,'upholstery-profile-swatch'),caption=byClass(ui,'upholstery-profile-caption');
   assert.equal(ui.dir,lang==='ar'?'rtl':'ltr');assert.equal(select.value,'standard');assert.ok(apply.disabled);assert.equal(note.dataset.unquoted,'false');assert.equal(swatch.dataset.texture,'');assert.equal(swatch.style.backgroundColor,'');
   select.value=choice;select.events.change();assert.equal(calls.length,0);assert.ok(!apply.disabled);assert.equal(note.dataset.unquoted,'true');
   const plan=upholsteryProfilePlan({...piece,upholsteryProfile:choice});
   assert.equal(swatch.dataset.upholsteryProfile,choice);assert.equal(swatch.dataset.texture,plan.texture);assert.equal(swatch.style.backgroundColor,plan.color);
   assert.match(current.textContent,lang==='ar'?/مسودة/:/Draft/);assert.match(caption.textContent,lang==='ar'?/ليست عينة قماش من المورد/:/not a supplier fabric sample/);assert.match(note.textContent,lang==='ar'?/إذا طبّقت هذا الخيار/:/If you apply this choice/);
   assert.equal(JSON.stringify({project,quote:estimate(project),bom:bom(project)}),original);
   await apply.events.click();assert.deepEqual(calls.at(-1),{upholsteryProfile:choice});assert.equal(status.dataset.error,'true');assert.equal(upholsteryProfileFor(project.pieces[0]),'standard');
   allow=true;await apply.events.click();assert.equal(status.dataset.error,'false');assert.ok(apply.disabled);assert.equal(upholsteryProfileFor(project.pieces[0]),choice);assert.deepEqual(bounds(project.pieces[0]),rect);assert.equal(project.pieces[0].finish,'walnut');if(type==='sectional')assert.equal(project.pieces[0].sectionalHand,'right');
   let q=estimate(project);assert.equal(q.total,base);assert.equal(q.unquotedUpholsteryProfiles[0].id,piece.id);assert.ok(hasUnquotedOptions(q));assert.equal(note.dataset.unquoted,'true');if(type==='sectional')assert.equal(q.unquotedSectionalHands[0].id,piece.id);
   select.value='standard';select.events.change();assert.equal(note.dataset.unquoted,'true');assert.match(note.textContent,lang==='ar'?/حتى تطبّق المظهر القياسي/:/until you apply Standard/);
   await apply.events.click();assert.deepEqual(calls.at(-1),{upholsteryProfile:'standard'});assert.ok(apply.disabled);assert.equal(note.dataset.unquoted,'false');assert.equal(swatch.dataset.texture,'');
   assert.equal(JSON.stringify({project,quote:estimate(project),bom:bom(project)}),original);
  }
  assert.equal(mountUpholsteryProfileControls({piece:{type:'chair'},onApply(){}}),null);
 }finally{globalThis.document=saved;}
});
