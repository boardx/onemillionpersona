import { DurableObject } from 'cloudflare:workers'
import { personas } from './personas.mjs'
import { runResearch } from './research.mjs'
import { presets } from './ops.mjs'
import { initPacks } from './packs.mjs'
import { workspaceGrowth } from './growth.mjs'

const profiles = new Map(personas.map(person => [person.id, person]))
const templates = new Map(presets.map(p=>[p.question,p.id]))
const limits = new Map([
  ['free', { rounds: 8, people: 4 }],
  ['pro', { rounds: 150, people: 12 }],
  ['team', { rounds: 600, people: 12 }],
])
const currentMonth = () => new Date().toISOString().slice(0, 7)
const validId = id => typeof id === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)
const validHash = hash => typeof hash === 'string' && /^[a-f0-9]{64}$/i.test(hash)
const validText = (value, max) => typeof value === 'string' && value.length <= max &&
  !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)
const failure = (status, error) => ({ status, error })
const missing = () => failure(404, '未找到这项研究，可能已被删除。')
const exhausted = () => failure(402, '当前研究额度已用完，可补充次数或下月再试。')
const packSize = 20
const retryWindow = 7200
const seconds = () => Math.floor(Date.now() / 1000)

// Keep SQL details and provider errors on the server side of the RPC boundary.
async function handle(fn) {
  try {
    return await fn()
  } catch {
    return failure(500, '工作区暂时不可用，请刷新后重试。')
  }
}

export class Workspace extends DurableObject {
  #sql
  #packs
  #growth
  #checking = false
  // Reservations only live as long as the running requests. SQL is authoritative.
  #running = new Map()

