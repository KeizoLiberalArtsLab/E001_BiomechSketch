export const TAU=Math.PI*2;
// Size uses the same paper coordinates as the other annotations (pixels at 100%).
export function clickMomentRadius(width,size=100){
 let lo=2,hi=size/2;for(let i=0;i<50;i++){const r=(lo+hi)/2,extent=r+Math.min(r*.55,Math.max(width*4,r*.28))+width;if(extent*2>size)hi=r;else lo=r;}return(lo+hi)/2;
}
export function wrapLines(ctx,text,width){
 const lines=[];for(const paragraph of text.split('\n')){let line='';for(const ch of paragraph){if(line&&ctx.measureText(line+ch).width>width){lines.push(line);line='';}line+=ch;}lines.push(line);}return lines;
}
export function textLines(ctx,o){ctx.font=`${o.fontSize}px sans-serif`;return wrapLines(ctx,o.text,o.textWidth);}
function dimensionSegments(o){
 const angle=Math.atan2(o.y2-o.y1,o.x2-o.x1),half=Math.max(6,o.width*2),nx=-Math.sin(angle)*half,ny=Math.cos(angle)*half;
 return[[{x:o.x1,y:o.y1},{x:o.x2,y:o.y2}],[{x:o.x1+nx,y:o.y1+ny},{x:o.x1-nx,y:o.y1-ny}],[{x:o.x2+nx,y:o.y2+ny},{x:o.x2-nx,y:o.y2-ny}]];
}
export function unrotatedBounds(o,ctx){
 if(o.type==='dimension'){const pts=dimensionSegments(o).flat(),xs=pts.map(p=>p.x),ys=pts.map(p=>p.y),pad=o.width/2+1;return{x:Math.min(...xs)-pad,y:Math.min(...ys)-pad,w:Math.max(...xs)-Math.min(...xs)+2*pad,h:Math.max(...ys)-Math.min(...ys)+2*pad};}
 if(o.type==='pen'){const xs=o.points.map(p=>p.x),ys=o.points.map(p=>p.y);return {x:Math.min(...xs)-o.width,y:Math.min(...ys)-o.width,w:Math.max(...xs)-Math.min(...xs)+2*o.width,h:Math.max(...ys)-Math.min(...ys)+2*o.width};}
 if(o.type==='moment'){const extent=o.r+Math.min(o.r*.55,Math.max(o.width*4,o.r*.28))+o.width;return{x:o.x-extent,y:o.y-extent,w:extent*2,h:extent*2};}
 if(o.type==='text'){const lines=textLines(ctx,o);return{x:o.x,y:o.y,w:Math.max(20,...lines.map(l=>ctx.measureText(l).width)),h:lines.length*o.fontSize*1.4};}
 const pad=o.type==='arrow'?Math.max(12,2*Math.max(9,o.width*4)*Math.sin(.43)+o.width/2):3;return{x:Math.min(o.x1,o.x2)-pad,y:Math.min(o.y1,o.y2)-pad,w:Math.abs(o.x2-o.x1)+pad*2,h:Math.abs(o.y2-o.y1)+pad*2};
}
// Text frame width is independent of its glyph bounds. Keep the glyph-based
// rotation centre unchanged so existing saved, rotated text does not move.
export function frameBounds(o,ctx){
 const b=unrotatedBounds(o,ctx);if(o.type==='text')b.w=o.textWidth;return b;
}
export function objectCenter(o,ctx){const b=unrotatedBounds(o,ctx);return{x:b.x+b.w/2,y:b.y+b.h/2};}
export function rotatePoint(p,center,angle){const c=Math.cos(angle),s=Math.sin(angle),x=p.x-center.x,y=p.y-center.y;return{x:center.x+x*c-y*s,y:center.y+x*s+y*c};}
export function toWorld(o,p,ctx){return rotatePoint(p,objectCenter(o,ctx),o.rotationRad||0);}
export function toLocal(o,p,ctx){return rotatePoint(p,objectCenter(o,ctx),-(o.rotationRad||0));}
export function rotateObject(o,delta){const n=structuredClone(o),a=(o.rotationRad||0)+delta;n.rotationRad=Math.atan2(Math.sin(a),Math.cos(a));return n;}
export function bounds(o,ctx){
 const b=unrotatedBounds(o,ctx);if(!o.rotationRad)return b;
 const pts=[{x:b.x,y:b.y},{x:b.x+b.w,y:b.y},{x:b.x+b.w,y:b.y+b.h},{x:b.x,y:b.y+b.h}].map(p=>toWorld(o,p,ctx));
 const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);return{x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)};
}
export function flattenLineRotation(o,ctx){const n=structuredClone(o),a=toWorld(o,{x:o.x1,y:o.y1},ctx),b=toWorld(o,{x:o.x2,y:o.y2},ctx);n.x1=a.x;n.y1=a.y;n.x2=b.x;n.y2=b.y;n.rotationRad=0;return n;}
function head(ctx,x,y,angle,size){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-size*Math.cos(angle-.43),y-size*Math.sin(angle-.43));ctx.lineTo(x-size*Math.cos(angle+.43),y-size*Math.sin(angle+.43));ctx.closePath();ctx.fill();}
export function drawObject(ctx,o){
 ctx.save();ctx.globalAlpha=0.9;if(o.rotationRad){const center=objectCenter(o,ctx);ctx.translate(center.x,center.y);ctx.rotate(o.rotationRad);ctx.translate(-center.x,-center.y);}ctx.strokeStyle=o.color;ctx.fillStyle=o.color;ctx.lineWidth=o.width;ctx.lineCap='round';ctx.lineJoin='round';ctx.setLineDash(o.dashed?[o.width*3,o.width*2]:[]);
 if(o.type==='pen'){ctx.beginPath();if(o.points.length===1){ctx.arc(o.points[0].x,o.points[0].y,o.width/2,0,TAU);ctx.fill();}else{o.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();}}
 else if(o.type==='dimension'){const segments=dimensionSegments(o);ctx.lineCap='butt';ctx.beginPath();ctx.moveTo(segments[0][0].x,segments[0][0].y);ctx.lineTo(segments[0][1].x,segments[0][1].y);ctx.stroke();ctx.setLineDash([]);ctx.beginPath();for(const [a,b]of segments.slice(1)){ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);}ctx.stroke();}
 else if(o.type==='line'||o.type==='arrow'){
  const angle=Math.atan2(o.y2-o.y1,o.x2-o.x1),length=Math.hypot(o.x2-o.x1,o.y2-o.y1);
  const size=2*Math.min(length*.75,Math.max(9,o.width*4));
  // End the shaft inside the head: a round cap at the tip would blunt it.
  const inset=o.type==='arrow'?Math.min(length,Math.max(0,size*Math.cos(.43)-.5)):0;
  if(o.type==='arrow')ctx.lineCap='butt';
  ctx.beginPath();ctx.moveTo(o.x1,o.y1);ctx.lineTo(o.x2-inset*Math.cos(angle),o.y2-inset*Math.sin(angle));ctx.stroke();ctx.setLineDash([]);
  if(o.type==='arrow')head(ctx,o.x2,o.y2,angle,size);
 }else if(o.type==='moment'){
  const sign=o.clockwise?1:-1,delta=o.sweep*Math.PI/180*sign,end=o.angle+delta;
  const band=Math.min(o.r*.55,Math.max(o.width*4,o.r*.28));
  const headAngle=Math.min(Math.abs(delta)*.35,band*1.4/o.r),base=end-sign*headAngle;
  const outer=o.r+band/2,inner=o.r-band/2;
  const point=(r,a)=>[o.x+r*Math.cos(a),o.y+r*Math.sin(a)];
  // One closed outline with no fill: the PDF remains visible through the body
  // and the arrowhead. Reverse the inner arc to close the curved shaft.
  ctx.lineJoin='miter';ctx.miterLimit=10;ctx.lineCap='butt';ctx.beginPath();
  ctx.moveTo(...point(outer,o.angle));ctx.arc(o.x,o.y,outer,o.angle,base,!o.clockwise);
  ctx.lineTo(...point(o.r+band,base));ctx.lineTo(...point(o.r,end));
  ctx.lineTo(...point(o.r-band,base));ctx.lineTo(...point(inner,base));
  ctx.arc(o.x,o.y,inner,base,o.angle,o.clockwise);ctx.closePath();ctx.stroke();
 }else if(o.type==='ellipse'){
  ctx.beginPath();ctx.ellipse((o.x1+o.x2)/2,(o.y1+o.y2)/2,Math.max(.1,Math.abs(o.x2-o.x1)/2),Math.max(.1,Math.abs(o.y2-o.y1)/2),0,0,TAU);ctx.stroke();
 }else if(o.type==='rect'){ctx.strokeRect(o.x1,o.y1,o.x2-o.x1,o.y2-o.y1);}
 else if(o.type==='text'){ctx.setLineDash([]);const lines=textLines(ctx,o);ctx.textBaseline='top';lines.forEach((line,i)=>ctx.fillText(line,o.x,o.y+i*o.fontSize*1.4));}
 ctx.restore();
}
export function translate(o,dx,dy){const n=structuredClone(o);if(n.points)n.points=n.points.map(p=>({x:p.x+dx,y:p.y+dy}));else if(n.type==='text'||n.type==='moment'){n.x+=dx;n.y+=dy;}else{n.x1+=dx;n.x2+=dx;n.y1+=dy;n.y2+=dy;}return n;}
export function hit(o,p,ctx){p=toLocal(o,p,ctx);const b=frameBounds(o,ctx);if(p.x<b.x-5||p.y<b.y-5||p.x>b.x+b.w+5||p.y>b.y+b.h+5)return false;if(o.type==='line'||o.type==='arrow'){const dx=o.x2-o.x1,dy=o.y2-o.y1,len=dx*dx+dy*dy,t=Math.max(0,Math.min(1,((p.x-o.x1)*dx+(p.y-o.y1)*dy)/(len||1)));return Math.hypot(p.x-o.x1-t*dx,p.y-o.y1-t*dy)<Math.max(8,o.width*2);}return true;}
export function validateAnnotation(o){
 if(!o||typeof o.id!=='string'||o.id.length>100||!o.id||!['pen','arrow','line','dimension','moment','text','ellipse','rect'].includes(o.type)||!/^#[0-9a-f]{6}$/i.test(o.color)||!Number.isFinite(o.width)||o.width<.5||o.width>20)return false;
 const num=x=>Number.isFinite(x)&&Math.abs(x)<1e6;
 if(o.rotationRad!==undefined&&(!Number.isFinite(o.rotationRad)||Math.abs(o.rotationRad)>Math.PI+1e-8))return false;
 if(o.type==='pen')return Array.isArray(o.points)&&o.points.length>0&&o.points.length<=50000&&o.points.every(p=>num(p.x)&&num(p.y));
 if(o.type==='text')return num(o.x)&&num(o.y)&&typeof o.text==='string'&&o.text.length<=10000&&num(o.fontSize)&&o.fontSize>=6&&o.fontSize<=80&&num(o.textWidth)&&o.textWidth>=20;
 if(o.type==='moment')return num(o.x)&&num(o.y)&&num(o.r)&&o.r>=2&&num(o.angle)&&num(o.sweep)&&o.sweep>=30&&o.sweep<=330&&typeof o.clockwise==='boolean';
 return ['x1','x2','y1','y2'].every(k=>num(o[k]));
}

// Text handles change only frame width. Vertical motion does not change font size;
// wrapping determines height. Preserve the opposite horizontal edge in world space.
export function resizeTextFrame(o,anchor,corner,pointer,ctx){
 const angle=o.rotationRad||0,c=Math.cos(angle),s=Math.sin(angle);
 const side=(corner.x-anchor.x)*c+(corner.y-anchor.y)*s<0?-1:1;
 const delta=(pointer.x-corner.x)*c+(pointer.y-corner.y)*s;
 const n=structuredClone(o);n.textWidth=Math.max(20,Math.min(999999,o.textWidth+side*delta));
 const top=angle?toWorld(o,{x:o.x,y:o.y},ctx):{x:o.x,y:o.y};
 const shift=side<0?o.textWidth-n.textWidth:0;
 const target={x:top.x+c*shift,y:top.y+s*shift};
 if(angle){
  const center=objectCenter(n,ctx),dx=center.x-n.x,dy=center.y-n.y;
  n.x=target.x-dx+c*dx-s*dy;n.y=target.y-dy+s*dx+c*dy;
 }else{n.x=target.x;n.y=target.y;}
 return n;
}
// Other drawings keep their existing proportional resizing behavior.
export function resizeFromCorner(o,anchor,corner,pointer,ctx){
 if(o.type==='text')return resizeTextFrame(o,anchor,corner,pointer,ctx);
 const vx=corner.x-anchor.x,vy=corner.y-anchor.y;
 let factor=((pointer.x-anchor.x)*vx+(pointer.y-anchor.y)*vy)/(vx*vx+vy*vy||1);
 let min=Math.max(.05,.5/o.width),max=Math.min(20,20/o.width);
 if(o.type==='moment')min=Math.max(min,2/o.r);
 factor=Math.max(min,Math.min(max,factor));
 const n=structuredClone(o),x=v=>anchor.x+(v-anchor.x)*factor,y=v=>anchor.y+(v-anchor.y)*factor;
 n.width=o.width*factor;
 if(o.type==='pen')n.points=o.points.map(p=>({x:x(p.x),y:y(p.y)}));
 else if(o.type==='moment'){n.x=x(o.x);n.y=y(o.y);n.r=o.r*factor;}
 else{n.x1=x(o.x1);n.y1=y(o.y1);n.x2=x(o.x2);n.y2=y(o.y2);}
 return n;
}
