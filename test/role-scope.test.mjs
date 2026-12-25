import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {matchPersonas} from '../server/match.mjs'
import {cnRoleStep} from '../server/rolestep-cn.mjs'
import {usRoleStep} from '../server/rolestep-us.mjs'
const roles={...cnRoleStep,...usRoleStep}
const cases=JSON.parse(readFileSync('docs/growth/evidence/015/queries.json','utf8'))
for(const fieldOnly of ['1',''])test('scope and interviewer exclusions survive a long request, fieldOnly='+fieldOnly,()=>{
 for(const [index,{q,region,topic}] of cases.entries()){
  const {items,excluded}=matchPersonas({region,q,fieldOnly})
  const expected=['导购','导购','顾客','顾客','shoppers','store employees','the job seekers','recruiting team']
  assert.deepEqual(excluded,[expected[index]])
  assert.equal(items.length,3,q)
  for(const p of items){
   assert.equal(p.fieldStudy.topic,topic)
   assert.deepEqual(p.roleStep,roles[p.id])
   assert.ok(p.roleStep.did&&p.roleStep.notKnown)
  }
 }
})
test('an unsuccessful activity does not disqualify the participant',()=>{
 for(const [region,topic,q] of [
  ['cn','buyer','在鞋店试了两双跑鞋但都没买的顾客，店员不用了'],
  ['us','shopper','A shopper who could not find their order at the pickup counter.'],
  ['us','applicant','A job applicant who asked for a different interview time and could not attend.'],
 ]){
  const {items}=matchPersonas({q,region,fieldOnly:'1'})
  assert.equal(items.length,3,q)
  assert.ok(items.every(p=>p.fieldStudy.topic===topic),q)
 }
})
