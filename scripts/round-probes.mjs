// Freeze a set of independent, non-personal examples before inspecting a release.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {cnTopics,usTopics} from '../server/library.mjs'
const round=process.argv[2]
assert.ok(/^\d{3}$/.test(round))
const cases=JSON.parse(readFileSync('docs/growth/evidence/'+round+'/queries.json','utf8'))
// Where a secondary case is requested, separately require its actual
// participant and the attached task. Dispatch cannot count as a courier.
const tasks=round==='019'?JSON.parse(readFileSync('docs/growth/evidence/'+round+'/tasks.json','utf8')):null
const live=process.argv.includes('--live')
const local=live?null:(await import('../server/match.mjs')).matchPersonas
let passed=0
const specialists=cases.every(c=>c.track&&c.industry)
for(const {region,topic,q,track,industry} of cases){
  const expected=(region==='cn'?cnTopics:usTopics).find(t=>t.key===topic)
  assert.ok(['cn','us'].includes(region)&&(specialists?['management','innovation'].includes(track):expected)&&q.length<=480&&q.trim())
  const params={region,q,mode:'vector',limit:3}
  let data
  if(live){
    const res=await fetch('https://viewx.us/api/personas?'+new URLSearchParams(params),{redirect:'error',signal:AbortSignal.timeout(20000)})
    if(res.status===400&&q.length>240&&process.argv.includes('--record-legacy-limit')){
      const body=await res.text()
      assert.match(body,/240/)
      console.log('|',topic,'|',q,'| HTTP 400 | 旧上限拒绝 | 0 |')
      continue
    }
    assert.ok(res.ok && !res.headers.has('set-cookie'))
    data=await res.json()
  }else data=local(params)
  if(specialists){
    // Some industries have a single expert per track. Score the leading match.
    const first=data.items[0]?.expert
    const hit=Number(first?.industry===industry&&first?.track===track)
    passed+=hit
    console.log('|',industry+' / '+track,'|',q,'|',data.total,'|',data.items.map(p=>p.id).join(', ')||'无','|',hit,'|')
    continue
  }
  const hits=tasks?data.items.filter(p=>tasks[topic].ids.includes(p.id)&&p.match?.lab?.role===tasks[topic].role&&p.match.lab.task).length:
    data.items.filter(p=>expected.ids.includes(p.id)).length
  if(hits===3)passed++
  console.log('|',topic,'|',q,'|',data.total,'|',data.items.map(p=>p.id).join(', ')||'无','|',hits,'|')
}
console.log('\n'+(specialists?'首位同时匹配领域和专长的查询共 ':tasks?'前三个位置均匹配独立案例与角色的查询共 ':'前三个位置均命中预期任务的查询共 ')+passed+' / '+cases.length+' 条。')
