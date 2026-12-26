import assert from 'node:assert/strict';
import {createLocalDictation} from './local-dictation.mjs';
let queries=[],starts=0,aborts=0,installs=0,constructed=0,current,result='available',retain=true,allow=true,states=[],transcripts=[];
const handlers=new Map(),doc={hidden:false,addEventListener:(k,f)=>handlers.set(k,f),removeEventListener:k=>handlers.delete(k)};
class Recognition {
 static async available(options){queries.push(options);return typeof result==='function'?await result():result;}
 static install(){installs++;throw Error('NO installation');}
 constructor(){constructed++;current=this;this._local=false;}
 get processLocally(){return this._local;}
 set processLocally(v){if(retain)this._local=v;}
 start(){assert.equal(this.processLocally,true);assert.equal(this.continuous,false);assert.equal(this.interimResults,false);starts++;this.onstart?.();}
 abort(){aborts++;this.onend?.();}
}
const makeWindow=(RecognitionClass=Recognition,secure=true)=>({document:doc,isSecureContext:secure,SpeechRecognition:RecognitionClass,addEventListener:(k,f)=>handlers.set(k,f),removeEventListener:k=>handlers.delete(k)});
globalThis.window=makeWindow();
const create=()=>createLocalDictation({onStatus:s=>states.push(s),onTranscript:(text,meta)=>transcripts.push({text,meta}),beforeStart:()=>allow});
const d=create();
assert.equal(d.start('en'),false);assert.equal(starts,0);
assert.equal(await d.check('en'),true);
assert.equal(starts,0);assert.equal(constructed,0);assert.deepEqual(queries.at(-1),{langs:['en-US'],processLocally:true});
assert.equal(d.start('ar'),false);assert.equal(starts,0);
assert.equal(await d.check('ar'),true);
assert.deepEqual(queries.at(-1),{langs:['ar-JO'],processLocally:true});
assert.equal(d.start('ar'),true);assert.equal(starts,1);assert.equal(current.lang,'ar-JO');
assert.equal(d.start('ar'),false);assert.equal(await d.check('ar'),false);
const interim=[{transcript:'مؤقت'}];interim.isFinal=false;
current.onresult({results:[interim]});assert.equal(transcripts.length,0);
const final=[{transcript:'غيّر الخشب إلى بلوط فاتح بميزانية ١٢٥٠ دينار و٢٥٠ فلس'}];final.isFinal=true;
const firstResult=current.onresult,firstEnd=current.onend;
firstResult({results:[final]});
assert.deepEqual(transcripts,[{text:final[0].transcript,meta:{lang:'ar-JO',final:true}}]);
assert.equal(d.state(),'transcript');assert.equal(d.start('ar'),false);assert.equal(starts,1);
firstResult({results:[final]});firstEnd();assert.equal(transcripts.length,1);
assert.equal(await d.check('en'),true);assert.equal(d.start('en'),true);
firstEnd();firstResult({results:[final]});assert.equal(d.state(),'listening');
const oldResult=current.onresult;d.stop();oldResult({results:[final]});assert.equal(transcripts.length,1);assert.equal(d.state(),'idle');
assert.equal(await d.check('en'),true);assert.equal(d.start('en'),true);
const oversize=[{transcript:'x'.repeat(801)}];oversize.isFinal=true;
current.onresult({results:[oversize]});assert.equal(d.state(),'error');assert.equal(transcripts.length,1);
assert.equal(await d.check('en'),true);assert.equal(d.start('en'),true);
doc.hidden=true;handlers.get('visibilitychange')();doc.hidden=false;assert.equal(d.state(),'idle');
assert.equal(await d.check('ar'),true);assert.equal(d.start('ar'),true);handlers.get('pagehide')();assert.equal(d.state(),'idle');
const startCount=starts;
result='downloadable';assert.equal(await d.check('en'),false);assert.equal(d.start('en'),false);
result='downloading';assert.equal(await d.check('en'),false);
result='unavailable';assert.equal(await d.check('en'),false);
result=true;assert.equal(await d.check('en'),false);
result=()=>Promise.reject(Error('blocked'));assert.equal(await d.check('en'),false);
let resolve;result=()=>new Promise(r=>resolve=r);
const checking=d.check('en');d.stop();resolve('available');assert.equal(await checking,false);assert.equal(d.start('en'),false);
result='available';assert.equal(await d.check('en'),true);
allow=false;assert.equal(d.start('en'),false);assert.equal(starts,startCount);
allow=true;retain=false;assert.equal(await d.check('en'),true);assert.equal(d.start('en'),false);assert.equal(starts,startCount);
retain=true;assert.equal(await d.check('en'),true);
const now=Date.now;Date.now=()=>now()+61000;assert.equal(d.start('en'),false);Date.now=now;
d.dispose();assert.equal(handlers.size,0);
assert.equal(d.start('en'),false);assert.equal(await d.check('en'),false);
assert.equal(installs,0);assert.equal(starts,startCount);
console.log('PASS exact installed locale proof, one-use grant, local flag retained, final-only transcript, size limit, stale abort/hide/pagehide, no download/fallback/restart, blocked/unknown proof fails closed.');

for(const candidate of [undefined,class Legacy{static available(){throw Error('legacy must not query');}},class RemoteOnly{get processLocally(){return false;}}]){
 globalThis.window=makeWindow(candidate);
 if(candidate===undefined)globalThis.window.SpeechRecognition=undefined;
 const x=create();assert.equal(await x.check('en'),false);assert.equal(x.start('en'),false);x.dispose();
}
globalThis.window=makeWindow(Recognition,false);
const insecure=create();assert.equal(await insecure.check('en'),false);assert.equal(insecure.start('en'),false);insecure.dispose();
globalThis.window=makeWindow();
const noConsent=createLocalDictation();assert.equal(await noConsent.check('en'),true);assert.equal(noConsent.start('en'),false);noConsent.dispose();
assert.equal(starts,startCount);assert.equal(installs,0);
console.log('PASS unsupported legacy/browser/insecure context and default-deny consent never query remote recognition or start microphone.');
