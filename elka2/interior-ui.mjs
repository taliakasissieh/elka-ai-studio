// Local, deterministic cabinetry controls. No network calls, AI or design mutation.
const TYPES=new Set(['wardrobe','tall','base','drawer','wall','shelving','sideboard','bedside']);
const FRONTS=['hinged','open','glass'],HANGING=['none','short','long'];
let nextId=0;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
export function mountInteriorControls({piece,lang='en',onApply,onInspect,inspected=false,defaultInterior}={}){
  if(!piece||!TYPES.has(piece.type)||typeof onApply!=='function'||typeof onInspect!=='function')return null;
  const original=typeof defaultInterior==='function'?defaultInterior(piece):defaultInterior;
  if(!original||typeof original!=='object')return null;
  const config={...original,...(piece.interior||{})},isWard=piece.type==='wardrobe';
  if(!FRONTS.includes(config.front)||!HANGING.includes(config.hanging)||!Number.isInteger(config.shelves)||!Number.isInteger(config.drawers)||config.panelMm!==18||(!isWard&&config.hanging!=='none'))return null;
  const ar=lang==='ar',tr=(en,arabic)=>ar?arabic:en,uid='cabinet-interior-'+(++nextId);
  const root=el('section','interior-controls');root.id='interior-controls';root.dir=ar?'rtl':'ltr';root.setAttribute('aria-labelledby',uid+'-heading');
  const header=el('div','interior-header'),eyebrow=el('p','interior-eyebrow',tr('CABINETRY DETAIL','تفاصيل الخزائن')),heading=el('h3','interior-title',tr('Cabinet interior','التقسيم الداخلي للخزانة'));heading.id=uid+'-heading';
  const intro=el('p','interior-intro',tr('Adjust doors and interior storage. Apply all changes together to the editable model.','عدّل الدرف والتخزين الداخلي. طبّق جميع التغييرات معاً على النموذج القابل للتعديل.'));
  header.append(eyebrow,heading,intro);
  const inspect=el('button','interior-inspect');inspect.id='interior-inspect';inspect.type='button';inspect.setAttribute('aria-pressed',String(!!inspected));
  const inspectText=()=>inspect.textContent=tr('Inspect inside','عاين داخل الخزانة');inspectText();
  const inspectNote=el('p','interior-inspect-note',tr('Inspection only; does not change the design, price or AI usage. Door-swing clearance still requires site review.','للمعاينة فقط؛ لا يغيّر التصميم أو السعر أو استخدام الذكاء الاصطناعي. مسافة فتح الدرف تحتاج إلى مراجعة الموقع.'));
  inspectNote.id=uid+'-inspect-note';inspect.setAttribute('aria-describedby',inspectNote.id);
  const inspectBox=el('div','interior-inspection');inspectBox.append(inspect,inspectNote);
  const fields=el('fieldset','interior-fields');const legend=el('legend','interior-legend',tr('Editable specification','المواصفات القابلة للتعديل'));fields.append(legend);
  const wrap=(label,input)=>{const w=el('label','interior-field');w.htmlFor=input.id;w.append(el('span','interior-field-label',label),input);fields.append(w);return input};
  const makeSelect=(field,label,options)=>{const s=el('select','interior-select');s.id='interior-'+field;s.name=field;for(const [id,en,ar]of options){const o=el('option','',tr(en,ar));o.value=id;s.append(o)}s.value=String(config[field]);return wrap(label,s)};
  const number=(field,label,max)=>{const n=el('input','interior-number');Object.assign(n,{id:'interior-'+field,name:field,type:'number',inputMode:'numeric',min:'0',max:String(max),step:'1',required:true,value:String(config[field])});return wrap(label,n)};
  const front=makeSelect('front',tr('Front type','نوع الدرف'),[['hinged','Hinged doors','درف مفصلية'],['open','Open front','واجهة مفتوحة'],['glass','Glass doors','درف زجاجية']]);
  const shelves=number('shelves',tr('Shelves','عدد الرفوف'),12);
  const drawers=number('drawers',tr('Drawers','عدد الأدراج'),6);
  const hanging=isWard?makeSelect('hanging',tr('Hanging space','مساحة التعليق'),[['none','No hanging','بدون تعليق'],['short','Short hanging','تعليق قصير'],['long','Long dresses','فساتين طويلة']]):null;
  const panel=el('div','interior-panel-note');panel.append(el('span','',tr('Panel thickness','سماكة الألواح')),el('strong','','18 '+tr('mm','مم')));fields.append(panel);
  const presets=el('div','interior-presets');presets.hidden=!isWard;
  if(isWard){presets.append(el('p','interior-preset-label',tr('Storage starting points · review before applying','خيارات تخزين أولية · راجع قبل التطبيق')));
    for(const [key,en,arabic,values] of [
      ['long','Long dresses','فساتين طويلة',{shelves:1,drawers:0,hanging:'long'}],
      ['shelves','Folded storage','ملابس مطوية',{shelves:5,drawers:0,hanging:'none'}],
      ['mixed','Mixed storage','تخزين متنوع',{shelves:2,drawers:2,hanging:'short'}]
    ]){const button=el('button','interior-preset',tr(en,arabic));button.type='button';button.dataset.interiorPreset=key;
      button.addEventListener('click',()=>{shelves.value=String(values.shelves);drawers.value=String(values.drawers);hanging.value=values.hanging;status.textContent=tr('Draft only. Apply once you are satisfied.','مسودة فقط. طبّق عندما يناسبك التقسيم.');status.dataset.error='false';refresh()});presets.append(button);}
  }
  const room=el('p','interior-fit-hint',isWard?tr('Short and long hanging require dedicated clear heights (900 and 1500 mm). The model checks available space and rejects incompatible combinations.','التعليق القصير والطويل يحتاج إلى ارتفاعات صافية مخصصة (٩٠٠ و١٥٠٠ مم). يفحص النموذج المساحة ويرفض التقسيمات غير المتوافقة.'):tr('The model checks shelf and drawer clearances and rejects configurations that do not fit.','يفحص النموذج المسافات الصافية للرفوف والأدراج ويرفض التقسيمات التي لا تناسب القياسات.'));
  const apply=el('button','primary interior-apply',tr('Apply interior changes','طبّق التقسيم الداخلي'));apply.id='interior-apply';apply.type='button';room.id=uid+'-fit-note';apply.setAttribute('aria-describedby',room.id);
  const status=el('p','interior-status');status.id=uid+'-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const disclaimer=el('p','interior-disclaimer',tr('Concept design and illustrative estimate only. Materials, hardware and fabrication details require factory approval.','تصميم مبدئي وتقدير إرشادي فقط. تحتاج الخامات والإكسسوارات وتفاصيل التصنيع إلى موافقة المصنع.'));
  root.append(header,inspectBox,presets,fields,room,apply,status,disclaimer);
  let busy=false,activeConfig={front:config.front,shelves:config.shelves,drawers:config.drawers,hanging:isWard?config.hanging:'none',panelMm:18};
  const read=()=>({front:front.value,shelves:Number(shelves.value),drawers:Number(drawers.value),hanging:hanging?hanging.value:'none',panelMm:18});
  const equal=(a,b)=>Object.keys(a).every(k=>a[k]===b[k]);
  const refresh=()=>{apply.disabled=busy||equal(activeConfig,read());};refresh();
  for(const input of [front,shelves,drawers,hanging].filter(Boolean))input.addEventListener('input',()=>{status.textContent='';status.dataset.error='false';refresh()});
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
    for(const input of [front,shelves,drawers,hanging].filter(Boolean)){if(!input.checkValidity()){input.reportValidity();return}}
    const spec=read();if(equal(activeConfig,spec))return;
    busy=true;fields.disabled=true;refresh();status.textContent='';status.dataset.error='false';
    try{const result=await onApply({...spec});
      if(result===false||result?.ok===false){status.dataset.error='true';status.textContent=tr('Changes were not applied. Review the model feedback and adjust the storage layout.','لم تُطبّق التغييرات. راجع ملاحظات النموذج وعدّل تقسيم التخزين.');}
      else if(result===true||result?.ok===true){activeConfig={...spec};status.textContent=tr('Interior changes applied.','تم تطبيق التقسيم الداخلي.');}
      // Undefined callback result is not proof of a committed edit.
    }catch{status.dataset.error='true';status.textContent=tr('Changes were not applied. Review the dimensions and try again.','لم تُطبّق التغييرات. راجع القياسات وحاول مجدداً.');}
    finally{busy=false;fields.disabled=false;refresh()}
  });
  return root;
}
