import {normalizeFloating} from './floating-panel.mjs?v=20261207-02919';
// Versioned, validated UI configuration. No DOM, graph, or server dependency.
export const UI_KEY='ars.roupft.interface.v1';
export const PANEL_IDS=['registry-launcher','registry-actions','schema','nodes','edges','layout','interface-settings','additional-functions'];
export const SECTION_IDS=['columns','cells','interface','node','edge'];
const HOSTS=['schema','nodes','edges','layout'];
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)?x:{};
const bounded=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)?Math.min(max,Math.max(min,x)):null;
const point=x=>{const p=obj(x),a=bounded(p.x,0,100000),b=bounded(p.y,0,100000);return a===null||b===null?null:{x:a,y:b};};
export function normalizeUI(raw){
 const r=raw?.version===1?obj(raw):{},d=obj(r.dock),p=obj(r.panels),s=obj(r.sections),loc=obj(r.colors);
 const order=[...new Set((Array.isArray(d.order)?d.order:[]).filter(x=>PANEL_IDS.includes(x)))];
 for(const id of PANEL_IDS)if(!order.includes(id))order.push(id);
 const panels={};
 for(const id of PANEL_IDS){const a=obj(p[id]),position=point(a.position),detached=a.container==='canvas'&&!!position;
  panels[id]={expanded:id!=='registry-launcher'&&a.expanded===true,container:detached?'canvas':'dock',position:detached?position:null,width:detached?bounded(a.width,120,2000):null,height:detached?bounded(a.height,1,10000):null};
 }
 return {version:1,floating:normalizeFloating(r.floating),dock:{position:point(d.position),width:bounded(d.width,120,10000),height:bounded(d.height,1,10000),order},panels,sections:Object.fromEntries(SECTION_IDS.map(id=>[id,s[id]===true])),colors:{node:HOSTS.includes(loc.node)?loc.node:'nodes',edge:HOSTS.includes(loc.edge)?loc.edge:'edges'},registryAnchored:r.registryAnchored!==false,tableSize:{width:bounded(r.tableSize?.width,1,10000),height:bounded(r.tableSize?.height,1,10000)},bibliographySize:{width:bounded(r.bibliographySize?.width,1,10000),height:bounded(r.bibliographySize?.height,1,10000)},pageSize:[10,200,500,1000,0].includes(r.pageSize)?r.pageSize:200};
}
export function loadUI(getStorage){try{return normalizeUI(JSON.parse(getStorage().getItem(UI_KEY)||'null'));}catch{return normalizeUI(null);}}
export function saveUI(getStorage,config){try{getStorage().setItem(UI_KEY,JSON.stringify(normalizeUI(config)));return true;}catch{return false;}}
