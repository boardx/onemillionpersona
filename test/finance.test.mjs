import test from 'node:test'
import assert from 'node:assert/strict'
import { defaults, forecast } from '../public/finance.js'

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 0.00001, `${actual} ≠ ${expected}`)
}

test('base case charges acquisition on new workspaces, service on current actives', () => {
  const result = forecast()
  assert.deepEqual(result, forecast(defaults))
  assert.equal(result.arpu, 219)
  assert.equal(result.monthlyMargin, 185.24)
  assert.equal(result.months.length, 12)
  assert.equal(result.months[0].active, 35)
  close(result.months[1].active, 35 * 0.97 + 35)
  assert.equal(result.breakdown.acquisition, 105000)
  assert.equal(result.breakdown.fixed, 144000)
  close(result.breakdown.service, result.months.reduce((total, m) => total + m.active * 25, 0))
  close(result.breakdown.processing, result.revenue * 0.04)
  close(result.costs, Object.values(result.breakdown).reduce((a, b) => a + b))
  close(result.revenue, 536780.7179101458)
  close(result.profit, 205033.15153276437)
  close(result.gap, 794966.8484672357)
  close(result.profit, result.contributionPerNew * 35 * 12 - result.breakdown.fixed)
  close(result.profit, result.months.at(-1).cumulativeProfit)
  close(result.profit, result.months.reduce((total, m) => total + m.profit, 0))
  assert.equal(result.endingActive, result.months.at(-1).active)
})

test('the profit hurdle is the minimum flat monthly count, with both funnel stages rounded up', () => {
  const { requiredNew, requiredTrials, requiredVisitors } = forecast()
  assert.deepEqual([requiredNew, requiredTrials, requiredVisitors], [115, 1438, 28760])
  for (const [conditions, count] of [
    [{}, 115],
    [{ churnPct: 6 }, 132],
    [{ teamPct: 10 }, 151],
    [{ cac: 450 }, 152],
    [{ churnPct: 6, teamPct: 10, cac: 450 }, 274],
  ]) {
    const atTarget = forecast({ ...conditions, newPaid: count })
    const justBelow = forecast({ ...conditions, newPaid: count - 1 })
    assert.equal(atTarget.requiredNew, count)
    assert.equal(justBelow.requiredNew, count)
    assert.ok(atTarget.profit >= 1_000_000)
    assert.equal(atTarget.gap, 0)
    assert.ok(justBelow.profit < 1_000_000)
  }
})

test('zero acquisition, constant retention and extreme churn have defined outcomes', () => {
  const none = forecast({ newPaid: 0 })
  assert.equal(none.profit, -144000)
  assert.equal(none.requiredNew, 115)
  const allPro = forecast({ teamPct: 0, churnPct: 0, newPaid: 1 })
  assert.equal(allPro.arpu, 149)
  assert.equal(allPro.endingActive, 12)
  assert.equal(allPro.revenue, 149 * 78)
  const allTeam = forecast({ teamPct: 100, churnPct: 100, newPaid: '1' })
  assert.equal(allTeam.arpu, 499)
  assert.equal(allTeam.endingActive, 1)
  assert.equal(allTeam.revenue, 499 * 12)
})

test('bad unit economics and zero conversion never imply a feasible traffic target', () => {
  for (const options of [{ cac: 5000 }, { serviceCost: 185.24 }, { processingPct: 100 }]) {
    const { requiredNew, requiredTrials, requiredVisitors } = forecast(options)
    assert.deepEqual([requiredNew, requiredTrials, requiredVisitors], [null, null, null])
  }
  assert.equal(forecast({ trialPct: 0 }).requiredVisitors, null)
  assert.equal(forecast({ paidPct: 0 }).requiredTrials, null)
  assert.equal(forecast({ paidPct: 0 }).requiredVisitors, null)
})

test('reject invalid inputs instead of reporting fictitious profits', () => {
  for (const options of [
    { newPaid: 1.1 }, { newPaid: '' }, { serviceCost: -1 }, { churnPct: 101 },
    { trialPct: -0.1 }, { paidPct: NaN }, { processingPct: null }, { cac: Infinity },
  ]) {
    assert.throws(() => forecast(options), RangeError)
  }
})
