// Presentation-only selection of source records and cells in the last built graph.
import {clean,casefold,splitValues} from './graph-model.mjs';
const keyOf=(row,column)=>JSON.stringify([row.excelRow,column]);
const same=(a,b)=>casefold(a)===casefold(b);
export function cellMatchesNode(row,column,a){
 if(a.kind==='work'&&a.record_id===`R${row.excelRow}`&&a.sourceColumns?.includes('C')){
  if(column==='C')return !!clean(row.values.C);
  if(column==='E'&&!clean(row.values.C)&&clean(row.values.E)&&a.original_title&&same(clean(row.values.E),a.label))return true;
 }
 return !!a.sourceColumns?.includes(column)&&splitValues(row.values[column],column).some(v=>same(v,a.label));
}
export function createRecordFocus(){
 const entries=new Map();let nodes=new Set(),edges=new Set(),represented=new Set();
 function clear(){entries.clear();nodes.clear();edges.clear();represented.clear();}
 function toggle(row,column=null,extend=false){
  const key=keyOf(row,column),had=entries.has(key),only=entries.size===1;
  if(!extend)entries.clear();
  if(had&&(extend||only))entries.delete(key);else entries.set(key,{row,column});
 }
 function resolve(graph,index){
  nodes=new Set();edges=new Set();represented=new Set();if(!graph||!index)return;
  for(const [key,{row,column}] of entries){
   const ids=index.nodesForRecord(row.excelRow).filter(id=>column===null||cellMatchesNode(row,column,graph.getNodeAttributes(id)));
   const links=column===null?index.edgesForRecord(row.excelRow):[];
   if(ids.length||links.length)represented.add(key);
   for(const id of ids)nodes.add(id);for(const id of links)edges.add(id);
  }
 }
 return {clear,toggle,resolve,hasSelection:()=>entries.size>0,active:()=>nodes.size>0||edges.size>0,hasNode:id=>nodes.has(id),nodeIds:()=>[...nodes],hasEdge:id=>edges.has(id),snapshot:()=>({entries:[...entries].map(([key,{row,column}])=>({row:row.excelRow,column,represented:represented.has(key)})),records:new Set([...entries.values()].map(e=>e.row.excelRow)).size,nodes:nodes.size,edges:edges.size,missing:entries.size-represented.size})};
}
