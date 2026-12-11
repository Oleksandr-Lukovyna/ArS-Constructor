import {bundle} from './vendor/config.mjs';
export async function loadLibraries(){
 if(bundle){
  document.documentElement.dataset.arsLibraries='локальні (vendor)';
  const {Graph,Sigma,FA2}=await import(new URL(bundle, new URL('./vendor/',import.meta.url)).href);
  return [Graph,Sigma,FA2].map(value=>({default:value}));
 }
 // Explicit development mode only. Release packaging rejects this configuration.
 document.documentElement.dataset.arsLibraries='CDN (режим розробки)';
 return Promise.all([import('https://esm.sh/graphology@0.25.4'),import('https://esm.sh/sigma@3.0.2?deps=graphology@0.25.4'),import('https://esm.sh/graphology-layout-forceatlas2@0.10.1/worker?deps=graphology@0.25.4')]);
}
