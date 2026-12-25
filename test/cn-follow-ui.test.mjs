import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { cases } from '../public/expert-library.js'
import { estimate } from '../public/estimate.js'
import { personas } from '../server/personas.mjs'

const page = readFileSync('public/cn/experts/index.html', 'utf8')
const outlines = readFileSync('public/cn/experts/outlines.txt', 'utf8')
const byId = id => personas.find(p => p.id === id)

function downloadText(html) {
  const link = html.match(/<a [^>]*download="[^"]+\.txt"[^>]*href="data:text\/plain;charset=utf-8,([^"]+)"/u)
  assert.ok(link, '应提供可离线保存的纯文本链接')
  return decodeURIComponent(link[1])
}

test('中文专家提纲根据假设信号展开追问，单题下载与完整提纲均保留现场核实对象', () => {
  const panels = [...page.matchAll(/<details class="expert-follow" data-id="(CN-\d{4})">([\s\S]*?)<\/details>/gu)]
  assert.deepEqual(panels.map(([, id]) => id), cases.flatMap(([, a, b]) => [a, b]))
  for (const [, id, html] of panels) {
    const { expertCheck, expertFollow: { when, question } } = byId(id)
    assert.ok(html.includes(`<span data-follow="when">${when}</span></summary>`), id)
    assert.ok(html.includes(`<p data-follow="question">${question}</p>`), id)
    const note = downloadText(html)
    for (const text of [note, outlines]) {
      assert.ok(text.includes(when) && text.includes(question) && text.includes(expertCheck.verify), id)
      assert.match(text, /合成.*无真人履历/u)
    }
  }
})

test('排班练习允许先停止，区分现场交接与消息覆盖，文本保留定价算例', () => {
  const practice = page.split('id="follow-practice"')[1].split('</section>')[0]
  const branch = key => practice.split(`data-choice="${key}">`)[1].split('</details>')[0]
  assert.match(branch('stop'), /补记录.*乙、丙.*到站.*开卸/u)
  assert.doesNotMatch(branch('stop'), /next-question/u)
  assert.match(branch('management'), /30 分钟（0＋10＋20）.*70 分钟（0＋30＋40）/u)
  assert.match(branch('innovation'), /发送、接收、写表顺序/u)
  const note = downloadText(practice)
  for (const [choice, id] of [['management', 'CN-0344'], ['innovation', 'CN-0700']]) {
    const { question } = byId(id).expertFollow
    assert.ok(branch(choice).includes(question) && note.includes(question), id)
  }
  const free = estimate(4, 1, 0, 0)
  const paid = estimate(5, 1, 0, 0)
  for (const text of [practice, note, outlines]) {
    assert.ok(text.includes(`${free.free} 轮免费`) && text.includes('4 组刚好免费'))
    assert.ok(text.includes(`5 组共用 ${paid.total} 轮`) && text.includes(`${paid.cost} 美元`))
    assert.ok(text.includes('20 轮') && text.includes(`还剩 ${paid.paidLeft} 轮`))
  }
  assert.doesNotMatch(practice, /<script|<form|\/api\//u)
})
