import {readFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const host='viewx.us'
const root='https://'+host
const urls=Array.from(readFileSync('public/sitemap.xml','utf8').matchAll(/<loc>([^<]+)<\/loc>/g),m=>m[1])
const [proof]=readdirSync('public').filter(x=>/^[a-f0-9]{32}\.txt$/.test(x))
assert.ok(proof)
const key=readFileSync('public/'+proof,'utf8').trim()
assert.equal(proof,key+'.txt')
const chosen=process.argv.slice(2).filter(s=>s!=='--send')
assert.ok(chosen.length>0,'Supply the changed public paths, one per argument')
const urlList=Array.from(new Set(chosen.map(path=>{
  if(path!=='/cn/meeting/field-sheet.pdf')assert.match(path,/^\/(?:[a-z0-9-]+\/)*$/)
  assert.ok(urls.includes(root+path))
  return root+path
})))
if(process.argv.includes('--send')){
  const config={redirect:'error',signal:AbortSignal.timeout(35000)}
  const keyLocation=root+'/'+proof
  const proofResponse=await fetch(keyLocation,config)
  assert.ok(proofResponse.ok)
  assert.equal((await proofResponse.text()).trim(),key)
  for(const url of urlList){
    const response=await fetch(url,config)
    assert.equal(response.status,200)
    if(url.endsWith('.pdf')){
      assert.match(response.headers.get('content-type')||'',/^application\/pdf/)
      const pdf=Buffer.from(await response.arrayBuffer())
      assert.ok(pdf.equals(readFileSync('public/cn/meeting/field-sheet.pdf')))
    }else assert.match(await response.text(),/万象/)
  }
  const r=await fetch('https://api.indexnow.org/indexnow',{...config,method:'POST',
    headers:{'Content-Type':'application/json; charset=utf-8'},
    body:JSON.stringify({host,key,keyLocation,urlList})})
  console.log(JSON.stringify({time:new Date().toISOString(),service:'IndexNow',status:r.status,urlList}))
  if(![200,202].includes(r.status))process.exitCode=1
}else console.log('Preview only',urlList)
