// No free text, identifiers or URLs enter the growth counters.
const sources = ['direct','cn-price','cn-speech','cn-notes','us-notes','cn-experts','us-experts','cn-screen','us-pilot','cn-library','us-library','techtools','opendirs','pithmark','qwenai','findaitools','us-ignlab','us-toools','us-freeinstead','duososo','aiziyou','muming','navxd','aicangku','example','share','search','other','qa']
const exploration = ['probed','estimated']
const discovery = ['screened','previewed','drafted',...exploration]
const stages = ['opened','activated','pricing','checkout','buyers',...discovery]
const validScore = score => Number.isInteger(score) && score >= 1 && score <= 10
export const sourceOf = source => source === undefined ? 'direct' : sources.includes(source) ? source : 'other'

export function validGrowthInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false
  const size = Object.keys(body).length
  return (size === 1 && (body.event === 'pricing' || discovery.includes(body.event))) ||
    (size === 2 && body.event === 'score' && validScore(body.score))
}

// A workspace is the only place capable of deduplicating its own events.
// Claim synchronously before any RPC. Deliberately do not send a retry ID.
export function workspaceGrowth(ctx, env) {
  const sql = ctx.storage.sql
  sql.exec('CREATE TABLE IF NOT EXISTS growth_flags (stage TEXT PRIMARY KEY, source TEXT)')
  const scored = () => !!sql.exec("SELECT 1 FROM growth_flags WHERE stage='score'").toArray().length

  function mark(stage, score, source) {
    if (stage === 'score' ? !validScore(score) : !stages.includes(stage)) return false
    const initial = stage === 'opened' ? sourceOf(source) : null
    const write = sql.exec('INSERT OR IGNORE INTO growth_flags(stage,source) VALUES (?,?)',stage,initial)
    if (!write.rowsWritten) return false
    const channel = initial ?? sql.exec("SELECT source FROM growth_flags WHERE stage='opened'").toArray()[0]?.source ?? 'other'
    const publish = async () => {
      try {
        await env.CATALOG.getByName('presets-v1').growth(channel, stage, stage === 'score' ? score : 0)
      } catch {
        // A lost acknowledgement cannot safely be retried without an identifier.
      }
    }
    ctx.waitUntil(publish())
    return true
  }
  return {
    scored,
    observe(stage, source) {
      // Keep optional analytics outside payment, access and report transactions.
      try { if (stage !== 'score') mark(stage, undefined, source) } catch { /* best effort */ }
    },
    submit(body) {
      if (!validGrowthInput(body)) return {status:400, error:'请检查统计事件或体验评分。'}
      if (body.event !== 'score') return {ok:true,recorded:mark(body.event)}
      const eligible = sql.exec(`SELECT 1 FROM growth_flags WHERE stage IN ('activated','score')
        UNION ALL SELECT 1 FROM reports LIMIT 1`).toArray().length
      if (!eligible) return {status:409,error:'请完成一份研究报告后再评分。'}
      return {ok:true,recorded:mark('score',body.score),uxScored:true}
    },
  }
}

function empty() {
  return {opened:0,previewed:0,drafted:0,screened:0,probed:0,estimated:0,activated:0,pricing:0,checkout:0,buyers:0,uxCount:0,uxPoints:0}
}
function publicRow({uxPoints,...row}) {
  return {...row,uxAverage:row.uxCount?Number((uxPoints/row.uxCount).toFixed(2)):null}
}

export function catalogGrowth(sql) {
  sql.exec(`CREATE TABLE IF NOT EXISTS growth_totals (
    source TEXT PRIMARY KEY, opened INTEGER NOT NULL DEFAULT 0, activated INTEGER NOT NULL DEFAULT 0,
    pricing INTEGER NOT NULL DEFAULT 0, checkout INTEGER NOT NULL DEFAULT 0, buyers INTEGER NOT NULL DEFAULT 0,
    uxCount INTEGER NOT NULL DEFAULT 0, uxPoints INTEGER NOT NULL DEFAULT 0
  )`)
  // Separate table so existing history need not be rewritten during deployment.
  sql.exec(`CREATE TABLE IF NOT EXISTS growth_discovery (
    source TEXT PRIMARY KEY, previewed INTEGER NOT NULL DEFAULT 0, drafted INTEGER NOT NULL DEFAULT 0
  )`)
  sql.exec(`CREATE TABLE IF NOT EXISTS growth_exploration (
    source TEXT PRIMARY KEY, probed INTEGER NOT NULL DEFAULT 0, estimated INTEGER NOT NULL DEFAULT 0
  )`)
  sql.exec(`CREATE TABLE IF NOT EXISTS growth_screening (
    source TEXT PRIMARY KEY, screened INTEGER NOT NULL DEFAULT 0
  )`)
  return {
    add(source,stage,score) {
      if (!sources.includes(source)) return
      if (stage === 'score' && validScore(score)) {
        sql.exec(`INSERT INTO growth_totals(source,uxCount,uxPoints) VALUES (?,1,?)
          ON CONFLICT(source) DO UPDATE SET uxCount=uxCount+1, uxPoints=uxPoints+excluded.uxPoints`,source,score)
      } else if (stages.includes(stage)) {
        // Column is an internal stage selected from the fixed allowlist above.
        const table = stage==='screened' ? 'growth_screening' : exploration.includes(stage) ? 'growth_exploration' : discovery.includes(stage) ? 'growth_discovery' : 'growth_totals'
        sql.exec(`INSERT INTO ${table}(source,${stage}) VALUES (?,1)
          ON CONFLICT(source) DO UPDATE SET ${stage}=${stage}+1`,source)
      }
    },
    snapshot() {
      const totals = empty()
      const rows = new Map(sql.exec('SELECT * FROM growth_totals').toArray().map(({source,...row})=>[source,row]))
      for (const {source,previewed,drafted} of sql.exec('SELECT * FROM growth_discovery').toArray()) {
        rows.set(source, {...(rows.get(source) ?? empty()),previewed,drafted})
      }
      for (const {source,probed,estimated} of sql.exec('SELECT * FROM growth_exploration').toArray()) {
        rows.set(source, {...(rows.get(source) ?? empty()),probed,estimated})
      }
      for (const {source,screened} of sql.exec('SELECT * FROM growth_screening').toArray()) {
        rows.set(source, {...(rows.get(source) ?? empty()),screened})
      }
      for (const [source,row] of rows) rows.set(source, {...empty(),...row})
      const bySource = {}
      for (const source of sources) {
        if (source === 'qa') continue
        const row = rows.get(source) ?? empty()
        bySource[source] = publicRow(row)
        for (const key of Object.keys(totals)) totals[key] += row[key]
      }
      return {total:publicRow(totals),bySource,qa:publicRow(rows.get('qa') ?? empty())}
    },
  }
}
