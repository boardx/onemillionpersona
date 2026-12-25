// Read-only site migration checks. Do not use any workspace or operator credentials.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {primaryOrigin, previousHost} from '../server/domain.mjs'
const old='https://'+previousHost
const get=(url,headers={})=>fetch(url,{headers,redirect:'manual',signal:AbortSignal.timeout(30000)})
const sitemap = readFileSync('public/sitemap.xml','utf8')
const paths = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g),([,url])=>new URL(url).pathname)
for (const path of [...paths,'/robots.txt','/sitemap.xml']) {
  const before=await get(old+path+'?src=qa')
  assert.equal(before.status,308,'old host '+path)
  assert.equal(before.headers.get('location'),primaryOrigin+path+'?src=qa')
  const now=await get(primaryOrigin+path)
  assert.equal(now.status,200,'new host '+path)
  if(path.endsWith('.pdf')){
    const pdf=Buffer.from(await now.arrayBuffer())
    assert.ok(pdf.equals(readFileSync('public'+path)))
  }else{
    const text=await now.text()
    assert.ok(!text.includes(previousHost),path)
    if(path.endsWith('/'))assert.ok(text.includes('rel="canonical" href="'+primaryOrigin+path+'"'),path)
    if(path==='/robots.txt')assert.ok(text.includes(primaryOrigin+'/sitemap.xml'))
    if(path==='/sitemap.xml')assert.equal(text.trim(),sitemap.trim())
  }
  console.log(path,'308 → 200')
}
const oldBrowser=await get(old+'/?billing=pack',{cookie:'__Host-wx=w.dummy'})
assert.equal(oldBrowser.status,200)
assert.equal(oldBrowser.headers.get('x-robots-tag'),'noindex')
assert.match(oldBrowser.headers.get('cache-control'),/no-store/)
assert.ok((await oldBrowser.text()).includes('万象'))
const api=await get(old+'/api/owner')
assert.equal(api.status,403)
assert.ok(!api.headers.has('location'))
const http=await get('http://viewx.us/cn/experts/?src=qa')
assert.ok([301,302,307,308].includes(http.status),'HTTP '+http.status)
assert.equal(http.headers.get('location'),primaryOrigin+'/cn/experts/?src=qa')
console.log('Old workspaces, protected API and HTTP upgrade passed.')
