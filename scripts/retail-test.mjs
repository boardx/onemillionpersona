// node scripts/retail-test.mjs [--live] [--cn-only | --us-only]
// Static tools only. No accounts, previews, study submissions, payment calls or printer jobs.
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const flags = new Set(process.argv.slice(2))
for (const flag of flags) assert.ok(['--live', '--cn-only', '--us-only'].includes(flag), 'Unknown flag ' + flag)
assert.ok(!(flags.has('--cn-only') && flags.has('--us-only')))
const live = flags.has('--live')
const origin = live ? 'https://viewx.us' : 'http://127.0.0.1:8787'
const prefix = 'artifacts/growth/010-' + (live ? 'live-' : '')
const errors = []
await mkdir('artifacts/growth', { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true })

async function visit(path, check) {
  const context = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: true })
  const page = await context.newPage()
  page.setDefaultTimeout(15_000)
  page.on('pageerror', error => errors.push(path + ' ' + error.message))
  // Inspect the print action without sending anything to a printer.
  await page.addInitScript(() => {
    window.printCalls = 0
    window.print = () => { window.printCalls++ }
  })
  const entry = origin + path + '?src=qa'
  await context.route('**/*', async route => {
    const req = route.request()
    const url = new URL(req.url())
    if (req.method() === 'GET' && url.origin === origin && !url.pathname.startsWith('/api/') &&
        (!req.isNavigationRequest() || req.url() === entry)) return route.continue()
    errors.push('Unexpected ' + req.method() + ' ' + url.pathname)
    await route.abort()
  })
  try {
    const res = await page.goto(entry)
    assert.ok(res?.ok(), path + ' HTTP ' + res?.status())
    await check(page)
    assert.equal(page.url().split('#')[0], entry)
    assert.deepEqual(errors, [])
    console.log(path, 'retail guide passed. GET only, no links opened.')
  } finally {
    await context.close()
  }
}

async function capture(page, name, selector) {
  for (const [width, height] of [[320, 720], [390, 844], [1280, 920]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(async target => {
      await document.fonts.ready
      await Promise.all(Array.from(document.images, image => image.decode()))
      if (target) document.querySelector(target).scrollIntoView({ block: 'start', behavior: 'instant' })
      else window.scrollTo({ top: 0, behavior: 'instant' })
    }, selector)
    const label = name + '-' + width
    await page.screenshot({ path: prefix + label + '.png', animations: 'disabled' })
    const [content, available] = await page.evaluate(() => [
      Math.max(document.body.scrollWidth, document.documentElement.scrollWidth), document.documentElement.clientWidth,
    ])
    if (content > available + 1) errors.push(label + ' overflow ' + content + ' > ' + available)
  }
}

async function link(page, selector, path) {
  const actual = new URL(await page.getAttribute(selector, 'href'), page.url())
  const expected = new URL(path, origin)
  assert.equal(actual.origin, origin)
  assert.equal(actual.pathname, expected.pathname)
  assert.equal(actual.hash, expected.hash)
  assert.equal(actual.searchParams.get('src'), 'qa')
  for (const [key, value] of expected.searchParams) assert.equal(actual.searchParams.get(key), value)
}

async function download(page, expected) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('#download')])
  assert.match(file.suggestedFilename(), /\.txt$/i)
  if (expected) assert.equal(file.suggestedFilename(), expected)
  assert.equal(await file.failure(), null)
  const text = await readFile(await file.path(), 'utf8')
  assert.ok(text.trim())
  assert.doesNotMatch(text, /\uFFFD|\bundefined\b/)
  return text
}

async function printGuide(page, fields) {
  await page.click('#print')
  assert.equal(await page.evaluate(() => window.printCalls), 1)
  await page.emulateMedia({ media: 'print' })
  for (const selector of fields) {
    const nodes = page.locator(selector)
    assert.ok(await nodes.count() > 0)
    assert.equal(await page.locator(selector + ':visible').count(), await nodes.count())
  }
  await page.emulateMedia({ media: 'screen' })
}

