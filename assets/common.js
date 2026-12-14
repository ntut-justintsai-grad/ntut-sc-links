import {icons} from './icons.js';

export const labels={chat:"意見交流",search:"案件查詢",law:"法規",report:"財務",instagram:"Instagram",vote:"選舉",newspaper:"新聞",train:"交通",book:"閱讀",video:"影片",calendar:"行事曆",people:"團隊",link:"連結",file:"文件",mail:"信件",mic:"直播",form:"表單",megaphone:"公告",heart:"關懷",globe:"網站",school:"校園",scale:"權益"};
export const palette={sky:'晴空藍',rose:'磚瓦紅',ink:'墨青綠'}
export const asset=file=>new URL(file,import.meta.url).href
export const siteUrl=()=>new URL('../',import.meta.url).href
export function esc(s){
 return String(s??'').replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
}
export function icon(id,size=22){
 const path=Object.hasOwn(icons,id)?icons[id]:icons.link;
 return '<svg aria-hidden="true" focusable="false" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>'
}
export const isWeb=u=>{
 try{
  const p=new URL(u)
  return /^https?:\/\//i.test(u)&&!!p.hostname&&!p.username&&!p.password&&!/[\s\\]/.test(u)
 }catch{return false}
};
export function clean(d){
 const str=(v,max,min=0)=>{if(typeof v!=='string'||v.trim().length<min||v.trim().length>max)throw Error('請檢查必填欄位及字數限制。');return v.trim()}
 const name=str(d.name,26,1),english=str(d.english,66),byline=str(d.byline,55),instagram=str(d.instagram,30).replace(/^@/,'')
 if(!/^[a-zA-Z0-9_.]*$/.test(instagram))throw Error('Instagram 請填帳號，無需貼上網址。')
 if(!Object.hasOwn(palette,d.tone))throw Error('請選擇主題色。')
 const logo=str(d.logo,225000);
 if(logo&&!/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+=*$/.test(logo))throw Error('請重新上傳 JPG、PNG 或 WebP 圖片。')
 const ids=new Set()
 if(!Array.isArray(d.links)||d.links.length>80)throw Error('最多可放 80 筆連結。')
 const links=d.links.map(l=>{
  if(!/^[a-zA-Z0-9_-]{1,60}$/.test(l.id)||ids.has(l.id)||typeof l.visible!=='boolean')throw Error('連結識別碼重複或資料格式錯誤。')
  ids.add(l.id)
  if(!isWeb(l.url))throw Error('請輸入完整的 https:// 或 http:// 網址。')
  return {id:str(l.id,60,1),category:str(l.category,12,1),title:str(l.title,48,1),desc:str(l.desc,80),url:str(l.url,1500,1),icon:Object.hasOwn(labels,l.icon)?l.icon:'link',visible:l.visible}
 })
 return {name,english,byline,instagram,tone:d.tone,logo,links}
}
export function visibleData(d){
 const doc=clean(d)
 doc.links=doc.links.filter(l=>l.visible)
 return doc
}
export const endpoint='https://slwoznvcagrezubuwggj.supabase.co/functions/v1/council'
export async function getContent(){
 const r=await fetch(endpoint,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(14000)})
 if(!r.ok)throw Error('暫時無法讀取連結。')
 return clean(await r.json())
}
export function tell(message){
 let t=document.getElementById('notice')
 if(!t){t=document.createElement('div');t.id='notice';t.role='status';document.body.append(t)}
 clearTimeout(t.timer); t.textContent=message;t.classList.add('show');t.timer=setTimeout(()=>t.classList.remove('show'),3200)
}
export async function copy(value) {
 try{await navigator.clipboard.writeText(value);tell('已複製連結');return true}
 catch{window.prompt('請複製以下內容',value);return false}
}
export function popup(content,cls=''){
 const dialog=document.createElement('dialog');dialog.className='box '+cls
 dialog.innerHTML='<button type="button" class="ib close" aria-label="關閉">'+icon('x',20)+'</button>'+content
 dialog.setAttribute('aria-labelledby','dialogtitle')
 dialog.querySelector('.close').onclick=()=>dialog.close()
 dialog.addEventListener('click',ev=>{if(ev.target===dialog){const b=dialog.getBoundingClientRect();if(ev.clientX<b.left||ev.clientX>b.right||ev.clientY<b.top||ev.clientY>b.bottom)dialog.close()}})
 dialog.addEventListener('close',()=>dialog.remove())
 document.body.append(dialog);dialog.showModal()
 return dialog
}
function share(item,site=false){
 const {title,url}=item;
 if(site&&location.protocol==='file:'){tell('請在網站上線後分享首頁，或點選個別連結旁的分享按鈕。');return}
 const el=popup(`<div class="share-mark">${icon(site?'share':item.icon,26)}</div><div class="overline">${site?'分享議會首頁':'分享這個連結'}</div><h2 id="dialogtitle">${esc(title)}</h2>
 <div class="url-row"><input aria-label="連結網址" readonly value="${esc(url)}"/><button type="button" class="solid" id="copy">${icon("copy",18)} 複製</button></div>
 <div class="sharelist">${navigator.share?'<button class="sub" id="system">更多分享方式</button>':''}
 <a target="_blank" rel="noopener noreferrer" class="sub" href="https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}">分享至 LINE</a></div>`,'sharebox')
 el.querySelector('input').onclick=e=>e.target.select()
 el.querySelector('#copy').onclick=async e=>{
  const btn=e.currentTarget
  if(await copy(url))btn.innerHTML=icon('check',18)+' 已複製'
 }
 const system=el.querySelector('#system')
 if(system)system.onclick=async()=>{try{await navigator.share({title,url})}catch(e){if(e.name!=='AbortError')tell('請直接複製網址')}}
}
export function renderPortal(root,data,preview=false){
 const d=visibleData(data), links=d.links, categories=[...new Set(links.map(v=>v.category))]
 const photo=d.logo||asset('congress.jpg')
 const top=siteUrl()
 root.className='portal theme-'+d.tone+(preview?' mini':'')
 root.innerHTML=`<div class="skyline" aria-hidden="true"><div class="clouds"></div><div class="school"></div><div class="city"></div><div class="grain"></div></div>
 <main class="column">
  <header class="profile">
   <div class="tools">${d.instagram?`<a class="round" href="https://www.instagram.com/${esc(d.instagram)}/" target="_blank" rel="noopener noreferrer" aria-label="Instagram @${esc(d.instagram)}">${icon('instagram',21)}</a>`:'<span></span>'}
   <button class="round share-page" aria-label="分享首頁" title="分享首頁">${icon('share',20)}</button></div>
   <img class="badge" src="${esc(photo)}" width="94" height="94" alt="${esc(d.name)}標誌">
   <h1 class="${d.name.length>9?'long':''}">${esc(d.name)}</h1>
   ${d.english?`<p class="english" lang="en">${esc(d.english)}</p>`:''}
   ${d.byline?`<p class="motto">${esc(d.byline)}</p>`:''}
  </header>
  ${categories.length>1?`<nav aria-label="連結分類" class="tabs">${['全部',...categories].map((s,i)=>`<button data-index="${i}" aria-pressed="${i===0}" type="button">${esc(s)}</button>`).join('')}</nav>`:''}
  <section class="results" aria-label="常用連結" aria-live="polite"></section>
  <footer>${d.instagram?`<a target="_blank" rel="noopener noreferrer" href="https://www.instagram.com/${esc(d.instagram)}/">${icon('instagram',16)} @${esc(d.instagram)}</a>`:''}
  ${!preview?`<a href="${esc(top)}admin/" aria-label="進入網站管理">${icon('lock',14)} 網站管理</a>`:''}</footer>
 </main>`
 root.querySelector('.share-page').onclick=()=>share({title:d.name,url:top},true)
 const list=root.querySelector('.results')
 function filter(idx=0){
  const items=idx?links.filter(l=>l.category===categories[idx-1]):links
  list.innerHTML=items.map((l,i)=>`<article class="tile color-${categories.indexOf(l.category)%3}">
   <a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" class="destination" data-id="${esc(l.id)}">
   <span class="emblem">${icon(l.icon,25)}</span>
   <span class="details"><strong>${esc(l.title)}</strong>${l.desc?`<small>${esc(l.desc)}</small>`:''}</span></a>
   <button class="ib more" data-share="${i}" title="分享連結" aria-label="分享「${esc(l.title)}」">${icon('more',22)}</button>
  </article>`).join('')||'<p class="empty">目前沒有公開的連結。</p>'
  list.querySelectorAll('[data-share]').forEach(btn=>btn.onclick=()=>share(items[Number(btn.dataset.share)]))
 }
 const btns=root.querySelectorAll('.tabs button')
 btns.forEach(b=>b.onclick=()=>{
  btns.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));filter(Number(b.dataset.index))
 })
 filter()
}
