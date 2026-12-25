// node scripts/preview-test.mjs [--live] [--cn-only | --us-only]
// Allow one QA workspace initialization per Chinese entry point. No other writes.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { personas } from '../server/personas.mjs'
import { usTopics } from '../server/library.mjs'

const flags = new Set(process.argv.slice(2))
for (const flag of flags) assert.ok(['--live', '--cn-only', '--us-only'].includes(flag), 'Unknown flag ' + flag)
assert.ok(!(flags.has('--cn-only') && flags.has('--us-only')))
const live = flags.has('--live')
const origin = live ? 'https://viewx.us' : 'http://127.0.0.1:8787'
const prefix = 'artifacts/growth/010-' + (live ? 'live-' : '')
const cnIds = ['CN-0009', 'CN-0036']
const usIds = ['US-0048', 'US-0034']
const lenses = ['moment', 'alternative', 'check']
const errors = []
await mkdir('artifacts/growth', { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true })

async function visit(market, path, check) {
  const context = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: false })
  const page = await context.newPage()
  page.setDefaultTimeout(15_000)
  page.on('pageerror', error => errors.push(market + ' ' + error.message))
  let starts = 0
  await context.route('**/*', async route => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin === origin && req.method() === 'GET') return route.continue()
    if (market === 'cn' && !starts && req.url() === origin + '/api/start' && req.method() === 'POST' &&
        req.postDataJSON()?.source === 'qa') {
      starts++
      return route.continue()
    }
    errors.push(market + ' blocked ' + req.method() + ' ' + url.pathname)
    await route.abort()
  })
  try {
    const res = await page.goto(origin + path)
    assert.ok(res?.ok(), path + ' HTTP ' + res?.status())
    assert.equal(new URL(page.url()).origin, origin)
    await check(page)
    assert.equal(starts, market === 'cn' ? 1 : 0)
    assert.deepEqual(errors, [])
    console.log(path, 'preview passed.', starts, 'QA starts, no submissions.')
  } finally {
    await context.close()
  }
}

