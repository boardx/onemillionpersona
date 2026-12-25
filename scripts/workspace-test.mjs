import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { build } from 'esbuild'
import { Miniflare, Response, convertV4MiniflareOptions } from 'miniflare'
import { primaryOrigin, previousHost } from '../server/domain.mjs'

// Exercise the production API and all three Durable Object bindings together.
// Use fresh temporary storage, no .dev.vars, no network egress, and a random loopback port.
const config = JSON.parse(await readFile(new URL('../wrangler.jsonc', import.meta.url), 'utf8'))
const { outputFiles } = await build({
  entryPoints: [config.main], bundle: true, format: 'esm', write: false,
  conditions: ['workerd', 'worker'], external: ['cloudflare:*', 'node:*'],
})
const options = {
  ip: '127.0.0.1', port: 0, cf: false, modules: true, script: outputFiles[0].text,
  compatibilityDate: config.compatibility_date, compatibilityFlags: config.compatibility_flags,
  durableObjects: Object.fromEntries(config.durable_objects.bindings.map(binding => [
    binding.name, { className: binding.class_name, useSQLite: true },
  ])),
  ratelimits: Object.fromEntries(config.ratelimits.map(({ name, ...rule }) => [name, rule])),
  outboundService: () => { throw new Error('Unexpected outbound request') },
}
const mf = new Miniflare(convertV4MiniflareOptions(options))

function client(site = 'https://test.invalid') {
  let cookie = ''
  return async (path, body, status = 200) => {
    const post = body !== undefined
    const headers = post ? { 'content-type': 'application/json', 'x-persona-app': '1' } : {}
    if (cookie) headers.cookie = cookie
    const res = await mf.dispatchFetch(site + '/api/' + path, {
      method: post ? 'POST' : 'GET', headers, body: post ? JSON.stringify(body) : undefined,
    })
    const data = await res.json()
    assert.ok([].concat(status).includes(res.status), path + ' returned ' + res.status + ' instead of ' + status)
    if (res.status !== 200) assert.ok(data.error)
    const set = res.headers.get('set-cookie')
    if (set) {
      assert.match(set, /HttpOnly/i)
      assert.match(set, /SameSite=Lax/i)
      cookie = set.includes('Max-Age=0') ? '' : set.split(';')[0]
    }
    return data
  }
}

