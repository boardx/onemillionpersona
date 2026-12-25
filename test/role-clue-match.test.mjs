import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {matchPersonas} from '../server/match.mjs'
import {fieldVector} from '../server/library-search.mjs'
const cases=JSON.parse(readFileSync('docs/growth/evidence/018/queries.json','utf8'))
test('use both actions and context, explicitly flag adjacent tasks',()=>{
  for(const {region,topic,q} of cases){
    const {items}=matchPersonas({region,q,limit:3})
    assert.equal(items.length,3,q)
    for(const p of items){
      if(['delivery','receiver','student'].includes(topic)){
        assert.equal(p.match.lab.role,({delivery:'courier',receiver:'recipient',student:'student'})[topic])
        assert.ok(p.match.lab.task)
        if(topic==='delivery')assert.equal(p.occupation,'网约车司机')
        continue
      }
      assert.equal(p.fieldStudy.topic,topic)
      if(topic!=='family')assert.ok(p.match.caveat,q)
      if(!p.match.example)assert.ok(p.roleClue.clue&&p.roleClue.contrast)
    }
  }
})
test('a door, a product code or a book alone is insufficient for a task',()=>{
  for(const q of ['Who can reset a buzzer at the front door?','photos of a neighboring porch','I need a barcode printer for a store','Which QR code opens the parking lot?','在宿舍里要不要借课本？','我开过书店想比较教材价格'])assert.equal(fieldVector(q.toLowerCase()).size,0,q)
})
test('rank the candidate who did the work, without matching the other person as evidence',()=>{
  const query='接娃的家长在演示草图间隙在群里找人接孩子'
  assert.equal(matchPersonas({region:'cn',q:query}).items[0].id,'CN-0103')
})
