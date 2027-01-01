import {installGuide} from './guide.mjs?v=20270101-guide-order';
import {uiText,applyStaticLabels,UI_LANGUAGE,setLanguage,onLanguageChange,translateText} from './ui-text.mjs?v=20261231-prep';
import {installToolbar} from './toolbar-ui.mjs?v=20261231-prep';
import {floatingManager} from './floating-panel.mjs?v=20261231-prep';
import {validateRegistry} from './data-validation.mjs?v=20261231-prep';
import {installFullscreen,isFullscreen} from './fullscreen.mjs?v=20261231-prep';
import {createRegistry} from './registry.mjs?v=20261231-prep';
import {createGraphController} from './graph-controller.mjs?v=20261231-prep';
import {svg,mountToolbarIcons} from './icons.mjs?v=20261231-prep';
import {$,el,setStyle,clamp,check,button,selectControl,rangeControl,colorControl,numberControl,panelSection} from './ui-controls.mjs?v=20261231-prep';
import {createDockController} from './dock.mjs?v=20261231-prep';
import {loadUI,saveUI,normalizeUI} from './ui-preferences.mjs?v=20261231-prep';
import {loadRegistryUI,saveRegistryUI as persistRegistryUI} from './registry-preferences.mjs?v=20261231-prep';
import {COLUMNS,TYPES,EDGE_PALETTE,VISUAL_DEFAULTS,defaultRelationColor,edgeStyle,col,workingRows,availableRules,REFERENCE_COLUMNS,referenceRules,entityType,endpointOptions,endpointGroups,endpointColumns,endpointLabel,classId,columnClass,columnGroups} from './model.mjs?v=20261231-prep';
import {installTheme} from './theme.mjs?v=20261231-prep';
import {installGraphPathUI} from './graph-path-ui.mjs?v=20261231-prep';
import {installGraphSearchUI} from './graph-search-ui.mjs?v=20261231-prep';
import {installGraphExplorerUI} from './graph-explorer-ui.mjs?v=20261231-prep';
import {installGraphTemporalUI} from './graph-temporal-ui.mjs?v=20261231-prep';
import {filterTemporalRows} from './graph-temporal.mjs?v=20261231-prep';
import {createSchemaState} from './schema-state.mjs?v=20261231-prep';
const APP_VERSION='0.2.9.26';
document.documentElement.dataset.arsAppVersion=APP_VERSION;
document.documentElement.lang=UI_LANGUAGE;
applyStaticLabels(document);
mountToolbarIcons();
const state={timeFilter:null,selected:[...REFERENCE_COLUMNS],order:COLUMNS.map(c=>c.id),filters:{},sort:null,page:0,view:'graph',rules:referenceRules(REFERENCE_COLUMNS),visual:{...VISUAL_DEFAULTS,animationSpeed:100,initialRadiusFactor:1,gravity:5,scalingRatio:30,nodeMode:'degree',nodeMin:3,nodeMax:20,nodeScale:0.3,nodeLabels:true,nodeLabelScale:0.04,nodeLabelDensity:20.1,nodeLabelFitToZoom:true,edgeMode:'relation',weightedEdges:false,rescaleEdges:false,edgeWidth:0.22,edgeLabels:false,edgeLabelScale:1,barnesHutOptimize:false,barnesHutTheta:0.5,nodeColors:Object.fromEntries(Object.entries(TYPES).map(([k,v])=>[k,v[1]]))},dirty:true};
const schemaState=createSchemaState(state.selected);
let rows=[],byRow=new Map();
let registryCollapsed=false,registryReturnedToMenu=false;
const savedUI=loadUI(()=>localStorage);
let uiReady=false,uiSaveTimer=0;
const floating=floatingManager($('graphOverlays'));floating.setChange(scheduleUIStorage);
function scheduleUIStorage(){if(!uiReady)return;clearTimeout(uiSaveTimer);uiSaveTimer=setTimeout(persistUI,80);}
function persistUI(){if(!uiReady)return;clearTimeout(uiSaveTimer);uiSaveTimer=0;saveUI(()=>localStorage,{version:1,...dock.snapshot(),floating:floating.snapshot(),sections:Object.fromEntries(Object.entries(uiSections()).map(([id,p])=>[id,!!p?.open])),colors:{...colorSectionLocation},registryAnchored:registrySettingsAnchored,pageSize:registry.getPageSize(),...registry.getPanelSizes()});}
window.addEventListener('pagehide',persistUI);
function changeInterfaceLanguage(language){
 if(language===UI_LANGUAGE)return true;
 const labels=new Map(state.rules.filter(r=>r.label===endpointLabel(r.from)+' — '+endpointLabel(r.to)).map(r=>[r.id,r.label]));
 if(!setLanguage(language))return false;
 const changed=new Map();
 for(const r of state.rules){if(labels.has(r.id)){const old=labels.get(r.id);r.label=endpointLabel(r.from)+' — '+endpointLabel(r.to);changed.set(r.id,[old,r.label]);}}
 graphController.translateRelations(changed);
 updateInitialRadiusFormula();
 for(const input of document.querySelectorAll('.relation-rule .relation-label')){
  const pair=changed.get(input.closest('[data-rule-id]')?.dataset.ruleId);
  if(pair&&input.value===pair[0])input.value=pair[1];
 }
 // Refresh only the small relationship-scheme SVG, preserving its viewport and coordinates.
 renderSchema();
 // Update the current transport and centering captions without rebuilding.
 return true;
}

let toolbarUI;
let registrySettingsOpen=false,registrySettingsAnchored=true,registrySettingsPending=false;
const dock=createDockController({
 onChange:scheduleUIStorage,
 isRegistryView:()=>state.view==='table', openRegistry:()=>view('table'),
 isRegistryAnchored:()=>registrySettingsAnchored, anchorRegistry:box=>anchorRegistrySettings(box),
 registryWidth:()=>registryDockWidth(), hideRegistrySettings:()=>setTableOptions(false),
 returnRegistrySettings:()=>returnTableSettings(), unanchorRegistry:()=>{registrySettingsAnchored=false;scheduleUIStorage();},
 isRegistrySettingsOpen:()=>registrySettingsOpen,
 onPanelHidden:p=>{if(p===panels['registry-actions']&&registrySettingsPending){registrySettingsPending=false;syncRegistryUI();}},
 onPanelCollapsed:p=>{if(p===panels['registry-actions']&&registrySettingsPending){registrySettingsPending=false;syncRegistryUI();syncSettingsDocks();}},
 onTableVisibility:open=>{const b=$('tableOptionsToggle');b.setAttribute('aria-expanded',String(open));b.classList.toggle('active',open);},
 onDockClosed:()=>{if(registrySettingsPending){registrySettingsPending=false;syncRegistryUI();}}
});
const {panels,overlay,panel,panelHeader,panelScroll,scheduleDock,relayoutDockHeight,revealPanel,
 collapsePanel,closeSettingsDock,openSettingsDock,insertDockPanel,hidePanelToMenu,
 detachPanel,syncSettingsDocks,dockVisible,isTableSettings}=dock;
