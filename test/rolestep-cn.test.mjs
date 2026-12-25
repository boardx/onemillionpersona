import test from 'node:test'
import assert from 'node:assert/strict'
import { cnTopics } from '../server/library.mjs'
import { cnRoleStep } from '../server/rolestep-cn.mjs'

test('中文角色说明仅覆盖原有十二个场景，每条分别写明本人动作和待核实环节', () => {
  const ids = cnTopics.flatMap(topic => topic.ids)
  assert.equal(ids.length, 12)
  assert.deepEqual(Object.keys(cnRoleStep).sort(), ids.sort())
  const seen = new Set()
  for (const [id, row] of Object.entries(cnRoleStep)) {
    assert.deepEqual(Object.keys(row).sort(), ['did', 'notKnown'], id)
    for (const text of Object.values(row)) {
      assert.equal(typeof text, 'string', id)
      assert.ok([...text].length <= 32, id)
      assert.match(text, /^[^。！？]+。$/u, id)
      assert.doesNotMatch(text, /[<>@%％\s]|真实用户|访谈发现|受访者表示|调查显示|截图|上传|联系方式/u, id)
      assert.ok(!seen.has(text), id)
      seen.add(text)
    }
    assert.doesNotMatch(row.did, /打算|可能会|愿意|建议|假如|如果/u, id)
    assert.match(row.notKnown, /.+，还要问.+。$/u, id)
  }
})

test('换人、交稿、查货和试鞋的每一步都指向相应的另一方', () => {
  const markers = {
    'CN-0038': [/晚市.*日历.*电话/, /动身.*答应.*家人/],
    'CN-0103': [/演示草图.*家庭群.*代接/, /群消息.*日历.*代接的家人/],
    'CN-0136': [/调班取消.*班表.*接送提醒/, /旧提醒.*另一部手机.*家人/],
    'CN-0003': [/免费.*导出.*作品集.*水印/, /水印.*退回.*招聘人员/],
    'CN-0060': [/组员暂停.*修改记录.*定稿/, /暂停请求.*改作业的组员/],
    'CN-0081': [/实验笔记.*编号.*原文.*导出.*费用/, /导出.*额度.*计费负责人/],
    'CN-0036': [/帮顾客.*货签.*请同事.*库房.*大半码/, /缺码.*怎么选.*试鞋的顾客/],
    'CN-0089': [/接班.*交班记录.*留货区.*自提/, /何时移.*上一班.*店员/],
    'CN-0120': [/退货记录.*待检.*缺配件.*不上架/, /可售.*维护库存系统/],
    'CN-0009': [/散步鞋.*大半码.*换.*两个码.*试走/, /原款.*调.*查货的店员/],
    'CN-0020': [/电话.*分店.*留码.*没绕路/, /条件.*留鞋.*分店店员/],
    'CN-0032': [/调货运费.*款号.*网购到手价/, /近郊.*运费.*报价的店员/],
  }
  assert.deepEqual(Object.keys(markers).sort(), Object.keys(cnRoleStep).sort())
  for (const [id, [action, next]] of Object.entries(markers)) {
    assert.match(cnRoleStep[id].did, action, id)
    assert.match(cnRoleStep[id].notKnown, next, id)
  }
})
