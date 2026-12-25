import test from 'node:test'
import assert from 'node:assert/strict'
import {matchPersonas} from '../server/match.mjs'
import {readFileSync} from 'node:fs'
const cases=JSON.parse(readFileSync('docs/growth/evidence/011/queries.json','utf8'))
const variants=[
 ['cn','student','课上做展示的同学，剩余生活费不够买会员'],
 ['cn','buyer','去鞋店问有没有我穿的码，想上脚试一试'],
 ['cn','retail','在鞋店上班，想给客人试大一码，怎么查库存？'],
 ['us','hiring',"We rescheduled an applicant's interview across time zones."],
 ['us','applicant','I applied for the design position and had to move my interview across time zones.'],
 ['us','delivery','The parcel was delayed. Who sent the customer an update?'],
 ['us','receiver','A buyer got a text that their package was late.'],
]
for(const fieldOnly of ['','1']){
  test('pronouns and actors in longer requests, fieldOnly='+!!fieldOnly,()=>{
    for(const {q,topic,region} of [...cases,...variants.map(([region,topic,q])=>({region,topic,q}))]){
      const result=matchPersonas({region,q,fieldOnly,limit:3})
      assert.deepEqual(result.items.map(p=>p.fieldStudy?.topic),Array(3).fill(topic),q)
    }
  })
  test('no rehearsal evidence inferred from unrelated activity, fieldOnly='+!!fieldOnly,()=>{
    for(const [region,q] of [['us','Who sent a customer a new message about the cafe?'],['us','I applied for an editing job last week.'],['cn','我穿的码数能换算成欧码吗'],['cn','同学聚会这顿有多少预算']]){
      assert.ok(matchPersonas({region,q,fieldOnly}).items.every(p=>!p.match?.fieldEvidence),q)
    }
  })
}
