// Accessible rendered design preview. Local model only, no AI or microphone.
import {cabinetOperationPlan} from './cabinet-operation.mjs';
import {interiorFor,tableProfileFor,sectionalHandFor,upholsteryProfilePlan,glazingProfilePlan} from './model.mjs';
const isAr=lang=>/^ar(?:[-_]|$)/i.test(String(lang||''));
const tr=(lang,en,ar)=>isAr(lang)?ar:en;
const clone=value=>structuredClone(value);
let counter=0;

export function previewMetadata(project,title='',lang='en') {
  const room=project?.room,pieces=project?.pieces;
  const valid=!!room&&Array.isArray(pieces)&&[room.w,room.d,room.h].every(n=>Number.isFinite(n)&&n>0);
  const n=new Intl.NumberFormat(isAr(lang)?'ar-JO':'en',{maximumFractionDigits:1});
  const name=String(title||'').trim()||tr(lang,'Design option','خيار التصميم');
  const size=valid?[room.w,room.d,room.h].map(x=>n.format(x)).join(' × '):'';
  const summary=valid?size+tr(lang,' mm; ',' مم؛ ')+n.format(pieces.length)+tr(lang,' editable pieces.',' قطعة قابلة للتعديل.'):tr(lang,'Model dimensions unavailable.','قياسات النموذج غير متاحة.');
  return {valid,name,summary,alt:tr(lang,'3D model preview of ','معاينة ثلاثية الأبعاد لنموذج ')+name+'. '+summary,
      openLabel:tr(lang,'View 3D preview: ','اعرض المعاينة ثلاثية الأبعاد: ')+name,
      instructions:tr(lang,'Arrow keys rotate the view. Plus and minus zoom; Home resets the camera. Use Escape or Close to return. This preview does not edit the project.','تدوّر مفاتيح الأسهم المشهد. مفتاحا الزائد والناقص يغيّران التكبير، وHome يعيد الكاميرا. استخدم Escape أو إغلاق للعودة. لا تُعدّل المعاينة المشروع.')};
}

export function createPreviewPresentation({root=globalThis.document,createRenderer,onEdit,lang='en'}={}) {
  if(!root?.createElement||typeof createRenderer!=='function')throw new TypeError('Presentation requires document and renderer.');
  const id='elka-render-presentation-'+(++counter);
  const make=(tag,className)=>{const e=root.createElement(tag);if(className)e.className=className;return e;};
  const dialog=make('dialog','elka-render-presentation');dialog.id=id;
  dialog.setAttribute('aria-labelledby',id+'-title');dialog.setAttribute('aria-describedby',id+'-summary '+id+'-instructions');
  const header=make('header','elka-render-presentation-header'),copy=make('div');
  const heading=make('h2');heading.id=id+'-title';const summary=make('p');summary.id=id+'-summary';copy.append(heading,summary);
  const closeButton=make('button','quiet');closeButton.type='button';closeButton.autofocus=true;header.append(copy,closeButton);
  const canvas=make('canvas','elka-render-presentation-canvas');canvas.tabIndex=0;
  const instructions=make('p','elka-render-presentation-instructions');instructions.id=id+'-instructions';
  const footer=make('footer','elka-render-presentation-footer'),reset=make('button','outline'),edit=make('button','primary');
  reset.type=edit.type='button';footer.append(reset,edit);dialog.append(header,canvas,instructions,footer);root.body.append(dialog);
  let renderer=null,current=null,opener=null,restoreFocus=true,disposed=false;
  function labels(){
    if(!current)return;const m=previewMetadata(current.project,current.title,lang);
    dialog.dir=isAr(lang)?'rtl':'ltr';dialog.lang=isAr(lang)?'ar':'en';heading.textContent=m.name;summary.textContent=m.summary;
    instructions.textContent=m.instructions;closeButton.textContent=tr(lang,'Close preview','إغلاق المعاينة');
    reset.textContent=tr(lang,'Reset view','إعادة المنظور');edit.textContent=tr(lang,'Open editable design','افتح التصميم القابل للتعديل');
    edit.hidden=typeof onEdit!=='function';canvas.setAttribute('role','group');canvas.setAttribute('aria-label',m.alt);
    canvas.setAttribute('aria-describedby',instructions.id);canvas.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight ArrowUp ArrowDown Home');
  }
  function cleanup(){renderer?.dispose?.();renderer=null;current=null;if(restoreFocus&&opener?.isConnected)opener.focus();opener=null;restoreFocus=true;}
  function close(){if(dialog.open)dialog.close();cleanup();}
  dialog.addEventListener('close',()=>{if(!dialog.open)cleanup();});
  closeButton.addEventListener('click',close);
  reset.addEventListener('click',()=>renderer?.reset?.());
  edit.addEventListener('click',()=>{if(!current||typeof onEdit!=='function')return;const p=clone(current.project);const details=current.details===undefined?undefined:clone(current.details);restoreFocus=false;close();onEdit(p,details);});
  function open(project,{title='',details,opener:source=root.activeElement}={}){
    if(disposed||dialog.open||typeof dialog.showModal!=='function'||!previewMetadata(project,title,lang).valid)return false;
    current={project:clone(project),title,details:details===undefined?undefined:clone(details)};opener=source;labels();
    try {
      dialog.showModal();renderer=createRenderer(canvas,()=>{});labels();
      renderer.render(current.project,null);closeButton.focus();return true;
    } catch {close();return false;}
  }
  return {
    open,close,
    setLanguage(next){lang=next;labels();},
    dispose(){if(disposed)return;disposed=true;close();dialog.remove();}
  };
}

