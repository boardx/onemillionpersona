import test from 'node:test'
import assert from 'node:assert/strict'
import { cnCases, cnTopics } from '../server/library-cn.mjs'
import { personas, searchPersonas } from '../server/personas.mjs'

const people = new Map(personas.map(p => [p.id, p]))
const fields = ['alternative', 'answer', 'disconfirm', 'probe', 'signal', 'task']

test('中国三个专题各含独立的成年画像，本地关键词可找回推荐者', () => {
  assert.deepEqual(cnTopics.map(t => t.key), ['family', 'student', 'retail'])
  const all = cnTopics.flatMap(t => t.ids)
  assert.equal(new Set(all).size, all.length)
  assert.deepEqual(all.sort(), Object.keys(cnCases).sort())
  for (const { label, query, question, ids } of cnTopics) {
    assert.match(label, /\p{Script=Han}/u)
    assert.match(question, /？$/)
    assert.ok(ids.length >= 3)
    const found = searchPersonas({ region: 'cn', q: query, page: 1 }).items.map(p => p.id)
    for (const id of ids) {
      assert.ok(found.includes(id), query + ' 未在首页命中 ' + id)
      assert.equal(people.get(id).region, 'cn')
      assert.ok(people.get(id).age >= 18)
    }
  }
})

test('岗位、经历和预算线索均能回查，不能用职业单独推断敏感度', () => {
  for (const { key, ids } of cnTopics) {
    for (const id of ids) {
      const p = people.get(id)
      if (key === 'family') {
        assert.ok(p.tags.includes('职场父母'))
        assert.match(p.bio, /轮流接送孩子/)
        assert.match(p.pains.join(''), /加班/)
      }
      if (key === 'student') {
        assert.ok(p.tags.includes('在校学生') && p.tags.includes('精打细算'))
        assert.match([...p.goals,...p.behaviors].join(''), /替代|按次|额外费用|会员/)
      }
      if (key === 'retail') {
        assert.equal(p.occupation, '零售店员')
        assert.match(p.pains.join(''), /库存.*货架/)
      }
    }
  }
})

test('每个场景提供独立的替代方法、推翻条件及可向真人提出的行为问题', () => {
  for (const key of fields) assert.equal(new Set(Object.values(cnCases).map(c => c[key])).size, Object.keys(cnCases).length)
  for (const [id, row] of Object.entries(cnCases)) {
    assert.deepEqual(Object.keys(row).sort(), fields)
    for (const [key,value] of Object.entries(row)) {
      const [min,max] = key === 'answer' ? [40,90] : [10,45]
      assert.ok(typeof value === 'string' && value.length >= min && value.length <= max, id + ' ' + key)
      assert.doesNotMatch(value, /[<>@%％\n]|https?:|市场占比|调查显示|保证|\d{6,}/)
    }
    assert.match(row.answer, /^我.+如果.+。$/)
    assert.match(row.disconfirm, /^如果.+，.+。$/)
    assert.match(row.probe, /^(上次|最近一次).+？$/)
  }
})

test('反例与模拟回答一致，并保留各自不同的失败情形', () => {
  const criteria = {
    'CN-0038': /没答应/, 'CN-0103': /改稿|演示/, 'CN-0136': /提醒/,
    'CN-0003': /导出/, 'CN-0060': /恢复/, 'CN-0081': /导出/,
    'CN-0036': /尺码/, 'CN-0089': /超卖/, 'CN-0120': /退货/,
  }
  for (const [id, pattern] of Object.entries(criteria)) {
    assert.match(cnCases[id].answer, pattern)
    assert.match(cnCases[id].disconfirm, pattern)
  }
})
