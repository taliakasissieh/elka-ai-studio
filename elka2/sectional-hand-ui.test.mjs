import test from 'node:test';
import assert from 'node:assert/strict';
import {mountSectionalHandControls} from './sectional-hand-ui.mjs';
import {newProject,applyEdit,estimate,bom,sectionalHandFor,sectionalPlan,hasUnquotedOptions,bounds} from './model.mjs';
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.events={};this.attrs={};this.disabled=false;}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=[...nodes];}
 setAttribute(name,value){this.attrs[name]=String(value);}
 addEventListener(name,fn){this.events[name]=fn;}
}
const all=(node,p)=>[...(p(node)?[node]:[]),...node.children.flatMap(c=>all(c,p))];
const byId=(node,id)=>all(node,n=>n.id===id)[0];
test('manual sectional hand diagram and edit use exact front-relative shared geometry, bilingual, reversible and unquoted',async()=>{
 const saved=globalThis.document;globalThis.document={createElement:t=>new Element(t),createElementNS:(_,t)=>new Element(t)};
 try{
  for(const [lang,rotation] of [['en',0],['ar',90]]){
   let project=applyEdit(newProject('custom'),{op:'add',piece:{id:'sectional',type:'sectional',x:500,z:500,w:2900,d:1750,h:850,rotation,finish:'sand'}}),piece=project.pieces[0];
   const original=JSON.stringify({project,quote:estimate(project),bom:bom(project)}),base=estimate(project).total,rect=bounds(piece);
   const calls=[];let allow=false;
   const ui=mountSectionalHandControls({piece,lang,onApply:patch=>{calls.push(patch);if(!allow)return false;project=applyEdit(project,{op:'update',id:piece.id,patch});return true}});
   const select=byId(ui,'sectional-hand'),apply=byId(ui,'sectional-hand-apply'),current=byId(ui,'sectional-hand-current'),note=byId(ui,'sectional-hand-note'),status=byId(ui,'sectional-hand-status'),diagram=byId(ui,'sectional-hand-diagram');
   const local=hand=>sectionalPlan({...piece,sectionalHand:hand});
   function checkDiagram(hand){
    assert.equal(diagram.attrs['data-sectional-hand'],hand);
    const reserve=all(diagram,n=>n.attrs['data-sectional-reserve']==='true')[0];
    assert.deepEqual([reserve.attrs.x,reserve.attrs.y,reserve.attrs.width,reserve.attrs.height].map(Number),[-piece.w/2,-piece.d/2,piece.w,piece.d]);
    for(const [part,b] of [['chaise',local(hand).baseChaise],['sofa',local(hand).baseSofa]]){
     const r=all(diagram,n=>n.attrs['data-sectional-part']===part)[0];
     assert.deepEqual([r.attrs.x,r.attrs.y,r.attrs.width,r.attrs.height].map(Number),[b.x-b.w/2,b.z-b.d/2,b.w,b.d]);
    }
   }
   assert.equal(ui.dir,lang==='ar'?'rtl':'ltr');assert.equal(select.value,'left');assert.ok(apply.disabled);assert.equal(note.dataset.unquoted,'false');checkDiagram('left');
   select.value='right';select.events.change();assert.equal(calls.length,0);assert.ok(!apply.disabled);assert.equal(note.dataset.unquoted,'true');checkDiagram('right');
   assert.match(current.textContent,lang==='ar'?/مسودة.*امتداد يمين/:/Draft.*Right chaise/);assert.match(note.textContent,lang==='ar'?/إذا طبّقت هذا الخيار/:/If you apply this choice/);
   assert.equal(JSON.stringify({project,quote:estimate(project),bom:bom(project)}),original);
   await apply.events.click();assert.deepEqual(calls.at(-1),{sectionalHand:'right'});assert.equal(status.dataset.error,'true');assert.equal(sectionalHandFor(project.pieces[0]),'left');
   allow=true;await apply.events.click();assert.equal(status.dataset.error,'false');assert.ok(apply.disabled);assert.equal(sectionalHandFor(project.pieces[0]),'right');assert.deepEqual(bounds(project.pieces[0]),rect);
   let q=estimate(project);assert.equal(q.total,base);assert.equal(q.unquotedSectionalHands[0].id,piece.id);assert.ok(hasUnquotedOptions(q));assert.equal(note.dataset.unquoted,'true');
   select.value='left';select.events.change();assert.equal(note.dataset.unquoted,'true');assert.match(note.textContent,lang==='ar'?/حتى تطبّق الامتداد يساراً/:/until you apply the left configuration/);
   await apply.events.click();assert.deepEqual(calls.at(-1),{sectionalHand:'left'});assert.ok(apply.disabled);assert.equal(note.dataset.unquoted,'false');checkDiagram('left');
   assert.equal(JSON.stringify({project,quote:estimate(project),bom:bom(project)}),original);
  }
  assert.equal(mountSectionalHandControls({piece:{type:'sofa'},onApply(){}}),null);
 }finally{globalThis.document=saved;}
});
