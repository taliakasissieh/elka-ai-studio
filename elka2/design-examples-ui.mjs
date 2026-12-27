// Session-only review examples, not a knowledge upload, training or live AI.
// The model helper performs strict validation/deidentification; this UI never
// stores private notes, accepts photos, changes the project or sends requests.
import {createDesignExample,exportDesignExamples,importDesignExamples} from './design-examples.mjs';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
const LIMIT=10,MAX_FILE_BYTES=2000000;
const STYLES=[['unspecified','Not specified','غير محدد'],['warm','Warm','دافئ'],['minimal','Minimal','بسيط'],['luxury','Luxury','فاخر'],['other','Other','آخر']];
const SOURCES=[['manual-study','Manual design study','دراسة تصميم يدوية'],['synthetic','Synthetic example','مثال افتراضي'],['staff-concept','Staff concept (not approved)','تصور من فريق العمل (غير معتمد)']];
const KINDS={custom:['Custom room','غرفة مخصصة'],kitchen:['Kitchen','مطبخ'],bedroom:['Bedroom','غرفة نوم'],wardrobe:['Wardrobe','خزانة ملابس'],living:['Living room','غرفة معيشة'],dining:['Dining','غرفة سفرة'],dressing:['Dressing room','غرفة ملابس'],office:['Office','مكتب'],entryway:['Entryway','مدخل'],laundry:['Laundry','غرفة غسيل'],full:['Full room','غرفة كاملة']};
export function mountDesignExamples({getProject,getLanguage=()=> 'en'}={}){
 if(typeof getProject!=='function')throw TypeError('Current project getter required');
 const root=el('details','design-examples');root.id='design-examples';
 const labels=[],tr=(en,ar)=>getLanguage()==='ar'?ar:en;
 const copy=(node,en,ar)=>{labels.push([node,en,ar]);node.textContent=tr(en,ar);return node;};
 const text=(tag,cls,en,ar)=>copy(el(tag,cls),en,ar);
 const button=(id,en,ar,cls='outline')=>{const b=text('button',cls,en,ar);b.id=id;b.type='button';return b;};
 const heading=text('summary','design-examples-summary','ELKA design examples · local review','أمثلة تصميم إلكا · مراجعة محلية');
 const body=el('div','design-examples-body'),corner=text('p','design-examples-eyebrow','DESIGN KNOWLEDGE · OFFLINE','معرفة التصميم · دون اتصال');
 const intro=text('p','design-examples-intro','Document why an actual editable design works, what failed and what ELKA should review. This creates a neutral example for management review only; it does not train a model or connect to GPT.','وثّق سبب نجاح التصميم الفعلي القابل للتعديل وما لم ينجح وما يجب على إلكا مراجعته. ينشئ هذا مثالاً محايداً لمراجعة الإدارة فقط؛ لا يدرّب نموذجاً ولا يتصل بـ GPT.');
 const privacy=text('p','design-examples-privacy','Do not enter client names, addresses, contacts, exact site identifiers, photos, or private business information. Names and identifiers in the editable model are replaced, but measured geometry and any notes you type remain in the exported file. Use only generic examples or geometry you are authorized to review; review every packet before sharing. Examples stay in this tab’s memory until you explicitly download them.','لا تُدخل أسماء العملاء أو العناوين أو وسائل الاتصال أو معرّفات المواقع الدقيقة أو الصور أو بيانات العمل الخاصة. تُستبدل الأسماء والمعرّفات في النموذج القابل للتعديل؛ لكن الهندسة المقاسة والملاحظات التي تكتبها تبقى في الملف المُصدّر. استخدم أمثلة عامة فقط أو هندسة مخوّل بمراجعتها؛ راجع كل حزمة قبل مشاركتها. تبقى الأمثلة في ذاكرة علامة التبويب حتى تنزيلها صراحةً.');
 privacy.id='design-examples-privacy';const context=el('p','design-examples-context');context.id='design-examples-context';context.setAttribute('role','status');
 const form=el('form','design-examples-form');form.id='design-example-form';form.setAttribute('aria-describedby',privacy.id+' '+context.id);
 const field=(id,en,ar,input)=>{const label=el('label','design-examples-field');label.htmlFor=id;input.id=id;label.append(text('span','',en,ar),input);form.append(label);return input;};
 const title=el('input','');title.type='text';title.maxLength=80;title.autocomplete='off';field('design-example-title','Generic title (optional)','عنوان عام (اختياري)',title);
 const pick=(id,en,ar,opts)=>{const s=el('select','');for(const [key,a,b]of opts){const op=el('option','');op.value=key;copy(op,a,b);s.append(op);}return field(id,en,ar,s);};
 const style=pick('design-example-style','Design style','أسلوب التصميم',STYLES),provenance=pick('design-example-source','Example source','مصدر المثال',SOURCES);
 const note=(id,en,ar,required=false)=>{const n=el('textarea','');n.rows=3;n.maxLength=600;n.required=required;n.autocomplete='off';return field('design-example-'+id,en,ar,n);};
 const intent=note('intent','Intent and measured constraints','الهدف والقيود المقاسة'),reason=note('reason','Design reasoning (required)','مبررات التصميم (مطلوب)',true),lessons=note('lessons','What worked / mistakes to avoid','ما نجح / أخطاء يجب تجنبها'),corrections=note('corrections','Corrections and next improvements','التصحيحات والتحسينات التالية');
 const accept=el('label','design-examples-confirm'),confirmed=el('input','');confirmed.type='checkbox';confirmed.id='design-example-confirm';accept.htmlFor=confirmed.id;accept.append(confirmed,text('span','','I confirm the notes contain no identifying/private information, the measured geometry is authorized for review, and this example is for management review, not approved training data.','أؤكد خلو الملاحظات من المعلومات الخاصة أو المعرّفة، وأن الهندسة المقاسة مخوّل بمراجعتها، وأن المثال لمراجعة الإدارة وليس بيانات تدريب معتمدة.'));form.append(accept);
 const add=button('design-example-add','Add example to this session','أضف المثال إلى هذه الجلسة','primary');add.type='submit';form.append(add);
 const storageNote=text('p','design-examples-note','Every example includes a validated editable geometry snapshot and provisional estimate/BOM reference. It is not a quotation, production approval or customer-ready training dataset.','يتضمن كل مثال نسخة هندسية قابلة للتعديل ومتحققاً منها مع مرجع مبدئي للتقدير وقائمة المواد. ليس عرض سعر أو موافقة تصنيع أو مجموعة بيانات تدريب جاهزة للعملاء.');
 const count=el('p','design-examples-count');count.id='design-examples-count';count.setAttribute('role','status');
 const list=el('div','design-examples-list');list.id='design-examples-list';
 const tools=el('div','design-examples-actions'),download=button('design-examples-download','Download review packet · JSON','نزّل حزمة المراجعة · JSON','primary'),importField=el('label','design-examples-import');
 importField.htmlFor='design-examples-import';importField.append(text('span','','Append validated review packet (.json · max 2 MB)','أضف حزمة مراجعة متحققة (.json · حتى ٢ ميغابايت)'));
 const file=el('input','');file.type='file';file.accept='.json,application/json';file.id='design-examples-import';importField.append(file);
 const exportAccept=el('label','design-examples-confirm'),exportConfirmed=el('input','');exportConfirmed.type='checkbox';exportConfirmed.id='design-examples-export-confirm';exportAccept.htmlFor=exportConfirmed.id;exportAccept.append(exportConfirmed,text('span','','I reviewed all included notes and measured geometry for authorized, deidentified management review.','راجعت جميع الملاحظات والهندسة المقاسة المدرجة للمراجعة الإدارية المصرّح بها بعد إزالة المعرّفات.'));
 const importAccept=el('label','design-examples-confirm'),importConfirmed=el('input','');importConfirmed.type='checkbox';importConfirmed.id='design-examples-import-confirm';importAccept.htmlFor=importConfirmed.id;importAccept.append(importConfirmed,text('span','','I have reviewed this local JSON and can use its notes and geometry for review.','راجعت ملف JSON المحلي ولدي صلاحية استخدام ملاحظاته وهندسته للمراجعة.'));tools.append(exportAccept,download,importAccept,importField);
 const status=el('p','design-examples-status');status.id='design-examples-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.setAttribute('aria-atomic','true');
 body.append(corner,intro,privacy,context,form,storageNote,count,list,tools,status);root.append(heading,body);
 let examples=[],projectId=null,lastRevision=null,confirmedRevision=null,notice=['',''],error=false,importToken=0,pendingImport=false;
 function tell(en,ar,bad=false){notice=[en,ar];error=bad;paintStatus();}
 function paintStatus(){status.textContent=tr(...notice);status.dataset.error=String(error);}
 const revision=project=>project?JSON.stringify(project):null;
 const resetNotes=()=>{title.value='';style.value='unspecified';provenance.value='manual-study';for(const n of [intent,reason,lessons,corrections])n.value='';confirmed.checked=false;confirmedRevision=null;};
 const kindLabel=kind=>tr(...(KINDS[kind]??[kind,kind]));
 const optionLabel=(opts,key)=>{const item=opts.find(v=>v[0]===key);return item?tr(item[1],item[2]):key;};
 function paintList(){
  count.textContent=tr(examples.length+' of 10 examples in this tab',examples.length+' من ١٠ أمثلة في علامة التبويب هذه');
  list.replaceChildren();
  for(const [i,packet] of examples.entries()){
   const card=el('article','design-example-card');card.dataset.designExampleIndex=String(i);
   const flag=el('span','design-example-status',tr('Requires management review','يتطلّب مراجعة الإدارة'));flag.dataset.reviewStatus=packet.reviewStatus;
   const titleEl=el('h4','',packet.title),r=packet.project.room;
   card.append(flag,titleEl,el('p','design-example-meta',kindLabel(packet.kind)+' · '+optionLabel(STYLES,packet.style)+' · '+optionLabel(SOURCES,packet.provenance)),el('p','design-example-meta',r.w+' × '+r.d+' × '+r.h+' '+tr('mm','مم')+' · '+packet.project.pieces.length+' '+tr('editable components','قطعة قابلة للتعديل')));
   const q=packet.estimateReference,b=packet.bomReference,priced=q?.items?.some(x=>x.priceStatus!=='excluded');
   if(q?.provisional&&Number.isFinite(q.total))card.append(el('p','design-example-price',priced?tr('Provisional priced subtotal: ','المجموع المسعّر المبدئي: ')+new Intl.NumberFormat(getLanguage()==='ar'?'ar-JO':'en-JO',{style:'currency',currency:'JOD',maximumFractionDigits:2}).format(q.total)+' · '+tr('not a full quotation','ليس عرض سعر كاملاً'):tr('No priced component subtotal · supplier scope unquoted','لا يوجد مجموع قطع مسعّر · نطاق المورد غير مسعّر')));
   if(b?.provisional)card.append(el('p','design-example-meta',tr('Preliminary BOM: ','قائمة مواد مبدئية: ')+b.pieceCount+' '+tr('components, ','قطعة، ')+b.panelCount+' '+tr('panel envelopes','حيز لوح')));
   const review=el('details','design-example-review'),details=el('summary','',tr('Review the example notes','راجع ملاحظات المثال'));review.append(details);
   for(const [key,en,ar] of [['intent','Intent and constraints','الهدف والقيود'],['reason','Reasoning','المبررات'],['lessons','Lessons','الدروس'],['corrections','Corrections','التصحيحات']])if(packet[key]){review.append(el('h5','',tr(en,ar)),el('p','',packet[key]));}
   review.append(el('p','design-example-meta',tr('Provisional estimate and BOM included in the review packet. No approval is implied.','يتضمن ملف المراجعة مرجعاً مبدئياً للتقدير وقائمة المواد. لا يعني ذلك أي اعتماد.')));card.append(review);
   const remove=el('button','outline',tr('Remove from this session','أزل من هذه الجلسة'));remove.type='button';remove.dataset.designExampleRemove=String(i);remove.addEventListener('click',()=>{examples.splice(i,1);exportConfirmed.checked=false;tell('Example removed from this tab only.','أُزيل المثال من علامة التبويب هذه فقط.');refresh();});card.append(remove);list.append(card);
  }
  if(!examples.length)list.append(el('p','design-example-empty',tr('No examples added yet.','لم تُضف أمثلة بعد.')));
  exportConfirmed.disabled=!examples.length;download.disabled=!examples.length||!exportConfirmed.checked;file.disabled=examples.length>=LIMIT||pendingImport||!importConfirmed.checked;
 }
 function refresh(){
  const project=getProject(),rev=revision(project),id=project?.id??null;
  if(id!==projectId){projectId=id;resetNotes();}
  if(rev!==lastRevision){if(lastRevision!==null&&id===projectId&&confirmed.checked){confirmed.checked=false;confirmedRevision=null;tell('Current design changed. Review the notes and confirm again before adding.','تغيّر التصميم الحالي. راجع الملاحظات وأكّد مجدداً قبل الإضافة.');}lastRevision=rev;}
  root.dir=getLanguage()==='ar'?'rtl':'ltr';for(const [node,en,ar] of labels)node.textContent=tr(en,ar);
  const room=project?.room;
  context.textContent=room?tr('Current editable design: ','التصميم الحالي القابل للتعديل: ')+kindLabel(project.kind)+' · '+room.w+' × '+room.d+' × '+room.h+' '+tr('mm','مم')+' · '+project.pieces.length+' '+tr('components','قطعة'):tr('Open an editable design first.','افتح تصميماً قابلاً للتعديل أولاً.');
  add.disabled=!project?.pieces?.length||examples.length>=LIMIT||!confirmed.checked||confirmedRevision!==rev||!reason.value.trim();
  paintList();paintStatus();
 }
 confirmed.addEventListener('change',()=>{confirmedRevision=confirmed.checked?revision(getProject()):null;refresh();});
 for(const field of [title,style,provenance,intent,reason,lessons,corrections])field.addEventListener('input',()=>{if(confirmed.checked){confirmed.checked=false;confirmedRevision=null;}add.disabled=true;});
 exportConfirmed.addEventListener('change',()=>{download.disabled=!examples.length||!exportConfirmed.checked;});
 importConfirmed.addEventListener('change',()=>{file.disabled=examples.length>=LIMIT||pendingImport||!importConfirmed.checked;});
 form.addEventListener('submit',e=>{
  e.preventDefault();const p=getProject(),rev=revision(p);
  if(!p?.pieces?.length||examples.length>=LIMIT||!confirmed.checked||confirmedRevision!==rev||!reason.value.trim()){tell('Check the current design, reasoning and privacy confirmation first.','تحقّق من التصميم الحالي والمبررات وتأكيد الخصوصية أولاً.',true);refresh();return;}
  try{const packet=createDesignExample(p,{confirmed:true,title:title.value.trim(),style:style.value,intent:intent.value.trim(),reason:reason.value.trim(),lessons:lessons.value.trim(),corrections:corrections.value.trim(),provenance:provenance.value});examples=[...examples,packet];exportConfirmed.checked=false;resetNotes();tell('Example added to this tab’s review list. No project edits or AI requests were made.','أُضيف المثال إلى قائمة المراجعة في علامة التبويب. لم يُعدّل المشروع ولم تُرسل طلبات ذكاء اصطناعي.');}
  catch{tell('Example not accepted. Check the notes and design; the review list is unchanged.','لم يُقبل المثال. تحقّق من الملاحظات والتصميم؛ قائمة المراجعة لم تتغيّر.',true);}refresh();
 });
 download.addEventListener('click',()=>{
  if(!examples.length||!exportConfirmed.checked)return;
  let url;
  try{const json=exportDesignExamples(examples);url=URL.createObjectURL(new Blob([json],{type:'application/json'}));const a=el('a','');a.href=url;a.download='elka-design-examples-review.json';document.body.append(a);a.click();a.remove();exportConfirmed.checked=false;download.disabled=true;tell('Review packet download requested. It remains preliminary and is not training data.','طُلِب تنزيل حزمة المراجعة. تبقى مبدئية وليست بيانات تدريب.');}
  catch{tell('Could not create a validated review packet. Examples remain in this tab.','تعذّر إنشاء حزمة مراجعة متحققة. تبقى الأمثلة في علامة التبويب.',true);}
  finally{if(url)setTimeout(()=>URL.revokeObjectURL(url),1500);}
 });
 file.addEventListener('change',async e=>{
  const chosen=e.currentTarget.files?.[0];e.currentTarget.value='';if(!chosen||!importConfirmed.checked)return;importConfirmed.checked=false;
  const token=++importToken;pendingImport=true;refresh();
  try{if(chosen.size<=0||chosen.size>MAX_FILE_BYTES)throw Error('size');const imported=importDesignExamples(await chosen.text());if(token!==importToken)return;
   if(!imported.length||examples.length+imported.length>LIMIT)throw Error('limit');
   examples=[...examples,...imported];exportConfirmed.checked=false;tell('Validated examples appended to this tab; the current project and previous examples are unchanged.','أُضيفت الأمثلة المتحققة إلى علامة التبويب؛ لم يتغيّر المشروع الحالي أو الأمثلة السابقة.');
  }catch{if(token===importToken)tell('Import rejected. Use a validated ELKA review JSON packet (maximum 10 total examples); previous examples are unchanged.','رُفض الاستيراد. استخدم حزمة مراجعة إلكا متحققة بصيغة JSON (١٠ أمثلة إجمالاً كحد أقصى)؛ لم تتغيّر الأمثلة السابقة.',true);}
  finally{if(token===importToken){pendingImport=false;refresh();}}
 });
 root.refresh=refresh;resetNotes();refresh();return root;
}
