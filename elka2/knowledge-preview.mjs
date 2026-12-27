// Offline read-only demonstration of the same ELKA knowledge rules used by
// the future GPT adapter. No provider, request, storage, upload or model edit.
import {retrieveDesignKnowledge} from './design-knowledge.mjs';
const TOPICS=[
 ['storage','Storage & circulation','التخزين والحركة',['storage','access']],
 ['luxury','Luxury composition','التكوين الفاخر',['luxury','materials']],
 ['budget','Budget & finishes','الميزانية والخامات',['budget','materials']],
 ['manufacturing','Technical review','المراجعة الفنية',['manufacturing','measured-site']]
];
const TYPES={canonical:['Implemented software rule','قاعدة برمجية مطبقة'],advisory:['Design guidance','إرشاد تصميمي'],'management-required':['Staff approval needed','يتطلب اعتماد المختصين']};
export function knowledgePreviewData(kind,topic='storage',lang='en'){
 const t=TOPICS.find(x=>x[0]===topic);
 if(!t)throw Error('Unknown knowledge topic');
 return retrieveDesignKnowledge({kind,preferences:t[3],limit:12,lang});
}
export function mountKnowledgePreview({element,getProject,getLanguage}){
 const root=element,summary=root?.querySelector('summary'),body=root?.querySelector('[data-knowledge-body]');
 if(!summary||!body)return null;
 let topic='storage',previous='';
 const el=(tag,text,attrs={})=>{const n=document.createElement(tag);if(text)n.textContent=text;for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
 const translate=(lang,en,ar)=>lang==='ar'?ar:en;
 function refresh(){
  const p=getProject?.(),lang=getLanguage?.()==='ar'?'ar':'en';
  if(!p){root.hidden=true;return;}
  root.hidden=false;const key=[p.kind,topic,lang].join('|');if(key===previous)return;previous=key;
  summary.textContent=translate(lang,'Design intelligence · inspect the rules','ذكاء التصميم · راجع القواعد');
  const data=knowledgePreviewData(p.kind,topic,lang);
  body.replaceChildren();
  body.append(el('p',translate(lang,'Offline knowledge preview. These are actual ELKA software rules and design guidance. No AI model has been called or trained.','معاينة المعرفة دون اتصال. هذه قواعد برمجية وإرشادات تصميمية فعلية لإلكا. لم يُستدعَ أو يُدرّب أي نموذج.')));
  const label=el('label',translate(lang,'Explore a topic','استكشف موضوعاً'),{for:'knowledge-topic'}),select=el('select','',{id:'knowledge-topic'});
  for(const [id,en,ar] of TOPICS){const option=el('option',translate(lang,en,ar),{value:id});select.append(option);}
  select.value=topic;select.addEventListener('change',()=>{topic=select.value;refresh();root.querySelector('#knowledge-topic')?.focus({preventScroll:true});});body.append(label,select);
  body.append(el('p',translate(lang,'Retrieved for this room type: '+data.records.length+' rules. Staff must approve actual prices, supplier and manufacturing specifications.','تم استرجاع '+data.records.length+' قاعدة لهذا النوع من الغرف. يجب اعتماد الأسعار ومواصفات المورد والتصنيع من المختصين.'),{'data-rule-count':String(data.records.length)}));
  const list=el('ol','',{class:'knowledge-rule-list'});
  for(const r of data.records){
   const li=el('li','',{'data-knowledge-rule':r.id,'data-classification':r.classification});
   li.append(el('strong',TYPES[r.classification][lang==='ar'?1:0]),el('p',r.guidance));list.append(li);
  }
  body.append(list,el('p',translate(lang,'Future training: ELKA management will review design examples and rules before they become approved knowledge. This preview is read-only and never uploads data.','التطوير المستقبلي: تراجع إدارة إلكا أمثلة التصميم والقواعد قبل اعتمادها ضمن المعرفة. هذه المعاينة للقراءة فقط ولا ترفع أي بيانات.')));
 }
 refresh();return {refresh};
}
