// Bilingual metadata for the canonical cabinet interior model; no model mutation.
const ar=lang=>/^ar(?:[-_]|$)/i.test(String(lang||''));
const tr=(lang,en,a)=>ar(lang)?a:en;
const FRONT={hinged:['Hinged doors','درف مفصلية'],open:['Open front (no doors)','واجهة مفتوحة (بدون درف)'],glass:['Glass doors','درف زجاجية'],sliding:['Sliding wood doors','درف خشبية سحّابة'],'sliding-mirror':['Sliding mirror doors','درف مرايا سحّابة']};
const HANG={none:['No hanging rail','بدون تعليق'],short:['Short hanging space','تعليق قصير'],long:['Long hanging space','تعليق طويل']};
export function cabinetInteriorLabels(lang='en'){
  const t=(en,a)=>tr(lang,en,a),options=obj=>Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,t(...v)]));
  return {legend:t('Cabinet interior','داخل الخزانة'),front:t('Front type','نوع الواجهة'),shelves:t('Number of shelves','عدد الرفوف'),drawers:t('Number of drawers','عدد الأدراج'),
    hanging:t('Clothes hanging space','مساحة تعليق الملابس'),panelMm:t('Panel thickness (mm)','سماكة الألواح (مم)'),
    fixedPanel:t('18 mm • fixed concept thickness, factory review required','١٨ مم • سماكة ثابتة للنموذج المبدئي، يلزم تدقيق المصنع'),
    frontOptions:options(FRONT),hangingOptions:options(HANG),inspect:t('Inspect cabinet interior','معاينة داخل الخزانة'),close:t('Close interior view','إغلاق المعاينة الداخلية'),
    viewOnly:t('View only. This does not change the design.','معاينة فقط. لا يغيّر هذا العرض التصميم.'),
    unavailable:t('Select a cabinet with interior controls.','اختر خزانة تحتوي على أدوات تعديل داخلية.'),
    invalidCount:t('Enter a whole number within the available range.','أدخل عدداً صحيحاً ضمن النطاق المتاح.')};
}
export function cabinetInteriorSummary(piece,lang='en'){
  const i=piece?.interior,L=cabinetInteriorLabels(lang);
  // Do not invent values for legacy, absent, or corrupt interior data. The model
  // normalizer owns defaults, and the renderer must use the same normalized piece.
  if(i&&['sliding','sliding-mirror'].includes(i.front)&&(piece.type!=='wardrobe'||piece.w<1200||piece.d<600||i.drawers!==0||!Number.isFinite(piece.w)||!Number.isFinite(piece.d)))return null;
  if(!i||!Object.hasOwn(FRONT,i.front)||!Object.hasOwn(HANG,i.hanging)||!Number.isInteger(i.shelves)||i.shelves<0||i.shelves>12||!Number.isInteger(i.drawers)||i.drawers<0||i.drawers>6||i.panelMm!==18)return null;
  const n=new Intl.NumberFormat(ar(lang)?'ar-JO':'en-JO',{maximumFractionDigits:0});
  const parts=[L.front+': '+L.frontOptions[i.front],L.shelves+': '+n.format(i.shelves),L.drawers+': '+n.format(i.drawers),L.hanging+': '+L.hangingOptions[i.hanging],L.panelMm+': '+n.format(i.panelMm)];
  return parts.join(tr(lang,'; ','؛ '))+'.';
}
export function applyCabinetInteriorAccessibility({root=globalThis.document,piece,lang='en',inspecting=false,buttonSelector='#interior-inspect',summarySelector='#interior-summary',viewportSelector='#viewport'}={}){
  if(!root?.querySelector)return false;
  const labels=cabinetInteriorLabels(lang),summary=cabinetInteriorSummary(piece,lang),button=root.querySelector(buttonSelector),region=root.querySelector(summarySelector),viewport=root.querySelector(viewportSelector);
  const enabled=summary!==null,open=enabled&&inspecting===true;
  if(button){
    button.disabled=!enabled;
    button.setAttribute('aria-pressed',String(open));
    button.setAttribute('aria-label',labels.inspect);
    if(viewport?.id)button.setAttribute('aria-controls',viewport.id);
    if(region?.id)button.setAttribute('aria-describedby',region.id);
  }
  if(region){
    region.textContent=enabled?summary+' '+labels.viewOnly:labels.unavailable;
  }
  // No focus, rendering, project mutation, provider or microphone operations.
  return enabled;
}
