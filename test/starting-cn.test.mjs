import test from 'node:test'
import assert from 'node:assert/strict'
import { cnTopics } from '../server/library.mjs'
import { cnStarting } from '../server/starting-cn.mjs'

test('每个中文场景各有三组不同的决策和待核实条件', () => {
  const ids = ['family', 'student', 'retail', 'buyer'].flatMap(key => {
    const group = cnTopics.find(topic => topic.key === key)
    assert.equal(group.ids.length, 3, key)
    return group.ids
  })
  assert.deepEqual(Object.keys(cnStarting).sort(), ids.sort())
  for (const field of ['decision', 'flip']) {
    assert.equal(new Set(ids.map(id => cnStarting[id][field])).size, 12, field)
  }
})

test('首屏问题简短，改变决策的依据以条件句呈现，不声称访谈过真人', () => {
  for (const [id, entry] of Object.entries(cnStarting)) {
    assert.deepEqual(Object.keys(entry).sort(), ['decision', 'flip'], id)
    assert.match(entry.decision, /^.*要不要.+？$/u, id)
    assert.ok([...entry.decision].length <= 24, id)
    assert.match(entry.flip, /^若.+，就.+。$/u, id)
    assert.ok([...entry.flip].length <= 42, id)
    assert.doesNotMatch(entry.decision + entry.flip, /[<>@%％\s]|调查显示|访谈发现|真实用户|截图|上传|联系方式/, id)
  }
})

test('决策和观察行为都对应原画像的具体任务', () => {
  const markers = {
    'CN-0038': [/接孩子.*确认/, /已读.*打电话.*答应/],
    'CN-0103': [/家庭群.*日历/, /演示.*换了人.*忘改日历/],
    'CN-0136': [/调班.*撤回/, /改回.*删掉旧提醒/],
    'CN-0003': [/作品集.*去水印/, /免费.*导出.*无水印.*提交/],
    'CN-0060': [/作业.*旧版.*按次/, /免费找回定稿.*停止编辑/],
    'CN-0081': [/文献索引.*收费/, /导出费.*手动.*编号/],
    'CN-0036': [/店员.*尺码/, /店员.*总数.*库房.*分码表/],
    'CN-0089': [/自提.*扣减/, /店员.*留货区.*再接一单/],
    'CN-0120': [/退货.*验完/, /店员.*缺配件.*撤下/],
    'CN-0009': [/买鞋.*调货/, /顾客.*大半码.*另一款/],
    'CN-0020': [/分店.*留码/, /顾客.*留到.*改道/],
    'CN-0032': [/调货.*到手价/, /顾客.*运费.*款号.*比价/],
  }
  for (const [id, [decision, flip]] of Object.entries(markers)) {
    assert.match(cnStarting[id].decision, decision, id)
    assert.match(cnStarting[id].flip, flip, id)
  }
})
