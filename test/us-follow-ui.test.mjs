import test from 'node:test'
import assert from 'node:assert/strict'
import { fieldChoices, fieldNote, fieldRows, roundNote } from '../public/us/experts/field.js'
import { pilotPair } from '../public/us/experts/pairs.js'
import { usFollow } from '../server/follow-us.mjs'
import { personas } from '../server/personas.mjs'

const roster = personas.filter(p => p.region === 'us' && p.expert)
const panel = hash => pilotPair(hash).ids.map(id => roster.find(p => p.id === id))

test('the delivery exercise keeps the chosen field question when other members change', () => {
  const pair = panel('#pilot/logistics')
  const more = panel('#pilot/retail')
  const snapshot = structuredClone(pair)
  const { options, active } = fieldChoices(pair)
  assert.deepEqual(options.map(p => p.id), ['US-0243', 'US-0299'])
  assert.equal(active, pair[0])
  const chosen = options[1].id
  assert.equal(fieldChoices([...pair, ...more], chosen).active, pair[1])
  assert.equal(fieldChoices([pair[1], more[0]], chosen).active, pair[1])
  assert.equal(fieldChoices(more, chosen).active, more[0])
  assert.deepEqual(pair, snapshot)
})

test('empty panels and older records never show a stale or incomplete field question', () => {
  const [item] = panel('#pilot/hiring')
  const missing = [{}, { expertFollow: { when: 'Incomplete' } }, { expertFollow: { question: 'Only?' } }]
  for (const group of [[], missing]) {
    assert.deepEqual(fieldChoices(group, item.id), { options: [], active: undefined })
  }
  assert.deepEqual(fieldChoices([...missing, item]).options, [item])
  for (const person of missing) assert.deepEqual(fieldRows(person), [])
})

test('the single field note shares its evidence prompts with the outline and review, omitting private data', () => {
  assert.match(roundNote, /free.*rule-based simulation uses 1 round.*8 free rounds.*month.*US\$19.*20 extra rounds.*without automatic renewal/i)
  assert.equal(fieldChoices(roster).options.length, 20)
  for (const profile of roster) {
    const { id } = profile
    const expertFollow = usFollow[id]
    const person = { ...profile, name: 'Private name', question: 'Private draft' }
    const rows = fieldRows(person)
    assert.deepEqual(rows.map(([key, , text]) => [key, text]), [
      ['when', expertFollow.when], ['question', expertFollow.question],
    ])
    const file = fieldNote(person).join('\n\n')
    for (const [, title, text] of rows) assert.ok(file.includes(title + '\n' + text), id)
    assert.equal(file.match(/\?/g)?.length, 1)
    assert.ok(file.includes(roundNote))
    assert.match(file, /Fictional example/)
    assert.doesNotMatch(file, /US-\d+|Private|undefined|https?:|@/)
  }
})
