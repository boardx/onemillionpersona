import { test } from 'node:test'
import assert from 'node:assert/strict'
import { usRoleClues } from '../server/role-clue-us.mjs'
import { usRoleStep } from '../server/rolestep-us.mjs'
import { usPreviews } from '../server/preview-us.mjs'

test('US role clues cover all 18 default cases with distinct, compact card copy', () => {
  const ids = Object.keys(usRoleStep).sort()
  assert.equal(ids.length, 18)
  assert.deepEqual(Object.keys(usRoleClues).sort(), ids)
  const seen = new Set()
  for (const id of ids) {
    const entry = usRoleClues[id]
    assert.deepEqual(Object.keys(entry).sort(), ['clue', 'contrast'], id)
    assert.match(entry.clue, /^(?:[A-Z][a-z]+ed|Saw|Caught|Found|Left)\b/, id)
    assert.match(entry.contrast, /^(The|Each) .+\.$/, id)
    const originals = [...Object.values(usRoleStep[id]), ...Object.values(usPreviews[id])]
    for (const [key, line] of Object.entries(entry)) {
      assert.ok(line.length <= (key === 'clue' ? 55 : 90), id + ' ' + key)
      assert.match(line, /^[ -~]+$/, id)
      assert.doesNotMatch(line, /US-\d+|https?:|@|we interviewed|our customers|upload|screenshot/i, id)
      assert.ok(!seen.has(line), id + ' repeats another clue or contrast')
      assert.ok(!originals.some(text => text.toLowerCase().includes(line.toLowerCase())), id)
      seen.add(line)
    }
  }
})

test('US clues distinguish what each person did from what a different role can verify', () => {
  const cues = {
    'US-0243': [/shift change/, /outdated ETA.*call/, /dock crew.*staff/],
    'US-0299': [/replayed/, /older alert.*replay/, /dock lead.*slot/],
    'US-0015': [/nickname/, /reroute.*duplicate/, /receiving clerk.*code/],
    'US-0048': [/same shelf/, /shelf.*coworker/, /shopper.*updates/],
    'US-0159': [/manager saw/, /Watched.*wait/, /clerk found.*approver/],
    'US-0035': [/on hold/, /shoe size.*reserved/, /shopper.*online/],
    'US-0078': [/same interviewer/, /panel.*double-booking/, /applicant.*move/],
    'US-0140': [/Monday/, /Monday.*Tuesday/, /panelist.*calendar/],
    'US-0054': [/sent a revised/, /Reissued.*invite/, /panelist.*links/],
    'US-0069': [/put away/, /tools.*part/, /dispatcher.*time range/],
    'US-0075': [/desk closed/, /desk hours.*sketch/, /desk clerk.*closing/],
    'US-0082': [/reschedule/, /reschedule.*break/, /carrier dispatcher.*window/],
    'US-0034': [/second ready text/, /Phoned.*second pickup text/, /pickup clerk.*bag/],
    'US-0040': [/noon/, /without the order.*mid-shift/, /clerk.*deadline/],
    'US-0062': [/measured/, /Rejected.*bracket.*spacing/, /clerk.*offered/],
    'US-0019': [/offered two/, /Proposed two.*lab/, /recruiter.*interviewers/],
    'US-0146': [/old city/, /former city.*calendar/, /recruiter.*time zone/],
    'US-0277': [/presentation/, /Rescheduled.*presentation/, /recruiter.*reserved/],
  }
  assert.deepEqual(Object.keys(cues).sort(), Object.keys(usRoleClues).sort())
  for (const [id, [event, action, otherRole]] of Object.entries(cues)) {
    assert.match(usRoleStep[id].did, event, id)
    assert.match(usRoleClues[id].clue, action, id)
    assert.match(usRoleClues[id].contrast, otherRole, id)
  }
})
