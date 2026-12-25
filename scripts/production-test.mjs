import assert from 'node:assert/strict'
const base='https://viewx.us'
let cookie=''
async function request(path,data) {
  const headers={'x-persona-app':'1','content-type':'application/json',origin:base}
  if(cookie)headers.cookie=cookie
  const r=await fetch(base+path,{headers,signal:AbortSignal.timeout(55000),method:data===undefined?'GET':'POST',body:data===undefined?undefined:JSON.stringify(data)})
  console.log(path, r.status)
  assert.equal(r.status,200)
  if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
  return r.headers.get('content-type')?.includes('json')?r.json():r.text()
}
for (const path of ['/','/cn/pricing/','/cn/speaking/','/us/','/us/library/','/cn/meeting/','/cn/experts/','/us/experts/','/cn/screen/','/us/pilot/','/cn/size/','/us/pickup/','/cn/probes/','/us/probes/','/examples/price/','/examples/purchase/','/examples/onboarding/']) {
  const html = await request(path)
  assert.ok(html.includes('万象'), path + ' missing brand')
  if (path === '/us/' || path === '/us/experts/') {
    assert.ok(html.includes('href="/us/library/"'), path + ' missing US library link')
  }
  if (path === '/us/library/') {
    assert.ok(html.includes('<link rel="canonical" href="' + base + path + '">'), 'Incorrect US library canonical URL')
  }
}
assert.ok((await request('/sitemap.xml')).includes('<loc>' + base + '/us/library/</loc>'), 'US library missing from sitemap')
const start=await request('/api/start',{source:'qa'})
console.log({packMode:start.packMode,ai:start.model,audit:start.ops.ok})
assert.equal(start.packMode,'live')
assert.equal(start.model,true)
assert.equal(start.regions.reduce((n,r)=>n+r.count,0),10000)
assert.equal(start.ops.ok,true)
for(const region of start.regions){
  const {total}=await request('/api/personas?region='+region.id+'&limit=1')
  assert.equal(total,region.count)
}
if(process.argv.includes('--interview')){
  const t=Date.now()
  const study=await request('/api/studies',{question:'如果让你用一款新的语音备忘录工具代替打字，你最关心什么？',ids:['CN-0001','CN-0002']})
  const report=study.rounds[0]
  console.log({mode:report.mode,limitations:report.limitations,time:Date.now()-t,reply:report.responses[0].answer})
  assert.equal(report.responses.length,2)
  assert.ok((await request('/api/studies/'+study.id+'/remove',{})).removed)
}
