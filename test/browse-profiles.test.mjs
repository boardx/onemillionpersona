import test from 'node:test'
import assert from 'node:assert/strict'
import { personas, searchPersonas } from '../server/personas.mjs'

test('场景短语仅供向量索引，原关键词搜索仍只看原字段', () => {
  const indexed = personas.filter(p => p.signals)
  assert.equal(indexed.length, 9233)
  assert.equal(indexed.filter(p => p.region === 'cn').length, 3686)
  for (const { signals } of indexed) {
    assert.ok(Array.isArray(signals) && signals.length > 0 && signals.length <= 4)
    assert.equal(new Set(signals).size, signals.length)
    assert.ok(signals.every(s => typeof s === 'string' && s.trim() && s.length <= 24))
  }
  assert.equal(searchPersonas({ q: '校园播客选题与小组分工' }).total, 0)
  assert.equal(searchPersonas({ q: '林知夏' }).items[0].id, 'CN-0001')
})

test('上海家庭接送有原文依据，未凭职业或城市推断通勤方式', () => {
  const parents = personas.filter(p => p.city === '上海' && p.tags.includes('职场父母'))
  const pickup = parents.filter(p => p.signals?.some(s => s.includes('接送')))
  assert.equal(pickup.length, 4)
  assert.ok(pickup.every(p => p.bio.includes('轮流接送孩子') && p.pains.join('').includes('临时加班')))
  assert.ok(parents.every(p => !/地铁|公交|开车/.test(p.signals?.join(''))))
  assert.match(personas[4].signals.join(''), /地铁通勤/)
})

test('免费替代、创业选品与银发手机场景有具体依据', () => {
  assert.match(personas[2].signals.join(''), /会员预算有限.*免费替代/)
  assert.match(personas[3].signals.join(''), /退货原因.*选品.*工时/)
  const mobile = personas.filter(p => p.region === 'cn' && p.tags.includes('银发人群') &&
    p.signals?.some(s => s.includes('智能手机')))
  assert.equal(mobile.length, 229)
  assert.ok(mobile.every(p => [...p.pains, ...p.behaviors].some(s => s.includes('手机'))))
  for (const p of personas.filter(p => p.signals?.some(s => s.includes('免费替代')))) {
    assert.ok(p.behaviors.join('').includes('免费替代'))
  }
})
