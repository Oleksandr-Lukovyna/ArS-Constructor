// Native fullscreen covers the entire document, not just the Sigma container.
export const isFullscreen=doc=>Boolean(doc.fullscreenElement||doc.webkitFullscreenElement);
export function installFullscreen(button,onResize,doc=document){
 const root=doc.documentElement;
 const request=root.requestFullscreen||root.webkitRequestFullscreen;
 const exit=doc.exitFullscreen||doc.webkitExitFullscreen;
 const fallback=doc.createElement('div');fallback.id='fullscreenFallback';fallback.hidden=true;fallback.setAttribute('role','status');
 const message=doc.createElement('span'),link=doc.createElement('a'),dismiss=doc.createElement('button');
 link.href=doc.location.href;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Відкрити в окремій вкладці';
 dismiss.type='button';dismiss.textContent='×';dismiss.setAttribute('aria-label','Закрити повідомлення');dismiss.onclick=()=>{fallback.hidden=true;button.focus();};
 fallback.append(message,doc.createTextNode(' '),link,doc.createTextNode(' '),dismiss);doc.body.append(fallback);
 const sync=()=>{const active=isFullscreen(doc),label=active?'Вийти з повноекранного режиму':'Повноекранний режим';button.setAttribute('aria-pressed',String(active));button.setAttribute('aria-label',label);button.title=label;if(active)fallback.hidden=true;onResize();};
 const unavailable=()=>{message.textContent='Браузер або сайт не дозволяє повноекранний режим.';link.hidden=doc.defaultView?.parent===doc.defaultView;fallback.hidden=false;};
 let pending=false;
 button.onclick=async()=>{if(pending)return;pending=true;try{if(isFullscreen(doc)){if(!exit)throw Error('Exit unavailable');await exit.call(doc);}else{if(!request||doc.fullscreenEnabled===false&&!doc.webkitFullscreenEnabled){unavailable();return;}await request.call(root);}}catch{unavailable();}finally{pending=false;sync();}};
 for(const event of ['fullscreenchange','webkitfullscreenchange'])doc.addEventListener(event,sync);
 for(const event of ['fullscreenerror','webkitfullscreenerror'])doc.addEventListener(event,unavailable);
 sync();
 return {sync};
}
