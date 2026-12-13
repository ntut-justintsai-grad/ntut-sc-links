import {clean, visibleData} from '../assets/common.js'

// 若使用自訂網域或非預設分支，可明訂 repository 為「擁有者/儲存庫」。
export const options={repository:'',branch:'main',folder:''};
export function resolveRepo(loc=location,config=options){
 const source=loc.hostname.match(/^([a-z0-9-]+)\.github\.io$/i)
 const project=loc.pathname.split('/').filter(Boolean)[0]
 const repo=config.repository||(source?source[1]+'/'+(project&&project!=='admin'&&project!=='index.html'?project:loc.hostname):'')
 return /^[a-z0-9-]+\/[a-z0-9_.-]+$/i.test(repo)&&!repo.endsWith('/..')&&!repo.endsWith('/.')?repo:''
}
export const filePath=options.folder+'data/links.json'
export const serialize=d=>JSON.stringify(visibleData(d),null,2)+'\n'
function encode(s){
 let bytes=new TextEncoder().encode(s),raw=''
 for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.slice(i,i+8192))
 return btoa(raw)
}
function decode(s){return new TextDecoder().decode(Uint8Array.from(atob(s),c=>c.charCodeAt(0)))}

export async function publish(repo,token,base,draft,api=fetch){
 if(!repo||repo!==resolveRepo())throw Error('尚未設定 GitHub 專案，請先下載發布檔。')
 const path='https://api.github.com/repos/'+repo+'/contents/'+filePath
 const headers={Accept:'application/vnd.github+json',Authorization:'Bearer '+token}
 const request=async(url,init={})=>{
  const res=await api(url,{...init,headers:{...headers,...init.headers},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)})
  if(res.status===401||res.status===403)throw Error('授權失敗。請確認權杖有效，並具備此專案的 Contents 讀寫權限。')
  if(res.status===404)throw Error('找不到指定的儲存庫或連結檔，請確認專案權限與分支。')
  if(res.status===409||res.status===422)throw Error('GitHub 版本已有變更或分支受到保護，請先備份草稿並核對最新版本。')
  if(!res.ok)throw Error('GitHub 回應異常。請先檢查提交紀錄再嘗試發布。')
  return res.json()
 }
 const remote=await request(path+'?ref='+encodeURIComponent(options.branch))
 const previous=clean(JSON.parse(decode(remote.content)))
 if(serialize(previous)===serialize(draft))return {same:true}
 if(serialize(previous)!==serialize(base))throw Error('其他管理員已更新網站。請先匯出草稿，載入最新內容後再整合修改。')
 const response=await request(path,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({branch:options.branch,sha:remote.sha,message:'更新議會首頁連結與外觀',content:encode(serialize(draft))})})
 if(!response.commit?.sha)throw Error('尚未取得提交紀錄，請到 GitHub 查看。')
 return {same:false,sha:response.commit.sha}
}