function status(s,warning=false){$('status').textContent=s;const notice=$('notice');notice.textContent=warning?s:'';notice.hidden=!warning;}
function selected(){return state.order.filter(id=>state.selected.includes(id));}
function baseMatrix(){return workingRows(rows,state.selected,state.filters);}
function matrix(){return filterTemporalRows(baseMatrix(),state.timeFilter);}
let tableNeedsRefresh=false;
function commitTemporalFilter(filter){
 state.timeFilter={column:filter.column,year:filter.year,from:filter.from};
 tableNeedsRefresh=true;
 if(state.view==='table'){renderTable();tableNeedsRefresh=false;}
}
function clearFilters(){
 state.filters={};state.timeFilter=null;
 // Stop the applied timeline before resetting the working matrix; no graph rebuild.
 graphController.setTemporalEnabled(false);changeData();
}
// Controllers share the working selection, not each other's implementation.
const registry=createRegistry({state,getRows:()=>rows,getRow:id=>byRow.get(id),selected,matrix,changeData,clearFilters,isCollapsed:()=>registryCollapsed,onPreferencesChange:scheduleUIStorage,onSelectRecord:(row,column,extend,keepSlice)=>{if($('graphSearchToggle').getAttribute('aria-expanded')==='true'||graphController.searchSnapshot().query)graphSearchUI.dismiss();graphController.selectRecord(row,column,extend,keepSlice);},onOpenRegistry:()=>{view('table');registry.revealLinkedRows();}});
const {renderTable,appearance,applyTableAppearance,scheduleTableArea,hideCellPreview,closeFilter}=registry;
const graphController=createGraphController({state,matrix,baseMatrix,onTemporalApplied:commitTemporalFilter,selected,status,showRecords:registry.details,onRecordFocus:updateRecordFocus,onCanvasClick:()=>{if(state.view==='table'){view('graph');return true;}return false;}});
function updateRecordFocus(s){registry.updateRecordFocus(s);const box=$('recordFocusStatus');box.hidden=!s.entries.length;$('recordFocusText').textContent=uiText("ui.001", (s.records), (s.nodes), (s.edges), (s.missing?uiText("ui.002", (s.missing)):''));box.title=s.missing?uiText("ui.003"):uiText("ui.004");}
$('recordFocusClear').onclick=()=>graphController.clearRecordFocus();
$('recordFocusView').onclick=()=>{if(state.view==='graph')graphController.focusRecordSelection();else view('graph');};
const graphSearchUI=installGraphSearchUI({controller:graphController,trigger:$('graphSearchToggle'),panel:$('graphSearchPanel'),overlay:$('graphOverlays'),onOpen:()=>{graphPathUI.dismiss();graphController.clearRecordFocus();graphController.setExplorerEnabled(false);}});
const graphExplorerUI=installGraphExplorerUI({controller:graphController,trigger:$('graphExplorerToggle'),panel:$('graphExplorerPanel'),overlay:$('graphOverlays'),onOpen:()=>{graphPathUI.dismiss();graphSearchUI.dismiss();}});
const graphTemporalUI=installGraphTemporalUI({controller:graphController,trigger:$('graphTemporalToggle'),panel:$('graphTemporalPanel'),overlay:$('graphOverlays'),onOpen:()=>{}});
const graphPathUI=installGraphPathUI({controller:graphController,trigger:$('graphPathToggle'),panel:$('graphPathPanel'),overlay:$('graphOverlays'),onOpen:()=>{graphSearchUI.dismiss();graphController.setExplorerEnabled(false);graphController.clearRecordFocus();}});
installTheme($('themeToggle'),()=>graphController.refresh());
const {markDirty,applyStyle,updateInitialRadiusFormula,updateExtent,initialRadiusControl,densityControl,scheduleForceRestart}=graphController;
function changeData(){state.rules=schemaState.sync(state.selected,state.rules);if(!state.rules.some(r=>r.id===selectedRuleId))selectedRuleId=null;state.page=0;markDirty();renderTable();renderControls();renderSchema();}
const registryLaunch=panel('registry-launcher',uiText("ui.005")),registryActions=panel('registry-actions',uiText("ui.006")),registryRelations=panel('schema',uiText("ui.007"));
const registryContent=$('registryContent').content.cloneNode(true);
registryRelations.append(registryContent.querySelector('#registryRelations'));
const columnSettings=panelSection(uiText("ui.008"),{className:'registry-subsection registry-column-settings'});
columnSettings.append(registryContent.querySelector('#columnMenu'));
// One set of registry options, with two synchronized location selectors.
const registryUI=loadRegistryUI(()=>localStorage);
const registryOptionContent=el('div',undefined,'registry-option-content');
const registryNav=$('viewModeToggle'),toolbar=$('widgetToolbar');
const registryLauncherMode=()=>registryUI.switchLocation==='menu';
const optionsControl=selectControl(uiText("ui.009"),[['menu',uiText("ui.010")],['table',uiText("ui.011")]],registryUI.optionsLocation,v=>changeRegistryLocation('optionsLocation',v));
const optionsSelect=optionsControl.querySelector('select');
registryOptionContent.append(columnSettings,appearance);
function registryOptionsTrigger(){return $('tableOptionsToggle');}
function registryOptionsAvailable(){return registryUI.optionsLocation==='table'&&state.view==='table'&&!registryCollapsed;}
function registryDockWidth(){return Math.min(480,overlay.clientWidth,Math.max(300,(overlay.clientWidth-20)/3));}
function anchorRegistrySettings(box){
 const r=registryOptionsTrigger().getBoundingClientRect(),o=overlay.getBoundingClientRect();
 setStyle(box,'width',`${registryDockWidth()}px`);
 setStyle(box,'left',`${Math.max(0,r.left-o.left)}px`);
 setStyle(box,'top',`${Math.max(0,r.bottom+5-o.top)}px`);
}
function returnTableSettings(){
 const p=panels['registry-actions'],box=dock.getDetached(p);
 if(!box)return;
 collapsePanel(p);registrySettingsAnchored=true;dock.resetDetachedHeight(p);
 anchorRegistrySettings(box);relayoutDockHeight();scheduleUIStorage();
}
function setTableOptions(open){
 open=Boolean(open&&registryOptionsAvailable());
 const p=panels['registry-actions'],trigger=registryOptionsTrigger(),wasOpen=registrySettingsOpen;
 if(open)dock.showTableSettings();
 registrySettingsOpen=open;
 if(open&&!wasOpen&&!isTableSettings(p)){
  registrySettingsAnchored=true;dock.resetDetachedHeight(p);
  dock.showPanel(p);p.classList.remove('registry-unavailable');p.classList.add('registry-table-host');
  dock.setPanelExpanded(p,true);
  detachPanel(p,0,0);
  const box=dock.getDetached(p);anchorRegistrySettings(box);box.querySelector('.detached-scroll').scrollTop=0;
  const back=p.querySelector('.panelReturn');back.title=uiText("ui.012");back.setAttribute('aria-label',back.title);
  hideCellPreview();closeFilter();
 }else if(open){dock.showPanel(p);hideCellPreview();closeFilter();}
 trigger.setAttribute('aria-expanded',String(open));trigger.classList.toggle('active',open);
 syncSettingsDocks();
 if(open){dock.raiseDetached(p);relayoutDockHeight();}
}
function saveRegistryUI(){persistRegistryUI(()=>localStorage,registryUI);}
function showRegistrySettingsInMenu(){
 const p=panels['registry-actions'];
 if(!dockVisible()||(!dock.isDetached(p)&&p.hidden))openSettingsDock();
 dock.showPanel(p);dock.setPanelExpanded(p,true);
 syncSettingsDocks();requestAnimationFrame(()=>revealPanel(p));
}
function changeRegistryLocation(key,value){
 if(key==='switchLocation')registryReturnedToMenu=false;
 registryUI[key]=value;saveRegistryUI();scheduleUIStorage();
 if(key==='optionsLocation')registrySettingsPending=value==='table'&&!registryOptionsAvailable();
 // Switching from the canvas to the menu must return an open registry to its
 // launcher, rather than leave the launcher hidden behind the active view.
 if(key==='switchLocation'&&value==='menu'&&state.view==='table'){
  returnRegistryToDock(false);
  return;
 }
 syncRegistryUI();syncSettingsDocks();
 if(key==='optionsLocation'){
  if(value==='table'&&registryOptionsAvailable())setTableOptions(true);
  else if(value==='table'&&registrySettingsPending)showRegistrySettingsInMenu();
  else if(value==='menu')showRegistrySettingsInMenu();
 }
 scheduleTableArea();scheduleGraphArea();
}
function syncRegistryUI(){
 // Launcher visibility and options placement are independent choices.
 const launcher=registryLauncherMode(),p=panels['registry-launcher'],settings=panels['registry-actions'];
 const launcherAvailable=registryReturnedToMenu;
 // Canvas tabs are the only registry navigation controls in canvas mode.
 if(!launcher&&registryCollapsed)setRegistryCollapsed(false);
 for(const id of ['registryReturn','registryMinimize','registryCollapse','registryPanelControls'])$(id).hidden=!launcher;
 const inTable=registryUI.optionsLocation==='table',inMenu=registryUI.optionsLocation==='menu';
 if(inMenu&&isTableSettings(settings)){
  setTableOptions(false);insertDockPanel(settings,null,true);settings.classList.remove('registry-table-host');
  settings.querySelector('.panelReturn').title=uiText("ui.013");settings.querySelector('.panelReturn').setAttribute('aria-label',uiText("ui.013"));
 }else if(inTable&&!isTableSettings(settings)&&dock.isDetached(settings)){insertDockPanel(settings,null,true);}
 if(registryOptionContent.parentElement!==registryActions)registryActions.prepend(registryOptionContent);
 settings.id='registrySettingsPanel';
 p.classList.add('registry-launcher');
 p.classList.toggle('registry-unavailable',!launcherAvailable);
 p.classList.toggle('registry-launcher-active',state.view==='table');
 settings.classList.toggle('registry-unavailable',inTable&&!isTableSettings(settings)&&!registrySettingsPending);
 for(const block of [p,settings])if(block.classList.contains('registry-unavailable')){if(dock.isDetached(block))insertDockPanel(block,null,true);}
 if(p.open)collapsePanel(p);
 const toggle=p.querySelector('.panelToggle');
 toggle.setAttribute('aria-label',state.view==='table'?uiText("ui.014"):uiText("ui.015"));
 toggle.setAttribute('aria-controls','tablePane');toggle.removeAttribute('aria-expanded');
 toggle.title=state.view==='table'?uiText("ui.014"):uiText("ui.015");toggle.disabled=state.view==='table';
 $('tableOptionsToggle').hidden=!inTable;
 if(!registryOptionsAvailable())setTableOptions(false);
 else if(registrySettingsPending){registrySettingsPending=false;setTableOptions(true);}
 toolbar.classList.toggle('switch-in-menu',launcher);
 registryNav.hidden=launcher;
 if(registryNav.parentElement!==$('toolbarRight'))$('toolbarRight').prepend(registryNav);
 optionsSelect.value=registryUI.optionsLocation;toolbarUI?.setTableLocation(registryUI.switchLocation);
 optionsSelect.options[0].textContent=uiText("ui.010");
 optionsSelect.options[1].textContent=uiText("ui.011");
 scheduleDock();
}
function setRegistryCollapsed(collapsed){
 registryCollapsed=Boolean(collapsed&&state.view==='table');
 const shell=$('tableShell'),toggle=$('registryCollapse');
 shell.classList.toggle('registry-collapsed',registryCollapsed);
 toggle.setAttribute('aria-expanded',String(!registryCollapsed));
 toggle.setAttribute('aria-label',registryCollapsed?uiText("ui.016"):uiText("ui.017"));
 toggle.title=registryCollapsed?uiText("ui.016"):uiText("ui.017");
 if(registryCollapsed){if(registryUI.optionsLocation==='table')setTableOptions(false);registry.cancelInteractions();shell.style.height='';}
 else {scheduleTableArea();if(registrySettingsPending&&registryOptionsAvailable()){registrySettingsPending=false;setTableOptions(true);}}
}
function returnRegistryToDock(hide=false){
 // Return the registry itself, never its independent appearance settings.
 // An explicit return supplies a launcher even when the canvas switch is selected.
 registryReturnedToMenu=true;
 const p=panels['registry-launcher'];
 view('graph');
 collapsePanel(p);
 if(hide){hidePanelToMenu(p);return;}
 insertDockPanel(p,null,true);
 syncSettingsDocks();
 if(dockVisible())requestAnimationFrame(()=>revealPanel(p));
}
$('registryCollapse').onclick=()=>setRegistryCollapsed(!registryCollapsed);
$('registryMinimize').onclick=()=>returnRegistryToDock(true);
$('registryReturn').onclick=()=>returnRegistryToDock(false);
$('tableOptionsToggle').onclick=()=>setTableOptions(!registrySettingsOpen||dock.isTableSettingsSuspended());
new ResizeObserver(scheduleDock).observe($('registryHeading'));

