import {getContent,renderPortal} from './common.js';
const root=document.getElementById('app')
async function show(){
 try{
  const d=await getContent();document.title=d.name+'｜常用連結';
  renderPortal(root,d)
 }catch{
  root.innerHTML='<div class="empty">暫時無法載入連結，請稍後再試。<br><button class="sub">重新載入</button></div>';
  root.querySelector('button').onclick=show
 }
}
show()
