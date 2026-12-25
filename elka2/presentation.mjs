// Accessible rendered design preview. Local model only, no AI or microphone.
const isAr=lang=>/^ar(?:[-_]|$)/i.test(String(lang||''));
const tr=(lang,en,ar)=>isAr(lang)?ar:en;
const clone=value=>structuredClone(value);
let counter=0;

export function previewMetadata(project,title='',lang='en') {
  const room=project?.room,pieces=project?.pieces;
  const valid=!!room&&Array.isArray(pieces)&&[room.w,room.d,room.h].every(n=>Number.isFinite(n)&&n>0);
  const n=new Intl.NumberFormat(isAr(lang)?'ar-JO':'en',{maximumFractionDigits:1});
  const name=String(title||'').trim()||tr(lang,'Design option','خيار التصميم');
  const size=valid?[room.w,room.d,room.h].map(x=>n.format(x)).join(' × '):'';
  const summary=valid?size+tr(lang,' mm; ',' مم؛ ')+n.format(pieces.length)+tr(lang,' editable pieces.',' قطعة قابلة للتعديل.'):tr(lang,'Model dimensions unavailable.','قياسات النموذج غير متاحة.');
  return {valid,name,summary,alt:tr(lang,'3D model preview of ','معاينة ثلاثية الأبعاد لنموذج ')+name+'. '+summary,
      openLabel:tr(lang,'View 3D preview: ','اعرض المعاينة ثلاثية الأبعاد: ')+name,
      instructions:tr(lang,'Arrow keys rotate the view. Plus and minus zoom; Home resets the camera. Use Escape or Close to return. This preview does not edit the project.','تدوّر مفاتيح الأسهم المشهد. مفتاحا الزائد والناقص يغيّران التكبير، وHome يعيد الكاميرا. استخدم Escape أو إغلاق للعودة. لا تُعدّل المعاينة المشروع.')};
}

export function createPreviewPresentation({root=globalThis.document,createRenderer,onEdit,lang='en'}={}) {
  if(!root?.createElement||typeof createRenderer!=='function')throw new TypeError('Presentation requires document and renderer.');
  const id='elka-render-presentation-'+(++counter);
  const make=(tag,className)=>{const e=root.createElement(tag);if(className)e.className=className;return e;};
  const dialog=make('dialog','elka-render-presentation');dialog.id=id;
  dialog.setAttribute('aria-labelledby',id+'-title');dialog.setAttribute('aria-describedby',id+'-summary '+id+'-instructions');
  const header=make('header','elka-render-presentation-header'),copy=make('div');
  const heading=make('h2');heading.id=id+'-title';const summary=make('p');summary.id=id+'-summary';copy.append(heading,summary);
  const closeButton=make('button','quiet');closeButton.type='button';closeButton.autofocus=true;header.append(copy,closeButton);
  const canvas=make('canvas','elka-render-presentation-canvas');canvas.tabIndex=0;
  const instructions=make('p','elka-render-presentation-instructions');instructions.id=id+'-instructions';
  const footer=make('footer','elka-render-presentation-footer'),reset=make('button','outline'),edit=make('button','primary');
  reset.type=edit.type='button';footer.append(reset,edit);dialog.append(header,canvas,instructions,footer);root.body.append(dialog);
  let renderer=null,current=null,opener=null,restoreFocus=true,disposed=false;
  function labels(){
    if(!current)return;const m=previewMetadata(current.project,current.title,lang);
    dialog.dir=isAr(lang)?'rtl':'ltr';dialog.lang=isAr(lang)?'ar':'en';heading.textContent=m.name;summary.textContent=m.summary;
    instructions.textContent=m.instructions;closeButton.textContent=tr(lang,'Close preview','إغلاق المعاينة');
    reset.textContent=tr(lang,'Reset view','إعادة المنظور');edit.textContent=tr(lang,'Open editable design','افتح التصميم القابل للتعديل');
    edit.hidden=typeof onEdit!=='function';canvas.setAttribute('role','group');canvas.setAttribute('aria-label',m.alt);
    canvas.setAttribute('aria-describedby',instructions.id);canvas.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight ArrowUp ArrowDown Home');
  }
  function cleanup(){renderer?.dispose?.();renderer=null;current=null;if(restoreFocus&&opener?.isConnected)opener.focus();opener=null;restoreFocus=true;}
  function close(){if(dialog.open)dialog.close();cleanup();}
  dialog.addEventListener('close',()=>{if(!dialog.open)cleanup();});
  closeButton.addEventListener('click',close);
  reset.addEventListener('click',()=>renderer?.reset?.());
  edit.addEventListener('click',()=>{if(!current||typeof onEdit!=='function')return;const p=clone(current.project);const details=current.details===undefined?undefined:clone(current.details);restoreFocus=false;close();onEdit(p,details);});
  function open(project,{title='',details,opener:source=root.activeElement}={}){
    if(disposed||dialog.open||typeof dialog.showModal!=='function'||!previewMetadata(project,title,lang).valid)return false;
    current={project:clone(project),title,details:details===undefined?undefined:clone(details)};opener=source;labels();
    try {
      dialog.showModal();renderer=createRenderer(canvas,()=>{});labels();
      renderer.render(current.project,null);closeButton.focus();return true;
    } catch {close();return false;}
  }
  return {
    open,close,
    setLanguage(next){lang=next;labels();},
    dispose(){if(disposed)return;disposed=true;close();dialog.remove();}
  };
}

