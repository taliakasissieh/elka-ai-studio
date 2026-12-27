// Pure bilingual UI metadata. Does not instantiate microphone or AI clients.
import {designKindLabel,measuredOpeningCounts} from './voice.mjs';
const isArabic = lang => /^ar(?:[-_]|$)/i.test(String(lang || ''));
const localText = (lang,en,ar) => isArabic(lang) ? ar : en;

export function speechStatus(lang='en') {
  return {
    disabled:true,
    label:localText(lang,'Microphone unavailable in this preview','الميكروفون غير متاح في نسخة المعاينة'),
    description:localText(lang,
      'Use the guided design controls. If a text composer is available, you can type instead. Voice input is not enabled. Explicit design-summary playback is available only where a local device voice supports the chosen language. A future adult-only test must ask permission before every recording, because your browser may send audio to its speech-recognition service. A transcript will not be sent automatically.',
      'استخدم أدوات التصميم الإرشادية. إذا كان حقل النص متاحاً، يمكنك الكتابة بدلاً من الصوت. الإدخال الصوتي غير مفعّل. تتوفر قراءة ملخص التصميم عند الطلب فقط إذا دعم صوت محلي على الجهاز اللغة المختارة. يتطلب الاختبار الصوتي المستقبلي للبالغين إذناً قبل كل تسجيل، لأن المتصفح قد يرسل الصوت إلى خدمة التعرّف على الكلام الخاصة به. لن يُرسل النص تلقائياً.'),
    aiDescription:localText(lang,
      'No live AI provider is connected. Guided design is not a live AI response. Voice consent, when available, will not authorize sending a transcript to an AI service.',
      'لا يوجد اتصال مباشر بمزوّد ذكاء اصطناعي. التصميم الإرشادي ليس رداً من ذكاء اصطناعي مباشر. الموافقة الصوتية، عند توفرها، لا تسمح بإرسال النص إلى خدمة للذكاء الاصطناعي.')
  };
}

export function applyLocalizedAccessibility({root=globalThis.document,lang='en',project=null,selected=null,titleFor}={}) {
  if(!root?.querySelector) return;
  const tr=(en,ar)=>localText(lang,en,ar);
  const q=selector=>root.querySelector(selector);
  const set=(selector,attrs)=>{const el=q(selector);if(el)for(const [key,value]of Object.entries(attrs))el.setAttribute(key,String(value));};
  for(const [selector,en,ar] of [
    ['#home','ELKA home','الصفحة الرئيسية لإلكا'],
    ['#lang','Switch to Arabic','التبديل إلى الإنجليزية'],
    ['.hero-visual','AI-generated living room inspiration, not the editable model','إلهام لغرفة معيشة مولّد بالذكاء الاصطناعي، وليس النموذج القابل للتعديل'],
    ['.hero-visual svg','Conceptual kitchen illustration in timber, stone and warm light','رسم توضيحي لمطبخ من الخشب والحجر والإضاءة الدافئة'],
    ['.feature-strip','Studio capabilities','إمكانات الاستوديو'],
    ['#project-name','Project name','اسم المشروع'],
    ['#catalog','Editable components','العناصر القابلة للتعديل'],
    ['.view-switch','Design view','طريقة عرض التصميم']
  ])set(selector,{'aria-label':tr(en,ar)});
  const room=project?.room, pieces=project?.pieces||[], selectedPiece=pieces.find(p=>p.id===selected);
  const number = new Intl.NumberFormat(isArabic(lang)?'ar-JO':'en', {maximumFractionDigits:1});
  const dimensions=room&&[room.w,room.d,room.h].every(Number.isFinite)?[room.w,room.d,room.h].map(x=>number.format(x)).join(' × '):'';
  const pieceName=selectedPiece?(titleFor?.(selectedPiece)||selectedPiece.type||''):'';
  const openings=measuredOpeningCounts(room);
  const openingSummary=openings.door||openings.window?tr('Measured openings recorded: doors ','الفتحات المقاسة المسجّلة: الأبواب ')+number.format(openings.door)+tr(', windows ', '، النوافذ ')+number.format(openings.window)+'. ':tr('No measured openings recorded. ','لا توجد فتحات مقاسة مسجّلة. ');
  const summary = dimensions ? designKindLabel(project?.kind,lang)+'. '+dimensions+tr(' mm. ',' مم. ')+number.format(pieces.length)+tr(' design pieces. ',' قطعة في التصميم. ')+openingSummary:'';
  const selection=pieceName?tr('Selected: ','المحدد: ')+pieceName+'. ':'';
  set('#plan',{role:'group','aria-label':tr('Editable 2D plan. ','مخطط ثنائي الأبعاد قابل للتعديل. ')+summary+selection+tr('Tab to a piece; press Enter or Space to select.','اضغط Tab للتنقل بين القطع، ثم Enter أو المسافة للاختيار.')});
  set('#viewport',{role:'group','aria-label':tr('Interactive 3D design. ','تصميم ثلاثي الأبعاد تفاعلي. ')+summary+selection+tr('Arrow keys rotate the view, plus and minus zoom, Home resets the view, and Enter cycles through furniture pieces.','مفاتيح الأسهم تدوّر المشهد، ومفتاحا الزائد والناقص يغيّران التكبير، وHome يعيد المنظور، وEnter يتنقل بين قطع الأثاث.'),'aria-keyshortcuts':'ArrowLeft ArrowRight ArrowUp ArrowDown Home Enter'});
  for(const element of root.querySelectorAll?.('#plan [data-piece]')||[])element.setAttribute('aria-pressed',String(element.getAttribute('data-piece')===selected));
}
