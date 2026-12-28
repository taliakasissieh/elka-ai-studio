import assert from 'node:assert/strict';
import {createReplyReader} from './reply-reader.mjs';
let speaks=0,cancels=0,mics=0,latest,listeners=new Map(),allowed=true,visible=true,before=true,language='en';
const voices=[{lang:'en-US',localService:true},{lang:'ar-JO',localService:true},{lang:'ar-JO',localService:false}];
const doc={hidden:false,addEventListener:(k,f)=>listeners.set(k,f),removeEventListener:k=>listeners.delete(k)};
globalThis.window={document:doc,SpeechRecognition:class{constructor(){mics++;throw Error('no mic');}},SpeechSynthesisUtterance:class{constructor(text){this.text=text;}},speechSynthesis:{getVoices:()=>voices,speak(u){speaks++;latest=u;assert.equal(u.voice.localService,true);},cancel(){cancels++;},addEventListener(){},removeEventListener(){}},addEventListener:(k,f)=>listeners.set(k,f),removeEventListener:k=>listeners.delete(k)};
class Node{children=[];attrs={};events={};disabled=false;append(...nodes){this.children.push(...nodes);}setAttribute(k,v){this.attrs[k]=v;}addEventListener(k,f){this.events[k]=f;}click(){if(!this.disabled)this.events.click?.();}}
const root={createElement:()=>new Node()};
const create=(testOnly=false)=>createReplyReader({root,getLanguage:()=>language,isAuthorized:()=>allowed,isVisible:()=>visible,beforeRead:()=>before,testOnly});
const r=create(true);
assert.equal(r.add({role:'user',text:'Private input',source:'fixture'}),null);
assert.equal(r.add({role:'assistant',text:'Wrong source',source:'workers-ai'}),null);
assert.equal(r.add({role:'assistant',text:'Local status',source:'local'}),null);
const a=r.add({role:'assistant',text:'A real test fixture explanation.',source:'fixture'}),b=r.add({role:'advisory',text:'هذا رد اختبار باللغة العربية.',source:'fixture'});
const [readA,stopA]=a.element.children,[readB,stopB]=b.element.children,mute=r.element.children[0];
assert.equal(readA.textContent,'Read test reply');assert.equal(speaks,0);
allowed=false;r.update('one');assert.equal(readA.disabled,true);
allowed=true;r.update('one');readA.click();assert.equal(speaks,1);assert.equal(latest.text,'A real test fixture explanation.');assert.equal(latest.lang,'en-US');assert.equal(stopA.disabled,false);
const oldEnd=latest.onend;readB.click();assert.equal(speaks,2);assert.equal(latest.lang,'ar-JO');oldEnd();assert.equal(stopB.disabled,false);
mute.click();assert.equal(mute.attrs['aria-pressed'],'true');assert.equal(readB.disabled,true);assert.equal(stopB.disabled,true);
mute.click();assert.equal(speaks,2);assert.equal(readB.disabled,false);
readB.click();language='ar';r.update('one');assert.equal(speaks,3);assert.equal(stopB.disabled,true);
assert.match(readB.textContent,/الاختبار/);
readB.click();r.update('changed');assert.equal(stopB.disabled,true);
readA.click();visible=false;r.update('changed');assert.equal(stopA.disabled,true);
visible=true;r.update('changed');before=false;readA.click();assert.equal(speaks,5);
before=true;readA.click();doc.hidden=true;listeners.get('visibilitychange')();doc.hidden=false;r.update('changed');assert.equal(stopA.disabled,true);
readA.click();a.remove();assert.equal(stopB.disabled,true);
r.clear();assert.equal(r.element.hidden,false);r.dispose();assert.equal(mics,0);
const real=create(false);assert.equal(real.add({role:'assistant',text:'Fixture',source:'fixture'}),null);
const m=real.add({role:'question',text:'Need a measurement?',source:'workers-ai'});assert.ok(m);
assert.equal(speaks,7); // no automatic audio
voices.splice(0,voices.length,{lang:'en-US',localService:false});
real.update('two');assert.equal(m.element.children[0].disabled,true);
real.dispose();assert.equal(mics,0);
console.log('PASS explicit source-gated reply, local voice only, Arabic/English actual transcript, mute/no resume, stale/cancel/context/visibility guards, no mic or automatic audio.');

