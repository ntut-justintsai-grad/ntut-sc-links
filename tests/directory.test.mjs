import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {clean,visibleData,isWeb,esc,renderPortal} from '../assets/common.js'
import {request} from '../admin/github.js'

const current=clean(JSON.parse(await readFile(new URL('../data/links.json',import.meta.url),'utf8')))
globalThis.location={hostname:'example.github.io',pathname:'/congress/admin/'}
const serialize=d=>JSON.stringify(visibleData(d))
const after=structuredClone(current)
after.links.unshift({...current.links[0],id:'new-link',title:'使用者測試',url:'https://example.org/'})
after.links[1].visible=false
after.links.splice(1,0,after.links.pop())

test('初始資料與篩選',()=>{
 assert.equal(visibleData(after).links.length,current.links.length)
 assert.equal(visibleData(after).links[0].title,'使用者測試')
 assert.equal(visibleData(after).links[1].id,current.links.at(-1).id)
 assert(!serialize(after).includes(current.links[0].url))
})
test('拒絕無效網址及重複 ID，文字須跳脫',()=>{
 for (const url of ['','javascript:alert(1)','data:text/html,hello','//example.org','https://a:b@example.org','https://a.xyz/x y'])assert(!isWeb(url))
 assert(isWeb('https://example.org/議會?q=學生'))
 assert.throws(()=>clean({...current,links:[current.links[0],current.links[0]]}))
 assert.throws(()=>clean({...current,logo:'https://example.org/track.png'}))
 assert(!esc('<img src=x onerror="a">').includes('<'))
})
test('後台僅以 Google 登入資料呼叫議會端點，不傳 GitHub 權杖',async()=>{
 const out=await request('save',{token:'sample',nonce:'challenge'},{version:9,doc:after},async(url,init)=>{
  assert.match(url,/\.supabase\.co\/functions\/v1\/council$/)
  assert.equal(init.credentials,'omit')
  const body=JSON.parse(init.body)
  assert.equal(body.version,9)
  assert.equal(body.action,'save')
  assert.equal(body.token,'sample')
  assert.equal(body.nonce,'challenge')
  assert.deepEqual(body.doc,after)
  return Response.json({version:10})
 })
 assert.equal(out.version,10)
})
test('版本衝突、未登入、無權限時提示處理方式',async()=>{
 for(const [error,status] of [['conflict',409],['login',401],['denied',403]]){
  await assert.rejects(request('publish',{}, {},async()=>Response.json({error},{status})),{code:error})
 }
})
test('前端和雲端使用相同的連結資料格式',async()=>{
 const get=f=>readFile(new URL('../'+f,import.meta.url),'utf8')
 const [source,edge]=await Promise.all([get('assets/common.js'),get('backend/index.ts')])
 assert(edge.includes(source.slice(source.indexOf('export const isWeb='),source.indexOf('export function visibleData')).trim()))
})
test('首頁不渲染已隱藏的連結，分類可切換',()=>{
 const buttons=[0,1,2,3].map(index=>({dataset:{index},setAttribute(){}}))
 const list={querySelectorAll:()=>[]},share={}
 const root={querySelector:s=>s==='.results'?list:share,querySelectorAll:()=>buttons}
 renderPortal(root,after)
 assert.equal((list.innerHTML.match(/<article/g)||[]).length,current.links.length)
 assert(!list.innerHTML.includes(current.links[0].url))
 buttons[1].onclick()
 assert(list.innerHTML.includes('使用者測試'))
 assert(!list.innerHTML.includes('學生會費月報表'))
 buttons[0].onclick()
 assert(list.innerHTML.includes('學生會費月報表'))
})
