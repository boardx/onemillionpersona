// node scripts/dual-test.mjs [--live] [--us-only | --cn-only]
// Live runs are read-only. The local US flow uses one rule-only round in a new QA workspace.
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const flags = new Set(process.argv.slice(2))
for (const flag of flags) assert.ok(['--live', '--us-only', '--cn-only'].includes(flag), 'Unknown argument ' + flag)
assert.ok(!(flags.has('--us-only') && flags.has('--cn-only')))
const live = flags.has('--live')
const origin = live ? 'https://viewx.us' : 'http://127.0.0.1:8787'
const folder = 'artifacts/growth'
await mkdir(folder, { recursive: true })
const prefix = join(folder, live ? '005-live-' : '005-')
const widths = [320, 390, 1280]
const errors = []
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true })

async function openMarket(market, path) {
  const context = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: true })
  const page = await context.newPage()
  page.setDefaultTimeout(15_000)
  page.on('pageerror', e => errors.push(market + ': ' + e.message))
  let simulations = 0
  await context.route('**/*', async route => {
    const req = route.request()
    const url = new URL(req.url())
    const method = req.method()
    if (url.origin === origin) {
      if (method === 'GET') return route.continue()
      if (!live && method === 'POST') {
        if (url.pathname === '/api/start' && req.postDataJSON()?.source === 'qa') return route.continue()
        if (market === 'us' && url.pathname === '/api/studies' &&
            req.postDataJSON()?.localOnly === true && simulations++ === 0) return route.continue()
      }
    }
    errors.push('Blocked unexpected request ' + method + ' ' + url.pathname)
    await route.abort()
  })
  const res = await page.goto(origin + path + '?src=qa')
  assert.ok(res?.ok(), path + ' HTTP ' + res?.status())
  assert.equal(new URL(page.url()).origin, origin)
  return page
}

async function resize(page, width) {
  await page.setViewportSize({ width, height: width === 320 ? 720 : width === 390 ? 844 : 920 })
  await page.evaluate(() => document.fonts.ready)
}

async function noOverflow(page, label) {
  const [content, available] = await page.evaluate(() => [
    Math.max(document.body.scrollWidth, document.documentElement.scrollWidth),
    document.documentElement.clientWidth,
  ])
  if (content > available) errors.push(label + ' overflow: ' + content + ' > ' + available)
}

async function capture(page, name) {
  await noOverflow(page, name)
  await page.screenshot({ path: prefix + name + '.png', animations: 'disabled' })
}

async function cycleProfiles(page, selector, market) {
  const buttons = page.locator(selector + ' button')
  await buttons.nth(3).waitFor()
  assert.equal(await buttons.count(), 4)
  const details = new Set()
  for (let i = 0; i < 4; i++) {
    const button = buttons.nth(i)
    await button.click()
    const text = await page.locator('#detail').innerText()
    const label = await button.getAttribute('aria-label')
    assert.ok(label && text.includes(label.split(/[,，]/)[0]))
    assert.equal(await button.getAttribute('aria-pressed'), 'true')
    if (market === 'us') {
      assert.match(text, /Who pays\?/)
      assert.doesNotMatch(text, /\p{Script=Han}/u)
    } else {
      assert.equal(await page.locator('#detail article:visible').count(), 1)
      assert.match(text, /谁付钱/)
      assert.match(text, /？/)
    }
    details.add(text)
    await noOverflow(page, market + ' profile ' + i)
  }
  assert.equal(details.size, 4, 'Each profile should show a distinct description')
  await buttons.first().click()
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
}

async function download(page, selector, suffix) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator(selector).click()])
  assert.ok(file.suggestedFilename().toLowerCase().endsWith(suffix))
  assert.equal(await file.failure(), null)
  return file
}

