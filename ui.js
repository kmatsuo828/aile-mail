function extraNav(){return btn('desk','pin','今日の仕事')}
const kinds={reply:'要返信',waiting:'回答待ち',done:'対応済み'}
function caseData(r){return prefs().jobs?.['m'+r.id]||{}}
function jobType(r){
 const state=caseData(r).state
 if(state)return state
 const x=classify(r)
 if(x.follow)return 'reply'
 if(folder==='sent'||folder==='draft'||folder==='spam')return ''
 if(!x.promo&&!r.sent&&/依頼|見積のお願い|ご回答|ください|でしょうか|いかが|までに|をお願い/.test(r.subject+' '+authored(r.body)))return 'candidate'
 return ''
}
function jobTools(r){
 if(folder==='draft'||folder==='spam')return ''
 const j=caseData(r),k=jobType(r)
 return '<div class="tools2">'+btn('caseEdit',null,esc((j.no?'#'+j.no+' ・ ':'')+(kinds[k]||'案件・対応状況')))+btn('related',null,'関連メール')+(btn('contact',null,'宛名・文体'))+'</div>'
}
function jobEdit(r){
 const j=caseData(r)
 modal('案件・対応状況','<p>'+esc(r.subject)+'</p><label>案件番号<input id="caseNo" inputmode="numeric" maxlength="12" value="'+esc(j.no)+'" placeholder="例　123"></label><div class="tools2">'+Object.entries({auto:'自動',...kinds}).map(([k,v])=>'<label><input type="radio" name="state" value="'+k+'" '+((j.state||'auto')===k?'checked':'')+'>'+v+'</label>').join('')+'</div><p class="small">この端末でメールに番号を付けます。社内の案件台帳には書き込みません。</p>'+btn('caseSave','check','保存','primary'))
}
function storeJob(r,state,no=caseData(r).no){
 const jobs={...prefs().jobs,['m'+r.id]:{state,no}}
 changePref({jobs})
}
function findMail(r,q){
 const s=q.normalize('NFKC').toLowerCase().trim()
 const dt=new Date(),week=new Date(dt.getFullYear(),dt.getMonth(),dt.getDate()-(dt.getDay()+6)%7)
 if(/^#\d+$/.test(s))return caseData(r).no===s.slice(1)
 if(s.includes('先週')&&!(r.date>=+week-604800000&&r.date<+week))return false
 if(s.includes('未読')&&!r.unread||s.includes('添付')&&!r.files.length)return false
 if(s.includes('回答待ち')&&jobType(r)!=='waiting')return false
 const bag=[r.addr,r.name,r.subject,r.body,...r.files,caseData(r).no,classify(r).category].join(' ').normalize('NFKC').toLowerCase()
 return s.replace(/先週|未読|添付(ファイル)?|回答待ち|のメール|を探して|を見せて|の回答は|[?？]/g,' ').split(/[\s、]+|の(?=納期|見積|注文|図面)/).filter(Boolean).every(t=>bag.includes(t))
}
function desk(tab='reply',query=''){
 body.classList.remove('menu')
 const tabs={reply:'要返信',waiting:'回答待ち',cases:'案件',files:'添付',all:'検索'}
 modal('今日の仕事','<p class="small">'+folders[folder][1]+' ・ 読み込み済み '+rows.length+' 件</p><div class="tools2">'+Object.entries(tabs).map(([k,v])=>btn('tab:'+k,null,v,k===tab?'picked':'')).join('')+'<input id="findMail" type="search" placeholder="先週の納期、添付 図面、案件番号" value="'+esc(query)+'"><div id="found"></div>')
 const render=()=>{
 let out=''
 rows.forEach((r,i)=>{
 const k=jobType(r),j=caseData(r)
 if(tab==='reply'&&!['reply','candidate'].includes(k)||tab==='waiting'&&k!=='waiting'||tab==='cases'&&!j.no||tab==='files'&&!r.files.length||!findMail(r,$('#findMail').value))return
 const meta=[j.no?'#'+j.no:'',k==='candidate'?'返信候補':kinds[k],classify(r).category,r.name].filter(Boolean).join(' ・ ')
 out+='<button class="choice" data-a="pick:'+i+'"><small>'+esc(meta)+'</small><b>'+esc(r.subject)+'</b>'+(tab==='files'?'<small>'+esc(r.files.join('、'))+'</small>':'')+'</button>'
 })
 $('#found').innerHTML=out||'<p class="small">該当するメールはありません。案件や回答待ちはメール詳細から登録できます。</p>'
 }
 $('#findMail').oninput=render;render()
}
function contactCard(r){
 const c=prefs().contacts?.[vipKey(r)]||{}
 modal('宛名・文体','<p>'+esc(r.addr)+'</p><label>宛名（敬称まで）<textarea id="salute" maxlength="120" placeholder="会社名と担当者名">'+esc(c.name)+'</textarea></label><div class="tools2">'+['標準','得意先','メーカー','商社','短い返信'].map(t=>'<label><input type="radio" name="tone" value="'+t+'" '+((c.tone||'標準')===t?'checked':'')+'>'+t+'</label>').join('')+'</div><p class="small">登録した宛名はこの端末の返信で使います。</p>'+btn('saveContact',null,'保存','primary'))
}
const snippets={ack:['承知','承知しました。'],thanks:['お礼','ご回答ありがとうございます。'],stock:['在庫','在庫状況を教えてください。'],due:['納期','納期をご確認いただけますでしょうか。'],quote:['見積','お見積りをお願いいたします。'],check:['確認','確認のうえ、改めてご連絡いたします。']}
function prepareDraft(r){
 const c=prefs().contacts?.[vipKey(r)]||{}
 draft.tone=c.tone||'標準'
 const greet=[c.name||(!account?r.name+' 様':''),c.tone==='短い返信'?'':'いつもお世話になっております。'].filter(Boolean).join('\n\n')
 draft.prefix=greet?greet+'\n\n':''
 draft.body=draft.prefix+(c.tone==='短い返信'?'':'\n\nよろしくお願いいたします。')+draft.body
 draft.fixedTo=r.addr
 draft.initial=draft.body
}
function assistantBar(){
 if(!draft.fixedTo)return ''
 const choices=({'メーカー':['quote','due','thanks'],'商社':['stock','due','quote'],'得意先':['check','ack','thanks'],'短い返信':['ack','thanks','stock']})[draft.tone]||['ack','stock','due','thanks','check','quote']
 return '<div id="duplicate" role="status"></div><div class="tools2">'+choices.map(k=>btn('phrase:'+k,null,snippets[k][0])).join('')+'</div>'
}
function checkConversation(){
 const item=draft
 item.check=verifyReply({id:item.origin,threadId:item.link?.threadId,date:item.received})
}
async function verifyReply(r){
 const target=draft,el=$('#duplicate')
 if(!el)return
 if(caseData(r).state==='done')el.textContent='対応済みです。重複返信にご注意ください。'
 if(!account||!r.threadId)return el.textContent
 try{
 const d=await api('history',{threadId:r.threadId,date:r.date})
 if(target===draft&&d.replied)el.textContent='この受信後に同じ会話で送信済みです。'
 }catch{el.textContent='返信済みか確認できませんでした。'}
 return el.textContent
}
function insertPhrase(id){
 const el=$('textarea'),msg=snippets[id][1]
 if(!msg)return
 const pos=el.selectionStart
 el.setRangeText((pos&&el.value[pos-1]!=='\n'?'\n':'')+msg,pos,el.selectionEnd,'end')
 el.focus()
}


const $=q=>document.querySelector(q), body=document.body, dialog=$('dialog'), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const btn=(act,icon,label='',cls='',title=label)=>'<button type="button" data-a="'+act+'" class="'+cls+'" title="'+title+'" aria-label="'+title+'">'+(icons[icon]||'')+label+'</button>'
const icon=(a,i,t,c='')=>btn(a,i,'','icon '+c,t)
const folders={inbox:['inbox','受信トレイ'],star:['star','スター付き'],sent:['send','送信済み'],draft:['file-pen','下書き'],all:['archive','すべてのメール'],spam:['mail','迷惑メール']}
let account='',folder='inbox',filter=0,rows=[],current=null,version='',more=false,epoch=0,reading=0,busy=false
const samples=[
['高橋 美咲','新オフィスの外観イメージをお送りします','ご担当者様\n\nお世話になっております。高橋です。\n新オフィスの外観イメージがまとまりましたので、お送りします。\n\nエントランスには木材を使い、自然光が入る開放的な空間にしました。\n次回の打ち合わせで、ご感想をお聞かせください。\n\nよろしくお願いいたします。\n高橋 美咲','09:42',true,false],
['井上 健太','来週の打ち合わせについて','来週火曜日の14時からでいかがでしょうか。\n会議室を予約しておきます。','09:15',false,true],
['Design Studio','ロゴデザインの最終確認','修正が終わりましたので、ご確認をお願いします。','08:50',false,true],
['山本 直子','Re: 社内ミーティングの日程','承知しました。当日はよろしくお願いします。','08:12',false,false],
['佐々木 拓也','展示会のご案内','新しい照明器具の展示会を開催します。ぜひお越しください。','07:35',false,true],
['青木 由香','カタログ届きました','早速お送りいただき、ありがとうございました。','昨日',false,false],
['Team Notes','今週のプロジェクトまとめ','進捗と次のアクションをまとめました。','昨日',true,false],
['森 大輔','現地調査の件','明日の集合場所は正面入口でお願いします。','昨日',false,false]
].map(([name,subject,body,time,star,unread],i)=>({id:String(i+1),name,subject,body,time,star,unread,addr:'sample'+i+'@example.com',files:i?[]:['新オフィス_外観イメージ.png','照明計画.pdf']}))
samples[0].partner='得意先'
samples[0].subject='新オフィスの照明見積のお願い'
samples[0].body=samples[0].body.replace('次回の打ち合わせで、ご感想をお聞かせください。','金曜日までに照明器具の見積をお願いします。')
samples[1].partner='仕入先'
samples[1].subject='納期のご回答と打ち合わせについて'
samples[2].bulk=true
samples[3].partner='得意先'
samples[4].bulk=true
samples.push({id:'9',name:'プレゼント事務局',addr:'promo@example.org',subject:'当選のお知らせ',body:'サンプル用の迷惑メールです。',spam:true,time:'昨日',files:[],unread:true})
let demo=[...samples],drafts=[],draft,files=[],visible=[]
const colors=[['#dfebfc','#3470c3'],['#d9f1ed','#187e77'],['#eee5ff','#8654d0'],['#ffe7dd','#bb6440'],['#dfeaff','#446bc5'],['#ffe4ef','#b04f7c']]
function avatar(r){let [bg,fg]=colors[(parseInt(r.id,16)-1)%colors.length]||colors[0];return '<span class="avatar" style="background:'+bg+';color:'+fg+'">'+esc(Array.from(r.name||'?')[0])+'</span>'}
let timer
function toast(t){let el=$('output');if(dialog.open){$('.err').textContent=t;return}el.textContent=t;el.className='show';clearTimeout(timer);timer=setTimeout(()=>el.className='',3500)}
async function api(op,extra={}){
 return window.directMail(op,{folder,version,...extra})
}
function theme(t){body.classList.toggle('dark',t==='dark');localStorage.theme=t;side()}
function side(){
 let dark=body.classList.contains('dark')
 $('aside').innerHTML='<div class="brand"><img src="./logo.svg" alt="">Aile<span>Mail</span></div>'+btn('compose','square-pen','新規作成','primary')+'<small>メールボックス</small>'+Object.entries(folders).map(([k,[i,n]])=>btn('folder:'+k,i,n+(k==='draft'&&drafts.length?' <span class="count">'+drafts.length+'</span>':''),k===folder?'selected':'',n)).join('')+'<div class="grow"></div><hr>'+extraNav()+(standalone()?'':btn('install','smartphone','ホーム画面に追加'))+btn('prefs','sliders-horizontal','優先表示と署名')+btn('connect','settings','アカウント設定')+'<div class="switch">'+btn('white','sun','ホワイト',dark?'':'selected')+btn('dark','moon','ダーク',dark?'selected':'')+'</div><button class="account" data-a="connect"><span class="avatar" style="background:#3169f5;color:white">M</span><span class="grow cut"><b class="cut">'+esc(account||'サンプルアカウント')+'</b>'+(account?'Gmail 接続中':'Gmail に接続')+'</span>'+icons['chevron-right']+'</button>'
}
function frame(){
 side()
 $('header').innerHTML=icon('menu','menu','メニュー','mobile')+'<h1>'+folders[folder][1]+'</h1><div id="count"></div><div class="grow"></div>'+icon('toggle',body.classList.contains('dark')?'sun':'moon','テーマ切替','mobile')+icon('refresh','refresh-cw','更新')+'<label class="search">'+icons.search+'<input type="search" placeholder="読み込んだメールを検索" aria-label="メール検索"></label>'+btn('compose','square-pen','','primary','新規作成').replace('<button','<button id="fab"')
 $('input[type=search]').oninput=list
}
function date(r,long=false){if(r.time)return r.time;let d=new Date(r.date);return d.toLocaleString('ja-JP',{...(long||d.toDateString()!==new Date().toDateString()?{month:'numeric',day:'numeric'}:{}),hour:'2-digit',minute:'2-digit'})}
function star(r){return icon('star:'+r.id,'star',r.star?'スターを外す':'スターを付ける',r.star?'gold':'')}
function list(){
 let n=rows.filter(r=>r.unread).length
 $('#count').innerHTML=n?'<em>'+n+'</em>':''
 $('section').innerHTML=(folder==='inbox'?btn('desk',null,'今日の仕事'):'')+(folder==='inbox'?['すべて','未読','添付あり','重要','要対応']:['すべて','未読','添付あり']).map((t,i)=>btn('filter:'+i,null,t,i===filter?'on':'')).join('')
 let q=$('.search input').value.trim().toLowerCase()
 visible=arrange(rows).filter(r=>(!filter||[true,r.unread,r.files.length,r.priority?.ranked,r.priority?.follow][filter])&&(!q||[r.name,r.addr,r.subject,r.body,...r.files].join(' ').toLowerCase().includes(q)))
 const smart=folder==='inbox'&&prefs().smart
 let last='',html=''
 for(let r of visible){
 let group=r.time?(r.time==='昨日'?'昨日':'今日'):new Date(r.date).toLocaleDateString('ja-JP',{month:'long',day:'numeric'})
 if(smart)group=r.priority.ranked?'重要なメール':r.priority.promo?'お知らせ':'その他のメール'
 if(group!==last){html+='<div class="group">'+(smart&&r.priority.ranked?icons.layers:'')+group+'</div>';last=group}
 html+='<div tabindex="0" role="button" data-a="open:'+r.id+'" class="row '+(r.unread?'unread ':'')+(current?.id===r.id?'active':'')+'">'+(r.unread?'<span class="dot"></span>':'')+avatar(r)+'<div class="grow"><div class="flex"><span class="grow cut name">'+esc(r.name)+'</span>'+badge(r)+'<time>'+date(r)+'</time></div><div class="cut subject">'+esc(r.subject)+'</div><div class="flex"><span class="grow cut snippet">'+esc(r.body.replace(/\s+/g,' '))+'</span>'+(r.files.length?icons.paperclip:'')+(folder==='draft'?'':star(r))+'</div></div></div>'
 }
 $('#list').innerHTML=(html||'<div class="empty">該当するメールはありません</div>')+(more?btn('more','chevron-down','さらに読み込む'):'')
}
function mailAnchor(label,href){
 if(!/^https?:\/\/[^\s<>"\\]+$/i.test(href))return esc(label)
 try{
  const url=new URL(href)
  if(!url.hostname||url.username||url.password)return esc(label)
  return '<a class="mailLink" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" href="'+esc(url.href)+'">'+esc(label)+'</a>'
 }catch{return esc(label)}
}
function autoLinks(value){
 const re=/\bhttps?:\/\/[^\s<>"'「」『』【】、。！？（）]+/gi
 let result='',start=0
 for(const m of value.matchAll(re)){
  let href=m[0].replace(/[.,;:!?]+$/,'')
  if(href.endsWith(')')&&!href.includes('('))href=href.slice(0,-1)
  result+=esc(value.slice(start,m.index))+mailAnchor(href,href)
  start=m.index+href.length
 }
 return result+esc(value.slice(start))
}
function renderMail(r){
 if(!r.linkParts)return autoLinks(r.body)
 return r.linkParts.map(p=>p.href===undefined?autoLinks(p.label):mailAnchor(p.label,p.href)).join('').replace(/\n{3,}/g,'\n\n').trim()
}
function detail(){
 let r=current
 if(!r){$('article').innerHTML='<div class="empty">メールを選択してください</div>';return}
 $('article').innerHTML='<nav>'+icon('back','arrow-left','戻る','back')+(folder==='inbox'?icon('archive','archive','アーカイブ'):'')+icon('read',r.unread?'mail-open':'mail',r.unread?'既読にする':'未読にする')+star(r)+'<div class="grow"></div>'+icon('reply','reply','返信')+icon('forward','forward','転送')+'<i></i>'+icon('prev','chevron-left','前のメール')+icon('next','chevron-right','次のメール')+'</nav><div class="scroll"><div class="detail">'+toolsFor(r)+jobTools(r)+'<h2>'+esc(r.subject)+'</h2><div class="sender">'+avatar(r)+'<div class="grow"><b>'+esc(r.name)+'</b><div class="small cut">'+esc(r.addr)+'</div></div><time>'+date(r,true)+'</time></div>'+highlights(r)+'<div class="body">'+renderMail(r)+'</div>'+r.files.map((f,i)=>attachment(r,i)).join('')+'<div class="actions">'+btn('reply','reply','返信','primary outline')+btn('forward','forward','転送','outline')+'</div></div></div>'
}
const inboxPageSize=25
let loadingInbox=false
async function load(append=false,refresh=false){
 let e=++epoch;reading++;loadingInbox=true
 if(!append){current=null;more=false;rows=[];body.classList.remove('reading','menu');frame();list();detail();$('#list').innerHTML='<div class="empty">読み込み中…</div>'}
 try{
 if(folder==='draft')rows=drafts
 else if(!account)rows=demo.filter(r=>folder==='spam'?r.spam:!r.spam&&(folder==='all'||(folder==='sent'?r.sent:folder==='star'?r.star:!r.sent&&!r.archived)))
 else{
 let d=await api('list',{page:append?more:'',refresh,partial:append?null:first=>{
  if(e!==epoch)return false
  version='gmail';rows=first;list()
 }});if(e!==epoch)return
 if(append&&version!==d.version)return load()
 version=d.version;more=d.more
 const ids=new Set(rows.map(x=>x.id))
 rows=rows.concat(d.rows.filter(r=>!ids.has(r.id)))
 if(folder==='inbox')api('partners').then(addresses=>{
  if(e!==epoch)return
  profile.contactCount=addresses.length
  const known=new Set(addresses)
  let changed=false
  for(const r of rows)if(!r.partner&&known.has(r.addr.toLowerCase())){r.partner='取引先候補';changed=true}
  if(changed)list()
 }).catch(()=>{})
 }
 if(!account&&!append&&folder!=='draft'&&!matchMedia('(max-width:760px)').matches)current=arrange(rows)[0]
 list();if((!current&&!body.classList.contains('reading'))||!account)detail()
 }catch(err){if(e===epoch){toast(err.message);if(!append&&!rows.length)$('#list').innerHTML='<div class="empty">'+esc(err.message)+'</div>'}}
 finally{if(e===epoch)loadingInbox=false}
}
async function openRow(r){
 if(!r)return
 if(folder==='draft')return compose('draft',r)
 let e=++reading
 if(account){
 body.classList.add('reading')
 $('article').innerHTML='<nav>'+icon('back','arrow-left','戻る','back')+'</nav><div class="empty">本文を読み込み中…</div>'
 try{
  let d=await api('open',{id:r.id,flags:{unread:r.unread,star:r.star,name:r.name,addr:r.addr,partner:r.partner}})
  if(e!==reading)return
  Object.assign(r,d)
 }catch(err){if(e===reading){body.classList.remove('reading');detail();throw err}return}
 }
 const mark=account&&r.unread
 r.unread=false;current=r;body.classList.add('reading');detail();list()
 if(mark)r.marking=api('read',{id:r.id,value:true}).catch(err=>{
  if(rows.includes(r)){r.unread=true;list();if(current===r)detail();toast(err.message)}
 })
}
function modal(title,content){
 dialog.innerHTML='<div class="flex"><h3 class="grow">'+title+'</h3>'+icon('close','x','閉じる')+'</div>'+content+'<p class="err" role="alert"></p>'
 if(!dialog.open)dialog.showModal()
}
function connect(){
 const desc=account?'<p>'+esc(account)+'</p>':'<p>Google アカウントを選択して、Gmail に直接接続します。</p>'
 modal('Google アカウント',desc+'<p class="small">受信・整理・送信に Gmail 権限を使います。メールと添付はこの端末と Google の間で通信します。再読み込みや認証期限切れの後は再接続が必要です。継続して使う場合は自動接続版をご利用ください。下書きはこのタブ内のみ保存されます。</p><div class="flex">'+btn('login','mail',account?'Google に再接続':'Google でログイン','primary')+(account?btn('logout','log-out','接続を解除'):'')+'</div>')
}
function compose(mode,r=current){
 draft=mode==='draft'?r:{id:String(Date.now()),name:'下書き',addr:mode==='reply'?r.addr:'',subject:mode==='reply'?'Re: '+r.subject.replace(/^(?:re\s*[:：]\s*)+/i,''):mode==='forward'?'Fwd: '+r.subject:'',body:signedBody(['reply','forward'].includes(mode)?'\n\n'+r.name+' <'+r.addr+'>\n'+r.body.split('\n').map(x=>'> '+x).join('\n'):''),files:[],parts:[],date:Date.now()}
 if(mode==='reply'){
  draft.origin=r.id
  draft.link={threadId:r.threadId,messageId:r.messageId,subject:draft.subject,to:r.addr}
  draft.received=r.date
  prepareDraft(r)
 }
 files=draft.parts.slice();edit()
 const pos=draft.prefix?.length||0
 $('textarea').setSelectionRange(pos,pos)
 if(draft.fixedTo)checkConversation()
}
function edit(){
 modal((draft.origin?'返信':'新規メッセージ')+(account?'':' ・ サンプル'),'<input id="to" type="email" required placeholder="宛先" value="'+esc(draft.addr)+'"><input id="subject" placeholder="件名" value="'+esc(draft.subject)+'">'+assistantBar()+'<textarea placeholder="本文">'+esc(draft.body)+'</textarea><input hidden type="file" multiple id="upload"><div id="parts"></div><p class="small">転送時の添付は手動で追加してください。下書きはこのタブ内のみ保持します。</p><div class="flex">'+icon('attach','paperclip','ファイルを追加')+btn('save','file-pen','下書き保存')+'<div class="grow"></div>'+btn('review','send','送信確認','primary')+'</div>')
 $('textarea').value=draft.body
 $('#upload').onchange=()=>{files.push(...$('#upload').files);parts()};parts()
}
function parts(){$('#parts').innerHTML=files.map((f,i)=>'<div class="flex"><span class="grow cut">'+esc(f.name)+'</span>'+icon('remove:'+i,'x','添付を外す')+'</div>').join('')}
function capture(){Object.assign(draft,{addr:$('#to').value.trim(),subject:$('#subject').value,body:$('textarea').value,parts:files,files:files.map(f=>f.name)})}
function encode(f){return new Promise((resolve,reject)=>{let reader=new FileReader();reader.onload=()=>resolve({name:f.name,type:f.type,data:reader.result.split(',')[1]});reader.onerror=reject;reader.readAsDataURL(f)})}
async function act(a){
 let [op,id]=a.split(':'),r=rows.find(x=>x.id===id)||current
 if(op.startsWith('view'))return viewerAction(op)
 switch(op){
 case 'desk':return desk()
 case 'tab':return desk(id,$('#findMail').value)
 case 'pick':dialog.close();return openRow(rows[Number(id)])
 case 'caseEdit':return jobEdit(current)
 case 'caseSave':{
 const no=$('#caseNo').value.trim().normalize('NFKC')
 if(no&&!/^\d{1,12}$/.test(no))return toast('案件番号は数字で入力してください')
 const state=$('input[name=state]:checked').value
 storeJob(current,state==='auto'?'':state,no)
 dialog.close();detail();list();break}
 case 'related':return desk('all',caseData(current).no?'#'+caseData(current).no:current.subject.replace(/^(?:(?:re|fw|fwd)\s*[:：]\s*)+/i,''))
 case 'contact':return contactCard(current)
 case 'saveContact':
 changePref({contacts:{...prefs().contacts,[vipKey(current)]:{name:$('#salute').value.trim(),tone:$('input[name=tone]:checked').value}}})
 dialog.close();break
 case 'phrase':return insertPhrase(id)

 case 'prefs':body.classList.remove('menu');return settings()
 case 'sigSave':{
 const sig=$('#signature').value.trim()
 changePref({inboxOrder:$('#smart').checked?'priority':'newest',signature:sig===(account?profile.signature||'':demoSignature)?undefined:sig})
 dialog.close();list();toast('設定を保存しました');break}
 case 'sigDefault':$('#signature').value=account?profile.signature||'':demoSignature;break
 case 'unvip':changePref({vip:prefs().vip.filter((v,i)=>i!==Number(id))});b.parentElement.remove();list();detail();break
 case 'vip':toggleFlag(r,'vip');break
 case 'follow':toggleFlag(r,'later');break
 case 'spamAsk':{
 const label=folder==='spam'?'受信トレイに戻す':'迷惑メールへ移動'
 modal(label,'<p>'+esc(r.addr)+'<br>'+esc(r.subject)+'</p><p>'+(account?'Gmailのフォルダも変更します。':'サンプルのフォルダを変更します。')+'</p>'+btn('spamMove','mail',label,'primary')+btn('close','x','キャンセル'));break}
 case 'spamMove':{
 if(account)await api('moveSpam',{id:r.id})
 else r.spam=folder!=='spam'
 dialog.close();await load();toast(folder==='spam'?'受信トレイに戻しました':'迷惑メールに移動しました');break}
 case 'menu':body.classList.toggle('menu');break
 case 'back':reading++;body.classList.remove('reading');break
 case 'white':case 'dark':case 'toggle':theme(op==='toggle'?(body.classList.contains('dark')?'white':'dark'):op);$('header .mobile[title="テーマ切替"]').innerHTML=icons[body.classList.contains('dark')?'sun':'moon'];break
 case 'folder':folder=id;filter=0;return load()
 case 'refresh':$('#list').scrollTop=0;return load(false,true)
 case 'more':return load(true)
 case 'filter':filter=Number(id);list();break
 case 'open':return openRow(r)
 case 'prev':case 'next':{let idx=visible.indexOf(current)+(op==='prev'?-1:1);if(!visible[idx])return toast('これ以上メールはありません');return openRow(visible[idx])}
 case 'archive':case 'read':case 'star':{
 if(r.marking)await r.marking
 let value=op==='read'?r.unread:op==='star'?!r.star:true
 if(account)await api(op,{id:r.id,value})
 if(op==='star')r.star=value
 if(op==='read')r.unread=!value
 if(op==='archive'||(folder==='star'&&!r.star)){
 if(op==='archive')r.archived=true
 rows=rows.filter(x=>x!==r);if(current===r){current=null;body.classList.remove('reading')}
 }
 list();detail();break}
 case 'preview':return preview(r,Number(id))
 case 'file':return saveFile(await readAttachment(r,Number(id)),r.files[id])
 case 'install':return showInstall()
 case 'promptInstall':return promptInstall()
 case 'connect':return connect()
 case 'login':case 'logout':{
 if(drafts.length&&!confirm('このタブの下書きを破棄して切り替えますか？'))return
 let d=await api(op)
 profile=d;account=d.address||'';drafts=[];dialog.close();dialog.innerHTML='';folder='inbox';filter=0;load();return}
 case 'close':if(pendingSend)return cancelSend();dialog.close();break
 case 'compose':case 'reply':case 'forward':return compose(op)
 case 'attach':$('#upload').click();break
 case 'remove':files.splice(Number(id),1);parts();break
 case 'save':capture();drafts=[draft,...drafts.filter(x=>x.id!==draft.id)];dialog.close();side();if(folder==='draft')await load();toast('このタブに保存しました');break
 case 'review':
 if(!$('#to').reportValidity())return
 const item=draft,editor=$('textarea')
 const duplicate=item.check?await item.check:''
 if(draft!==item||!dialog.open||editor!==$('textarea'))return
 capture()
 if(item.fixedTo&&item.initial===item.body)return toast('返信の用件を入力してください。')
 const beforeQuote=item.body.split(/\n[^\n]+ <[^<>@\n]+@[^<>\n]+>\n>/)[0]
 const sig=signature().trim()
 const sigWarn=item.fixedTo&&(!sig||!beforeQuote.includes(sig))?'署名が見つかりません。「優先表示と署名」で設定を確認してください。':''
 const notes=[duplicate,sigWarn].filter(Boolean).map(t=>'<div class="warning">'+esc(t)+'</div>').join('')
 if(draft.fixedTo&&draft.fixedTo.toLowerCase()!==$('#to').value.trim().toLowerCase())return toast('返信先が変更されています。新規作成から宛先を確認してください。')
 capture()
 if(files.reduce((s,f)=>s+f.size,0)>10000000)return toast('添付は合計10MB以内です')
 modal('送信内容の確認',notes+warning()+'<p>'+esc('差出人　'+(account||'サンプル')+'\n宛先　'+draft.addr+'\n件名　'+draft.subject+'\n添付　'+(draft.files.join('、')||'なし')+'\n\n'+draft.body)+'</p><div class="flex">'+btn('edit','arrow-left','編集に戻る')+btn('send','send',account?'今すぐ送信':'送信を試す（外部送信なし）','primary')+'</div>');break
 case 'edit':edit();if(draft.fixedTo)checkConversation();break
 case 'send':return queueSend()
 case 'cancelSend':return cancelSend()
 case 'deliver':
 if(account)await api('send',{link:draft.link,to:draft.addr,subject:draft.subject,body:draft.body,files:await Promise.all(files.map(encode))})
 else demo.unshift({...draft,sent:true,name:draft.addr})
 if(draft.origin){try{const source={id:draft.origin};if(caseData(source).state!=='waiting')storeJob(source,'done')}catch{}}
 drafts=drafts.filter(x=>x.id!==draft.id);dialog.close();side();if(['sent','draft','all'].includes(folder))await load();toast(account?'送信しました':'サンプルの送信済みに追加しました');break
 }}
document.addEventListener('click',async e=>{
 let b=e.target.closest('[data-a]');if(!b||busy)return
 let a=b.dataset.a,lock=['spamMove','send','login','logout','archive','read','more','file','star'].includes(a.split(':')[0])
 if(lock){busy=true;b.disabled=true}
 try{await act(a)}catch(err){toast(err.message)}finally{if(lock){busy=false;b.disabled=false}}
})
$('#shade').onclick=()=>body.classList.remove('menu')
dialog.onclose=()=>{if(!dialog.open){resetView();dialog.innerHTML=''}}
dialog.oncancel=e=>{if(busy||pendingSend)e.preventDefault();if(pendingSend)cancelSend()}
document.onkeydown=e=>{if(e.key==='Escape')body.classList.remove('menu');if(e.key==='Enter'&&e.target.matches('.row'))e.target.click()}
theme(localStorage.theme||'white')
api('status').then(d=>{profile=d;account=d.address;load()}).catch(e=>toast(e.message))
