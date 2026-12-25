import test from 'node:test'
import assert from 'node:assert/strict'
import { concepts } from '../server/concepts.mjs'
import { personas } from '../server/personas.mjs'

test('concepts have unique normalized phrases, with no names, markets or age literals', () => {
  const excluded = new Set(personas.flatMap(p => [p.name, p.city, p.country, p.gender]))
  const words = new Set()
  assert.ok(concepts.length >= 60)
  for (const { label, aliases } of concepts) {
    assert.equal(aliases[0], label)
    assert.ok(aliases.length >= 3)
    for (const term of aliases) {
      assert.ok(term.length >= 2 && !/[\s\d]/.test(term), term)
      assert.equal(term, term.normalize('NFKC').toLowerCase())
      assert.ok(!excluded.has(term) && !words.has(term), term)
      words.add(term)
    }
  }
  assert.ok(words.size >= 500)
})

test('every concept is grounded in at least one non-identity profile field', () => {
  const corpus = personas.map(p => [
    p.occupation, ...p.tags, p.bio, ...p.goals, ...p.pains, ...p.behaviors, p.quote, ...Object.values(p.meeting ?? {}), ...Object.values(p.speaking ?? {}),
  ].join('\n')).join('\n')
  for (const entry of concepts) {
    assert.ok(entry.aliases.some(word => corpus.includes(word)), entry.label)
  }
})

test('common query terms resolve to their corresponding profile vocabulary', () => {
  for (const [query, phrase] of [
    ['student', '在校学生'], ['价格敏感', '精打细算'], ['创业', '创业者'], ['通勤', '地铁'],
    ['育儿', '孩子'], ['银发', '银发人群'], ['时间稀缺', '有限的时间'], ['export', '导出'],
    ['月费', '订阅'], ['咖啡', '咖啡师'], ['fitness', '锻炼'],
  ]) assert.ok(concepts.some(c => c.aliases.includes(query) && c.aliases.includes(phrase)), query)
})
