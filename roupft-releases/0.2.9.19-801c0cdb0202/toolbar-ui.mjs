import {OPTIONAL_ACTIONS,POSITIONS,loadToolbar,saveToolbar,normalizeToolbar,selectSector,preferredOrientation,isCornerPosition,toolbarAndStatsLayout,STATS_POSITIONS} from './toolbar-preferences.mjs?v=20261207-02919';
import {svg} from './icons.mjs?v=20261207-02919';
import {el,selectControl} from './ui-controls.mjs?v=20261203-50';

const polygons={
 tl:'0,0 110,0 70,65 0,85',
 tc:'110,0 250,0 290,65 70,65',
 tr:'250,0 360,0 360,85 290,65',
 ml:'0,85 70,65 70,165 0,145',
 mr:'360,85 290,65 290,165 360,145',
 bl:'0,145 70,165 110,230 0,230',
 bc:'70,165 290,165 250,230 110,230',
 br:'290,165 360,145 360,230 250,230',
};

const statsPolygons={tl:'0,0 120,0 120,65 0,65',tc:'120,0 240,0 240,65 120,65',tr:'240,0 360,0 360,65 240,65',bl:'0,165 120,165 120,230 0,230',bc:'120,165 240,165 240,230 120,230',br:'240,165 360,165 360,230 240,230'};

