import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { screeningById } from '../public/cn/screen/cases.js'
import { cases } from '../public/expert-library.js'
import { personas } from '../server/personas.mjs'

test('8 行业 16 组甄别题分别对应现有中国专家，含第一人称反例', () => {
  assert.equal(cases.length, 8)
  assert.deepEqual(Object.keys(screeningById).sort(), cases.flatMap(row => row.slice(1,3)).sort())
  for (const [sector, a, b] of cases) {
    for (const id of [a, b]) {
      const profile = personas.find(p => p.id === id)
      assert.equal(profile.region, 'cn')
      assert.equal(profile.expert.industry, sector)
      assert.equal(profile.expert.track, id === a ? 'management' : 'innovation')
      const { question, evidence, reject, answer } = screeningById[id]
      assert.match(question, /你.*？$/)
      assert.match(evidence, /^能/)
      assert.match(reject, /^只/)
      assert.match(answer, /^我.+如果.+我.+。$/)
      assert.doesNotMatch(answer, /[<>@%％]|https?:|\d{6,}/)
    }
  }
})

test('工具不加载第三方内容，不持久化甄别选择，不采集身份资料', async () => {
  const files = await Promise.all(['index.html','screen.js','screen.css'].map(file =>
    readFile(new URL('../public/cn/screen/' + file, import.meta.url),'utf8')))
  assert.doesNotMatch(files.join(' '), /fetch\(|sendBeacon|localStorage|sessionStorage|document\.cookie|https?:\/\/(?!viewx\.us)|type="(?:text|email|tel|file)"/)
  assert.match(files[0], /https:\/\/viewx\.us\/cn\/screen\//)
  assert.doesNotMatch(files[0], /<script(?![^>]+src=)|<style|on(?:click|load|change)=/)
})
