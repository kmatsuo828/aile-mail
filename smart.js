let profile={},pendingSend=null
const demoSignature='サンプル署名'
const prefKey=()=> 'aile-direct-prefs-v1:'+(account.toLowerCase()||'sample')
function prefs(){const saved=JSON.parse(localStorage.getItem(prefKey())||'{}')||{};return {vip:[],later:[],...saved,smart:saved.inboxOrder==='priority'}}
function changePref(change){localStorage.setItem(prefKey(),JSON.stringify({...prefs(),...change}))}
function signature(){return prefs().signature??(account?profile.signature||'':demoSignature)}
function signedBody(quote=''){
 const sig=signature().trim()
 return (sig?'\n\n'+sig:'')+quote
}
function authored(text){
 return text.split(/(?:^|\n)(?:>|={12,}|On .+wrote:|差出人[:：]|[- ]{3,}Original Message|.{0,100}<[^>\n]+@[^>\n]+>\n>)/i)[0].trim()
}
const vipKey=r=>r.addr.trim().toLowerCase(),flagKey=r=>version+'/'+r.id
function classify(r,options=prefs()){
 const subject=r.subject.normalize('NFKC')
 const lead=authored(r.body).slice(0,520).normalize('NFKC')
 const vip=options.vip.includes(vipKey(r)),follow=options.later.includes(flagKey(r))
 const promo=r.bulk||/メルマガ|ニュースレター|配信停止|キャンペーン|セミナーのご案内|無料体験|今だけ|newsletter/i.test(subject+' '+lead)
 const text=[subject,...r.files,lead].join(' ')
 const category=[
  ['見積',/見積|みつもり|相見積|価格回答|単価回答|積算依頼/],
  ['発注',/発注|注文|受注|手配依頼|手配お願い/],
  ['納期',/納期|納入日|出荷予定|納品日|在庫確認|着日/],
  ['図面',/図面|施工図|器具表|拾い出し/],
  ['請求',/請求書|支払明細/]
 ].find(([,re])=>re.test(text))?.[0]
 const hot=/至急|緊急|本日中|本日まで|明日まで|要返信|回答期限/.test(subject+' '+lead)
 const ranked=follow||vip||r.star||(!promo&&(category||r.partner||r.important))
 const label=follow?'要対応':vip?'VIP':promo&&!r.star?'お知らせ':category||r.partner||(r.star?'スター':r.important?'重要':'')
 const weight=follow?100:vip?90:ranked?(hot?30:0)+(category?25:0)+(r.partner?14:0)+(r.unread?7:0)+(r.star?10:0)+(r.important?5:0):promo?-1:0
 return {label,weight,ranked:Boolean(ranked),promo,category,hot,vip,follow}
}
// Refresh only an idle inbox. Ignore responses after navigation or user activity.
let checkingInbox=false
function canCheckInbox(){
 return !document.hidden&&account&&folder==='inbox'&&!busy&&!dialog.open&&!pendingSend&&
  !body.classList.contains('reading')&&!body.classList.contains('menu')&&
  !filter&&!$('.search input').value&&$('#list').scrollTop===0&&rows.length<=inboxPageSize&&!loadingInbox
}
async function checkInbox(){
 if(checkingInbox||!canCheckInbox())return
 checkingInbox=true
 const e=epoch,view=reading,old=rows,who=account
 try{
  const data=await api('list',{offset:0,page:'',refresh:true})
  if(e!==epoch||view!==reading||old!==rows||account!==who||!canCheckInbox())return
  rows=data.rows;more=data.more;version=data.version;current=null
  list();detail()
 }catch(err){if(e===epoch&&account===who&&!document.hidden)toast(err.message)}
 finally{checkingInbox=false}
}
document.addEventListener('visibilitychange',checkInbox)
window.addEventListener('pageshow',event=>{if(event.persisted)checkInbox()})
function arrange(items){
 if(folder!=='inbox')return items
 const options=prefs()
 for(const r of items)r.priority=classify(r,options)
 return options.smart?items.slice().sort((a,b)=>b.priority.weight-a.priority.weight):items
}
function badge(r){
 if(folder!=='inbox'||!r.priority?.label)return ''
 let x=r.priority
 return '<span class="tag '+(x.follow||x.hot&&x.ranked?'urgent':x.vip?'vip':x.ranked?'focus':'')+'">'+esc(x.label)+'</span>'
}
function highlights(r){
 if(folder!=='inbox')return ''
 const hints=authored(r.body).split(/\n|(?<=。)/).map(s=>s.trim())
 .filter(s=>s&&s.length<220&&/までに|期限|納期|希望日|至急|ご回答|ご確認|見積を|見積りを|お願いし|納品日|[0-9０-９]+月[0-9０-９]+日/.test(s)&&!/^よろしく/.test(s))
 const x=classify(r)
 const why=[x.vip?'VIP':null,r.partner,x.category,x.hot?'急ぎの表現':null,r.important?'Gmail 重要':null].filter(Boolean)
 return (why.length?'<div class="reason">'+why.map(esc).join(' ・ ')+'</div>':'')+
 (hints.length?'<details class="digest" open><summary>依頼・期限の抜粋</summary>'+[...new Set(hints)].slice(0,3).map(s=>'<div>'+esc(s)+'</div>').join('')+'</details>':'')
}
function toolsFor(r){
 if(folder==='spam')return '<div class="warning">迷惑メールです。送信元を確認してください。</div>'+btn('spamAsk','inbox','受信トレイに戻す','outline')
 if(folder!=='inbox')return ''
 const x=classify(r)
 return '<div class="quick">'+btn('follow','pin',x.follow?'対応済みにする':'要対応',x.follow?'picked':'')+
 (r.addr?btn('vip','user-round',x.vip?'VIP解除':'VIPに登録',x.vip?'picked':''):'')+btn('spamAsk','mail','迷惑メールへ')+'</div>'
}
function toggleFlag(r,kind){
 const key=kind==='vip'?vipKey(r):flagKey(r),items=prefs()[kind]
 changePref({[kind]:items.includes(key)?items.filter(x=>x!==key):[key,...items].slice(0,500)})
 list();detail()
}
function settings(){
 modal('優先表示と署名','<p class="small">'+(account?'最近の送信先候補 '+Number(profile.contactCount||0)+' 件 ・ ':'サンプル表示中 ・ ')+'設定はこのブラウザとアカウントに保存します。</p>'+
 '<label><input type="checkbox" id="smart" '+(prefs().smart?'checked':'')+'> 重要なメールを上に表示（オフで新着順）</label>'+
 '<p class="small">要対応・VIP、見積や注文、直近25通で複数回送った相手、スター、Gmailの重要マークを参考にします。優先表示は送信元の本人確認ではありません。</p>'+
 '<b>自動署名</b><textarea id="signature" aria-label="自動署名">'+esc(signature())+'</textarea><p class="small">新規・返信・転送に挿入します。空欄で無効になります。</p>'+
 '<div class="flex">'+btn('sigDefault','refresh-cw','標準に戻す')+'<div class="grow"></div>'+btn('sigSave','check','保存','primary')+'</div>'+
 (prefs().vip.length?'<hr><b>VIP</b>'+prefs().vip.map((v,i)=>'<div class="flex"><span class="cut grow">'+esc(v)+'</span>'+icon('unvip:'+i,'x','VIP解除')+'</div>').join(''):''))
}
function warning(){
 const body=authored(draft.body)
 const messages=[]
 if(!draft.subject.trim())messages.push('件名が空欄です。')
 if(!body||body===signature().trim())messages.push('本文に用件があるか確認してください。')
 if(!files.length&&/添付|同封|別紙/.test(body))messages.push('添付について記載がありますが、ファイルがありません。')
 return messages.length?'<div class="warning">'+messages.join('<br>')+'</div>':''
}
function cancelSend(){
 clearInterval(pendingSend);pendingSend=null
 edit();toast('送信を取り消しました。外部には送信していません。')
}
function queueSend(){
 let seconds=10
 modal('送信待ち','<p>'+esc(draft.addr)+'<br>'+esc(draft.subject)+'</p><p><b id="seconds">10</b> 秒後に'+(account?'送信します。':'サンプルに反映します。')+'</p>'+btn('cancelSend','x','送信を取り消す','primary'))
 pendingSend=setInterval(async()=>{
  if(document.hidden){cancelSend();return}
  $('#seconds').textContent=--seconds
  if(seconds>0)return
  clearInterval(pendingSend);pendingSend=null;busy=true
  modal('送信処理中','<p>結果を確認しています…</p>')
  try{await act('deliver')}
  catch(err){edit();toast(err.message)}
  finally{busy=false}
 },1000)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&pendingSend)cancelSend()})
window.addEventListener('pagehide',()=>{if(pendingSend)cancelSend()})
