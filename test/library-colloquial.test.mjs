import test from 'node:test'
import assert from 'node:assert/strict'
import { matchPersonas } from '../server/match.mjs'
import { cnTopics, usTopics } from '../server/library.mjs'

// Additional phrasing, independent of the original saved probes. "none"
// means an ordinary result may still be useful, but no task can be claimed.
const variants=[
  ["student","我还在读大专，饭钱都要算着用，软件想找平替。"],
  ["student","本科在读，预算吃紧，做课件要先看看免费版。"],
  ["retail","想问鞋店里做导购的，顾客说小了一号你会到仓库找吗？"],
  ["retail","我平时在鞋柜给客人找合适的码，架上没摆的就去库房拿。"],
  ["buyer","自己挑鞋刚好磨脚，试大半号才舒服的人"],
  ["receiver","My parcel won’t be here before I leave for work. Can I pick another delivery window?"],
  ["receiver","I waited on a shipment that fell behind schedule."],
  ["delivery","I dispatch shipments and warn recipients when the route runs behind schedule."],
  ["pickup","I cover the order pickup desk. A customer is waiting and I need to find which bag holds the items."],
  ["shopper","I went to the shop because a text said my purchase was ready. They sent me home empty-handed."],
  ["hiring","An interview panel is on Mountain time, one candidate is on the East Coast. Whose job is it to coordinate moving the interview?"],
  ["applicant","I applied and had to rebook the interview because of a time difference."],
  ["none","I want to pick up a replacement at the counter"],
  ["none","Looking for drivers who fell behind on paperwork."],
  ["none","My package of fonts won't install today."],
  ["none","I got a ready email for my online order and stayed home."],
  ["none","Are there students looking at colleges who want a new computer?"],
  ["none","我一直在网店买鞋，却没去实体店"],
  ["none","Who handles moving a recording from a press interview into the archive?"],
  ["none","我在大学当老师，最近想找食堂饭钱不够的同事"],
  ["none","I work behind the counter making a coffee for a customer."],
  ["shopper","I got an alert my order was ready, then drove to the store only to get sent home without it."],
  ["family","想聊聊要轮流接孩子放学的双职工家长。"],
]
for(const fieldOnly of ['', '1']) {
  const mode=fieldOnly?'study collection':'full catalogue'
  test(mode+' resolves conversational actions and returns evidence for the intended speaker',()=>{
    for(const [topic,q] of variants){
      const region=/\p{Script=Han}/u.test(q)?'cn':'us'
      const result=matchPersonas({q,region,fieldOnly,limit:3})
      if(topic==='none'){
        assert.ok(result.items.every(p=>!p.match.fieldEvidence),q)
        continue
      }
      const expected=(region==='cn'?cnTopics:usTopics).find(t=>t.key===topic)
      assert.deepEqual(new Set(result.items.map(p=>p.id)),new Set(expected.ids),q)
      assert.ok(result.items.every(p=>p.match.fieldEvidence===p.fieldStudy.signal),q)
    }
  })
  test(mode+' retains material beyond character 120 and does not infer an order from a counter',()=>{
    const context='The research team wants to know who might be the right person to describe this situation in detail from their own experience. '
    const q=context+'Who manages rescheduling interviews for applicants from several time zones? Skip the job seekers.'
    assert.ok(context.length>=120&&q.length<=240)
    const result=matchPersonas({q,region:'us',fieldOnly})
    assert.equal(result.total,3)
    assert.ok(result.items.every(p=>p.fieldStudy?.topic==='hiring'))
    assert.ok(result.excluded.some(label=>label.includes('job seekers')))
    assert.equal(matchPersonas({q:'I want to pick up a replacement at the counter',region:'us',fieldOnly}).total,0)
  })
}

test('an employee can be helping a person described by a relative clause',()=>{
  const cases=[
    ['us','pickup','I worked the pickup desk at a store, finding orders for a shopper who had a ready email.'],
    ['us','shopper','I am looking for a shopper who received a ready for pickup alert.'],
    ['us','hiring','We moved the interviews for our hiring team across time zones to fit a candidate’s schedule.'],
    ['cn','buyer','到实体店买鞋，问完店员才知道没有自己的码。'],
    ['cn','retail','在门店当班，客人试鞋磨脚，得拿双大半码的来。']
  ]
  for(const [region,topic,q] of cases){
    const data=matchPersonas({region,q,limit:3})
    assert.equal(data.items.length,3,q)
    assert.ok(data.items.every(p=>p.fieldStudy?.topic===topic),q)
  }
})
