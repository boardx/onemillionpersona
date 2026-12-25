import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runResearch } from '../server/research.mjs'
import { personas } from '../server/personas.mjs'
import { cnTopics, cnCases } from '../server/library.mjs'
import { usTopics, usCases } from '../server/library.mjs'

const profiles = new Map(personas.map(p => [p.id, p]))
function group(topic) {
  return topic.ids.map(id => ({
    ...profiles.get(id),
    fieldStudy: { topic: topic.key, ...(cnCases[id] || usCases[id]) },
  }))
}
const ask = (personas,question,extra={}) => runResearch({personas,question,env:{}, ...extra})

for(const [prefix,topics] of [['【小组试访】',cnTopics],['[Panel test] ',usTopics]]) {
  for (const topic of topics) {
    test('library panel uses only authored '+topic.key+' responses and preserves report stages',async()=>{
      const members=group(topic)
      const steps=[]
      let modelCalls=0
      const env={AI:{run:async()=>{modelCalls++;throw Error('unexpected model')}}}
      const report=await ask(members,prefix+topic.question,{env,onStep:step=>steps.push(step)})
      assert.equal(modelCalls,0)
      assert.deepEqual(steps,['plan','interview','synthesize','review'])
      assert.equal(report.mode,'local')
      assert.deepEqual(report.responses,members.map(({id,fieldStudy:f})=>({
        id,answer:f.answer,concern:f.disconfirm,followUp:f.probe,
      })))
      assert.equal(report.themes.length,1)
      assert.equal(report.themes[0].count,members.length)
      assert.deepEqual(report.themes[0].ids,topic.ids)
      assert.equal(report.themes[0].label,topic.label)
      assert.ok(report.actions.length>0)
      if(prefix.startsWith('[')){
        assert.doesNotMatch(JSON.stringify(report),/\p{Script=Han}/u)
        assert.match(report.limitations[0],/prewritten/)
      }else{
        assert.match(report.limitations[0],/虚构/)
      }
      const edited=await ask(members,prefix+'PRIVATE_EDIT_24680',{context:'PRIVATE_CONTEXT_13579',env})
      assert.deepEqual(edited,report)
      assert.equal(modelCalls,0)
    })
  }
}

test('library panel follows first question across long history without reflecting private content',async()=>{
  for(const [topic,first,followups] of [
    [usTopics[0],'[Panel test] private-1', [
      ['Any alternative?', 'alternative'],['What could go wrong?', 'disconfirm'],
      ['What evidence should we gather?', 'signal'],['Who should I ask?', 'probe'],['Forecast sales.', 'task'],
    ]],
    [cnTopics[0],'【小组试访】private-1', [
      ['目前的做法？','alternative'],['什么会推翻假设？','disconfirm'],
      ['验证线索？','signal'],['怎么追问？','probe'],['预计收入多少？','task'],
    ]],
  ]){
    const members=group(topic)
    const history=[first,'unrelated','thread','recent'].map(question=>({
      question,responses:members.map(p=>({id:p.id,answer:'private-2'})),
    }))
    for(const [question,key] of followups){
      const result=await ask(members,question+' private-3',{history,context:'private-4'})
      assert.doesNotMatch(JSON.stringify(result),/private-/)
      for(const [i,response] of result.responses.entries()){
        const f=members[i].fieldStudy
        assert.ok(response.answer.includes(f[key]),key)
        assert.equal(response.followUp,f.probe)
        assert.equal(response.concern,f.disconfirm)
      }
    }
  }
})

test('mixed same-market selections keep per-person facts and separate themes',async()=>{
  const members=[group(usTopics[0])[1],group(usTopics[2])[2],group(usTopics[0])[0]]
  const r=await ask(members,'[Panel test] Custom comparison')
  assert.deepEqual(r.themes.map(t=>t.count),[2,1])
  assert.deepEqual(r.responses.map(s=>s.answer),members.map(p=>p.fieldStudy.answer))
  assert.match(r.limitations.at(-1),/different tasks/)
})

test('unmarked, missing, incomplete or wrong-market cases retain the existing research path',async()=>{
  const members=group(cnTopics[0])
  const missing=members.map(({fieldStudy,...p})=>p)
  const query='【小组试访】临时加班怎么办？'
  const ordinary=await ask(missing,query)
  assert.deepEqual(await ask([members[0],...missing.slice(1)],query),ordinary)
  assert.deepEqual(await ask(members.map(p=>({...p,fieldStudy:{topic:'family'}})),query),ordinary)
  for(const q of ['[Panel test] Missing cases','普通问题带有【小组试访】字样','你有什么顾虑？']){
    assert.deepEqual(await ask(members,q),await ask(missing,q))
  }
  const experts=group(usTopics[0]).slice(0,2)
  const expert=await ask(experts,'[Expert review] pilot evaluation')
  assert.match(expert.summary,/Expert review/)
  assert.ok(expert.responses.every(s=>!experts.some(p=>s.answer===p.fieldStudy.answer)))
})

test('cases can replay a synthetic moment or a real-world check without using model quota',async()=>{
  for (const [topics,first,last,verify] of [
    [cnTopics,'【小组试访】假设','上次怎么做？','怎么核实？'],
    [usTopics,'[Panel test] Example','What happened last time?','How can we verify this?']
  ]){
    for (const topic of topics) {
      const people=group(topic)
      for (const [question,k] of [[last,'moment'],[verify,'check']]){
        const out=await ask(people,question,{history:[{question:first}]})
        assert.equal(out.mode,'local')
        for (const [i,r] of out.responses.entries()) assert.ok(r.answer.includes(people[i].preview[k]))
      }
    }
  }
})

import { retailInterview } from '../public/panels.js'
test('editable preview starts from the same fictional case and costs no model calls after daily cap', async () => {
  const pair = ['CN-0009','CN-0036'].map(id=>profiles.get(id))
  const env = {CATALOG:{getByName:()=>({reserveAI:async()=>false})},AI:{run:async()=>{throw Error('unexpected model')}}}
  for(const [question,people] of [[retailInterview,pair],...cnTopics.map(t=>[t.question,group(t).slice(0,2)])]){
    const data = await ask(people,question,{env})
    assert.equal(data.mode,'local')
    assert.ok(data.limitations.some(t=>t.includes('预写回答')))
    assert.ok(data.limitations.some(t=>t.includes('AI 推理额度')))
    assert.deepEqual(data.responses.map(r=>r.answer),people.map(p=>p.fieldStudy.answer))
    assert.ok(data.actions.includes(people[0].preview.check))
  }
  for (const options of [{question:'如果改做课程会怎么收费？'},{context:'新背景'},{history:[{question:'之前的问题'}]}]) {
    const result=await ask(pair,retailInterview,options)
    assert.ok(!result.responses.some((r,i)=>r.answer===pair[i].fieldStudy.answer))
  }
  let sent
  const fake = {CATALOG:{getByName:()=>({reserveAI:async()=>true})},AI:{run:async(_,input)=>{sent=JSON.parse(input.messages[1].content);return {}}}}
  await ask(pair,retailInterview,{env:fake})
  assert.deepEqual(sent.people.map(p=>p.fictionalCase.moment),pair.map(p=>p.preview.moment))
  await ask(pair,'怎样验证新想法？',{env:fake})
  assert.ok(sent.people.every(p=>!p.fictionalCase))
})
