// node scripts/scenarios-test.mjs [--live]
// These two standalone tools only need same-origin reads. Block all POSTs, including QA starts.
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { cnApparel } from '../server/apparel-cn.mjs'
import { usVideo } from '../server/video-us.mjs'

const live = process.argv.includes('--live')
const origin = live ? 'https://viewx.us' : 'http://127.0.0.1:8787'
const prefix = 'artifacts/growth/013-' + (live ? 'live-' : '')
const scenes = {
  fit: ['CN-0009', 'CN-0036'],
  stock: ['CN-0020', 'CN-0089'],
  return: ['CN-0032', 'CN-0120'],
}
// Expected companion call and the role able to verify the selected detail.
const calls = {
  'US-0019': ['US-0054', 'hiring'],
  'US-0054': ['US-0019', 'applicant'],
  'US-0277': ['US-0140', 'applicant'],
  'US-0140': ['US-0277', 'hiring'],
  'US-0146': ['US-0078', 'hiring'],
  'US-0078': ['US-0146', 'applicant'],
}
const widths = [[320, 720], [390, 844], [1280, 904]]
const layoutErrors = []
await mkdir('artifacts/growth', { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true })

async function visit(path, scenario, check) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
  const page = await context.newPage()
  page.setDefaultTimeout(22_000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url())
  })
  await context.route('**/*', route => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin === origin && req.method() === 'GET') return route.continue()
    errors.push('Blocked ' + req.method() + ' ' + url.pathname)
    return route.abort()
  })
  try {
    const [api, response] = await Promise.all([
      page.waitForResponse(origin + '/api/scenarios?case=' + scenario),
      page.goto(origin + path),
    ])
    assert.ok(response?.ok(), path + ' HTTP ' + response?.status())
    assert.equal(new URL(page.url()).origin, origin)
    assert.ok(api.ok(), scenario + ' HTTP ' + api.status())
    await check(page)
  } finally {
    await context.close()
  }
  assert.deepEqual(errors, [], path)
  console.log(path, 'passed, GET only')
}

async function layout(page, name, id, capture) {
  for (const [width, height] of widths) {
    await page.setViewportSize({ width, height })
    const overflow = await page.evaluate(async () => {
      await document.fonts.ready
      window.scrollTo({ top: 0, behavior: 'instant' })
      const nodes = [document.documentElement, ...document.querySelectorAll('body, main, section, article, button, details, p, h1, h2, h3, blockquote')]
      return nodes.filter(n => n.clientWidth && n.scrollWidth > n.clientWidth + 1)
        .map(n => [n.id || n.className || n.tagName, n.scrollWidth, n.clientWidth])
    })
    if (overflow.length) layoutErrors.push([id, width, ...overflow])
    if (capture) {
      // Capture in a single viewport. Some Chrome builds repeat the first tile in fullPage screenshots.
      await page.mouse.move(0, 0)
      await page.setViewportSize({ width, height: await page.evaluate(() => document.documentElement.scrollHeight) })
      await page.screenshot({ path: prefix + name + '-' + width + '.png', animations: 'disabled' })
    }
  }
}

async function checkGuide(page, ids, data) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator('#download').click()])
  assert.match(file.suggestedFilename(), /\.txt$/i)
  const guide = await readFile(await file.path(), 'utf8')
  assert.doesNotMatch(guide, /(?:CN|US)-\d{4}/i)
  for (const [id, { screener, probeCase, probe, preview, answer }] of Object.entries(data)) {
    assert.equal(guide.includes(screener.ask), data === cnApparel && ids.includes(id), id + ' screener in guide')
    assert.equal(guide.includes(probe), ids.includes(id), id + ' open question in guide')
    for (const text of [answer, probeCase.reply, probeCase.question, preview.moment, screener.pass, screener.redirect]) {
      assert.ok(!guide.includes(text), id + ' fictional response or rehearsal notes leaked')
    }
  }
}

async function active(page, attr, key) {
  const selector = '[' + attr + '][aria-pressed=true]'
  assert.equal(await page.locator(selector).getAttribute(attr), key)
}

