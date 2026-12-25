import test from 'node:test'
import assert from 'node:assert/strict'
import { personas } from '../server/personas.mjs'
import { runResearch } from '../server/research.mjs'

const sample = personas.slice(0, 5)
const meeting = '每月 39 元的 AI 会议助手，你会在什么场景下付费？'
const study = (options = {}) => runResearch({ personas: sample, question: meeting, env: {}, ...options })

test('offline interviews are deterministic and every theme links to real sample IDs', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', () => { throw new Error('unexpected network call') })
  const stages = []
  const first = await study({ onStep: async stage => { await Promise.resolve(); stages.push(stage) } })
  assert.deepEqual(stages, ['plan', 'interview', 'synthesize', 'review'])
  assert.deepEqual(first, await study())
  assert.equal(first.mode, 'local')
  assert.equal(fetchMock.mock.callCount(), 0)
  assert.match(first.summary, /AI 会议助手/)
  assert.match(first.limitations.join(''), /合成画像/)
  assert.doesNotMatch(first.summary, /\d+[%％]/)
  assert.equal(first.responses.length, sample.length)
  assert.equal(new Set(first.responses.map(r => r.answer)).size, sample.length)
  assert.ok(first.themes.length > 1)
  assert.ok(first.actions.length >= 1)
  for (const result of first.responses) {
    assert.ok(result.concern.length && result.answer.length && result.followUp.endsWith('？'))
  }
  for (const theme of first.themes) assert.equal(theme.ids.length, theme.count)
  assert.deepEqual(first.themes.flatMap(t => t.ids).sort(), sample.map(p => p.id).sort())
})

test('explicit RMB pricing, non-comparable prices and follow-up price changes', async () => {
  const people = [{ ...sample[0], budget: '10–30 元/月' }]
  const ask = (question, options) => study({ personas: people, question, ...options })
  const first = await ask(meeting)
  assert.match(first.responses[0].answer, /39 元.*超出.*30 元/)
  assert.match(first.responses[0].answer, /改稿/)
  const history = [{ question: meeting, responses: first.responses }]
  const lowered = await ask('改成 19 元呢？', { history })
  assert.match(lowered.responses[0].answer, /上次.*19 元/)
  assert.doesNotMatch(lowered.responses[0].concern, /超出/)
  const annual = await ask('会议助手年费 480 元怎么样？')
  assert.match(annual.responses[0].answer, /年付.*超出/)
  for (const question of ['健身房月费 199 元你怎么看？', '你怎么看每月 80 美元的 AI 助手？', '一杯咖啡 39 元值得吗？', '一次性买断 99 元的 AI 助手呢？', '会议助手 99 元和 199 元两个版本怎么选？']) {
    const result = await ask(question)
    assert.doesNotMatch(result.responses[0].answer, /超出|在我的预算内/)
  }
})

test('coffee, fitness, context and follow-up rationale use different material', async () => {
  const coffee = await study({ question: '下单一杯咖啡时，你最在意什么？' })
  assert.match(coffee.responses.map(r => r.answer).join(''), /取餐|口味|咖啡/)
  const fitness = await study({ question: '第一次使用健身 App，你在哪一步最想放弃？' })
  assert.match(fitness.responses.map(r => r.answer).join(''), /打卡|健身房|动作示范/)
  const consent = await study({ question: '你怎么看定位权限？', context: '一款健身 App，希望改进新手引导。' })
  assert.match(consent.responses[0].answer, /权限/)
  const history = [{ question: '请问下单咖啡时看重什么？', responses: coffee.responses }]
  const follow = await study({ question: '为什么？', history })
  assert.ok(follow.responses[0].answer.includes(coffee.responses[0].concern))
  assert.notEqual(follow.responses[0].answer, coffee.responses[0].answer)
  const unknown = await study({ question: '陌生产品怎么样？' })
  assert.match(unknown.limitations.join(''), /通用推演/)
})

test('interview inputs reject invalid lengths, duplicates and out-of-range samples', async () => {
  const invalid = [
    { personas: [] }, { personas: personas.slice(0, 13) }, { personas: [sample[0], sample[0]] },
    { personas: [{}] }, { question: '   ' }, { question: 'a'.repeat(501) }, { question: null },
    { question: 'a\u0000' }, { context: 'a'.repeat(2001) }, { history: {} },
  ]
  for (const input of invalid) await assert.rejects(study(input), TypeError)
  assert.equal((await study({ personas: personas.slice(0, 12) })).responses.length, 12)
  await assert.rejects(study({ onStep: stage => { if (stage === 'review') throw new Error('storage failure') } }), /storage failure/)
})

