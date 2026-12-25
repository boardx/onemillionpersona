// node scripts/quick-scan-test.mjs [--live]
// One Chinese QA start. Neither market submits a study or checkout.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { cnRoleClues } from '../server/role-clue-cn.mjs'
import { usRoleClues } from '../server/role-clue-us.mjs'
import { cnTopics, usTopics } from '../server/library.mjs'

const live = process.argv.includes('--live')
const origin = live ? 'https://viewx.us' : 'http://127.0.0.1:8787'
const prefix = 'artifacts/growth/018-' + (live ? 'live-' : '')
const sizes = [{ width: 390, height: 844 }, { width: 1280, height: 904 }]
await mkdir('artifacts/growth', { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true })

async function visit(region) {
  const cn = region === 'cn'
  const path = cn ? '/?src=qa' : '/us/library/?src=qa'
  const context = await browser.newContext({ viewport: sizes[0], serviceWorkers: 'block', reducedMotion: 'reduce' })
  const page = await context.newPage()
  page.setDefaultTimeout(22_000)
  const errors = []
  let starts = 0
  page.on('pageerror', e => errors.push(e.message))
  await context.route('**/*', route => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin === origin && req.method() === 'GET') return route.continue()
    if (cn && !starts && req.url() === origin + '/api/start' && req.method() === 'POST' &&
        req.postDataJSON()?.source === 'qa') {
      starts++
      return route.continue()
    }
    errors.push('Blocked ' + req.method() + ' ' + url.pathname)
    return route.abort()
  })
  try {
    const response = await page.goto(origin + path)
    assert.ok(response?.ok(), path + ' HTTP ' + response?.status())
    await exercise(page, region)
    assert.equal(starts, cn ? 1 : 0)
  } finally {
    await context.close()
  }
  assert.deepEqual(errors, [], path)
  console.log(path, 'passed at 390 and 1280, QA starts:', starts, 'study submissions: 0')
}

