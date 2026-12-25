import test from 'node:test'
import assert from 'node:assert/strict'
import { presets } from '../server/ops.mjs'
import { personas, searchPersonas } from '../server/personas.mjs'
import { runResearch } from '../server/research.mjs'

const group = personas.slice(0, 4)
const template = presets.find(row => row.id === 'price').question
const ask = (question, options = {}) => runResearch({ personas: group, question, env: {}, ...options })
const turn = async (question, history = []) => ({ question, ...await ask(question, { history }) })

test('四份会议情境可检索，姓名与 ID 不变，其他画像不带专题设定', () => {
  assert.equal(personas.length, 10000)
  assert.deepEqual(personas.filter(p => p.meeting).map(p => [p.id, p.name]), [
    ['CN-0001', '林知夏'], ['CN-0002', '陈宇航'], ['CN-0003', '许念'], ['CN-0004', '周亦辰'],
  ])
  for (const p of group) {
    assert.deepEqual(Object.keys(p.meeting).sort(), ['alternative', 'objection', 'payer', 'proof', 'scene'])
    for (const field of Object.values(p.meeting)) assert.ok(field.trim().length > 3)
    assert.deepEqual(searchPersonas({ region: 'cn', q: p.meeting.alternative }).items, [p])
  }
})

test('39 元访谈给出四种具体取舍、当前替代工具、付款人、行为追问和实验', async () => {
  const report = await ask(template)
  assert.equal(report.mode, 'local')
  assert.match(report.limitations.join(''), /合成画像/)
  assert.equal(new Set(report.responses.map(r => r.concern)).size, 4)
  assert.equal(new Set(report.responses.map(r => r.followUp)).size, 4)
  for (const [i, r] of report.responses.entries()) {
    const p = group[i]
    assert.equal(r.id, p.id)
    for (const phrase of Object.values(p.meeting)) assert.ok(r.answer.includes(phrase), phrase)
    assert.match(r.answer, /每月 39 元/)
    assert.doesNotMatch(r.answer, /%|调查显示|用户反馈|已购买|肯定会买/)
    assert.match(r.followUp, /上.*[？]$/)
    assert.equal((await ask(template, { personas: [p] })).actions.length, 1)
  }
  assert.match(report.responses[2].answer, /超出.*30 元/)
  assert.match(report.responses[1].followUp, /供应商.*批准/)
  assert.match(report.responses[3].followUp, /退货.*核对/)
  const reversed = await ask(template, { personas: group.slice().reverse() })
  assert.deepEqual(reversed.responses.reverse(), report.responses)
})

test('个人支出和组织采购分开，年付按十二个月折算，场景和价格可来自背景', async () => {
  const high = await ask('会议助手定价每月 999 元，什么情况下会考虑？')
  const yearly = await ask('会议纪要助手年付 360 元合适吗？')
  const over = await ask('会议纪要助手年付 361 元合适吗？')
  for (const i of [0, 2]) assert.match(high.responses[i].concern, /超出/)
  for (const i of [1, 3]) {
    assert.doesNotMatch(high.responses[i].answer, /超出|预算内|负担得起/)
    assert.ok(high.responses[i].answer.includes(group[i].meeting.payer))
  }
  assert.doesNotMatch(yearly.responses[2].answer, /超出/)
  assert.match(over.responses[2].answer, /年付 361 元.*超出/)
  const contextual = await ask('什么条件下才考虑付费？', { context: '一款会议助手，月费 19.9 元。' })
  assert.ok(contextual.responses.every(r => r.answer.includes('每月 19.9 元')))
  assert.match(contextual.responses[2].answer, /按场结算/)
})

test('调整月费、询问付款人或原因时沿用上一轮，仍允许拒绝购买', async () => {
  const first = await turn(template)
  const low = await turn('改成 19 元呢？', [first])
  const high = await turn('改为 59 元呢？', [first, low])
  for (const r of low.responses) assert.match(r.answer, /上次.*每月 19 元/)
  assert.doesNotMatch(low.responses[2].concern, /超出/)
  assert.match(low.responses[2].answer, /免费版.*按场/)
  assert.match(high.responses[2].answer, /每月 59 元.*超出/)
  const payer = await turn('现在用什么替代工具，谁来付款？', [first])
  const why = await turn('为什么？', [first])
  for (const [i, p] of group.entries()) {
    assert.ok(payer.responses[i].answer.includes(p.meeting.alternative))
    assert.ok(payer.responses[i].answer.includes(p.meeting.payer))
    assert.ok(why.responses[i].answer.includes(first.responses[i].concern))
    assert.notEqual(why.responses[i].answer, first.responses[i].answer)
  }
})

test('按场和免费不套用上轮月费，多个报价、外币与买断不虚构月预算比较', async () => {
  const first = await turn(template)
  for (const question of ['如果改成免费呢？', '改成每场 5 元呢？', '按场付费呢？', '改成 8 元/场？', '不收费呢？']) {
    const next = await turn(question, [first])
    for (const r of next.responses) assert.doesNotMatch(r.answer, /每月 39 元|超出|预算内/)
    assert.match(next.responses[2].answer, /免费|续费/)
  }
  for (const question of ['会议助手 19 元和 39 元的套餐怎么选？', '会议助手每月 500 美元可接受吗？', '会议助手一次性买断 999 元怎样？']) {
    const result = await ask(question)
    for (const r of result.responses) assert.doesNotMatch(r.answer, /超出|预算内|负担得起/)
  }
})

test('其他模板和普通权限问题仍走原有规则，模型接收匿名且与场景相关的字段', async () => {
  const plain = group.map(({ meeting, ...p }) => p)
  for (const preset of presets.filter(p => p.id !== 'price')) {
    assert.deepEqual(await ask(preset.question), await ask(preset.question, { personas: plain }))
  }
  assert.match((await ask('你怎么看会议录音权限？')).responses[0].answer, /录音放在哪/)
  const prompts = []
  const env = {
    CATALOG: { getByName: () => ({ reserveAI: async () => true }) },
    AI: { run: async (model, input) => { prompts.push(input.messages[1].content); return null } },
  }
  await ask(template, { env })
  await ask('下单一杯咖啡时，你最在意什么？', { env })
  assert.doesNotMatch(prompts[0], /CN-000|林知夏|陈宇航|许念|周亦辰/)
  assert.deepEqual(JSON.parse(prompts[0]).people.map(p => p.meeting), group.map(p => p.meeting))
  assert.ok(JSON.parse(prompts[1]).people.every(p => !('meeting' in p)))
})
