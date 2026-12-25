// node scripts/expert-search-test.mjs [--live]
// Only the Chinese page starts a QA workspace. Never submit a study or checkout.
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { cnExpertChecks } from '../server/expert-check-cn.mjs'
import { usExpertChecks } from '../server/expert-check-us.mjs'

const current=process.argv.includes('--cases')
const queries = JSON.parse(await readFile(new URL('../docs/growth/evidence/'+(current?'017':'016')+'/queries.json', import.meta.url), 'utf8'))
assert.equal(queries.length, 8)
assert.equal(new Set(queries.map(row => row.q)).size, 8)
const live = process.argv.includes('--live')
const origin = live ? 'https://viewx.us' : 'http://127.0.0.1:8787'
const prefix = 'artifacts/growth/'+(current?'017':'016')+'-' + (live ? 'live-' : '')
const errors = []
await mkdir('artifacts/growth', { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true })

async function visit(region) {
  const cn = region === 'cn'
  const path = cn ? '/?src=qa' : '/us/experts/?src=qa'
  const cases = queries.filter(row => row.region === region)
  assert.equal(cases.length, 4)
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
  const page = await context.newPage()
  page.setDefaultTimeout(22_000)
  page.on('pageerror', e => errors.push(region + ' ' + e.message))
  let starts = 0
  await context.route('**/*', route => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin === origin && req.method() === 'GET') return route.continue()
    if (cn && !starts && req.method() === 'POST' && req.url() === origin + '/api/start' &&
        req.postDataJSON()?.source === 'qa') {
      starts++
      return route.continue()
    }
    errors.push('Blocked ' + req.method() + ' ' + url.pathname)
    return route.abort()
  })
  try {
    const res = await page.goto(origin + path)
    assert.ok(res?.ok(), path + ' HTTP ' + res?.status())
    assert.equal(new URL(page.url()).origin, origin)
    if (cn) {
      await page.locator('.collection a[href="#library"][aria-current=page]').waitFor()
      await page.locator('#results:not([aria-busy]) .persona').first().waitFor()
    } else {
      await page.locator('#expert-search:enabled').waitFor()
    }
    for (const [index, row] of cases.entries()) await search(page, row, index === 0)
    assert.equal(starts, cn ? 1 : 0)
    console.log(path, 'passed, QA starts:', starts)
  } finally {
    await context.close()
  }
}