// Image-based presentation for the actual renderPreview(project, cameraOptions)
// function, including await-compatible renderers and late-result cancellation.
export function mountPresentation({root=globalThis.document,renderPreview,getLanguage=()=> 'en',onEdit}={}) {
  if(!root?.createElement||typeof renderPreview!=='function')throw new TypeError('Presentation requires document and preview renderer.');
  const id='elka-preview-image-'+(++counter);
  const make=(tag,className)=>{const e=root.createElement(tag);if(className)e.className=className;return e;};
  const dialog=make('dialog','elka-render-presentation elka-image-presentation');dialog.id=id;
  dialog.setAttribute('aria-labelledby',id+'-title');dialog.setAttribute('aria-describedby',id+'-summary');
  const header=make('header','elka-render-presentation-header'),copy=make('div'),heading=make('h2'),summary=make('p');
  heading.id=id+'-title';summary.id=id+'-summary';copy.append(heading,summary);
  const closeButton=make('button','quiet');closeButton.type='button';closeButton.autofocus=true;header.append(copy,closeButton);
  const stage=make('div','elka-image-presentation-stage'),image=make('img','elka-image-presentation-render'),status=make('p','elka-image-presentation-status');
  image.hidden=true;status.setAttribute('role','status');status.setAttribute('aria-live','polite');stage.append(image,status);
  const footer=make('footer','elka-render-presentation-footer'),angles=make('div','elka-image-presentation-angles');angles.setAttribute('role','group');
  const cameras=[{key:'perspective',en:'Perspective',ar:'منظور',az:.58,el:.47},{key:'front',en:'Front view',ar:'عرض أمامي',az:0,el:.2},{key:'overhead',en:'Top view',ar:'عرض علوي',az:.58,el:1.47}];
  const buttons=cameras.map((camera,i)=>{const b=make('button','outline');b.type='button';b.addEventListener('click',()=>draw(i));angles.append(b);return b;});
  const edit=make('button','primary');edit.type='button';edit.hidden=typeof onEdit!=='function';edit.disabled=true;
  footer.append(angles,edit);dialog.append(header,stage,footer);root.body.append(dialog);
  let current=null,opener=null,restoreFocus=true,disposed=false,epoch=0,released=false,angle=0,state='idle';
  const language=()=>getLanguage()||'en';
  const chosenTitle=()=>typeof current?.label==='object'?(isAr(language())?current.label.ar||current.label.en:current.label.en||current.label.ar):current?.label;
  function labels(){
    if(!current)return;
    const lang=language(),m=previewMetadata(current.project,chosenTitle(),lang);
    dialog.dir=isAr(lang)?'rtl':'ltr';dialog.lang=isAr(lang)?'ar':'en';heading.textContent=m.name;summary.textContent=m.summary;
    closeButton.textContent=tr(lang,'Close preview','إغلاق المعاينة');angles.setAttribute('aria-label',tr(lang,'Preview camera angle','زاوية معاينة التصميم'));
    buttons.forEach((b,i)=>{b.textContent=tr(lang,cameras[i].en,cameras[i].ar);b.setAttribute('aria-pressed',String(i===angle));b.disabled=state==='loading';});
    edit.textContent=tr(lang,'Open editable design','افتح التصميم القابل للتعديل');
    image.alt=m.alt+' '+tr(lang,cameras[angle].en,cameras[angle].ar)+'.';
    status.textContent=state==='loading'?tr(lang,'Rendering this editable model…','يجري عرض هذا النموذج القابل للتعديل…'):state==='error'?tr(lang,'Preview could not be rendered. Try another camera angle.','تعذّر إنشاء المعاينة. جرّب زاوية أخرى.'):state==='ready'?tr(lang,'3D model preview. Concept rendering, not a photograph.','معاينة ثلاثية الأبعاد للنموذج. عرض مبدئي وليس صورة حقيقية.'): '';
    stage.setAttribute('aria-busy',String(state==='loading'));edit.disabled=state!=='ready';
  }
  function cleanup(){
    if(released)return;released=true;epoch++;current=null;opener&&restoreFocus&&opener.isConnected&&opener.focus();opener=null;restoreFocus=true;state='idle';image.hidden=true;image.removeAttribute('src');edit.disabled=true;
  }
  function close(){if(dialog.open)dialog.close();cleanup();}
  dialog.addEventListener('close',()=>{if(!dialog.open)cleanup();});
  closeButton.addEventListener('click',close);
  edit.addEventListener('click',()=>{if(!current||state!=='ready'||typeof onEdit!=='function')return;const p=clone(current.project),details=current.details===undefined?undefined:clone(current.details);restoreFocus=false;close();onEdit(p,details);});
  async function draw(i){
    if(!current||!dialog.open||disposed)return false;
    const ticket=++epoch;angle=i;state='loading';image.hidden=true;image.removeAttribute('src');labels();
    await Promise.resolve(); // permit asynchronous renderers without retaining a stale project.
    if(ticket!==epoch||!current||!dialog.open)return false;
    const {az,el}=cameras[i];
    try{
      const result=await renderPreview(clone(current.project),{width:1400,height:900,az,el,perspective:cameras[i].key==='perspective'});
      if(ticket!==epoch||!current||!dialog.open)return false;
      const url=typeof result==='string'?result:result?.dataURL;
      if(typeof url!=='string'||!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(url))throw new Error('No trusted local preview image');
      image.src=url;if(typeof image.decode==='function')await image.decode();
      if(ticket!==epoch||!current||!dialog.open)return false;
      image.hidden=false;state='ready';labels();return true;
    }catch{if(ticket!==epoch||!current||!dialog.open)return false;state='error';labels();return false;}
  }
  async function show(project,label='',details){
    if(disposed||dialog.open||typeof dialog.showModal!=='function'||!previewMetadata(project,label,language()).valid)return false;
    released=false;opener=root.activeElement;restoreFocus=true;current={project:clone(project),label:clone(label),details:details===undefined?undefined:clone(details)};angle=0;state='idle';labels();
    try{dialog.showModal();closeButton.focus();return await draw(0);}catch{close();return false;}
  }
  return {show,close,setLanguage:labels,dispose(){if(disposed)return;disposed=true;close();dialog.remove();}};
}
