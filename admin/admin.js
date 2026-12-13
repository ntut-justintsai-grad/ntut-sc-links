import {icon,esc,asset,siteUrl,labels,palette,clean,isWeb,getContent,visibleData,renderPortal,popup,tell} from '../assets/common.js'
import {resolveRepo,options,filePath,serialize,publish} from './github.js'
const root=document.getElementById('editor')
const $=s=>root.querySelector(s)
const key='ntut-sc-draft:'+siteUrl()
let draft,base,live,tab='links',previous=[],saved=true,changedElsewhere=false
let offline=location.protocol==='file:'
const repo=offline?'':resolveRepo()
const code=repo?'https://github.com/'+repo:''
const clone=val=>JSON.parse(JSON.stringify(val))
function remember(){
 try{localStorage.setItem(key,JSON.stringify({draft,base}));saved=true}catch{saved=false}
}
function update(data,message){
 try{
  const next=clean(data)
  previous.push(draft);if(previous.length>16)previous.shift()
  draft=next;remember();draw()
  if(message)tell(message)
  return true
 }catch(err){tell(err.message);return false}
}
function button(action,ico,title,disabled=false){
 return `<button type="button" class="ib" data-do="${action}" title="${esc(title)}" aria-label="${esc(title)}" ${disabled?'disabled':''}>${icon(ico,18)}</button>`
}
function status(){
 const count=visibleData(draft).links.length
 return [count+' 筆顯示', (draft.links.length-count)+' 筆隱藏', !saved?'草稿無法存入瀏覽器':serialize(draft)===serialize(base)?'與發布內容相同':'草稿已儲存在此瀏覽器'].join(' · ')
}
function draw(){
 root.innerHTML=`<header class="top"><div class="bar">
  <a class="homebrand" href="${esc(siteUrl())}"><img alt="" src="${esc(draft.logo||asset('congress.jpg'))}"><b>${esc(draft.name)}</b></a>
  <div class="actions"><a class="bare viewpage" href="${esc(siteUrl())}" target="_blank" rel="noopener">查看首頁</a><button class="sub phone-btn" id="phone">${icon('smartphone',17)} 預覽</button><button class="solid" id="publish">${icon('cloud',18)} 發布</button></div>
 </div></header>
 <div class="desk"><main class="workspace">
  <div class="intro"><div><h1>網站管理</h1><p role="status">${status()}</p></div><button class="sub" id="undo" ${previous.length?'':'disabled'}>${icon('undo',17)} 復原</button></div>
  ${changedElsewhere?'<p class="warning">已有新版內容。請先備份草稿，再從「備份與還原」載入新版。</p>':''}
  <nav class="sections">${[['links','link','管理連結'],['brand','palette','首頁外觀'],['backup','folder','備份與還原']].map(([k,i,t])=>`<button aria-pressed="${tab===k}" data-tab="${k}">${icon(i,17)}${t}</button>`).join('')}</nav>
  <div id="panel"></div>
  <p class="footnote">在這裡修改只會更新本機草稿。網站會在 GitHub 接受發布後更新。</p>
 </main>
 <aside id="look"><div class="phone-head"><b>手機預覽</b><button id="closePhone" class="ib" aria-label="關閉手機預覽">${icon('x')}</button></div><div class="device"><div id="preview"></div></div></aside>
 </div>`
 $('#undo').onclick=()=>{if(previous.length){draft=previous.pop();remember();draw();tell('已復原上一個動作')}}
 $('#publish').onclick=()=>{
  if(tab==='brand'&&$('#brand')?.dataset.dirty==='true'){
   $('#brand').requestSubmit()
   if($('#brand')?.dataset.dirty==='true')return
  }
  publishDialog()
 }
 $('#phone').onclick=()=>{$('#look').classList.add('viewing');$('#closePhone').focus()}
 $('#closePhone').onclick=()=>{$('#look').classList.remove('viewing');$('#phone').focus()}
 root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;draw()})
 if(tab==='links')linksPanel()
 if(tab==='brand')brandPanel()
 if(tab==='backup')backupPanel()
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
   clean(next);el.close();update(next,'連結已儲存為草稿')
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
 function preview(){try{$('#brand').dataset.dirty='true';renderPortal($('#preview'),clean(values()),true);$('#brand .error').textContent=''}catch(e){$('#brand .error').textContent=e.message}}
 $('#brand').oninput=preview
 $('#brand').onsubmit=e=>{e.preventDefault();update(values(),'外觀已儲存為草稿')}
}
function download(name,value){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([value],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1200)
}
function backupPanel(){
 $('#panel').innerHTML=`<section class="panel"><h2>草稿備份</h2><p>備份包含隱藏的連結。換裝置或交接前，請下載一份保留。</p>
 <div class="actions"><button class="sub" id="download">${icon('download',17)} 匯出草稿</button><button class="sub" id="restore">${icon('upload',17)} 匯入檔案</button><input type="file" hidden id="back" accept=".json,application/json"></div>
 <hr><h2>載入已發布的版本</h2><p>使用目前網站的資料取代本機草稿，未發布及隱藏的連結將從此草稿移除。</p>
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
  try{live=await getContent();base=live;changedElsewhere=false;update(clone(live),'已載入網站內容')}catch{tell('無法載入網站內容，已保留原草稿。')}
 })
}
function publishDialog(){
 const doc=visibleData(draft),skip=draft.links.length-doc.links.length
 const el=popup(`<h2 id="dialogtitle">發布首頁</h2>
 <p>將發布 ${doc.links.length} 筆連結。${skip?'另有 '+skip+' 筆隱藏連結只保留在本機草稿。':''}</p>
 ${!doc.links.length?'<p class="warning">發布後首頁將沒有任何連結。</p>':''}
 ${repo?`<p class="repo">${esc(repo)} · ${esc(options.branch)}</p>
 <form class="fields" autocomplete="off"><label class="field">GitHub 細粒度存取權杖<input type="password" name="token" autocomplete="off" placeholder="github_pat_…" required></label>
 <p class="note">僅開放此專案的 Contents 讀寫權限。權杖直接送往 GitHub，本頁不會儲存。<a href="https://github.com/settings/personal-access-tokens/new" rel="noopener noreferrer" target="_blank">建立權杖</a></p>
 <p class="error" role="alert"></p><button class="solid">${icon('cloud',18)} 確認發布至 GitHub</button></form>
 <hr><details><summary>使用 GitHub 網頁提交</summary><p>下載檔案後，在 GitHub 將它上傳至 <b>${esc(options.folder)}data</b> 資料夾取代原檔，並按 Commit changes。</p>
 <a class="bare" href="${code}/upload/${encodeURIComponent(options.branch)}/${esc(options.folder)}data" target="_blank" rel="noopener noreferrer">開啟上傳頁面</a></details>`:
 '<p class="note">目前為本機預覽。下載發布檔後，可將它放進 GitHub 專案的 data 資料夾，取代原本的 links.json。從 GitHub Pages 開啟後台可直接發布。</p>'}
 <button class="sub file-btn">${icon('download',17)} 下載發布檔 links.json</button>`,'publishing')
 el.querySelector('.file-btn').onclick=()=>download('links.json',serialize(draft))
 const form=el.querySelector('form')
 if(!form)return
 form.onsubmit=async e=>{
  e.preventDefault()
  const btn=form.querySelector('button'),field=form.elements.namedItem('token'),error=form.querySelector('.error')
  if(!field.value.trim().startsWith('github_pat_')){error.textContent='請使用限定單一專案的 GitHub 細粒度權杖。';return}
  btn.disabled=true;btn.textContent='正在確認版本…';error.textContent=''
  const snapshot=clone(draft)
  let token=field.value.trim();field.value=''
  try{
   const res=await publish(repo,token,base,snapshot)
   base=live=doc;previous=[];changedElsewhere=false;remember();draw()
   el.innerHTML=`<h2 id="dialogtitle">${res.same?'GitHub 已是相同版本':'已提交至 GitHub'}</h2>
    <p>GitHub Pages 完成部署後，首頁會顯示新內容。</p><div class="form-actions"><a class="sub" href="${code}/commits/${encodeURIComponent(options.branch)}" target="_blank" rel="noopener noreferrer">查看提交紀錄</a><button class="solid">完成</button></div>`
   el.querySelector('button').onclick=()=>el.close()
  }catch(err){error.textContent=err instanceof TypeError||err.name==='TimeoutError'?'連線中斷。請先到 GitHub 確認提交紀錄，再決定是否重試。':err.message}
  finally{token='';btn.disabled=false;btn.textContent='確認發布至 GitHub'}
 }
}
async function init(){
 try{
  live=await getContent();draft=clone(live);base=live
  try{
   const cache=JSON.parse(localStorage.getItem(key))
   if(cache){
    const old=clean(cache.draft),origin=clean(cache.base)
    if(serialize(old)===serialize(live)||serialize(live)===serialize(origin)){draft=old}
    else if(serialize(old)!==serialize(origin)||old.links.some(l=>!l.visible)){draft=old;base=origin;changedElsewhere=true}
   }
  }catch{}
  draw()
 }catch(error){root.innerHTML='<div class="empty">無法載入首頁資料。<br><button class="sub">再試一次</button></div>';root.querySelector('button').onclick=init}
}
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]'))$('#look')?.classList.remove('viewing')})
init()
