// Bidirectional index of source row IDs and elements of a built graph.
// Uses the exact sourceRows from the graph builder; no inference from labels.
// Returned arrays are copies, so callers cannot mutate index contents.
export function createGraphProvenance(graph){
 const nodesByRecord=new Map(),edgesByRecord=new Map(),rowsByNode=new Map(),rowsByEdge=new Map();
 function add(id,attributes,byRecord,byElement){
  const rows=[...new Set(attributes.sourceRows??[])];byElement.set(id,rows);
  for(const row of rows){if(!byRecord.has(row))byRecord.set(row,[]);byRecord.get(row).push(id);}
 }
 graph.forEachNode((id,a)=>add(id,a,nodesByRecord,rowsByNode));
 graph.forEachEdge((id,a)=>add(id,a,edgesByRecord,rowsByEdge));
 return {nodesForRecord:id=>[...(nodesByRecord.get(id)??[])],edgesForRecord:id=>[...(edgesByRecord.get(id)??[])],recordsForNode:id=>[...(rowsByNode.get(id)??[])],recordsForEdge:id=>[...(rowsByEdge.get(id)??[])]};
}
