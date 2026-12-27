import assert from 'node:assert/strict';
import {previewMetadata,createPreviewPresentation,mountPresentation} from './presentation.mjs';
let active,disposed=0,rendered=[],resets=0,edits=[];
class Element{
 constructor(tag){this.tag=tag;this.children=[];if(tag==='img'){this.naturalWidth=1400;this.naturalHeight=900;}this.attrs={};this.events={};this.isConnected=true;this.open=false;}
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
const imageDialog=root.body.children[1],imageStage=imageDialog.children[1],img=imageStage.children[0].children[0],controls=imageDialog.children[3],edit2=controls.children[2];
assert.equal(img.hidden,false);assert.equal(img.src,'data:image/png;base64,abc=');assert.equal(edit2.disabled,false);assert.equal(captures[0][1].width,1400);assert.notEqual(captures[0][0],p);
lang='ar';ui2.setLanguage();assert.equal(imageDialog.dir,'rtl');assert.match(img.alt,/معاينة ثلاثية الأبعاد/);
edit2.click();assert.equal(imageEdits.length,1);assert.equal(imageDialog.open,false);assert.deepEqual(imageEdits[0][0],p);
const ui3=mountPresentation({root,renderPreview:()=>new Promise(r=>pending=r)});
const open=ui3.show(p,'Late model');await Promise.resolve();ui3.close();pending('data:image/png;base64,abc=');assert.equal(await open,false);
const ui4=mountPresentation({root,onEdit:()=>{throw Error('unexpected')},renderPreview:()=> 'https://example.com/image.png'});
assert.equal(await ui4.show(p),false);const bad=root.body.children[3];assert.equal(bad.children[1].children[0].children[0].hidden,true);assert.equal(bad.children[3].children[2].disabled,true);ui4.close();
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
assert.deepEqual(angles5.children.filter(x=>!x.hidden).map(x=>x.textContent),['Eye-level room','Full model','Front','Top']);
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
assert.match(cs.children[0].children[0].alt,/Enhanced cutaway/);assert.match(cs.children[1].textContent,/camera is outside the room/);assert.equal(cs.attrs['data-actual-view'],'room-cutaway');cutaway.close();
console.log('PASS enhanced exterior cutaway truthfully identified, not claimed as inside-room view.');

let detailsCalls=[],detailHandoffs=[];
const dp={room:{w:5000,d:4000,h:2700},pieces:[{id:'cabinet-1',type:'wardrobe',w:1200,d:600,h:2400,interior:{front:'glass'}},{id:'cabinet-2',w:2200,d:950,h:800}]},ds={existing:true,selectedId:'cabinet-1',selectedLabel:{en:'Wardrobe',ar:'خزانة ملابس'},initialView:'detail',operations:{'cabinet-1':{door:1,drawer:.5}}};
const detailModal=mountPresentation({root,getLanguage:()=>lang,renderPreview:(model,opts)=>{detailsCalls.push({model,opts});return {dataURL:'data:image/png;base64,abc=',quality:'enhanced',actualView:opts.view,styled:opts.styled};},onEdit:(...x)=>detailHandoffs.push(x)});
lang='en';assert.equal(await detailModal.show(dp,'Current room',ds),true);
const dd=root.body.children.at(-1),dh=dd.children[0],dstage=dd.children[1],da=dd.children[3].children[0],de=dd.children[3].children[2];
assert.equal(detailsCalls.length,1);assert.deepEqual(detailsCalls[0].model,dp);assert.notEqual(detailsCalls[0].model,dp);assert.equal(detailsCalls[0].opts.view,'detail');assert.equal(detailsCalls[0].opts.focusId,'cabinet-1');assert.equal(detailsCalls[0].opts.quality,'full');assert.equal(detailsCalls[0].opts.width,880);assert.equal(detailsCalls[0].opts.height,1120);assert.deepEqual(detailsCalls[0].opts.operations,ds.operations);assert.equal(detailsCalls[0].opts.styled,false);
assert.equal(da.children[4].hidden,false);assert.equal(da.children[4].attrs['aria-pressed'],'true');assert.equal(dstage.attrs['data-focus-id'],'cabinet-1');assert.equal(dstage.attrs['data-preview-orientation'],'portrait');assert.equal(dstage.attrs['data-preview-width'],'880');assert.equal(dstage.attrs['data-preview-height'],'1120');
assert.equal(dh.children[0].children[0].textContent,'Wardrobe');assert.match(dstage.children[1].textContent,/Selected furniture only/);assert.match(dstage.children[1].textContent,/Opened doors and drawers/);assert.match(dstage.children[1].textContent,/studio reflections are illustrative/);assert.match(dstage.children[1].textContent,/not an installed light fixture/);assert.equal(dd.children[2].hidden,true);
dd.children[3].children[1].children[1].click();await new Promise(r=>setTimeout(r,0));assert.equal(detailsCalls.at(-1).opts.width,560);assert.equal(detailsCalls.at(-1).opts.height,720);assert.equal(dstage.attrs['data-preview-orientation'],'portrait');
lang='ar';detailModal.setLanguage();assert.match(dstage.children[1].textContent,/انعكاسات الاستوديو توضيحية/);assert.equal(dh.children[0].children[0].textContent,'خزانة ملابس');assert.equal(detailsCalls.length,2);
da.children[0].click();await new Promise(r=>setTimeout(r,0));assert.equal(detailsCalls.at(-1).opts.view,'room');assert.equal(detailsCalls.at(-1).opts.focusId,undefined);assert.equal(detailsCalls.at(-1).opts.width,880);assert.equal(detailsCalls.at(-1).opts.height,560);
da.children[4].click();await new Promise(r=>setTimeout(r,0));assert.equal(detailsCalls.at(-1).opts.focusId,'cabinet-1');de.click();assert.deepEqual(detailHandoffs[0][0],dp);assert.deepEqual(detailHandoffs[0][1],ds);
assert.equal(await detailModal.show(dp,'Invalid',{existing:true,selectedId:'missing',initialView:'detail'}),false);
assert.equal(await detailModal.show(dp,'Wide sofa',{existing:true,selectedId:'cabinet-2',initialView:'detail'}),true);assert.equal(detailsCalls.at(-1).opts.width,1400);assert.equal(detailsCalls.at(-1).opts.height,900);assert.equal(dstage.attrs['data-preview-orientation'],'landscape');detailModal.close();
const failedDetail=mountPresentation({root,renderPreview:()=>{throw Error('unavailable')},onEdit:(...x)=>detailHandoffs.push(x)});assert.equal(await failedDetail.show(dp,'Current room',ds),false);const fd=root.body.children.at(-1);assert.equal(fd.children[3].children[2].disabled,false);fd.children[3].children[2].click();assert.deepEqual(detailHandoffs.at(-1)[0],dp);
console.log('PASS exact selected furniture detail, operation state, bilingual heading, isolated/no styling, no forced renders, portrait tall detail/landscape wide detail, valid return even after capture failure.');

// Save is a user gesture against the latest decoded local image, not another
// model capture or project export. The stub captures the native anchor request.
let downloadRequests=[],saveCaptures=[],allowNativeDownload=true,resolveSave;
const saveRoot={body:new Element('body'),get activeElement(){return active},createElement(tag){
 const e=new Element(tag);
 if(tag==='a'&&allowNativeDownload){e.download='';e.click=()=>downloadRequests.push({href:e.href,filename:e.download,element:e});}
 return e;
}};
let saveLang='en';
const saveModal=mountPresentation({root:saveRoot,getLanguage:()=>saveLang,renderPreview:(_model,opts)=>{saveCaptures.push(opts);return new Promise(resolve=>resolveSave=resolve);}});
const openingSave=saveModal.show(dp,'Private project title',ds);await Promise.resolve();
const saveDialog=saveRoot.body.children[0],saveStage=saveDialog.children[1],saveImage=saveStage.children[0].children[0],saveAction=saveDialog.children[3].children[3];
assert.equal(saveAction.disabled,true);saveAction.click();assert.equal(downloadRequests.length,0);
resolveSave({dataURL:'data:image/png;base64,abc=',quality:'enhanced',actualView:'detail'});
assert.equal(await openingSave,true);assert.equal(saveAction.disabled,false);saveAction.click();
assert.equal(downloadRequests.length,1);assert.equal(downloadRequests[0].href,saveImage.src);assert.equal(downloadRequests[0].filename,'ELKA-render.png');assert.equal(downloadRequests[0].element.isConnected,false);assert.equal(saveCaptures.length,1);assert.match(saveStage.children[1].textContent,/Image download requested/);
saveLang='ar';saveModal.setLanguage();assert.equal(saveAction.textContent,'حفظ صورة العرض');assert.match(saveStage.children[1].textContent,/تم طلب تنزيل الصورة/);
saveDialog.children[3].children[0].children[1].click();await Promise.resolve();assert.equal(saveAction.disabled,true);saveAction.click();assert.equal(downloadRequests.length,1);
resolveSave({dataURL:'data:image/jpeg;base64,xyz=',quality:'concept',actualView:'perspective'});
await new Promise(r=>setTimeout(r,0));assert.equal(saveAction.disabled,false);saveAction.click();assert.equal(downloadRequests.at(-1).filename,'ELKA-render.jpg');assert.equal(downloadRequests.at(-1).href,'data:image/jpeg;base64,xyz=');assert.equal(saveCaptures.length,2);
allowNativeDownload=false;saveAction.click();assert.equal(downloadRequests.length,2);assert.match(saveStage.children[1].textContent,/التنزيل غير متاح هنا/);assert.equal(saveImage.hidden,false);
saveModal.close();assert.equal(saveAction.disabled,true);saveAction.click();assert.equal(downloadRequests.length,2);
const badSaveModal=mountPresentation({root:saveRoot,renderPreview:()=>{throw Error('GPU failed')}});
assert.equal(await badSaveModal.show(p),false);const badSaveAction=saveRoot.body.children.at(-1).children[3].children[3];assert.equal(badSaveAction.disabled,true);badSaveAction.click();assert.equal(downloadRequests.length,2);badSaveModal.close();
console.log('PASS exact current local image download, neutral file/type, EN/AR live status, unsupported-browser fallback, no extra render or stale/failed download.');

// Inspect the already-decoded pixels; no new renderer call, state mutation or
// image source manipulation. Reset on camera change and modal close.
let zoomCalls=0,zoomLang='en',zoomPending;
const zoomModal=mountPresentation({root,getLanguage:()=>zoomLang,renderPreview:()=>{zoomCalls++;return new Promise(resolve=>zoomPending=resolve)}});
const zoomOpen=zoomModal.show(p,'Actual room');await Promise.resolve();
const zd=root.body.children.at(-1),zv=zd.children[1].children[0],zi=zv.children[0],zt=zd.children[0].children[2].children[0],fit=zt.children[0],actual=zt.children[1];
assert.equal(fit.disabled,true);assert.equal(actual.disabled,true);actual.click();assert.equal(zv.attrs['data-zoom'],'fit');
zoomPending({dataURL:'data:image/png;base64,abc=',quality:'enhanced',actualView:'room'});
assert.equal(await zoomOpen,true);assert.equal(fit.attrs['aria-pressed'],'true');assert.equal(actual.disabled,false);
zv.scrollWidth=1400;zv.scrollHeight=900;zv.clientWidth=400;zv.clientHeight=250;
actual.click();assert.equal(zv.attrs['data-zoom'],'actual');assert.equal(actual.attrs['aria-pressed'],'true');assert.equal(zv.tabIndex,0);assert.equal(zv.scrollLeft,500);assert.equal(zv.scrollTop,325);assert.equal(zi.src,'data:image/png;base64,abc=');assert.equal(zoomCalls,1);
zv.events.keydown({key:'ArrowRight',preventDefault(){}});assert.equal(zv.scrollLeft,548);
zoomLang='ar';zoomModal.setLanguage();assert.match(actual.textContent,/الحجم الفعلي/);assert.equal(actual.attrs['aria-pressed'],'true');assert.equal(zoomCalls,1);
fit.click();assert.equal(zv.attrs['data-zoom'],'fit');assert.equal(zv.scrollLeft,0);assert.equal(zv.tabIndex,-1);assert.equal(zi.attrs.style,undefined);
actual.click();zd.children[3].children[0].children[1].click();await Promise.resolve();assert.equal(zv.attrs['data-zoom'],'fit');assert.equal(actual.disabled,true);assert.equal(zoomCalls,2);
zoomPending({dataURL:'data:image/png;base64,xyz=',quality:'enhanced',actualView:'perspective'});await new Promise(r=>setTimeout(r,0));assert.equal(actual.disabled,false);assert.equal(fit.attrs['aria-pressed'],'true');actual.click();zoomModal.close();assert.equal(actual.disabled,true);assert.equal(zv.attrs['data-zoom'],'fit');assert.equal(zv.scrollLeft,0);
console.log('PASS decoded actual-pixel inspection, fit/100%, accessible keyboard pan, no extra render, bilingual labels and camera/close reset.');

// Optical labels follow the actual renderer, never merely the requested tier.
// Default display glass must be detected through canonical interiorFor().
const opticsProject={room:{w:4000,d:3500,h:2700},pieces:[{id:'display-optics',type:'display',w:900,d:450,h:2300}]};
let opticalResult={quality:'enhanced',optics:'scene-reflection'};
const opticalModal=mountPresentation({root,getLanguage:()=>lang,renderPreview:()=>({dataURL:'data:image/png;base64,abc=',...opticalResult})});
lang='en';assert.equal(await opticalModal.show({...opticsProject,pieces:[...opticsProject.pieces,{id:'vanity-optics',type:'vanity',w:1200,d:500,h:1800}]},'Mirror and glazing'),true);
let opticalStage=root.body.children.at(-1).children[1];
assert.match(opticalStage.children[1].textContent,/Some visible mirrors reflect the actual model/);
assert.equal(opticalStage.attrs['data-preview-optics'],'scene-reflection');
lang='ar';opticalModal.setLanguage();assert.match(opticalStage.children[1].textContent,/تعكس بعض المرايا الظاهرة النموذج الفعلي/);opticalModal.close();
lang='en';opticalResult={quality:'enhanced',optics:'studio'};
assert.equal(await opticalModal.show(opticsProject,'Display glazing'),true);
assert.match(opticalStage.children[1].textContent,/studio reflections are illustrative/);
assert.doesNotMatch(opticalStage.children[1].textContent,/reflect the actual model/);opticalModal.close();
opticalResult={quality:'concept',optics:'scene-reflection'};
assert.equal(await opticalModal.show(opticsProject,'Display glazing'),true);
assert.match(opticalStage.children[1].textContent,/Simplified views reduce reflection and transparency detail/);
assert.doesNotMatch(opticalStage.children[1].textContent,/reflect the actual model/);
assert.equal(opticalStage.attrs['data-preview-optics'],'');opticalModal.close();
console.log('PASS verified optics metadata, canonical default glazing, bilingual and fallback-safe disclosure.');

// Styling disclosure must reflect the actual rendered storage contents, never
// merely a requested style. Pure, detail and concept remain truthful.
let storageResult={quality:'enhanced',styled:true,storageStyling:true};
const storageModal=mountPresentation({root,getLanguage:()=>lang,renderPreview:()=>({dataURL:'data:image/png;base64,abc=',...storageResult})});
lang='en';assert.equal(await storageModal.show(opticsProject,'Storage styling'),true);
let storageStage=root.body.children.at(-1).children[1];
assert.equal(storageStage.attrs['data-storage-styling'],'true');assert.match(storageStage.children[1].textContent,/not editable products, are excluded from the estimate and BOM, and are not proof of storage capacity/);
lang='ar';storageModal.setLanguage();assert.match(storageStage.children[1].textContent,/ولا تثبت سعة التخزين/);storageModal.close();
lang='en';storageResult={quality:'enhanced',styled:false,storageStyling:true};
assert.equal(await storageModal.show(opticsProject,'Pure'),true);assert.equal(storageStage.attrs['data-storage-styling'],'false');assert.doesNotMatch(storageStage.children[1].textContent,/proof of storage capacity/);storageModal.close();
storageResult={quality:'concept',styled:true,storageStyling:true};
assert.equal(await storageModal.show(opticsProject,'Concept'),true);assert.equal(storageStage.attrs['data-storage-styling'],'false');assert.doesNotMatch(storageStage.children[1].textContent,/proof of storage capacity/);storageModal.close();
storageResult={quality:'enhanced',styled:true,storageStyling:false};
assert.equal(await storageModal.show(opticsProject,'No contents'),true);assert.equal(storageStage.attrs['data-storage-styling'],'false');storageModal.close();
console.log('PASS actual wardrobe styling disclosure, pure and fallback suppression, EN/AR.');

// Display staging is independent of wardrobe textiles; never assert a display
// contains props when styling is suppressed or the renderer falls back.
let displayResult={quality:'enhanced',styled:true,displayStyling:true};
const displayModal=mountPresentation({root,getLanguage:()=>lang,renderPreview:()=>({dataURL:'data:image/png;base64,abc=',...displayResult})});
lang='en';assert.equal(await displayModal.show(opticsProject,'Display styling'),true);
const displayStage=root.body.children.at(-1).children[1];
assert.equal(displayStage.attrs['data-display-styling'],'true');
assert.equal(displayStage.attrs['data-storage-styling'],'false');
assert.match(displayStage.children[1].textContent,/Illustrative display contents only; not editable products, not included in the estimate or BOM, and not proof of storage capacity/);
lang='ar';displayModal.setLanguage();assert.match(displayStage.children[1].textContent,/محتويات خزائن العرض توضيحية فقط/);displayModal.close();
lang='en';
for(const result of [
 {quality:'enhanced',styled:false,displayStyling:true},
 {quality:'concept',styled:true,displayStyling:true},
 {quality:'enhanced',styled:true,displayStyling:false}
]){
 displayResult=result;assert.equal(await displayModal.show(opticsProject,'No display styling'),true);
 assert.equal(displayStage.attrs['data-display-styling'],'false');
 assert.doesNotMatch(displayStage.children[1].textContent,/Illustrative display contents only/);
 displayModal.close();
}
console.log('PASS actual display styling disclosure, pure and fallback suppression, EN/AR.');

// Table styling is measured optional scene detail, not editable products.
let tableResult={quality:'enhanced',styled:true,tableStyling:true};
const tableModal=mountPresentation({root,getLanguage:()=>lang,renderPreview:()=>({dataURL:'data:image/png;base64,abc=',...tableResult})});
lang='en';assert.equal(await tableModal.show(opticsProject,'Table styling'),true);
const tableStage=root.body.children.at(-1).children[1];
assert.equal(tableStage.attrs['data-table-styling'],'true');
assert.equal(tableStage.attrs['data-display-styling'],'false');
assert.match(tableStage.children[1].textContent,/Table settings and tabletop accessories are illustrative styling only; not editable products, not included in the estimate or BOM, and not proof of seating capacity/);
lang='ar';tableModal.setLanguage();assert.match(tableStage.children[1].textContent,/تنسيق المائدة وإكسسوارات أسطح الطاولات للعرض التوضيحي فقط/);tableModal.close();
lang='en';
for(const result of [
 {quality:'enhanced',styled:false,tableStyling:true},
 {quality:'concept',styled:true,tableStyling:true},
 {quality:'enhanced',styled:true,tableStyling:false}
]){
 tableResult=result;assert.equal(await tableModal.show(opticsProject,'No table styling'),true);
 assert.equal(tableStage.attrs['data-table-styling'],'false');
 assert.doesNotMatch(tableStage.children[1].textContent,/Table settings and tabletop accessories are illustrative styling only/);
 tableModal.close();
}
console.log('PASS actual table styling disclosure, pure and fallback suppression, EN/AR.');

// A specialized dining focus is a view-only true interior. It is not a
// claim that all furniture is framed, and never appears in cutaway/fallback.
let diningResult={quality:'enhanced',actualView:'room',diningFocus:true};
const diningModal=mountPresentation({root,getLanguage:()=>lang,renderPreview:()=>({dataURL:'data:image/png;base64,abc=',...diningResult})});
lang='en';assert.equal(await diningModal.show(opticsProject,'Dining focus'),true);
const diningStage=root.body.children.at(-1).children[1];
assert.equal(diningStage.attrs['data-dining-focus'],'true');
assert.match(diningStage.children[1].textContent,/Dining-focused eye-level view from inside the modeled room.*choose Full model to inspect all furniture/);
lang='ar';diningModal.setLanguage();assert.match(diningStage.children[1].textContent,/منظور بمستوى النظر من داخل الغرفة المصممة/);diningModal.close();
lang='en';
for(const result of [
 {quality:'enhanced',actualView:'room-cutaway',diningFocus:true},
 {quality:'concept',actualView:'perspective',diningFocus:true},
 {quality:'enhanced',actualView:'room',diningFocus:false},
 {quality:'enhanced',actualView:'perspective',diningFocus:true}
]){
 diningResult=result;assert.equal(await diningModal.show(opticsProject,'Other camera'),true);
 assert.equal(diningStage.attrs['data-dining-focus'],'false');
 assert.doesNotMatch(diningStage.children[1].textContent,/Dining-focused eye-level view from inside the modeled room/);
 diningModal.close();
}
console.log('PASS true dining focal camera disclosure, cutaway/full/concept suppression, EN/AR.');

// A rounded profile is real model intent, not optional picture styling.
// It remains unquoted in pure and simplified views, but not unrelated details.
const {newProject:profileProject,applyEdit:profileEdit}=await import('./model.mjs');
const rectangularProject=profileProject('dining'),profileTable=rectangularProject.pieces.find(p=>p.type==='dining-table'),profileChair=rectangularProject.pieces.find(p=>p.type==='chair');
const roundedProject=profileEdit(rectangularProject,{op:'update',id:profileTable.id,patch:{tableProfile:'rounded'}});
let profileResult={quality:'enhanced',actualView:'room',styled:false};
const profileModal=mountPresentation({root,getLanguage:()=>lang,renderPreview:(_,opts)=>({dataURL:'data:image/png;base64,abc=',...profileResult,actualView:opts.view==='detail'?'detail':profileResult.actualView})});
const profileStage=root.body.children.at(-1).children[1];lang='en';
assert.equal(await profileModal.show(roundedProject,'Rounded tabletop'),true);
assert.match(profileStage.children[1].textContent,/Rounded tabletop corners and support placement are conceptual.*unquoted.*rectangular clearance/);
lang='ar';profileModal.setLanguage();assert.match(profileStage.children[1].textContent,/زوايا سطح الطاولة المستديرة.*غير مسعّرة/);profileModal.close();
lang='en';profileResult={quality:'concept',actualView:'perspective',styled:false};assert.equal(await profileModal.show(roundedProject,'Simplified rounded tabletop'),true);
assert.match(profileStage.children[1].textContent,/Rounded tabletop corners and support placement are conceptual/);profileModal.close();
assert.equal(await profileModal.show(rectangularProject,'Legacy rectangular tabletop'),true);
assert.doesNotMatch(profileStage.children[1].textContent,/Rounded tabletop corners/);profileModal.close();
profileResult={quality:'enhanced',actualView:'room',styled:false};
assert.equal(await profileModal.show(roundedProject,'Chair detail',{existing:true,selectedId:profileChair.id,initialView:'detail'}),true);
assert.doesNotMatch(profileStage.children[1].textContent,/Rounded tabletop corners/);profileModal.close();
assert.equal(await profileModal.show(roundedProject,'Table detail',{existing:true,selectedId:profileTable.id,initialView:'detail'}),true);
assert.match(profileStage.children[1].textContent,/Rounded tabletop corners/);profileModal.close();
console.log('PASS actual rounded profile unquoted disclosure, EN/AR, pure and simplified views and selected detail scope.');

// Sectional handedness is actual geometry, not optional picture styling;
// the right configuration needs a supplier quote even in simplified views.
let leftSectional=profileEdit(profileProject('custom'),{op:'add',piece:{id:'sectional',type:'sectional',x:500,z:500,w:2900,d:1750,h:850,rotation:0,finish:'sand'}});
leftSectional=profileEdit(leftSectional,{op:'add',piece:{id:'chair',type:'chair',x:4000,z:3000,w:500,d:550,h:840,rotation:0,finish:'sand'}});
const rightSectional=profileEdit(leftSectional,{op:'update',id:'sectional',patch:{sectionalHand:'right'}});
lang='en';profileResult={quality:'enhanced',actualView:'room',styled:false};assert.equal(await profileModal.show(rightSectional,'Right sectional'),true);
assert.match(profileStage.children[1].textContent,/Right-chaise sectional configuration and assembly are unquoted.*rectangular clearance/);
lang='ar';profileModal.setLanguage();assert.match(profileStage.children[1].textContent,/تكوين كنبة الزاوية بامتداد يمين.*غير مسعّرين/);profileModal.close();
lang='en';profileResult={quality:'concept',actualView:'perspective',styled:false};assert.equal(await profileModal.show(rightSectional,'Simplified right sectional'),true);
assert.match(profileStage.children[1].textContent,/Right-chaise sectional configuration and assembly are unquoted/);profileModal.close();
assert.equal(await profileModal.show(leftSectional,'Legacy left sectional'),true);
assert.doesNotMatch(profileStage.children[1].textContent,/Right-chaise sectional configuration/);profileModal.close();
profileResult={quality:'enhanced',actualView:'room',styled:false};
assert.equal(await profileModal.show(rightSectional,'Chair detail',{existing:true,selectedId:'chair',initialView:'detail'}),true);
assert.doesNotMatch(profileStage.children[1].textContent,/Right-chaise sectional configuration/);profileModal.close();
assert.equal(await profileModal.show(rightSectional,'Sectional detail',{existing:true,selectedId:'sectional',initialView:'detail'}),true);
assert.match(profileStage.children[1].textContent,/Right-chaise sectional configuration/);profileModal.close();
console.log('PASS actual right sectional unquoted disclosure, EN/AR, pure and simplified views and selected detail scope.');

// Independent upholstery is actual model appearance, not optional decor;
// it remains unquoted in pure/simplified renders and combines with handedness.
const customFabric=profileEdit(rightSectional,{op:'update',id:'sectional',patch:{upholsteryProfile:'boucle-taupe'}});
lang='en';profileResult={quality:'enhanced',actualView:'room',styled:false};assert.equal(await profileModal.show(customFabric,'Custom upholstery'),true);
assert.match(profileStage.children[1].textContent,/Selected upholstery colours and textures are illustrative, not verified supplier swatches.*unquoted/);
assert.match(profileStage.children[1].textContent,/Right-chaise sectional configuration/);
lang='ar';profileModal.setLanguage();assert.match(profileStage.children[1].textContent,/ألوان وخامات التنجيد المحددة توضيحية.*غير مسعّرين/);profileModal.close();
lang='en';profileResult={quality:'concept',actualView:'perspective',styled:false};assert.equal(await profileModal.show(customFabric,'Simplified custom upholstery'),true);
assert.match(profileStage.children[1].textContent,/Selected upholstery colours and textures are illustrative/);profileModal.close();
assert.equal(await profileModal.show(rightSectional,'Standard upholstery'),true);
assert.doesNotMatch(profileStage.children[1].textContent,/Selected upholstery colours and textures/);assert.match(profileStage.children[1].textContent,/Right-chaise sectional configuration/);profileModal.close();
profileResult={quality:'enhanced',actualView:'room',styled:false};
assert.equal(await profileModal.show(customFabric,'Chair detail',{existing:true,selectedId:'chair',initialView:'detail'}),true);
assert.doesNotMatch(profileStage.children[1].textContent,/Selected upholstery colours and textures/);profileModal.close();
assert.equal(await profileModal.show(customFabric,'Sectional detail',{existing:true,selectedId:'sectional',initialView:'detail'}),true);
assert.match(profileStage.children[1].textContent,/Selected upholstery colours and textures/);profileModal.close();
console.log('PASS actual upholstery unquoted disclosure, EN/AR, handedness combination, pure and simplified views and selected detail scope.');

// Explicit living-room seating camera is a request separate from the actual
// renderer result. It keeps room styling/operations and all prior camera indices.
const seatProject=profileProject('living'),seat=seatProject.pieces.find(p=>p.type==='sofa'),seatDetails={existing:true,selectedId:seat.id,operations:{[seat.id]:{door:0,drawer:0}},selectedLabel:{en:'Sofa',ar:'كنبة'}};
let seatResult={quality:'enhanced',actualView:'room',seatingFocus:true},seatCalls=[],seatEdits=[];
const seatModal=mountPresentation({root,getLanguage:()=>lang,renderPreview:(p,opts)=>{seatCalls.push({p,opts});return {dataURL:'data:image/png;base64,abc=',quality:seatResult.quality,actualView:opts.view==='room'?seatResult.actualView:opts.view,seatingFocus:seatResult.seatingFocus,styled:opts.styled}},onEdit:(...args)=>seatEdits.push(args)});
lang='en';assert.equal(await seatModal.show(seatProject,'Living room',seatDetails),true);
const seatDialog=root.body.children.at(-1),seatStage=seatDialog.children[1],seatAngles=seatDialog.children[3].children[0],seatButton=seatAngles.children[5],seatStyling=seatDialog.children[2],seatStyleCheck=seatStyling.children[0];
assert.equal(seatButton.attrs['data-preview-camera'],'seating');assert.equal(seatButton.hidden,false);assert.equal(seatButton.textContent,'Seating view');assert.equal(seatCalls[0].opts.view,'room');assert.equal(seatCalls[0].opts.seatingFocus,undefined);assert.equal(seatStage.attrs['data-seating-focus'],'false');
seatButton.click();await new Promise(r=>setTimeout(r,0));assert.equal(seatCalls.at(-1).opts.view,'room');assert.equal(seatCalls.at(-1).opts.seatingFocus,true);assert.equal(seatCalls.at(-1).opts.styled,true);assert.deepEqual(seatCalls.at(-1).opts.operations,seatDetails.operations);assert.equal(seatButton.attrs['aria-pressed'],'true');assert.equal(seatStyling.hidden,false);assert.equal(seatStage.attrs['data-seating-focus'],'true');assert.match(seatStage.children[1].textContent,/Seating-focused eye-level view from inside the modeled room.*Full model/);assert.match(seatStage.children[0].children[0].alt,/Seating-focused room view/);
lang='ar';seatModal.setLanguage();assert.equal(seatButton.textContent,'منظر الجلسة');assert.match(seatStage.children[1].textContent,/يركّز على الكنبة والمقاعد المجاورة/);
lang='en';seatStyleCheck.checked=false;seatStyleCheck.events.change();await new Promise(r=>setTimeout(r,0));assert.equal(seatCalls.at(-1).opts.seatingFocus,true);assert.equal(seatCalls.at(-1).opts.styled,false);assert.equal(seatStage.attrs['data-seating-focus'],'true');
for(const [result,pattern] of [
 [{quality:'enhanced',actualView:'room',seatingFocus:false},/showing the regular room view instead/],
 [{quality:'enhanced',actualView:'room-cutaway',seatingFocus:true},/showing an exterior cutaway instead/],
 [{quality:'concept',actualView:'perspective',seatingFocus:true},/showing a model preview instead/]
]){
 seatResult=result;seatButton.click();await new Promise(r=>setTimeout(r,0));assert.equal(seatStage.attrs['data-seating-focus'],'false');assert.match(seatStage.children[1].textContent,pattern);assert.doesNotMatch(seatStage.children[1].textContent,/Seating-focused eye-level view from inside/);assert.doesNotMatch(seatStage.children[0].children[0].alt,/Seating-focused room view/);
}
seatResult={quality:'enhanced',actualView:'room',seatingFocus:true};seatAngles.children[1].click();await new Promise(r=>setTimeout(r,0));assert.equal(seatCalls.at(-1).opts.view,'perspective');assert.equal(seatCalls.at(-1).opts.seatingFocus,undefined);assert.equal(seatStage.attrs['data-seating-focus'],'false');assert.equal(seatStyling.hidden,true);
seatAngles.children[4].click();await new Promise(r=>setTimeout(r,0));assert.equal(seatCalls.at(-1).opts.view,'detail');assert.equal(seatCalls.at(-1).opts.focusId,seat.id);assert.equal(seatCalls.at(-1).opts.seatingFocus,undefined);assert.equal(seatStage.attrs['data-seating-focus'],'false');
seatDialog.children[3].children[2].click();assert.deepEqual(seatEdits.at(-1)[0],seatProject);assert.deepEqual(seatEdits.at(-1)[1],seatDetails);
assert.equal(await seatModal.show({...seatProject,kind:'custom'},'Custom room'),true);assert.equal(seatButton.hidden,true);const beforeCalls=seatCalls.length;seatButton.click();await new Promise(r=>setTimeout(r,0));assert.equal(seatCalls.length,beforeCalls);seatModal.close();
assert.equal(await seatModal.show({...seatProject,pieces:seatProject.pieces.filter(p=>!['sofa','sectional'].includes(p.type))},'No seating'),true);assert.equal(seatButton.hidden,true);seatModal.close();
console.log('PASS explicit living seating camera request/actual distinction, EN/AR, style and operation handoff, fallback suppression, eligible-only button and unchanged model.');

// Custom glazing is a model property, not optional styling; disclose only
// on the actual relevant model or selected detail, including native fallback.
let standardGlazing=profileEdit(profileProject('custom'),{op:'add',piece:{id:'glass',type:'display',x:500,z:500,w:900,d:450,h:2300,rotation:0,finish:'walnut'}});
standardGlazing=profileEdit(standardGlazing,{op:'add',piece:{id:'chair',type:'chair',x:2200,z:1500,w:500,d:550,h:840,rotation:0,finish:'sand'}});
const customGlazing=profileEdit(standardGlazing,{op:'update',id:'glass',patch:{glazingProfile:'bronze-smoked'}});
lang='en';profileResult={quality:'enhanced',actualView:'room',styled:false};assert.equal(await profileModal.show(customGlazing,'Bronze glass'),true);
assert.match(profileStage.children[1].textContent,/Custom glass tint and treatment are illustrative.*unquoted/);assert.equal((profileStage.children[1].textContent.match(/Custom glass tint and treatment/g)||[]).length,1);
lang='ar';profileModal.setLanguage();assert.match(profileStage.children[1].textContent,/لون الزجاج المخصص ومعالجته توضيحيان.*غير مسعّرة/);profileModal.close();
lang='en';profileResult={quality:'concept',actualView:'perspective',styled:false};assert.equal(await profileModal.show(customGlazing,'Simplified glass'),true);assert.match(profileStage.children[1].textContent,/Custom glass tint and treatment are illustrative.*simplified views/);profileModal.close();
assert.equal(await profileModal.show(standardGlazing,'Standard glass'),true);assert.doesNotMatch(profileStage.children[1].textContent,/Custom glass tint and treatment/);profileModal.close();
profileResult={quality:'enhanced',actualView:'room',styled:false};assert.equal(await profileModal.show(customGlazing,'Chair detail',{existing:true,selectedId:'chair',initialView:'detail'}),true);assert.doesNotMatch(profileStage.children[1].textContent,/Custom glass tint and treatment/);profileModal.close();
assert.equal(await profileModal.show(customGlazing,'Glass detail',{existing:true,selectedId:'glass',initialView:'detail'}),true);assert.match(profileStage.children[1].textContent,/Custom glass tint and treatment are illustrative/);profileModal.close();
console.log('PASS custom glazing disclosure actual model, pure/fallback, EN/AR and selected detail.');

const fixedColumnProject=profileEdit(profileProject('custom'),{op:'room',patch:{columns:[{id:'fixed-col',x:1300,z:1700,w:350,d:400}]}});
lang='en';profileResult={quality:'enhanced',actualView:'room',styled:false};assert.equal(await profileModal.show(fixedColumnProject,'Measured room'),true);
assert.match(profileStage.children[1].textContent,/Measured fixed columns are existing full-height architectural obstructions, not quoted furniture or construction/);
lang='ar';profileModal.setLanguage();assert.match(profileStage.children[1].textContent,/الأعمدة الثابتة المقاسة عوائق معمارية/);profileModal.close();
const withChair=profileEdit(fixedColumnProject,{op:'add',piece:{id:'chair',type:'chair',x:2500,z:2500,w:500,d:550,h:840,rotation:0,finish:'sand'}});
lang='en';assert.equal(await profileModal.show(withChair,'Chair detail',{existing:true,selectedId:'chair',initialView:'detail'}),true);assert.doesNotMatch(profileStage.children[1].textContent,/Measured fixed columns are existing/);profileModal.close();
assert.equal(await profileModal.show(profileProject('custom'),'Unmeasured room'),true);assert.doesNotMatch(profileStage.children[1].textContent,/Measured fixed columns are existing/);profileModal.close();
console.log('PASS existing measured columns disclosure only full relevant model, EN/AR and unchanged selected detail.');

// Actual renderer omission metadata, not just checkbox/request: optional
// styling must not be represented as present in a room with measured columns.
let columnRenderResult={quality:'enhanced',actualView:'room',styled:false,columnStylingOmitted:true};
const columnModal=mountPresentation({root,getLanguage:()=>lang,renderPreview:(p,opts)=>({...columnRenderResult,dataURL:'data:image/png;base64,abc=',actualView:opts.view==='room'?columnRenderResult.actualView:opts.view,columnStylingOmitted:opts.styled===true&&columnRenderResult.columnStylingOmitted}),onEdit:()=>{}});
lang='en';assert.equal(await columnModal.show(fixedColumnProject,'Measured room'),true);
const columnDialog=root.body.children.at(-1),columnStage=columnDialog.children[1],columnNotes=columnStage.children[1];
assert.equal(columnStage.attrs['data-column-styling-omitted'],'true');assert.equal(columnStage.attrs['data-styled'],'false');assert.match(columnNotes.textContent,/Optional room styling was withheld/);assert.doesNotMatch(columnNotes.textContent,/Rugs, art, decorative lighting/);
lang='ar';columnModal.setLanguage();assert.match(columnNotes.textContent,/تم استبعاد تنسيق الغرفة الاختياري/);
lang='en';columnDialog.children[2].children[0].checked=false;columnDialog.children[2].children[0].events.change();await new Promise(r=>setTimeout(r,0));assert.equal(columnStage.attrs['data-column-styling-omitted'],'false');assert.doesNotMatch(columnNotes.textContent,/Optional room styling was withheld/);columnModal.close();
columnRenderResult={quality:'concept',actualView:'perspective',styled:false,columnStylingOmitted:true};assert.equal(await columnModal.show(fixedColumnProject,'Fallback'),true);assert.equal(columnStage.attrs['data-column-styling-omitted'],'false');assert.doesNotMatch(columnNotes.textContent,/Optional room styling was withheld/);columnModal.close();
console.log('PASS actual omitted column styling metadata bilingual, pure and concept fallback suppression.');

// Exact Walk capture is opt-in, uses the same pose and actual aspect, never
// accepts a generic camera or an inferred 'walk' success from the request.
const walkPose={x:1510,y:1550,z:2790,yaw:.31,pitch:-.12};
const walkFrame={width:373,height:302};
const walkDetails={existing:true,returnMode:'3d',initialView:'walk',walkPose,walkFrame,operations:{'cabinet-1':{door:.5,drawer:0}}};
let walkResult='enhanced',walkCalls=[],walkEdits=[];
const walkModal=mountPresentation({root,getLanguage:()=>lang,renderPreview:(model,opts)=>{
 walkCalls.push({model,opts});
 if(opts.view!=='walk')return {dataURL:'data:image/png;base64,abc=',quality:'concept',actualView:opts.view};
 return {dataURL:'data:image/png;base64,abc=',quality:walkResult==='concept'?'concept':'enhanced',view:'walk',actualView:walkResult==='generic'?'room':'walk',walkPose:walkResult==='mismatch'?{...opts.walkPose,x:opts.walkPose.x+1}:walkResult==='missing'?undefined:{...opts.walkPose},styled:false};
},onEdit:(...args)=>walkEdits.push(args)});
const wd=root.body.children.at(-1),ws=wd.children[1],wa=wd.children[3].children[0],we=wd.children[3].children[2],wSave=wd.children[3].children[3];
lang='en';source.focus();assert.equal(await walkModal.show(dp,'Walk capture',walkDetails),true);
assert.equal(walkCalls.length,1);assert.deepEqual(walkCalls[0].opts.walkPose,walkPose);assert.notEqual(walkCalls[0].opts.walkPose,walkPose);assert.equal(walkCalls[0].opts.width,1112);assert.equal(walkCalls[0].opts.height,900);assert.equal(walkCalls[0].opts.styled,false);assert.deepEqual(walkCalls[0].opts.operations,walkDetails.operations);
assert.equal(wa.children[6].attrs['aria-pressed'],'true');assert.equal(wa.children[6].hidden,false);assert.equal(ws.attrs['data-actual-view'],'walk');assert.deepEqual(JSON.parse(ws.attrs['data-walk-pose']),walkPose);assert.match(ws.children[1].textContent,/Captured the same standing position/);assert.equal(wd.children[2].hidden,true);assert.equal(wSave.disabled,false);
lang='ar';walkModal.setLanguage();assert.equal(wd.dir,'rtl');assert.match(ws.children[1].textContent,/تم التقاط نقطة الوقوف/);assert.equal(we.textContent,'العودة إلى التجوّل');
lang='en';walkResult='concept';wd.children[3].children[1].children[1].click();await new Promise(r=>setTimeout(r,0));
assert.equal(walkCalls.at(-1).opts.width,692);assert.equal(walkCalls.at(-1).opts.height,560);assert.match(ws.children[1].textContent,/Exact viewpoint retained in the simplified local 3D render/);assert.equal(ws.attrs['data-preview-quality'],'concept');
wa.children[1].click();await new Promise(r=>setTimeout(r,0));assert.equal(ws.attrs['data-walk-pose'],'');assert.equal(walkCalls.at(-1).opts.walkPose,undefined);assert.equal(ws.attrs['data-actual-view'],'perspective');
wa.children[6].click();await new Promise(r=>setTimeout(r,0));assert.equal(ws.attrs['data-actual-view'],'walk');assert.deepEqual(walkCalls.at(-1).opts.walkPose,walkPose);we.click();assert.deepEqual(walkEdits[0],[dp,walkDetails]);
for(const bad of ['generic','mismatch','missing']){
 walkResult=bad;assert.equal(await walkModal.show(dp,'Unavailable',walkDetails),false);assert.equal(ws.attrs['data-actual-view'],'');assert.equal(ws.attrs['data-walk-pose'],'');assert.equal(ws.children[0].children[0].hidden,true);assert.equal(wSave.disabled,true);assert.match(ws.children[1].textContent,/No substitute image is shown/);walkModal.close();
}
assert.equal(await walkModal.show(dp,'Invalid pose',{...walkDetails,walkPose:null}),false);
assert.equal(await walkModal.show(dp,'Normal design'),true);assert.equal(wa.children[6].hidden,true);walkModal.close();
console.log('PASS: exact captured walkthrough pose, aspects, operation state, EN/AR, same-pose fallback, normal cameras, strict rejection and no implicit edits.');
