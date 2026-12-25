import test from 'node:test'
import assert from 'node:assert/strict'
import { screeningById } from '../public/cn/screen/cases.js'
import { pilotById } from '../public/us/pilot/cases.js'
import { pilots } from '../public/us/pilot/compare.js'
import { pilotPair } from '../public/us/experts/pairs.js'
import { cases } from '../public/expert-library.js'
import { personas } from '../server/personas.mjs'
import { runResearch } from '../server/research.mjs'
import { matchPersonas } from '../server/match.mjs'
import { arrival } from '../public/entry.js'
import { sourceOf } from '../server/growth.mjs'
const panel=ids=>ids.map(id=>personas.find(p=>p.id===id))
const study=(ids,question,history=[])=>runResearch({personas:panel(ids),question,history,env:{}})
test('All eight interview screeners yield distinct paired experiences, exclusions and evidence',async()=>{
  for(const [industry,a,b] of cases) {
    const question='【专家评审】专家甄别 · '+industry+'。你上次做了什么？'
    const ids=[a,b]
    const report=await study(ids,question)
    const follow=await study(ids,'拿什么证据来核对？',[{question}])
    const exclude=await study(ids,'什么风险需要注意？',[{question}])
    for(const [i,id] of ids.entries()) {
      const e=screeningById[id]
      assert.equal(report.responses[i].answer,e.answer)
      assert.equal(report.responses[i].followUp,e.question)
      assert.ok(follow.responses[i].answer.includes(e.evidence))
      assert.ok(exclude.responses[i].answer.includes(e.reject))
      assert.ok(report.actions.includes(e.evidence))
    }
    assert.equal(report.mode,'local')
  }
})
test('Every US pilot links to the matching English profiles and their own stop condition',async()=>{
  for(const [slug,key] of Object.entries({logistics:'dispatch',retail:'pickup',hiring:'hiring'})){
    const {ids,question:prompt}=pilotPair('#pilot/'+slug)
    assert.deepEqual(ids,pilots[key].ids)
    const question='[Expert review] '+prompt
    const response=await study(ids,question)
    const follow=await study(ids,'What would make you stop?',[{question}])
    assert.doesNotMatch(JSON.stringify(response),/\p{Script=Han}/u)
    for (const [i,id] of ids.entries()){
      const e=pilotById[id]
      assert.equal(response.responses[i].answer,e.answer)
      assert.equal(response.responses[i].followUp,e.question)
      assert.equal(follow.responses[i].answer,e.reject)
      assert.ok(response.actions.includes(e.evidence))
    }
  }
  assert.equal(pilotPair('#pilot/constructor'),null)
})
test('Field matching and source attribution use only the intended profiles and labels',()=>{
  for(const [region,q,data] of [['cn','专家甄别',screeningById],['us','pilot evaluation',pilotById]]) {
    const result=matchPersonas({region,q,limit:40})
    assert.deepEqual(new Set(result.items.map(p=>p.id)),new Set(Object.keys(data)))
  }
  for (const src of ['cn-screen','us-pilot','qa']) assert.equal(sourceOf(arrival({search:'?src='+src})),src)
  assert.equal(sourceOf('us-pilot#confidential'),'other')
})
