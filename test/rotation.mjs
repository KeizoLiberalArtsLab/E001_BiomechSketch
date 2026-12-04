import assert from 'node:assert/strict';
import {rotateObject,toWorld,toLocal,flattenLineRotation,bounds,resizeFromCorner,validateAnnotation} from '../dist/drawing.js';
const ctx={font:'14px sans-serif',measureText(t){return{width:t.length*parseFloat(this.font)*.5};}};
const common={id:'test',width:2,color:'#2467c9',dashed:false};
const line={...common,type:'arrow',x1:0,y1:0,x2:100,y2:0};
const rotated=rotateObject(line,Math.PI/2),a=toWorld(rotated,{x:0,y:0},ctx);
assert.ok(Math.abs(a.x-50)<1e-8&&Math.abs(a.y+50)<1e-8);
const flat=flattenLineRotation(rotated,ctx);assert.ok(Math.abs(flat.x2-50)<1e-8&&Math.abs(flat.y2-50)<1e-8);assert.equal(flat.rotationRad,0);
for(const o of [line,{...common,type:'text',x:10,y:20,text:'直接入力のテスト',fontSize:14,textWidth:180},{...common,type:'ellipse',x1:10,y1:20,x2:70,y2:40}]){
 const r=rotateObject(o,.73);assert.ok(validateAnnotation(r));
 const p={x:33,y:27},q=toLocal(r,toWorld(r,p,ctx),ctx);assert.ok(Math.abs(q.x-p.x)<1e-8&&Math.abs(q.y-p.y)<1e-8);
 const b=bounds(r,ctx);assert.ok(b.w>0&&b.h>0);
 if(r.type!=='text'){
  const anchor={x:0,y:0},scaled=resizeFromCorner(r,anchor,{x:100,y:100},{x:200,y:200},ctx);
  const n=toWorld(scaled,{x:p.x*2,y:p.y*2},ctx),old=toWorld(r,p,ctx);assert.ok(Math.abs(n.x-old.x*2)<1e-8&&Math.abs(n.y-old.y*2)<1e-8);
 }
 assert.ok(validateAnnotation(rotateObject(r,Math.PI*10)));
}
assert.equal(line.rotationRad,undefined);
console.log('Rotation passed: normalized angles, inverse hit mapping, endpoint editing, text/ellipse bounds, resizing after rotation.');
