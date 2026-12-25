import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {personas,searchPersonas} from '../server/personas.mjs'
import {runResearch} from '../server/research.mjs'
import {cases,exampleCase,reviewPrefix,choosePair} from '../public/expert-library.js'
import {arrival} from '../public/entry.js'
import {sourceOf} from '../server/growth.mjs'

test('Each of the eight guides opens a grounded pair and has a specific rule-based task',async()=>{
  const kit=readFileSync('public/cn/experts/outlines.txt','utf8')
  const seen=new Set()
  for(const [n,row] of cases.entries()){
    const [industry,a,b,q]=row
    assert.equal(exampleCase(String(n)),row)
    assert.ok(kit.includes(q)&&kit.includes('#experts/pair/'+n))
    const pair=[a,b].map(id=>personas.find(p=>p.id===id))
    assert.deepEqual(pair.map(p=>p.expert.track),['management','innovation'])
    for(const p of pair){
      assert.equal(p.expert.industry,industry)
      assert.ok(kit.includes(p.expert.probe))
      assert.ok(kit.includes(p.expert.limit))
    }
    const report=await runResearch({personas:pair,question:reviewPrefix+q,env:{}})
    assert.ok(!report.limitations.some(s=>s.includes('未匹配具体任务')))
    assert.equal(report.mode,'local')
    assert.equal(report.responses.length,2)
    assert.ok(report.responses.every(a=>a.answer.length<361))
    seen.add(report.summary)
  }
  assert.equal(seen.size,8)
  assert.equal(exampleCase('constructor'),null)
  assert.equal(exampleCase('8'),null)
  assert.equal(choosePair([]).length,0)
  const pair=choosePair(searchPersonas({region:'cn',expert:'all'}).items)
  assert.equal(pair[0].expert.title,'组织变革与团队授权')
  assert.equal(pair[1].expert.title,'订阅与按次付费策略')
})
test('expert entries preserve fixed initial source labels',()=>{
  for(const entry of ['qa','cn-experts','us-experts']){
    assert.equal(sourceOf(arrival({search:'?src='+entry,hash:'#experts/pair/2'})),entry)
  }
})
