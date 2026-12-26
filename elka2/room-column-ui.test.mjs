import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate} from './model.mjs';
import {mountRoomColumns,drawRoomColumns} from './room-ui.mjs';
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.events={};this.dataset={};this.value='';this.disabled=false;}
 append(...nodes){this.children.push(...nodes);} setAttribute(k,v){this.attrs[k]=String(v);if(k==='id')this.id=String(v);if(k==='hidden')this.hidden=true;} addEventListener(k,f){this.events[k]=f;} focus(){this.focused=true;}
}
const all=(node,p)=>[...(p(node)?[node]:[]),...node.children.flatMap(c=>all(c,p))],byId=(n,id)=>all(n,x=>x.id===id)[0];
const svg=(tag,attrs)=>{const n=new Element(tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,v);return n};
test('measured column manual form, exact IDs, rejection preserves model and quote, diagram is architecture',()=>{
 const saved=globalThis.document;globalThis.document={createElement:t=>new Element(t)};
 try{
  let project=applyEdit(newProject('custom'),{op:'add',piece:{id:'chair',type:'chair',x:500,z:500,w:500,d:550,h:840,rotation:0,finish:'sand'}});
  const baseQuote=estimate(project),before=JSON.stringify(project);let id=0,calls=[];
  const mount=lang=>mountRoomColumns({room:project.room,lang,createId:()=>String(++id),onApply:c=>{calls.push(c);try{const columns=[...(project.room.columns??[])],i=columns.findIndex(x=>x.id===c.id);if(i<0)columns.push(c);else columns[i]=c;project=applyEdit(project,{op:'room',patch:{columns}});return true}catch{return false}},onRemove:id=>{project=applyEdit(project,{op:'room',patch:{columns:project.room.columns.filter(c=>c.id!==id)}});return true}});
  const fill=(ui,c)=>{for(const k of ['x','z','w','d'])byId(ui,'column-'+k).value=String(c[k]);};
  const submit=ui=>byId(ui,'room-column-form').events.submit({preventDefault(){}});
  let ui=mount('en');assert.match(ui.children[0].textContent,/Existing fixed columns/);assert.equal(byId(ui,'column-apply').disabled,false);
  fill(ui,{x:500,z:500,w:300,d:400});submit(ui);assert.equal(JSON.stringify(project),before);assert.equal(byId(ui,'column-status').dataset.error,'true');assert.deepEqual(estimate(project),baseQuote);
  fill(ui,{x:2000,z:1200,w:300,d:400});submit(ui);assert.deepEqual(project.room.columns,[{id:'2',x:2000,z:1200,w:300,d:400}]);assert.deepEqual(estimate(project),baseQuote);
  ui=mount('ar');assert.match(ui.children[0].textContent,/الأعمدة الثابتة/);const edit=all(ui,x=>x.attrs['data-column-edit']==='2')[0];edit.events.click();assert.equal(byId(ui,'column-x').value,'2000');assert.equal(byId(ui,'column-x').attrs.dir,'ltr');assert.equal(byId(ui,'column-x').focused,true);assert.match(byId(ui,'column-apply').textContent,/حفظ العمود/);
  fill(ui,{x:2300,z:1300,w:400,d:450});submit(ui);assert.deepEqual(project.room.columns,[{id:'2',x:2300,z:1300,w:400,d:450}]);assert.equal(id,2);
  const plan=new Element('svg');drawRoomColumns(plan,project.room,svg,'ar');const g=all(plan,x=>x.attrs['data-room-column']==='2')[0],r=all(g,x=>x.attrs['data-column-footprint']==='2')[0];assert.equal(g.attrs['pointer-events'],'none');assert.equal(g.attrs.tabindex,undefined);assert.equal(r.attrs.x,'2300');assert.equal(r.attrs.y,'1300');assert.equal(r.attrs.width,'400');assert.equal(r.attrs.height,'450');assert.match(g.attrs['aria-label'],/العمود/);
  ui=mount('ar');all(ui,x=>x.attrs['data-column-remove']==='2')[0].events.click();assert.equal(project.room.columns,undefined);assert.equal(JSON.stringify(project),before);assert.deepEqual(estimate(project),baseQuote);
  const capped=mountRoomColumns({room:{w:5000,d:4000,h:2700,columns:Array.from({length:12},(_,i)=>({id:'c'+i,x:i*100,z:0,w:100,d:100}))},lang:'en',createId(){throw Error('must not add')},onApply(){throw Error('must not add')},onRemove(){}});assert.ok(byId(capped,'column-apply').disabled);all(capped,x=>x.attrs['data-column-edit']==='c0')[0].events.click();assert.equal(byId(capped,'column-apply').disabled,false);byId(capped,'column-cancel').events.click();assert.equal(byId(capped,'column-apply').disabled,true);
 }finally{globalThis.document=saved;}
});
