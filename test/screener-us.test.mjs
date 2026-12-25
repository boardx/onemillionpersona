import { test } from 'node:test'
import assert from 'node:assert/strict'
import { usTopics, usCases } from '../server/library.mjs'
import { usPreviews } from '../server/preview-us.mjs'
import { usProbes } from '../server/probes-us.mjs'
import { usScreeners } from '../server/screener-us.mjs'
import { inspectQuestion } from '../public/us/probes/wording.js'

test('each US case has a distinct recruitment prompt, separate from the fictional rehearsal', () => {
  const ids = usTopics.flatMap(t => t.ids)
  assert.equal(ids.length, 18)
  assert.deepEqual(Object.keys(usScreeners).sort(), ids.sort())
  const rehearsal = new Set(ids.flatMap(id =>
    Object.values({ ...usCases[id], ...usPreviews[id], ...usProbes[id] })))
  const seen = new Set()
  for (const [id, fields] of Object.entries(usScreeners)) {
    assert.deepEqual(Object.keys(fields).sort(), ['ask', 'pass', 'redirect'], id)
    for (const text of Object.values(fields)) {
      assert.match(text, /^[A-Z][ -~]+[.?]$/, id)
      assert.doesNotMatch(text, /https?:|@|\bUS-\d|\b(?:upload|screenshot|forward|attach|address|email|phone|name|contact)\b|order number|tracking number|show me|send me/i, id)
      assert.ok(!seen.has(text) && !rehearsal.has(text), id)
      seen.add(text)
    }
  }
})

test('only one open question about a recent personal role is read aloud', () => {
  for (const [id, { ask, pass, redirect }] of Object.entries(usScreeners)) {
    assert.match(ask, /^(What|How) [^.!?]+\?$/, id)
    assert.match(ask, /\blast\b/, id)
    assert.match(ask, /\byour?\b/, id)
    assert.deepEqual(inspectQuestion(ask).flags, [], id)
    assert.match(pass, /^They [^?]+\.$/, id)
    assert.match(redirect, /^Recruit [^?]+\.$/, id)
  }
})

test('each role has a concrete action and a recruitment fallback without giving away that action', () => {
  // The distinguishing detail belongs in the researcher's notes, outside the prompt.
  const expectations = {
    'US-0243': [/next shift/, /dispatcher/],
    'US-0299': [/dock schedule/, /unloading slot/],
    'US-0015': [/two dispatch sheets/, /dispatcher/],
    'US-0048': [/looked for a missing item/, /store employee/],
    'US-0159': [/watched a clerk/, /observer.*approval decisions/],
    'US-0035': [/requested size/, /associate/],
    'US-0078': [/chose which panel/, /coordinator/],
    'US-0140': [/local date and time/, /scheduler/],
    'US-0054': [/revised invitation/, /organizer/],
    'US-0069': [/delay update/, /planned the repair/],
    'US-0075': [/pickup hours/, /recipient/],
    'US-0082': [/delivery options/, /shift worker/],
    'US-0034': [/drive back/, /shopper/],
    'US-0040': [/wait for a missing order/, /shopper/],
    'US-0062': [/fit of a substitute/, /shopper/],
    'US-0019': [/proposed another slot/, /applicant/],
    'US-0146': [/time zone/, /applicant/],
    'US-0277': [/group presentation/, /applicant/],
  }
  assert.deepEqual(Object.keys(expectations).sort(), Object.keys(usScreeners).sort())
  for (const [id, [action, role]] of Object.entries(expectations)) {
    const { ask, pass, redirect } = usScreeners[id]
    assert.doesNotMatch(ask, action, id)
    assert.match(pass, action, id)
    assert.match(redirect, role, id)
  }
})
