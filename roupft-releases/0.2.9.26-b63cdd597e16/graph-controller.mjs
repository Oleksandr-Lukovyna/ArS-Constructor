import {uiText} from './ui-text.mjs?v=20261231-prep';
// Graph lifecycle, rendering, camera, layout and export. No registry DOM dependency.
import {$,el,button,clamp} from './ui-controls.mjs?v=20261231-prep';
import {snapshotGraph,exportDimensions,checkRasterSize,exportGraphFile} from './graph-export.mjs?v=20261231-prep';
import {connectedGroups,arrangeComponents} from './layout-frame.mjs?v=20261231-prep';
import {TYPES,buildGraph,styleGraph,relabelGraphRelations} from './model.mjs?v=20261231-prep';
import * as model from './model.mjs?v=20261231-prep';
import {createGraphProvenance} from './graph-provenance.mjs?v=20261231-prep';
import {createRecordFocus} from './graph-record-focus.mjs?v=20261231-prep';
import {shortestPaths} from './graph-paths.mjs?v=20261231-prep';
import {createGraphSearch} from './graph-search.mjs?v=20261231-prep';
import {createGraphExplorer} from './graph-explorer.mjs?v=20261231-prep';
import {indexTemporalRows,temporalRows,clampYear,seedTemporalPositions} from './graph-temporal.mjs?v=20261231-prep';
const nodeCoords=model.nodeCoords??((i,k=1)=>{const r=k*Math.sqrt(i+1);return {x:Math.cos(i*2.399963)*r,y:Math.sin(i*2.399963)*r};});
import {loadLibraries as defaultLoadLibraries} from './vendor-loader.mjs?v=20261231-prep';
// View scale is a linear magnification relative to the last framing of the camera.
const ZOOM_MIN=-7,ZOOM_MAX=3;
export function formatViewScale(ratio,reference=1){
 const factor=reference/ratio;
 if(!Number.isFinite(factor)||factor<=0)return '1:1';
 const n=factor>=1?factor:1/factor;
 const label=String(Number(n.toFixed(n>=10?0:2)));
 return factor>=1?label+':1':'1:'+label;
}
export function createGraphController({state,matrix,baseMatrix=matrix,onTemporalApplied=()=>{},onRecordFocus=()=>{},onCanvasClick=()=>false,selected,status,showRecords,loadLibraries=defaultLoadLibraries}){
let syncZoomControl=()=>{},zoomReferenceRatio=1;
let graph=null,renderer=null,layout=null,GraphClass=null,SigmaClass=null,FA2Class=null,layoutKind=null,loading=false;
let restartTimer=null,operation=0,dataRevision=0,registryLoaded=false,placementStarted=false;
let detachForce=null,fixedFrame=null,initialExtent=null,extentTime=0,provenance=null;
const FORCE_RESTART_DELAY=180;
let autoFit=false,lastAutoFit=-Infinity;
let builtInput=null,temporalBase=null,temporalColumn='L',temporalMode='cumulative',temporalYear=null,temporalFrom=null,temporalBusy=false,temporalRevision=0,temporalTask=null,temporalApplied=null,temporalAppliedRows=null;
let temporalForceEnabled=false,temporalEnabled=false,temporalTimer=null,temporalSpeed=1,temporalEpoch=0;
const temporalListeners=new Set();
const search=createGraphSearch(),searchListeners=new Set();
const explorer=createGraphExplorer(),explorerListeners=new Set();
const recordFocus=createRecordFocus();
const pathListeners=new Set(),pathGraphListeners=new Set();
let pathResult=null,pathIndex=0,pathMessage='',pathNodes=new Set(),pathEdges=new Set();
const dark=()=>document.documentElement.dataset.arsTheme==='dark';
function pathSnapshot(){const p=pathResult?.paths[pathIndex];return {count:pathResult?.paths.length??0,message:pathMessage||uiText("ui.159"),nodes:p?.nodes.map(id=>({id,label:graph.getNodeAttribute(id,'label')}))??[]};}
function notifyPath(){const s=pathSnapshot();for(const fn of pathListeners)fn(s);}
function clearPath(refresh=true){const active=!!pathResult;pathResult=null;pathIndex=0;pathMessage='';pathNodes=new Set();pathEdges=new Set();if(active&&refresh)renderer?.refresh();notifyPath();}
function pathGraphChanged(){clearPath(false);for(const fn of pathGraphListeners)fn();}
function pathEntries(){const out=[];graph?.forEachNode((id,a)=>{if(!a.hidden)out.push({id,label:String(a.label??id),type:TYPES[a.entityType]?.[0]??TYPES[a.type]?.[0]??String(a.entityType??a.type??'')});});return out.sort((a,b)=>a.label.localeCompare(b.label,'uk')||a.id.localeCompare(b.id));}
function showPath(){const p=pathResult?.paths[pathIndex];pathNodes=new Set(p?.nodes??[]);pathEdges=new Set(p?.edges??[]);if(p)pathMessage=uiText("ui.160", (pathResult.distance), (pathIndex+1), (pathResult.paths.length), (pathResult.truncated?uiText("ui.161"):''));renderer?.refresh();notifyPath();}
function findPath(source,target,directed){clearPath(false);if(!graph?.hasNode(source)||!graph.hasNode(target)){pathMessage=uiText("ui.162");renderer?.refresh();notifyPath();return;}
 clearRecordFocus(false);if(explorer.active())setExplorerEnabled(false);if(search.active()){search.setQuery('');notifySearch();}clearNeighborhood();clearBibliography();pathResult=shortestPaths(graph,source,target,{directed});if(!pathResult.paths.length)pathMessage=uiText("ui.163");showPath();}
function stepPath(delta){if(!pathResult?.paths.length)return;pathIndex=(pathIndex+delta+pathResult.paths.length)%pathResult.paths.length;showPath();}
function focusPathNode(id){if(!pathNodes.has(id))return;if(autoFit){autoFit=false;updateLayoutButtons();}focusNode(id);}

function clearRecordFocus(refresh=true){if(!recordFocus.hasSelection())return;recordFocus.clear();onRecordFocus(recordFocus.snapshot());if(refresh)renderer?.refresh();}
function selectRecord(row,column=null,extend=false,keepSlice=false){
 if(!row)return;
 clearPath(false);
 if(explorer.active()){explorer.setEnabled(false);notifyExplorer();}
 if(search.active()){search.setQuery('');notifySearch();}
 clearNeighborhood();if(!keepSlice)clearBibliography();
 recordFocus.toggle(row,column,extend);recordFocus.resolve(graph,getProvenance());
 onRecordFocus(recordFocus.snapshot());renderer?.refresh();
}
let clearNeighborhood=()=>{},clearBibliography=()=>{},selectBibliographyNode=()=>{};
function notifyExplorer(){const snapshot=explorer.snapshot();for(const fn of explorerListeners)fn(snapshot);}
function setExplorerEnabled(value){if(explorer.active()===!!value)return;
 if(value){clearPath(false);clearRecordFocus(false);}
 if(value&&search.active()){search.setQuery('');notifySearch();}
 explorer.setEnabled(value);clearNeighborhood();clearBibliography();renderer?.refresh();notifyExplorer();
}
function setExplorerMemory(value){if(explorer.setMemory(value)){renderer?.refresh();notifyExplorer();}}
function resetExplorer(){explorer.reset();clearBibliography();renderer?.refresh();notifyExplorer();}
function backExplorer(){if(!explorer.back())return;const id=explorer.current();selectBibliographyNode(id);renderer?.refresh();notifyExplorer();}

function notifySearch(){const snapshot=search.snapshot();for(const fn of searchListeners)fn(snapshot);}
function focusNode(id){
 if(!renderer||id==null)return;
 const data=renderer.getNodeDisplayData(id);if(!data||!Number.isFinite(data.x)||!Number.isFinite(data.y))return;
 // Sigma display coordinates are normalized to its fixed frame; keep current zoom and angle.
 const camera=renderer.getCamera();camera.setState({...camera.getState(),x:data.x,y:data.y});
}
function focusRecordSelection(){
 if(!renderer||!graph||!recordFocus.hasSelection())return;
 recordFocus.resolve(graph,getProvenance());
 onRecordFocus(recordFocus.snapshot());
 clearNeighborhood();
 // An explicit navigation has priority over continuous centering. Preserve zoom and angle.
 const ids=recordFocus.nodeIds();
 if(ids.length===1&&autoFit){autoFit=false;updateLayoutButtons();}
 renderer.refresh();
 if(ids.length===1)focusNode(ids[0]);
}
function focusSearchResult(){focusNode(search.current());}
function setSearchQuery(query){if(String(query??'').trim()){clearPath(false);clearRecordFocus(false);}if(String(query??'').trim()&&explorer.active())setExplorerEnabled(false);search.setQuery(query);renderer?.refresh();focusSearchResult();notifySearch();}
function stepSearch(delta){search.step(delta);renderer?.refresh();focusSearchResult();notifySearch();}
function markDirty(){dataRevision++;state.dirty=true;stop(false);const stats=$('graphStats');if(graph)updateTemporalStats();else stats.textContent=uiText("ui.164");stats.title=graph?uiText("ui.165"):uiText("ui.166");stats.classList.toggle('stale',!!graph);updateLayoutButtons();}
const ALL_LABELS=20.1;
const allLabels=x=>x>=ALL_LABELS;
const labelDensityValue=x=>Math.min(20,x);
function nodeDisplayAttributes(a,dimmed,showAll){
 // Фокус на сусідстві має пріоритет над режимом «Всі підписи».
 if(dimmed)return {...a,color:dark()?'#343d47':'#E2E4E2',label:null,forceLabel:false};
 return {...a,forceLabel:showAll};
}
// The last discrete position is not a larger density: it switches forceLabel on.
function densityControl(){
 const l=el('label',undefined,'control density-control'),i=el('input'),o=el('output');
 i.type='range';Object.assign(i,{min:.1,max:ALL_LABELS,step:.1,value:state.visual.nodeLabelDensity});
 const show=()=>{o.textContent=allLabels(Number(i.value))?uiText("ui.167"):Number(i.value).toFixed(1);i.setAttribute('aria-valuetext',o.textContent);};
 show();i.oninput=()=>{state.visual.nodeLabelDensity=Number(i.value);show();if(renderer){renderer.setSetting('labelDensity',labelDensityValue(state.visual.nodeLabelDensity));renderer.refresh();}};
 l.append(el('span',uiText("ui.168")),i,o);return l;
}
const radiusNumber=n=>Number(n).toFixed(2).replace('.',',');
function updateInitialRadiusFormula(){
 const formula=$('initialRadiusFormula'),description=$('initialRadiusN');if(!formula||!description)return;
 const k=state.visual.initialRadiusFactor,n=graph?.order;
 const substitution=formula.querySelector('.radius-substitution');
 const result=formula.querySelector('.radius-result'),factor=formula.querySelector('.radius-factor'),count=formula.querySelector('.radius-count');
 substitution.hidden=n==null;
 result.textContent=n==null?'':radiusNumber(k*Math.sqrt(n));
 factor.textContent=radiusNumber(k);count.textContent=n==null?'':String(n);
 description.textContent=uiText("ui.169")+(n==null?uiText("ui.170"):state.dirty?uiText("ui.171"):'');
}
function initialRadiusControl(){
 const group=el('div',undefined,'initial-radius-control');
 const label=el('label',undefined,'control'),input=el('input'),value=el('output');
 input.type='range';Object.assign(input,{min:0.5,max:50,step:0.1,value:state.visual.initialRadiusFactor});
 const formula=el('div',undefined,'initial-radius-formula');formula.id='initialRadiusFormula';
 // Native MathML: true radicals and mathematical notation without a CDN.
 formula.innerHTML='<span class="radius-expression"><math xmlns="http://www.w3.org/1998/Math/MathML"><mi>R</mi><mo>=</mo><mi>k</mi><msqrt><mrow><mo>|</mo><mi>V</mi><mo>|</mo></mrow></msqrt></math></span> <span class="radius-expression radius-substitution" hidden><math xmlns="http://www.w3.org/1998/Math/MathML"><mo>=</mo><mn class="radius-factor"></mn><msqrt><mn class="radius-count"></mn></msqrt><mo>≈</mo><mn class="radius-result"></mn></math></span>';
 const description=Object.assign(el('small',uiText("ui.169")),{id:'initialRadiusN'});
 const extent=Object.assign(el('small',uiText("ui.172")),{id:'placementExtent'});
 const note=el('small',uiText("ui.173"));
 const update=()=>{const k=Number(input.value);value.textContent=`${radiusNumber(k)}×`;input.setAttribute('aria-valuetext',uiText("ui.174", (radiusNumber(k))));};
 input.oninput=()=>{state.visual.initialRadiusFactor=Number(input.value);update();updateInitialRadiusFormula();if(graph?.order&&!loading&&!placementStarted&&!state.dirty&&!temporalBase){applyInitialCircle();}};
 label.append(el('span',uiText("ui.175")),input,value);group.append(label,formula,description,extent,note);update();return group;
}
function applyStyle(){if(!graph||!renderer)return;const v=state.visual;styleGraph(graph,v,state.rules);renderer.setSetting('renderLabels',v.nodeLabels);renderer.setSetting('renderEdgeLabels',v.edgeLabels);renderer.setSetting('labelSize',NODE_LABEL_STYLE.referencePx*v.nodeLabelScale);renderer.setSetting('edgeLabelSize',Math.round(11*v.edgeLabelScale));renderer.refresh();}
// Графічна модель підписів: data.size — радіус вершини в координатах відображення Sigma.
const NODE_LABEL_STYLE={basePx:6,radiusFactor:0.8,maxPx:72,referencePx:12};
function nodeLabelFontSize(radius,scale=1){
 const s=NODE_LABEL_STYLE;
 return Math.min(s.maxPx,s.basePx+s.radiusFactor*Math.max(0,radius))*scale;
}
// Fit to zoom: спершу відновлюємо радіус у масштабі камери 1,
// потім масштабуємо весь шрифт лінійно, без подвійного врахування zoom.
function displayedNodeLabelFontSize(radius,scale,fitToZoom,r){
 if(!fitToZoom||!r)return nodeLabelFontSize(radius,scale);
 const ratio=r.getCamera().getState().ratio;
 const currentUnit=r.scaleSize(1,ratio),referenceUnit=r.scaleSize(1,1);
 if(!Number.isFinite(ratio)||ratio<=0||!Number.isFinite(currentUnit)||currentUnit<=0||!Number.isFinite(referenceUnit)||referenceUnit<=0)return nodeLabelFontSize(radius,scale);
 return nodeLabelFontSize(radius*referenceUnit/currentUnit,scale)/ratio;
}
// Підпис має один центр і один шрифт. На темній вершині змінюємо
// лише колір тієї частини літер, яка лежить усередині її диска.
const NODE_LABEL_INK='#243347';
const luminanceCache=new Map();
function relativeLuminance(color){
 if(luminanceCache.has(color))return luminanceCache.get(color);
 let hex=String(color).trim().replace(/^#/,'');
 if(/^[0-9a-f]{3}$/i.test(hex))hex=[...hex].map(c=>c+c).join('');
 if(!/^[0-9a-f]{6}$/i.test(hex))return 1;
 const lin=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;};
 const value=[.2126,.7152,.0722].reduce((sum,w,i)=>sum+w*lin(parseInt(hex.slice(2*i,2*i+2),16)),0);
 if(luminanceCache.size>256)luminanceCache.clear();
 luminanceCache.set(color,value);return value;
}
function needsWhiteLabel(color){
 const L=relativeLuminance(color),D=relativeLuminance(NODE_LABEL_INK);
 const contrastDark=(Math.max(L,D)+.05)/(Math.min(L,D)+.05);
 return 1.05/(L+.05)>contrastDark;
}
function drawNodeLabel(ctx,data,settings){
 if(!data.label)return;
 const fontSize=displayedNodeLabelFontSize(data.size,(settings.labelSize??NODE_LABEL_STYLE.referencePx)/NODE_LABEL_STYLE.referencePx,state.visual.nodeLabelFitToZoom,renderer), fontFamily=settings.labelFont||'sans-serif', fontWeight=settings.labelWeight||'600';
 if(!Number.isFinite(fontSize)||fontSize<=0)return;
 ctx.save();ctx.font=`${fontWeight} ${fontSize}px ${fontFamily}`;
 ctx.fillStyle=dark()?'#e4edf7':NODE_LABEL_INK;ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillText(data.label,data.x,data.y);
 if(data.size>0&&(dark()||needsWhiteLabel(data.color))){
  ctx.beginPath();ctx.arc(data.x,data.y,data.size,0,Math.PI*2);ctx.clip();
  ctx.fillStyle=needsWhiteLabel(data.color)?'#FFFFFF':NODE_LABEL_INK;ctx.fillText(data.label,data.x,data.y);
 }
 ctx.restore();
}
// Сам диск малює WebGL (sigma-hoverNodes). Canvas підписів тепер над ним.
function drawNodeHover(ctx,data,settings){
 if((search.active()||explorer.active())&&data.highlighted){ctx.save();ctx.strokeStyle='#385b80';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(data.x,data.y,Math.max(0,data.size)+3,0,Math.PI*2);ctx.stroke();ctx.restore();}
 drawNodeLabel(ctx,data,settings);
}
function drawEdgeLabel(ctx,edge,source,target,settings){if(!edge.label)return;const dx=target.x-source.x,dy=target.y-source.y,len=Math.hypot(dx,dy);if(len<20)return;let a=Math.atan2(dy,dx);if(a>Math.PI/2||a< -Math.PI/2)a+=Math.PI;ctx.save();ctx.font=`${settings.edgeLabelSize||11}px ${settings.edgeLabelFont||'sans-serif'}`;if(ctx.measureText(edge.label).width>len-source.size-target.size){ctx.restore();return;}ctx.translate((source.x+target.x)/2,(source.y+target.y)/2);ctx.rotate(a);ctx.textAlign='center';ctx.textBaseline='bottom';ctx.fillStyle=dark()?'#e4edf7':'#243347';ctx.fillText(edge.label,0,-3);ctx.restore();}
function installNeighborhoodFocus(r){
 let hover=null,pinned=null,active=null,neighbors=new Set();
 clearNeighborhood=()=>{hover=null;pinned=null;active=null;neighbors=new Set();};
 const update=()=>{if(explorer.active())return;const candidate=hover??pinned,next=candidate!=null&&graph.hasNode(candidate)?candidate:null;if(next===active)return;active=next;neighbors=new Set(active?[active,...graph.neighbors(active)]:[]);r.refresh();};
 r.setSetting('nodeReducer',(id,a)=>{
  const all=state.visual.nodeLabels&&allLabels(state.visual.nodeLabelDensity);
  if(pathNodes.size){if(!pathNodes.has(id))return {...nodeDisplayAttributes(a,true,false),highlighted:false};return {...a,forceLabel:state.visual.nodeLabels};}
  if(recordFocus.active()){
   if(!recordFocus.hasNode(id))return {...nodeDisplayAttributes(a,true,false),highlighted:false};
   return {...a,forceLabel:state.visual.nodeLabels};
  }
  if(explorer.active()&&explorer.current()!==null){
   if(!explorer.nodeVisible(id))return {...nodeDisplayAttributes(a,true,false),highlighted:false};
   return {...a,forceLabel:state.visual.nodeLabels,highlighted:id===explorer.current()};
  }
  if(search.active()){
   if(!search.has(id))return {...nodeDisplayAttributes(a,true,false),highlighted:false};
   return {...a,forceLabel:state.visual.nodeLabels,highlighted:id===search.current()};
  }
  return nodeDisplayAttributes(a,!!active&&!neighbors.has(id),all);
 });
 r.setSetting('edgeReducer',(id,a)=>{
  const dim=pathNodes.size?!pathEdges.has(id):recordFocus.active()?!recordFocus.hasEdge(id):explorer.active()?!explorer.edgeVisible(id):search.active()?!(search.has(graph.source(id))&&search.has(graph.target(id))):active&&graph.source(id)!==active&&graph.target(id)!==active;
  return dim?{...a,color:dark()?'#252d36':'#ECEEEC',label:null}:pathEdges.has(id)?{...a,size:Math.max(a.size??1,1.5)}:{...a};
 });
 r.on('enterNode',({node})=>{if(explorer.active())return;hover=node;update();});
 r.on('leaveNode',()=>{if(explorer.active())return;hover=null;update();});
 r.on('clickNode',({node})=>{if(explorer.active())return;pinned=pinned===node?null:node;update();});
 r.on('clickStage',event=>{if(onCanvasClick()){if(event)event.arsClosedTable=true;return;}pinned=null;hover=null;update();});
 r.on('clickEdge',()=>{pinned=null;hover=null;update();});
}
function installBibliographySelection(r){
 let selection=null;
 clearBibliography=()=>{selection=null;showRecords(null);};
 const select=(kind,id,force=false)=>{
  if(kind==='node'&&!graph.hasNode(id))return;
  if(kind==='edge'&&graph.hasEdge&&!graph.hasEdge(id))return;
  if(!force&&selection?.kind===kind&&selection.id===id){selection=null;showRecords(null);return;}
  selection={kind,id};
  if(kind==='node'){
   const a=graph.getNodeAttributes(id);showRecords(a.sourceRows,a.label,{kind:"node",nodes:[a]});
  }else{
   const a=graph.getEdgeAttributes(id);showRecords(a.sourceRows,uiText("ui.176", (a.relation), (graph.getNodeAttribute(graph.source(id),'label')), (graph.getNodeAttribute(graph.target(id),'label')), (a.weight)),{kind:'edge',nodes:[graph.getNodeAttributes(graph.source(id)),graph.getNodeAttributes(graph.target(id))],columnPairs:a.columnPairs,directed:a.type==='arrow'});
  }
 };
 selectBibliographyNode=id=>select('node',id,true);
 r.on('clickNode',({node})=>{
  clearRecordFocus();
  if(!explorer.active()){select('node',node);return;}
  const previous=explorer.current();if(!explorer.visit(node))return;
  select('node',node,previous!==node);r.refresh();notifyExplorer();
 });
 r.on('clickEdge',({edge})=>{clearRecordFocus();if(!explorer.active()||explorer.edgeVisible(edge))select('edge',edge);});
 r.on('clickStage',event=>{if(event?.arsClosedTable||onCanvasClick())return;clearRecordFocus();selection=null;showRecords(null);});
}
// Життєвий цикл розміщення: лише один активний Web Worker.
function updateLayoutButtons(){
 const transport=$('transportToggle'),running=temporalBase?temporalForceEnabled:layoutKind==='force'&&!!layout;
 const ready=!state.dirty&&(temporalBase?temporalBase.year!==null||!!graph?.size:!!graph?.order&&!!graph?.size);
 transport.disabled=!running&&(loading||!ready||(!temporalBase&&temporalEnabled));
 transport.dataset.state=running?'running':transport.disabled?'unavailable':placementStarted?'paused':'ready';
 transport.setAttribute('aria-pressed',String(running));
 // Після запуску спочатку скидаємо розміщення; неактуальну мережу будуємо окремо.
 const restart=$('restart'),needsBuild=registryLoaded&&(temporalPending()||!!(temporalBase&&state.dirty)||(!placementStarted&&(state.dirty||!graph)));
 restart.disabled=!registryLoaded||loading||(!needsBuild&&!placementStarted&&!temporalBase);
 restart.dataset.mode=needsBuild&&!loading?'build':'refresh';
 restart.title=loading?uiText("ui.177"):needsBuild?uiText("ui.178"):temporalBase?uiText("ui.179"):placementStarted?uiText("ui.180"):uiText("ui.181");
 restart.setAttribute('aria-label',restart.dataset.mode==='build'?uiText("ui.182"):uiText("ui.183"));
 const action=running?uiText("ui.184"):placementStarted?uiText("ui.185"):uiText("ui.186");
 transport.title=transport.disabled&&temporalEnabled&&!temporalBase?uiText("ui.187"):action;transport.setAttribute('aria-label',action);
 $('fit').disabled=!renderer||loading;
 $('fit').setAttribute('aria-pressed',String(autoFit));$('fit').classList.toggle('active',autoFit);
 $('fit').title=autoFit?uiText("ui.188"):uiText("ui.189");$('fit').setAttribute('aria-label',$('fit').title);
 $('exportImage').disabled=false;notifyTemporal();
}
function releaseLayout(){
 clearTimeout(restartTimer);restartTimer=null;
 const previous=layout;layout=null;layoutKind=null;
 detachForce?.();detachForce=null;
 if(previous)previous.kill();updateExtent(true);
}
function stop(refit=true){
 operation++;stopTemporalClock();releaseLayout();updateLayoutButtons();
 if(autoFit&&refit)fitGraph();
 if(graph&&!state.dirty)status(uiText("ui.190"));
}
function layoutError(error){
 if(temporalBase)stopTemporalClock();
 releaseLayout();updateLayoutButtons();status(uiText("ui.191")+error.message,true);console.error(error);
}
// Межі нормалізації Sigma фіксуємо до явної команди користувача.
// ForceAtlas2 змінює координати, але не систему координат камери.
function graphBounds(g){
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 g.forEachNode((id,a)=>{
  if(!Number.isFinite(a.x)||!Number.isFinite(a.y))return;
  minX=Math.min(minX,a.x);maxX=Math.max(maxX,a.x);
  minY=Math.min(minY,a.y);maxY=Math.max(maxY,a.y);
 });
 if(!Number.isFinite(minX))return {x:[-1,1],y:[-1,1]};
 const axis=(lo,hi)=>{const mid=lo+(hi-lo)/2,half=Math.max((hi-lo)/2,0.5);return [mid-half,mid+half];};
 return {x:axis(minX,maxX),y:axis(minY,maxY)};
}
function recordInitialExtent(circle=false){
 updateInitialRadiusFormula();
 if(!graph?.order){initialExtent=null;updateExtent(true);return;}
 const b=graphBounds(graph),x=circle?0:(b.x[0]+b.x[1])/2,y=circle?0:(b.y[0]+b.y[1])/2;let r=0;
 graph.forEachNode((id,a)=>{r=Math.max(r,Math.hypot(a.x-x,a.y-y));});initialExtent={x,y,r:Math.max(r,1e-9)};updateExtent(true);
}
function updateExtent(force=false){
 const out=$('placementExtent');if(!out)return;const now=performance.now();if(!force&&now-extentTime<500)return;extentTime=now;
 if(!graph?.order||!initialExtent){out.textContent=uiText("ui.192");return;}
 const {x,y,r}=initialExtent;let max=0,outside=0;graph.forEachNode((id,a)=>{const d=Math.hypot(a.x-x,a.y-y);max=Math.max(max,d);if(d>r*(1+1e-6))outside++;});
 out.textContent=uiText("ui.193", (radiusNumber(max)), (radiusNumber(max/r)), (radiusNumber(r)), (outside));
}
function lockGraphFrame(bounds=null){
 if(!renderer||!graph?.order)return;
 fixedFrame=bounds??graphBounds(graph);
 renderer.setCustomBBox(fixedFrame);
 renderer.refresh();
 // autoRescale=false: підбираємо лише початковий zoom камери за
 // фактичною проєкцією Sigma, а не за новими межами на кожному кадрі.
 const cameraState={x:.5,y:.5,ratio:1,angle:0};
 const {width,height}=visibleGraphViewport();
 const a=renderer.graphToViewport({x:fixedFrame.x[0],y:fixedFrame.y[0]},{cameraState});
 const b=renderer.graphToViewport({x:fixedFrame.x[1],y:fixedFrame.y[1]},{cameraState});
 const padding=Math.min(30,width*.1,height*.1);
 const ratio=Math.max(Math.abs(b.x-a.x)/Math.max(1,width-2*padding),Math.abs(b.y-a.y)/Math.max(1,height-2*padding));
 if(Number.isFinite(ratio)&&ratio>0)cameraState.ratio=ratio;
 zoomReferenceRatio=cameraState.ratio;
 renderer.getCamera().setState(cameraState);syncZoomControl();
}
function fitGraph(){lockGraphFrame();}
function updateAutoFit(force=false,now=performance.now()){
 if(!autoFit||!renderer||!graph?.order)return;
 if(!force&&now-lastAutoFit<120)return;
 lastAutoFit=now;fitGraph();
}
function toggleFit(){autoFit=!autoFit;if(autoFit)updateAutoFit(true);updateLayoutButtons();}
// Draft chronology is a build parameter. The applied graph owns its own clock.
// Opening/closing the panel never builds, replaces or restores a graph.
function temporalIndex(column=temporalColumn){return builtInput?.indexes[column]??null;}
function temporalPending(){return temporalEnabled!==!!temporalBase||!!(temporalEnabled&&temporalBase&&(temporalColumn!==temporalBase.column||temporalMode!==temporalBase.mode));}
function matchesApplied(){return temporalEnabled&&temporalBase&&!temporalPending()&&!state.dirty;}
function temporalSnapshot(){
 const index=temporalIndex(),pending=temporalPending()||state.dirty;
 return {enabled:temporalEnabled,active:!!temporalBase,pending,available:registryLoaded&&!loading,
 column:temporalColumn,mode:temporalMode,year:temporalYear,from:temporalFrom,min:index?.min??null,max:index?.max??null,
 dated:index?.dated.length??0,undated:index?.undated.length??0,total:index?.total??0,busy:temporalBusy,loading,
 speed:temporalSpeed,playing:temporalForceEnabled&&!!temporalBase&&temporalBase.year<temporalIndex(temporalBase.column)?.max,
 layoutEnabled:temporalForceEnabled,layoutRunning:!!layout,applied:temporalApplied,vertices:graph?.order??0,edges:graph?.size??0};
}
function notifyTemporal(){const s=temporalSnapshot();for(const fn of temporalListeners)fn(s);}
function resetTemporalRange(){const index=temporalIndex();temporalYear=index?.min??null;temporalFrom=temporalYear;}
function syncTemporalDraft(){if(temporalBase&&temporalColumn===temporalBase.column&&temporalMode===temporalBase.mode){temporalYear=temporalBase.year;temporalFrom=temporalBase.from;}}
function updateTemporalStats(){if(!graph)return;const a=temporalApplied;$('graphStats').textContent=uiText("ui.194", (graph.order), (graph.size), (a?` · ${a.from===null?uiText("ui.195")+a.year:a.from+'–'+a.year}`:''));$('graphStats').title=a?uiText("ui.196"):uiText("ui.197");}
function swapTemporalGraph(next,frame,camera){
 clearNeighborhood();clearBibliography();clearRecordFocus(false);graph=next;provenance=null;search.setGraph(next);explorer.setGraph(next);pathGraphChanged();
 renderer.setGraph(next);fixedFrame=frame;renderer.setCustomBBox(frame);renderer.refresh();renderer.getCamera().setState(camera);
 updateTemporalStats();notifySearch();notifyExplorer();updateAutoFit(true);
}
function setTemporalEnabled(value){
 temporalEnabled=!!value;if(temporalYear===null)resetTemporalRange();updateLayoutButtons();return Promise.resolve();
}
function setTemporalColumn(column){if(loading||!['K','L'].includes(column)||column===temporalColumn)return Promise.resolve();temporalColumn=column;resetTemporalRange();if(matchesApplied())syncTemporalDraft();updateLayoutButtons();return Promise.resolve();}
function setTemporalMode(mode){if(loading||!['cumulative','interval'].includes(mode)||mode===temporalMode)return Promise.resolve();temporalMode=mode;if(matchesApplied())syncTemporalDraft();updateLayoutButtons();return Promise.resolve();}
function setTemporalYear(year){
 if(loading)return Promise.resolve();const next=clampYear(year,temporalIndex());if(next===null||next===temporalYear)return temporalTask??Promise.resolve();
 temporalYear=next;if(temporalFrom>next)temporalFrom=next;
 if(matchesApplied()){temporalBase.year=next;temporalBase.from=temporalFrom;return seekTemporal();}
 updateLayoutButtons();return Promise.resolve();
}
function setTemporalFrom(year){
 if(loading)return Promise.resolve();const next=clampYear(year,temporalIndex());if(next===null||next===temporalFrom)return temporalTask??Promise.resolve();
 temporalFrom=next;if(temporalYear<next)temporalYear=next;
 if(matchesApplied()){temporalBase.from=next;temporalBase.year=temporalYear;return seekTemporal();}
 updateLayoutButtons();return Promise.resolve();
}
async function seekTemporal(){const base=temporalBase,epoch=temporalEpoch;await requestTemporal();if(base===temporalBase&&epoch===temporalEpoch&&temporalForceEnabled&&!temporalTimer)scheduleTemporalTick();}
function setTemporalSpeed(value){const n=Number(value);if([1,2,5,10,25].includes(n))temporalSpeed=n;notifyTemporal();}
function stopTemporalClock(){
 clearTimeout(temporalTimer);temporalTimer=null;temporalForceEnabled=false;temporalEpoch++;
 if(temporalBusy){temporalRevision++;temporalBusy=false;if(temporalBase&&temporalApplied){temporalBase.year=temporalApplied.year;temporalBase.from=temporalApplied.from??temporalBase.from;syncTemporalDraft();}}
}
function scheduleTemporalTick(delay=1000/temporalSpeed){
 clearTimeout(temporalTimer);temporalTimer=null;
 const base=temporalBase,epoch=temporalEpoch;if(!base||!temporalForceEnabled||base.year>=temporalIndex(base.column)?.max||state.dirty)return;
 temporalTimer=setTimeout(async()=>{
  temporalTimer=null;if(epoch!==temporalEpoch||base!==temporalBase||!temporalForceEnabled||state.dirty||base.year>=temporalIndex(base.column)?.max)return;
  const began=performance.now();base.year++;syncTemporalDraft();await requestTemporal();
  if(epoch===temporalEpoch&&base===temporalBase&&temporalForceEnabled)scheduleTemporalTick(Math.max(0,1000/temporalSpeed-(performance.now()-began)));
 },delay);
}
// Coalesce rapid slider changes. A cancelled or superseded build cannot replace the graph.
function requestTemporal(){
 if(!temporalBase)return Promise.resolve();temporalRevision++;temporalBusy=true;updateLayoutButtons();
 if(temporalTask)return temporalTask;
 temporalTask=Promise.resolve().then(async()=>{
  while(temporalBase&&temporalBusy){
   const revision=temporalRevision,base=temporalBase,input=builtInput,index=temporalIndex(base.column),year=base.year,from=base.mode==='interval'?base.from:null,column=base.column;
   try{
    const rows=temporalRows(index,year,from);
    if(temporalAppliedRows&&rows.length===temporalAppliedRows.length&&rows.every((r,i)=>r===temporalAppliedRows[i])){
     temporalApplied={column,year,from,records:rows.length};temporalBusy=false;onTemporalApplied(temporalApplied);updateTemporalStats();updateLayoutButtons();break;
    }
    const next=await buildGraph(GraphClass,rows,input.columns,input.rules,state.visual);
    if(!temporalBase||revision!==temporalRevision||base!==temporalBase)continue;
    releaseLayout();const newFrame=!graph.order;
    seedTemporalPositions(next,newFrame?null:graph,state.visual.initialRadiusFactor);styleGraph(next,state.visual,state.rules);
    const camera={...renderer.getCamera().getState()};
    temporalApplied={column,year,from,records:rows.length};temporalAppliedRows=rows;temporalBusy=false;
    swapTemporalGraph(next,newFrame?graphBounds(next):fixedFrame??graphBounds(next),camera);onTemporalApplied(temporalApplied);
    if(newFrame){recordInitialExtent(true);lockGraphFrame();}else updateInitialRadiusFormula();updateExtent(true);
    if(temporalForceEnabled&&next.order&&next.size){try{launchForce();}catch(e){layoutError(e);}}
    else {updateLayoutButtons();status(uiText("ui.198"));}
   }catch(e){if(revision!==temporalRevision||base!==temporalBase)continue;stopTemporalClock();releaseLayout();updateLayoutButtons();status(uiText("ui.199")+e.message,true);console.error(e);}
  }
 }).finally(()=>{temporalTask=null;});
 return temporalTask;
}
function launchForce(){
 releaseLayout();
 if(!graph?.order||!graph.size){status(uiText("ui.200"),true);updateLayoutButtons();return;}
 const target=graph,groups=connectedGroups(target),core=new Set(groups[0]);
 // Копія лише для розміщення. Повний граф залишається в Sigma та в експорті.
 const simulation=target.copy();
 for(const id of simulation.nodes())if(!core.has(id))simulation.dropNode(id);
 let latest=null,frame=0,last=performance.now(),active=true,lastSample=0,sampleInterval=100;
 const syncPositions=()=>{if(graph!==target)return;const now=performance.now();if(lastSample)sampleInterval=Math.max(80,Math.min(1000,now-lastSample));lastSample=now;const positions=new Map();simulation.forEachNode((id,a)=>positions.set(id,{x:a.x,y:a.y}));const {coords}=arrangeComponents([...positions.values()],groups.slice(1));latest=new Map([...positions,...coords]);};
 const animate=now=>{if(!active||graph!==target)return;frame=requestAnimationFrame(animate);const dt=now-last;last=now;if(!latest)return;const alpha=1-Math.exp(-Math.min(dt,100)/(sampleInterval*100/state.visual.animationSpeed));target.updateEachNodeAttributes((id,a)=>{const p=latest.get(id);if(!p)return a;return {...a,x:a.x+(p.x-a.x)*alpha,y:a.y+(p.y-a.y)*alpha};},{attributes:['x','y']});updateExtent();updateAutoFit(false,now);};
 simulation.on('eachNodeAttributesUpdated',syncPositions);
 detachForce=()=>{active=false;cancelAnimationFrame(frame);simulation.removeListener('eachNodeAttributesUpdated',syncPositions);};
 frame=requestAnimationFrame(animate);
 layout=new FA2Class(simulation,{getEdgeWeight:'weight',settings:{edgeWeightInfluence:1,barnesHutOptimize:state.visual.barnesHutOptimize,barnesHutTheta:state.visual.barnesHutTheta,linLogMode:false,adjustSizes:false,gravity:state.visual.gravity,strongGravityMode:false,scalingRatio:state.visual.scalingRatio,slowDown:2}});
 layoutKind='force';layout.start();placementStarted=true;updateLayoutButtons();status(uiText("ui.201"));
}
function scheduleForceRestart(){
 if(layoutKind!=='force'||state.dirty)return;
 clearTimeout(restartTimer);
 restartTimer=setTimeout(()=>{
  restartTimer=null;
  if(layoutKind!=='force'||state.dirty)return;
  try{launchForce();}catch(e){layoutError(e);}
 },FORCE_RESTART_DELAY);
}
// Початкове коло та базова камера незалежні від k.
function applyInitialCircle(resetCamera=false){
 if(!graph?.order||temporalBase)return;
 const k=state.visual.initialRadiusFactor;let i=0;
 graph.updateEachNodeAttributes((id,a)=>({...a,...nodeCoords(i++,k)}),{attributes:['x','y']});
 recordInitialExtent(true);
 if(resetCamera){
  // Для малих графів теж використовуємо справжні межі при k=1,
  // а не ділимо штучно розширені межі Sigma.
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  for(let j=0;j<graph.order;j++){const {x,y}=nodeCoords(j);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
  const axis=(lo,hi)=>{const mid=(lo+hi)/2,half=Math.max((hi-lo)/2,.5);return [mid-half,mid+half];};
  lockGraphFrame({x:axis(minX,maxX),y:axis(minY,maxY)});
 }
 updateAutoFit(true);
}
function resetPlacement(){
 if(loading||!registryLoaded)return;
 if(temporalPending()||temporalBase){
  if(temporalBase&&!temporalPending()&&!state.dirty){temporalYear=temporalMode==='interval'?temporalFrom:temporalIndex()?.min??null;}
  return start(true,false,true);
 }
 // Після запуску «Оновити» тільки скидає координати. Якщо змінилися дані,
 // наступна окрема дія «Побудувати» застосовує їх без запуску ForceAtlas2.
 if(!placementStarted){if(state.dirty||!graph)return start(true,false);return;}
 placementStarted=false;stop();
 if(graph?.order){
  applyInitialCircle(true);
 }
 updateLayoutButtons();status(state.dirty?uiText("ui.202"):uiText("ui.203"));
}
async function start(reset=false,runLayout=true,forceBuild=false){
 if(!registryLoaded||loading||(!forceBuild&&layoutKind==='force'))return;
 stopTemporalClock();releaseLayout();const ticket=++operation;loading=true;updateLayoutButtons();
 // Keep the current view; building or starting the layout works behind the registry.
 try{
  if(!GraphClass){status(uiText("ui.204"));const mods=await loadLibraries();[GraphClass,SigmaClass,FA2Class]=mods.map(m=>m.default);}
  if(ticket!==operation)return;
  if(state.dirty||!graph||forceBuild){
   const revision=dataRevision,previous=graph;
   status(uiText("ui.177"));
   const inputRows=baseMatrix(),inputColumns=[...selected()],inputRules=state.rules.map(r=>({...r}));
   const input={columns:inputColumns,rules:inputRules,indexes:{K:indexTemporalRows(inputRows,'K'),L:indexTemporalRows(inputRows,'L')}};
   const config=temporalEnabled?{column:temporalColumn,mode:temporalMode}:null;
   if(config){const index=input.indexes[config.column];config.year=clampYear(temporalYear??index.min,index);config.from=Math.min(config.year,clampYear(temporalFrom??index.min,index));if(config.year===null)config.from=null;}
   const chosenRows=config?temporalRows(input.indexes[config.column],config.year,config.mode==='interval'?config.from:null):matrix();
   const g=await buildGraph(GraphClass,chosenRows,inputColumns,inputRules,state.visual);
   if(ticket!==operation||revision!==dataRevision)return;
   // Фільтри/відношення: зберігаємо координати спільних вершин. Лише «заново» їх скидає.
   if(previous&&!reset&&!config)g.updateEachNodeAttributes((id,a)=>previous.hasNode(id)?{...a,x:previous.getNodeAttribute(id,'x'),y:previous.getNodeAttribute(id,'y')}:a);
   clearRecordFocus(false);renderer?.kill();renderer=null;fixedFrame=null;zoomReferenceRatio=1;graph=g;builtInput=input;temporalBase=config;temporalAppliedRows=config?chosenRows:null;temporalApplied=config?{column:config.column,year:config.year,from:config.mode==='interval'?config.from:null,records:chosenRows.length}:null;
   if(config){seedTemporalPositions(g,null,state.visual.initialRadiusFactor);syncTemporalDraft();}else resetTemporalRange();provenance=null;search.setGraph(g);explorer.setGraph(g);pathGraphChanged();clearNeighborhood=()=>{};clearBibliography=()=>showRecords(null);selectBibliographyNode=()=>{};state.dirty=false;placementStarted=false;$('graph').replaceChildren();showRecords(null);$('graphStats').textContent=uiText("ui.205", (g.order), (g.size));$('graphStats').classList.remove('stale');$('graphStats').title=uiText("ui.197");updateTemporalStats();if(config)onTemporalApplied(temporalApplied);
   if(!g.order&&!config){syncZoomControl();notifySearch();notifyExplorer();recordInitialExtent();$('graph').append(el('p',uiText("ui.206")));status(uiText("ui.207"));return;}
   renderer=new SigmaClass(g,$('graph'),{autoRescale:false,renderLabels:state.visual.nodeLabels,renderEdgeLabels:state.visual.edgeLabels,enableEdgeEvents:true,allowInvalidContainer:true,minEdgeThickness:0.1,defaultDrawNodeLabel:drawNodeLabel,defaultDrawNodeHover:drawNodeHover,defaultDrawEdgeLabel:drawEdgeLabel,labelDensity:labelDensityValue(state.visual.nodeLabelDensity),labelRenderedSizeThreshold:0,labelSize:NODE_LABEL_STYLE.referencePx*state.visual.nodeLabelScale,edgeLabelSize:Math.round(11*state.visual.edgeLabelScale)});renderer.getCamera().on('updated',()=>syncZoomControl());syncZoomControl();installBibliographySelection(renderer);// buildGraph() already applied the visual settings before Sigma was created.
 installNeighborhoodFocus(renderer);if(config){recordInitialExtent(true);lockGraphFrame();}else if(previous&&!reset){recordInitialExtent();lockGraphFrame();}else applyInitialCircle(true);updateAutoFit(true);notifySearch();notifyExplorer();if(search.active())focusSearchResult();}
  // Побудова математичного графа й запуск просторового алгоритму — різні дії.
  if(!runLayout){status(uiText("ui.208"));return;}
  if(temporalBase){resumeTemporal();}else launchForce();
 }catch(e){releaseLayout();if(!renderer)state.dirty=true;status(uiText("ui.209")+e.message,true);console.error(e);}
 finally{loading=false;updateLayoutButtons();}
}
// Експорт готує власну ілюстрацію з координат і графічних атрибутів.
function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
let exportOptions={format:'svg',preset:'journal',width:170,height:120,dpi:300,scope:'all',labels:'major',labelCount:100,edgeLabels:false,legend:true,legendPosition:'top-right',legendSize:11,stats:true};
function captureExport(crop){
 const {width,height,offsetY}=visibleGraphViewport();if(!width||!height)throw Error(uiText("ui.210"));
 const view={width,height,crop,point:a=>{const p=renderer.graphToViewport({x:a.x,y:a.y});return {x:p.x,y:p.y-offsetY};},size:r=>renderer.scaleSize(r)};
 return snapshotGraph(graph,state.visual,TYPES,view);
}
function exportImage(){
 const existing=document.getElementById('exportDialog');if(existing){if(!existing.querySelector('button[type=submit]')?.dataset.busy)existing.close();return;}
 const dialog=el('dialog',undefined,'export-dialog');dialog.id='exportDialog';
 const heading=el('div',undefined,'export-heading');heading.append(el('h2',uiText("ui.211")));
 const closeDialog=()=>dialog.close();
 const form=el('form');form.className='export-form';
 const controls={};const opts={...exportOptions};
 if(!state.visual.nodeLabels)opts.labels='none';
 opts.edgeLabels=state.visual.edgeLabels;
 const select=(key,label,items)=>{const wrap=el('label',undefined,'export-field'),input=el('select');for(const [v,name] of items){const o=el('option',name);o.value=v;input.append(o);}input.value=String(opts[key]);controls[key]=input;wrap.append(el('span',label),input);return wrap;};
 const number=(key,label,min,max,step)=>{const wrap=el('label',undefined,'export-field'),input=el('input');input.type='number';Object.assign(input,{min,max,step,value:opts[key],required:true});controls[key]=input;wrap.append(el('span',label),input);return wrap;};
 const toggle=(key,label)=>{const wrap=el('label',undefined,'checkrow'),input=el('input');input.type='checkbox';input.checked=opts[key];controls[key]=input;wrap.append(input,el('span',label));return wrap;};
 const pair=el('div',undefined,'export-pair');pair.append(number('width',uiText("ui.212"),30,1500,1),number('height',uiText("ui.213"),30,1500,1));
 const count=number('labelCount',uiText("ui.214"),1,100000,1);
 const dpi=select('dpi',uiText("ui.215"),[['150','150 DPI'],['300','300 DPI'],['600','600 DPI']]);
 const info=el('p',undefined,'export-info'),note=el('small'),error=el('p',undefined,'export-error');error.setAttribute('role','alert');
 const footer=el('div',undefined,'export-actions'),cancel=button(uiText("ui.039"),closeDialog),save=el('button',uiText("ui.216"));cancel.type='button';save.type='submit';save.className='active';footer.append(cancel,save);
 const formats=[['svg',uiText("ui.217")],['png',uiText("ui.218")],['jpeg',uiText("ui.219")],['pdf',uiText("ui.220")]];
 const presets=[['journal',uiText("ui.221")],['column',uiText("ui.222")],['a4p',uiText("ui.223")],['a4l',uiText("ui.224")],['a3l',uiText("ui.225")],['custom',uiText("ui.226")]];
 form.append(select('format',uiText("ui.227"),formats),select('preset',uiText("ui.228"),presets),pair,dpi,info,select('scope',uiText("ui.229"),[['all',uiText("ui.230")],['current',uiText("ui.231")],['region',uiText("ui.232")]]),select('labels',uiText("ui.233"),[['major',uiText("ui.234")],['all',uiText("ui.235")],['none',uiText("ui.236")]]),count,toggle('edgeLabels',uiText("ui.077")),toggle('legend',uiText("ui.237")),select('legendPosition',uiText("ui.238"),[['top-right',uiText("ui.239")],['top-left',uiText("ui.240")],['bottom-right',uiText("ui.241")],['bottom-left',uiText("ui.242")]]),number('legendSize',uiText("ui.243"),6,24,1),toggle('stats',uiText("ui.244")),note,error,footer);
 // A frozen viewport snapshot guarantees the selected area and exported coordinates agree.
 const region=el('div',undefined,'export-region');region.hidden=true;
 const preview=el('canvas');preview.setAttribute('aria-label',uiText("ui.245"));
 const resetRegion=button(uiText("ui.246"),()=>{try{captureRegion();}catch(e){error.textContent=e.message;}});resetRegion.type='button';
 region.append(el('small',uiText("ui.247")),preview,resetRegion);
 controls.scope.closest('label').after(region);
 let regionSnapshot=null,rect=null,anchor=null,baseCanvas=null;
 function paintRegion(){if(!baseCanvas||!rect)return;const ctx=preview.getContext('2d');ctx.clearRect(0,0,preview.width,preview.height);ctx.drawImage(baseCanvas,0,0);ctx.fillStyle='rgba(36,51,71,.25)';ctx.fillRect(0,0,preview.width,preview.height);ctx.drawImage(baseCanvas,rect.x,rect.y,rect.w,rect.h,rect.x,rect.y,rect.w,rect.h);ctx.strokeStyle='#385b80';ctx.lineWidth=1.5;ctx.strokeRect(rect.x,rect.y,rect.w,rect.h);}
 function captureRegion(){
  regionSnapshot=captureExport(true);const {width,height}=regionSnapshot.view,scale=Math.min(460/width,230/height,1);preview.width=Math.max(1,Math.round(width*scale));preview.height=Math.max(1,Math.round(height*scale));baseCanvas=document.createElement('canvas');baseCanvas.width=preview.width;baseCanvas.height=preview.height;
  const ctx=baseCanvas.getContext('2d'),sx=preview.width/width,sy=preview.height/height,nodes=new Map(regionSnapshot.nodes.map(n=>[n.id,n]));ctx.fillStyle='#fff';ctx.fillRect(0,0,preview.width,preview.height);ctx.save();ctx.scale(sx,sy);
  for(const e of regionSnapshot.edges){const a=nodes.get(e.s),b=nodes.get(e.t);if(!a||!b)continue;ctx.strokeStyle=e.color;ctx.lineWidth=Math.max(.1,e.width);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();}
  for(const n of regionSnapshot.nodes){ctx.fillStyle=n.color;ctx.beginPath();ctx.arc(n.x,n.y,n.r,0,2*Math.PI);ctx.fill();}ctx.restore();rect={x:0,y:0,w:preview.width,h:preview.height};paintRegion();
 }
 const point=e=>{const b=preview.getBoundingClientRect();return {x:clamp((e.clientX-b.left)*preview.width/b.width,0,preview.width),y:clamp((e.clientY-b.top)*preview.height/b.height,0,preview.height)};};
 preview.addEventListener('pointerdown',e=>{anchor=point(e);preview.setPointerCapture(e.pointerId);});
 preview.addEventListener('pointermove',e=>{if(!anchor)return;const p=point(e);rect={x:Math.min(anchor.x,p.x),y:Math.min(anchor.y,p.y),w:Math.max(1,Math.abs(p.x-anchor.x)),h:Math.max(1,Math.abs(p.y-anchor.y))};paintRegion();});
 preview.addEventListener('pointerup',()=>{anchor=null;});preview.addEventListener('pointercancel',()=>{anchor=null;});
 function selectedSnapshot(){if(!regionSnapshot||!rect||rect.w<3||rect.h<3)throw Error(uiText("ui.248"));const sx=regionSnapshot.view.width/preview.width,sy=regionSnapshot.view.height/preview.height;return {...regionSnapshot,nodes:regionSnapshot.nodes.map(n=>({...n,x:n.x-rect.x*sx,y:n.y-rect.y*sy})),view:{width:rect.w*sx,height:rect.h*sy}};}
 function values(){return Object.fromEntries(Object.entries(controls).map(([k,n])=>[k,n.type==='checkbox'?n.checked:n.type==='number'||k==='dpi'?Number(n.value):n.value]));}
 function refresh(){const v=values();region.hidden=v.scope!=='region';if(!region.hidden&&!regionSnapshot){try{captureRegion();}catch(e){error.textContent=e.message;}}dpi.hidden=v.format==='svg';controls.dpi.disabled=v.format==='svg';count.hidden=v.labels!=='major';controls.labelCount.disabled=v.labels!=='major';controls.legendPosition.disabled=!v.legend;controls.legendSize.disabled=!v.legend;error.textContent='';
  try{const d=exportDimensions(v.width,v.height,v.dpi);if(v.format!=='svg')checkRasterSize(d);info.textContent=v.format==='svg'?uiText("ui.249", (v.width), (v.height)):`${d.pxW} × ${d.pxH} px · ${v.dpi} DPI`;save.disabled=false;}
  catch(e){info.textContent='';error.textContent=e.message;save.disabled=true;}
  note.textContent=v.format==='svg'?uiText("ui.250"):v.format==='pdf'?uiText("ui.251"):uiText("ui.252");
  if(v.labels==='all'||v.edgeLabels)note.textContent+=uiText("ui.253");
 }
 controls.preset.onchange=()=>{const dimensions={journal:[170,120],column:[85,100],a4p:[210,297],a4l:[297,210],a3l:[420,297]}[controls.preset.value];if(dimensions){controls.width.value=dimensions[0];controls.height.value=dimensions[1];}refresh();};
 for(const key of ['width','height'])controls[key].oninput=()=>{controls.preset.value='custom';refresh();};
 for(const key of ['format','dpi','scope','labels','labelCount','edgeLabels','legend','legendPosition','legendSize','stats'])controls[key].onchange=refresh;
 form.onsubmit=async e=>{e.preventDefault();if(!graph||!renderer||state.dirty||loading||temporalBusy){error.textContent=uiText("ui.254");return;}const v=values();save.disabled=true;save.dataset.busy='true';cancel.disabled=true;error.textContent='';save.textContent=uiText("ui.255");
  try{const snapshot=v.scope==='region'?selectedSnapshot():captureExport(v.scope==='current');const blob=await exportGraphFile(snapshot,v);exportOptions={...v};downloadBlob(blob,`ArS_graph.${v.format==='jpeg'?'jpg':v.format}`);dialog.close();status(uiText("ui.256"));
  }catch(e){error.textContent=e.message;console.error(e);}finally{delete save.dataset.busy;save.textContent=uiText("ui.216");save.disabled=false;cancel.disabled=false;}
 };
 dialog.append(heading,form);dialog.addEventListener('close',()=>{dialog.remove();$('exportImage').setAttribute('aria-expanded','false');$('exportImage').classList.remove('active');},{once:true});dialog.addEventListener('cancel',e=>{if(cancel.disabled)e.preventDefault();});document.body.append(dialog);refresh();dialog.show();$('exportImage').setAttribute('aria-expanded','true');$('exportImage').classList.add('active');
}
function visibleGraphViewport(){
 const stage=document.querySelector('.graph-stage'),area=$('graph');
 const outer=stage.getBoundingClientRect(),inner=area.getBoundingClientRect();
 return {width:stage.clientWidth,height:stage.clientHeight,offsetY:outer.top-inner.top};
}

// A small independent 2D projection of the current renderer state. WebGL's
// drawing buffer may be cleared after compositing, so do not read pixels from it.
function toolbarPreview(){
 if(!graph||!renderer)return null;
 const {width,height,offsetY}=visibleGraphViewport();if(!width||!height)return null;
 const scale=Math.min(1,720/Math.max(width,height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
 const ctx=canvas.getContext('2d');if(!ctx)return null;ctx.scale(scale,scale);const nodes=new Map();
 const nodeReducer=renderer.getSetting?.('nodeReducer')??renderer.settings?.nodeReducer,edgeReducer=renderer.getSetting?.('edgeReducer')??renderer.settings?.edgeReducer;
 graph.forEachNode((id,a)=>{const displayed=renderer.getNodeDisplayData?.(id),d=displayed??nodeReducer?.(id,a)??a;if(d.hidden)return;const p=displayed&&renderer.framedGraphToViewport&&Number.isFinite(d.x)&&Number.isFinite(d.y)?renderer.framedGraphToViewport(d):renderer.graphToViewport(a);if(!Number.isFinite(p.x)||!Number.isFinite(p.y))return;const r=renderer.scaleSize?.(d.size??a.size??1)??(d.size??a.size??1);nodes.set(id,{x:p.x,y:p.y-offsetY,r:Math.max(.1,r),color:d.color??a.color});});
 graph.forEachEdge((id,a,s,t)=>{const d=renderer.getEdgeDisplayData?.(id)??edgeReducer?.(id,a)??a,n=nodes.get(s),m=nodes.get(t);if(d.hidden||!n||!m)return;ctx.strokeStyle=d.color??a.color??'#87919e';ctx.lineWidth=Math.max(.1,renderer.scaleSize?.(d.size??a.size??1)??(d.size??a.size??1));ctx.beginPath();ctx.moveTo(n.x,n.y);ctx.lineTo(m.x,m.y);ctx.stroke();});
 for(const n of nodes.values()){ctx.fillStyle=n.color??'#87919e';ctx.beginPath();ctx.arc(n.x,n.y,n.r,0,Math.PI*2);ctx.fill();}
 return canvas.toDataURL('image/png');
}

// Public operations: callers never mutate the renderer or worker directly.
function resumeTemporal(){
 if(!temporalBase||state.dirty||loading&&temporalBusy)return;
 temporalForceEnabled=true;placementStarted=true;
 if(!temporalBusy&&graph?.order&&graph.size){try{launchForce();}catch(e){layoutError(e);}}
 updateLayoutButtons();if(temporalForceEnabled)scheduleTemporalTick();
}
function toggleTransport(){
 if(temporalBase){if(temporalForceEnabled)stop();else if(!state.dirty&&!loading)resumeTemporal();return;}
 if(layoutKind==='force'&&layout)stop();else if(!temporalEnabled&&!loading&&!state.dirty&&graph?.order&&graph.size)return start(false,true);
}
function resize(){if(renderer){renderer.resize();renderer.refresh();updateAutoFit(true);}}
function refresh(){renderer?.refresh();}
function getProvenance(){return graph?(provenance??=createGraphProvenance(graph)):null;}

function zoomControl(){
 const row=el('label',undefined,'control'),input=el('input'),out=el('output','1:1');
 input.type='range';Object.assign(input,{min:ZOOM_MIN,max:ZOOM_MAX,step:.02,value:0});input.dataset.guideControl='zoom';
 const sync=()=>{
  const ratio=renderer?.getCamera().getState().ratio??zoomReferenceRatio;
  input.disabled=!renderer;
  input.value=String(clamp(Math.log2(zoomReferenceRatio/ratio),ZOOM_MIN,ZOOM_MAX));
  out.textContent=formatViewScale(ratio,zoomReferenceRatio);
  input.setAttribute('aria-valuetext',out.textContent);
 };
 input.oninput=()=>{if(renderer){renderer.getCamera().setState({ratio:zoomReferenceRatio*2**(-Number(input.value))});sync();}};
 row.append(el('span',uiText("interface.zoom")),input,out);syncZoomControl=sync;sync();
 return row;
}

function translateRelations(labels){
 // Only presentation attributes; no topology, camera or force layout changes.
 for(const rule of builtInput?.rules??[]){const pair=labels.get(rule.id);if(pair&&rule.label===pair[0])rule.label=pair[1];}
 relabelGraphRelations(graph,labels);
 renderer?.refresh();
}
return {translateRelations,zoomControl,toolbarPreview,markDirty,stop,start,resetPlacement,toggleTransport,updateLayoutButtons,fitGraph,toggleFit,exportImage,applyStyle,refresh,resize,scheduleForceRestart,initialRadiusControl,densityControl,updateInitialRadiusFormula,updateExtent,
 setRegistryLoaded:()=>{registryLoaded=true;},
 getNodesByRecord:id=>getProvenance()?.nodesForRecord(id)??[],getEdgesByRecord:id=>getProvenance()?.edgesForRecord(id)??[],getRecordsByNode:id=>getProvenance()?.recordsForNode(id)??[],getRecordsByEdge:id=>getProvenance()?.recordsForEdge(id)??[],
 pathEntries,pathSnapshot,findPath,stepPath,clearPath,focusPathNode,subscribePath:fn=>{pathListeners.add(fn);return ()=>pathListeners.delete(fn);},subscribePathGraph:fn=>{pathGraphListeners.add(fn);return ()=>pathGraphListeners.delete(fn);},
 searchSnapshot:()=>search.snapshot(),setSearchQuery,stepSearch,subscribeSearch:fn=>{searchListeners.add(fn);return ()=>searchListeners.delete(fn);},
 explorerSnapshot:()=>explorer.snapshot(),setExplorerEnabled,setExplorerMemory,backExplorer,resetExplorer,subscribeExplorer:fn=>{explorerListeners.add(fn);return ()=>explorerListeners.delete(fn);},
 temporalSnapshot,setTemporalEnabled,setTemporalColumn,setTemporalMode,setTemporalYear,setTemporalFrom,setTemporalSpeed,subscribeTemporal:fn=>{temporalListeners.add(fn);return ()=>temporalListeners.delete(fn);},
 selectRecord,clearRecordFocus,focusRecordSelection,recordFocusSnapshot:()=>recordFocus.snapshot(),
 isDirty:()=>state.dirty};
}
