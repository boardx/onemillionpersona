import Stripe from 'stripe'

const project = 'onemillionpersona'
const amount = 1900

function failure(status, message) {
  return Object.assign(new Error(message), { status, statusCode: status })
}

function originOf(input, mode) {
  if (!mode || typeof input !== 'string' || !URL.canParse(input)) return null
  const url = new URL(input)
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) return null
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (mode === 'test' && local && url.protocol === 'http:') return url.origin
  return url.protocol === 'https:' && (!local || mode === 'test') ? url.origin : null
}

function hostedUrl(input) {
  if (typeof input !== 'string' || !URL.canParse(input)) return null
  const url = new URL(input)
  return url.origin === 'https://checkout.stripe.com' && !url.username && !url.password ? url.href : null
}

export function initPacks(env = {}, client) {
  const key = env.STRIPE_PACK_KEY
  const scope = typeof key === 'string' && /^rk_(test|live)_[a-zA-Z0-9_]+$/.exec(key)?.[1]
  const origin = originOf(env.APP_ORIGIN, scope)
  const enabled = !!origin
  const mode = enabled ? scope : 'off'
  const sessions = enabled && (client ?? new Stripe(key, {
    httpClient: Stripe.createFetchHttpClient(), timeout: 8000, maxNetworkRetries: 1,
  })).checkout.sessions

  function requireOrder(workspace, order) {
    if (!enabled) throw failure(503, '暂未开通研究次数包支付。')
    if (![workspace, order].every(id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,180}$/.test(id))) {
      throw failure(400, '订单信息无效。')
    }
  }

  async function create(workspace, order, createdAtSeconds) {
    requireOrder(workspace, order)
    // Stripe compares request bodies on retries. Anchor expiry to the persisted order timestamp.
    const time = createdAtSeconds ?? Number(/^(\d{10})_/.exec(order)?.[1] ?? Math.ceil(Date.now() / 1000))
    if (!Number.isSafeInteger(time)) throw failure(400, '订单时间无效。')
    const metadata = { project, workspace, order }
    let session
    try {
      session = await sessions.create({
        mode: 'payment', currency: 'usd', allowed_payment_method_types: ['card'],
        integration_identifier: 'wanxiang_pack_jdmhjayr',
        adaptive_pricing: { enabled: false },
        line_items: [{
          quantity: 1,
          price_data: { currency: 'usd', unit_amount: amount, product_data: { name: '万象用户研究 · 20 轮研究次数包' } },
        }],
        expires_at: time + 1800 + 10, // Stripe's minimum plus a small clock/transit allowance.
        metadata, client_reference_id: order,
        success_url: origin + '/?billing=pack', cancel_url: origin + '/?billing=cancel',
      }, { idempotencyKey: project + '-pack-' + order })
    } catch {
      throw failure(502, '暂时无法创建支付链接，请稍后重试。')
    }
    const url = hostedUrl(session?.url)
    if (!url || !/^cs_[a-zA-Z0-9_]+$/.test(session?.id) || session.livemode !== (mode === 'live')) {
      throw failure(502, '支付链接校验失败。')
    }
    return { id: session.id, url }
  }

  async function check(workspace, order, sessionId) {
    requireOrder(workspace, order)
    if (typeof sessionId !== 'string' || !/^cs_[a-zA-Z0-9_]+$/.test(sessionId)) {
      throw failure(400, '支付编号无效。')
    }
    let s
    try {
      s = await sessions.retrieve(sessionId)
    } catch {
      throw failure(502, '暂时无法核对订单，请稍后重试。')
    }
    if (s?.id !== sessionId || s.mode !== 'payment' || s.livemode !== (mode === 'live') ||
        s.currency !== 'usd' || s.amount_total !== amount || s.client_reference_id !== order ||
        s.metadata?.project !== project || s.metadata.workspace !== workspace || s.metadata.order !== order) {
      throw failure(409, '支付信息与当前订单不匹配。')
    }
    if (s.status === 'complete' && s.payment_status === 'paid') return { status: 'paid' }
    if (s.status === 'expired') return { status: 'expired' }
    const url = s.status === 'open' && hostedUrl(s.url)
    return url ? { status: 'open', url } : { status: 'open' }
  }

  return { enabled, mode, create, check }
}
