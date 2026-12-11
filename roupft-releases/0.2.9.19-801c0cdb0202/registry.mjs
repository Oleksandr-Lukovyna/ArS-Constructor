import {floatingManager} from './floating-panel.mjs?v=20261207-02919';
import {rowMarks,markedParts} from './bibliography-slice.mjs?v=20261203-021';
// Table presentation and source-record display. No dependency on Sigma or ForceAtlas2.
import {columnFilterIcon} from './icons.mjs?v=20261207-02919';
import {$,el,setStyle,clamp,check,button,selectControl,rangeControl,numberControl,panelSection} from './ui-controls.mjs?v=20261203-50';
import {COLUMNS,col,workingRows,sortedRows,columnGroups} from './model.mjs?v=20261205-02911';

import {filterTemporalRows} from './graph-temporal.mjs?v=20261203-027';

export function createRegistry({state,getRows,getRow,selected,matrix,changeData,clearFilters,isCollapsed,onPreferencesChange,onSelectRecord=()=>{},onOpenRegistry=()=>{}}){
let filterPopup=null,filterAnchor=null,pageSize=200,slice=null,slicePage=0;
let recordFocus={entries:[]},linkedRows=new Set();
// Row IDs are stable across page, filter and sort changes. No table selection changes filters.
function updateSourceInfo(data=matrix()){
 const info=$('registrySourceInfo');info.hidden=!linkedRows.size;if(!linkedRows.size){info.textContent='';return;}
 const visible=data.reduce((n,r)=>n+Number(linkedRows.has(r.excelRow)),0);
 info.textContent=`Джерельні рядки: ${visible} / ${linkedRows.size}${visible<linkedRows.size?' · решта поза вибіркою':''}`;
 info.title='Відповідності останнього побудованого графа; чинні фільтри не змінено.';
}
function paintCorrespondences(){
 const entries=new Map();for(const e of recordFocus.entries){if(!entries.has(e.row))entries.set(e.row,[]);entries.get(e.row).push(e);}
 for(const host of [$('tableWrap'),sliceWrap]){
  for(const tr of host.querySelectorAll('tbody tr[data-excel-row]')){
   const id=Number(tr.dataset.excelRow),picks=entries.get(id)??[],linked=linkedRows.has(id),rowPick=picks.find(e=>e.column===null);
   tr.classList.toggle('source-linked-row',linked);tr.classList.toggle('record-selected-row',!!rowPick);tr.classList.toggle('record-missing-row',!!rowPick&&!rowPick.represented);
   // Only the current and formerly highlighted cells need individual updates.
   for(const cell of tr.querySelectorAll('.record-selected-cell,.source-linked-cell,.record-missing-cell'))cell.classList.remove('record-selected-cell','source-linked-cell','record-missing-cell');
   const marks=linked&&slice?.selection?rowMarks(getRow(id),slice.selection):new Map();
   if(picks.length||marks.size)for(const cell of tr.cells){
    const pick=picks.find(e=>e.column===cell.dataset.column);cell.classList.toggle('source-linked-cell',marks.has(cell.dataset.column));cell.classList.toggle('record-selected-cell',!!pick);cell.classList.toggle('record-missing-cell',!!pick&&!pick.represented);
   }
   const number=tr.cells[0];if(number)number.setAttribute('aria-pressed',String(!!rowPick));
  }
 }
}
function updateRecordFocus(s){recordFocus=s;paintCorrespondences();}
function bindRecordCells(host,fromSlice=false){
 let pointer=null;
 host.addEventListener('pointerdown',e=>{pointer={x:e.clientX,y:e.clientY};});
 const activate=e=>{
  const cell=e.target.closest('td[data-column]'),tr=cell?.closest('tr[data-excel-row]');if(!tr||!host.contains(tr)||e.target.closest('button,a,input,select,textarea'))return;
  if(e.type==='click'){
   if(e.button!==0||cancelTableResize||cancelColumnDrag||cell.closest('.table-resizing,.column-dragging')||window.getSelection()?.toString()||pointer&&Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>5)return;
   const r=cell.getBoundingClientRect();if(!fromSlice&&Math.min(e.clientX-r.left,r.right-e.clientX,e.clientY-r.top,r.bottom-e.clientY)<4)return;
  }else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){const next=e.key==='ArrowLeft'?cell.previousElementSibling:e.key==='ArrowRight'?cell.nextElementSibling:e.key==='ArrowUp'?tr.previousElementSibling?.cells[cell.cellIndex]:tr.nextElementSibling?.cells[cell.cellIndex];if(next){e.preventDefault();next.focus();}return;}else if(e.key!=='Enter'&&e.key!==' ')return;else e.preventDefault();
  const row=getRow(Number(tr.dataset.excelRow));if(!row)return;
  onSelectRecord(row,cell.dataset.column==='__row__'?null:cell.dataset.column,!!(e.metaKey||e.ctrlKey||e.shiftKey),fromSlice);
 };
 host.addEventListener('click',activate);host.addEventListener('keydown',activate);
}
function prepareRecordCell(cell,id){cell.tabIndex=id==='__row__'?0:-1;cell.title=id==='__row__'?'Вибрати запис у графі; ⌘/Ctrl/Shift — додати до вибору':'Вибрати відповідні вершини; ⌘/Ctrl/Shift — додати до вибору';if(id==='__row__')cell.setAttribute('role','button');}
function revealLinkedRows(){
 const data=sortedRows(matrix(),state.sort),i=data.findIndex(r=>linkedRows.has(r.excelRow));
 if(i<0){updateSourceInfo(data);return;}state.page=Math.floor(i/(pageSize||Math.max(1,data.length)));renderTable();
 const target=$('tableWrap').querySelector(`tr[data-excel-row="${data[i].excelRow}"]`);target?.scrollIntoView({block:'nearest',inline:'nearest'});
}