voices.splice(0,voices.length,{lang:'en-US',localService:true},{lang:'ar-JO',localService:true});
language='en';allowed=true;visible=true;before=true;
const session=create(true),toggle=session.element.children[1],muteSession=session.element.children[0],startCount=speaks;
session.update('one');
assert.equal(toggle.attrs['aria-pressed'],'false');
assert.match(toggle.textContent,/test replies/);
const old=session.add({role:'assistant',text:'Old fixture reply.',source:'fixture'});
toggle.click();assert.equal(toggle.attrs['aria-pressed'],'true');assert.equal(speaks,startCount);
old.announceNew();assert.equal(speaks,startCount);
const newReply=session.add({role:'advisory',text:'New verified fixture advisory.',source:'fixture'});
newReply.announceNew();assert.equal(speaks,startCount+1);assert.equal(latest.text,'New verified fixture advisory.');
newReply.announceNew();assert.equal(speaks,startCount+1);
session.interrupt();assert.equal(toggle.attrs['aria-pressed'],'true');
const arabic=session.add({role:'question',text:'هل تفضل خشب البلوط؟',source:'fixture'});arabic.announceNew();
assert.equal(latest.lang,'ar-JO');assert.equal(speaks,startCount+2);
arabic.element.children[1].click();assert.equal(toggle.attrs['aria-pressed'],'false');
const quiet=session.add({role:'question',text:'Another reply?',source:'fixture'});quiet.announceNew();assert.equal(speaks,startCount+2);
toggle.click();muteSession.click();assert.equal(toggle.attrs['aria-pressed'],'false');muteSession.click();assert.equal(speaks,startCount+2);
toggle.click();session.update('two');assert.equal(toggle.attrs['aria-pressed'],'false');
toggle.click();language='ar';session.update('two');assert.equal(toggle.attrs['aria-pressed'],'false');
toggle.click();visible=false;session.update('two');assert.equal(toggle.attrs['aria-pressed'],'false');
visible=true;session.update('two');toggle.click();doc.hidden=true;listeners.get('visibilitychange')();doc.hidden=false;assert.equal(toggle.attrs['aria-pressed'],'false');
session.update('two');toggle.click();allowed=false;session.update('two');assert.equal(toggle.attrs['aria-pressed'],'false');allowed=true;
session.update('two');voices.splice(0,voices.length,{lang:'ar-JO',localService:false});session.update('two');assert.equal(toggle.disabled,true);
session.dispose();assert.equal(mics,0);
console.log('PASS session opt-in default off, no historical replay, one new validated reply EN/AR, interrupt retains choice but Stop/mute/context/language/hide/auth reset, remote voice refused.');

