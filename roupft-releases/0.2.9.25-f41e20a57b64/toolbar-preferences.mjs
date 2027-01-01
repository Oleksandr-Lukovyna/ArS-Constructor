import {uiText,onLanguageChange,translateText} from './ui-text.mjs?v=20261231-prep';
// Toolbar preferences are independent of graph and registry geometry.
export const TOOLBAR_KEY='ars.roupft.toolbar.v1';
export const OPTIONAL_ACTIONS=Object.freeze([
 ['viewModeToggle',uiText("ui.375")],
 ['graphSearchToggle',uiText("ui.376")],
 ['graphPathToggle',uiText("ui.377")],
 ['graphExplorerToggle',uiText("ui.378")],
 ['graphTemporalToggle',uiText("ui.281")],
 ['themeToggle',uiText("ui.379")],
 ['exportImage',uiText("ui.211")],
 ['fullscreenToggle',uiText("ui.380")],
 ['fit',uiText("ui.381")],
 ['restart',uiText("ui.382")],
 ['transportToggle',uiText("ui.383")],
]);
export let POSITIONS=Object.freeze({
 tl:uiText("ui.240"),tc:uiText("ui.384"),tr:uiText("ui.239"),
 ml:uiText("ui.385"),mr:uiText("ui.386"),
 bl:uiText("ui.242"),bc:uiText("ui.387"),br:uiText("ui.241"),
});
const VALID_POSITIONS=new Set(Object.keys(POSITIONS));
onLanguageChange((language,previous)=>{
 for(const action of OPTIONAL_ACTIONS)action[1]=translateText(action[1],previous,language);
 POSITIONS=Object.freeze(Object.fromEntries(Object.entries(POSITIONS).map(([k,v])=>[k,translateText(v,previous,language)])));
});
export const STATS_POSITIONS=Object.freeze(['tl','tc','tr','bl','bc','br']);
export function normalizeStatsPosition(position){return STATS_POSITIONS.includes(position)?position:position==='mr'?'tr':'tl';}
const CORNERS=new Set(['tl','tr','bl','br']);
export function isCornerPosition(position){return CORNERS.has(position);}
export function preferredOrientation(position,fallback='h'){
 if(position==='tc'||position==='bc')return 'h';
 if(position==='ml'||position==='mr')return 'v';
 return fallback==='v'?'v':'h';
}
export function normalizeToolbar(raw,legacyTable=false){
 const r=raw&&typeof raw==='object'?raw:{};
 const position=VALID_POSITIONS.has(r.position)?r.position:'tr';
 const orientation=preferredOrientation(position,r.orientation==='v'?'v':'h');
 const menu=OPTIONAL_ACTIONS.map(([id])=>id).filter(id=>Array.isArray(r.menu)?r.menu.includes(id):id==='viewModeToggle'&&legacyTable);
 return {position,orientation,icons:r.icons==='slash'?'slash':'dynamic',menu,statsMode:['independent','under','side'].includes(r.statsMode)?r.statsMode:'independent',statsPosition:normalizeStatsPosition(r.statsPosition),settingsHidden:r.settingsHidden===true,buttonSize:Number.isFinite(r.buttonSize)?Math.round(Math.min(56,Math.max(26,r.buttonSize))):34};
}
export function loadToolbar(storage,legacyTable){
 try{return normalizeToolbar(JSON.parse(storage().getItem(TOOLBAR_KEY)||'null'),legacyTable);}catch{return normalizeToolbar(null,legacyTable);}
}
export function saveToolbar(storage,value){try{storage().setItem(TOOLBAR_KEY,JSON.stringify(normalizeToolbar(value)));}catch{}}
export function selectSector(config,position){
 const current=normalizeToolbar(config);
 if(!VALID_POSITIONS.has(position))return current;
 if(isCornerPosition(position)){
  const nextOrientation=current.position===position
   ?preferredOrientation(position,current.orientation==='v'?'h':'v')
   :preferredOrientation(position,current.orientation);
  return normalizeToolbar({...current,position,orientation:nextOrientation});
 }
 return normalizeToolbar({...current,position,orientation:preferredOrientation(position,current.orientation)});
}

