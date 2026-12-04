import {photoPage} from './aig-photo.js';
import {sourceKind,photosToPDF} from './aig-sketch-files.js';
import {AnnotationClipboard,handleAnnotationClipboardShortcut,handleAnnotationClipboardEvent} from './clipboard.js?v=20261205-photo-pdf';
import {installPinchZoom,installBrowserPinchGuard} from './pinch-zoom.js?v=20261205-photo-pdf';
import * as pdfjs from './vendor/pdfjs-dist/build/pdf.mjs';
import {drawObject,clickMomentRadius,bounds,translate,hit,validateAnnotation,resizeFromCorner,frameBounds,unrotatedBounds,toWorld,objectCenter,rotateObject,flattenLineRotation} from './drawing.js?v=20261205-photo-pdf';
import {exportAnnotatedPDF} from './pdf-export.js?v=20261205-photo-pdf';
pdfjs.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdfjs-dist/build/pdf.worker.mjs',import.meta.url).href;
const $=id=>document.getElementById(id),ink=$('inkCanvas'),ctx=ink.getContext('2d');
const state={bytes:null,pdf:null,name:'',page:0,annotations:[],tool:'select',color:'#d33d46',width:2.4,fontSize:14,textWidth:180,clockwise:false,sweep:180,rotation:90,selected:null,zoom:1,autoFit:true,view:null,rendering:false,busy:false,gesture:null,draft:null,history:[],historyIndex:0,saved:''};
let renderTask=null,renderToken=0,toastTimer=null,textTarget=null,inlineEditor=null;
const annotationClipboard=new AnnotationClipboard();
const annotations=()=>state.annotations[state.page]||[];
const selected=()=>annotations().find(o=>o.id===state.selected);
const signature=()=>JSON.stringify(state.annotations);
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,6500);}
function ask(title,message){return new Promise(resolve=>{$('confirmTitle').textContent=title;$('confirmMessage').textContent=message;$('confirmDialog').showModal();let done=false;const finish=v=>{if(done)return;done=true;$('confirmDialog').close();resolve(v);};$('confirmYes').onclick=()=>finish(true);$('confirmNo').onclick=()=>finish(false);$('confirmDialog').oncancel=()=>finish(false);});}
function download(bytes,name,type){const url=URL.createObjectURL(new Blob([bytes],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),120000);}
function pushHistory(){const sig=signature();if(state.history[state.historyIndex]===sig){update();return;}state.history.splice(state.historyIndex+1);state.history.push(sig);if(state.history.length>100)state.history.shift();state.historyIndex=state.history.length-1;update();}
function historyMove(delta){if(state.busy||state.gesture)return;const i=state.historyIndex+delta;if(i<0||i>=state.history.length)return;state.historyIndex=i;state.annotations=JSON.parse(state.history[i]);state.selected=null;paint();update();}
function setTool(tool){if(state.busy)return;state.tool=tool;state.selected=null;paint();update();}
const hints={select:'上の丸いハンドルで回転（Shiftで15°刻み）、文字は四隅で枠の横幅を変更（文字サイズ固定）。図形は四隅で拡大縮小、内側で移動。矢印の端点は丸いハンドルで調整できます。',arrow:'始点から終点へドラッグして、力の矢印を描きます。Shiftで水平・垂直・45°にそろいます。',moment:'クリックで100×100の矢印を配置。中心から外へドラッグして大きさも決められます。回転方向・弧の長さは左で変更できます。',pen:'ドラッグしてグラフの曲線や自由な線を描きます。',text:'用紙をクリックして直接入力。Enterで改行、用紙の外をクリックするかCtrl/⌘ Enterで確定します。確定後は四隅の□で枠の横幅を調整できます。',dimension:'始点から終点へドラッグして、両端にバーのある寸法線を描きます。Shiftで水平・垂直・45°にそろいます。',line:'始点から終点へドラッグして破線を描きます。Shiftで角度をそろえられます。',ellipse:'ドラッグして囲みを描きます。Shiftを押すと正円になります。',rect:'ドラッグして四角を描きます。Shiftを押すと正方形になります。',eraser:'消したい書き込みをクリックまたはドラッグ。元のPDFは消えません。'};
function update(){
 document.body.classList.toggle('has-document',!!state.pdf);
 const loaded=!!state.pdf,o=selected();
 document.querySelectorAll('[data-tool]').forEach(b=>{b.classList.toggle('active',b.dataset.tool===state.tool);b.setAttribute('aria-pressed',String(b.dataset.tool===state.tool));b.disabled=state.busy;});
 document.querySelectorAll('[data-color]').forEach(b=>{b.classList.toggle('active',b.dataset.color===state.color);b.setAttribute('aria-pressed',String(b.dataset.color===state.color));b.disabled=state.busy;});
 for(const id of ['savePdf','saveProject','zoomIn','zoomOut','fit'])$(id).disabled=!loaded||state.busy;
 for(const id of ['openPdf','welcomeOpen','demo','openProject','fontSize','textWidth','rotation','sweep','cw','ccw','editText','duplicate','delete'])$(id).disabled=state.busy;
 $('undo').disabled=state.historyIndex===0||state.busy;$('redo').disabled=state.historyIndex>=state.history.length-1||state.busy;
 $('prevPage').disabled=!loaded||!state.page||state.busy;$('nextPage').disabled=!loaded||state.page===state.pdf.numPages-1||state.busy;
 $('pageLabel').textContent=loaded?`${state.page+1} / ${state.pdf.numPages}`:'— / —';$('pageCount').textContent=loaded?`${state.pdf.numPages}ページ`:'';
 $('momentOptions').hidden=state.tool!=='moment'&&o?.type!=='moment';$('textOptions').hidden=state.tool!=='text'&&o?.type!=='text';$('selectedActions').hidden=!o;$('editText').hidden=o?.type!=='text';
 $('fontValue').textContent=Number(state.fontSize.toFixed(1));$('textWidthValue').textContent=Math.round(state.textWidth);$('rotationValue').textContent=`${state.rotation}°`;
 for(const [key,id]of [['fontSize','fontSize'],['textWidth','textWidth'],['sweep','sweep'],['rotation','rotation']])$(id).value=state[key];
 $('cw').classList.toggle('chosen',state.clockwise);$('cw').setAttribute('aria-pressed',state.clockwise);$('ccw').classList.toggle('chosen',!state.clockwise);$('ccw').setAttribute('aria-pressed',!state.clockwise);
 $('toolHint').textContent=loaded?hints[state.tool]:'課題PDFを選択してください。元のPDFは変更されません。';
 $('saveStatus').textContent=loaded?(inlineEditor?'文字を入力中':signature()===state.saved?'保存済み':'未保存の編集あり'):'端末内で編集';
 ink.style.cursor=state.tool==='select'?'default':state.tool==='text'?'text':state.tool==='eraser'?'url("./eraser-cursor.svg") 6 25, crosshair':'crosshair';
}
function adopt(o){state.selected=o.id;state.color=o.color;state.width=2.4;if(o.type==='moment'){state.clockwise=o.clockwise;state.sweep=o.sweep;state.rotation=Math.round(o.angle*180/Math.PI);}if(o.type==='text'){state.fontSize=o.fontSize;state.textWidth=o.textWidth;}update();}
function selectionFrame(o){
 const b=frameBounds(o,ctx),pad=3/state.zoom,w=Math.max(b.w+2*pad,24/state.zoom),h=Math.max(b.h+2*pad,24/state.zoom);
 return{x:b.x+b.w/2-w/2,y:b.y+b.h/2-h/2,w,h};
}
function cornerHandles(o){const b=selectionFrame(o);return[
 {x:b.x,y:b.y,anchor:{x:b.x+b.w,y:b.y+b.h},cursor:'nwse-resize'},
 {x:b.x+b.w,y:b.y,anchor:{x:b.x,y:b.y+b.h},cursor:'nesw-resize'},
 {x:b.x+b.w,y:b.y+b.h,anchor:{x:b.x,y:b.y},cursor:'nwse-resize'},
 {x:b.x,y:b.y+b.h,anchor:{x:b.x+b.w,y:b.y},cursor:'nesw-resize'}].map(h=>({...h,...toWorld(o,h,ctx),anchor:toWorld(o,h.anchor,ctx),cursor:o.type==='text'?['ew-resize','nwse-resize','ns-resize','nesw-resize'][((Math.round((o.rotationRad||0)/(Math.PI/4))%4)+4)%4]:h.cursor}));}
