import assert from 'node:assert/strict'
import test from 'node:test'
import { cnRoleClues } from '../server/role-clue-cn.mjs'
import { cnRoleStep } from '../server/rolestep-cn.mjs'

test('中文卡片沿用十二个合成场景，短句彼此可辨，未直接截取原说明', () => {
  assert.equal(Object.keys(cnRoleClues).length, 12)
  assert.deepEqual(Object.keys(cnRoleClues).sort(), Object.keys(cnRoleStep).sort())
  const seen = new Set()
  for (const [id, row] of Object.entries(cnRoleClues)) {
    assert.deepEqual(Object.keys(row).sort(), ['clue', 'contrast'], id)
    for (const [key, limit] of [['clue', 18], ['contrast', 30]]) {
      const text = row[key]
      assert.match(text, /\p{Script=Han}/u, id)
      assert.ok([...text].length <= limit, id)
      assert.doesNotMatch(text, /[<>@\s]|真人证言|真实用户|调查显示|上传|联系方式/u, id)
      assert.ok(!seen.has(text), id)
      seen.add(text)
      for (const original of Object.values(cnRoleStep[id])) {
        assert.ok(!original.includes(text.replace(/。$/u, '')), id)
      }
    }
  }
})

test('本人行动与另一方的经历分开，查鞋店员、库房同事和试穿顾客各有分工', () => {
  const checks = {
    'CN-0038': [/已读.*打电话/, /动身.*代接的家人/],
    'CN-0103': [/演示草图.*群里/, /群聊.*日历.*代接的家人/],
    'CN-0136': [/换回.*接送提醒/, /另一部手机.*旧提醒.*家人/],
    'CN-0003': [/放大.*作品集.*有无水印/, /退件.*招聘人员/],
    'CN-0060': [/旧版本.*结尾.*定稿/, /暂停请求.*组员/],
    'CN-0081': [/笔记编号.*原文.*导出费/, /扣多少额度.*计费负责人/],
    'CN-0036': [/鞋款号.*托同事.*大半码/, /库房.*同事.*换款.*顾客/],
    'CN-0089': [/接班.*记录.*自提/, /留货区.*上一班.*店员/],
    'CN-0120': [/退货.*缺件.*待处理区/, /可售库存.*系统维护人员/],
    'CN-0009': [/换款.*两个码.*掉跟/, /原款.*调来.*店员/],
    'CN-0020': [/电话.*留码.*放弃绕/, /条件.*留鞋.*分店.*店员/],
    'CN-0032': [/鞋款号.*网购.*运费/, /近郊.*运费.*报价.*店员/],
  }
  assert.deepEqual(Object.keys(checks).sort(), Object.keys(cnRoleClues).sort())
  for (const [id, [own, other]] of Object.entries(checks)) {
    assert.match(cnRoleClues[id].clue, own, id)
    assert.match(cnRoleClues[id].contrast, other, id)
  }
})