function toggleColumn(id,on){if(on&&!state.selected.includes(id))state.selected.push(id);if(!on){state.selected=state.selected.filter(x=>x!==id);delete state.filters[id];if(state.sort?.id===id)state.sort=null;}changeData();}
function registryHeader(){
 const content=el('div',undefined,'header-content registry-header');
 content.append(el('span','№','registry-number'));return content;
}
// Group checkbox changes visibility only; it never creates graph rules.
const columnGroupOpen=new Map();
function renderColumnMenu(target){
 for(const old of target.querySelectorAll('.column-class-group'))columnGroupOpen.set(old.dataset.classId,old.open);
 target.replaceChildren();target.append(button('Усі колонки',()=>{state.selected=COLUMNS.map(c=>c.id);changeData();}),button('Очистити вибір',()=>{state.selected=[];state.filters={};state.sort=null;changeData();}));
 for(const group of columnGroups(undefined,{includeAttributes:true})){
  const box=el('details',undefined,'panel-section column-class-group');box.dataset.classId=group.id;box.open=columnGroupOpen.get(group.id)??false;
  box.addEventListener('toggle',()=>columnGroupOpen.set(group.id,box.open));
  const summary=el('summary'),all=group.members.every(id=>state.selected.includes(id)),some=group.members.some(id=>state.selected.includes(id));
  const toggle=el('input');toggle.type='checkbox';toggle.checked=all;toggle.indeterminate=some&&!all;toggle.setAttribute('aria-label',`Усі колонки: ${group.label}`);
  toggle.addEventListener('click',e=>e.stopPropagation());toggle.onchange=()=>{
   if(toggle.checked)state.selected=[...new Set([...state.selected,...group.members])];
   else{state.selected=state.selected.filter(id=>!group.members.includes(id));for(const id of group.members)delete state.filters[id];if(group.members.includes(state.sort?.id))state.sort=null;}
   changeData();
  };
  const count=el('small',`${group.members.filter(id=>state.selected.includes(id)).length}/${group.members.length}`);summary.append(toggle,el('span',group.label),count);box.append(summary);
  const body=el('div',undefined,'column-class-members');for(const id of state.order.filter(id=>group.members.includes(id)))body.append(check(col(id).label,state.selected.includes(id),v=>toggleColumn(id,v)));box.append(body);target.append(box);
 }
}

