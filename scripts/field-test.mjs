// node scripts/field-test.mjs [--live] [--cn-only | --us-only]
// A live run opens QA drafts only. Each local draft may submit its own rule-only study once.
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { cases as industries } from '../public/expert-library.js'
import { screeningById } from '../public/cn/screen/cases.js'
import { pilotById } from '../public/us/pilot/cases.js'

const flags = new Set(process.argv.slice(2))
for (const arg of flags) assert.ok(['--live', '--cn-only', '--us-only'].includes(arg), 'Unknown flag ' + arg)
assert.ok(!(flags.has('--us-only') && flags.has('--cn-only')))
const live = flags.has('--live')
const origin = live ? 'https://viewx.us' : 'http://127.0.0.1:8787'
const prefix = 'artifacts/growth/007-' + (live ? 'live-' : '')
const errors = []
const markets = {
  cn: {
    route: '/?src=qa#screen/0', tool: '/cn/screen/?src=qa#0',
    ids: ['CN-0052', 'CN-0113'], cases: screeningById, prefix: '【专家评审】',
    submit: '#research [type=submit]', answers: 'article.response > p',
  },
  us: {
    route: '/us/experts/?src=qa#pilot/logistics', tool: '/us/pilot/?src=qa',
    ids: ['US-0243', 'US-0299'], cases: pilotById, prefix: '[Expert review] ',
    submit: '#try', answers: '#answers article > p',
  },
}
if (flags.has('--cn-only')) delete markets.us
if (flags.has('--us-only')) delete markets.cn
await mkdir('artifacts/growth', { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true })

function sameIds(actual, expected) {
  return Array.isArray(actual) && actual.length === expected.length && expected.every(id => actual.includes(id))
}

async function capture(page, name) {
  for (const [width, height] of [[320, 720], [390, 844], [1280, 920]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(async () => {
      await document.fonts.ready
      window.scrollTo({ top: 0, behavior: 'instant' })
    })
    const label = name + '-' + width
    await page.screenshot({ path: prefix + label + '.png', animations: 'disabled' })
    const overflow = await page.evaluate(() => {
      const { clientWidth, scrollWidth } = document.documentElement
      return Math.max(scrollWidth, document.body.scrollWidth) - clientWidth
    })
    if (overflow > 0) errors.push(label + ' overflow ' + overflow + 'px')
  }
}

async function checkDraft(page, market) {
  const cn = market === 'cn'
  const selected = page.locator(cn ? '#group [data-action=remove-person]' : '#profiles button[aria-pressed=true]')
  await selected.nth(1).waitFor({ state: 'attached' })
  const ids = await selected.evaluateAll(nodes => nodes.map(n => n.dataset.id ?? n.dataset.value))
  assert.ok(sameIds(ids, markets[market].ids), market + ' selected ' + ids.join(','))
  const question = (await page.locator(cn ? '#research textarea[name=question]' : '#question').inputValue()).trim()
  if (cn) {
    assert.ok(await page.locator('#research input[name=expertReview]').isChecked())
    assert.match(question, /甄别.*制造业/)
  } else {
    assert.match(question, /pilot evaluation/i)
    assert.doesNotMatch(question, /\p{Script=Han}/u)
    assert.equal(await page.locator('#selection .member').count(), 2)
  }
  assert.ok(await page.locator(markets[market].submit).isEnabled())
  return question
}

async function runLocal(page, config, permit) {
  assert.ok(!live && origin === 'http://127.0.0.1:8787')
  const [response] = await Promise.all([
    page.waitForResponse(r => r.url() === origin + '/api/studies' && r.request().method() === 'POST'),
    page.locator(config.submit).click(),
  ])
  assert.ok(response.ok(), 'Study HTTP ' + response.status())
  const body = response.request().postDataJSON()
  assert.equal(body.localOnly, true)
  assert.equal(body.question, permit.question)
  const { rounds } = await response.json()
  assert.equal(rounds.length, 1)
  const { mode, responses } = rounds[0]
  assert.equal(mode, 'local')
  assert.ok(sameIds(responses.map(r => r.id), config.ids))
  for (const { id, answer } of responses) assert.equal(answer, config.cases[id].answer, id)
  const shown = page.locator(config.answers)
  await shown.nth(1).waitFor()
  assert.deepEqual((await shown.allTextContents()).sort(), config.ids.map(id => config.cases[id].answer).sort())
}

async function download(page, extension) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator('#download').click()])
  assert.ok(file.suggestedFilename().toLowerCase().endsWith(extension))
  assert.equal(await file.failure(), null)
  return file
}

