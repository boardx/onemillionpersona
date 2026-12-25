import assert from 'node:assert/strict'
import test from 'node:test'
import { attachExperts } from '../server/experts.mjs'
import { personas } from '../server/personas.mjs'

const roster = personas.filter(p => p.expert)
const byId = id => roster.find(p => p.id === id)
const roles = {
  '制造业': ['采购专员', '维修技师'],
  '软件与互联网': ['软件工程师', '独立开发者', '项目经理'],
  '零售与电商': ['零售店员', '电商店主', '数据分析师', '客户经理'],
  '教育': ['小学教师'],
  '物流与供应链': ['物流调度员'],
  '餐饮与服务': ['咖啡师', '餐厅经营者'],
  '人力资源': ['招聘专员'],
  '建筑与设计': ['装修承包商', '建筑设计师'],
}

test('五区专家仍属于原画像库，中美每个行业都有管理和创新两种视角', () => {
  assert.equal(personas.length, 10_000)
  assert.equal(new Set(roster.map(p => p.id)).size, 52)
  for (const [region, count] of Object.entries({cn: 20, us: 20, eu: 4, asia: 4, other: 4})) {
    const group = roster.filter(p => p.region === region)
    assert.equal(group.length, count, region)
    for (const track of ['management', 'innovation']) {
      const half = group.filter(p => p.expert.track === track)
      assert.equal(half.length, count / 2)
      if (region === 'cn' || region === 'us') {
        assert.deepEqual(new Set(half.map(p => p.expert.industry)), new Set(Object.keys(roles)))
      }
    }
  }
  for (const p of roster) {
    assert.ok(p.age >= 18 && p.avatar === 0)
    assert.ok(!(p.meeting || p.speaking || p.notesStudy))
    assert.ok(roles[p.expert.industry].includes(p.occupation), p.id)
  }
})

test('每个案例有自己的情境、做法、追问和反例，美国案例另附完整英文版', () => {
  const us = roster.filter(p => p.region === 'us')
  for (const key of ['experience', 'method', 'probe', 'limit']) {
    assert.equal(new Set(roster.map(p => p.expert[key])).size, roster.length, key)
    assert.equal(new Set(us.map(p => p.expert.en[key])).size, us.length, key)
  }
  const translations = new Map()
  for (const { id, region, expert } of roster) {
    for (const key of ['industry', 'title', 'experience', 'method', 'probe', 'limit']) {
      const text = expert[key]
      assert.match(text, /\p{Script=Han}/u, id)
      assert.doesNotMatch(text, /权威认证|行业第一|保证盈利|真实访谈|研究证明|\d+年经验/)
      if (key !== 'industry' && key !== 'title') {
        assert.match(text, key === 'probe' ? /？$/ : /。$/, id)
      }
      if (region !== 'us') continue
      const en = expert.en[key]
      assert.match(en, /^[A-Z]/)
      assert.doesNotMatch(en, /\p{Script=Han}/u)
      if (key !== 'industry' && key !== 'title') {
        assert.match(en, key === 'probe' ? /\?$/ : /\.$/, id)
      }
      if (key === 'industry') {
        if (translations.has(text)) assert.equal(en, translations.get(text))
        translations.set(text, en)
      }
      assert.ok(en.length <= ({ method: 135, probe: 125, limit: 125 }[key] ?? Infinity), id + ' ' + key)
    }
  }
  assert.equal(new Set(translations.values()).size, 8)
})

test('中美两地均提供授权、绩效、商业模式与设计思维决策案例', () => {
  for (const [cn, us, track, title, evidence] of [
    ['CN-0061', 'US-0061', 'management', /授权/, /返工/],
    ['CN-0033', 'US-0169', 'management', /绩效/, /订单|购物篮/],
    ['CN-0092', 'US-0026', 'innovation', /付费/, /退款/],
    ['CN-0162', 'US-0159', 'innovation', /设计思维/, /补货单|替代品/],
  ]) {
    for (const id of [cn, us]) {
      const { expert } = byId(id)
      assert.equal(expert.track, track)
      assert.match(expert.title, title)
      assert.match(expert.method, evidence)
    }
  }
})

test('补充专家数据不改原属性，年龄、职业或已选专题冲突时不分配', () => {
  const { expert, ...source } = byId('US-0061')
  const copy = structuredClone(source)
  const others = [{age: 17}, {age: source.age + 1}, {occupation: '教师'}, {meeting: {}}, {speaking: {}}, {notesStudy: {}}]
    .map(delta => ({ ...source, ...delta }))
  attachExperts([copy, ...others])
  assert.deepEqual(copy, { ...source, expert })
  assert.notEqual(copy.expert, expert)
  assert.notEqual(copy.expert.en, expert.en)
  assert.ok(others.every(p => !p.expert))
  attachExperts([copy])
  assert.deepEqual(copy, { ...source, expert })
})