// Живе перетягування колонок: геометричний перегляд, потім єдина зміна порядку.
let cancelColumnDrag=null;
function installColumnDragging(grip,table,id){
  grip.title='Натиснути — сортувати; перетягнути — перемістити колонку';
  grip.setAttribute('aria-label','Сортувати або перетягнути колонку '+col(id).label);
  let suppressSort=false;grip.addEventListener('click',e=>{if(suppressSort){e.preventDefault();e.stopImmediatePropagation();suppressSort=false;}},true);
  grip.draggable=false;
  grip.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary||cancelColumnDrag||cancelTableResize)return;
    e.preventDefault();closeFilter();
    const wrap=$('tableWrap'), headers=[...table.tHead.rows[0].cells].slice(1);
    const ids=headers.map(h=>h.dataset.column), from=ids.indexOf(id);
    if(from<0||ids.length<2)return;
    const left=wrap.getBoundingClientRect().left+wrap.clientLeft;
    const boxes=headers.map(h=>{const b=h.getBoundingClientRect();return {left:b.left-left+wrap.scrollLeft,width:b.width};});
    const groups=headers.map((_,i)=>[...table.rows].map(row=>row.cells[i+1]));
    const source=boxes[from], offset=e.clientX-left+wrap.scrollLeft-source.left;
    const pointer=e.pointerId,startX=e.clientX,startY=e.clientY;
    let clientX=e.clientX,clientY=e.clientY,target=from,active=false,frame=0,done=false;
    const shifts=Array(ids.length).fill(null);
    function shift(i,dx){
      if(shifts[i]===dx)return;shifts[i]=dx;
      for(const cell of groups[i]){
        cell.style.setProperty('--column-shift',`${dx}px`);
        cell.classList.toggle('column-shifted',dx!==0||i===from);
      }
    }
    function paint(){
      if(done)return;
      if(!table.isConnected){finish(false);return;}
      if(active){
        const r=wrap.getBoundingClientRect(), edge=42;
        const x0=r.left+wrap.clientLeft, x1=x0+wrap.clientWidth;
        // Горизонтальне автопрокручування, коли курсор біля краю таблиці.
        if(clientY>=r.top-20&&clientY<=r.bottom+20){
          const speed=clientX<x0+edge?-Math.min(20,(x0+edge-clientX)*.45):clientX>x1-edge?Math.min(20,(clientX-(x1-edge))*.45):0;
          if(speed)wrap.scrollLeft+=speed;
        }
        const min=boxes[0].left,max=boxes.at(-1).left+boxes.at(-1).width-source.width;
        const x=Math.max(min,Math.min(max,clientX-x0+wrap.scrollLeft-offset));
        // Use the moving column's leading edge in its travel direction so even
        // unequal column widths can be moved to either end of the table.
        const dx=x-source.left;
        if(dx>0){target=from;for(let i=from+1;i<boxes.length;i++)if(x+source.width>=boxes[i].left+boxes[i].width/2)target=i;}
        else if(dx<0){target=from;for(let i=from-1;i>=0;i--)if(x<=boxes[i].left+boxes[i].width/2)target=i;}
        else target=from;
        for(let i=0;i<boxes.length;i++)shift(i,i===from?dx:from<target&&i>from&&i<=target?-source.width:target<from&&i>=target&&i<from?source.width:0);
      }
      frame=requestAnimationFrame(paint);
    }
    function move(ev){
      if(ev.pointerId!==pointer)return;
      clientX=ev.clientX;clientY=ev.clientY;
      if(!active&&Math.hypot(clientX-startX,clientY-startY)>4){
        active=true;table.classList.add('column-dragging');
        for(const cell of groups[from])cell.classList.add('column-lifted');
        frame=requestAnimationFrame(paint);
      }
    }
    function finish(commit){
      if(done)return;done=true;cancelAnimationFrame(frame);cancelColumnDrag=null;if(active){suppressSort=true;setTimeout(()=>suppressSort=false,0);}
      grip.removeEventListener('pointermove',move);grip.removeEventListener('pointerup',up);grip.removeEventListener('pointercancel',cancel);grip.removeEventListener('lostpointercapture',cancel);
      document.removeEventListener('keydown',key,true);window.removeEventListener('blur',cancel);
      if(grip.hasPointerCapture(pointer))grip.releasePointerCapture(pointer);
      table.classList.remove('column-dragging');
      for(const cells of groups)for(const cell of cells){cell.classList.remove('column-lifted','column-shifted');cell.style.removeProperty('--column-shift');}
      if(commit&&active&&target!==from&&table.isConnected){
        const ordered=[...ids];ordered.splice(from,1);ordered.splice(target,0,id);
        // Приховані колонки залишаються у своїх позиціях. Граф та фільтри не змінюються.
        const visible=new Set(ids);let i=0;
        state.order=state.order.map(k=>visible.has(k)?ordered[i++]:k);
        const sx=wrap.scrollLeft,sy=wrap.scrollTop;renderTable();wrap.scrollLeft=sx;wrap.scrollTop=sy;
      }
    }
    function up(ev){if(ev.pointerId===pointer){clientX=ev.clientX;clientY=ev.clientY;if(active){cancelAnimationFrame(frame);paint();}finish(true);}}
    function cancel(){finish(false);}
    function key(ev){if(ev.key==='Escape'){ev.preventDefault();finish(false);}}
    cancelColumnDrag=cancel;
    grip.addEventListener('pointermove',move);grip.addEventListener('pointerup',up);grip.addEventListener('pointercancel',cancel);grip.addEventListener('lostpointercapture',cancel);
    document.addEventListener('keydown',key,true);window.addEventListener('blur',cancel);
    grip.setPointerCapture(pointer);
  });
}
// Розміри таблиці належать лише до представлення даних.
const TABLE_RESIZE={hit:6,minColumn:100,minNumberColumn:46,minRow:20,minHeader:24,maxColumn:1800,maxRow:1500};
// Presentation only: sizes are stored in unscaled CSS pixels.
const TABLE_APPEARANCE={fontPx:12,scalePercent:80,rowHeight:40,rowPadding:4,autoRows:false,rowClip:0,rowWrap:"wrap",hoverText:true,headerFontPx:12,headerScalePercent:100,headerHeight:40,headerPadding:2,autoHeader:false,headerClip:0,headerWrap:'wrap',headerMode:'fixed'};
const tableScale=()=>TABLE_APPEARANCE.scalePercent/100;
// Header scaling affects vertical geometry only: both sections share column widths.
const headerScale=()=>tableScale()*TABLE_APPEARANCE.headerScalePercent/100;
const rowId=row=>row.dataset.excelRow===undefined?'__header__':Number(row.dataset.excelRow);
function effectiveRowHeight(id){
 if(rowHeights.has(id))return rowHeights.get(id);
 return id==='__header__'?(TABLE_APPEARANCE.autoHeader?undefined:TABLE_APPEARANCE.headerHeight):(TABLE_APPEARANCE.autoRows?undefined:TABLE_APPEARANCE.rowHeight);
}
const columnWidths=new Map(),rowHeights=new Map();
let cancelTableResize=null;
function setFixedTableWidths(table){
 const cols=[...table.querySelectorAll('colgroup > col')];
 let total=0;
 for(const c of cols){const id=c.dataset.column,w=(columnWidths.get(id)??(id==='__row__'?55:165))*tableScale();c.style.width=`${w}px`;total+=w;}
 table.classList.add('table-sized');table.style.width=`${total}px`;
}
function setRowHeight(row,height){
 const header=rowId(row)==='__header__',scale=header?headerScale():tableScale();
 if(height===undefined){row.classList.remove('row-sized');row.style.removeProperty('--row-height');row.style.removeProperty('--row-cell-padding');return;}
 const px=height*scale,pad=(header?TABLE_APPEARANCE.headerPadding:TABLE_APPEARANCE.rowPadding)*scale;
 row.classList.add('row-sized');row.style.setProperty('--row-height',`${px}px`);
 // Even a very small height must not be expanded by the requested padding.
 row.style.setProperty('--row-cell-padding',`${Math.max(0,Math.min(pad,px-1))}px`);
}
function installTableResizing(table){
 const wrap=$('tableWrap'),headers=[...table.tHead.rows[0].cells];
 function boundary(e){
  if(cancelColumnDrag||e.target.closest('.grip,button,input,select,textarea'))return null;
  const cell=e.target.closest('th,td');if(!cell||cell.closest('table')!==table)return null;
  const r=cell.getBoundingClientRect(),hit=Math.min(TABLE_RESIZE.hit,Math.max(2,tableScale()*TABLE_RESIZE.hit),r.height/3,r.width/3);
  const row=cell.parentElement;
  if(Math.abs(e.clientY-r.bottom)<=hit&&(cell.tagName==='TD'||(Math.abs(e.clientX-r.right)>hit&&(cell.cellIndex===0||Math.abs(e.clientX-r.left)>hit))))return {kind:'row',row,id:cell.tagName==='TH'?'__header__':Number(row.dataset.excelRow)};
  if(Math.abs(e.clientX-r.right)<=hit)return {kind:'column',id:cell.dataset.column,header:headers[cell.cellIndex]};
  // Ліва межа клітинки — права межа попереднього стовпчика.
  if(cell.cellIndex>0&&Math.abs(e.clientX-r.left)<=hit){const header=headers[cell.cellIndex-1];return {kind:'column',id:header.dataset.column,header};}
  // Верхня межа рядка — нижня межа попереднього запису.
  if(cell.tagName==='TD'&&Math.abs(e.clientY-r.top)<=hit){const prev=row.previousElementSibling;if(prev)return {kind:'row',row:prev,id:Number(prev.dataset.excelRow)};const head=table.tHead.rows[0];if(Math.abs(e.clientY-headers[cell.cellIndex].getBoundingClientRect().bottom)<=hit)return {kind:'row',row:head,id:'__header__'};}
  return null;
 }
 function cursor(kind){table.classList.toggle('resize-col',kind==='column');table.classList.toggle('resize-row',kind==='row');}
 table.addEventListener('pointermove',e=>{if(!cancelTableResize)cursor(boundary(e)?.kind);});
 table.addEventListener('pointerleave',()=>{if(!cancelTableResize)cursor(null);});
 table.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary||cancelTableResize||cancelColumnDrag)return;
  const b=boundary(e);if(!b)return;
  e.preventDefault();e.stopPropagation();closeFilter();
  const pointer=e.pointerId,startX=e.clientX,startY=e.clientY,kind=b.kind;
  const oldWidths=new Map(columnWidths),oldHeight=rowHeights.get(b.id);
  const scale=kind==='row'&&b.id==='__header__'?headerScale():tableScale(),initial=(kind==='column'?b.header.getBoundingClientRect().width:b.row.getBoundingClientRect().height)/scale;
  if(kind==='column'){
   // Фіксуємо фактичні ширини перед першим рухом, щоб сусіди не змінювалися самі.
   for(const h of headers)columnWidths.set(h.dataset.column,h.getBoundingClientRect().width/scale);
   setFixedTableWidths(table);
  }
  let done=false,moved=false;
  cursor(kind);table.classList.add('table-resizing');
  function move(ev){
   if(ev.pointerId!==pointer)return;
   const delta=(kind==='column'?ev.clientX-startX:ev.clientY-startY)/scale;
   if(Math.abs(delta)<1&&!moved)return;moved=true;
   if(kind==='column'){
    const min=b.id==='__row__'?TABLE_RESIZE.minNumberColumn:TABLE_RESIZE.minColumn;
    columnWidths.set(b.id,clamp(Math.round(initial+delta),min,TABLE_RESIZE.maxColumn));setFixedTableWidths(table);
   }else{const height=clamp(Math.round(initial+delta),b.id==='__header__'?TABLE_RESIZE.minHeader:TABLE_RESIZE.minRow,TABLE_RESIZE.maxRow);rowHeights.set(b.id,height);setRowHeight(b.row,height);}
  }
  function finish(commit){
   if(done)return;done=true;cancelTableResize=null;
   wrap.removeEventListener('pointermove',move);wrap.removeEventListener('pointerup',up);wrap.removeEventListener('pointercancel',cancel);wrap.removeEventListener('lostpointercapture',cancel);
   document.removeEventListener('keydown',key,true);window.removeEventListener('blur',cancel);
   if(wrap.hasPointerCapture(pointer))wrap.releasePointerCapture(pointer);
   table.classList.remove('table-resizing');cursor(null);
   if(!commit||!moved){
    if(kind==='column'){columnWidths.clear();for(const [k,w] of oldWidths)columnWidths.set(k,w);setFixedTableWidths(table);}
    else{if(oldHeight===undefined)rowHeights.delete(b.id);else rowHeights.set(b.id,oldHeight);setRowHeight(b.row,effectiveRowHeight(b.id));}
   }
  }
  function up(ev){if(ev.pointerId===pointer){move(ev);finish(true);}}
  function cancel(){finish(false);}
  function key(ev){if(ev.key==='Escape'){ev.preventDefault();finish(false);}}
  cancelTableResize=cancel;
  wrap.addEventListener('pointermove',move);wrap.addEventListener('pointerup',up);wrap.addEventListener('pointercancel',cancel);wrap.addEventListener('lostpointercapture',cancel);
  document.addEventListener('keydown',key,true);window.addEventListener('blur',cancel);wrap.setPointerCapture(pointer);
 },true);
}
// Three header modes, with an upward wheel gesture first revealing the header.
let headerHiddenPx=0,lastRegistryScrollTop=0;
function headerHeightPx(){return $('tableWrap').querySelector('thead')?.getBoundingClientRect().height||0;}
function setHeaderHidden(px){
 const wrap=$('tableWrap');headerHiddenPx=clamp(px,0,Math.min(headerHeightPx(),Math.max(0,wrap.scrollTop)));
 wrap.style.setProperty('--header-sticky-top',`${-headerHiddenPx}px`);
}
function resetHeaderMotion(){lastRegistryScrollTop=$('tableWrap').scrollTop;setHeaderHidden(0);}
function updateHeaderScroll(){
 const wrap=$('tableWrap'),now=Math.max(0,wrap.scrollTop),delta=now-lastRegistryScrollTop;lastRegistryScrollTop=now;
 if(delta&&filterPopup)closeFilter();
 if(TABLE_APPEARANCE.headerMode!=='reveal'||now<=0){setHeaderHidden(0);return;}
 if(delta>0)setHeaderHidden(headerHiddenPx+delta);
 else if(delta<0)setHeaderHidden(0); // scrollbar, keyboard or programmatic scrolling
}
function revealBeforeScroll(e){
 const wrap=$('tableWrap');if(TABLE_APPEARANCE.headerMode!=='reveal'||headerHiddenPx<=0||e.deltaY>=0||Math.abs(e.deltaX)>Math.abs(e.deltaY)||e.ctrlKey||e.shiftKey||!e.cancelable)return;
 const factor=e.deltaMode===1?16:e.deltaMode===2?wrap.clientHeight:1;
 // The gesture that finishes revealing the header leaves the records in place.
 // The next upward wheel event can scroll normally.
 e.preventDefault();
 closeFilter();
 setHeaderHidden(headerHiddenPx+e.deltaY*factor);
}
$('tableWrap').addEventListener('scroll',updateHeaderScroll,{passive:true});
$('tableWrap').addEventListener('wheel',revealBeforeScroll,{passive:false});
$('tableWrap').addEventListener('focusin',e=>{if(e.target.closest('thead')&&TABLE_APPEARANCE.headerMode==='reveal')setHeaderHidden(0);});
function applyTableAppearance(){
 hideCellPreview(); cancelColumnDrag?.();cancelTableResize?.();closeFilter();
 const wrap=$('tableWrap'),a=TABLE_APPEARANCE,scale=tableScale(),hs=headerScale();
 wrap.dataset.headerMode=a.headerMode;
 wrap.dataset.rowWrap=a.rowWrap;wrap.dataset.headerWrap=a.headerWrap;
 wrap.style.setProperty('--table-body-clip',`${a.rowClip*scale}px`);
 wrap.style.setProperty('--table-header-clip',`${a.headerClip*hs}px`);
 wrap.style.setProperty('--table-control-size',`${Math.min(24,Math.max(12,18*hs/.8))}px`);
 wrap.style.setProperty('--table-font',`${a.fontPx}px`);
 wrap.style.setProperty('--table-header-font',`${a.headerFontPx}px`);
 wrap.style.setProperty('--table-body-padding',`${a.rowPadding*scale}px`);
 wrap.style.setProperty('--table-header-padding',`${a.headerPadding*hs}px`);
 wrap.style.setProperty('--table-name-padding',`${2*hs}px`);
 for(const [key,px] of Object.entries({'min-col':125,'max-col':350,'number-col':55}))wrap.style.setProperty(`--table-${key}`,`${px*scale}px`);
 const table=wrap.querySelector('table');
 if(table){setFixedTableWidths(table);for(const row of table.rows)setRowHeight(row,effectiveRowHeight(rowId(row)));}
 resetHeaderMotion();scheduleTableArea();if(slice)renderSlice();paintCorrespondences();
}
const registryFrameObserver=new ResizeObserver(()=>{
 const wrap=$('tableWrap'),table=wrap.querySelector('table');
 if(!table||!wrap.clientWidth||!wrap.clientHeight)return;
 wrap.dataset.centeredX=String(table.offsetWidth<wrap.clientWidth-1);
 wrap.dataset.centeredY=String(table.offsetHeight<wrap.clientHeight-1);
});
registryFrameObserver.observe($('tableWrap'));
function renderTable(){hideCellPreview();closeFilter();cancelColumnDrag?.();cancelTableResize?.();const active=selected(),data=sortedRows(matrix(),state.sort),limit=pageSize||Math.max(1,data.length),pages=Math.ceil(data.length/limit);state.page=Math.max(0,Math.min(state.page,pages-1));$('matrixStats').title=`Робоча матриця: ${data.length} × ${active.length} · з ${getRows().length} рядків`;const t=state.timeFilter,period=t?` · ${col(t.column).label}: ${t.year===null?'немає дат':t.from===null?'до '+t.year:t.from+'–'+t.year}`:'';$('matrixStats').textContent=`${data.length} рядків × ${active.length} колонок${period}`;$('matrixStats').title+=period;$('clearFilters').classList.toggle('active',!!t||Object.keys(state.filters).length>0);updateSourceInfo(data);
 renderColumnMenu($('columnMenu'));const table=el('table'),thead=el('thead'),tr=el('tr');const rowHeader=el('th');rowHeader.append(registryHeader());rowHeader.dataset.column='__row__';tr.append(rowHeader);const cols=el('colgroup');for(const id of ['__row__',...active]){const c=el('col');c.dataset.column=id;cols.append(c);}table.append(cols);
 for(const id of active){const th=el('th');th.dataset.column=id;
 const f=button('',()=>openFilter(id,f));f.type='button';f.title='Фільтрувати значення';f.setAttribute('aria-label',`Фільтр ${col(id).label}`);f.setAttribute('aria-expanded','false');f.className='filterbutton'+(Object.hasOwn(state.filters,id)?' active':'');f.append(columnFilterIcon());const n=button(col(id).label+(state.sort?.id===id?(state.sort.dir==='asc'?' ↑':' ↓'):''),()=>{state.sort={id,dir:state.sort?.id===id&&state.sort.dir==='asc'?'desc':'asc'};state.page=0;renderTable();});n.className='name';n.title='Сортувати';n.append(el('span',n.textContent));n.removeChild(n.firstChild);const headerContent=el('div',undefined,'header-content');n.classList.add('column-drag-surface');installColumnDragging(n,table,id);headerContent.append(n,f);th.append(headerContent);tr.append(th);}
 setRowHeight(tr,effectiveRowHeight('__header__'));thead.append(tr);table.append(thead);const tbody=el('tbody');const visibleRows=data.slice(state.page*limit,(state.page+1)*limit);for(const r of visibleRows){const line=el('tr');line.dataset.excelRow=String(r.excelRow);for(const id of ['__row__',...active]){const cell=el('td');cell.dataset.column=id;prepareRecordCell(cell,id);cell.append(el('div',id==='__row__'?String(r.excelRow):r.values[id]??'','cell-content'));line.append(cell);}setRowHeight(line,effectiveRowHeight(r.excelRow));tbody.append(line);}table.append(tbody);const oldTable=$('tableWrap').querySelector('table');if(oldTable)registryFrameObserver.unobserve(oldTable);$('tableWrap').replaceChildren(table);registryFrameObserver.observe(table);setFixedTableWidths(table);installTableResizing(table);resetHeaderMotion();$('pageInfo').textContent=`${data.length?state.page+1:0} / ${pages} · ${visibleRows.length} із ${data.length} записів`;$('prev').disabled=state.page===0;$('next').disabled=state.page+1>=pages;renderPageNumbers(pages);scheduleTableArea();if(slice)renderSlice();paintCorrespondences();
}
// Keep a compact window of numbered pages, including the first and last.
function renderPageNumbers(pages){
 const host=$('pageNumbers'),current=state.page+1;host.replaceChildren();
 if(!pages)return;
 const start=Math.max(1,Math.min(current-2,pages-4));
 const indices=[...new Set([1,...Array.from({length:Math.min(5,pages)},(_,i)=>start+i),pages])].sort((a,b)=>a-b);
 let last=0;
 for(const n of indices){
  if(n-last>1){const dots=el('span','…','page-ellipsis');dots.setAttribute('aria-hidden','true');host.append(dots);}
  const b=button(String(n),()=>{state.page=n-1;renderTable();$('tableWrap').scrollTop=0;$('pageNumbers').querySelector('[aria-current=page]')?.focus({preventScroll:true});});b.type='button';b.setAttribute('aria-label',`Сторінка ${n}`);
  if(n===current)b.setAttribute('aria-current','page');host.append(b);last=n;
 }
}
// Delegated, viewport-positioned full-cell preview; independent of the table scrollport.
let previewCell=null,previewTimer=0,previewCloseTimer=0,cellPreview=null;
function hideCellPreview(){clearTimeout(previewTimer);clearTimeout(previewCloseTimer);previewTimer=previewCloseTimer=0;previewCell=null;cellPreview?.remove();cellPreview=null;}
function schedulePreviewClose(){clearTimeout(previewTimer);previewTimer=0;clearTimeout(previewCloseTimer);previewCloseTimer=setTimeout(hideCellPreview,180);}
function showCellPreview(cell){
 if(!TABLE_APPEARANCE.hoverText||!cell.isConnected||filterPopup||cancelTableResize||cancelColumnDrag)return;
 const source=cell.querySelector('.cell-content,.name,.registry-header'),value=source?.textContent;
 if(!value?.trim())return;
 const p=el('div',value,'cell-preview');p.setAttribute('role','tooltip');p.style.fontSize=getComputedStyle(source).fontSize;
 p.addEventListener('pointerenter',()=>clearTimeout(previewCloseTimer));
 p.addEventListener('pointerleave',e=>{if(!cell.contains(e.relatedTarget))schedulePreviewClose();});
 document.body.append(p);cellPreview=p;
 const r=cell.getBoundingClientRect(),b=p.getBoundingClientRect(),gap=5,edge=8,above=r.top-b.height-gap,below=r.bottom+gap;
 p.style.left=`${clamp(r.left+(r.width-b.width)/2,edge,Math.max(edge,innerWidth-b.width-edge))}px`;
 p.style.top=`${clamp(above>=edge?above:below+b.height<=innerHeight-edge?below:above,edge,Math.max(edge,innerHeight-b.height-edge))}px`;
}
const previewWrap=$('tableWrap');
previewWrap.addEventListener('pointerover',e=>{
 const cell=e.target.closest('td,th');
 if(e.target.closest('.filterbutton,.grip')){hideCellPreview();return;}
 if(!TABLE_APPEARANCE.hoverText||!cell||e.pointerType==='touch'||filterPopup||cancelTableResize||cancelColumnDrag)return;
 if(cell===previewCell){clearTimeout(previewCloseTimer);if(!cellPreview&&!previewTimer)previewTimer=setTimeout(()=>{previewTimer=0;showCellPreview(cell);},350);return;}
 hideCellPreview();previewCell=cell;previewTimer=setTimeout(()=>{previewTimer=0;showCellPreview(cell);},350);
});
previewWrap.addEventListener('pointerout',e=>{if(!previewCell||previewCell.contains(e.relatedTarget)||cellPreview?.contains(e.relatedTarget))return;schedulePreviewClose();});
previewWrap.addEventListener('pointerdown',hideCellPreview,true);
previewWrap.addEventListener('scroll',hideCellPreview,{passive:true});
window.addEventListener('resize',hideCellPreview);window.addEventListener('blur',hideCellPreview);
function closeFilter(){filterPopup?.remove();filterPopup=null;filterAnchor?.setAttribute('aria-expanded','false');filterAnchor=null;}
// Close on an outside press, except on the active trigger: its click toggles the popup.
document.addEventListener('pointerdown',e=>{if(filterPopup&&!filterPopup.contains(e.target)&&!filterAnchor?.contains(e.target))closeFilter();},true);
function openFilter(id,anchor){hideCellPreview();if(filterPopup&&filterAnchor===anchor){closeFilter();return;}closeFilter();const counts=new Map();for(const r of filterTemporalRows(workingRows(getRows(),state.selected,state.filters,id),state.timeFilter)){const v=r.values[id]??'';counts.set(v,(counts.get(v)||0)+1);}const current=state.filters[id];for(const v of current??[])if(!counts.has(v))counts.set(v,0);const values=[...counts.keys()].sort((a,b)=>a.localeCompare(b,'uk',{numeric:true}));let chosen=new Set(current??values);const p=el('div',undefined,'filterpop');filterPopup=p;filterAnchor=anchor;anchor.setAttribute('aria-expanded','true');const pos=anchor.getBoundingClientRect();p.style.left=Math.max(5,Math.min(pos.left,window.innerWidth-365))+'px';p.style.top=Math.max(5,Math.min(pos.bottom+4,window.innerHeight-440))+'px';const search=el('input');search.type='search';search.placeholder='Пошук серед значень';const list=el('div',undefined,'filterlist');const paint=()=>{list.replaceChildren();for(const v of values.filter(v=>v.toLocaleLowerCase('uk').includes(search.value.toLocaleLowerCase('uk')))){list.append(check(`${v||'(Порожньо)'} · ${counts.get(v)}`,chosen.has(v),on=>on?chosen.add(v):chosen.delete(v)));}};search.oninput=paint;p.append(el('strong',col(id).label),search,button('Обрати всі',()=>{chosen=new Set(values);paint();}),button('Очистити',()=>{chosen.clear();paint();}),list,button('Застосувати',()=>{if(chosen.size===values.length&&values.every(v=>chosen.has(v)))delete state.filters[id];else state.filters[id]=[...chosen];closeFilter();changeData();}));document.body.append(p);paint();search.focus();}
const appearance=panelSection('Робота клітинок',{className:'registry-subsection registry-cell-settings'}),a=TABLE_APPEARANCE;
function appearanceNumber(label,id,min,max,step,key){
 const control=numberControl(label,min,max,step,a[key],x=>{a[key]=x;applyTableAppearance();});control.querySelector('input').id=id;return control;
}
function appearanceRange(label,id,min,max,key,change){
 const control=rangeControl(label,min,max,1,a[key],x=>{a[key]=x;change?.();applyTableAppearance();});control.querySelector('input').id=id;return control;
}
function heightControls(header){
 const key=header?'headerHeight':'rowHeight',auto=header?'autoHeader':'autoRows',id=header?'tableHeaderHeight':'tableRowHeight';
 const clearOverrides=()=>{if(header)rowHeights.delete('__header__');else for(const id of rowHeights.keys())if(id!=='__header__')rowHeights.delete(id);};
 const fit=button('Підлаштувати за висотою',()=>{a[auto]=true;clearOverrides();sync();applyTableAppearance();});
 fit.type='button';fit.id=header?'fitTableHeader':'fitTableRows';
 const mode=el('small',undefined,'height-mode');
 const fixed=()=>{a[auto]=false;clearOverrides();sync();};
 const slider=appearanceRange('Висота (px)',id,header?24:20,header?240:300,key,fixed);
 slider.querySelector('input').addEventListener('click',()=>{if(a[auto]){fixed();applyTableAppearance();}});
 function sync(){fit.setAttribute('aria-pressed',String(a[auto]));fit.classList.toggle('active',a[auto]);mode.textContent=a[auto]?'Автоматично за вмістом':'Фіксована висота';}
 sync();const box=el('div',undefined,'table-height-controls');box.append(slider,fit,mode);return box;
}
function wrapControl(header){
 const key=header?'headerWrap':'rowWrap';
 const control=selectControl('Текст',[['wrap','Переносити на новий рядок'],['nowrap','Один рядок (обрізати)']],a[key],x=>{a[key]=x;applyTableAppearance();});
 control.querySelector('select').id=header?'tableHeaderWrap':'tableRowWrap';return control;
}
const previewToggle=check('Повний текст при наведенні',a.hoverText,x=>{a.hoverText=x;hideCellPreview();});previewToggle.querySelector('input').id='tableHoverText';
const bodySettings=el('div',undefined,'registry-appearance-group');
bodySettings.append(el('strong','Основні клітинки'),appearanceNumber('Розмір шрифту (px)','tableFontSize',8,14,1,'fontPx'),appearanceNumber('Масштаб таблиці (%)','tableScale',30,200,5,'scalePercent'),heightControls(false),appearanceRange('Відступи (px)','tableRowPadding',0,24,'rowPadding'),appearanceRange('Нижня межа обрізання (px)','tableRowClip',0,24,'rowClip'),wrapControl(false),previewToggle);
const headerSettings=el('div',undefined,'registry-appearance-group');
const headerMode=selectControl('Поведінка заголовка',[['fixed','Закріплений'],['normal','Незакріплений'],['reveal','Показувати при русі вгору']],a.headerMode,x=>{a.headerMode=x;applyTableAppearance();});headerMode.querySelector('select').id='tableHeaderMode';
headerSettings.append(el('strong','Заголовний рядок'),appearanceNumber('Розмір шрифту (px)','tableHeaderFontSize',8,14,1,'headerFontPx'),appearanceNumber('Масштаб заголовка (%)','tableHeaderScale',50,200,5,'headerScalePercent'),heightControls(true),appearanceRange('Відступи (px)','tableHeaderPadding',0,24,'headerPadding'),appearanceRange('Нижня межа обрізання (px)','tableHeaderClip',0,24,'headerClip'),wrapControl(true),headerMode);
appearance.append(bodySettings,headerSettings,el('small','Висота, відступи й межа обрізання задані до масштабування. Межа діє при фіксованій висоті; 0 — текст до рамки клітинки. Масштаб заголовка змінює його висоту й відступи відносно таблиці, але не ширини спільних колонок.'));
// A source slice uses original row IDs, current column order and the exact graph selection.
const bibliography=$('bibliography'),shell=$('tableShell');
let tableSize={width:null,height:null},bibliographySize={width:null,height:null};
const floating=floatingManager($('graphOverlays'));
$('graphOverlays').append($('tablePane'));
const sliceHeader=el('div',undefined,'bibliography-heading'),sliceTitle=el('strong'),sliceInfo=el('span',undefined,'bibliography-info'),sliceNav=el('div',undefined,'bibliography-nav');
const slicePrev=button('‹',()=>{slicePage--;renderSlice();}),sliceNext=button('›',()=>{slicePage++;renderSlice();}),slicePageInfo=el('span');
slicePrev.setAttribute('aria-label','Попередня сторінка зрізу');sliceNext.setAttribute('aria-label','Наступна сторінка зрізу');sliceNav.append(slicePrev,slicePageInfo,sliceNext);const openRegistry=button('У реєстрі',()=>onOpenRegistry());openRegistry.className='source-open-registry';openRegistry.title='Показати джерельні рядки у робочій таблиці без зміни фільтрів';sliceHeader.append(sliceTitle,sliceInfo,openRegistry,sliceNav);
const sliceWrap=el('div',undefined,'bibliography-scroll');sliceWrap.tabIndex=0;sliceWrap.setAttribute('aria-label','Таблиця джерельних записів');
bibliography.removeAttribute('aria-live');sliceInfo.setAttribute('aria-live','polite');bibliography.append(sliceHeader,sliceWrap);
const sliceFloat=floating.register('bibliography',bibliography,{dragSelector:'.bibliography-heading',minWidth:240,minHeight:100,defaults:(W,H,top)=>({x:12,width:Math.min(W-24,bibliographySize.width??W-24),height:bibliographySize.height??Math.min(250,H*.38),bottom:true})});
function fitBibliography(){floating.place();}
function renderSlice(){
 if(!slice)return;
 const active=new Set(selected()),required=new Set();
 // A stale graph can reference a column hidden after its construction. Show it only in this slice.
 for(const node of slice.selection?.nodes??[])for(const id of node.sourceColumns??[])required.add(id);
 const items=sortedRows(slice.ids.map(getRow).filter(Boolean),state.sort).map(row=>({row,marks:rowMarks(row,slice.selection)}));
 for(const {marks} of items)for(const id of marks.keys())required.add(id);
 const columns=state.order.filter(id=>active.has(id)||required.has(id));
 const limit=pageSize||Math.max(1,items.length),pages=Math.max(1,Math.ceil(items.length/limit));slicePage=clamp(slicePage,0,pages-1);
 sliceTitle.textContent=slice.title||'Бібліографічні записи';sliceInfo.textContent=`${items.length} джерельних записів · ${columns.length} колонок`;
 sliceNav.hidden=pages<=1;slicePageInfo.textContent=`${slicePage+1} / ${pages}`;slicePrev.disabled=slicePage===0;sliceNext.disabled=slicePage+1>=pages;
 const table=el('table',undefined,'bibliography-table'),cols=el('colgroup'),thead=el('thead'),head=el('tr'),tbody=el('tbody');
 for(const id of ['__row__',...columns]){const c=el('col');c.style.width=`${(columnWidths.get(id)??(id==='__row__'?55:165))*tableScale()}px`;cols.append(c);const th=el('th',id==='__row__'?'№':col(id).label);th.scope='col';th.dataset.column=id;head.append(th);}
 table.style.width=`${['__row__',...columns].reduce((sum,id)=>sum+(columnWidths.get(id)??(id==='__row__'?55:165))*tableScale(),0)}px`;table.style.fontSize=`${a.fontPx*tableScale()}px`;
 thead.append(head);
 for(const {row,marks} of items.slice(slicePage*limit,(slicePage+1)*limit)){
  const tr=el('tr');tr.dataset.excelRow=String(row.excelRow);
  for(const id of ['__row__',...columns]){
   const td=el('td');td.dataset.column=id;prepareRecordCell(td,id);
   if(id==='__row__')td.textContent=String(row.excelRow);else for(const part of markedParts(row.values[id],id,marks.get(id)??[]))td.append(part.bold?el('strong',part.text):document.createTextNode(part.text));
   tr.append(td);
  }
  tbody.append(tr);
 }
 table.append(cols,thead,tbody);sliceWrap.replaceChildren(table);sliceWrap.scrollTop=0;sliceWrap.scrollLeft=0;fitBibliography();paintCorrespondences();
}
function details(ids,title,selection){
 if(!ids?.length&&!slice)return;
 slice=ids?.length?{ids:[...new Set(ids)],title,selection}:null;slicePage=0;linkedRows=new Set(slice?.ids??[]);bibliography.hidden=!slice;updateSourceInfo();
 if(slice){renderSlice();sliceFloat.raise();}else {sliceWrap.replaceChildren();paintCorrespondences();}
}
// Independent panel dimensions; neither panel changes the persistent graph canvas.
const tableFloat=floating.register('table',shell,{dragSelector:'#registryHeading',minWidth:280,minHeight:150,collapsed:isCollapsed,defaults:(W,H,top)=>({x:12,y:top,width:tableSize.width??W-24,height:tableSize.height??Math.max(150,H-top-12)})});
let tableSizeFrame=0;
function fitTableArea(){
 if($('tablePane').hidden)return;
 shell.style.setProperty('--registry-heading-height',`${$('registryHeading').offsetHeight}px`);
 floating.place();
}
function getPanelSizes(){const a=tableFloat.getRect(),b=sliceFloat.getRect();return {tableSize:{width:a?.width??tableSize.width,height:a?.height??tableSize.height},bibliographySize:{width:b?.width??bibliographySize.width,height:b?.height??bibliographySize.height}};}
function restorePanelSizes(config){tableSize={...config.tableSize};bibliographySize={...config.bibliographySize};tableFloat.setRect(null);sliceFloat.setRect(null);scheduleTableArea();fitBibliography();}
const sliceObserver=new ResizeObserver(()=>floating.schedule());sliceObserver.observe(sliceHeader);
function scheduleTableArea(){if(tableSizeFrame)return;tableSizeFrame=requestAnimationFrame(()=>{tableSizeFrame=0;fitTableArea();});}
const tableAreaObserver=new ResizeObserver(scheduleTableArea);
for(const node of [document.querySelector('header'),$('notice'),$('registryHeading')])tableAreaObserver.observe(node);
window.addEventListener('resize',scheduleTableArea);

