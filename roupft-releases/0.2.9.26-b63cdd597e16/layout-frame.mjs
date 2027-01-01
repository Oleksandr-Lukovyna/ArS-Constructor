// Просторове розміщення не змінює вершини, ребра, ваги або бібліографічні дані.
// Компоненти обчислюються без урахування напрямку ребер.
export function connectedGroups(g){
 const adj=new Map();g.forEachNode(id=>adj.set(id,[]));
 g.forEachEdge((id,a,s,t)=>{adj.get(s).push(t);adj.get(t).push(s);});
 const seen=new Set(),groups=[];
 for(const id of adj.keys()){
  if(seen.has(id))continue;
  const group=[id];seen.add(id);
  for(let i=0;i<group.length;i++)for(const next of adj.get(group[i]))if(!seen.has(next)){seen.add(next);group.push(next);}
  groups.push(group);
 }
 return groups.sort((a,b)=>b.length-a.length);
}
// Межі огляду: якщо викид непропорційно збільшує поле, використовуємо
// центральні 99% по кожній осі із запасом. Це лише камера, не фільтр даних.
export function focusBounds(points){
 const valid=points.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
 if(!valid.length)return {x:[-1,1],y:[-1,1]};
 const axis=key=>{const a=valid.map(p=>p[key]).sort((a,b)=>a-b),last=a.length-1;
  let lo=a[0],hi=a[last];
  if(a.length>=200){const k=Math.floor(a.length*.005),l=a[k],h=a[last-k],span=Math.max(h-l,1),pad=.15*span;
   if(hi-lo>1.4*(span+2*pad)){lo=l-pad;hi=h+pad;}}
  if(hi-lo<1){const mid=(lo+hi)/2;lo=mid-.5;hi=mid+.5;}return [lo,hi];};
 return {x:axis('x'),y:axis('y')};
}
// Незв'язні компоненти не впливають на сили в головній компоненті.
// Малі компоненти розміщуємо окремими компактними групами під основною мережею.
export function arrangeComponents(core,groups){
 const box=focusBounds(core),span=Math.max(box.x[1]-box.x[0],box.y[1]-box.y[0],1);
 const step=span*.035, gap=step*1.6;
 const coords=new Map();let x=box.x[0],y=box.y[0]-gap, rowHeight=0;
 const width=Math.max(box.x[1]-box.x[0],span*.65);
 for(const group of groups){
  const cols=Math.ceil(Math.sqrt(group.length)),rows=Math.ceil(group.length/cols),w=Math.max(1,cols)*step,h=Math.max(1,rows)*step;
  if(x>box.x[0]&&x+w>box.x[0]+width){x=box.x[0];y-=rowHeight+gap;rowHeight=0;}
  group.forEach((id,i)=>coords.set(id,{x:x+(i%cols)*step,y:y-Math.floor(i/cols)*step}));
  x+=w+gap;rowHeight=Math.max(rowHeight,h);
 }
 const frame={x:[...box.x],y:[...box.y]};
 for(const p of coords.values()){frame.x[0]=Math.min(frame.x[0],p.x-step);frame.x[1]=Math.max(frame.x[1],p.x+step);frame.y[0]=Math.min(frame.y[0],p.y-step);frame.y[1]=Math.max(frame.y[1],p.y+step);}
 return {coords,frame};
}
