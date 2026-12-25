import assert from 'node:assert/strict'
import test from 'node:test'
import { personas, searchPersonas } from '../server/personas.mjs'

const subjects = personas.filter(p => p.notesStudy)
const get = id => subjects.find(p => p.id === id)
const cn = ['CN-0001', 'CN-0002', 'CN-0003', 'CN-0004']
const us = [
  ['US-0005', 'Nora Wright', 24, '旧金山', '插画师', 'San Francisco', 'Illustrator'],
  ['US-0004', 'Julia Liu', 48, '波士顿', '招聘专员', 'Boston', 'Recruiter'],
  ['US-0001', 'Ella Wright', 72, '纽约', '社区志愿者', 'New York', 'Community volunteer'],
  ['US-0011', 'Nora Patel', 49, '奥斯汀', '软件工程师', 'Austin', 'Software engineer'],
]

test('中美会议纪要共用八个原有成人画像，语言与问句各自完整', () => {
  assert.equal(personas.length, 10_000)
  assert.deepEqual(subjects.map(p => p.id).sort(), [...cn, ...us.map(([id]) => id)].sort())
  assert.equal(new Set(subjects.map(p => p.notesStudy.question)).size, subjects.length)
  for (const p of subjects) {
    assert.equal(searchPersonas({ q: p.id }).items[0], p)
    assert.ok(p.age >= 18)
    const study = p.notesStudy
    assert.deepEqual(Object.keys(study).sort(), ['alternative', 'city', 'job', 'objection', 'payer', 'proof', 'question', 'scene'])
    for (const [key, text] of Object.entries(study)) {
      assert.equal(typeof text, 'string')
      assert.ok(text.trim().length >= 2)
      assert.doesNotMatch(text, /[$¥￥%％]|\d+\s*元|研究证明|真实用户表示/)
      if (p.region === 'us') {
        assert.doesNotMatch(text, /\p{Script=Han}/u)
        assert.match(text, /^[A-Z]/)
      } else {
        assert.match(text, /\p{Script=Han}/u)
      }
      if (key === 'job' || key === 'city') continue
      if (key === 'question') {
        assert.match(text, p.region === 'us' ? /last.*\?$/i : /上.*？$/)
        assert.doesNotMatch(text, /would you pay|would you buy|是否愿意|会不会买/i)
      } else assert.match(text, p.region === 'us' ? /\.$/ : /。$/)
    }
  }
})

test('美方职业与城市译名对应同一人，保留原有四种任务和支付差异', () => {
  for (const [id, name, age, city, occupation, translatedCity, translatedJob] of us) {
    const p = get(id)
    assert.deepEqual([p.name, p.age, p.city, p.occupation, p.region], [name, age, city, occupation, 'us'])
    assert.deepEqual([p.notesStudy.city, p.notesStudy.job], [translatedCity, translatedJob])
  }
  const [artist, recruiter, organizer, engineer] = us.map(([id]) => get(id).notesStudy)
  assert.match(artist.payer, /my own tools.*per project/i)
  assert.match(artist.proof, /sketch/i)
  assert.match(recruiter.payer, /manager.*approve.*company/i)
  assert.match(recruiter.objection, /private interview feedback/i)
  assert.match(organizer.scene, /few planning meetings a year/i)
  assert.match(organizer.proof, /address/i)
  assert.match(engineer.alternative, /free shared document/i)
  assert.match(engineer.proof, /verify tickets/i)
})

test('中方保留原会议依据，不把口语自费或培训经费当成会议采购事实', () => {
  const cases = [
    [/改稿/, /腾讯会议.*画板/, /自己出/],
    [/硬件/, /飞书妙记/, /部门审批.*公司付款/],
    [/选题/, /腾讯会议免费版/, /自付/],
    [/退货/, /共享表格/, /店铺经费/],
  ]
  for (const [i, id] of cn.entries()) {
    const p = get(id)
    const [scene, alternative, payer] = cases[i]
    assert.equal(p.notesStudy.job, p.occupation)
    assert.equal(p.notesStudy.city, p.city)
    for (const section of [p.meeting, p.notesStudy]) {
      assert.match(section.scene, scene)
      assert.match(section.alternative, alternative)
      assert.match(section.payer, payer)
    }
    assert.doesNotMatch(Object.values(p.notesStudy).join(''), /口语|培训费|语伴|旅行|面试题库/)
    if (p.speaking) assert.notEqual(p.notesStudy.payer, p.speaking.payer)
  }
  assert.match(get('CN-0002').notesStudy.question, /供应商.*批准/)
  assert.match(get('CN-0003').notesStudy.proof, /免费版.*按场/)
  assert.match(get('CN-0004').notesStudy.question, /退货.*核对/)
  for (const id of ['CN-0006', 'CN-0007']) {
    const p = personas.find(p => p.id === id)
    assert.match(p.speaking.payer, /自费|自己付钱/)
    assert.equal(p.notesStudy, undefined)
  }
})