const env = { RESEARCH_MODEL_URL: 'https://example.invalid/chat', RESEARCH_MODEL: 'demo', RESEARCH_MODEL_KEY: 'test-credential' }
const valid = { id: 1, key: 'effort', answer: '散会后能直接生成一份待办清单，我才会考虑付费。', concern: '整理耗时太长', followUp: '上次整理纪要花了多长时间？', action: '测试两种纪要整理方式的总耗时。' }
const reply = responses => Response.json({ choices: [{ message: { content: JSON.stringify({ responses }) } }] })

test('model adapter sends only aliases to the configured endpoint and restores input order', async t => {
  let request
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    request = { url, options }
    return reply([{ ...valid, id: 2, key: 'trust' }, valid])
  })
  const result = await study({
    personas: sample.slice(0, 2), env, context: '联系 tester@example.invalid 或 13812345678',
    history: [{ question: '过往内容', responses: [{ id: 'OUTSIDE', answer: '来自别的研究' }, { id: sample[0].id, answer: '本轮相关' }] }],
  })
  assert.equal(result.mode, 'model')
  assert.equal(String(request.url), env.RESEARCH_MODEL_URL)
  assert.equal(request.options.redirect, 'error')
  assert.equal(request.options.headers.Authorization, 'Bearer ' + env.RESEARCH_MODEL_KEY)
  assert.doesNotMatch(request.options.body, /CN-000|林知夏|tester@example|13812345678|来自别的研究|test-credential/)
  assert.match(request.options.body, /本轮相关/)
  assert.deepEqual(result.responses.map(r => r.id), sample.slice(0, 2).map(p => p.id))
  assert.equal(result.responses[0].answer, valid.answer)
  assert.equal(result.themes.length, 2)
  assert.doesNotMatch(JSON.stringify(result), /test-credential/)
})

test('invalid output, errors and unauthorized endpoint forms fall back as a whole without leaking keys', async t => {
  const mock = t.mock.method(globalThis, 'fetch', () => { throw new Error('test-credential') })
  const ask = options => study({ personas: [sample[0]], env, ...options })
  for (const RESEARCH_MODEL_URL of ['http://example.invalid/chat', 'https://user:password@example.invalid/chat', 'https://example.invalid/chat?key=x', 'file:///secret']) {
    assert.equal((await ask({ env: { ...env, RESEARCH_MODEL_URL } })).mode, 'local')
  }
  assert.equal(mock.mock.callCount(), 0)
  const failed = await ask()
  assert.equal(failed.mode, 'local')
  assert.match(failed.limitations.join(''), /失败/)
  assert.doesNotMatch(JSON.stringify(failed), /test-credential/)
  for (const invalid of [[], [valid, valid], [{ ...valid, id: 2 }], [{ ...valid, key: '__proto__' }],
    [{ ...valid, answer: '大约有 99% 的人认为这是值得购买的工具。' }], [{ ...valid, concern: '<script>alert(1)</script>' }]]) {
    mock.mock.mockImplementation(() => reply(invalid))
    assert.equal((await ask()).mode, 'local')
  }
  mock.mock.mockImplementation(() => new Response('x'.repeat(140 * 1024)))
  assert.equal((await ask()).mode, 'local')
})

function fakeBindings(t, reserve, run) {
  const reserveAI = t.mock.fn(reserve)
  const getByName = t.mock.fn(() => ({ reserveAI }))
  const bindings = { AI: { run: t.mock.fn(run) }, CATALOG: { getByName } }
  return { bindings, reserveAI, getByName, inference: bindings.AI.run }
}

test('Workers AI requires an explicit successful global reservation before one schema-bound request', async t => {
  const events = []
  const fetch = t.mock.method(globalThis, 'fetch', () => { throw new Error('unexpected fallback request') })
  const { bindings, reserveAI, getByName, inference } = fakeBindings(t, async () => {
    await Promise.resolve()
    events.push('reserved')
    return true
  }, async () => {
    events.push('run')
    return { response: { responses: [{ ...valid, id: 2 }, valid] } }
  })
  const result = await study({ personas: sample.slice(0, 2), env: bindings, context: '测试信息 tester@example.invalid' })
  assert.equal(result.mode, 'model')
  assert.deepEqual(events, ['reserved', 'run'])
  assert.equal(getByName.mock.callCount(), 1)
  assert.equal(getByName.mock.calls[0].arguments[0], 'presets-v1')
  assert.equal(reserveAI.mock.callCount(), 1)
  assert.equal(inference.mock.callCount(), 1)
  const [model, input, options] = inference.mock.calls[0].arguments
  assert.equal(model, '@cf/meta/llama-3.3-70b-instruct-fp8-fast')
  assert.ok(options.signal instanceof AbortSignal)
  assert.equal(input.stream, false)
  assert.equal(input.response_format.type, 'json_schema')
  const schema = input.response_format.json_schema
  assert.equal(schema.additionalProperties, false)
  assert.deepEqual(schema.required, ['responses'])
  const responses = schema.properties.responses
  assert.equal(responses.maxItems, 2)
  assert.equal(responses.minItems, 2)
  assert.equal(responses.items.additionalProperties, false)
  assert.deepEqual(responses.items.required.sort(), Object.keys(valid).sort())
  assert.match(input.messages[0].content, /简体中文/)
  assert.doesNotMatch(input.messages[1].content, /CN-000|林知夏|tester@example/)
  assert.deepEqual(result.responses.map(r => r.id), sample.slice(0, 2).map(p => p.id))
  assert.equal(fetch.mock.callCount(), 0)
})

