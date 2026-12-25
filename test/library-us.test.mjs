import { test } from 'node:test'
import assert from 'node:assert/strict'
import { usCases, usTopics } from '../server/library-us.mjs'
import { personas } from '../server/personas.mjs'

const groups = {
  delivery: ['US-0243', 'US-0299', 'US-0015'],
  pickup: ['US-0048', 'US-0159', 'US-0035'],
  hiring: ['US-0078', 'US-0140', 'US-0054'],
}
const roles = {
  delivery: ['物流调度员', '物流调度员', '物流调度员'],
  pickup: ['零售店员', '客户经理', '零售店员'],
  hiring: ['招聘专员', '招聘专员', '招聘专员'],
}

test('US library queries have a distinct plain English task and a linked rehearsal', () => {
  assert.deepEqual(usTopics.map(t => t.key), Object.keys(groups))
  assert.equal(new Set(usTopics.map(t => t.query)).size, usTopics.length)
  for (const t of usTopics) {
    assert.deepEqual(t.ids, groups[t.key])
    assert.match(t.label, /^[A-Z][a-z ]+$/i)
    assert.match(t.query, /^Who .+\?$/)
    assert.match(t.question, /^.+\?$/)
    assert.notEqual(t.question, t.query)
    assert.ok(t.question.length <= 125)
  }
  const allIds = usTopics.flatMap(t => t.ids)
  assert.deepEqual(Object.keys(usCases).sort(), [...allIds].sort())
})

test('US library preserves adult roles and the management and innovation pair in each group', () => {
  const byId = new Map(personas.map(p => [p.id,p]))
  for (const t of usTopics) {
    const people = t.ids.map(id => byId.get(id))
    assert.ok(people.every(p => p?.region === 'us' && p.age >= 18))
    assert.deepEqual(people.map(p => p.occupation), roles[t.key])
    assert.deepEqual(people.slice(0,2).map(p => p.expert.track), ['management','innovation'])
    assert.equal(people[0].expert.industry, people[1].expert.industry)
  }
})

test('US library has concise evidence, a first-person counterexample and a neutral follow-up for every profile', () => {
  const fields = ['task','signal','alternative','disconfirm','answer','probe']
  for (const field of fields) {
    const values = Object.values(usCases).map(c => c[field])
    assert.equal(new Set(values).size, values.length)
  }
  for (const [id,c] of Object.entries(usCases)) {
    assert.deepEqual(Object.keys(c).sort(), [...fields].sort())
    for (const [key,value] of Object.entries(c)) {
      assert.ok(typeof value === 'string' && value.trim() === value && value.length >= 20)
      assert.ok(value.length <= (key === 'answer' ? 250 : 125), id+' '+key)
      assert.doesNotMatch(value, /[\u4e00-\u9fff]|https?:|[\r\n]/)
    }
    assert.match(c.answer,/^I would .+\. If /)
    assert.match(c.probe,/\?$/)
  }
})
