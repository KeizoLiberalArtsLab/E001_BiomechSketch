import assert from 'node:assert/strict';
import {imageToPDFMatrix} from '../dist/pdf-export.js';
for(const [t,w,h]of [[[1,0,0,-1,-20,640],800,600],[[0,1,1,0,-30,-20],600,800],[[-1,0,0,1,820,-30],800,600],[[0,-1,-1,0,630,820],600,800]]){
 const m=imageToPDFMatrix(t,w,h);
 for(const [u,v]of [[0,0],[1,0],[0,1],[1,1]]){
  const x=m[0]*u+m[2]*v+m[4],y=m[1]*u+m[3]*v+m[5];
  assert.ok(Math.abs(t[0]*x+t[2]*y+t[4]-w*u)<1e-8);
  assert.ok(Math.abs(t[1]*x+t[3]*y+t[5]-h*(1-v))<1e-8);
 }
}
console.log('Annotation mapping: passed (4 rotations and crop origins).');
