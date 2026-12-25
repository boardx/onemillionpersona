// The only automated product change allowed here is reordering preset examples.
export const presets = [
  { id: 'price', title: '付费意愿', question: '每月 39 元的 AI 会议助手，你会在什么场景下付费？' },
  { id: 'purchase', title: '购买决策', question: '下单一杯咖啡时，你最在意什么？' },
  { id: 'onboarding', title: '新手体验', question: '第一次使用健身 App，你在哪一步最想放弃？' },
]
const dayMs = 86_400_000
const minVotes = 12
const textFields = ['name', 'gender', 'country', 'city', 'region', 'occupation', 'bio', 'budget', 'quote']
const listFields = ['tags', 'goals', 'pains', 'behaviors']
const filled = value => typeof value === 'string' && value.trim() !== ''
const profileKey = p => JSON.stringify([p.age, ...textFields.map(k => p[k]), ...listFields.map(k => p[k])])

function auditLibrary(personas) {
  const ids = new Set()
  const byName = new Map()
  const audit = { total: personas.length, missingIds: 0, duplicateIds: 0, duplicateProfiles: 0, incomplete: 0 }
  for (const p of personas) {
    if (!filled(p?.id)) audit.missingIds++
    else if (ids.has(p.id.trim())) audit.duplicateIds++
    else ids.add(p.id.trim())
    if (!Number.isInteger(p?.age) || p.age < 18 || !textFields.every(k => filled(p[k])) ||
        !listFields.every(k => Array.isArray(p[k]) && p[k].length && p[k].every(filled))) {
      audit.incomplete++
      continue
    }
    // Compare full records only for repeated names to keep daily Worker memory small.
    const seen = byName.get(p.name)
    if (!seen) byName.set(p.name, p)
    else {
      const group = seen instanceof Set ? seen : new Set([profileKey(seen)])
      const key = profileKey(p)
      if (group.has(key)) audit.duplicateProfiles++
      group.add(key)
      byName.set(p.name, group)
    }
  }
  audit.ok = audit.total === 10_000 && !audit.missingIds && !audit.duplicateIds &&
    !audit.duplicateProfiles && !audit.incomplete
  return audit
}

function rankTemplates(feedback, previous, paused) {
  const rows = presets.map(({ id, title }) => {
    const { votes = 0, positive = 0 } = feedback.find(row => row.template === id) ?? {}
    // Two virtual successes and two failures moderate small samples.
    return { id, title, votes, positive, score: (positive + 2) / (votes + 4) }
  })
  const [baseline, ...others] = rows
  const old = others.find(row => row.id === previous)
  let first = baseline
  if (!paused && baseline.votes >= minVotes) {
    // A lower bar for retention avoids switching back and forth on small changes.
    if (old && old.votes >= minVotes && old.score >= 0.60 && old.score >= baseline.score + 0.05) first = old
    const challenger = others.filter(row => row.votes >= minVotes && row.score >= 0.70)
      .sort((a, b) => b.score - a.score)[0]
    if (challenger && challenger.score >= first.score + 0.10) first = challenger
  }
  return [first, ...rows.filter(row => row !== first)]
}

export function initOps(db, personas, { now = Date.now } = {}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS ops_runs (
      day TEXT PRIMARY KEY, at INTEGER NOT NULL, audit TEXT NOT NULL,
      ranking TEXT NOT NULL, messages TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS ops_feedback_window ON studies(created)
      WHERE status = 'done' AND rating IN (-1, 1) AND template IS NOT NULL;
  `)
  const aggregate = db.prepare(`
    WITH votes AS (
      SELECT template, rating, row_number() OVER (
        PARTITION BY workspace, template ORDER BY created DESC, id DESC
      ) AS position
      FROM studies
      WHERE status = 'done' AND rating IN (-1, 1) AND template IS NOT NULL
        AND workspace IS NOT NULL AND trim(workspace) <> ''
        AND created > ? AND created <= ? AND template IN (?, ?, ?)
    )
    SELECT template, count(*) AS votes, sum(rating = 1) AS positive
    FROM votes WHERE position = 1 GROUP BY template
  `)
  const latest = db.prepare('SELECT * FROM ops_runs ORDER BY day DESC LIMIT 1')
  const history = db.prepare('SELECT messages FROM ops_runs ORDER BY day DESC LIMIT 10')
  const write = db.prepare('INSERT OR REPLACE INTO ops_runs(day, at, audit, ranking, messages) VALUES (?, ?, ?, ?, ?)')
  const prune = db.prepare('DELETE FROM ops_runs WHERE at <= ?')

  function tick(force = false) {
    const at = now()
    const day = new Date(at).toISOString().slice(0, 10)
    const prior = latest.get()
    if (!force && prior?.day >= day) return false
    const previous = prior ? JSON.parse(prior.ranking)[0].id : presets[0].id
    const audit = auditLibrary(typeof personas === 'function' ? personas() : personas)
    const feedback = aggregate.all(at - 30 * dayMs, at, ...presets.map(p => p.id))
    const ranking = rankTemplates(feedback, previous, !audit.ok)
    const first = ranking[0]
    const action = !audit.ok ? '暂停自动调整，恢复默认顺序'
      : first.id === previous ? `保持「${first.title}」优先`
      : first.id === presets[0].id ? '推荐优势消失或样本不足，恢复「付费意愿」优先'
      : `已将「${first.title}」移至首位`
    const logs = [
      { at, agent: '画像质检', message: audit.ok ? '10,000 份画像通过完整性与查重检查'
        : `检查未通过，共 ${audit.total} 份，缺失编号 ${audit.missingIds}，重复编号 ${audit.duplicateIds}，内容重复 ${audit.duplicateProfiles}，字段异常 ${audit.incomplete}` },
      { at, agent: '反馈分析', message: '近 30 天有效评价数，' + ranking.map(r => r.title + ' ' + r.votes).join('、') },
      { at, agent: '模板优化', message: action },
    ]
    write.run(day, at, JSON.stringify(audit), JSON.stringify(ranking), JSON.stringify(logs))
    prune.run(at - 90 * dayMs)
    return true
  }

  function templates() {
    const row = latest.get()
    const order = row ? JSON.parse(row.ranking) : presets
    return order.map(({ id }) => ({ ...presets.find(p => p.id === id) }))
  }

  function snapshot() {
    const row = latest.get()
    const audit = row ? JSON.parse(row.audit) : null
    return {
      lastRun: row?.at ?? 0,
      audit,
      paused: !audit?.ok,
      ranking: row ? JSON.parse(row.ranking) : rankTemplates([], null, true),
      logs: history.all().flatMap(r => JSON.parse(r.messages)),
    }
  }

  return { tick, templates, snapshot }
}
