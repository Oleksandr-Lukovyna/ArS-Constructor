// Stateless DOM helpers. Importing this module does not modify the document.
export const $=id=>document.getElementById(id);
export const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n;};
export const setStyle=(node,key,value)=>{if(node.style[key]!==value)node.style[key]=value;};
export const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export function check(text,checked,fn){const l=el('label',undefined,'checkrow'),i=el('input');i.type='checkbox';i.checked=checked;i.onchange=()=>fn(i.checked);l.append(i,el('span',text));return l;}
export function button(text,fn){const b=el('button',text);b.onclick=fn;return b;}
export function selectControl(label,options,value,fn){const l=el('label',undefined,'control');l.append(el('span',label));const s=el('select');for(const [v,t] of options){const o=el('option',t);o.value=v;s.append(o);}s.value=value;s.onchange=()=>fn(s.value);l.append(s);return l;}
export function rangeControl(label,min,max,step,value,fn){const l=el('label',undefined,'control');const i=el('input'),o=el('output',String(value));i.type='range';Object.assign(i,{min,max,step,value});i.oninput=()=>{o.textContent=i.value;fn(Number(i.value));};l.append(el('span',label),i,o);return l;}
export function colorControl(label,value,fn){const l=el('label',undefined,'control'),i=el('input');i.type='color';i.value=value;i.oninput=()=>fn(i.value);l.append(el('span',label),i);return l;}
export function numberControl(label,min,max,step,value,fn){
 const l=el('label',undefined,'control'),i=el('input');
 i.type='number';Object.assign(i,{min,max,step,value});
 let committed=value;
 const commit=()=>{
  const n=i.valueAsNumber;
  if(!Number.isFinite(n)){i.value=String(committed);return;}
  const next=Math.max(min,Math.min(max,n));
  i.value=String(next);
  if(next===committed)return;
  committed=next;fn(next);
 };
 i.onchange=commit;
 i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();commit();i.blur();}else if(e.key==='Escape'){i.value=String(committed);i.blur();}};
 // Синхронізуємо парні межі без перемальовування всієї панелі.
 i.syncValue=n=>{committed=n;i.value=String(n);};
 l.append(el('span',label),i);return l;
}

// Shared collapsible settings component, independent of its parent panel.
export function panelSection(title,{className='',open=false}={}){
 const section=el('details',undefined,['panel-section',className].filter(Boolean).join(' '));
 section.open=open;section.append(el('summary',title));return section;
}
