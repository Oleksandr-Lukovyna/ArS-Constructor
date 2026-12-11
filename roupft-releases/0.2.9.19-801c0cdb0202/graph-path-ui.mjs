import {floatingManager} from './floating-panel.mjs?v=20261207-02919';
export function installGraphPathUI({controller,trigger,panel,overlay,onOpen=()=>{}}){
 let open=false,visible=true,entries=[];
 const inputs=[...panel.querySelectorAll('input[type=search]')],selects=[...panel.querySelectorAll('select')],result=panel.querySelector('output'),list=panel.querySelector('ol'),find=panel.querySelector('[data-path-find]'),prev=panel.querySelector('[data-path-prev]'),next=panel.querySelector('[data-path-next]');
 const geometry=floatingManager(overlay).register('paths',panel,{dragSelector:'.paths-heading',minWidth:250,minHeight:140,widthOnly:true,defaults:(W,H,top)=>({width:Math.min(430,W-24),y:top})});
 const fold=s=>String(s).normalize('NFC').toLocaleLowerCase('uk');
 function fill(i){const select=selects[i],old=select.value,q=fold(inputs[i].value.trim()),matches=entries.filter(e=>fold(e.label+' '+e.type).includes(q));select.replaceChildren(new Option('Оберіть вершину…',''));for(const e of matches.slice(0,100))select.add(new Option(`${e.label} · ${e.type}`,e.id));if(matches.slice(0,100).some(e=>e.id===old))select.value=old;else if(matches.length===1)select.value=matches[0].id;panel.querySelectorAll('.path-match-count')[i].textContent=`${matches.length} збігів${matches.length>100?' · перші 100':''}`;}
 function render(s){prev.disabled=next.disabled=s.count<2;list.replaceChildren();result.textContent=s.message;for(const n of s.nodes){const li=document.createElement('li'),b=document.createElement('button');b.type='button';b.textContent=n.label;b.title='Перемістити камеру до вершини';b.onclick=()=>controller.focusPathNode(n.id);li.append(b);list.append(li);}geometry.place();}
 function sync(){panel.hidden=!(open&&visible);trigger.hidden=!visible;trigger.setAttribute('aria-expanded',String(!panel.hidden));trigger.classList.toggle('active',!panel.hidden);if(!panel.hidden)geometry.place();}
 function dismiss(){open=false;controller.clearPath();sync();}
 function refreshEntries(){entries=controller.pathEntries();inputs.forEach((_,i)=>fill(i));}
 trigger.onclick=()=>{if(open){dismiss();return;}onOpen();open=true;refreshEntries();sync();geometry.raise();if(panel.dataset.parked!=='true')inputs[0].focus({preventScroll:true});};
 inputs.forEach((input,i)=>input.addEventListener('input',()=>{controller.clearPath();fill(i);}));selects.forEach(s=>s.onchange=()=>controller.clearPath());
 find.onclick=()=>controller.findPath(selects[0].value,selects[1].value,false);
 prev.onclick=()=>controller.stepPath(-1);next.onclick=()=>controller.stepPath(1);
 panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();dismiss();trigger.focus();}});
 controller.subscribePath(render);controller.subscribePathGraph(()=>{if(open)refreshEntries();});render(controller.pathSnapshot());sync();
 return {dismiss,setGraphView(v){visible=v;sync();}};
}
