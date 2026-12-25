import test from 'node:test'
import assert from 'node:assert/strict'
import { matchPersonas } from '../server/match.mjs'
import { personas } from '../server/personas.mjs'

import { examples } from '../scripts/exclusion-cases.mjs'
const ids=rows=>new Set(rows.map(p=>p.id))
for(const fieldOnly of ['', '1']){
  const mode=fieldOnly?'field collection':'full directory'
  test(mode+' keeps the intended role, city and exclusion on either side of the clause',()=>{
    for(const [region,topic,q,city] of examples){
      const expected=personas.filter(p=>p.region===region&&p.fieldStudy?.topic===topic&&(!city||p.city===city))
      if(topic!=='empty')assert.ok(expected.length>0,q)
      const result=matchPersonas({region,q,fieldOnly})
      assert.equal(result.total,expected.length,q)
      assert.deepEqual(ids(result.items),ids(expected),q)
      assert.ok(result.items.every(p=>p.match.fieldEvidence===p.fieldStudy.signal),q)
      if(city)assert.equal(result.scope.city,city,q)
    }
  })

  test(mode+' applies region, tag, age and gender before role scoring',()=>{
    const opts={region:'cn',fieldOnly,q:'想找买鞋没码的顾客，不要店员',tag:'自由职业者',age:'18-24',gender:'男'}
    const result=matchPersonas(opts)
    assert.deepEqual([...ids(result.items)],['CN-0020'])
    assert.ok(result.excluded.includes('店员'))
    for(const change of [{region:'us'},{city:'武汉'},{gender:'女'},{tag:'职场父母'},{expert:'management'}]){
      assert.equal(matchPersonas({...opts,...change}).total,0)
    }
    const receiver=matchPersonas({fieldOnly,region:'us',q:'收到延误提醒的收件人，排除调度员',tag:'银发人群'})
    assert.deepEqual(ids(receiver.items),new Set(['US-0069','US-0082']))
    assert.ok(receiver.excluded.includes('调度员')&&!receiver.excluded.includes('物流'))
  })

  test(mode+' never flips to the opposite role in similar search',()=>{
    const opts={fieldOnly,region:'us',similar:'US-0034'}
    const q='not store staff, only shoppers who came for pickup'
    assert.deepEqual(ids(matchPersonas({...opts,q}).items),new Set(['US-0040','US-0062']))
    assert.deepEqual([...ids(matchPersonas({...opts,q:q+' in Portland'}).items)],['US-0040'])
    assert.deepEqual([...ids(matchPersonas({...opts,q,tag:'银发人群'}).items)],['US-0062'])
    assert.equal(matchPersonas({...opts,q:'exclude shoppers'}).total,0)
    assert.equal(matchPersonas({...opts,q:'only store staff helping customers with pickup orders'}).total,0)
  })
}
