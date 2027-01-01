import {floatingManager} from './floating-panel.mjs?v=20261207-02919';
// Movable chronology controls. Only the controller builds and swaps graph slices.
export function installGraphTemporalUI({controller,trigger,panel,overlay,onOpen=()=>{}}){
 const $=s=>panel.querySelector(s),field=$('[data-temporal-field]'),mode=$('[data-temporal-mode]'),range=$('[data-temporal-year]'),from=$('[data-temporal-from]'),fromLabel=$('.temporal-from'),year=$('output'),bounds=$('.temporal-bounds'),coverage=$('.temporal-coverage'),stats=$('.temporal-stats'),prev=$('[data-temporal-prev]'),next=$('[data-temporal-next]'),speed=$('[data-temporal-speed]');
 let visible=true,latest=controller.temporalSnapshot();
 const floating=floatingManager(overlay),geometry=floating.register('temporal',panel,{dragSelector:'.temporal-heading',minWidth:260,minHeight:100,widthOnly:false,defaults:(W,H,top)=>({width:Math.min(420,W-24),y:top})});
 function place(){geometry.place();}
 function render(s){latest=s;panel.hidden=!(s.enabled&&visible);trigger.hidden=!visible;trigger.disabled=false;trigger.classList.toggle('active',s.enabled);trigger.setAttribute('aria-expanded',String(!panel.hidden));trigger.setAttribute('aria-pressed',String(s.enabled));
  trigger.title=s.active&&!s.enabled?'Часовий граф збережено; відкрийте налаштування':'Темпоральне розгортання';
  field.value=s.column;mode.value=s.mode;field.disabled=mode.disabled=s.loading;fromLabel.hidden=s.mode!=='interval';const has=s.min!==null;
  for(const input of [range,from]){input.min=s.min??0;input.max=s.max??0;input.disabled=!has||s.loading;}
  range.value=s.year??0;from.value=s.from??0;range.setAttribute('aria-valuetext',has?String(s.year):'Немає дат');from.setAttribute('aria-valuetext',has?String(s.from):'Немає дат');
  year.textContent=has?(s.mode==='interval'?`${s.from}–${s.year}`:String(s.year)):'—';bounds.textContent=has?`${s.min}–${s.max}`:'Немає однозначних років';
  coverage.textContent=`Датовано: ${s.dated} із ${s.total} · без однозначного року: ${s.undated}`;
  const a=s.applied;stats.textContent=s.pending?'Налаштовано часову побудову. Натисніть «Побудувати».':s.busy?'Побудова часового зрізу…':a?`${a.records} записів · ${s.vertices} вершин · ${s.edges} ребер · ${s.playing?'триває':s.layoutEnabled?'розміщення':'пауза'}`:'Натисніть «Побудувати».';
  prev.disabled=!has||s.loading||s.year<=s.min;next.disabled=!has||s.loading||s.year>=s.max;speed.value=String(s.speed);place();
 }
 function dismiss(){controller.setTemporalEnabled(false);if(visible)trigger.focus();}
 trigger.onclick=()=>{if(latest.enabled){dismiss();return;}onOpen();controller.setTemporalEnabled(true);geometry.raise();if(panel.dataset.parked!=='true')field.focus({preventScroll:true});};
 field.onchange=()=>controller.setTemporalColumn(field.value);mode.onchange=()=>controller.setTemporalMode(mode.value);
 range.oninput=()=>controller.setTemporalYear(Number(range.value));from.oninput=()=>controller.setTemporalFrom(Number(from.value));
 prev.onclick=()=>controller.setTemporalYear(latest.year-1);next.onclick=()=>controller.setTemporalYear(latest.year+1);speed.onchange=()=>controller.setTemporalSpeed(speed.value);
 panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss();}});
 controller.subscribeTemporal(render);render(latest);
 return {dismiss,setGraphView(value){visible=value;render(latest);}};
}
