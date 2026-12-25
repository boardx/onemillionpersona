import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import Stripe from 'stripe'
import { initBilling } from '../server/billing.mjs'

// Only the SDK's local signing / verification helpers are real. All network calls are mocked.
const webhooks = new Stripe('sk_test_offline').webhooks
const env = {
  APP_ORIGIN: 'https://research.example', STRIPE_SECRET_KEY: 'sk_test_offline',
  STRIPE_WEBHOOK_SECRET: 'whsec_offline', STRIPE_PRICE_PRO: 'price_pro', STRIPE_PRICE_TEAM: 'price_team',
}
const price = (plan = 'pro') => ({
  id: 'price_' + plan, active: true, currency: 'usd', unit_amount: plan === 'pro' ? 14900 : 49900,
  recurring: { interval: 'month', interval_count: 1, usage_type: 'licensed' },
})

function fixture(t, live = false) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const subs = []
  const refunds = []
  const sessions = []
  const charge = {
    id: 'ch_1', customer: 'cus_1', currency: 'usd', status: 'succeeded',
    paid: true, amount_captured: 14900, amount_refunded: 0,
  }
  let customerCount = 0
  const client = {
    webhooks,
    prices: { retrieve: async id => price(id.slice(6)) },
    customers: { create: async () => ({ id: 'cus_' + ++customerCount }) },
    subscriptions: { list: async ({ customer }) => ({ data: subs.filter(s => s.customer === customer) }) },
    checkout: { sessions: {
      list: async ({ customer }) => ({ data: sessions.filter(s => s.customer === customer && !s.expired) }),
      create: async opts => {
        const session = { ...opts, id: sessions.length, url: 'https://checkout.stripe.com/' + sessions.length }
        sessions.push(session)
        return session
      },
      expire: async id => { sessions[id].expired = true },
    } },
    billingPortal: { sessions: { create: async ({ customer, return_url }) => {
      assert.equal(return_url, env.APP_ORIGIN + '/?billing=portal')
      return { url: 'https://billing.stripe.com/' + customer }
    } } },
    charges: { retrieve: async () => charge },
    refunds: { list: () => refunds },
  }
  const billing = initBilling(db, {
    env: { ...env, STRIPE_SECRET_KEY: live ? 'sk_live_offline' : 'sk_test_offline' }, client,
  })
  function send(id, type, object = { customer: 'cus_1' }, livemode = live) {
    const payload = JSON.stringify({ id, type, livemode, data: { object } })
    const header = webhooks.generateTestHeaderString({ payload, secret: env.STRIPE_WEBHOOK_SECRET })
    return billing.webhook(Buffer.from(payload), header)
  }
  function subscribe() {
    const sub = {
      customer: 'cus_1', status: 'active', latest_invoice: { status: 'paid' },
      items: { data: [{ price: price(), current_period_end: Math.floor(Date.now() / 1000) + 3600, quantity: 1 }] },
    }
    subs.push(sub)
    return sub
  }
  return { billing, db, sessions, client, send, charge, refunds, subscribe, subs }
}

test('incomplete configuration and insecure live return URLs disable billing', async t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  for (const config of [{}, { ...env, STRIPE_WEBHOOK_SECRET: '' }, { ...env, APP_ORIGIN: 'http://evil.invalid' },
    { ...env, APP_ORIGIN: 'http://localhost', STRIPE_SECRET_KEY: 'sk_live_offline' },
    { ...env, STRIPE_PRICE_TEAM: env.STRIPE_PRICE_PRO }]) {
    const billing = initBilling(db, { env: config })
    assert.equal(billing.status('w').enabled, false)
    assert.equal(billing.status('w').plan, 'free')
    await assert.rejects(billing.checkout('w', 'pro'), { status: 503 })
    await assert.rejects(billing.portal('w'), { status: 503 })
    await assert.rejects(billing.webhook(Buffer.from(''), ''), { status: 503 })
  }
})

test('server-owned prices, redirects and customer bindings prevent fake upgrades and duplicate checkout', async t => {
  const { billing, sessions, client, subscribe } = fixture(t)
  await assert.rejects(billing.checkout('w', '__proto__'), { status: 400 })
  const [one, two] = await Promise.all([billing.checkout('w', 'pro'), billing.checkout('w', 'pro')])
  assert.equal(one, two)
  assert.equal(sessions.length, 1)
  assert.deepEqual(sessions[0].allowed_payment_method_types, ['card'])
  assert.equal('payment_method_types' in sessions[0], false)
  assert.equal(sessions[0].success_url, env.APP_ORIGIN + '/?billing=success')
  assert.equal(sessions[0].cancel_url, env.APP_ORIGIN + '/?billing=cancel')
  assert.deepEqual(sessions[0].line_items, [{ price: 'price_pro', quantity: 1 }])
  assert.equal(billing.status('w').plan, 'free')
  assert.equal(await billing.portal('w'), 'https://billing.stripe.com/cus_1')
  await assert.rejects(billing.portal('other'), { status: 404 })
  await billing.checkout('w', 'team')
  assert.equal(sessions[0].expired, true)
  assert.deepEqual(sessions[1].line_items, [{ price: 'price_team', quantity: 1 }])
  subscribe()
  await assert.rejects(billing.checkout('w', 'team'), { status: 409 })
  client.prices.retrieve = async () => ({ ...price(), currency: 'eur' })
  await assert.rejects(billing.checkout('other', 'pro'), { status: 503 })
})

