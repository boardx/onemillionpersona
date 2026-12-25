import assert from 'node:assert/strict'
import test from 'node:test'
import { personas, searchPersonas } from '../server/personas.mjs'

const cases = new Map([
  ['CN-0001', [/蓝底.*白底.*画板批注/, /蓝底.*返工/]],
  ['CN-0002', [/内部型号.*排期.*看板/, /供应商.*内部型号/]],
  ['CN-0003', [/选题会.*免费版.*分工/, /免费版.*负责人.*月卡/]],
  ['CN-0004', [/货号.*退货.*手填.*纠错/, /货号.*负责人.*手填/]],
  ['US-0005', [/sketch B.*hand-marked/i, /sketch B.*artist/i]],
  ['US-0004', [/private rating.*candidate invite/i, /invite.*rating/i]],
  ['US-0001', [/Hall A.*Hall B.*group chat/i, /Hall B.*typing/i]],
  ['US-0011', [/outage tickets.*owners.*free shared document/i, /retype.*owners.*free document/i]],
])

test('只有中美会议纪要组的八位画像提供独立的现场对照任务', () => {
  const ids = personas.filter(p => p.fieldCheck).map(p => p.id)
  assert.deepEqual(ids, personas.filter(p => p.notesStudy).map(p => p.id))
  assert.deepEqual(new Set(ids), new Set(cases.keys()))
  const sentences = new Set()
  for (const [id, [taskPattern, counterexamplePattern]] of cases) {
    const p = searchPersonas({ q: id }).items[0]
    assert.equal(p.id, id)
    assert.ok(!('fieldCheck' in p.notesStudy))
    assert.deepEqual(Object.keys(p.fieldCheck).sort(), ['disconfirm', 'task'])
    const { task, disconfirm } = p.fieldCheck
    assert.match(task, taskPattern)
    assert.match(disconfirm, counterexamplePattern)
    for (const sentence of [task, disconfirm]) {
      assert.ok(!sentences.has(sentence))
      sentences.add(sentence)
      assert.doesNotMatch(sentence, /[\n\r$¥￥%％]|\d+\s*元/)
    }
  }
})

test('现场任务只需虚构材料，反例使用条件句以免误作已观察的证据', () => {
  for (const p of personas.filter(p => p.fieldCheck)) {
    const { task, disconfirm } = p.fieldCheck
    if (p.region === 'cn') {
      assert.match(task, /虚构.*新工具.*。$/)
      assert.match(disconfirm, /^如果.+。$/)
    } else {
      assert.doesNotMatch(task + disconfirm, /\p{Script=Han}/u)
      assert.match(task, /\b(?:mock|fictional)\b.*\bAI\b.*\.$/)
      assert.match(disconfirm, /^If .+\.$/)
    }
  }
})
