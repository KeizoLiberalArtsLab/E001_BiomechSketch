import assert from 'node:assert/strict';
import {resizeFromCorner,validateAnnotation} from '../dist/drawing.js';
const common={id:'test',width:2,color:'#2467c9',dashed:false};
const objects=[
 {type:'arrow',x1:10,y1:20,x2:40,y2:50},
 {type:'line',x1:10,y1:20,x2:40,y2:50},
 {type:'dimension',x1:10,y1:20,x2:40,y2:50},
 {type:'rect',x1:10,y1:20,x2:40,y2:50},
 {type:'ellipse',x1:10,y1:20,x2:40,y2:50},
 {type:'moment',x:30,y:40,r:20,angle:1,sweep:180,clockwise:false},
 {type:'pen',points:[{x:10,y:20},{x:40,y:50}]},
 {type:'text',x:10,y:20,text:'日本語\n改行',fontSize:14,textWidth:180}
].map(o=>({...common,...o}));
for(const o of objects){
 const before=structuredClone(o),n=resizeFromCorner(o,{x:0,y:0},{x:100,y:100},{x:200,y:200});
 assert.deepEqual(o,before);assert.equal(n.id,o.id);assert.equal(n.width,4);assert.ok(validateAnnotation(n));
 if(o.type==='moment'){assert.equal(n.r,40);assert.equal(n.x,60);assert.equal(n.angle,o.angle);assert.equal(n.clockwise,false);}
 else if(o.type==='text'){assert.equal(n.fontSize,28);assert.equal(n.textWidth,360);assert.equal(n.text,o.text);}
 else if(o.type==='pen')assert.deepEqual(n.points,[{x:20,y:40},{x:80,y:100}]);
 else{assert.equal(n.x1,20);assert.equal(n.y2,100);}
 for(const p of [{x:-100,y:-100},{x:10000,y:10000}])assert.ok(validateAnnotation(resizeFromCorner(o,{x:0,y:0},{x:100,y:100},p)));
}
const n=resizeFromCorner(objects[0],{x:50,y:50},{x:100,y:100},{x:150,y:150});assert.equal(n.x1,-30);assert.equal(n.y1,-10);
console.log('Corner resizing passed: all eight object types, fixed opposite anchor, limits, immutable originals.');
