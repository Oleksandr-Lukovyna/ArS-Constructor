// Експорт не змінює граф, камеру, координати або ForceAtlas2.
// Геометрія в умовних px (96 на дюйм); DPI визначає лише растр.
const CSS_DPI=96, MM_PER_INCH=25.4;
export const EXPORT_LIMITS={minMm:30,maxMm:1500,maxPixels:40000000,maxSide:12000};
export function exportDimensions(widthMm,heightMm,dpi){
 const width=Number(widthMm),height=Number(heightMm),resolution=Number(dpi);
 if(![width,height].every(n=>Number.isFinite(n)&&n>=EXPORT_LIMITS.minMm&&n<=EXPORT_LIMITS.maxMm))throw Error('Розмір має бути від 30 до 1500 мм.');
 if(![150,300,600].includes(resolution))throw Error('Непідтримувана роздільна здатність.');
 return {w:width*CSS_DPI/MM_PER_INCH,h:height*CSS_DPI/MM_PER_INCH,pxW:Math.round(width*resolution/MM_PER_INCH),pxH:Math.round(height*resolution/MM_PER_INCH)};
}
export function checkRasterSize({pxW,pxH}){
 if(pxW*pxH>EXPORT_LIMITS.maxPixels||Math.max(pxW,pxH)>EXPORT_LIMITS.maxSide)throw Error('Растр завеликий для безпечного експорту. Зменште розмір або DPI, або оберіть SVG.');
}
const xml=s=>String(s??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const hex=c=>/^#[0-9a-f]{6}$/i.test(c??'')?c:'#87919E';
const num=n=>Number(n.toFixed(3));
const fontFamily='Arial, sans-serif';
const TEXT='#243347';
// Офіційний логотип: оригінальний прозорий PNG, тільки для експорту.
const LOGO_URL=new URL('./Archivum_Logo_1.png',import.meta.url);
const LOGO_ASPECT=864/306;
let logoPromise;
async function loadLogo(){
 if(!logoPromise)logoPromise=(async()=>{
  const response=await fetch(LOGO_URL);if(!response.ok)throw Error('Не вдалося завантажити логотип Archivum Sententiarum.');
  const blob=await response.blob();
  const dataURL=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Не вдалося прочитати логотип.'));reader.readAsDataURL(blob);});
  const image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('Не вдалося відкрити логотип.'));img.src=dataURL;});
  return {dataURL,image};
 })().catch(error=>{logoPromise=null;throw error;});
 return logoPromise;
}
const nsize=(r,scale)=>Math.min(72,6+.8*Math.max(0,r))*scale;
// Створюємо статичний знімок атрибутів з активного графа, а не скриншот WebGL.
export function snapshotGraph(graph,visual,types,view=null){
 const nodes=[],edges=[],kinds=new Map();
 graph.forEachNode((id,a)=>{
  if(!Number.isFinite(a.x)||!Number.isFinite(a.y))throw Error('Некоректні координати вершини.');
  const p=view?view.point(a):{x:a.x,y:-a.y};
  const n={id,x:p.x,y:p.y,r:Math.max(.1,Number(a.size)||1),label:String(a.label??''),color:hex(a.color),type:a.entityType??'default'};
  if(view)n.r=Math.max(.1,view.size(n.r));
  nodes.push(n);if(!kinds.has(n.type))kinds.set(n.type,{name:types[n.type]?.[0]??n.type,color:n.color});
 });
 graph.forEachEdge((id,a,s,t)=>edges.push({id,s,t,label:String(a.label??''),color:hex(a.color),width:Math.max(.02,Number(a.size)||.1)*(view?view.size(1):1)}));
 return {nodes,edges,legend:[...kinds.values()],visual:{...visual},view:view?{width:view.width,height:view.height}:null};
}
function wrapText(text,maxWidth,measure,size){
 const lines=[];let line='';
 for(const word of text.split(/\s+/)){
  if(line&&measure(line+' '+word,size)>maxWidth){lines.push(line);line='';}
  if(measure(word,size)>maxWidth){let part='';for(const ch of word){if(part&&measure(part+ch,size)>maxWidth){lines.push(part);part='';}part+=ch;}line=part;}else line+=(line?' ':'')+word;
 }
 if(line)lines.push(line);return lines;
}
export function makeScene(snapshot,options,measure){
 const {w,h}=exportDimensions(options.width,options.height,options.dpi),pad=Math.max(10,Math.min(24,Math.min(w,h)*.035));
 const commands=[],nodes=snapshot.nodes,visual=snapshot.visual;
 const text=(value,x,y,size,opts={})=>commands.push({kind:'text',value,x,y,size,color:TEXT,...opts});
 let top=pad,bottom=h-pad;
 // Legend and statistics are independent of graph labels. Reserve actual physical space.
 const footer=[];const footFont=11;
 if(options.stats)footer.push({value:`${nodes.length} вершин · ${snapshot.edges.length} ребер`,x:pad,y:0,size:footFont});
 const items=options.legend?snapshot.legend:[];
 const cols=Math.max(1,Math.floor((w-2*pad)/170)),cw=(w-2*pad)/cols;
 const legendRows=[];
 for(let i=0;i<items.length;i+=cols){const row=items.slice(i,i+cols).map(item=>({...item,lines:wrapText(item.name,Math.max(20,cw-24),measure,footFont)}));legendRows.push({row,height:Math.max(...row.map(item=>item.lines.length))*14+4});}
 const legendH=legendRows.reduce((s,r)=>s+r.height,0);
 const logoW=Math.min(w-2*pad,Math.max(64,Math.min(160,w*.16))),logoH=logoW/LOGO_ASPECT;
 const footH=logoH+12+(options.stats?18:0)+(items.length?legendH+9:0);
 bottom-=footH;
 if(bottom-top<45||w-2*pad<45)throw Error('Замало місця для графа та легенди. Збільште розмір або вимкніть легенду.');
 const plot={x:pad,y:top,w:w-2*pad,h:bottom-top};
 const rank=nodes.filter(n=>!snapshot.view||(n.x>=0&&n.x<=snapshot.view.width&&n.y>=0&&n.y<=snapshot.view.height)).sort((a,b)=>b.r-a.r||a.id.localeCompare(b.id));
 const visibleLabels=new Set((options.labels==='all'?rank:options.labels==='major'?rank.slice(0,options.labelCount):[]).filter(n=>n.label).map(n=>n.id));
 const labelScale=visual.nodeLabelScale??1,edgeLabelScale=visual.edgeLabelScale??1;
 // Fit coordinates with node radii and label extents, without changing the source positions.
 // The full-graph export uses actual drawing sizes at 96 CSS px/in, not screen pixels stretched from a screenshot.
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 for(const n of nodes){minX=Math.min(minX,n.x);maxX=Math.max(maxX,n.x);minY=Math.min(minY,n.y);maxY=Math.max(maxY,n.y);}
 if(!nodes.length){minX=minY=0;maxX=maxY=1;}
 if(snapshot.view){minX=minY=0;maxX=snapshot.view.width;maxY=snapshot.view.height;}
 const spanX=Math.max(1e-9,maxX-minX),spanY=Math.max(1e-9,maxY-minY);
 let maxR=1;for(const n of nodes)maxR=Math.max(maxR,n.r);
 const geometryScale=snapshot.view?Math.min(plot.w/spanX,plot.h/spanY):Math.min(1,Math.min(plot.w,plot.h)/(maxR*4));
 const rad=n=>n.r*geometryScale;
 let padX=maxR*geometryScale+2,padY=padX;
 if(!snapshot.view){
  for(const n of nodes)if(visibleLabels.has(n.id)){
   const font=nsize(rad(n),labelScale);padX=Math.max(padX,Math.min(plot.w*.23,measure(n.label,font,true)/2+2));padY=Math.max(padY,Math.min(plot.h*.23,font/2+2));
  }
 }else {padX=padY=0;}
 const fit=Math.min(Math.max(1,plot.w-2*padX)/spanX,Math.max(1,plot.h-2*padY)/spanY);
 const cx=plot.x+plot.w/2,cy=plot.y+plot.h/2;
 const positioned=new Map(nodes.map(n=>[n.id,{...n,x:cx+(n.x-(minX+maxX)/2)*fit,y:cy+(n.y-(minY+maxY)/2)*fit,r:rad(n)}]));
 const edgeLabels=[];
 commands.push({kind:'clipStart',...plot});
 for(const e of snapshot.edges){const s=positioned.get(e.s),t=positioned.get(e.t);if(!s||!t)continue;
  commands.push({kind:'line',x1:s.x,y1:s.y,x2:t.x,y2:t.y,color:e.color,width:Math.max(.1,e.width*geometryScale)});
  if(options.edgeLabels&&e.label){const d=Math.hypot(t.x-s.x,t.y-s.y),font=11*edgeLabelScale* (snapshot.view?geometryScale:1);if(d>s.r+t.r+measure(e.label,font)+4){let angle=Math.atan2(t.y-s.y,t.x-s.x);if(angle>Math.PI/2||angle< -Math.PI/2)angle+=Math.PI;edgeLabels.push({kind:'text',value:e.label,x:(s.x+t.x)/2,y:(s.y+t.y)/2,size:font,angle,offset:-3,align:'center',color:TEXT});}}
 }
 for(const n of [...positioned.values()].sort((a,b)=>a.r-b.r))commands.push({kind:'circle',x:n.x,y:n.y,r:n.r,color:n.color});
 commands.push(...edgeLabels);
 for(const n of [...positioned.values()].sort((a,b)=>a.r-b.r))if(visibleLabels.has(n.id))text(n.label,n.x,n.y,nsize(n.r,labelScale),{align:'center',bold:true});
 commands.push({kind:'clipEnd'});
 let y=bottom+14;
 if(items.length){for(const {row,height} of legendRows){row.forEach((item,i)=>{const x=pad+i*cw;commands.push({kind:'circle',x:x+5,y:y,r:4.5,color:item.color});item.lines.forEach((line,j)=>text(line,x+15,y+j*14,footFont));});y+=height;}y+=5;}
 if(options.stats){text(footer[0].value,pad,y,footFont);y+=18;}
 commands.push({kind:'logo',x:pad,y:h-pad-logoH,w:logoW,h:logoH});
 return {w,h,commands};
}
export function sceneToSVG(scene,options,logoDataURL){
 const {w,h,commands}=scene;
 const parts=[`<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${Number(options.width)}mm" height="${Number(options.height)}mm" viewBox="0 0 ${num(w)} ${num(h)}">`,`<rect width="100%" height="100%" fill="#ffffff"/>`];
 for(const c of commands){switch(c.kind){
  case 'clipStart':parts.push(`<defs><clipPath id="plot"><rect x="${num(c.x)}" y="${num(c.y)}" width="${num(c.w)}" height="${num(c.h)}"/></clipPath></defs><g clip-path="url(#plot)">`);break;
  case 'clipEnd':parts.push('</g>');break;
  case 'logo':if(!logoDataURL)throw Error('Логотип не завантажено.');parts.push(`<image x="${num(c.x)}" y="${num(c.y)}" width="${num(c.w)}" height="${num(c.h)}" xlink:href="${xml(logoDataURL)}" preserveAspectRatio="xMidYMid meet"/>`);break;
  case 'circle':parts.push(`<circle cx="${num(c.x)}" cy="${num(c.y)}" r="${num(c.r)}" fill="${c.color}"/>`);break;
  case 'line':parts.push(`<line x1="${num(c.x1)}" y1="${num(c.y1)}" x2="${num(c.x2)}" y2="${num(c.y2)}" stroke="${c.color}" stroke-width="${num(c.width)}"/>`);break;
  case 'text':{const transform=c.angle!==undefined?` transform="translate(${num(c.x)} ${num(c.y)}) rotate(${num(c.angle*180/Math.PI)})"`:'';parts.push(`<text x="${c.angle!==undefined?0:num(c.x)}" y="${c.angle!==undefined?c.offset??0:num(c.y)}"${transform} dominant-baseline="central" text-anchor="${c.align==='center'?'middle':'start'}" font-family="${fontFamily}" font-size="${num(c.size)}" font-weight="${c.bold?600:400}" fill="${c.color}">${xml(c.value)}</text>`);break;}
 }}
 parts.push('</svg>');return parts.join('\n');
}
export function paintScene(canvas,scene,pxW,pxH,logoImage){
 canvas.width=pxW;canvas.height=pxH;const ctx=canvas.getContext('2d');if(!ctx)throw Error('Браузер не зміг виділити пам’ять для зображення.');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,pxW,pxH);ctx.scale(pxW/scene.w,pxH/scene.h);
 for(const c of scene.commands){switch(c.kind){
  case 'clipStart':ctx.save();ctx.beginPath();ctx.rect(c.x,c.y,c.w,c.h);ctx.clip();break;
  case 'clipEnd':ctx.restore();break;
  case 'logo':if(!logoImage)throw Error('Логотип не завантажено.');ctx.drawImage(logoImage,c.x,c.y,c.w,c.h);break;
  case 'circle':ctx.beginPath();ctx.arc(c.x,c.y,c.r,0,Math.PI*2);ctx.fillStyle=c.color;ctx.fill();break;
  case 'line':ctx.beginPath();ctx.moveTo(c.x1,c.y1);ctx.lineTo(c.x2,c.y2);ctx.strokeStyle=c.color;ctx.lineWidth=c.width;ctx.stroke();break;
  case 'text':ctx.save();ctx.translate(c.x,c.y);if(c.angle!==undefined)ctx.rotate(c.angle);ctx.font=`${c.bold?600:400} ${c.size}px ${fontFamily}`;ctx.textAlign=c.align==='center'?'center':'left';ctx.textBaseline='middle';ctx.fillStyle=c.color;ctx.fillText(c.value,0,c.offset??0);ctx.restore();break;
 }}
}
export function canvasBlob(canvas,mime,quality){return new Promise((resolve,reject)=>canvas.toBlob(b=>b&&b.type===mime?resolve(b):reject(Error('Браузер не зміг створити зображення цього розміру або формату.')),mime,quality));}
const bytes=s=>new TextEncoder().encode(s);
function join(parts){const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let offset=0;for(const p of parts){out.set(p,offset);offset+=p.length;}return out;}
// PNG pHYs and JPEG JFIF density: physical dimensions survive import into page layout software.
function crc32(a){let crc=0xffffffff;for(const v of a){crc^=v;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
export function pngDensity(a,dpi){
 if(a[0]!==137||a[1]!==80)throw Error('Некоректний PNG.');
 const p=new Uint8Array(21),d=new DataView(p.buffer),ppm=Math.round(dpi/MM_PER_INCH*1000);d.setUint32(0,9);p.set(bytes('pHYs'),4);d.setUint32(8,ppm);d.setUint32(12,ppm);p[16]=1;d.setUint32(17,crc32(p.subarray(4,17)));
 const pieces=[a.subarray(0,8)],v=new DataView(a.buffer,a.byteOffset,a.byteLength);let i=8;
 while(i+12<=a.length){const len=v.getUint32(i),end=i+12+len;if(end>a.length)throw Error('Пошкоджений PNG.');const type=String.fromCharCode(...a.subarray(i+4,i+8));if(type!=='pHYs')pieces.push(a.subarray(i,end));if(type==='IHDR')pieces.push(p);i=end;}
 return join(pieces);
}
export function jpegDensity(a,dpi){
 if(a[0]!==255||a[1]!==216)throw Error('Некоректний JPEG.');
 // Browsers typically emit a JFIF APP0 segment; if absent, insert a compliant one after SOI.
 const out=a.slice();let i=2;while(i+4<out.length&&out[i]===255){const marker=out[i+1];if(marker===0xda||marker===0xd9)break;const len=(out[i+2]<<8)|out[i+3];if(len<2||i+2+len>out.length)break;if(marker===0xe0&&len>=16&&String.fromCharCode(...out.subarray(i+4,i+9))==='JFIF\0'){out[i+11]=1;out[i+12]=dpi>>8;out[i+13]=dpi&255;out[i+14]=dpi>>8;out[i+15]=dpi&255;return out;}i+=2+len;}
 const app=new Uint8Array([255,224,0,16,74,70,73,70,0,1,1,1,dpi>>8,dpi&255,dpi>>8,dpi&255,0,0]);return join([out.subarray(0,2),app,out.subarray(2)]);
}
// Односторінковий PDF із JPEG високої якості. MediaBox має фізичний розмір у пунктах.
export function rasterPDF(jpeg,pxW,pxH,widthMm,heightMm){
 const pw=(widthMm*72/MM_PER_INCH).toFixed(4),ph=(heightMm*72/MM_PER_INCH).toFixed(4),parts=[bytes('%PDF-1.4\n'),new Uint8Array([37,226,227,207,211,10])],offsets=[0];let cursor=parts.reduce((s,p)=>s+p.length,0);
 const append=p=>{parts.push(p);cursor+=p.length;};const object=(id,body)=>{offsets[id]=cursor;append(bytes(`${id} 0 obj\n`));for(const part of body)append(typeof part==='string'?bytes(part):part);append(bytes('\nendobj\n'));};
 object(1,['<< /Type /Catalog /Pages 2 0 R >>']);object(2,['<< /Type /Pages /Kids [3 0 R] /Count 1 >>']);object(3,[`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`]);
 object(4,[`<< /Type /XObject /Subtype /Image /Width ${pxW} /Height ${pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,jpeg,'\nendstream']);
 const content=bytes(`q\n${pw} 0 0 ${ph} 0 0 cm\n/Im0 Do\nQ\n`);object(5,[`<< /Length ${content.length} >>\nstream\n`,content,'endstream']);
 const xref=cursor;append(bytes(`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`));return join(parts);
}
export async function exportGraphFile(snapshot,options){
 const dim=exportDimensions(options.width,options.height,options.dpi),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 const measure=(value,size,bold=false)=>{ctx.font=`${bold?600:400} ${size}px ${fontFamily}`;return ctx.measureText(value).width;};
 const scene=makeScene(snapshot,options,measure);
 if(options.format!=='svg')checkRasterSize(dim);
 const logo=await loadLogo();
 if(options.format==='svg')return new Blob([sceneToSVG(scene,options,logo.dataURL)],{type:'image/svg+xml;charset=utf-8'});
 try{paintScene(canvas,scene,dim.pxW,dim.pxH,logo.image);const mime=options.format==='png'?'image/png':'image/jpeg',raw=new Uint8Array(await (await canvasBlob(canvas,mime,.97)).arrayBuffer());
  if(options.format==='pdf')return new Blob([rasterPDF(raw,dim.pxW,dim.pxH,Number(options.width),Number(options.height))],{type:'application/pdf'});
  return new Blob([options.format==='png'?pngDensity(raw,options.dpi):jpegDensity(raw,options.dpi)],{type:mime});
 }finally{canvas.width=canvas.height=1;}
}
