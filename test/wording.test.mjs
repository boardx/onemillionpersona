import {test} from 'node:test'
import assert from 'node:assert/strict'
import {inspectQuestion,examples} from '../public/us/probes/wording.js'
test('English question workshop explains cues and offers a usable example without copying user data',()=>{
 for(const example of Object.values(examples)){
   const result=inspectQuestion(example)
   assert.ok(result.flags.length>=2)
   assert.deepEqual(inspectQuestion(result.alternative).flags,[])
 }
 assert.deepEqual(inspectQuestion('Would you walk me through your last visit?').flags,[])
 assert.deepEqual(inspectQuestion('What happened??').flags,[])
 assert.equal(inspectQuestion('  ').alternative,'')
 assert.equal(inspectQuestion('!?').alternative,'')
 assert.equal(inspectQuestion('Did you pay John Smith?').alternative.includes('John Smith'),false)
 assert.equal(inspectQuestion('Have you bought it and why?').flags.length,2)
})
