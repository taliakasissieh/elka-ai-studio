// Dedicated local, canonical catalogue browsing. No inventory/stock claims,
// external images or AI. Only an explicit selected-product action renders 3D.
import {COLLECTION_CATALOGUE,collectionConcept,filterCollectionCatalogue} from './collection-catalogue.mjs';
import {CATALOG} from './model.mjs';
import {catalogCardContent} from './catalog-ui.mjs';
import {createCatalogueFavorites} from './catalogue-favorites.mjs';
const entries=new Map(COLLECTION_CATALOGUE.map(e=>[e.type,e])),catalog=new Map(CATALOG.map(e=>[e.type,e]));
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const button=(cls,text,action)=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',action);return b};
const money=(n,lang)=>new Intl.NumberFormat(lang==='ar'?'ar-JO':'en-JO',{style:'currency',currency:'JOD',minimumFractionDigits:2,maximumFractionDigits:2}).format(n);
const categories=[['all','All furniture','جميع الأثاث'],['living','Living','غرف المعيشة'],['bedroom','Bedroom','غرف النوم'],['dining','Dining','غرف السفرة'],['kitchen','Kitchen','المطابخ'],['storage','Wardrobes & storage','الخزائن والتخزين'],['office','Home office','المكاتب المنزلية'],['entryway','Entryway','المداخل'],['laundry','Laundry & utility','الغسيل والخدمات'],['wall-finishes','Wall finishes','تشطيبات الجدران'],['dressing','Dressing room','غرف الملابس']];
export function mountCollectionsFurniture({lang='en',renderPreview,onAdd,storage,favoriteStore,onFavoritesChange}={}){
 if(typeof onAdd!=='function')throw TypeError('Catalogue requires explicit placement callback');
 const favorites=favoriteStore??createCatalogueFavorites(entries.keys(),{storage});
 let locale=lang==='ar'?'ar':'en',compared=[],favOnly=false,selected=null,renderToken=0,detailState=null;
 const t=(en,ar)=>locale==='ar'?ar:en,name=e=>locale==='ar'?e.labelAr:e.label,scope=e=>locale==='ar'?e.scopeNoteAr:e.scopeNote;
 const price=e=>e.priceStatus==='excluded'?(['wall-cladding','floating-media','dressing-island','shoe-storage','blind-corner-base','room-divider','platform-bed'].includes(e.type)?t('Supply and installation unquoted','التوريد والتركيب غير مسعّرين'):t('Supply excluded','التوريد غير مشمول')):money(e.amount,locale);
 const root=el('section','collection-browser');root.id='collection-catalogue';
 const tools=el('div','collection-tools'),searchLabel=el('label','collection-field'),searchText=el('span',''),search=el('input','');search.id='collection-search';search.type='search';search.autocomplete='off';searchLabel.htmlFor=search.id;searchLabel.append(searchText,search);
 const categoryLabel=el('label','collection-field'),categoryText=el('span',''),category=el('select','');category.id='collection-category';categoryLabel.htmlFor=category.id;categoryLabel.append(categoryText,category);
 const sortLabel=el('label','collection-field'),sortText=el('span',''),sort=el('select','');sort.id='collection-sort';sortLabel.htmlFor=sort.id;sortLabel.append(sortText,sort);
 const fav=button('outline collection-favorite-filter','',()=>{favOnly=!favOnly;refresh()});fav.id='collection-favorites';
 tools.append(searchLabel,categoryLabel,sortLabel,fav);
 const intro=el('p','collection-intro'),count=el('p','collection-count');count.id='collection-count';count.setAttribute('role','status');count.setAttribute('aria-live','polite');
 const status=el('p','collection-status');status.id='collection-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const grid=el('div','collection-grid'),tray=el('section','collection-compare-tray');tray.id='collection-compare-tray';
 const trayTitle=el('p','collection-tray-title'),trayItems=el('div','collection-tray-items'),compareOpen=button('primary','',()=>openCompare()),compareClear=button('outline','',()=>{compared=[];refresh()});compareOpen.id='collection-compare-open';compareClear.id='collection-compare-clear';tray.append(trayTitle,trayItems,compareOpen,compareClear);
 root.append(intro,tools,count,status,grid,tray);
 const detail=el('dialog','collection-dialog collection-detail-dialog');detail.id='collection-detail-dialog';detail.setAttribute('aria-labelledby','collection-detail-title');
 const compare=el('dialog','collection-dialog');compare.id='collection-comparison-dialog';compare.setAttribute('aria-labelledby','collection-comparison-title');
 root.append(detail,compare);
 const setStatus=(en,ar)=>status.textContent=t(en,ar);
 const options=(select,list)=>{const previous=select.value;select.replaceChildren(...list.map(([id,en,ar])=>{const o=el('option','',t(en,ar));o.value=id;return o}));if(list.some(([v])=>v===previous))select.value=previous;};
 function toggleFavorite(id){const result=favorites.toggle(id);if(!result.persisted)setStatus('Favorites kept for this session only; device storage unavailable.','تم الاحتفاظ بالمفضلة لهذه الجلسة فقط؛ تخزين الجهاز غير متاح.');refresh();if(selected&&detail.open)paintDetail();onFavoritesChange?.();if(!detail.open){const next=grid.querySelector('[data-collection-favorite='+id+']')??fav;next.focus({preventScroll:true});}}
 function toggleCompare(id){if(compared.includes(id))compared=compared.filter(x=>x!==id);else if(compared.length<3)compared.push(id);else{setStatus('Compare up to three components. Remove one to add another.','قارن ثلاث قطع كحد أقصى. احذف واحدة لإضافة أخرى.');return;}status.textContent='';refresh();}
 function add(id,closeDetail=false){if(!entries.has(id))return;const accepted=onAdd(id);if(accepted===true&&closeDetail)detail.close();else if(accepted!==true&&!closeDetail)setStatus('Placement was not started. Your current design is unchanged.','لم يبدأ وضع القطعة. لم يتغيّر التصميم الحالي.');}
 function card(e){
  const article=el('article','collection-product');article.dataset.collectionProduct=e.type;article.dataset.priceStatus=e.priceStatus;
  const art=button('collection-product-art','',()=>openDetail(e.type));art.dataset.collectionDetail=e.type;art.setAttribute('aria-label',t('View component: ','اعرض القطعة: ')+name(e));
  // First-party offline default-model render. The actual catalogue type is
  // whitelisted above; only a relative local asset is addressed. Keep the
  // schematic visible until the WebP really loads, and on any failure.
  const fragment=catalogCardContent(catalog.get(e.type),locale),thumb=fragment.querySelector('.catalog-thumbnail');
  if(thumb)art.append(thumb);
  const tag=el('span','collection-schematic-tag',t('Schematic preview','رسم توضيحي'));
  art.dataset.cardPreview='schematic';art.append(tag);
  if(entries.has(e.type)){
   const img=el('img','collection-product-image');img.alt=t('Actual default editable 3D model preview: ','معاينة النموذج الافتراضي الفعلي ثلاثي الأبعاد القابل للتعديل: ')+name(e);img.width=320;img.height=320;img.loading='lazy';img.decoding='async';img.setAttribute('aria-hidden','true');
   const fallback=()=>{img.remove();if(thumb)thumb.hidden=false;art.dataset.cardPreview='schematic';tag.textContent=t('Schematic preview','رسم توضيحي');};
   img.addEventListener('error',fallback,{once:true});
   img.addEventListener('load',()=>{if(img.naturalWidth!==320||img.naturalHeight!==320){fallback();return;}if(thumb)thumb.hidden=true;art.dataset.cardPreview='actual';img.removeAttribute('aria-hidden');tag.textContent=t('Actual 3D model preview','معاينة النموذج ثلاثي الأبعاد الفعلي');},{once:true});
   art.insertBefore(img,tag);img.src='assets/catalogue/'+e.type+'.webp';
  }
  const heart=button('collection-heart',favorites.has(e.type)?'♥':'♡',()=>toggleFavorite(e.type));heart.dataset.collectionFavorite=e.type;heart.setAttribute('aria-pressed',String(favorites.has(e.type)));heart.setAttribute('aria-label',t('Favorite: ','المفضلة: ')+name(e));
  const body=el('div','collection-product-body'),kind=el('p','collection-product-category',locale==='ar'?e.categoryLabelAr:e.categoryLabel),title=el('h3','',name(e)),dims=el('p','collection-dimensions',e.w+' × '+e.d+' × '+e.h+' '+t('mm','مم'));dims.dir='ltr';
  const quote=el('strong','collection-price',price(e));quote.dataset.amount=e.priceStatus==='excluded'?'':String(e.amount);
  const note=el('p','collection-scope',scope(e));
  const actions=el('div','collection-product-actions'),cmp=button('outline',t('Compare','قارن'),()=>toggleCompare(e.type)),addBtn=button('primary',t('Add to design','أضف للتصميم'),()=>add(e.type));cmp.dataset.collectionCompare=e.type;cmp.setAttribute('aria-pressed',String(compared.includes(e.type)));cmp.setAttribute('aria-label',t('Compare ','قارن ')+name(e));addBtn.dataset.collectionAdd=e.type;
  actions.append(cmp,addBtn);body.append(kind,title,dims,quote,note,actions);article.append(art,heart,body);return article;
 }
 function refresh(){
  let visible=filterCollectionCatalogue({category:category.value||'all',query:search.value});if(favOnly)visible=visible.filter(e=>favorites.has(e.type));
  if(sort.value==='featured'&&category.value==='all'&&!search.value.trim()){
   const order=['sofa','bed','platform-bed','dining-table','wardrobe','island','desk','console','sectional','room-divider','media-wall','floating-media','dressing-island','shoe-storage','vanity','chair','display','sideboard','coffee-table','lounge-chair','dresser','bench','shelving','base','blind-corner-base','drawer','sink','wall','tall','bedside','tv','side-table','hob-base','oven-tower','dishwasher','washer-space','dryer-space','fridge'],rank=new Map(order.map((id,i)=>[id,i]));visible=[...visible].sort((a,b)=>(rank.get(a.type)??100)-(rank.get(b.type)??100));
  }
  if(sort.value==='name')visible=[...visible].sort((a,b)=>name(a).localeCompare(name(b),locale));
  if(sort.value==='price-asc'||sort.value==='price-desc'){const direction=sort.value==='price-asc'?1:-1;visible=[...visible].sort((a,b)=>a.priceStatus==='excluded'?b.priceStatus==='excluded'?0:1:b.priceStatus==='excluded'?-1:direction*(a.amount-b.amount));}
  grid.replaceChildren(...visible.map(card));if(!visible.length)grid.append(el('p','collection-empty',t('No matching components. Try another category or search.','لا توجد قطع مطابقة. جرّب فئة أو بحثاً آخر.')));
  count.textContent=visible.length+t(' editable furniture references',' مرجع أثاث قابل للتعديل');fav.textContent=t('Favorites','المفضلة')+' · '+favorites.size;fav.setAttribute('aria-pressed',String(favOnly));
  tray.hidden=!compared.length;trayTitle.textContent=compared.length+t(' of 3 selected',' من ٣ محددة');compareOpen.textContent=t('Compare selected','قارن المحدد');compareOpen.disabled=compared.length<2;compareClear.textContent=t('Clear','مسح');trayItems.replaceChildren(...compared.map(id=>button('quiet',name(entries.get(id))+' ×',()=>toggleCompare(id))));
 }
 function labels(){root.dir=locale==='ar'?'rtl':'ltr';intro.textContent=t('Default editable components · provisional oak reference prices, not stock or final quotations. Width × depth × height. Open a piece for actual 3D.','قطع افتراضية قابلة للتعديل · أسعار مرجعية مبدئية للسنديان وليست عرضاً نهائياً أو بيانات توافر. عرض × عمق × ارتفاع. افتح القطعة لعرضها ثلاثي الأبعاد.');
  searchText.textContent=t('Search furniture','ابحث عن الأثاث');search.placeholder=t('Wardrobe, sofa, chair…','خزانة، كنبة، كرسي…');categoryText.textContent=t('Category','الفئة');sortText.textContent=t('Sort','الترتيب');options(category,categories);options(sort,[['featured','Featured','مختارات'],['name','Name','الاسم'],['price-asc','Price: low to high','السعر: الأقل أولاً'],['price-desc','Price: high to low','السعر: الأعلى أولاً']]);refresh();
 }
 function modalHead(title,id,dlg){const top=el('header','collection-dialog-header'),h=el('h2','',title);h.id=id;const close=button('quiet',t('Close','إغلاق'),()=>dlg.close());close.setAttribute('aria-label',t('Close','إغلاق'));close.dataset.detailFocus='close';top.append(h,close);return top}
 function paintDetail(){if(!selected)return;const focusKey=detail.contains(document.activeElement)?document.activeElement?.dataset?.detailFocus:null;const e=entries.get(selected),state=detailState,header=modalHead(name(e),'collection-detail-title',detail),body=el('div','collection-detail-body'),visual=el('div','collection-detail-art');visual.dataset.renderState=state?.status||'loading';visual.dataset.previewQuality=state?.quality||'';
  if(state?.status==='ready'){const img=el('img','collection-detail-image');img.src=state.src;img.alt=t('Actual isolated component 3D concept: ','تصور ثلاثي الأبعاد فعلي للقطعة المعزولة: ')+name(e);img.addEventListener('error',()=>{if(detail.open&&selected===e.type){detailState={status:'unavailable'};paintDetail()}},{once:true});visual.append(img,el('p','collection-render-caption',state.quality==='enhanced'?t('Enhanced editable 3D concept · actual model, not a photograph','تصور ثلاثي الأبعاد محسّن وقابل للتعديل · النموذج الفعلي وليس صورة'):t('Quick editable 3D concept · actual model, simplified rendering','تصور ثلاثي الأبعاد سريع وقابل للتعديل · النموذج الفعلي بعرض مبسط')))}
  else{const f=catalogCardContent(catalog.get(e.type),locale),thumb=f.querySelector('.catalog-thumbnail');if(thumb)visual.append(thumb);visual.append(el('p','collection-render-caption',state?.status==='unavailable'?t('3D render unavailable. Schematic only.','العرض ثلاثي الأبعاد غير متاح. رسم توضيحي فقط.'):t('Rendering the selected component… · schematic while loading','يجري عرض القطعة المحددة… · رسم توضيحي أثناء الانتظار')));}
  const info=el('div','collection-detail-info'),label=el('p','collection-product-category',locale==='ar'?e.categoryLabelAr:e.categoryLabel),dims=el('p','collection-dimensions',e.w+' × '+e.d+' × '+e.h+' '+t('mm','مم'));dims.dir='ltr';const quote=el('strong','collection-price',price(e));quote.dataset.amount=e.priceStatus==='excluded'?'':String(e.amount);
  info.append(label,dims,el('p','',t('Default model finish: natural oak. Any fabric is illustrative. Edit size, finish and supported options in the design workspace.','تشطيب النموذج الافتراضي: سنديان طبيعي. أي قماش معروض توضيحي. عدّل القياسات والتشطيب والخيارات المتاحة في مساحة التصميم.')),quote,el('p','collection-scope',scope(e)),el('p','collection-scope',t('Reference only. No installation, verified stock or supplier approval is claimed.','مرجع فقط. لا يشمل تركيباً أو توافراً مؤكداً أو موافقة المورد.')));
  const addBtn=button('primary',t('Add to design','أضف للتصميم'),()=>add(e.type,true));addBtn.dataset.collectionDetailAdd=e.type;addBtn.dataset.detailFocus='add';
  const favorite=button('outline',favorites.has(e.type)?t('Remove favorite','إزالة من المفضلة'):t('Save favorite','حفظ في المفضلة'),()=>toggleFavorite(e.type));favorite.setAttribute('aria-pressed',String(favorites.has(e.type)));favorite.dataset.detailFocus='favorite';info.append(addBtn,favorite);body.append(visual,info);detail.replaceChildren(header,body);detail.dir=locale==='ar'?'rtl':'ltr';if(focusKey)detail.querySelector('[data-detail-focus='+focusKey+']')?.focus({preventScroll:true});
 }
 async function openDetail(id){if(!entries.has(id))return;selected=id;detailState={status:'loading'};const ticket=++renderToken;paintDetail();if(!detail.open)detail.showModal();
  try{if(typeof renderPreview!=='function')throw Error('No renderer');const {project,piece}=collectionConcept(id),tall=piece.h>piece.w*1.15&&piece.h>piece.d*1.15;const result=await renderPreview(project,{view:'detail',focusId:piece.id,width:tall?720:840,height:tall?900:560,quality:'feature',styled:false});if(ticket!==renderToken||!detail.open||selected!==id)return;if(result?.actualView!=='detail'||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(result?.dataURL||''))throw Error('No actual isolated model image');detailState={status:'ready',src:result.dataURL,quality:result.quality==='enhanced'?'enhanced':'concept'};paintDetail();}
  catch{if(ticket===renderToken&&detail.open&&selected===id){detailState={status:'unavailable'};paintDetail();}}
 }
 detail.addEventListener('close',()=>{renderToken++;selected=null;detailState=null;});
 function paintCompare(){const list=compared.map(id=>entries.get(id)),head=modalHead(t('Compare furniture','قارن الأثاث'),'collection-comparison-title',compare),body=el('div','collection-comparison-scroll'),table=el('table','collection-comparison-table'),thead=el('thead',''),hrow=el('tr','');hrow.append(el('th','',t('Component','القطعة')));for(const e of list)hrow.append(el('th','',name(e)));thead.append(hrow);table.append(thead);
  const rows=[[t('Width (mm)','العرض (مم)'),e=>e.w],[t('Depth (mm)','العمق (مم)'),e=>e.d],[t('Height (mm)','الارتفاع (مم)'),e=>e.h],[t('Provisional amount','المبلغ المبدئي'),price],[t('Price scope','نطاق السعر'),scope],[t('Default model finish','تشطيب النموذج الافتراضي'),()=>t('Natural oak','سنديان طبيعي')]],tbody=el('tbody','');
  for(const [k,fn]of rows){const r=el('tr','');r.append(el('th','',k));for(const e of list){const cell=el('td','',String(fn(e)));cell.dataset.compareProduct=e.type;r.append(cell)}tbody.append(r)}table.append(tbody);body.append(table);compare.replaceChildren(head,el('p','collection-dialog-note',t('Default component dimensions and actual provisional amounts. Not a supplier quotation; different scope and exclusions are not directly comparable.','قياسات القطع الافتراضية ومبالغها المبدئية الفعلية. ليس عرضاً من المورد؛ لا تُقارن النطاقات والاستثناءات المختلفة مباشرةً.')),body);compare.dir=locale==='ar'?'rtl':'ltr';
 }
 function openCompare(){if(compared.length<2)return;paintCompare();compare.showModal()}
 search.addEventListener('input',refresh);category.addEventListener('change',refresh);sort.addEventListener('change',refresh);
 labels();return {element:root,refreshFavorites(){refresh();if(detail.open)paintDetail();},setLanguage(next){locale=next==='ar'?'ar':'en';labels();if(detail.open)paintDetail();if(compare.open)paintCompare();},setCategory(value){if(categories.some(([k])=>k===value)){category.value=value;refresh();}},close(){if(detail.open)detail.close();if(compare.open)compare.close();}};
}