function cornerAt(p,touch=false){const o=selected();return o&&cornerHandles(o).find(h=>Math.abs(p.x-h.x)<(touch?15:8)/state.zoom&&Math.abs(p.y-h.y)<(touch?15:8)/state.zoom);}
function rotationHandle(o){
 const b=selectionFrame(o),base=toWorld(o,{x:b.x+b.w/2,y:b.y},ctx),tip=toWorld(o,{x:b.x+b.w/2,y:b.y-30/state.zoom},ctx);
 return{base,x:Math.max(9/state.zoom,Math.min(state.view.width-9/state.zoom,tip.x)),y:Math.max(9/state.zoom,Math.min(state.view.height-9/state.zoom,tip.y))};
}
function rotationAt(p,touch=false){const o=selected();if(!o)return false;const h=rotationHandle(o);return Math.hypot(p.x-h.x,p.y-h.y)<(touch?18:11)/state.zoom;}
function paint(){
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,ink.width,ink.height);if(!state.view)return;
 const sx=ink.width/state.view.width,sy=ink.height/state.view.height;ctx.setTransform(sx,0,0,sy,0,0);
 for(const o of annotations())if(!(inlineEditor&&textTarget?.id===o.id))drawObject(ctx,o);if(state.draft)drawObject(ctx,state.draft);
 const o=selected();if(o){const b=selectionFrame(o);ctx.save();ctx.strokeStyle='#147d75';ctx.lineWidth=1/state.zoom;ctx.setLineDash([4/state.zoom,3/state.zoom]);const corners=cornerHandles(o);ctx.beginPath();corners.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.stroke();ctx.setLineDash([]);
  if(o.type==='arrow'||o.type==='line'||o.type==='dimension')for(const p of [{x:o.x1,y:o.y1},{x:o.x2,y:o.y2}].map(p=>toWorld(o,p,ctx))){ctx.beginPath();ctx.arc(p.x,p.y,5/state.zoom,0,Math.PI*2);ctx.fillStyle='white';ctx.fill();ctx.stroke();}
  const size=9/state.zoom;ctx.fillStyle='white';
  for(const p of corners){ctx.fillRect(p.x-size/2,p.y-size/2,size,size);ctx.strokeRect(p.x-size/2,p.y-size/2,size,size);}
  const h=rotationHandle(o);ctx.beginPath();ctx.moveTo(h.base.x,h.base.y);ctx.lineTo(h.x,h.y);ctx.stroke();ctx.beginPath();ctx.arc(h.x,h.y,6/state.zoom,0,Math.PI*2);ctx.fillStyle='#147d75';ctx.fill();ctx.stroke();ctx.restore();}

}
async function render(){
 if(!state.pdf)return;if(inlineEditor)finishInline();const token=++renderToken;state.rendering=true;state.gesture=null;state.draft=null;
 if(renderTask){const old=renderTask;old.cancel();try{await old.promise;}catch{}if(token!==renderToken)return;}
 try{
  const page=await state.pdf.getPage(state.page+1);if(token!==renderToken)return;const view=page.getViewport({scale:1});state.view=view;
  if(state.autoFit){const area=$('canvasArea');state.zoom=Math.max(.2,Math.min(2,(area.clientWidth-76)/view.width,(area.clientHeight-76)/view.height));}
  const z=state.zoom,dpr=Math.min(2,window.devicePixelRatio||1),viewport=page.getViewport({scale:z*dpr});
  const canvas=$('pdfCanvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);canvas.style.width=`${view.width*z}px`;canvas.style.height=`${view.height*z}px`;
  ink.width=canvas.width;ink.height=canvas.height;ink.style.width=canvas.style.width;ink.style.height=canvas.style.height;$('paper').style.width=canvas.style.width;$('paper').style.height=canvas.style.height;
  $('welcome').hidden=true;$('canvasArea').classList.remove('is-empty');$('paper').hidden=false;$('zoomLabel').textContent=`${Math.round(z*100)}%`;
  renderTask=page.render({canvasContext:canvas.getContext('2d'),viewport});await renderTask.promise;if(token!==renderToken)return;renderTask=null;paint();
 }catch(e){if(e.name!=='RenderingCancelledException')toast('PDFを表示できませんでした：'+e.message);}finally{if(token===renderToken){state.rendering=false;update();}}
}
async function loadPDF(bytes,name,restore=null){
 if(bytes.byteLength>50*1024*1024)throw Error('PDFは50 MBまで対応しています。');
 const pdf=await pdfjs.getDocument({data:bytes.slice(),cMapUrl:new URL('./vendor/pdfjs-dist/cmaps/',import.meta.url).href,cMapPacked:true,standardFontDataUrl:new URL('./vendor/pdfjs-dist/standard_fonts/',import.meta.url).href,wasmUrl:new URL('./vendor/pdfjs-dist/wasm/',import.meta.url).href,isEvalSupported:false}).promise;
 if(pdf.numPages>50){await pdf.destroy();throw Error('PDFは50ページまで対応しています。');}
 if(restore&&(restore.length!==pdf.numPages||!restore.every(a=>Array.isArray(a)&&a.length<=3000&&a.every(validateAnnotation)))){await pdf.destroy();throw Error('編集データの図形情報が不正です。');}
 renderToken++;if(renderTask){renderTask.cancel();try{await renderTask.promise;}catch{}renderTask=null;}
 const old=state.pdf;state.bytes=bytes;state.pdf=pdf;state.name=name;state.page=0;state.annotations=restore||Array.from({length:pdf.numPages},()=>[]);state.selected=null;state.view=null;state.autoFit=true;state.history=[signature()];state.historyIndex=0;state.saved=signature();$('fileName').textContent=name;$('fileName').title=name;
 if(old)await old.destroy();await render();toast('PDFを開きました。ツールを選んで作図できます。');
}
async function confirmReplace(){return !state.pdf||signature()===state.saved||await ask('別のファイルを開きますか？','保存していない編集があります。必要な場合はキャンセルし、先に提出用PDFまたは編集データを保存してください。');}
async function withBusy(fn){if(state.busy)return;state.busy=true;update();try{await fn();}catch(e){console.error(e);toast(e.message||'処理に失敗しました。');}finally{state.busy=false;update();}}
function position(event){const r=ink.getBoundingClientRect();return{x:Math.max(0,Math.min(state.view.width,(event.clientX-r.left)/r.width*state.view.width)),y:Math.max(0,Math.min(state.view.height,(event.clientY-r.top)/r.height*state.view.height))};}
function topHit(p){return [...annotations()].reverse().find(o=>hit(o,p,ctx));}
function finishInline(cancel=false){
 if(!inlineEditor)return;const editor=inlineEditor,target=textTarget,value=editor.value;inlineEditor=null;textTarget=null;editor.remove();
 if(!cancel){
  const o=target.id?annotations().find(o=>o.id===target.id):null;
  if(value.trim()){
   if(o){o.text=value;adopt(o);}else{const n={...target.object,id:crypto.randomUUID(),text:value};annotations().push(n);adopt(n);}
  }else if(o){state.annotations[state.page]=annotations().filter(n=>n.id!==o.id);state.selected=null;}
 }
 state.tool='select';pushHistory();paint();
}
function editText(o,p){
 if(inlineEditor)finishInline();
 const n=o||{type:'text',x:p.x,y:p.y,text:'',color:state.color,width:state.width,dashed:false,fontSize:state.fontSize,textWidth:Math.min(state.textWidth,Math.max(40,state.view.width-p.x))};
 textTarget=o?{id:o.id}:{object:n};const editor=document.createElement('textarea');inlineEditor=editor;editor.className='inline-text';editor.setAttribute('aria-label','用紙上の文字入力');editor.placeholder='ここに入力';editor.maxLength=10000;editor.value=n.text;
 const z=state.zoom,center=objectCenter(n,ctx);Object.assign(editor.style,{opacity:'0.9',left:`${n.x*z}px`,top:`${n.y*z}px`,width:`${n.textWidth*z}px`,fontSize:`${n.fontSize*z}px`,color:n.color,lineHeight:'1.4',transformOrigin:`${(center.x-n.x)*z}px ${(center.y-n.y)*z}px`,transform:`rotate(${n.rotationRad||0}rad)`});
 $('paper').append(editor);const fitEditor=()=>{editor.style.height='auto';editor.style.height=`${Math.max(n.fontSize*z*1.4+6,editor.scrollHeight)}px`;};editor.oninput=fitEditor;fitEditor();
 editor.onblur=()=>finishInline();editor.onkeydown=e=>{if(e.isComposing)return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finishInline(true);}else if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();finishInline();}};
 paint();update();editor.focus();if(o)editor.setSelectionRange(editor.value.length,editor.value.length);
}