async function exercise(page, region) {
  const cn = region === 'cn'
  const clues = cn ? cnRoleClues : usRoleClues
  const topicIds = key => (cn ? cnTopics : usTopics).find(t => t.key === key).ids
  const query = cn ? '接娃的职场父母' : 'shoppers who got a ready-for-pickup text'
  const input = page.locator(cn ? '#discovery input[type=search]' : '#q')
  const ready = page.locator(cn ? '#results:not([aria-busy]) .cards article' : '#profiles[aria-busy=false] article').first()
  const grid = page.locator(cn ? '#results .cards' : '#profiles')
  const toggle = page.locator('#result-summary [data-action=quick-scan]')
  const control = mode => page.locator('#view-controls button[data-view=' + mode + ']')
  const ids = () => grid.locator(cn ? 'article[data-id]' : 'article button[data-id]').evaluateAll(nodes => nodes.map(n => n.dataset.id))
  const card = id => grid.locator(cn ? 'article[data-id="' + id + '"]' : 'article:has(button[data-id="' + id + '"])')
  const members = () => page.locator('#selection [data-remove]').evaluateAll(nodes => nodes.map(n => n.dataset.remove))
  const quota = () => page.locator('#sidebar .quota progress').evaluate(n => [n.value, n.max])
  await ready.waitFor()
  const picked = cn ? [] : await members()
  assert.equal(picked.length, cn ? 0 : 2)
  const remaining = cn && await quota()
  const draft = 'What changed the last time you collected an order?'
  if (!cn) await page.fill('#question', draft)

  async function search(q) {
    const pending = page.waitForResponse(res => {
      const url = new URL(res.url())
      return url.pathname === (cn ? '/api/personas' : '/api/library') && url.searchParams.get('q') === q
    })
    await input.fill(q)
    if (!cn) await page.click('#search')
    const response = await pending
    assert.ok(response.ok(), q + ' HTTP ' + response.status())
    assert.equal(new URL(response.url()).searchParams.get('region'), region)
    const { items } = await response.json()
    await ready.waitFor()
    assert.deepEqual(await ids(), items.map(p => p.id), q)
    return items
  }

  async function checkView(quick, order, q) {
    assert.equal(await input.inputValue(), q)
    assert.deepEqual(await ids(), order)
    if (cn) {
      assert.equal(await toggle.getAttribute('aria-pressed'), String(quick))
      assert.equal(await grid.evaluate(n => n.classList.contains('quick-scan')), quick)
      assert.deepEqual(await quota(), remaining)
      if (picked.length) assert.equal(await page.innerText('#tray .selection b'), '已选 ' + picked.length + ' 人')
    } else {
      assert.equal(await grid.getAttribute('data-view'), quick ? 'quick' : 'full')
      assert.equal(await control('quick').getAttribute('aria-pressed'), String(quick))
      assert.equal(await control('full').getAttribute('aria-pressed'), String(!quick))
      assert.deepEqual(await members(), picked)
      assert.equal(await page.inputValue('#question'), draft)
    }
    const selected = await grid.locator(cn ? 'article.selected:has(.pick.picked)' : 'button[data-id][aria-pressed=true]')
      .evaluateAll(nodes => nodes.map(n => n.dataset.id))
    assert.deepEqual(selected, order.filter(id => picked.includes(id)))
    if (!quick) assert.equal(await grid.locator('[data-role-clue]:visible').count(), 0)
  }

  async function checkClues(expected) {
    assert.equal(await grid.locator('[data-role-clue]:visible').count(), expected.length * 2)
    for (const id of expected) {
      for (const field of ['clue', 'contrast']) {
        const text = card(id).locator('[data-role-clue=' + field + ']')
        assert.ok(await text.isVisible(), id + ' ' + field)
        assert.equal(await text.innerText(), clues[id][field], id + ' ' + field)
      }
    }
  }

  const items = await search(query)
  const order = items.map(p => p.id)
  const expected = topicIds(cn ? 'family' : 'shopper')
  assert.deepEqual(new Set(order.slice(0, 3)), new Set(expected))
  for (const p of items.slice(0, 3)) assert.deepEqual(p.roleClue, clues[p.id])
  await checkView(false, order, query)
  for (const size of sizes) {
    await page.setViewportSize(size)
    if (cn) await toggle.click()
    else if (size.width === 390) await page.click('#quick-entry')
    else await control('quick').click()
    await checkView(true, order, query)
    await checkClues(expected)
    const id = order.find(id => !picked.includes(id))
    await card(id).locator(cn ? '.pick' : 'button[data-id]').click()
    picked.push(id)
    await checkView(true, order, query)
    await capture(page, region, size.width)
    await (cn ? toggle : control('full')).click()
    await checkView(false, order, query)
  }

  // The same IDs have original case clues. None belong to the alternate exercise.
  const alternate = cn ? '我想采访在商场女装店买外套时，自己上身试过同款两个尺码的顾客。'
    : 'Could I speak with someone whose video call kept dropping while they were interviewing for a job from home?'
  const cases = await search(alternate)
  const otherIds = cases.map(p => p.id)
  assert.deepEqual(new Set(otherIds), new Set(topicIds(cn ? 'buyer' : 'applicant')))
  for (const quick of [false, true]) {
    if (quick) await (cn ? toggle : control('quick')).click()
    await checkView(quick, otherIds, alternate)
    assert.equal(await grid.locator('[data-role-clue]').count(), 0)
    if (!cn) assert.equal(await page.isVisible('#scan-fallback'), quick)
    for (const { id, match } of cases) {
      assert.equal(match.example.key, cn ? 'apparel' : 'video')
      const row = card(id)
      const content = await row.innerText()
      for (const line of Object.values(clues[id])) assert.ok(!content.includes(line), id + ' stale role clue')
      const link = row.locator('.scenario-link')
      assert.ok(await link.isVisible())
      assert.equal(await link.getAttribute('href'), (cn ? '/cn/fit/' : '/us/video/') + '?id=' + id + '&src=qa')
    }
  }
  if (!cn) {
    for (const [side, other] of [['pickup', 'shopper'], ['delivery', 'receiver']]) {
      await page.click('#role-practice [data-scan-cases=' + side + ']')
      const both = [...topicIds(side), ...topicIds(other)]
      assert.deepEqual(new Set(await ids()), new Set(both))
      await checkView(true, await ids(), '')
      await checkClues(both)
      assert.equal(await page.isVisible('#pickup-guide'), side === 'pickup')
      assert.equal(await page.isVisible('#dispatch-guide'), side === 'delivery')
    }
  }
}

async function capture(page, region, width) {
  const label = region + '-scan-' + width
  await page.mouse.move(0, 0)
  const overflow = await page.locator(region === 'cn' ? '#result-summary' : '#directory').evaluate(async node => {
    await document.fonts.ready
    node.scrollIntoView({ block: 'start', behavior: 'instant' })
    const nodes = [document.documentElement, node, ...document.querySelectorAll('[data-role-clue]')]
    return nodes.filter(n => n.clientWidth && n.scrollWidth > n.clientWidth + 1)
      .map(n => [n.id || n.textContent, n.clientWidth, n.scrollWidth])
  })
  assert.deepEqual(overflow, [], label)
  await page.screenshot({ path: prefix + label + '.png', animations: 'disabled' })
}

try {
  await visit('cn')
  await visit('us')
} finally {
  await browser.close()
}
