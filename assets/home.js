import {clean,asset,endpoint,getContent,renderPortal} from './common.js?v=2';
const root=document.getElementById('app')
async function show(){
 try{
  const d=new URL(import.meta.url).searchParams.has('v')?await getContent():clean(await (await fetch(asset('../data/links.json'))).json());document.title=d.name+'｜常用連結';
  renderPortal(root,d)
 }catch{
  root.innerHTML='<div class="empty">暫時無法載入連結，請稍後再試。<br><button class="sub">重新載入</button></div>';
  root.querySelector('button').onclick=show
 }
}
function count(e){
 const id=e.target.closest('a.destination')?.dataset.id
 if(!id||!e.isTrusted||e.defaultPrevented||e.button>1)return
 fetch(endpoint,{method:'POST',credentials:'omit',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'click',id})}).catch(()=>{})
}
root.addEventListener('click',count)
root.addEventListener('auxclick',count)
show()
