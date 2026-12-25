import test from 'node:test'
import assert from 'node:assert/strict'
import { personas, searchPersonas } from '../server/personas.mjs'
import { topics } from '../server/features.mjs'

const cases = [
  ['CN-0003', '大学生', '0–30 元/月', '在校学生', '实习面试', /作品细节.*追问/],
  ['CN-0004', '电商创业者', '200–500 元/月', '创业者', '海外买手', /数字和日期/],
  ['CN-0007', '自由摄影师', '80–200 元/月', '自由职业者', '出境旅行', /改期.*房费/],
  ['CN-0006', '产品经理', '100–300 元/月', '都市白领', '固定语伴', /语伴没问过/],
]
const group = personas.filter(p => p.speaking)

test('口语场景补充到原有中国成人画像，保留职业、标签、预算和会议场景', () => {
  assert.equal(personas.length, 10000)
  assert.deepEqual(group.map(p => p.id).sort(), cases.map(c => c[0]).sort())
  for (const [id, occupation, budget, tag, query, proof] of cases) {
    const p = group.find(row => row.id === id)
    assert.equal(p.region, 'cn')
    assert.ok(p.age >= 18 && p.tags.includes(tag))
    assert.equal(p.occupation, occupation)
    assert.equal(p.budget, budget)
    if (id === 'CN-0003' || id === 'CN-0004') assert.ok(p.meeting?.payer)
    assert.deepEqual(Object.keys(p.speaking).sort(), ['alternative', 'objection', 'payer', 'proof', 'scene'])
    for (const text of Object.values(p.speaking)) {
      assert.equal(typeof text, 'string')
      assert.ok(text.trim().length > 3 && text.length <= 35)
    }
    assert.match(p.speaking.proof, proof)
    const result = searchPersonas({ region: 'cn', q: '英语口语 ' + query })
    assert.deepEqual(result.items.map(row => row.id), [id])
  }
})

test('个人出钱、店铺采购和已有固定语伴的反例可区分', () => {
  for (const p of group) {
    if (p.id === 'CN-0004') assert.match(p.speaking.payer, /店铺.*拍板/)
    else assert.match(p.speaking.payer, /自己出|自费|自己付钱/)
  }
  const regular = group.find(p => p.speaking.alternative.includes('固定语伴'))
  assert.match(regular.speaking.objection, /没必要另买/)
  assert.match(group.find(p => p.speaking.scene.includes('旅行')).speaking.objection, /频率低/)
})

test('口语检索概念由对应场景字段支持，不依赖姓名、编号或在线请求', () => {
  const synonyms = [
    ['英语面试', '求职面试'], ['外贸', '跨境交流'], ['旅游', '旅行'], ['语言交换', '固定语伴'],
  ]
  for (const [i, [term, concept]] of synonyms.entries()) {
    const person = group.find(p => p.id === cases[i][0])
    const concepts = topics(Object.values(person.speaking).join(' '))
    assert.ok(concepts.includes('英语口语') && concepts.includes(concept))
    assert.ok(topics(term).includes(concept))
  }
  assert.ok(topics('english speaking').includes('英语口语'))
})
