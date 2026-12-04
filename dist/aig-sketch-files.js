export const SKETCH_ACCEPT='.pdf,.jpg,.jpeg,.png,.webp,.heic,.heif,application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif';
export const validToken=token=>typeof token==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(token);
export function validateBatch(files){
 if(!Array.isArray(files)||!files.length||files.length>50||files.some(f=>!(f instanceof Blob))||files.reduce((n,f)=>n+f.size,0)>100*1024*1024)throw Error('50ファイル・合計100MB以内で選んでください。');
}
export function sourceKind(files){
 validateBatch(files);
 if(files.length===1&&files[0].name?.toLowerCase().endsWith('.biomech.json'))return 'project';
 if(files.length===1&&files[0].name?.toLowerCase().endsWith('.pdf'))return 'pdf';
 if(files.some(f=>/\.(pdf|json)$/i.test(f.name??'')))throw Error('写真は複数選択できます。PDF・編集データは1ファイルずつ開いてください。');
 return 'photos';
}
export async function photosToPDF(files,{PDFDocument,photoPage,onProgress=()=>{},signal}={}){
 validateBatch(files);const pdf=await PDFDocument.create();let pixels=0;
 for(let i=0;i<files.length;i++){
  if(signal?.aborted)throw new DOMException('中止しました。','AbortError');
  onProgress(i+1,files.length);const source=await photoPage(files[i]);
  if(signal?.aborted)throw new DOMException('中止しました。','AbortError');
  pixels+=source.width*source.height;if(pixels>60000000)throw Error('写真が多すぎます。何回かに分けて開いてください。');
  const image=await pdf.embedPng(await source.source.arrayBuffer());
  const width=source.width*.5,height=source.height*.5;
  pdf.addPage([width,height]).drawImage(image,{x:0,y:0,width,height});
 }
 const bytes=await pdf.save();if(bytes.length>50*1024*1024)throw Error('変換したPDFが50MBを超えました。写真を分けてください。');
 return new File([bytes],'写真の答案.pdf',{type:'application/pdf'});
}
