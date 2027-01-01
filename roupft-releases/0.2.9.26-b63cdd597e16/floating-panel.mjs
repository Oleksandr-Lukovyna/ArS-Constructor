import {uiText} from './ui-text.mjs?v=20261231-prep';
// Floating geometry is independent of graph data, camera and layout.
export const PARK_STRIP=16;
const LIMIT=100000;
const clamp=(x,a,b)=>Math.min(Math.max(x,a),Math.max(a,b));
const finite=(x,fallback)=>Number.isFinite(x)?x:fallback;
const edges=['left','right','top','bottom'];
const copy=r=>r?{...r}:null;
export function normalizeFloating(raw){
 const out={};
 if(!raw||typeof raw!=='object')return out;
 for(const [key,value] of Object.entries(raw)){
  if(!/^(dock|table|bibliography|search|explorer|temporal|paths|detached-(registry-launcher|registry-actions|schema|nodes|edges|layout|interface-settings|additional-functions))$/.test(key)||!value||typeof value!=='object')continue;
  const coord=v=>Number.isFinite(v)?clamp(v,-LIMIT,LIMIT):null;
  const size=v=>Number.isFinite(v)?clamp(v,1,10000):null;
  const rect=v=>v&&typeof v==='object'?{x:coord(v.x),y:coord(v.y),width:size(v.width),height:size(v.height)}:null;
  const p=value.parking,parking=p&&edges.includes(p.edge)&&Number.isFinite(p.along)?{edge:p.edge,along:clamp(p.along,-LIMIT,LIMIT)}:null;
  out[key]={rect:rect(value.rect),work:rect(value.work),parking,parked:!!parking&&value.parked===true,z:clamp(finite(value.z,0),0,LIMIT)};
 }
 return out;
}
export function constrainFloating(r,W,H,strip=PARK_STRIP){
 const sx=Math.min(strip,r.width,W),sy=Math.min(strip,r.height,H);
 return {...r,x:clamp(r.x,sx-r.width,W-sx),y:clamp(r.y,sy-r.height,H-sy)};
}
// Explicit manual recovery positions the dock in the visible area.
export function constrainDock(r,W,H){
 const width=Math.min(r.width,W),height=Math.min(r.height,H);
 return {...r,width,height,x:clamp(r.x,0,W-width),y:clamp(r.y,0,H-height)};
}
// Recovery tab is visible only when the center of the dock header cannot be reached.
export function dockRecoveryEdge(r,W,H,top=0,headerHeight=26){
 const x=r.x+r.width/2,y=r.y+headerHeight/2;
 const distances=[['left',-x],['right',x-W],['top',top-y],['bottom',y-H]];
 const [edge,d]=distances.sort((a,b)=>b[1]-a[1])[0];
 if(d<0)return null;
 return {edge,along:edge==='left'||edge==='right'?clamp(y,top+24,H-24):clamp(x,24,W-24)};
}
export function visibleFraction(r,W,H){
 return Math.max(0,Math.min(W,r.x+r.width)-Math.max(0,r.x))*Math.max(0,Math.min(H,r.y+r.height)-Math.max(0,r.y))/(r.width*r.height||1);
}
export function resizeFloating(r,dir,dx,dy,minW,minH,maxW=10000,maxH=10000){
 let {x,y,width,height}=r;
 if(dir.includes('e'))width=clamp(width+dx,minW,maxW);
 if(dir.includes('s'))height=clamp(height+dy,minH,maxH);
 if(dir.includes('w')){width=clamp(width-dx,minW,maxW);x=r.x+r.width-width;}
 if(dir.includes('n')){height=clamp(height-dy,minH,maxH);y=r.y+r.height-height;}
 return {x,y,width,height};
}
export function parkingEdge(r,W,H){
 const overflow=[['left',-r.x/r.width],['right',(r.x+r.width-W)/r.width],['top',-r.y/r.height],['bottom',(r.y+r.height-H)/r.height]];
 return overflow.sort((a,b)=>b[1]-a[1])[0][0];
}
// Reserve a distinct 16x16 region per parked panel. Increasing along-edge z order
// leaves the leading region of each panel exposed. Corner regions are excluded.
export function allocateParking(requests,W,H,strip=PARK_STRIP){
 const used=Object.fromEntries(edges.map(e=>[e,[]])),result=new Map();
 for(const {id,edge,along} of requests){
  for(const side of [edge,...edges.filter(e=>e!==edge)]){
   const span=side==='left'||side==='right'?H:W,lo=strip,hi=span-2*strip;
   if(hi<lo)continue;
   const desired=clamp(along,lo,hi), candidates=[desired,lo,hi,...used[side].flatMap(x=>[x-strip,x+strip])].filter(x=>x>=lo&&x<=hi).sort((a,b)=>Math.abs(a-desired)-Math.abs(b-desired));
   const at=candidates.find(x=>used[side].every(y=>Math.abs(x-y)>=strip-.001));
   if(at===undefined)continue;
   used[side].push(at);result.set(id,{edge:side,along:at});break;
  }
 }
 return result;
}
const interactive='button,input,select,textarea,a,label,td,th,[contenteditable], [role="button"], [data-no-floating], .schema-section, .panel-section';
const cursors={n:'ns-resize',s:'ns-resize',e:'ew-resize',w:'ew-resize',nw:'nwse-resize',se:'nwse-resize',ne:'nesw-resize',sw:'nesw-resize',move:'grab'};
const managers=new WeakMap();
export function floatingManager(overlay){
 if(managers.has(overlay))return managers.get(overlay);
 const entries=new Map();let change=()=>{},z=0,saved={},frame=0;
 const dimensions=()=>({W:overlay.clientWidth,H:overlay.clientHeight});
 const shown=p=>p.element.isConnected&&!p.element.hidden&&p.element.getClientRects().length>0;
 const toolbarTop=()=>Math.max(8,Math.ceil((document.getElementById('widgetToolbar')?.getBoundingClientRect().bottom??0)-overlay.getBoundingClientRect().top)+8);
 const constrain=(p,r,W,H)=>p.options.freeOffscreen?{...r,x:clamp(r.x,-LIMIT,LIMIT),y:clamp(r.y,-LIMIT,LIMIT)}:p.options.keepInside?constrainDock(r,W,H):constrainFloating(r,W,H);
 const defaults=(p,W,H)=>p.options.defaults?.(W,H,toolbarTop())??{width:Math.min(360,W-20),height:null,x:null,y:toolbarTop()};
 function bring(p){if(p.state.parked)return;if(z>=100000){z=0;for(const a of [...entries.values()].sort((a,b)=>a.state.z-b.state.z))a.state.z=++z;}p.state.z=++z;p.element.style.zIndex=String(10+p.state.z);change();}
 function read(p){const o=overlay.getBoundingClientRect(),r=p.element.getBoundingClientRect();return {x:r.left-o.left,y:r.top-o.top,width:r.width,height:r.height};}
 // A dock's saved height is a viewport cap, never a forced empty rectangle.
 function sizeHeight(p,height,H){
  const e=p.element,collapsed=p.options.collapsed?.();
  if(p.options.contentCap){
   e.style.height='auto';
   e.style.maxHeight=`${Math.max(1,Math.min(height??Math.max(60,H-toolbarTop()-8),H))}px`;
  }else{
   e.style.height=height==null?'auto':`${height}px`;
   e.style.maxHeight=height==null&&!collapsed?`${Math.max(60,H-toolbarTop()-8)}px`:'none';
  }
 }
 function ordinary(p){
  const {W,H}=dimensions(),d=defaults(p,W,H),r=p.state.rect??{},e=p.element;
  const limit=p.options.keepInside||p.options.freeOffscreen;
  const width=Math.max(1,Math.min(limit?W:10000,r.width??d.width??Math.min(360,W)));let height=p.options.collapsed?.()?null:(p.options.widthOnly?null:r.height??d.height??null);
  // Old saved rectangles may contain only the height of a collapsed heading.
  if(height!=null&&height<(p.options.minHeight??60)){height=null;if(p.state.rect)p.state.rect.height=null;}
  if(limit&&height!=null)height=Math.min(height,H);
  e.style.width=`${width}px`;if(p.options.collapsed?.())e.style.setProperty('--floating-collapsed-width',`${Math.min(width,r.width??480)}px`);else e.style.removeProperty('--floating-collapsed-width');sizeHeight(p,height,H);
  const h=e.offsetHeight||height||60,w=e.offsetWidth||width;
  const x=r.x??d.x??(W-w)/2,y=r.y??d.y??(d.bottom?H-h-8:toolbarTop());
  return constrain(p,{x,y,width:w,height:h},W,H);
 }
 function position(p,r){const e=p.element;e.style.left=`${r.x}px`;e.style.top=`${r.y}px`;e.style.right='auto';e.style.bottom='auto';}
 function syncRecovery(p){
  if(!p.recovery)return;
  const {W,H}=dimensions(),tab=p.recovery,where=shown(p)?dockRecoveryEdge(read(p),W,H,toolbarTop()):null;
  tab.hidden=!where;if(!where)return;
  const {edge,along}=where;tab.dataset.edge=edge;tab.textContent={left:'›',right:'‹',top:'⌄',bottom:'⌃'}[edge];
  tab.style.left=edge==='left'?'0px':edge==='right'?`${W-24}px`:`${along-22}px`;
  tab.style.top=edge==='top'?`${toolbarTop()}px`:edge==='bottom'?`${H-24}px`:`${along-22}px`;
 }
 function placeAll(){
  const {W,H}=dimensions();if(!W||!H)return;
  const active=[...entries.values()].filter(shown);
  for(const p of active)if((p.options.keepInside||p.options.freeOffscreen)&&p.state.parked){p.state.parked=false;p.state.rect=copy(p.state.work)??p.state.rect;p.state.parking=null;}
  const parked=active.filter(p=>p.state.parked&&p.state.parking).sort((a,b)=>a.state.z-b.state.z);
  const allocated=allocateParking(parked.map(p=>({id:p.id,...p.state.parking})),W,H);
  const ranks=[...allocated].sort((a,b)=>edges.indexOf(a[1].edge)-edges.indexOf(b[1].edge)||a[1].along-b[1].along);
  const rank=new Map(ranks.map(([id],i)=>[id,i]));
  for(const p of active){
   if(p.gesture?.moved||p.recoverGesture)continue;
   const slot=allocated.get(p.id);
   if(p.state.parked&&!slot){p.state.parked=false;p.state.rect=copy(p.state.work)??p.state.rect;}
   const r=ordinary(p);
   if(p.state.parked&&slot){
    if(p.allocateOnPark){p.state.parking={...slot};p.allocateOnPark=false;}
    const {edge,along}=slot;
    if(edge==='left'||edge==='right'){r.x=edge==='left'?PARK_STRIP-r.width:W-PARK_STRIP;r.y=along;}
    else {r.y=edge==='top'?PARK_STRIP-r.height:H-PARK_STRIP;r.x=along;}
    p.element.style.zIndex=String(200000+rank.get(p.id));
   }else p.element.style.zIndex=String(10+p.state.z);
   p.element.dataset.parked=String(!!slot);
   position(p,r);
  }
  for(const p of entries.values())if(!p.recoverGesture)syncRecovery(p);
 }
 function schedule(){if(frame)return;frame=requestAnimationFrame(()=>{frame=0;placeAll();});}
 // The expanded size is remembered even while the visible panel is collapsed.
 function workingRect(p,r){return {...r,height:p.options.widthOnly?null:(p.state.rect?.height??null)};}
 function parkToggle(p){
  if(p.options.keepInside||p.options.freeOffscreen)return false;
  const {W,H}=dimensions(),r=read(p),s=p.state;
  if(s.parked){s.parked=false;s.rect=copy(s.work)??{...r,x:Math.max(0,(W-r.width)/2),y:toolbarTop()};bring(p);}
  else {
   const fraction=visibleFraction(r,W,H);
   if(fraction>=.5)s.work=workingRect(p,r);
   else if(!s.work)s.work=workingRect(p,constrainDock(r,W,H));
   // First double-click selects a side; dragging offscreen selects another side.
   // Subsequent double-clicks reuse the remembered parking place.
   if(fraction<.5||!s.parking){const edge=parkingEdge(r,W,H);s.parking={edge,along:edge==='left'||edge==='right'?r.y:r.x};}
   s.parked=true;
  }
  if(s.parked)p.allocateOnPark=true;
  p.options.onManual?.();placeAll();change();return true;
 }
 function register(id,element,options={}){
  if(entries.has(id))return entries.get(id).api;
  const p={id,element,options,state:saved[id]??{rect:null,work:null,parking:null,parked:false,z:++z},gesture:null};
  z=Math.max(z,p.state.z);entries.set(id,p);element.classList.add('ars-floating');element.dataset.floatingId=id;
  const ac=new AbortController(),listen=(name,fn,extra={})=>element.addEventListener(name,fn,{signal:ac.signal,...extra});
  if(options.freeOffscreen){
   const tab=document.createElement('button');tab.type='button';tab.className='dock-recovery-tab';tab.hidden=true;tab.title=uiText("ui.151");tab.setAttribute('aria-label',tab.title);overlay.append(tab);p.recovery=tab;
   function recoverRect(){const {W,H}=dimensions(),r=read(p);const fitted=constrainDock(r,W,H);return {...fitted,y:Math.max(Math.min(toolbarTop(),H-26),fitted.y)};}
   function applyRecovery(r){p.state.rect={...r,height:p.state.rect?.height??null};p.state.parked=false;p.state.parking=null;position(p,r);}
   tab.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();tab.setPointerCapture(e.pointerId);p.recoverGesture={id:e.pointerId,x:e.clientX,y:e.clientY,start:recoverRect(),old:structuredClone(p.state),moved:false};bring(p);});
   tab.addEventListener('pointermove',e=>{const g=p.recoverGesture;if(!g||g.id!==e.pointerId)return;const dx=e.clientX-g.x,dy=e.clientY-g.y;if(!g.moved&&Math.hypot(dx,dy)<4)return;g.moved=true;const {W,H}=dimensions();applyRecovery(constrain(p,{...g.start,x:g.start.x+dx,y:g.start.y+dy},W,H));});
   function finishRecovery(e,cancel=false){const g=p.recoverGesture;if(!g||g.id!==e.pointerId)return;p.recoverGesture=null;if(cancel)p.state=g.old;else if(!g.moved)applyRecovery(g.start);if(tab.hasPointerCapture(e.pointerId))tab.releasePointerCapture(e.pointerId);placeAll();change();}
   tab.addEventListener('pointerup',e=>finishRecovery(e));tab.addEventListener('pointercancel',e=>finishRecovery(e,true));tab.addEventListener('lostpointercapture',e=>finishRecovery(e,true));
   tab.addEventListener('click',e=>{if(e.detail===0){applyRecovery(recoverRect());bring(p);placeAll();change();}});
  }
  const hit=(e)=>{
   const r=element.getBoundingClientRect(),o=overlay.getBoundingClientRect(),g=read(p),{W,H}=dimensions();
   const vw=Math.max(0,Math.min(W,g.x+g.width)-Math.max(0,g.x)),vh=Math.max(0,Math.min(H,g.y+g.height)-Math.max(0,g.y));
   if(p.state.parked||vw<=PARK_STRIP+.5||vh<=PARK_STRIP+.5)return 'move';
   // Real controls must receive clicks even inside the invisible edge-resize zone.
   if(e.target.closest?.('button,input,select,textarea,a,[role="button"],[data-no-floating]'))return '';
   const a=e.clientX-r.left,b=e.clientY-r.top,k=e.pointerType==='touch'?12:8;
   const vertical=options.widthOnly||options.collapsed?.()?'':b<k?'n':b>r.height-k?'s':'';
   const horizontal=a<k?'w':a>r.width-k?'e':'';
   if(vertical||horizontal)return visibleFraction(g,W,H)<.5?'move':vertical+horizontal;
   if(e.target.closest?.(interactive))return '';
   if(e.target===element||e.target.closest?.(options.dragSelector??'[data-floating-drag]'))return 'move';
   if(visibleFraction(g,W,H)<.5&&!e.target.closest?.('table,svg,.panelbody,.control,.bibliography-scroll,#tableWrap'))return 'move';
   return '';
  };
  function cursor(dir){element.dataset.floatCursor=cursors[dir]??'';}
  let suppress=false;
  listen('pointerdown',e=>{
   if(e.button!==0)return;const dir=hit(e);bring(p);if(!dir)return;
   // Let descendants handle their own native gestures except in the invisible edge zones.
   const r=read(p);p.gesture={dir,id:e.pointerId,x:e.clientX,y:e.clientY,r,moved:false,old:structuredClone(p.state)};
   element.setPointerCapture(e.pointerId);e.preventDefault();e.stopImmediatePropagation();cursor(dir);
  },{capture:true});
  listen('pointermove',e=>{
   const g=p.gesture;if(!g||g.id!==e.pointerId){cursor(hit(e));return;}
   const dx=e.clientX-g.x,dy=e.clientY-g.y;if(!g.moved&&Math.hypot(dx,dy)<4)return;
   if(!g.moved){g.moved=true;if(g.old.parked){p.state.parked=false;bring(p);}if(visibleFraction(g.r,dimensions().W,dimensions().H)>=.5)p.state.work=workingRect(p,g.r);options.onManual?.();}
   const {W,H}=dimensions();let r=g.dir==='move'?{...g.r,x:g.r.x+dx,y:g.r.y+dy}:resizeFloating(g.r,g.dir,dx,dy,Math.min(options.minWidth??160,W),Math.min(options.minHeight??60,H),(options.keepInside||options.freeOffscreen)?W:10000,(options.keepInside||options.freeOffscreen)?H:10000);
   r=constrain(p,r,W,H);p.state.rect={...r,height:options.widthOnly?null:(options.collapsed?.()||options.contentCap&&!/[ns]/.test(g.dir))?(g.old.rect?.height??null):r.height};
   if(g.dir!=='move'){element.style.width=`${r.width}px`;if(options.contentCap)sizeHeight(p,p.state.rect.height,H);else{element.style.height=options.widthOnly||options.collapsed?.()?'auto':`${r.height}px`;element.style.maxHeight='none';}}
   position(p,r);syncRecovery(p);element.dataset.parked='false';element.dataset.floatCursor=g.dir==='move'?'grabbing':cursors[g.dir];
  },{capture:true});
  function finish(e,cancel=false){const g=p.gesture;if(!g||g.id!==e.pointerId)return;p.gesture=null;
   if(cancel)p.state=g.old;
   else if(g.moved){const {W,H}=dimensions();if(visibleFraction(read(p),W,H)>=.5)p.state.work=copy(p.state.rect);else if(p.state.parking){p.state.parking=null;p.state.parked=false;}suppress=true;setTimeout(()=>suppress=false,0);change();}
   if(element.hasPointerCapture(e.pointerId))element.releasePointerCapture(e.pointerId);cursor('');placeAll();
  }
  listen('pointerup',e=>finish(e),{capture:true});listen('pointercancel',e=>finish(e,true),{capture:true});listen('lostpointercapture',e=>finish(e,true));
  listen('click',e=>{if(suppress||p.state.parked){e.preventDefault();e.stopImmediatePropagation();}},{capture:true});
  listen('dblclick',e=>{if(p.state.parked||hit(e)==='move'){if(parkToggle(p)){e.preventDefault();e.stopImmediatePropagation();}}},{capture:true});
  listen('pointerleave',()=>{if(!p.gesture)cursor('');});
  // Keyboard fallback on the actual drag surface, not a decorative handle.
  const head=element.querySelector(options.dragSelector??'[data-floating-drag]');if(head){head.tabIndex=0;head.setAttribute('data-floating-drag','');head.title=options.keepInside||options.freeOffscreen?uiText("ui.152"):uiText("ui.153");}
  listen('keydown',e=>{if(e.target!==head&&e.target!==element)return;if(e.key==='Enter'&&e.altKey){if(parkToggle(p))e.preventDefault();return;}const d={ArrowLeft:[-24,0],ArrowRight:[24,0],ArrowUp:[0,-24],ArrowDown:[0,24]}[e.key];if(!d)return;e.preventDefault();const r=read(p),{W,H}=dimensions();p.state.parked=false;p.state.rect=constrain(p,{...r,x:r.x+d[0],y:r.y+d[1]},W,H);options.onManual?.();bring(p);placeAll();change();});
  const api={place:placeAll,raise:()=>{bring(p);placeAll();},reveal:()=>{if(p.state.parked)parkToggle(p);else{bring(p);placeAll();}},reset:()=>{p.state={rect:null,work:null,parking:null,parked:false,z:++z};placeAll();change();},seed:r=>{if(!p.state.rect)p.state.rect=copy(r);},setRect:(r,place=true)=>{p.state.rect=copy(r);p.state.parked=false;p.state.parking=null;p.state.work=null;if(place)placeAll();},getRect:()=>copy(p.state.rect),unregister:()=>{p.recovery?.remove();ac.abort();entries.delete(id);delete saved[id];schedule();}};p.api=api;schedule();return api;
 }
 const api={register,schedule,place:placeAll,setChange:fn=>change=fn,snapshot:()=>Object.fromEntries([...entries].map(([id,p])=>[id,structuredClone(p.state)])),restore:raw=>{saved=normalizeFloating(raw);for(const [id,p] of entries){if(saved[id])p.state=structuredClone(saved[id]);else if(raw&&Object.keys(raw).length)p.state={rect:p.state.rect,work:null,parking:null,parked:false,z:++z};z=Math.max(z,p.state.z);}placeAll();},reset:()=>{saved={};for(const p of entries.values())p.state={rect:null,work:null,parking:null,parked:false,z:++z};placeAll();},toolbarTop};
 new ResizeObserver(schedule).observe(overlay);window.addEventListener('resize',schedule);managers.set(overlay,api);return api;
}
