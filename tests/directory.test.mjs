import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {clean,visibleData,isWeb,esc,renderPortal} from '../assets/common.js'
import {resolveRepo,publish,serialize} from '../admin/github.js'

const current=clean(JSON.parse(await readFile(new URL('../data/links.json',import.meta.url),'utf8')))
globalThis.location={hostname:'example.github.io',pathname:'/congress/admin/'}
const repository=resolveRepo()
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
test('可移轉 GitHub Pages 帳號及更名',()=>{
 assert.equal(repository,'example/congress')
 assert.equal(resolveRepo({hostname:'new-owner.github.io',pathname:'/new-name/admin/'}),'new-owner/new-name')
 assert.equal(resolveRepo({hostname:'council.github.io',pathname:'/admin/'}),'council/council.github.io')
 assert.equal(resolveRepo({hostname:'localhost',pathname:'/admin/'}),'')
})
test('GitHub 提交使用原始版本的 SHA、正確的中文編碼及公開清單',async()=>{
 const calls=[]
 const api=async(url,init)=>{
  calls.push([url,init])
  return init.method==='PUT'?Response.json({commit:{sha:'new'}}):Response.json({sha:'old',content:Buffer.from(serialize(current)).toString('base64')})
 }
 const out=await publish(repository,'mock',current,after,api)
 assert.equal(out.sha,'new');assert.equal(calls.length,2)
 const payload=JSON.parse(calls[1][1].body)
 assert.equal(calls[1][0],'https://api.github.com/repos/example/congress/contents/data/links.json')
 assert.equal(payload.sha,'old')
 assert.deepEqual(JSON.parse(Buffer.from(payload.content,'base64')),visibleData(after))
})
test('版本衝突與未授權時停止寫入',async()=>{
 let requests=0
 const conflict=async()=>{requests++;return Response.json({sha:'changed',content:Buffer.from(serialize({...current,name:'新版'})).toString('base64')})}
 await assert.rejects(publish(repository,'mock',current,after,conflict),/其他管理員/)
 assert.equal(requests,1)
 await assert.rejects(publish(repository,'mock',current,after,async()=>new Response(null,{status:403})),/授權失敗/)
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
