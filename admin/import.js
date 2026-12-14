// Spreadsheet cells remain in the browser. Only selected grants are sent.
const emailPattern=/^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/
const sectionNames=new Set(['會本部','學生行政執行會','學生議會','學生評議會'])
const norm=s=>String(s??'').trim().normalize('NFKC')
function cells(text,delimiter){
 const rows=[];let row=[],cell='',quoted=false
 for(let i=0;i<text.length;i++){
  const c=text[i],next=text[i+1]
  if(c==='"'){
   if(quoted&&next==='"'){cell+='"';i++}
   else if(quoted||!cell)quoted=!quoted
   else cell+=c
  }else if(!quoted&&c===delimiter){row.push(cell);cell=''}
  else if(!quoted&&(c==='\n'||c==='\r')){
   row.push(cell);rows.push(row);row=[];cell=''
   if(c==='\r'&&next==='\n')i++
  }else cell+=c
 }
 if(quoted)throw Error('引號未結束，請重新複製表格或使用 CSV UTF-8。')
 row.push(cell);rows.push(row);return rows
}
export function parseRoster(text,councilOnly=true){
 if(typeof text!=='string'||text.length>200000)throw Error('表格內容過大，請分批匯入。')
 const rows=cells(text.replace(/^\uFEFF/,''),text.includes('\t')?'\t':',').map(r=>r.map(norm))
 const emailHeaders=new Set(['電子信箱','電子郵件','電子郵件地址','信箱','email','e-mail','google帳號','google信箱'])
 const header=rows.findIndex(r=>r.some(c=>emailHeaders.has(c.toLowerCase().replace(/\s+/g,''))))
 const emailCol=header<0?-1:rows[header].findIndex(c=>emailHeaders.has(c.toLowerCase().replace(/\s+/g,'')))
 const section=r=>r.find(c=>sectionNames.has(c))||''
 const hasSections=rows.some(r=>section(r)&&!r.some(c=>emailPattern.test(c)))
 const emails=[],seen=new Set();let current='',duplicates=0,excluded=0,invalid=0
 for(const row of rows.slice(header+1)){
  const heading=section(row)
  if(heading&&!row.some(c=>emailPattern.test(c))){current=heading;continue}
  const candidates=emailCol>=0?[row[emailCol]||'']:row
  const list=candidates.map(c=>c.toLowerCase()).filter(c=>c.length<=254&&emailPattern.test(c))
  if(!list.length){if(candidates.some(c=>c.includes('@')))invalid++;continue}
  if(councilOnly&&hasSections&&current!=='學生議會'){excluded+=list.length;continue}
  for(const email of list){if(seen.has(email))duplicates++;else{seen.add(email);emails.push(email)}}
 }
 return {emails,duplicates,excluded,invalid,hasSections}
}
