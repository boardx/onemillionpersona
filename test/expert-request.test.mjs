import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {matchPersonas} from '../server/match.mjs'
import {personas} from '../server/personas.mjs'
const cases=JSON.parse(readFileSync('docs/growth/evidence/016/queries.json','utf8'))
test('long questions select expert perspectives without requiring a formal title',()=>{
 for(const {q,region,industry,track} of cases){
  for(const expert of ['','all']){
   const result=matchPersonas({q,region,expert})
   assert.deepEqual(result.scope,{industry,expert:track},q)
   assert.ok(result.total>=1,q)
   for(const p of result.items){
    assert.equal(p.expert.track,track)
    assert.equal(p.expert.industry,industry)
    assert.ok(p.expertCheck.ask&&p.expertCheck.verify)
   }
  }
 }
})
test('a manager mentioned by an applicant or shopper is not the research target',()=>{
 for(const [region,q] of [
  ['us','I would like to do a mock interview with a candidate who was in a video interview with a hiring manager for a warehouse position'],
  ['us','Can I do a mock interview with a shopper who asked the retail manager for help with a missing pickup order?'],
  ['cn','我想模拟访谈一位顾客，试鞋时请零售店长帮忙换大一码。'],
  ['cn','办了会员，想评价学校的教学管理'],
  ['cn','我想跟餐厅店员聊聊店长的创新管理方式']
 ]){
  const r=matchPersonas({q,region})
  assert.equal(r.scope?.expert,undefined,q)
 }
})
test('existing project pricing case is searchable and regional checklists stay scoped',()=>{
 const r=matchPersonas({region:'us',expert:'all',q:'How can we compare project passes and subscriptions?'})
 assert.deepEqual(r.items.map(p=>p.id),['US-0026'])
 assert.equal(personas.filter(p=>p.expertCheck).length,40)
 assert.equal(personas.filter(p=>p.expert).length,52)
})