async function capture(page, name, anchor) {
  for (const [width, height] of [[320, 720], [390, 844], [1280, 920]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(async selector => {
      await document.fonts.ready
      await Promise.all(Array.from(document.images, img => img.decode()))
      if (selector) document.querySelector(selector).scrollIntoView({ block: 'start', behavior: 'instant' })
      else window.scrollTo({ top: 0, behavior: 'instant' })
      for (const el of document.querySelectorAll('dialog[open], dialog[open] .modal-content')) el.scrollTop = 0
    }, anchor)
    const label = name + '-' + width
    await page.screenshot({ path: prefix + label + '.png', animations: 'disabled' })
    const overflow = await page.evaluate(() => {
      const root = document.documentElement
      const nodes = [root, document.body, ...document.querySelectorAll('dialog[open], dialog[open] .modal-content, #preview-content, [data-preview-id]')]
      return nodes.flatMap(el => {
        const available = el === document.body ? root.clientWidth : el.clientWidth
        return available && el.scrollWidth > available + 1 ? [[el.id || el.className || el.tagName, el.scrollWidth, available]] : []
      })
    })
    if (overflow.length) errors.push(label + ' overflow ' + JSON.stringify(overflow))
  }
}

async function preview(page, market, ids, lens) {
  const panel = page.locator(market === 'cn' ? 'dialog[open] #preview-content' : '#preview-content')
  await panel.waitFor()
  const cards = panel.locator('article[data-preview-id]')
  await cards.nth(1).waitFor()
  const actual = await cards.evaluateAll(nodes => nodes.map(n => n.dataset.previewId))
  if (market === 'us') {
    assert.deepEqual(actual, ids)
    assert.equal(await page.getAttribute('#preview-panel', 'aria-expanded'), 'true')
    const selected = await page.locator('#selection [data-remove]').evaluateAll(nodes => nodes.map(n => n.dataset.remove))
    assert.deepEqual(actual, selected)
    assert.equal(await page.innerText('#preview-question'), await page.inputValue('#question'))
  } else {
    assert.deepEqual([...actual].sort(), [...ids].sort())
  }
  for (const [index, id] of actual.entries()) {
    const person = personas.find(p => p.id === id)
    assert.ok(person?.preview?.moment && person.preview.check && person.fieldStudy?.alternative, 'Missing preview fixture ' + id)
    const values = { moment: person.preview.moment, alternative: person.fieldStudy.alternative, check: person.preview.check }
    const card = cards.nth(index)
    const text = await card.innerText()
    assert.ok(values[lens] && text.includes(values[lens]), id + ' missing ' + lens)
    if (market === 'us') {
      const fields = card.locator('[data-field]')
      assert.equal(await fields.first().getAttribute('data-field'), lens)
      for (const key of lenses) assert.equal(await card.locator('[data-field=' + key + '] dd').innerText(), values[key])
    }
  }
}

async function cycle(page, market, ids) {
  const controls = page.locator(market === 'cn' ? 'dialog[open]' : '#preview-focus')
  await preview(page, market, ids, 'moment')
  for (const lens of ['alternative', 'check', 'moment']) {
    const button = controls.locator('[data-lens=' + lens + ']')
    await button.click()
    await preview(page, market, ids, lens)
    assert.equal(await button.getAttribute('aria-pressed'), 'true')
    assert.equal(await controls.locator('[data-lens][aria-pressed=true]').count(), 1)
    await capture(page, market + '-' + lens, market === 'us' ? '#preview-content' : null)
  }
}

async function demoCN(page) {
  await cycle(page, 'cn', cnIds)
  await page.locator('dialog[open] button[data-action=preview-draft]').click()
  const form = page.locator('dialog[open] #research')
  await form.waitFor()
  assert.equal(await form.getAttribute('data-panel'), null)
  const selected = await form.locator('#group [data-action=remove-person]').evaluateAll(nodes => nodes.map(n => n.dataset.value))
  assert.deepEqual(selected.sort(), [...cnIds].sort())
  const question = form.locator('textarea[name=question]')
  const initial = await question.inputValue()
  assert.match(initial, /鞋|尺码|门店/)
  assert.ok(await question.isEditable())
  const edited = '临时遇到断码，你会如何处理？'
  await question.fill(edited)
  assert.equal(await question.inputValue(), edited)
  await question.fill(initial)
  assert.ok(await form.locator('[type=submit]').isEnabled())
  await capture(page, 'cn-draft')
}

async function homeCN(page) {
  const open = page.locator('[data-action=preview-open]').first()
  await open.waitFor()
  await page.locator('#results:not([aria-busy]) .persona').first().waitFor()
  assert.equal(await page.locator('dialog[open]').count(), 0)
  await capture(page, 'cn-home')
  await open.click()
  await preview(page, 'cn', cnIds, 'moment')
}

async function demoUS(page) {
  const toggle = page.locator('#preview-panel')
  await cycle(page, 'us', usIds)
  const shopper = usTopics.find(t => t.key === 'shopper')
  assert.equal(await page.getAttribute('#switch-side', 'data-target'), 'shopper')
  await page.click('#switch-side')
  await page.locator('#profiles[aria-busy=false]').waitFor({ state: 'attached' })
  assert.ok(await page.locator('#error').isHidden())
  const ids = shopper.ids.slice(0, 2)
  await preview(page, 'us', ids, 'moment')
  assert.equal(await page.innerText('#preview-question'), shopper.question)
  await capture(page, 'us-shopper', '#preview-content')
  await page.fill('#question', 'What did you do after the store could not find your order?')
  await preview(page, 'us', ids, 'moment')
  await toggle.click()
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false')
  assert.ok(await page.locator('#preview-content').isHidden())
  await toggle.click()
  await preview(page, 'us', ids, 'moment')
}

try {
  if (!flags.has('--us-only')) {
    await visit('cn', '/?src=qa#demo/buyer', demoCN)
    await visit('cn', '/?src=qa', homeCN)
  }
  if (!flags.has('--cn-only')) await visit('us', '/us/library/?demo=pickup&src=qa', demoUS)
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
}
