import {UI_LANGUAGE,onLanguageChange} from './ui-text.mjs?v=20261231-prep';
import {chapters} from './guide-text.mjs?v=20270101-guide-personalization';

const KEY='ars.roupft.guide.v1', GUIDE_REVISION=3;
// Keep completion and the semantic position of guides started before the reorder.
export function restoreGuideStep(saved,length){
 if(saved.finished&&saved.revision!==GUIDE_REVISION)return length-1;
 if(!Number.isInteger(saved.at))return 0;
 const legacy=[0,7,8,4,4,5,6,1,12,13,3,2];
 const index=saved.revision>=2?saved.at:(saved.at>=12?saved.at+5:legacy[saved.at]??0);
 return Math.min(length-1,Math.max(0,index));
}
const flat=chapters.flatMap((c,chapter)=>c.steps.map((step,index)=>({chapter,index,step})));
const glyphs={
 contents:'<path d="M8 5h11M8 12h11M8 19h11M4 5h.01M4 12h.01M4 19h.01"/>',
 down:'<path d="m6 9 6 6 6-6"/>',up:'<path d="m6 15 6-6 6 6"/>',
 dock:'<path d="M10 5 4 11l6 6M4 11h10a5 5 0 0 1 5 5v2"/>',
 minus:'<path d="M5 12h14"/>'
};
const svg=(key,heavy=false)=>'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="'+(heavy?2.9:1.7)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+glyphs[key]+'</svg>';
const $=id=>document.getElementById(id);
const make=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;};
const tr=(uk,en)=>UI_LANGUAGE==='en'?en:uk;
const panel=id=>'[data-panel="'+id+'"]';
const selectors={
 nodeLabels:panel('nodes')+' [data-guide-control="nodeLabels"]',
 edgeLabels:panel('edges')+' [data-guide-control="edgeLabels"]',
 weightedEdges:panel('edges')+' [data-guide-control="weightedEdges"]',
 nodeSize:panel('nodes')+' [data-guide-control="nodeScale"]',edgeSize:panel('edges')+' [data-guide-control="edgeWidth"]',
 speed:panel('layout')+' [data-guide-control="speed"]',zoom:panel('layout')+' [data-guide-control="zoom"]',searchInput:'#graphSearchPanel input',
 columnControl:'#columnMenu input[type=checkbox]',sampleRows:'#tableWrap tbody td[data-column="__row__"]',
 relationControl:'#registryRelations .relation-add',buildBtn:'#restart',findPath:'#graphPathPanel [data-path-find]',
 yearControl:'#graphTemporalPanel [data-temporal-year]',
 gearHidden:'#toolbarSettingsHidden',toolbarPlacement:'.toolbar-position-selector',toolbarFunction:'.toolbar-location-grid',parkDock:'.dock-drag-rail' 
};
const fallback={nodeLabels:'settingsToggle',edgeLabels:'settingsToggle',weightedEdges:'settingsToggle',zoom:'settingsToggle',nodeSize:'settingsToggle',edgeSize:'settingsToggle',speed:'settingsToggle',searchInput:'graphSearchToggle',columnControl:'tableOptionsToggle',sampleRows:'viewModeToggle',relationControl:'settingsToggle',findPath:'graphPathToggle',yearControl:'graphTemporalToggle',gearHidden:'settingsToggle',toolbarPlacement:'settingsToggle',toolbarFunction:'settingsToggle',parkDock:'settingsToggle'};
const isVisible=e=>!!(e&&e.getClientRects().length&&!e.closest('[hidden]')&&getComputedStyle(e).visibility!=='hidden');
export function installGuide({host,setLanguage,getView,openInterface}){
 if($('arsGuide'))return;
 let saved={};try{saved=JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch{}
 let at=restoreGuideStep(saved,flat.length);
 let finished=!!saved.finished,hidden=!!saved.finished||!!saved.hidden,collapsed=!!saved.collapsed,contents=saved.contents!==false,docked=!!saved.docked;
 let pos=saved.pos&&Number.isFinite(saved.pos.x)&&Number.isFinite(saved.pos.y)?saved.pos:null;
 let frame=0,drag=null,lastTick=-Infinity,lit=null;
 const store=()=>{try{localStorage.setItem(KEY,JSON.stringify({revision:GUIDE_REVISION,at,finished,hidden,collapsed,contents,docked,pos}));}catch{}};
 const box=make('section','ars-guide');box.id='arsGuide';box.hidden=hidden;box.setAttribute('role','region');
 const head=make('div','ars-guide-head'),name=make('strong','ars-guide-title'),tools=make('div','ars-guide-tools');
 const b=(cls,fn)=>{const x=make('button',cls);x.type='button';x.addEventListener('click',fn);return x;};
 const toc=b('ars-guide-icon',()=>{contents=!contents;render();});
 const language=b('ars-guide-language',()=>setLanguage(UI_LANGUAGE==='uk'?'en':'uk'));
 const move=b('ars-guide-icon',()=>returnToDock());
 const minus=b('ars-guide-icon',()=>{hidden=true;render();});
 const collapse=b('ars-guide-icon',()=>{collapsed=!collapsed;render();});
 tools.append(toc,language,move,minus,collapse);head.append(name,tools);
 const body=make('div','ars-guide-body'),list=make('div','ars-guide-toc'),progress=make('div','ars-guide-progress'),progressLabel=make('div','ars-guide-progress-label'),line=make('div','ars-guide-progress-line'),bar=make('span');
 line.append(bar);progress.append(progressLabel,line);
 const title=make('h3','ars-guide-step-title'),description=make('p','ars-guide-description'),intro=make('div','ars-guide-intro'),nav=make('div','ars-guide-nav');
 title.setAttribute('aria-live','polite');const previous=b('',()=>go(finished?at:Math.max(0,at-1))),next=b('',()=>advance());
 nav.append(previous,next);body.append(list,progress,title,description,intro,nav);box.append(head,body);
 const controls=make('div','ars-guide-settings'),slot=make('div','ars-guide-slot');
 // Opening from settings reveals the guide in its native slot; detaching
 // is a pointer gesture on the heading, just like the other dock blocks.
 function revealDocked(){
  docked=true;hidden=false;collapsed=false;mount();render();
  requestAnimationFrame(()=>{if(docked&&!hidden)box.scrollIntoView({block:'nearest'});});
 }
 const resume=b('',revealDocked);
 const reset=b('',()=>{
  finished=false;at=0;
  if(hidden)revealDocked();
  else{collapsed=false;render();}
 });
 controls.append(resume,reset);host.prepend(controls,slot);
 // The CSS animation owns the complete pulse; updating geometry must not reset it.
 function setLit(next){
  if(next===lit)return;
  if(lit)lit.removeAttribute('data-ars-guide-lit');
  lit=next;
  if(lit)lit.setAttribute('data-ars-guide-lit','');
 }
 function returnToDock(){
  if(docked)return;
  docked=true;openInterface();mount();
  if(flat[at].step[0]==='guideDock'&&!hidden&&!collapsed&&!finished)advance();else render();
  requestAnimationFrame(()=>{if(!hidden)box.scrollIntoView({block:'nearest'});});
 }
 function mount(){
  box.classList.toggle('is-docked',docked);
  (docked?slot:document.body).append(box);
  if(!docked){if(pos){box.style.left=pos.x+'px';box.style.top=pos.y+'px';}else{box.style.left='16px';box.style.top='72px';}}
 }
 function tooltip(button,label){button.title=label;button.setAttribute('aria-label',label);}
 function go(n){at=n;finished=false;render();}
 function advance(){
  if(!finished&&at+1<flat.length){go(at+1);return;}
  // One action completes and hides the guide; render() persists both flags.
  finished=true;hidden=true;render();
 }
 function actualAction(id){
  const source=$(id);if(isVisible(source)&&source.dataset.location!=='menu')return source;
  const proxy=document.querySelector('[data-action="'+id+'"]');if(isVisible(proxy))return proxy;
  return null;
 }
 function target(){
  if(hidden||collapsed||finished||!isVisible(box))return null;
  const {step,chapter}=flat[at],id=step[1];
  if(id==='guide')return null;
  if(id==='guideDock')return docked?null:move;
  if(id==='guideUndock')return docked?head:null;
  if(id==='settingsToggle'&&chapter===11){const p=document.querySelector(panel('interface-settings')+' > summary');if(isVisible(p))return p;}
  if(id==='settingsToggle'&&chapter===6){const p=document.querySelector(panel('schema')+' > summary');if(isVisible(p))return p;}
  const controlPanels={nodeSize:'nodes',nodeLabels:'nodes',edgeSize:'edges',edgeLabels:'edges',weightedEdges:'edges',speed:'layout',zoom:'layout',gearHidden:'interface-settings',toolbarPlacement:'interface-settings',toolbarFunction:'interface-settings'};
  if(controlPanels[id]){
   const e=document.querySelector(selectors[id]);if(isVisible(e))return e.matches('input[type="checkbox"]')?e.closest('label')||e:e;
   const p=document.querySelector(panel(controlPanels[id])+' > summary');if(isVisible(p))return p;
  }
  const candidate=selectors[id]?[...document.querySelectorAll(selectors[id])].find(isVisible):actualAction(id);
  if(candidate)return candidate;
  return actualAction(fallback[id]||'settingsToggle')||actualAction('settingsToggle');
 }
 function tick(now){
  frame=0;
  if(hidden||collapsed||finished){setLit(null);return;}
  // Recheck target position every 65 ms; CSS handles the illumination.
  if(now-lastTick>=65){
   lastTick=now;
   const e=target();let visibleTarget=null;
   if(e){
    const r=e.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
    const front=document.elementFromPoint(cx,cy);
    if(r.width&&r.height&&cx>=0&&cy>=0&&cx<=innerWidth&&cy<=innerHeight&&(front===e||e.contains(front)||front?.contains(e)))visibleTarget=e;
   }
   setLit(visibleTarget);
  }
  frame=requestAnimationFrame(tick);
 }
 function clamp(){
  if(docked||hidden)return;const r=box.getBoundingClientRect();
  pos={x:Math.max(6,Math.min(innerWidth-r.width-6,r.left)),y:Math.max(6,Math.min(innerHeight-r.height-6,r.top))};
  box.style.left=pos.x+'px';box.style.top=pos.y+'px';
 }
 function render(){
  name.textContent=tr('Інструкція користувача','User guide');box.setAttribute('aria-label',name.textContent);
  box.hidden=hidden;box.classList.toggle('is-collapsed',collapsed);body.hidden=collapsed;
  toc.innerHTML=svg('contents',contents&&!collapsed);toc.setAttribute('aria-expanded',String(contents&&!collapsed));tooltip(toc,contents?tr('Приховати зміст','Hide contents'):tr('Показати зміст','Show contents'));
  const paired=document.documentElement.dataset.toolbarIcons==='slash';
  language.classList.toggle('paired',paired);
  if(paired){const uk=make('span',UI_LANGUAGE==='uk'?'current':'','УКР'),en=make('span',UI_LANGUAGE==='en'?'current':'','ENG');language.replaceChildren(uk,document.createTextNode(' / '),en);}
  else language.textContent=UI_LANGUAGE==='uk'?'ENG':'УКР';
  tooltip(language,UI_LANGUAGE==='uk'?'English — перемкнути мову Атласу':'Українська — switch Atlas language');
  move.hidden=docked;move.innerHTML=svg('dock');tooltip(move,tr('Повернути до налаштувань інтерфейсу','Return to interface settings'));
  minus.innerHTML=svg('minus');tooltip(minus,tr('Приховати інструкцію','Hide guide'));
  collapse.innerHTML=svg(collapsed?'down':'up');collapse.setAttribute('aria-expanded',String(!collapsed));tooltip(collapse,collapsed?tr('Розгорнути інструкцію','Expand guide'):tr('Згорнути інструкцію','Collapse guide'));
  head.style.cursor='grab';
  head.title=tr('Перетягнути інструкцію за заголовок','Drag the guide by its heading');
  resume.hidden=!hidden;resume.textContent=tr('Відкрити інструкцію','Open guide');reset.textContent=tr('Почати інструкцію заново','Restart guide');
  const {chapter,index,step}=flat[at],lang=UI_LANGUAGE==='en'?1:0;
  const oldScroll=list.scrollTop;list.hidden=!contents;list.replaceChildren(...chapters.map((c,i)=>{
   const entry=b('ars-guide-toc-entry',()=>go(flat.findIndex(f=>f.chapter===i)));
   entry.textContent=(i+1)+'. '+c.title[lang];if(i===chapter){entry.classList.add('current');entry.setAttribute('aria-current','step');}return entry;
  }));list.scrollTop=oldScroll;
  if(contents&&!collapsed){const e=list.querySelector('.current');if(e){if(e.offsetTop<list.scrollTop)list.scrollTop=e.offsetTop;else if(e.offsetTop+e.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=e.offsetTop+e.offsetHeight-list.clientHeight;}}
  progressLabel.textContent=tr('Розділ ','Section ')+(chapter+1)+' / '+chapters.length+' · '+tr('Крок ','Step ')+(at+1)+' / '+flat.length;
  bar.style.width=(100*(finished?flat.length:at+1)/flat.length)+'%';
  title.textContent=finished?tr('Інструкцію завершено','Guide complete'):step[2+lang];
  description.textContent=finished?tr('Тепер можете самостійно досліджувати Атлас. Інструкцію можна знову відкрити в налаштуваннях інтерфейсу.','Explore the Atlas freely. You can reopen the guide in interface settings.'):step[4+lang];
  if(at===0&&!finished){
   intro.hidden=false;intro.replaceChildren(...[
    [svg('contents'),tr('Зміст: перехід до будь-якого розділу.','Contents: jump to any section.')],
    [language.textContent,tr('Мова: змінює мову всього інтерфейсу та інструкції.','Language: changes both the interface and guide.')],
    ...(!docked?[[svg('dock'),tr('Повернути до налаштувань. Щоб витягнути інструкцію з дока, перетягніть її за заголовок на полотно.','Return to settings. To detach the guide, drag its heading from the dock onto the canvas.')]]:[]),
    [svg('minus'),tr('Приховати. Відкрийте її знову в налаштуваннях інтерфейсу, а потім перетягніть за заголовок на полотно.','Hide. Reopen it in Interface settings, then drag its heading onto the canvas.')],
    [svg('down'),tr('Згорнути або розгорнути блок, залишивши заголовок видимим.','Collapse or expand the guide while keeping its header visible.')]
   ].map(([icon,copy])=>{const row=make('div','ars-guide-intro-row'),ic=make('span');ic.innerHTML=icon;row.append(ic,make('span','',copy));return row;}));
  }else intro.hidden=true;
  previous.disabled=at===0&&!finished;previous.textContent=tr('‹ Назад','‹ Back');
  next.textContent=finished?tr('Приховати','Hide'):at===flat.length-1?tr('Завершити','Finish'):tr('Далі ›','Next ›');
  clamp();store();if(frame)cancelAnimationFrame(frame);frame=0;lastTick=-Infinity;if(!hidden&&!collapsed&&!finished)frame=requestAnimationFrame(tick);else setLit(null);
 }
 // Follow the user's real actions; programmatic clicks and unrelated actions are ignored.
 function observe(e){
  if(!e.isTrusted||hidden||collapsed||finished||!isVisible(box)||box.contains(e.target))return;
  const {step,chapter}=flat[at],action=step[0],id=step[1],index=at;
  const source=e.target.closest('button'),buttonId=source?.dataset.action||source?.id||'';
  const matches=selector=>!!e.target.closest(selector);
  let pass=false,verify=()=>true;
  if(e.type==='click'&&buttonId){
   if(id===buttonId){
    if(action==='start'||action==='pause')verify=()=>$('transportToggle').dataset.state===(action==='start'?'running':'paused');
    if(action==='fitOn'||action==='fitOff')verify=()=>$('fit').getAttribute('aria-pressed')===String(action==='fitOn');
    if(action==='registry'||action==='graph')verify=()=>getView()===(action==='registry'?'table':'graph');
    
    if(['search','explorer','paths','temporal'].includes(action))verify=()=>$(id).getAttribute('aria-expanded')==='true';
    pass=!source.disabled&&(action!=='refresh'||$('restart').dataset.mode==='refresh');
   }
   if(action==='build'&&buttonId==='restart'&&$('restart').dataset.mode==='build')pass=!source.disabled;
   if(action==='findPath'&&matches('[data-path-find]'))pass=!source.disabled;
  }
  if(e.type==='click'&&action==='record'&&(matches('[data-guide-action="applyFilter"]')||matches(selectors.sampleRows)))pass=true;
  if(e.type==='click'&&action==='findPath'&&matches('[data-path-find]'))pass=!!source&&!source.disabled;
  if(e.type==='click'&&action==='relation'&&matches('.relation-draft button[type=submit]')&&!source?.disabled)pass=true;
  if(e.type==='change'&&action==='column'&&matches('#columnMenu input[type=checkbox]'))pass=true;
  if(e.type==='change'&&action==='gearHidden'&&matches(selectors.gearHidden))pass=true;
  if(e.type==='click'&&action==='toolbarPlacement'&&matches('.toolbar-position-selector [data-position]'))pass=true;
  if(e.type==='change'&&action==='toolbarFunction'&&matches('.toolbar-location-grid input[type=radio]'))pass=true;
  if(e.type==='change'&&['nodeLabels','edgeLabels','weightedEdges'].includes(action)&&matches(selectors[action]))pass=true;
  const control={nodeScale:'nodeSize',edgeWidth:'edgeSize',speed:'speed',year:'yearControl',searchValue:'searchInput'}[action];
  if(control&&['input','change'].includes(e.type)&&matches(selectors[control]))pass=action!=='searchValue'||!!e.target.value.trim();
  if(action==='zoom'&&((e.type==='wheel'&&matches('#graph')&&e.deltaY)||(['input','change'].includes(e.type)&&matches('[data-guide-control="zoom"]'))))pass=true;
  if(pass)setTimeout(()=>{if(at===index&&!hidden&&!collapsed&&verify())advance();},0);
 }
 for(const type of ['click','change','input','wheel'])document.addEventListener(type,observe,{capture:true,passive:type==='wheel'});
 const preventSelection=e=>e.preventDefault();
 const dragContainer=()=>host.closest('.detached-panel')||host.closest('.dock-frame')||host.closest('#graphSettingsDock')||host;
 const within=(r,e)=>e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
 function returnTarget(e){
  const container=dragContainer();
  return isVisible(container)&&within(container.getBoundingClientRect(),e)?container:null;
 }
 head.addEventListener('pointerdown',e=>{
  if(hidden||drag||e.isPrimary===false||e.button!==0||e.target.closest('button,input,select,textarea,a'))return;
  const r=box.getBoundingClientRect();
  drag={id:e.pointerId,startX:e.clientX,startY:e.clientY,x:e.clientX-r.left,y:e.clientY-r.top,width:r.width,fromDock:docked,moved:false,ghost:null,container:docked?dragContainer():null,drop:null};
  head.setPointerCapture(e.pointerId);e.preventDefault();e.stopPropagation();
  document.addEventListener('selectstart',preventSelection,true);
 });
 head.addEventListener('pointermove',e=>{
  const d=drag;if(d?.id!==e.pointerId)return;
  if(!d.moved&&Math.hypot(e.clientX-d.startX,e.clientY-d.startY)<5)return;
  e.preventDefault();
  if(!d.moved){
   d.moved=true;head.classList.add('dragging');document.documentElement.classList.add('ars-panel-dragging');
   document.getSelection()?.removeAllRanges();
   if(d.fromDock){
    d.ghost=make('div','panel-drag-ghost',name.textContent);
    d.ghost.style.width=d.width+'px';d.ghost.style.zIndex='2001';document.body.append(d.ghost);
   }
  }
  const x=e.clientX-d.x,y=e.clientY-d.y;
  if(d.ghost){d.ghost.style.left=x+'px';d.ghost.style.top=y+'px';}
  else{
   box.style.left=x+'px';box.style.top=y+'px';clamp();
   const drop=returnTarget(e);
   if(drop!==d.drop){d.drop?.removeAttribute('data-ars-guide-drop');d.drop=drop;drop?.setAttribute('data-ars-guide-drop','');}
  }
 });
 function finishDrag(e,cancel=false){
  const d=drag;if(d?.id!==e.pointerId)return;
  drag=null;d.ghost?.remove();d.drop?.removeAttribute('data-ars-guide-drop');head.classList.remove('dragging');
  document.documentElement.classList.remove('ars-panel-dragging');
  document.removeEventListener('selectstart',preventSelection,true);
  if(head.hasPointerCapture(d.id))head.releasePointerCapture(d.id);
  if(!cancel&&d.moved&&d.fromDock){
   const r=d.container.getBoundingClientRect();
   // A drop within the settings dock leaves the guide in its native slot.
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){
    docked=false;pos={x:e.clientX-d.x,y:e.clientY-d.y};mount();
    // Do not hide the guide automatically on the final exercise; Finish remains explicit.
    render();return;
   }
  }
  if(!cancel&&d.moved&&!d.fromDock&&returnTarget(e)){returnToDock();return;}
  store();
 }
 head.addEventListener('pointerup',e=>finishDrag(e));
 head.addEventListener('pointercancel',e=>finishDrag(e,true));
 head.addEventListener('lostpointercapture',e=>finishDrag(e,true));
 window.addEventListener('resize',()=>{clamp();store();});
 onLanguageChange(render);
 new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['data-toolbar-icons']});
 mount();render();
}
