// Unweighted shortest vertex paths in a mixed multigraph. Parallel edges are
// represented together per hop, not counted as distinct vertex sequences.
export function shortestPaths(graph,source,target,{directed=false,limit=20}={}){
 const empty={distance:null,paths:[],truncated:false};
 if(!graph?.hasNode(source)||!graph.hasNode(target))return empty;
 limit=Math.max(1,Math.min(100,Math.floor(limit)||20));
 const distance=new Map([[source,0]]),parents=new Map(),queue=[source];
 for(let i=0;i<queue.length;i++){
  const u=queue[i],d=distance.get(u);
  if(distance.has(target)&&d>=distance.get(target))break;
  const neighbors=new Map();
  const edges=directed?graph.outboundEdges(u):graph.edges(u);
  for(const edge of edges){const v=graph.opposite(u,edge);if(graph.getNodeAttribute(v,'hidden'))continue;if(!neighbors.has(v))neighbors.set(v,[]);neighbors.get(v).push(edge);}
  for(const [v,es] of neighbors){if(!distance.has(v)){distance.set(v,d+1);parents.set(v,[]);queue.push(v);}if(distance.get(v)===d+1)parents.get(v).push({node:u,edges:es});}
 }
 if(!distance.has(target))return empty;
 // Iterative enumeration avoids call-stack limits on very long chains.
 const paths=[],stack=[{node:target,index:0,edges:[]}];
 while(stack.length&&paths.length<=limit){const f=stack.at(-1);
  if(f.node===source){paths.push({nodes:stack.map(x=>x.node).reverse(),edges:stack.slice(1).flatMap(x=>x.edges)});stack.pop();continue;}
  const p=parents.get(f.node)?.[f.index++];if(p)stack.push({node:p.node,index:0,edges:p.edges});else stack.pop();
 }
 return {distance:distance.get(target),paths:paths.slice(0,limit),truncated:paths.length>limit};
}
