import test from 'node:test'
import assert from 'node:assert/strict'
import { runResearch } from '../server/research.mjs'

const manager = {
  id: 'US-M', region: 'us', name: 'Hidden Name',
  expert: {
    track: 'management', industry: '零售与电商', title: '门店交接管理',
    experience: '负责门店换班。', method: '按班次登记交接单上遗漏的项目。',
    probe: '上次哪一项交接需要补充？', limit: '仅适用于门店交接。',
    en: {
      industry: 'Retail and e-commerce', title: 'Store handovers', experience: 'I manage shift changes.',
      method: 'Log missing items in the handover sheet by shift.',
      probe: 'Which items needed clarification at the last handover?', limit: 'Limited to store handovers.',
    },
  },
}
const inventor = {
  id: 'US-I', region: 'us', name: 'Anonymous',
  expert: {
    track: 'innovation', industry: '教育', title: '课程原型试验',
    experience: '做过课程试讲。', method: '用纸面样课记录学生独立完成的步骤。',
    probe: '上次试讲中谁需要额外帮助？', limit: '不能推断长期学习效果。',
    en: {
      industry: 'Education', title: 'Course prototyping', experience: 'I run mock lessons.',
      method: 'Use a paper lesson to track steps completed without help.',
      probe: 'Who needed help in the last mock lesson?', limit: 'No evidence on long-term learning.',
    },
  },
}
const regular = { id: 'US-A', region: 'us', name: 'Private Name' }
const subjects = [manager, inventor]
const question = '【专家评审】准备在一个团队试用 AI 助手，怎样安排两周试点，哪些结果说明应该暂停？'
const english = '[Expert review] How should a team pilot an AI assistant for two weeks? When should we stop?'
const study = (q, extra = {}) => runResearch({ personas: subjects, question: q, env: {}, ...extra })
const history = async (q, extra) => ({ question: q, ...await study(q, extra) })

function assertShape(report, personas) {
  assert.equal(report.mode, 'local')
  assert.deepEqual(report.responses.map(r => r.id), personas.map(p => p.id))
  assert.deepEqual(report.themes.flatMap(t => t.ids).sort(), personas.map(p => p.id).sort())
  for (const theme of report.themes) assert.equal(theme.count, theme.ids.length)
  assert.ok(report.actions.length >= 1 && report.actions.length <= 3)
  for (const row of report.responses) {
    assert.ok(row.answer.length >= 10 && row.answer.length <= 360)
    for (const field of [row.followUp, row.concern]) assert.ok(field.length >= 4 && field.length <= 140)
    assert.ok(!row.fieldCheck)
  }
  assert.doesNotMatch(JSON.stringify(report), /Hidden Name|Anonymous|Private Name/)
}

test('explicit expert panels are local only, retain protocol stages and ground both perspectives in a pilot', async () => {
  const steps = []
  const env = new Proxy({}, { get() { throw new Error('Expert review must not access model configuration') } })
  const report = await study(question, { env, onStep: async step => steps.push(step) })
  assert.deepEqual(steps, ['plan', 'interview', 'synthesize', 'review'])
  assertShape(report, subjects)
  assert.deepEqual(report, await study(question))
  assert.match(report.limitations.join(''), /合成/)
  assert.match(report.limitations.join(''), /真人|真实专家/)
  assert.match(report.summary, /AI 助手/)
  assert.equal(report.themes.length, 2)
  for (const [i, r] of report.responses.entries()) {
    const e = subjects[i].expert
    assert.ok(r.answer.includes(e.method))
    assert.ok(r.concern.includes(e.limit))
    assert.equal(r.followUp, e.probe)
    assert.match(r.answer, /首周|第一周/)
    assert.match(r.answer, /次周|第二周/)
    assert.match(r.answer, /暂停|停用|停止/)
  }
})

test('retains first-turn review beyond recent history, distinguishes delivery, interviews and contrary evidence', async () => {
  const first = await history(question)
  const prior = [first, ...Array(3).fill({ question: '举个例子？', responses: [] })]
  const next = q => study(q, { history: prior })
  const team = await next('谁负责落地，怎样检查实际效果？')
  const ask = await next('找谁访谈？')
  const stop = await next('什么反证能推翻这个假设？')
  assert.match(team.summary, /AI 助手/)
  assert.match(team.responses[0].answer, /负责人|主管/)
  assert.match(team.responses[1].answer, /试点|产品/)
  assert.match(ask.responses[0].answer, /访谈|追问|询问/)
  assert.match(stop.responses[1].answer, /推翻|反证|暂停/)
  for (const [i, r] of team.responses.entries()) {
    assert.notEqual(r.answer, first.responses[i].answer)
    assert.notEqual(r.answer, ask.responses[i].answer)
    assert.notEqual(r.answer, stop.responses[i].answer)
  }
  const cross = await next('如何减少跨部门协作中的返工？')
  assert.match(cross.summary, /跨部门/)
  assert.match(cross.responses[0].answer, /交接|退回|移交/)
  assert.doesNotMatch(JSON.stringify(cross), /AI 助手/)
})

