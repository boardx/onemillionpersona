import test from 'node:test'
import assert from 'node:assert/strict'
import { cnProbes } from '../server/probes-cn.mjs'
import { cnTopics, cnCases } from '../server/library.mjs'
import { cnPreviews } from '../server/preview-cn.mjs'

test('反例追问恰好覆盖中文四组十二人，问句、合成回答、核实动作互不复用', () => {
  const ids = cnTopics.flatMap(t => t.ids)
  assert.equal(ids.length, 12)
  assert.deepEqual(Object.keys(cnProbes).sort(), ids.sort())
  const existing = new Set([...Object.values(cnCases), ...Object.values(cnPreviews)].flatMap(Object.values))
  for (const [id, row] of Object.entries(cnProbes)) {
    assert.deepEqual(Object.keys(row).sort(), ['question','reply','verify'])
    for (const text of Object.values(row)) {
      assert.equal(typeof text, 'string')
      assert.ok(text.length >= 15 && text.length <= 68, id)
      assert.ok(!existing.has(text), id)
      existing.add(text)
      assert.doesNotMatch(text, /[<>@\n%％]|https?:|\d{6,}|调查显示|真实用户|市场占比|工作区/)
    }
    assert.match(row.question, /^[^？。！]+？$/)
    assert.doesNotMatch(row.question, /难道|是不是因为|一定|肯定|愿不愿意|愿意花|假设|如果/)
    assert.match(row.reply, /^我.+。$/)
    assert.doesNotMatch(row.reply, /我会|也许|如果|假如|打算|可能/)
    assert.match(row.verify, /模拟|示例|虚构|空白纸/)
    assert.doesNotMatch(row.verify, /上传|截图|截屏|出示|姓名|号码|住址|地址|学校|订单号|原件|账号|通话记录|聊天记录/)
  }
})

test('每条追问贴合对应任务并呈现可区分的反例与核查办法', () => {
  const markers = {
    'CN-0038': [/晚市.*日历/, /已读.*另一位/, /已读.*能去/],
    'CN-0103': [/演示.*接送/, /家庭群.*日历/, /群消息.*日历/],
    'CN-0136': [/调班.*提醒/, /班表.*删掉/, /两端.*时间/],
    'CN-0003': [/导出.*作品集/, /免费.*没水印/, /两页.*完整导出/],
    'CN-0060': [/作业.*付费/, /没花钱.*等大家/, /停手.*耗时/],
    'CN-0081': [/索引.*实验笔记/, /另买额度.*文献编号/, /关联表.*总费用/],
    'CN-0036': [/顾客.*库存/, /总数.*库房.*小/, /总数.*尺码/],
    'CN-0089': [/接班.*可售数量/, /最后一件.*再下一单/, /留货.*重复下单/],
    'CN-0120': [/退货.*取走/, /少了配件.*没上架/, /配件不全.*可售数/],
    'CN-0009': [/调货.*鞋/, /散步鞋.*掉跟/, /试穿.*换款/],
    'CN-0020': [/分店.*朋友/, /没法.*留到.*原计划/, /留货时限.*路线/],
    'CN-0032': [/比价.*费用/, /近郊.*运费.*调货/, /报价.*配送/],
  }
  assert.deepEqual(Object.keys(markers).sort(), Object.keys(cnProbes).sort())
  for (const [id, [question,reply,verify]] of Object.entries(markers)) {
    assert.match(cnProbes[id].question, question, id)
    assert.match(cnProbes[id].reply, reply, id)
    assert.match(cnProbes[id].verify, verify, id)
  }
})
