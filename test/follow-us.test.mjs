import { test } from 'node:test'
import assert from 'node:assert/strict'
import { usFollow } from '../server/follow-us.mjs'
import { personas } from '../server/personas.mjs'
import { usProbes } from '../server/probes-us.mjs'

const experts = personas.filter(p => p.region === 'us' && p.expert)

test('each US expert has one short conflicting signal and one distinct open question', () => {
  assert.equal(experts.length, 20)
  assert.deepEqual(Object.keys(usFollow).sort(), experts.map(p => p.id).sort())
  const existing = experts.flatMap(p => [
    ...Object.values(p.expert.en), ...Object.values(p.expertCheck), p.expert.pilot?.question,
  ]).concat(Object.values(usProbes).map(probe => probe.question))
  const normalize = line => line.toLowerCase().replace(/[^a-z0-9]/g, '')
  const seen = new Set(existing.filter(Boolean).map(normalize))
  for (const { id } of experts) {
    const follow = usFollow[id]
    assert.deepEqual(Object.keys(follow).sort(), ['question', 'when'], id)
    assert.match(follow.when, /^[A-Z][^?.!]+\.$/, id)
    assert.match(follow.question, /^(What|How|Which|Where|When|Who) [^?.!]+\?$/, id)
    for (const [field, max] of [['when', 100], ['question', 116]]) {
      const line = follow[field]
      assert.ok(line.length <= max, id + ' ' + field + ' too long')
      assert.match(line, /^[ -~]+$/, id)
      assert.doesNotMatch(line, /https?:|@|US-\d+|upload|we interviewed/i, id)
      const key = normalize(line)
      assert.ok(!seen.has(key), id + ' repeats a line')
      seen.add(key)
    }
  }
})

test('each signal leads to an observable check for the same expert case', () => {
  const cases = {
    'US-0002': [/wasted trip.*crews/, /materials.*installer/],
    'US-0022': [/pickup worker.*wrong person/, /bag.*customer/],
    'US-0026': [/passes.*revenue per trial/, /subscriptions.*refunds.*support/],
    'US-0031': [/checklist.*handouts/, /handout link.*guest account/],
    'US-0048': [/zones.*pickup bags/, /zone.*found each bag/],
    'US-0050': [/screen.*shapes/, /without a hint.*magnet board/],
    'US-0061': [/approve.*release/, /test environment.*approval/],
    'US-0066': [/sheets.*leftover roll/, /usable sheet.*both batches/],
    'US-0067': [/photo.*stand/, /orders per 100 views.*return deadline/],
    'US-0071': [/sample.*paying/, /second project.*month/],
    'US-0078': [/interview.*cancels/, /interviewer.*booked/],
    'US-0096': [/overlay.*drawing/, /lining up.*plans/],
    'US-0140': [/time zones.*late/, /invitation.*reminder/],
    'US-0159': [/substitute.*reject/, /details.*declining/],
    'US-0166': [/responder.*alerts/, /wait.*second engineer/],
    'US-0169': [/packages.*incomplete/, /original orders.*in full/],
    'US-0196': [/cups per sample.*waste/, /full-price cups.*gallon/],
    'US-0235': [/kits.*weight/, /parts.*unused.*model/],
    'US-0243': [/arrival.*dock slots/, /estimate.*actual arrival/],
    'US-0299': [/alerts.*elsewhere/, /depot.*destination/],
  }
  for (const { id } of experts) {
    const [conflict, detail] = cases[id]
    assert.match(usFollow[id].when, conflict, id)
    assert.match(usFollow[id].question, detail, id)
  }
})