test('Workers AI never bypasses a missing binding or an unavailable or exhausted quota', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => { throw new Error('unexpected alternative provider') })
  for (const quota of [false, 0, null, 'true', {}, new Error('private reason')]) {
    const { bindings, reserveAI, inference } = fakeBindings(t, async () => {
      if (quota instanceof Error) throw quota
      return quota
    }, async () => { throw new Error('unexpected inference') })
    const result = await study({ env: bindings })
    assert.equal(result.mode, 'local')
    assert.match(result.limitations.join(''), /额度/)
    assert.doesNotMatch(result.limitations.join(''), /private reason/)
    assert.equal(reserveAI.mock.callCount(), 1)
    assert.equal(inference.mock.callCount(), 0)
  }
  const { bindings, reserveAI, inference } = fakeBindings(t, async () => true, async () => ({}))
  for (const env of [{ AI: bindings.AI }, { CATALOG: bindings.CATALOG }]) {
    assert.equal((await study({ env })).mode, 'local')
  }
  assert.equal(inference.mock.callCount(), 0)
  assert.equal(reserveAI.mock.callCount(), 0)
  assert.equal(fetch.mock.callCount(), 0)
})

test('Workers AI bounds long histories and accepts one JSON string matching all twelve people', async t => {
  const group = personas.slice(0, 12)
  const history = [1, 2, 3].map(i => ({
    question: '第' + i + '轮' + '问'.repeat(495),
    responses: group.map(p => ({ id: p.id, answer: '答'.repeat(300) })),
  }))
  const { bindings, inference } = fakeBindings(t, async () => true, async () => ({
    response: JSON.stringify({ responses: group.map((_, index) => ({ ...valid, id: index + 1 })) }),
  }))
  const question = '题'.repeat(500)
  const result = await study({ personas: group, history, question, context: '景'.repeat(2000), env: { ...bindings, RESEARCH_MODEL: 'test-model' } })
  assert.equal(result.mode, 'model')
  const [model, input] = inference.mock.calls[0].arguments
  assert.equal(model, 'test-model')
  assert.ok(new TextEncoder().encode(JSON.stringify(input)).byteLength <= 15000)
  assert.equal(input.max_tokens, 4096)
  const sent = JSON.parse(input.messages[1].content)
  assert.equal(sent.question, question)
  assert.match(sent.history.at(-1).question, /^第3轮/)
  assert.equal(sent.people.length, 12)
})

test('Workers AI errors and invalid records fall back without retry or cross-provider calls', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => { throw new Error('unexpected alternative provider') })
  for (const output of [
    { response: { responses: [{ ...valid, unknown: true }] } },
    { response: { responses: [{ ...valid, answer: 'English only answer' }] } },
    { response: { responses: [{ ...valid, key: 'unexpected' }] } },
    { response: { responses: [valid], unknown: true } },
    { response: '{malformed' }, null, new Error('private provider message'),
  ]) {
    const { bindings, reserveAI, inference } = fakeBindings(t, async () => true, async () => {
      if (output instanceof Error) throw output
      return output
    })
    const result = await study({ env: bindings, personas: [sample[0]] })
    assert.equal(result.mode, 'local')
    assert.match(result.limitations.join(''), /失败/)
    assert.doesNotMatch(JSON.stringify(result), /private provider message/)
    assert.equal(reserveAI.mock.callCount(), 1)
    assert.equal(inference.mock.callCount(), 1)
  }
  assert.equal(fetch.mock.callCount(), 0)
})

test('an explicit model URL never cascades to Workers AI when both are configured', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => { throw new Error('unavailable') })
  const { bindings, reserveAI, inference } = fakeBindings(t, async () => true, async () => ({}))
  const result = await study({ env: { ...bindings, ...env } })
  assert.equal(result.mode, 'local')
  assert.equal(fetch.mock.callCount(), 1)
  assert.equal(reserveAI.mock.callCount(), 0)
  assert.equal(inference.mock.callCount(), 0)
})
