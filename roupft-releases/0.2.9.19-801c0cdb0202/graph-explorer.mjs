// Research walk over the existing graph. No mutation of topology or attributes.
// A memory of m retains the last m visits (including the current vertex).
export function createGraphExplorer(){
 let graph=null,enabled=false,memory=2,path=[],adj=new Map(),visibleNodes=new Set(),visibleEdges=new Set();
 const current=()=>path.at(-1)??null;
 function update(){
  visibleNodes=new Set();visibleEdges=new Set();
  if(!enabled||!path.length)return;
  const tail=memory==='all'?path:path.slice(-memory);
  for(const id of tail)visibleNodes.add(id);
  for(let i=1;i<tail.length;i++)for(const e of adj.get(tail[i-1])?.get(tail[i])??[])visibleEdges.add(e);
  for(const [id,edges] of adj.get(current())??[]){visibleNodes.add(id);for(const e of edges)visibleEdges.add(e);}
 }
 function setGraph(g){
  graph=g;path=[];adj=new Map();
  g?.forEachNode((id,a)=>{if(!a.hidden)adj.set(id,new Map());});
  g?.forEachEdge((id,a,s,t)=>{if(a.hidden||!adj.has(s)||!adj.has(t))return;
   const add=(u,v)=>{const ns=adj.get(u);if(!ns.has(v))ns.set(v,[]);ns.get(v).push(id);};
   add(s,t);if(s!==t)add(t,s);
  });update();
 }
 function setEnabled(value){enabled=!!value;path=[];update();}
 function setMemory(value){if(value!=='all'&&(!Number.isSafeInteger(value)||value<1))return false;memory=value;update();return true;}
 function visit(id){if(!enabled||!adj.has(id))return false;const from=current();if(from===id)return true;if(from!==null&&!adj.get(from)?.has(id))return false;path.push(id);update();return true;}
 function back(){if(!enabled||path.length<2)return false;path.pop();update();return true;}
 return {setGraph,setEnabled,setMemory,visit,back,reset(){path=[];update();},active:()=>enabled,current,
  nodeVisible:id=>!enabled||!path.length||visibleNodes.has(id),edgeVisible:id=>!enabled||!path.length||visibleEdges.has(id),
  snapshot:()=>({enabled,memory,current:current(),length:path.length,available:adj.size,neighbors:[...(adj.get(current())?.keys()??[])].filter(id=>id!==current()).length,
   path:path.map(id=>({id,label:String(graph.getNodeAttribute(id,'label')??id)}))})};
}
