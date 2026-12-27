// Local visual reference only. Never pass a File, filename or pixel data into the model.
export const REFERENCE_MAX_BYTES=8*1024*1024;
const MAX_SIDE=4096,MAX_PIXELS=12000000;
export function rasterHeader(bytes){
 const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),v=new DataView(b.buffer,b.byteOffset,b.byteLength),s=(i,n)=>String.fromCharCode(...b.subarray(i,i+n));
 let w,h,type;
 if(b.length>=33&&b[0]===137&&s(1,3)==='PNG'&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10&&v.getUint32(8)===13&&s(12,4)==='IHDR'){type='image/png';w=v.getUint32(16);h=v.getUint32(20);}
 else if(b.length>=30&&s(0,4)==='RIFF'&&s(8,4)==='WEBP'&&v.getUint32(4,true)+8===b.length){
  type='image/webp';const c=s(12,4);
  if(c==='VP8X'&&v.getUint32(16,true)===10){if(b[20]&2)return null;w=1+b[24]+256*b[25]+65536*b[26];h=1+b[27]+256*b[28]+65536*b[29];}
  else if(c==='VP8L'&&b[20]===47){w=1+(b[21]|(b[22]&63)<<8);h=1+((b[22]>>6)|b[23]<<2|(b[24]&15)<<10);}
  else if(c==='VP8 '&&b[23]===157&&b[24]===1&&b[25]===42){w=v.getUint16(26,true)&16383;h=v.getUint16(28,true)&16383;}
 }else if(b.length>=20&&b[0]===255&&b[1]===216){
  type='image/jpeg';let i=2;
  while(i<b.length-3){if(b[i++]!==255)break;while(b[i]===255)i++;const m=b[i++];if(m===217||m===218)break;if(m===1||(m>=208&&m<=215))continue;if(i+2>b.length)break;const n=v.getUint16(i);if(n<2||i+n>b.length)break;
   if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(m)&&n>=8){h=v.getUint16(i+3);w=v.getUint16(i+5);break;}i+=n;
  }
 }
 return type&&Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&w<=MAX_SIDE&&h<=MAX_SIDE&&w*h<=MAX_PIXELS?{type,w,h}:null;
}
export function referenceCalibration(fields){
 const vals=Object.fromEntries(['w','d','x','z'].map(k=>[k,typeof fields?.[k]==='string'&&fields[k].trim()!==''?Number(fields[k]):fields?.[k]]));
 return Object.values(vals).every(Number.isInteger)&&vals.w>=1&&vals.w<=40000&&vals.d>=1&&vals.d<=40000&&Math.abs(vals.x)<=40000&&Math.abs(vals.z)<=40000?vals:null;
}
export function mountReferenceUnderlay({panel,plan,getRoom,getLang}){
 const $=id=>panel.querySelector('#plan-reference-'+id),tr=(en,ar)=>getLang()==='ar'?ar:en;
 let pixels=null,placement=null,version=0,activeUrl=null,loading=false,notice=['Choose an image to begin.','اختر صورة للبدء.'],error=false;
 const status=(en,ar,bad=false)=>{notice=[en,ar];error=bad;paintStatus();};
 function paintStatus(){const el=$('status');el.textContent=tr(...notice);el.dataset.error=String(error);}
 function revoke(){if(activeUrl){URL.revokeObjectURL(activeUrl);activeUrl=null;}}
 function paint(){
  plan.querySelectorAll('[data-reference-underlay]').forEach(n=>n.remove());
  if(!pixels||!placement||!$('visible').checked)return;
  const grid=plan.querySelector('[fill="url(#draft-grid)"]');if(!grid)return;
  const ns='http://www.w3.org/2000/svg',image=document.createElementNS(ns,'image');
  for(const [k,v] of Object.entries({x:placement.x,y:placement.z,width:placement.w,height:placement.d,href:pixels.url,preserveAspectRatio:'none',opacity:Number($('opacity').value)/100,'pointer-events':'none','aria-hidden':'true','data-reference-underlay':'image'}))image.setAttribute(k,v);
  grid.before(image);
  const boundary=image.previousElementSibling?.cloneNode(false);
  if(boundary){boundary.setAttribute('fill','none');boundary.setAttribute('pointer-events','none');boundary.setAttribute('data-reference-underlay','outline');boundary.setAttribute('aria-hidden','true');grid.before(boundary);}
 }
 function refresh(enabled){panel.hidden=!enabled;paintStatus();$('fields').hidden=!pixels;$('clear').disabled=!pixels&&!loading;$('image-size').textContent=pixels?pixels.w+' × '+pixels.h+' px':'';paint();}
 function reset(){version++;revoke();loading=false;pixels=null;placement=null;$('file').value='';$('visible').checked=true;$('opacity').value='40';for(const k of ['w','d','x','z'])$(k).value=k==='x'||k==='z'?'0':'';status('Choose an image to begin.','اختر صورة للبدء.');refresh(!panel.hidden);panel.open=false;}
 $('file').addEventListener('change',async()=>{
  const file=$('file').files?.[0];$('file').value='';if(!file)return;
  const token=++version;revoke();loading=true;$('clear').disabled=false;status('Reading locally…','جارٍ قراءة الصورة محلياً…');
  try{
   if(file.size>REFERENCE_MAX_BYTES||file.size<16)throw Error('format');
   const bytes=await file.arrayBuffer();if(token!==version)return;
   const meta=rasterHeader(bytes);if(!meta||(file.type&&file.type!==meta.type))throw Error('format');
   const blob=new Blob([bytes],{type:meta.type}),url=URL.createObjectURL(blob);activeUrl=url;
   const img=new Image();let timeout;
   try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;timeout=setTimeout(reject,10000);img.src=url;});}
   finally{clearTimeout(timeout);URL.revokeObjectURL(url);if(activeUrl===url)activeUrl=null;}
   if(token!==version)return;
   const w=img.naturalWidth,h=img.naturalHeight;
   if(!w||!h||w>MAX_SIDE||h>MAX_SIDE||w*h>MAX_PIXELS)throw Error('format');
   const factor=Math.min(1,2048/Math.max(w,h)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(w*factor));canvas.height=Math.max(1,Math.round(h*factor));const ctx=canvas.getContext('2d');if(!ctx)throw Error('decode');
   ctx.drawImage(img,0,0,canvas.width,canvas.height);const data=canvas.toDataURL('image/png');canvas.width=0;canvas.height=0;
   if(!data.startsWith('data:image/png;base64,'))throw Error('decode');
   loading=false;pixels={url:data,w,h};placement=null;const room=getRoom();$('w').value=room?.w??'';$('d').value=room?.d??'';$('x').value='0';$('z').value='0';$('visible').checked=true;
   status('Image ready. Confirm the measured image rectangle before showing it.','الصورة جاهزة. أكّد قياسات مستطيل الصورة قبل عرضها.');refresh(!panel.hidden);
  }catch{if(token!==version)return;loading=false;status('Cannot read image. Use a valid PNG, JPEG or static WebP, up to 8 MB, 4096 px per side and 12 MP. Previous reference is unchanged.','تعذّرت قراءة الصورة. استخدم PNG أو JPEG أو WebP ثابتة صالحة حتى ٨ ميغابايت و٤٠٩٦ بكسل لكل ضلع و١٢ ميغابكسل. لم يتغير المرجع السابق.',true);refresh(!panel.hidden);}
 });
 $('apply').addEventListener('click',()=>{
  if(!pixels)return;
  const fields=Object.fromEntries(['w','d','x','z'].map(k=>[k,$(k).value]));
  const next=referenceCalibration(fields);
  if(!next||['w','d','x','z'].some(k=>!$(k).checkValidity())){status('Enter whole millimetres within the displayed limits. The previous reference is unchanged.','أدخل قياسات صحيحة بالمليمتر ضمن الحدود الموضحة. لم يتغير المرجع السابق.',true);return;}
  placement=next;$('visible').checked=true;status('Reference displayed at the confirmed rectangle. Design geometry is unchanged.','تم عرض المرجع عند المستطيل المؤكد. هندسة التصميم لم تتغير.');paint();
 });
 $('visible').addEventListener('change',paint);$('opacity').addEventListener('input',paint);$('clear').addEventListener('click',()=>{reset();panel.open=true;});
 return {refresh,paint,reset};
}
