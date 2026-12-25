import { test } from 'node:test'
import assert from 'node:assert/strict'
import { usExpertChecks } from '../server/expert-check-us.mjs'
import { personas } from '../server/personas.mjs'

const roster = personas.filter(p => p.region === 'us' && p.expert)

test('all US experts get one new question and one short interview check', () => {
  assert.equal(roster.length, 20)
  assert.deepEqual(Object.keys(usExpertChecks).sort(), roster.map(p => p.id).sort())
  const existing = new Set(roster.flatMap(p => Object.values(p.expert.en)))
  for (const { id } of roster) {
    const check = usExpertChecks[id]
    assert.deepEqual(Object.keys(check).sort(), ['ask', 'verify'], id)
    assert.match(check.ask, /^(How|What|When|Where|Which) [^?]+\?$/, id)
    assert.match(check.verify, /^Ask (a|an|the) [^?]+\.$/, id)
    for (const line of Object.values(check)) {
      assert.match(line, /^[ -~]{1,110}$/, id)
      assert.doesNotMatch(line, /https?:|@|US-\d+|certified|licensed|we interviewed|upload/i, id)
      assert.ok(!existing.has(line), id + ' reuses an existing line')
      existing.add(line)
    }
  }
})

test('each question fits its case and gives a specific witness an observable detail to check', () => {
  const cues = {
    'US-0002': [/completion/, /installer.*leave/],
    'US-0022': [/diners.*lunch pickups/, /server.*table waited/],
    'US-0026': [/passes.*subscriptions/, /billing agent.*plan/],
    'US-0031': [/checklist.*handouts/, /substitute teacher.*desks/],
    'US-0048': [/pickup zones/, /stockroom clerk.*shelves/],
    'US-0050': [/magnet board.*screen/, /classroom aide.*put back/],
    'US-0061': [/reversible.*approve/, /release engineer.*approval/],
    'US-0066': [/sheet.*roll/, /machine operator.*scrap/],
    'US-0067': [/photo.*stand/, /returns clerk.*missing/],
    'US-0071': [/project.*sample/, /support agent.*create/],
    'US-0078': [/release.*panel slot/, /recruiting coordinator.*reserved slot/],
    'US-0096': [/overlay.*walls/, /site surveyor.*fixed point/],
    'US-0140': [/two-zone.*dates/, /interviewer.*date/],
    'US-0159': [/substitute card.*catalog/, /sales associate.*shelf photo/],
    'US-0166': [/alerts.*paging/, /on-call engineer.*page/],
    'US-0169': [/split order/, /packing clerk.*boxes/],
    'US-0196': [/paid orders.*samples/, /barista.*bought/],
    'US-0235': [/fittings.*kit/, /field technician.*fetch/],
    'US-0243': [/posting.*dispatcher/, /incoming dispatcher.*first route update/],
    'US-0299': [/alerts.*out of order/, /dock scheduler.*rebook/],
  }
  for (const { id } of roster) {
    const [topic, witness] = cues[id]
    assert.match(usExpertChecks[id].ask, topic, id)
    assert.match(usExpertChecks[id].verify, witness, id)
  }
})
