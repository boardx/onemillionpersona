import test from 'node:test'
import assert from 'node:assert/strict'
import { personas } from '../server/personas.mjs'
import { cnCases, cnTopics } from '../server/library-cn.mjs'
import { cnCustomerCases as cases, cnCustomerTopics as topics } from '../server/library-customers-cn.mjs'

const [topic] = topics
const selected = topic.ids.map(id => personas.find(p => p.id === id))

test('顾客找尺码与店员查货分别建组，所有参与者都是现有成年普通画像', () => {
  assert.equal(topics.length, 1)
  assert.equal(topic.key, 'buyer')
  assert.equal(topic.label, '顾客找尺码')
  assert.match(topic.query, /进店买鞋.*尺码.*顾客/)
  assert.match(topic.question, /买鞋.*尺码.+？$/)
  assert.equal(topic.ids.length, 3)
  assert.equal(new Set(topic.ids).size, 3)
  assert.deepEqual(Object.keys(cases).sort(), [...topic.ids].sort())
  const previous = new Set(cnTopics.filter(t => t.key !== 'buyer').flatMap(t => t.ids))
  for (const p of selected) {
    assert.ok(p && p.age >= 18 && p.region === 'cn')
    assert.ok(!p.expert && !previous.has(p.id))
    assert.doesNotMatch(p.occupation, /店员|店主|店长|导购|零售|销售/)
    if (p.fieldStudy) assert.equal(p.fieldStudy.topic, 'buyer')
  }
})

test('试穿、转店和寄送三种假设能分别回查日常习惯，回答与反例同向', () => {
  const checks = {
    'CN-0009': [/沿江散步/, /大半码/, /比较/],
    'CN-0020': [/周末.*探店/, /分店/, /绕路/],
    'CN-0032': [/近郊.*网购.*配送范围和附加费/, /运费/, /调货/],
  }
  for (const p of selected) {
    const [basis, ...signals] = checks[p.id]
    assert.match([p.bio,...p.pains].join(' '), basis)
    const { answer, disconfirm } = cases[p.id]
    for (const pattern of signals) {
      assert.match(answer, pattern)
      assert.match(disconfirm, pattern)
    }
  }
})

test('六个字段和原小组一致，追问行为、不代店员答话、不虚构转化数据', () => {
  const fields = Object.keys(cnCases['CN-0036']).sort()
  for (const key of fields) assert.equal(new Set(Object.values(cases).map(c => c[key])).size, 3)
  for (const row of Object.values(cases)) {
    assert.deepEqual(Object.keys(row).sort(), fields)
    for (const [key,text] of Object.entries(row)) {
      const [min,max] = key === 'answer' ? [40,90] : [10,45]
      assert.ok(typeof text === 'string' && text.length >= min && text.length <= max)
      assert.doesNotMatch(text, /[%％\n<>@]|https?:|\d{6,}|保证成交|受访者表示/)
    }
    assert.match(row.answer, /^我.*鞋.*如果.+。$/)
    assert.doesNotMatch(row.answer, /我接待|帮顾客|实点|核对库房|我理货/)
    assert.match(row.probe, /^上次.*你.+？$/)
    assert.match(row.disconfirm, /^如果.+，.+。$/)
  }
})
