import {uiText} from './ui-text.mjs?v=20261231-prep';
import {floatingManager} from './floating-panel.mjs?v=20261231-prep';
import {$,el,setStyle,clamp} from './ui-controls.mjs?v=20261231-prep';

// Shared dock controller. Owns panel geometry, order, visibility and gestures.
// Registry-specific behavior enters only through callbacks.
export function createDockController(hooks){
 const panels={};
 // Shared natural-height settings stack; detached panels have their own scrollport.
 const dragState={panel:null};
 const detached=new Map();
 const detachedHeights=new WeakMap();
 const detachedGeometry=new Map();
 let settingsOpen=false;
 const changed=()=>hooks.onChange?.();
 let tableSettingsSuspended=false;
 const hiddenPanels=new Set();
 const isTableSettings=p=>p.classList.contains('registry-table-host');
 const dockVisible=()=>settingsOpen;
 const settingsDock=()=>$('graphSettingsDock');
 const panelScroll=p=>detached.get(p)?.querySelector('.detached-scroll')||settingsDock();
 const panelHeader=p=>p.querySelector(':scope > summary');
 const overlay=$('graphOverlays');
 const mainDock=settingsDock(), frame=el('div',undefined,'dock-frame');
 const floating=floatingManager(overlay),rail=el('div',uiText("ui.142"),'dock-drag-rail');rail.setAttribute('data-floating-drag','');
 const dockBack=el('button','↩','dock-return');dockBack.type='button';dockBack.title=uiText("ui.143");dockBack.setAttribute('aria-label',dockBack.title);
 const dockClose=el('button','−','dock-context-close');dockClose.type='button';dockClose.title=uiText("ui.144");dockClose.setAttribute('aria-label',dockClose.title);dockClose.hidden=true;
 mainDock.before(frame);frame.append(rail,mainDock);rail.append(dockBack,dockClose);frame.hidden=true;
 dockClose.onclick=()=>{closeSettingsDock();syncSettingsDocks();};
 const mainFloat=floating.register('dock',frame,{dragSelector:'.dock-drag-rail',contentCap:true,minWidth:220,minHeight:78,defaults:(W,H,top)=>{const width=Math.min(W-16,480,Math.max(300,(W-20)/3));return {width,x:W-width-12,y:top,height:null};}});
 dockBack.onclick=()=>{mainFloat.reset();scheduleDock();changed();};
 function layoutMainDock(){floating.place();dockBack.hidden=!mainFloat.getRect();}
 const emptyDock=el('div',uiText("ui.145"),'empty-dock');emptyDock.hidden=true;settingsDock().append(emptyDock);
 const panelOrder=[];
 const detachedFloats=new Map();
 let dockFrame=0;
 function relayoutDockHeight(){
  for(const [p,box] of detached){if(box.hidden)continue;if(isTableSettings(p)&&hooks.isRegistryAnchored()){
   hooks.anchorRegistry(box);detachedFloats.get(p).setRect({x:parseFloat(box.style.left)||0,y:parseFloat(box.style.top)||0,width:parseFloat(box.style.width)||hooks.registryWidth(),height:null},false);
  }}
  layoutMainDock();
  for(const p of Object.values(panels)){
   const port=panelScroll(p),header=panelHeader(p);
   if(!port.hidden&&port.clientHeight){p.style.setProperty('--panel-header-height',`${header.offsetHeight}px`);p.style.setProperty('--schema-viewport-height',`${port.clientHeight}px`);}
  }
 }
 function scheduleDock(){if(dockFrame)return;dockFrame=requestAnimationFrame(()=>{dockFrame=0;relayoutDockHeight();});}
 const dockObserver=new ResizeObserver(scheduleDock);dockObserver.observe(overlay);dockObserver.observe(settingsDock());dockObserver.observe(frame);
 window.addEventListener('resize',scheduleDock);
 function revealPanel(p){
  const port=panelScroll(p);if(port.hidden||p.hidden)return;
  const r=p.getBoundingClientRect(),v=port.getBoundingClientRect(),h=panelHeader(p).offsetHeight;
  if(r.top<v.top||r.top+h>v.bottom)port.scrollTop+=r.top-v.top-port.clientTop;
 }
 function syncPanelToggle(p){
  const toggle=panelHeader(p).querySelector('.panelToggle');
  if(p.classList.contains('registry-launcher')){toggle.removeAttribute('aria-expanded');toggle.setAttribute('aria-label',hooks.isRegistryView()?uiText("ui.014"):uiText("ui.015"));}
  else {toggle.setAttribute('aria-expanded',String(p.open));toggle.setAttribute('aria-label',p.open?uiText("ui.146"):uiText("ui.147"));}
 }
 function setPanelExpanded(p,open,{collapseSections=false,notify=false}={}){
  p.open=Boolean(open)&&!p.classList.contains('registry-launcher');
  if(!p.open&&collapseSections)for(const section of p.querySelectorAll('details[open]'))section.open=false;
  syncPanelToggle(p);floating.schedule();if(notify&&!p.open)hooks.onPanelCollapsed?.(p);scheduleDock();changed();
 }
 function collapsePanel(p){setPanelExpanded(p,false,{collapseSections:true});}
 function closeSettingsDock(){
  // Preserve expanded state of all docked panels when closing the dock.
  settingsOpen=false;tableSettingsSuspended=true;hooks.onDockClosed?.();
 }
 function openSettingsDock(){
  
  for(const p of hiddenPanels)p.hidden=false;hiddenPanels.clear();
  settingsOpen=true;tableSettingsSuspended=false;mainFloat.raise();
 }
 function positionDockAt(clientX,clientY){
  mainFloat.reveal();
  const bounds=overlay.getBoundingClientRect(),r=frame.getBoundingClientRect();
  const W=bounds.width,H=bounds.height,w=Math.min(r.width||320,W);
  const px=clamp(clientX-bounds.left,0,W),py=clamp(clientY-bounds.top,0,H);
  const desired=Math.min(H,Math.max(78,rail.offsetHeight+mainDock.scrollHeight+2));
  const below=H-py,above=py,down=below>=Math.min(desired,180)||below>=above;
  const h=Math.min(desired,Math.max(78,down?below:above),H);
  const x=clamp(px,0,Math.max(0,W-w)),y=clamp(down?py:py-h,0,Math.max(0,H-h));
  mainFloat.setRect({x,y,width:w,height:h});mainFloat.raise();scheduleDock();changed();
 }
 function insertDockPanel(p,before=null,restoreOrder=false){
  if(restoreOrder){const i=panelOrder.indexOf(p);before=panelOrder.slice(i+1).find(q=>!detached.has(q))||null;}
  const box=detached.get(p);if(box){if(!isTableSettings(p))collapsePanel(p);detached.delete(p);detachedGeometry.delete(p);detachedFloats.get(p)?.unregister();detachedFloats.delete(p);dockObserver.unobserve(box);}
  settingsDock().insertBefore(p,before||emptyDock);if(box)box.remove();
  p.hidden=false;p.querySelector('.panelReturn').hidden=true;
  hiddenPanels.delete(p);
  // Returning an item never opens the general dock.
  if(!restoreOrder){panelOrder.splice(panelOrder.indexOf(p),1);const i=before?panelOrder.indexOf(before):-1;if(i<0)panelOrder.push(p);else panelOrder.splice(i,0,p);}
  scheduleDock();changed();
 }
 // Minus hides one panel in place; reopening the settings restores hidden panels.
 function hidePanelToMenu(p){
  if(isTableSettings(p)){hooks.hideRegistrySettings();return;}
  hooks.onPanelHidden?.(p);
hiddenPanels.add(p);p.hidden=true;
  syncSettingsDocks();
 }
 function detachPanel(p,left,top,width=null){

  let box=detached.get(p);
  if(!box){
   box=el('div',undefined,'detached-panel');
   if(isTableSettings(p)){box.classList.add('registry-settings-dock');box.style.width=hooks.registryWidth()+'px';}
   else box.style.width=`${width??(p.getBoundingClientRect().width||frame.getBoundingClientRect().width||Math.min(480,Math.max(300,(overlay.clientWidth-20)/3)))}px`;
   const scroll=el('div',undefined,'detached-scroll');
   detached.set(p,box);overlay.append(box);box.append(scroll);scroll.append(p);dockObserver.observe(box);
   const f=floating.register('detached-'+p.dataset.panel,box,{dragSelector:'.panel > summary',minWidth:180,minHeight:72,collapsed:()=>!p.open,onManual:()=>{if(isTableSettings(p))hooks.unanchorRegistry();},defaults:()=>({x:left,y:top,width:width??(parseFloat(box.style.width)||300),height:detachedHeights.get(p)??null})});
   detachedFloats.set(p,f);p.querySelector('.panelReturn').hidden=false;
  }
  const w=width??(parseFloat(box.style.width)||hooks.registryWidth());
  detachedGeometry.set(p,{x:left,y:top,width:w});
  detachedFloats.get(p).setRect({x:left,y:top,width:w,height:detachedHeights.get(p)??null});
  syncSettingsDocks();relayoutDockHeight();changed();
 }
 function installPanelDragging(panel){
  const handle=panelHeader(panel),toggle=handle.querySelector('.panelToggle');
  const updateToggle=()=>syncPanelToggle(panel);
  handle.addEventListener('click',e=>e.preventDefault());
  toggle.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(panel.classList.contains('registry-launcher')){if(!hooks.isRegistryView()){if(detached.has(panel))insertDockPanel(panel,null,true);hooks.openRegistry();}return;}setPanelExpanded(panel,!panel.open,{notify:true});if(panel.open)requestAnimationFrame(()=>revealPanel(panel));});
  handle.addEventListener('keydown',e=>{if(e.target===handle&&(e.key==='Enter'||e.key===' '))e.preventDefault();});updateToggle();
  const hide=handle.querySelector('.panelHide');hide.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();hidePanelToMenu(panel);});
  handle.querySelector('.panelReturn').addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(isTableSettings(panel)){hooks.returnRegistrySettings();return;}insertDockPanel(panel,null,true);syncSettingsDocks();if(dockVisible())revealPanel(panel);});
  let drag=null;
  handle.addEventListener('pointerdown',e=>{
   if(e.button!==0||detached.has(panel)||dragState.panel||e.target.closest('button,input,select,textarea,a'))return;
   const r=handle.getBoundingClientRect();drag={pointer:e.pointerId,x:e.clientX,y:e.clientY,offsetX:e.clientX-r.left,offsetY:e.clientY-r.top,width:r.width,moved:false,ghost:null};
   dragState.panel=panel;handle.setPointerCapture(e.pointerId);e.preventDefault();
  });
  handle.addEventListener('pointermove',e=>{
   if(!drag||e.pointerId!==drag.pointer)return;
   if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;
   if(!drag.moved){drag.moved=true;document.documentElement.classList.add('ars-panel-dragging');document.getSelection()?.removeAllRanges();drag.ghost=el('div',panel.querySelector('.panelTitle').textContent,'panel-drag-ghost');drag.ghost.style.width=`${drag.width}px`;document.body.append(drag.ghost);panel.classList.add('drag-source');}
   e.preventDefault();
   drag.ghost.style.left=`${e.clientX-drag.offsetX}px`;drag.ghost.style.top=`${e.clientY-drag.offsetY}px`;
   const r=settingsDock().getBoundingClientRect();settingsDock().classList.toggle('drop-target',!isTableSettings(panel)&&dockVisible()&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom);
  });
  function finish(e,cancel=false){
   if(!drag||e.pointerId!==drag.pointer)return;
   const d=drag;drag=null;dragState.panel=null;document.documentElement.classList.remove('ars-panel-dragging');panel.classList.remove('drag-source');d.ghost?.remove();settingsDock().classList.remove('drop-target');
   if(handle.hasPointerCapture(d.pointer))handle.releasePointerCapture(d.pointer);
   if(!d.moved||cancel)return;
   const dock=settingsDock(),r=dock.getBoundingClientRect(),o=overlay.getBoundingClientRect();
   if(isTableSettings(panel)){hooks.unanchorRegistry();detachPanel(panel,e.clientX-d.offsetX-o.left,e.clientY-d.offsetY-o.top);return;}
   if(dockVisible()&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom){
    const targets=[...dock.children].filter(p=>p.matches('[data-panel]')&&p!==panel&&!p.hidden&&!p.matches('.registry-unavailable,.registry-launcher-active'));
    const before=targets.find(p=>{const b=p.getBoundingClientRect();return e.clientY<b.top+b.height/2;});insertDockPanel(panel,before,false);
   }else detachPanel(panel,e.clientX-d.offsetX-o.left,e.clientY-d.offsetY-o.top);
   syncSettingsDocks();
  }
  handle.addEventListener('pointerup',e=>finish(e));handle.addEventListener('pointercancel',e=>finish(e,true));handle.addEventListener('lostpointercapture',e=>finish(e,true));
 }
 function syncSettingsDocks(){
  const dock=settingsDock(),b=$('settingsToggle');dockClose.hidden=!b.hidden;
  for(const p of panelOrder)p.hidden=isTableSettings(p)?false:hiddenPanels.has(p)||(!settingsOpen&&!detached.has(p));
  emptyDock.hidden=panelOrder.some(p=>!detached.has(p)&&!p.hidden&&!p.matches('.registry-launcher-active,.registry-unavailable'));dock.hidden=!dockVisible();frame.hidden=dock.hidden;
  for(const p of panelOrder){const hide=p.querySelector('.panelHide');const label=isTableSettings(p)?uiText("ui.148"):uiText("ui.149");hide.title=label;hide.setAttribute('aria-label',label);}
  for(const [p,box] of detached)box.hidden=isTableSettings(p)?!hooks.isRegistrySettingsOpen()||tableSettingsSuspended:!settingsOpen||p.hidden||p.matches('.registry-launcher-active,.registry-unavailable');
  hooks.onTableVisibility?.(hooks.isRegistrySettingsOpen()&&!tableSettingsSuspended);
  const active=dockVisible();
  b.setAttribute('aria-controls','graphSettingsDock');b.setAttribute('aria-expanded',String(active));
  const label=active?uiText("ui.144"):uiText("ui.150");b.setAttribute('aria-label',label);b.title=label;b.classList.toggle('active',active);scheduleDock();
 }
 function panel(id,title,open=false){
  const p=$('panelTemplate').content.firstElementChild.cloneNode(true);p.dataset.panel=id;p.open=open;p.querySelector('.panelTitle').textContent=title;panels[id]=p;
  panelOrder.push(p);settingsDock().insertBefore(p,emptyDock);dockObserver.observe(panelHeader(p));p.addEventListener('toggle',()=>{syncPanelToggle(p);scheduleDock();changed();});installPanelDragging(p);return p.querySelector('.content');
 }
 function snapshot(){
  const d=mainFloat.getRect();return {dock:{position:d&&d.x!=null?{x:d.x,y:d.y}:null,width:d?.width??null,height:d?.height??null,order:panelOrder.map(p=>p.dataset.panel)},panels:Object.fromEntries(panelOrder.map(p=>{
   const g=detachedFloats.get(p)?.getRect()??detachedGeometry.get(p);return [p.dataset.panel,{expanded:p.open,container:g?'canvas':'dock',position:g?{x:g.x,y:g.y}:null,width:g?.width??null,height:g?.height??detachedHeights.get(p)??null}];
  }))};
 }
 function restore(config){
  // Restore structure first, then expansion; never open a dock as a side effect.
  mainFloat.setRect(config.dock.position?{...config.dock.position,width:config.dock.width,height:config.dock.height}:config.dock.width||config.dock.height?{x:null,y:null,width:config.dock.width,height:config.dock.height}:null);
  for(const p of panelOrder){if(detached.has(p))insertDockPanel(p,null,true);detachedHeights.delete(p);hiddenPanels.delete(p);}
  panelOrder.splice(0,panelOrder.length,...config.dock.order.map(id=>panels[id]).filter(Boolean));
  for(const p of panelOrder)settingsDock().insertBefore(p,emptyDock);
  for(const p of panelOrder){const a=config.panels[p.dataset.panel];if(!a)continue;setPanelExpanded(p,a.expanded);if(a.container==='canvas'&&a.position){if(a.height!==null)detachedHeights.set(p,a.height);detachPanel(p,a.position.x,a.position.y,a.width);}}
  syncSettingsDocks();scheduleDock();
 }
return {
 snapshot,restore,setPanelExpanded,positionDockAt,raiseDock:()=>mainFloat.raise(),revealDock:()=>mainFloat.reveal(),
 panels, overlay, panel, panelHeader, panelScroll, scheduleDock, relayoutDockHeight,
 revealPanel, collapsePanel, closeSettingsDock, openSettingsDock, insertDockPanel,
 hidePanelToMenu, detachPanel, syncSettingsDocks, dockVisible,
 isTableSettings,
 isDetached: p => detached.has(p), getDetached: p => detached.get(p),
 resetDetachedHeight: p => {detachedHeights.delete(p);detachedFloats.get(p)?.reset();},
 showPanel: p => {hiddenPanels.delete(p);p.hidden=false;},
 showTableSettings: () => {tableSettingsSuspended=false;},
 raiseDetached: p => detachedFloats.get(p)?.raise(),
 isTableSettingsSuspended: () => tableSettingsSuspended
};
}