const toolbarSettings=panel('interface-settings',uiText("ui.018")),additionalFunctions=panel('additional-functions',uiText("ui.019"));
toolbarUI=installToolbar({onLanguageChange:changeInterfaceLanguage,host:toolbarSettings,additional:additionalFunctions,additionalPanel:panels['additional-functions'],legacyTable:registryLauncherMode(),getGraphPreview:graphController.toolbarPreview,onTableLocation:v=>changeRegistryLocation('switchLocation',v),onAction:id=>{if(id==='viewModeToggle'&&state.view==='table'){const p=panels['additional-functions'];if(dock.isDetached(p))dock.raiseDetached(p);else dock.raiseDock();}},onChange:()=>{syncSettingsDocks();scheduleDock();}});
toolbarSettings.append(optionsControl,button(uiText("ui.020"),resetUIConfiguration));
const nodePanel=panel('nodes',uiText("ui.021")),edgePanel=panel('edges',uiText("ui.022")),layoutPanel=panel('layout',uiText("ui.023"));
const schemaPanel=el('div',undefined,'schema-section'),rulePanel=el('div',undefined,'rule-editor'),schemaSticky=el('div',undefined,'schema-sticky'),relationToolbar=el('div',undefined,'relation-toolbar');
const schemaWorkspace=el('div',undefined,'schema-workspace'),schemaHome=$('registryRelations');
const relationDetails=panelSection(uiText("ui.024"),{className:'relation-details'}),relationSummary=relationDetails.querySelector('summary');
// The toggle stays below the canvas; the list can flow alongside and below it.
rulePanel.hidden=true;schemaSticky.append(schemaPanel,relationToolbar,relationDetails);schemaWorkspace.append(schemaSticky,rulePanel);schemaHome.append(schemaWorkspace);
function setRelationsOpen(open){relationDetails.open=open;rulePanel.hidden=!open;scheduleRelationFlow();}
const relationScroll=()=>panelScroll(panels.schema);
let relationFlowFrame=0;
function layoutRelationFlow(){
 const list=rulePanel.querySelector('.relation-list'),width=schemaWorkspace.clientWidth;
 if(!width||!list||!relationDetails.open)return;
 const cards=[...list.querySelectorAll('.relation-rule')],schema=schemaSticky.getBoundingClientRect();
 const normal=width>=548?(width-12)/2:width-6,side=width-schema.width-18;
 // Only the cards that actually fit alongside the diagram get a narrower width.
 // Below it the same ordered list reflows into two full-width columns.
 for(const card of cards)card.classList.remove('relation-side-card');
 if(side>=260&&side<normal-1){
  list.style.setProperty('--relation-side-width',`${Math.floor(side)}px`);
  for(const card of cards){card.classList.add('relation-side-card');const r=card.getBoundingClientRect();if(r.top>=schema.bottom||r.bottom>schema.bottom+6){card.classList.remove('relation-side-card');break;}}
 }
}
function scheduleRelationFlow(){if(relationFlowFrame)return;relationFlowFrame=requestAnimationFrame(()=>{relationFlowFrame=0;layoutRelationFlow();});}
const relationFlowObserver=new ResizeObserver(scheduleRelationFlow);relationFlowObserver.observe(schemaWorkspace);relationFlowObserver.observe(schemaSticky);
relationDetails.addEventListener('toggle',()=>{rulePanel.hidden=!relationDetails.open;scheduleRelationFlow();});
let selectedRuleId=null,relationDraft=null,selectedEndpointId=null;
function revealSchemaElement(element){
 const viewport=schemaPanel.querySelector('.schema-viewport');if(!viewport||!element)return;
 const r=element.getBoundingClientRect(),v=viewport.getBoundingClientRect(),pad=18;
 if(!v.width||!v.height)return;
 const x=r.left+r.width/2,y=r.top+r.height/2;
 if(x<v.left+pad||x>v.right-pad)viewport.scrollLeft+=x-v.left-viewport.clientWidth/2;
 if(y<v.top+pad||y>v.bottom-pad)viewport.scrollTop+=y-v.top-viewport.clientHeight/2;
}
function syncEndpointHighlight(reveal=false){
 for(const node of schemaPanel.querySelectorAll('[data-endpoint]')){
  const active=node.dataset.endpoint===selectedEndpointId;node.classList.toggle('schema-endpoint-selected',active);
  if(active&&reveal)revealSchemaElement(node.querySelector('.schema-hit')||node);
 }
}
function focusSchemaEndpoint(id){
 selectedEndpointId=id||null;
 if(id&&endpointColumns(id,selected()).length){
  schemaState.restore(id);renderSchema();
 }
 syncEndpointHighlight(true);
}
function focusRelation(id,{fromCard=false,edit=false}={}){
 const list=rulePanel.querySelector('.relation-list');if(!list)return;
 const row=[...list.children].find(n=>n.dataset.ruleId===id);if(!row)return;
 selectedRuleId=id;selectedEndpointId=null;syncEndpointHighlight();setRelationsOpen(true);
 for(const n of list.children)n.classList.toggle('relation-selected',n===row);
 for(const n of schemaPanel.querySelectorAll('[data-rule-id]')){const active=n.dataset.ruleId===id;n.classList.toggle('relation-selected',active);if(n.classList.contains('schema-edge'))n.setAttribute('aria-pressed',String(active));}
 if(fromCard){
  const edge=[...schemaPanel.querySelectorAll('.schema-edge')].find(n=>n.dataset.ruleId===id);
  schemaPanel.querySelector('.schema-viewport')?.scrollIntoView({block:'nearest',behavior:'auto'});
  revealSchemaElement(edge?.querySelector('.schema-edge-visible'));
 }else{
  revealPanel(panels.schema);
  row.scrollIntoView({block:'nearest',behavior:'auto'});
  if(edit)row.querySelector('.relation-label')?.focus({preventScroll:true});
 }
}
panels.schema.addEventListener('toggle',e=>{if(e.target===panels.schema&&panels.schema.open){renderRelationEditor();renderSchema();scheduleDock();}});
function visualChanged(){renderSchema();applyStyle();}
function sizeChanged(){visualChanged();}
// Числовий параметр: застосовуємо після Enter або завершення редагування.
// Редактор довільних відношень. Колонки без типу сутності не є вершинами.
// Both the form and the diagram edit the same state.rules array.
function relationChanged(){state.rules=schemaState.sync(state.selected,state.rules);if(!state.rules.some(r=>r.id===selectedRuleId))selectedRuleId=null;markDirty();renderControls();renderSchema();}
function removeRelation(id){state.rules=state.rules.filter(r=>r.id!==id);relationChanged();}
function activeEndpoints(){return endpointOptions(selected());}
function schemaEndpoints(){state.rules=schemaState.sync(state.selected,state.rules);return schemaState.endpoints(state.rules,selectedEndpointId);}
function removeSchemaNode(id){state.rules=schemaState.remove(id,state.rules);selectedEndpointId=null;relationChanged();}
function addRelation(from,to,{fromDiagram=false,label=""}={}){
 if(from===to||!endpointColumns(from,selected()).length||!endpointColumns(to,selected()).length)return false;
 if(fromDiagram&&state.rules.some(r=>r.enabled&&((r.from===from&&r.to===to)||(r.from===to&&r.to===from))))return false;
 let i=1;while(state.rules.some(r=>r.id===`custom-${i}`))i++;
 schemaState.restore(from);schemaState.restore(to);
 const id=`custom-${i}`;
 state.rules.push({id,from,to,label:label.trim()||`${endpointLabel(from)} — ${endpointLabel(to)}`,enabled:true,directed:false,color:defaultRelationColor(from,to),width:1,...(fromDiagram?{colorMode:'source'}:{})});
 selectedRuleId=id;relationChanged();focusRelation(id,{edit:true});return true;
}
// Use native grouped selects for keyboard and browser compatibility.
function fillEndpointSelect(select,groups,{placeholder=null,allowed=null}={}){
 if(placeholder!==null){const option=el('option',placeholder);option.value='';select.append(option);}
 for(const group of groups){
  const options=group.options.filter(([id])=>!allowed||allowed.has(id));if(!options.length)continue;
  const section=el('optgroup');section.label=group.label;
  for(const [id,label] of options){const option=el('option',label);option.value=id;section.append(option);}
  select.append(section);
 }
}
// The schema uses the same collapsible class rows as registry settings.
// Keep the endpoint IDs in the select values, never in the visible labels.
let endpointPopup=null;
function closeEndpointPopup(restoreFocus=false){
 if(!endpointPopup)return;
 const {popup,trigger,cleanup}=endpointPopup;endpointPopup=null;
 cleanup();popup.remove();trigger.setAttribute('aria-expanded','false');
 if(restoreFocus&&trigger.isConnected)trigger.focus({preventScroll:true});
}
function endpointControl(label,columns,value,onChange,{placeholder=null}={}){
 const wrapper=el('div',undefined,'control endpoint-control');wrapper.append(el('span',label));
 const groups=endpointGroups(columns,{current:value}),select=el('select');
 fillEndpointSelect(select,groups,{placeholder});select.value=value;select.hidden=true;select.tabIndex=-1;select.setAttribute('aria-hidden','true');
 const trigger=el('button',undefined,'endpoint-trigger');trigger.type='button';trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-haspopup','dialog');
 const caption=el('span'),chevron=el('span','⌄','endpoint-chevron');chevron.setAttribute('aria-hidden','true');trigger.append(caption,chevron);
 const sync=()=>{caption.textContent=select.selectedOptions[0]?.textContent||placeholder||uiText("ui.025");trigger.setAttribute('aria-label',`${select.getAttribute('aria-label')||label||uiText("ui.026")}: ${caption.textContent}`);};
 select.addEventListener('input',()=>{sync();focusSchemaEndpoint(select.value);});
 select.onchange=()=>{sync();focusSchemaEndpoint(select.value);onChange(select.value);syncEndpointHighlight(true);};
 trigger.addEventListener('focus',()=>{selectedEndpointId=select.value||null;syncEndpointHighlight(true);});
 trigger.onclick=()=>{
  if(endpointPopup?.trigger===trigger){closeEndpointPopup(true);return;}
  closeEndpointPopup();
  const popup=el('div',undefined,'endpoint-picker');popup.setAttribute('role','dialog');popup.setAttribute('aria-label',label||uiText("ui.027"));popup.setAttribute('data-no-floating','');
  const choose=id=>{closeEndpointPopup(true);if(select.value!==id){select.value=id;select.dispatchEvent(new Event('change',{bubbles:true}));}};
  const radio=(id,text)=>{const input=el('input');input.type='radio';input.name='ars-endpoint-choice';input.checked=id===select.value;input.setAttribute('aria-label',text);input.addEventListener('click',e=>e.stopPropagation());input.addEventListener('change',()=>choose(id));return input;};
  for(const group of groups){
   const head=group.options.find(([id])=>id===group.id)??group.options[0];
   const children=group.options.filter(([id])=>id!==head[0]);
   const section=el('details',undefined,'panel-section column-class-group');section.dataset.classId=group.id;
   section.open=children.some(([id])=>id===select.value);
   const summary=el('summary');summary.append(radio(head[0],head[1]),el('span',group.label));
   if(children.length){const count=el('small',String(children.length));count.title=uiText("ui.028");summary.append(count);section.append(summary);const body=el('div',undefined,'column-class-members');for(const [id,text] of children){const row=el('label',undefined,'checkrow');row.append(radio(id,text),el('span',text));body.append(row);}section.append(body);}
   else{section.classList.add('endpoint-singleton');summary.addEventListener('click',e=>{e.preventDefault();choose(head[0]);});section.append(summary);}
   popup.append(section);
  }
  document.body.append(popup);trigger.setAttribute('aria-expanded','true');
  function position(){if(!trigger.isConnected){closeEndpointPopup();return;}const r=trigger.getBoundingClientRect(),w=Math.min(Math.max(r.width,340),window.innerWidth-16),below=window.innerHeight-r.bottom-12,above=r.top-12,down=below>=Math.min(320,above);popup.style.width=`${w}px`;popup.style.left=`${Math.max(8,Math.min(r.left,window.innerWidth-w-8))}px`;popup.style.maxHeight=`${Math.max(60,down?below:above)}px`;popup.style.top=down?`${r.bottom+4}px`:'auto';popup.style.bottom=down?'auto':`${window.innerHeight-r.top+4}px`;}
  const outside=e=>{if(!popup.contains(e.target)&&!trigger.contains(e.target))closeEndpointPopup();};
  const escape=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeEndpointPopup(true);}};
  const scroll=e=>{if(!popup.contains(e.target))position();};
  const cleanup=()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',escape,true);window.removeEventListener('resize',position);document.removeEventListener('scroll',scroll,true);};
  endpointPopup={popup,trigger,cleanup};document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',escape,true);window.addEventListener('resize',position);document.addEventListener('scroll',scroll,true);position();
  (popup.querySelector('input:checked')||popup.querySelector('summary'))?.focus({preventScroll:true});
 };
 wrapper.append(select,trigger);sync();return wrapper;
}
function renderRelationEditor(){
 closeEndpointPopup();
 state.rules=schemaState.sync(state.selected,state.rules);
 const columns=selected(),groups=endpointGroups(columns),options=endpointOptions(columns),activeRules=availableRules(columns,state.rules);
 const menu=relationScroll(),previousScroll=menu.scrollTop;
 rulePanel.replaceChildren();relationToolbar.replaceChildren();
 const toolbar=relationToolbar;
 const add=button('+',()=>{if(!relationDraft)relationDraft={from:'',to:'',label:''};setRelationsOpen(true);renderRelationEditor();rulePanel.querySelector('.relation-draft .endpoint-trigger')?.focus();rulePanel.querySelector('.relation-draft')?.scrollIntoView({block:'nearest'});});
 add.disabled=groups.flatMap(g=>g.options).length<2;add.classList.add('relation-add');add.title=uiText("ui.029");add.setAttribute('aria-label',uiText("ui.030"));
 const clear=button(uiText("ui.031"),()=>{if(!window.confirm(uiText("ui.032")))return;state.rules=[];relationDraft=null;relationChanged();});clear.classList.add('relation-clear');clear.disabled=!state.rules.length;
 toolbar.append(add,clear);
 relationSummary.textContent=uiText("ui.033", (activeRules.length));
 if(relationDraft){
  const draft=relationDraft,form=el('form',undefined,'relation-draft');
  for(const key of ['from','to'])if(!options.some(([id])=>id===draft[key]))draft[key]='';
  const source=endpointControl(uiText("ui.034"),columns,draft.from,v=>{draft.from=v;validate();},{placeholder:uiText("ui.025")});
  const target=endpointControl(uiText("ui.035"),columns,draft.to,v=>{draft.to=v;validate();},{placeholder:uiText("ui.025")});
  const label=el('input');label.type='text';label.value=draft.label;label.placeholder=uiText("ui.036");label.setAttribute('aria-label',uiText("ui.037"));label.oninput=()=>draft.label=label.value;
  const note=el('small'),actions=el('div',undefined,'relation-draft-actions'),save=el('button',uiText("ui.038"));save.type='submit';
  const cancel=button(uiText("ui.039"),()=>{relationDraft=null;renderRelationEditor();});cancel.type='button';actions.append(save,cancel);
  function validate(){const duplicate=state.rules.some(r=>r.enabled&&((r.from===draft.from&&r.to===draft.to)||(r.from===draft.to&&r.to===draft.from)));save.disabled=!draft.from||!draft.to||draft.from===draft.to||duplicate;note.textContent=duplicate?uiText("ui.040"):draft.from&&draft.from===draft.to?uiText("ui.041"):'';}
  form.onsubmit=e=>{e.preventDefault();validate();if(save.disabled)return;relationDraft=null;addRelation(draft.from,draft.to,{fromDiagram:true,label:draft.label});};
  form.append(el('strong',uiText("ui.042")),source,target,label,note,actions);rulePanel.append(form);validate();
 }
 const usedEndpoints=new Set(activeRules.flatMap(r=>[r.from,r.to]));
 const detailChoices=columnGroups(columns).filter(g=>g.members.length>1&&!usedEndpoints.has(g.id)&&!g.members.some(id=>usedEndpoints.has(id)));
 if(detailChoices.length){
  const mode=el('select',undefined,'schema-restore');mode.setAttribute('aria-label',uiText("ui.043"));
  fillEndpointSelect(mode,detailChoices.map(g=>({id:g.id,label:g.label,options:[[g.id,uiText("ui.044", (g.label))],[g.members[0],uiText("ui.045", (g.label))]]})),{placeholder:uiText("ui.046")});
  mode.onchange=()=>{if(mode.value){schemaState.restore(mode.value);selectedEndpointId=null;renderControls();renderSchema();}};
  toolbar.insertBefore(mode,clear);
 }
 const list=el('div',undefined,'relation-list');list.setAttribute('aria-label',uiText("ui.024"));rulePanel.append(list);
 for(const r of activeRules){
  const div=el('div',undefined,'rule relation-rule');div.dataset.ruleId=r.id;div.classList.toggle('relation-selected',r.id===selectedRuleId);
  div.tabIndex=0;div.setAttribute('aria-label',uiText("ui.047", (r.label)));
  div.addEventListener('click',e=>{if(!e.target.closest('input,select,button,label,textarea,a'))focusRelation(r.id,{fromCard:true});});
  div.addEventListener('keydown',e=>{if(e.target===div&&['Enter',' '].includes(e.key)){e.preventDefault();focusRelation(r.id,{fromCard:true});}});
  const pair=el('div',undefined,'relation-pair');
  const source=endpointControl('',columns,r.from,v=>{r.from=v;schemaState.restore(v);relationChanged();});
  const target=endpointControl('',columns,r.to,v=>{r.to=v;schemaState.restore(v);relationChanged();});
  source.querySelector('span').remove();target.querySelector('span').remove();
  source.querySelector('select').setAttribute('aria-label',uiText("ui.034"));target.querySelector('select').setAttribute('aria-label',uiText("ui.035"));
  source.querySelector('.endpoint-trigger').setAttribute('aria-label',uiText("ui.048", (source.querySelector('select').selectedOptions[0]?.textContent||'')));target.querySelector('.endpoint-trigger').setAttribute('aria-label',uiText("ui.049", (target.querySelector('select').selectedOptions[0]?.textContent||'')));
  const remove=button('×',()=>removeRelation(r.id));
  remove.className='relation-remove';remove.title=uiText("ui.050");remove.setAttribute('aria-label',uiText("ui.051", (r.label)));
  pair.append(source,target,remove);div.append(pair);
  const label=el('input');label.type='text';label.value=r.label;label.placeholder=uiText("ui.052");label.title=uiText("ui.053");label.setAttribute('aria-label',uiText("ui.052"));label.className='relation-label';
  label.onchange=()=>{const value=label.value.trim();if(!value){label.value=r.label;return;}if(value!==r.label){r.label=value;relationChanged();}};
  div.append(label);
  list.append(div);
 }
 if(!state.rules.length)list.append(el('small',uiText("ui.054")));
 menu.scrollTop=previousScroll;scheduleRelationFlow();
}
// k — множник базового радіуса, незалежний від камери.
const colorSectionHosts={nodes:nodePanel,edges:edgePanel,schema:registryRelations,layout:layoutPanel};
const colorSectionLocation={...savedUI.colors}, colorSections={};
function uiSections(){return {columns:columnSettings,cells:appearance,node:colorSections.node,edge:colorSections.edge};}
function restoreUIConfiguration(config){
 uiReady=false;
 registrySettingsAnchored=config.registryAnchored;
 const p=panels['registry-actions'];
 // Only the table placement may restore an independent table-host panel.
 p.classList.toggle('registry-table-host',registryUI.optionsLocation==='table'&&config.panels['registry-actions'].container==='canvas');
 if(isTableSettings(p)){p.querySelector('.panelReturn').title=uiText("ui.012");p.querySelector('.panelReturn').setAttribute('aria-label',p.querySelector('.panelReturn').title);}
 dock.restore(config);
 Object.assign(colorSectionLocation,config.colors);
 for(const [key,section] of Object.entries(colorSections))colorSectionHosts[colorSectionLocation[key]].append(section);
 for(const [id,section] of Object.entries(uiSections()))if(section)section.open=config.sections[id];
 registry.setPageSize(config.pageSize);registry.restorePanelSizes(config);
 floating.restore(config.floating);
 syncRegistryUI();syncSettingsDocks();uiReady=true;scheduleUIStorage();
}
function resetUIConfiguration(){
 uiReady=false;clearTimeout(uiSaveTimer);registrySettingsPending=false;setTableOptions(false);
 toolbarUI?.reset();registryUI.switchLocation='canvas';registryUI.optionsLocation='menu';registryReturnedToMenu=false;saveRegistryUI();syncRegistryUI();
 floating.reset();restoreUIConfiguration(normalizeUI(null));renderTable();
}
// Native details is the source of truth for expansion; persist after a completed toggle.
document.addEventListener('toggle',e=>{if(e.target.matches?.('.panel-section'))scheduleUIStorage();},true);
function installColorSection(section,key){
 section.dataset.colorSection=key;
 const grip=section.querySelector('summary');
 grip.classList.add('section-drag-surface');grip.title=uiText("ui.055");
 const toggle=el('button',undefined,'sectionToggle');toggle.type='button';
 const syncToggle=()=>{toggle.setAttribute('aria-expanded',String(section.open));toggle.setAttribute('aria-label',section.open?uiText("ui.056"):uiText("ui.057"));};
 grip.append(toggle);syncToggle();section.addEventListener('toggle',syncToggle);
 toggle.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();section.open=!section.open;syncToggle();});
 let gesture=null,target=null,skipClick=false;
 const root=document.documentElement;
 const clear=()=>{for(const host of Object.values(colorSectionHosts))host.closest('.panel').classList.remove('section-drop-target');};
 const preventSelection=e=>e.preventDefault();
 grip.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary||gesture||e.target.closest('button,input,select,textarea,a'))return;
  skipClick=false;target=null;
  gesture={id:e.pointerId,x:e.clientX,y:e.clientY,ghost:null};
  e.preventDefault();e.stopPropagation();grip.setPointerCapture(e.pointerId);
  document.addEventListener('selectstart',preventSelection,true);
 });
 grip.addEventListener('pointermove',e=>{
  if(gesture?.id!==e.pointerId)return;
  if(!gesture.ghost&&Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)<5)return;
  e.preventDefault();
  if(!gesture.ghost){
   root.classList.add('ars-panel-dragging');document.getSelection()?.removeAllRanges();
   gesture.ghost=el('div',grip.textContent,'panel-drag-ghost');document.body.append(gesture.ghost);
  }
  gesture.ghost.style.left=`${e.clientX+10}px`;gesture.ghost.style.top=`${e.clientY+10}px`;
  clear();const hoveredPanel=document.elementFromPoint(e.clientX,e.clientY)?.closest('.panel');
  target=Object.keys(colorSectionHosts).find(k=>colorSectionHosts[k].closest('.panel')===hoveredPanel);
  if(target)colorSectionHosts[target].closest('.panel').classList.add('section-drop-target');
 });
 const finish=(e,cancel=false)=>{
  if(gesture?.id!==e.pointerId)return;
  const moved=!!gesture.ghost;skipClick=moved;
  gesture.ghost?.remove();gesture=null;clear();root.classList.remove('ars-panel-dragging');
  document.removeEventListener('selectstart',preventSelection,true);
  if(grip.hasPointerCapture(e.pointerId))grip.releasePointerCapture(e.pointerId);
  if(!cancel&&moved&&target&&colorSectionLocation[key]!==target){colorSectionLocation[key]=target;colorSectionHosts[target].append(section);scheduleDock();scheduleUIStorage();}
  target=null;if(skipClick)setTimeout(()=>{skipClick=false;},0);
 };
 grip.addEventListener('pointerup',e=>finish(e));grip.addEventListener('pointercancel',e=>finish(e,true));grip.addEventListener('lostpointercapture',e=>finish(e,true));
 grip.addEventListener('click',e=>{if(skipClick){e.preventDefault();e.stopPropagation();skipClick=false;}});
 return section;
}
function guidedCheck(id,text,checked,fn){
 const control=check(text,checked,fn);
 control.querySelector('input').dataset.guideControl=id;
 return control;
}
function renderControls(){
 state.rules=schemaState.sync(state.selected,state.rules);
 const rules=availableRules(state.selected,state.rules);renderRelationEditor();
 const v=state.visual;
 const paletteOpen=colorSections.node?.open??false,individualOpen=colorSections.edge?.open??false;
 for(const section of Object.values(colorSections))section.remove();
 nodePanel.replaceChildren(
  selectControl(uiText("ui.058"),[['degree',uiText("ui.059")],['strength',uiText("ui.060")]],v.nodeMode,x=>{v.nodeMode=x;sizeChanged();}),
  el('small',uiText("ui.061")),
  rangeControl(uiText("ui.062"),.1,3,.1,v.nodeScale,x=>{v.nodeScale=x;sizeChanged();}),
  guidedCheck("nodeLabels",uiText("ui.063"),v.nodeLabels,x=>{v.nodeLabels=x;visualChanged();}),
  rangeControl(uiText("ui.064"),.01,3,.01,v.nodeLabelScale,x=>{v.nodeLabelScale=x;visualChanged();}),
  check(uiText("ui.065"),v.nodeLabelFitToZoom,x=>{v.nodeLabelFitToZoom=x;graphController.refresh();}),
  densityControl(),
  el('small',uiText("ui.066")));
 nodePanel.querySelector('input[type="range"]').dataset.guideControl="nodeScale";
 const palette=panelSection(uiText("ui.067"),{open:paletteOpen});
 const currentTypes=new Set(activeEndpoints().map(([id])=>entityType(id)));
 const colorTypes=Object.entries(TYPES).sort(([a],[b])=>Number(currentTypes.has(b))-Number(currentTypes.has(a)));
 const colorInputs=new Map();
 for(const [kind,[name,defaultColor]] of colorTypes){
  const control=colorControl(name,v.nodeColors[kind]??defaultColor,x=>{v.nodeColors[kind]=x;visualChanged();});
  control.dataset.entityType=kind; colorInputs.set(kind,control.querySelector('input'));palette.append(control);
 }
 palette.append(button(uiText("ui.068"),()=>{
  for(const [kind,[,color]] of Object.entries(TYPES)){v.nodeColors[kind]=color;colorInputs.get(kind).value=color;}
  visualChanged();
 }));colorSections.node=installColorSection(palette,'node');
 const colorModes=[['source',uiText("ui.069")],['target',uiText("ui.070")],['relation',uiText("ui.071")],['uniform',uiText("ui.072")]];
 edgePanel.replaceChildren(selectControl(uiText("ui.073"),colorModes,v.edgeMode,x=>{v.edgeMode=x;visualChanged();renderControls();}));
 if(v.edgeMode==='uniform')edgePanel.append(colorControl(uiText("ui.072"),v.edgeColor,x=>{v.edgeColor=x;visualChanged();}));
 edgePanel.append(guidedCheck("weightedEdges",uiText("ui.074"),v.weightedEdges,x=>{v.weightedEdges=x;visualChanged();}),check(uiText("ui.075"),v.rescaleEdges,x=>{v.rescaleEdges=x;visualChanged();}),rangeControl(uiText("ui.076"),.02,3,.02,v.edgeWidth,x=>{v.edgeWidth=x;visualChanged();}),guidedCheck("edgeLabels",uiText("ui.077"),v.edgeLabels,x=>{v.edgeLabels=x;visualChanged();}),rangeControl(uiText("ui.078"),.5,3,.1,v.edgeLabelScale,x=>{v.edgeLabelScale=x;visualChanged();}));
 edgePanel.querySelector('input[type="range"]').dataset.guideControl="edgeWidth";
 const individual=panelSection(uiText("ui.079"),{open:individualOpen,className:'relation-color-section'});
 for(const r of rules.filter(r=>r.enabled)){
  const item=el('div',undefined,'rule');item.append(el('strong',`${endpointLabel(r.from)} — ${endpointLabel(r.to)}`),selectControl(uiText("ui.080"),[['inherit',uiText("ui.081")],...colorModes.filter(([k])=>k!=='uniform')],r.colorMode??'inherit',x=>{r.colorMode=x;visualChanged();renderControls();}));
  if((r.colorMode&&r.colorMode!=='inherit'?r.colorMode:v.edgeMode)==='relation')item.append(colorControl(uiText("ui.082"),r.color,x=>{r.color=x;visualChanged();}));
  item.append(rangeControl(uiText("ui.083"),.2,3,.1,r.width,x=>{r.width=x;visualChanged();}));individual.append(item);
 }individual.append(el('small',uiText("ui.084")));colorSections.edge=installColorSection(individual,'edge');
 const thetaControl=rangeControl(uiText("ui.085"),0.1,2,0.05,v.barnesHutTheta,x=>{v.barnesHutTheta=x;if(v.barnesHutOptimize)scheduleForceRestart();});
 const thetaInput=thetaControl.querySelector('input');
 thetaInput.disabled=!v.barnesHutOptimize;
 thetaControl.title=uiText("ui.086");
 const bhControl=check(uiText("ui.087"),v.barnesHutOptimize,x=>{v.barnesHutOptimize=x;thetaInput.disabled=!x;scheduleForceRestart();});
 layoutPanel.replaceChildren(initialRadiusControl(),rangeControl(uiText("ui.088"),1,100,1,v.animationSpeed,x=>{v.animationSpeed=x;}),el('small',uiText("ui.089")),numberControl(uiText("ui.090"),0,5,.01,v.gravity,x=>{v.gravity=x;scheduleForceRestart();}),numberControl(uiText("ui.091"),1,40,1,v.scalingRatio,x=>{v.scalingRatio=x;scheduleForceRestart();}),bhControl,thetaControl,el('small',uiText("ui.092")));
 layoutPanel.querySelectorAll('input[type="range"]')[1]?.setAttribute("data-guide-control","speed");
 layoutPanel.append(graphController.zoomControl());

 for(const [key,section] of Object.entries(colorSections))colorSectionHosts[colorSectionLocation[key]].append(section);
 updateInitialRadiusFormula();updateExtent(true);
}
function edgeColor(rule,sourceType,targetType){return edgeStyle(rule,sourceType,targetType,state.visual,rule.label);}
// Схема правил: координати належать сутностям, а не відношенням.
// Зберігаються протягом сеансу, у тому числі при приховуванні колонок.
const SCHEMA_LAYOUT={width:680,height:420,nodeRadius:7};
const schemaCoordinates=new Map();
let schemaHeight=SCHEMA_LAYOUT.height;
function schemaLabel(id){
 const short={'class:work':uiText("ui.093"),'class:person':uiText("ui.094"),'class:institution':uiText("ui.095"),B:uiText("ui.096"),C:uiText("ui.097"),D:uiText("ui.098"),E:uiText("ui.099"),G:uiText("ui.100"),H:uiText("ui.101"),X:uiText("ui.102"),AA:uiText("ui.103"),AC:uiText("ui.104"),T:uiText("ui.105"),W:uiText("ui.106"),J:uiText("ui.107"),K:uiText("ui.108"),L:uiText("ui.109"),O:uiText("ui.110"),Q:uiText("ui.111"),R:uiText("ui.112"),S:uiText("ui.113"),AE:uiText("ui.114")};
 return short[id]??(id.startsWith('class:')?uiText("ui.115", (endpointLabel(id))):endpointLabel(id));
}
function schemaPositions(ids){
 const w=SCHEMA_LAYOUT.width;
 for(const id of schemaCoordinates.keys())if(!ids.includes(id))schemaCoordinates.delete(id);
 schemaHeight=SCHEMA_LAYOUT.height;
 for(const p of schemaCoordinates.values())schemaHeight=Math.max(schemaHeight,p[1]+58);
 // Existing positions survive rule edits. New columns take a free cell.
 for(const id of ids){
  if(schemaCoordinates.has(id))continue;
  let best=null;
  for(let y=40;!best;y+=76)for(let x=85;x<=w-85;x+=170){
   if([...schemaCoordinates.values()].every(p=>Math.hypot((x-p[0])/150,(y-p[1])/65)>=1)){best=[x,y];break;}
  }
  schemaCoordinates.set(id,best);schemaHeight=Math.max(schemaHeight,best[1]+58);
 }
 return {w,h:schemaHeight,points:Object.fromEntries(ids.map(id=>[id,schemaCoordinates.get(id)]))};
}
function schemaLabelLines(name){
 const lines=[];let line='';for(const word of name.split(/\s+/)){if(line&&(line+' '+word).length>23){lines.push(line);line=word;}else line+=(line?' ':'')+word;}if(line)lines.push(line);return lines;
}
function createSchemaCanvas(){
 const rules=availableRules(state.selected,state.rules).filter(r=>r.enabled),ids=schemaEndpoints(),v=state.visual;
 if(!ids.length)return el('small',uiText("ui.116"));
 const {w,h,points}=schemaPositions(ids),{nodeRadius:radius}=SCHEMA_LAYOUT;
 const canvas=svg('svg',{class:'relation-schema',viewBox:`0 0 ${w} ${h}`,role:'group','aria-label':uiText("ui.117"),preserveAspectRatio:'xMidYMid meet'});
 canvas.dataset.logicalWidth=w;canvas.dataset.logicalHeight=h;
 canvas.style.cssText=`display:block;width:${w*schemaView.zoom}px;height:${h*schemaView.zoom}px;aspect-ratio:auto;`;
 const clip=(a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);if(!len)return a;const t=Math.min(radius/len,.5);return [a[0]+dx*t,a[1]+dy*t];};
 const edgeLayer=svg('g'),nodeLayer=svg('g'),actionLayer=svg('g');canvas.append(edgeLayer,nodeLayer,actionLayer);
 const pairs=new Map(),pairKey=r=>JSON.stringify([r.from,r.to].sort());
 for(const r of rules){const key=pairKey(r);if(!pairs.has(key))pairs.set(key,[]);pairs.get(key).push(r);}
 const edgeUpdates=new Map();
 for(const r of rules){
  const c=edgeColor(r,entityType(r.from),entityType(r.to)),sw=Math.max(1.4,Math.min(3,v.edgeWidth*(r.width??1)*2));
  const siblings=pairs.get(pairKey(r)),index=siblings.indexOf(r),offset=(index-(siblings.length-1)/2)*26;
  const selected=selectedRuleId===r.id;
  const group=svg('g',{'data-rule-id':r.id,tabindex:0,role:'button','aria-label':r.label,'aria-pressed':String(selected),class:`schema-edge${selected?' relation-selected':''}`});
  const visible=svg('path',{fill:'none',stroke:c,'stroke-width':sw,'stroke-linecap':'round',class:'schema-edge-visible','pointer-events':'none'});
  const hit=svg('path',{fill:'none',stroke:'transparent','stroke-width':12,'stroke-linecap':'round','pointer-events':'stroke',class:'schema-edge-hit'});
  group.append(svg('title',{},r.label),visible,hit);edgeLayer.append(group);
  const label=v.edgeLabels?svg('text',{'text-anchor':'middle','font-size':11,fill:'var(--ars-color-text)','pointer-events':'none'},r.label):null;
  if(label)edgeLayer.append(label);
  const remove=svg('g',{'data-rule-id':r.id,class:`schema-delete${selected?' relation-selected':''}`,role:'button',tabindex:0,'aria-label':uiText("ui.051", (r.label))});
  remove.append(svg('title',{},uiText("ui.051", (r.label))),svg('circle',{r:12,fill:'transparent',stroke:'none'}),svg('path',{d:'M-4 -4L4 4M4 -4L-4 4',stroke:'#B64766','stroke-width':2,'stroke-linecap':'round','pointer-events':'none'}));
  actionLayer.append(remove);
  const erase=e=>{e.preventDefault();e.stopPropagation();removeRelation(r.id);};
  remove.addEventListener('click',erase);remove.addEventListener('keydown',e=>{if(['Enter',' ','Delete','Backspace'].includes(e.key))erase(e);});
  group.addEventListener('click',()=>focusRelation(r.id));group.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();focusRelation(r.id);}else if(e.key==='Delete'||e.key==='Backspace')erase(e);});
  const update=()=>{
   const a=points[r.from],b=points[r.to];let d,mid,lp;
   if(r.from===r.to){const [x,y]=a,reach=radius*1.85+index*14;d=`M ${x-radius*.7} ${y-radius*.7} C ${x-reach} ${y-reach}, ${x+reach} ${y-reach}, ${x+radius*.7} ${y-radius*.7}`;mid=[x,y-radius*.175-reach*.75];}
   else{
    const [x1,y1]=clip(a,b),[x2,y2]=clip(b,a),dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy),sign=r.from<r.to?1:-1;
    const x=(x1+x2)/2,y=(y1+y2)/2,nx=-dy/Math.max(len,1)*sign,ny=dx/Math.max(len,1)*sign;
    d=offset?`M ${x1} ${y1} Q ${x+nx*offset} ${y+ny*offset} ${x2} ${y2}`:`M ${x1} ${y1} L ${x2} ${y2}`;
    mid=[x+nx*offset/2,y+ny*offset/2];lp={dx,dy,len};
   }
   visible.setAttribute('d',d);hit.setAttribute('d',d);remove.setAttribute('transform',`translate(${mid[0]} ${mid[1]})`);
   if(label){const show=lp&&r.label.length*5.5<lp.len;label.style.display=show?'':'none';if(show){let angle=Math.atan2(lp.dy,lp.dx)*180/Math.PI;if(angle>90||angle< -90)angle+=180;label.setAttribute('x',mid[0]);label.setAttribute('y',mid[1]-4);label.setAttribute('transform',`rotate(${angle} ${mid[0]} ${mid[1]})`);}}
  };
  edgeUpdates.set(r.id,{r,update});update();
 }
 const nodes=new Map();
 for(const id of ids){
  const name=schemaLabel(id),color=v.nodeColors[entityType(id)]||'#87919E';
  const g=svg('g',{'data-endpoint':id,tabindex:0,role:'group','aria-label':endpointLabel(id),class:'schema-node'});
  const proximity=svg('rect',{x:-35,y:-19,width:70,height:40,rx:12,fill:'transparent',class:'schema-proximity'});
  const body=svg('g',{class:'schema-move'});body.append(svg('title',{},uiText("ui.118", (endpointLabel(id)))),svg('circle',{r:15,fill:'transparent',class:'schema-hit'}),svg('circle',{r:radius,fill:color,'pointer-events':'none'}));
  const handle=svg('g',{class:'schema-connect',role:'button',tabindex:0,'aria-label':uiText("ui.119", (endpointLabel(id))),transform:'translate(22 0)'});
  handle.append(svg('title',{},uiText("ui.120")),svg('circle',{r:9,fill:'var(--ars-color-surface)',stroke:color,'stroke-width':1.6}),svg('path',{d:'M-4 0H4M0 -4V4',stroke:color,'stroke-width':1.8,'stroke-linecap':'round','pointer-events':'none'}));
  const remove=svg('g',{class:'schema-node-delete',role:'button',tabindex:0,'aria-label':uiText("ui.121", (endpointLabel(id))),transform:'translate(-22 0)'});
  remove.append(svg('title',{},uiText("ui.122") ),svg('circle',{r:9,fill:'var(--ars-color-surface)',stroke:'var(--ars-legacy-color-22)','stroke-width':1.4}),svg('path',{d:'M-3.5 -3.5L3.5 3.5M3.5 -3.5L-3.5 3.5',stroke:'var(--ars-legacy-color-22)','stroke-width':1.8,'stroke-linecap':'round','pointer-events':'none'}));
  const erase=e=>{e.preventDefault();e.stopPropagation();removeSchemaNode(id);};
  remove.addEventListener('pointerdown',e=>e.stopPropagation());remove.addEventListener('click',erase);remove.addEventListener('keydown',e=>{if(['Enter',' ','Delete','Backspace'].includes(e.key))erase(e);});
  const text=svg('text',{x:0,y:23,'text-anchor':'middle','font-size':13,'font-weight':500,fill:'var(--ars-color-text)','pointer-events':'none'});
  schemaLabelLines(name).forEach((line,i)=>text.append(svg('tspan',{x:0,dy:i?15:0},line)));
  
  g.append(svg('title',{},endpointLabel(id)),proximity,body,handle,remove,text);
  nodeLayer.append(g);nodes.set(id,g);
  g.setAttribute('transform',`translate(${points[id][0]} ${points[id][1]})`);
 }
 function moveNode(id,x,y){
  const p=points[id];p[0]=clamp(x,82,w-82);p[1]=clamp(y,36,h-55);
  nodes.get(id).setAttribute('transform',`translate(${p[0]} ${p[1]})`);
  for(const {r,update} of edgeUpdates.values())if(r.from===id||r.to===id)update();
 }
 let drag=null,keyboardSource=null;
 const point=e=>{const m=canvas.getScreenCTM();if(!m)return null;const p=canvas.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const q=p.matrixTransform(m.inverse());return [q.x,q.y];};
 const targetAt=e=>{const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-endpoint]');return hit&&canvas.contains(hit)?hit.getAttribute('data-endpoint'):null;};
 const clearMarks=()=>{for(const n of nodes.values())n.classList.remove('schema-source','schema-target','schema-moving');};
 function finish(cancel=false){
  if(!drag)return;const d=drag;drag=null;d.line?.remove();if(cancel&&d.mode==='move')moveNode(d.id,...d.start);
  clearMarks();document.removeEventListener('keydown',cancelKey,true);if(canvas.hasPointerCapture(d.pointer))canvas.releasePointerCapture(d.pointer);
 }
 function cancelKey(e){if(e.key==='Escape'&&drag){e.preventDefault();e.stopImmediatePropagation();finish(true);}}
 for(const [id,n] of nodes){
  n.addEventListener('pointerdown',e=>{
   if(drag||e.button!==0)return;const p=point(e);if(!p)return;e.preventDefault();
   if(e.pointerType==='touch'){for(const node of nodes.values())node.classList.toggle('schema-touch-active',node===n);}
   const armed=keyboardSource;clearMarks();if(armed)nodes.get(armed)?.classList.add('schema-source');
   const [x,y]=points[id],mode=e.target.closest('.schema-connect')?'connect':'move';
   drag={id,mode,pointer:e.pointerId,start:[x,y],offset:[p[0]-x,p[1]-y],client:[e.clientX,e.clientY],moved:false,armed};
   if(mode==='connect'){drag.line=svg('line',{x1:x,y1:y,x2:p[0],y2:p[1],stroke:v.nodeColors[entityType(id)]||'#87919E','stroke-width':3,'stroke-linecap':'round','pointer-events':'none'});canvas.insertBefore(drag.line,nodeLayer);n.classList.add('schema-source');}
   else n.classList.add('schema-moving');
   document.addEventListener('keydown',cancelKey,true);canvas.setPointerCapture(e.pointerId);
  });
  n.addEventListener('keydown',e=>{
   if(['Delete','Backspace'].includes(e.key)){e.preventDefault();e.stopPropagation();removeSchemaNode(id);return;}
   if(e.key==='Escape'){keyboardSource=null;clearMarks();e.stopPropagation();return;}
   const directions={ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-8],ArrowDown:[0,8]};
   if(directions[e.key]&&!e.target.closest('.schema-connect')){e.preventDefault();const [dx,dy]=directions[e.key];moveNode(id,points[id][0]+dx,points[id][1]+dy);return;}
   if(e.key!=='Enter'&&e.key!==' ')return;e.preventDefault();
   if(keyboardSource&&keyboardSource!==id){const source=keyboardSource;keyboardSource=null;clearMarks();addRelation(source,id,{fromDiagram:true});}
   else{keyboardSource=id;for(const node of nodes.values())node.classList.toggle('schema-source',node===n);}
  });
 }
 canvas.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.pointer)return;const p=point(e);if(!p)return;
  if(Math.hypot(e.clientX-drag.client[0],e.clientY-drag.client[1])>4)drag.moved=true;
  if(!drag.moved)return;
  if(drag.mode==='move'){moveNode(drag.id,p[0]-drag.offset[0],p[1]-drag.offset[1]);return;}
  drag.line.setAttribute('x2',p[0]);drag.line.setAttribute('y2',p[1]);const target=targetAt(e);for(const [id,n] of nodes)n.classList.toggle('schema-target',id===target&&id!==drag.id);
 });
 canvas.addEventListener('pointerup',e=>{
  if(!drag||e.pointerId!==drag.pointer)return;const {id,mode,offset,moved,armed}=drag;
  const to=targetAt(e);
  if(mode==='move'&&moved){const p=point(e);if(p)moveNode(id,p[0]-offset[0],p[1]-offset[1]);keyboardSource=null;finish();return;}
  finish();
  if(!moved&&mode==='connect'&&!armed){keyboardSource=id;nodes.get(id).classList.add('schema-source');return;}
  const from=(!moved&&armed)?armed:id,target=(!moved&&armed)?id:to;keyboardSource=null;
  if((mode==='connect'||(!moved&&armed))&&target&&target!==from&&!addRelation(from,target,{fromDiagram:true}))status(uiText("ui.040"),true);
 });
 canvas.addEventListener('pointerdown',e=>{if(!e.target.closest('[data-endpoint]')&&!e.target.closest('[data-rule-id]')){keyboardSource=null;clearMarks();for(const n of nodes.values())n.classList.remove('schema-touch-active');}});
 canvas.addEventListener('pointercancel',()=>finish(true));canvas.addEventListener('lostpointercapture',()=>finish(true));
 return canvas;
}
// Viewport dimensions and zoom are independent; neither changes topology or vertex coordinates.
const schemaView={width:350,height:250,zoom:.75};
function resizeSchemaViewport(){
 schemaSticky.style.setProperty('--schema-preferred-width',`${schemaView.width}px`);
 const viewport=schemaPanel.querySelector('.schema-viewport');
 if(viewport)viewport.style.height=`${schemaView.height}px`;scheduleRelationFlow();
}
function renderSchema(){
 const rules=availableRules(state.selected,state.rules).filter(r=>r.enabled),ids=schemaEndpoints();
 const old=schemaPanel.querySelector('.schema-viewport'),previous=old?.scrollTop??0,left=old?.scrollLeft??0;
 const viewport=el('div',undefined,'schema-viewport');viewport.tabIndex=0;viewport.setAttribute('aria-label',uiText("ui.123"));viewport.append(createSchemaCanvas());
 // The canvas itself owns gestures; parent floating-window resize zones must not intercept them.
 viewport.setAttribute('data-no-floating','');
 viewport.title=uiText("ui.124");
 function setZoom(value,x=viewport.clientWidth/2,y=viewport.clientHeight/2){
  const before=schemaView.zoom,next=clamp(Number(value),.4,2.5);if(next===before)return;
  const a=(viewport.scrollLeft+x)/before,b=(viewport.scrollTop+y)/before;
  schemaView.zoom=next;
  const svg=viewport.querySelector('svg');if(svg){svg.style.width=`${Number(svg.dataset.logicalWidth)*next}px`;svg.style.height=`${Number(svg.dataset.logicalHeight)*next}px`;}
  viewport.scrollLeft=a*next-x;viewport.scrollTop=b*next-y;
 }
 viewport.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();const r=viewport.getBoundingClientRect(),dy=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?viewport.clientHeight:1);if(dy)setZoom(schemaView.zoom*Math.exp(-dy*.0025),e.clientX-r.left,e.clientY-r.top);},{passive:false});
 // Invisible right/bottom edges and corner: no decorative grip or extra button.
 const edgeAt=e=>{const r=viewport.getBoundingClientRect(),k=8;const right=e.clientX>=r.right-k&&e.clientX<=r.right,bottom=e.clientY>=r.bottom-k&&e.clientY<=r.bottom;return (bottom?'s':'')+(right?'e':'');};
 function size(w,h){schemaView.width=clamp(w,Math.min(220,schemaWorkspace.clientWidth||220),Math.max(220,schemaWorkspace.clientWidth));schemaView.height=clamp(h,120,1600);resizeSchemaViewport();}
 let resize=null,pan=null;
 function cursor(dir){viewport.dataset.schemaCursor=dir;}
 viewport.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;const dir=edgeAt(e);if(!dir)return;
  e.preventDefault();e.stopImmediatePropagation();resize={id:e.pointerId,dir,x:e.clientX,y:e.clientY,w:schemaSticky.getBoundingClientRect().width,h:viewport.getBoundingClientRect().height};viewport.setPointerCapture(e.pointerId);cursor(dir);
 },{capture:true});
 viewport.addEventListener('pointermove',e=>{
  if(resize?.id===e.pointerId){e.preventDefault();e.stopImmediatePropagation();size(resize.w+(resize.dir.includes('e')?e.clientX-resize.x:0),resize.h+(resize.dir.includes('s')?e.clientY-resize.y:0));return;}
  if(!pan)cursor(edgeAt(e));
 },{capture:true});
 // Grab the blank canvas to pan; node/edge gestures retain their original semantics.
 viewport.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('[data-endpoint],[data-rule-id]'))return;const rect=viewport.getBoundingClientRect();if(e.clientX-rect.left>=viewport.clientWidth||e.clientY-rect.top>=viewport.clientHeight)return;pan={id:e.pointerId,x:e.clientX,y:e.clientY,left:viewport.scrollLeft,top:viewport.scrollTop};viewport.setPointerCapture(e.pointerId);viewport.classList.add('schema-panning');});
 viewport.addEventListener('pointermove',e=>{if(pan?.id!==e.pointerId)return;viewport.scrollLeft=pan.left+pan.x-e.clientX;viewport.scrollTop=pan.top+pan.y-e.clientY;});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(event,e=>{if(resize?.id===e.pointerId){resize=null;cursor('');}if(pan?.id===e.pointerId){pan=null;viewport.classList.remove('schema-panning');}});
 viewport.addEventListener('pointerleave',()=>{if(!resize&&!pan)cursor('');});
 viewport.addEventListener('keydown',e=>{if(e.target!==viewport)return;if(e.key==='+'||e.key==='='||e.key==='-'){e.preventDefault();setZoom(schemaView.zoom*(e.key==='-'?.9:1.1));return;}if(e.shiftKey){const d={ArrowLeft:[-20,0],ArrowRight:[20,0],ArrowUp:[0,-20],ArrowDown:[0,20]}[e.key];if(d){e.preventDefault();size(schemaSticky.getBoundingClientRect().width+d[0],schemaView.height+d[1]);}}});
 schemaPanel.replaceChildren(el('small',uiText("ui.125", (ids.length), (rules.length))),el('small',uiText("ui.126")),viewport);
 resizeSchemaViewport();viewport.scrollTop=previous;viewport.scrollLeft=left;syncEndpointHighlight();
}
// Граф займає весь viewport віджета; панелі не змінюють його геометрію.
let graphSizeFrame=0,lastGraphWidth=0,lastGraphHeight=0;
function fitGraphArea(){
 if($('graphPane').hidden)return;
 const pane=$('graphPane'),area=$('graph'),toolbar=$('widgetToolbar');
 const width=area.clientWidth,height=area.clientHeight;
 if(width!==lastGraphWidth||height!==lastGraphHeight){
  lastGraphWidth=width;lastGraphHeight=height;
  graphController.resize();
 }
}
function scheduleGraphArea(){if(graphSizeFrame)return;graphSizeFrame=requestAnimationFrame(()=>{graphSizeFrame=0;fitGraphArea();});}
const graphAreaObserver=new ResizeObserver(scheduleGraphArea);
for(const node of [$('widgetToolbar'),$('notice'),$('graphPane'),$('registryHeading')])graphAreaObserver.observe(node);
window.addEventListener('resize',scheduleGraphArea);
installFullscreen($('fullscreenToggle'),()=>{scheduleGraphArea();scheduleTableArea();scheduleDock();});
function view(v){
 if(v!=='table'&&v!=='graph')return;const previousView=state.view;registry.cancelInteractions();state.view=v;graphSearchUI.setGraphView(true);graphExplorerUI.setGraphView(true);graphTemporalUI.setGraphView(true);graphPathUI.setGraphView(true);if(v==='table')registryReturnedToMenu=false;
 document.documentElement.dataset.view=v;$('viewModeToggle').dataset.current=v;$('widgetToolbar').dataset.currentView=v;
 $('tablePane').hidden=v==='graph';
 setRegistryCollapsed(false);
 syncRegistryUI();
 // Never hide, rebuild, reset or replace Sigma on tab changes.
 syncSettingsDocks();
 registryNav.setAttribute('aria-checked',String(v==='table'));registryNav.setAttribute('aria-expanded',String(v==='table'));registryNav.classList.toggle('active',v==='table');
 registryNav.title=v==='table'?uiText("ui.127"):uiText("ui.015");
 if(v==='table'){registry.raiseTable();if(tableNeedsRefresh){renderTable();tableNeedsRefresh=false;}scheduleTableArea();}scheduleGraphArea();scheduleDock($('graphSettingsDock'));
 if(v==='graph'&&previousView==='table')graphController.focusRecordSelection();
}
function toggleSettings(){
 hideCellPreview();closeFilter();
 if(dockVisible())closeSettingsDock();
 else openSettingsDock();
 syncSettingsDocks();
}
$('settingsToggle').onclick=toggleSettings;
// Only use the canvas context gesture when the settings icon is hidden.
$('graph').addEventListener('contextmenu',e=>{
 if(!toolbarUI?.settingsHidden())return;
 e.preventDefault();e.stopPropagation();
 hideCellPreview();closeFilter();
 if(!dockVisible())openSettingsDock();
 syncSettingsDocks();dock.positionDockAt(e.clientX,e.clientY);
},{capture:true});
view('graph');
applyTableAppearance();
const buildLabel=$('arsBuildVersion'),buildDetails=$('arsBuildDetails');
if(buildLabel&&buildDetails){
 const readVersions=()=>{
  const raw=getComputedStyle(document.documentElement).getPropertyValue('--ars-build-version').trim();
  const cssVersion=raw.replace(/^(["'])(.*)\1$/,'$2');
  const htmlVersion=document.querySelector('meta[name=ars-version]')?.content??'';
  const aligned=htmlVersion===APP_VERSION&&cssVersion===APP_VERSION;
  buildLabel.textContent=aligned?APP_VERSION:`${APP_VERSION} (!)`;
  buildLabel.dataset.ready=String(aligned);
  buildLabel.title=uiText("ui.128");
  buildDetails.textContent=[aligned?uiText("ui.129"):uiText("ui.130"),`HTML: ${htmlVersion||uiText("ui.131")}`,`CSS: ${cssVersion||uiText("ui.131")}`,`JavaScript: ${APP_VERSION}`,uiText("ui.132", (document.documentElement.dataset.arsLibraries||uiText("ui.133")))].join('\n');
  return aligned;
 };
 const setBuildDetails=open=>{buildDetails.hidden=!open;buildLabel.setAttribute('aria-expanded',String(open));};
 buildLabel.addEventListener('click',()=>{readVersions();setBuildDetails(buildDetails.hidden);});
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('#arsBuildDiagnostic'))setBuildDetails(false);});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!buildDetails.hidden){e.stopImmediatePropagation();setBuildDetails(false);buildLabel.focus();}},true);
 readVersions();
 window.addEventListener('load',readVersions,{once:true});
 onLanguageChange((language,previous)=>{const root=document.documentElement;root.dataset.arsLibraries=translateText(root.dataset.arsLibraries||'',previous,language);readVersions();});
}
$('graph').addEventListener('click',e=>{if(e.target===$('graph')&&state.view==='table')view('graph');});
registryNav.onclick=()=>view(state.view==='graph'?'table':'graph');
$('transportToggle').onclick=graphController.toggleTransport;$('restart').onclick=graphController.resetPlacement;graphController.updateLayoutButtons();$('fit').onclick=graphController.toggleFit;$('exportImage').onclick=graphController.exportImage;
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(isFullscreen(document))return;if(registry.dismissPopup())return;if(registrySettingsOpen&&!dock.isTableSettingsSuspended()){setTableOptions(false);registryOptionsTrigger().focus();}else if(dockVisible()){closeSettingsDock();syncSettingsDocks();}}});
try{const res=await fetch('./data.json',{cache:'no-cache'});if(!res.ok)throw new Error(uiText("ui.134"));const payload=await res.json();validateRegistry(payload);rows=payload.rows;byRow=new Map(rows.map(r=>[r.excelRow,r]));renderControls();restoreUIConfiguration(savedUI);renderTable();renderSchema();registry.details(null);status(uiText("ui.135", (rows.length), (payload.sheet||'')));graphController.setRegistryLoaded();await graphController.start(true,false);
 installGuide({host:toolbarSettings,setLanguage:changeInterfaceLanguage,getView:()=>state.view,openInterface:()=>{
  const p=panels['interface-settings'];dock.showPanel(p);openSettingsDock();syncSettingsDocks();dock.setPanelExpanded(p,true);
  if(dock.isDetached(p))dock.raiseDetached(p);else dock.raiseDock();
  requestAnimationFrame(()=>revealPanel(p));
 }});}catch(e){rows=[];byRow=new Map();console.error(e);renderControls();if(!uiReady)restoreUIConfiguration(savedUI);renderTable();renderSchema();status(e.message,true);}
