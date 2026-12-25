import test from 'node:test'
import assert from 'node:assert/strict'
import { matchPersonas } from '../server/match.mjs'
import { personas, searchPersonas } from '../server/personas.mjs'
import { fields } from '../server/features.mjs'

const ids = rows => rows.map(p => p.id)
const cn = q => matchPersonas({ q, region: 'cn' })

function ranked({ items, total }) {
  assert.ok(items.length > 0 && total >= items.length)
  assert.equal(new Set(ids(items)).size, items.length)
  let last = Infinity
  for (const p of items) {
    const { score, reasons, evidence, missing } = p.match
    assert.ok(Number.isFinite(score) && score > 0 && score <= 1)
    assert.ok(score <= last, '结果应按相关性从高到低排列')
    last = score
    assert.ok(reasons.length > 0 && reasons.every(r => typeof r === 'string' && r.trim()))
    assert.equal(new Set(reasons).size, reasons.length)
    if (evidence) assert.ok(fields(p).includes(evidence), '命中依据应能在本人的画像中找到')
    if (missing) assert.ok(missing.every(label => !reasons.includes(label)))
  }
}

test('深圳硬件研发中不能拍板的人，命中依据涵盖岗位和付款审批', () => {
  const result = cn('在深圳做硬件开发、自己不能拍板买工具的人')
  ranked(result)
  assert.equal(result.kind, 'vector')
  assert.ok(result.items.every(p => p.city === '深圳'))
  const person = result.items[0]
  assert.match(person.bio, /硬件/)
  assert.match(person.meeting.payer, /部门审批.*公司付款/)
  assert.match(person.match.reasons.join(' '), /硬件/)
  assert.match(person.match.reasons.join(' '), /公司付费|审批/)
  assert.match(person.match.evidence, /硬件|审批|公司付款/)
})

test('上海接娃的职场父母，前四位均有实际接送情境，弱匹配不冒充命中', () => {
  const result = cn('上海接娃的职场父母')
  ranked(result)
  const first = result.items.slice(0, 4)
  assert.equal(first.length, 4)
  for (const p of first) {
    assert.equal(p.city, '上海')
    assert.ok(p.tags.includes('职场父母'))
    assert.match(p.bio, /接送孩子|接孩子/)
    assert.match(p.match.reasons.join(' '), /接送孩子/)
    assert.match(p.match.evidence, /接送|接孩子/)
  }
  for (const p of result.items.filter(p => !/接送孩子|接孩子/.test(p.bio))) {
    assert.ok(!p.match.reasons.includes('接送孩子'))
    assert.ok(p.match.missing.includes('接送孩子'))
  }
})

test('免费替代、照片整理和数据导出均能追溯到具体行为', () => {
  const student = cn('在成都寻找免费替代品的大学生')
  ranked(student)
  const first = student.items[0]
  assert.equal(first.city, '成都')
  assert.equal(first.occupation, '大学生')
  assert.match(first.behaviors.join(' '), /免费替代/)
  assert.match(first.match.reasons.join(' '), /免费|替代/)
  const photos = cn('退休后整理重复照片的老人')
  ranked(photos)
  assert.ok(photos.items.slice(0, 4).some(p => /重复照片/.test(p.pains.join(' '))))
  const records = cn('定期导出自己的数据')
  ranked(records)
  assert.ok(records.items.every(p => /导出|迁移|取回|带走/.test(p.match.evidence)))
})

test('自然语言与筛选条件取交集，矛盾条件返回空结果', () => {
  const opts = { region: 'cn', q: '上海 30 至 50 岁女性 接娃', age: '40-49', tag: '职场父母' }
  const result = matchPersonas(opts)
  ranked(result)
  for (const p of result.items) {
    assert.equal(p.region, 'cn')
    assert.equal(p.city, '上海')
    assert.equal(p.gender, '女')
    assert.ok(p.age >= 40 && p.age <= 49 && p.tags.includes(opts.tag))
  }
  for (const change of [{ gender: '男' }, { city: '成都' }, { region: 'us' }, { age: '18-24' }]) {
    assert.equal(matchPersonas({ ...opts, ...change }).total, 0)
  }
})

test('自然语言年龄的区间、上下限和岁数均按完整画像校验边界', () => {
  for (const [q, min, max] of [
    ['25–35岁', 25, 35], ['25 岁到 35 岁', 25, 35], ['60岁以上', 60, Infinity],
    ['60+', 60, Infinity], ['25岁以下', 0, 25], ['32岁', 32, 32], ['30岁左右', 27, 33],
  ]) {
    const eligible = p => p.age >= min && p.age <= max
    const result = cn(q)
    const expected = personas.filter(p => p.region === 'cn' && eligible(p))
    assert.equal(result.total, expected.length, q)
    assert.ok(result.items.every(eligible), q)
  }
  assert.equal(cn('45岁至30岁').total, 0)
})

