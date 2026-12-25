import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {matchPersonas} from '../server/match.mjs'
import {cnTopics,usTopics} from '../server/library.mjs'
import {personas} from '../server/personas.mjs'
const cases=JSON.parse(readFileSync('docs/growth/evidence/014/queries.json','utf8'))
test('each decision entry opens a concrete case and never conditions the response',()=>{
 for(const t of [...cnTopics,...usTopics]){
  const person=personas.find(p=>p.id===t.ids[0])
  assert.deepEqual(person.starting,t.starting)
  for(const id of t.ids){
   const p=personas.find(p=>p.id===id)
   assert.ok(p.starting.decision&&p.starting.flip)
   assert.ok(!p.fieldStudy.answer.includes(p.starting.flip))
   assert.ok(!p.fieldStudy.probe.includes(p.starting.decision))
  }
 }
})
test('a product decision can express the target role after the opening clause',()=>{
 for(const {region,topic,q} of cases)for(const fieldOnly of ['','1']){
   const items=matchPersonas({q,region,fieldOnly,limit:3}).items
   assert.equal(items.length,3,q)
   assert.ok(items.every(p=>p.fieldStudy?.topic===topic),q)
 }
})
test('English decision keeps the exclusion after character 240',()=>{
 const {q}=cases.find(c=>c.topic==='pickup')
 const extended=q+' Exclude shoppers.'
 assert.ok(q.length>240)
 const result=matchPersonas({region:'us',q:extended,fieldOnly:'1'})
 assert.ok(result.excluded.includes('shoppers'))
 assert.equal(result.total,3)
 assert.ok(result.items.every(p=>p.fieldStudy.topic==='pickup'))
})
test('the object being picked up must be a retail purchase',()=>{
 for(const q of ['I bought a pickup truck online','Pick up where the team left off in our online store','My order was picked up by the driver']){
  const {items}=matchPersonas({region:'us',q,fieldOnly:'1'})
  assert.ok(items.every(p=>!p.match?.fieldEvidence),q)
 }
})
