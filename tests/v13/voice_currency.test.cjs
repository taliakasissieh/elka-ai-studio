const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const ELKA = {S:{settings:{voice:{}},chat:[],lang:'ar'},IC:{},ACT:{},ENV:{mode:'web'},t:k=>k,esc:s=>s,ic:()=>'',m:n=>'JOD '+n};
const sandbox = {window:{ELKA,addEventListener(){}}, navigator:{userAgent:'test'},document:{body:{dataset:{}},addEventListener(){}}};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../../js/voice.js'),'utf8'),sandbox);
const V=ELKA.Voice;
const cases = [
 ['JOD 0.49','ar','490 فلس'],['JOD 1.5','ar','دينار واحد و500 فلس'],['JOD 1,250.25','ar','1250 ديناراً أردنياً و250 فلس'],['1250.25 JOD','ar','1250 ديناراً أردنياً و250 فلس'],['0.001 د.أ','ar','1 فلس'],['د.أ 2.000','ar','ديناران'],['−JOD 2.375','ar','ناقص ديناران و375 فلس'],['JOD 1.1234','ar','1 فاصلة 1 2 3 4 دينار أردني'],['أبعاد 125.25 سم','ar','أبعاد 125.25 سنتيمتر'],['JOD 1.5','en','1.5 Jordanian dinars'],['1250.25 JOD','en','1250.25 Jordanian dinars'],['-JOD 2.375','en','minus 2.375 Jordanian dinars'],['JOD 1.00','en','1.00 Jordanian dinar'],['1250.25 cm','en','1250.25 centimetres']
];
for(const [input,lang,expected] of cases) assert.equal(V.prep(input,lang),expected,input);
let spoken;
V.speak=(text,options)=>{spoken={text,options};};
ELKA.S.chat.push({id:'test',role:'assistant',text:'السعر النهائي لهذا التصميم JOD 1,250.25'});
V.speakMsg('test',true);
assert.equal(spoken.options.lang,'ar');
assert.match(spoken.text,/1250 ديناراً أردنياً و250 فلس/);
console.log(cases.length+1,'passed (full voice engine + reply entry point; mock DOM).');
