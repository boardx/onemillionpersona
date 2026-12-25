// node scripts/decisions-test.mjs [--live]
// One fresh Chinese QA workspace, no growth events, study or checkout submissions.
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { cnStarting } from '../server/starting-cn.mjs'
import { usStarting } from '../server/starting-us.mjs'
import { cnTopics, usTopics } from '../server/library.mjs'
import { cnProbes } from '../server/probes-cn.mjs'
import { usProbes } from '../server/probes-us.mjs'

const live = process.argv.includes('--live')
const origin = live ? 'https://viewx.us' : 'http://127.0.0.1:8787'
const prefix = 'artifacts/growth/014-' + (live ? 'live-' : '')
const layoutErrors = []
const widths = [[320, 720], [390, 844], [1280, 904]]
await mkdir('artifacts/growth', { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true })

async function visit(path, check) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
  const page = await context.newPage()
  page.setDefaultTimeout(22_000)
  const errors = []
  const cn = path === '/?src=qa'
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
    assert.equal(new URL(page.url()).origin, origin)
    await check(page)
    assert.equal(starts, cn ? 1 : 0)
  } finally {
    await context.close()
  }
  assert.deepEqual(errors, [], path)
  console.log(path, 'passed, QA starts:', starts)
}

async function capture(page, name, selector) {
  const preview = selector === '#preview-content'
  for (const [width, height] of widths) {
    const label = name + '-' + width
    await page.setViewportSize({ width, height })
    await page.mouse.move(0, 0)
    const result = await page.locator(selector).evaluate(async (target, preview) => {
      await document.fonts.ready
      window.scrollTo({ top: 0, behavior: 'instant' })
      const modal = target.closest('dialog[open]')
      const area = modal || target
      const nodes = [document.documentElement, area, ...area.querySelectorAll('button, article, [data-field], dd')]
      const overflow = nodes.filter(n => n.clientWidth && n.scrollWidth > n.clientWidth + 1)
        .map(n => [n.id || n.tagName, n.scrollWidth, n.clientWidth])
      if (!preview) {
        const rect = target.getBoundingClientRect()
        if (rect.top < 0 || rect.bottom > innerHeight) overflow.push(['Entry below fold', rect.bottom, innerHeight])
      }
      return { overflow, height: modal ? Math.ceil(modal.scrollHeight / 0.9) + 4 : target.offsetHeight + 32 }
    }, preview)
    if (result.overflow.length) layoutErrors.push([label, ...result.overflow])
    if (preview) {
      // Keep the initial viewport realistic. Extend only the comparison shot to include both complete cards.
      await page.setViewportSize({ width, height: Math.max(height, result.height) })
      await page.locator(selector).evaluate(target => {
        const modal = target.closest('dialog[open]')
        if (modal) modal.scrollTop = 0
        else target.scrollIntoView({ block: 'start', behavior: 'instant' })
      })
      const flips = await page.locator('[data-preview-id] [data-field=flip]').evaluateAll(nodes =>
        nodes.map(n => n.getBoundingClientRect().bottom <= innerHeight && n.getBoundingClientRect().top >= 0))
      assert.deepEqual(flips, [true, true], label + ' incomplete comparison')
    }
    await page.screenshot({ path: prefix + label + '.png', animations: 'disabled' })
  }
}

async function comparison(page, market, ids, screenshot) {
  const cn = market === 'cn'
  const starting = cn ? cnStarting : usStarting
  const probes = cn ? cnProbes : usProbes
  const panel = page.locator('#preview-content')
  await panel.waitFor()
  if (!cn) {
    const lens = panel.locator('[data-lens=decision]')
    if (await lens.getAttribute('aria-pressed') !== 'true') await lens.click()
    assert.equal(await lens.getAttribute('aria-pressed'), 'true')
  }
  const cards = panel.locator('[data-preview-id]')
  assert.deepEqual(await cards.evaluateAll(nodes => nodes.map(n => n.dataset.previewId)), ids)
  for (const [i, id] of ids.entries()) {
    for (const key of ['decision', 'flip']) {
      const line = cards.nth(i).locator('[data-field=' + key + ']' + (cn ? '' : ' dd'))
      assert.ok(await line.isVisible(), id + ' missing ' + key)
      assert.equal(await line.innerText(), starting[id][key], id + ' ' + key)
    }
  }
  if (screenshot) await capture(page, market + '-decision', '#preview-content')
  const download = page.locator(cn ? 'dialog[open] [data-action=field-download]' : '#download')
  const [file] = await Promise.all([page.waitForEvent('download'), download.click()])
  assert.match(file.suggestedFilename(), /\.txt$/i)
  const text = await readFile(await file.path(), 'utf8')
  assert.doesNotMatch(text, /(?:CN|US)-\d{4}/i)
  for (const [id, { decision, flip }] of Object.entries(starting)) {
    assert.equal(text.includes(decision), ids.includes(id), id + ' decision in guide')
    assert.equal(text.includes(flip), ids.includes(id), id + ' evidence in guide')
    assert.ok(!text.includes(probes[id].reply), id + ' fictional reply in guide')
  }
}

async function chinese(page) {
  const select = page.locator('.starting-entry select[name=starting-topic]')
  const open = page.locator('.starting-entry [data-action=starting-open]')
  await select.waitFor()
  const keys = await select.locator('option').evaluateAll(options => options.map(o => o.value))
  assert.deepEqual(keys.sort(), ['buyer', 'family', 'retail', 'student'])
  const initial = cnTopics.find(topic => topic.key === 'retail')
  assert.equal(await select.inputValue(), initial.key)
  assert.equal(await open.innerText(), cnStarting[initial.ids[0]].decision)
  await capture(page, 'cn-start', '.starting-entry')
  for (const key of ['student', 'buyer', 'family', 'retail']) {
    const ids = cnTopics.find(topic => topic.key === key).ids.slice(0, 2)
    await select.selectOption(key)
    assert.equal(await open.innerText(), cnStarting[ids[0]].decision)
    await open.click()
    await comparison(page, 'cn', ids, key === 'student')
    await page.locator('dialog[open] [data-action=close]').click()
    await page.locator('dialog[open]').waitFor({ state: 'hidden' })
  }
}

async function english(page) {
  const open = page.locator('#preview-panel')
  await page.locator('#preview-panel:enabled').waitFor()
  assert.equal(await open.getAttribute('aria-expanded'), 'false')
  for (const { key, ids } of usTopics) {
    const initial = key === 'delivery'
    if (!initial) {
      await page.locator('#topics [data-topic=' + key + ']').click()
      await page.locator('#profiles[aria-busy=false]').waitFor()
    }
    assert.equal(await page.innerText('#preview-decision'), usStarting[ids[0]].decision)
    if (initial) {
      await capture(page, 'us-start', '.preview-invite')
      await open.click()
    }
    assert.equal(await open.getAttribute('aria-expanded'), 'true')
    await comparison(page, 'us', ids.slice(0, 2), initial)
    if (initial) {
      await page.locator('#preview-content [data-lens=moment]').click()
      assert.equal(await page.locator('[data-preview-id] [data-field=decision]').count(), 0)
    }
  }
}

try {
  await visit('/?src=qa', chinese)
  await visit('/us/library/?src=qa', english)
  assert.deepEqual(layoutErrors, [], 'Entry or preview layout problems')
} finally {
  await browser.close()
}