function setPageSize(value){pageSize=value;$('pageSize').value=String(value);state.page=0;}
function cancelInteractions(){hideCellPreview();cancelColumnDrag?.();cancelTableResize?.();closeFilter();}
function dismissPopup(){if(cellPreview||previewCell){hideCellPreview();return true;}if(filterPopup){closeFilter();return true;}return false;}
bindRecordCells($('tableWrap'));bindRecordCells(sliceWrap,true);
$('clearFilters').onclick=clearFilters;
$('resetSort').onclick=()=>{state.sort=null;state.page=0;renderTable();};
$('resetColumns').onclick=()=>{state.order=COLUMNS.map(c=>c.id);renderTable();};
$('pageSize').onchange=()=>{setPageSize(Number($('pageSize').value));onPreferencesChange();renderTable();$('tableWrap').scrollTop=0;};
$('prev').onclick=()=>{state.page--;renderTable();$('tableWrap').scrollTop=0;};
$('next').onclick=()=>{state.page++;renderTable();$('tableWrap').scrollTop=0;};
return {updateRecordFocus,revealLinkedRows,getPanelSizes,restorePanelSizes,renderTable,appearance,applyTableAppearance,scheduleTableArea,raiseTable:()=>tableFloat.raise(),cancelInteractions,dismissPopup,hideCellPreview,closeFilter,details,setPageSize,getPageSize:()=>pageSize};
}
