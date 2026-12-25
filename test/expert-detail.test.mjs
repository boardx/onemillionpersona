import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { matchPersonas } from '../server/match.mjs'
import { personas } from '../server/personas.mjs'
import { indexCases } from '../server/expert-detail.mjs'
const blind=JSON.parse(readFileSync('docs/growth/evidence/017/queries.json','utf8'))
test('consulting leads and pilot designers can describe a decision without a formal title',()=>{
  for(const {region,q,track,industry} of blind){
    const r=matchPersonas({region,q})
    assert.deepEqual(r.scope,{expert:track,industry},q)
    assert.ok(r.items.length)
    assert.ok(!r.topics.some(t=>['家庭照护','先试后买'].includes(t)))
    for(const p of r.items){
      assert.ok(p.expertFollow.question)
      assert.equal(p.expert.track,track)
      assert.equal(p.expert.industry,industry)
      assert.ok(Array.isArray(p.match.caseTerms))
      assert.ok(Number.isFinite(p.match.score)&&p.match.score<=1)
    }
  }
})
test('keep the case comparison separate from ordinary occupations and industry words',()=>{
  const compare=indexCases(personas)
  for(const s of ['manufacturing management','烧烤店装潢','architecture and design','招聘管理专家','']){
    for(const p of personas.filter(p=>p.expert)){
      const result=compare(s)(p.id)
      assert.ok(Number.isFinite(result.cosine))
      assert.deepEqual(result.words,[])
    }
  }
  const {items}=matchPersonas(blind[5])
  assert.equal(items[0].id,'US-0169')
  assert.ok(items[0].match.caseTerms.includes('split'))
  const night=JSON.parse(readFileSync('docs/growth/evidence/016/queries.json','utf8'))[0]
  assert.deepEqual(matchPersonas(night).items[0].match.caseTerms,[])
})
test('field interviews are still about the participant even when management runs a pilot',()=>{
  for(const [region,q] of [
    ['us','I lead a retail store. I want to talk to a shopper who tried our pilot store pickup process.'],
    ['us','I want to hear from college students who piloted a study group with a director.'],
    ['cn','想找一位店员，来聊聊主管让他做过的零售门店试点。'],
  ])assert.ok(!matchPersonas({region,q}).scope?.expert,q)
})