async function returnToDraft(page, market, selector) {
  const target = new URL(await page.locator(selector).getAttribute('href'), page.url())
  const expected = new URL(markets[market].route, origin)
  assert.equal(target.origin, origin)
  assert.equal(target.pathname, expected.pathname)
  assert.equal(target.hash, expected.hash)
  assert.equal(target.searchParams.get('src'), 'qa')
  // The Chinese app removes the hash once the draft opens.
  await Promise.all([
    page.waitForURL(target.href, { waitUntil: 'commit' }),
    page.locator(selector).click(),
  ])
  await checkDraft(page, market)
}

async function classify(page) {
  const role = page.locator('#role')
  const proof = page.locator('#proof')
  const verdict = () => page.locator('#verdict').innerText()
  assert.equal(await verdict(), '待确认本人经历')
  await role.selectOption('direct')
  assert.equal(await verdict(), '待核对案例')
  await proof.selectOption('clear')
  assert.equal(await verdict(), '可进入复核')
  await proof.selectOption('vague')
  assert.equal(await verdict(), '暂缓邀约')
  await role.selectOption('indirect')
  assert.equal(await verdict(), '排除本轮一手样本')
  assert.ok(await proof.isDisabled())
  assert.equal(await proof.inputValue(), '')
  await role.selectOption('blocked')
  assert.equal(await verdict(), '停止询问')
}

async function verifyOffline(file) {
  const path = join(dirname(await file.path()), 'screen.html')
  await file.saveAs(path)
  const url = pathToFileURL(path).href
  const offline = await browser.newContext({ offline: true, serviceWorkers: 'block' })
  try {
    await offline.route(/^https?:/, route => route.abort())
    offline.on('request', req => {
      if (req.url() !== url && !req.url().startsWith('data:')) errors.push('Offline dependency ' + new URL(req.url()).pathname)
    })
    const page = await offline.newPage()
    page.setDefaultTimeout(10_000)
    page.on('pageerror', e => errors.push('offline ' + e.message))
    await page.goto(url)
    assert.equal(await page.evaluate(() => navigator.onLine), false)
    assert.equal(await page.locator('#industry').inputValue(), '7')
    assert.ok(await page.locator('input[name=track][value=innovation]').isChecked())
    assert.equal(await page.locator('#question').innerText(), screeningById['CN-0209'].question)
    assert.equal(await page.locator('#role').inputValue(), '')
    assert.equal(await page.locator('#proof').inputValue(), '')
    await classify(page)
    await page.selectOption('#industry', '0')
    await page.check('input[name=track][value=management]')
    assert.equal(await page.locator('#question').innerText(), screeningById['CN-0052'].question)
    assert.equal(await page.locator('#verdict').innerText(), '待确认本人经历')
  } finally {
    await offline.close()
  }
}

async function checkScreen(page) {
  assert.equal(await page.locator('#industry option').count(), 8)
  await capture(page, 'cn-screen')
  await classify(page)
  await page.click('#reset')
  // Capture the copied text inside this page instead of touching the system clipboard.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => { window.testCopy = text } } })
  })
  for (const [index, [, management, innovation]] of industries.entries()) {
    await page.selectOption('#industry', String(index))
    assert.equal(new URL(page.url()).hash, '#' + index)
    assert.equal(new URL(page.url()).searchParams.get('src'), 'qa')
    assert.equal(await page.locator('#draft').getAttribute('href'), '/?src=qa#screen/' + index)
    for (const [track, id] of Object.entries({ management, innovation })) {
      const item = screeningById[id]
      await page.check('input[name=track][value=' + track + ']')
      assert.equal(await page.locator('#verdict').innerText(), '待确认本人经历')
      assert.ok(await page.locator('details#example #answer').isHidden())
      await page.click('details#example summary')
      for (const [key, text] of Object.entries(item)) {
        assert.equal(await page.locator('#' + key).innerText(), text)
      }
      await page.click('#copy')
      const copied = await page.evaluate(() => window.testCopy)
      assert.ok(copied.includes(item.question))
      for (const sel of ['#follow', '#counter']) assert.ok(copied.includes(await page.locator(sel).innerText()))
      for (const hint of [item.answer, item.reject, item.evidence]) assert.ok(!copied.includes(hint))
    }
  }
  await page.selectOption('#role', 'direct')
  await page.selectOption('#proof', 'clear')
  await verifyOffline(await download(page, '.html'))
  await page.selectOption('#industry', '0')
  await returnToDraft(page, 'cn', '#draft')
}

