import assert from 'node:assert/strict';
import {AnnotationClipboard,handleAnnotationClipboardShortcut,handleAnnotationClipboardEvent} from '../dist/clipboard.js';
const base={id:'original',color:'#2467c9',width:2.4,dashed:true,rotationRad:.73};
const objects=[
 {...base,type:'arrow',x1:10,y1:20,x2:90,y2:40},
 {...base,type:'line',x1:10,y1:20,x2:90,y2:40},
 {...base,type:'dimension',x1:10,y1:20,x2:90,y2:40},
 {...base,type:'rect',x1:10,y1:20,x2:90,y2:40},
 {...base,type:'ellipse',x1:10,y1:20,x2:90,y2:40},
 {...base,type:'moment',x:30,y:40,r:25,angle:1,sweep:180,clockwise:false},
 {...base,type:'pen',points:[{x:10,y:20},{x:90,y:40}]},
 {...base,type:'text',x:30,y:40,text:'日本語\n文字列',fontSize:14,textWidth:106}
];
let serial=0;
for(const original of objects){
 const clipboard=new AnnotationClipboard(()=>`copy-${++serial}`),before=structuredClone(original);
 assert.equal(clipboard.paste(),null);assert.equal(clipboard.copy(original),true);
 const a=clipboard.paste(),b=clipboard.paste();assert.notEqual(a.id,b.id);assert.notEqual(a.id,original.id);assert.deepEqual(original,before);
 assert.equal(a.rotationRad,original.rotationRad);assert.equal(a.color,original.color);assert.equal(a.width,original.width);assert.equal(a.dashed,true);
 if(original.points){assert.equal(a.points[0].x,25);assert.equal(b.points[0].y,50);a.points[0].x=1000;assert.equal(original.points[0].x,10);}
 else if(original.type==='text'||original.type==='moment'){assert.equal(a.x,45);assert.equal(b.y,70);}
 else{assert.equal(a.x1,25);assert.equal(b.y1,50);}
 if(original.type==='text'){assert.equal(a.textWidth,106);assert.equal(a.fontSize,14);assert.equal(a.text,original.text);}
 clipboard.copy(original);assert.deepEqual({...clipboard.paste(),id:original.id},{...a,id:original.id,...(original.points?{points:[{x:25,y:35},{x:105,y:55}]}:{})});
}
// Editing the original after Copy must not alter what gets pasted.
const clipboard=new AnnotationClipboard(()=>`copy-${++serial}`),original=structuredClone(objects.at(-1));clipboard.copy(original);original.text='変更後';assert.equal(clipboard.paste().text,'日本語\n文字列');
let selected=objects[0],editable=true,textSelected=false,notices=0;
const pages=[[],[]];let page=0;
const actions={clipboard:new AnnotationClipboard(()=>`key-${++serial}`),getSelected:()=>selected,canEdit:()=>editable,hasTextSelection:()=>textSelected,onCopy:()=>notices++,insert:o=>pages[page].push(o)};
function keyEvent(key,extra={}){return{key,ctrlKey:true,metaKey:false,altKey:false,shiftKey:false,isComposing:false,target:{tagName:'CANVAS'},preventDefault(){this.prevented=true;},...extra};}
for(const useMeta of [false,true]){
 const c=keyEvent('c',{ctrlKey:!useMeta,metaKey:useMeta});assert.equal(handleAnnotationClipboardShortcut(c,actions),true);assert.ok(c.prevented);
 page=1;const v=keyEvent('v',{ctrlKey:!useMeta,metaKey:useMeta});assert.equal(handleAnnotationClipboardShortcut(v,actions),true);assert.ok(v.prevented);assert.equal(pages[0].length,0);
}
assert.equal(pages[1].length,2);assert.equal(notices,2);
const emptyActions={...actions,clipboard:new AnnotationClipboard()};const empty=keyEvent('v');assert.equal(handleAnnotationClipboardShortcut(empty,emptyActions),false);assert.equal(empty.prevented,undefined);
for(const extra of [{target:{tagName:'TEXTAREA'}},{target:{tagName:'INPUT'}},{target:{tagName:'SELECT'}},{target:{tagName:'DIV',isContentEditable:true}},{isComposing:true},{shiftKey:true},{altKey:true},{ctrlKey:false}]){
 for(const key of ['c','v']){const e=keyEvent(key,extra);assert.equal(handleAnnotationClipboardShortcut(e,actions),false);assert.equal(e.prevented,undefined);}
}
textSelected=true;assert.equal(handleAnnotationClipboardShortcut(keyEvent('c'),actions),false);textSelected=false;
editable=false;assert.equal(handleAnnotationClipboardShortcut(keyEvent('v'),actions),false);editable=true;
selected=null;assert.equal(handleAnnotationClipboardShortcut(keyEvent('c'),actions),false);
assert.equal(handleAnnotationClipboardShortcut(keyEvent('z'),actions),false);
console.log('Clipboard passed: immutable snapshots, all drawing types, unique IDs, repeated paste, Ctrl/Meta shortcuts, cross-page insert and native text-editing guards.');

const data=new Map();selected=objects[0];page=0;
function nativeEvent(type,target={tagName:'CANVAS'}){return{type,target,clipboardData:{setData:(k,v)=>data.set(k,v),getData:k=>data.get(k)||''},preventDefault(){this.prevented=true;}};}
assert.equal(handleAnnotationClipboardEvent(nativeEvent('copy'),actions),true);
assert.ok(data.get('text/plain').startsWith('BiomechSketchObject:'));assert.ok(!data.get('text/plain').includes('2467c9'));
assert.equal(handleAnnotationClipboardEvent(nativeEvent('paste'),actions),true);assert.equal(pages[0].length,1);
data.set('text/plain','Unrelated clipboard text');assert.equal(handleAnnotationClipboardEvent(nativeEvent('paste'),actions),false);
assert.equal(handleAnnotationClipboardEvent(nativeEvent('copy',{tagName:'TEXTAREA'}),actions),false);
console.log('Native clipboard-event fallback passed: opaque marker, local object only, no unrelated text interception.');
