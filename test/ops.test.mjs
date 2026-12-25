import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { initOps } from '../server/ops.mjs'

const day = 86_400_000
const baseline = ['price', 'purchase', 'onboarding']
function fixture(t) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec(`CREATE TABLE studies (id TEXT PRIMARY KEY, workspace TEXT, template TEXT,
    rating INTEGER, created INTEGER, status TEXT)`)
  const sample = {
    gender: '女', country: '中国', city: '成都', region: 'cn', occupation: '设计师',
    age: 28, bio: '骑车上班', budget: '100 元/月', quote: '不想迟到',
    tags: ['都市白领'], goals: ['准时'], pains: ['堵车'], behaviors: ['骑车'],
  }
  const personas = Array.from({ length: 10_000 }, (_, i) => ({ ...sample, id: 'P' + i, name: '样例' + i }))
  let at = Date.UTC(2026, 1, 1, 23, 59)
  const now = () => at
  const advance = ms => { at += ms }
  const restart = () => initOps(db, personas, { now })
  const ops = restart()
  const order = () => ops.templates().map(p => p.id)
  let id = 0
  const insert = db.prepare('INSERT INTO studies VALUES (?, ?, ?, ?, ?, ?)')
  function rate(template, count, positive, options = {}) {
    for (let i = 0; i < count; i++) {
      insert.run(String(++id), options.workspace ?? 'secret-workspace-' + i, template, i < positive ? 1 : -1,
        options.created ?? now(), options.status ?? 'done')
    }
  }
  return { ops, restart, now, advance, order, rate, personas }
}

test('initial state, daily UTC boundary, restarts, forced rerun and log retention', t => {
  const { ops, restart, order, now, advance } = fixture(t)
  assert.deepEqual(order(), baseline)
  assert.deepEqual(ops.snapshot().logs, [])
  assert.equal(ops.tick(), true)
  const initial = ops.snapshot()
  assert.equal(initial.lastRun, now())
  assert.equal(initial.audit.ok, true)
  assert.equal(initial.logs.length, 3)
  assert.equal(restart().tick(), false)
  advance(1)
  assert.equal(ops.tick(true), true)
  assert.equal(ops.snapshot().logs.length, 3)
  advance(60_000)
  assert.equal(ops.tick(), true)
  assert.equal(ops.snapshot().logs.length, 6)
  advance(91 * day)
  ops.tick()
  assert.equal(ops.snapshot().logs.length, 3)
  ops.templates()[0].title = 'modified'
  assert.equal(ops.templates()[0].title, '付费意愿')
})

test('only latest valid vote per workspace and template counts, summaries never expose workspace IDs', t => {
  const { ops, rate, now, order } = fixture(t)
  rate('price', 12, 6)
  rate('purchase', 300, 300, { workspace: 'repeat', created: now() - 100 })
  rate('purchase', 1, 0, { workspace: 'repeat' })
  rate('purchase', 10, 10)
  rate('purchase', 1, 1, { workspace: '  ' })
  rate('onboarding', 16, 16, { created: now() - 30 * day })
  rate('onboarding', 16, 16, { created: now() + 1 })
  rate('onboarding', 16, 16, { status: 'running' })
  rate('onboarding', 16, 16, { status: 'failed' })
  rate(null, 16, 16)
  ops.tick()
  const snapshot = ops.snapshot()
  assert.deepEqual(snapshot.ranking.map(r => [r.id, r.votes, r.positive]),
    [['price', 12, 6], ['purchase', 11, 10], ['onboarding', 0, 0]])
  assert.deepEqual(order(), baseline)
  assert.doesNotMatch(JSON.stringify(snapshot), /secret-workspace|repeat/)
})

test('promotes on enough support, resists noise, retreats on poor ratings and expired evidence', t => {
  const { ops, rate, restart, advance, order } = fixture(t)
  rate('purchase', 12, 12)
  ops.tick()
  assert.deepEqual(order(), baseline)
  advance(day)
  rate('price', 12, 6)
  ops.tick()
  assert.equal(restart().templates()[0].id, 'purchase')
  advance(day)
  rate('purchase', 12, 8) // 62.5% after smoothing, enough for retention only.
  ops.tick()
  assert.equal(order()[0], 'purchase')
  advance(day)
  rate('purchase', 12, 6)
  ops.tick()
  assert.deepEqual(order(), baseline)
  advance(day)
  rate('onboarding', 12, 12)
  ops.tick()
  assert.equal(order()[0], 'onboarding')
  advance(30 * day)
  ops.tick()
  assert.deepEqual(order(), baseline)
})

test('missing or duplicate data pauses optimization and restores the baseline', t => {
  const { ops, rate, personas, order } = fixture(t)
  rate('price', 12, 6)
  rate('purchase', 12, 12)
  ops.tick()
  assert.equal(order()[0], 'purchase')
  personas[1] = { ...personas[0], id: personas[1].id }
  personas[2].id = personas[0].id
  personas[3].id = ' '
  personas[4].age = 15
  personas[5].goals = []
  personas.pop()
  ops.tick(true)
  assert.deepEqual(order(), baseline)
  assert.equal(ops.snapshot().paused, true)
  assert.deepEqual(ops.snapshot().audit, {
    total: 9999, duplicateIds: 1, missingIds: 1, incomplete: 2, duplicateProfiles: 1, ok: false,
  })
})
