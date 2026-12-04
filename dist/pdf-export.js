import {drawObject} from './drawing.js?v=20261204-text-frame-width';
export function imageToPDFMatrix(transform,width,height){
 const [a,b,c,d,e,f]=transform,det=a*d-b*c;
 if(Math.abs(det)<1e-10)throw Error('PDFの座標変換に失敗しました。');
 const A=d/det,B=-b/det,C=-c/det,D=a/det,E=(c*f-d*e)/det,F=(b*e-a*f)/det;
 return [A*width,B*width,-C*height,-D*height,C*height+E,D*height+F];
}
export async function exportAnnotatedPDF(bytes,annotations,pdfjsDoc,lib,progress=()=>{}){
 const doc=await lib.PDFDocument.load(bytes.slice());const pages=doc.getPages();
 for(let i=0;i<pages.length;i++){
  progress(i+1,pages.length);if(!annotations[i]?.length)continue;
  const source=await pdfjsDoc.getPage(i+1),view=source.getViewport({scale:1});
  const scale=2.5,canvas=document.createElement('canvas');canvas.width=Math.ceil(view.width*scale);canvas.height=Math.ceil(view.height*scale);const ctx=canvas.getContext('2d');ctx.scale(canvas.width/view.width,canvas.height/view.height);
  for(const o of annotations[i])drawObject(ctx,o);
  const png=await doc.embedPng(canvas.toDataURL('image/png'));const key=pages[i].node.newXObject('Annotations',png.ref);const m=imageToPDFMatrix(view.transform,view.width,view.height);
  pages[i].pushOperators(lib.pushGraphicsState(),lib.concatTransformationMatrix(...m),lib.drawObject(key),lib.popGraphicsState());canvas.width=canvas.height=1;
 }
 return doc.save();
}
