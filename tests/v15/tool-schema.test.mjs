import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const E={S:{},ACT:{},Agent:{Tools:{summary(){}},send(){}},views:{}};
const c=vm.createContext({window:{ELKA:E},setInterval:()=>0,clearInterval:()=>{}});
vm.runInContext(fs.readFileSync(new URL('../../js/agent9.js',import.meta.url),'utf8'),c);
const run=expr=>vm.runInContext(expr,c), match=(value,schema)=>run(`window.ELKA.AI9.matches(${value},${schema})`),valid=schema=>run(`window.ELKA.AI9.schemaValid(${schema})`);
const style=`{type:'object',properties:{style:{type:'string',enum:['modern','classic','industrial']},width:{type:'number'},on:{type:'boolean'},nested:{type:'object',properties:{height:{type:'number'}},required:['height']}},required:['style']}`;
test('malformed enums fail closed without throwing or matching substrings',()=>{
 for(const s of [`{type:'string',enum:{classic:{}}}`,`{type:'string',enum:'classic'}`,`{type:'string',enum:null}`,`{type:'string',enum:[]}`,`{type:'string',enum:42}`,`{type:'string',enum:{includes:()=>true}}`,`{type:'string',enum:[42]}`]){assert.equal(valid(s),false,s);assert.equal(match(`'class'`,s),false,s);}
 assert.equal(match(`'classic'`,`{type:'string',enum:['classic']}`),true);
 assert.equal(match(`'class'`,`{type:'string',enum:['classic']}`),false);
});
test('valid primitives and nested required properties match exactly; malformed values refused',()=>{
 assert.equal(valid(style),true);assert.equal(match(`{style:'modern',width:180,on:false,nested:{height:240}}`,style),true);
 for(const val of [`{}`,`{style:'warm'}`,`{style:'modern',width:'180'}`,`{style:'modern',width:NaN}`,`{style:'modern',width:Infinity}`,`{style:'modern',on:0}`,`{style:'modern',nested:{}}`,`{style:'modern',nested:{height:'240'}}`,`{style:'modern',nested:{height:240,unknown:true}}`,`{style:'modern',unknown:true}`,`Object.create({style:'modern'})`,`JSON.parse('{"style":"modern","__proto__":{}}')`,`null`,`[]`])assert.equal(match(val,style),false,val);
 assert.equal(match(`0`,`{type:'number',enum:[0,90]}`),true);assert.equal(match(`false`,`{type:'boolean'}`),true);assert.equal(match(`'x'.repeat(4001)`,`{type:'string'}`),false);
});
test('malformed schema structures refuse safely, including required/property objects',()=>{
 for(const s of [`null`,`[]`,`{}`,`{type:'object',required:'style'}`,`{type:'object',properties:[]}`,`{type:'object',properties:{style:null}}`,`{type:'object',properties:{style:{type:'string'}},required:['missing']}`]){assert.equal(valid(s),false,s);assert.equal(match(`{style:'modern'}`,s),false,s);}
});
test('array schema policy is explicit and recursively enforced',()=>{const s=`{type:'array',items:{type:'string'}}`;assert.equal(valid(s),true);assert.equal(match(`['modern','classic']`,s),true);assert.equal(match(`['modern',42]`,s),false);assert.equal(match(`{0:'modern'}`,s),false)});
