import assert from 'node:assert/strict';
import {previewMetadata,createPreviewPresentation,mountPresentation} from './presentation.mjs';
let active,disposed=0,rendered=[],resets=0,edits=[];
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.events={};this.isConnected=true;this.open=false;}
 append(...nodes){this.children.push(...nodes);}
 setAttribute(k,v){this.attrs[k]=v;}
 removeAttribute(k){delete this.attrs[k];delete this[k];}
 addEventListener(k,fn){this.events[k]=fn;}
 focus(){active=this;}
 remove(){this.isConnected=false;}
 showModal(){this.open=true;}
 close(){this.open=false;this.events.close?.();}
 click(){this.events.click?.();}
}
const source=new Element('button'),root={body:new Element('body'),createElement:t=>new Element(t),get activeElement(){return active}};
source.focus();
const p={room:{w:5000,d:4000,h:2700},pieces:[{id:'a'}]};
const meta=previewMetadata(p,'Walnut','en'),ar=previewMetadata(p,'جوز','ar');
assert.match(meta.alt,/3D model preview of Walnut/);assert.match(meta.alt,/5,000 × 4,000 × 2,700/);assert.match(ar.alt,/معاينة ثلاثية الأبعاد/);assert.equal(previewMetadata({},'').valid,false);
const ui=createPreviewPresentation({root,createRenderer:(canvas)=>({render(project){rendered.push(project);},reset(){resets++},dispose(){disposed++}}),onEdit:(...args)=>edits.push(args)});
assert.equal(ui.open(p,{title:'Walnut',details:{budget:1000}}),true);
const dialog=root.body.children[0],header=dialog.children[0],close=header.children[1],canvas=dialog.children[1],footer=dialog.children[3];
assert.equal(dialog.open,true);assert.equal(active,close);assert.notEqual(rendered[0],p);assert.match(canvas.attrs['aria-label'],/Walnut/);
ui.setLanguage('ar');assert.equal(dialog.dir,'rtl');assert.equal(close.textContent,'إغلاق المعاينة');
footer.children[0].click();assert.equal(resets,1);
close.click();assert.equal(dialog.open,false);assert.equal(active,source);assert.equal(disposed,1);assert.equal(edits.length,0);
assert.equal(ui.open(p,{title:'Walnut',details:{budget:1000}}),true);footer.children[1].click();
assert.equal(edits.length,1);assert.deepEqual(edits[0][0],p);assert.notEqual(edits[0][0],p);assert.equal(edits[0][1].budget,1000);
ui.dispose();assert.equal(dialog.isConnected,false);
console.log('PASS: bilingual accurate preview metadata, actual model clone, native-modal focus/close/reset, no edits unless explicit selection, cleanup.');

let lang='en', captures=[], imageEdits=[], pending;
const ui2=mountPresentation({root,getLanguage:()=>lang,onEdit:(...x)=>imageEdits.push(x),renderPreview:(model, camera)=>{captures.push([model,camera]);return 'data:image/png;base64,abc=';}});
source.focus();assert.equal(await ui2.show(p,'Actual model',{budget:123}),true);
const imageDialog=root.body.children[1],imageStage=imageDialog.children[1],img=imageStage.children[0],controls=imageDialog.children[3],edit2=controls.children[2];
assert.equal(img.hidden,false);assert.equal(img.src,'data:image/png;base64,abc=');assert.equal(edit2.disabled,false);assert.equal(captures[0][1].width,1400);assert.notEqual(captures[0][0],p);
lang='ar';ui2.setLanguage();assert.equal(imageDialog.dir,'rtl');assert.match(img.alt,/معاينة ثلاثية الأبعاد/);
edit2.click();assert.equal(imageEdits.length,1);assert.equal(imageDialog.open,false);assert.deepEqual(imageEdits[0][0],p);
const ui3=mountPresentation({root,renderPreview:()=>new Promise(r=>pending=r)});
const open=ui3.show(p,'Late model');await Promise.resolve();ui3.close();pending('data:image/png;base64,abc=');assert.equal(await open,false);
const ui4=mountPresentation({root,onEdit:()=>{throw Error('unexpected')},renderPreview:()=> 'https://example.com/image.png'});
assert.equal(await ui4.show(p),false);const bad=root.body.children[3];assert.equal(bad.children[1].children[0].hidden,true);assert.equal(bad.children[3].children[2].disabled,true);ui4.close();
console.log('PASS: actual local image capture, localized image alt, disabled edit until image ready, explicit edit, async-close stale result discarded, external URL rejected.');

