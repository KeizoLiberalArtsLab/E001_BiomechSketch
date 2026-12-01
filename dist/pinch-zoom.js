// Zoom the document, leaving browser controls and saved PDF coordinates unchanged.
export function installPinchZoom({area,paper,getZoom,canZoom,beforeZoom,previewZoom,finishZoom}){
 const points=new Map();let pinch=null,swallow=false,timer=null,dirty=false;
 const clamp=z=>Math.max(.2,Math.min(3,z));
 function settle(){clearTimeout(timer);timer=null;if(dirty){dirty=false;finishZoom();}}
 function zoomAt(z,clientX,clientY,anchor=null){
  const old=getZoom(),rect=paper.getBoundingClientRect();
  const p=anchor||{x:(clientX-rect.left)/old,y:(clientY-rect.top)/old};
  z=clamp(z);previewZoom(z);const next=paper.getBoundingClientRect();
  area.scrollLeft+=next.left+p.x*z-clientX;area.scrollTop+=next.top+p.y*z-clientY;
  dirty=true;
 }
 function start(){
  const entries=[...points.entries()].slice(0,2),[a,b]=entries.map(e=>e[1]);
  const distance=Math.hypot(a.x-b.x,a.y-b.y);if(distance<1)return;
  clearTimeout(timer);beforeZoom();const rect=paper.getBoundingClientRect(),z=getZoom();
  pinch={ids:entries.map(e=>e[0]),distance,zoom:z,anchor:{x:((a.x+b.x)/2-rect.left)/z,y:((a.y+b.y)/2-rect.top)/z}};swallow=true;
 }
 area.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch'||!canZoom())return;
  points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(points.size===2&&!pinch)start();
  if(swallow){e.preventDefault();e.stopPropagation();area.setPointerCapture(e.pointerId);}
 },{capture:true});
 area.addEventListener('pointermove',e=>{
  if(!points.has(e.pointerId))return;points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(!swallow)return;e.preventDefault();e.stopPropagation();if(!pinch)return;
  const [a,b]=pinch.ids.map(id=>points.get(id));if(!a||!b)return;
  zoomAt(pinch.zoom*Math.hypot(a.x-b.x,a.y-b.y)/pinch.distance,(a.x+b.x)/2,(a.y+b.y)/2,pinch.anchor);
 },{capture:true});
 function end(e){
  if(!points.has(e.pointerId))return;points.delete(e.pointerId);
  if(!swallow)return;e.preventDefault();e.stopPropagation();
  try{area.releasePointerCapture(e.pointerId);}catch{}
  if(pinch?.ids.includes(e.pointerId)){pinch=null;settle();}
  if(!points.size)swallow=false;
 }
 area.addEventListener('pointerup',end,{capture:true});area.addEventListener('pointercancel',end,{capture:true});
 area.addEventListener('wheel',e=>{
  // Chromium delivers trackpad pinch gestures as Ctrl+wheel.
  if(!e.ctrlKey||!canZoom()||points.size)return;
  e.preventDefault();if(!dirty)beforeZoom();
  const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?area.clientHeight:1);
  zoomAt(getZoom()*Math.exp(-Math.max(-100,Math.min(100,delta))*.01),e.clientX,e.clientY);
  clearTimeout(timer);timer=setTimeout(settle,180);
 },{passive:false});
}

// Prevent native viewport pinch so the toolbar stays at its normal size.
// The PDF's pointer handlers still receive the gesture and zoom only the paper.
export function installBrowserPinchGuard(root,area){
 const preventPinch=e=>{if(e.touches.length>1&&e.cancelable)e.preventDefault();};
 root.addEventListener('touchstart',preventPinch,{capture:true,passive:false});
 root.addEventListener('touchmove',preventPinch,{capture:true,passive:false});
 for(const type of ['gesturestart','gesturechange'])root.addEventListener(type,e=>{
  if(e.cancelable)e.preventDefault();
 },{capture:true,passive:false});
 root.addEventListener('wheel',e=>{
  if(e.ctrlKey&&!area.contains(e.target)&&e.cancelable)e.preventDefault();
 },{capture:true,passive:false});
}
