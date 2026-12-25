import assert from 'node:assert/strict'
import { cnTopics } from '../server/library.mjs'
import { usTopics } from '../server/library.mjs'
const base=process.argv.includes('--live')?'https://viewx.us':'http://127.0.0.1:8787'
async function get(endpoint,params,status=200){
  const res=await fetch(base+'/api/'+endpoint+'?'+new URLSearchParams(params),{redirect:'error',signal:AbortSignal.timeout(20000)})
  assert.equal(res.status,status)
  assert.equal(res.headers.has('set-cookie'),false)
  return res.json()
}
for(const [region,topics] of [['cn',cnTopics],['us',usTopics]]){
  const data=await get('library',{region})
  assert.equal(data.total,topics.length*3)
  assert.equal(data.items.length,topics.length*3)
  assert.deepEqual(data.topics,topics)
  for(const t of topics){
    const result=await get('personas',{region,mode:'vector',q:t.query,limit:3})
    assert.deepEqual(new Set(result.items.map(p=>p.id)),new Set(t.ids))
    assert.ok(result.items.every(p=>p.match.fieldEvidence===p.fieldStudy.signal))
    console.log(region,t.key,result.items.map(p=>p.id).join(', '))
  }
}
for(const endpoint of ['library','personas']){
  await get(endpoint,{region:'us',mode:'vector',q:'a'.repeat(240)})
  await get(endpoint,{region:'us',mode:'vector',q:'a'.repeat(241)})
  await get(endpoint,{region:'cn',mode:'vector',q:'研'.repeat(480)})
  await get(endpoint,{region:'us',mode:'vector',q:'a'.repeat(481)},400)
}
for(const q of [{region:'all'},{region:'cn',similar:'US-0243'}])await get('library',q,400)
const r=await get('personas',{region:'cn',mode:'vector',q:'接娃，不要上海',limit:100})
assert.ok(r.total>0&&r.items.every(p=>p.city!=='上海'))
console.log('10 scenario rankings, field-only catalog, exclusions and invalid inputs passed.')
