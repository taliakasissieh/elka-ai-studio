import assert from 'node:assert/strict';
import {mountDesignerPanel} from './designer-panel.mjs';
import {newProject,applyEdit} from './model.mjs';
class Node{
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.handlers={};this.dataset={};this.value='';this.checked=false;this.hidden=false;this.disabled=false;this.open=false;}
 append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
 after(n){n.parent=this.parent;this.parent.children.splice(this.parent.children.indexOf(this)+1,0,n);}
 replaceChildren(...nodes){this.children=[];this.append(...nodes);}
 setAttribute(k,v){this.attrs[k]=String(v);}
 removeAttribute(k){delete this.attrs[k];}
 addEventListener(k,fn){this.handlers[k]=fn;}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
 async click(){if(!this.disabled)return (this.onclick||this.handlers.click)?.({preventDefault(){}});}
 async submit(){return this.handlers.submit?.({preventDefault(){}});}
}
globalThis.MutationObserver=class{observe(){}disconnect(){}};
const doc={createElement:tag=>new Node(tag),body:new Node('body'),visibilityState:'visible',querySelector:()=>null,addEventListener(){},removeEventListener(){}};
globalThis.document=doc;
const all=n=>[n,...n.children.flatMap(all)],by=(p,cls)=>all(p).find(n=>String(n.className||'').split(' ').includes(cls)),id=(p,key)=>all(p).find(n=>n.attrs.id===key);
for(const lang of ['en','ar']){
 let checks=0,starts=0,last,requests=[],project=newProject('wardrobe'),allowed=true;
 class Mock{static async available(o){checks++;assert.deepEqual(o,{langs:[lang==='ar'?'ar-JO':'en-US'],processLocally:true});return 'available';}start(){starts++;assert.equal(this.processLocally,true);last=this;this.onstart?.();}abort(){}}
 Mock.prototype.processLocally=false;globalThis.window={document:doc,isSecureContext:true,SpeechRecognition:Mock,addEventListener(){},removeEventListener(){}};
 const question=lang==='ar'?'هل تحتاج إلى تعليق طويل؟':'Do you need long hanging space?';
 const panel=mountDesignerPanel({root:doc,getProject:()=>project,getLanguage:()=>lang,testOnly:true,dictationOptions:{isVisible:()=>allowed,beforeStart:()=>true},service:{status:async()=>({enabled:true,adultAuthenticated:true,consented:true,model:'fixture-test',source:'fixture',remaining:3}),proposal:async request=>{requests.push(request);return {source:'fixture',model:'fixture-test',remaining:3-requests.length,clarification:{question}};}}});
 await panel.refreshStatus();const prompt=by(panel,'designer-prompt');prompt.value='Wardrobe storage question';await by(panel,'designer-form').submit();assert.equal(requests.length,1);
 const card=id(panel,'local-dictation');card.open=true;card.handlers.toggle();assert.equal(id(panel,'dictation-check').disabled,false);
 id(panel,'dictation-check').click();await new Promise(r=>setTimeout(r,0));assert.equal(starts,0);
 await id(panel,'dictation-start').click();assert.equal(starts,1);
 const r=[{transcript:'Long hanging'}];r.isFinal=true;last.onresult({results:[r]});
 const answer=lang==='ar'?'تعليق طويل للفساتين':'Long hanging for dresses';
 id(panel,'dictation-transcript').value=answer;await id(panel,'dictation-use').click();
 assert.equal(prompt.value,answer);assert.equal(requests.length,1);
 assert.match(by(panel,'designer-status').textContent,lang==='ar'?/لم يُرسل شيء/:/nothing has been sent/);
 await by(panel,'designer-form').submit();assert.equal(requests.length,2);
 assert.equal(requests[1].prompt,answer);
 assert.deepEqual(requests[1].clarificationContext,{request:'Wardrobe storage question',question});
 id(panel,'dictation-check').click();await new Promise(r=>setTimeout(r,0));await id(panel,'dictation-start').click();
 const stale=last.onresult;project=applyEdit(project,{op:'update',id:project.pieces[0].id,patch:{finish:'white'}});panel.refresh();assert.equal(last.onresult,null);stale({results:[r]});assert.equal(id(panel,'dictation-transcript').value,'');
 assert.equal(requests.length,2);panel.dispose();
 console.log('PASS',lang,'actual panel fixture clarification local mock dictation explicit edited answer transfer/send, preserved clarification context, stale context abort.');
}
