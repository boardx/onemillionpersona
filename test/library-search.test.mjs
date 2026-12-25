import test from 'node:test'
import assert from 'node:assert/strict'
import { matchPersonas } from '../server/match.mjs'
import { cnTopics } from '../server/library-cn.mjs'
import { usTopics } from '../server/library-us.mjs'
import { usTopics as allUS } from '../server/library.mjs'

const phrases = {
  family:['放学接孩子的双职工家长','working parents doing school pickup'],
  student:['想省钱的在校生','students on a budget'],
  retail:['门店运营和库存','retail store inventory'],
  delivery:['last mile delivery delays','末端配送晚点'],
  pickup:['in-store pickup orders','门店自提商品'],
  hiring:['interview scheduling','跨时区面试改期'],
}
for(const [region,topics] of [['cn',cnTopics],['us',usTopics]]) {
  for(const {key,ids,query} of topics) {
    test(region+' '+key+' task evidence leads for bilingual queries',()=>{
      for(const q of [query,...phrases[key]]){
        const result=matchPersonas({q,region,limit:3})
        assert.equal(result.kind,'vector')
        assert.deepEqual(new Set(result.items.map(p=>p.id)),new Set(ids),q)
        for(const p of result.items){
          assert.equal(p.fieldStudy.topic,key)
          assert.equal(p.match.fieldEvidence,p.fieldStudy.signal)
          assert.ok(p.match.reasons.length)
          assert.ok(p.match.score>0&&p.match.score<=1)
        }
      }
    })
  }
}

test('limited collection intersects structured filters in browse, exact, vector and similar modes',()=>{
  const search=opts=>matchPersonas({region:'us',fieldOnly:'1',...opts})
  const all=search({limit:40})
  assert.equal(all.total,allUS.flatMap(t=>t.ids).length)
  assert.ok(all.items.every(p=>p.fieldStudy))
  assert.deepEqual(search({page:2,limit:3}).items,all.items.slice(3,6))
  assert.equal(search({q:'US-0001'}).total,0)
  assert.equal(search({q:'US-0243'}).kind,'exact')
  assert.equal(search({q:'Chicago delivery updates'}).items[0].id,'US-0243')
  assert.equal(search({city:'Chicago'}).items[0].id,'US-0243')
  assert.equal(search({q:'Chicago delivery updates',city:'凤凰城'}).total,0)
  assert.equal(search({q:'interview scheduling',expert:'innovation'}).items[0].id,'US-0140')
  assert.equal(search({q:'delivery updates excluding delivery delays'}).total,0)
  const near=search({similar:'US-0078'})
  assert.deepEqual(new Set(near.items.map(p=>p.id)),new Set(['US-0140','US-0054']))
  assert.equal(search({q:'zzqvkh'}).total,0)
  assert.equal(search({q:'school pickup'}).total,0)
})

test('generic neighbours do not receive rehearsal evidence or disappear below a boosted cut-off',()=>{
  const list=matchPersonas({region:'cn',q:'上海接娃的职场父母'})
  assert.equal(list.total,4)
  assert.ok(list.items.every(p=>!p.match.fieldEvidence))
  assert.ok(matchPersonas({region:'cn',q:'预算有限的大学生',page:2}).items.length)
  assert.equal(matchPersonas({region:'us',q:'pickup truck repairs'}).total,0)
})

test('different details within one topic lead to different first matches',()=>{
  for(const [region,q,id] of [
    ['cn','门店库存 退货上架','CN-0120'],
    ['cn','零售门店库存 尺码','CN-0036'],
    ['us','pickup orders missing shopper size','US-0035'],
    ['us','pickup items catalog substitutes','US-0159'],
    ['us','delivery updates revised time depot worksheet','US-0015'],
    ['us','delivery alerts automated detour','US-0299'],
  ])assert.equal(matchPersonas({region,q}).items[0].id,id,q)
})

test('ordinary descriptions and exclusions keep a school pickup search on task',()=>{
  for(const q of [
    '不要学生，只找给孩子安排接送的家长',
    '不要学生只找接送孩子的家长',
    '放学后负责接送的家长，排除在校生',
    'parents picking up their kids from school, not students',
  ]){
    const result=matchPersonas({region:'cn',q,limit:100})
    assert.ok(result.excluded.includes('在校学生'),q)
    assert.ok(!result.topics.includes('在校学生'),q)
    assert.deepEqual(new Set(result.items.slice(0,3).map(p=>p.id)),new Set(cnTopics.find(t=>t.key==='family').ids),q)
    assert.ok(result.items.every(p=>p.match.reasons.includes('接送孩子')&&!p.tags.includes('在校学生')),q)
  }
  const students=matchPersonas({region:'cn',tag:'在校学生',q:'精打细算，不要学生'})
  assert.equal(students.total,0)
  assert.equal(matchPersonas({region:'cn',q:'想省点钱的在校生'}).items[0].fieldStudy.topic,'student')
})

test('a negated location, demographic or task never becomes a positive filter',()=>{
  const search=q=>matchPersonas({region:'cn',q,limit:100})
  const cn=search('接娃，不要上海')
  assert.equal(cn.total,search('接娃').total-search('上海接娃').total)
  assert.ok(cn.items.every(p=>p.city!=='上海'))
  assert.ok(cn.excluded.includes('上海')&&!cn.scope.city)
  assert.equal(search('排除上海的接娃家长').total,search('').total-search('上海接娃').total)
  assert.equal(search('精打细算，排除预算有限的学生').total,search('精打细算，排除学生').total)
  const adults=search('接娃，不要女性，排除40岁以下')
  assert.ok(adults.total>0&&adults.items.every(p=>p.gender==='男'&&p.age>40))
  const us=matchPersonas({region:'us',fieldOnly:'1',q:'delivery updates, not pickup orders, excluding Chicago'})
  assert.equal(us.total,2)
  assert.ok(us.items.every(p=>p.city!=='芝加哥'&&p.fieldStudy.topic==='delivery'))
})
