import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {matchPersonas} from '../server/match.mjs'
import {caseList,caseFor} from '../server/scenarios.mjs'
const queries=JSON.parse(readFileSync('docs/growth/evidence/013/queries.json','utf8'))

test('new scenarios retain stable ids without changing default studies',()=>{
  for(const key of ['apparel','video']){
    const items=caseList(key)
    assert.equal(items.length,6)
    for(const row of items){
      assert.equal(caseFor(key,row.id),row)
      const p=matchPersonas({q:row.id}).items[0]
      assert.equal(row.name,p.name)
      assert.equal(row.fieldStudy.topic,p.fieldStudy.topic)
      assert.notEqual(row.fieldStudy.task,p.fieldStudy.task)
      assert.notEqual(row.preview.moment,p.preview.moment)
    }
  }
  assert.equal(caseList('__proto__'),undefined)
})
for(const fieldOnly of ['','1'])test('retrieve supported examples for new roles and show scope '+fieldOnly,()=>{
 for(const {region,q,topic} of queries){
  const result=matchPersonas({region,q,limit:3,fieldOnly})
  assert.ok(!result.scope?.gender,q)
  assert.equal(result.items.length,3,q)
  for(const p of result.items){
   assert.equal(p.fieldStudy.topic,topic,q)
   const key=region==='cn'?'apparel':'video'
   const alt=caseFor(key,p.id)
   assert.deepEqual(p.match.example,{key,task:alt.fieldStudy.task})
   assert.equal(p.match.fieldEvidence,alt.fieldStudy.signal)
   assert.ok(p.match.caveat)
  }
 }
})
test('respect gender separately from store department, reject non-work video and video scheduling',()=>{
 const scoped=matchPersonas({region:'cn',q:'女装店的男店员帮顾客找试穿尺码'})
 assert.equal(scoped.scope.gender,'男')
 for(const p of scoped.items)assert.equal(p.gender,'男')
 for(const q of ['I was in a video call about a job','Team video meeting with applicants','A journalist did a video press interview about jobs','Applicants had to reschedule a video interview across time zones']){
   const rows=matchPersonas({q,region:'us'}).items
   assert.ok(rows.every(p=>!p.match.example),q)
 }
})