// Shared geometry for the actual toolbar and its miniature, in viewport CSS pixels.
export function toolbarLayout(items,width,height,position,orientation,gap=5){
 const vertical=orientation==='v',margin=12;
 const top=margin;
 const maxMain=Math.max(1,(vertical?height-top-margin:width-2*margin));
 let lines=[],line=[],main=0,cross=0;
 for(const item of items){
  const m=vertical?item.height:item.width,c=vertical?item.width:item.height;
  if(line.length&&main+gap+m>maxMain){lines.push({line,main,cross});line=[];main=0;cross=0;}
  const offset=main+(line.length?gap:0);line.push({...item,offset,m,c});main=offset+m;cross=Math.max(cross,c);
 }
 if(line.length)lines.push({line,main,cross});
 const max=Math.max(0,...lines.map(l=>l.main)),total=lines.reduce((a,l)=>a+l.cross,0)+Math.max(0,lines.length-1)*gap;
 const w=vertical?total:max,h=vertical?max:total;
 const x=Math.max(0,Math.min(width-w,position.endsWith('l')?margin:position.endsWith('r')?width-w-margin:(width-w)/2));
 const y=Math.max(0,Math.min(height-h,position.startsWith('t')?top:position.startsWith('b')?height-h-margin:(height-h)/2));
 const placed=[];let offset=0;
 for(const l of lines){for(const i of l.line){const crossOffset=offset+(l.cross-i.c)/2;placed.push({...i,x:vertical?crossOffset:i.offset,y:vertical?i.offset:crossOffset});}offset+=l.cross+gap;}
 return {x,y,width:w,height:h,items:placed};
}

// Position horizontal status text independently, or keep it attached to the toolbar.
// Both parts use the same viewport coordinate system and never overlap if space permits.
export function toolbarAndStatsLayout(items,width,height,config,statsSize){
 const margin=12,gap=8;
 const bar=toolbarLayout(items,width,height,config.position,config.orientation);
 const sw=Math.min(statsSize.width,Math.max(1,width-2*margin)),sh=statsSize.height;
 const clamp=(v,lo,hi)=>Math.max(lo,Math.min(Math.max(lo,hi),v));
 const padding=space=>Math.min(margin,Math.max(0,space)/2);
 const stat=(x,y)=>({x:clamp(x,0,width-sw),y:clamp(y,0,height-sh),width:sw,height:sh});
 const hits=(a,b)=>a.x<b.x+b.width+gap&&a.x+a.width+gap>b.x&&a.y<b.y+b.height+gap&&a.y+a.height+gap>b.y;
 const anchor=pos=>stat(pos.endsWith('l')?margin:pos.endsWith('r')?width-sw-margin:(width-sw)/2,pos.startsWith('t')?margin:pos.startsWith('b')?height-sh-margin:(height-sh)/2);
 const alignX=()=>config.position.endsWith('l')?bar.x:config.position.endsWith('r')?bar.x+bar.width-sw:bar.x+(bar.width-sw)/2;
 function under(){
  if(bar.height+gap+sh<=height){bar.y=clamp(bar.y,padding(height-bar.height-gap-sh),height-bar.height-gap-sh-padding(height-bar.height-gap-sh));return stat(alignX(),bar.y+bar.height+gap);}
  return independent();
 }
 function side(){
  if(bar.width+gap+sw>width)return under();
  const right=bar.x+bar.width+gap+sw<=width-margin;
  const left=bar.x-gap-sw>=margin;
  const toRight=right||(!left&&!config.position.endsWith('r'));
  if(toRight){bar.x=clamp(bar.x,padding(width-bar.width-gap-sw),width-bar.width-gap-sw-padding(width-bar.width-gap-sw));return stat(bar.x+bar.width+gap,bar.y+(bar.height-sh)/2);}
  bar.x=clamp(bar.x,sw+gap+padding(width-bar.width-gap-sw),width-bar.width-padding(width-bar.width-gap-sw));return stat(bar.x-gap-sw,bar.y+(bar.height-sh)/2);
 }
 function independent(){
  const preferred=anchor(normalizeStatsPosition(config.statsPosition));
  if(!hits(bar,preferred))return preferred;
  // First try adjacent locations, then other anchors. Preserve the chosen preference.
  const candidates=[stat(bar.x-sw-gap,preferred.y),stat(bar.x+bar.width+gap,preferred.y),...STATS_POSITIONS.map(anchor)];
  const available=candidates.filter(a=>!hits(bar,a));
  available.sort((a,b)=>Math.hypot(a.x-preferred.x,a.y-preferred.y)-Math.hypot(b.x-preferred.x,b.y-preferred.y));
  return available[0]??preferred;
 }
 const stats=!items.length?anchor(normalizeStatsPosition(config.statsPosition)):config.statsMode==='under'?under():config.statsMode==='side'?side():independent();
 return {bar,stats};
}
