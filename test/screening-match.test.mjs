import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {matchPersonas} from '../server/match.mjs'
import {arrival} from '../public/entry.js'
const examples=JSON.parse(readFileSync('docs/growth/evidence/012/queries.json','utf8'))
for(const fieldOnly of ['1',''])test('task matches include prompts and distinguish nearby cases '+fieldOnly,()=>{
 for(const {region,topic,q} of examples){
  const {items}=matchPersonas({region,q,fieldOnly,limit:3})
  assert.equal(items.length,3,q)
  for(const p of items){
   assert.equal(p.fieldStudy.topic,topic,q)
   assert.ok(p.screener?.ask&&p.screener.pass&&p.screener.redirect)
   if(['student','retail','buyer','delivery','applicant'].includes(topic))assert.ok(p.match.caveat,q)
   else assert.equal(p.match.caveat,undefined)
  }
 }
})
test('avoid false positives outside sampling scenarios',()=>{
 for(const [region,q] of [['cn','服装店老板想换仓库'],['us','Who finished a press interview about jobs?'],['us','Who just got off a video interview about product design?'],['us','I switched drivers on my laptop']]){
    assert.equal(matchPersonas({region,q,fieldOnly:'1'}).items.length,0,q)
 }
})
test('directory attribution uses an enum only',()=>{
 assert.equal(arrival({},'https://techtools.cz/a?q=anything'),'techtools')
 assert.equal(arrival({search:'?src=qa'},'https://techtools.cz'),'qa')
 assert.equal(arrival({search:'?src=techtools'}),'techtools')
 assert.equal(arrival({},'https://techtools.cz.example.org/'),'other')
})
