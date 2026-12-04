import {translate,validateAnnotation} from './drawing.js?v=20261204-copy-paste';

// App-local object clipboard: no OS clipboard permission or persistent storage.
export class AnnotationClipboard{
 constructor(makeId=()=>crypto.randomUUID()){this.makeId=makeId;this.object=null;this.pasteCount=0;this.eventToken=null;}
 copy(object){
  if(!validateAnnotation(object))return false;
  this.object=structuredClone(object);this.pasteCount=0;this.eventToken=null;return true;
 }
 paste(){
  if(!this.object)return null;
  const offset=15*(this.pasteCount+1),object=translate(this.object,offset,offset);
  object.id=this.makeId();this.pasteCount++;return object;
 }
}
export function handleAnnotationClipboardShortcut(event,actions){
 const target=event.target,key=event.key.toLowerCase();
 if(event.isComposing||event.altKey||event.shiftKey||!(event.ctrlKey||event.metaKey)||!['c','v'].includes(key))return false;
 if(['INPUT','TEXTAREA','SELECT'].includes(target?.tagName)||target?.isContentEditable||target?.closest?.('[contenteditable]:not([contenteditable="false"])'))return false;
 if(!actions.canEdit())return false;
 if(key==='c'){
  if(actions.hasTextSelection()||!actions.clipboard.copy(actions.getSelected()))return false;
  event.preventDefault();actions.onCopy();return true;
 }
 const object=actions.clipboard.paste();if(!object)return false;
 event.preventDefault();actions.insert(object);return true;
}

// Native Copy/Paste events also cover browser Edit-menu and accessibility actions.
// Only an opaque marker reaches the OS clipboard; object contents remain in this tab.
export function handleAnnotationClipboardEvent(event,actions){
 const target=event.target;
 if(!event.clipboardData||!actions.canEdit()||['INPUT','TEXTAREA','SELECT'].includes(target?.tagName)||target?.isContentEditable||target?.closest?.('[contenteditable]:not([contenteditable="false"])'))return false;
 if(event.type==='copy'){
  if(actions.hasTextSelection()||!actions.clipboard.copy(actions.getSelected()))return false;
  const token='BiomechSketchObject:'+actions.clipboard.makeId();
  event.clipboardData.setData('text/plain',token);actions.clipboard.eventToken=token;
  event.preventDefault();actions.onCopy();return true;
 }
 if(event.type!=='paste'||!actions.clipboard.eventToken||event.clipboardData.getData('text/plain')!==actions.clipboard.eventToken)return false;
 const object=actions.clipboard.paste();if(!object)return false;
 event.preventDefault();actions.insert(object);return true;
}