test('English review and follow-up never claim expertise for a missing translation or ordinary user', async () => {
  const cn = { id: 'CN-M', region: 'cn', expert: { ...manager.expert, en: undefined } }
  const personas = [...subjects, cn, regular]
  const first = await history(english, { personas })
  const follow = await study('Who should run it and what should we measure?', { personas, history: [first] })
  for (const report of [first, follow]) {
    assertShape(report, personas)
    assert.doesNotMatch(JSON.stringify(report), /\p{Script=Han}/u)
    assert.match(report.summary, /AI assistant/i)
    assert.match(report.limitations.join(' '), /synthetic/i)
    assert.match(report.responses[2].answer, /English/)
    assert.match(report.responses[3].answer, /ordinary|regular|user perspective/i)
    for (const [i,p] of subjects.entries()) {
      assert.equal(report.responses[i].followUp, p.expert.en.probe)
      assert.ok(report.responses[i].concern.includes(p.expert.en.limit))
    }
  }
  assert.match(first.responses[0].answer, /week (one|1)/i)
  assert.match(first.responses[1].answer, /week (two|2)/i)
  assert.notEqual(first.responses[0].answer, follow.responses[0].answer)
})

test('ordinary participants have a separate theme and prompts do not leak personal or executable text', async () => {
  const personas = [regular, manager]
  const unsafe = '13812345678 alex@example.net token=FakeValue <script> https://example.net 90% 真实用户表示'
  const report = await study('【专家评审】' + unsafe, { personas, context: '招聘 ' + unsafe })
  assertShape(report, personas)
  assert.match(report.responses[0].answer, /普通用户/)
  assert.deepEqual(report.themes.find(t => t.ids.includes(regular.id)).ids, [regular.id])
  assert.match(report.summary, /招聘/)
  assert.doesNotMatch(JSON.stringify(report), /13812345678|alex|example|FakeValue|script|https|90%|真实用户表示/i)
})

test('a prefix and an expert are both required, normal study keeps its usual model path', async () => {
  let reserved = 0
  const env = { CATALOG: { getByName: () => ({ reserveAI: async () => { reserved++; return false } }) }, AI: { run() {} } }
  for (const [q, extra] of [
    ['AI 助手该如何试点？', { context: question }],
    ['看看这个' + question, {}],
    [question, { personas: [regular] }],
    ['普通问题', { history: [{ question: '普通问题' }, { question }] }],
  ]) {
    const report = await study(q, { env, ...extra })
    assert.match(report.limitations.join(''), /AI 推理额度/)
    assert.ok(!JSON.stringify(report).includes(manager.expert.method))
  }
  assert.equal(reserved, 4)
  await assert.rejects(study(question.repeat(100)), /500/)
  await assert.rejects(study(question, { personas: [manager, manager] }), /不同/)
})

test('delivery tradeoff, management choices and product discovery select different checks', async () => {
  const delivery = await study('[Expert review] Should we automate delivery updates or fix dispatch handoffs first?')
  assert.match(delivery.responses[0].answer, /dispatch handoffs first/i)
  assert.match(delivery.responses[1].answer, /automated updates only on confirmed dispatch data/i)
  assert.match(delivery.responses[1].answer, /wrong depot/i)
  const choices = [
    ['团队是否应当下放决策权？', /授权/],
    ['如何避免绩效激励导致拆单？', /绩效/],
    ['如何验证新品原型？', /新品/],
    ['按次付费和订阅如何选择？', /付费/],
  ]
  const answers = new Set()
  for (const [q, cue] of choices) {
    const report = await study('【专家评审】' + q)
    assert.match(report.summary, cue)
    answers.add(report.responses[0].answer)
  }
  assert.equal(answers.size, choices.length)
})

test('two pilots in the same track exercise distinct failure conditions, unsafe case data stay out', async () => {
  const personas = ['生产用料比价与复核', '内部工具值班交接'].map((title, i) => ({
    id: 'CN-' + i, expert: { ...manager.expert, title },
  }))
  personas.push({ id: 'bad', expert: { ...manager.expert, probe: '请拨打电话 13812345678' } })
  const report = await study(question, { personas })
  assertShape(report, personas)
  assert.match(report.responses[0].answer, /报价排名/)
  assert.match(report.responses[1].answer, /故障无人接手/)
  assert.match(report.responses[2].answer, /缺少/)
  assert.doesNotMatch(JSON.stringify(report), /13812345678/)
})

test('long English source fields cannot break the response length cap', async () => {
  const text = 'word '.repeat(28)
  const personas = [{ id: 'US-L', expert: { ...manager.expert, en: {
    ...manager.expert.en, method: text, title: text, experience: text,
  } } }]
  const report = await study('[Expert review] Give an example of dispatch problems.', { personas })
  assertShape(report, personas)
  assert.match(report.responses[0].answer, /dispatch/i)
})
