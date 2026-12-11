// Search only the built graph, never the registry or the camera viewport.
import {casefold} from './graph-model.mjs';
const fold=value=>casefold(String(value??'').normalize('NFC').trim().replace(/\s+/gu,' '));
const collator=new Intl.Collator('uk',{numeric:true,sensitivity:'base'});
export function createGraphSearch(){
 let entries=[],query='',key='',matches=[],ids=new Set(),index=-1;
 function update(preserve=false){
  const old=preserve?matches[index]?.id:null;key=fold(query);
  matches=key?entries.filter(e=>e.folded.includes(key)).sort((a,b)=>Number(b.folded===key)-Number(a.folded===key)||collator.compare(a.label,b.label)||a.id.localeCompare(b.id)):[];
  ids=new Set(matches.map(e=>e.id));index=matches.length?Math.max(0,matches.findIndex(e=>e.id===old)):-1;
 }
 return {
  setGraph(g){entries=[];g?.forEachNode((id,a)=>{if(!a.hidden&&a.label!=null)entries.push({id,label:String(a.label),folded:fold(a.label)});});update(true);},
  setQuery(value){query=String(value??'');update();},
  step(delta){if(matches.length)index=(index+delta+matches.length)%matches.length;},
  active:()=>!!key,has:id=>ids.has(id),current:()=>matches[index]?.id??null,
  snapshot:()=>({query,count:matches.length,index,current:matches[index]?.id??null,label:matches[index]?.label??'',available:entries.length})
 };
}
