import { test } from 'node:test'
import assert from 'node:assert/strict'
import { personas } from '../server/personas.mjs'
import { usTopics } from '../server/library-us.mjs'
import { usCustomerTopics, usCustomerCases } from '../server/library-customers-us.mjs'

const profiles = new Map(personas.map(p => [p.id, p]))
const providerIds = new Set(usTopics.filter(t => ['delivery', 'pickup', 'hiring'].includes(t.key)).flatMap(t => t.ids))
const expected = {
  receiver: ['退休工程师', '插画师', '厨师'],
  shopper: ['软件工程师', '护士', '退休工程师'],
  applicant: ['职业院校学生', '职业院校学生', '大学生'],
}
const cues = {
  receiver: /package|home delivery/i,
  shopper: /pickup/i,
  applicant: /interview/i,
}

test('three US customer questions each link three distinct adult non-experts outside the 008 panels', () => {
  assert.deepEqual(usCustomerTopics.map(t => t.key), Object.keys(expected))
  const all = usCustomerTopics.flatMap(t => t.ids)
  assert.equal(new Set(all).size, 9)
  assert.deepEqual(all.sort(), Object.keys(usCustomerCases).sort())
  for (const {key, ids, label, query, question} of usCustomerTopics) {
    assert.equal(ids.length, 3)
    assert.match(label, /^[a-z ]+$/i)
    assert.match(query, /^(Who|Which) .+\?$/)
    assert.match(query, cues[key])
    assert.match(question, /^.{10,124}\?$/)
    assert.doesNotMatch(query+question, /\p{Script=Han}/u)
    assert.notEqual(query, question)
    const group = ids.map(id => profiles.get(id))
    assert.deepEqual(group.map(p => p.occupation), expected[key])
    for (const p of group) {
      assert.equal(p.region, 'us')
      assert.ok(p.age >= 18 && !p.expert && !p.notesStudy && !providerIds.has(p.id))
      if (key === 'receiver') assert.ok(p.goals.includes('提前知道送货上门的时间'))
      if (key === 'shopper') assert.ok(p.goals.includes('在出发前确认店里的库存'))
      if (key === 'applicant') assert.ok(p.tags.includes('在校学生'))
      assert.match(usCustomerCases[p.id].task, cues[key])
    }
  }
})

test('customer cases include concise English evidence, conditional responses and anonymous interview probes', () => {
  const fields = ['task','signal','alternative','disconfirm','answer','probe']
  for (const [id, c] of Object.entries(usCustomerCases)) {
    assert.deepEqual(Object.keys(c).sort(), [...fields].sort())
    for (const key of fields) {
      const text = c[key]
      assert.ok(text.trim() === text && text.length >= 20 && text.length <= (key === 'answer' ? 250 : 125), id+' '+key)
      assert.doesNotMatch(text,/\p{Script=Han}|https?:|@|\bUS-\d+|[\r\n]/u)
      assert.ok(!text.includes(profiles.get(id).name))
    }
    assert.match(c.answer, /^I would .+[.] If /)
    assert.match(c.probe,/\?$/)
  }
  for (const key of fields) assert.equal(new Set(Object.values(usCustomerCases).map(c => c[key])).size, 9)
})
