import {test} from 'node:test'
import assert from 'node:assert/strict'
import {pricingPanel,speakingIds,meetingIds,speakingSeed} from '../public/panels.js'
import {arrival,seedQuestion} from '../public/entry.js'
import {sourceOf} from '../server/growth.mjs'
import {matchPersonas} from '../server/match.mjs'
import {personas} from '../server/personas.mjs'

test('speaking sample has a real match to all four scenarios',()=>{
  const panel=pricingPanel(speakingSeed.product)
  assert.deepEqual(panel.ids,speakingIds)
  assert.equal(new Set(panel.ids).size,4)
  for(const id of panel.ids)assert.ok(personas.find(p=>p.id===id)?.speaking?.scene)
  const r=matchPersonas({region:'cn',q:speakingSeed.product})
  assert.deepEqual(new Set(r.items.map(p=>p.id)),new Set(panel.ids))
  assert.match(seedQuestion(speakingSeed),/59 元的 英语口语陪练/)
  assert.equal(pricingPanel('AI 口语陪练').field,'speaking')
  assert.deepEqual(pricingPanel('AI 会议助手').ids,meetingIds)
  assert.equal(pricingPanel('日语口语陪练').field,undefined)
  assert.equal(pricingPanel('学单词').field,undefined)
})
test('new source codes are allowlisted, private referral data is discarded',()=>{
  assert.equal(sourceOf(arrival({search:'?src=cn-speech',hash:'#try/speaking'})),'cn-speech')
  for(const [host,slug] of Object.entries({'aiziyou.ai':'aiziyou','ai.duososo.com':'duososo','n.mumingfang.com':'muming','navxd.com':'navxd','aicangku.com':'aicangku'})){
    assert.equal(sourceOf(arrival({},'https://'+host+'/foo?email=private')),slug)
    assert.equal(arrival({},'https://'+host+'.example.org/'),'other')
    assert.equal(arrival({search:'?src=qa'},'https://'+host+'/'),'qa')
  }
})
