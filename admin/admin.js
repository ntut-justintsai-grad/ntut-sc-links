import {icon,esc,asset,siteUrl,labels,palette,clean,isWeb,getContent,visibleData,renderPortal,popup,tell} from '../assets/common.js?v=2'
import {googleClient,request} from './github.js?v=3'
import {parseRoster} from './import.js?v=4'
const root=document.getElementById('editor')
const $=s=>root.querySelector(s)
const clone=structuredClone
const roles={owner:'最高管理員',publisher:'發布者',editor:'編輯者'}
const identity={nonce:crypto.randomUUID(),token:''}
const call=(action,data)=>request(action,identity,data)
const backup=()=>download('ntut-sc-draft.json',JSON.stringify(draft,null,2))
let draft,live,account,version,tab='links',previous=[],busy=false,failure,seq=0
let published=''
const dirty=()=>$('#brand')?.dataset.dirty==='true'
const stamp=t=>new Date(t).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})
function login(){
 root.innerHTML=`<main class="portal signin">
  <div class="skyline" aria-hidden="true"><div class="clouds"></div><div class="school"></div><div class="city"></div><div class="grain"></div></div>
  <section class="signin-card"><img class="badge" src="${asset('congress.jpg')}" alt="學生議會">
  <p class="eyebrow">TAIPEI TECH STUDENT CONGRESS</p><h1>北科學生議會</h1>
  <p class="sign-title">連結管理後台</p>
  <div id="google"></div><p id="sign-status" role="status">正在載入 Google 登入…</p>
  <details><summary>登入與資料使用說明</summary><p>僅限已授權的議會成員。以 Google 帳號驗證信箱與帳號識別碼，用於檢查權限。後台不會存取雲端硬碟或郵件。登出或關閉分頁即清除本頁的登入憑證。</p><p>網站只統計連結的每日點擊數。如需移除成員資料，請聯絡議會最高管理員。</p></details>
  <a class="back-home" href="${esc(siteUrl())}">← 回到連結首頁</a></section>
 </main>`
 const msg=$('#sign-status'),box=$('#google')
 const fail=()=>{msg.innerHTML='Google 登入元件無法載入。<br>請用 Chrome 或 Safari 開啟。 <button class="bare">重試</button>';msg.querySelector('button').onclick=()=>location.reload()}
 const script=document.createElement('script')
 script.onload=()=>{
  const g=window.google?.accounts?.id
  if(!g)return fail()
  g.initialize({client_id:googleClient,nonce:identity.nonce,auto_select:false,ux_mode:'popup',callback:async r=>{
   if(!r.credential||box.inert)return
   box.inert=true;msg.textContent='正在確認管理權限…';identity.token=r.credential
   try{
    const out=await call('open')
    draft=clean(out.draft);live=clean(out.live);version=out.version;account=out;published=stamp(out.published)
    draw()
   }catch(e){identity.token='';box.inert=false;msg.textContent=e.message}
  }})
  msg.textContent='請使用議會已授權的 Google 帳號'
  g.renderButton(box,{theme:'outline',size:'large',shape:'pill',locale:'zh_TW',text:'signin_with',width:Math.min(284,box.clientWidth)})
 }
 script.onerror=fail;script.src='https://accounts.google.com/gsi/client?hl=zh_TW';document.head.append(script)
}
function unsaved(){
 return busy||!!failure||dirty()
}
window.addEventListener('beforeunload',e=>{if(unsaved()){e.preventDefault();e.returnValue=true}})
function exit(){
 if(unsaved()&&!confirm('尚有未儲存的變更。確定要離開嗎？'))return
 identity.token='';busy=false;failure=null;root.replaceChildren();window.google?.accounts?.id.disableAutoSelect();location.reload()
}
function update(data,message){
 if(busy||failure)return false
 try{
  const next=clean(data)
  previous.push(draft);if(previous.length>16)previous.shift()
  draft=next;sync('save',message);return true
 }catch(err){tell(err.message);return false}
}
async function sync(action,message){
 if(busy)return
 busy=true;failure=null;draw()
 try{
  const out=await call(action,{version,doc:action==='save'?draft:undefined})
  version=out.version;published=stamp(out.published)
  if(action==='publish')live=visibleData(draft)
  if(message)tell(message)
 }catch(error){failure={action,error}}
 finally{busy=false;draw()}
}
function button(action,ico,title,disabled=false){
 return `<button type="button" class="ib" data-do="${action}" title="${esc(title)}" aria-label="${esc(title)}" ${disabled?'disabled':''}>${icon(ico,18)}</button>`
}

