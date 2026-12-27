// Local, deterministic cabinetry controls. No network calls, AI or design mutation.
import {INTERIOR_TYPES} from './model.mjs';
const TYPES=new Set(INTERIOR_TYPES);
const FRONTS=['hinged','open','glass','sliding','sliding-mirror'],HANGING=['none','short','long'];
let nextId=0;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
export function mountInteriorControls({piece,lang='en',onApply,onInspect,inspected=false,defaultInterior}={}){
  if(!piece||!TYPES.has(piece.type)||typeof onApply!=='function'||typeof onInspect!=='function')return null;
  const original=typeof defaultInterior==='function'?defaultInterior(piece):defaultInterior;
  if(!original||typeof original!=='object')return null;
  const config={...original,...(piece.interior||{})},isWard=piece.type==='wardrobe',isShoe=piece.type==='shoe-storage',isBlind=piece.type==='blind-corner-base',isDivider=piece.type==='room-divider';
  const isSliding=front=>front==='sliding'||front==='sliding-mirror';
  if(!FRONTS.includes(config.front)||!HANGING.includes(config.hanging)||!Number.isInteger(config.shelves)||!Number.isInteger(config.drawers)||config.panelMm!==18||(!isWard&&(config.hanging!=='none'||isSliding(config.front))))return null;
  const ar=lang==='ar',tr=(en,arabic)=>ar?arabic:en,uid='cabinet-interior-'+(++nextId);
  const root=el('section','interior-controls');root.id='interior-controls';root.dir=ar?'rtl':'ltr';root.setAttribute('aria-labelledby',uid+'-heading');
  const header=el('div','interior-header'),eyebrow=el('p','interior-eyebrow',isDivider?tr('OPEN ROOM DIVIDER','فاصل غرفة مفتوح'):tr('CABINETRY DETAIL','تفاصيل الخزائن')),heading=el('h3','interior-title',isDivider?tr('Open shelf levels','مستويات الرفوف المفتوحة'):tr('Cabinet interior','التقسيم الداخلي للخزانة'));heading.id=uid+'-heading';
  const intro=el('p','interior-intro',isDivider?tr('Adjust the shelf levels in both open bays together. The fixed central divider stays in place.','عدّل مستويات الرفوف في القسمين المفتوحين معاً. يبقى الفاصل المركزي الثابت في موضعه.'):tr('Adjust doors and interior storage. Apply all changes together to the editable model.','عدّل الدرف والتخزين الداخلي. طبّق جميع التغييرات معاً على النموذج القابل للتعديل.'));
  header.append(eyebrow,heading,intro);
  const inspect=el('button','interior-inspect');inspect.id='interior-inspect';inspect.type='button';inspect.setAttribute('aria-pressed',String(!!inspected));
  const inspectText=()=>inspect.textContent=tr('Inspect inside','عاين داخل الخزانة');inspectText();
  const inspectNote=el('p','interior-inspect-note',tr('Inspection only; does not change the design, price or AI usage. Door and track clearances still require site review.','للمعاينة فقط؛ لا يغيّر التصميم أو السعر أو استخدام الذكاء الاصطناعي. مسافات فتح الدرف ومساراتها تحتاج إلى مراجعة الموقع.'));
  inspectNote.id=uid+'-inspect-note';inspect.setAttribute('aria-describedby',inspectNote.id);
  const inspectBox=el('div','interior-inspection');inspectBox.hidden=isDivider;inspectBox.append(inspect,inspectNote);
  const fields=el('fieldset','interior-fields');const legend=el('legend','interior-legend',tr('Editable specification','المواصفات القابلة للتعديل'));fields.append(legend);
  const wrap=(label,input)=>{const w=el('label','interior-field');w.htmlFor=input.id;w.append(el('span','interior-field-label',label),input);fields.append(w);return input};
  const makeSelect=(field,label,options)=>{const s=el('select','interior-select');s.id='interior-'+field;s.name=field;for(const [id,en,ar]of options){const o=el('option','',tr(en,ar));o.value=id;s.append(o)}s.value=String(config[field]);return wrap(label,s)};
  const number=(field,label,max)=>{const n=el('input','interior-number');Object.assign(n,{id:'interior-'+field,name:field,type:'number',inputMode:'numeric',min:'0',max:String(max),step:'1',required:true,value:String(config[field])});return wrap(label,n)};
  const frontOptions=isDivider?[['open','Open on both sides · fixed','مفتوح من الجهتين · ثابت']]:[['hinged',isBlind?'Single hinged access door':'Hinged doors',isBlind?'درفة مفصلية واحدة للوصول':'درف مفصلية'],...(isBlind?[]:[['open','Open front','واجهة مفتوحة']]),...((isShoe||isBlind)?[]:[['glass','Glass doors','درف زجاجية']]),...(isWard?[['sliding','Sliding wood doors','درف خشبية سحّابة'],['sliding-mirror','Sliding mirror doors','درف مرايا سحّابة']]:[])];
  const front=makeSelect('front',isDivider?tr('Fixed open configuration','التكوين المفتوح الثابت'):tr('Front type','نوع الدرف'),frontOptions);
  const frontGallery=el('div','interior-front-gallery'),frontGalleryLabel=el('p','interior-front-gallery-label',tr('Front options · schematic only','خيارات الدرف · رسومات توضيحية فقط'));
  const frontCards=el('div','interior-front-cards');frontCards.setAttribute('role','group');frontCards.setAttribute('aria-label',tr('Choose the cabinet front','اختر واجهة الخزانة'));
  const frontButtons=frontOptions.map(([id,en,arabic])=>{const button=el('button','interior-front-card');button.type='button';button.dataset.frontChoice=id;const icon=el('span','interior-front-icon');icon.dataset.frontIcon=id;icon.setAttribute('aria-hidden','true');icon.append(el('i','interior-front-leaf'),el('i','interior-front-leaf'),el('i','interior-front-line'));button.append(icon,el('span','interior-front-card-label',tr(en,arabic)));button.addEventListener('click',()=>{if(front.value===id)return;front.value=id;front.dispatchEvent(new Event('input',{bubbles:true}));});frontCards.append(button);return button;});
  const chosenFront=el('p','interior-front-current'),frontNotice=el('p','interior-front-notice'),frontConflict=el('p','interior-front-conflict');
  frontNotice.id=uid+'-front-note';frontConflict.id=uid+'-front-conflict';frontConflict.setAttribute('role','status');frontConflict.setAttribute('aria-live','polite');
  frontGallery.append(frontGalleryLabel,frontCards,chosenFront,frontNotice,frontConflict);if(!isBlind&&!isDivider)fields.append(frontGallery);
  const shelves=number('shelves',isDivider?tr('Shelf levels per bay','مستويات الرفوف لكل قسم'):tr('Shelves','عدد الرفوف'),isShoe?8:isBlind?2:isDivider?6:12);if(isShoe||isDivider)shelves.min='1';
  const drawers=number('drawers',tr('Drawers','عدد الأدراج'),(isShoe||isBlind||isDivider)?0:6);if(isShoe||isBlind||isDivider){drawers.readOnly=true;drawers.value='0';}
  const hanging=isWard?makeSelect('hanging',tr('Hanging space','مساحة التعليق'),[['none','No hanging','بدون تعليق'],['short','Short hanging','تعليق قصير'],['long','Long dresses','فساتين طويلة']]):null;
  const lightEligibleType=['wardrobe','shelving','display'].includes(piece.type);
  let lighting=null,lightOnOption=null,lightCurrent=null,lightNotice=null,lightConflict=null;
  if(lightEligibleType){
    const block=el('div','interior-lighting');block.append(el('p','interior-lighting-eyebrow',tr('OPTIONAL INTERIOR LIGHTING','إضاءة داخلية اختيارية')));
    lighting=el('select','interior-select');lighting.id='interior-lighting';lighting.name='lighting';
    const off=el('option','',tr('No lighting requested','لا توجد إضاءة مطلوبة'));off.value='none';
    lightOnOption=el('option','',tr('Vertical LED strips (illustrative)','شرائط LED عمودية (توضيحية)'));lightOnOption.value='vertical-led';lighting.append(off,lightOnOption);lighting.value=piece.lighting==='vertical-led'?'vertical-led':'none';
    const label=el('label','interior-field');label.htmlFor=lighting.id;label.append(el('span','interior-field-label',tr('Requested vertical lighting','الإضاءة العمودية المطلوبة')),lighting);
    lightCurrent=el('p','interior-lighting-current');lightNotice=el('p','interior-lighting-notice',tr('Illustrative lighting request only. LED strips, driver, wiring and supplier installation are unquoted and require staff review.','طلب إضاءة توضيحي فقط. شرائط LED ووحدة التشغيل والأسلاك وتركيب المورّد غير مسعّرة وتحتاج مراجعة المختصين.'));lightNotice.id=uid+'-lighting-note';
    lightConflict=el('p','interior-lighting-conflict');lightConflict.id=uid+'-lighting-conflict';lightConflict.setAttribute('role','status');lightConflict.setAttribute('aria-live','polite');lighting.setAttribute('aria-describedby',lightNotice.id+' '+lightConflict.id);
    block.append(label,lightCurrent,lightNotice,lightConflict);fields.append(block);
  }
  const panel=el('div','interior-panel-note');panel.append(el('span','',isDivider?tr('Fixed frame and center divider','سماكة الهيكل والفاصل المركزي الثابت'):tr('Panel thickness','سماكة الألواح')),el('strong','','18 '+tr('mm','مم')));fields.append(panel);
  const presets=el('div','interior-presets');presets.hidden=!isWard;
  if(isWard){presets.append(el('p','interior-preset-label',tr('Storage starting points · review before applying','خيارات تخزين أولية · راجع قبل التطبيق')));
    for(const [key,en,arabic,values] of [
      ['long','Long dresses','فساتين طويلة',{shelves:1,drawers:0,hanging:'long'}],
      ['shelves','Folded storage','ملابس مطوية',{shelves:5,drawers:0,hanging:'none'}],
      ['mixed','Mixed storage','تخزين متنوع',{shelves:2,drawers:2,hanging:'short'}]
    ]){const button=el('button','interior-preset',tr(en,arabic));button.type='button';button.dataset.interiorPreset=key;
      button.addEventListener('click',()=>{shelves.value=String(values.shelves);drawers.value=String(values.drawers);hanging.value=values.hanging;status.textContent=tr('Draft only. Apply once you are satisfied.','مسودة فقط. طبّق عندما يناسبك التقسيم.');status.dataset.error='false';refresh()});presets.append(button);}
  }
  const room=el('p','interior-fit-hint',isDivider?tr('Two open bays, each with 1–6 matching shelf levels and at least 150 mm clear shelf spacing. No doors, back, drawers or hanging. Actual stability, load, anchoring and installation require qualified review and separate pricing.','قسمان مفتوحان، لكل منهما من مستوى رف واحد إلى ٦ مستويات متطابقة وخلوص رأسي لا يقل عن ١٥٠ مم. دون درف أو ظهر أو أدراج أو تعليق. يحتاج الثبات والحمولة والتثبيت والتركيب إلى مراجعة مختصة وتسعير منفصل.'):isBlind?tr('Single hinged access on the right when facing the cabinet; the left blind panel stays fixed. Fits zero to two level shelves; no drawers, corner pull-out or second access leaf. Blind-space access and installation require staff review.','درفة مفصلية واحدة للوصول يميناً عند مواجهة الخزانة؛ تبقى الواجهة العمياء اليسرى ثابتة. من صفر إلى رفّين أفقيين؛ دون أدراج أو آلية سحب زاوية أو درفة وصول ثانية. يلزم تقييم الوصول إلى المساحة العمياء والتركيب من المختصين.'):isShoe?tr('Shoe storage uses 1–8 level shelves with at least 150 mm clear height and 280 mm clear depth. No drawers, hanging or tilt-out mechanism. The model validates the actual available space.','تستخدم خزانة الأحذية من رف واحد إلى ٨ أرفف أفقية بخلوص ارتفاع لا يقل عن ١٥٠ مم وعمق ٢٨٠ مم. لا أدراج أو تعليق أو آلية مائلة؛ يتحقق النموذج من المساحة الفعلية.'):isWard?tr('Short and long hanging require dedicated clear heights (900 and 1500 mm). The model checks available space and rejects incompatible combinations.','التعليق القصير والطويل يحتاج إلى ارتفاعات صافية مخصصة (٩٠٠ و١٥٠٠ مم). يفحص النموذج المساحة ويرفض التقسيمات غير المتوافقة.'):tr('The model checks shelf and drawer clearances and rejects configurations that do not fit.','يفحص النموذج المسافات الصافية للرفوف والأدراج ويرفض التقسيمات التي لا تناسب القياسات.'));
  const apply=el('button','primary interior-apply',isDivider?tr('Apply shelf levels','طبّق مستويات الرفوف'):tr('Apply interior changes','طبّق التقسيم الداخلي'));apply.id='interior-apply';apply.type='button';room.id=uid+'-fit-note';apply.setAttribute('aria-describedby',isDivider||isBlind?room.id:room.id+' '+frontNotice.id+' '+frontConflict.id);if(lighting)apply.setAttribute('aria-describedby',room.id+' '+frontNotice.id+' '+frontConflict.id+' '+lightNotice.id+' '+lightConflict.id);
  const status=el('p','interior-status');status.id=uid+'-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const disclaimer=el('p','interior-disclaimer',tr('Concept design and illustrative estimate only. Materials, hardware and fabrication details require factory approval.','تصميم مبدئي وتقدير إرشادي فقط. تحتاج الخامات والإكسسوارات وتفاصيل التصنيع إلى موافقة المصنع.'));
  root.append(header,inspectBox,presets,fields,room,apply,status,disclaimer);
  let busy=false,activeConfig={front:config.front,shelves:config.shelves,drawers:config.drawers,hanging:isWard?config.hanging:'none',panelMm:18};
  let activeLighting=piece.lighting==='vertical-led'?'vertical-led':'none';const readLighting=()=>lighting?.value??activeLighting;
  const read=()=>({front:front.value,shelves:Number(shelves.value),drawers:Number(drawers.value),hanging:hanging?hanging.value:'none',panelMm:18});
  const equal=(a,b)=>Object.keys(a).every(k=>a[k]===b[k]);
  function conflicts(spec){
    if(!isSliding(spec.front))return [];
    const result=[];
    if(piece.w<1200||piece.d<600)result.push(tr('Sliding fronts require a wardrobe at least 1200 mm wide and 600 mm deep. Change the piece dimensions first.','تحتاج الدرف السحّابة إلى خزانة بعرض لا يقل عن ١٢٠٠ مم وعمق لا يقل عن ٦٠٠ مم. عدّل قياسات القطعة أولاً.'));
    if(spec.drawers!==0)result.push(tr('This concept supports no exposed drawers with sliding fronts. Your drawer count has not been changed. Explicitly set drawers to zero or choose another front.','هذا النموذج المبدئي لا يدعم الأدراج المكشوفة مع الدرف السحّابة. لم يتم تغيير عدد الأدراج. اضبط عدد الأدراج على صفر صراحةً أو اختر واجهة أخرى.'));
    return result;
  }
  const lightEligibility=spec=>{
    const issues=[];if(!lightEligibleType)return issues;
    if(piece.w<400||piece.d<300||piece.h<600)issues.push(tr('Vertical lighting requires at least 400 mm width, 300 mm depth and 600 mm height. Adjust the piece dimensions first.','تحتاج الإضاءة العمودية إلى عرض ٤٠٠ مم وعمق ٣٠٠ مم وارتفاع ٦٠٠ مم على الأقل. عدّل قياسات القطعة أولاً.'));
    if(spec.drawers!==0)issues.push(tr('Vertical lighting is supported only without drawers in this concept. Your drawer count is unchanged. Explicitly choose zero drawers or no lighting.','الإضاءة العمودية مدعومة دون أدراج في هذا النموذج. لم يتغيّر عدد الأدراج. اختر صفر أدراج أو عدم طلب الإضاءة صراحةً.'));
    return issues;
  };
  const lightLabel=value=>value==='vertical-led'?tr('Vertical LED requested','إضاءة LED عمودية مطلوبة'):tr('No lighting requested','لا توجد إضاءة مطلوبة');
  const labelFor=id=>{const option=frontOptions.find(x=>x[0]===id);return option?tr(option[1],option[2]):id;};
  const refresh=()=>{
    const spec=read(),issues=conflicts(spec);apply.disabled=busy||(equal(activeConfig,spec)&&readLighting()===activeLighting);
    for(const button of frontButtons){button.disabled=busy;button.setAttribute('aria-pressed',String(button.dataset.frontChoice===spec.front));}
    chosenFront.textContent=tr('Current front: ','الواجهة الحالية: ')+labelFor(activeConfig.front)+(spec.front!==activeConfig.front?tr(' · Draft: ',' · مسودة: ')+labelFor(spec.front):'');
    frontNotice.hidden=!isSliding(spec.front);
    frontNotice.textContent=isSliding(spec.front)?tr('Two overlapping sliding leaves. Track and mirror options are not fully priced; the baseline furniture estimate excludes the sliding track and any mirror surcharge. A separate factory quotation is required.','درفتان سحّابتان متداخلتان. المسار وخيارات المرايا غير مسعّرة بالكامل؛ تقدير الأثاث الأساسي لا يشمل مسار السحب أو التكلفة الإضافية للمرايا. يلزم عرض سعر مستقل من المصنع.'):'';
    frontConflict.hidden=!issues.length;frontConflict.textContent=issues.join(' ');frontConflict.dataset.error=String(issues.length>0);
    if(lighting){const choice=readLighting(),blocked=lightEligibility(spec);lightOnOption.disabled=blocked.length>0&&choice!=='vertical-led';
      lightCurrent.textContent=tr('Current: ','الحالي: ')+lightLabel(activeLighting)+(choice!==activeLighting?tr(' · Draft: ',' · مسودة: ')+lightLabel(choice):'');
      lightConflict.hidden=!blocked.length;lightConflict.textContent=blocked.join(' ');lightConflict.dataset.error=String(choice==='vertical-led'&&blocked.length>0);
    }
  };refresh();
  for(const input of [front,shelves,drawers,hanging,lighting].filter(Boolean))input.addEventListener('input',()=>{status.textContent='';status.dataset.error='false';refresh()});
  inspect.addEventListener('click',async()=>{
    if(inspect.disabled)return;
    const next=inspect.getAttribute('aria-pressed')!=='true';inspect.disabled=true;
    try{const result=await onInspect(next);if(result===false)throw Error('Inspection unavailable');if(result===true||result?.ok===true){inspect.setAttribute('aria-pressed',String(next));inspectText();}}
    catch{status.dataset.error='true';status.textContent=tr('The inside view is unavailable. Your design is unchanged.','معاينة الداخل غير متاحة. لم يتغير تصميمك.');}
    finally{inspect.disabled=false}
  });
  apply.addEventListener('click',async()=>{
    if(busy)return;
    // Native widget constraints prevent empty or non-integer counts. Feasibility
    // is checked by the canonical model in the transaction callback.
    for(const input of [front,shelves,drawers,hanging,lighting].filter(Boolean)){if(!input.checkValidity()){input.reportValidity();return}}
    const spec=read(),light=readLighting();if(equal(activeConfig,spec)&&light===activeLighting)return;
    const issues=[...conflicts(spec),...(light==='vertical-led'?lightEligibility(spec):[])];if(issues.length){status.dataset.error='true';status.textContent=tr('Changes were not applied. Your existing design is unchanged. ','لم تُطبّق التغييرات. لم يتغيّر تصميمك الحالي. ')+issues.join(' ');return;}
    busy=true;fields.disabled=true;refresh();status.textContent='';status.dataset.error='false';
    try{const result=await (light===activeLighting?onApply({...spec}):onApply({...spec},{lighting:light}));
      if(result===false||result?.ok===false){status.dataset.error='true';status.textContent=tr('Changes were not applied. Review the model feedback and adjust the storage layout.','لم تُطبّق التغييرات. راجع ملاحظات النموذج وعدّل تقسيم التخزين.');}
      else if(result===true||result?.ok===true){activeConfig={...spec};activeLighting=light;status.textContent=tr('Cabinet interior changes applied.','تم تطبيق تغييرات التقسيم الداخلي للخزانة.');}
      // Undefined callback result is not proof of a committed edit.
    }catch{status.dataset.error='true';status.textContent=tr('Changes were not applied. Review the dimensions and try again.','لم تُطبّق التغييرات. راجع القياسات وحاول مجدداً.');}
    finally{busy=false;fields.disabled=false;refresh()}
  });
  return root;
}
