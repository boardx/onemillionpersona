// Scenario inputs, not observed demand. Dollar values are USD; 3 means 3%.
export const defaults = Object.freeze({
  newPaid: 35,
  teamPct: 20,
  churnPct: 3,
  processingPct: 4,
  serviceCost: 25,
  cac: 250,
  fixedMonthly: 12_000,
  trialPct: 5,
  paidPct: 8,
})

const target = 1_000_000

function readInputs(inputs) {
  const values = {}
  for (const [key, fallback] of Object.entries(defaults)) {
    const raw = inputs[key] === undefined ? fallback : inputs[key]
    const value = typeof raw === 'string' && raw.trim() ? Number(raw) : raw
    if (!Number.isFinite(value) || value < 0 ||
        (key.endsWith('Pct') && value > 100) ||
        (key === 'newPaid' && !Number.isSafeInteger(value))) {
      throw new RangeError(`无效的测算参数 ${key}`)
    }
    values[key] = value
  }
  return values
}

// Work back through both stages. Round each stage up to a whole workspace or visitor.
function upstreamCount(count, ratePct) {
  if (count === null || ratePct === 0) return null
  const result = Math.ceil(count * 100 / ratePct)
  return Number.isSafeInteger(result) ? result : null
}

export function forecast(inputs = {}) {
  const { newPaid, teamPct, churnPct, processingPct, serviceCost, cac, fixedMonthly, trialPct, paidPct } = readInputs(inputs)
  const arpu = (149 * (100 - teamPct) + 499 * teamPct) / 100
  const monthlyMargin = arpu * (100 - processingPct) / 100 - serviceCost
  const retention = 1 - churnPct / 100
  const months = []
  const breakdown = { processing: 0, service: 0, acquisition: 0, fixed: 0 }
  let revenue = 0
  let costs = 0
  let activePerNew = 0
  let subscriberMonthsPerNew = 0

  for (let month = 1; month <= 12; month++) {
    // Start with zero subscribers. Renewals happen before new customers pay for a full month.
    // Keep a unit cohort even when newPaid=0 so we can still compute the target.
    activePerNew = activePerNew * retention + 1
    subscriberMonthsPerNew += activePerNew
    const active = activePerNew * newPaid
    const sales = active * arpu
    const processing = sales * processingPct / 100
    const service = active * serviceCost
    const acquisition = newPaid * cac
    const expenses = processing + service + acquisition + fixedMonthly
    breakdown.processing += processing
    breakdown.service += service
    breakdown.acquisition += acquisition
    breakdown.fixed += fixedMonthly
    revenue += sales
    costs += expenses
    months.push({ month, active, revenue: sales, costs: expenses, profit: sales - expenses, cumulativeProfit: revenue - costs })
  }

  const profit = revenue - costs
  if (!Number.isFinite(profit)) throw new RangeError('测算结果超出数值范围')
  // One additional sign-up each month means 12 new customers with different time left in year one.
  const annualContribution = subscriberMonthsPerNew * monthlyMargin - 12 * cac
  const hurdle = Math.ceil((target + breakdown.fixed) / annualContribution)
  const requiredNew = annualContribution > 0 && Number.isSafeInteger(hurdle) ? hurdle : null
  const requiredTrials = upstreamCount(requiredNew, paidPct)
  const requiredVisitors = upstreamCount(requiredTrials, trialPct)
  return {
    months, revenue, costs, breakdown, profit, target, gap: Math.max(0, target - profit),
    requiredNew, requiredTrials, requiredVisitors, arpu, endingActive: months[11].active,
    monthlyMargin, contributionPerNew: annualContribution / 12,
  }
}
