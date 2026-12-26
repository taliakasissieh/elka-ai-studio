import assert from 'node:assert/strict';
import {mountDesignerPanel} from './designer-panel.mjs';
import {newProject} from './model.mjs';
import {projectRevision,validateProposal} from './ai.mjs';
let speaks=0,cancels=0,latest,requests=0,lang='en',visible=true;
globalThis.window={document:{hidden:false,addEventListener(){},removeEventListener(){}},SpeechRecognition:class{constructor(){throw Error('no mic');}},SpeechSynthesisUtterance:class{constructor(text){this.text=text;}},speechSynthesis:{getVoices:()=>[{lang:'en-US',localService:true}],speak(u){speaks++;latest=u;},cancel(){cancels++;},addEventListener(){},removeEventListener(){}},addEventListener(){},removeEventListener(){}};
class Node{
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.handlers={};this.value='';this.checked=false;this.hidden=false;this.disabled=false;}
 append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
 after(n){n.parent=this.parent;this.parent.children.splice(this.parent.children.indexOf(this)+1,0,n);}
 replaceChildren(...nodes){this.children=[];this.append(...nodes);}
 setAttribute(k,v){this.attrs[k]=String(v);}
 removeAttribute(k){delete this.attrs[k];}
 addEventListener(k,fn){this.handlers[k]=fn;}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
 async click(){if(!this.disabled)return this.handlers.click?.({preventDefault(){}});}
 async submit(){return this.handlers.submit?.({preventDefault(){}});}
}
const root={createElement:tag=>new Node(tag)},all=node=>[node,...node.children.flatMap(all)],by=(node,cls)=>all(node).find(n=>String(n.className||'').split(' ').includes(cls));
let p=newProject('kitchen');
const service={status:async()=>({enabled:true,adultAuthenticated:true,consented:true,source:'fixture',model:'mock-test',remaining:3}),proposal:async()=>{requests++;const proposal={version:1,projectId:p.id,baseRevision:projectRevision(p),edits:[{op:'update',id:p.pieces[0].id,patch:{finish:p.pieces[0].finish==='walnut'?'oak':'walnut'}}],explanation:'Synthetic design fixture for reply playback.'};return {source:'fixture',model:'mock-test',proposal,review:validateProposal(p,proposal),remaining:2};}};
const panel=mountDesignerPanel({root,getProject:()=>p,getLanguage:()=>lang,testOnly:true,service,replyOptions:{isVisible:()=>visible,beforeRead:()=>true}});
await panel.refreshStatus();by(panel,'designer-prompt').value='Change finish';await by(panel,'designer-form').submit();
assert.equal(requests,1);assert.equal(speaks,0);assert.equal(all(panel).filter(n=>String(n.className||'').includes('reply-read')&&n.tag==='button'&&n.className.includes('reply-read')).length,1);
const audio=by(panel,'reply-read');assert.equal(audio.textContent,'Read test reply');
await audio.click();assert.equal(speaks,1);assert.match(latest.text,/Synthetic design fixture/);
assert.match(by(panel,'designer-assistant').children[0].textContent,/Test proposal/);
await by(panel,'reply-mute').click();assert.equal(cancels,1);await by(panel,'reply-mute').click();assert.equal(speaks,1);
await audio.click();visible=false;panel.refreshDictation();assert.equal(cancels,2);
visible=true;panel.refreshDictation();await audio.click();lang='ar';panel.setLanguage();assert.equal(cancels,3);
assert.equal(speaks,3);assert.equal(requests,1);
panel.dispose();
console.log('PASS actual designer panel fixture response is not read automatically, explicit audio keeps source label/transcript and model request count, mute/unmute/visibility/language stop without mic.');

// New replies only after explicit, session-only opt-in. The actual panel
// validates the fixture before announcing; request mode changes do not
// clear opt-in, but invalidated context/cancel does.
lang='en';visible=true;let autoRequests=0;
const beforeAuto=speaks;
const autoPanel=mountDesignerPanel({root,getProject:()=>p,getLanguage:()=>lang,testOnly:true,service:{status:service.status,proposal:async()=>{autoRequests++;return service.proposal();}},replyOptions:{isVisible:()=>visible,beforeRead:()=>true}});
await autoPanel.refreshStatus();
const toggle=by(autoPanel,'reply-auto');assert.equal(toggle.attrs['aria-pressed'],'false');
await toggle.click();assert.equal(toggle.attrs['aria-pressed'],'true');assert.equal(speaks,beforeAuto);
by(autoPanel,'designer-prompt').value='Change finish';await by(autoPanel,'designer-form').submit();
assert.equal(autoRequests,1);assert.equal(speaks,beforeAuto+1);assert.match(latest.text,/Synthetic design fixture/);
assert.equal(toggle.attrs['aria-pressed'],'true');
await by(autoPanel,'designer-discard').click();assert.equal(toggle.attrs['aria-pressed'],'false');
assert.equal(speaks,beforeAuto+1);
autoPanel.dispose();
console.log('PASS actual panel opt-in before first validated fixture proposal, no historical/automatic send, explicit discard resets and stops reply audio.');
