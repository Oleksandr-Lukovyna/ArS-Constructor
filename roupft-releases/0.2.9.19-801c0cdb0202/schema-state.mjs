// Default representation: one aggregate node per active class. Explicit rules
// always remain visible; a display choice never rewrites mathematical rules.
import {availableRules,columnGroups,columnClass,isClass} from './model.mjs?v=20261205-02911';
export function createSchemaState(selected){
 let groups=[],detail=new Set();
 function sync(columns,rules){
  groups=columnGroups(columns);const next=new Set(groups.map(g=>g.id));
  for(const id of detail)if(!next.has(id))detail.delete(id);
  return availableRules(columns,rules);
 }
 function endpoints(rules,preview=null){
  const used=new Set(rules.flatMap(r=>[r.from,r.to]));const ids=[];
  for(const g of groups){
   const members=g.members.filter(id=>used.has(id)||id===preview);
   const individual=detail.has(g.id)||members.length>0;
   if(!individual||used.has(g.id)||preview===g.id)ids.push(g.id);
   // If aggregate rules still exist, show only the individually used or
   // explicitly requested roles, never redundant unconnected children.
   if(individual){if(!used.has(g.id)&&preview!==g.id)ids.push(...g.members);else ids.push(...members);}
  }
  return [...new Set(ids)];
 }
 function remove(id,rules){return rules.filter(r=>r.from!==id&&r.to!==id);}
 function restore(id){const group=isClass(id)?id:columnClass(id);if(!group||!groups.some(g=>g.id===group))return;if(isClass(id))detail.delete(group);else detail.add(group);}
 sync(selected,[]);
 return {sync,endpoints,remove,restore};
}