test('编号、姓名和大小写直达本人，同时尊重其他筛选条件', () => {
  for (const person of [personas[0], personas.find(p => p.region === 'us')]) {
    for (const q of [person.name, person.name.toUpperCase(), person.id.toLowerCase(), '  ' + person.id + '  ']) {
      const result = matchPersonas({ q })
      assert.equal(result.kind, 'exact')
      assert.deepEqual(ids(result.items), [person.id])
      assert.match(result.items[0].match.reasons.join(''), /编号|姓名/)
      assert.equal(matchPersonas({ q, gender: person.gender === '女' ? '男' : '女' }).total, 0)
    }
  }
  assert.deepEqual(ids(cn('ＣＮ－０００１').items), [personas[0].id])
})

test('相似画像按姓名与编号查询一致，排除本人且不污染原画像', () => {
  const seed = personas[0]
  const options = { region: seed.region, limit: 20 }
  const result = matchPersonas({ ...options, similar: seed.id })
  ranked(result)
  assert.equal(result.kind, 'similar')
  assert.equal(result.seed, seed.id)
  assert.ok(result.items.every(p => p.id !== seed.id && p.region === seed.region))
  assert.deepEqual(matchPersonas({ ...options, q: '找和' + seed.name + '相似的用户' }), result)
  assert.ok(personas.every(p => !Object.hasOwn(p, 'match')))
  assert.equal(matchPersonas({ similar: 'UNKNOWN-0000' }).total, 0)
})

test('排除自费会从会议纪要结果中移除个人买单情境，保留公司付费者', () => {
  const plain = cn('会议纪要')
  const filtered = cn('会议纪要，排除自费')
  ranked(filtered)
  const personal = p => /自付|自费|自己出/.test(p.meeting?.payer ?? '')
  assert.ok(plain.items.some(personal))
  assert.ok(filtered.excluded.includes('个人付费'))
  assert.ok(filtered.items.some(p => p.meeting?.payer.includes('公司付款')))
  assert.ok(!filtered.items.some(personal))
  assert.ok(filtered.total < plain.total)
  const excludedOnly = cn('排除自费')
  assert.ok(excludedOnly.items.length > 0 && !excludedOnly.items.some(personal))
})

test('分页与整页顺序一致，越界页仍保留总数，非法页码安全回退', () => {
  const opts = { q: '创业者', region: 'cn' }
  const both = matchPersonas({ ...opts, limit: 28 })
  ranked(both)
  const first = matchPersonas({ ...opts, limit: '14', page: '1' })
  const second = matchPersonas({ ...opts, limit: '14', page: '2' })
  assert.ok(second.items.length > 0)
  assert.equal(second.total, both.total)
  assert.deepEqual([...first.items, ...second.items], both.items)
  assert.deepEqual(matchPersonas({ ...opts, page: -5, limit: 'abc' }), matchPersonas(opts))
  const beyond = matchPersonas({ ...opts, limit: 500, page: both.total + 1 })
  assert.equal(beyond.total, both.total)
  assert.equal(beyond.limit, 100)
  assert.deepEqual(beyond.items, [])
})

test('未知查询没有虚假推荐，原文片段仍可命中，空查询沿用浏览顺序', () => {
  const none = cn('zzqvkh不存在的场景词')
  assert.deepEqual(none.items, [])
  assert.equal(none.total, 0)
  const literal = cn('收齐每个项目的尾款')
  ranked(literal)
  assert.match(literal.items[0].match.evidence, /收齐每个项目的尾款/)
  const opts = { region: 'cn', q: '  ', age: '30-49', page: 2, limit: 7, tag: '都市白领' }
  assert.deepEqual(matchPersonas(opts), searchPersonas(opts))
})

test('精确原话优先，仍显示近义结果和角色的原始依据', () => {
  const r=cn('按场结算')
  ranked(r)
  assert.ok(r.total>1)
  assert.equal(r.items[0].id,'CN-0003')
  assert.match(r.items[0].match.evidence,/按场结算/)
  assert.equal(cn('要自己掏钱买设计软件的创意工作者').items[0].id,'CN-0001')
  assert.equal(cn('学生 不想包月').items[0].id,'CN-0003')
})

test('从口语搜索进入找相似，可保留城市、年龄和性别约束', () => {
  const a=cn('上海 25到40岁 女 设计师')
  assert.deepEqual(a.scope,{city:'上海',age:'25-40 岁',gender:'女'})
  assert.ok(a.items.length)
  const near=matchPersonas({region:'cn',similar:a.items[0].id,...a.scope})
  assert.ok(near.items.length)
  assert.ok(near.items.every(p=>p.city==='上海'&&p.gender==='女'&&p.age>=25&&p.age<=40))
})