async function checkCN(page) {
  await link(page, '#demo', '/#demo/buyer')
  await link(page, '#preview', '/#demo/buyer')
  await link(page, '#billing', '/#billing')
  const active = page.locator('[data-scene][aria-pressed=true]')
  assert.equal(await active.getAttribute('data-scene'), 'fit')
  await capture(page, 'cn-size')
  const tasks = page.locator('#tasks input[type=checkbox]')
  const progress = async count => {
    assert.equal(await page.locator('#tasks input:checked').count(), count)
    assert.ok((await page.innerText('#progress')).replaceAll(' ', '').includes(count + '/3'))
  }
  const buyerSets = new Set()
  const staffSets = new Set()
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => { window.testCopy = text } } })
  })
  for (const scene of ['fit', 'transfer', 'return']) {
    const button = page.locator('[data-scene=' + scene + ']')
    await button.click()
    assert.equal(await active.getAttribute('data-scene'), scene)
    const stage = await button.innerText()
    assert.equal(await page.innerText('#sheet #stage'), stage)
    const buyer = await page.locator('#buyer li').allTextContents()
    const staff = await page.locator('#staff li').allTextContents()
    assert.equal(buyer.length, 3)
    assert.equal(staff.length, 3)
    buyerSets.add(buyer.join('\n'))
    staffSets.add(staff.join('\n'))
    for (const role of ['buyer', 'staff']) {
      await page.click('[data-copy=' + role + ']')
      const copy = await page.evaluate(() => window.testCopy)
      for (const question of role === 'buyer' ? buyer : staff) assert.ok(copy.includes(question))
      for (const question of role === 'buyer' ? staff : buyer) assert.ok(!copy.includes(question))
    }
    assert.equal(await tasks.count(), 3)
    await progress(0)
    for (let n = 0; n < 3; n++) {
      await tasks.nth(n).check()
      await progress(n + 1)
    }
    await tasks.nth(1).uncheck()
    await progress(2)
    const guide = await download(page)
    const checklist = (await page.locator('#tasks label span').allTextContents())
      .map((item, index) => (index === 1 ? '[ ] ' : '[x] ') + item)
    assert.equal(checklist.length, 3)
    for (const text of [stage, ...buyer, ...staff, ...checklist, await page.textContent('#progress'), await page.textContent('#counter')]) {
      assert.ok(text.trim() && guide.includes(text), scene + ' missing ' + text)
    }
    if (scene === 'transfer') await capture(page, 'cn-size-sheet', '#sheet')
  }
  assert.equal(buyerSets.size, 3)
  assert.equal(staffSets.size, 3)
  await page.click('[data-scene=fit]')
  await progress(2)
  await page.click('#reset')
  await progress(0)
  await page.click('[data-scene=return]')
  await progress(2)
  await printGuide(page, ['#buyer li', '#staff li', '#tasks label'])
}

async function checkUS(page) {
  const issues = ['missing', 'partial', 'variant', 'expired']
  assert.equal(await page.inputValue('#issue'), 'missing')
  assert.equal(await page.inputValue('input[name=role]:checked'), 'shopper')
  await link(page, '#preview', '/us/library/?demo=pickup')
  await capture(page, 'us-pickup')
  const questions = new Set()
  const checks = new Set()
  for (const issue of issues) {
    await page.selectOption('#issue', issue)
    for (const role of ['shopper', 'staff']) {
      await page.check('input[name=role][value=' + role + ']')
      const prompts = await page.locator('#guide .question').allTextContents()
      const evidence = await page.locator('#guide .check').allTextContents()
      assert.equal(prompts.length, 4)
      assert.equal(evidence.length, 4)
      questions.add(prompts.join('\n'))
      checks.add(evidence.join('\n'))
      const text = await download(page, 'pickup-' + issue + '-' + role + '.txt')
      for (const line of [...prompts, ...evidence]) assert.ok(line.trim() && text.includes(line), issue + ' ' + role + ' ' + line)
      assert.ok(text.includes(await page.textContent('#guide-title')))
    }
  }
  assert.equal(questions.size, 8)
  assert.equal(checks.size, 8)
  await capture(page, 'us-pickup-guide', '#guide')
  await printGuide(page, ['#guide .question', '#guide .check'])
}

try {
  if (!flags.has('--us-only')) await visit('/cn/size/', checkCN)
  if (!flags.has('--cn-only')) await visit('/us/pickup/', checkUS)
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
}
