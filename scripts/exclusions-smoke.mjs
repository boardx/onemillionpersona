// Read-only regression on both public APIs. Only the fixed synthetic test phrases leave the machine.
import assert from 'node:assert/strict'
import {examples} from './exclusion-cases.mjs'
import {personas} from '../server/personas.mjs'
const base=process.argv.includes('--live')?'https://viewx.us':'http://127.0.0.1:8787'
for (const endpoint of ['personas','library']) {
  for(const [region,topic,q,city] of examples){
    const expected=personas.filter(p=>p.region===region && p.fieldStudy?.topic===topic && (!city||p.city===city)).map(p=>p.id)
    const response=await fetch(base+'/api/'+endpoint+'?'+new URLSearchParams({region,q,mode:'vector'}),{redirect:'error',signal:AbortSignal.timeout(20000)})
    assert.equal(response.status,200)
    assert.ok(!response.headers.has('set-cookie'))
    const {items,total}=await response.json()
    assert.equal(total,expected.length,q)
    assert.deepEqual(new Set(items.map(p=>p.id)),new Set(expected),q)
  }
  console.log(endpoint, examples.length, 'role, exclusion and conflict cases passed')
}
