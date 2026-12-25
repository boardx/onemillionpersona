import Stripe from 'stripe'

const amounts = { pro: 14900, team: 49900 }
const changeEvents = new Set([
  'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted',
  'customer.subscription.paused', 'customer.subscription.resumed', 'invoice.paid', 'invoice.payment_failed',
  'checkout.session.completed',
])
const receiptEvents = new Set(['charge.succeeded', 'charge.captured', 'charge.refunded'])
const refundEvents = new Set(['refund.created', 'refund.updated', 'refund.failed'])
const idOf = ref => typeof ref === 'string' ? ref : ref?.id

class BillingError extends Error {
  constructor(status, message) {
    super(message)
    this.status = this.statusCode = status
  }
}

function settings(env) {
  const { STRIPE_SECRET_KEY: key, STRIPE_WEBHOOK_SECRET: secret, APP_ORIGIN: origin } = env
  const prices = { pro: env.STRIPE_PRICE_PRO, team: env.STRIPE_PRICE_TEAM }
  const mode = /^(?:sk|rk)_(test|live)_\w+$/.exec(key)?.[1]
  if (!mode || !/^whsec_\w+$/.test(secret) || prices.pro === prices.team ||
      !Object.values(prices).every(id => /^price_\w+$/.test(id)) || !URL.canParse(origin)) return null
  const url = new URL(origin)
  const local = mode === 'test' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) return null
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) return null
  return { key, secret, prices, mode, origin: url.origin }
}

function matches(price, plan) {
  return price?.currency === 'usd' && price.unit_amount === amounts[plan] &&
    price.recurring?.interval === 'month' && price.recurring.interval_count === 1 &&
    price.recurring.usage_type === 'licensed' && !price.transform_quantity
}

// Serialize operations for each customer within a single Durable Object or Node service.
// Always ask Stripe for current state, even for a late snapshot of a deleted subscription.
function workQueue() {
  const pending = new Map()
  return async (key, task) => {
    const result = (pending.get(key) || Promise.resolve()).catch(() => {}).then(task)
    pending.set(key, result)
    try {
      return await result
    } catch (err) {
      if (err instanceof BillingError) throw err
      throw new BillingError(502, '账单服务暂时不可用，请稍后重试。')
    } finally {
      if (pending.get(key) === result) pending.delete(key)
    }
  }
}

