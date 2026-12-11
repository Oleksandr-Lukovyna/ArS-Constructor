import {loadConfig} from './config.mjs?v=nested1';
import {mountAtlas} from './embed.mjs?v=nested1';
import {mountCard} from './catalog-card.mjs?v=nested1';
async function start(){
 try{const config=await loadConfig();mountAtlas(config);mountCard(config);}
 catch(error){console.error('ArS integration:',error);}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
