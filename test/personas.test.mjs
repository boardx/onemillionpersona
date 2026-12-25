import assert from 'node:assert/strict'
import test from 'node:test'
import { personas, regions, searchPersonas, tags } from '../server/personas.mjs'

test('10,000 distinct fictional records follow the design quotas and ID order', () => {
  assert.equal(personas.length, 10_000)
  assert.deepEqual(regions.map(r => [r.id, r.count]), [
    ['cn', 4000], ['us', 2000], ['eu', 1500], ['asia', 1500], ['other', 1000],
  ])
  for (const key of ['id', 'name', 'bio']) {
    assert.equal(new Set(personas.map(row => row[key])).size, 10_000, key)
  }
  let offset = 0
  for (const { id, count } of regions) {
    const rows = personas.filter(row => row.region === id)
    assert.equal(rows.length, count)
    assert.equal(searchPersonas({ region: id }).total, count)
    rows.forEach((row, i) => {
      assert.equal(row, personas[offset + i])
      assert.equal(row.id, id.toUpperCase() + '-' + String(i + 1).padStart(4, '0'))
    })
    offset += count
  }
  assert.equal(new Set(personas.map(row => row.country)).size, 26)
  assert.equal(new Set(personas.map(row => row.city)).size, 203)
})

test('each adult scenario has usable research details, valid segments and budget bounds', () => {
  for (const row of personas) {
    assert.ok(Number.isInteger(row.age) && row.age >= 18 && row.age <= 79)
    assert.ok(['男', '女'].includes(row.gender))
    for (const field of ['country', 'city', 'occupation', 'name', 'quote', 'bio']) {
      assert.ok(row[field].trim())
    }
    for (const field of ['goals', 'pains', 'behaviors', 'tags']) {
      assert.equal(new Set(row[field]).size, row[field].length)
      assert.ok(row[field].every(value => value.trim()))
      if (field !== 'tags') assert.equal(row[field].length, 2)
    }
    assert.ok(row.tags.length >= 2 && row.tags.every(tag => tags.includes(tag)))
    if (row.tags.includes('职场父母')) assert.ok(row.age >= 27 && row.age <= 52)
    if (row.tags.includes('在校学生')) assert.ok(row.age <= 32)
    if (row.tags.includes('银发人群')) assert.ok(row.age >= 55)
    const match = /^(\d+)–(\d+) 元\/月$/.exec(row.budget)
    assert.ok(match && Number(match[2]) > Number(match[1]))
    if (row.region === 'cn') assert.equal(row.country, '中国')
    if (row.region === 'us') assert.equal(row.country, '美国')
  }
  assert.deepEqual(new Set(personas.flatMap(p => p.tags)), new Set(tags))
})

test('only the first 16 hand-authored cases use numbered portraits', () => {
  const featured = personas.slice(0, 16)
  assert.deepEqual(featured.slice(0, 4).map(p => [p.city, p.occupation]), [
    ['上海', '品牌设计师'], ['深圳', '软件工程师'], ['成都', '大学生'], ['杭州', '电商创业者'],
  ])
  featured.forEach((row, i) => {
    assert.equal(row.avatar, i + 1)
    assert.equal(row.gender, i % 2 ? '男' : '女')
    const [min, max] = [[18, 29], [30, 39], [40, 54], [55, 79]][Math.floor(i / 4)]
    assert.ok(row.age >= min && row.age <= max)
  })
  assert.ok(personas.slice(16).every(p => p.avatar === 0))
})

test('seeded construction replays exactly across module loads', async () => {
  const fresh = await import('../server/personas.mjs?test-replay')
  assert.deepEqual(fresh.personas, personas)
})

test('filters intersect, match full-width input, and search the scenario, not just its title', () => {
  assert.deepEqual(searchPersonas({
    region: 'cn', q: ' ＣＮ－０００１   灵感  设计师 ', tag: '品质生活', gender: '女', age: '25-34', city: '上海市',
  }).items, [personas[0]])
  assert.equal(searchPersonas({ region: 'us', q: 'CN-0001' }).total, 0)
  assert.equal(searchPersonas({ city: '上海', tag: '在校学生', gender: '男', q: '林知夏' }).total, 0)
  assert.equal(searchPersonas({ q: 'us-0001' }).items[0].name, personas[4000].name)
  assert.equal(searchPersonas({ region: 'all', gender: 'all', tag: 'all', age: 'all', city: 'all' }).total, 10_000)
  assert.equal(searchPersonas({ region: 'unknown' }).total, 0)
  assert.equal(searchPersonas({ tag: 'unknown' }).total, 0)
})

test('inclusive age bands cover every adult and malformed ranges do not silently broaden a search', () => {
  const bands = ['18-24', '25–34', '35至44岁', '45~54', '55+']
  assert.equal(bands.reduce((n, age) => n + searchPersonas({ age }).total, 0), 10_000)
  assert.equal(searchPersonas({ age: 27 }).total, personas.filter(row => row.age === 27).length)
  for (const age of ['1-17', '80+', '40-30', 'other']) assert.equal(searchPersonas({ age }).total, 0)
})

test('pagination is deterministic with a 100-row cap and safe numeric defaults', () => {
  assert.deepEqual(searchPersonas(), { items: personas.slice(0, 12), total: 10_000, page: 1, limit: 12 })
  assert.deepEqual(searchPersonas({ page: '2', limit: '6' }).items, personas.slice(6, 12))
  assert.deepEqual(searchPersonas({ page: '-1', limit: 'NaN' }), searchPersonas())
  assert.equal(searchPersonas({ limit: '99999' }).items.length, 100)
  assert.deepEqual(searchPersonas({ region: 'us', page: 21, limit: 100 }), {
    items: [], total: 2000, page: 21, limit: 100,
  })
})
