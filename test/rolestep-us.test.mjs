import { test } from 'node:test'
import assert from 'node:assert/strict'
import { usCases, usTopics } from '../server/library.mjs'
import { usPreviews } from '../server/preview-us.mjs'
import { usRoleStep } from '../server/rolestep-us.mjs'

test('each US field case has a short fictional action and a distinct check for another role', () => {
  const ids = usTopics.flatMap(topic => topic.ids).sort()
  assert.equal(ids.length, 18)
  assert.deepEqual(Object.keys(usRoleStep).sort(), ids)
  assert.deepEqual(Object.keys(usRoleStep).sort(), Object.keys(usCases).sort())
  const seen = new Set()
  for (const id of ids) {
    const entry = usRoleStep[id]
    assert.deepEqual(Object.keys(entry).sort(), ['did', 'notKnown'], id)
    assert.match(entry.did, /^The .+\.$/, id)
    assert.match(entry.notKnown, /^Ask (?:the|each) .+\.$/, id)
    for (const [field, line] of Object.entries(entry)) {
      assert.ok(line.length <= 94, `${id} ${field} exceeds 94 characters`)
      assert.match(line, /^[ -~]+$/, id)
      assert.doesNotMatch(line, /https?:|@|US-\d+|our customers|we interviewed|upload|screenshot/i, id)
      assert.ok(!Object.values(usPreviews[id]).includes(line), id)
      assert.ok(!seen.has(line), `Duplicate ${field} in ${id}`)
      seen.add(line)
    }
  }
})

test('each action follows the default event and names the right person to verify the gap', () => {
  const cues = {
    'US-0243': [/shift change/, /dispatcher called.*old time/, /dock crew.*staff/],
    'US-0299': [/older alert/, /dispatcher replayed.*older one/, /dock lead.*assign/],
    'US-0015': [/stop nickname/, /dispatcher paused.*nickname/, /receiving clerk.*stop code/],
    'US-0048': [/same shelf/, /clerk searched.*same shelf/, /shopper.*heard/],
    'US-0159': [/approval/, /account manager saw.*substitute/, /person authorized.*request/],
    'US-0035': [/shoe size/, /clerk matched.*on hold/, /shopper.*store page/],
    'US-0078': [/two teams/, /recruiter moved.*two teams/, /applicant.*rearrange/],
    'US-0140': [/Tuesday/, /recruiter checked.*Tuesday/, /panelist.*day/],
    'US-0054': [/both meetings/, /recruiter sent.*invite/, /panelist.*link/],
    'US-0069': [/spare part/, /recipient put away.*tools/, /carrier dispatcher.*window/],
    'US-0075': [/sketch review/, /recipient checked.*sketch review/, /desk clerk.*hold/],
    'US-0082': [/my break/, /cook opened.*break/, /carrier dispatcher.*cutoff/],
    'US-0034': [/another ready text/, /shopper called.*second ready text/, /pickup clerk.*bag/],
    'US-0040': [/until noon/, /shopper left.*noon/, /pickup clerk.*deadline/],
    'US-0062': [/bracket/, /shopper measured.*gap/, /clerk.*chose.*bracket/],
    'US-0019': [/during lab/, /applicant offered two.*lab/, /recruiter.*schedule/],
    'US-0146': [/old city/, /applicant spotted.*old city/, /recruiter.*time zone/],
    'US-0277': [/group presentation/, /applicant moved.*Pacific/, /recruiter.*replacement slot/],
  }
  assert.deepEqual(Object.keys(cues).sort(), Object.keys(usRoleStep).sort())
  for (const [id, [event, action, verifier]] of Object.entries(cues)) {
    assert.match(usPreviews[id].moment, event, id)
    assert.match(usRoleStep[id].did, action, id)
    assert.match(usRoleStep[id].notKnown, verifier, id)
  }
})