installBrowserPinchGuard(document,$('canvasArea'));
installPinchZoom({root:document,area:$('canvasArea'),paper:$('paper'),getZoom:()=>state.zoom,
 canZoom:()=>!!state.pdf&&!state.busy&&!state.rendering,
 canPanTouch:event=>{
  if(!$('paper').contains(event.target))return true;
  if(state.tool!=='select')return false;
  const t=event.touches?.[0]||event,p=position(t);
  return !topHit(p)&&!cornerAt(p,true)&&!rotationAt(p,true);
 },
 beforeZoom:()=>{
  if(inlineEditor)finishInline();
  if(state.gesture){state.annotations=JSON.parse(state.history[state.historyIndex]);try{ink.releasePointerCapture(state.gesture.pointer);}catch{}}
  state.gesture=null;state.draft=null;paint();update();
 },
 previewZoom:z=>{
  state.zoom=z;state.autoFit=false;
  for(const el of [$('pdfCanvas'),ink,$('paper')]){el.style.width=`${state.view.width*z}px`;el.style.height=`${state.view.height*z}px`;}
  $('zoomLabel').textContent=`${Math.round(z*100)}%`;paint();
 },finishZoom:()=>render()
});

ink.addEventListener('pointerdown',event=>{
 if(!state.pdf||state.busy||state.rendering||state.gesture||event.button!==0)return;event.preventDefault();ink.focus();const p=position(event);ink.setPointerCapture(event.pointerId);
 if(state.tool==='text'){editText(null,p);return;}
 if(state.tool==='select'){
  if(rotationAt(p,event.pointerType==='touch')){const o=selected(),center=objectCenter(o,ctx);state.gesture={kind:'rotate',original:structuredClone(o),id:o.id,center,startAngle:Math.atan2(p.y-center.y,p.x-center.x),pointer:event.pointerId};ink.style.cursor='grabbing';return;}
  const corner=cornerAt(p,event.pointerType==='touch');if(corner){const o=selected();state.gesture={kind:'resize',original:structuredClone(o),id:o.id,anchor:corner.anchor,corner:{x:corner.x,y:corner.y},pointer:event.pointerId};ink.style.cursor=corner.cursor;return;}
  const o=selected();if(o&&(o.type==='arrow'||o.type==='line'||o.type==='dimension'))for(const end of [1,2])if(Math.hypot(p.x-toWorld(o,{x:o['x'+end],y:o['y'+end]},ctx).x,p.y-toWorld(o,{x:o['x'+end],y:o['y'+end]},ctx).y)<9/state.zoom){state.gesture={kind:'endpoint',start:p,original:structuredClone(o),id:o.id,end,pointer:event.pointerId};return;}
  const target=topHit(p);if(target){adopt(target);state.gesture={kind:'move',start:p,original:structuredClone(target),id:target.id,pointer:event.pointerId};}else{state.selected=null;update();paint();}return;
 }
 if(state.tool==='eraser'){state.gesture={kind:'erase',pointer:event.pointerId};const o=topHit(p);if(o)state.annotations[state.page]=annotations().filter(x=>x.id!==o.id);state.selected=null;paint();return;}
 const common={id:crypto.randomUUID(),type:state.tool,color:state.color,width:state.width,dashed:state.tool==='line'};
 state.draft=state.tool==='pen'?{...common,points:[p]}:state.tool==='moment'?{...common,x:p.x,y:p.y,r:2,angle:state.rotation*Math.PI/180,sweep:state.sweep,clockwise:state.clockwise}:{...common,x1:p.x,y1:p.y,x2:p.x,y2:p.y};state.gesture={kind:'draw',start:p,pointer:event.pointerId};paint();
});
ink.addEventListener('pointermove',event=>{
 const g=state.gesture;if(!g){if(state.tool==='select'&&state.view&&!state.busy){const p=position(event),corner=cornerAt(p);ink.style.cursor=rotationAt(p)?'grab':corner?.cursor||(topHit(p)?'move':'default');}return;}if(g.pointer!==event.pointerId)return;const p=position(event);
 if(g.kind==='rotate'){let delta=Math.atan2(p.y-g.center.y,p.x-g.center.x)-g.startAngle;if(event.shiftKey){const base=g.original.rotationRad||0;delta=Math.round((base+delta)/(Math.PI/12))*(Math.PI/12)-base;}const i=annotations().findIndex(o=>o.id===g.id);if(i>=0)annotations()[i]=rotateObject(g.original,delta);}
 else if(g.kind==='resize'){const i=annotations().findIndex(o=>o.id===g.id);if(i>=0)annotations()[i]=resizeFromCorner(g.original,g.anchor,g.corner,p,ctx);}
 else if(g.kind==='move'){
  const dx=p.x-g.start.x,dy=p.y-g.start.y;const i=annotations().findIndex(o=>o.id===g.id);if(i>=0)annotations()[i]=translate(g.original,dx,dy);
 }else if(g.kind==='endpoint'){const i=annotations().findIndex(o=>o.id===g.id),o=flattenLineRotation(g.original,ctx);o['x'+g.end]=p.x;o['y'+g.end]=p.y;if(i>=0)annotations()[i]=o;}
 else if(g.kind==='erase'){const o=topHit(p);if(o)state.annotations[state.page]=annotations().filter(x=>x.id!==o.id);}
 else if(state.draft){const o=state.draft;if(o.type==='pen'){const last=o.points.at(-1);if(Math.hypot(p.x-last.x,p.y-last.y)>.4&&o.points.length<50000)o.points.push(p);}
  else if(o.type==='moment'){const distance=Math.hypot(p.x-g.start.x,p.y-g.start.y);if(distance*state.zoom>3)g.moved=true;if(g.moved){o.r=Math.max(2,distance);o.angle=Math.atan2(p.y-g.start.y,p.x-g.start.x);}}
  else{let dx=p.x-g.start.x,dy=p.y-g.start.y;if(event.shiftKey){if(o.type==='arrow'||o.type==='line'||o.type==='dimension'){const angle=Math.round(Math.atan2(dy,dx)/(Math.PI/4))*Math.PI/4,len=Math.hypot(dx,dy);dx=len*Math.cos(angle);dy=len*Math.sin(angle);}else{const length=Math.max(Math.abs(dx),Math.abs(dy));dx=Math.sign(dx||1)*length;dy=Math.sign(dy||1)*length;}}o.x2=g.start.x+dx;o.y2=g.start.y+dy;}}
 paint();
});
function finishGesture(event,cancel=false){const g=state.gesture;if(!g||g.pointer!==event.pointerId)return;if(cancel){if(g.original){const i=annotations().findIndex(o=>o.id===g.id);if(i>=0)annotations()[i]=g.original;}}else if(state.draft){const o=state.draft;if(o.type==='moment'&&!g.moved)o.r=clickMomentRadius(o.width);const valid=o.type==='pen'||(o.type==='moment'?o.r>=4:Math.hypot(o.x2-o.x1,o.y2-o.y1)>2);if(valid){annotations().push(o);state.selected=o.type==='pen'?null:o.id;if(o.type!=='pen')state.tool='select';}}
 state.draft=null;state.gesture=null;try{ink.releasePointerCapture(event.pointerId);}catch{}if(g.kind==='resize'&&!cancel&&selected())adopt(selected());pushHistory();paint();}
