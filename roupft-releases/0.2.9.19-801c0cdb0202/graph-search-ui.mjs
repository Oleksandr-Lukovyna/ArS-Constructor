import {floatingManager} from './floating-panel.mjs?v=20261207-02919';
// The floating search is UI only. Graph controller owns data and camera.
export function installGraphSearchUI({controller,trigger,panel,overlay,onOpen=()=>{}}){
 const input=panel.querySelector('input'),count=panel.querySelector('output'),label=panel.querySelector('.graph-search-result'),prev=panel.querySelector('[data-step="-1"]'),next=panel.querySelector('[data-step="1"]');
 let open=false,visible=true;
 const floating=floatingManager(overlay),geometry=floating.register('search',panel,{dragSelector:'.graph-search-result',minWidth:210,minHeight:100,widthOnly:true,defaults:(W,H,top)=>({width:Math.min(440,W-24),y:top})});
 function place(){geometry.place();}
 function render(s){count.textContent=s.query.trim()?`${s.index+1} / ${s.count}`:'—';prev.disabled=next.disabled=s.count<2;label.textContent=!s.available?'Немає побудованих вершин':!s.query.trim()?'Пошук за назвами вершин поточного графа':s.count?s.label:'Збігів не знайдено';label.title=label.textContent;}
 function sync(){panel.hidden=!(open&&visible);trigger.setAttribute('aria-expanded',String(open&&visible));trigger.classList.toggle('active',open&&visible);if(!panel.hidden)place();}
 function dismiss(){open=false;input.value='';controller.setSearchQuery('');sync();if(visible)trigger.focus();}
 trigger.onclick=()=>{if(open){dismiss();return;}onOpen();open=true;sync();geometry.raise();render(controller.searchSnapshot());if(panel.dataset.parked!=='true')input.focus({preventScroll:true});};
 
 input.addEventListener('input',()=>controller.setSearchQuery(input.value));
 prev.onclick=()=>controller.stepSearch(-1);next.onclick=()=>controller.stepSearch(1);
 panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss();}else if(e.target===input&&(e.key==='Enter'||e.key==='ArrowUp'||e.key==='ArrowDown')){e.preventDefault();controller.stepSearch(e.key==='ArrowUp'||e.shiftKey?-1:1);}});
 controller.subscribeSearch(render);render(controller.searchSnapshot());sync();
 return {dismiss,setGraphView(value){visible=value;trigger.hidden=!value;sync();}};
}
