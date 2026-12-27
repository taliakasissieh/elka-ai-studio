// Explicit pre-placement draft. Uses the exact canonical component model and
// provisional estimator, without changing the current room or its history.
import {CATALOG,FINISHES,applyEdit,estimate,bounds} from './model.mjs';
import {COLLECTION_CATALOGUE} from './collection-catalogue.mjs';
const catalogue=new Map(CATALOG.map(c=>[c.type,c])),scope=new Map(COLLECTION_CATALOGUE.map(c=>[c.type,c]));
const tr=(lang,en,ar)=>lang==='ar'?ar:en;
export const libraryDefaultSpec=type=>{
 const c=catalogue.get(type);if(!c)return null;
 return {type:c.type,w:c.w,d:c.d,h:c.h,rotation:0,finish:'oak',y:type==='wall'?1450:type==='floating-media'?250:0};
};
export function validateLibraryDraft(room,spec){
 const fail=reason=>({ok:false,reason});
 if(!room||!spec||!catalogue.has(spec.type)||!['w','d','h','y'].every(k=>Number.isInteger(spec[k]))||![0,90,180,270].includes(spec.rotation)||!Object.hasOwn(FINISHES,spec.finish))return fail('INVALID_FIELDS');
 const p={id:'configured-draft-item',type:spec.type,w:spec.w,d:spec.d,h:spec.h,y:spec.y,rotation:spec.rotation,finish:spec.finish,x:0,z:0},b=bounds(p);
 if(![room.w,room.d,room.h].every(Number.isFinite)||b.w>room.w||b.d>room.d||p.y+p.h>room.h||p.y<0)return fail('ROOM_ENVELOPE');
 try{
  // Only the room envelope here. Its actual objects/openings/columns are
  // checked atomically when the user commits a position in the real room.
  const detached={id:'library-draft',name:'Library component',kind:'custom',room:{w:room.w,d:room.d,h:room.h},pieces:[]};
  // Wall-only component needs actual contact even in this detached envelope.
  if(['wall-cladding','floating-media'].includes(spec.type)){if(spec.rotation===180)p.z=room.d-b.d;else if(spec.rotation===270)p.x=room.w-b.w;}
  const draft=applyEdit(detached,{op:'add',piece:p}),quote=estimate(draft),line=quote.items[0],entry=scope.get(spec.type);
  return {ok:true,spec:{type:p.type,w:p.w,d:p.d,h:p.h,y:p.y,rotation:p.rotation,finish:p.finish},footprint:{w:b.w,d:b.d},amount:line.amount,priceStatus:line.priceStatus??'provisional',scopeNote:entry?.scopeNote,scopeNoteAr:entry?.scopeNoteAr,provisional:true};
 }catch{return fail('COMPONENT_MODEL');}
}
export function configuredPlacementPiece(spec,id,x,z){
 if(!spec||!catalogue.has(spec.type))throw Error('Invalid configured component');
 return {id,type:spec.type,x,z,w:spec.w,d:spec.d,h:spec.h,y:spec.y,rotation:spec.rotation,finish:spec.finish};
}
const finishLabels={walnut:['Warm walnut','جوز دافئ'],oak:['Natural oak','سنديان طبيعي'],white:['Ivory','عاجي'],sage:['Sage','أخضر هادئ'],charcoal:['Charcoal','فحمي'],sand:['Sand','رملي']};
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const money=(v,l)=>new Intl.NumberFormat(l==='ar'?'ar-JO':'en-JO',{style:'currency',currency:'JOD',minimumFractionDigits:2,maximumFractionDigits:2}).format(v);
export function libraryDraftPrice(draft,lang='en'){
 if(!draft?.ok)return tr(lang,'Reference unavailable','المرجع غير متاح');
 if(draft.priceStatus==='excluded')return ['wall-cladding','floating-media','dressing-island','shoe-storage','blind-corner-base','room-divider','platform-bed'].includes(draft.spec.type)?tr(lang,'Supply and installation unquoted','التوريد والتركيب غير مسعّرين'):tr(lang,'Supply excluded','التوريد مستثنى');
 return money(draft.amount,lang)+(draft.priceStatus==='cabinet-only'?tr(lang,' · cabinet only',' · الخزانة فقط'):draft.priceStatus==='worktop-only'?tr(lang,' · worktop only',' · سطح العمل فقط'):'');
}
export function libraryDraftSummary(draft,lang='en'){
 if(!draft?.ok)return '';
 const s=draft.spec,c=catalogue.get(s.type);
 return tr(lang,c.label,c.labelAr)+' · '+s.w+' × '+s.d+' × '+s.h+tr(lang,' mm',' مم')+' · '+s.rotation+'° · '+tr(lang,...finishLabels[s.finish])+(['wall','floating-media'].includes(s.type)?' · '+tr(lang,'Elevation ','ارتفاع ')+s.y+tr(lang,' mm',' مم'):'');
}
export function mountLibraryConfigurator({onChoose,getLanguage=()=> 'en'}={}){
 if(typeof onChoose!=='function')throw Error('Placement callback required');
 const dialog=el('dialog','library-config-dialog');dialog.id='library-config-dialog';dialog.setAttribute('aria-labelledby','library-config-title');
 const header=el('header','library-config-header'),title=el('h2','');title.id='library-config-title';const close=el('button','outline');close.id='library-config-close';close.type='button';header.append(title,close);
 const info=el('p','library-config-note'),form=el('form','library-config-form'),fields=el('div','library-config-fields'),inputs={},labels={};
 const add=(key,kind,options=[])=>{const label=el('label','library-config-field'),span=el('span',''),input=el(kind,'');input.id='library-config-'+key;label.htmlFor=input.id;label.append(span,input);if(kind==='input'){input.type='number';input.step='1';input.inputMode='numeric';input.required=true;}else for(const [value]of options){const option=el('option','');option.value=value;input.append(option);}inputs[key]=input;labels[key]={label,span};fields.append(label);};
 add('w','input');add('d','input');add('h','input');add('y','input');add('rotation','select',[[0],[90],[180],[270]]);add('finish','select',Object.entries(finishLabels));
 for(const [k,min,max]of [['w',200,3500],['d',180,2500],['h',150,3000],['y',1,6000]]){inputs[k].min=String(min);inputs[k].max=String(max);}
 const footprint=el('p','library-config-footprint');footprint.id='library-config-footprint';const quote=el('div','library-config-price'),priceLabel=el('small',''),price=el('strong','');price.id='library-config-price';quote.append(priceLabel,price);
 const scopeNote=el('p','library-config-note');scopeNote.id='library-config-scope';const feedback=el('p','library-config-status');feedback.id='library-config-status';feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');
 const buttons=el('div','library-config-actions'),reset=el('button','outline'),choose=el('button','primary');reset.id='library-config-reset';reset.type='button';choose.id='library-config-use';choose.type='submit';buttons.append(reset,choose);
 form.append(fields,footprint,quote,scopeNote,feedback,buttons);dialog.append(header,info,form);document.body.append(dialog);
 let current=null,opener=null,accepted=false;
 const lang=()=>getLanguage()==='ar'?'ar':'en';
 function labelAll(){
  const l=lang();dialog.dir=l==='ar'?'rtl':'ltr';title.textContent=tr(l,'Configure before placing','اضبط القطعة قبل وضعها');close.textContent=tr(l,'Cancel','إلغاء');reset.textContent=tr(l,'Reset default','استعادة الافتراضي');choose.textContent=tr(l,'Choose placement','اختر موضع القطعة');priceLabel.textContent=tr(l,'Provisional priced reference','مرجع سعري مبدئي');
  const isCladding=current?.type==='wall-cladding',isFloating=current?.type==='floating-media',isDressingIsland=current?.type==='dressing-island',isShoe=current?.type==='shoe-storage',isBlind=current?.type==='blind-corner-base',isDivider=current?.type==='room-divider',isPlatform=current?.type==='platform-bed';inputs.y.min=isFloating?'150':'1';for(const [k,min,max]of (isCladding?[['w',400,3500],['d',40,40],['h',600,3000]]:isFloating?[['w',600,3000],['d',250,550],['h',300,900]]:isDressingIsland?[['w',800,1800],['d',450,900],['h',700,1100]]:isShoe?[['w',600,1500],['d',320,450],['h',900,1800]]:isBlind?[['w',900,1500],['d',550,700],['h',750,950]]:isDivider?[['w',900,2200],['d',300,500],['h',1200,2400]]:isPlatform?[['w',1000,2400],['d',1900,2400],['h',400,700]]:[['w',200,3500],['d',180,2500],['h',150,3000]])){inputs[k].min=String(min);inputs[k].max=String(max);}inputs.d.readOnly=isCladding;
  const c=current&&catalogue.get(current.type);info.textContent=c?tr(l,c.label,c.labelAr)+' · '+tr(l,'Adjust this actual editable component before choosing its position. Nothing is placed yet.','عدّل هذه القطعة الفعلية القابلة للتعديل قبل اختيار موضعها. لم توضع أي قطعة بعد.'):'';
  for(const [k,txt]of Object.entries({w:['Width (mm)','العرض (مم)'],d:['Depth (mm)','العمق (مم)'],h:['Height (mm)','الارتفاع (مم)'],y:['Elevation above floor (mm)','الارتفاع عن الأرض (مم)'],rotation:['Rotation','الدوران'],finish:['Finish','الخامة']}))labels[k].span.textContent=tr(l,...txt);
  labels.y.label.hidden=!['wall','floating-media'].includes(current?.type);inputs.y.disabled=labels.y.label.hidden;
  for(const o of inputs.rotation.options)o.textContent=o.value+'°';for(const o of inputs.finish.options)o.textContent=tr(l,...finishLabels[o.value]);
 }
 function read(){if(!current)return null;const n=k=>inputs[k].value.trim()===''?NaN:Number(inputs[k].value);return {type:current.type,w:n('w'),d:n('d'),h:n('h'),y:['wall','floating-media'].includes(current.type)?n('y'):0,rotation:n('rotation'),finish:inputs.finish.value};}
 function refresh(){
  if(!current)return;
  const l=lang(),draft=validateLibraryDraft(current.room,read());
  choose.disabled=!draft.ok;feedback.dataset.error=String(!draft.ok);feedback.dataset.reason=draft.reason??'';price.dataset.amount=draft.ok&&draft.priceStatus!=='excluded'?String(draft.amount):'';price.dataset.priceStatus=draft.ok?draft.priceStatus:'';
  price.textContent=libraryDraftPrice(draft,l);footprint.textContent=draft.ok?tr(l,'Rotated reserved footprint: ','المساحة المحجوزة بعد الدوران: ')+draft.footprint.w+' × '+draft.footprint.d+tr(l,' mm',' مم'):'';
  scopeNote.textContent=draft.ok?(tr(l,draft.scopeNote??'Provisional component reference.',draft.scopeNoteAr??'مرجع مبدئي للقطعة.')+' '+tr(l,'Site work, installation and unverified supplier hardware are not quoted.','أعمال الموقع والتركيب والإكسسوارات غير المتحققة غير مسعّرة.')):'';
  feedback.textContent=draft.ok?tr(l,'Dimensions fit the room envelope. Actual furniture, openings and columns will be checked when you place it.','القياسات تناسب حدود الغرفة. ستُفحص قطع الأثاث والفتحات والأعمدة الفعلية عند الوضع.'):draft.reason==='ROOM_ENVELOPE'?tr(l,'This rotated component or elevation exceeds the room envelope. Adjust its dimensions or angle.','تتجاوز القطعة بعد الدوران أو ارتفاعها حدود الغرفة. عدّل القياسات أو الزاوية.'):draft.reason==='INVALID_FIELDS'?tr(l,'Enter valid whole millimetres and select an available finish.','أدخل قياسات صحيحة بالملليمتر واختر خامة متاحة.'):tr(l,'This configuration violates the component model limits. Adjust dimensions or reset to default.','هذه المواصفات لا تتوافق مع حدود نموذج القطعة. عدّل القياسات أو استعد الافتراضي.');
  return draft;
 }
 function defaults(){if(!current)return;const spec=libraryDefaultSpec(current.type);for(const k of Object.keys(inputs))inputs[k].value=String(spec[k]);refresh();}
 close.addEventListener('click',()=>dialog.close());reset.addEventListener('click',defaults);
 form.addEventListener('input',refresh);form.addEventListener('change',refresh);
 form.addEventListener('submit',e=>{e.preventDefault();const draft=refresh();if(!current||!draft?.ok)return;const context=current;accepted=true;dialog.close();if(onChoose(context.projectId,draft)!==true)accepted=false;});
 dialog.addEventListener('close',()=>{if(!accepted&&opener?.isConnected)opener.focus({preventScroll:true});current=null;opener=null;accepted=false;});
 return {show(project,type){if(dialog.open||!project?.room||!catalogue.has(type))return false;current={projectId:project.id,type,room:{w:project.room.w,d:project.room.d,h:project.room.h}};opener=document.activeElement;accepted=false;labelAll();defaults();dialog.showModal();inputs.w.focus({preventScroll:true});return true;},close(){if(dialog.open)dialog.close();}};
}
