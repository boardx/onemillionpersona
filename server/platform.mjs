import { DurableObject } from 'cloudflare:workers'
import { initOps } from './ops.mjs'
import { initBilling } from './billing.mjs'
import { personas } from './personas.mjs'
import { catalogGrowth } from './growth.mjs'

// Adapt the small subset of synchronous SQLite shared with the Node test suite.
function adapter(storage) {
  const query = (statement, ...args) => storage.sql.exec(statement, ...args)
  return {
    exec: sql => query(sql),
    transactionSync: fn => storage.transactionSync(fn),
    prepare: sql => ({
      get: (...args) => query(sql, ...args).toArray()[0],
      all: (...args) => query(sql, ...args).toArray(),
      run: (...args) => ({ changes: query(sql, ...args).rowsWritten }),
    }),
  }
}

// Questions, notes and answers never enter this shared object.
export class Catalog extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    const db = adapter(ctx.storage)
    db.exec(`CREATE TABLE IF NOT EXISTS studies (
      id TEXT PRIMARY KEY, workspace TEXT NOT NULL, template TEXT NOT NULL,
      rating INTEGER NOT NULL, created INTEGER NOT NULL, status TEXT NOT NULL
    )`)
    db.exec(`CREATE TABLE IF NOT EXISTS counters (
      day TEXT NOT NULL, event TEXT NOT NULL, count INTEGER NOT NULL, PRIMARY KEY(day,event)
    )`)
    db.exec(`CREATE TABLE IF NOT EXISTS pack_sales (
      receipt TEXT PRIMARY KEY, day TEXT NOT NULL, mode TEXT NOT NULL
    )`)
    this.ops = initOps(db, personas)
    this.funnel = catalogGrowth(ctx.storage.sql)
  }
  growth(source,stage,score) { this.funnel.add(source,stage,score) }
  count(event) {
    this.ctx.storage.sql.exec(`INSERT INTO counters VALUES (?, ?, 1)
      ON CONFLICT(day,event) DO UPDATE SET count=count+1`, new Date().toISOString().slice(0,10),event)
  }
  recordSale(order,mode) {
    if(mode!=='live' && mode!=='test') return
    const day=new Date().toISOString().slice(0,10)
    this.ctx.storage.sql.exec('INSERT OR IGNORE INTO pack_sales VALUES (?,?,?)', order,day,mode)
  }
  reserveAI() {
    // Charge the request budget before inference. No release on timeout or invalid output.
    if (!this.env.AI) return false
    const day=new Date().toISOString().slice(0,10)
    return this.ctx.storage.transactionSync(() => {
      const used=this.ctx.storage.sql.exec("SELECT count FROM counters WHERE day=? AND event='ai_reserved'", day).toArray()[0]?.count||0
      if (used>=20) return false
      this.count('ai_reserved')
      return true
    })
  }
  daily() {
    this.ctx.storage.sql.exec('DELETE FROM studies WHERE created < ?', Date.now() - 31 * 86400000)
    this.ops.tick()
  }
  info() {
    this.ops.tick()
    const {lastRun,audit} = this.ops.snapshot()
    const day=new Date().toISOString().slice(0,10)
    const used=this.ctx.storage.sql.exec("SELECT count FROM counters WHERE day=? AND event='ai_reserved'", day).toArray()[0]?.count||0
    return {templates: this.ops.templates(), lastRun, ok: !!audit?.ok, aiLeft: Math.max(0,20-used)}
  }
  vote(workspace, id, template, rating, created) {
    this.ctx.storage.sql.exec(`INSERT OR REPLACE INTO studies VALUES (?, ?, ?, ?, ?, 'done')`,
      id, workspace, template, rating, created)
  }
  remove(workspace, id) {
    this.ctx.storage.sql.exec('DELETE FROM studies WHERE id=? AND workspace=?', id, workspace)
  }
  snapshot() {
    const counters=this.ctx.storage.sql.exec('SELECT * FROM counters ORDER BY day DESC,event LIMIT 250').toArray()
    const packs=this.ctx.storage.sql.exec('SELECT mode,count(*) AS orders,count(*)*19 AS grossUsd FROM pack_sales GROUP BY mode').toArray()
    // The ledger day is the UTC date this project recorded fulfillment.
    // It may differ from the payment or settlement day. Keep cohorts distinct.
    const packsByYear=this.ctx.storage.sql.exec(`SELECT substr(day,1,4) AS year,mode,
      count(*) AS orders,count(*)*19 AS grossUsd FROM pack_sales
      GROUP BY substr(day,1,4),mode ORDER BY year,mode`).toArray()
    return {...this.ops.snapshot(),counters,packs,packsByYear,growth:this.funnel.snapshot()}
  }
}

// Only this object coordinates payment events for the store.
export class Ledger extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.store = initBilling(adapter(ctx.storage), {env})
  }
  status(id) { return this.store.status(id) }
  metrics() { return this.store.metrics() }
  async handle(action, id, plan, raw, signature) {
    try {
      if (action === 'webhook') {
        await this.store.webhook(raw, signature)
        return {received:true}
      }
      const url = action === 'checkout' ? await this.store.checkout(id, plan) : await this.store.portal(id)
      return {url}
    } catch(e) {
      return {error: e.statusCode ? e.message : '暂时无法连接账单服务。', status: e.statusCode || 502}
    }
  }
}
