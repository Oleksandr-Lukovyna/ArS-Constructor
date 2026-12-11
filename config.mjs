const base = new URL('./', import.meta.url);
export const validRelease = id => typeof id==='string' && /^\d+(?:\.\d+){2,3}-[a-f0-9]{12}$/.test(id);
export function validateConfig(config){
 if(!config||!validRelease(config.activeRelease))throw Error('Некоректний активний реліз');
 for(const key of ['atlasPath','catalogPath','registryPath']){
  if(typeof config[key]!=='string'||!/^\/(?:index\.php\/)?(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\/?$/.test(config[key]))throw Error(`Некоректний шлях: ${key}`);
 }
 if(new Set(['atlasPath','catalogPath','registryPath'].map(k=>config[k].replace(/\/+$/,''))).size!==3)throw Error('Шляхи мають відрізнятися');
 return config;
}
export async function loadConfig(){
 const response=await fetch(new URL('config.json',base),{cache:'no-store',credentials:'same-origin'});
 if(!response.ok)throw Error(`Конфігурація HTTP ${response.status}`);
 return validateConfig(await response.json());
}
export const releaseURL=(id,file='index.html')=>{
 if(!validRelease(id))throw Error('Некоректний реліз');
 return new URL(`roupft-releases/${id}/${file}`,base);
};
export const entryURL=()=>new URL('index.html',base);
