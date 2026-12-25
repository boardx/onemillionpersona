import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { build } from 'esbuild'
import { Miniflare, Response, convertV4MiniflareOptions } from 'miniflare'
import Stripe from 'stripe'

// Real Worker, local SQLite, generated signatures. No credentials from the
// host, persisted development data or external network connections.
const config = JSON.parse(await readFile(new URL('../wrangler.jsonc', import.meta.url), 'utf8'))
const { outputFiles } = await build({
  entryPoints: [config.main], bundle: true, format: 'esm', write: false,
  conditions: ['workerd', 'worker'], external: ['cloudflare:*', 'node:*'],
})
const key = 'rk_test_' + crypto.randomUUID().replaceAll('-', '')
const secret = 'whsec_' + crypto.randomUUID().replaceAll('-', '')
const webhooks = new Stripe(key).webhooks
const attempts = [], sessions = []
let lookups = 0
const mf = new Miniflare(convertV4MiniflareOptions({
  ip: '127.0.0.1', port: 0, cf: false, modules: true, script: outputFiles[0].text,
  compatibilityDate: config.compatibility_date, compatibilityFlags: config.compatibility_flags,
  durableObjects: Object.fromEntries(config.durable_objects.bindings.map(binding => [
    binding.name, { className: binding.class_name, useSQLite: true },
  ])),
  ratelimits: Object.fromEntries(config.ratelimits.map(({ name, ...rule }) => [name, rule])),
  bindings: { APP_ORIGIN: 'https://test.invalid', STRIPE_PACK_KEY: key, STRIPE_PACK_WEBHOOK_SECRET: secret },
  async outboundService(req) {
    const { origin, pathname } = new URL(req.url)
    assert.equal(origin, 'https://api.stripe.com')
    if (req.method === 'POST' && pathname === '/v1/checkout/sessions') {
      const form = new URLSearchParams(await req.text())
      const order = form.get('metadata[order]')
      const workspace = form.get('metadata[workspace]')
      attempts.push({ order, expiry: Number(form.get('expires_at')) })
      // A rejected creation never returned a URL. Its next retry must eventually
      // use a new idempotency key and new expiry instead of replaying the 400.
      if (attempts.length < 3) return Response.json({ error: { type: 'invalid_request_error' } }, { status: 400 })
      const id = 'cs_test_' + (sessions.length + 1)
      const row = {
        object: 'checkout.session', id, url: 'https://checkout.stripe.com/c/pay/' + id,
        mode: 'payment', livemode: false, currency: 'usd', amount_total: 1900,
        status: 'complete', payment_status: 'unpaid', client_reference_id: order,
        metadata: { project: form.get('metadata[project]'), workspace, order },
      }
      sessions.push(row)
      return Response.json(row)
    }
    const row = sessions.find(item => pathname === '/v1/checkout/sessions/' + item.id)
    assert.ok(row && req.method === 'GET')
    lookups++
    return Response.json(row)
  },
}))

let cookie = ''
async function post(path, status = 200) {
  const result = await mf.dispatchFetch('https://test.invalid/api/' + path, {
    method: 'POST', body: '{}', headers: { cookie, 'content-type': 'application/json', 'x-persona-app': '1' },
  })
  assert.equal(result.status, status)
  if (result.headers.has('set-cookie')) cookie = result.headers.get('set-cookie').split(';')[0]
  return result.json()
}

async function notify(session, type = 'checkout.session.completed', tampered = false) {
  const payload = JSON.stringify({ id: 'evt_checkout', livemode: false, type, data: { object: session } }, null, 2)
  const signature = webhooks.generateTestHeaderString({ payload, secret })
  const response = await mf.dispatchFetch('https://test.invalid/api/pack/webhook', {
    method: 'POST', body: payload + (tampered ? ' ' : ''), headers: { 'stripe-signature': signature },
  })
  if (response.ok) assert.deepEqual(await response.json(), { received: true })
  return response.status
}

try {
  await post('start')
  await post('backup')
  await post('pack/start', 502)
  await post('pack/start', 502)
  assert.deepEqual(attempts[0], attempts[1])
  await new Promise(resolve => setTimeout(resolve, 11_100))
  await post('pack/start')
  assert.notEqual(attempts[0].order, attempts[2].order)
  assert.ok(attempts[2].expiry > attempts[0].expiry + 10)

  const session = sessions[0]
  assert.equal(await notify(session, undefined, true), 400)
  assert.equal(await notify({ ...session, id: 'cs_test_mismatch' }), 200)
  const other = crypto.randomUUID()
  assert.equal(await notify({ ...session, client_reference_id: other, metadata: { ...session.metadata, order: other } }), 200)
  assert.equal(await notify({ ...session, metadata: { ...session.metadata, project: 'external' } }), 200)
  assert.equal(lookups, 0)

  // First completion is unpaid. Even a signed paid snapshot cannot bypass
  // a fresh provider lookup or turn a mismatched payment into a credit.
  assert.equal(await notify(session), 200)
  assert.equal(await notify({ ...session, payment_status: 'paid' }), 503)
  assert.equal(lookups, 2)
  assert.equal((await post('start')).credits, 0)
  Object.assign(session, { payment_status: 'paid', amount_total: 1 })
  assert.equal(await notify({ ...session, amount_total: 1900 }), 503)
  assert.equal((await post('start')).credits, 0)
  session.amount_total = 1900
  const asyncPaid = 'checkout.session.async_payment_succeeded'
  const race = await Promise.all([notify(session, asyncPaid), notify(session, asyncPaid)])
  assert.ok(race.includes(200) && race.every(status => [200, 503].includes(status)))
  const charged = await post('start')
  assert.equal(charged.credits, 20)
  assert.equal(charged.pending, false)
  const settledLookups = lookups
  assert.equal(await notify(session), 200)
  await post('pack/start')
  assert.equal(await notify(session, asyncPaid), 200)
  assert.equal(lookups, settledLookups)
  assert.equal((await post('start')).pending, true)
  sessions[1].payment_status = 'paid'
  assert.equal(await notify(sessions[1]), 200)
  assert.deepEqual(await post('pack/refresh'), { paid: false, balance: 40 })
  assert.equal(lookups, settledLookups + 1)
  console.log('Pack webhook passed: stale checkout, signature, matching, provider recheck, delayed payment and replay.')
} finally {
  await mf.dispose()
}
