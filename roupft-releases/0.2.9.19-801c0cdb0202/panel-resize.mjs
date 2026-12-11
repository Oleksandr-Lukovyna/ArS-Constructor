// Shared pointer/keyboard resize gestures; the owning panel clamps dimensions.
export function resizeHandle(label,axis='y'){
 const h=document.createElement('div');h.className=`ars-resize-handle ars-resize-${axis}`;h.tabIndex=0;h.setAttribute('role','button');h.setAttribute('aria-label',label);h.title=label+'; подвійне натискання — стандартний розмір';return h;
}
export function installResize(handle,{measure,resize,reset,commit=()=>{},axis='y',vertical=1}){
 let g=null;
 handle.addEventListener('pointerdown',e=>{if(e.button!==0||g)return;e.preventDefault();e.stopPropagation();g={id:e.pointerId,x:e.clientX,y:e.clientY,...measure()};handle.setPointerCapture(e.pointerId);});
 handle.addEventListener('pointermove',e=>{if(g?.id!==e.pointerId)return;resize({width:axis==='xy'?g.width+e.clientX-g.x:undefined,height:g.height+vertical*(e.clientY-g.y)});});
 function end(e){if(g?.id!==e.pointerId)return;g=null;if(handle.hasPointerCapture(e.pointerId))handle.releasePointerCapture(e.pointerId);commit();}
 for(const event of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(event,end);
 handle.addEventListener('dblclick',e=>{e.preventDefault();reset();commit();});
 handle.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();reset();commit();return;}const {width,height}=measure();if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)||axis==='y'&&['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();resize({width:axis==='xy'?width+({ArrowLeft:-24,ArrowRight:24}[e.key]||0):undefined,height:height+vertical*({ArrowUp:-24,ArrowDown:24}[e.key]||0)});commit();});
}
