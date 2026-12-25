import assert from 'node:assert/strict';
import {createVoice} from './voice.mjs';
let active=false, red=0, restarts=0, speakCount=0, cancelCount=0, consent=false, lastRecognition, lastUtterance;
const events=new Map(), transcripts=[], statuses=[];
class Rec {
  constructor(){lastRecognition=this;}
  start(){active=true;restarts++;this.onstart?.();}
  abort(){active=false;red++;this.onend?.();}
}
class Utterance { constructor(text){this.text=text;lastUtterance=this;} }
const doc={hidden:false,addEventListener:(k,f)=>events.set(k,f),removeEventListener:k=>events.delete(k)};
globalThis.window={document:doc,SpeechRecognition:Rec,SpeechSynthesisUtterance:Utterance,confirm(message){assert.match(message,/18/);return consent;},speechSynthesis:{getVoices:()=>[{lang:'ar-SA',name:'local Arabic',localService:true},{lang:'en-US',name:'local English',localService:true},{lang:'ar-JO',name:'remote',localService:false}],speak(u){assert.equal(active,false);speakCount++;},cancel(){cancelCount++;}},addEventListener:(k,f)=>events.set(k,f),removeEventListener:k=>events.delete(k)};
const voice=createVoice({onTranscript:(value,meta)=>transcripts.push({value,meta}),onStatus:(state,detail)=>statuses.push({state,detail})});
assert.equal(voice.supported,true);
assert.equal(voice.start('en'),false);
assert.equal(restarts,0);
assert.equal(statuses.at(-1).state,'consent-required');
consent=true;
assert.equal(voice.start('ar'),true);
assert.equal(lastRecognition.lang,'ar-JO');
assert.equal(lastRecognition.continuous,false);
assert.equal(lastRecognition.interimResults,false);
assert.equal(voice.start('en'),false);
const result=lastRecognition.onresult;
const final=Object.assign([{transcript:'مطبخ خشبي'}],{isFinal:true});
result({results:[final]});
assert.equal(active,false);
assert.equal(transcripts.length,1);
assert.equal(transcripts[0].value,'مطبخ خشبي');
assert.equal(transcripts[0].meta.lang,'ar-JO');
result({results:[final]});
assert.equal(transcripts.length,1);
assert.equal(restarts,1);
assert.equal(voice.start('en'),true);
assert.equal(lastRecognition.lang,'en-US');
const late=lastRecognition.onresult;
assert.equal(voice.speak('مرحبا','ar'),true);
assert.equal(lastUtterance.lang,'ar-SA');
assert.equal(speakCount,1);
assert.equal(active,false);
late({results:[final]});
assert.equal(transcripts.length,1);
assert.equal(voice.start('en'),true);
assert.equal(cancelCount,1);
const stopped=lastRecognition.onresult;
voice.stop();
stopped({results:[final]});
assert.equal(transcripts.length,1);
assert.equal(active,false);
assert.equal(voice.start(),true);
doc.hidden=true;events.get('visibilitychange')();
assert.equal(active,false);
assert.equal(voice.start(),false);
doc.hidden=false;
voice.dispose();
assert.equal(events.size,0);
assert.equal(voice.start(),false);
assert.equal(voice.speak('hello'),false);
console.log('PASS: blocked non-adult/no consent, bilingual locale, final-only single transcript, no automatic restart, half-duplex TTS, old events ignored, stop/hidden/dispose, local Arabic fallback.');
