import test from 'node:test'
import assert from 'node:assert/strict'
import { personas } from '../server/personas.mjs'
import { runResearch } from '../server/research.mjs'

const group = ['CN-0003', 'CN-0004', 'CN-0007', 'CN-0006'].map(id => personas.find(p => p.id === id))
const template = '每月 59 元的英语口语陪练，你会在什么场景下付费？目前用什么替代，谁来付款？'
const ask = (question, options = {}) => runResearch({ personas: group, question, env: {}, ...options })
const turn = async (question, history = []) => ({ question, ...await ask(question, { history }) })

test('英语陪练报价还原四种使用场景、替代方案、付款人和可检验的反例', async () => {
  const report = await ask(template)
  assert.equal(report.mode, 'local')
  assert.equal(new Set(report.responses.map(r => r.followUp)).size, 4)
  assert.equal(new Set(report.responses.map(r => r.concern)).size, 4)
  for (const [i, r] of report.responses.entries()) {
    const p = group[i]
    for (const phrase of Object.values(p.speaking)) assert.ok(r.answer.includes(phrase), phrase)
    assert.match(r.answer, /每月 59 元/)
    assert.doesNotMatch(r.answer, /%|调查显示|已购买|肯定会买|会议纪要/)
    assert.match(r.followUp, /上.*？$/)
    const single = await ask(template, { personas: [p] })
    assert.deepEqual(single.responses, [r])
    assert.equal(single.actions.length, 1)
  }
  const [student, business, traveler, partner] = report.responses
  assert.match(student.answer, /超出.*30 元/)
  assert.match(business.followUp, /数量和日期.*谁/)
  assert.match(traveler.answer, /频率低.*到期不续费/)
  assert.match(partner.answer, /每周固定语伴.*没必要另买.*继续和语伴练/)
  assert.match(report.limitations.join(''), /合成画像/)
})

test('追问支持替代、付款、报价调整、核实效果与不续费', async () => {
  const first = await turn(template)
  const who = await turn('上次用什么替代，谁付钱？', [first])
  const why = await turn('为什么？', [first])
  const proof = await turn('怎么验证效果？', [first])
  const renewal = await turn('下个月会续费吗？', [first])
  const low = await turn('改为 19 元呢？', [first])
  for (const [i, p] of group.entries()) {
    assert.ok(who.responses[i].answer.includes(p.speaking.alternative))
    assert.ok(who.responses[i].answer.includes(p.speaking.payer))
    assert.ok(why.responses[i].answer.includes(first.responses[i].concern))
    assert.ok(proof.responses[i].answer.includes(p.speaking.proof))
    assert.match(low.responses[i].answer, /上次.*每月 19 元/)
    assert.doesNotMatch(low.responses[i].concern, /超出/)
  }
  assert.match(renewal.responses[2].answer, /下一次出行/)
  assert.match(renewal.responses[3].answer, /保留原来的办法/)
  const next = await turn('改成 59 元呢？', [first, low])
  assert.match(next.responses[0].answer, /每月 59 元.*超出/)
})

test('口语陪练按年折算、按次、免费和店铺付款都有独立边界', async () => {
  const first = await turn(template)
  for (const question of ['如果免费呢？', '不收费呢？', '每次 6 元呢？', '改成每节 5 元？', '按次收费呢？', '改成 9 美元呢？']) {
    const changed = await turn(question, [first])
    for (const r of changed.responses) assert.doesNotMatch(r.answer, /超出|每月 59 元/)
  }
  const yearly = await ask('英语口语陪练年付 360 元怎么选？')
  assert.doesNotMatch(yearly.responses[0].answer, /超出/)
  const over = await ask('英语口语陪练年付 361 元怎么选？')
  assert.match(over.responses[0].answer, /年付 361 元.*超出/)
  const high = await ask('什么时候会考虑付费？', { context: '口语陪练每月 999 元' })
  for (const i of [0, 2, 3]) assert.match(high.responses[i].answer, /每月 999 元.*超出/)
  assert.doesNotMatch(high.responses[1].answer, /超出|上限|预算/)
  assert.match(high.responses[1].answer, /店铺出培训费/)
})

test('非口语研究不带 speaking 资料，不改变会议、一般英语或其他主题', async () => {
  const plain = group.map(({ speaking, ...p }) => p)
  const prompts = []
  const env = {
    CATALOG: { getByName: () => ({ reserveAI: async () => true }) },
    AI: { run: async (_, input) => { prompts.push(JSON.parse(input.messages[1].content)); return null } },
  }
  for (const q of ['AI 会议助手每月 39 元怎么选？', '英语背单词工具月费 59 元', '英语口语学习方法有哪些？', '日语口语陪练每月 59 元', '日语 AI 口语陪练', '下单一杯咖啡时，你最在意什么？']) {
    assert.deepEqual(await ask(q), await ask(q, { personas: plain }))
    await ask(q, { env })
    assert.ok(prompts.at(-1).people.every(p => !('speaking' in p)))
  }
  await ask('每月 59 元的 AI 口语陪练，你会考虑订阅吗？', { env })
  assert.deepEqual(prompts.at(-1).people.map(p => p.speaking), group.map(p => p.speaking))
  await ask(template, { env })
  const sent = prompts.at(-1)
  assert.deepEqual(sent.people.map(p => p.speaking), group.map(p => p.speaking))
  assert.ok(sent.people.every(p => !('meeting' in p)))
  assert.doesNotMatch(JSON.stringify(sent), /CN-000|许念|周亦辰|沈悦|刘博/)
})

test('没有口语资料不编造经历，混合样本也覆盖模型虚构的付款人', async () => {
  const noData = [personas[0], { ...group[0], speaking: {} }]
  let calls = 0
  const env = {
    CATALOG: { getByName: () => ({ reserveAI: async () => true }) },
    AI: { run: async () => {
      calls++
      return { response: { responses: [1, 2].map(id => ({
        id, key: 'cost', answer: '每次练习都是学校统一为我付费。', concern: '预算审批有难度',
        followUp: '上次练习的时候谁付款？', action: '请参与者描述付款过程。',
      })) } }
    } },
  }
  const empty = await ask(template, { personas: noData, env })
  assert.equal(calls, 0)
  for (const r of empty.responses) assert.match(r.answer, /无法推断/)
  const mixed = await ask(template, { personas: [group[1], personas[0]], env })
  assert.equal(mixed.mode, 'model')
  assert.equal(calls, 1)
  assert.match(mixed.responses[1].answer, /无法推断/)
  assert.doesNotMatch(mixed.responses[1].answer, /学校统一/)
})
