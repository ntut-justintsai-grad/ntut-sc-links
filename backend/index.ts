// Deploy as council. Google ID tokens are verified here, not by the Supabase JWT gateway.
import {createRemoteJWKSet,jwtVerify} from 'npm:jose@6.1.3'
const client='822789773606-872qgfr7diaenkjj09sb9ng4a3ebmo03.apps.googleusercontent.com'
const sites=['https://ntutsc.github.io','https://ntut-justintsai-grad.github.io']
const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))
// Same field allowlist as assets/common.js. Ignore all extra data.
export const labels={chat:"意見交流",search:"案件查詢",law:"法規",report:"財務",instagram:"Instagram",vote:"選舉",newspaper:"新聞",train:"交通",book:"閱讀",video:"影片",calendar:"行事曆",people:"團隊",link:"連結",file:"文件",mail:"信件",mic:"直播",form:"表單",megaphone:"公告",heart:"關懷",globe:"網站",school:"校園",scale:"權益"};
export const palette={sky:'晴空藍',rose:'磚瓦紅',ink:'墨青綠'}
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

Deno.serve(async http=>{
 const origin=http.headers.get('Origin')||''
 if(origin&&!sites.includes(origin))return new Response(null,{status:403})
 const headers={
  'Access-Control-Allow-Origin':origin||sites[0],'Vary':'Origin',
  'Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'GET, POST, OPTIONS',
  'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'
 }
 const send=(data:unknown,status=200)=>Response.json(data,{status,headers})
 const fail=(error:string,status:number)=>send({error},status)
 if(http.method==='OPTIONS')return new Response(null,{headers,status:204})
 let req,actor=null,google_id=null
 if(http.method==='GET')req={action:'live'}
 else if(http.method==='POST'){
  if(!origin||http.headers.get('content-type')?.split(';')[0]!=='application/json')return fail('invalid',400)
  if(+(http.headers.get('content-length')||0)>850000)return fail('invalid',413)
  let input
  try{input=await http.json()}catch{return fail('invalid',400)}
  const action=input?.action
  if(action==='click'){
   if(typeof input.id!=='string'||!/^[a-zA-Z0-9_-]{1,60}$/.test(input.id))return fail('invalid',400)
   req={action,id:input.id}
  }else{
   if(!['open','save','publish','stats','team','setRole','remove','bulkAdd'].includes(action))return fail('invalid',400)
   if(typeof input.token!=='string'||input.token.length>8192)return fail('login',401)
   try{
    const {payload:p}=await jwtVerify(input.token,keys,{
     algorithms:['RS256'],audience:client,issuer:['https://accounts.google.com','accounts.google.com'],
     maxTokenAge:'1h',requiredClaims:['sub','email','exp','iat','nonce']
    })
    if(typeof p.email!=='string'||p.email_verified!==true||!p.sub||p.nonce!==input.nonce||
       typeof input.nonce!=='string'||input.nonce.length<32||p.azp&&p.azp!==client) return fail('login',401)
    actor=p.email.toLowerCase()
    google_id=p.sub
   }catch{return fail('login',401)}
   req={action}
   if(action==='save'||action==='publish'){
    if(!Number.isSafeInteger(input.version))return fail('invalid',400)
    req.version=input.version
    if(action==='save'){
     try{req.doc=clean(input.doc)}catch{return fail('invalid',400)}
    }
   }
   if(action==='bulkAdd'){
    if(!Array.isArray(input.members)||input.members.length<1||input.members.length>150)return fail('invalid',400)
    req.members=input.members.map(item=>({email:item?.email,role:item?.role,start_on:item?.start_on??null,end_on:item?.end_on??null}))
   }
   if(action==='remove'||action==='setRole'){
    if(typeof input.email!=='string')return fail('invalid',400)
    req.email=input.email
    if(action==='setRole'){
     req.role=input.role
     for(const k of ['start_on','end_on']){
      if(Object.hasOwn(input,k)){
       if(input[k]!==null&&(typeof input[k]!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(input[k])))return fail('invalid',400)
       req[k]=input[k]
      }
     }
    }
   }
  }
 }else return fail('invalid',405)
 try{
  const key=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const auth:Record<string,string>={apikey:key,'Content-Type':'application/json'}
  if(!key.startsWith('sb_secret_'))auth.Authorization='Bearer '+key
  const result=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/rpc/sc_action',{
   method:'POST',headers:auth,body:JSON.stringify({req,actor,google_id}),signal:AbortSignal.timeout(8000)
  })
  if(!result.ok){console.error('RPC status',result.status);return fail('unavailable',503)}
  const data=await result.json()
  return send(data,data?.error==='denied'?403:data?.error==='conflict'?409:data?.error?400:200)
 }catch{return fail('unavailable',503)}
})
