// Local, read-only, provisional finish comparison. No requests, proposal
// application or history changes. Recompute only after an explicit click.
import {finishCostOptions,worktopCostOptions} from './ai-contract.mjs';
import {CATALOG,estimate,worktopFor} from './model.mjs';
const LABELS={walnut:['Warm walnut','جوز دافئ'],oak:['Natural oak','سنديان طبيعي'],white:['Ivory','عاجي'],sage:['Sage','أخضر هادئ'],charcoal:['Charcoal','فحمي'],sand:['Sand','رملي']};
export function createFinishComparison({root=globalThis.document,worktops=false,compare=worktops?worktopCostOptions:finishCostOptions}={}){
 const prefix=worktops?"worktop":"finish";
 const el=(tag,cls,text)=>{const n=root.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
 const element=el('details','finish-comparison');element.id=prefix+'-comparison';
 const summary=el('summary'),help=el('p','finish-comparison-note'),actions=el('div','finish-comparison-actions'),room=el('button','outline'),selected=el('button','outline'),result=el('div','finish-comparison-result');
 room.id=prefix+'-compare-room';selected.id=prefix+'-compare-selected';room.type=selected.type='button';result.id=prefix+'-comparison-result';result.setAttribute('aria-live','polite');result.setAttribute('aria-atomic','true');actions.append(room,selected);element.append(summary,help,actions,result);
 let ctx={},shown=null,message=null;
 const ar=()=>ctx.lang==='ar',tr=(en,a)=>ar()?a:en,money=n=>new Intl.NumberFormat(ar()?'ar-JO':'en-JO',{style:'currency',currency:'JOD',minimumFractionDigits:2,maximumFractionDigits:2}).format(n),num=n=>new Intl.NumberFormat(ar()?'ar-JO':'en-JO').format(n),validBudget=()=>Number.isFinite(ctx.budgetJOD)&&ctx.budgetJOD>0&&ctx.budgetJOD<=1e6;
 const finishName=f=>LABELS[f]?.[ar()?1:0]||tr('Other current finish','تشطيب حالي آخر');
 const materialName=m=>({laminate:["Laminate","لامينيت"],quartz:["Quartz","كوارتز"],granite:["Granite","جرانيت"]}[m]?.[ar()?1:0]??m);
 const selectedIndex=()=>ctx.project?.pieces?.findIndex(p=>p.id===ctx.selectedId)??-1;
 function pieceName(alias){
  const i=Number(alias.slice('component-'.length))-1,p=ctx.project?.pieces?.[i],c=CATALOG.find(c=>c.type===p?.type);if(!c||!p)return alias;
  const same=ctx.project.pieces.slice(0,i+1).filter(x=>x.type===p.type).length;
  return (ar()?c.labelAr:c.label)+' '+num(same)+' · '+[p.w,p.h,p.d].map(num).join(' × ')+' '+tr('mm','مم');
 }
 function paint(){
  element.dir=ar()?'rtl':'ltr';element.hidden=worktops&&!ctx.project?.pieces?.some(worktopFor);summary.textContent=worktops?tr('Compare worktop material costs','قارن تكلفة خامات أسطح العمل'):tr('Compare cabinetry finish costs','قارن تكلفة تشطيبات الخزائن');help.textContent=worktops?tr('Manual calculator, not AI. Same worktop thickness, dimensions and cutouts. Materials are not equivalent supplier products; review heat, water and installation requirements.','حاسبة يدوية وليست ذكاءً اصطناعياً. تبقى سماكة وأبعاد وفتحات سطح العمل كما هي. الخامات ليست منتجات مورّد متكافئة؛ راجع متطلبات الحرارة والمياه والتركيب.'):tr('Manual calculator, not AI. Compares only eligible cabinetry finishes; geometry, other materials and the current design stay unchanged.','حاسبة يدوية وليست ذكاءً اصطناعياً. تقارن تشطيبات الخزائن المؤهلة فقط؛ تبقى الهندسة والخامات الأخرى والتصميم الحالي دون تغيير.');
  room.textContent=worktops?tr('Compare worktops','قارن أسطح العمل'):tr('Compare cabinetry','قارن الخزائن');selected.textContent=worktops?tr('Compare selected worktop','قارن سطح العمل المحدد'):tr('Compare selected piece','قارن القطعة المحددة');room.disabled=!validBudget()||!ctx.project;selected.disabled=room.disabled||selectedIndex()<0||(worktops&&!worktopFor(ctx.project.pieces[selectedIndex()]));result.replaceChildren();
  if(!validBudget()){result.append(el('p','finish-comparison-note',tr('Set a budget target above to compare priced alternatives.','حدّد ميزانية مستهدفة أعلاه لمقارنة البدائل المسعّرة.')));return;}
  if(!shown){result.append(el('p','finish-comparison-note',message==='none'?(worktops?tr('No lower-cost eligible worktop alternative found for this scope.','لم يُعثر على بديل مؤهل أقل تكلفة لسطح العمل ضمن هذا النطاق.'):tr('No lower-cost eligible finish alternative found for this scope. Choose another cabinetry piece or compare cabinetry.','لم يُعثر على تشطيب مؤهل أقل تكلفة ضمن هذا النطاق. اختر قطعة خزائن أخرى أو قارن الخزائن.')):message==='error'?tr('Comparison unavailable; your design is unchanged.','المقارنة غير متاحة؛ لم يتغير التصميم.'):tr('Choose a comparison. Nothing is applied automatically.','اختر المقارنة. لن يُطبّق أي تغيير تلقائياً.')));return;}
  const {data,total,budget}=shown;
  const scope=worktops?(data.scope==='selected-component'?tr('Selected worktop','سطح العمل المحدد'):tr('Eligible worktops in this room','أسطح العمل المؤهلة في هذه الغرفة')):(data.scope==='selected-component'?tr('Selected cabinetry piece','قطعة الخزائن المحددة'):tr('Eligible cabinetry in this room','الخزائن المؤهلة في هذه الغرفة'));
  result.append(el('p','finish-comparison-scope',scope),el('p','finish-comparison-current',tr('Current priced subtotal: ','المجموع الجزئي الحالي للعناصر المسعّرة: ')+money(total)),el('p','finish-comparison-note',tr('Target: ','الميزانية المستهدفة: ')+money(budget)));
  const omitted=[],ex=data.exclusions||{};
  if(ex.applianceSupplyExcluded?.length)omitted.push(tr('Appliance supply excluded','توريد الأجهزة مستثنى'));
  if(ex.claddingSupplyExcluded)omitted.push(tr('Wall cladding supply, fabrication and installation unquoted','توريد وتصنيع وتركيب الكسوة الجدارية غير مسعّرة'));
  if(ex.floatingMediaSupplyExcluded)omitted.push(tr('Floating cabinet supply, fabrication, anchorage and installation unquoted','توريد وتصنيع وتثبيت وتركيب الخزانة المعلقة غير مسعّرة'));
  if(ex.dressingIslandSupplyExcluded)omitted.push(tr('Dressing island supply, drawer mechanisms and installation unquoted','توريد جزيرة غرفة الملابس وآليات الأدراج والتركيب غير مسعّرة'));
  if(ex.shoeStorageSupplyExcluded)omitted.push(tr('Shoe cabinet supply, shelf supports and installation unquoted','توريد خزانة الأحذية ودعامات الرفوف والتركيب غير مسعّرة'));
  if(ex.platformBedSupplyExcluded)omitted.push(tr('Platform bed, mattress, upholstery, support and installation unquoted','سرير المنصة والمرتبة والتنجيد والدعم والتركيب غير مسعّرة'));
  if(ex.roomDividerSupplyExcluded)omitted.push(tr('Open divider supply, boards, stability/support, fixing and installation unquoted','توريد فاصل الغرفة المفتوح والألواح والدعم والتثبيت والتركيب غير مسعّرة'));
  if(ex.blindCornerSupplyExcluded)omitted.push(tr('Blind-corner base cabinet, worktop, hinge hardware and installation unquoted','خزانة الزاوية وسطح العمل وإكسسوارات المفصل والتركيب غير مسعّرة'));
  if(ex.unquotedSlidingFronts)omitted.push(tr('Sliding track, hardware and front surcharge unquoted','مسار السحب والإكسسوارات وتكلفة الدرف غير مسعّرة'));
  if(ex.unquotedLighting)omitted.push(tr('LED, driver, wiring and installation unquoted','إضاءة LED والمشغّل والأسلاك والتركيب غير مسعّرة'));
  if(ex.unquotedTableProfiles)omitted.push(tr('Rounded tabletop shaping, edge finish and assembly unquoted','تشكيل زوايا سطح الطاولة المستديرة وتشطيب الحواف والتجميع غير مسعّرة'));
  if(ex.unquotedSectionalHands)omitted.push(tr('Right-hand sectional configuration and assembly unquoted','تكوين الكنبة ذات الامتداد الأيمن وتجميعها غير مسعّران'));
  if(ex.unquotedUpholsteryProfiles)omitted.push(tr('Custom upholstery configuration and supplier assembly unquoted','تكوين التنجيد المخصص وتجميعه لدى المورد غير مسعّران'));
  if(ex.unquotedGlazingProfiles)omitted.push(tr('Selected cabinet glass finish and supplier fabrication unquoted','تشطيب زجاج الخزائن المحدد وتصنيعه لدى المورد غير مسعّران'));
  if(ex.unquotedShelfThicknesses)omitted.push(tr('Custom shelf board thickness, edging, machining and supports unquoted','سماكة ألواح الرفوف المخصصة والحواف والتصنيع والدعامات غير مسعّرة'));
  if(ex.unquotedShelfPositions)omitted.push(tr('Custom shelf drilling and support unquoted','حفر الرفوف المخصصة والدعم غير مسعّرة'));
  if(ex.unquotedDoorHinges)omitted.push(tr('Custom hinge hardware and installation unquoted','إكسسوارات المفصل المخصص والتركيب غير مسعّرة'));
  if(ex.unquotedHandleSystems)omitted.push(tr('Push-to-open hardware and fitting unquoted','إكسسوارات الفتح بالضغط والتثبيت غير مسعّرة'));
  if(ex.unquotedRailPositions)omitted.push(tr('Custom rail support and fitting unquoted','دعامات القضيب المخصص وتركيبه غير مسعّرة'));
  if(ex.unquotedDrawerOpeningHeights)omitted.push(tr('Custom drawer openings, runners and machining unquoted','فتحات الأدراج المخصصة والمسارات والتصنيع غير مسعّرة'));
  if(ex.unquotedPartitions)omitted.push(tr('Custom divider, shelf edges, hardware and machining unquoted','الفاصل المخصص وحواف الأرفف والإكسسوارات والتصنيع غير مسعّرة'));
  if(ex.unquotedBackThicknesses)omitted.push(tr('Custom back board, joinery, machining and supports unquoted','لوح الظهر المخصص والوصلات والتصنيع والدعامات غير مسعّرة'));
  if(ex.unquotedPlinths)omitted.push(tr('Custom recessed plinth boards, edging, joinery and supports unquoted','ألواح الوزرة الغائرة المخصصة والحواف والوصلات والدعامات غير مسعّرة'));
  if(ex.unquotedFurnishing)omitted.push(tr('Some furnished-room contents unquoted','بعض محتويات الغرفة غير مسعّرة'));
  if(omitted.length)result.append(el('p','finish-comparison-exclusions',omitted.join(tr(' · ',' · '))));
  const list=el('div','finish-comparison-list');for(const o of data.options){
   const card=el('article','finish-comparison-option');const changes=worktops?o.changes:o.components.map(component=>({component}));if(worktops)card.dataset.material=o.targetMaterial;else card.dataset.finish=o.targetFinish;card.dataset.scope=o.scope;card.dataset.count=String(changes.length);
   card.append(el('strong','',worktops?materialName(o.targetMaterial):finishName(o.targetFinish)));
   if(worktops&&o.scope==='same-material-worktop-group')card.append(el('p','finish-comparison-note',tr('Only one group currently in ','مجموعة واحدة فقط بخامة ')+materialName(o.sourceMaterial)+tr('; not all worktops.','؛ ليست كل أسطح العمل.')));
   if(o.scope==='same-finish-cabinet-group')card.append(el('p','finish-comparison-note',tr('Only one group currently in ','مجموعة واحدة فقط بتشطيب ')+finishName(o.sourceFinish)+tr('; not all cabinetry.','؛ ليست كل الخزائن.')));
   card.append(el('p','finish-comparison-note',(worktops?tr('Worktops to change: ','عدد أسطح العمل المقترح تغييرها: '):tr('Cabinetry pieces to change: ','عدد قطع الخزائن المقترح تغييرها: '))+num(changes.length)),el('p','finish-comparison-amount',tr('Proposed priced subtotal: ','المجموع الجزئي المقترح للعناصر المسعّرة: ')+money(o.pricedSubtotalJOD)),el('p','finish-comparison-saving',tr('Estimated saving on priced items: ','الوفر التقديري في العناصر المسعّرة: ')+money(o.savingJOD)));
   const over=Math.round((o.pricedSubtotalJOD-budget)*100)/100;card.dataset.budget=over>0?'over':o.quoteIncomplete||!o.budgetFitKnown?'unknown':'within';
   card.append(el('p','finish-comparison-gap',over>0?tr('Priced subtotal still over target by ','المجموع الجزئي المسعّر ما زال يتجاوز الميزانية بمقدار ')+money(over):o.quoteIncomplete||!o.budgetFitKnown?tr('Priced subtotal does not exceed target; full budget fit cannot be confirmed.','المجموع الجزئي المسعّر لا يتجاوز الميزانية؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.'):tr('Priced items within target by ','العناصر المسعّرة أقل من الميزانية بمقدار ')+money(Math.max(0,-over))));
   if(o.quoteIncomplete)card.append(el('small','',tr('Additional excluded or unquoted items remain.','تبقى عناصر مستثناة أو غير مسعّرة.')));
   const details=el('details','finish-comparison-pieces'),names=el('ul','');details.append(el('summary','',tr('Which pieces?','ما القطع؟')));for(const row of changes)names.append(el('li','',pieceName(row.component)+(worktops?tr(' · Retain slab thickness: ',' · الاحتفاظ بسماكة اللوح: ')+num(row.worktop.thicknessMm)+tr(' mm',' مم'):'')));details.append(names);card.append(details);list.append(card);
  }result.append(list,el('p','finish-comparison-note',worktops?tr('Demonstration prices only. Do not add these savings to a separate finish comparison without repricing the actual combined edits. Review coordinated runs and supplier suitability, then use the existing worktop editor to apply changes.','أسعار إرشادية فقط. لا تجمع هذا الوفر مع مقارنة تشطيبات أخرى دون إعادة تسعير التعديلات الفعلية مجتمعة. راجع تنسيق الأسطح وملاءمة المورد، ثم استخدم محرر سطح العمل الحالي.'):tr('Demonstration prices only. Appliance supply, installation, unquoted options and pictured accessories are not included as applicable. Review finishes in the existing furniture editor if you choose to change them.','أسعار إرشادية فقط. لا تشمل توريد الأجهزة أو التركيب أو الخيارات غير المسعّرة أو الإكسسوارات المعروضة عند الاقتضاء. راجع التشطيبات في محرر الأثاث الحالي إذا اخترت تغييرها.')));
 }
 function run(mode){if(!validBudget()||!ctx.project||mode==='selected'&&selectedIndex()<0)return;shown=null;message=null;try{const project=structuredClone(ctx.project),q=ctx.currentQuote??estimate(project),input={budgetJOD:ctx.budgetJOD,...(mode==='selected'?{selectedComponentIndex:selectedIndex()}:{})};const data=compare(project,input);if(data?.options?.length&&Number.isFinite(q.total)){shown={data,total:q.total,budget:ctx.budgetJOD};}else message='none';}catch{message='error';}paint();}
 room.addEventListener('click',()=>run('room'));selected.addEventListener('click',()=>run('selected'));
 return {element,update(next={}){const changed=ctx.project!==next.project||ctx.budgetJOD!==next.budgetJOD||ctx.selectedId!==next.selectedId||ctx.currentQuote?.total!==next.currentQuote?.total;if(changed){shown=null;message=null;}ctx=next;paint();}};
}
