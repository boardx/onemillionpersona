import test from 'node:test'
import assert from 'node:assert/strict'
import { cnCases, cnTopics } from '../server/library.mjs'
import { cnPreviews } from '../server/preview-cn.mjs'
import { cnProbes } from '../server/probes-cn.mjs'
import { cnScreeners } from '../server/screener-cn.mjs'

test('中文甄别题覆盖四组十二个合成场景，独立于回答和追问', () => {
  const ids = cnTopics.flatMap(topic => topic.ids).sort()
  assert.equal(cnTopics.length, 4)
  assert.equal(ids.length, 12)
  assert.deepEqual(Object.keys(cnScreeners).sort(), ids)
  const seen = new Set([cnCases, cnPreviews, cnProbes].flatMap(rows => Object.values(rows).flatMap(Object.values)))
  for (const [id, row] of Object.entries(cnScreeners)) {
    assert.deepEqual(Object.keys(row).sort(), ['ask', 'pass', 'redirect'], id)
    for (const text of Object.values(row)) {
      assert.equal(typeof text, 'string', id)
      assert.equal(text, text.trim(), id)
      assert.ok(text.length >= 15 && text.length <= 60, id)
      assert.ok(!seen.has(text), id)
      seen.add(text)
      assert.doesNotMatch(text, /[<>@\n\r]|https?:|\d{6,}|上传|出示|发来|拍照|截[图屏]|原件|凭证|录[音像屏]|证件|姓名|住址|地址|学校|号码|手机号|微信号|订单号|账号|聊天记录|通话记录/, id)
    }
  }
})

test('只向候选人询问一次过去的行动，主持人另看亲历依据和分流建议', () => {
  for (const [id, { ask, pass, redirect }] of Object.entries(cnScreeners)) {
    assert.match(ask, /^(上次|最近一次)[^。！？]*你[^。！？]*(怎么|怎样|什么|哪些|哪一步)[^。！？]*？$/, id)
    assert.doesNotMatch(ask, /是否|愿意|有没有|是不是|对不对|如果|假设|假如|你会|打算|满意|喜欢|经常|合格|入选|通过|吗？/, id)
    assert.match(pass, /^本人[^。！？]+，能[^。！？]+。$/, id)
    assert.doesNotMatch(pass, /愿意|打算|感兴趣|熟悉|听说|想要|据说|声称/, id)
    assert.match(redirect, /改问|另找|跳过/, id)
  }
})

test('核对每个任务的角色和分流方向，题干不透露预设解法和反例', () => {
  const markers = {
    'CN-0038': [/晚市.*接孩子/, /请家人.*请求/, /发起换人/, /日历|已读|电话/],
    'CN-0103': [/草图.*接送/, /改稿.*联系家人/, /演示的家长/, /改稿|家庭群|日历/],
    'CN-0136': [/班次.*接送/, /调班取消.*核对/, /首次改约/, /撤回|取消|提醒/],
    'CN-0003': [/实习.*作品集/, /导出.*检查/, /操作导出/, /免费|水印|导出/],
    'CN-0060': [/小组作业.*文件/, /覆盖.*找回旧版/, /组员/, /覆盖|恢复|付费/],
    'CN-0081': [/实验笔记.*文献/, /文献.*笔记.*原文/, /只收集文献/, /索引|导出|费用/],
    'CN-0036': [/顾客.*鞋码/, /为顾客.*尺码.*现货/, /查过该尺码的店员/, /货签|库房|库存/],
    'CN-0089': [/交接班.*自提/, /接班后.*查找.*自提/, /接班后查货/, /留货区|可售|超卖/],
    'CN-0120': [/顾客退回/, /检查.*重新上架/, /只办理退款/, /检查|上架|配件/],
    'CN-0009': [/自己挑鞋.*尺码/, /为自己.*相邻尺码.*试/, /自己试鞋的顾客/, /调货|大半码|换款/],
    'CN-0020': [/朋友.*断码/, /分店.*自己要的鞋码/, /询问分店的顾客/, /分店|留码|绕路/],
    'CN-0032': [/鞋码.*离店/, /比较.*调货寄送.*网购/, /线上选购/, /调货|网购|运费/],
  }
  assert.deepEqual(Object.keys(markers).sort(), Object.keys(cnScreeners).sort())
  for (const [id, [topic, action, alternative, hint]] of Object.entries(markers)) {
    const { ask, pass, redirect } = cnScreeners[id]
    assert.match(ask, topic, id)
    assert.match(pass, action, id)
    assert.match(redirect, alternative, id)
    assert.doesNotMatch(ask, hint, id)
  }
})