async function fit(page) {
  await page.locator('[data-id="CN-0009"][aria-pressed=true]').waitFor()
  await active(page, 'data-scene', 'fit')
  for (const [scene, ids] of Object.entries(scenes)) {
    await page.locator('[data-scene="' + scene + '"]').click()
    await active(page, 'data-scene', scene)
    for (const [index, id] of ids.entries()) {
      const role = index ? 'staff' : 'buyer'
      const button = page.locator('[data-role="' + role + '"][data-id="' + id + '"]')
      await button.click()
      await active(page, 'data-id', id)
      assert.equal(new URL(page.url()).searchParams.get('id'), id)
      const { preview, probeCase, screener, probe } = cnApparel[id]
      assert.ok((await button.innerText()).includes(preview.moment), id + ' preview')
      assert.equal(await page.innerText('#question'), probeCase.question)
      assert.equal(await page.innerText('#ask'), screener.ask)
      assert.equal(await page.innerText('#probe'), probe)
      assert.equal(await page.locator('#reply').isVisible(), false)
      assert.equal(await page.locator('#pass').isVisible(), false)
      await page.locator('#reveal').click()
      assert.equal(await page.getAttribute('#reveal', 'aria-expanded'), 'true')
      await page.locator('#reply').waitFor()
      assert.equal(await page.innerText('#answer'), probeCase.reply)
      assert.equal(await page.innerText('#verify'), probeCase.verify)
      await page.locator('#screen summary').click()
      await page.locator('#screen[open] #pass').waitFor()
      assert.equal(await page.innerText('#pass'), screener.pass)
      assert.equal(await page.innerText('#redirect'), screener.redirect)
      await layout(page, 'cn-fit', id, id === 'CN-0009')
      await page.locator('#reveal').click()
      assert.equal(await page.getAttribute('#reveal', 'aria-expanded'), 'false')
      assert.equal(await page.locator('#reply').isVisible(), false)
    }
    await checkGuide(page, ids, cnApparel)
  }
}

async function video(page) {
  const buttons = page.locator('button[data-id]')
  await page.locator('[data-id="US-0019"][aria-pressed=true]').waitFor()
  assert.deepEqual((await buttons.evaluateAll(nodes => nodes.map(n => n.dataset.id))).sort(), Object.keys(usVideo).sort())
  for (const [id, [other, correct]] of Object.entries(calls)) {
    await page.locator('[data-id="' + id + '"]').click()
    await active(page, 'data-id', id)
    assert.equal(await page.innerText('#signal'), usVideo[id].signal)
    assert.equal(await page.locator('#feedback').isVisible(), false)
    assert.equal(await page.locator('#download').isVisible(), false)
    for (const role of ['applicant', 'hiring']) {
      await page.locator('[data-role="' + role + '"]').click()
      await page.locator('#feedback').waitFor()
      await active(page, 'data-role', role)
      const feedback = await page.innerText('#feedback')
      assert.equal(feedback.startsWith('Yes.'), role === correct, id + ' feedback')
      assert.ok(feedback.includes(correct === 'hiring' ? 'the hiring team' : 'the candidate'), id + ' verification role')
      const cards = page.locator('#cases article[data-case-id]')
      await cards.nth(1).waitFor()
      const ids = await cards.evaluateAll(nodes => nodes.map(n => n.dataset.caseId))
      assert.deepEqual(ids, [id, other])
      for (const [index, person] of ids.entries()) {
        const card = await cards.nth(index).innerText()
        assert.ok(card.includes(usVideo[person].preview.moment), person + ' fictional event')
        assert.ok(card.includes(usVideo[person].probe), person + ' interview prompt')
      }
      assert.ok(await page.locator('#download').isVisible())
      if (role === correct) {
        await layout(page, 'us-video', id, id === 'US-0019')
        await checkGuide(page, ids, usVideo)
      }
    }
  }
}

try {
  await visit('/cn/fit/?id=CN-0009&src=qa', 'apparel', fit)
  await visit('/us/video/?id=US-0019&src=qa', 'video', video)
  assert.deepEqual(layoutErrors, [], 'Horizontal overflow (element, scroll width, client width)')
} finally {
  await browser.close()
}
