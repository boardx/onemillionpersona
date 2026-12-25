import test from 'node:test'
import assert from 'node:assert/strict'
import { matchPersonas } from '../server/match.mjs'
import { personas } from '../server/personas.mjs'
import { cnTopics, usTopics } from '../server/library.mjs'

const scenarios=[
  ['cn','retail','buyer',[
    '顾客问一双鞋还有没有别的码，谁会在店里帮忙查还剩几双？',
    '店员帮顾客查别的尺码',
    'Who helps customers check which shoe sizes are in stock?',
  ],[
    '进店买鞋找尺码的顾客',
    '想找买鞋时店里断码的人',
    '买鞋没我的码，想试大半码的顾客',
    'Shoppers who could not find their shoe size in a store',
  ]],
  ['us','delivery','receiver',[
    'Who sends late delivery alerts to customers?',
    '通知收件人快递晚点的调度员',
  ],[
    'Who’s gotten a heads-up that their package won’t arrive on the day it was supposed to?',
    'Package recipients who received a delay notice',
    '等快递却收到包裹延误通知的收件人',
  ]],
  ['us','pickup','shopper',[
    'Who helps shoppers when pickup items are missing from the shelf?',
    '帮顾客找自提订单的店员',
  ],[
    'I’m looking for shoppers who got a ready-for-pickup text but the staff couldn’t find their stuff when they showed up.',
    'Shoppers who could not collect their order at in-store pickup',
    '收到自提短信却没拿到订单的顾客',
  ]],
  ['us','hiring','applicant',[
    'Who reschedules interviews for candidates across time zones?',
    '安排候选人跨时区面试的招聘专员',
  ],[
    'Has anyone had to move a job interview because the recruiter was three hours ahead of them?',
    'Candidates rescheduling interviews across time zones',
    '因为时差要把面试延期的求职者',
  ]],
]
const cases=topic=>personas.filter(p=>p.fieldStudy?.topic===topic)
const ids=people=>new Set(people.map(p=>p.id))
for(const [region,service,participant,staffQueries,customerQueries] of scenarios){
  for(const [topic,queries] of [[service,staffQueries],[participant,customerQueries]]){
    test(topic+' distinguishes the person acting from the person mentioned',()=>{
      const expected=cases(topic)
      assert.equal(expected.length,3)
      const entry=[...cnTopics,...usTopics].find(t=>t.key===topic)
      for(const q of [entry.query,...queries])for(const fieldOnly of ['','1']){
        const {items}=matchPersonas({region,q,fieldOnly})
        assert.deepEqual(ids(items.slice(0,3)),ids(expected),q)
        assert.ok(items.slice(0,3).every(p=>p.fieldStudy?.topic===topic&&p.match.fieldEvidence===p.fieldStudy.signal),q)
        assert.ok(!items.some(p=>p.fieldStudy?.topic===(topic===participant?service:participant)),q)
      }
    })
    test(topic+' keeps the same perspective for neighbours and respects hard filters',()=>{
      const expected=cases(topic)
      const [seed]=expected
      for(const fieldOnly of ['','1']){
        const options={region,fieldOnly}
        const near=matchPersonas({...options,similar:seed.id})
        assert.deepEqual(ids(near.items),ids(expected.slice(1)))
        assert.ok(near.items.every(p=>p.fieldStudy.topic===topic))
        assert.equal(matchPersonas({...options,q:queries[0],city:'invalid-city'}).total,0)
        const filtered=matchPersonas({...options,q:queries[0],city:seed.city})
        assert.deepEqual(ids(filtered.items),ids(expected.filter(p=>p.city===seed.city)))
        const narrow=matchPersonas({...options,q:queries[0],age:String(seed.age),gender:seed.gender,tag:seed.tags[0]})
        assert.deepEqual(ids(narrow.items),ids(expected.filter(p=>p.age===seed.age&&p.gender===seed.gender&&p.tags.includes(seed.tags[0]))))
        if(topic===participant)assert.equal(matchPersonas({...options,q:queries[0],expert:'all'}).total,0)
        assert.equal(matchPersonas({...options,q:queries[0],region:region==='cn'?'us':'cn'}).total,0)
      }
    })
  }
}

test('role terms outside the studied task do not invent an experience',()=>{
  for(const q of ['pickup truck repairs','I want to pick up a replacement at the counter','job applicants preparing a portfolio','customers choosing a coffee grinder']){
    assert.equal(matchPersonas({q,region:'us',fieldOnly:'1'}).total,0,q)
  }
})
