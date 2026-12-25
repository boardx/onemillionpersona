import test from 'node:test'
import assert from 'node:assert/strict'
import { cnTopics } from '../server/library.mjs'
import { cnApparel } from '../server/apparel-cn.mjs'

const idsFor = key => cnTopics.find(t => t.key === key).ids
const buyers = idsFor('buyer')
const staff = idsFor('retail')

test('中文试衣只覆盖三名顾客和三名店员，每人十四条独立文案', () => {
  assert.equal(buyers.length, 3)
  assert.equal(staff.length, 3)
  assert.deepEqual(Object.keys(cnApparel).sort(), [...buyers, ...staff].sort())
  const seen = new Set()
  for (const [id, { preview, probeCase, screener, ...base }] of Object.entries(cnApparel)) {
    assert.deepEqual(Object.keys(base).sort(), ['alternative', 'answer', 'disconfirm', 'probe', 'signal', 'task'], id)
    assert.deepEqual(Object.keys(preview).sort(), ['check', 'moment'], id)
    assert.deepEqual(Object.keys(probeCase).sort(), ['question', 'reply', 'verify'], id)
    assert.deepEqual(Object.keys(screener).sort(), ['ask', 'pass', 'redirect'], id)
    for (const [group, min, max] of [[base, 10, 45], [preview, 20, 45], [probeCase, 15, 68], [screener, 15, 60]]) {
      for (const [key, text] of Object.entries(group)) {
        assert.equal(typeof text, 'string', id)
        assert.equal(text, text.trim(), id)
        assert.ok(key === 'answer' ? text.length >= 40 && text.length <= 90 : text.length >= min && text.length <= max, id + key)
        assert.ok(!seen.has(text), id + key)
        seen.add(text)
        assert.doesNotMatch(text, /鞋|半码|脚跟|[<>@%％\n\r]|https?:|\d{6,}|真实用户|调查显示|上传|截图|出示|拍照|姓名|手机号|住址|订单号|账号/, id)
      }
    }
  }
})

test('筛选问本人行动，预览与追问分开，核实只用口述或示例', () => {
  for (const [id, row] of Object.entries(cnApparel)) {
    const { task, answer, disconfirm, probe, preview, probeCase, screener } = row
    assert.match(task, /牛仔裤/, id)
    assert.match(answer, /^我.*牛仔裤.*如果.+。$/, id)
    assert.match(disconfirm, /^如果.+，.+。$/, id)
    assert.match(probe, /^上次.+你.+？$/, id)
    assert.match(preview.moment, /^我(?:上次|上周末).*牛仔裤.*。$/, id)
    assert.match(preview.check, /核对|观察/, id)
    assert.match(probeCase.question, /^[^。！？]+？$/, id)
    assert.match(probeCase.reply, /^我.+。$/, id)
    assert.doesNotMatch(preview.moment + probeCase.reply, /如果|我会|可能|假设/, id)
    assert.match(probeCase.verify, /模拟|示例|虚构|空白纸/, id)
    assert.match(screener.ask, /^上次.*你.*(怎么|什么|哪些|哪一步).*？$/, id)
    assert.doesNotMatch(screener.ask, /坐下|裤长|运费|库房|留货|拉链|是不是|愿意|如果/, id)
    assert.match(screener.pass, /^本人.+，能.+。$/, id)
    assert.match(screener.redirect, /改问|另找|跳过/, id)
  }
})

test('顾客亲自试穿，店员核实能否取货，六个反例有各自的检验办法', () => {
  for (const id of buyers) {
    assert.doesNotMatch(JSON.stringify(cnApparel[id]), /接待顾客|帮顾客|接班|理货|查库存|库房|上架/, id)
  }
  for (const id of staff) {
    assert.match(cnApparel[id].preview.moment, /帮顾客|接班|理货/, id)
    assert.doesNotMatch(cnApparel[id].answer, /我试穿|我穿上|我买|我下单/, id)
  }
  const criteria = {
    'CN-0009': [/坐下.*勒腰/, /腰.*太紧.*没买/, /走.*提裤腰/, /坐下.*走动/],
    'CN-0020': [/分店.*裤长/, /裤脚.*分店/, /只剩常规款/, /腰码.*裤长/],
    'CN-0032': [/包邮.*运费/, /试穿.*运费/, /退货运费.*下了单/, /退货运费/],
    'CN-0036': [/库存.*腰码.*裤长/, /大一号.*库房.*没找到/, /加长款.*常规款.*没货/, /腰码.*裤长/],
    'CN-0089': [/自提顾客/, /接班.*留货区/, /自提.*不能试/, /已留货.*已取消/],
    'CN-0120': [/退回.*拉链/, /退货.*没挂回/, /卡住.*待处理/, /拉链.*上架/],
  }
  assert.deepEqual(Object.keys(criteria).sort(), Object.keys(cnApparel).sort())
  for (const [id, [condition, moment, reply, verify]] of Object.entries(criteria)) {
    const row = cnApparel[id]
    assert.match(row.disconfirm, condition, id)
    assert.match(row.preview.moment, moment, id)
    assert.match(row.probeCase.reply, reply, id)
    assert.match(row.probeCase.verify, verify, id)
  }
})
