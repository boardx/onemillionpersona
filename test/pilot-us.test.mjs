import {test} from 'node:test'
import assert from 'node:assert/strict'
import {pilotById} from '../public/us/pilot/cases.js'
import {pilots,compare,change,pct,brief} from '../public/us/pilot/compare.js'

test('US pilot covers three matched pairs and six first-person scenarios',()=>{
  assert.deepEqual(Object.values(pilots).flatMap(p=>p.ids).sort(),Object.keys(pilotById).sort())
  assert.deepEqual(pilots.dispatch.ids,['US-0243','US-0299'])
  for(const c of Object.values(pilotById)){
    assert.ok(c.question.endsWith('?'))
    assert.match(c.answer,/^I would/)
    assert.match(c.reject,/^(Stop|Pause)/)
    assert.ok(c.evidence.length>30)
  }
})
test('US pilot compares rates with different denominators and never recommends rollout',()=>{
  const lower=compare(pilots.dispatch.counts,true,false)
  assert.equal(lower.diff,-10)
  assert.equal(change(lower),'10.0 percentage points lower')
  assert.equal(lower.decision,'Repeat on a small scale')
  assert.equal(compare(pilots.pickup.counts,true,false).decision,'Pause and investigate')
  assert.equal(compare([9,0,0,12,0,0],true,false).decision,'Revisit the change')
  assert.equal(compare([3,1,0,6,2,0],true,false).diff,0)
  assert.equal(pct(0.0001),'<0.1%')
})
test('US pilot blocks missing, non-comparable, and stopped trials',()=>{
  const unknown=compare([10,4,6,5,0,5],true,false)
  assert.equal(unknown.groups[1].rate,null)
  assert.equal(unknown.groups[0].rate,100)
  assert.equal(change(unknown),'Comparison on hold')
  assert.equal(compare(pilots.hiring.counts,true,false).decision,'Check missing outcomes')
  assert.equal(compare(pilots.dispatch.counts,false,false).decision,'Match the cases first')
  assert.equal(compare(pilots.dispatch.counts,false,true).decision,'Pause the pilot')
})
test('US pilot rejects incomplete, negative, fractional and impossible counts',()=>{
  for(const v of ['',-1,0,3.5,1000000,'10e3','<img>'])assert.ok(compare([v,0,0,2,0,0],true,false).error)
  for(const a of [[],[10,2,0,0,0,0],[10,5,6,7,2,0],[10,2,0,7,4,4]])assert.ok(compare(a,true,false).error)
  assert.throws(()=>brief(pilots.dispatch,compare([],true,false),false))
})
test('US pilot downloads include evidence, counterexamples, caveats and no identifying fields',()=>{
  for(const p of Object.values(pilots)){
    const out=brief(p,compare(p.counts,true,false),true)
    for(const id of p.ids) for(const line of Object.values(pilotById[id]))assert.ok(out.includes(line))
    assert.match(out,/Illustrative counts/)
    assert.match(out,/cannot establish cause/)
    assert.doesNotMatch(out,/US-\d+|NaN|undefined|Infinity|Rachel Garcia/)
  }
})
