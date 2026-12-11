import {entryURL} from './config.mjs?v=nested1';
export function mountAtlas(config,doc=document){
 const path=doc.location.pathname.replace(/\/+$/,'');
 if(path!==config.atlasPath.replace(/\/+$/,''))return;
 if(doc.querySelector('iframe#ars-constructor, iframe[src*="/roupft-releases/"], iframe[src*="/atlas-widget/"], iframe[src*="/ars-constructor/index.html"], iframe[src*="/ars_constructor/index.html"]'))return;
 const mount=Array.from(doc.querySelectorAll('a[href$="#ars-constructor-mount"]')).find(a=>a.origin===doc.location.origin);
 if(!mount)return;
 const frame=doc.createElement('iframe');
 frame.id='ars-constructor';frame.src=entryURL().href;
 frame.title='ArS — Конструктор бібліографічних мереж';frame.width='100%';frame.height='850';
 frame.style.cssText='display:block;width:100%;border:0;';frame.allowFullscreen=true;frame.setAttribute('allow','fullscreen');
 // Keep other text/links in the paragraph intact.
 const p=mount.closest('p');
 if(p&&p.textContent.trim()===mount.textContent.trim()&&p.children.length===1)p.replaceWith(frame);
 else mount.replaceWith(frame);
}