function status(){
 const n=visibleData(draft).links.length
 const state=busy?'正在同步…':failure?'尚未同步':JSON.stringify(visibleData(draft))===JSON.stringify(live)?'已同步，與首頁相同':'已存入雲端，尚未發布'
 return n+' 筆顯示 · '+(draft.links.length-n)+' 筆隱藏 · '+state
}
function draw(){
 const turn=++seq,owner=account.role==='owner',canPublish=account.role!=='editor'
 const sections=[['links','link','連結'],['brand','palette','外觀'],['stats','report','統計'],...(owner?[['team','people','成員']]:[]),['backup','folder','備份']]
 root.innerHTML=`<header class="top"><div class="bar">
 <a class="homebrand" href="${esc(siteUrl())}"><img alt="" src="${esc(draft.logo||asset('congress.jpg'))}"><b>${esc(draft.name)}</b></a>
 <div class="actions"><a class="bare viewpage" href="${esc(siteUrl())}" target="_blank" rel="noopener">查看首頁</a><button class="sub phone-btn" id="phone">${icon('smartphone',17)} 預覽</button>
 ${canPublish?'<button class="solid" id="publish" '+(busy||failure?'disabled':'')+'>'+icon('cloud',18)+' 發布</button>':''}</div>
 </div></header>
 <div class="desk"><main class="workspace">
 <div class="account"><span>${esc(account.email)} · ${roles[account.role]}</span><button id="exit" ${busy?'disabled':''}>登出</button></div>
 <div class="intro"><div><h1>網站管理</h1><p role="status">${status()}</p></div><button class="sub" id="undo" ${previous.length&&!busy&&!failure&&!dirty()?'':'disabled'}>${icon('undo',17)} 復原</button></div>
 ${failure?`<section class="warning" role="alert">${esc(failure.error.message)}<div class="actions">
 <button class="sub" id="export">匯出草稿</button><button class="sub" id="again">重新載入</button>${!['conflict','denied','login'].includes(failure.error.code)?'<button class="solid" id="retry">重試</button>':''}</div></section>`:''}
 <nav class="sections" aria-label="後台功能">${sections.map(([k,i,t])=>`<button aria-pressed="${tab===k}" data-tab="${k}" ${busy||failure?'disabled':''}>${icon(i,17)}${t}</button>`).join('')}</nav>
 <div id="panel" ${busy||failure?'inert':''}></div>
 <p class="footnote">上次發布於 ${published}（臺北時間）<br>草稿由議會成員共用。${canPublish?'確認預覽後，點選「發布」即可更新首頁。':'請交由發布者或最高管理員發布。'}</p></main>
 <aside id="look"><div class="phone-head"><b>手機預覽</b><button id="closePhone" class="ib" aria-label="關閉手機預覽">${icon('x')}</button></div><div class="device"><div id="preview"></div></div></aside></div>`
 $('#exit').onclick=exit
 if(failure){
  $('#export').onclick=backup;$('#again').onclick=exit
  if($('#retry'))$('#retry').onclick=()=>sync(failure.action,'同步完成')
 }
 $('#undo').onclick=()=>{if(previous.length&&!dirty()){draft=previous.pop();sync('save','已復原上一個動作')}}
 if(canPublish)$('#publish').onclick=()=>{
  if(dirty()){$('#brand').requestSubmit();return}
  const n=visibleData(draft).links.length
  confirmBox('發布首頁？','將公開 '+n+' 筆連結，'+(draft.links.length-n)+' 筆隱藏項目會留在雲端草稿。'+(!n?'首頁將清空。':''),'確認發布',()=>sync('publish','已發布，重新整理首頁即可查看'))
 }
 $('#phone').onclick=()=>{$('#look').classList.add('viewing');$('#closePhone').focus()}
 $('#closePhone').onclick=()=>{$('#look').classList.remove('viewing');$('#phone').focus()}
 root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{
  if(dirty()&&!confirm('外觀尚未儲存，要放棄這次修改嗎？'))return
  tab=b.dataset.tab;draw()
 })
 if(tab==='links')linksPanel()
 if(tab==='brand')brandPanel()
 if(tab==='backup')backupPanel()
 if(['stats','team'].includes(tab)&&!busy&&!failure)loadPanel(tab,turn)
 renderPortal($('#preview'),draft,true)
}
function linksPanel(){
 $('#panel').innerHTML=`<div class="addrow"><span>共 ${draft.links.length} 筆連結</span><button id="add" class="solid" ${draft.links.length>=80?'disabled':''}>${icon('add',18)} 新增連結</button></div>
 <div class="items">${draft.links.map((l,i)=>`<article class="row ${l.visible?'':'muted'}" data-idx="${i}">
 <div class="order">${button('up','up','上移「'+l.title+'」',!i)}${button('down','down','下移「'+l.title+'」',i===draft.links.length-1)}</div>
 <button class="itemTitle" data-do="edit"><span class="emblem">${icon(l.icon)}</span><span><strong>${esc(l.title)}</strong><small>${esc(l.category)} · ${esc(new URL(l.url).hostname)}${l.visible?'':' · 已隱藏'}</small></span></button>
 <div class="manage">${button('toggle',l.visible?'eye':'off',(l.visible?'隱藏':'顯示')+'「'+l.title+'」')}${button('edit','edit','編輯「'+l.title+'」')}${button('remove','trash','刪除「'+l.title+'」')}</div></article>`).join('')||'<p class="empty">尚無連結，可從上方新增第一筆。</p>'}</div>`
 $('#add').onclick=()=>edit(-1)
 root.querySelectorAll('[data-do]').forEach(b=>b.onclick=()=>{
  const i=Number(b.closest('article').dataset.idx),a=b.dataset.do,next=clone(draft),list=next.links,l=list[i]
  if(a==='edit')return edit(i)
  if(a==='remove')return confirmBox('刪除這筆連結？','「'+l.title+'」會從草稿中移除，可用復原取回。','移除',()=>{list.splice(i,1);update(next,'已從草稿移除')})
  if(a==='toggle'){l.visible=!l.visible;update(next,l.visible?'已顯示於預覽':'已隱藏，發布時會移出清單')}
  if(a==='up'||a==='down'){
   const j=i+(a==='up'?-1:1);if(!list[j])return
   ;[list[i],list[j]]=[list[j],list[i]];update(next)
   $('article[data-idx="'+j+'"] .itemTitle')?.focus({preventScroll:true})
  }
 })
}
function field(label,name,value,max,extra=''){
 return `<label class="field">${label}<input name="${name}" value="${esc(value)}" maxlength="${max}" ${extra}></label>`
}
function edit(i){
 const l=draft.links[i]||{title:'',desc:'',url:'',category:'',visible:true,icon:'link'}
 const cats=[...new Set(draft.links.map(x=>x.category))]
 const el=popup(`<h2 id="dialogtitle">${i<0?'新增':'編輯'}連結</h2><form class="fields">
 ${field('連結名稱','title',l.title,48,'required autofocus placeholder="例：議會直播與回放"')}
 ${field('網址','url',l.url,1500,'required type="url" placeholder="https://"')}
 ${field('補充說明（選填）','desc',l.desc,80)}
 ${field('分類','category',l.category,12,'required placeholder="選擇既有分類或輸入新名稱" list="cats"')}
 <datalist id="cats">${cats.map(c=>`<option value="${esc(c)}"></option>`).join('')}</datalist>
 <fieldset><legend>連結圖示</legend><div class="choices">${Object.entries(labels).map(([k,v])=>`<label title="${v}"><input type="radio" name="ico" value="${k}" aria-label="${v}" ${k===l.icon?'checked':''}><span>${icon(k,20)}</span></label>`).join('')}</div></fieldset>
 <label class="checkline"><input type="checkbox" name="visible" ${l.visible?'checked':''}> 顯示在首頁</label><p role="alert" class="error"></p>
 <div class="form-actions"><button type="button" class="sub cancel">取消</button><button class="solid">儲存連結</button></div></form>`)
 el.querySelector('.cancel').onclick=()=>el.close()
 el.querySelector('form').onsubmit=e=>{
  e.preventDefault();const f=Object.fromEntries(new FormData(e.target))
  try{
   const next=clone(draft)
   if(!isWeb(f.url.trim()))throw Error('請輸入完整的 https:// 或 http:// 網址。')
   const item={id:l.id||crypto.randomUUID(),title:f.title,url:f.url,desc:f.desc,category:f.category,icon:f.ico,visible:!!f.visible}
   if(i<0)next.links.push(item);else next.links[i]=item
   clean(next);el.close();update(next,'連結已加入草稿')
  }catch(err){el.querySelector('.error').textContent=err.message}
 }
}
function confirmBox(title,text,ok,fn){
 const el=popup(`<h2 id="dialogtitle">${esc(title)}</h2><p>${esc(text)}</p><div class="form-actions"><button class="sub cancel">取消</button><button class="solid yes">${esc(ok)}</button></div>`)
 el.querySelector('.cancel').onclick=()=>el.close()
 el.querySelector('.yes').onclick=()=>{el.close();fn()}
}
function brandPanel(){
 $('#panel').innerHTML=`<form id="brand" class="panel fields">
 <div class="upload"><img src="${esc(draft.logo||asset('congress.jpg'))}" alt="目前頭像" id="photo"><div>
 <button class="sub" id="choose" type="button">${icon('upload',17)} 更換頭像</button>
 <button class="bare" id="standard" type="button">還原原圖</button>
 <input type="file" hidden id="imagefile" accept="image/jpeg,image/png,image/webp"><small>JPG、PNG、WebP，最多 5 MB</small></div></div>
 ${field('網站名稱','name',draft.name,26,'required')}
 ${field('英文名稱','english',draft.english,66)}
 ${field('標語','byline',draft.byline,55)}
 ${field('Instagram 帳號','instagram',draft.instagram,30,'placeholder="ntut_sc"')}
 <fieldset><legend>主題色</legend><div class="swatches">${Object.entries(palette).map(([id,label])=>`<label><input type="radio" name="tone" value="${id}" ${draft.tone===id?'checked':''}><span class="theme-${id}">${label}</span></label>`).join('')}</div></fieldset>
 <p class="error" role="alert"></p><button class="solid">儲存外觀</button></form>`
 let logo=draft.logo
 $('#choose').onclick=()=>$('#imagefile').click()
 $('#standard').onclick=()=>{logo='';$('#photo').src=asset('congress.jpg');preview()}
 $('#imagefile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return
  if(file.size>5*1024*1024||!/^image\/(png|jpeg|webp)$/.test(file.type))return tell('請上傳 5 MB 以內的 JPG、PNG 或 WebP')
  try{
   const img=await createImageBitmap(file),s=Math.min(img.width,img.height),canvas=document.createElement('canvas')
   canvas.width=canvas.height=320
   canvas.getContext('2d').drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,320,320);img.close()
   logo=canvas.toDataURL('image/webp',.9)
   if(logo.length>225000){logo='';throw Error()}
   $('#photo').src=logo;preview()
  }catch{tell('讀取圖片失敗，請換一張再試。')}
 }
 function values(){return {...draft,...Object.fromEntries(new FormData($('#brand'))),logo}}
 function preview(){try{$('#brand').dataset.dirty='true';$('#undo').disabled=true;if($('#publish'))$('#publish').disabled=true;renderPortal($('#preview'),clean(values()),true);$('#brand .error').textContent=''}catch(e){$('#brand .error').textContent=e.message}}
 $('#brand').oninput=preview
 $('#brand').onsubmit=e=>{e.preventDefault();update(values(),'外觀已加入草稿')}
}
function download(name,value){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([value],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1200)
}
function backupPanel(){
 $('#panel').innerHTML=`<section class="panel"><h2>草稿備份</h2><p>備份包含隱藏的連結。換裝置或交接前，請下載一份保留。</p>
 <div class="actions"><button class="sub" id="download">${icon('download',17)} 匯出草稿</button><button class="sub" id="restore">${icon('upload',17)} 匯入檔案</button><input type="file" hidden id="back" accept=".json,application/json"></div>
 <hr><h2>載入已發布的版本</h2><p>使用目前網站的資料取代雲端草稿，未發布及隱藏的連結將從此草稿移除。</p>
 <button class="sub" id="reset">重新載入首頁內容</button></section>`
 $('#download').onclick=()=>download('ntut-sc-draft.json',JSON.stringify(draft,null,2))
 $('#restore').onclick=()=>$('#back').click()
 $('#back').onchange=async e=>{
  const file=e.target.files[0];if(!file)return
  try{
   if(file.size>950000)throw Error()
   const d=clean(JSON.parse(await file.text()))
   confirmBox('匯入草稿？','即將匯入 '+d.links.length+' 筆連結，並替換目前草稿。','匯入',()=>update(d,'已匯入草稿'))
  }catch{tell('無法匯入，請檢查檔案內容。')}
  e.target.value=''
 }
 $('#reset').onclick=()=>confirmBox('重新載入首頁內容？','未發布的修改與隱藏項目會從草稿移除，建議先匯出。','重新載入',async()=>{
  try{live=await getContent();update(clone(live),'已載入網站內容')}catch{tell('無法載入網站內容，已保留原草稿。')}
 })
}

