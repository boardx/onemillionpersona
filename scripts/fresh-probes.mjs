// Freeze intended roles before testing. Mismatches are kept in the output.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {matchPersonas} from '../server/match.mjs'
import {cnTopics, usTopics} from '../server/library.mjs'
const source=process.argv.includes('--holdout')?'holdout':'unseen'
const queries=JSON.parse(readFileSync(new URL('../docs/growth/evidence/010/'+source+'.json',import.meta.url)))
let passed=0
for(const {region,topic,q} of queries){
  const expected=(region==='cn'?cnTopics:usTopics).find(t=>t.key===topic)
  assert.ok(expected&&q.length<=240&&['cn','us'].includes(region))
  const params={region,q,mode:'vector',limit:3}
  let data
  if(process.argv.includes('--live')){
    const res=await fetch('https://viewx.us/api/personas?'+new URLSearchParams(params),{redirect:'error',signal:AbortSignal.timeout(20000)})
    if (res.status===400 && q.length>120 && process.argv.includes('--baseline')){
      console.log('|',topic,'|',q,'| 不适用 | 超出原 120 字符上限 | 0 |')
      continue
    }
    assert.ok(res.ok && !res.headers.has('set-cookie'))
    data=await res.json()
  }else data=matchPersonas(params)
  const hits=data.items.filter(p=>expected.ids.includes(p.id)).length
  if(hits===3)passed++
  console.log('|',topic,'|',q,'|',data.total,'|',data.items.map(p=>p.id).join(', ')||'无','|',hits,'|')
}
console.log('\n前三个位置均命中预期任务的查询共 '+passed+' / '+queries.length+' 条。')
