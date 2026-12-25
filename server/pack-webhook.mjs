import Stripe from 'stripe'
import { initPacks } from './packs.mjs'

const types = new Set(['checkout.session.completed', 'checkout.session.async_payment_succeeded'])
const uuid = value => typeof value === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(value)
const retry = () => ({ status: 503, error: '订单核验暂时不可用，请稍后重试。' })

// A signed event only wakes the matching order. Never store, log, or forward
// the event body, ID, customer, or any unrelated merchant fields.
export async function packWebhook(env, raw, signature) {
  const secret = env.STRIPE_PACK_WEBHOOK_SECRET
  if (typeof secret !== 'string' || !/^whsec_\w+$/.test(secret) || !env.STRIPE_PACK_KEY) return retry()
  try {
    const stripe = new Stripe(env.STRIPE_PACK_KEY, { httpClient: Stripe.createFetchHttpClient() })
    const { enabled, mode } = initPacks(env, stripe)
    if (!enabled) return retry()
    let event
    try {
      event = await stripe.webhooks.constructEventAsync(
        raw, signature, secret, undefined, Stripe.createSubtleCryptoProvider(),
      )
    } catch {
      return { status: 400, error: '无法验证支付通知。' }
    }
    const session = event?.data?.object
    const { project, workspace, order } = session?.metadata ?? {}
    const received = { received: true }
    if (!types.has(event?.type) || event.livemode !== (mode === 'live') ||
        session?.object !== 'checkout.session' || session.livemode !== event.livemode ||
        session.mode !== 'payment' || project !== 'onemillionpersona' ||
        !uuid(workspace) || !uuid(order) || session.client_reference_id !== order ||
        typeof session.id !== 'string' || !/^cs_[a-zA-Z0-9_]{1,200}$/.test(session.id)) return received

    const result = await env.SPACES.getByName(workspace).wakePack(workspace, order, session.id, mode)
    // An unpaid completion may precede an asynchronous success. When Stripe says
    // payment succeeded but the fresh lookup is still pending, ask for a retry.
    if (!result || result.error || (result.pending &&
        (session.payment_status === 'paid' || event.type === 'checkout.session.async_payment_succeeded'))) return retry()
    return received
  } catch {
    return retry()
  }
}
