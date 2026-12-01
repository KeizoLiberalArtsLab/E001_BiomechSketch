// Document-only zoom. Touch Events cover iOS Safari; wheel and GestureEvents
// cover desktop trackpads. Native viewport zoom is cancelled before any guard.
export function installPinchZoom({area,paper,root=area,getZoom,canZoom,canPanTouch=()=>false,beforeZoom,previewZoom,finishZoom}){
 let pan=null,touch=null,swallow=false,safari=null,timer=null,dirty=false;
 const clamp=z=>Math.max(.2,Math.min(3,z));
 const cancel=e=>{if(e.cancelable!==false)e.preventDefault();};
 function settle(){clearTimeout(timer);timer=null;if(dirty){dirty=false;finishZoom();}}
 function begin(){clearTimeout(timer);beforeZoom();}
 function zoomAt(z,x,y,anchor=null){
  const rect=paper.getBoundingClientRect(),old=getZoom();
  const p=anchor||{x:(x-rect.left)/old,y:(y-rect.top)/old};
  z=clamp(z);previewZoom(z);const next=paper.getBoundingClientRect();
  area.scrollLeft+=next.left+p.x*z-x;area.scrollTop+=next.top+p.y*z-y;dirty=true;
 }
 const pair=touches=>Array.from(touches).slice(0,2);
 const distance=([a,b])=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
 const center=([a,b])=>({x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2});
 function startTouch(e){
  if(e.touches.length===1){
   if(pan){cancel(e);return;}
   if(!swallow&&canZoom()&&canPanTouch(e)){
    const p=e.touches[0];pan={id:p.identifier,x:p.clientX,y:p.clientY};swallow=true;cancel(e);
   }
   return;
  }
  if(e.touches.length<2||!canZoom())return;
  cancel(e);if(touch)return;
  const pts=pair(e.touches),d=distance(pts);if(d<1)return;
  pan=null;begin();const c=center(pts),rect=paper.getBoundingClientRect(),z=getZoom();
  touch={ids:pts.map(p=>p.identifier),distance:d,zoom:z,anchor:{x:(c.x-rect.left)/z,y:(c.y-rect.top)/z}};swallow=true;
 }
 area.addEventListener('touchstart',startTouch,{capture:true,passive:false});
 root.addEventListener('touchmove',e=>{
  if(pan&&!touch){
   const p=Array.from(e.touches).find(p=>p.identifier===pan.id);if(!p)return;
   cancel(e);area.scrollLeft+=pan.x-p.clientX;area.scrollTop+=pan.y-p.clientY;
   pan.x=p.clientX;pan.y=p.clientY;return;
  }
  if(!touch)return;cancel(e);
  const pts=touch.ids.map(id=>Array.from(e.touches).find(p=>p.identifier===id));
  if(pts.some(p=>!p))return;const c=center(pts);
  zoomAt(touch.zoom*distance(pts)/touch.distance,c.x,c.y,touch.anchor);
 },{capture:true,passive:false});
 function endTouch(e){
  if(pan&&!Array.from(e.touches).some(p=>p.identifier===pan.id)){cancel(e);pan=null;}
  if(touch&&!touch.ids.every(id=>Array.from(e.touches).some(p=>p.identifier===id))){cancel(e);touch=null;settle();}
  if(!e.touches.length)swallow=false;
 }
 root.addEventListener('touchend',endTouch,{capture:true,passive:false});
 root.addEventListener('touchcancel',endTouch,{capture:true,passive:false});
 // Keep remaining fingers from editing an object after the two-finger gesture.
 for(const type of ['pointerdown','pointermove','pointerup','pointercancel'])area.addEventListener(type,e=>{
  if(e.pointerType==='touch'&&(swallow||(type==='pointerdown'&&canZoom()&&canPanTouch(e)))){cancel(e);e.stopPropagation();}
 },{capture:true});
 function focal(e){
  if(area.contains?.(e.target)&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY))return{x:e.clientX,y:e.clientY};
  const r=area.getBoundingClientRect();return{x:r.left+area.clientWidth/2,y:r.top+area.clientHeight/2};
 }
 root.addEventListener('wheel',e=>{
  if(!e.ctrlKey)return;cancel(e);
  if(!canZoom()||touch||safari)return;
  if(!dirty)begin();const c=focal(e),delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?area.clientHeight:1);
  zoomAt(getZoom()*Math.exp(-Math.max(-100,Math.min(100,delta))*.01),c.x,c.y);
  clearTimeout(timer);timer=setTimeout(settle,180);
 },{capture:true,passive:false});
 root.addEventListener('gesturestart',e=>{
  cancel(e);if(touch||swallow||!canZoom())return;begin();
  const c=focal(e),r=paper.getBoundingClientRect(),z=getZoom();
  safari={zoom:z,scale:e.scale||1,point:c,anchor:{x:(c.x-r.left)/z,y:(c.y-r.top)/z}};
 },{capture:true,passive:false});
 root.addEventListener('gesturechange',e=>{
  cancel(e);if(!safari||touch)return;
  zoomAt(safari.zoom*e.scale/safari.scale,safari.point.x,safari.point.y,safari.anchor);
 },{capture:true,passive:false});
 root.addEventListener('gestureend',e=>{cancel(e);if(safari){safari=null;settle();}},{capture:true,passive:false});
}
export function installBrowserPinchGuard(root){
 // Single-finger scrolling and toolbar actions stay available.
 root.addEventListener('touchmove',e=>{if(e.touches.length>1&&e.cancelable)e.preventDefault();},{capture:true,passive:false});
}
