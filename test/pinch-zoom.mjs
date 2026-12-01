import assert from 'node:assert/strict';
import {installPinchZoom} from '../dist/pinch-zoom.js';
let zoom=1,before=0,finished=0;const handlers={};
const area={scrollLeft:0,scrollTop:0,clientHeight:600,addEventListener(k,f){handlers[k]=f},setPointerCapture(){},releasePointerCapture(){}};
const paper={getBoundingClientRect(){return {left:20-area.scrollLeft,top:30-area.scrollTop}}};
installPinchZoom({area,paper,getZoom:()=>zoom,canZoom:()=>true,beforeZoom:()=>before++,previewZoom:z=>zoom=z,finishZoom:()=>finished++});
function event(type,id,x,y,extra={}){const e={pointerType:'touch',pointerId:id,clientX:x,clientY:y,preventDefault(){this.prevented=true},stopPropagation(){this.stopped=true},...extra};handlers[type](e);return e;}
assert.equal(event('pointerdown',1,100,130).stopped,undefined);
assert.equal(event('pointerdown',2,200,130).stopped,true);assert.equal(before,1);
event('pointermove',2,300,130);assert.equal(zoom,2);
// Initial midpoint (150,130) corresponds to PDF coordinate (130,100).
assert.equal(paper.getBoundingClientRect().left+130*zoom,200);
assert.equal(paper.getBoundingClientRect().top+100*zoom,130);
event('pointermove',2,10000,130);assert.equal(zoom,3);
event('pointermove',2,101,130);assert.equal(zoom,.2);
event('pointercancel',2,101,130);assert.equal(finished,1);
assert.equal(event('pointermove',1,120,130).stopped,true);
event('pointerup',1,120,130);assert.equal(finished,1);
const ordinary=event('wheel',null,150,130,{ctrlKey:false,deltaY:-50,deltaMode:0});assert.equal(ordinary.prevented,undefined);
const pinch=event('wheel',null,150,130,{ctrlKey:true,deltaY:-50,deltaMode:0});assert.equal(pinch.prevented,true);assert.ok(zoom>.2);
await new Promise(r=>setTimeout(r,220));assert.equal(finished,2);
console.log('Pinch: anchor tracking, limits, cancellation, remaining-finger suppression, trackpad and ordinary scroll passed.');
