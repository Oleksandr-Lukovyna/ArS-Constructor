// Persistence only; no DOM or graph dependencies.
const REGISTRY_UI_KEY='ars.roupft.registry-ui.v2';
export function loadRegistryUI(getStorage){
const registryUI={switchLocation:'canvas',optionsLocation:'menu'};
try{
 const saved=JSON.parse(getStorage().getItem(REGISTRY_UI_KEY)||'null');
 if(saved&&['canvas','menu'].includes(saved.switchLocation))registryUI.switchLocation=saved.switchLocation;
 if(saved&&['menu','table'].includes(saved.optionsLocation))registryUI.optionsLocation=saved.optionsLocation;
 if(!saved){
  // One-time migration: restore the canvas switch, preserve independent options placement.
  try{
   const legacy=JSON.parse(getStorage().getItem('ars.roupft.registry-ui.v1')||'null');
   if(legacy&&['menu','table'].includes(legacy.optionsLocation))registryUI.optionsLocation=legacy.optionsLocation;
  }catch{}
  getStorage().setItem(REGISTRY_UI_KEY,JSON.stringify(registryUI));
 }
}catch{} // Storage can be blocked in private or embedded contexts.
return registryUI;
}
export function saveRegistryUI(getStorage,registryUI){try{getStorage().setItem(REGISTRY_UI_KEY,JSON.stringify(registryUI));}catch{}}
