import {floatingManager} from './floating-panel.mjs?v=20261207-02919';
// Floating research controls. The controller owns the walk and its visual focus.
export function installGraphExplorerUI({controller,trigger,panel,overlay,onOpen=()=>{}}){
 const range=panel.querySelector('input'),value=panel.querySelector('output'),back=panel.querySelector('[data-explorer-back]'),reset=panel.querySelector('[data-explorer-reset]'),status=panel.querySelector('.explorer-status'),history=panel.querySelector('.explorer-history');
 let graphView=true,latest=controller.explorerSnapshot();
 const floating=floatingManager(overlay),geometry=floating.register('explorer',panel,{dragSelector:'.explorer-heading',minWidth:220,minHeight:100,widthOnly:false,defaults:(W,H,top)=>({width:Math.min(360,W-24),y:top})});
 function place(){geometry.place();}
 function render(s){latest=s;panel.hidden=!(graphView&&s.enabled);trigger.hidden=!graphView;trigger.classList.toggle('active',s.enabled&&graphView);trigger.setAttribute('aria-expanded',String(!panel.hidden));trigger.setAttribute('aria-pressed',String(s.enabled));
  // End position is a symbolic unbounded mode, not a fixed number. Numeric range grows with the walk.
  range.max=Math.max(10,s.length,s.memory==='all'?0:s.memory)+1;range.value=s.memory==='all'?range.max:s.memory;
  value.textContent=s.memory==='all'?'Всі':String(s.memory);range.setAttribute('aria-valuetext',value.textContent);
  back.disabled=s.length<2;reset.disabled=!s.length;
  status.textContent=!s.available?'Немає побудованих вершин':!s.length?'Оберіть початкову вершину.':`${s.length} відвід. · ${s.neighbors} суміжних`;
  history.textContent=s.path.map(p=>p.label).join(' → ');history.hidden=!s.length;history.title=s.path.at(-1)?.label??'';history.scrollLeft=history.scrollWidth;place();
 }
 function dismiss(){controller.setExplorerEnabled(false);if(graphView)trigger.focus();}
 trigger.onclick=()=>{if(latest.enabled){dismiss();return;}onOpen();controller.setExplorerEnabled(true);geometry.raise();if(panel.dataset.parked!=='true')range.focus({preventScroll:true});};
 back.onclick=()=>controller.backExplorer();reset.onclick=()=>controller.resetExplorer();
 range.oninput=()=>controller.setExplorerMemory(range.value===range.max?'all':Number(range.value));
 panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss();}});
 controller.subscribeExplorer(render);render(latest);
 return {setGraphView(value){graphView=value;render(latest);}};
}
