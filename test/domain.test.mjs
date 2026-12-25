import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {primaryOrigin,previousHost,redirectPage} from '../server/domain.mjs'

const old='https://'+previousHost
const cookie='__Host-wx=g.example'
const redirect=(path,c='',method='GET')=>{
  const req=new Request(path,{headers:{cookie:c},method})
  return redirectPage(req,new URL(req.url))
}
test('old public links retain the path and attribution and use a fixed HTTPS host',()=>{
  for(const path of ['/','/cn/experts/?src=cn-experts','/us/experts/','/cn/pricing/','//test.invalid/?q=abc%23']){
    const r=redirect(old+path)
    assert.equal(r.status,308)
    assert.equal(r.headers.get('location'),primaryOrigin+path)
    assert.match(r.headers.get('cache-control'),/no-store/)
    assert.equal(new URL(r.headers.get('location')).hostname,'viewx.us')
  }
  assert.equal(redirect('http://viewx.us/us/','','HEAD').headers.get('location'),primaryOrigin+'/us/')
  assert.equal(redirect(primaryOrigin+'/'),null)
  assert.equal(redirect('http://127.0.0.1:8787/'),null)
})
test('old workspaces and in-flight returns survive without cross-site credential transfer',()=>{
  assert.equal(redirect(old+'/',cookie),null)
  assert.equal(redirect(old+'/?billing=pack','another=1; __Host-wx=w.example'),null)
  assert.equal(redirect(old+'/us/experts/',cookie).status,308)
  for (const path of ['/api/start','/api/pack/webhook','/api/billing/webhook','/api/owner','/api/backup']) {
    for (const method of ['GET','POST']) assert.equal(redirect(old+path,'',method),null)
  }
})
test('every sitemap item and canonical page uses the same primary hostname',()=>{
  const entries=[...readFileSync('public/sitemap.xml','utf8').matchAll(/<loc>([^<]+)<\/loc>/g)]
  assert.ok(entries.length>=11)
  for(const [,href] of entries) {
    const url=new URL(href)
    assert.equal(url.origin,primaryOrigin)
    if(url.pathname.endsWith('/')){
      const html=readFileSync('public'+url.pathname+'index.html','utf8')
      assert.ok(html.includes('rel="canonical" href="'+href+'"'),href)
      assert.ok(!html.includes(previousHost))
    }
  }
  assert.ok(readFileSync('public/robots.txt','utf8').includes(primaryOrigin+'/sitemap.xml'))
})