async function checkUS() {
  const page = await openMarket('us', '/us/')
  const price = page.locator('#price')
  for (const width of widths) {
    await resize(page, width)
    await cycleProfiles(page, '#profiles', 'us')
    await capture(page, 'us-' + width)
  }
  for (const value of ['', '0', '-1', '20.001', '10000', 'free']) {
    await price.fill(value)
    assert.equal(await price.getAttribute('aria-invalid'), 'true')
    assert.ok(await page.locator('#invalid').isVisible())
    for (const id of ['#try', '#download']) assert.ok(await page.locator(id).isDisabled())
  }
  await price.fill('18.75')
  assert.equal(await price.getAttribute('aria-invalid'), 'false')
  assert.ok(await page.locator('#try').isEnabled())
  const prompts = await page.locator('#questions li p').allTextContents()
  assert.equal(prompts.length, 6)
  assert.ok(prompts.slice(0, 4).every(p => !p.includes('$18.75')))
  assert.ok(prompts[4].includes('$18.75'))
  const guide = await download(page, '#download', '.txt')
  const content = await readFile(await guide.path(), 'utf8')
  assert.equal(content.match(/^[1-6]\. /gm)?.length, 6)
  for (const prompt of prompts) assert.ok(content.includes(prompt))
  assert.doesNotMatch(content, /\p{Script=Han}/u)
  const rounds = page.locator('#rounds')
  const estimate = page.locator('#estimate')
  for(const [n,cost] of [[1,0],[8,0],[9,19],[28,19],[29,38]]){
    await rounds.fill(String(n))
    assert.ok((await estimate.innerText()).includes('US$'+cost+' '))
  }
  await rounds.fill('0')
  assert.equal(await rounds.getAttribute('aria-invalid'),'true')
  await rounds.fill('9')
  assert.match(await page.locator('#billing-details').getAttribute('href'),/src=qa#billing/)
  for(const width of [320,390,1280]){
    await resize(page,width)
    await page.locator('#plans').evaluate(node=>node.scrollIntoView({behavior:'instant'}))
    await capture(page,'us-plan-'+width)
  }
  if (!live) {
    const [res] = await Promise.all([
      page.waitForResponse(r => new URL(r.url()).pathname === '/api/studies' && r.request().method() === 'POST'),
      page.locator('#try').click(),
    ])
    assert.ok(res.ok(), 'US simulation HTTP ' + res.status())
    const report = (await res.json()).rounds[0]
    assert.equal(report.mode, 'local')
    const answers = page.locator('#answers article')
    await answers.nth(3).waitFor()
    assert.equal(await answers.count(), 4)
    const paragraphs = await answers.locator('p').allTextContents()
    assert.equal(new Set(paragraphs).size, 4)
    for (const text of paragraphs) {
      assert.match(text, /[a-z]{3,}/i)
      assert.ok(text.includes('$18.75'))
      assert.doesNotMatch(text, /\p{Script=Han}/u)
      assert.ok(report.responses.some(r => r.answer === text))
    }
    const file = await download(page, '#download-results', '.txt')
    const saved = await readFile(await file.path(), 'utf8')
    for (const text of paragraphs) assert.ok(saved.includes(text))
    assert.match(saved, /fictional/i)
    const checks=await page.locator('#answers .field-check dd').allInnerTexts()
    assert.equal(checks.length,8)
    assert.ok(checks.every(line=>saved.includes(line)))
    assert.equal(await page.locator('#free-left').inputValue(),'7')
    assert.equal(await page.locator('#prepaid-left').inputValue(),'0')
    await rounds.fill('8')
    assert.match(await estimate.innerText(),/US\$19 /)
    for (const width of widths) {
      await resize(page, width)
      await page.locator('#results').evaluate(node => node.scrollIntoView({ block: 'start', behavior: 'instant' }))
      await capture(page, 'us-results-' + width)
    }
  }
  await page.context().close()
  assert.deepEqual(errors, [])
  console.log('US profiles, pricing, six-question guide and widths passed' + (live ? ' (read-only).' : ' with four local responses and TXT export.'))
}

async function verifyCNPrice(page, amount) {
  assert.equal(await page.locator('#price').inputValue(), String(amount))
  const questions = await page.locator('#questions li').allInnerTexts()
  assert.equal(questions.length, 6)
  assert.ok(questions[3].includes(amount + ' 元'))
  assert.ok(questions[5].includes(amount * 3 + ' 元'))
  assert.equal(await page.locator('#price').getAttribute('aria-invalid'), 'false')
}

async function checkCN() {
  const page = await openMarket('cn', '/cn/meeting/')
  await verifyCNPrice(page, 39)
  for (const width of widths) {
    await resize(page, width)
    await cycleProfiles(page, '#people', 'cn')
    await capture(page, 'cn-' + width)
  }
  const task=page.locator('#detail article:visible .field-trial')
  await task.locator('summary').click()
  assert.match(await task.innerText(), /如果/)
  await task.locator('summary').click()
  assert.equal(await page.locator('.branches a').count(),4)
  const price = page.locator('#price')
  for (const value of ['', '0', '-1', '49.501', '10000', '免费']) {
    await price.fill(value)
    assert.equal(await price.getAttribute('aria-invalid'), 'true')
    assert.ok(await page.locator('#err').isVisible())
    assert.ok(await page.locator('#download').isDisabled())
    assert.equal(await page.locator('#try').getAttribute('aria-disabled'), 'true')
  }
  await price.fill('49.5')
  await verifyCNPrice(page, 49.5)
  const file = await download(page, '#download', '.html')
  const path = join(dirname(await file.path()), 'guide.html')
  await file.saveAs(path)
  const offline = await browser.newContext({ offline: true, serviceWorkers: 'block' })
  offline.on('request', req => {
    const url = new URL(req.url())
    if (url.href !== pathToFileURL(path).href && url.protocol !== 'data:') errors.push('Offline dependency ' + url.pathname)
  })
  await offline.route(/^https?:/, route => route.abort())
  const guide = await offline.newPage()
  guide.setDefaultTimeout(15_000)
  guide.on('pageerror', e => errors.push('offline: ' + e.message))
  await guide.goto(pathToFileURL(path).href)
  assert.equal(await guide.evaluate(() => navigator.onLine), false)
  assert.ok(await guide.evaluate(() => Array.from(document.images).every(img => img.complete && img.naturalWidth > 0)))
  await verifyCNPrice(guide, 49.5)
  await guide.locator('#price').fill('28.5')
  await verifyCNPrice(guide, 28.5)
  for (const width of widths) {
    await resize(guide, width)
    await cycleProfiles(guide, '#people', 'cn')
    await capture(guide, 'cn-offline-' + width)
  }
  const link=new URL(await guide.locator('#try').getAttribute('href'))
  assert.equal(link.origin,'https://viewx.us')
  assert.equal(link.hash,'#try/price/2850')
  assert.equal(link.search,'?src=cn-notes')
  await guide.locator('#recruit').evaluate(node=>node.scrollIntoView({behavior:'instant'}))
  await capture(guide,'cn-recruit')
  await offline.close()
  if (!live) {
    await page.locator('#try').click()
    const draft = page.locator('#research textarea[name=question]')
    await draft.waitFor()
    assert.match(await draft.inputValue(), /49\.5/)
    await page.goto(origin + '/?src=qa' + link.hash)
    await draft.waitFor()
    assert.match(await draft.inputValue(), /28\.5/)
    await page.goto(origin + '/cn/meeting/?src=qa')
    await price.fill('49.5')
    await page.locator('a[href*="#find/rare"]').click()
    await page.locator('.card-reasons').first().waitFor()
    assert.equal(await page.locator('[type=search]').inputValue(),'低频使用 按次付费')
    assert.ok(await page.locator('.persona').count()>=4)
    assert.match(await page.locator('.field-return').innerText(), /49\.5/)
    await capture(page,'cn-vector')
    await page.locator('#main [data-action="new"]').first().click()
    await draft.waitFor()
    assert.match(await draft.inputValue(),/49\.5/)
    await page.locator('[data-action="close"]').first().click()
    await page.locator('[data-action="remove-quote"]').click()
    assert.equal(await page.locator('.field-return').count(),0)
    await page.goBack()
    await page.locator('#recruit').waitFor()
  }
  await page.context().close()
  assert.deepEqual(errors, [])
  console.log('CN profiles, price, widths and offline HTML passed' + (live ? ' (read-only).' : ' with local draft.'))
}

try {
  if (!flags.has('--cn-only')) await checkUS()
  if (!flags.has('--us-only')) await checkCN()
} finally {
  await browser.close()
}