export function installToolbar({host,additional,additionalPanel,legacyTable,onTableLocation=()=>{},onChange=()=>{},onAction=()=>{},getGraphPreview=()=>null}){
 const root=document.documentElement;
 const bar=document.getElementById('toolbarRight'),stats=document.getElementById('toolbarLeft'),surface=document.getElementById('toolbarSurface');
 const buildDetails=document.getElementById('arsBuildDetails'),buildVersion=document.getElementById('arsBuildVersion');
 let config=loadToolbar(()=>localStorage,legacyTable),hover=null,target='buttons';
 const buttons=new Map(OPTIONAL_ACTIONS.map(([id,label])=>[id,{source:document.getElementById(id),label}]));
 const entries=el('div',undefined,'toolbar-menu-actions');
 additional.append(entries);
 const settings=el('div',undefined,'toolbar-preferences');
 host.append(settings);
 const iconSelect=selectControl('Перемкні піктограми',[['dynamic','Динамічні'],['slash','Через слеш']],config.icons,v=>commit({...config,icons:v}));
 settings.append(iconSelect);
 const gear=document.getElementById('settingsToggle');
 const gearInput=el('input');gearInput.type='checkbox';gearInput.id='toolbarSettingsHidden';
 const gearLabel=el('label',undefined,'toolbar-gear-option');gearLabel.append(gearInput,el('span','Приховати піктограму налаштувань'));
 gearInput.onchange=()=>commit({...config,settingsHidden:gearInput.checked});
 const gearHint=el('small','Права кнопка миші / вторинне натискання трекпада відкриває налаштування під курсором, лише коли шестерню приховано.','toolbar-gear-hint');
 settings.append(gearLabel,gearHint);
 const statsSelect=selectControl('Розташування лічильників',[['independent','Незалежно'],['under','Під кнопками'],['side','Збоку від кнопок']],config.statsMode,v=>{if(v!=='independent')target='buttons';hover=null;commit({...config,statsMode:v});});
 statsSelect.querySelector('select').id='toolbarStatsMode';
 const targetSelect=selectControl('Переміщувати',[['buttons','Панель кнопок'],['stats','Лічильники та версію']],target,v=>{target=v;hover=null;draw();});
 targetSelect.querySelector('select').id='toolbarPositionTarget';
 settings.append(statsSelect,targetSelect);

 const selector=svg('svg',{viewBox:'0 0 360 230',class:'toolbar-position-selector',role:'group','aria-label':'Розташування кнопок та лічильників'});
 const scene=svg('g',{'pointer-events':'none'});
 const zones=svg('g');
 const previewButtons=svg('g',{'pointer-events':'none'});
 const background=svg('rect',{width:360,height:230,class:'toolbar-preview-background'});
 const miniature=svg('image',{class:'toolbar-preview-image',preserveAspectRatio:'xMidYMid meet'});scene.append(miniature);
 selector.append(background,scene,zones,previewButtons);
 const positionLabel=el('small',undefined,'toolbar-position-label');
 settings.append(el('div','Розташування на полотні','toolbar-pref-label'),selector,positionLabel);

 for(const [id,shape] of Object.entries(polygons)){
  const z=svg('polygon',{points:shape,tabindex:0,role:'button','data-position':id,'aria-label':POSITIONS[id]});
  z.append(svg('title',{},POSITIONS[id]));
  z.addEventListener('pointerenter',()=>{if(target==='stats'&&!STATS_POSITIONS.includes(id))return;hover=id;draw();});
  z.addEventListener('pointerleave',()=>{hover=null;draw();});
  const activate=()=>{if(target==='stats'&&config.statsMode==='independent'){if(STATS_POSITIONS.includes(id))commit({...config,statsPosition:id});}else commit(selectSector(config,id));};
  z.addEventListener('click',activate);
  z.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activate();}});
  zones.append(z);
 }

 const locations=el('div',undefined,'toolbar-location-grid');
 locations.append(el('span','Функція'),el('span','Полотно'),el('span','Меню'));
 for(const [id,item] of buttons){
  locations.append(el('span',item.label));
  item.radios=[];
  for(const place of ['canvas','menu']){
   const input=el('input');
   input.type='radio';
   input.name=`toolbar-${id}`;
   input.value=place;
   input.setAttribute('aria-label',`${item.label}: ${place==='canvas'?'на полотні':'у меню'}`);
   input.onchange=()=>{if(input.checked)commit({...config,menu:place==='menu'?[...config.menu,id]:config.menu.filter(x=>x!==id)});};
   item.radios.push(input);
   locations.append(input);
  }
  const proxy=el('button',item.label,'toolbar-text-action');
  proxy.type='button';
  proxy.dataset.action=id;
  proxy.onclick=()=>{item.source.click();onAction(id);};
  entries.append(proxy);
  item.proxy=proxy;
 }
 const bulk=el('div',undefined,'toolbar-bulk-actions');
 for(const [label,ids] of [['Усі в меню',OPTIONAL_ACTIONS.map(([id])=>id)],['Усі на полотні',[]]]){const b=el('button',label);b.type='button';b.onclick=()=>commit({...config,menu:ids});bulk.append(b);}
 const count=el('small',undefined,'toolbar-location-count');
 settings.append(el('div','Розміщення функцій','toolbar-pref-label'),bulk,count,locations);

 const active=s=>s.getAttribute('aria-expanded')==='true'||s.getAttribute('aria-checked')==='true'||s.getAttribute('aria-pressed')==='true'||s.classList.contains('active');
 function viewport(){return {width:Math.max(1,surface.clientWidth),height:Math.max(1,surface.clientHeight)};}
 function sources(){return [...bar.querySelectorAll('button')].filter(b=>!config.menu.includes(b.id)&&!b.hidden).map(b=>{const r=b.getBoundingClientRect();return {source:b,width:r.width||34,height:r.height||34};});}
 function layout(preferences=config){const {width,height}=viewport(),r=stats.getBoundingClientRect();return toolbarAndStatsLayout(sources(),width,height,preferences,{width:r.width,height:r.height});}
 function positionBuildDetails(){
  if(!buildDetails||buildDetails.hidden)return;
  const {width,height}=viewport(),r=buildVersion.getBoundingClientRect(),d=buildDetails.getBoundingClientRect();
  const top=r.bottom+4+d.height<=height-8?r.bottom+4:r.top-d.height-4;
  Object.assign(buildDetails.style,{left:`${Math.max(8,Math.min(r.left,width-d.width-8))}px`,top:`${Math.max(8,Math.min(top,height-d.height-8))}px`});
 }
 function positionToolbar(){const {bar:g,stats:t}=layout();Object.assign(bar.style,{left:`${g.x}px`,top:`${g.y}px`,width:`${g.width}px`,height:`${g.height}px`});for(const i of g.items)Object.assign(i.source.style,{left:`${i.x}px`,top:`${i.y}px`});Object.assign(stats.style,{left:`${t.x}px`,top:`${t.y}px`});positionBuildDetails();}
 function refreshPreview(){if(!selector.getClientRects().length||!selector.clientWidth)return;const url=getGraphPreview();if(url)miniature.setAttribute('href',url);else miniature.removeAttribute('href');}
 function syncButtons(){
  for(const [id,{source,proxy,label}] of buttons){
   const inMenu=config.menu.includes(id);
   source.dataset.location=inMenu?'menu':'canvas';
   proxy.hidden=!inMenu;
   proxy.disabled=source.disabled;
   const persistent=!['themeToggle','fullscreenToggle','restart'].includes(id);
   const pressed=persistent&&active(source);
   proxy.classList.toggle('active',pressed);
   if(persistent)proxy.setAttribute('aria-pressed',String(pressed));else proxy.removeAttribute('aria-pressed');
   proxy.textContent=id==='themeToggle'?(root.dataset.arsTheme==='dark'?'Світла тема':'Нічна тема')
    :id==='fullscreenToggle'?(source.getAttribute('aria-pressed')==='true'?'Віконний режим':'Увесь екран')
    :id==='restart'?(source.dataset.mode==='build'?'Побудувати':'Оновити')
    :id==='transportToggle'?(source.getAttribute('aria-label')||'Почати')
    :label;
   proxy.title=source.title;
  }
 }
 function draw(){
  const selectingStats=target==='stats'&&config.statsMode==='independent';
  const position=selectingStats?config.position:(hover||config.position);
  const orientation=preferredOrientation(position,config.orientation);
  const statsPosition=selectingStats?(hover||config.statsPosition):config.statsPosition;
  const selected=selectingStats?config.statsPosition:config.position;
  for(const z of zones.children){
   const id=z.dataset.position,enabled=!selectingStats||STATS_POSITIONS.includes(id);
   z.style.display=enabled?'':'none';z.setAttribute('tabindex',enabled?'0':'-1');z.setAttribute('aria-hidden',String(!enabled));
   if(enabled)z.setAttribute('points',selectingStats?statsPolygons[id]:polygons[id]);
   z.classList.toggle('selected',id===selected);
   z.classList.toggle('hovered',id===hover);
   z.setAttribute('aria-pressed',String(id===selected));
  }
  const {width,height}=viewport();selector.setAttribute('viewBox',`0 0 ${width} ${height}`);background.setAttribute('width',width);background.setAttribute('height',height);zones.setAttribute('transform',`scale(${width/360} ${height/230})`);miniature.setAttribute('width',width);miniature.setAttribute('height',height);
  previewButtons.replaceChildren();const {bar:g,stats:t}=layout({...config,position,orientation,statsPosition}),vertical=orientation==='v';
  for(const i of g.items){const {source,width:w,height:h}=i,xx=g.x+i.x,yy=g.y+i.y;
   const rect=svg('rect',{x:xx,y:yy,width:w,height:h,rx:5,class:'toolbar-preview-button','data-preview-action':source.id});
   if(active(source)&&!['themeToggle','fullscreenToggle'].includes(source.id))rect.classList.add('active');previewButtons.append(rect);
   const originals=[...source.querySelectorAll(':scope > svg')].filter(n=>getComputedStyle(n).display!=='none');
   for(const original of originals){const glyph=original.cloneNode(true),box=original.getBoundingClientRect();
    const children=[...original.querySelectorAll('*')],copies=[...glyph.querySelectorAll('*')];children.forEach((n,j)=>{const st=getComputedStyle(n);if(st.display==='none')copies[j].style.display='none';copies[j].style.opacity=st.opacity;});
    const gw=box.width||20,gh=box.height||20;glyph.removeAttribute('class');glyph.setAttribute('x',xx+(w-gw)/2);glyph.setAttribute('y',yy+(h-gh)/2);glyph.setAttribute('width',gw);glyph.setAttribute('height',gh);glyph.style.color=getComputedStyle(source).color;glyph.style.opacity=source.disabled?'.55':'1';previewButtons.append(glyph);
   }
  }
  const sr=stats.getBoundingClientRect();
  previewButtons.append(svg('rect',{x:t.x,y:t.y,width:t.width,height:t.height,rx:3,class:'toolbar-preview-stats-bg','data-preview-stats':''}));
  for(const id of ['graphStats','arsBuildVersion','recordFocusStatus']){
   const node=document.getElementById(id);if(!node||node.hidden||!node.getClientRects().length)continue;
   const r=node.getBoundingClientRect(),style=getComputedStyle(node),font=parseFloat(style.fontSize)||12;
   const tx=t.x+r.left-sr.left+2,ty=t.y+r.top-sr.top+r.height/2;
   const text=svg('text',{x:tx,y:ty,'font-size':font,'dominant-baseline':'central',class:'toolbar-preview-stats'},node.textContent.trim());
   // Match the actual line's available width, including long status messages.
   const available=Math.max(1,Math.min(r.width-4,t.x+t.width-tx));
   previewButtons.append(text);try{if(text.getComputedTextLength()>available){text.setAttribute('textLength',available);text.setAttribute('lengthAdjust','spacingAndGlyphs');}}catch{}
  }
  positionLabel.textContent=selectingStats?`${POSITIONS[statsPosition]} · Лічильники горизонтально`:isCornerPosition(position)
   ?`${POSITIONS[position]} · ${vertical?'Вертикально':'Горизонтально'} · повторне натискання змінює орієнтацію`
   :`${POSITIONS[position]} · ${vertical?'Вертикально':'Горизонтально'}`;
 }
 function apply(){
  root.dataset.toolbarPosition=config.position;
  root.dataset.toolbarOrientation=config.orientation;
  root.dataset.toolbarIcons=config.icons;
  gear.hidden=config.settingsHidden;gearInput.checked=config.settingsHidden;gearHint.hidden=!config.settingsHidden;
  count.textContent=`На полотні: ${OPTIONAL_ACTIONS.length-config.menu.length} · У меню: ${config.menu.length} (з 11 функцій)`;
  iconSelect.querySelector('select').value=config.icons;
  statsSelect.querySelector('select').value=config.statsMode;
  const targetInput=targetSelect.querySelector('select');targetInput.options[1].disabled=config.statsMode!=='independent';if(config.statsMode!=='independent')target='buttons';targetInput.value=target;
  for(const [id,item] of buttons){
   item.radios[0].checked=!config.menu.includes(id);
   item.radios[1].checked=config.menu.includes(id);
  }
  additionalPanel.classList.toggle('registry-unavailable',!config.menu.length);
  syncButtons();
  positionToolbar();draw();refreshPreview();
  onChange(config);
 }
 function commit(value){
  const before=config.menu.includes('viewModeToggle');
  config=normalizeToolbar(value);
  saveToolbar(()=>localStorage,config);
  if(before!==config.menu.includes('viewModeToggle'))onTableLocation(config.menu.includes('viewModeToggle')?'menu':'canvas');
  apply();
 }
 const observer=new MutationObserver(()=>{syncButtons();positionToolbar();draw();});
 for(const {source} of buttons.values())observer.observe(source,{attributes:true,attributeFilter:['aria-expanded','aria-checked','aria-pressed','class','disabled','title','hidden','aria-label','data-mode','data-state']});
 observer.observe(root,{attributes:true,attributeFilter:['data-ars-theme']});
 window.addEventListener('resize',()=>{positionToolbar();draw();refreshPreview();});
 const previewObserver=new ResizeObserver(()=>{positionToolbar();draw();refreshPreview();});previewObserver.observe(selector);
 const statsObserver=new ResizeObserver(()=>{positionToolbar();draw();});statsObserver.observe(stats);
 const statsChanges=new MutationObserver(()=>{positionToolbar();draw();});statsChanges.observe(stats,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','class']});
 setInterval(refreshPreview,700);
 apply();
 return {
  reset:()=>commit(normalizeToolbar(null)),
  settingsHidden:()=>config.settingsHidden,
  setTableLocation:v=>{
   if(config.menu.includes('viewModeToggle')===(v==='menu'))return;
   const menu=v==='menu'?[...config.menu,'viewModeToggle']:config.menu.filter(x=>x!=='viewModeToggle');
   config=normalizeToolbar({...config,menu});
   saveToolbar(()=>localStorage,config);
   apply();
  },
 };
}
