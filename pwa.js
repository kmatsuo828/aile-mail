let installEvent
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault()
 installEvent=event
 if(document.querySelector('#installHelp'))showInstall()
})
window.addEventListener('appinstalled',()=>{
 installEvent=null
 if(dialog.open&&document.querySelector('#installHelp'))dialog.close()
 toast('Aile Mail をインストールしました')
 side()
})
if(isSecureContext&&'serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>toast('インストール準備に失敗しました。再読み込みしてください')))
function standalone(){return navigator.standalone||matchMedia('(display-mode: standalone)').matches}
function showInstall(){
 body.classList.remove('menu')
 const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1
 const help=ios?'<p>共有ボタンから「ホーム画面に追加」を選び、「追加」をタップしてください。項目が見つからない場合はSafariで開いてください。</p>':
 (installEvent?btn('promptInstall','download','インストール','primary'):'')+'<p>Android では Chrome・Brave のメニュー（⋮）から「アプリをインストール」または「ホーム画面に追加」を選びます。</p><p>iPhone では共有ボタンから「ホーム画面に追加」を選びます。</p>'
 modal('ホーム画面に追加','<div id="installHelp"><img src="./logo.svg" width="56" alt=""><h2>Aile Mail</h2>'+help+'<small>メールの利用にはインターネット接続が必要です。</small></div>')
}
async function promptInstall(){
 const ev=installEvent
 if(!ev)return showInstall()
 installEvent=null
 dialog.close()
 await ev.prompt()
 await ev.userChoice
}
