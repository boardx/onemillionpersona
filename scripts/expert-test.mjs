// node scripts/expert-test.mjs [--live] [--cn-only | --us-only]
// Each market gets an empty browser context. Only the local worker can receive a study.
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const flags = new Set(process.argv.slice(2))
for (const arg of flags) assert.ok(['--live', '--cn-only', '--us-only'].includes(arg), 'Unknown flag ' + arg)
assert.ok(!(flags.has('--us-only') && flags.has('--cn-only')))
const live = flags.has('--live')
const origin = live ? 'https://viewx.us' : 'http://127.0.0.1:8787'
const prefix = 'artifacts/growth/006-' + (live ? 'live-' : '')
await mkdir('artifacts/growth', { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true })
const errors = []

async function visit(market, path, test) {
  const context = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: true })
  const page = await context.newPage()
  page.setDefaultTimeout(15_000)
  page.on('pageerror', error => errors.push(market + ' ' + error.message))
  let starts = 0, rounds = 0
  await context.route('**/*', async route => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin === origin) {
      if (req.method() === 'GET') return route.continue()
      if (req.method() === 'POST') {
        const body = req.postDataJSON()
        if (url.pathname === '/api/start' && !starts && body?.source === 'qa') {
          starts++
          return route.continue()
        }
        if (!live && starts && url.pathname === '/api/studies' && body?.localOnly === true &&
            rounds < (market === 'cn' ? 2 : 1)) {
          rounds++
          return route.continue()
        }
      }
    }
    errors.push(market + ' blocked ' + req.method() + ' ' + url.pathname)
    await route.abort()
  })
  try {
    const res = await page.goto(origin + path)
    assert.ok(res?.ok(), market + ' HTTP ' + res?.status())
    assert.equal(new URL(page.url()).origin, origin)
    await test(page)
    assert.equal(starts, market === 'us' && live ? 0 : 1)
    assert.equal(rounds, live || market === 'guide' ? 0 : market === 'cn' ? 2 : 1)
    console.log(market, 'checks passed.', starts, 'QA starts,', rounds, 'rule-only rounds.')
  } finally {
    await context.close()
  }
}

async function capture(page, name, target) {
  for (const [width, height] of [[320, 720], [390, 844], [1280, 920]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(async selector => {
      await document.fonts.ready
      if (selector) document.querySelector(selector).scrollIntoView({ block: 'start', behavior: 'instant' })
      else window.scrollTo({ top: 0, behavior: 'instant' })
    }, target)
    const label = name + '-' + width
    await page.screenshot({ path: prefix + label + '.png', animations: 'disabled' })
    const bad = await page.evaluate(() => [
      document.documentElement, document.body, ...document.querySelectorAll('dialog[open], dialog[open] .modal-content')
    ].filter(el => el.scrollWidth > el.clientWidth + 1).map(el => [el.tagName, el.scrollWidth, el.clientWidth]))
    if (bad.length) errors.push(label + ' overflow ' + JSON.stringify(bad))
  }
}

async function study(page, button, ids, question, index = 0) {
  assert.ok(!live)
  const [res] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === '/api/studies' && r.request().method() === 'POST'),
    page.locator(button).click(),
  ])
  assert.ok(res.ok(), 'Study HTTP ' + res.status())
  assert.equal(res.request().postDataJSON().question, question)
  const data = await res.json()
  assert.equal(data.rounds.length, index + 1)
  const round = data.rounds[index]
  assert.equal(round.mode, 'local')
  assert.equal(round.responses.length, 2)
  assert.deepEqual(new Set(round.responses.map(r => r.id)), new Set(ids))
  const answers = round.responses.map(r => r.answer)
  assert.ok(answers.every(a => a?.trim()))
  assert.equal(new Set(answers).size, 2)
  const selector = ids[0].startsWith('CN-') ? 'article.response > p' : '#answers article > p'
  await page.waitForFunction(({ selector, answers }) => {
    const shown = [...document.querySelectorAll(selector)].map(el => el.textContent)
    return shown.length === 2 && answers.every(a => shown.includes(a))
  }, { selector, answers })
  return answers
}