// Genuine existing local finish references: no manufactured sample, durability
// or supplier claim. The actual finish selection remains within the editor.
export function mountCollectionsMaterials({lang='en',onOpenMaterials}={}){
 let locale=lang==='ar'?'ar':'en';const t=(en,ar)=>locale==='ar'?ar:en,root=el('section','collection-material-browser'),intro=el('p','collection-intro'),grid=el('div','collection-material-grid');
 const materials=[['walnut','Warm walnut','جوز دافئ','assets/finishes/walnut.jpg','#75503b','finish'],['oak','Natural oak','سنديان طبيعي','assets/finishes/oak.jpg','#bca177','finish'],['white','Ivory','عاجي',null,'#f3eee4','finish'],['sage','Sage','أخضر هادئ',null,'#6e8171','finish'],['charcoal','Charcoal','فحمي',null,'#38403b','finish'],['sand','Sand','رملي',null,'#d6bd9b','finish'],['quartz','Quartz','كوارتز','assets/finishes/quartz.jpg','#e9e4da','worktop'],['granite','Granite','جرانيت','assets/finishes/granite.jpg','#504b48','worktop'],['laminate','Laminate','لامينيت',null,'#c9b6a1','worktop'],['linen','Linen-look','مظهر كتان','assets/finishes/linen.jpg','#ded7c5','upholstery'],['boucle','Bouclé-look','مظهر بوكليه','assets/finishes/boucle.jpg','#b29e87','upholstery'],['bronze-smoked','Bronze smoked glass','زجاج برونزي مدخّن',null,'#8e7562','glazing'],['soft-frosted','Soft frosted glass','زجاج مصنفر ناعم',null,'#e2e6de','glazing'],['marble','Marble inspiration','رخام للإلهام','assets/heritage/marble.jpg','#eee8df','reference'],['brass','Brass inspiration','نحاس للإلهام','assets/heritage/brass.jpg','#b18d54','reference']];
 function labels(){root.dir=locale==='ar'?'rtl':'ltr';intro.textContent=t('Illustrative local material and finish references. Actual samples, supplier specification, availability and price require ELKA review. Finish choices can be applied only to suitable selected furniture in the editable studio.','مراجع محلية توضيحية للخامات والتشطيبات. تحتاج العينات الفعلية ومواصفات المورد والتوافر والأسعار إلى مراجعة إلكا. يمكن تطبيق التشطيبات فقط على القطع المحددة المناسبة في الاستوديو القابل للتعديل.');
  grid.replaceChildren(...materials.map(([id,en,ar,path,color,kind])=>{const card=el('article','collection-material');card.dataset.collectionMaterial=id;const art=el('div','collection-material-swatch');art.style.backgroundColor=color;if(path){const img=el('img','');img.src=path;img.alt='';img.loading='lazy';art.append(img)}const h=el('h3','',t(en,ar)),tag=el('p','collection-product-category',kind==='reference'?t('Inspiration only','للإلهام فقط'):kind==='finish'?t('Furniture finish','تشطيب الأثاث'):kind==='worktop'?t('Worktop concept','تصور سطح العمل'):kind==='upholstery'?t('Upholstery appearance','مظهر التنجيد'):t('Glass appearance','مظهر الزجاج'));card.append(art,h,tag);return card;}));
  action.textContent=t('Open actual material controls in the studio','افتح أدوات الخامات الفعلية في الاستوديو');
 }
 const action=button('primary','',()=>onOpenMaterials?.());action.id='collection-open-material-controls';root.append(intro,grid,action);labels();return {element:root,setLanguage(next){locale=next==='ar'?'ar':'en';labels();}};
}
