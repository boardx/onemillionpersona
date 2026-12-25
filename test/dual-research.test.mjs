import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runResearch } from '../server/research.mjs'
import { personas } from '../server/personas.mjs'

const us = ['US-0005', 'US-0004', 'US-0001', 'US-0011'].map(id => personas.find(p => p.id === id))
const cn = personas.slice(0, 4)
const english = 'Would you pay $12 per month for an AI meeting note taker? What do you use now and who pays?'
const chinese = '每月 39 元的 AI 会议助手，你会在什么场景下付费？'
const study = (question, options = {}) => runResearch({ question, personas: us, env: {}, ...options })
const round = async (question, history = []) => ({ question, ...await study(question, { history }) })

test('US meeting notes pricing returns an English report with fictional evidence and verifiable alternatives', async () => {
  const events = []
  const report = await study(english, { onStep: stage => events.push(stage) })
  assert.deepEqual(events, ['plan', 'interview', 'synthesize', 'review'])
  assert.equal(report.mode, 'local')
  assert.doesNotMatch(JSON.stringify(report), /\p{Script=Han}|\d%|RMB|CNY|¥/u)
  assert.match(report.limitations.join(' '), /synthetic/)
  assert.match(report.summary, /\$12 per month/)
  assert.deepEqual(report.themes.flatMap(t => t.ids).sort(), us.map(p => p.id).sort())
  assert.equal(report.themes.length, 4)
  for (const [i, r] of report.responses.entries()) {
    const profile = us[i].notesStudy
    assert.equal(r.id, us[i].id)
    assert.equal(r.concern, profile.objection)
    assert.equal(r.followUp, profile.question)
    for (const key of ['scene', 'alternative', 'payer', 'proof']) assert.ok(r.answer.includes(profile[key]))
    assert.match(r.answer, /\$12 per month/)
    const single = await study(english, { personas: [us[i]] })
    assert.deepEqual(single.responses, [r])
    assert.ok(single.actions[0].length > 50)
  }
  assert.match(report.responses[0].answer, /pay per project/)
  assert.match(report.responses[1].answer, /manager.*approve/)
  assert.match(report.responses[2].answer, /out of pocket/)
  assert.match(report.responses[3].answer, /free shared document/)
})

test('US follow-ups preserve the currency, payer and verification method without conversion from Chinese budgets', async () => {
  const first = await round(english)
  const payer = await round('Who pays for this?', [first])
  const change = await round('What about $8?', [first, payer])
  const event = await round('What about $2 per meeting?', [first])
  const why = await round('Why?', [first])
  const free = await round('What if it were free?', [first])
  for (const [i, p] of us.entries()) {
    assert.ok(payer.responses[i].answer.includes(p.notesStudy.payer))
    assert.ok(payer.responses[i].answer.includes(p.notesStudy.alternative))
    assert.ok(why.responses[i].answer.includes(p.notesStudy.proof))
    assert.match(change.responses[i].answer, /\$8 per month/)
    assert.match(event.responses[i].answer, /\$2 per meeting/)
    assert.doesNotMatch(event.responses[i].answer, /\$12/)
    assert.doesNotMatch(free.responses[i].answer, /\$12/)
  }
  const high = await study('Would you pay $999 monthly for an AI meeting notetaker?')
  assert.doesNotMatch(JSON.stringify(high), /\p{Script=Han}|above my budget|over budget/u)
  const unknown = await study(english, { personas: [us[0], personas.find(p => p.id === 'US-0002')] })
  assert.match(unknown.responses[1].answer, /unknown/)
})

test('English routing excludes other tasks and mixed panels, Chinese meeting probes stay in Chinese', async () => {
  for (const [question, group] of [
    [chinese, us], [english, cn], [english, [us[0], cn[0]]], ['Would you pay $12 for a fitness app?', us],
    ['How do you record meetings?', us], ['What features should meeting notes have?', us],
  ]) {
    const report = await study(question, { personas: group })
    assert.match(report.summary, /合成画像/)
    assert.doesNotMatch(JSON.stringify(report), /neighborhood events|design reviews|recruiting system/)
  }
  const coffee = await round('Would you pay $9 for coffee?', [await round(english)])
  assert.doesNotMatch(JSON.stringify(coffee), /\$12|transcript|hiring|outage/)
  const local = await study(chinese, { personas: cn })
  assert.deepEqual(local.responses.map(r => r.followUp), cn.map(p => p.notesStudy.question))
  assert.ok(local.responses.every(r => r.answer.includes('每月 39 元')))
})

test('English Workers AI uses one reservation, anonymous English evidence, and local fallback on invalid output', async () => {
  let calls = 0, reserved = 0, approved = true, valid = true, request
  const env = {
    CATALOG: { getByName: () => ({ reserveAI: async () => { reserved++; return approved } }) },
    AI: { run: async (_, input) => {
      request = input
      calls++
      return { response: { responses: us.map((p, i) => ({
        id: i + 1, key: 'cost', answer: valid ? p.notesStudy.payer : '这条回答不应出现在英文报告中。',
        concern: p.notesStudy.objection, action: p.notesStudy.proof, followUp: p.notesStudy.question,
      })) } }
    } },
  }
  const report = await study(english, { env })
  assert.equal(report.mode, 'model')
  assert.equal(calls, 1)
  assert.equal(reserved, 1)
  assert.doesNotMatch(JSON.stringify(request.messages), /\p{Script=Han}|US-000|US-001|Nora|Julia|Ella|monthlyDigitalServicesBudget/u)
  assert.deepEqual(JSON.parse(request.messages[1].content).people.map(p => p.notesStudy), us.map(p => p.notesStudy))
  valid = false
  const failed = await study(english, { env })
  assert.equal(failed.mode, 'local')
  assert.doesNotMatch(JSON.stringify(failed), /\p{Script=Han}/u)
  approved = false
  const denied = await study(english, { env })
  assert.equal(denied.mode, 'local')
  assert.match(denied.limitations.join(' '), /quota/)
  assert.equal(calls, 2)
  assert.equal(reserved, 3)
  approved = true
  await study('Would you pay $10 for a fitness app?', { env })
  assert.ok(JSON.parse(request.messages[1].content).people.every(p => !p.notesStudy))
})
