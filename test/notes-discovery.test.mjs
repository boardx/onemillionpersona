import assert from 'node:assert/strict'
import test from 'node:test'
import {matchPersonas} from '../server/match.mjs'
import {arrival} from '../public/entry.js'
import {sourceOf} from '../server/growth.mjs'

test('meeting note roles match both Chinese and English pricing queries with concrete profile evidence',()=>{
  for(const [q,expected,proof] of [
    ['会议纪要 需要审批','US-0004',/approve/],
    ['meeting notes employer approval','US-0004',/approve/],
    ['meeting notes illustrator out of pocket','US-0005',/pay for my own/],
    ['infrequent meetings','US-0001',/few planning/],
    ['free meeting notes','US-0011',/free shared/]
  ]){
    const p=matchPersonas({q,region:'us'}).items[0]
    assert.equal(p.id,expected)
    assert.match(p.match.evidence,proof)
    assert.ok(Object.values(p.notesStudy).includes(p.match.evidence))
  }
  const cn=matchPersonas({q:'会议纪要 需要审批',region:'cn'}).items[0]
  assert.equal(cn.id,'CN-0002')
})
test('meeting entry sources preserve QA and limit directory attribution to known public hosts',()=>{
  for(const name of ['cn-notes','us-notes','qa'])assert.equal(sourceOf(arrival({search:'?src='+name,hash:'#try/price'})),name)
  for(const [domain,key] of [['www.toools.design','us-toools'],['freeinstead.app','us-freeinstead'],['launch.ignlab.net','us-ignlab']]){
    assert.equal(sourceOf(arrival({},'https://'+domain+'/private?info=ignored')),key)
    assert.equal(arrival({},'https://'+domain+'.example'), 'other')
    assert.equal(arrival({search:'?src=qa'},'https://'+domain), 'qa')
  }
})
