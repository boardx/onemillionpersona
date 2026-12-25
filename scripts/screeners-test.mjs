// node scripts/screeners-test.mjs [--live]
// A fresh Chinese workspace may start once with source=qa. All other writes are blocked.
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { cnScreeners } from '../server/screener-cn.mjs'
import { usScreeners } from '../server/screener-us.mjs'
import { cnProbes } from '../server/probes-cn.mjs'
import { usProbes } from '../server/probes-us.mjs'
import { cnCases, usCases } from '../server/library.mjs'

const live = process.argv.includes('--live')
const origin = live ? 'https://viewx.us' : 'http://127.0.0.1:8787'
const prefix = 'artifacts/growth/012-' + (live ? 'live-' : '')
const pairs = {
  buyer: ['CN-0009', 'CN-0036'],
  family: ['CN-0038', 'CN-0103'],
  student: ['CN-0003', 'CN-0060'],
  pickup: ['US-0048', 'US-0034'],
  hiring: ['US-0078', 'US-0019'],
  delivery: ['US-0243', 'US-0069'],
}
const fields = ['ask', 'pass', 'redirect']
const layoutErrors = []
await mkdir('artifacts/growth', { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true })

async function visit(path, check) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
  const page = await context.newPage()
  page.setDefaultTimeout(22_000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  const cn = path.startsWith('/?src=qa#screen/')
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

async function capture(page, details, market) {
  for (const [width, height] of [[320, 720], [390, 844], [1280, 904]]) {
    await page.setViewportSize({ width, height })
    const label = market + '-screen-' + width
    const overflow = await details.evaluate(async box => {
      await document.fonts.ready
      const modal = box.closest('dialog')
      if (modal) {
        const top = modal.querySelector('.modal-top').getBoundingClientRect().bottom
        modal.scrollTop += box.getBoundingClientRect().top - top - 8
      } else box.querySelector('summary').scrollIntoView({ block: 'start', behavior: 'instant' })
      const nodes = [document.documentElement, ...document.querySelectorAll('dialog[open], #preview-content, details.screener, details.screener section')]
      return nodes.filter(n => n.scrollWidth > n.clientWidth + 1).map(n => [n.id || n.tagName, n.scrollWidth, n.clientWidth])
    })
    if (overflow.length) layoutErrors.push([label, ...overflow])
    const first = await details.locator('dd').first().boundingBox()
    assert.ok(first && first.y >= 0 && first.y + first.height <= height, label + ' first question offscreen')
    await page.screenshot({ path: prefix + label + '.png', animations: 'disabled' })
  }
}

async function checkGuide(page, selector, ids, screeners) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator(selector).click()])
  assert.match(file.suggestedFilename(), /\.txt$/i)
  const guide = await readFile(await file.path(), 'utf8')
  assert.doesNotMatch(guide, /(?:CN|US)-\d{4}/i)
  for (const [id, { reply }] of Object.entries({ ...cnProbes, ...usProbes })) {
    assert.ok(!guide.includes(reply), id + ' fictional reply leaked')
    assert.ok(!guide.includes((cnCases[id] || usCases[id]).answer), id + ' simulated answer leaked')
  }
  let offset = 0
  for (const id of ids) {
    for (const field of fields) {
      const text = screeners[id][field]
      const position = guide.indexOf(text, offset)
      assert.ok(position >= 0, id + ' missing or misplaced ' + field + ' in guide')
      offset = position + text.length
    }
  }
}

async function preview(page, market, topic) {
  const cn = market === 'cn'
  const ids = pairs[topic]
  const screeners = cn ? cnScreeners : usScreeners
  const idAttr = cn ? 'data-screener-id' : 'data-screen-id'
  const fieldAttr = cn ? 'data-field' : 'data-screen-field'
  const panel = page.locator('#preview-content')
  const details = panel.locator('details.screener[open]')
  await details.waitFor()
  const cards = details.locator('[' + idAttr + ']')
  assert.deepEqual(await panel.locator('[data-preview-id]').evaluateAll(nodes => nodes.map(n => n.dataset.previewId)), ids)
  assert.deepEqual(await cards.evaluateAll((nodes, attr) => nodes.map(n => n.getAttribute(attr)), idAttr), ids)
  for (const [i, id] of ids.entries()) {
    const card = cards.nth(i)
    assert.equal(await card.locator('[' + fieldAttr + ']').count(), fields.length)
    for (const field of fields) {
      const line = card.locator('[' + fieldAttr + '=' + field + ']')
      assert.ok(await line.isVisible(), id + ' hidden ' + field)
      assert.equal(await line.innerText(), screeners[id][field], id + ' ' + field)
    }
  }
  if (topic === 'buyer' || topic === 'pickup') await capture(page, details, market)
  await checkGuide(page, cn ? 'dialog[open] [data-action=field-download]' : '#download-screen', ids, screeners)
}

async function checkLinks(page) {
  for (const [example, demo] of [['delay', 'delivery'], ['hiring', 'hiring'], ['pickup', 'pickup']]) {
    await page.locator('[data-example=' + example + ']').click()
    for (const [id, mode] of [['try', 'probe'], ['screen', 'screen']]) {
      const target = await page.locator('#' + id).evaluate(link => link.href)
      assert.equal(target, origin + '/us/library/?demo=' + demo + '&' + mode + '=1&src=qa')
    }
  }
}

try {
  for (const topic of ['buyer', 'family', 'student']) {
    await visit('/?src=qa#screen/' + topic, page => preview(page, 'cn', topic))
  }
  for (const topic of ['pickup', 'hiring', 'delivery']) {
    await visit('/us/library/?demo=' + topic + '&screen=1&src=qa', page => preview(page, 'us', topic))
  }
  await visit('/us/probes/?src=qa', checkLinks)
  assert.deepEqual(layoutErrors, [], 'Horizontal overflow (element, scroll width, client width)')
} finally {
  await browser.close()
}
