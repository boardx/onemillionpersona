// Usage: node scripts/vector-smoke.mjs [http://127.0.0.1:8787]
// Public read-only checks. No session, credentials, retries or redirects.
import assert from 'node:assert/strict'

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:8787')
assert.ok(['http:', 'https:'].includes(base.protocol) && !base.username && !base.password &&
  !base.search && !base.hash && base.pathname === '/', '请提供不含登录信息、路径或查询参数的 HTTP(S) 站点地址')

let requests = 0
const nonempty = value => typeof value === 'string' && value.trim().length > 0

async function search(label, params) {
  const url = new URL('/api/personas', base)
  const { page = 1, limit = 4 } = params
  url.search = new URLSearchParams({ mode: 'vector', region: 'cn', ...params, limit })
  const start = performance.now()
  const response = await fetch(url, {
    method: 'GET', credentials: 'omit', redirect: 'error',
    headers: { accept: 'application/json' }, signal: AbortSignal.timeout(20_000),
  })
  requests++
  assert.equal(response.status, 200, `${label} 返回 HTTP ${response.status}`)
  const data = await response.json()
  assert.equal(data.page, page, `${label} 页码不符`)
  assert.equal(data.limit, limit, `${label} 每页条数不符`)
  assert.ok(Number.isSafeInteger(data.total) && data.total >= 0, `${label} 总数无效`)
  assert.ok(Array.isArray(data.items), `${label} 缺少画像列表`)
  const expected = Math.min(limit, Math.max(0, data.total - (page - 1) * limit))
  assert.equal(data.items.length, expected, `${label} 分页数量与总数不符`)
  const ids = new Set()
  for (const person of data.items) {
    assert.ok(nonempty(person.id) && !ids.has(person.id), `${label} 画像编号缺失或重复`)
    ids.add(person.id)
    const where = label + ' ' + person.id
    assert.equal(person.region, 'cn', `${where} 地区筛选未生效`)
    assert.ok([person.name, person.occupation, person.city, person.gender].every(nonempty) &&
      Number.isInteger(person.age) && Array.isArray(person.tags), `${where} 画像字段不完整`)
    const { score, reasons } = person.match ?? {}
    assert.ok(Number.isFinite(score) && score >= 0 && score <= 1, `${where} 匹配分数无效`)
    assert.ok(Array.isArray(reasons) && reasons.length && reasons.every(nonempty), `${where} 缺少可读的匹配理由`)
  }
  console.log(`${label}　共 ${data.total} 条，本页 ${data.items.length} 条，${Math.round(performance.now() - start)} ms`)
  return data
}

// Check relevant examples anywhere on the page, without pinning scores or ranks.
const students = await search('学生与预算', { q: '预算有限的大学生' })
assert.ok(students.items.some(p => p.tags.includes('在校学生') || /学生|研究生/.test(p.occupation)),
  '首屏未找到学生画像')

const developers = await search('职业别称', { q: '深圳程序员' })
assert.ok(developers.items.some(p => p.city === '深圳' && /软件|程序员|开发|编程|写代码/.test(p.occupation + p.bio)),
  '首屏未找到深圳软件开发者')

const named = await search('姓名', { q: '林知夏' })
assert.ok(named.items.some(p => p.name === '林知夏'), '首屏未命中指定姓名')

const parents = await search('城市与家庭场景', { q: '上海接娃的职场父母' })
assert.ok(parents.items.some(p => p.city === '上海' &&
  (p.tags.includes('职场父母') || /孩子|接娃|亲子/.test(p.bio))), '首屏未找到上海家长画像')

const similar = await search('相似画像', { similar: 'CN-0001' })
assert.ok(similar.items.length && similar.items.every(p => p.id !== 'CN-0001'), '相似画像结果为空或包含自己')

const filtered = await search('组合筛选', { q: '设计师', age: '25-34', gender: '女', city: '上海' })
assert.ok(filtered.items.length && filtered.items.every(p =>
  p.age >= 25 && p.age <= 34 && p.gender === '女' && p.city === '上海'), '年龄、性别或城市筛选不符')

// A contradictory region/city pair tests an empty page even with fuzzy matching.
const none = await search('无命中', { q: '设计师', city: '巴黎' })
assert.equal(none.total, 0, '中国范围内的巴黎筛选应为空')

const first = await search('分页 1', { q: '在校学生', page: 1 })
const second = await search('分页 2', { q: '在校学生', page: 2 })
assert.equal(first.total, second.total, '同一查询的总数发生变化')
const firstIds = new Set(first.items.map(p => p.id))
assert.ok(second.items.length && second.items.every(p => !firstIds.has(p.id)), '第二页为空或与第一页重复')
console.log(`${base.origin} 向量画像冒烟检查通过，共 ${requests} 次公开 GET 请求。`)