async function checkCN(page) {
  const cards = page.locator('.expert-item')
  const ids = () => cards.evaluateAll(nodes => nodes.map(el => el.dataset.id))
  async function ready() {
    await page.locator('#results:not([aria-busy]) .result-row').waitFor()
  }
  await ready()
  assert.equal(await page.locator('.result-row b').innerText(), '20')
  assert.equal(await cards.count(), 16)
  await capture(page, 'cn')
  const first = await ids()
  await page.locator('.pagination button[data-value="2"]').first().click()
  await ready()
  assert.equal(await cards.count(), 4)
  const all = [...first, ...await ids()]
  assert.equal(new Set(all).size, 20)
  assert.ok(all.every(id => id.startsWith('CN-')))
  const track = async value => {
    const button = page.locator('[data-action=expert-track][data-value=' + value + ']')
    await button.click()
    await ready()
    assert.equal(await button.getAttribute('aria-pressed'), 'true')
    if (value !== 'all') {
      assert.ok(await cards.count() > 0)
      assert.equal(await cards.locator('.domain b.' + value).count(), await cards.count())
    }
  }
  await track('management')
  const managers = await ids()
  await track('innovation')
  assert.deepEqual(new Set([...managers, ...await ids()]), new Set(all))
  await track('all')
  await page.locator('select[name=industry]').selectOption('制造业')
  await ready()
  assert.ok((await cards.locator('.domain').allInnerTexts()).every(text => text.includes('制造业')))
  for (const key of ['management', 'innovation']) assert.ok(await cards.locator('.domain b.' + key).count())
  const card = cards.first()
  await card.locator('.open-specialist').click()
  const brief = page.locator('dialog[open] .brief-expert')
  assert.equal(await brief.locator('h3').innerText(), await card.locator('.specialty').innerText())
  assert.equal(await brief.locator('dd').count(), 3)
  assert.match(await brief.innerText(), /虚构|合成/)
  await capture(page, 'cn-profile', '.brief-expert')
  await page.locator('dialog[open] .modal-top [data-action=close]').click()
  await card.locator('.pick').click()
  assert.equal(await card.locator('.pick').getAttribute('aria-pressed'), 'true')
  await page.locator('#tray [data-action=clear]').click()
  assert.equal(await card.locator('.pick').getAttribute('aria-pressed'), 'false')
  const pair = page.locator('[data-action=expert-pair]')
  const selected = (await pair.getAttribute('data-value')).split(',')
  assert.equal(selected.length, 2)
  for (const key of ['management', 'innovation']) {
    const id = await cards.filter({ has: page.locator('.domain b.' + key) }).first().getAttribute('data-id')
    assert.ok(selected.includes(id))
  }
  await pair.click()
  assert.ok(await page.locator('#research input[name=expertReview]').isChecked())
  assert.deepEqual(await page.locator('#group [data-action=remove-person]').evaluateAll(nodes => nodes.map(el => el.dataset.value)), selected)
  const question = await page.locator('#research textarea[name=question]').inputValue()
  assert.ok(question.trim())
  await capture(page, 'cn-review')
  if (live) await page.locator('dialog[open] .modal-top [data-action=close]').click()
  else {
    await study(page, '#research [type=submit]', selected, '【专家评审】' + question)
    await capture(page, 'cn-results')
    const follow = '什么反例会让你建议暂停试点？'
    await page.locator('#follow input[name=question]').fill(follow)
    await study(page, '#follow button', selected, follow, 1)
  }
  await page.locator('a.nav[href="#library"]').click()
  await page.locator('.collection a[href="#library"][aria-current=page]').waitFor()
  await ready()
  const [search] = await Promise.all([
    page.waitForResponse(r=>new URL(r.url()).pathname==='/api/personas' && new URL(r.url()).searchParams.get('q')==='管理专家'),
    page.locator('#discovery input[type=search]').fill('管理专家')
  ])
  assert.ok(search.ok())
  const found = await search.json()
  assert.equal(found.total, managers.length, '管理专家 ' + JSON.stringify({criteria:found.criteria,scope:found.scope,kind:found.kind,first:found.items[0]?.id}))
  await ready()
  assert.deepEqual(new Set(await ids()), new Set(managers))
  assert.equal(await page.locator('.persona').count(), managers.length)
  assert.equal(await cards.locator('.domain b.management').count(), managers.length)
}

