import {compareDesigns} from './design-critique.mjs';
import {REVIEW_THRESHOLDS} from './review.mjs';
const labels={
 washerAllowances:['washer spaces','أماكن غسالات الملابس'],dryerAllowances:['dryer spaces','أماكن النشافات'],storageModules:['storage units','وحدات تخزين'],washingZones:['washing zones','مناطق غسيل'],cookingZones:['cooking zones','مناطق طبخ'],refrigeratorAllowances:['fridge spaces','أماكن ثلاجة'],prepRunMm:['continuous prep span (mm)','امتداد التحضير المتصل (مم)'],
 livingSeatingUnits:['seating furniture units','قطع أثاث للجلوس'],coffeeTables:['coffee tables','طاولات قهوة'],beds:['beds','أسرّة'],bedsides:['bedside units','كومودينات'],wardrobeBays:['wardrobe units','وحدات خزانة'],
 diningTables:['dining tables','طاولات طعام'],tableFacingSeats:['table-facing chairs','كراسٍ تواجه الطاولة'],desks:['desks','مكاتب'],pairedWorkstations:['paired workstations','محطات عمل بكراسٍ محاذية'],landingSurfaces:['consoles','كونسولات'],
 wardrobeDrawers:['wardrobe drawers','أدراج الخزانة'],wardrobeShelves:['wardrobe shelves','رفوف الخزانة'],wardrobeLongHangingBays:['long-hanging units','وحدات تعليق طويل'],wardrobeHangingBays:['hanging units','وحدات تعليق']
};
// Only explicit requirements represented by the measured brief are mandatory;
// conventional functional signals are visible even if a household omits one.
export function prepareCritiqueComparison(options,brief){
 const requirements=[];
 if(['wardrobe','dressing'].includes(brief?.kind)){
  if(brief.storageIntent==='hanging-shelves')requirements.push({metric:'wardrobeDrawers',max:0},{metric:'wardrobeShelves',min:1},{metric:'wardrobeLongHangingBays',min:1});
  if(brief.storageIntent==='drawer-rich')requirements.push({metric:'wardrobeDrawers',min:1},{metric:'wardrobeHangingBays',min:1});
 }
 try{return compareDesigns(options,{requirements,...(Number.isFinite(brief?.budget)?{budgetJOD:brief.budget}:{})});}catch{return null;}
}
export function critiqueCopy(comparison,index,lang='en'){
 const tr=(en,ar)=>lang==='ar'?ar:en,number=n=>new Intl.NumberFormat(lang==='ar'?'ar-JO':'en-JO').format(n),money=n=>new Intl.NumberFormat(lang==='ar'?'ar-JO':'en-JO',{style:'currency',currency:'JOD',maximumFractionDigits:2}).format(n);
 const result=comparison?.options?.[index],c=result?.critique;
 if(!c)return {summary:tr('Detailed concept checks unavailable','فحوصات التصور التفصيلية غير متاحة'),lines:[tr('Review the measured plan and provisional estimate manually.','راجع المخطط بالقياسات والتقدير المبدئي يدوياً.')]};
 if(!c.hardValid)return {summary:tr('Geometry issue — review before selection','مشكلة هندسية — راجع قبل الاختيار'),lines:[tr('A canonical geometry check failed. Do not treat this concept as validated.','لم يجتز التصور فحص الهندسة المعتمد في النموذج.')]};
 const label=m=>labels[m]?.[lang==='ar'?1:0]??m;
 const signals=c.programme.conventionalSignals,missing=signals.filter(s=>!s.present);
 const strengths=signals.filter(s=>s.present).map(s=>number(s.actual)+' '+label(s.metric));
 const summary=strengths.length?strengths.join(' · '):tr('No standard functional zone detected','لم يتم تحديد منطقة وظيفية معيارية');
 const lines=[tr('Model geometry checks passed (concept only).','اجتاز النموذج فحوص الهندسة (تصور فقط).')];
 if(missing.length)lines.push(tr('Unresolved conventional functions: ','وظائف تقليدية غير متحققة: ')+missing.map(s=>label(s.metric)).join(tr(', ','، ')));
 if(c.requirements.length)lines.push(c.mandatorySatisfied?tr('Specified storage requirements met.','تم تحقيق متطلبات التخزين المحددة.'):tr('Specified storage requirements not met: ','لم تتحقق متطلبات التخزين المحددة: ')+c.requirements.filter(r=>!r.met).map(r=>label(r.metric)).join(tr(', ','، ')));
 const bad=c.access.advisoryWarnings.length+(c.access.dining?.tables.reduce((n,t)=>n+t.rearBelowTargetCount,0)??0);
 lines.push(bad?tr(number(bad)+' concept access / operation advisories. Review clearance.','عدد ملاحظات الحركة والتشغيل: '+number(bad)+'. راجع الخلوص.'):tr('No access / operation advisory detected by these checks.','لم تُكتشف ملاحظات للحركة والتشغيل في هذه الفحوص.'));
 if(c.access.dining?.tables.length){const min=c.access.dining.tables.map(t=>t.rearGapMinimumMm).filter(Number.isFinite);if(min.length)lines.push(tr('Smallest dining chair rear gap: ','أصغر خلوص خلف كرسي الطعام: ')+number(Math.min(...min))+tr(' mm (600 mm advisory target).',' مم (هدف إرشادي 600 مم).'));}
 // Give customers actual minimum clear spans, not simply a green pass.
 // The general review targets are concept guidance, not accessibility or installation standards.
 for(const [code,enLabel,arLabel,target] of [
  ['BED_SIDE_ACCESS','Smallest bed-side passage','أصغر ممر بجانب السرير',REVIEW_THRESHOLDS.bedSideMm],
  ['BED_FOOT_ACCESS','Smallest bed-foot passage','أصغر ممر أمام السرير',REVIEW_THRESHOLDS.bedFootMm],
  ['WARDROBE_FRONT_ACCESS','Smallest wardrobe-front gap','أصغر خلوص أمام الخزانة',REVIEW_THRESHOLDS.wardrobeAccessMm],
  ['OFFICE_CHAIR_REAR_ACCESS','Smallest desk-chair rear gap','أصغر خلوص خلف كرسي المكتب',REVIEW_THRESHOLDS.officeChairRearMm],
  ['LAUNDRY_FRONT_ACCESS','Smallest laundry work-front gap','أصغر خلوص أمام وحدات الغسيل',900],
  ['DRESSING_ISLAND_FRONT_ACCESS','Smallest dressing-island drawer-front gap','أصغر خلوص أمام أدراج جزيرة غرفة الملابس',900],
  ['SHOE_STORAGE_FRONT_ACCESS','Smallest shoe cabinet front gap','أصغر خلوص أمام خزانة الأحذية',800],
  ['ROOM_DIVIDER_FRONT_ACCESS','Smallest open divider front gap','أصغر خلوص أمام فاصل الغرفة المفتوح',900],
  ['ROOM_DIVIDER_REAR_ACCESS','Smallest open divider rear gap','أصغر خلوص خلف فاصل الغرفة المفتوح',900],
 ['BLIND_CORNER_FRONT_ACCESS','Smallest blind-corner access-leaf front gap','أصغر خلوص أمام درفة خزانة الزاوية',900],
 ]){const values=c.access.clearances.filter(x=>x.code===code&&Number.isFinite(x.gapMm)).map(x=>x.gapMm);
  if(values.length)lines.push(tr(enLabel,arLabel)+': '+number(Math.min(...values))+tr(' mm · '+number(target)+' mm concept target (not certified).',' مم · الهدف التصوري '+number(target)+' مم (غير معتمد).'));
 }
 if(c.pricing.excluded.some(x=>x.type==='floating-media')){const storage=c.access.clearances.filter(x=>x.code==='STORAGE_FRONT_ACCESS'&&Number.isFinite(x.gapMm)).map(x=>x.gapMm);if(storage.length)lines.push(tr('Smallest media / storage front gap: ','أصغر خلوص أمام وحدات التلفاز والتخزين: ')+number(Math.min(...storage))+tr(' mm (800 mm media-storage concept target, not certified; console target differs).',' مم (هدف تخزين التلفاز التصوري 800 مم، غير معتمد؛ هدف الكونسول مختلف).'));}
 const placement=c.access.kitchenPlacement;
 if(placement){
  for(const r of placement.landings.slice(0,6)){const name=r.type==='sink'?tr('Sink','الحوض'):tr('Cooktop','سطح الطبخ');lines.push(name+tr(' contiguous adjacent prep, each end: ',' تحضير متصل عند الطرفين: ')+r.adjacentPrepMm.map(number).join(' / ')+tr(' mm; 600 mm concept target per end (not a safety standard).',' مم؛ هدف تصوري 600 مم لكل طرف (ليس معيار سلامة).'));}
  for(const r of placement.dishwasherGaps.slice(0,4))if(r.gapMm!==null)lines.push(tr('Dishwasher-to-nearest-sink envelope gap: ','المسافة بين غلاف غسالة الصحون وأقرب حوض: ')+number(r.gapMm)+tr(' mm (not a plumbing route).',' مم (ليست مسار سباكة).'));
  if(placement.utilities.length){const measured=placement.utilities.filter(r=>r.horizontalGapMm!==null);if(measured.length)lines.push(tr('Measured service marker nearest compatible-type envelope gaps (horizontal only): ','المسافات الأفقية من نقاط الخدمات المقاسة إلى أقرب غلاف من النوع المناسب: ')+measured.slice(0,6).map(r=>({water:tr('water','مياه'),drain:tr('drain','صرف'),electrical:tr('electrical','كهرباء'),ventilation:tr('ventilation','تهوية')}[r.type])+': '+number(r.horizontalGapMm)+tr(' mm',' مم')).join(' · '));lines.push(tr('No service availability, compatible equipment, pipe/cable route or installation verified.','لا تأكيد لتوفر الخدمات أو توافق الأجهزة أو مسارات الأنابيب والأسلاك أو التركيب.'));}
 }
 if(c.footprint)lines.push(tr('Measured L-shaped floor envelope; usable floor area ','غلاف أرضية مقاس بشكل حرف L؛ مساحة الأرضية المتاحة ')+number(c.footprint.usableFloorAreaMm2/1000000)+tr(' m². No certified connected route.',' م². لا يوجد مسار متصل معتمد.'));
 if(c.utilityMarkers)lines.push(tr(number(c.utilityMarkers.count)+' measured utility wall markers. Connections and route availability are not verified.',number(c.utilityMarkers.count)+' نقطة خدمات مقاسة على الجدار؛ التوصيلات والمسارات غير مؤكدة.'));
 const p=c.pricing;
 lines.push(tr('Priced model subtotal: ','مجموع النموذج المسعّر: ')+money(p.pricedSubtotalJOD)+(p.overTargetJOD>0?tr(' · already over target by ',' · يتجاوز الهدف بمقدار ')+money(p.overTargetJOD):''));
 lines.push(tr('A full quote and total budget fit are unconfirmed; site work, supplier and installation details need review.','عرض السعر الكامل وملاءمة الميزانية غير مؤكّدين؛ يلزم مراجعة أعمال الموقع والمورد والتركيب.'));
 if(p.illustrative.includes('LAUNDRY_APPLIANCE_SERVICES_UNVERIFIED'))lines.push(tr('Washer / dryer supply, plumbing, drainage, ventilation, electrical and installation are not quoted.','توريد الغسالة والنشافة والسباكة والصرف والتهوية والكهرباء والتركيب غير مسعّر.'));
 if(p.excluded.some(x=>x.type==='dressing-island'))lines.push(tr('Dressing island supply, boards, drawer mechanisms and installation are not quoted.','توريد جزيرة غرفة الملابس والألواح وآليات الأدراج والتركيب غير مسعّرة.'));
 if(p.excluded.some(x=>x.type==='shoe-storage'))lines.push(tr('Shoe cabinet supply, shelf supports, hardware and installation are not quoted.','توريد خزانة الأحذية ودعامات الرفوف والإكسسوارات والتركيب غير مسعّرة.'));
 if(p.excluded.some(x=>x.type==='platform-bed'))lines.push(tr('Headboardless platform bed, mattress, upholstery, support, bedding and installation are not quoted; no load or structural approval.','سرير المنصة دون رأسية والمرتبة والتنجيد والدعم والمفروشات والتركيب غير مسعّرة؛ لا اعتماد للحمل أو الإنشاء.'));
 if(p.excluded.some(x=>x.type==='room-divider'))lines.push(tr('Open divider supply, boards, fabrication, stability/support, fixing and installation are not quoted; no anchoring or load approval.','توريد فاصل الغرفة المفتوح والألواح والتصنيع والدعم والتثبيت والتركيب غير مسعّرة؛ لا اعتماد للثبات أو التحمل.'));
 if(p.excluded.some(x=>x.type==='blind-corner-base'))lines.push(tr('Blind-corner cabinet, worktop, hinge hardware and installation are not quoted; blind-zone access needs supplier review.','خزانة الزاوية وسطح العمل وإكسسوارات المفصل والتركيب غير مسعّرة؛ الوصول إلى الحيز الثابت يحتاج تدقيق المورد.'));
 if(p.excluded.some(x=>x.type==='floating-media'))lines.push(tr('Floating media cabinet, hardware, anchors and installation are not quoted; no screen or structural approval.','الخزانة المعلقة والإكسسوارات والمثبتات والتركيب غير مسعّرة؛ لا شاشة أو اعتماد إنشائي.'));
 if(p.excluded.some(x=>x.type==='wall-cladding'))lines.push(tr('Fluted cladding boards, profile, fixing and installation are not quoted; measured wall contact is geometric only.','ألواح الكسوة المخددة وتشكيلها ومثبتاتها وتركيبها غير مسعّرة؛ تطابق الجدار هندسة مقاسة فقط.'));
 if(p.excluded.length||p.unquoted.length||p.illustrative.length)lines.push(tr('Model has excluded supply, staged furnishings, or unquoted options; see estimate details.','يتضمن النموذج توريدات مستثناة أو محتويات توضيحية أو خيارات غير مسعّرة؛ راجع تفاصيل التقدير.'));
 const relevant=comparison.pairs.filter(pair=>pair.left===result.id||pair.right===result.id),same=relevant.filter(pair=>!pair.distinctSpatialPlan);
 if(relevant.length)lines.push(same.length?tr('At least one other alternative is not established as a different spatial layout (it may be a finish, configuration or size variation).','لم يثبت أن أحد البدائل الأخرى مختلف مكانياً (قد يكون اختلاف تشطيب أو تقسيم داخلي أو مقاس).'):tr('This option differs in furniture programme, placement or orientation from the others. Judge design quality visually.','يختلف هذا البديل عن البدائل الأخرى في التكوين الوظيفي للأثاث أو موضعه أو اتجاهه. قيّم الجودة بصرياً.'));
 lines.push(tr('Palette: ','لوحة التشطيبات: ')+number(c.palette.distinctComponentFinishes)+tr(' actual component finishes; harmony and luxury are human judgments, not scores.',' تشطيبات عناصر فعلية؛ التناسق والفخامة أحكام بشرية وليست درجات.'));
 lines.push(tr('These checks do not verify a connected route, certified ergonomics, manufacturing approval or aesthetic quality.','لا تؤكد هذه الفحوص مسار حركة متصلاً أو ملاءمة هندسية معتمدة أو اعتماد التصنيع أو الجودة الجمالية.'));
 return {summary,lines};
}
