import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {matchPersonas} from '../server/match.mjs'
import {practiceRole} from '../server/practice-search.mjs'
import {personas} from '../server/personas.mjs'
import {cnPractice} from '../public/cn/change/cases.js'
import {usDrop} from '../public/us/drop/cases.js'
const examples={...cnPractice,...usDrop}
const rows=JSON.parse(readFileSync('docs/growth/evidence/019/queries.json'))
const targets=JSON.parse(readFileSync('docs/growth/evidence/019/tasks.json'))
test('independent activities are attached to the right person without mutating the default interview',()=>{
  assert.equal(Object.keys(examples).length,12)
  for(const {q,region,topic} of rows){
    const {ids,role}=targets[topic]
    for(const fieldOnly of ['','1']){
      const result=matchPersonas({q,region,fieldOnly})
      assert.equal(result.total,3,q)
      assert.deepEqual(result.items.map(p=>p.id).sort(),[...ids].sort())
      for(const p of result.items){
        const lab=p.match.lab
        assert.equal(lab.role,role)
        assert.equal(lab.task,examples[p.id].task)
        assert.equal(lab.clue,examples[p.id].clue)
        assert.ok(!lab.reply)
        assert.ok(!personas.find(x=>x.id===p.id).match)
        if(role==='courier'){
          assert.equal(p.occupation,'网约车司机')
          assert.equal(p.fieldStudy,undefined)
        }
      }
    }
  }
})
test('partial, excluded and unrelated queries do not claim a particular event',()=>{
  for(const [region,text] of [['us','a building with a buzzer'],['us','my package is late'],['us','a customer who watched a driver bring my package to the door'],['us','looking for dispatchers who saw a missing package on the map at a locked gate'],['cn','幼儿园接孩子'],['cn','旧教材编辑'],['cn','家庭订阅产品']])assert.equal(practiceRole(text,region),undefined,text)
  const {region,q}=rows[4], {items}=matchPersonas({region,q})
  assert.equal(matchPersonas({region,q,expert:'management'}).items.some(p=>p.match.lab),false)
  assert.equal(matchPersonas({region,q,city:'不存在'}).total,0)
  assert.equal(matchPersonas({region,q,limit:1,page:2}).items[0].id,items[1].id)
  assert.ok(!matchPersonas({region,q:q+', exclude '+items[0].city}).items.some(p=>p.id===items[0].id))
})
