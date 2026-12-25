import test from 'node:test'
import assert from 'node:assert/strict'
import Stripe from 'stripe'
import { packWebhook } from '../server/pack-webhook.mjs'

const fake = prefix => prefix + crypto.randomUUID().replaceAll('-', '')
const config = {
  STRIPE_PACK_KEY: fake('rk_test_'), STRIPE_PACK_WEBHOOK_SECRET: fake('whsec_'),
  APP_ORIGIN: 'https://research.invalid',
}
const webhooks = new Stripe(config.STRIPE_PACK_KEY).webhooks
const received = { received: true }

function fixture(live = false) {
  const workspace = crypto.randomUUID(), order = crypto.randomUUID()
  const session = {
    object: 'checkout.session', id: fake('cs_'), mode: 'payment', payment_status: 'paid',
    client_reference_id: order, metadata: { project: 'onemillionpersona', workspace, order },
    livemode: live, customer_details: { name: 'Private customer' },
  }
  const event = { id: fake('evt_'), type: 'checkout.session.completed', livemode: live, data: { object: session } }
  const calls = []
  const env = {
    ...config, STRIPE_PACK_KEY: live ? fake('rk_' + 'live_') : config.STRIPE_PACK_KEY,
    SPACES: {
      getByName(id) {
        calls.push(id)
        return { wakePack(...args) { calls.push(args); return { pending: false } } }
      },
    },
  }
  async function send(value = event, signing = {}) {
    const payload = JSON.stringify(value, null, 2)
    const signature = webhooks.generateTestHeaderString({ payload, secret: config.STRIPE_PACK_WEBHOOK_SECRET, ...signing })
    return packWebhook(env, new TextEncoder().encode(payload), signature)
  }
  return { calls, env, event, session, workspace, order, send }
}

test('dedicated secret, exact bytes and timestamp are verified before any workspace lookup', async () => {
  const { env, calls, send, event } = fixture()
  const raw = JSON.stringify(event)
  const signature = webhooks.generateTestHeaderString({ payload: raw, secret: env.STRIPE_PACK_WEBHOOK_SECRET })
  assert.equal((await packWebhook(env, raw + ' ', signature)).status, 400)
  assert.equal((await packWebhook(env, raw, null)).status, 400)
  assert.equal((await send(event, { secret: fake('whsec_') })).status, 400)
  assert.equal((await send(event, { timestamp: Math.floor(Date.now() / 1000) - 600 })).status, 400)
  env.STRIPE_WEBHOOK_SECRET = env.STRIPE_PACK_WEBHOOK_SECRET
  delete env.STRIPE_PACK_WEBHOOK_SECRET
  assert.equal((await send()).status, 503)
  assert.deepEqual(calls, [])
})

test('only matching pack session notifications reach the workspace, passing four identifiers only', async () => {
  for (const live of [false, true]) {
    const { event, session, workspace, order, calls, send } = fixture(live)
    for (const type of ['checkout.session.completed', 'checkout.session.async_payment_succeeded']) {
      assert.deepEqual(await send({ ...event, type }), received)
      assert.deepEqual(calls.splice(0), [workspace, [workspace, order, session.id, live ? 'live' : 'test']])
    }
  }
})

test('foreign project, mode or malformed metadata is acknowledged without storage, logging or routing', async () => {
  const { event, session, calls, send } = fixture()
  assert.deepEqual(await send({ ...event, type: 'payment_intent.succeeded' }), received)
  assert.deepEqual(await send({ ...event, livemode: true }), received)
  for (const patch of [
    { metadata: null }, { metadata: { ...session.metadata, project: 'external' } },
    { metadata: { ...session.metadata, workspace: 'invalid' } },
    { metadata: { ...session.metadata, order: 'invalid' }, client_reference_id: 'invalid' },
    { mode: 'subscription' }, { livemode: true }, { object: 'payment_intent' },
    { client_reference_id: crypto.randomUUID() }, { id: '../bad' },
  ]) {
    assert.deepEqual(await send({ ...event, data: { object: { ...session, ...patch } } }), received)
  }
  assert.deepEqual(calls, [])
})

test('transient errors and inconsistent paid snapshots invite retry without leaking private details', async () => {
  const { env, send, session, event } = fixture()
  for (const wakePack of [
    () => { throw new Error('private information') },
    () => ({ status: 409, error: 'private information' }),
    () => ({ pending: true }),
  ]) {
    env.SPACES.getByName = () => ({ wakePack })
    const result = await send()
    assert.equal(result.status, 503)
    assert.doesNotMatch(result.error, /private/i)
  }
  session.payment_status = 'unpaid'
  assert.deepEqual(await send(), received)
  assert.equal((await send({ ...event, type: 'checkout.session.async_payment_succeeded' })).status, 503)
})
