from pathlib import Path
import re,json,base64,sys,zipfile
root=Path(sys.argv[1]); out=Path(sys.argv[2]); d=root/'dist'
def read(p):return (d/p).read_text()
def safe(s):return s.replace('</script','<\\/script')
assets={}
for folder in ['cmaps','standard_fonts','wasm']:
 for p in (d/'vendor/pdfjs-dist'/folder).iterdir():
  if p.is_file() and not p.name.startswith('LICENSE'): assets[folder+'/'+p.name]=base64.b64encode(p.read_bytes()).decode()
worker=read('vendor/pdfjs-dist/build/pdf.worker.mjs')
pdf=read('vendor/pdfjs-dist/build/pdf.mjs')
pdf=re.sub(r'export \{[^}]+\};', 'return {getDocument,GlobalWorkerOptions};',pdf)
bootstrap='''const embeddedAssets=ASSETS;
function asset(name){const s=embeddedAssets[name];if(!s)throw Error('Missing PDF resource: '+name);return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
class EmbeddedCMap{async fetch({name}){return {cMapData:asset('cmaps/'+name+'.bcmap'),isCompressed:true};}}
class EmbeddedFont{async fetch({filename}){return asset('standard_fonts/'+filename);}}
class EmbeddedWasm{async fetch({filename}){return asset('wasm/'+filename);}}
const workerURL=URL.createObjectURL(new Blob([WORKER],{type:'text/javascript'}));
pdfjs.GlobalWorkerOptions.workerPort=new Worker(workerURL,{type:'module'});
'''.replace('ASSETS',json.dumps(assets)).replace('WORKER',json.dumps(worker))
app=read('app.js');app=re.sub(r'^import .*\n','',app,flags=re.M)
app=re.sub(r'^pdfjs.GlobalWorkerOptions.workerSrc=.*\n','',app,flags=re.M)
app=re.sub(r"(?:cMapUrl|standardFontDataUrl|wasmUrl):new URL\([^)]*\)\.href,",'',app)
app=app.replace('isEvalSupported:false','isEvalSupported:false,useWorkerFetch:false,CMapReaderFactory:EmbeddedCMap,StandardFontDataFactory:EmbeddedFont,WasmFactory:EmbeddedWasm')
eraser='data:image/svg+xml;base64,'+base64.b64encode((d/'eraser-cursor.svg').read_bytes()).decode()
app=app.replace('./eraser-cursor.svg',eraser)
parts=[]
for f in ['drawing.js','clipboard.js','pdf-export.js','pinch-zoom.js','aig-photo.js','aig-sketch-files.js']:
 s=read(f).replace("import('./vendor/aig-heic/heic-to.js')",'loadEmbeddedHeic()');s=re.sub(r'^import .*\n','',s,flags=re.M);s=re.sub(r'\bexport (?=(?:async )?(?:function|const|class))','',s);parts.append(s)
heic=read('vendor/aig-heic/heic-to.js')
photo_bootstrap='const loadEmbeddedHeic=(()=>{let cached;return()=>{if(!cached){const url=URL.createObjectURL(new Blob([HEIC],{type:"text/javascript"}));cached=import(url).finally(()=>URL.revokeObjectURL(url));}return cached;};})();'.replace('HEIC',json.dumps(heic))
js='(async()=>{\nconst pdfjs=await(async()=>{'+pdf+'\n})();\n'+bootstrap+'\n'+photo_bootstrap+'\n'+'\n'.join(parts)+'\n'+app+'\n})().catch(e=>{console.error(e);alert("起動できませんでした。最新版のChromeまたはEdgeで開いてください。\\n"+e.message)});'
html=read('index.html');html=re.sub(r'<link rel="stylesheet"[^>]+>','<style>'+read('style.css')+'</style>',html)
html=re.sub(r'<script src="vendor/pdf-lib[^>]+></script>',lambda m:'<script>'+safe(read('vendor/pdf-lib/dist/pdf-lib.min.js'))+'</script>',html)
html=re.sub(r'<script type="module"[^>]*src="[^"]+"[^>]*></script>',lambda m:'<script type="module">'+safe(js)+'</script>',html)
html=html.replace('バイオメカニクス レポート作図','バイオメカニクス レポート作図 · オフライン版')
out.mkdir(parents=True,exist_ok=True);target=out/'Biomech_Sketch_Standalone.html';target.write_text(html)
# Syntax validation is performed on extracted script contents by the caller.
print(target,len(html.encode()))