async function checkPilot(page) {
  const decision = () => page.locator('#decision').innerText()
  assert.equal(await decision(), 'Repeat on a small scale')
  await capture(page, 'us-pilot')
  for (const [scenario, hash, status, ids] of [
    ['pickup', 'retail', 'Pause and investigate', ['US-0048', 'US-0159']],
    ['hiring', 'hiring', 'Check missing outcomes', ['US-0078', 'US-0140']],
    ['dispatch', 'logistics', 'Repeat on a small scale', markets.us.ids],
  ]) {
    await page.selectOption('#scenario', scenario)
    assert.equal(await decision(), status)
    assert.equal(await page.locator('#experts').getAttribute('href'), '/us/experts/?src=qa#pilot/' + hash)
    const file = await download(page, '.txt')
    const report = await readFile(await file.path(), 'utf8')
    assert.ok(report.includes(status))
    assert.match(report, /illustrative/i)
    assert.doesNotMatch(report, /US-\d{4}|\p{Script=Han}/u)
    for (const id of ids) {
      for (const phrase of Object.values(pilotById[id])) assert.ok(report.includes(phrase), scenario + ' TXT ' + id)
    }
    await page.check('#stop')
    assert.equal(await decision(), 'Pause the pilot')
  }
  await page.uncheck('#stop')
  await page.uncheck('#comparable')
  assert.equal(await decision(), 'Match the cases first')
  await page.fill('#pilot-issues', '21')
  assert.ok(await page.locator('#download').isDisabled())
  assert.ok(await page.locator('#error').isVisible())
  await page.click('#example')
  assert.equal(await decision(), 'Repeat on a small scale')
  await returnToDraft(page, 'us', '#experts')
}

async function visit(market, tool) {
  const config = markets[market]
  const context = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: true })
  const page = await context.newPage()
  page.setDefaultTimeout(15_000)
  page.on('pageerror', error => errors.push(market + ' ' + error.message))
  const permit = { starts: 0, rounds: 0, question: null }
  const expectedRounds = !live && !tool ? 1 : 0
  const expectedStarts = market === 'cn' || expectedRounds ? 1 : 0
  await context.route('**/*', async route => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin === origin) {
      if (req.method() === 'GET') return route.continue()
      if (req.method() === 'POST' && !url.search) {
        const body = req.postDataJSON()
        if (url.pathname === '/api/start' && permit.starts < expectedStarts && body?.source === 'qa') {
          permit.starts++
          return route.continue()
        }
        if (!live && !tool && permit.starts && !permit.rounds && permit.question &&
            url.pathname === '/api/studies' && body?.localOnly === true && !body.id &&
            body.question === permit.question && sameIds(body.ids, config.ids)) {
          permit.rounds++
          return route.continue()
        }
      }
    }
    errors.push(market + ' blocked ' + req.method() + ' ' + url.pathname)
    await route.abort()
  })
  try {
    const res = await page.goto(origin + (tool ? config.tool : config.route))
    assert.ok(res?.ok(), market + ' HTTP ' + res?.status())
    assert.equal(new URL(page.url()).origin, origin)
    if (tool) {
      if (market === 'cn') await checkScreen(page)
      else await checkPilot(page)
    } else {
      const question = await checkDraft(page, market)
      if (!live) {
        permit.question = config.prefix + question
        await runLocal(page, config, permit)
      }
    }
    assert.equal(permit.starts, expectedStarts)
    assert.equal(permit.rounds, expectedRounds)
    console.log(market, tool ? 'tool' : 'draft', permit.starts, 'QA starts,', permit.rounds, 'rule-only rounds.')
  } finally {
    await context.close()
  }
}

try {
  for (const market of Object.keys(markets)) await visit(market, false)
  for (const market of Object.keys(markets)) await visit(market, true)
  assert.deepEqual(errors, [])
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
}
