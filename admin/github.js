import {endpoint} from '../assets/common.js?v=2'

// Kept at the original module path so both GitHub Pages URLs use the same cloud editor.
export const googleClient='822789773606-872qgfr7diaenkjj09sb9ng4a3ebmo03.apps.googleusercontent.com'
const errors={login:'登入已逾時或驗證失敗，請重新登入。',denied:'此 Google 帳號尚未取得有效權限、權限尚未啟用或已到期，請聯絡議會管理員。',conflict:'已有其他人更新內容。請先匯出手上的草稿，再重新載入。',last_owner:'請先讓另一位永久最高管理員登入，才能移除或調整目前的永久管理員。',invalid:'資料格式有誤，請檢查後再試。'}
export async function request(action,identity,data={},transport=fetch){
 let res,result
 try{
  res=await transport(endpoint,{method:'POST',credentials:'omit',cache:'no-store',headers:{'content-type':'application/json'},
   body:JSON.stringify({...data,action,token:identity.token,nonce:identity.nonce}),signal:AbortSignal.timeout(16000)})
  result=await res.json()
 }catch{throw Error('連線中斷，請確認網路後再試。')}
 if(!res.ok||result.error)throw Object.assign(Error(errors[result.error]||'雲端暫時無法連線，請稍後再試。'),{code:result.error})
 return result
}
