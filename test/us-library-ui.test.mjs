import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {usTopics, usCases} from '../server/library.mjs'
import {usPreviews} from '../server/preview-us.mjs'
import {bothSides, interviewText, pairFor, perspective, previewFor, scenarioFor, scenarios, studyBody, suggestions} from '../public/us/library/deck.js'

const catalogue = new Map(Object.entries(usCases).reverse().map(([id, fieldStudy], i) =>
  [id, {id, name: 'Test Persona ' + i, fieldStudy: {...fieldStudy, topic:usTopics.find(t=>t.ids.includes(id)).key}, city: '不可导出'}]))

test('US library labels each side by its role in the case, with optional Chinese labels', () => {
  for (const [service,other,role] of [['delivery','receiver','Recipient'],['pickup','shopper','Shopper'],['hiring','applicant','Candidate']]) {
    assert.equal(scenarioFor(service),scenarioFor(other))
    assert.equal(perspective(service).opposite,other)
    assert.equal(perspective(service).kind,'service')
    assert.equal(perspective(other).opposite,service)
    assert.equal(perspective(other).kind,other === 'applicant' ? 'candidate' : 'customer')
    assert.equal(perspective(other,'en-US').label,role)
    assert.match(perspective(other,'zh-Hant').label,/\p{Script=Han}/u)
    assert.match(perspective(service,'zh-CN').label,/\p{Script=Han}/u)
  }
  assert.equal(perspective('missing'),null)
})

test('A two-sided comparison uses one case per role in service-first order from either starting side', () => {
  for (const {service,other,question} of scenarios) {
    const topics = [other,service].map(key=>usTopics.find(t=>t.key===key))
    const expected = [topics[1].ids[0],topics[0].ids[0]]
    const both = bothSides(other,topics,catalogue)
    assert.deepEqual(both.map(p=>p.id),expected)
    assert.deepEqual(bothSides(service,topics,catalogue),both)
    assert.deepEqual(bothSides(service,topics.slice(1),catalogue),[])
    assert.deepEqual(bothSides(other,topics,new Map()),[])
    const guide = interviewText(both,question)
    assert.ok(guide.includes(question))
    for (const {fieldStudy:f} of both) {
      assert.ok(guide.includes(perspective(f.topic).label))
      assert.ok(guide.includes(f.probe))
    }
    assert.deepEqual(studyBody(both,question).ids,expected)
  }
})

test('No-match shortcuts use the search situation before falling back to the current pair', () => {
  assert.deepEqual(suggestions('I want to pick up a replacement at the counter','receiver'),['pickup','shopper'])
  assert.deepEqual(suggestions('配送时间变了','shopper'),['delivery','receiver'])
  assert.deepEqual(suggestions('reschedule my interview','delivery'),['hiring','applicant'])
  assert.deepEqual(suggestions('an unfamiliar situation','applicant'),['hiring','applicant'])
})

test('A free preview stays with the first two selected profiles when switching the focus or the pair', () => {
  const group = [
    ...bothSides('pickup',usTopics,catalogue),
    ...bothSides('hiring',usTopics,catalogue),
  ].map(p => ({...p,preview:usPreviews[p.id]}))
  const before = structuredClone(group)
  for (const lens of ['moment','alternative','check']) {
    const view = previewFor(group,lens)
    assert.deepEqual(view.map(p=>p.id),['US-0048','US-0034'])
    for (const {id,fields} of view) {
      assert.equal(fields[0].key,lens)
      assert.deepEqual(Object.fromEntries(fields.map(f=>[f.key,f.text])),{
        moment:usPreviews[id].moment, alternative:usCases[id].alternative, check:usPreviews[id].check,
      })
      assert.ok(!JSON.stringify(view).includes(usCases[id].answer))
    }
  }
  assert.deepEqual(group,before)
  assert.deepEqual(previewFor(group.slice(1)).map(p=>p.id),[group[1].id,group[2].id])
  assert.deepEqual(previewFor(group.slice(0,1)),[])
  assert.deepEqual(previewFor([]),[])
})

test('Older case notes still show an illustrative task and a real interview prompt', () => {
  const group = bothSides('delivery',usTopics,catalogue)
  const sample = previewFor([{...group[0],preview:{moment:'   '}},group[1]])
  for (const {id,fields} of sample) {
    assert.deepEqual(fields.map(f=>f.text),[usCases[id].task,usCases[id].alternative,usCases[id].probe])
    assert.equal(fields[0].label,'Fictional task')
    assert.equal(fields[2].label,'Ask a real participant')
  }
})

test('US library presents the authored pair for each situation regardless of match order', () => {
  for (const topic of usTopics) {
    const group = pairFor(topic, catalogue)
    assert.deepEqual(group.map(p=>p.id), topic.ids.slice(0,2))
    assert.deepEqual(studyBody(group, '  ' + topic.question + '  '), {
      ids: topic.ids.slice(0,2), question:'[Panel test] ' + topic.question, context:'', localOnly:true,
    })
    const guide = interviewText(group, topic.question)
    assert.ok(guide.includes(topic.question))
    for (const { fieldStudy } of group) {
      for (const key of ['task','probe','alternative','signal','disconfirm']) assert.ok(guide.includes(fieldStudy[key]))
      assert.ok(!guide.includes(fieldStudy.answer))
    }
    assert.doesNotMatch(guide,/Test Persona|US-\d{4}|\p{Script=Han}/u)
  }
})

test('US panel rejects incomplete, duplicate or oversized groups and empty questions', () => {
  const group = [...catalogue.values()]
  for (const invalid of [[],group.slice(0,1),[group[0],group[0]],group.slice(0,5)]) {
    assert.equal(studyBody(invalid,'How would you check?'),null)
  }
  for (const input of ['   ','123', 'a'.repeat(461)]) assert.equal(studyBody(group.slice(0,2),input), null)
  assert.equal(studyBody(group.slice(0,4),'What happened last time?').ids.length,4)
})

test('US TXT export matches answers by ID, keeping names and internal references out', () => {
  const group = [...catalogue.values()].slice(0,4)
  const responses = group.map(({ id, name }, i)=>({ id, answer: name + ' for ' + id + ' reply ' + i })).reverse()
  const text = interviewText(group, 'What did you tell staff@example.org?', responses)
  assert.match(text,/Fictional/)
  assert.doesNotMatch(text,/Test Persona|US-\d{4}|staff@example|\p{Script=Han}/u)
  assert.match(text,/Case A .*?reply 0.*?Case B .*?reply 1.*?Case C .*?reply 2.*?Case D .*?reply 3/s)
})

test('US library has a direct canonical URL, keyboard search and separate export and simulation controls', () => {
  const html = readFileSync(new URL('../public/us/library/index.html',import.meta.url),'utf8')
  assert.ok(html.includes('https://viewx.us/us/library/'))
  assert.match(html,/万象/)
  for (const id of ['q','topics','search','selection','profiles','comparison','switch-side','compare-sides','question','download','try','download-results']) {
    assert.ok(html.includes('id="' + id + '"'))
  }
  assert.match(html,/type="button" id="try"[^>]*disabled>.*1 round/)
  assert.match(html,/type="button" id="preview-panel" aria-controls="preview-content" aria-expanded="false"/)
  assert.match(html,/id="preview-content" hidden/)
  assert.match(html,/0 rounds · No report saved/)
  for (const lens of ['moment','alternative','check']) assert.ok(html.includes('data-lens="' + lens + '"'))
  assert.match(html,/prewritten answer/)
  assert.doesNotMatch(html,/<script[^>]+src="https?:|<style| style=/i)
})
