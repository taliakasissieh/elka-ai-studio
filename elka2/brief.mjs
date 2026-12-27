// ELKA 2.0: explicit deterministic design comparison. No AI/provider calls.
import {prepareCritiqueComparison,critiqueCopy} from './design-critique-ui.mjs';
import {mountBriefOpenings,mountBriefColumns,drawMeasuredOpeningLines} from './brief-openings.mjs';
import {drawRoomColumns} from './room-ui.mjs';
import {newProject,applyEdit,validate,hasUnquotedOptions,tableProfilePlan,sectionalPlanFootprints,upholsteryProfilePlan} from './model.mjs';
import {unquotedFurnishingNote,entrywayClearanceNote} from './voice.mjs';
const NS='http://www.w3.org/2000/svg';
const colors={walnut:'#79553c',oak:'#b99b6c',white:'#ece5d9',sage:'#839282',charcoal:'#444a45',sand:'#d6bd9b'};
const defaults={kitchen:[5000,4000,2700],wardrobe:[4000,3300,2800],bedroom:[5000,4000,2700],living:[5000,4200,2700],dining:[4500,4500,2700],office:[3800,3200,2700],dressing:[4000,3300,2800],entryway:[3500,2500,2700],laundry:[3500,2700,2700],custom:[4000,3500,2700]};
const kindLabels=[['kitchen','Kitchen','مطبخ'],['wardrobe','Wardrobe','خزانة ملابس'],['bedroom','Bedroom','غرفة نوم'],['living','Living room','غرفة معيشة'],['dining','Dining room','غرفة طعام'],['office','Home office','مكتب منزلي'],['dressing','Dressing room','غرفة ملابس'],['entryway','Entryway','مدخل'],['laundry','Laundry room','غرفة غسيل'],['custom','Custom furniture','أثاث حسب الطلب']];
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const svg=(tag,attrs)=>{const n=document.createElementNS(NS,tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,String(v));return n};
const amount=v=>typeof v==='number'?v:typeof v?.total==='number'?v.total:null;
const sameMeasured=(expected,actual,keys)=>Array.isArray(actual)&&actual.length===expected.length&&expected.every((e,i)=>keys.every(k=>e[k]===actual[i]?.[k]));
const localized=(v,ar)=>typeof v==='string'?v:(ar?v?.labelAr??v?.ar??v?.messageAr:v?.label??v?.en??v?.message)??v?.message??v?.code??'';
function miniature(project,tr){
  const r=project?.room,pieces=project?.pieces;
  if(!r||!Array.isArray(pieces)||![r.w,r.d].every(v=>Number.isFinite(v)&&v>0))return null;
  const pad=Math.max(r.w,r.d)*.08,stroke=Math.max(r.w,r.d)*.007;
  const s=svg('svg',{viewBox:`${-pad} ${-pad} ${r.w+2*pad} ${r.d+2*pad}`,class:'brief-mini',role:'img','aria-label':tr('Scaled floor plan of this option, including elevated cabinets','مخطط أرضي بمقياس نسبي لهذا الخيار يتضمن الخزائن العلوية')});
  s.append(svg('rect',{x:0,y:0,width:r.w,height:r.d,fill:'#faf7f0',stroke:'#a39580','stroke-width':stroke}));
  for(const p of [...pieces].sort((a,b)=>(a.y||0)-(b.y||0))){
    const rotated=p.rotation===90||p.rotation===270,w=rotated?p.d:p.w,d=rotated?p.w:p.d;
    if(![p.x,p.z,w,d].every(Number.isFinite)||w<=0||d<=0)continue;
    const elevated=(p.y||0)>0,upholstery=upholsteryProfilePlan(p),fabric=upholstery?.color??null,fill=fabric||colors[p.finish]||'#b5aa98',fabricAttrs=fabric?{'data-upholstery-profile':upholstery.profile}:{};
    const sectional=sectionalPlanFootprints(p);
    if(sectional?.length){
      s.append(svg('rect',{x:p.x,y:p.z,width:w,height:d,fill:'none',stroke:'#9a7249','stroke-width':stroke*.65,'stroke-dasharray':`${stroke*1.5} ${stroke}`,'data-sectional-reserve':'true','aria-hidden':'true'}));
      for(const b of sectional)s.append(svg('rect',{x:b.x,y:b.z,width:b.w,height:b.d,rx:Math.min(stroke*.28,b.w*.03,b.d*.03),fill,stroke:'#584d40','stroke-width':stroke*.65,'data-sectional-part':b.part,'fill-opacity':elevated?.28:1,...fabricAttrs}));
      continue;
    }
    const profile=tableProfilePlan(p),rounded=profile?.profile==='rounded';
    if(rounded)s.append(svg('rect',{x:p.x,y:p.z,width:w,height:d,fill:'none',stroke:'#9a7249','stroke-width':stroke*.65,'stroke-dasharray':`${stroke*1.5} ${stroke}`,'data-table-profile-reserve':'true','aria-hidden':'true'}));
    s.append(svg('rect',{x:p.x,y:p.z,width:w,height:d,rx:rounded?profile.radiusMm:stroke*.28,fill,stroke:'#584d40','stroke-width':stroke*.65,'fill-opacity':elevated?.28:1,...fabricAttrs,'stroke-dasharray':elevated?`${stroke*1.5} ${stroke}`:'none',...(rounded?{'data-table-profile':'rounded'}:{})}));
  }
  drawMeasuredOpeningLines(s,r,tr('en','ar'));
  drawRoomColumns(s,r,svg,tr('en','ar'));
  return s;
}
export function mountBrief({onChoose,lang='en',planOptions,renderPreview,onPreview,kinds=['kitchen','wardrobe','bedroom']}={}){
  if(typeof onChoose!=='function'||typeof planOptions!=='function')throw TypeError('Project comparison requires selection and planner callbacks');
  let locale=typeof lang==='function'?lang():lang,options=[],lastBrief=null,loading=false,request=0,selectedIndex=0,recommendedIndex=0;
  const supported=kindLabels.filter(([id])=>id!=='custom'&&Array.isArray(kinds)&&kinds.includes(id));
  if(!supported.length)throw TypeError('At least one supported project category is required');
  let previewCache=new Map(),previewQueue=Promise.resolve(),critiqueComparison=null;
  const isAr=()=>locale==='ar',tr=(en,ar)=>isAr()?ar:en;
  const root=el('section','elka-brief');root.id='elka-brief';root.setAttribute('aria-labelledby','brief-heading');
  const eyebrow=el('p','brief-eyebrow'),title=el('h2','brief-title');title.id='brief-heading';
  const introduction=el('p','brief-intro'),head=el('header','brief-header');head.append(eyebrow,title,introduction);
  const form=el('form','brief-form');
  const labelWrap=(input)=>{const l=el('label','brief-field'),t=el('span','brief-field-label');l.append(t,input);return {l,t,input}};
  const kind=document.createElement('select');kind.name='kind';kind.id='brief-kind';
  const styles=document.createElement('select');styles.name='style';styles.id='brief-style';
  const storage=document.createElement('select');storage.name='storageIntent';storage.id='brief-storage';
  const front=document.createElement('select');front.name='frontPreference';front.id='brief-front-preference';
  const dims=['w','d','h'].map((name,i)=>{const input=document.createElement('input');Object.assign(input,{type:'number',name,id:'brief-'+['width','depth','height'][i],required:true,min:i===2?1800:1000,max:i===2?6000:20000,step:1,inputMode:'numeric',value:String(defaults[supported[0][0]][i])});return labelWrap(input)});
  const budget=document.createElement('input');Object.assign(budget,{name:'budget',id:'brief-budget',type:'number',min:'1',max:'1000000',step:'1',inputMode:'numeric'});
  const kindField=labelWrap(kind),styleField=labelWrap(styles),storageField=labelWrap(storage),frontField=labelWrap(front),budgetField=labelWrap(budget);
  const action=el('button','brief-submit');action.type='submit';action.id='brief-generate';
  const fields=el('div','brief-fields brief-guided-fields');
  // Three concise measured design stages, not a disguised AI prompt.
  const step=(number)=>{const panel=el('fieldset','brief-step'),legend=el('legend','brief-step-legend'),n=el('span','brief-step-number',number),name=el('span','brief-step-name');legend.append(n,name);panel.append(legend);return {panel,name};};
  const roomStep=step('01'),measureStep=step('02'),moodStep=step('03');
  const roomDescription=el('p','brief-room-description'),footprint=el('p','brief-room-footprint');
  const palette=el('div','brief-style-palette');palette.setAttribute('role','group');
  const paletteEntries=[['warm','Warm timber','خشب دافئ','#b99b6c','#79553c'],['minimal','Refined minimal','بساطة راقية','#ece5d9','#b99b6c'],['luxury','Elegant luxury','أناقة فاخرة','#79553c','#444a45']];
  const paletteButtons=paletteEntries.map(([id,en,ar,a,b])=>{
    const button=el('button','brief-palette-button');button.type='button';button.dataset.styleChoice=id;const swatches=el('span','brief-palette-swatches');swatches.setAttribute('aria-hidden','true');
    for(const color of [a,b]){const patch=el('i','brief-palette-swatch');patch.style.backgroundColor=color;swatches.append(patch);}
    const text=el('span','brief-palette-label');button.append(swatches,text);
    button.addEventListener('click',()=>{if(styles.value===id)return;styles.value=id;styles.dispatchEvent(new Event('input',{bubbles:true}));});palette.append(button);return{button,text,en,ar,id};
  });
  const frontNote=el('p','brief-front-notice');frontNote.setAttribute('role','status');roomStep.panel.append(kindField.l,roomDescription,storageField.l,frontField.l,frontNote);
  const sizes=el('div','brief-measurements');sizes.append(...dims.map(v=>v.l));measureStep.panel.append(sizes,footprint);
  moodStep.panel.append(styleField.l,palette,budgetField.l);
  fields.append(roomStep.panel,measureStep.panel,moodStep.panel);
  function refreshFootprint(){
    const [w,d,h]=dims.map(v=>Number(v.input.value));
    footprint.textContent=[w,d,h].every(v=>Number.isFinite(v)&&v>0)?new Intl.NumberFormat(isAr()?'ar-JO':'en-JO',{maximumFractionDigits:1}).format(w*d/1e6)+tr(' m² floor area · ',' م² مساحة الأرضية · ')+h+tr(' mm ceiling',' مم ارتفاع السقف'):tr('Enter the actual room dimensions.','أدخل قياسات الغرفة الفعلية.');
  }
  function refreshPalette(){for(const p of paletteButtons){p.text.textContent=tr(p.en,p.ar);p.button.setAttribute('aria-pressed',String(styles.value===p.id))}}
  const draftArea=el('section','brief-local-note');draftArea.hidden=true;const draftLabel=el('label','brief-field-label');draftLabel.htmlFor='brief-design-note';const draftInput=document.createElement('textarea');draftInput.id='brief-design-note';draftInput.maxLength=800;draftInput.rows=3;draftInput.dir='auto';const draftHelp=el('p','brief-front-notice');draftArea.append(draftLabel,draftInput,draftHelp);
  const callbackBrief=()=>({...structuredClone(lastBrief),...(draftInput.value.trim()?{draftNote:draftInput.value.trim().slice(0,800)}:{})});
  const hint=el('p','brief-hint'),status=el('p','brief-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const controls=el('div','brief-controls');controls.append(hint,action);
  const measuredRoom=()=>Object.fromEntries(dims.map(({input})=>[input.name,Number(input.value)]));
  let columns;
  const openings=mountBriefOpenings({getRoom:()=>({...measuredRoom(),...(columns?.getColumns().length?{columns:columns.getColumns()}:{})}),lang:locale,onChange:()=>{columns?.refreshRoom();if(lastBrief||loading)resetResults();}});
  columns=mountBriefColumns({getRoom:()=>({...measuredRoom(),features:openings.getFeatures()}),lang:locale,onChange:()=>{openings.refreshRoom();if(lastBrief||loading)resetResults();}});
  form.append(draftArea,fields,openings,columns,controls);
  const results=el('div','brief-results');results.setAttribute('aria-label','Design alternatives');
  const note=el('p','brief-disclaimer');
  results.id='brief-results';root.append(head,form,status,results,note);
  const setOptions=(select,values)=>{const prev=select.value;select.replaceChildren(...values.map(([id,en,ar])=>{const n=el('option',null,tr(en,ar));n.value=id;return n}));if(values.some(v=>v[0]===prev))select.value=prev};
  function refreshFrontNote(){const active=['wardrobe','dressing'].includes(kind.value)&&front.value!=='auto',conflict=active&&storage.value==='drawer-rich';frontNote.hidden=!active;frontNote.dataset.error=String(conflict);frontNote.textContent=conflict?tr('Extra exposed drawers conflict with sliding fronts. Choose balanced or hanging and shelves only, or choose automatic fronts.','الأدراج الخارجية الإضافية تتعارض مع الدرف السحّابة. اختر التعليق والرفوف المتوازنة أو التعليق والرفوف فقط أو الدرف التلقائية.'):tr('Sliding options use no exposed wardrobe drawers. Tracks, hardware and mirror/finish surcharge require a separate quote.','خيارات السحب دون أدراج خارجية بالخزانة. تحتاج تكلفة المسارات والإكسسوارات والمرايا أو التشطيب إلى عرض سعر منفصل.');}
  function labels(){
    root.dir=isAr()?'rtl':'ltr';draftLabel.textContent=tr('Your saved-for-this-session design description','وصف التصميم المحفوظ لهذه الجلسة');draftHelp.textContent=tr('This is a local draft, not an AI-generated plan. It will be available in the design consultant after you choose a room; select your actual measurements and preferences below.','هذه مسودة محلية وليست مخططاً مولّداً بالذكاء الاصطناعي. ستظهر في مستشار التصميم بعد اختيار الغرفة؛ اختر القياسات والتفضيلات الفعلية أدناه.');
    eyebrow.textContent=tr('THE ELKA DESIGN ATELIER · 01','استوديو تصميم إلكا · ٠١');
    title.textContent=tr('Your room, considered.','غرفتك، بتصميم مدروس.');
    introduction.textContent=tr('Choose a complete space, enter measured dimensions and set a material direction. Explore actual editable room proposals. These are measured design templates, not AI-generated designs.','اختر مساحة متكاملة، وأدخل القياسات وحدد اتجاه الخامات. استكشف مقترحات غرف فعلية قابلة للتعديل. هذه قوالب تصميم بالقياسات وليست تصاميم مولّدة بالذكاء الاصطناعي.');
    roomStep.name.textContent=tr('Choose your space','اختر مساحتك');measureStep.name.textContent=tr('Measure the room','قِس الغرفة');moodStep.name.textContent=tr('Define the mood','حدّد طابع التصميم');palette.setAttribute('aria-label',tr('Illustrative finish palette','مجموعة خامات إرشادية'));
    kindField.t.textContent=tr('Room collection','مجموعة الغرف');setOptions(kind,supported);
    const descriptions={kitchen:['Work zones, cabinetry and islands when feasible.','مناطق العمل والخزائن والجزر حيث تسمح المساحة.'],wardrobe:['Configurable hanging, shelves and storage.','تعليق ورفوف وتخزين قابلة للتعديل.'],bedroom:['Sleeping, dressing and bedside furniture.','أثاث النوم والتسريحة والتخزين الجانبي.'],living:['Seating, media units and lounge tables.','الجلوس ووحدات التلفاز والطاولات.'],dining:['Dining tables, seating and storage.','طاولات السفرة والمقاعد والتخزين.'],office:['Workstations, seating and shelving.','مكاتب ومقاعد ورفوف.'],dressing:['Coordinated wardrobes and dressing storage.','خزائن متناسقة وتخزين الملابس.'],entryway:['Composed arrival spaces, practical storage and seating around measured openings.','مداخل متناسقة وتخزين عملي ومقاعد وفق الفتحات المقاسة.'],laundry:['Utility cabinetry, washing and drying allowances, sink and folding worktop. Appliance supply and site services excluded.','خزائن خدمية وحيزا الغسالة والنشافة وحوض وسطح طي؛ توريد الأجهزة وخدمات الموقع مستثناة.'],custom:['A measured room for your own furniture.','غرفة بالقياسات لأثاثك الخاص.']};roomDescription.textContent=tr(...(descriptions[kind.value]||descriptions.kitchen));
    for(const [i,labels]of [['Width (mm)','العرض (مم)'],['Depth (mm)','العمق (مم)'],['Height (mm)','الارتفاع (مم)']].entries())dims[i].t.textContent=tr(...labels);
    styleField.t.textContent=tr('Design direction','اتجاه التصميم');setOptions(styles,[['warm','Warm timber','خشب دافئ'],['minimal','Refined minimal','بساطة راقية'],['luxury','Elegant luxury','أناقة فاخرة']]);
    storageField.t.textContent=tr('Storage needs','احتياجات التخزين');
    setOptions(storage,[['balanced','Balanced hanging and shelves','تعليق ورفوف متوازنة'],['hanging-shelves','Hanging and shelves only (no drawers)','تعليق ورفوف فقط (بدون أدراج)'],['drawer-rich','Extra drawers and hanging','أدراج إضافية وتعليق']]);
    storageField.l.hidden=!['wardrobe','dressing'].includes(kind.value);storageField.l.style.display=storageField.l.hidden?'none':'';
    frontField.t.textContent=tr('Wardrobe fronts','درف الخزائن');
    setOptions(front,[['auto','Automatic by design style','تلقائي حسب الطابع'],['sliding','Sliding timber doors','درف خشبية سحّابة'],['sliding-mirror','Mirrored sliding doors','درف سحّابة مرايا']]);
    frontField.l.hidden=storageField.l.hidden;frontField.l.style.display=frontField.l.hidden?'none':'';
    refreshFrontNote();
    budgetField.t.textContent=tr('Budget (JOD, optional)','الميزانية (دينار، اختياري)');
    budget.placeholder=tr('e.g. 7000','مثلاً ٧٠٠٠');hint.textContent=tr('All measurements in millimetres. Review your design before editing.','جميع القياسات بالمليمتر. راجع التصميم قبل تعديله.');
    action.textContent=loading?tr('Preparing alternatives…','يجري إعداد البدائل…'):tr('Compare room designs','قارن تصاميم الغرف');
    results.setAttribute('aria-label',tr('Design alternatives','بدائل التصميم'));
    note.textContent=tr('Illustrative model estimates, not ELKA quotations. Measured room openings, columns, utilities and factory details require separate verification.','تقديرات إرشادية للنماذج وليست عروض أسعار معتمدة من إلكا. يلزم التحقق من فتحات الغرفة والأعمدة المقاسة والخدمات وتفاصيل المصنع بشكل منفصل.');refreshFootprint();refreshPalette();
  }
  const money=n=>new Intl.NumberFormat(isAr()?'ar-JO':'en-JO',{style:'currency',currency:'JOD',maximumFractionDigits:2}).format(n);
  // Use only snapshots of the option's actual canonical model rendered by the
  // supplied local renderer. Never substitute a marketing concept.
  const previewKey=o=>JSON.stringify(o.project);
  function refreshPreview(container,state){
    container.replaceChildren();container.dataset.previewState=state.status;container.dataset.previewQuality=state.quality||'';container.dataset.previewReason=state.reason||'';container.dataset.previewStyled=String(state.styled===true);container.dataset.columnStylingOmitted=String(state.status==='ready'&&state.quality==='enhanced'&&state.columnStylingOmitted===true);container.dataset.actualView=state.actualView||'';container.dataset.diningFocus=String(state.status==='ready'&&state.quality==='enhanced'&&state.actualView==='room'&&state.diningFocus===true);container.dataset.previewWidth='';container.dataset.previewHeight='';
    if(state.status==='ready'){
      const img=el('img','brief-render-image');img.src=state.src;img.alt=tr('Rendered 3D concept of this exact editable option','تصور ثلاثي الأبعاد لهذا الخيار القابل للتعديل نفسه');
      img.addEventListener('error',()=>{if(container.isConnected){state.status='unavailable';refreshPreview(container,state)}},{once:true});container.append(img);
      const caption=el('figcaption','brief-render-caption',state.quality==='enhanced'?(state.actualView==='room'?tr('Eye-level room render · actual editable model, not a photograph','عرض الغرفة بمستوى النظر · النموذج الفعلي القابل للتعديل وليس صورة حقيقية'):state.actualView==='room-cutaway'?tr('Enhanced cutaway · actual editable model, not a photograph','منظور مقطعي محسّن · النموذج الفعلي القابل للتعديل وليس صورة حقيقية'):tr('Enhanced room render · actual editable model, not a photograph','عرض غرفة محسّن · النموذج الفعلي القابل للتعديل وليس صورة حقيقية'))+(state.styled?tr(' · optional styling excluded from estimate and not editable',' · تنسيق اختياري غير قابل للتعديل وغير مشمول في التقدير'):''):state.reason==='mobile-quick'?tr('Quick 3D model · open full render for enhanced lighting','نموذج ثلاثي الأبعاد سريع · افتح العرض الكامل للإضاءة المحسّنة'):tr('Enhanced render unavailable · showing the actual model in a simplified view. Try full render.','العرض المحسّن غير متاح · يظهر النموذج الفعلي بمنظر مبسط. جرّب العرض الكامل.'));
      if(state.quality==='enhanced'&&state.actualView==='room'&&state.diningFocus===true)caption.append(document.createTextNode(tr(' · dining focus; Full model for the complete arrangement',' · تركيز على منطقة الطعام؛ اختر النموذج الكامل لمعاينة الترتيب بأكمله')));
      if(state.quality==='enhanced'&&state.columnStylingOmitted===true)caption.append(document.createTextNode(tr(' · optional styling withheld around measured fixed columns',' · تم استبعاد التنسيق الاختياري حول الأعمدة الثابتة المقاسة')));
      const resolution=el('span','brief-render-resolution');resolution.hidden=true;caption.append(resolution);container.append(caption);
      // Report decoded image dimensions, not simply the requested resolution.
      const imageReady=()=>{if(!img.naturalWidth||!img.naturalHeight||!container.contains(img))return;container.dataset.previewWidth=String(img.naturalWidth);container.dataset.previewHeight=String(img.naturalHeight);resolution.textContent=img.naturalWidth+' × '+img.naturalHeight+' '+tr('px','بكسل');resolution.hidden=false;};
      img.addEventListener('load',imageReady,{once:true});if(img.complete)imageReady();
    }else{
      const message=state.status==='pending'?tr('Rendering your selected room…','يجري عرض الغرفة المختارة…'):tr('3D preview unavailable. Review the measured plan below.','العرض ثلاثي الأبعاد غير متاح. راجع المخطط بالقياسات أدناه.');
      container.append(el('p','brief-render-message',message));if(state.status==='unavailable'){const plan=container.closest('.brief-card')?.querySelector('.brief-plan');if(plan)plan.open=true;}
    }
  }
  // Only the actively selected alternative requests a room render. The user's
  // Compare/Switch action is the consent to do that local rendering work.
  function previewFor(o,index){
    const key=previewKey(o);let state=previewCache.get(key);
    if(!state){state={status:typeof renderPreview==='function'?'idle':'unavailable',src:null,views:new Set()};previewCache.set(key,state);}
    if(state.status==='idle'){
      const cache=previewCache,cycle=request;state.status='pending';
      previewQueue=previewQueue.catch(()=>{}).then(async()=>{
        if(cycle!==request||cache!==previewCache)return;
        if(selectedIndex!==index){state.status='idle';return;}
        try{
          const mobile=Number(globalThis.navigator?.maxTouchPoints)>0||(Number(globalThis.innerWidth)>0&&globalThis.innerWidth<=900);
          let rendered=await renderPreview(structuredClone(o.project),{width:mobile?840:960,height:mobile?560:640,view:'room',quality:'feature'});
          if(cycle!==request||cache!==previewCache)return;
          if(rendered&&typeof rendered.toDataURL==='function')rendered=rendered.toDataURL('image/png');
          else if(rendered&&typeof rendered==='object'){state.quality=rendered.quality==='enhanced'?'enhanced':'concept';state.reason=rendered.reason;state.columnStylingOmitted=rendered.columnStylingOmitted===true&&!!o.project.room.columns?.length;state.styled=!state.columnStylingOmitted&&rendered.styled===true;state.actualView=rendered.actualView||'';state.diningFocus=rendered.diningFocus===true;rendered=rendered.currentSrc||rendered.src||rendered.dataURL;}
          if(typeof rendered!=='string'||!(/^(data:image\/(png|jpeg|webp);base64,|blob:)/i.test(rendered)))throw Error('No local rendered image');
          state.src=rendered;state.quality??='concept';state.status='ready';
        }catch{if(cycle!==request||cache!==previewCache)return;state.status='unavailable';}
        for(const view of state.views){if(view.isConnected)refreshPreview(view,state);}
      });
    }
    const frame=el('figure','brief-render');state.views.add(frame);refreshPreview(frame,state);return frame;
  }
  function chooseRecommended(list,brief){
    if(!list.length)return 0;
    let eligible=list.map((o,i)=>({o,i}));const flagged=eligible.find(({o})=>o.recommended===true||o.review?.recommended===true);if(flagged)return flagged.i;const budget=brief?.budget;
    if(Number.isFinite(budget)){
      const fits=eligible.filter(({o})=>amount(o.estimate)!=null&&amount(o.estimate)<=budget);
      if(fits.length)eligible=fits;
      else{const prices=eligible.filter(({o})=>amount(o.estimate)!=null).sort((a,b)=>amount(a.o.estimate)-amount(b.o.estimate));if(prices.length)return prices[0].i;}
    }
    const preference={kitchen:['island','galley','wall'],living:['architectural-media','media','corner','conversation'],bedroom:['platform-retreat','storage','suite','rest'],dining:['service','six','four'],wardrobe:['corner','double','linear'],dressing:['corner','double','linear'],office:['partitioned-office','shared','corner-office','focus'],entryway:['gallery','storage','welcome'],laundry:['laundry-linear','laundry-parallel']}[brief?.kind]||[];
    return preference.map(id=>eligible.find(({o})=>o.id===id)).find(Boolean)?.i??eligible[0].i;
  }
  function kitchenScope(option){
    const missing=option?.review?.kitchenCompleteness?.missingCoreZones;
    if(!Array.isArray(missing)||!missing.length)return null;
    const zoneLabels={washing:tr('washing zone','منطقة الغسيل'),cooking:tr('cooking zone','منطقة الطبخ'),coldStorageAllowance:tr('refrigerator allowance','حيز الثلاجة'),preparation:tr('preparation surface','سطح التحضير')};
    return missing.map(zone=>zoneLabels[zone]||zone).join(isAr()?'، ':', ');
  }
  function drawResults(){
    results.replaceChildren();
    for(const state of previewCache.values())state.views.clear();
    if(!options.length){
      if(lastBrief?.columns?.length||lastBrief?.features?.length){
        const room={...Object.fromEntries(['w','d','h'].map(k=>[k,lastBrief[k]])),...(lastBrief.features?.length?{features:lastBrief.features}:{}),...(lastBrief.columns?.length?{columns:lastBrief.columns}:{})};
        try{
          const manual=applyEdit(newProject('custom'),{op:'room',patch:room});
          if(!validate(manual).length){
            const panel=el('div','brief-manual-fallback'),heading=el('h3','',tr('Start with your exact measured room','ابدأ بغرفتك المقاسة بدقة'));
            const copy=el('p','',tr('No prepared template fits the measured architecture. Start with an empty editable room containing your saved openings and columns; place furniture manually. Nothing is assumed.','لا يوجد قالب جاهز يناسب المعمار المقاس. ابدأ بغرفة فارغة قابلة للتعديل تحتوي على الفتحات والأعمدة المحفوظة؛ ضع الأثاث يدوياً. لا يتم افتراض شيء.'));
            const button=el('button','brief-choose',tr('Open measured empty room','افتح غرفة فارغة بالقياسات'));button.id='brief-manual-room';button.type='button';button.addEventListener('click',()=>onChoose(structuredClone(manual),callbackBrief()));panel.append(heading,copy,button);results.append(panel);
          }
        }catch{/* Invalid measurements never become a manual project. */}
      }
      return;
    }
    const index=selectedIndex,o=options[index];
    if(!o?.project)return;
    {
      const card=el('article','brief-card brief-featured'),top=el('div','brief-card-top'),tag=el('p','brief-option-number',index===recommendedIndex?tr('Suggested layout','التقسيم المقترح'):tr('Selected alternative','الخيار المختار')),name=el('h3','brief-option-title',isAr()?(o.labelAr||o.label||o.id):(o.label||o.id));
      card.dataset.selectedOption=String(o.id??index);
      const room=o.project.room,summary=el('p','brief-selected-summary');
      if(room&&[room.w,room.d,room.h].every(Number.isFinite))summary.append(el('span','',room.w+' × '+room.d+' × '+room.h+' '+tr('mm','مم')));
      summary.append(el('span','',String(o.project.pieces.length)+tr(' editable pieces',' قطعة قابلة للتعديل')));
      if(room?.columns?.length)summary.append(el('span','',room.columns.length+tr(' measured fixed columns',' أعمدة ثابتة مقاسة')));
      top.append(tag,name,summary);card.append(top);
      const alerts=el('div','brief-selected-alerts');
      const scope=kitchenScope(o),furnishing=unquotedFurnishingNote(o.project,isAr()?'ar':'en'),laundryAllowance=o.project.pieces.some(p=>['washer-space','dryer-space'].includes(p.type)),dressingIsland=o.project.pieces.some(p=>p.type==='dressing-island'),shoeStorage=o.project.pieces.some(p=>p.type==='shoe-storage'),blindCorner=o.project.pieces.some(p=>p.type==='blind-corner-base'),roomDivider=o.project.pieces.some(p=>p.type==='room-divider'),platformBed=o.project.pieces.some(p=>p.type==='platform-bed'),cladding=o.project.pieces.some(p=>p.type==='wall-cladding'),floatingMedia=o.project.pieces.some(p=>p.type==='floating-media'),incomplete=hasUnquotedOptions(o.estimate)||!!furnishing||laundryAllowance||dressingIsland||shoeStorage||blindCorner||cladding||floatingMedia||roomDivider||platformBed,selectedPrice=amount(o.estimate),budgetGap=lastBrief?.budget!=null&&selectedPrice!=null?selectedPrice-lastBrief.budget:null;
      const omittedUpperCount=o.review?.measuredWindowAdaptation?.omittedUpperCount;
      if(Number.isInteger(omittedUpperCount)&&omittedUpperCount>0){const u=el('p','brief-scope-alert',tr(String(omittedUpperCount)+' upper cabinets omitted to keep measured window envelopes clear of cabinetry. Actual window operation, appliance heat, ventilation and installation require site review.','تم استبعاد '+String(omittedUpperCount)+' خزائن علوية لإبقاء حيز النوافذ المقاسة خالياً من الخزائن. يلزم التحقق ميدانياً من حركة النوافذ وحرارة الأجهزة والتهوية والتركيب.'));u.dataset.measuredWindowAdaptation='true';alerts.append(u);}
      if(scope){const compromise=el('p','brief-scope-alert',tr('Partial kitchen — missing: ','مطبخ جزئي — ينقصه: ')+scope+tr('. This is not a complete working kitchen.','. هذا ليس مطبخاً متكاملاً صالحاً للعمل.'));compromise.dataset.partialKitchen='true';alerts.append(compromise);}
      if(o.estimate?.unquotedFronts?.length){const u=el('p','brief-scope-alert',tr('Incomplete baseline estimate — sliding track, hardware and mirror/finish surcharge require a separate supplier quote. Total budget fit cannot be confirmed.','تقدير مرجعي غير مكتمل — تكلفة مسار السحب والإكسسوارات والمرايا أو التشطيب تحتاج عرض سعر منفصلاً؛ لا يمكن تأكيد توافق الإجمالي مع الميزانية.'));u.dataset.unquotedFronts='true';alerts.append(u);}
      if(o.estimate?.unquotedLighting?.length){const u=el('p','brief-scope-alert',tr('Incomplete estimate — requested cabinet lights, drivers, wiring and installation need a separate quote. Total budget fit is unknown.','تقدير غير مكتمل — إضاءة الخزائن المطلوبة والمشغّلات والأسلاك والتركيب تحتاج عرض سعر منفصلاً. لا يمكن تأكيد توافق الإجمالي مع الميزانية.'));u.dataset.unquotedLighting='true';alerts.append(u);}
      if(o.estimate?.unquotedTableProfiles?.length){const u=el('p','brief-scope-alert',tr('Incomplete estimate — rounded tabletop shaping, edge finish and assembly require a separate supplier quote. Full budget fit cannot be confirmed.','تقدير غير مكتمل — تشكيل زوايا سطح الطاولة المستديرة وتشطيب الحواف والتجميع يحتاج إلى عرض سعر منفصل من المورد. لا يمكن تأكيد ملاءمة الميزانية الإجمالية.'));u.dataset.unquotedTableProfiles='true';alerts.append(u);}
      if(o.estimate?.unquotedSectionalHands?.length){const u=el('p','brief-scope-alert',tr('Incomplete estimate — right-chaise sectional configuration and assembly require a separate supplier quote. Full budget fit cannot be confirmed.','تقدير غير مكتمل — تكوين كنبة الزاوية بامتداد يمين والتجميع يحتاجان عرض سعر منفصلاً من المورد. لا يمكن تأكيد ملاءمة الميزانية الإجمالية.'));u.dataset.unquotedSectionalHands='true';alerts.append(u);}
      if(o.estimate?.unquotedUpholsteryProfiles?.length){const u=el('p','brief-scope-alert',tr('Incomplete estimate — selected upholstery fabric and upholstery labour require a separate supplier quote. Full budget fit cannot be confirmed.','تقدير غير مكتمل — القماش المحدد وأعمال التنجيد يحتاجان عرض سعر منفصلاً من المورد. لا يمكن تأكيد ملاءمة الميزانية الإجمالية.'));u.dataset.unquotedUpholsteryProfiles='true';alerts.append(u);}
      if(o.estimate?.unquotedGlazingProfiles?.length){const u=el('p','brief-scope-alert',tr('Incomplete estimate — selected cabinet glass finish and supplier fabrication require a separate quote. Full budget fit cannot be confirmed.','تقدير غير مكتمل — تشطيب زجاج الخزائن المحدد وتصنيعه يحتاجان عرض سعر منفصلاً. لا يمكن تأكيد ملاءمة الميزانية الإجمالية.'));u.dataset.unquotedGlazingProfiles='true';alerts.append(u);}
      if(laundryAllowance){const u=el('p','brief-scope-alert',tr('Laundry appliance allowances only — washer/dryer supply, plumbing, drainage, electrical, ventilation and installation are excluded. Complete budget fit cannot be confirmed.','حيزا الغسالة والنشافة فقط — توريد الأجهزة والسباكة والصرف والكهرباء والتهوية والتركيب مستثناة. لا يمكن تأكيد توافق الإجمالي مع الميزانية.'));u.dataset.laundryExcluded='true';alerts.append(u);}
      if(dressingIsland){const u=el('p','brief-scope-alert',tr('Incomplete estimate — dressing island boards, drawer mechanisms, supply and installation are unquoted. The excluded cabinet is not free; total budget fit cannot be confirmed.','تقدير غير مكتمل — ألواح جزيرة غرفة الملابس وآليات الأدراج والتوريد والتركيب غير مسعّرة؛ الخزانة المستثناة ليست مجانية ولا يمكن تأكيد ملاءمة الميزانية الإجمالية.'));u.dataset.dressingIslandExcluded='true';alerts.append(u);}
      if(shoeStorage){const u=el('p','brief-scope-alert',tr('Incomplete estimate — shoe cabinet supply, boards, hardware, shelf supports and installation are unquoted. The excluded cabinet is not free; total budget fit cannot be confirmed.','تقدير غير مكتمل — توريد خزانة الأحذية والألواح والإكسسوارات ودعامات الرفوف والتركيب غير مسعّرة؛ الخزانة المستثناة ليست مجانية ولا يمكن تأكيد ملاءمة الميزانية الإجمالية.'));u.dataset.shoeStorageExcluded='true';alerts.append(u);}
      if(blindCorner){const u=el('p','brief-scope-alert',tr('Incomplete estimate — the blind-corner base cabinet, worktop, hinge hardware, supply and installation are unquoted. The fixed blind zone is not verified for reach or storage capacity; the actual access door is shown. The excluded cabinet is not free.','تقدير غير مكتمل — خزانة الزاوية وسطح العمل وإكسسوارات المفصل والتوريد والتركيب غير مسعّرة. الوصول إلى الحيز الثابت وسعته غير مؤكدين؛ درفة الوصول الفعلية موضحة. الخزانة المستثناة ليست مجانية.'));u.dataset.blindCornerExcluded='true';alerts.append(u);}
      if(roomDivider){const u=el('p','brief-scope-alert',tr('Incomplete estimate — the freestanding two-sided open room divider, boards, stability/support, fixing and installation are unquoted. Excluded furniture is not free; full budget fit and load or anchoring are not confirmed.','تقدير غير مكتمل — فاصل الغرفة المفتوح من الجهتين والألواح ودعم الثبات والتثبيت والتركيب غير مسعّرة. الأثاث المستثنى ليس مجانياً؛ لا تأكيد للميزانية الإجمالية أو التحمل أو التثبيت.'));u.dataset.roomDividerExcluded='true';alerts.append(u);}
      if(platformBed){const u=el('p','brief-scope-alert',tr('Incomplete estimate — the headboardless upholstered platform bed, mattress, upholstery, feet/support, bedding and installation are unquoted. Excluded furniture is not free; full budget fit and structural suitability cannot be confirmed.','تقدير غير مكتمل — سرير المنصة المنجد دون رأسية والمرتبة والتنجيد والأرجل والدعم والمفروشات والتركيب غير مسعّرة؛ الأثاث المستثنى ليس مجانياً ولا يمكن تأكيد الميزانية الإجمالية أو الملاءمة الإنشائية.'));u.dataset.platformBedExcluded='true';alerts.append(u);}
      if(cladding){const u=el('p','brief-scope-alert',tr('Incomplete estimate — actual fluted cladding boards, profile, fabrication, fixing and installation are unquoted. Wall contact is measured geometry, not structural approval.','تقدير غير مكتمل — ألواح الكسوة المخددة وتشكيلها وتصنيعها ومثبتاتها وتركيبها غير مسعّرة. ملامسة الجدار هندسة مقاسة وليست اعتماداً إنشائياً.'));u.dataset.claddingExcluded='true';alerts.append(u);}
      if(floatingMedia){const u=el('p','brief-scope-alert',tr('Incomplete estimate — actual floating media cabinet, hardware, anchors and installation are unquoted; screen not included. Excluded units are not free. Total budget fit cannot be confirmed.','تقدير غير مكتمل — الخزانة المعلقة والإكسسوارات والمثبتات والتركيب غير مسعّرة؛ الشاشة غير مشمولة. الوحدات المستثناة ليست مجانية ولا يمكن تأكيد ملاءمة الميزانية.'));u.dataset.floatingMediaExcluded='true';alerts.append(u);}
      if(furnishing){const u=el('p','brief-scope-alert',furnishing);u.dataset.unquotedFurnishings='true';alerts.append(u);}
      if(budgetGap>0){const gap=el('p','brief-scope-alert brief-budget-alert',(lastBrief.kind==='kitchen'?tr('Priced furniture and worktop scope is over budget by ','تجاوزت تكلفة الأثاث وأسطح العمل الميزانية بمقدار '):tr('Illustrative furniture estimate is over budget by ','تجاوز تقدير الأثاث الإرشادي الميزانية بمقدار '))+money(budgetGap)+tr('. Review the estimate before selecting.','. راجع التقدير قبل الاختيار.'));gap.dataset.budgetGap='true';alerts.append(gap);}
      if(alerts.childNodes.length)top.append(alerts);
      card.append(previewFor(o,index));
      const primaryActions=el('div','brief-primary-actions');
      const choose=el('button','brief-choose',tr('Open editable room','افتح الغرفة القابلة للتعديل'));choose.type='button';choose.dataset.option=String(o.id??index);choose.addEventListener('click',()=>onChoose(structuredClone(o.project),callbackBrief()));
      if(typeof onPreview==='function'){const preview=el('button','brief-preview-btn',tr('Explore full room view','استكشف الغرفة كاملة'));preview.type='button';preview.dataset.previewOption=String(o.id??index);preview.setAttribute('aria-label',tr('View full room render: ','اعرض الغرفة كاملة: ')+(isAr()?(o.labelAr||o.label):o.label));preview.addEventListener('click',()=>onPreview(structuredClone(o.project),{en:o.label,ar:o.labelAr},callbackBrief()));primaryActions.append(preview);}
      primaryActions.append(choose);card.append(primaryActions);
      const alternatives=el('div','brief-alternatives'),alternateTitle=el('h3','brief-alternatives-title',tr('Compare layouts','قارن التقسيمات'));alternatives.append(alternateTitle,el('p','brief-alternative-help',tr('Select a measured plan to see its actual room render and estimate.','اختر مخططاً بالقياسات لعرض الغرفة الفعلية وتقديرها.')));
      const selectors=el('div','brief-alternative-selectors');selectors.setAttribute('role','group');selectors.setAttribute('aria-label',tr('Select a layout for its room render','اختر تقسيم الغرفة للعرض'));
      for(const [n,alt]of options.entries()){
        const pick=el('button','brief-alternative');pick.type='button';pick.dataset.selectOption=String(alt.id??n);pick.setAttribute('aria-pressed',String(n===selectedIndex));
        const altName=el('strong','',isAr()?(alt.labelAr||alt.label||alt.id):(alt.label||alt.id));const altPrice=amount(alt.estimate);
        const missing=kitchenScope(alt),critique=critiqueCopy(critiqueComparison,n,locale);
        const comparisonPlan=miniature(alt.project,tr),pickCopy=el('span','brief-alternative-copy');
        if(comparisonPlan){comparisonPlan.setAttribute('aria-hidden','true');comparisonPlan.removeAttribute('role');comparisonPlan.removeAttribute('aria-label');pick.append(comparisonPlan);}
        pickCopy.append(el('small','',missing?tr('Partial compromise','حل جزئي'):n===recommendedIndex?tr('Suggested','مقترح'):tr('Alternative','بديل')+' '+String(n+1)),altName,el('span','',altPrice==null?tr('Estimate unavailable','التقدير غير متاح'):money(altPrice)));
        if(critiqueComparison)pickCopy.append(el('small','brief-alternative-help',critique.summary));
        const altOmitted=alt.review?.measuredWindowAdaptation?.omittedUpperCount;
        if(Number.isInteger(altOmitted)&&altOmitted>0){const u=el('small','brief-alternative-warning',tr(String(altOmitted)+' upper cabinets omitted around windows · verify on site','تم استبعاد '+String(altOmitted)+' خزائن علوية حول النوافذ · تحقق في الموقع'));u.dataset.measuredWindowAdaptation='true';pickCopy.append(u);}
        if(missing)pickCopy.append(el('small','brief-alternative-warning',tr('Missing: ','ينقصه: ')+missing));if(alt.estimate?.unquotedFronts?.length)pickCopy.append(el('small','brief-alternative-warning',tr('Front surcharge unquoted','تكلفة الدرف غير مسعّرة')));if(alt.estimate?.unquotedLighting?.length)pickCopy.append(el('small','brief-alternative-warning',tr('Lighting unquoted','الإضاءة غير مسعّرة')));if(alt.estimate?.unquotedTableProfiles?.length)pickCopy.append(el('small','brief-alternative-warning',tr('Rounded tabletop shaping unquoted','تشكيل زوايا سطح الطاولة غير مسعّر')));if(alt.estimate?.unquotedSectionalHands?.length)pickCopy.append(el('small','brief-alternative-warning',tr('Right-chaise configuration unquoted','تكوين الامتداد يميناً غير مسعّر')));if(alt.estimate?.unquotedUpholsteryProfiles?.length)pickCopy.append(el('small','brief-alternative-warning',tr('Selected fabric unquoted','القماش المحدد غير مسعّر')));if(alt.estimate?.unquotedGlazingProfiles?.length)pickCopy.append(el('small','brief-alternative-warning',tr('Selected glass finish unquoted','تشطيب الزجاج المحدد غير مسعّر')));if(alt.project.pieces.some(p=>p.type==='dressing-island')){const u=el('small','brief-alternative-warning',tr('Dressing island unquoted · priced subtotal only','جزيرة غرفة الملابس غير مسعّرة · المجموع المسعّر فقط'));u.dataset.dressingIslandExcluded='true';pickCopy.append(u);}if(alt.project.pieces.some(p=>p.type==='shoe-storage')){const u=el('small','brief-alternative-warning',tr('Shoe cabinet unquoted · priced subtotal only','خزانة الأحذية غير مسعّرة · المجموع المسعّر فقط'));u.dataset.shoeStorageExcluded='true';pickCopy.append(u);}if(alt.project.pieces.some(p=>p.type==='blind-corner-base')){const u=el('small','brief-alternative-warning',tr('Blind-corner cabinet unquoted · priced subtotal only','خزانة الزاوية غير مسعّرة · المجموع المسعّر فقط'));u.dataset.blindCornerExcluded='true';pickCopy.append(u);}if(alt.project.pieces.some(p=>p.type==='wall-cladding')){const u=el('small','brief-alternative-warning',tr('Fluted cladding unquoted · priced subtotal only','الكسوة المخددة غير مسعّرة · المجموع المسعّر فقط'));u.dataset.claddingExcluded='true';pickCopy.append(u);}if(alt.project.pieces.some(p=>p.type==='floating-media')){const u=el('small','brief-alternative-warning',tr('Floating cabinet unquoted · priced subtotal only','الخزانة المعلقة غير مسعّرة · المجموع المسعّر فقط'));u.dataset.floatingMediaExcluded='true';pickCopy.append(u);}if(alt.project.pieces.some(p=>p.type==='room-divider')){const u=el('small','brief-alternative-warning',tr('Open divider unquoted · priced subtotal only','فاصل الغرفة المفتوح غير مسعّر · المجموع المسعّر فقط'));u.dataset.roomDividerExcluded='true';pickCopy.append(u);}if(alt.project.pieces.some(p=>p.type==='platform-bed')){const u=el('small','brief-alternative-warning',tr('Platform bed and mattress unquoted · priced subtotal only','سرير المنصة والمرتبة غير مسعّرين · المجموع المسعّر فقط'));u.dataset.platformBedExcluded='true';pickCopy.append(u);}if(unquotedFurnishingNote(alt.project,isAr()?'ar':'en'))pickCopy.append(el('small','brief-alternative-warning',tr('Room furnishings not fully quoted','محتويات الغرفة غير مسعّرة بالكامل')));pick.append(pickCopy);
        pick.addEventListener('click',event=>{if(n===selectedIndex)return;selectedIndex=n;drawResults();const selected=results.querySelector('[data-select-option][aria-pressed=true]');selected?.focus({preventScroll:true});if(event.detail===0)selected?.scrollIntoView({block:'nearest',behavior:'auto'});else results.querySelector('.brief-featured')?.scrollIntoView({block:'start',behavior:'auto'});});
        selectors.append(pick);
      }
      alternatives.append(selectors,el('p','brief-alternative-note',(lastBrief?.kind==='kitchen'||lastBrief?.kind==='laundry')?tr('All estimates are provisional furniture and worktop costs. Appliance supply is excluded.','جميع التقديرات مبدئية للأثاث وأسطح العمل. توريد الأجهزة غير مشمول.'):tr('All comparison estimates are provisional, not ELKA quotations.','جميع تقديرات المقارنة مبدئية وليست عروض أسعار معتمدة من إلكا.')));card.append(alternatives);
      const critique=critiqueCopy(critiqueComparison,index,locale),critiquePanel=el('details','brief-plan');
      critiquePanel.dataset.designCritique='true';critiquePanel.append(el('summary','',tr('Concept design checks','فحوص التصور التصميمي')),el('p','brief-metric',critique.summary));
      const critiqueList=el('ul','brief-warning-list');for(const line of critique.lines)critiqueList.append(el('li','',line));critiquePanel.append(critiqueList);card.append(critiquePanel);
      const details=el('div','brief-featured-details');details.append(el('h4','brief-review-heading',tr('Estimate & design details','التقدير وتفاصيل التصميم')));card.append(details);
      const graphic=miniature(o.project,tr);if(graphic){const plan=el('details','brief-plan');plan.open=card.querySelector('.brief-render')?.dataset.previewState==='unavailable';plan.append(el('summary','',tr('Measured floor plan','مخطط أرضي بالقياسات')),graphic);details.append(plan);}
      details.append(el('p','brief-option-description',isAr()?(o.descriptionAr||o.description||''):(o.description||'')));
      const price=amount(o.estimate),priceBox=el('div','brief-price');
      priceBox.append(el('span','',incomplete?tr('Incomplete baseline estimate','تقدير مرجعي غير مكتمل'):tr('Illustrative estimate','تقدير إرشادي')),el('strong','',price==null?tr('Not available','غير متاح'):money(price)));
      const excludes=Array.isArray(o.estimate?.excludedItems)&&o.estimate.excludedItems.length>0;
      if(price!=null&&lastBrief?.budget!=null){const gap=price-lastBrief.budget;priceBox.append(el('small',gap>0?'brief-over':incomplete?'brief-over':'brief-within',gap>0?tr('Priced scope over budget by ','تجاوزت العناصر المسعّرة الميزانية بمقدار ')+money(gap):incomplete?(platformBed&&cladding?tr('Total budget fit unconfirmed; platform bed, mattress and cladding supply, support and installation need quotes','لا يمكن تأكيد توافق الإجمالي مع الميزانية؛ توريد سرير المنصة والمرتبة والكسوة ودعمها وتركيبها يحتاج عروض أسعار'):platformBed?tr('Total budget fit unconfirmed; platform bed, mattress, upholstery and installation need quotes','لا يمكن تأكيد توافق الإجمالي مع الميزانية؛ توريد سرير المنصة والمرتبة والتنجيد والتركيب يحتاج عروض أسعار'):roomDivider?tr('Total budget fit unconfirmed; open divider supply, fixing, stability/support and installation need quotes','لا يمكن تأكيد توافق الإجمالي مع الميزانية؛ توريد فاصل الغرفة المفتوح وتثبيته ودعمه وتركيبه يحتاج عروض أسعار'):blindCorner?tr('Total budget fit unconfirmed; blind-corner cabinet supply and installation need a quote','لا يمكن تأكيد توافق الإجمالي مع الميزانية؛ توريد وتركيب خزانة الزاوية يحتاجان تسعيراً منفصلاً'):shoeStorage?tr('Total budget fit unconfirmed; shoe cabinet supply and installation need a quote','لا يمكن تأكيد توافق الإجمالي مع الميزانية؛ توريد وتركيب خزانة الأحذية يحتاجان تسعيراً منفصلاً'):dressingIsland?tr('Total budget fit unconfirmed; dressing island supply and installation need a quote','لا يمكن تأكيد توافق الإجمالي مع الميزانية؛ توريد وتركيب جزيرة غرفة الملابس يحتاجان تسعيراً منفصلاً'):cladding&&floatingMedia?tr('Total budget fit unconfirmed; cladding and floating cabinet supply, fixing and installation need quotes','لا يمكن تأكيد توافق الإجمالي مع الميزانية؛ توريد الكسوة والخزانة المعلقة وتثبيتهما وتركيبهما يحتاج عروض أسعار'):cladding?tr('Total budget fit unconfirmed; cladding supply and fixing need a quote','لا يمكن تأكيد توافق الإجمالي مع الميزانية؛ توريد الكسوة وتثبيتها يحتاج عرض سعر'):floatingMedia?tr('Total budget fit unconfirmed; floating cabinet supply and mounting need a quote','لا يمكن تأكيد توافق الإجمالي مع الميزانية؛ توريد الخزانة المعلقة وتركيبها يحتاج عرض سعر'):laundryAllowance?tr('Total laundry budget fit unconfirmed; supply and installation need separate quotes','لا يمكن تأكيد توافق ميزانية الغسيل الإجمالية؛ التوريد والتركيب يحتاجان تسعيراً منفصلاً'):furnishing?tr('Total furnished-room budget fit unconfirmed','لا يمكن تأكيد توافق تكلفة جميع محتويات الغرفة مع الميزانية'):(o.estimate?.unquotedLighting?.length||o.estimate?.unquotedTableProfiles?.length||o.estimate?.unquotedSectionalHands?.length||o.estimate?.unquotedUpholsteryProfiles?.length||o.estimate?.unquotedGlazingProfiles?.length)?tr('Total budget fit unconfirmed; unquoted options require a quote','لا يمكن تأكيد توافق الإجمالي مع الميزانية؛ الخيارات غير المسعّرة تحتاج عرض سعر'):tr('Total budget fit unconfirmed; sliding fronts require a quote','لا يمكن تأكيد توافق الإجمالي مع الميزانية؛ الدرف السحّابة تحتاج عرض سعر')):excludes?tr('Priced scope within budget; excluded items still need a quote','العناصر المسعّرة ضمن الميزانية؛ والعناصر المستثناة تحتاج إلى تسعير'):tr('Within stated budget','ضمن الميزانية المحددة')))}
      if(dressingIsland)priceBox.append(el('small','brief-review-notice',tr('Dressing island is a modeled single-front cabinet, not a supplied item. Boards, runners, hardware and installation are excluded from the subtotal.','جزيرة غرفة الملابس خزانة فعلية بواجهة وصول واحدة ضمن النموذج وليست عنصراً مورّداً. الألواح والسحابات والإكسسوارات والتركيب مستثناة من المجموع.')));
      if(shoeStorage)priceBox.append(el('small','brief-review-notice',tr('Shoe storage is an editable level-shelf cabinet; boards, shelf supports, hardware and installation are excluded from the subtotal. Shoe capacity, ventilation and load are not verified.','خزانة الأحذية نموذج قابل للتعديل بأرفف أفقية؛ الألواح ودعامات الرفوف والإكسسوارات والتركيب مستثناة من المجموع. سعة الأحذية والتهوية والتحمل غير مؤكّدة.')));
      if(blindCorner)priceBox.append(el('small','brief-review-notice',tr('The actual corner cabinet has one hinged access door and a fixed blind face. Board fabrication, worktop, hardware and installation are excluded from the priced subtotal. Supplier verification is required for access to the blind zone.','خزانة الزاوية الفعلية لها درفة وصول مفصلية وواجهة ثابتة. تصنيع الألواح وسطح العمل والإكسسوارات والتركيب مستثناة من المجموع المسعّر. يلزم تحقق المورد من الوصول إلى الحيز الثابت.')));
      if(roomDivider)priceBox.append(el('small','brief-review-notice',tr('The divider has real open shelf bays on both sides; boards, joinery, stability, anchors and installation are outside the priced subtotal. Straight-line access is concept guidance only, not a connected route or safety approval.','للفاصل أرفف مفتوحة فعلية من الجهتين؛ الألواح والتجميع والثبات والمثبتات والتركيب خارج المجموع المسعّر. الخلوص الخطي إرشادي فقط وليس اعتماداً للسلامة أو مسار الحركة.')));
      if(platformBed)priceBox.append(el('small','brief-review-notice',tr('The platform has an actual low base, four conceptual feet and mattress envelope, no integrated headboard. All bed supply and installation remain outside the priced subtotal; no structural or load approval.','للمنصة قاعدة منخفضة فعلية وأربع أرجل تصورية وغلاف مرتبة، دون رأسية مدمجة. يبقى توريد السرير وتركيبه خارج المجموع المسعّر؛ لا اعتماد إنشائي أو للحمل.')));
      if(cladding||floatingMedia)priceBox.append(el('small','brief-review-notice',tr('Architectural wall elements are editable measured concepts, not supplied or structurally approved. Board, fixing, mounting, hardware and installation are outside the priced subtotal; no screen or fireplace supplied.','عناصر الجدار المعمارية تصورات مقاسة قابلة للتعديل وليست مورّدة أو معتمدة إنشائياً. الألواح والمثبتات والتركيب والإكسسوارات خارج المجموع المسعّر؛ لا يشمل شاشة أو مدفأة.')));
      if(excludes&&o.estimate.excludedItems.some(x=>!['dressing-island','wall-cladding','floating-media','shoe-storage','blind-corner-base','room-divider','platform-bed'].includes(x.type)))priceBox.append(el('small','brief-review-notice',laundryAllowance?tr('Furniture and worktop pricing only. Washing machine and dryer are editable envelope allowances, not supplied appliances. Site services and installation excluded.','الأسعار للأثاث وأسطح العمل فقط. الغسالة والنشافة حيزان قابلان للتعديل وليستا جهازين مورّدين. خدمات الموقع والتركيب مستثناة.'):tr('Furniture and worktop pricing only. Refrigerator, oven, cooktop and dishwasher supply excluded; appliance spaces are illustrative allowances, and cabinet-only items do not include the appliance.','الأسعار للأثاث وأسطح العمل فقط. توريد الثلاجة والفرن وسطح الطهي وغسالة الصحون مستثنى؛ أماكن الأجهزة توضيحية، والعناصر الخاصة بالخزائن لا تشمل الأجهزة.')));
      details.append(priceBox);
      const review=o.review;
      if(Array.isArray(o.project.room?.features)&&o.project.room.features.length)details.append(el('p','brief-metric brief-measured-openings-count',tr('Measured openings retained: ','الفتحات المقاسة المحفوظة: ')+o.project.room.features.length));
      if(o.project.room?.columns?.length)details.append(el('p','brief-metric brief-measured-columns-count',tr('Measured fixed columns retained: ','الأعمدة الثابتة المقاسة المحفوظة: ')+o.project.room.columns.length+tr(' · existing structure, not priced construction',' · عناصر إنشائية موجودة وليست إنشاءً مسعّراً')));
      if(Number.isFinite(review?.storageCount)){const metric=el('p','brief-metric',tr('Storage components: ','وحدات التخزين: ')+review.storageCount);details.append(metric)}
      if(review?.storage){const v=review.storage;details.append(el('p','brief-metric',tr('Actual cabinet fittings: ','التقسيمات الداخلية الفعلية: ')+v.shelves+tr(' shelves · ',' رفوف · ')+v.drawers+tr(' drawers · ',' أدراج · ')+v.longHanging+tr(' long-hanging bays · ',' وحدات تعليق طويل · ')+v.shortHanging+tr(' short-hanging bays',' وحدات تعليق قصير')))}
      if(review?.worktopMaterials?.length){const material={quartz:tr('Quartz','كوارتز'),laminate:tr('Laminate','لامينيت'),granite:tr('Granite','جرانيت')};details.append(el('p','brief-metric',tr('Worktop: ','سطح العمل: ')+review.worktopMaterials.map(x=>material[x]||x).join(' · ')))}
      const clearance=Array.isArray(review?.clearances)?review.clearances.map(v=>v.gapMm).filter(Number.isFinite):[];
      if(clearance.length)details.append(el('p','brief-metric',tr('Smallest checked clearance: ','أصغر مسافة حركة تم فحصها: ')+Math.min(...clearance)+tr(' mm (planning check only)',' مم (فحص تخطيطي فقط)')));
      const entryAccess=entrywayClearanceNote(o.project,isAr()?'ar':'en');if(entryAccess){const line=el('p','brief-metric brief-entry-access',entryAccess);details.append(line)}
      if(review?.notice||review?.noticeAr)details.append(el('p','brief-review-notice',isAr()?(review.noticeAr||review.notice):(review.notice||review.noticeAr)));
      const warnings=Array.isArray(review)?review:[...(Array.isArray(review?.warnings)?review.warnings:[]),...(Array.isArray(review?.errors)?review.errors:[])];
      if(warnings.length){const list=el('ul','brief-warning-list');for(const w of warnings){const text=localized(w,isAr());if(text)list.append(el('li','',text))}if(list.childNodes.length)details.append(list)}
      results.append(card);
    }
  }
  function resetResults(){request++;previewCache=new Map();loading=false;lastBrief=null;options=[];critiqueComparison=null;selectedIndex=recommendedIndex=0;results.replaceChildren();status.textContent='';action.disabled=false;labels();}
  kind.addEventListener('change',()=>{const values=defaults[kind.value];if(values&&!openings.getFeatures().length&&!columns.getColumns().length&&!openings.hasDraft()&&!columns.hasDraft())dims.forEach(({input},i)=>input.value=String(values[i]));openings.refreshRoom();columns.refreshRoom();resetResults();});
  for(const {input} of dims)input.addEventListener('input',()=>{openings.refreshRoom();columns.refreshRoom();refreshFootprint()});
  styles.addEventListener('input',refreshPalette);front.addEventListener('input',refreshFrontNote);storage.addEventListener('input',refreshFrontNote);
  for(const f of [...dims.map(v=>v.input),styles,storage,front,budget])f.addEventListener('input',()=>{if(lastBrief||loading)resetResults()});
  const noFit=brief=>brief?.columns?.length?tr('No prepared template fits the measured architecture and required access. Check the measurements or open the exact empty room below for manual design.','لا يوجد قالب جاهز يناسب المعمار المقاس ومساحات الحركة المطلوبة. تحقّق من القياسات أو افتح الغرفة الفارغة بالقياسات أدناه للتصميم اليدوي.'):brief?.features?.length?tr('No layout fits these dimensions and measured openings without conflict. Check the measurements and reserved door access, or allow more space.','لا يوجد تقسيم متوافق مع القياسات والفتحات المقاسة دون تعارض. تحقق من القياسات ومساحة دخول الأبواب المحجوزة أو أتح مساحة أكبر.'):tr('No layout fits these dimensions. Check room measurements or allow more space.','لا يوجد تقسيم يناسب هذه القياسات. تحقق من القياسات أو أتح مساحة أكبر.');
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(loading||!form.reportValidity())return;const openingsValid=openings.validate(),columnsValid=columns.validate();if(!openingsValid||!columnsValid)return;if(!frontField.l.hidden&&front.value!=='auto'&&storage.value==='drawer-rich'){refreshFrontNote();status.textContent=frontNote.textContent;return;}
    const measuredFeatures=openings.getFeatures(),measuredColumns=columns.getColumns();
    const brief={kind:kind.value,...Object.fromEntries(dims.map(({input})=>[input.name,Number(input.value)])),style:styles.value,...(['wardrobe','dressing'].includes(kind.value)?{storageIntent:storage.value,...(front.value!=='auto'?{frontPreference:front.value}:{})}:{}),...(budget.value.trim()?{budget:Number(budget.value)}:{}),...(measuredFeatures.length?{features:measuredFeatures}:{}),...(measuredColumns.length?{columns:measuredColumns}:{})};
    const id=++request;previewCache=new Map();loading=true;action.disabled=true;status.textContent=tr('Preparing measured alternatives…','يجري إعداد البدائل وفق القياسات…');labels();results.replaceChildren();
    try{
      const proposed=await planOptions(brief);if(id!==request)return;
      lastBrief=brief;options=Array.isArray(proposed)?proposed.filter(x=>x?.project&&(!brief.columns?.length||sameMeasured(brief.columns,x.project.room?.columns,['id','x','z','w','d']))&&(!brief.features?.length||sameMeasured(brief.features,x.project.room?.features,['id','type','wall','offsetMm','widthMm','heightMm','sillMm']))):[];critiqueComparison=prepareCritiqueComparison(options,brief);selectedIndex=recommendedIndex=chooseRecommended(options,brief);drawResults();if(options.length||results.childNodes.length)results.scrollIntoView({block:'start',behavior:'auto'});
      status.textContent=options.length?tr(`${options.length} editable alternatives. Select an alternative to render it, then compare estimates before choosing.`,`${options.length} بدائل قابلة للتعديل. اختر بديلاً لعرضه ثم قارن التقديرات قبل الاختيار.`):noFit(brief);
    }catch(e){if(id!==request)return;options=[];critiqueComparison=null;lastBrief=brief;drawResults();status.textContent=tr('No compatible layout could be prepared for this brief. Check the room dimensions and try again.','لم يمكن إعداد تقسيم متوافق مع هذه المتطلبات. تحقق من قياسات الغرفة وحاول مجدداً.')}
    finally{if(id===request){loading=false;action.disabled=false;labels()}}
  });
  root.setLanguage=(next)=>{locale=next==='ar'?'ar':'en';labels();openings.setLanguage(locale);columns.setLanguage(locale);drawResults();if(lastBrief)status.textContent=options.length?tr('Select an alternative to render it, then compare estimates before choosing.','اختر بديلاً لعرضه ثم قارن التقديرات قبل الاختيار.'):noFit(lastBrief);};
  root.setDraftNote=text=>{draftInput.value=typeof text==='string'?text.trim().slice(0,800):'';draftArea.hidden=!draftInput.value;};
  labels();return root;
}
