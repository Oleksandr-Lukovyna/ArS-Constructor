import {FIELDS, ALLOWED_CONNECTIONS, clean, casefold, splitValues, parseYear} from './graph-model.mjs';
// Модель даних. Не залежить від DOM, Sigma або ForceAtlas2.
export const COLUMNS = [
['A','ArS',null],['B','Автор / упор. українською (версія перекладача)','person'],['C','Переклад назви','translation'],['D','Автор / упор. в орігиналі','person'],['E','Назва','work'],['F','Перекладач','person'],['G','Наук. ред.','person'],['H','Літ. ред.','person'],['I','Див. повний переклад',null],['J','Перекладено за виданням (DOI за наявності)','source'],['K','Рік написання оригінального твору','year'],['L','Рік видання українського перекладу','year'],['M','Видавництво','publisher'],['N','Місто','city'],['O','Тип видання: книга / брошура, збірка, розділ у збірці, публікація в журналі : К, З, Р/З, Ж','category'],['P','№ видання перекладу',null],['Q','Мова оригіналу','language'],['R','Перекладено з мови','language'],['S','Перекладачі первинні','person'],['T','Упорядник/редактор перекладу / збірки перекладів;  автори передмов, післямов; додаткові коментарі','contributor'],['U','Серія','series'],['V','Том серії',null],['W','Ред-колегія серії / журналу','board'],['X','Назва журналу / Заголовок збірки','collection'],['Y','Том і випуск (для журналу)',null],['Z','Сторінки (для розділів у монографіях і журнальних публікацій)',null],['AA','Рекомендація до друку','recommender'],['AB','Рецензенти','person'],['AC','За підтримки','supporter'],['AD','Нагороди','award'],['AE','Режим доступу до твору','access'],['AF','Рецензії / коментарі перекладача',null],['AG','html',null],['AH','Посилання 3',null],['AI','Посилання 4',null]
].map(([id,label,type])=>({id,label,type}));
// ============================================================
// ARS GRAPH ATLAS — ПАЛІТРА. Усі базові кольори задаються тут.
// ============================================================
export const TYPE_COLORS = {
  translation: '#80BC00', // зелений: українські переклади
  person:      '#00BCE4', // азурний: особи
  publisher:   '#152B60', // navy: видавництва
  city:        '#F00000', // червоний
  language:    '#F4DD00', // жовтий
  series:      '#FF7800', // помаранчевий
  collection:  '#A020F0', // фіолетовий
  institution: '#009B63', // смарагдовий
  work:        '#377B14', // оригінальні твори
  source:      '#0086AD',
  year:        '#6275C0',
  category:    '#C68100',
  contributor: '#1688D4',
  board:       '#7635BA',
  recommender: '#B94479',
  supporter:   '#008F8C',
  award:       '#BFA000',
  access:      '#667380',
  default:     '#87919E'
};
export const EDGE_PALETTE = {
  background: '#FAF9F4',
  tint: 0.62, // частка основного кольору в початковому кольорі ребра
  uniform: '#7B8490'
};
function tintColor(hex, amount = EDGE_PALETTE.tint) {
  const rgb = h => [1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
  const a=rgb(hex), b=rgb(EDGE_PALETTE.background);
  return '#'+a.map((v,i)=>Math.round(v*amount+b[i]*(1-amount)).toString(16).padStart(2,'0')).join('');
}
export function defaultRelationColor(from,to) {
  const a=entityType(from), b=entityType(to);
  // Зелений домінує у зв’язках із бібліографічними записами.
  const kind=a==='translation'||b==='translation'?'translation':a;
  return tintColor(TYPE_COLORS[kind]??TYPE_COLORS.default);
}
const TYPE_NAMES = {person:'Особи',translation:'Перекладені твори',work:'Оригінальні твори',publisher:'Видавництва',city:'Міста',language:'Мови',series:'Серії',collection:'Журнали / збірки',institution:'Інституції',source:'Джерельні видання',year:'Роки',category:'Типи видань',contributor:'Учасники підготовки (неуточнені)',board:'Редколегії (неуточнені)',recommender:'Рекомендації (неуточнені)',supporter:'Суб’єкти підтримки',award:'Нагороди',access:'Режими доступу'};
export const TYPES = Object.fromEntries(Object.entries(TYPE_NAMES).map(([kind,name])=>[kind,[name,TYPE_COLORS[kind]]]));
export const col = id=>COLUMNS.find(c=>c.id===id);
export const DEFAULT_COLUMNS=['C','D','F','M','N'];
export function workingRows(rows,selected,filters,except=null){
 const active=selected.filter(c=>c!==except&&Object.hasOwn(filters,c)).map(c=>[c,new Set(filters[c])]);
 return rows.filter(r=>active.every(([c,values])=>values.has(r.values[c]??'')));
}
export function availableRules(selected,rules){return rules.filter(r=>endpointColumns(r.from,selected).length&&endpointColumns(r.to,selected).length);}
const tableCollator=new Intl.Collator('uk',{numeric:true,sensitivity:'base'});
export function sortedRows(rows,sort){const out=[...rows];if(!sort?.id)return out;const c=sort.id;const direction=sort.dir==='desc'?-1:1;return out.sort((a,b)=>{const x=a.values[c]??'',y=b.values[c]??'';if(!x||!y)return x===y?a.excelRow-b.excelRow:!x?1:-1;const d=tableCollator.compare(x,y);return direction*d||a.excelRow-b.excelRow;});}

// Reference preset: the columns, and only the relations, of Graph.ipynb.
export const REFERENCE_COLUMNS=['C','D','E','F','G','L','M','N','Q','T','U','W','X','AA','AB','AC'];
const pair=(a,b)=>JSON.stringify([a,b].sort());

// Class endpoints use the exact entity mapping of the Python preset.
export const CLASS_NAMES={person:'Особа',work:'Твір / бібліографічний запис',publisher:'Видавництво',city:'Місто',language:'Мова',series:'Серія',container:'Журнал / збірка',institution:'Інституція', 'original-work':'Оригінальний твір',source:'Джерельне видання',year:'Рік',category:'Тип видання',contributor:'Учасники підготовки (неуточнені)',board:'Редколегія (неуточнена)',award:'Нагорода',access:'Режим доступу'};
export const classId=k=>`class:${k}`;
export const isClass=id=>typeof id==='string'&&id.startsWith('class:');
export const endpointLabel=id=>isClass(id)?CLASS_NAMES[id.slice(6)]??id:col(id)?.label??id;
// Preserve the reference model's kinds, and group other explicitly typed roles.
// Original works remain distinct from translation records; ambiguous credits
// and boards remain separate rather than guessing that they identify people.
export function columnClass(id){
 const c=col(id);if(!c?.type)return null;
 if(id==='C')return classId('work');if(id==='E')return classId('original-work');
 return classId(FIELDS.get(id)?.[0]??c.type);
}
export function endpointColumns(id,selected){
 if(!isClass(id))return selected.includes(id)&&col(id)?.type?[id]:[];
 return COLUMNS.filter(c=>selected.includes(c.id)&&columnClass(c.id)===id).map(c=>c.id);
}
export function columnGroups(columns=COLUMNS.map(c=>c.id),{includeAttributes=false}={}){
 const groups=[];for(const kind of Object.keys(CLASS_NAMES)){
  const id=classId(kind),members=endpointColumns(id,columns);if(members.length)groups.push({id,label:endpointLabel(id),members});
 }
 if(includeAttributes){const members=COLUMNS.filter(c=>columns.includes(c.id)&&!c.type).map(c=>c.id);if(members.length)groups.push({id:'attributes',label:'Інші колонки (атрибути)',members});}
 return groups;
}
export function endpointOptions(selected){
 return [...columnGroups(selected).map(g=>[g.id,g.label]),...COLUMNS.filter(c=>c.type&&selected.includes(c.id)).map(c=>[c.id,c.label])];
}
export function endpointGroups(selected,{current='',allowed=null}={}){
 const permit=id=>!allowed||allowed.has(id);
 return columnGroups(selected).map(g=>{
  const options=[];const all=endpointColumns(g.id,COLUMNS.map(c=>c.id));
  // A class itself is a selectable option, not an extra "whole class" entry.
  // For permanently singleton classes, retain the old endpoint when editing
  // a legacy rule; otherwise use only the class (identical column coverage).
  if(all.length===1){const id=current===g.members[0]?current:g.id;if(permit(id))options.push([id,g.label]);else if(permit(g.members[0]))options.push([g.members[0],endpointLabel(g.members[0])]);}
  else {if(permit(g.id))options.push([g.id,g.label]);for(const id of g.members)if(permit(id))options.push([id,endpointLabel(id)]);}
  return {id:g.id,label:g.label,options};
 }).filter(g=>g.options.length);
}
export function referenceRules(selected){
 const out=[];const seen=new Set();
 for(const [a,b] of ALLOWED_CONNECTIONS){const k=pair(a,b);if(seen.has(k))continue;seen.add(k);const from=classId(a),to=classId(b);if(!endpointColumns(from,selected).length||!endpointColumns(to,selected).length)continue;
 out.push({id:`ref-${a}-${b}`,from,to,label:`${CLASS_NAMES[a]} — ${CLASS_NAMES[b]}`,enabled:true,directed:false,color:defaultRelationColor(from,to),width:1});}
 return out;
}
export function entityType(id){if(isClass(id)){const k=id.slice(6);return k==='work'?'translation':k==='container'?'collection':k==='original-work'?'work':k;}if(id==='AA'||id==='AC')return 'institution';return col(id)?.type;}

export const nodeCoords=(i,k=1)=>{const r=k*Math.sqrt(i+1);return {x:Math.cos(i*2.399963)*r,y:Math.sin(i*2.399963)*r};};
const relationColor=label=>{let h=0;for(const c of label)h=(Math.imul(31,h)+c.codePointAt(0))>>>0;const palette=['translation','person','publisher','city','language','series','collection','institution'];return tintColor(TYPE_COLORS[palette[h%palette.length]]);};
// Візуальні налаштування не змінюють математичних ваг і топології.
export const VISUAL_DEFAULTS = {
 nodeMode:'degree', nodeMin:3, nodeMax:30, nodeScale:1,
 nodeLabels:true, nodeLabelScale:1,
 edgeMode:'relation', edgeColor:EDGE_PALETTE.uniform,
 weightedEdges:true, rescaleEdges:true, edgeWidth:0.20,
 edgeLabels:false, edgeLabelScale:1,
 gravity:1, scalingRatio:10
};
export function edgeStyle(rule,sourceType,targetType,visual,label=''){
 const mode=rule?.colorMode && rule.colorMode!=='inherit'?rule.colorMode:visual.edgeMode;
 return (mode==='source'?visual.nodeColors[sourceType]:mode==='target'?visual.nodeColors[targetType]:mode==='relation'?(rule?.color??relationColor(label)):visual.edgeColor)||TYPE_COLORS.default;
}
export function styleGraph(g,visual,rules){
 const v={...VISUAL_DEFAULTS,...visual};
 const strength=new Map(),degrees=new Map();
 g.forEachNode(id=>{strength.set(id,0);degrees.set(id,0);});
 let minWeight=Infinity,maxWeight=0;
 g.forEachEdge((id,a,s,t)=>{const w=a.weight??1;minWeight=Math.min(minWeight,w);maxWeight=Math.max(maxWeight,w);for(const n of [s,t]){strength.set(n,strength.get(n)+w);degrees.set(n,degrees.get(n)+1);}});
 const mode=v.nodeMode==='strength'?strength:degrees;
 let min=Infinity,max=-Infinity;for(const n of mode.values()){min=Math.min(min,n);max=Math.max(max,n);}
 const norm=(n,lo,hi)=>hi>lo?(n-lo)/(hi-lo):0;
 const byRule=new Map(rules.map(r=>[r.id,r]));
 const ruleTypes=new Map(rules.map(r=>[r.id,[entityType(r.from),entityType(r.to)]]));
 const logMin=Math.log(Math.max(1,minWeight)),logMax=Math.log(Math.max(1,maxWeight));
 g.updateEachNodeAttributes((id,a)=>({...a,degree:degrees.get(id),weightedDegree:strength.get(id),color:v.nodeColors[a.entityType]||TYPE_COLORS.default,size:v.nodeScale*(v.nodeMin+(v.nodeMode==='uniform'?0:(v.nodeMax-v.nodeMin)*norm(mode.get(id),min,max)))}));
 g.updateEachEdgeAttributes((id,a)=>{const r=byRule.get(a.ruleId);const w=a.weight??1;
 // Rescale: логарифмічне відображення ваг у діапазон множників 1–10.
 // Вага 1 домінує в реєстрі; логарифм краще розрізняє малі ваги.
 // Без Rescale товщина прямо пропорційна вазі. Без Weighted — однакова.
 const factor=!v.weightedEdges?1:v.rescaleEdges
   ?1+9*norm(Math.log(Math.max(1,w)),logMin,logMax)
   :w;
 return {...a,color:edgeStyle(r,r?ruleTypes.get(a.ruleId)[0]:g.getNodeAttribute(g.source(id),'entityType'),r?ruleTypes.get(a.ruleId)[1]:g.getNodeAttribute(g.target(id),'entityType'),v,a.label),size:v.edgeWidth*(r?.width??1)*factor};}, {attributes:['color','size','type']}); // Conservative hint: force Sigma to re-index, not repaint stale program indices.
 return g;
}
// One editable graph builder for all rules. The standard preset uses the same 11 class pairs as Python.
const encoder=new TextEncoder();
async function entityKey(kind,folded){const b=new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(`${kind}:${folded}`)));return `${kind}:${Array.from(b.slice(0,8),x=>x.toString(16).padStart(2,'0')).join('')}`;}
export async function buildGraph(Graph,rows,selected,rules,visual){
 const g=new Graph({type:'mixed',multi:true,allowSelfLoops:false});
 const enabled=availableRules(selected,rules).filter(r=>r.enabled).map(r=>({r,fromCols:endpointColumns(r.from,selected),toCols:endpointColumns(r.to,selected)}));
 // Only columns participating in active relations produce nodes; other visible columns are table attributes.
 const used=new Set(enabled.flatMap(r=>[...r.fromCols,...r.toCols]));
 const edges=new Map(),nodeRows=new Map(),nodeCols=new Map(),keys=new Map();
 const kindFor=c=>FIELDS.get(c)?.[0]??col(c)?.type;
 const labelsFor=(row,c)=>c==='C'?[clean(row.values.C)|| (selected.includes('E')?clean(row.values.E):'')||`R${row.excelRow}`]:splitValues(row.values[c],c);
 // Prepare labels and hash requests once per build. Preserve row/column insertion order.
 const columns=[...used].map(c=>[c,c==='C'?'work':kindFor(c)]).filter(([,kind])=>kind);
 const prepared=rows.map(row=>({row,year:selected.includes('L')?parseYear(row.values.L):-1,entries:columns.map(([c,kind])=>[c,kind,labelsFor(row,c).map(label=>{
   if(c==='C')return {label,key:`work:${row.excelRow}`};
   const folded=casefold(label),k=JSON.stringify([kind,folded]);
   if(!keys.has(k))keys.set(k,entityKey(kind,folded));
   return {label,k};
 })])}));
 // Resolve unique hashes in parallel, not once per occurrence.
 await Promise.all([...keys].map(async ([k,promise])=>{keys.set(k,await promise);}));
 for(const {row,year,entries} of prepared){const ids={};for(const [c,kind,labels] of entries){ids[c]=[];
   for(const {label,key:workKey,k} of labels){const key=workKey??keys.get(k);ids[c].push(key);
    if(!g.hasNode(key)){const type=c==='C'?'translation':kind==='container'?'collection':kind;const attributes=c==='C'?{record_id:`R${row.excelRow}`,original_title:selected.includes('E')?clean(row.values.E):'',year,additional_credit:selected.includes('T')?clean(row.values.T):'',editorial_board:selected.includes('W')?clean(row.values.W):''}:{};g.addNode(key,{...attributes,label,kind,entityType:type,...nodeCoords(g.order)});nodeRows.set(key,new Set());nodeCols.set(key,new Set());}nodeRows.get(key).add(row.excelRow);nodeCols.get(key).add(c);
   }
  }
  for(const {r,fromCols,toCols} of enabled)for(const fromCol of fromCols)for(const toCol of toCols)for(const s of ids[fromCol]??[])for(const t of ids[toCol]??[]){if(s===t)continue;const ends=r.directed?[s,t]:[s,t].sort();const key=JSON.stringify([r.id,...ends]);if(!edges.has(key))edges.set(key,{r,ends,rows:new Set(),years:new Set(),columnPairs:new Set()});const e=edges.get(key);e.rows.add(row.excelRow);e.columnPairs.add(`${fromCol}–${toCol}`);if(year!==-1)e.years.add(year);}
 }
 g.updateEachNodeAttributes((id,a)=>({...a,sourceRows:[...nodeRows.get(id)].sort((a,b)=>a-b),sourceColumns:[...nodeCols.get(id)]}));
 for(const [key,e] of edges){const {r,ends}=e,sourceRows=[...e.rows].sort((a,b)=>a-b),years=[...e.years].sort((a,b)=>a-b);const a={label:r.label,relation:r.label,ruleId:r.id,columnPairs:[...e.columnPairs].sort(),type:r.directed?'arrow':'line',sourceRows,weight:sourceRows.length,records:sourceRows.map(n=>`R${n}`).join('|'),years:years.join('|'),first_year:years[0]??-1,last_year:years.at(-1)??-1};if(r.directed)g.addDirectedEdgeWithKey(key,...ends,a);else g.addUndirectedEdgeWithKey(key,...ends,a);}
 return styleGraph(g,visual,rules);
}
// Layout is independent of edge direction. An entity with several roles occupies its first matching layer.
export const LAYERS=[['publisher','Видавництва'],['author','Автори'],['translator','Перекладачі'],['editor','Редактори та рецензенти'],['translation','Перекладені твори'],['work','Оригінальні твори'],['person','Інші особи'],['other','Інші сутності']];
export function layerOf(a,order){const c=a.sourceColumns??[],roles=new Set([a.entityType]);if(c.some(x=>['B','D'].includes(x)))roles.add('author');if(c.some(x=>['F','S'].includes(x)))roles.add('translator');if(c.some(x=>['G','H','AB'].includes(x)))roles.add('editor');return order.find(k=>k!=='other'&&roles.has(k))??'other';}
export function applyLayeredLayout(g,order,direction='down'){
 const buckets=new Map(order.map(k=>[k,[]]));g.forEachNode((id,a)=>buckets.get(layerOf(a,order)).push([id,a]));
 const active=[...buckets.values()].filter(b=>b.length),coords=new Map();
 const max=Math.max(1,...active.map(b=>b.length));const columns=max<=24?max:Math.ceil(Math.sqrt(max*4)),spacing=4,bandGap=10;let offset=0;
 for(const b of active){b.sort((a,b)=>a[1].label.localeCompare(b[1].label,'uk')||a[0].localeCompare(b[0]));for(const [j,[id]] of b.entries()){const row=Math.floor(j/columns),colIndex=j%columns,count=Math.min(columns,b.length-row*columns),cross=(colIndex-(count-1)/2)*spacing,along=offset+row*spacing;const [x,y]=direction==='right'?[along,cross]:direction==='left'?[-along,cross]:direction==='up'?[cross,along]:[cross,-along];coords.set(id,{x,y});}offset+=(Math.ceil(b.length/columns)-1)*spacing+bandGap;}
 g.updateEachNodeAttributes((id,a)=>({...a,...coords.get(id)}));return g;
}