test('webhooks authenticate payloads, environment and owner, and apply only the current paid entitlement', async t => {
  const { billing, db, send, subscribe, subs } = fixture(t)
  await billing.checkout('w', 'pro')
  const sub = subscribe()
  await assert.rejects(billing.webhook(Buffer.from('{}'), 'invalid'), { status: 400 })
  await assert.rejects(send('invalid', 'invoice.paid', undefined, true), { status: 400 })
  await send('foreign', 'invoice.paid', { customer: 'cus_external', metadata: { workspace: 'w' } })
  assert.equal(billing.status('w').plan, 'free')
  sub.latest_invoice.status = 'open'
  await send('new', 'customer.subscription.created')
  assert.equal(billing.status('w').plan, 'free')
  sub.latest_invoice.status = 'paid'
  await Promise.all([send('paid', 'invoice.paid'), send('paid', 'invoice.paid')])
  assert.equal(billing.status('w').plan, 'pro')
  assert.equal(billing.status('other').plan, 'free')
  assert.equal(billing.metrics().activePro, 0)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM billing_events').get().n, 2)
  sub.items.data[0].price = price('team')
  await send('upgrade', 'customer.subscription.updated')
  assert.equal(billing.status('w').plan, 'team')
  sub.status = 'past_due'
  await send('failed', 'invoice.payment_failed')
  assert.equal(billing.status('w').plan, 'free')
  sub.status = 'active'
  sub.items.data[0].current_period_end = 1
  await send('expired', 'customer.subscription.updated')
  assert.equal(billing.status('w').plan, 'free')
  subs.length = 0
  await send('deleted', 'customer.subscription.deleted')
  await send('stale', 'customer.subscription.updated', { ...sub, status: 'active' })
  assert.equal(billing.status('w').plan, 'free')
  assert.equal(billing.status('w').subscriptionStatus, 'canceled')
})

test('provider errors are retryable without retaining events or disclosing secrets', async t => {
  const { billing, send, client, subscribe } = fixture(t)
  await billing.checkout('w', 'pro')
  subscribe()
  const listing = client.subscriptions.list
  client.subscriptions.list = async () => { throw new Error('private details') }
  await assert.rejects(send('retry', 'invoice.paid'), err => err.status === 502 && !err.message.includes('private'))
  client.subscriptions.list = listing
  await send('retry', 'invoice.paid')
  assert.equal(billing.status('w').plan, 'pro')
})

test('Worker webhook supports ArrayBuffer + async Web Crypto and uses DO transactionSync', async t => {
  const { db, client, subscribe } = fixture(t)
  let writes = 0
  const adapter = {
    exec(sql) {
      assert.doesNotMatch(sql, /\b(BEGIN|COMMIT|ROLLBACK)\b/)
      return db.exec(sql)
    },
    prepare(sql) { return db.prepare(sql) },
    transactionSync(fn) {
      writes++
      assert.equal(fn(), undefined)
    },
  }
  const billing = initBilling(adapter, { env, client })
  await billing.checkout('w', 'team')
  subscribe()
  const payload = JSON.stringify({ id: 'evt', type: 'invoice.paid', livemode: false, data: { object: { customer: 'cus_1' } } })
  const header = webhooks.generateTestHeaderString({ payload, secret: env.STRIPE_WEBHOOK_SECRET })
  const buffer = new TextEncoder().encode(payload).buffer
  await billing.webhook(buffer, header)
  await billing.webhook(buffer, header)
  assert.equal(writes, 1)
  assert.equal(billing.status('w').plan, 'pro')
  const realSdk = initBilling(adapter, { env })
  await realSdk.webhook(buffer, header) // Duplicate requires no network.
  await assert.rejects(realSdk.webhook(new Uint8Array([1]), header), { statusCode: 400 })
})

test('metrics isolate live USD, use captured amounts and settled refunds, and tolerate reordering', async t => {
  for (const live of [false, true]) {
    const { billing, send, subscribe, charge, refunds } = fixture(t, live)
    await billing.checkout('w', 'pro')
    subscribe()
    await send('sub', 'invoice.paid')
    charge.amount_refunded = 1905
    refunds.push({ status: 'succeeded', amount: 1500 }, { status: 'pending', amount: 405 })
    await send('refundFirst', 'charge.refunded', charge)
    await send('late', 'charge.succeeded', { ...charge, amount_refunded: 0 })
    await send('late', 'charge.succeeded', charge)
    assert.equal(billing.metrics().refundsUsd, live ? 15 : 0)
    refunds[1].status = 'succeeded'
    await send('settled', 'refund.updated', { charge: charge.id })
    assert.deepEqual(billing.metrics(), {
      activePro: live ? 1 : 0, activeTeam: 0, grossUsd: live ? 149 : 0, refundsUsd: live ? 19.05 : 0,
    })
  }
})