function atomic(db, write) {
  if (typeof db.transactionSync === 'function') return db.transactionSync(write)
  db.exec('BEGIN IMMEDIATE')
  try {
    write()
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
}

export function initBilling(db, { env = globalThis.process?.env ?? {}, client } = {}) {
  const config = settings(env)
  const mode = config?.mode ?? 'off'
  const enabled = !!config
  const stripe = enabled && (client ?? new Stripe(config.key, {
    timeout: 8000, maxNetworkRetries: 1, httpClient: Stripe.createFetchHttpClient(),
  }))
  const cryptoProvider = enabled && Stripe.createSubtleCryptoProvider()
  const serial = workQueue()
  db.exec(`
    CREATE TABLE IF NOT EXISTS billing_customers (
      mode TEXT NOT NULL, workspace TEXT NOT NULL, customer TEXT NOT NULL,
      plan TEXT NOT NULL DEFAULT 'free', status TEXT, period_end INTEGER,
      PRIMARY KEY (mode, workspace), UNIQUE (mode, customer)
    );
    CREATE TABLE IF NOT EXISTS billing_events (
      mode TEXT NOT NULL, id TEXT NOT NULL, PRIMARY KEY (mode, id)
    );
    CREATE TABLE IF NOT EXISTS billing_charges (
      mode TEXT NOT NULL, id TEXT NOT NULL, customer TEXT NOT NULL,
      paid INTEGER NOT NULL, refunded INTEGER NOT NULL,
      PRIMARY KEY (mode, id)
    );
  `)
  const byWorkspace = db.prepare('SELECT * FROM billing_customers WHERE mode=? AND workspace=?')
  const byCustomer = db.prepare('SELECT * FROM billing_customers WHERE mode=? AND customer=?')
  const processed = db.prepare('SELECT 1 FROM billing_events WHERE mode=? AND id=?')

  function status(workspaceId) {
    const row = byWorkspace.get(mode, workspaceId)
    const valid = row?.period_end > Date.now() / 1000
    return {
      enabled, mode, plan: valid ? row.plan : 'free', canManage: !!row?.status,
      subscriptionStatus: row?.status ?? null, periodEnd: row?.period_end ?? null,
    }
  }

  function requireEnabled() {
    if (!enabled) throw new BillingError(503, '尚未开通在线订阅。')
  }

  async function checkout(workspaceId, plan) {
    requireEnabled()
    if (plan !== 'pro' && plan !== 'team') throw new BillingError(400, '请选择有效的订阅方案。')
    return serial(workspaceId, async () => {
      const price = config.prices[plan]
      const product = await stripe.prices.retrieve(price)
      if (!product.active || !matches(product, plan)) throw new BillingError(503, '订阅价格配置有误。')
      let customer = byWorkspace.get(mode, workspaceId)?.customer
      if (!customer) {
        // A dedicated billing customer is created and bound before the first possible payment.
        const record = await stripe.customers.create({}, { idempotencyKey: `persona-customer-${workspaceId}` })
        customer = record.id
        db.prepare('INSERT INTO billing_customers(mode,workspace,customer) VALUES(?,?,?)')
          .run(mode, workspaceId, customer)
      }
      const { data: open } = await stripe.checkout.sessions.list({ customer, status: 'open', limit: 1 })
      const { data: subscriptions } = await stripe.subscriptions.list({ customer, limit: 10 })
      if (subscriptions.some(sub => sub.status !== 'incomplete_expired')) {
        throw new BillingError(409, '已有订阅或正在处理付款，请前往账单管理。')
      }
      if (open.length) {
        if (open[0].metadata?.price === price && open[0].url) return open[0].url
        await stripe.checkout.sessions.expire(open[0].id)
      }
      const session = await stripe.checkout.sessions.create({
        mode: 'subscription', customer, line_items: [{ price, quantity: 1 }],
        metadata: { price }, allowed_payment_method_types: ['card'], currency: 'usd',
        integration_identifier: 'wanxiang_subscription_aegyelye',
        adaptive_pricing: { enabled: false },
        success_url: config.origin + '/?billing=success', cancel_url: config.origin + '/?billing=cancel',
      })
      return session.url
    })
  }

  async function portal(workspaceId) {
    requireEnabled()
    return serial(workspaceId, async () => {
      const customer = byWorkspace.get(mode, workspaceId)?.customer
      if (!customer) throw new BillingError(404, '当前工作区暂无账单。')
      const session = await stripe.billingPortal.sessions.create({
        customer, return_url: config.origin + '/?billing=portal',
      })
      return session.url
    })
  }

  async function subscriptionState(customer) {
    const { data } = await stripe.subscriptions.list({
      customer, limit: 10, expand: ['data.latest_invoice'],
    })
    const sub = data.find(item => item.status !== 'incomplete_expired' && idOf(item.customer) === customer)
    const item = sub?.items.data[0]
    const price = item?.price
    const plan = Object.keys(amounts).find(p => config.prices[p] === price?.id && matches(price, p))
    const paid = plan && sub.status === 'active' && !sub.pause_collection && sub.latest_invoice?.status === 'paid' &&
      sub.items.data.length === 1 && !sub.items.has_more && item.quantity === 1
    return [paid ? plan : 'free', sub?.status ?? 'canceled', item?.current_period_end ?? null]
  }

  async function chargeState(chargeId, customer) {
    const charge = await stripe.charges.retrieve(chargeId)
    if (idOf(charge.customer) !== customer || charge.currency !== 'usd' || !charge.paid ||
        charge.status !== 'succeeded' || !charge.amount_captured) return null
    let refunded = 0
    if (charge.amount_refunded > 0) {
      for await (const refund of stripe.refunds.list({ charge: chargeId, limit: 100 })) {
        if (refund.status === 'succeeded') refunded += refund.amount
      }
    }
    return [mode, chargeId, customer, charge.amount_captured, refunded]
  }

  async function webhook(rawBuffer, signature) {
    requireEnabled()
    let event
    try {
      const payload = rawBuffer instanceof ArrayBuffer ? new Uint8Array(rawBuffer) : rawBuffer
      event = await stripe.webhooks.constructEventAsync(payload, signature, config.secret, undefined, cryptoProvider)
    } catch {
      throw new BillingError(400, '账单事件签名无效。')
    }
    if (event.livemode !== (mode === 'live') || event.account) throw new BillingError(400, '账单环境不匹配。')
    const { type, id, data: { object } } = event
    if (processed.get(mode, id)) return
    const subscription = changeEvents.has(type)
    if (!subscription && !receiptEvents.has(type) && !refundEvents.has(type)) return
    const chargeId = refundEvents.has(type) ? idOf(object.charge) : object.id
    let customer = idOf(object.customer)
    if (refundEvents.has(type) && chargeId) {
      try {
        customer = idOf((await stripe.charges.retrieve(chargeId)).customer)
      } catch {
        throw new BillingError(502, '暂时无法核对退款。')
      }
    }
    const owner = customer && byCustomer.get(mode, customer)
    if (!owner) return
    await serial(owner.workspace, async () => {
      if (processed.get(mode, id)) return
      const state = subscription ? await subscriptionState(customer) : await chargeState(chargeId, customer)
      atomic(db, () => {
        if (subscription) {
          db.prepare('UPDATE billing_customers SET plan=?,status=?,period_end=? WHERE mode=? AND customer=?')
            .run(...state, mode, customer)
        } else if (state) {
          db.prepare('INSERT OR REPLACE INTO billing_charges(mode,id,customer,paid,refunded) VALUES(?,?,?,?,?)')
            .run(...state)
        }
        db.prepare('INSERT INTO billing_events(mode,id) VALUES(?,?)').run(mode, id)
      })
    })
  }

  function metrics() {
    const { gross, refunds } = db.prepare(`
      SELECT COALESCE(SUM(paid),0) AS gross, COALESCE(SUM(refunded),0) AS refunds
      FROM billing_charges WHERE mode='live'
    `).get()
    const active = db.prepare(`
      SELECT COUNT(*) AS count FROM billing_customers WHERE mode='live' AND plan=? AND period_end>unixepoch()
    `)
    return {
      grossUsd: gross / 100, refundsUsd: refunds / 100,
      activePro: active.get('pro').count, activeTeam: active.get('team').count,
    }
  }

  return { status, checkout, portal, webhook, metrics }
}
