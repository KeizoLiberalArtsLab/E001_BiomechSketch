import assert from 'node:assert/strict';
import {clickMomentRadius,unrotatedBounds,validateAnnotation} from '../dist/drawing.js';
for(const width of [1,2.5,8]){
 const o={id:'click',type:'moment',x:100,y:100,r:clickMomentRadius(width),angle:0,sweep:180,clockwise:false,color:'#d33d46',width};
 const b=unrotatedBounds(o);assert.ok(Math.abs(b.w-100)<1e-9);assert.ok(Math.abs(b.h-100)<1e-9);assert.ok(validateAnnotation(o));
}
console.log('Click moment: 100×100 paper bounds across stroke widths passed.');
