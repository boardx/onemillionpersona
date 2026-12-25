import { test } from 'node:test'
import assert from 'node:assert/strict'
import { usCases, usTopics } from '../server/library.mjs'
import { usStarting } from '../server/starting-us.mjs'

test('each US library case has one short decision and one distinct possible observation', () => {
  const ids = usTopics.flatMap(topic => topic.ids).sort()
  assert.equal(ids.length, 18)
  assert.deepEqual(Object.keys(usStarting).sort(), ids)
  assert.deepEqual(Object.keys(usStarting).sort(), Object.keys(usCases).sort())
  const seen = new Set()
  for (const id of ids) {
    const entry = usStarting[id]
    assert.deepEqual(Object.keys(entry).sort(), ['decision', 'flip'], id)
    assert.match(entry.decision, /^Should [^?]+\?$/, id)
    assert.match(entry.flip, /^[A-Z][^?]+\.$/, id)
    for (const [field, max] of [['decision', 70], ['flip', 110]]) {
      const line = entry[field]
      assert.ok(line.length <= max, `${id} ${field} exceeds ${max} characters`)
      assert.match(line, /^[ -~]+$/, id)
      assert.doesNotMatch(line, /https?:|@|US-\d+|\b(?:we observed|our customers|interviewed|surveyed)\b/i, id)
      assert.ok(!Object.values(usCases[id]).includes(line), id)
      assert.ok(!seen.has(line), `Duplicate ${field} in ${id}`)
      seen.add(line)
    }
  }
})

test('decisions and potential counterexamples stay with the intended fictional role', () => {
  const cues = {
    'US-0243': [/shift change/, /misses.*dock slot/],
    'US-0299': [/detour alerts/, /older alert.*overwrites/],
    'US-0015': [/stop name/, /nickname.*wrong depot/],
    'US-0069': [/scans a part/, /no delivery date.*repair/],
    'US-0075': [/same-day pickup/, /desk closes.*client presentation/],
    'US-0082': [/delivery day/, /cook.*break.*deadline/],
    'US-0048': [/clerk a zone/, /receiving log.*never arrived/],
    'US-0159': [/catalog of substitutes/, /approval.*just as long/],
    'US-0035': [/shoe size/, /pair.*on hold/],
    'US-0034': [/resend.*ready text/, /drives back.*cannot find/],
    'US-0040': [/extra day/, /shift.*misses/],
    'US-0062': [/product line/, /brackets.*mounting holes/],
    'US-0078': [/release.*noon/, /same team.*after the cutoff/],
    'US-0140': [/both time zones/, /wrong day.*local date/],
    'US-0054': [/panel RSVPs/, /accepts.*old meeting link/],
    'US-0019': [/two new interview times/, /only the hour.*lab/],
    'US-0146': [/calendar time zone/, /old city.*hour late/],
    'US-0277': [/local time/, /Pacific.*group presentation/],
  }
  assert.deepEqual(Object.keys(cues).sort(), Object.keys(usStarting).sort())
  for (const [id, [decision, flip]] of Object.entries(cues)) {
    assert.match(usStarting[id].decision, decision, id)
    assert.match(usStarting[id].flip, flip, id)
  }
})
