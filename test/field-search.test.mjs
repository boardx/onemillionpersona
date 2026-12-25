import assert from 'node:assert/strict'
import test from 'node:test'
import {expertIntent, expertFields, expertFeatures} from '../server/expert-match.mjs'
import {vectorOf} from '../server/features.mjs'
import {personas} from '../server/personas.mjs'

const base={
  track:'management', industry:'制造业', title:'设备交接',
  experience:'试点复盘和甄别题只是经历中的字样。', method:'核对换班记录。',
  probe:'哪个环节有重复？',limit:'资料不全时无法判断。',
}
const cn={...base,screening:{question:'最近一次交接时，你负责哪一步？'}}
const us={...base,pilot:{question:'What changed in the last handoff?'}}

test('exercise requests require the actual local resource, never a matching phrase alone',()=>{
  for(const [expected, other, queries] of [
    [cn,us,['专家甄别','甄别题','甄别问题','招募条件','甄别专家','专家甄别题']],
    [us,cn,['试点评估专家','试点复盘','pilot evaluation','us pilot expert','pilot review','u.s. pilot assessment']],
  ]){
    for(const q of queries){
      for(const inDirectory of [false,true]){
        const intent=expertIntent(q,inDirectory)
        assert.ok(intent,q)
        assert.equal(intent.accepts(expected),true,q)
        for(const unsupported of [other,base,undefined]){
          assert.equal(intent.accepts(unsupported),false,q)
        }
        assert.deepEqual(intent.labels,['行业专家'])
      }
    }
  }
})

test('exercise queries intersect track, industry and unrecognized qualifications',()=>{
  const trial=expertIntent('制造业管理专家 试点复盘')
  assert.deepEqual(trial.scope,{expert:'management',industry:'制造业'})
  assert.ok(trial.accepts(us))
  assert.equal(trial.accepts(cn),false)
  assert.equal(trial.accepts({...us,track:'innovation'}),false)
  assert.equal(trial.accepts({...us,industry:'教育'}),false)
  assert.equal(expertIntent('零售创新专家 招募条件').accepts({...cn,industry:'零售与电商',track:'innovation'}),true)
  assert.equal(expertIntent('量子物理专家 甄别题').accepts(cn),false)
  assert.equal(expertIntent('astrophysics expert pilot evaluation').accepts(us),false)
  assert.equal(expertIntent('试点复盘 甄别题').accepts(us),false)
  assert.equal(expertIntent('试点复盘 甄别题').accepts(cn),false)
})

test('ordinary search and similarity vectors stay independent of new exercise availability',()=>{
  for(const q of ['试点','订单管理','招募','pilot','pilot light','evaluation','screening']){
    assert.equal(expertIntent(q),null,q)
  }
  for(const e of [cn,us]){
    assert.deepEqual(expertFeatures(e),expertFeatures(base))
    assert.deepEqual(expertFields(e),expertFields(base))
    assert.deepEqual(vectorOf({...personas[0],expert:e}),vectorOf({...personas[0],expert:base}))
    assert.ok(expertIntent('管理专家').accepts(e))
  }
})