ink.addEventListener('pointerup',e=>finishGesture(e));ink.addEventListener('pointercancel',e=>finishGesture(e,true));
ink.addEventListener('dblclick',event=>{if(state.tool!=='select'||state.busy)return;const o=topHit(position(event));if(o?.type==='text')editText(o);});
$('editText').onclick=()=>{if(selected()?.type==='text')editText(selected());};
function property(key,value){if(state.busy)return;state[key]=value;const o=selected();if(o){if(key==='rotation'&&o.type==='moment')o.angle=value*Math.PI/180;else if(key in o)o[key]=value;paint();}update();}
for(const [key,id]of [['fontSize','fontSize'],['textWidth','textWidth'],['rotation','rotation']]){$(id).oninput=e=>property(key,Number(e.target.value));$(id).onchange=()=>{if(selected())pushHistory();};}
$('sweep').onchange=e=>{property('sweep',Number(e.target.value));if(selected())pushHistory();};
for(const [id,value]of [['cw',true],['ccw',false]])$(id).onclick=()=>{property('clockwise',value);if(selected())pushHistory();};
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));document.querySelectorAll('[data-color]').forEach(b=>b.onclick=()=>{property('color',b.dataset.color);if(selected())pushHistory();});
function removeSelected(){if(!selected()||state.busy)return;state.annotations[state.page]=annotations().filter(o=>o.id!==state.selected);state.selected=null;pushHistory();paint();}
function clipboardActions(){return {clipboard:annotationClipboard,getSelected:selected,canEdit:()=>!!state.pdf&&!state.busy&&!state.gesture&&!state.rendering&&!inlineEditor&&!document.querySelector('dialog[open]'),hasTextSelection:()=>!!window.getSelection()?.toString(),onCopy:()=>toast('書き込みをコピーしました。Ctrl/⌘ Vで貼り付けられます。'),insert:insertAnnotation};}
for(const type of ['copy','paste'])window.addEventListener(type,event=>handleAnnotationClipboardEvent(event,clipboardActions()));
function insertAnnotation(n){annotations().push(n);state.tool='select';adopt(n);pushHistory();paint();}
$('delete').onclick=removeSelected;$('duplicate').onclick=()=>{const o=selected();if(!o||state.busy)return;const n=translate(o,15,15);n.id=crypto.randomUUID();insertAnnotation(n);};
$('undo').onclick=()=>historyMove(-1);$('redo').onclick=()=>historyMove(1);
for(const [id,delta]of [['prevPage',-1],['nextPage',1]])$(id).onclick=()=>{if(state.busy||state.gesture)return;state.page+=delta;state.selected=null;render();update();};
for(const [id,factor]of [['zoomIn',1.25],['zoomOut',.8]])$(id).onclick=()=>{if(!state.pdf||state.busy)return;state.zoom=Math.max(.2,Math.min(3,state.zoom*factor));state.autoFit=false;render();};$('fit').onclick=()=>{state.autoFit=true;render();};
let resizeTimer;new ResizeObserver(()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(state.autoFit&&state.pdf&&!state.busy&&!state.gesture)render();},140);}).observe($('canvasArea'));
async function choosePDF(){if(state.busy||!await confirmReplace())return;$('pdfInput').value='';$('pdfInput').click();}
$('openPdf').onclick=choosePDF;$('welcomeOpen').onclick=choosePDF;
$('pdfInput').onchange=e=>{const files=Array.from(e.target.files);if(files.length)withBusy(async()=>{const kind=sourceKind(files);if(kind==='project')throw Error('編集データは「編集データを開く」から選んでください。');const file=kind==='photos'?await photosToPDF(files,{PDFDocument:PDFLib.PDFDocument,photoPage,onProgress:(i,n)=>toast(`写真を端末内でPDFへ変換しています… ${i} / ${n}枚`)}):files[0];if(file.size>50*1024*1024)throw Error('PDFは50 MBまで対応しています。');await loadPDF(new Uint8Array(await file.arrayBuffer()),file.name);});};
$('demo').onclick=()=>withBusy(async()=>{if(!await confirmReplace())return;const doc=await PDFLib.PDFDocument.create();doc.addPage([841.89,595.276]);await loadPDF(await doc.save(),'練習用紙.pdf');});
$('savePdf').onclick=()=>withBusy(async()=>{
 if(state.gesture)return;const sig=signature();const bytes=await exportAnnotatedPDF(state.bytes,state.annotations,state.pdf,PDFLib,(i,n)=>{$('savePdf').textContent=`PDFを作成中 ${i}/${n}`;});
 download(bytes,state.name.replace(/\.pdf$/i,'')+'_記入済み.pdf','application/pdf');state.saved=sig;toast('提出用PDFを出力しました。保存先で開いて内容を確認してから提出してください。');$('savePdf').textContent='提出用PDFを保存';
}).finally(()=>$('savePdf').textContent='提出用PDFを保存');
function base64(bytes){let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(binary);}
$('saveProject').onclick=()=>withBusy(async()=>{
 const data={app:'BiomechSketch',version:1,name:state.name,pdf:base64(state.bytes),annotations:state.annotations};download(JSON.stringify(data),state.name.replace(/\.pdf$/i,'')+'.biomech.json','application/json');state.saved=signature();toast('編集データを保存しました。次回は「編集データを開く」で再開できます。');
});
$('openProject').onclick=async()=>{if(state.busy||!await confirmReplace())return;$('projectInput').value='';$('projectInput').click();};
$('projectInput').onchange=e=>{const file=e.target.files[0];if(file)withBusy(async()=>{
 if(file.size>100*1024*1024)throw Error('編集データが大きすぎます。');const data=JSON.parse(await file.text());
 if(data.app!=='BiomechSketch'||data.version!==1||typeof data.pdf!=='string'||typeof data.name!=='string'||!Array.isArray(data.annotations))throw Error('Biomech Sketchの編集データではありません。');
 if(data.pdf.length>70*1024*1024)throw Error('PDFデータが大きすぎます。');const bytes=Uint8Array.from(atob(data.pdf),c=>c.charCodeAt(0));
 await loadPDF(bytes,data.name,data.annotations);toast('編集データを復元しました。続けて編集できます。');
});};
$('help').onclick=()=>$('helpDialog').showModal();$('closeHelp').onclick=()=>$('helpDialog').close();
window.addEventListener('beforeunload',event=>{if(state.pdf&&(inlineEditor||signature()!==state.saved)){event.preventDefault();event.returnValue='';}});
window.addEventListener('keydown',event=>{
 if(document.querySelector('dialog[open]')||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)||document.activeElement?.isContentEditable||state.busy)return;
 if(handleAnnotationClipboardShortcut(event,clipboardActions()))return;
 if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'){event.preventDefault();historyMove(event.shiftKey?1:-1);return;}
 if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='y'){event.preventDefault();historyMove(1);return;}
 if(event.ctrlKey||event.metaKey||event.altKey)return;
 if(event.key==='Delete'||event.key==='Backspace'){if(selected()){event.preventDefault();removeSelected();}return;}
 if(event.key==='Escape'){if(state.gesture){state.annotations=JSON.parse(state.history[state.historyIndex]);try{ink.releasePointerCapture(state.gesture.pointer);}catch{}}state.selected=null;state.draft=null;state.gesture=null;paint();update();return;}
 const map={v:'select',a:'arrow',m:'moment',p:'pen',t:'text',l:'line',d:'dimension',o:'ellipse',r:'rect',e:'eraser'};if(map[event.key.toLowerCase()])setTool(map[event.key.toLowerCase()]);
 if(selected()&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){event.preventDefault();const step=event.shiftKey?10:1,dx=event.key==='ArrowLeft'?-step:event.key==='ArrowRight'?step:0,dy=event.key==='ArrowUp'?-step:event.key==='ArrowDown'?step:0;const i=annotations().findIndex(o=>o.id===state.selected);annotations()[i]=translate(selected(),dx,dy);pushHistory();paint();}
});
update();

// Compact tool labels leave more room for the PDF on narrow screens.
function setToolLabelsHidden(hidden){
 document.body.classList.toggle('tool-labels-hidden',hidden);
 $('toggleToolLabels').textContent=hidden?'説明を表示':'説明を隠す';
 $('toggleToolLabels').setAttribute('aria-pressed',String(hidden));
 document.body.classList.remove('tool-settings-open');$('toggleToolSettings').setAttribute('aria-expanded','false');
 try{localStorage.setItem('biomech-hide-tool-labels',String(hidden));}catch{}
}
$('toggleToolLabels').onclick=()=>setToolLabelsHidden(!document.body.classList.contains('tool-labels-hidden'));
$('toggleToolSettings').onclick=()=>{
 const open=document.body.classList.toggle('tool-settings-open');$('toggleToolSettings').setAttribute('aria-expanded',String(open));
};
try{if(localStorage.getItem('biomech-hide-tool-labels')==='true')setToolLabelsHidden(true);}catch{}