async function loadPanel(which,turn){
 const p=$('#panel')
 p.innerHTML='<p class="empty">讀取中…</p>'
 try{
  const result=await call(which)
  if(turn!==seq)return
  if(which==='stats')statsPanel(result)
  else teamPanel(result.members)
 }catch(e){
  p.innerHTML=`<p class="warning">${esc(e.message)}</p><button class="sub">重新讀取</button>`
  p.querySelector('button').onclick=draw
 }
}
function statsPanel({counts,date}){
 const records=new Map([...live.links,...draft.links].map(l=>[l.id,l.title]))
 const rows=[...records].map(([id,title])=>[title,Object.hasOwn(counts,id)?counts[id]:[0,0,0,0]])
 rows.sort((a,b)=>b[1][2]-a[1][2])
 const row=([name,ns])=>`<tr><th scope="row">${esc(name)}</th>${ns.map(n=>'<td>'+Number(n).toLocaleString('zh-TW')+'</td>').join('')}</tr>`
 const sum=[0,1,2,3].map(i=>rows.reduce((n,x)=>n+x[1][i],0))
 $('#panel').innerHTML=`<section class="panel"><div class="addrow"><h2>點擊次數</h2><button class="sub" id="refresh">更新</button></div>
 <p>截至 ${esc(date)}，依臺北時間統計。只計算首頁連結的點擊，包含重複點擊。</p>
 <div class="scroll-table"><table><thead><tr><th>連結</th><th>今日</th><th>7 天</th><th>30 天</th><th>累計</th></tr></thead>
 <tbody>${rows.map(row).join('')}</tbody><tfoot>${row(['合計',sum])}</tfoot></table></div></section>`
 $('#refresh').onclick=draw
}
function batchImport(members,refresh){
 const opts=()=>Object.entries(roles).reverse().map(([k,v])=>`<option value="${k}">${v}</option>`).join('')
 const existing=new Set(members.map(m=>m.email))
 const dates=$('#invite')
 const start=dates.elements.start_on.value,end=dates.elements.end_on.value
 const el=popup(`<h2 id="dialogtitle">批次匯入人事名單</h2>
 <p>從 Excel 或 Google 試算表複製表格（含「電子信箱」欄標題），貼到下方。也可選擇匯出的 CSV UTF-8 或 TSV 檔。預設只匯入原表「學生議會」區段；已篩選的信箱清單可直接貼上。</p>
 <div class="fields"><label class="field">人事名單<textarea id="roster-text" rows="5" maxlength="200000" placeholder="在這裡貼上表格或信箱清單"></textarea></label>
 <label class="field">選取 CSV／TSV 檔<input id="roster-file" type="file" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"></label>
 <label class="field">匯入範圍<select id="roster-scope"><option value="council">只匯入學生議會區段（若表格含會別）</option><option value="all">所有資料（我已自行篩選）</option></select></label>
 <div class="actions"><button type="button" class="sub" id="roster-parse">預覽名單</button></div>
 <p class="note">表格僅在瀏覽器解析，只傳送選取的信箱、權限及任期，不儲存其他人事資料。</p><div id="roster-preview" aria-live="polite"></div></div>`,'bulk-box')
 const q=s=>el.querySelector(s)
 let candidates=[]
 const invalidate=()=>{candidates=[];q('#roster-preview').innerHTML=''}
 q('#roster-text').oninput=invalidate
 q('#roster-scope').onchange=invalidate
 q('#roster-file').onchange=async e=>{
  const f=e.target.files[0];if(!f)return
  if(f.size>800000)return tell('檔案太大，請分批匯入')
  q('#roster-text').value=await f.text();invalidate()
 }
 q('#roster-parse').onclick=()=>{
  try{
   const parsed=parseRoster(q('#roster-text').value,q('#roster-scope').value==='council')
   const skipped=parsed.emails.filter(email=>existing.has(email))
   candidates=parsed.emails.filter(email=>!existing.has(email))
   if(candidates.length>150)throw Error('每批最多 150 位新成員，請分批操作。')
   q('#roster-preview').innerHTML=`<div class="bulk-summary"><b>可新增 ${candidates.length} 人</b><small>重複 ${parsed.duplicates} 筆 · 已有權限 ${skipped.length} 人 · 略過其他會別 ${parsed.excluded} 筆 · 無效信箱 ${parsed.invalid} 筆</small></div>
   ${skipped.length?'<p class="note">已存在的成員將保留原權限與任期。</p>':''}
   ${candidates.length?`<div class="member-term"><label class="field">共同啟用日期<input type="date" id="bulk-start" value="${esc(start)}"></label><label class="field">共同到期日期<input type="date" id="bulk-end" value="${esc(end)}"></label></div>
   <label class="field">統一設定角色<select id="role-all">${opts()}</select></label>
   <div class="actions"><button type="button" class="bare" id="select-all">全選</button><button type="button" class="bare" id="select-none">取消全選</button></div>
   <div class="bulk-rows">${candidates.map((email,i)=>`<div class="bulk-row"><label><input type="checkbox" data-index="${i}" checked> <span>${esc(email)}</span></label><select aria-label="設定 ${esc(email)} 權限" data-bulk-role="${i}">${opts()}</select></div>`).join('')}</div>
   <button type="button" class="solid" id="bulk-submit">確認匯入</button>`:'<p>沒有可新增的信箱，請檢查欄位或範圍。</p>'}`
   if(!candidates.length)return
   const checks=()=>[...el.querySelectorAll('[data-index]')]
   q('#select-all').onclick=()=>checks().forEach(c=>c.checked=true)
   q('#select-none').onclick=()=>checks().forEach(c=>c.checked=false)
   q('#role-all').onchange=e=>el.querySelectorAll('[data-bulk-role]').forEach(s=>s.value=e.target.value)
   q('#bulk-submit').onclick=()=>{
    const start_on=q('#bulk-start').value||null,end_on=q('#bulk-end').value||null
    if(start_on&&end_on&&start_on>end_on)return tell('啟用日期不得晚於到期日期')
    const grants=checks().filter(c=>c.checked).map(c=>({email:candidates[Number(c.dataset.index)],role:q('[data-bulk-role="'+c.dataset.index+'"]').value,start_on,end_on}))
    if(!grants.length)return tell('請選擇至少一位成員')
    const summary=Object.keys(roles).map(k=>roles[k]+' '+grants.filter(g=>g.role===k).length+' 人').join('、')
    confirmBox('確認批次授予權限？',summary+'。啟用：'+(start_on||'即日起')+'，到期：'+(end_on||'無期限')+'。最高管理員可管理所有成員，已存在的帳號不會變更。','授予權限',async()=>{
     el.close();const panel=$('#panel');panel.inert=true
     try{
      const result=await call('bulkAdd',{members:grants})
      if(panel.isConnected)refresh(result.members)
      tell('成功新增 '+result.added+' 人，略過既有 '+result.skipped+' 人')
     }catch(e){tell(e.message)}finally{panel.inert=false}
    })
   }
  }catch(e){invalidate();tell(e.message)}
 }
}
function teamPanel(members){
 const opts=role=>Object.entries(roles).reverse().map(([k,v])=>`<option value="${k}" ${k===role?'selected':''}>${v}</option>`).join('')
 const fields=(m={})=>`<div class="member-term">
 <label class="field">啟用日期<input type="date" name="start_on" value="${esc(m.start_on||'')}"></label>
 <label class="field">到期日期<input type="date" name="end_on" value="${esc(m.end_on||'')}"></label></div>`
 const status=m=>m.term==='expired'?'已到期':m.term==='scheduled'?'尚未啟用':m.active?'已啟用 · 已綁定':'等待首次登入'
 const fmt=m=>[m.start_on?'自 '+m.start_on:'即日起',m.end_on?'至 '+m.end_on+'（含當日）':'無期限'].join(' · ')
 $('#panel').innerHTML=`<section class="panel"><h2>成員權限與任期</h2>
 <p>編輯者可改草稿、看統計。發布者也能更新首頁。最高管理員可增減成員、調整權限。啟用及到期日期使用臺北時間；到期當日 23:59:59 後停止存取。日期留空即不限。請保留至少一位已登入的永久最高管理員。</p>
 <form id="invite" class="fields">${field('Google 帳號','email','',254,'required type="email" autocomplete="off" placeholder="輸入完整信箱"')}
 <label class="field">權限<select aria-label="新增成員權限" name="role">${opts('editor')}</select></label>
 ${fields()}
 <div class="term-preset"><button class="sub" type="button" data-months="6">半年</button><button class="sub" type="button" data-months="12">一年</button><button class="sub" type="button" data-months="0">無期限</button></div>
 <div class="actions"><button class="solid">新增成員</button><button type="button" class="sub" id="batch-import">批次匯入人事名單</button></div></form>
 <p>新增後請將後台網址交給對方，系統不會寄信。首次登入會綁定 Google 帳號。到期成員可由管理員延長任期。</p><hr>
 ${members.map((m,i)=>`<div class="member"><span><b>${esc(m.email)}</b><small class="member-status">${status(m)} · ${roles[m.role]}</small><small>${fmt(m)}</small></span>
 ${account.email===m.email?'<b>本人</b>':`<form class="fields member-form" data-member="${i}"><label class="field">權限<select name="role" aria-label="調整 ${esc(m.email)} 的權限">${opts(m.role)}</select></label>${fields(m)}
 <div class="actions term-actions"><button class="sub" type="submit">儲存權限</button><button type="button" data-remove="${i}" class="bare">移除</button></div></form>`}</div>`).join('')}</section>`
 const change=(email,role,start_on=null,end_on=null)=>{
  if(start_on&&end_on&&start_on>end_on)return tell('啟用日期不得晚於到期日期')
  const label=role?roles[role]:'移除'
  confirmBox(role?'確認授予權限？':'移除成員？',email+' · '+label+(role?' · '+fmt({start_on,end_on}):'')+(role==='owner'?'。對方將能管理所有成員，包含你。':''),'確認',async()=>{
   const el=$('#panel');el.inert=true
   try{
    const result=await call(role?'setRole':'remove',{email,role,start_on,end_on})
    if(el.isConnected)teamPanel(result.members)
    tell('成員權限已更新')
   }catch(e){tell(e.message)}finally{el.inert=false}
  })
 }
 const values=form=>{const f=new FormData(form);return [f.get('role'),f.get('start_on')||null,f.get('end_on')||null]}
 $('#invite').onsubmit=e=>{
  e.preventDefault();const f=new FormData(e.target),email=f.get('email').trim().toLowerCase()
  if(members.some(m=>m.email===email))return tell('已在成員名單中，可直接修改權限')
  change(email,...values(e.target))
 }
 $('#batch-import').onclick=()=>batchImport(members,teamPanel)
 root.querySelectorAll('[data-months]').forEach(btn=>btn.onclick=()=>{
  const months=Number(btn.dataset.months),form=$('#invite')
  const taipei=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
  const start=form.elements.start_on.value||taipei
  if(!months){form.elements.end_on.value='';return}
  const [y,m,d]=start.split('-').map(Number)
  const last=new Date(Date.UTC(y,m-1+months+1,0)).getUTCDate()
  const end=new Date(Date.UTC(y,m-1+months,Math.min(d,last)))
  end.setUTCDate(end.getUTCDate()-1)
  form.elements.start_on.value=start;form.elements.end_on.value=end.toISOString().slice(0,10)
 })
 root.querySelectorAll('[data-member]').forEach(form=>form.onsubmit=e=>{
  e.preventDefault();change(members[form.dataset.member].email,...values(form))
 })
 root.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>change(members[b.dataset.remove].email))
}

window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]'))$('#look')?.classList.remove('viewing')})
login()