// Local device-native pause/resume for a validated reply never re-submits text.
const synth=window.speechSynthesis;let paused=false,speaking=false,pending=false,pauses=0,resumes=0;
Object.defineProperties(synth,{paused:{configurable:true,get:()=>paused},speaking:{configurable:true,get:()=>speaking},pending:{configurable:true,get:()=>pending}});
synth.speak=u=>{assert.equal(paused,false);speaks++;latest=u;speaking=true;};
synth.cancel=()=>{cancels++;speaking=false;pending=false;};
synth.pause=()=>{paused=true;pauses++;};synth.resume=()=>{paused=false;resumes++;};
voices.splice(0,voices.length,{lang:'en-US',localService:true},{lang:'ar-JO',localService:true});
language='en';const controls=create(true);controls.update('one');
const q=controls.add({role:'question',text:'هل تريد خشب البلوط؟',source:'fixture'});
const [readQ,stopQ,pauseQ]=q.element.children,baseSpeaks=speaks;
assert.equal(pauseQ.hidden,false);assert.equal(pauseQ.disabled,true);readQ.click();assert.equal(speaks,baseSpeaks+1);assert.equal(latest.lang,'ar-JO');
const utterance=latest,oldTerminal=utterance.onend;
assert.equal(pauseQ.disabled,false);pauseQ.click();assert.equal(pauses,1);assert.equal(paused,true);assert.equal(stopQ.disabled,false);assert.equal(readQ.disabled,true);assert.equal(pauseQ.attrs['aria-pressed'],'true');assert.equal(pauseQ.textContent,'Resume reply');
assert.match(controls.element.children[2].textContent,/Reply paused/);
pauseQ.click();assert.equal(paused,false);assert.equal(resumes,1);assert.equal(latest,utterance);assert.equal(speaks,baseSpeaks+1);assert.equal(pauseQ.attrs['aria-pressed'],'false');
pauseQ.click();stopQ.click();assert.equal(paused,false);assert.equal(stopQ.disabled,true);assert.equal(pauseQ.disabled,true);assert.equal(speaks,baseSpeaks+1);
readQ.click();oldTerminal();assert.equal(stopQ.disabled,false);pauseQ.click();controls.interrupt();assert.equal(paused,false);assert.equal(stopQ.disabled,true);assert.equal(speaks,baseSpeaks+2);
controls.dispose();
console.log('PASS native reply pause/resume in actual language, same utterance no replay, stop/interrupt while paused, stale terminal event ignored.');

// A browser can accept speak() without ever playing, or omit onend. The
// local reply remains in text; once stalled, audio never retries itself.
const realSetTimeout=globalThis.setTimeout,realClearTimeout=globalThis.clearTimeout;
let timers=new Map(),timerSeq=0;
globalThis.setTimeout=(fn,ms)=>{assert.equal(ms,1000);const id=++timerSeq;timers.set(id,fn);return id;};
globalThis.clearTimeout=id=>timers.delete(id);
try{
 const tick=()=>{assert.equal(timers.size,1);const [[id,fn]]=timers;timers.delete(id);fn();};
 synth.speak=u=>{speaks++;latest=u;};speaking=false;pending=false;paused=false;
 const watchdog=create(true);watchdog.update('one');
 const auto=watchdog.element.children[1],initial=speaks;auto.click();
 const silent=watchdog.add({role:'assistant',text:'The browser may not play this.',source:'fixture'});silent.announceNew();
 const silentUtterance=latest,lateEnd=silentUtterance.onend;
 for(let i=0;i<12;i++)tick();
 assert.equal(timers.size,0);assert.equal(auto.attrs['aria-pressed'],'false');assert.equal(silent.element.children[1].disabled,true);assert.equal(silent.element.children[0].disabled,false);assert.match(watchdog.element.children[2].textContent,/Local playback unavailable/);
 assert.equal(speaks,initial+1);
 const next=watchdog.add({role:'assistant',text:'Visible next reply.',source:'fixture'});next.announceNew();assert.equal(speaks,initial+1);
 // A real native speaking flag followed by silence without onend recovers idle.
 synth.speak=u=>{speaks++;latest=u;speaking=true;};next.element.children[0].click();tick();
 lateEnd();assert.equal(next.element.children[1].disabled,false);speaking=false;
 tick();tick();tick();assert.equal(timers.size,0);assert.equal(next.element.children[1].disabled,true);assert.equal(speaks,initial+2);
 // A paused reply does not time out or restart; Stop clears its watchdog.
 next.element.children[0].click();next.element.children[2].click();for(let i=0;i<15;i++)tick();
 assert.equal(next.element.children[1].disabled,false);assert.equal(speaks,initial+3);next.element.children[1].click();
 assert.equal(timers.size,0);watchdog.dispose();
}finally{globalThis.setTimeout=realSetTimeout;globalThis.clearTimeout=realClearTimeout;}
console.log('PASS silent native playback timeout and missing end-event recovery, no retry or history replay, pause does not restart, stop clears watchdog.');