// Image-based presentation for the actual renderPreview(project, cameraOptions)
// function, including await-compatible renderers and late-result cancellation.
export function mountPresentation({root=globalThis.document,renderPreview,getLanguage=()=> 'en',onEdit}={}) {
  if(!root?.createElement||typeof renderPreview!=='function')throw new TypeError('Presentation requires document and preview renderer.');
  const id='elka-preview-image-'+(++counter);
  const make=(tag,className)=>{const e=root.createElement(tag);if(className)e.className=className;return e;};
  const dialog=make('dialog','elka-render-presentation elka-image-presentation');dialog.id=id;
  dialog.setAttribute('aria-labelledby',id+'-title');dialog.setAttribute('aria-describedby',id+'-summary');
  const header=make('header','elka-render-presentation-header'),copy=make('div'),heading=make('h2'),summary=make('p');
  heading.id=id+'-title';summary.id=id+'-summary';copy.append(heading,summary);
  const closeButton=make('button','quiet');closeButton.type='button';closeButton.autofocus=true;header.append(copy,closeButton);
  const stage=make('div','elka-image-presentation-stage'),viewport=make('div','elka-image-viewport'),image=make('img','elka-image-presentation-render'),status=make('p','elka-image-presentation-status');
  viewport.id=id+'-viewport';viewport.dir='ltr';viewport.tabIndex=-1;viewport.setAttribute('role','region');viewport.setAttribute('data-zoom','fit');
  image.hidden=true;image.draggable=false;status.id=id+'-save-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');viewport.append(image);stage.append(viewport,status);
  const zoomControls=make('div','elka-image-zoom-controls'),zoomToggle=make('div','elka-image-zoom-toggle'),zoomHelp=make('p','elka-image-zoom-help');
  zoomToggle.setAttribute('role','group');zoomHelp.id=id+'-zoom-help';zoomHelp.setAttribute('role','status');zoomHelp.hidden=true;zoomControls.append(zoomToggle,zoomHelp);header.append(zoomControls);
  const zoomButtons=['fit','actual'].map(key=>{const b=make('button','outline');b.type='button';b.disabled=true;b.setAttribute('data-preview-zoom',key);b.setAttribute('aria-controls',viewport.id);b.addEventListener('click',()=>setZoom(key));zoomToggle.append(b);return b;});
  const footer=make('footer','elka-render-presentation-footer'),angles=make('div','elka-image-presentation-angles');angles.setAttribute('role','group');
  const cameras=[{key:'room',en:'Eye-level room',ar:'منظر بمستوى النظر',az:.58,el:.24,perspective:true},{key:'perspective',en:'Full model',ar:'النموذج الكامل',az:.58,el:.47,perspective:true},{key:'front',en:'Front',ar:'أمامي',az:0,el:.2,perspective:false},{key:'overhead',en:'Top',ar:'علوي',az:.58,el:1.47,perspective:false},{key:'detail',en:'Selected piece detail',ar:'تفاصيل القطعة المختارة',az:.58,el:.24,perspective:true},{key:'seating',view:'room',en:'Seating view',ar:'منظر الجلسة',az:.58,el:.24,perspective:true},{key:'walk',en:'Captured viewpoint',ar:'زاوية التجوّل الملتقطة',perspective:true}];
  const buttons=cameras.map((camera,i)=>{const b=make('button','outline');b.type='button';b.setAttribute('data-preview-camera',camera.key);if(['detail','seating','walk'].includes(camera.key))b.hidden=true;b.addEventListener('click',e=>draw(i,tierIndex,{reveal:e?.detail>0}));angles.append(b);return b;});
  const qualities=make('div','elka-image-presentation-angles');qualities.setAttribute('role','group');
  const tiers=[{key:'detailed',en:'Detailed',ar:'تفاصيل أكثر',width:1400,height:900},{key:'quick',en:'Quick',ar:'معاينة سريعة',width:880,height:560}];
  const qualityButtons=tiers.map((tier,i)=>{const b=make('button','outline');b.type='button';b.addEventListener('click',e=>draw(angle,i,{reveal:e?.detail>0}));qualities.append(b);return b;});
  const edit=make('button','primary');edit.type='button';edit.hidden=typeof onEdit!=='function';edit.disabled=true;
  const saveRender=make('button','outline elka-preview-save');saveRender.type='button';saveRender.disabled=true;saveRender.setAttribute('data-preview-save','');
  const styling=make('label','elka-styling-toggle'),styleCheck=make('input');styleCheck.type='checkbox';styleCheck.id=id+'-styled';styleCheck.checked=true;const styleText=make('span');styling.append(styleCheck,styleText);
  const lightingControl=make('div','elka-preview-lighting');lightingControl.setAttribute('role','group');const lightingLabel=make('span');lightingControl.append(lightingLabel);
  const lightingButtons=['day','evening'].map(key=>{const b=make('button','outline');b.type='button';b.setAttribute('data-preview-lighting',key);b.addEventListener('click',e=>{if(lightingMode===key||state==='loading')return;lightingMode=key;draw(angle,tierIndex,{reveal:e?.detail>0});});lightingControl.append(b);return b;});
  footer.append(angles,qualities,edit,saveRender,lightingControl);dialog.append(header,stage,styling,footer);root.body.append(dialog);let stylingPointer=false;styleCheck.addEventListener('click',e=>{stylingPointer=e?.detail>0});styleCheck.addEventListener('change',()=>{const reveal=stylingPointer;stylingPointer=false;draw(angle,tierIndex,{reveal});});
  let current=null,opener=null,restoreFocus=true,disposed=false,epoch=0,released=false,angle=0,tierIndex=0,state='idle',renderQuality='concept',actualOptics='standard',actualView='room',fallback=false,actualStyled=false,actualStorageStyling=false,actualDisplayStyling=false,actualTableStyling=false,actualDiningFocus=false,actualSeatingFocus=false,actualColumnStylingOmitted=false,actualNotchStylingOmitted=false,captureSize=null,saveState='idle',zoom='fit',drag=null,lightingMode='day';
  const language=()=>getLanguage()||'en';
  const selectedPiece=()=>{const id=current?.details?.selectedId;return typeof id==='string'&&current?.project?.pieces?.find(p=>p.id===id)||null};
  const selectedName=()=>{const label=current?.details?.selectedLabel;if(typeof label==='object'&&label)return isAr(language())?(label.ar||label.en):(label.en||label.ar);return typeof label==='string'?label:''};
  const isDetail=()=>cameras[angle]?.key==='detail';
  const isSeating=()=>cameras[angle]?.key==='seating';
  const isWalk=()=>cameras[angle]?.key==='walk';
  const validWalk=p=>!!p&&['x','y','z','yaw','pitch'].every(k=>Number.isFinite(p[k]));
  const validFrame=f=>!!f&&[f.width,f.height].every(v=>Number.isFinite(v)&&v>0)&&f.width/f.height>=80/560&&f.width/f.height<=880/80;
  const hasWalk=()=>validWalk(current?.details?.walkPose)&&validFrame(current?.details?.walkFrame);
  const sameWalk=(a,b)=>validWalk(a)&&validWalk(b)&&['x','y','z','yaw','pitch'].every(k=>a[k]===b[k]);
  const walkSize=index=>{
    const frame=current.details.walkFrame,tier=tiers[index],factor=Math.min(tier.width/frame.width,tier.height/frame.height);
    return {width:Math.round(frame.width*factor),height:Math.round(frame.height*factor)};
  };
  const hasSeating=()=>current?.project?.kind==='living'&&current.project.pieces?.some(p=>['sofa','sectional'].includes(p.type));
  const renderView=()=>cameras[angle]?.view||cameras[angle]?.key;
  const tallDetail=()=>{const p=selectedPiece();return isDetail()&&p&&[p.h,p.w,p.d].every(v=>Number.isFinite(v)&&v>0)&&p.h>=1.25*p.w&&p.h>=1.15*p.d;};
  const chosenTitle=()=>typeof current?.label==='object'?(isAr(language())?current.label.ar||current.label.en:current.label.en||current.label.ar):current?.label;
  function updateZoom(){
    const lang=language(),ready=state==='ready'&&!image.hidden&&Number.isFinite(image.naturalWidth)&&image.naturalWidth>0&&Number.isFinite(image.naturalHeight)&&image.naturalHeight>0;
    zoomToggle.setAttribute('aria-label',tr(lang,'Inspect rendered image','فحص صورة العرض'));
    zoomButtons.forEach((b,i)=>{b.textContent=i?tr(lang,'100% pixels','الحجم الفعلي ١٠٠٪'):tr(lang,'Fit','ملاءمة');b.disabled=!ready;b.setAttribute('aria-pressed',String(zoom===(i?'actual':'fit')));});
    viewport.setAttribute('aria-label',tr(lang,'Rendered image inspection','فحص الصورة المعروضة'));viewport.setAttribute('data-zoom',zoom);dialog.setAttribute('data-preview-zoom',zoom);
    viewport.tabIndex=ready&&zoom==='actual'?0:-1;
    zoomHelp.hidden=zoom!=='actual'||!ready;
    zoomHelp.textContent=tr(lang,'Actual image pixels. Drag, scroll or use arrow keys within the image. Fit returns to the complete view.','بكسلات الصورة الفعلية. اسحب أو مرّر أو استخدم الأسهم داخل الصورة. تعيد الملاءمة المشهد كاملاً.');
    if(zoom==='actual'&&ready)viewport.setAttribute('aria-describedby',zoomHelp.id);else viewport.removeAttribute('aria-describedby');
  }
  function resetZoom(){
    zoom='fit';drag=null;viewport.scrollLeft=0;viewport.scrollTop=0;image.removeAttribute('style');updateZoom();
  }
  function setZoom(next){
    if(next==='fit'){resetZoom();return;}
    if(next!=='actual'||state!=='ready'||image.hidden||!image.naturalWidth||!image.naturalHeight)return;
    zoom='actual';drag=null;
    // 100% means one CSS pixel per decoded image pixel. No re-capture,
    // resampling, browser zoom, or mutation of the downloaded image.
    image.setAttribute('style','--image-pixel-width:'+image.naturalWidth+'px;--image-pixel-height:'+image.naturalHeight+'px');
    updateZoom();
    viewport.scrollLeft=Math.max(0,(viewport.scrollWidth-viewport.clientWidth)/2);
    viewport.scrollTop=Math.max(0,(viewport.scrollHeight-viewport.clientHeight)/2);
  }
  // Touch uses native overflow scrolling (swipe/pan); mouse users can also
  // drag the enlarged image, and keyboard users scroll the focused region.
  viewport.addEventListener('pointerdown',e=>{if(zoom!=='actual'||e.pointerType!=='mouse'||e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:viewport.scrollLeft,top:viewport.scrollTop};viewport.setPointerCapture?.(e.pointerId);e.preventDefault();});
  viewport.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;viewport.scrollLeft=drag.left+drag.x-e.clientX;viewport.scrollTop=drag.top+drag.y-e.clientY;});
  const endDrag=e=>{if(drag?.id===e.pointerId)drag=null;};
  for(const type of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(type,endDrag);
  viewport.addEventListener('keydown',e=>{if(zoom!=='actual')return;const delta={ArrowLeft:[-48,0],ArrowRight:[48,0],ArrowUp:[0,-48],ArrowDown:[0,48]}[e.key];if(!delta)return;e.preventDefault();viewport.scrollLeft+=delta[0];viewport.scrollTop+=delta[1];});
  function labels(){
    if(!current)return;
    const lang=language(),m=previewMetadata(current.project,chosenTitle(),lang);
    dialog.dir=isAr(lang)?'rtl':'ltr';dialog.lang=isAr(lang)?'ar':'en';heading.textContent=isDetail()&&selectedPiece()?(selectedName()||tr(lang,'Selected furniture detail','تفاصيل القطعة المختارة')):m.name;summary.textContent=isWalk()?m.summary+' · '+(state==='ready'?tr(lang,'Exact captured walkthrough viewpoint','زاوية التجوّل المحددة عند الالتقاط'):tr(lang,'Requested walkthrough viewpoint','زاوية التجوّل المطلوبة')):isDetail()&&selectedPiece()?m.name+' · '+tr(lang,'Selected furniture only · isolated model','القطعة المختارة فقط · نموذج معزول'):m.summary;
    closeButton.textContent=current.details?.existing?tr(lang,'Close to studio','أغلق للعودة إلى الاستوديو'):tr(lang,'Close preview','إغلاق المعاينة');angles.setAttribute('aria-label',tr(lang,'Preview camera angle','زاوية معاينة التصميم'));
    buttons.forEach((b,i)=>{b.textContent=tr(lang,cameras[i].en,cameras[i].ar);b.hidden=cameras[i].key==='detail'&&!selectedPiece()||cameras[i].key==='seating'&&!hasSeating()||cameras[i].key==='walk'&&!hasWalk();b.setAttribute('aria-pressed',String(i===angle));b.disabled=state==='loading'||b.hidden;});angles.setAttribute('data-has-detail',String(!!selectedPiece()));angles.setAttribute('data-has-seating',String(!!hasSeating()));angles.setAttribute('data-has-walk',String(!!hasWalk()));
    lightingControl.setAttribute('aria-label',tr(lang,'Concept lighting','إضاءة المشهد'));lightingLabel.textContent=tr(lang,'Concept lighting','إضاءة المشهد');
    lightingButtons.forEach((b,i)=>{b.textContent=i?tr(lang,'Evening','مساء'):tr(lang,'Day','نهار');b.setAttribute('aria-pressed',String(lightingMode===(i?'evening':'day')));b.disabled=state==='loading';});
    qualities.setAttribute('aria-label',tr(lang,'Preview resolution','دقة المعاينة'));
    qualityButtons.forEach((b,i)=>{b.textContent=tr(lang,tiers[i].en,tiers[i].ar);b.setAttribute('aria-pressed',String(i===tierIndex));b.disabled=state==='loading';});
    edit.textContent=current.details?.notchDraft?tr(lang,'Return to layout comparison','العودة إلى مقارنة التقسيمات'):current.details?.aiDraft?tr(lang,'Return to proposal review','العودة إلى مراجعة الاقتراح'):hasWalk()?tr(lang,'Return to walkthrough','العودة إلى التجوّل'):current.details?.existing?tr(lang,'Return to editable studio','العودة إلى الاستوديو القابل للتعديل'):tr(lang,'Open editable design','افتح التصميم القابل للتعديل');
    saveRender.textContent=tr(lang,'Save render','حفظ صورة العرض');saveRender.setAttribute('aria-describedby',id+'-save-status');saveRender.disabled=state!=='ready'||image.hidden;
    styleText.textContent=tr(lang,'Show optional presentation styling (not included in the furniture estimate)','عرض تنسيق المشهد الاختياري (غير مشمول في تقدير الأثاث)');
    styling.hidden=renderView()!=='room'||!!current.details?.inspectId;
    styleCheck.disabled=state==='loading'||styling.hidden;
    const viewLabel=isWalk()?tr(lang,'Captured viewpoint inside the modeled room','زاوية التجوّل الملتقطة من داخل الغرفة المصممة'):cameras[angle].key==='detail'?(actualView==='detail'?tr(lang,'Isolated selected furniture detail','تفاصيل القطعة المختارة المعزولة'):tr(lang,'Selected detail unavailable; model view fallback','تفاصيل القطعة غير متاحة؛ عرض بديل للنموذج')):actualView==='room-cutaway'?tr(lang,'Enhanced cutaway room view','منظور مقطعي محسّن للغرفة'):actualView==='perspective'&&renderView()==='room'?tr(lang,'Full model fallback','بديل عرض النموذج الكامل'):isSeating()?(actualSeatingFocus?tr(lang,'Seating-focused room view','منظر الغرفة الذي يركّز على الجلسة'):tr(lang,'Room view fallback','منظر غرفة بديل')):tr(lang,cameras[angle].en,cameras[angle].ar);image.alt=m.alt+' '+viewLabel+'.';
    status.textContent=state==='loading'?(isWalk()?tr(lang,'Rendering your exact walkthrough viewpoint…','يجري عرض زاوية التجوّل المحددة…'):tr(lang,'Rendering the editable model…','يجري عرض النموذج القابل للتعديل…')):state==='error'?(isWalk()?tr(lang,'This exact viewpoint could not be rendered. No substitute image is shown. Try Quick, or return to the walkthrough.','تعذّر عرض زاوية التجوّل المحددة. لم تُعرض صورة بديلة. جرّب المعاينة السريعة أو عُد إلى التجوّل.'):tr(lang,'Preview unavailable. Try another view or Quick.','المعاينة غير متاحة. جرّب منظراً آخر أو المعاينة السريعة.')):state==='ready'?
      (fallback?tr(lang,'Detailed preview unavailable; showing Quick. ','تعذّرت المعاينة المفصّلة؛ يُعرض النموذج السريع. '):'')+(renderQuality==='enhanced'?tr(lang,'Enhanced materials and lighting · actual editable model, not a photograph.','خامات وإضاءة محسنة · النموذج الفعلي القابل للتعديل، وليس صورة حقيقية.'):tr(lang,'Simplified 3D fallback · actual editable model, not a photograph.','عرض ثلاثي الأبعاد مبسط · النموذج الفعلي القابل للتعديل، وليس صورة حقيقية.'))+(cameras[angle].key==='detail'&&actualView==='detail'?tr(lang,' Selected furniture only; the room and optional styling are not shown.',' القطعة المختارة فقط؛ الغرفة والتنسيق الاختياري غير معروضين.'):cameras[angle].key==='detail'&&actualView!=='detail'?tr(lang,' Selected detail unavailable; showing the model view instead.',' تفاصيل القطعة غير متاحة؛ يعرض النموذج بدلاً منها.'):actualView==='room-cutaway'?tr(lang,' The camera is outside the room; showing a cutaway to retain more furniture.',' الكاميرا خارج الغرفة؛ يُعرض منظور مقطعي لإظهار المزيد من الأثاث.'):renderQuality==='concept'&&actualView!==renderView()?tr(lang,' Room view unavailable; showing full model.',' منظر الغرفة غير متاح؛ يعرض النموذج الكامل.'):''):'';
    if(state==='ready')status.textContent+=' '+(lightingMode==='evening'?tr(lang,'Evening concept lighting: warm studio illumination. No installed fixtures, light levels or energy performance are implied.','إضاءة مسائية توضيحية: إضاءة دافئة. لا تمثل وحدات إضاءة مركّبة أو مستويات إضاءة أو أداء طاقة.'):tr(lang,'Day concept lighting. This is a visual study, not a lighting installation or measured illumination.','إضاءة نهارية توضيحية. هذه دراسة بصرية وليست تركيب إضاءة أو قياساً لشدة الإضاءة.'));
    if(state==='ready'&&lightingMode==='evening'&&renderQuality==='enhanced'&&['room','walk'].includes(actualView)&&current.project.room.features?.some(f=>f.type==='window'))status.textContent+=' '+tr(lang,'Reduced daylight contribution through measured windows.','تم تخفيف مساهمة ضوء النهار عبر النوافذ المقاسة.');
    if(state==='ready'&&isWalk())status.textContent+=' '+(renderQuality==='enhanced'?tr(lang,'Captured the same standing position, direction and framing in the modeled room; no optional styling.','تم التقاط نقطة الوقوف والاتجاه والتأطير نفسها داخل الغرفة المصممة، دون تنسيق اختياري.'):tr(lang,'Exact viewpoint retained in the simplified local 3D render; no alternate camera or optional styling.','تم الاحتفاظ بزاوية التجوّل المحددة في العرض المحلي المبسّط، دون كاميرا بديلة أو تنسيق اختياري.'))+' '+tr(lang,'Only what is visible from this view is shown. Return to the walkthrough to move again.','يظهر ما يمكن رؤيته من هذه الزاوية فقط. عُد إلى التجوّل للتحرّك مجدداً.');
    if(state==='ready'&&actualDiningFocus&&!isDetail())status.textContent+=' '+tr(lang,'Dining-focused eye-level view from inside the modeled room. It prioritizes the table and nearby seating; choose Full model to inspect all furniture.','منظور بمستوى النظر من داخل الغرفة المصممة يركّز على مائدة الطعام والمقاعد المجاورة. اختر النموذج الكامل لفحص جميع قطع الأثاث.');
    if(state==='ready'&&isSeating()){
      if(actualSeatingFocus)status.textContent+=' '+tr(lang,'Seating-focused eye-level view from inside the modeled room. It prioritizes the sofa and nearby seating; choose Full model to inspect all furniture.','منظور بمستوى النظر من داخل الغرفة المصممة يركّز على الكنبة والمقاعد المجاورة. اختر النموذج الكامل لفحص جميع قطع الأثاث.');
      else status.textContent+=' '+(actualView==='room-cutaway'?tr(lang,'Seating-focused interior view unavailable; showing an exterior cutaway instead.','منظر الجلسة من داخل الغرفة غير متاح؛ يعرض منظور مقطعي من الخارج بدلاً منه.'):actualView==='perspective'||renderQuality==='concept'?tr(lang,'Seating-focused view unavailable; showing a model preview instead.','منظر الجلسة غير متاح؛ يعرض معاينة للنموذج بدلاً منه.'):tr(lang,'Seating-focused view unavailable; showing the regular room view instead.','منظر الجلسة غير متاح؛ يعرض منظر الغرفة المعتاد بدلاً منه.'));
    }
    // Rendering optics are conceptual, never a supplier glass/installed lighting spec.
    if(state==='ready'){
      const pieces=isDetail()&&actualView==='detail'?[selectedPiece()].filter(Boolean):current.project.pieces;
      if(!isDetail()&&current.project.room.columns?.length)status.textContent+=' '+tr(lang,'Measured fixed columns are existing full-height architectural obstructions, not quoted furniture or construction. Confirm their dimensions and structural details on site.','الأعمدة الثابتة المقاسة عوائق معمارية موجودة بكامل ارتفاع الغرفة، وليست أثاثاً أو إنشاءً مسعّراً. تحقّق من قياساتها وتفاصيلها الإنشائية في الموقع.');
      if(pieces.some(p=>['washer-space','dryer-space'].includes(p.type)))status.textContent+=' '+tr(lang,'Washing machine and dryer shapes represent editable space allowances only, not supplied appliance models. Actual supply, services and installation require separate site and supplier review.','تمثل أشكال الغسالة والنشافة حيزين قابلين للتعديل فقط، وليست نماذج أجهزة مورّدة. يحتاج التوريد والخدمات والتركيب إلى مراجعة منفصلة للموقع والمورد.');
      if(pieces.some(p=>p.type==='bed'))status.textContent+=' '+tr(lang,'Illustrated bedding is staging, not a separately quoted product.','أغطية السرير المعروضة للتوضيح وليست منتجات مسعّرة منفصلة.');
      if(pieces.some(p=>p.type==='desk'))status.textContent+=' '+tr(lang,'Desk drawers can be opened individually in the editing workspace for visual inspection. Task-chair suitability, real drawer clearance and runner hardware need staff verification.','يمكن فتح أدراج المكتب بشكل فردي في مساحة التعديل للمعاينة البصرية. تحتاج ملاءمة كرسي العمل وخلوص الأدراج الفعلي والسكك إلى مراجعة المختصين.');
      if(pieces.some(p=>p.type==='console'&&cabinetOperationPlan(p).drawers.length))status.textContent+=' '+tr(lang,'Console drawers can be opened individually for visual inspection in the editable studio. Left and right refer to facing the console; actual travel and runner hardware require staff verification.','يمكن فتح أدراج الكونسول بشكل فردي للمعاينة في الاستوديو. اليسار واليمين عند مواجهة الكونسول؛ يجب التحقق من السحب الفعلي والسكك مع المختصين.');
      if(pieces.some(p=>p.type==='vanity'&&cabinetOperationPlan(p).drawers.length))status.textContent+=' '+tr(lang,'Vanity drawers can be opened individually for inspection. The dressing surface and mirror stay fixed; verify actual drawer travel, runners and installation with staff.','يمكن فتح أدراج التسريحة بشكل فردي للمعاينة؛ يبقى السطح والمرآة ثابتين. يلزم التحقق من الحركة الفعلية والسكك والتركيب مع المختصين.');
      if(pieces.some(p=>['tv','media-wall'].includes(p.type)))status.textContent+=' '+tr(lang,'Television screen supply is excluded from the furniture estimate. Any screen in optional styling is illustrative, not editable or included in manufacturing data.','توريد الشاشة غير مشمول بتقدير الأثاث. أي شاشة في التنسيق الاختياري توضيحية وليست قابلة للتعديل أو مشمولة في بيانات التصنيع.');
      if(pieces.some(p=>p.lighting==='vertical-led'))status.textContent+=' '+tr(lang,'Requested cabinet lighting is illustrative; LED hardware, wiring and installation are unquoted.','إضاءة الخزانة المطلوبة توضيحية؛ إضاءة LED والأسلاك والتركيب غير مسعّرة.');
      if(pieces.some(p=>tableProfileFor(p)==='rounded'))status.textContent+=' '+tr(lang,'Rounded tabletop corners and support placement are conceptual. Custom machining, edge finish and assembly are unquoted; the rectangular clearance remains reserved.','زوايا سطح الطاولة المستديرة ومواضع الدعامات توضيحية. تشكيل السطح وتشطيب الحواف والتجميع غير مسعّرة؛ يبقى حيز الخلوص المستطيل محجوزاً.');
      if(pieces.some(p=>sectionalHandFor(p)==='right'))status.textContent+=' '+tr(lang,'Right-chaise sectional configuration and assembly are unquoted and require supplier review. The full rectangular clearance remains reserved.','تكوين كنبة الزاوية بامتداد يمين والتجميع غير مسعّرين ويحتاجان مراجعة المورد. يبقى حيز الخلوص المستطيل كاملاً محجوزاً.');
      if(pieces.some(p=>upholsteryProfilePlan(p)?.color))status.textContent+=' '+tr(lang,'Selected upholstery colours and textures are illustrative, not verified supplier swatches. Fabric and upholstery labour are unquoted; supplier and staff review required.','ألوان وخامات التنجيد المحددة توضيحية وليست عينات مورد معتمدة. القماش وأعمال التنجيد غير مسعّرين ويحتاجان مراجعة المورد والمختصين.');
      if(pieces.some(p=>p.handleSystem==='push-to-open'))status.textContent+=' '+tr(lang,'Handleless appearance is conceptual; push-to-open mechanisms, drilling, fitting and installation are unquoted and require supplier verification.','المظهر دون مقابض تصوري؛ آلية الفتح بالضغط والحفر والتثبيت والتركيب غير مسعّرة وتحتاج تحقق المورد.');
      if(pieces.some(p=>p.doorHinge==='right'))status.textContent+=' '+tr(lang,'Custom right-side hinge hardware and installation are unquoted; door travel is conceptual and requires staff verification.','إكسسوارات المفصل الأيمن المخصص والتركيب غير مسعّرة؛ حركة الدرفة توضيحية وتحتاج تحقق المختصين.');
      if(pieces.some(p=>glazingProfilePlan(p)?.color))status.textContent+=' '+tr(lang,'Custom glass tint and treatment are illustrative; actual transparency may differ, especially in simplified views. Glass treatment, thickness, hardware and installation are unquoted and require supplier and staff review.','لون الزجاج المخصص ومعالجته توضيحيان؛ قد تختلف الشفافية الفعلية خاصة في العرض المبسّط. معالجة الزجاج وسماكته والإكسسوارات والتركيب غير مسعّرة وتحتاج مراجعة المورد والمختصين.');
      if(pieces.some(p=>p.type==='vanity'||['glass','sliding-mirror'].includes(interiorFor(p)?.front)||p.type==='glass')) {
        status.textContent+=' '+(actualOptics==='scene-reflection'&&renderQuality==='enhanced'
          ?tr(lang,'Some visible mirrors reflect the actual model; other reflections and glazing are illustrative. Not verified optical or supplier specifications.','تعكس بعض المرايا الظاهرة النموذج الفعلي؛ أما الانعكاسات الأخرى والزجاج فهي توضيحية وليست مواصفات بصرية أو مواصفات مورّد معتمدة.')
          :tr(lang,'Glazing and studio reflections are illustrative, not verified optical or supplier specifications.','الزجاج وانعكاسات الاستوديو توضيحية وليست مواصفات بصرية أو مواصفات مورّد معتمدة.'));
        if(renderQuality==='concept')status.textContent+=' '+tr(lang,'Simplified views reduce reflection and transparency detail.','تقل تفاصيل الانعكاس والشفافية في العرض المبسّط.');
      }
      if(renderQuality==='enhanced'&&actualView==='detail')status.textContent+=' '+tr(lang,'Detail is lit for inspection, not an installed light fixture.','إضاءة التفاصيل للمعاينة وليست وحدة إضاءة مركّبة.');
    }
    if(state==='ready'&&actualColumnStylingOmitted&&!isDetail())status.textContent+=' '+tr(lang,'Optional room styling was withheld to avoid intersecting the measured fixed columns. The editable furniture and measured architecture are still shown.','تم استبعاد تنسيق الغرفة الاختياري لتجنّب التداخل مع الأعمدة الثابتة المقاسة. لا يزال الأثاث القابل للتعديل والعناصر المعمارية المقاسة معروضة.');
    if(state==='ready'&&actualNotchStylingOmitted&&!isDetail())status.textContent+=' '+tr(lang,'Optional room styling was withheld for the measured L-shaped footprint. The editable furniture and actual room outline are still shown.','تم استبعاد التنسيق الاختياري للغرفة ذات الشكل المقاس L. لا يزال الأثاث القابل للتعديل ومحيط الغرفة الفعلي ظاهرين.');
    if(state==='ready'&&actualStyled&&!isDetail())status.textContent+=' '+tr(lang,'Rugs, art, decorative lighting, stationery, books, vanity accessories and architectural finishes are staging only, not editable furniture or included in the estimate. Turn styling off for the pure model.','السجاد والفن والإضاءة الزخرفية والقرطاسية والكتب وإكسسوارات التسريحة والتشطيبات المعمارية تنسيق للعرض فقط، وليست أثاثاً قابلاً للتعديل ولا مشمولة في التقدير. أوقف التنسيق لعرض النموذج فقط.');
    if(state==='ready'&&actualStyled&&actualStorageStyling&&!isDetail())status.textContent+=' '+tr(lang,'Wardrobe contents and folded textiles are illustrative styling only. They are not editable products, are excluded from the estimate and BOM, and are not proof of storage capacity. Turn styling off to see the empty furniture.','محتويات الخزائن والمنسوجات المطوية تنسيق توضيحي فقط؛ ليست منتجات قابلة للتعديل، ولا يشملها التقدير أو قائمة المواد، ولا تثبت سعة التخزين. أوقف التنسيق لعرض الأثاث فارغاً.');
    if(state==='ready'&&actualStyled&&actualDisplayStyling&&!isDetail())status.textContent+=' '+tr(lang,'Illustrative display contents only; not editable products, not included in the estimate or BOM, and not proof of storage capacity. Turn styling off to see the empty furniture.','محتويات خزائن العرض توضيحية فقط؛ ليست منتجات قابلة للتعديل، ولا يشملها التقدير أو قائمة المواد، ولا تثبت سعة التخزين. أوقف التنسيق لعرض الأثاث فارغاً.');
    if(state==='ready'&&actualStyled&&actualTableStyling&&!isDetail())status.textContent+=' '+tr(lang,'Table settings and tabletop accessories are illustrative styling only; not editable products, not included in the estimate or BOM, and not proof of seating capacity. Turn styling off to see the bare surfaces.','تنسيق المائدة وإكسسوارات أسطح الطاولات للعرض التوضيحي فقط؛ ليست منتجات قابلة للتعديل، ولا يشملها التقدير أو قائمة المواد، ولا تثبت سعة الجلوس. أوقف التنسيق لعرض الأسطح فارغة.');
    if(state==='ready'&&!isDetail()&&current.project.room?.features?.length)status.textContent+=' '+tr(lang,'Measured site openings; illustrated frames/glazing are not priced furniture or a supplier specification.','فتحات موقع مقاسة؛ الإطارات والزجاج التوضيحيان ليسا أثاثاً مسعّراً أو مواصفات مورّد.');
    if(state==='ready'&&current.details?.operations){
      const operation=isDetail()?current.details.operations[selectedPiece()?.id]:null;
      const hasMovement=isDetail()?!!(operation?.door||operation?.drawer):Object.values(current.details.operations).some(o=>o.door||o.drawer);
      if(hasMovement)status.textContent+=' '+tr(lang,'Opened doors and drawers are visual operation only; the design and estimate are unchanged.','فتح الدرف والأدراج للمعاينة فقط؛ التصميم والتقدير لم يتغيرا.');
    }
    if(state==='ready'&&current.details?.inspectId&&(!isDetail()||current.details.inspectId===selectedPiece()?.id))status.textContent+=' '+tr(lang,'Inside inspection only; cabinet fronts hidden for viewing.','معاينة داخلية فقط؛ الدرف مخفية للعرض.');
    if(state==='ready'&&saveState!=='idle')status.textContent+=' '+(saveState==='requested'?tr(lang,'Image download requested. If no file appears on iPhone or iPad, touch and hold the preview image and choose Save Image.','تم طلب تنزيل الصورة. إذا لم يظهر الملف على iPhone أو iPad، اضغط مطوّلاً على المعاينة واختر حفظ الصورة.'):tr(lang,'Download unavailable here. Touch and hold the preview image and choose Save Image, if offered by your browser.','التنزيل غير متاح هنا. اضغط مطوّلاً على المعاينة واختر حفظ الصورة إذا أتاح المتصفح ذلك.'));
    // Full disclosure text always remains present. Short screens use a
    // bounded, focusable scrolling note so it cannot squeeze the model away.
    status.tabIndex=state==='ready'?0:-1;
    if(state==='ready'){status.setAttribute('aria-label',tr(lang,'Render notes; scroll for all details','ملاحظات العرض؛ مرّر للاطلاع على جميع التفاصيل'));status.setAttribute('data-scroll-hint',tr(lang,'Render notes · scroll if needed','ملاحظات العرض · مرّر عند الحاجة'));}
    else {status.removeAttribute('aria-label');status.removeAttribute('data-scroll-hint');}
    stage.setAttribute('aria-busy',String(state==='loading'));stage.setAttribute('data-lighting-mode',state==='ready'?lightingMode:'');stage.setAttribute('data-preview-quality',state==='ready'?renderQuality:'');stage.setAttribute('data-preview-optics',state==='ready'&&renderQuality==='enhanced'?actualOptics:'');stage.setAttribute('data-actual-view',state==='ready'?actualView:'');stage.setAttribute('data-walk-pose',state==='ready'&&isWalk()?JSON.stringify(current.details.walkPose):'');stage.setAttribute('data-column-styling-omitted',String(state==='ready'&&actualColumnStylingOmitted&&!isDetail()));stage.setAttribute('data-notch-styling-omitted',String(state==='ready'&&actualNotchStylingOmitted&&!isDetail()));stage.setAttribute('data-styled',String(state==='ready'&&actualStyled&&!isDetail()));stage.setAttribute('data-storage-styling',String(state==='ready'&&actualStyled&&actualStorageStyling&&!isDetail()));stage.setAttribute('data-display-styling',String(state==='ready'&&actualStyled&&actualDisplayStyling&&!isDetail()));stage.setAttribute('data-table-styling',String(state==='ready'&&actualStyled&&actualTableStyling&&!isDetail()));stage.setAttribute('data-dining-focus',String(state==='ready'&&actualDiningFocus&&!isDetail()));stage.setAttribute('data-seating-focus',String(state==='ready'&&actualSeatingFocus&&isSeating()));stage.setAttribute('data-focus-id',state==='ready'&&actualView==='detail'?(selectedPiece()?.id||''):'');stage.setAttribute('data-preview-width',state==='ready'&&captureSize?String(captureSize.width):'');stage.setAttribute('data-preview-height',state==='ready'&&captureSize?String(captureSize.height):'');const orientation=state==='ready'&&captureSize?(captureSize.height>captureSize.width?'portrait':'landscape'):'';stage.setAttribute('data-preview-orientation',orientation);dialog.setAttribute('data-preview-orientation',orientation);edit.disabled=!current.details?.existing&&state!=='ready';updateZoom();
  }
  function cleanup(){
    if(released)return;released=true;epoch++;current=null;opener&&restoreFocus&&opener.isConnected&&opener.focus();opener=null;restoreFocus=true;state='idle';image.hidden=true;image.removeAttribute('src');edit.disabled=true;saveRender.disabled=true;saveState='idle';resetZoom();
  }
  function close(){if(dialog.open)dialog.close();cleanup();}
  dialog.addEventListener('close',()=>{if(!dialog.open)cleanup();});
  closeButton.addEventListener('click',close);
  edit.addEventListener('click',()=>{if(!current||(!current.details?.existing&&state!=='ready')||typeof onEdit!=='function')return;const p=clone(current.project),details=current.details===undefined?undefined:clone(current.details);restoreFocus=false;close();onEdit(p,details);});
  saveRender.addEventListener('click',()=>{
    // Native download is initiated synchronously by an explicit user gesture.
    // Reuse the current decoded local image exactly: no re-render, fetch, project
    // serialization, title, personal details or remote service is involved.
    if(!current||!dialog.open||state!=='ready'||image.hidden||saveRender.disabled)return;
    const url=image.src,match=/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.exec(url);
    if(!match)return;
    const link=make('a');saveState='unavailable';
    try{
      if('download' in link){
        link.href=url;link.download='ELKA-render.'+(match[1].toLowerCase()==='jpeg'?'jpg':match[1].toLowerCase());link.hidden=true;
        dialog.append(link);link.click();saveState='requested';
      }
    }catch{/* Safari/browser limitations: retain the visible image as a manual save fallback. */}
    finally{link.remove();labels();}
  });
  async function draw(i,requestedTier=tierIndex,{reveal=false}={}){
    if(!current||!dialog.open||disposed||!cameras[i]||cameras[i].key==='detail'&&!selectedPiece()||cameras[i].key==='seating'&&!hasSeating()||cameras[i].key==='walk'&&!hasWalk())return false;
    const ticket=++epoch;angle=i;tierIndex=requestedTier;fallback=false;captureSize=null;saveState='idle';state='loading';image.hidden=true;image.removeAttribute('src');resetZoom();labels();
    const live=()=>ticket===epoch&&current&&dialog.open&&!disposed;
    await Promise.resolve();
    if(!live())return false;
    const camera=cameras[i];
    async function capture(index){
      // A tall isolated item deserves a portrait frame. Technical and whole-room
      // captures remain landscape; the renderer fits all actual moving geometry.
      const {width,height}=isWalk()?walkSize(index):tallDetail()?(index===0?{width:880,height:1120}:{width:560,height:720}):tiers[index];
      const result=await renderPreview(clone(current.project),{width,height,view:camera.view||camera.key,az:camera.az,el:camera.el,perspective:camera.perspective,...(lightingMode==='evening'?{lightingMode}:{}),styled:(camera.view||camera.key)==='room'&&styleCheck.checked&&!current.details?.inspectId,...(camera.key==='seating'?{seatingFocus:true}:{}),inspectId:current.details?.inspectId||undefined,operations:current.details?.operations||undefined,...(camera.key==='detail'?{focusId:selectedPiece().id,quality:'full'}:{}),...(camera.key==='walk'?{walkPose:clone(current.details.walkPose),quality:'feature'}:{})});
      if(!live())return false;
      if(lightingMode==='evening'&&result?.lightingMode!=='evening'||result?.lightingMode&&result.lightingMode!==lightingMode)throw Error('Requested concept lighting unavailable');
      // Unlike ordinary overview fallbacks, a captured walking camera must
      // never be inferred from the request. Require the exact verified pose.
      if(camera.key==='walk'&&(result?.actualView!=='walk'||result?.view!=='walk'||!sameWalk(result.walkPose,current.details.walkPose)||!['enhanced','concept'].includes(result.quality)))throw Error('Exact viewpoint unavailable');
      const url=typeof result==='string'?result:result?.dataURL;
      if(typeof url!=='string'||!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(url)||camera.key==='walk'&&!/^data:image\/png;base64,/i.test(url))throw new Error('No trusted local preview image');
      image.src=url;if(typeof image.decode==='function')await image.decode();
      if(!live())return false;
      renderQuality=result?.quality==='enhanced'?'enhanced':'concept';actualOptics=renderQuality==='enhanced'&&['scene-reflection','studio'].includes(result?.optics)?result.optics:'standard';actualView=result?.actualView||camera.view||camera.key;actualColumnStylingOmitted=renderQuality==='enhanced'&&(camera.view||camera.key)==='room'&&styleCheck.checked&&!!current.project.room.columns?.length&&result?.columnStylingOmitted===true;actualNotchStylingOmitted=renderQuality==='enhanced'&&(camera.view||camera.key)==='room'&&styleCheck.checked&&!!current.project.room.notch&&result?.notchStylingOmitted===true;actualStyled=!actualColumnStylingOmitted&&!actualNotchStylingOmitted&&result?.styled===true&&renderQuality==='enhanced';actualStorageStyling=actualStyled&&result?.storageStyling===true;actualDisplayStyling=actualStyled&&result?.displayStyling===true;actualTableStyling=actualStyled&&result?.tableStyling===true;actualDiningFocus=renderQuality==='enhanced'&&actualView==='room'&&result?.diningFocus===true;actualSeatingFocus=camera.key==='seating'&&renderQuality==='enhanced'&&actualView==='room'&&result?.seatingFocus===true;captureSize={width,height};
      return true;
    }
    try{
      let ready;
      try{ready=await capture(requestedTier);}catch(error){
        if(!live())return false;
        if(requestedTier!==0)throw error;
        tierIndex=1;fallback=true;image.removeAttribute('src');labels();
        ready=await capture(1);
      }
      if(!ready||!live())return false;
      image.hidden=false;state='ready';labels();status.scrollTop=0;if(reveal)dialog.scrollTop=0;return true;
    }catch{if(!live())return false;image.hidden=true;image.removeAttribute('src');state='error';labels();return false;}
  }
  async function show(project,label='',details){
    if(disposed||dialog.open||typeof dialog.showModal!=='function'||!previewMetadata(project,label,language()).valid)return false;
    if(details?.initialView==='detail'&&(!details.selectedId||!project.pieces.some(p=>p.id===details.selectedId)))return false;
    if(details?.initialView==='walk'&&(!validWalk(details.walkPose)||!validFrame(details.walkFrame)||details.existing!==true))return false;
    released=false;opener=root.activeElement;restoreFocus=true;current={project:clone(project),label:clone(label),details:details===undefined?undefined:clone(details)};angle=['detail','walk'].includes(details?.initialView)?cameras.findIndex(c=>c.key===details.initialView):0;tierIndex=0;fallback=false;renderQuality='concept';actualOptics='standard';actualView=cameras[angle].key;actualStyled=false;actualStorageStyling=false;actualDisplayStyling=false;actualTableStyling=false;actualDiningFocus=false;actualSeatingFocus=false;actualColumnStylingOmitted=false;actualNotchStylingOmitted=false;styleCheck.checked=true;lightingMode=details?.lightingMode==='evening'?'evening':'day';saveState='idle';state='idle';resetZoom();labels();
    try{dialog.showModal();closeButton.focus();dialog.scrollTop=0;return await draw(angle,0);}catch{close();return false;}
  }
  return {show,close,setLanguage:labels,dispose(){if(disposed)return;disposed=true;close();dialog.remove();}};
}
