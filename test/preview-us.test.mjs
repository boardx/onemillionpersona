import { test } from 'node:test'
import assert from 'node:assert/strict'
import { usTopics, usCases } from '../server/library.mjs'
import { usPreviews } from '../server/preview-us.mjs'

test('the six US panels have one fictional event and one interview check per case', () => {
  const ids = usTopics.flatMap(t => t.ids)
  assert.equal(ids.length, 18)
  assert.deepEqual(Object.keys(usPreviews).sort(), [...ids].sort())
  for (const field of ['moment', 'check']) {
    assert.equal(new Set(ids.map(id => usPreviews[id][field])).size, ids.length)
  }
  for (const id of ids) {
    const p = usPreviews[id]
    assert.deepEqual(Object.keys(p).sort(), ['check', 'moment'])
    for (const text of Object.values(p)) {
      assert.match(text, /^[A-Z][ -~]{18,123}\.$/, id)
      assert.doesNotMatch(text, /https?:|@|\bUS-\d+|\d{5}|upload|screenshot|send me/i)
      assert.ok(!Object.values(usCases[id]).includes(text))
    }
    assert.match(p.moment, /^I (?:\w+ed|sent|put|read|left) .*\b(yesterday|last (week|shift))\b/, id)
    assert.match(p.check, /^(Ask|Watch|Compare|Use|Mark|Have|Replay) /, id)
  }
})

test('each event and its check stay with the right participant and decision', () => {
  const details = {
    'US-0243': [/shift change/, /dock schedule/],
    'US-0299': [/older alert/, /out of order/],
    'US-0015': [/stop nickname/, /two sample sheets/],
    'US-0048': [/same shelf/, /search path/],
    'US-0159': [/approval/, /shopper could leave/],
    'US-0035': [/shoe size/, /hold status/],
    'US-0078': [/two teams/, /both teams/],
    'US-0140': [/Tuesday/, /local date/],
    'US-0054': [/both meetings/, /old event/],
    'US-0069': [/spare part/, /repair plan/],
    'US-0075': [/sketch review/, /possible pickup/],
    'US-0082': [/my break/, /cook read/],
    'US-0034': [/another ready text/, /another trip/],
    'US-0040': [/next shift/, /hold deadline/],
    'US-0062': [/bracket/, /measurements/],
    'US-0019': [/during lab/, /class schedule/],
    'US-0146': [/old city/, /time zone/],
    'US-0277': [/noon Eastern to 9 a\.m\. Pacific/, /class presentation/],
  }
  for (const [id, [event, evidence]] of Object.entries(details)) {
    assert.match(usPreviews[id].moment, event, id)
    assert.match(usPreviews[id].check, evidence, id)
  }
})
