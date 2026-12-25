// node scripts/labs-test.mjs [--live]
// Static practice only. Never open a workspace, submit a study or contact another origin.
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { cnPractice } from '../public/cn/change/cases.js'
import { usDrop } from '../public/us/drop/cases.js'

const live = process.argv.includes('--live')
const origin = live ? 'https://viewx.us' : 'http://127.0.0.1:8787'
const prefix = 'artifacts/growth/019-' + (live ? 'live-' : '')
const sizes = [{ width: 390, height: 844 }, { width: 1280, height: 904 }]
await mkdir('artifacts/growth', { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true })

async function visit(region, path, cases, first) {
  const context = await browser.newContext({ viewport: sizes[0], serviceWorkers: 'block', reducedMotion: 'reduce' })
  const page = await context.newPage()
  page.setDefaultTimeout(22_000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', res => {
    if (res.status() >= 400) errors.push(res.status() + ' ' + res.url())
  })
  await context.route('**/*', route => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin === origin && req.method() === 'GET') return route.continue()
    errors.push('Blocked ' + req.method() + ' ' + url.pathname)
    return route.abort()
  })
  try {
    const response = await page.goto(origin + path + '?id=' + first + '&src=qa')
    assert.ok(response?.ok(), path + ' HTTP ' + response?.status())
    await page.locator('#choices [data-id]').first().waitFor()
    await selected(page, first, cases[first])
    const ids = Object.keys(cases)
    const roles = [...new Set(ids.map(id => cases[id].role))]
    assert.equal(ids.length, 6)
    assert.equal(roles.length, 2)
    for (const role of roles) {
      await page.locator('button[data-role="' + role + '"]').click()
      const group = ids.filter(id => cases[id].role === role)
      assert.equal(group.length, 3)
      const choices = await page.locator('#choices [data-id]').evaluateAll(nodes => nodes.map(n => n.dataset.id))
      assert.deepEqual(choices.sort(), group.slice().sort(), role)
      for (const id of group) {
        await page.locator('#choices [data-id="' + id + '"]').click()
        await selected(page, id, cases[id])
        await page.click('#reveal')
        assert.equal(await page.getAttribute('#reveal', 'aria-expanded'), 'true')
        for (const field of ['reply', 'contrast', 'check']) {
          assert.ok(await page.isVisible('#' + field), id + ' ' + field)
          assert.equal(await page.innerText('#' + field), cases[id][field], id + ' ' + field)
        }
        await layout(page, region, id, id === first)
        await download(page, cases, id)
        await page.click('#reveal')
        await collapsed(page, id)
      }
    }
    // A non-default role and person must survive a deep-link reload.
    const last = ids.filter(id => cases[id].role === roles.at(-1)).at(-1)
    await page.reload()
    await page.locator('#choices [data-id]').first().waitFor()
    await selected(page, last, cases[last])
  } finally {
    await context.close()
  }
  assert.deepEqual(errors, [], path)
  console.log(path, 'passed, 6 cases, 6 TXT downloads, 390 and 1280 px, GET only')
}

async function collapsed(page, id) {
  assert.equal(await page.getAttribute('#reveal', 'aria-expanded'), 'false', id)
  for (const field of ['reply', 'contrast', 'check']) assert.equal(await page.isVisible('#' + field), false, id)
}

async function selected(page, id, item) {
  const url = new URL(page.url())
  assert.equal(url.origin, origin)
  assert.equal(url.searchParams.get('id'), id)
  assert.equal(url.searchParams.get('src'), 'qa')
  assert.equal(await page.locator('button[data-role][aria-pressed=true]').getAttribute('data-role'), item.role)
  const active = page.locator('#choices [data-id][aria-pressed=true]')
  assert.equal(await active.getAttribute('data-id'), id)
  assert.ok((await active.innerText()).includes(item.clue), id + ' clue')
  for (const field of ['task', 'question']) {
    assert.ok(await page.isVisible('#' + field), id + ' ' + field)
    assert.equal(await page.innerText('#' + field), item[field], id + ' ' + field)
  }
  await collapsed(page, id)
}

async function download(page, cases, id) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('#download')])
  assert.match(file.suggestedFilename(), /\.txt$/i)
  const text = await readFile(await file.path(), 'utf8')
  // The Chinese guide can carry the current exercise ID alongside the researcher's notes.
  for (const label of text.match(/(?:CN|US)-\d{4}/gi) || []) assert.equal(label, id)
  for (const [key, item] of Object.entries(cases)) {
    assert.equal(text.includes(item.question), key === id, id + ' TXT question ' + key)
    assert.ok(!text.includes(item.reply), id + ' TXT includes fictional answer ' + key)
  }
}

async function layout(page, region, id, capture) {
  for (const size of sizes) {
    await page.setViewportSize(size)
    const { overflow, height } = await page.evaluate(async () => {
      await document.fonts.ready
      window.scrollTo({ top: 0, behavior: 'instant' })
      const nodes = [document.documentElement, ...document.querySelectorAll(
        'body, main, section, article, button, p, h1, h2, h3, blockquote, #choices, #answer')]
      const overflow = nodes.filter(n => n.clientWidth && n.scrollWidth > n.clientWidth + 1)
        .map(n => [n.id || n.tagName, n.scrollWidth, n.clientWidth])
      return { overflow, height: document.documentElement.scrollHeight }
    })
    assert.deepEqual(overflow, [], id + ' at ' + size.width + ' px')
    if (capture) {
      // Capture the complete open exercise in a single Chrome viewport.
      await page.mouse.move(0, 0)
      await page.setViewportSize({ width: size.width, height })
      await page.screenshot({ path: prefix + region + '-lab-' + size.width + '.png', animations: 'disabled' })
    }
  }
  await page.setViewportSize(sizes[0])
}

try {
  await visit('cn', '/cn/change/', cnPractice, 'CN-0038')
  await visit('us', '/us/drop/', usDrop, 'US-0290')
} finally {
  await browser.close()
}