async function checkGuide(page) {
  assert.equal(await page.locator('section[id^=sector-]').count(), 8)
  await capture(page, 'cn-guide')
  const link = page.locator('#sector-2 a').first()
  const target = new URL(await link.getAttribute('href'), page.url())
  assert.equal(target.origin, origin)
  assert.equal(target.hash, '#experts/pair/2')
  // Use the published link but isolate its workspace from campaign attribution.
  target.searchParams.set('src', 'qa')
  await page.goto(target.href)
  assert.ok(await page.locator('#research input[name=expertReview]').isChecked())
  assert.equal(await page.locator('#group [data-action=remove-person]').count(), 2)
  assert.match(await page.locator('#research textarea[name=question]').inputValue(), /新品/)
}

async function txt(page, button, question) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator(button).click()])
  assert.match(download.suggestedFilename(), /\.txt$/i)
  const text = await readFile(await download.path(), 'utf8')
  assert.match(text, /fictional/i)
  assert.ok(text.includes(question))
  assert.doesNotMatch(text, /\p{Script=Han}|US-\d{4}/u)
  return text
}

async function checkUS(page) {
  const cards = page.locator('#profiles article')
  await cards.first().waitFor()
  assert.equal(await cards.count(), 20)
  const ids = () => cards.locator('button[aria-pressed=true]').evaluateAll(nodes => nodes.map(el => el.dataset.id))
  const initial = await ids()
  assert.equal(initial.length, 2)
  assert.equal(new Set(await cards.locator('button').evaluateAll(nodes => nodes.map(el => el.dataset.id))).size, 20)
  await capture(page, 'us')
  await page.locator('#clear').click()
  assert.ok(await page.locator('#try').isDisabled())
  await page.locator('#industry').selectOption('Manufacturing')
  for (const value of ['management', 'innovation']) {
    await page.locator('#track').selectOption(value)
    assert.ok(await cards.count() > 0)
    assert.equal(await cards.locator('.identity .' + value).count(), await cards.count())
    assert.ok((await cards.locator('.identity small').allInnerTexts()).every(s => s === 'Manufacturing'))
    await cards.first().locator('button').click()
  }
  assert.equal(await page.locator('#selection .member').count(), 2)
  await cards.first().locator('summary').click()
  assert.equal(await cards.first().locator('dd:visible').count(), 3)
  await page.locator('#question').fill('')
  for (const button of ['#try', '#download']) assert.ok(await page.locator(button).isDisabled())
  await page.locator('#pair').click()
  assert.deepEqual(await ids(), initial)
  const active = cards.filter({ has: page.locator('button[aria-pressed=true]') })
  assert.equal(new Set(await active.locator('.identity span').allInnerTexts()).size, 2)
  assert.equal(new Set(await active.locator('.identity small').allInnerTexts()).size, 1)
  const question = await page.locator('#question').inputValue()
  assert.ok(question.trim())
  const outline = await txt(page, '#download', question)
  for (const text of await active.locator('dd').allTextContents()) assert.ok(outline.includes(text))
  if (!live) {
    const answers = await study(page, '#try', initial, '[Expert review] ' + question)
    await capture(page, 'us-results', '#results')
    const saved = await txt(page, '#download-results', question)
    for (const text of answers) assert.ok(saved.includes(text))
  }
}

try {
  if (!flags.has('--us-only')) {
    await visit('cn', '/?src=qa#experts', checkCN)
    await visit('guide', '/cn/experts/?src=qa', checkGuide)
  }
  if (!flags.has('--cn-only')) await visit('us', '/us/experts/?src=qa', checkUS)
  assert.deepEqual(errors, [])
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
}
