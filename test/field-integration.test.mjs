import assert from 'node:assert/strict'
import test from 'node:test'
import {meetingQuote,sampleSearch,nextSamples} from '../public/panels.js'
import {matchPersonas} from '../server/match.mjs'
import {runResearch} from '../server/research.mjs'
import {personas} from '../server/personas.mjs'

test('offline handoff validates integer cents, avoids arbitrary text and finds fresh Chinese examples',()=>{
  for(const v of [undefined,'','/','-1','99.99','0001','0','1e3','1000000','?notes=private'])assert.equal(meetingQuote(v),null)
  for(const v of ['1','2850','999999'])assert.equal(meetingQuote(v).price,Number(v)/100)
  assert.equal(sampleSearch('__proto__'),'')
  assert.equal(sampleSearch('a note from a participant'),'')
  for(const [key,,q] of nextSamples){
    assert.equal(sampleSearch(key),q)
    const result=matchPersonas({q,region:'cn'})
    assert.equal(result.kind,'vector')
    assert.ok(result.items.filter(p=>!p.notesStudy).length>=4)
  }
})
test('reports and exports include original counterexamples only on the relevant market and task',async()=>{
  for(const region of ['cn','us']){
    const people=personas.filter(p=>p.region===region&&p.fieldCheck)
    const ask=question=>runResearch({question,personas:people,env:{}})
    const study=await ask(region==='cn'?'请问每月39元的AI会议纪要工具谁会买？':'Would you pay $12 per month for an AI meeting note taker?')
    assert.equal(study.responses.length,4)
    for(const answer of study.responses){
      assert.deepEqual(answer.fieldCheck,people.find(p=>p.id===answer.id).fieldCheck)
    }
    const other=await ask(region==='cn'?'你平常在什么情况下喝咖啡？':'Would you pay $12 per month for a fitness app?')
    assert.ok(other.responses.every(a=>!a.fieldCheck))
  }
})
