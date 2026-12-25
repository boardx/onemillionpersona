import {test} from 'node:test'
import assert from 'node:assert/strict'
import {usProbes} from '../server/probes-us.mjs'
import {usTopics} from '../server/library.mjs'
import {personas} from '../server/personas.mjs'
import {interviewText} from '../public/us/library/deck.js'
test('all US follow-up examples distinguish authored fiction from verification in interview guides',()=>{
 const expected=usTopics.flatMap(t=>t.ids)
 assert.deepEqual(Object.keys(usProbes).sort(),expected.sort())
 assert.equal(expected.length,18)
 const all=Object.values(usProbes).flatMap(Object.values)
 assert.equal(new Set(all).size,54)
 for(const t of usTopics){
   const group=t.ids.map(id=>personas.find(p=>p.id===id))
   const doc=interviewText(group,t.question)
   for(const p of group){
     const {question,reply,verify}=p.probeCase
     assert.match(question,/\?$/)
     assert.ok(question.length>20&&reply.length>40&&verify.length>30)
     assert.ok(doc.includes(question)&&doc.includes(verify)&&!doc.includes(reply))
   }
 }
})
