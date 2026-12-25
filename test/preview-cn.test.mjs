import test from 'node:test'
import assert from 'node:assert/strict'
import { cnPreviews } from '../server/preview-cn.mjs'
import { cnTopics, cnCases } from '../server/library.mjs'

test('中文预览恰好覆盖四组十二人，合成经历与核实动作各自独立', () => {
  const ids = cnTopics.flatMap(topic => topic.ids)
  assert.equal(ids.length, 12)
  assert.deepEqual(Object.keys(cnPreviews).sort(), ids.sort())
  const seen = new Set()
  for (const [id, entry] of Object.entries(cnPreviews)) {
    assert.match(id, /^CN-\d{4}$/)
    assert.deepEqual(Object.keys(entry).sort(), ['check', 'moment'])
    for (const text of Object.values(entry)) {
      assert.equal(typeof text, 'string')
      assert.ok(text.length >= 20 && text.length <= 45, id + ' ' + text)
      assert.ok(!seen.has(text))
      seen.add(text)
      const f = cnCases[id]
      for (const k of ['task', 'signal', 'alternative', 'disconfirm', 'answer', 'probe']) assert.notEqual(text, f[k])
      assert.doesNotMatch(text, /[<>@%％\n]|https?:|\d{6,}|市场占比|真实用户|调查显示/)
    }
    assert.match(entry.moment, /^我(?:上次|上周末).+了.*。$/)
    assert.doesNotMatch(entry.moment, /如果|我会|假如|打算/)
    assert.match(entry.check, /核对|观察/)
    assert.doesNotMatch(entry.check, /上传|截屏|截图|姓名|手机号|地址|学校|原件|聊天记录|账号|订单号|定位/)
  }
})

test('每条预览与相应的行为、替代方案或反例保持一致', () => {
  const markers = {
    'CN-0038': [/晚市.*电话/, /确认.*接手/],
    'CN-0103': [/草图.*家庭群/, /改约.*演示/],
    'CN-0136': [/班表.*提醒/, /撤销.*提醒/],
    'CN-0003': [/免费.*导出.*水印/, /免费导出.*提交/],
    'CN-0060': [/作业.*修改记录.*定稿/, /恢复.*付费/],
    'CN-0081': [/编号.*原文.*导出/, /索引.*费用/],
    'CN-0036': [/货签.*库房/, /店员.*分码数量/],
    'CN-0089': [/交班记录.*留货区/, /留货区.*可售数/],
    'CN-0120': [/退货.*待检查/, /可售.*上架/],
    'CN-0009': [/大半码.*换.*尺码/, /试穿.*换款/],
    'CN-0020': [/分店.*绕过去/, /留码.*转店/],
    'CN-0032': [/运费.*款号/, /配送.*到手价/],
  }
  for (const [id, [moment, check]] of Object.entries(markers)) {
    assert.match(cnPreviews[id].moment, moment, id)
    assert.match(cnPreviews[id].check, check, id)
  }
})

test('鞋店查货与进店买鞋不会交换角色', () => {
  for (const { key, ids } of cnTopics) {
    for (const id of ids) {
      const { moment, check } = cnPreviews[id]
      if (key === 'retail') assert.match(moment, /帮顾客|接班|理货/)
      if (key === 'buyer') assert.doesNotMatch(moment + check, /帮顾客|交班|理货|交接|实点|库房|可售数/)
    }
  }
})