try {
  const alice = client(), bob = client(), tablet = client()
  const start = await alice('start', {})
  assert.equal(start.billing.plan, 'free')
  assert.equal(start.billing.enabled, false)
  assert.equal(start.model, false)
  assert.equal(start.used, 0)
  assert.equal(start.credits, 0)
  assert.equal(start.pending, false)
  assert.equal(start.backedUp, false)
  assert.equal(start.ops.ok, true)
  await alice('owner', undefined, 403)
  await bob('start', {})

  const ids = ['CN-0001', 'CN-0002', 'CN-0003', 'CN-0004']
  const question = '每月 39 元的 AI 会议助手，你会在什么场景下付费？'
  const draft = { ids, question, context: '讨论刚开始使用的会议助手' }
  assert.deepEqual((await alice('favorite', { id: ids[0] })).favorites, [ids[0]])
  await alice('favorite', { id: 'missing' }, 400)
  await alice('studies', { ...draft, ids: [ids[0], ids[0]] }, 400)
  await alice('studies', { ...draft, question: 'a'.repeat(501) }, 400)
  // A client-supplied plan, including an unsupported tier, never raises server-side limits.
  for (const plan of ['team', 'enterprise']) {
    await alice('studies', { ...draft, plan, ids: [...ids, 'CN-0005'] }, 402)
  }
  const first = await alice('studies', draft)
  const { id } = first
  const path = 'studies/' + id
  assert.equal(first.template, 'price')
  assert.equal(first.rounds.length, 1)
  const report = first.rounds[0]
  assert.equal(report.mode, 'local')
  assert.equal(report.question, question)
  assert.ok(report.summary && report.themes.length && report.actions.length && report.limitations.length)
  assert.deepEqual(report.responses.map(r => r.id), ids)
  assert.deepEqual(await alice(path), first)
  await bob(path, undefined, 404)
  await bob(path, { notes: '其他工作区' }, 404)
  await bob(path + '/remove', {}, 404)
  await alice(path, { rating: 2 }, 400)
  await alice(path, { rating: 1, notes: '下轮要验证导出流程' })
  await alice('studies', { id, question: '另选一个人', ids: ['CN-0005'] }, 409)
  const follow = await alice('studies', { id, question: '如果降到每月 15 元呢？' })
  assert.equal(follow.rounds.length, 2)
  assert.equal(follow.rating, 1)
  assert.equal(follow.notes, '下轮要验证导出流程')
  assert.deepEqual(follow.ids, ids)
  assert.equal(follow.context, draft.context)
  assert.equal(follow.question, question)
  assert.equal(follow.template, 'price')

  const { key } = await alice('backup', {})
  await tablet('restore', { key })
  assert.deepEqual(await tablet(path), follow)
  assert.equal((await tablet('start', {})).backedUp, true)
  const sessions = [alice, tablet]
  const rotations = await Promise.all(sessions.map(actor => actor('backup', {}, [200, 401])))
  assert.equal(rotations.filter(item => item.key).length, 1)
  const rotated = rotations.find(item => item.key)
  const stale = sessions[rotations.findIndex(item => item.error)]
  assert.ok(rotated.key !== key)
  await stale(path, undefined, 401)
  await stale('restore', { key }, 401)
  await stale('restore', { key: rotated.key })
  await stale('logout', {})
  await stale(path, undefined, 401)
  await stale('restore', { key: rotated.key })
  assert.deepEqual(await stale(path), follow)
  await alice('billing/checkout', { plan: 'team' }, 503)
  await alice('pack/start', {}, 503)

  // Two active sessions share one allowance. One last submission can succeed.
  for (let n = 3; n <= 7; n++) await alice('studies', { id, question: '追问 ' + n })
  const race = await Promise.all(sessions.map(actor =>
    actor('studies', { ...draft, plan: 'team' }, [200, 402, 409])))
  assert.equal(race.filter(item => item.id).length, 1)
  await alice('studies', draft, 402)
  const full = await tablet('start', {})
  assert.equal(full.used, 8)
  assert.equal(full.studies.length, 2)
  assert.equal(full.studies.find(s => s.id === id).rounds, 7)
  for (const item of full.studies) {
    assert.equal((await tablet('studies/' + item.id + '/remove', {})).removed, true)
    await alice('studies/' + item.id, undefined, 404)
  }
  const cleared = await alice('start', {})
  assert.equal(cleared.used, 8)
  assert.deepEqual(cleared.studies, [])
  assert.deepEqual(cleared.favorites, [ids[0]])
  await tablet('studies', draft, 402)
  const isolated = await bob('start', {})
  assert.equal(isolated.used, 0)
  assert.deepEqual(isolated.studies, [])
  assert.deepEqual(isolated.favorites, [])
  console.log('Workspace API passed: recovery, rotation, isolation, research, concurrency, quotas and deletion.')
  await packs()
} finally {
  await mf.dispose()
}

