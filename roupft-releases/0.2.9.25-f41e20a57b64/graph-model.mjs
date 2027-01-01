// JavaScript port of Graph.ipynb, independent of DOM and visualization.
import { CASEFOLD } from './casefold.mjs';
export const FIELDS = new Map([
  ['D',['person','AUTHORED']], ['F',['person','TRANSLATED']],
  ['G',['person','SCIENTIFICALLY_EDITED']], ['M',['publisher','PUBLISHED']],
  ['N',['city','PUBLISHED_IN_CITY']], ['Q',['language','ORIGINAL_LANGUAGE']],
  ['U',['series','PART_OF_SERIES']], ['X',['container','PART_OF_CONTAINER']],
  ['AA',['institution','RECOMMENDED']], ['AB',['person','REVIEWED']],
  ['AC',['institution','SUPPORTED']],
]);
export const SPLIT_COLUMNS = new Set(['D','F','G','AB']);
// Canonical registry separator: a pipe surrounded by whitespace. A literal pipe
// inside a regular expression or unspaced text is not a list separator.
export const PIPE_COLUMNS = new Set(['B','D','F','G','H','M','N','Q','R','S','T','U','W','X','AA','AB','AC','AD']);
export function splitValueParts(value,column) {
  const raw=String(value??'');
  const legacy=SPLIT_COLUMNS.has(column), pipe=PIPE_COLUMNS.has(column);
  const delimiter=legacy&&pipe?/(\s+\|\s+|[,;\n]+)/u:pipe?/(\s+\|\s+)/u:legacy?/([,;\n]+)/u:null;
  return delimiter?raw.split(delimiter):[raw];
}
export const ALLOWED_CONNECTIONS = [
  ['person','work'], ['person','publisher'], ['person','language'],
  ['language','work'], ['publisher','work'], ['publisher','city'],
  ['publisher','series'], ['institution','publisher'], ['work','series'],
  ['work','container'], ['work','language'], ['work','institution'],
];
export const PERSON_ROLES_FOR_DERIVED = new Set(['AUTHORED','TRANSLATED','SCIENTIFICALLY_EDITED','REVIEWED']);
const MISSING = new Set(['','-','--','—','nan','none','не вказано','невідомо']);
const whitespace = /[\u0009-\u000d\u001c-\u0020\u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+/gu;
export const casefold = s => Array.from(s,c => CASEFOLD[c] ?? c.toLowerCase()).join('');
export function clean(value) {
  if(value == null || (typeof value === 'number' && Number.isNaN(value))) return '';
  const text = String(value).replace(whitespace,' ').replace(/^ +| +$/g,'');
  return MISSING.has(casefold(text)) ? '' : text;
}
export function splitValues(value, column) {
  const text=clean(value); if(!text) return [];
  return [...new Set(splitValueParts(value,column).filter((_,i)=>i%2===0).map(clean).filter(s=>s&&!/^(?:та|і) +ін\.?$/iu.test(s)))];
}
export function parseYear(value) { const m=clean(value).match(/^(1[5-9]\d{2}|20\d{2})(?:\.0)?$/); return m?Number(m[1]):-1; }
const pairKey=(a,b)=>JSON.stringify([a,b].sort());
const allowedPairs=new Set(ALLOWED_CONNECTIONS.map(([a,b])=>pairKey(a,b)));
const allowed=(a,b)=>allowedPairs.has(pairKey(a,b));
const encoder=new TextEncoder();
const makeId=async(kind,label)=>{
  const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(`${kind}:${casefold(label)}`)));
  return `${kind}:${Array.from(bytes.slice(0,8),b=>b.toString(16).padStart(2,'0')).join('')}`;
};
export function validateRows(rows) {
  if(!Array.isArray(rows)||!rows.length) throw new Error('Очікується непорожній масив rows у data.json.');
  const required=['C','E','L','T','W',...FIELDS.keys()];
  const seen=new Set();
  for(const r of rows){
    if(!Number.isSafeInteger(r?.excelRow)||seen.has(r.excelRow)||!r.values||required.some(k=>!Object.hasOwn(r.values,k))) throw new Error(`Некоректний або повторний рядок Excel: ${r?.excelRow}`);
    seen.add(r.excelRow);
  }
}
// Input rows must preserve original Excel row numbers, including after filtering.
// Output is Graphology's serialized undirected simple graph format.
export async function buildRegistryGraph(rows, activeColumns = null) {
  if(!Array.isArray(rows)) throw new Error("Некоректні рядки");
  if(rows.length) validateRows(rows);
  const active=activeColumns===null?null:new Set(activeColumns);
  const hasWork=!active||active.has("C")||active.has("E");
  if(active) rows=rows.map(r=>({...r,values:Object.fromEntries(Object.entries(r.values).map(([k,v])=>[k,active.has(k)?v:""]))}));
  const nodes=new Map(), edges=new Map(), ids=new Map();
  function addEntity(kind,label){
    const key=JSON.stringify([kind,casefold(label)]);
    if(!ids.has(key)) ids.set(key,makeId(kind,label));
    return ids.get(key);
  }
  function connect(a,b,relation,record,year){
    if(a===b)return;
    const key=pairKey(a,b);
    if(!edges.has(key)) edges.set(key,{records:new Set(),relations:new Set(),years:new Set()});
    const e=edges.get(key);e.records.add(record);e.relations.add(relation);if(year!==-1)e.years.add(year);
  }
  // Precompute IDs in parallel; node insertion still follows original row order.
  for(const row of rows) for(const [column,[kind]] of FIELDS) for(const label of splitValues(row.values[column],column)) addEntity(kind,label);
  await Promise.all(ids.values());
  for(const row of rows){
    const v=row.values, record_id=`R${row.excelRow}`, workId=`work:${row.excelRow}`;
    const year=parseYear(v.L),original_title=clean(v.E);
    if(hasWork) nodes.set(workId,{label:clean(v.C)||original_title||record_id,kind:'work',original_title,year,record_id,additional_credit:clean(v.T),editorial_board:clean(v.W)});
    const entities=new Map(hasWork?[['work',new Set([workId])]]:[]), personRoles=new Map();
    for(const [column,[kind,relation]] of FIELDS){
      for(const label of splitValues(v[column],column)){
        const id=await addEntity(kind,label);
        if(!nodes.has(id)) nodes.set(id,{label,kind});
        if(!entities.has(kind))entities.set(kind,new Set()); entities.get(kind).add(id);
        if(kind==='person') {if(!personRoles.has(id))personRoles.set(id,new Set());personRoles.get(id).add(relation);}
        if(hasWork&&allowed(kind,'work'))connect(id,workId,relation,record_id,year);
      }
    }
    const kinds=[...entities.keys()];
    for(let i=0;i<kinds.length;i++)for(let j=i+1;j<kinds.length;j++){
      const aKind=kinds[i],bKind=kinds[j];
      if(aKind==='work'||bKind==='work'||!allowed(aKind,bKind))continue;
      for(const a of entities.get(aKind))for(const b of entities.get(bKind)){
        if(aKind==='person'||bKind==='person'){
          const person=aKind==='person'?a:b;
          if(![...personRoles.get(person)].some(r=>PERSON_ROLES_FOR_DERIVED.has(r)))continue;
        }
        connect(a,b,`${aKind.toUpperCase()}_${bKind.toUpperCase()}`,record_id,year);
      }
    }
  }
  return {attributes:{},options:{type:'undirected',multi:false,allowSelfLoops:false},nodes:[...nodes].map(([key,attributes])=>({key,attributes})),edges:[...edges].map(([key,e])=>{
    const [source,target]=JSON.parse(key),years=[...e.years].sort((a,b)=>a-b),relation=[...e.relations].sort().join('|');
    return {key,source,target,undirected:true,attributes:{weight:e.records.size,relation,label:relation,records:[...e.records].sort().join('|'),years:years.join('|'),first_year:years[0]??-1,last_year:years.at(-1)??-1}};
  })};
}
// Separate analysis: no mutation of graph topology or original attributes.
export function analyzeGraph(graph){
  const metrics=new Map(graph.nodes.map(n=>[n.key,{degree:0,weightedDegree:0,neighbors:[]}])) ;
  for(const e of graph.edges){for(const [a,b] of [[e.source,e.target],[e.target,e.source]]){const m=metrics.get(a);m.degree++;m.weightedDegree+=e.attributes.weight;m.neighbors.push(b);}}
  const seen=new Set(),components=[];
  for(const id of metrics.keys()){if(seen.has(id))continue;const stack=[id];seen.add(id);let count=0;while(stack.length){const k=stack.pop();count++;for(const n of metrics.get(k).neighbors)if(!seen.has(n)){seen.add(n);stack.push(n);}}components.push(count);}
  return {nodeCount:graph.nodes.length,edgeCount:graph.edges.length,componentCount:components.length,largestComponent:Math.max(0,...components),ranking:graph.nodes.map(n=>({id:n.key,label:n.attributes.label,kind:n.attributes.kind,degree:metrics.get(n.key).degree,weightedDegree:metrics.get(n.key).weightedDegree})).sort((a,b)=>b.weightedDegree-a.weightedDegree)};
}
// Optional presentation: weighted-degree based node sizes; log scale limits extremes.
export function addVisualAttributes(graph,{nodeMin=2,nodeMax=15,edgeMin=.4,edgeMax=5}={}){
  const {ranking}=analyzeGraph(graph), strength=new Map(ranking.map(n=>[n.id,n]));
  const maxStrength=ranking[0]?.weightedDegree??0,maxWeight=graph.edges.reduce((m,e)=>Math.max(m,e.attributes.weight),0);
  const scale=(v,max,min,upper)=>min+(upper-min)*(max>0?Math.log1p(v)/Math.log1p(max):0);
  const colors={work:'#527db7',person:'#389783',publisher:'#d19a4b',institution:'#9270af',container:'#bc637d',series:'#66854d',city:'#8a7762',language:'#5b9fa5'};
  return {...graph,nodes:graph.nodes.map((n,i)=>({...n,attributes:{...n.attributes,entityType:n.attributes.kind,degree:strength.get(n.key).degree,weightedDegree:strength.get(n.key).weightedDegree,size:scale(strength.get(n.key).weightedDegree,maxStrength,nodeMin,nodeMax),color:colors[n.attributes.kind]??'#808080',x:Math.cos(i*2.399963)*Math.sqrt(i+1),y:Math.sin(i*2.399963)*Math.sqrt(i+1)}})),edges:graph.edges.map(e=>({...e,attributes:{...e.attributes,size:scale(e.attributes.weight,maxWeight,edgeMin,edgeMax),color:'#8b95a3'}}))};
}