let captures04=[], failDetailed=true, editHandoff=[];
const ui5=mountPresentation({root,getLanguage:()=>lang,renderPreview:(model,opts)=>{
 captures04.push([model,opts]);
 if(failDetailed&&opts.width===1400)throw Error('GPU limited');
 return {dataURL:'data:image/png;base64,xyz=',quality:opts.view==='room'?'concept':'enhanced'};
},onEdit:(model,details)=>editHandoff.push([model,details])});
lang='en';source.focus();assert.equal(await ui5.show(p,'Room model',{budget:7000}),true);
const d5=root.body.children[4],stage5=d5.children[1],foot5=d5.children[3],angles5=foot5.children[0],res5=foot5.children[1],edit5=foot5.children[2];
assert.equal(captures04.length,2);assert.equal(captures04[0][1].view,'room');assert.equal(captures04[0][1].perspective,true);assert.equal(captures04[1][1].width,880);
assert.match(stage5.children[1].textContent,/Detailed preview unavailable/);
assert.match(stage5.children[1].textContent,/Simplified 3D fallback/);
assert.equal(res5.children[1].attrs['aria-pressed'],'true');
assert.deepEqual(angles5.children.map(x=>x.textContent),['Eye-level room','Full model','Front','Top']);
failDetailed=false;angles5.children[1].click();await new Promise(r=>setTimeout(r,0));
assert.equal(captures04.at(-1)[1].view,'perspective');assert.match(stage5.children[1].textContent,/Enhanced materials and lighting/);
res5.children[0].click();await new Promise(r=>setTimeout(r,0));assert.equal(captures04.at(-1)[1].width,1400);
angles5.children[2].click();await new Promise(r=>setTimeout(r,0));assert.equal(captures04.at(-1)[1].view,'front');assert.equal(captures04.at(-1)[1].perspective,false);
angles5.children[3].click();await new Promise(r=>setTimeout(r,0));assert.equal(captures04.at(-1)[1].view,'overhead');assert.equal(captures04.at(-1)[1].perspective,false);
lang='ar';ui5.setLanguage();assert.equal(d5.dir,'rtl');assert.match(stage5.children[1].textContent,/محسنة/);
edit5.click();assert.deepEqual(editHandoff[0][0],p);assert.notEqual(editHandoff[0][0],p);assert.equal(editHandoff[0][1].budget,7000);
assert.equal(d5.open,false);
console.log('PASS v0.4: room default; four cameras; detailed/quick controls; same-view fallback; enhanced vs concept labels; Arabic labels and exact edit handoff.');

let stylingOptions=[];
const ui6=mountPresentation({root,renderPreview:(model,opts)=>{stylingOptions.push(opts);return {dataURL:'data:image/png;base64,abc=',quality:'enhanced',actualView:'room',styled:opts.styled};},onEdit:()=>{}});
assert.equal(await ui6.show(p,'Styled room'),true);
const d6=root.body.children[5],stage6=d6.children[1],check6=d6.children[2].children[0];
assert.equal(stylingOptions.at(-1).styled,true);assert.equal(stage6.attrs['data-styled'],'true');assert.match(stage6.children[1].textContent,/staging only, not editable furniture/);
check6.checked=false;check6.events.change();await new Promise(r=>setTimeout(r,0));
assert.equal(stylingOptions.at(-1).styled,false);assert.equal(stage6.attrs['data-styled'],'false');assert.doesNotMatch(stage6.children[1].textContent,/staging only/);
ui6.close();console.log('PASS optional presentation styling explicitly disclosed, pure-model toggle, same project.');
const cutaway=mountPresentation({root,renderPreview:()=>({dataURL:'data:image/png;base64,abc=',quality:'enhanced',actualView:'room-cutaway'})});
assert.equal(await cutaway.show(p,'Small room'),true);
const cs=root.body.children.at(-1).children[1];
assert.match(cs.children[0].alt,/Enhanced cutaway/);assert.match(cs.children[1].textContent,/camera is outside the room/);assert.equal(cs.attrs['data-actual-view'],'room-cutaway');cutaway.close();
console.log('PASS enhanced exterior cutaway truthfully identified, not claimed as inside-room view.');
