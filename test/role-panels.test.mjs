import test from 'node:test'
import assert from 'node:assert/strict'
import { personas } from '../server/personas.mjs'
import { cnTopics,usTopics } from '../server/library.mjs'
import { runResearch } from '../server/research.mjs'

const byId=new Map(personas.map(p=>[p.id,p]))
test('all available cases are attached once and on the correct side',()=>{
  const available=personas.filter(p=>p.fieldStudy)
  const known=[...cnTopics,...usTopics]
  assert.equal(new Set(known.map(t=>t.key)).size,10)
  assert.equal(available.length,30)
  for(const topic of known){
    assert.equal(topic.ids.length,3)
    for(const id of topic.ids)assert.equal(byId.get(id)?.fieldStudy?.topic,topic.key)
  }
})
for(const [service,customer] of [['retail','buyer'],['pickup','shopper'],['delivery','receiver'],['hiring','applicant']]){
 test('opposite roles keep their own answers and follow-ups for '+service,async()=>{
   const cn=service==='retail'
   const topics=cn?cnTopics:usTopics
   const participants=[service,customer].map(key=>byId.get(topics.find(t=>t.key===key).ids[0]))
   const first=(cn?'【小组试访】':'[Panel test] ')+'Compare both roles'
   const data=await runResearch({personas:participants,question:first,env:{}})
   assert.equal(data.mode,'local')
   assert.equal(data.themes.length,2)
   assert.deepEqual(data.responses.map(r=>r.answer),participants.map(p=>p.fieldStudy.answer))
   const next=await runResearch({personas:participants,question:cn?'什么情况没用？':'What could go wrong?',history:[{...data,question:first}],env:{}})
   for(const p of participants){
     const a=next.responses.find(r=>r.id===p.id)
     assert.ok(a.answer.includes(p.fieldStudy.disconfirm))
     assert.equal(a.followUp,p.fieldStudy.probe)
   }
 })
}
