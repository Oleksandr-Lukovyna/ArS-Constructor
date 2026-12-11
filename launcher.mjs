import {loadConfig,releaseURL} from './config.mjs?v=nested1';
try {
 const {activeRelease}=await loadConfig();
 location.replace(releaseURL(activeRelease).href);
} catch(error){document.getElementById('status').textContent=`ArS: не вдалося відкрити активний реліз. ${error.message}`;}
