// These prompts were written by a separate tester after the 008 deployment.
// Count only authored case retrieval. This never measures real-user relevance.
import { matchPersonas } from '../server/match.mjs'
import { cnTopics } from '../server/library-cn.mjs'
import { usTopics } from '../server/library-us.mjs'
const probes = {
  family: ['每天接送孩子上下学的家长','想找些下班后得赶着去幼儿园接娃的爸妈聊聊'],
  student: ['生活费紧张的在校大学生','有没有还在读书、每个月都得精打细算才够花的学生？'],
  retail: ['在门店查库存的店员','顾客问一双鞋还有没有别的码，谁会在店里帮忙查还剩几双？'],
  delivery: ['Package delivery delay alerts','Who’s gotten a heads-up that their package won’t arrive on the day it was supposed to?'],
  pickup: ['Missing orders at in-store pickup','I’m looking for shoppers who got a ready-for-pickup text but the staff couldn’t find their stuff when they showed up.'],
  hiring: ['Rescheduling interviews across time zones','Has anyone had to move a job interview because the recruiter was three hours ahead of them?']
}
import { cnTopics as cnAll, usTopics as usAll } from '../server/library.mjs'
import assert from 'node:assert/strict'
const secondRole={delivery:'receiver',pickup:'shopper',hiring:'applicant'}
for(const [region,topics,directory] of [['cn',cnTopics,cnAll],['us',usTopics,usAll]]){
 for(const {key} of topics){
   for(const [i,q] of probes[key].entries()){
     const expected=i===1 && secondRole[key] || key
     const ids=directory.find(t=>t.key===expected).ids
     const params={mode:'vector',q,region,limit:3}
     let d
     if(process.argv.includes('--live')){
       const res=await fetch('https://viewx.us/api/personas?'+new URLSearchParams(params),{redirect:'error',signal:AbortSignal.timeout(20000)})
       assert.equal(res.status,200)
       d=await res.json()
     }else d=matchPersonas(params)
     console.log([q,expected,d.total,d.items.map(p=>p.id+' '+p.occupation).join('、')||'无',d.items.filter(p=>ids.includes(p.id)).length].join(' | '))
     assert.deepEqual(new Set(d.items.map(p=>p.id)),new Set(ids))
   }
 }
}
