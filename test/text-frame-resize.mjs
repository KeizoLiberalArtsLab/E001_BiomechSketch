import assert from 'node:assert/strict';
import {resizeFromCorner,frameBounds,unrotatedBounds,toWorld,hit,textLines,validateAnnotation,objectCenter} from '../dist/drawing.js';
const ctx={font:'',measureText(t){return {width:[...t].length*parseFloat(this.font)*.6};}};
const base={id:'text',type:'text',x:100,y:80,text:'文字サイズを保ったまま枠幅を変えるための長い文章です。\n改行は保持されます。',fontSize:18,textWidth:240,width:2.4,color:'#2467c9',dashed:false};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
for(const angle of [0,.73,Math.PI/2,-1.1,Math.PI])for(const left of [false,true])for(const bottom of [false,true]){
 const o={...base,rotationRad:angle},original=structuredClone(o),b=frameBounds(o,ctx);
 const corner=toWorld(o,{x:o.x+(left?0:o.textWidth),y:o.y+(bottom?b.h:0)},ctx);
 const anchor=toWorld(o,{x:o.x+(left?o.textWidth:0),y:o.y+(bottom?0:b.h)},ctx);
 const c=Math.cos(angle),s=Math.sin(angle),direction=left?-1:1;
 for(const delta of [-120,140]){
  const pointer={x:corner.x+c*direction*delta-s*65,y:corner.y+s*direction*delta+c*65};
  const n=resizeFromCorner(o,anchor,corner,pointer,ctx);
  near(n.textWidth,o.textWidth+delta);assert.equal(n.fontSize,o.fontSize);assert.equal(n.width,o.width);assert.equal(n.text,o.text);assert.equal(n.rotationRad,o.rotationRad);assert.ok(validateAnnotation(n));
  const oldFixed=toWorld(o,{x:o.x+(left?o.textWidth:0),y:o.y},ctx);
  const newFixed=toWorld(n,{x:n.x+(left?n.textWidth:0),y:n.y},ctx);
  near(oldFixed.x,newFixed.x);near(oldFixed.y,newFixed.y);
  if(delta<0)assert.ok(textLines(ctx,n).length>textLines(ctx,o).length);
 }
 const vertical=resizeFromCorner(o,anchor,corner,{x:corner.x-s*100,y:corner.y+c*100},ctx);
 near(vertical.textWidth,o.textWidth);near(vertical.x,o.x);near(vertical.y,o.y);assert.equal(vertical.fontSize,o.fontSize);
 const min=resizeFromCorner(o,anchor,corner,{x:corner.x-c*direction*10000,y:corner.y-s*direction*10000},ctx);
 near(min.textWidth,20);assert.equal(min.fontSize,o.fontSize);assert.ok(validateAnnotation(min));assert.deepEqual(o,original);
}
const short={...base,text:'短い文字',fontSize:14,textWidth:240};
near(unrotatedBounds(short,ctx).w,4*14*.6);near(frameBounds(short,ctx).w,240);
near(objectCenter(short,ctx).x,100+4*14*.6/2); // Legacy rotation pivot is preserved.
assert.ok(hit(short,{x:330,y:85},ctx));
const rotated={...short,rotationRad:.73};assert.ok(hit(rotated,toWorld(rotated,{x:330,y:85},ctx),ctx));
const roundtrip=JSON.parse(JSON.stringify(resizeFromCorner(base,{x:100,y:80},{x:340,y:80},{x:220,y:80},ctx)));
assert.ok(validateAnnotation(roundtrip));assert.equal(roundtrip.fontSize,18);assert.equal(roundtrip.textWidth,120);
console.log('Text frames passed: 4 corners, rotated opposite-edge anchoring, fixed font/stroke, reflow, vertical-only drag, minimum width, hit area and saved-data validation.');
