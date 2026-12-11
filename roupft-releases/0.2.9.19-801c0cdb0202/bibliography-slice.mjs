// Presentation only: preserve the exact source rows of the selected graph element.
import {clean,casefold,SPLIT_COLUMNS} from './graph-model.mjs';
const equal=(a,b)=>!!clean(a)&&casefold(clean(a))===casefold(clean(b));
// Keep original spelling, spaces and separators, using the graph's own token boundaries.
export function markedParts(value,column,labels){
 const raw=String(value??'');if(!labels.length)return [{text:raw,bold:false}];
 const parts=SPLIT_COLUMNS.has(column)?raw.split(/([,;]+)/):[raw];
 return parts.map((text,i)=>({text,bold:(!SPLIT_COLUMNS.has(column)||i%2===0)&&labels.some(label=>equal(text,label))}));
}
function matches(row,column,node){
 if(!node.sourceColumns?.includes(column))return false;
 if(column==='C'&&node.kind==='work'&&node.record_id===`R${row.excelRow}`)return true;
 return markedParts(row.values[column],column,[node.label]).some(p=>p.bold);
}
function add(map,row,column,node){
 if(column==='C'&&node.kind==='work'&&!clean(row.values.C)){
  // A translated work can use its original title as a fallback; a synthetic R-number is not a cell value.
  if(node.original_title&&equal(row.values.E,node.label))column='E';else return;
 }
 if(!map.has(column))map.set(column,[]);map.get(column).push(node.label);
}
export function rowMarks(row,selection){
 const map=new Map();if(!selection)return map;
 const nodes=selection.nodes??[];
 if(selection.kind==='node'){
  const node=nodes[0];if(node)for(const c of node.sourceColumns??[])if(matches(row,c,node))add(map,row,c,node);
 }else if(selection.kind==='edge'&&nodes.length===2){
  for(const pair of selection.columnPairs??[]){
   const [a,b]=pair.split('–');if(!a||!b)continue;
   for(const [left,right] of selection.directed?[[nodes[0],nodes[1]]]:[nodes,[nodes[1],nodes[0]]]){
    if(matches(row,a,left)&&matches(row,b,right)){add(map,row,a,left);add(map,row,b,right);}
   }
  }
 }
 return map;
}
