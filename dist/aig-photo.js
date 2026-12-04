export const MAX_PHOTO_BYTES = 25 * 1024 * 1024;
export async function photoFormat(file) {
  const b = new Uint8Array(await file.slice(0,128).arrayBuffer());
  const str = (a,z) => String.fromCharCode(...b.slice(a,z));
  if(b[0]===255 && b[1]===216 && b[2]===255) return 'jpeg';
  if([137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v)) return 'png';
  if(str(0,4)==='RIFF' && str(8,12)==='WEBP') return 'webp';
  if(str(4,8)==='ftyp') {
    const brands=[str(8,12)]; for(let i=16;i+4<=b.length;i+=4) brands.push(str(i,i+4));
    if(brands.some(v=>['heic','heix','hevc','hevx','heim','heis','hevm','hevs'].includes(v))) return 'heic';
    if(brands.some(v=>['mif1','msf1'].includes(v)) && !brands.some(v=>['avif','avis'].includes(v))) return 'heif';
  }
  return null;
}
export function previewSize(width,height) {
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<1||height<1||width*height>80000000) throw Error('写真の画素数が大きすぎるか、画像を読み取れません。8000万画素以内にしてください。');
  const scale=Math.min(1,1600/Math.max(width,height));
  return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};
}
export async function photoPage(file) {
  if(!file.size||file.size>MAX_PHOTO_BYTES) throw Error('写真は1枚25MB以内にしてください。');
  const format=await photoFormat(file);
  if(!format) throw Error('JPEG・PNG・WebP・HEIC/HEIFの写真を選んでください。');
  const mime={jpeg:'image/jpeg',png:'image/png',webp:'image/webp',heic:'image/heic',heif:'image/heif'}[format];
  const safeBlob=new Blob([file],{type:mime});
  let bitmap;
  try {
    try { bitmap=await createImageBitmap(safeBlob,{imageOrientation:'from-image'}); }
    catch(error) {
      if(!['heic','heif'].includes(format)) throw error;
      const {heicTo}=await import('./vendor/aig-heic/heic-to.js');
      bitmap=await heicTo({blob:safeBlob,type:'bitmap'});
    }
    const {width,height}=previewSize(bitmap.width,bitmap.height);
    const canvas=document.createElement('canvas'); canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d'); ctx.fillStyle='white'; ctx.fillRect(0,0,width,height);ctx.drawImage(bitmap,0,0,width,height);
    const source=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('写真の画像を作れませんでした。')),'image/png'));
    canvas.width=canvas.height=1;
    return {source,width,height,masks:[],reviewed:false};
  } catch(error) {
    if(error instanceof Error && error.message.includes('8000万画素')) throw error;
    throw Error('写真を読み込めませんでした。破損や形式を確認してください。開けないHEIC/HEIFは、端末でJPEG・PNGへ書き出してから選んでください。');
  } finally { bitmap?.close(); }
}
