// View-only SVG plan camera in the room's exact millimetre coordinate space.
// No project/geometry/history mutation and no screen-coordinate assumptions.
export const PLAN_PADDING_MM=260;
export const PLAN_ZOOM_LEVELS=Object.freeze([1,1.5,2,3,4]);
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const finite=Number.isFinite;
function roomBox(room){
 if(!room||!Number.isInteger(room.w)||!Number.isInteger(room.d)||room.w<=0||room.d<=0)throw new RangeError('Invalid plan room dimensions');
 const width=room.w+2*PLAN_PADDING_MM,depth=room.d+2*PLAN_PADDING_MM;
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(depth))throw new RangeError('Plan room dimensions out of range');
 return {left:-PLAN_PADDING_MM,top:-PLAN_PADDING_MM,right:room.w+PLAN_PADDING_MM,bottom:room.d+PLAN_PADDING_MM,width,depth};
}
function checkZoom(zoom){if(!PLAN_ZOOM_LEVELS.includes(zoom))throw new RangeError('Unsupported plan zoom level');return zoom;}
function normalized(room,camera){
 const b=roomBox(room);
 if(!camera||!finite(camera.cx)||!finite(camera.cz))throw new TypeError('Invalid plan camera center');
 const zoom=checkZoom(camera.zoom),width=b.width/zoom,depth=b.depth/zoom;
 if(zoom===1)return {zoom,cx:room.w/2,cz:room.d/2};
 return {zoom,cx:clamp(camera.cx,b.left+width/2,b.right-width/2),cz:clamp(camera.cz,b.top+depth/2,b.bottom-depth/2)};
}
export function initialPlanCamera(room){
 roomBox(room);return {zoom:1,cx:room.w/2,cz:room.d/2};
}
export function planCameraViewBox(room,camera){
 const b=roomBox(room),c=normalized(room,camera);
 if(c.zoom===1)return [b.left,b.top,b.width,b.depth];
 const width=b.width/c.zoom,depth=b.depth/c.zoom;
 // A final clamp keeps the viewBox inside the actual padded room even at
 // floating-point fractional zoom boundaries. The aspect ratio never changes.
 return [clamp(c.cx-width/2,b.left,b.right-width),clamp(c.cz-depth/2,b.top,b.bottom-depth),width,depth];
}
export function updatePlanCamera(room,camera,action){
 roomBox(room);
 if(!action||typeof action.type!=='string')throw new TypeError('Invalid plan camera action');
 if(action.type==='fit')return initialPlanCamera(room);
 const c=normalized(room,camera);
 if(action.type==='zoom')return normalized(room,{...c,zoom:checkZoom(action.zoom)});
 if(action.type==='pan'){
  const direction=action.direction,fraction=action.fraction??.24;
  if(!['left','right','up','down'].includes(direction)||!finite(fraction)||fraction<=0||fraction>1)throw new RangeError('Invalid plan pan');
  const [, ,width,depth]=planCameraViewBox(room,c);
  return normalized(room,{...c,cx:c.cx+(direction==='left'?-width*fraction:direction==='right'?width*fraction:0),cz:c.cz+(direction==='up'?-depth*fraction:direction==='down'?depth*fraction:0)});
 }
 if(action.type==='center'){
  const b=action.bounds;
  // Callers pass canonical cardinal-rotation bounds, not an unrotated SKU.
  // A center request for invalid/non-room geometry is never silently accepted.
  if(!b||![b.x,b.z,b.w,b.d].every(finite)||b.w<=0||b.d<=0||b.x<0||b.z<0||b.x+b.w>room.w||b.z+b.d>room.d)throw new RangeError('Invalid selected plan bounds');
  const zoom=action.zoom===undefined?c.zoom:checkZoom(action.zoom);
  return normalized(room,{zoom,cx:b.x+b.w/2,cz:b.z+b.d/2});
 }
 throw new RangeError('Unsupported plan camera action');
}