  constructor(ctx, env) {
    super(ctx, env)
    this.#sql = ctx.storage.sql
    this.#packs = initPacks(env)
    ctx.blockConcurrencyWhile(async () => {
      this.#growth = workspaceGrowth(ctx,env)
      this.#sql.exec(`
        CREATE TABLE IF NOT EXISTS recovery (slot INTEGER PRIMARY KEY CHECK(slot = 1), digest TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS favorites (id TEXT PRIMARY KEY);
        CREATE TABLE IF NOT EXISTS usage (month TEXT PRIMARY KEY, used INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS balances (
          mode TEXT PRIMARY KEY, credits INTEGER NOT NULL CHECK(credits >= 0)
        );
        CREATE TABLE IF NOT EXISTS pack_orders (
          id TEXT PRIMARY KEY, workspace TEXT NOT NULL, mode TEXT NOT NULL,
          created INTEGER NOT NULL, session TEXT, status TEXT NOT NULL DEFAULT 'pending',
          paid_at INTEGER, notified INTEGER NOT NULL DEFAULT 0, UNIQUE(mode, session)
        );
        CREATE UNIQUE INDEX IF NOT EXISTS pack_pending ON pack_orders(mode) WHERE status = 'pending';
        CREATE INDEX IF NOT EXISTS pack_notify ON pack_orders(paid_at) WHERE notified = 0 AND status = 'paid';
        CREATE TABLE IF NOT EXISTS studies (
          id TEXT PRIMARY KEY, question TEXT NOT NULL, ids TEXT NOT NULL,
          created INTEGER NOT NULL, updated INTEGER NOT NULL, rating INTEGER,
          context TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', template TEXT,
          rounds INTEGER NOT NULL, mode TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS reports (
          study_id TEXT NOT NULL REFERENCES studies(id) ON DELETE CASCADE,
          number INTEGER NOT NULL, report TEXT NOT NULL,
          PRIMARY KEY(study_id, number)
        );
      `)
    })
  }

  hasAccess(codeHash) {
    try {
      // Empty string is a setup check only. The Worker must never use this
      // branch to authenticate a recovery request.
      if (codeHash === '') return this.#sql.exec('SELECT 1 FROM recovery WHERE slot = 1').toArray().length === 1
      if (!validHash(codeHash)) return false
      return this.#sql.exec('SELECT 1 FROM recovery WHERE slot = 1 AND digest = ?',
        codeHash.toLowerCase()).toArray().length === 1
    } catch {
      return false
    }
  }

  saveAccess(codeHash, previousHash, source) {
    return handle(() => {
      if (!validHash(codeHash)) return failure(400, '工作区恢复密钥格式无效。')
      if (previousHash !== undefined) {
        // The current key may have changed after the Worker authenticated the request.
        if (!validHash(previousHash) || !this.#sql.exec(
          'UPDATE recovery SET digest = ? WHERE slot = 1 AND digest = ?',
          codeHash.toLowerCase(), previousHash.toLowerCase(),
        ).rowsWritten) return failure(401, '工作区密钥已更新，请重新打开工作区。')
        return
      }
      this.#sql.exec(`
        INSERT INTO recovery (slot, digest) VALUES (1, ?)
        ON CONFLICT(slot) DO UPDATE SET digest = excluded.digest
      `, codeHash.toLowerCase())
      this.#growth.observe('opened',source)
    })
  }

  #favorites() {
    return this.#sql.exec('SELECT id FROM favorites ORDER BY rowid DESC').toArray().map(row => row.id)
  }

  #usage(month) {
    return this.#sql.exec('SELECT used FROM usage WHERE month = ?', month).toArray()[0]?.used ?? 0
  }

  #balance() {
    return this.#sql.exec('SELECT credits FROM balances WHERE mode = ?', this.#packs.mode).toArray()[0]?.credits ?? 0
  }

  #pending() {
    return this.#sql.exec("SELECT * FROM pack_orders WHERE mode = ? AND status = 'pending'",
      this.#packs.mode).toArray()[0]
  }

  // Credit and persist the pending sales notification before any cross-object call.
  #grant(order) {
    return this.ctx.storage.transactionSync(() => {
      const updated = this.#sql.exec(`
        UPDATE pack_orders SET status = 'paid', paid_at = ?
        WHERE id = ? AND mode = ? AND session = ? AND status = 'pending'
      `, seconds(), order.id, order.mode, order.session)
      if (!updated.rowsWritten) return false
      this.#sql.exec(`
        INSERT INTO balances (mode, credits) VALUES (?, ?)
        ON CONFLICT(mode) DO UPDATE SET credits = credits + excluded.credits
      `, order.mode, packSize)
      return true
    })
  }

  async #sendSales() {
    const unsent = this.#sql.exec(`
      SELECT id, mode FROM pack_orders WHERE status = 'paid' AND notified = 0
      ORDER BY paid_at LIMIT 10
    `).toArray()
    for (const { id, mode } of unsent) {
      try {
        await this.env.CATALOG.getByName('presets-v1').recordSale(id, mode)
        this.#sql.exec('UPDATE pack_orders SET notified = 1 WHERE id = ?', id)
      } catch {
        // Retried by the alarm or another refresh. The catalog deduplicates by order ID.
        break
      }
    }
  }

  async #checkout(workspace, start, fromAlarm = false) {
    const { enabled, mode, check, create } = this.#packs
    if (!enabled) return failure(503, '暂未开通研究次数包支付。')
    if (!validId(workspace) || !this.ctx.id.equals(this.env.SPACES.idFromName(workspace))) {
      return failure(403, '工作区不匹配。')
    }
    if (this.#checking) return failure(409, '正在核对支付状态，请稍后再试。')
    this.#checking = true
    try {
      let order = this.#pending()
      if (order?.session) {
        const result = await check(workspace, order.id, order.session)
        if (result.status === 'paid') {
          const paid = this.#grant(order)
          if (paid && order.mode === 'live') this.#growth.observe('buyers')
          if (!fromAlarm) this.ctx.waitUntil(this.#sendSales())
          return start ? { paid } : { paid, balance: this.#balance() }
        }
        if (result.status === 'open') {
          if (!start) return { paid: false, balance: this.#balance() }
          return result.url ? { url: result.url } : failure(409, '支付处理中，请稍后刷新。')
        }
        if (result.status !== 'expired') return failure(502, '未能确认支付状态。')
        this.#sql.exec("UPDATE pack_orders SET status = 'expired' WHERE id = ?", order.id)
        order = null
      }
      if (!start) return { paid: false, balance: this.#balance() }
      // A failed creation cannot have exposed a checkout URL. Its original
      // expiration timestamp is no longer valid for creating a fresh session.
      if (order && !order.session && seconds() - order.created > 10) {
        this.#sql.exec("UPDATE pack_orders SET status = 'expired' WHERE id = ? AND session IS NULL", order.id)
        order = null
      }
      if (!order) {
        order = { id: crypto.randomUUID(), created: seconds() }
        this.#sql.exec('INSERT INTO pack_orders (id, workspace, mode, created) VALUES (?, ?, ?, ?)',
          order.id, workspace, mode, order.created)
      }
      // Persist both the idempotency key and the wake-up before issuing checkout.
      await this.ctx.storage.setAlarm(Date.now() + 60_000)
      let session
      try {
        session = await create(workspace, order.id, order.created)
      } catch (err) {
        // No URL can leave this object before a session ID is stored. If an
        // idempotent retry is now too old for Stripe's expiry, allow a new order.
        if (seconds() - order.created > 10) {
          this.#sql.exec("UPDATE pack_orders SET status = 'expired' WHERE id = ? AND session IS NULL", order.id)
        }
        throw err
      }
      this.#sql.exec('UPDATE pack_orders SET session = ? WHERE id = ?', session.id, order.id)
      return { url: session.url }
    } catch (err) {
      if ([400, 409, 502, 503].includes(err.statusCode)) return failure(err.statusCode, err.message)
      return failure(500, '订单暂时不可用，请稍后重试。')
    } finally {
      this.#checking = false
    }
  }

  startPack(workspace) {
    return handle(async () => {
      const result = await this.#checkout(workspace, true)
      if (result.url) this.#growth.observe('checkout')
      return result
    })
  }

  wakePack(workspace, orderId, sessionId, mode) {
    return handle(async () => {
      const order = this.#pending()
      if (!order || order.mode !== mode || order.workspace !== workspace || order.id !== orderId) {
        return { pending: false }
      }
      if (!order.session) return failure(503, '订单正在创建，请稍后重试。')
      if (order.session !== sessionId) return { pending: false }
      // No await between matching and acquiring the same checkout guard used
      // by the alarm and manual refresh. Never create a session from a webhook.
      const result = await this.#checkout(workspace, false)
      if (result.error) return result
      return { pending: this.#pending()?.id === orderId }
    })
  }

  refreshPack(workspace) {
    return handle(async () => {
      const result = await this.#checkout(workspace, false)
      if (!result.paid) this.ctx.waitUntil(this.#sendSales())
      return result
    })
  }

  async alarm() {
    const order = this.#pending()
    if (order?.session) await this.#checkout(order.workspace, false, true)
    if (order && !order.session && !this.#checking && seconds() - order.created >= 1810) {
      this.#sql.exec("UPDATE pack_orders SET status = 'expired' WHERE id = ? AND session IS NULL", order.id)
    }
    await this.#sendSales()
    const recent = this.#sql.exec(`
      SELECT 1 FROM pack_orders WHERE status = 'paid' AND notified = 0 AND paid_at > ? LIMIT 1
    `, seconds() - retryWindow).toArray().length
    const pending = this.#pending()
    if (recent || (pending && seconds() - pending.created < retryWindow)) {
      const next = Date.now() + 300_000
      const scheduled = await this.ctx.storage.getAlarm()
      if (!scheduled || next < scheduled) await this.ctx.storage.setAlarm(next)
    }
  }

  state() {
    return handle(() => ({
      uxScored: this.#growth.scored(),
      favorites: this.#favorites(),
      studies: this.#sql.exec(`
        SELECT id, question, ids, created, updated, rating, rounds, mode FROM studies
        ORDER BY updated DESC, rowid DESC
      `).toArray().map(row => ({ ...row, ids: JSON.parse(row.ids) })),
      used: this.#usage(currentMonth()),
      credits: this.#balance(),
      pending: !!this.#pending(),
    }))
  }

  growth(body) {
    return handle(() => this.#growth.submit(body))
  }

  toggle(id) {
    return handle(() => {
      if (!profiles.has(id)) return failure(400, '请选择有效的用户画像。')
      if (!this.#sql.exec('DELETE FROM favorites WHERE id = ?', id).rowsWritten) {
        this.#sql.exec('INSERT INTO favorites (id) VALUES (?)', id)
      }
      return { favorites: this.#favorites() }
    })
  }

  #read(id) {
    if (!validId(id)) return null
    const row = this.#sql.exec(`
      SELECT id, question, ids, created, updated, rating, context, notes, template
      FROM studies WHERE id = ?
    `, id).toArray()[0]
    if (!row) return null
    const rounds = this.#sql.exec(
      'SELECT report FROM reports WHERE study_id = ? ORDER BY number', id,
    ).toArray().map(r => JSON.parse(r.report))
    return { ...row, ids: JSON.parse(row.ids), rounds }
  }

  study(id) {
    return handle(() => this.#read(id))
  }

  async run(input) {
    return handle(async () => {
      const { id, question, context = '', ids, plan = 'free' } = input ?? {}
      const limit = limits.get(plan)
      if (!limit) return failure(400, '无法识别当前套餐。')
      if (!validText(question, 500) || !question.trim()) return failure(400, '请填写 1 至 500 字的研究问题。')
      if (!validText(context, 2000)) return failure(400, '研究背景最多 2000 字。')

      const prior = id == null ? null : this.#read(id)
      if (id != null && !prior) return missing()
      if (prior?.rounds.length >= 8) return failure(409, '每项研究最多 8 轮，请新建研究。')
      const group = ids === undefined ? prior?.ids : ids
      if (!Array.isArray(group) || group.length < 1 || group.length > 12 ||
          new Set(group).size !== group.length || !Array.from(group).every(key => profiles.has(key))) {
        return failure(400, '请选择 1 至 12 个不同的有效用户画像。')
      }
      if (prior && (group.length !== prior.ids.length || group.some(key => !prior.ids.includes(key)) ||
          (context.trim() && context.trim() !== prior.context))) {
        return failure(409, '追问沿用原有画像和背景。如需变更，请新建研究。')
      }
      const credits = this.#balance()
      if (!credits && group.length > limit.people) return failure(402, '当前套餐每项研究最多选择 ' + limit.people + ' 人。')

      const studyId = prior?.id ?? crypto.randomUUID()
      const month = currentMonth()
      if (this.#running.has(studyId)) return failure(409, '这项研究正在生成回答，请稍后再追问。')
      const pending = Array.from(this.#running.values()).filter(value => value === month).length
      const used = this.#usage(month)
      // At midnight a still-running request from last month may need a credit,
      // but it can never consume this month's allowance.
      const fromLastMonth = this.#running.size - pending
      const available = Math.max(0, limit.rounds - used) + Math.max(0, credits - fromLastMonth)
      if (!available && !credits) return exhausted()
      if (pending >= available) return failure(409, '剩余额度正在使用中，请等待本轮完成。')

      const selected = prior?.ids ?? group
      const background = prior?.context ?? context.trim()
      const prompt = question.trim()
      const history = prior?.rounds ?? []
      this.#running.set(studyId, month)
      try {
        const result = await runResearch({
          personas: selected.map(key => profiles.get(key)), question: prompt,
          context: background, history, env: input.localOnly === true ? {} : this.env,
        })
        // Other RPCs can run during model I/O. Commit only if the study is still
        // current, preserving any ratings and notes saved while we were waiting.
        const saved = this.ctx.storage.transactionSync(() => {
          const spendCredit = this.#usage(month) >= limit.rounds
          if (spendCredit && !this.#balance()) return exhausted()
          const now = Date.now()
          if (prior) {
            const write = this.#sql.exec(`
              UPDATE studies SET rounds = rounds + 1, mode = ?, updated = ?
              WHERE id = ? AND rounds = ?
            `, result.mode, now, studyId, history.length)
            if (!write.rowsWritten) return failure(409, '研究已更新或删除，请刷新后再试。')
          } else {
            this.#sql.exec(`
              INSERT INTO studies (id, question, ids, created, updated, context, template, rounds, mode)
              VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
            `, studyId, prompt, JSON.stringify(selected), now, now, background, templates.get(prompt) ?? null, result.mode)
          }
          this.#sql.exec('INSERT INTO reports (study_id, number, report) VALUES (?, ?, ?)',
            studyId, history.length + 1, JSON.stringify({ question: prompt, ...result }))
          if (spendCredit) {
            this.#sql.exec('UPDATE balances SET credits = credits - 1 WHERE mode = ?', this.#packs.mode)
          } else {
            this.#sql.exec(`
              INSERT INTO usage (month, used) VALUES (?, 1)
              ON CONFLICT(month) DO UPDATE SET used = used + 1
            `, month)
          }
          return this.#read(studyId)
        })
        if (saved.id && !prior) this.#growth.observe('activated')
        return saved
      } finally {
        this.#running.delete(studyId)
      }
    })
  }

  update(id, patch) {
    return handle(() => {
      if (!validId(id)) return missing()
      const { rating, notes } = patch ?? {}
      if (rating === undefined && notes === undefined) return failure(400, '请填写评价或研究笔记。')
      if (rating !== undefined && rating !== 1 && rating !== -1) return failure(400, '请选择有效的评价。')
      if (notes !== undefined && !validText(notes, 2000)) return failure(400, '研究笔记最多 2000 字。')
      const write = this.#sql.exec(`
        UPDATE studies SET rating = COALESCE(?, rating), notes = COALESCE(?, notes), updated = ? WHERE id = ?
      `, rating ?? null, notes ?? null, Date.now(), id)
      return write.rowsWritten ? this.#read(id) : missing()
    })
  }

  remove(id) {
    return handle(() => {
      if (!validId(id)) return missing()
      return this.#sql.exec('DELETE FROM studies WHERE id = ?', id).rowsWritten ? { removed: true } : missing()
    })
  }
}
