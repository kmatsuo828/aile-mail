let viewer=null
const kindFor=(name,mime='')=>{
 const extension=name.split('.').pop().toLowerCase()
 if(extension==='pdf'||mime==='application/pdf')return 'pdf'
 if(/^(png|jpg|jpeg|webp|avif|gif|bmp|heic|heif)$/i.test(extension)||/^image\/(png|jpeg|webp|avif|gif|bmp|heic|heif)$/i.test(mime))return 'image'
 return ''
}
function attachment(r,i){
 const name=r.files[i],kind=kindFor(name,r.types?.[i])
 const sample=!account&&!r.parts&&name===samples[0].files[0]
 const thumb=sample?'<img alt="新オフィスの外観" src="../office.png">':''
 const label='<span class="kind">'+(kind==='pdf'?'PDF':kind?'画像':icons.paperclip)+'</span><span class="grow cut">'+esc(name)+'</span>'
 return '<div class="attachment">'+(kind?'<button class="peek" data-a="preview:'+i+'" aria-label="プレビュー '+esc(name)+'">'+thumb+'<span class="fileLine">'+label+icons['chevron-right']+'</span></button>':'<span class="fileLine">'+label+'</span>')+icon('file:'+i,'download','端末に保存','saveAttachment')+'</div>'
}
async function readAttachment(r,i){
 if(!account){
  if(r.parts)return r.parts[i]
  const resp=await fetch(Number(i)?'../sample.pdf':'../office.png')
  if(!resp.ok)throw Error('添付を開けませんでした。')
  return resp.blob()
 }
 const d=await api('file',{id:r.id,index:i})
 const bin=atob(d.data),chunks=[]
 for(let k=0;k<bin.length;k+=65536){
  const a=new Uint8Array(Math.min(65536,bin.length-k))
  for(let j=0;j<a.length;j++)a[j]=bin.charCodeAt(k+j)
  chunks.push(a)
 }
 return new Blob(chunks,{type:'application/octet-stream'})
}
function saveFile(blob,name){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(blob);a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function resetView(){
 const v=viewer;viewer=null
 if(!v)return
 v.render?.cancel();v.task?.destroy().catch(()=>{})
 if(v.url)URL.revokeObjectURL(v.url)
 dialog.classList.remove('viewer')
}
function viewState(v){
 $('#vpage').textContent=v.pdf?v.page+' / '+v.pdf.numPages:'画像'
 $('#vzoom').textContent=v.zoom+'%'
 for(const [key,disabled] of Object.entries({viewPrev:v.page===1,viewNext:!v.pdf||v.page>=v.pdf.numPages,viewMinus:v.zoom<=50,viewPlus:v.zoom>=400,viewSave:!v.blob})){
  const b=dialog.querySelector('[data-a="'+key+'"]')
  b.disabled=disabled
  if(['viewPrev','viewNext'].includes(key))b.hidden=v.kind==='image'
 }
}
function errorView(v,message){
 if(viewer!==v)return
 $('#stage').textContent=message
 viewState(v)
}
async function paintView(v){
 if(viewer!==v)return
 const stage=$('#stage'), width=stage.clientWidth-20
 const id=++v.seq
 viewState(v)
 try{
 if(v.kind==='image'){
  if(!v.img)return
  const base=Math.min(width,(stage.clientHeight-20)*v.img.naturalWidth/v.img.naturalHeight)
  v.img.style.width=base*v.zoom/100+'px'
  stage.replaceChildren(v.img)
 }else{
  if(!v.pdf)return
  v.render?.cancel()
  const page=await v.pdf.getPage(v.page)
  if(viewer!==v||id!==v.seq)return
  const size=page.getViewport({scale:1})
  const w=width*v.zoom/100,h=w*size.height/size.width
  const ratio=Math.min(Math.max(1.5,devicePixelRatio),Math.sqrt(6500000/(w*h)),4096/Math.max(w,h))
  const viewport=page.getViewport({scale:w*ratio/size.width})
  const canvas=document.createElement('canvas')
  canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height)
  canvas.style.width=w+'px';canvas.style.height=h+'px'
  canvas.dataset.page=v.page;canvas.dataset.zoom=v.zoom
  v.render=page.render({canvasContext:canvas.getContext('2d'),viewport})
  await v.render.promise
  if(viewer!==v||id!==v.seq)return
  stage.replaceChildren(canvas)
  page.cleanup()
 }
 stage.scrollTo(0,0)
 }catch(error){if(v.seq===id)errorView(v,'このページを表示できませんでした。')}
}
async function preview(r,i){
 const name=r.files[i]
 const v=viewer={name,kind:kindFor(name,r.types?.[i]),page:1,zoom:100,seq:0}
 dialog.classList.add('viewer')
 dialog.innerHTML='<div class="vbar">'+icon('viewClose','x','プレビューを閉じる')+'<b class="cut grow">'+esc(name)+'</b>'+icon('viewSave','download','端末に保存')+'</div><div id="stage">読み込み中…</div><div class="vbar controls">'+icon('viewPrev','chevron-left','前ページ')+'<b id="vpage"></b>'+icon('viewNext','chevron-right','次ページ')+'<span class="grow"></span>'+btn('viewMinus',null,'－','icon','縮小')+'<button id="vzoom" data-a="viewFit" title="幅に合わせる"></button>'+icon('viewPlus','plus','拡大')+'</div>'
 dialog.showModal()
 viewState(v)
 try{
  v.blob=await readAttachment(r,i)
  if(viewer!==v)return
  viewState(v)
  if(v.kind==='image'){
   v.img=new Image();v.img.alt=name
   v.url=URL.createObjectURL(v.blob)
   v.img.src=v.url;await v.img.decode()
  }else{
   const pdf=await import('../pdfjs/pdf.min.mjs')
   if(viewer!==v)return
   const dir=new URL('../pdfjs/',location.href).href
   pdf.GlobalWorkerOptions.workerSrc=dir+'pdf.worker.min.mjs'
   const data=await v.blob.arrayBuffer()
   if(viewer!==v)return
   v.task=pdf.getDocument({data,cMapUrl:dir+'cmaps/',cMapPacked:true,standardFontDataUrl:dir+'standard_fonts/',wasmUrl:dir+'wasm/',isEvalSupported:false,enableXfa:false})
   v.pdf=await v.task.promise
  }
  await paintView(v)
 }catch(e){errorView(v,e.name==='PasswordException'?'パスワード保護されたPDFです。保存して開いてください。':'表示できません。接続状態とファイル形式をご確認ください。')}
}
function viewerAction(op){
 const v=viewer
 if(!v)return
 if(op==='viewClose'){resetView();dialog.close();return}
 if(op==='viewSave')return saveFile(v.blob,v.name)
 if(op==='viewNext')v.page++
 if(op==='viewPrev')v.page--
 if(op==='viewPlus')v.zoom+=25
 if(op==='viewMinus')v.zoom-=25
 if(op==='viewFit')v.zoom=100
 return paintView(v)
}
let resizeViewer
window.addEventListener('resize',()=>{
 clearTimeout(resizeViewer)
 resizeViewer=setTimeout(()=>{if(viewer)paintView(viewer)},120)
})
