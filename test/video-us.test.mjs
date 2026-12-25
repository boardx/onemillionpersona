import { test } from 'node:test'
import assert from 'node:assert/strict'
import { usTopics } from '../server/library.mjs'
import { usVideo } from '../server/video-us.mjs'
import { inspectQuestion } from '../public/us/probes/wording.js'

const idsFor = key => usTopics.find(topic => topic.key === key).ids
const applicants = idsFor('applicant')
const hosts = idsFor('hiring')

test('the six live video cases stay with their original roles and cover the call itself', () => {
  assert.deepEqual(Object.keys(usVideo).sort(), [...applicants, ...hosts].sort())
  const details = {
    'US-0019': [/switched mics/, /green bar/, /greeting/],
    'US-0146': [/lab photo/, /new window/, /project/],
    'US-0277': [/froze/, /drafts/, /own work/],
    'US-0078': [/two panelists/, /which question/, /panelist/],
    'US-0140': [/disconnect/, /manager missed both/, /repeat/],
    'US-0054': [/echo/, /speaker/, /audio controls/],
  }
  for (const [id, c] of Object.entries(usVideo)) {
    const [event, followUp, evidence] = details[id]
    assert.match(c.task, /live video job interview/, id)
    assert.match(c.preview.moment, event, id)
    assert.match(c.probeCase.reply, followUp, id)
    assert.match(c.screener.pass, evidence, id)
    assert.doesNotMatch(c.screener.ask, evidence, id)
    assert.match(c.screener.redirect, applicants.includes(id) ? /applicant/ : /host|hiring team/, id)
  }
})

test('video rehearsals have distinct short English text with no calendar tasks or private data requests', () => {
  const seen = new Set()
  for (const [id, { preview, probeCase, screener, ...fields }] of Object.entries(usVideo)) {
    assert.deepEqual(Object.keys(fields).sort(), ['alternative', 'answer', 'disconfirm', 'probe', 'signal', 'task'])
    assert.deepEqual(Object.keys(preview).sort(), ['check', 'moment'])
    assert.deepEqual(Object.keys(probeCase).sort(), ['question', 'reply', 'verify'])
    assert.deepEqual(Object.keys(screener).sort(), ['ask', 'pass', 'redirect'])
    for (const [key, text] of Object.entries({ ...fields, ...preview, ...probeCase, ...screener })) {
      const label = id + ' ' + key
      assert.match(text, /^[A-Z][ -~]{18,}[.?]$/, label)
      assert.ok(text.length <= (key === 'answer' ? 250 : 125), label)
      assert.doesNotMatch(text, /calendar|time zone|reschedul|invitation|slot|\bUS-\d|https?:|@|upload|screenshot|send me|contact|email/i, label)
      assert.ok(!seen.has(text), label)
      seen.add(text)
    }
    assert.match(fields.answer, /^I would .+\. If /, id)
    assert.match(preview.moment, /^I \w+ed .+\b(yesterday|last week)\b/, id)
    assert.match(preview.check, /^(Ask|Have|Use) /, id)
    assert.ok(probeCase.reply.length > 40 && probeCase.verify.length > 30, id)
  }
})

test('video recruitment starts with one recent open question, separate from researcher notes', () => {
  for (const [id, { probe, probeCase, screener }] of Object.entries(usVideo)) {
    for (const question of [screener.ask, probe, probeCase.question]) {
      assert.match(question, /^(How|What) [^.!?]+\?$/, id)
      assert.deepEqual(inspectQuestion(question).flags, [], id)
    }
    assert.match(screener.ask, /\blast\b.*\bvideo\b/i, id)
    assert.match(screener.ask, /\byour?\b/, id)
    assert.match(screener.pass, /^They [^?]+\.$/, id)
    assert.match(screener.redirect, /^Recruit [^?]+\.$/, id)
  }
})
