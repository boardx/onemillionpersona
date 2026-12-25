import test from 'node:test'
import assert from 'node:assert/strict'
import { initPacks } from '../server/packs.mjs'

const env = { STRIPE_PACK_KEY: 'rk_test_offline', APP_ORIGIN: 'http://localhost:8787' }
const workspace = 'workspace-1'
const order = 'order-23'
const id = 'cs_test_12'
const url = 'https://checkout.stripe.com/c/pay/example'
const metadata = { project: 'onemillionpersona', workspace, order }
const record = { id, url, metadata, client_reference_id: order, mode: 'payment', livemode: false,
  amount_total: 1900, currency: 'usd', payment_status: 'unpaid', status: 'open' }

// Only the two methods that the restricted key needs are available.
function setup(config = env) {
  const calls = []
  const session = structuredClone(record)
  const sessions = {
    async create(params, options) { calls.push({ params, options }); return session },
    async retrieve(key) { assert.equal(key, id); return session },
  }
  const packs = initPacks(config, { checkout: { sessions } })
  return { packs, sessions, calls, session }
}

test('requires a restricted key and a trusted origin, and fails closed without configuration', async () => {
  for (const config of [{}, { ...env, STRIPE_PACK_KEY: 'sk_test_offline' }, { ...env, STRIPE_PACK_KEY: 'pk_test_offline' },
    { ...env, STRIPE_PACK_KEY: 'rk_live_offline' }, { ...env, APP_ORIGIN: 'http://example.org' },
    { ...env, APP_ORIGIN: 'https://a:b@example.org' }, { ...env, APP_ORIGIN: 'https://example.org/untrusted' }]) {
    const { packs } = setup(config)
    assert.equal(packs.enabled, false)
    assert.equal(packs.mode, 'off')
    await assert.rejects(packs.create(workspace, order), { status: 503 })
    await assert.rejects(packs.check(workspace, order, id), { status: 503 })
  }
  assert.equal(initPacks(env).mode, 'test') // Initializes the real SDK without a request.
})

test('one fixed $19 card payment with stable retry body, restricted redirects and no subscription', async () => {
  const { packs, calls } = setup()
  const time = Math.ceil(Date.now() / 1000)
  assert.deepEqual(await packs.create(workspace, order, time), { id, url })
  await packs.create(workspace, order, time)
  assert.deepEqual(calls[0], calls[1])
  assert.equal(calls[0].options.idempotencyKey, 'onemillionpersona-pack-' + order)
  assert.deepEqual(calls[0].params, {
    mode: 'payment', currency: 'usd', allowed_payment_method_types: ['card'], adaptive_pricing: { enabled: false },
    integration_identifier: 'wanxiang_pack_jdmhjayr',
    line_items: [{ quantity: 1, price_data: { currency: 'usd', unit_amount: 1900, product_data: { name: '万象用户研究 · 20 轮研究次数包' } } }],
    metadata, client_reference_id: order, expires_at: time + 1810,
    success_url: env.APP_ORIGIN + '/?billing=pack', cancel_url: env.APP_ORIGIN + '/?billing=cancel',
  })
  await packs.create(workspace, time + '_abc')
  assert.equal(calls[2].params.expires_at, time + 1810)
  assert.notEqual(calls[2].options.idempotencyKey, calls[0].options.idempotencyKey)
})

test('only a complete and paid session is eligible for credit, including in live mode', async () => {
  for (const live of [false, true]) {
    const config = live ? { STRIPE_PACK_KEY: 'rk_live_offline', APP_ORIGIN: 'https://research.example' } : env
    const { packs, session } = setup(config)
    session.livemode = live
    const check = () => packs.check(workspace, order, id)
    assert.deepEqual(await check(), { status: 'open', url })
    session.status = 'expired'
    assert.deepEqual(await check(), { status: 'expired' })
    session.status = 'complete'
    assert.deepEqual(await check(), { status: 'open' })
    session.payment_status = 'paid'
    assert.deepEqual(await check(), { status: 'paid' })
    session.status = 'open'
    assert.notEqual((await check()).status, 'paid')
  }
})

test('prevents reusing payment across workspaces, order IDs, environments, currencies and projects', async () => {
  for (const mismatch of [{ id: 'cs_other' }, { mode: 'subscription' }, { amount_total: 1899 }, { currency: 'eur' },
    { livemode: true }, { client_reference_id: 'old' }, { metadata: null }, { metadata: { ...metadata, order: 'wrong' } },
    { metadata: { ...metadata, workspace: 'other' } }, { metadata: { ...metadata, project: 'other' } }]) {
    const { packs, session } = setup()
    Object.assign(session, { status: 'complete', payment_status: 'paid' }, mismatch)
    await assert.rejects(packs.check(workspace, order, id), { statusCode: 409 })
  }
})

test('rejects bad references, filters non-Stripe URLs and never exposes provider errors', async () => {
  const { packs, sessions, session } = setup()
  await assert.rejects(packs.create(workspace, ''), { status: 400 })
  await assert.rejects(packs.check(workspace, order, 'cs_bad/path'), { status: 400 })
  session.url = 'https://checkout.stripe.com.example.org/pay'
  await assert.rejects(packs.create(workspace, order), { status: 502 })
  assert.deepEqual(await packs.check(workspace, order, id), { status: 'open' })
  sessions.create = sessions.retrieve = async () => { throw new Error('private bank data') }
  const hidden = error => error.statusCode === 502 && !error.message.includes('private')
  await assert.rejects(packs.create(workspace, order), hidden)
  await assert.rejects(packs.check(workspace, order, id), hidden)
})