async function capture(page, region, card) {
  for (const [width, height] of [[320, 720], [390, 844], [1280, 904]]) {
    await page.setViewportSize({ width, height })
    await page.mouse.move(0, 0)
    const label = region + '-expert-' + width
    const { overflow, needed } = await card.evaluate(async (node, region) => {
      await document.fonts.ready
      const start = document.querySelector(region === 'cn' ? '#discovery' : '#directory')
      const nodes = [document.documentElement, start, node, ...node.querySelectorAll('details, [data-check]')]
      const overflow = nodes.filter(el => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
        .map(el => [el.id || el.tagName, el.scrollWidth, el.clientWidth])
      const needed = Math.ceil(node.getBoundingClientRect().bottom - start.getBoundingClientRect().top) + 90
      return { overflow, needed }
    }, region)
    if (overflow.length) errors.push([label, ...overflow])
    // Keep the search and the whole expanded result together, including on a narrow screen.
    await page.setViewportSize({ width, height: Math.max(height, needed) })
    await page.locator(region === 'cn' ? '#discovery' : '#directory').evaluate(node => {
      window.scrollTo({ top: window.scrollY + node.getBoundingClientRect().top - 12, behavior: 'instant' })
    })
    const visible = await card.locator('[data-check]').evaluateAll(nodes =>
      nodes.map(n => n.getBoundingClientRect().top >= 0 && n.getBoundingClientRect().bottom <= innerHeight))
    assert.deepEqual(visible, [true, true], label + ' prompts offscreen')
    await page.screenshot({ path: prefix + label + '.png', animations: 'disabled' })
  }
  await page.setViewportSize({ width: 390, height: 844 })
}

async function prompts(details, id, expected) {
  await details.waitFor()
  assert.equal(await details.locator('[data-check]').count(), 2)
  for (const key of ['ask', 'verify']) {
    const field = details.locator('[data-check=' + key + ']')
    assert.ok(await field.isVisible(), id + ' hidden ' + key)
    assert.equal(await field.innerText(), expected[key], id + ' ' + key)
  }
}

async function search(page, { region, q, industry, track }, screenshot) {
  const cn = region === 'cn'
  const input = page.locator(cn ? '#discovery input[type=search]' : '#expert-search')
  const roster = page.locator('#profiles article button[data-id]')
  const selected = () => page.locator('#selection .member b').allInnerTexts()
  const before = cn ? [] : await selected()
  const total = cn ? 0 : await roster.count()
  if (!cn) {
    assert.ok(before.length > 0)
    assert.equal(await page.inputValue('#industry'), 'all')
    assert.equal(await page.inputValue('#track'), 'all')
  }
  const [response] = await Promise.all([
    page.waitForResponse(res => {
      const url = new URL(res.url())
      return url.pathname === '/api/personas' && url.searchParams.get('q') === q
    }),
    (async () => {
      await input.fill(q)
      if (!cn) await page.locator('#expert-find').click()
    })(),
  ])
  assert.ok(response.ok(), region + ' search HTTP ' + response.status())
  const params = new URL(response.url()).searchParams
  assert.equal(params.get('region'), region)
  assert.equal(params.get('expert') || '', cn ? '' : 'all')
  for (const key of ['industry', 'age', 'gender', 'tag', 'city', 'similar']) assert.ok(!params.get(key), key)
  const { items } = await response.json()
  const first = items[0]
  assert.ok(first?.expert, 'Expected an expert for ' + q)
  const { id, expert } = first
  assert.equal(expert.industry, industry, id)
  assert.equal(expert.track, track, id)
  const expected = (cn ? cnExpertChecks : usExpertChecks)[id]
  assert.ok(expected, id + ' missing check fixture')
  assert.deepEqual(first.expertCheck, expected)
  const card = page.locator(cn ? '#results:not([aria-busy]) .cards article' : '#profiles[aria-busy=false] article').first()
  await card.waitFor()
  const identity = cn ? card : card.locator('button[data-id]')
  assert.equal(await identity.getAttribute('data-id'), id, 'First rendered card differs from first match')
  assert.ok(await card.locator((cn ? '.domain b.' : '.identity span.') + track).isVisible(), id + ' track')
  if (cn) assert.ok((await card.locator('.domain').innerText()).includes(industry), id + ' industry')
  else assert.equal(await card.locator('.identity small').innerText(), expert.en.industry)
  if(current){
    const note = card.locator(cn ? '.match-caveat' : '.case-scope')
    assert.ok(await note.isVisible())
    if(!first.match.caseTerms.length)assert.match(await note.innerText(),/仅按行业|industry and perspective only/)
    for(const w of first.match.caseTerms)assert.ok((await note.innerText()).includes(w))
  }
  await card.locator('details.expert-check summary').click()
  await prompts(card.locator('details.expert-check[open]'), id, expected)
  if (screenshot) await capture(page, region, card)
  if (cn) {
    await card.locator('.open-specialist').click()
    await prompts(page.locator('dialog[open] details.expert-check[open]'), id, expected)
    await page.locator('dialog[open] .modal-top [data-action=close]').click()
  } else {
    const legacy = await card.locator('details dl dd:visible').allInnerTexts()
    assert.deepEqual(legacy.slice(0, 3), [expert.en.method, expert.en.probe, expert.en.limit])
    assert.deepEqual(await selected(), before)
    // Customize the default panel so a reset to the two defaults cannot pass as preservation.
    if (screenshot && await identity.getAttribute('aria-pressed') === 'false') {
      await identity.click()
      assert.equal(await identity.getAttribute('aria-pressed'), 'true')
    }
    const current = await selected()
    await page.locator('#expert-clear').click()
    assert.equal(await input.inputValue(), '')
    assert.equal(await roster.count(), total)
    assert.deepEqual(await selected(), current)
    assert.equal(await page.locator('#profiles button[aria-pressed=true]').count(), current.length)
  }
  console.log(region, id, industry, track, cn ? expert.title : expert.en.title)
}

try {
  await visit('cn')
  await visit('us')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
