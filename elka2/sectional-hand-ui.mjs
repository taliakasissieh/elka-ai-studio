// Manual local sectional configuration. The actual shared occupied module
// rectangles are diagrammed inside the unchanged conservative layout reserve.
import {sectionalHandFor,sectionalPlan} from './model.mjs';
const HANDS=[['left','Left chaise (facing sofa)','امتداد يسار (عند مواجهة الكنبة)'],['right','Right chaise (facing sofa)','امتداد يمين (عند مواجهة الكنبة)']];
const NS='http://www.w3.org/2000/svg';
let nextId=0;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const svg=(tag,attrs={})=>{const n=document.createElementNS(NS,tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,String(v));return n};
export function mountSectionalHandControls({piece,lang='en',onApply}={}){
 const prior=sectionalHandFor(piece);
 if(!HANDS.some(p=>p[0]===prior)||typeof onApply!=='function')return null;
 const ar=lang==='ar',tr=(en,a)=>ar?a:en,uid='sectional-hand-'+(++nextId),name=v=>{const p=HANDS.find(p=>p[0]===v);return p?tr(p[1],p[2]):''};
 const root=el('section','sectional-hand-controls');root.id='sectional-hand-controls';root.dir=ar?'rtl':'ltr';root.setAttribute('aria-labelledby',uid+'-heading');
 const head=el('header','sectional-hand-header'),eyebrow=el('p','sectional-hand-eyebrow',tr('SECTIONAL CONFIGURATION','تكوين كنبة الزاوية')),heading=el('h3','sectional-hand-title',tr('Chaise side','جهة الامتداد'));heading.id=uid+'-heading';head.append(eyebrow,heading,el('p','sectional-hand-intro',tr('Choose the extension side as you face the front of the sofa. The measured dimensions and room position stay fixed.','اختر جهة الامتداد عند مواجهة الكنبة من الأمام. تبقى القياسات وموضع الكنبة في الغرفة كما هما.')));root.append(head);
 const field=el('label','sectional-hand-field');field.htmlFor='sectional-hand';field.append(el('span','',tr('Chaise orientation','جهة الامتداد')));
 const select=el('select','sectional-hand-select');select.id='sectional-hand';for(const [id,en,a] of HANDS){const option=el('option','',tr(en,a));option.value=id;select.append(option)}select.value=prior;field.append(select);root.append(field);
 const figure=el('figure','sectional-hand-diagram'),planSvg=svg('svg',{class:'sectional-hand-svg',role:'img','aria-labelledby':uid+'-diagram-title'}),caption=el('figcaption','sectional-hand-caption');planSvg.id='sectional-hand-diagram';figure.append(planSvg,caption);root.append(figure);
 const current=el('p','sectional-hand-current');current.id='sectional-hand-current';current.setAttribute('aria-live','polite');
 const note=el('p','sectional-hand-note');note.id='sectional-hand-note';
 const apply=el('button','primary sectional-hand-apply',tr('Apply chaise side','طبّق جهة الامتداد'));apply.id='sectional-hand-apply';apply.type='button';apply.setAttribute('aria-describedby',note.id);
 const status=el('p','sectional-hand-status');status.id='sectional-hand-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 root.append(current,note,apply,status);
 let active=prior,busy=false;
 const valid=v=>HANDS.some(p=>p[0]===v);
 function diagram(draft){
  const plan=sectionalPlan({...piece,sectionalHand:draft});planSvg.replaceChildren();if(!plan)return;
  const {w,d,baseChaise,baseSofa}=plan,pad=Math.max(w,d)*.06,weight=Math.max(w,d)*.009,front=d/2;
  planSvg.setAttribute('viewBox',[-w/2-pad,-d/2-pad,w+2*pad,d+3.2*pad].join(' '));planSvg.setAttribute('data-sectional-hand',draft);
  const title=svg('title',{id:uid+'-diagram-title'});title.textContent=name(draft)+tr(' — schematic local plan with full rectangular clearance',' — مخطط محلي توضيحي مع حيز الخلوص المستطيل الكامل');planSvg.append(title);
  planSvg.append(svg('rect',{x:-w/2,y:-d/2,width:w,height:d,fill:'none',stroke:'#8c775a','stroke-width':weight,'stroke-dasharray':weight*2+' '+weight*1.2,'data-sectional-reserve':'true'}));
  for(const [part,b,color] of [['chaise',baseChaise,'#b38e66'],['sofa',baseSofa,'#d6ba97']]){
   const rect=svg('rect',{x:b.x-b.w/2,y:b.z-b.d/2,width:b.w,height:b.d,rx:Math.min(weight,b.w*.03,b.d*.03),fill:color,stroke:'#76583d','stroke-width':weight*.55,'data-sectional-part':part});planSvg.append(rect);
  }
  // Local front is +Z (bottom). The physical direction stays fixed in RTL;
  // the arrow marks where the viewer faces the sofa, not room placement.
  planSvg.append(svg('path',{d:'M 0 '+(front+pad*.95)+' L 0 '+(front+pad*.20)+' M '+(-pad*.18)+' '+(front+pad*.39)+' L 0 '+(front+pad*.20)+' L '+(pad*.18)+' '+(front+pad*.39),fill:'none',stroke:'#76583d','stroke-width':weight,'stroke-linecap':'round','stroke-linejoin':'round'}));
  caption.textContent=tr('Local top view · front at bottom (arrow). Left and right are as you face the sofa. Dashed outline: full reserved clearance.','مخطط علوي محلي · الأمام عند أسفل الرسم (السهم). اليسار واليمين عند مواجهة الكنبة. الخط المتقطع: حيز الخلوص المحجوز كاملاً.');
 }
 function refresh(){
  const draft=select.value,right=draft==='right',changed=valid(draft)&&active!==draft;
  diagram(draft);
  current.textContent=tr('Current: ','الحالي: ')+name(active)+(changed?tr(' · Draft: ',' · مسودة: ')+name(draft):'');
  note.dataset.unquoted=String(right||active==='right');
  note.textContent=right||active==='right'?(active==='right'&&!right?tr('The current right-chaise configuration remains unquoted until you apply the left configuration. ','يبقى التكوين الحالي بامتداد يمين غير مسعّر حتى تطبّق الامتداد يساراً. '):active!=='right'?tr('If you apply this choice: ','إذا طبّقت هذا الخيار: '):'')+tr('The right-chaise configuration retains the demo baseline, but the supplier handed configuration and assembly require a separate quote. Full budget fit is unknown. The full rectangular clearance remains reserved; staff review is required.','يحتفظ تكوين الامتداد يميناً بالسعر المرجعي، لكن التكوين حسب الجهة والتجميع يحتاجان عرض سعر منفصلاً من المورد. لا يمكن تأكيد ملاءمة الميزانية الإجمالية. يبقى حيز الخلوص المستطيل كاملاً محجوزاً؛ يلزم مراجعة المختصين.'):tr('The left-chaise configuration retains the existing concept estimate. The full rectangular clearance remains reserved. Actual frame, upholstery and assembly require staff review.','يحتفظ تكوين الامتداد يساراً بالتقدير الإرشادي الحالي. يبقى حيز الخلوص المستطيل كاملاً محجوزاً. يحتاج الهيكل والتنجيد والتجميع الفعلي إلى مراجعة المختصين.');
  select.disabled=busy;apply.disabled=busy||!changed;
 }
 select.addEventListener('change',()=>{status.textContent='';status.dataset.error='false';refresh()});refresh();
 apply.addEventListener('click',async()=>{
  const value=select.value;if(busy||!valid(value)||value===active)return;
  busy=true;status.textContent='';status.dataset.error='false';refresh();
  try{
   const result=await onApply({sectionalHand:value});
   if(result!==true&&result?.ok!==true)throw Error('Chaise side not confirmed');
   active=value;status.textContent=tr('Chaise side applied. Reserved clearance is unchanged.','تم تطبيق جهة الامتداد. لم يتغيّر حيز الخلوص المحجوز.');
  }catch{status.dataset.error='true';status.textContent=tr('Chaise side was not applied. The current design is unchanged.','لم تُطبّق جهة الامتداد. لم يتغيّر التصميم الحالي.');}
  finally{busy=false;refresh()}
 });
 return root;
}