async function packs() {
  // The only allowed subrequests here terminate inside this in-memory Stripe fixture.
  const orders = []
  const token = crypto.randomUUID()
  async function stripe(req) {
    const { origin, pathname } = new URL(req.url)
    assert.equal(origin, 'https://api.stripe.com')
    assert.equal(req.headers.get('authorization'), 'Bearer rk_test_offline')
    if (req.method === 'POST' && pathname === '/v1/checkout/sessions') {
      const form = new URLSearchParams(await req.text())
      assert.equal(form.get('success_url'), 'https://viewx.us/?billing=pack')
      assert.equal(form.get('cancel_url'), 'https://viewx.us/?billing=cancel')
      const order = form.get('metadata[order]')
      const workspace = form.get('metadata[workspace]')
      assert.equal(req.headers.get('idempotency-key'), 'onemillionpersona-pack-' + order)
      assert.equal(form.get('line_items[0][price_data][unit_amount]'), '1900')
      assert.equal(form.get('allowed_payment_method_types[0]'), 'card')
      assert.equal([...form.keys()].some(k => k.startsWith('payment_method_types')), false)
      assert.equal(form.get('integration_identifier'), 'wanxiang_pack_jdmhjayr')
      const existing = orders.find(row => row.metadata.order === order)
      if (existing) return Response.json(existing)
      const id = 'cs_test_' + (orders.length + 1)
      const item = {
        id, url: 'https://checkout.stripe.com/c/pay/' + id, mode: 'payment', livemode: false,
        currency: 'usd', amount_total: 1900, status: 'open', payment_status: 'unpaid',
        metadata: { order, workspace, project: 'onemillionpersona' }, client_reference_id: order,
      }
      orders.push(item)
      return Response.json(item)
    }
    const current = orders.find(row => pathname === '/v1/checkout/sessions/' + row.id)
    assert.ok(current && req.method === 'GET')
    return Response.json(current)
  }
  // Reload the worker without replacing the object databases. No production
  // settings or credentials are loaded. Even the mode-isolation probe is offline.
  const reload = mode => mf.setOptions(convertV4MiniflareOptions({
    ...options,
    bindings: { APP_ORIGIN: primaryOrigin, OWNER_TOKEN: token, STRIPE_PACK_KEY: 'rk_' + mode + '_offline' },
    outboundService: mode === 'test' ? stripe : options.outboundService,
    ratelimits: { WRITES: { namespace_id: '268407', simple: { limit: 120, period: 60 } } },
  }))
  await reload('test')
  const primary = client(primaryOrigin), second = client(primaryOrigin)
  const legacy = client('https://' + previousHost)
  const read = () => primary('start', {})
  const start = () => primary('pack/start', {})
  const refresh = () => primary('pack/refresh', {})
  assert.equal((await read()).packMode, 'test')
  await primary('pack/start', {}, 400)
  assert.equal((await legacy('start', {source:'qa'})).previousSite,true)
  await legacy('favorite',{id:'US-0243'})
  const { key } = await legacy('backup', {})
  await legacy('pack/start',{},409)
  await primary('restore', { key })
  assert.deepEqual((await read()).favorites,['US-0243'])
  assert.equal((await read()).previousSite,false)
  await second('restore', { key })
  const links = await Promise.all([primary, second].map(actor => actor('pack/start', {}, [200, 409])))
  assert.equal(orders.length, 1)
  assert.equal(links.find(item => item.url)?.url, orders[0].url)
  assert.equal((await start()).url, orders[0].url)
  assert.equal(orders.length, 1)
  assert.deepEqual(await refresh(), { paid: false, balance: 0 })
  assert.equal((await read()).pending, true)
  orders[0].status = 'expired'
  await refresh()
  assert.equal((await read()).pending, false)
  await start()
  assert.equal(orders.length, 2)
  Object.assign(orders[1], { status: 'complete', payment_status: 'paid', amount_total: 1 })
  await primary('pack/refresh', {}, 409)
  assert.equal((await read()).credits, 0)
  orders[1].amount_total = 1900
  await reload('live')
  assert.equal((await read()).pending, false)
  await reload('test')
  assert.equal((await read()).pending, true)
  const checked = await Promise.all([primary, second].map(actor => actor('pack/refresh', {}, [200, 409])))
  assert.equal(checked.filter(result => result.paid).length, 1)
  assert.deepEqual(await refresh(), { paid: false, balance: 20 })
  assert.equal((await legacy('start',{})).credits,20)
  assert.equal((await read()).pending, false)
  await reload('live')
  assert.equal((await read()).credits, 0)
  await reload('test')
  assert.equal((await read()).credits, 20)
  const ids = Array.from({ length: 12 }, (_, i) => 'CN-' + String(i + 1).padStart(4, '0'))
  const draft = { ids, question: '下单一杯咖啡时，你最在意什么？' }
  const study = await primary('studies', draft)
  assert.equal(study.rounds[0].responses.length, 12)
  for (let i = 1; i < 8; i++) await primary('studies', { id: study.id, question: '追问 ' + i })
  await primary('studies', { id: study.id, question: '第九轮' }, 409)
  assert.equal((await read()).credits, 20)
  for (let i = 0; i < 19; i++) await primary('studies', draft)
  const oneLeft = await read()
  assert.equal(oneLeft.used, 8)
  assert.equal(oneLeft.credits, 1)
  const race = await Promise.all([primary, second].map(actor => actor('studies', draft, [200, 402, 409])))
  assert.equal(race.filter(item => item.id).length, 1)
  await primary('studies/' + race.find(item => item.id).id + '/remove', {})
  assert.equal((await read()).credits, 0)
  await primary('studies', { ids: [ids[0]], question: draft.question }, 402)
  await start()
  Object.assign(orders[2], { status: 'complete', payment_status: 'paid' })
  assert.deepEqual(await start(), { paid: true })
  assert.equal(orders.length, 3)
  assert.equal((await read()).credits, 20)
  const owner = await mf.dispatchFetch('https://test.invalid/api/owner', { headers: { authorization: 'Bearer ' + token } })
  assert.deepEqual((await owner.json()).operations.packs, [{ mode: 'test', orders: 2, grossUsd: 38 }])
  console.log('Pack API passed: simulated checkout, expiration, recovery, paid once, mode isolation, credits and metrics.')
  if (process.argv.includes('--alarm')) {
    await start()
    Object.assign(orders[3], { status: 'complete', payment_status: 'paid' })
    console.log('Waiting for the one-minute reconciliation alarm without a checkout redirect…')
    await new Promise(resolve => setTimeout(resolve, 63_000))
    const reconciled = await read()
    assert.equal(reconciled.credits, 40)
    assert.equal(reconciled.pending, false)
    assert.deepEqual(await refresh(), { paid: false, balance: 40 })
    console.log('Durable Object alarm delivered the paid pack without a return visit.')
  }
}
