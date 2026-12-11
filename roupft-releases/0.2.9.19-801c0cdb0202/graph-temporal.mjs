// Chronology is a projection of the unbounded input; committed bounds also filter the working matrix.
// Only unambiguous positive calendar years are accepted; never guess ranges, centuries or BCE notation.
export function parseTemporalYear(value){
 const text=String(value??'').trim();
 if(!/^\d{1,4}(?:\.0+)?$/.test(text))return null;
 const n=Number(text);return Number.isInteger(n)&&n>0&&n<=9999?n:null;
}
export function indexTemporalRows(rows,column){
 if(!['K','L'].includes(column))throw Error('Невідоме поле датування.');
 const dated=[],undated=[];
 for(const row of rows){const year=parseTemporalYear(row.values[column]);if(year===null)undated.push(row);else dated.push({row,year});}
 const years=[...new Set(dated.map(d=>d.year))].sort((a,b)=>a-b);
 return {column,dated,undated,years,min:years[0]??null,max:years.at(-1)??null,total:rows.length};
}
export function temporalRows(index,year,from=null){
 if(!index||index.min===null)return [];
 // Preserve source order and therefore existing label and provenance semantics.
 return index.dated.filter(d=>d.year<=year&&(from===null||d.year>=from)).map(d=>d.row);
}
// A committed chronological predicate is independent of visible columns.
export function filterTemporalRows(rows,filter){
 if(!filter)return rows;
 if(filter.year===null)return [];
 return rows.filter(row=>{const year=parseTemporalYear(row.values[filter.column]);return year!==null&&year<=filter.year&&(filter.from===null||year>=filter.from);});
}
export function clampYear(value,index,fallback=index?.min){
 if(index?.min==null)return null;
 const n=Number(value);return Math.max(index.min,Math.min(index.max,Number.isFinite(n)?Math.round(n):fallback));
}

// Warm start the next chronological graph using ONLY the preceding visible slice.
// Existing vertices keep their actual current positions; newborn vertices start
// near already positioned neighbors, or in a new local group if disconnected.
// Never use final/full-network positions, even for the first year or a replay.
export function seedTemporalPositions(next,previous,radiusFactor=1){
 const k=Number.isFinite(radiusFactor)&&radiusFactor>0?radiusFactor:1;
 const positions=new Map(),adj=new Map(),fresh=[];
 next.forEachNode((id)=>{
  adj.set(id,[]);
  if(previous?.hasNode(id)){
   const {x,y}=previous.getNodeAttributes(id);
   if(Number.isFinite(x)&&Number.isFinite(y)){positions.set(id,{x,y});return;}
  }
  fresh.push(id);
 });
 next.forEachEdge((id,a,s,t)=>{if(s!==t){adj.get(s).push(t);adj.get(t).push(s);}});
 const spiral=(i,scale=k)=>{const r=scale*Math.sqrt(i+1),theta=i*2.399963;return {x:Math.cos(theta)*r,y:Math.sin(theta)*r};};
 if(!positions.size){fresh.forEach((id,i)=>positions.set(id,spiral(i)));}
 else {
  let cx=0,cy=0;for(const p of positions.values()){cx+=p.x;cy+=p.y;}cx/=positions.size;cy/=positions.size;
  let extent=0;for(const p of positions.values())extent=Math.max(extent,Math.hypot(p.x-cx,p.y-cy));
  const spacing=Math.max(k,extent/Math.sqrt(positions.size)*.25);
  const jitter=new Map(fresh.map((id,i)=>[id,{x:Math.cos(i*2.399963)*spacing,y:Math.sin(i*2.399963)*spacing}]));
  // All first-wave nodes use only previously existing neighbors, not newly seeded siblings.
  const anchored=[];
  for(const id of fresh){const ns=adj.get(id).filter(n=>positions.has(n));if(!ns.length)continue;let x=0,y=0;for(const n of ns){const p=positions.get(n);x+=p.x;y+=p.y;}const j=jitter.get(id);anchored.push([id,{x:x/ns.length+j.x,y:y/ns.length+j.y}]);}
  for(const [id,p] of anchored)positions.set(id,p);
  const spread=queue=>{for(let i=0;i<queue.length;i++){const id=queue[i],p=positions.get(id);for(const n of adj.get(id)){if(positions.has(n))continue;const j=jitter.get(n);positions.set(n,{x:p.x+j.x,y:p.y+j.y});queue.push(n);}}};
  spread(anchored.map(([id])=>id));
  let component=0;
  for(const id of fresh){if(positions.has(id))continue;const p=spiral(component++,spacing*3);positions.set(id,{x:cx+extent+spacing*3+p.x,y:cy+p.y});spread([id]);}
 }
 next.updateEachNodeAttributes((id,a)=>({...a,...positions.get(id)}),{attributes:['x','y']});
}
