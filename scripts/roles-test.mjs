// node scripts/roles-test.mjs [--live] [--cn-only | --us-only]
// No study or purchase submissions, including on the local worker.
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { personas } from '../server/personas.mjs'
import { cnCases, cnTopics, usCases, usTopics } from '../server/library.mjs'

const flags = new Set(process.argv.slice(2))
for (const arg of flags) assert.ok(['--live', '--cn-only', '--us-only'].includes(arg), 'Unknown flag ' + arg)
assert.ok(!(flags.has('--cn-only') && flags.has('--us-only')))
const live = flags.has('--live')
const origin = live ? 'https://viewx.us' : 'http://127.0.0.1:8787'
const prefix = 'artifacts/growth/009-' + (live ? 'live-' : '')
const errors = []
const nameFor = id => personas.find(p => p.id === id).name
await mkdir('artifacts/growth', { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true })

async function visit(market, path, check) {
  const context = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: true })
  const page = await context.newPage()
  page.setDefaultTimeout(15_000)
  page.on('pageerror', error => errors.push(market + ' ' + error.message))
  let starts = 0
  await context.route('**/*', async route => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin === origin && req.method() === 'GET') return route.continue()
    if (market === 'cn' && starts === 0 && req.url() === origin + '/api/start' && req.method() === 'POST' &&
        req.postDataJSON()?.source === 'qa') {
      starts++
      return route.continue()
    }
    errors.push(market + ' blocked ' + req.method() + ' ' + url.pathname)
    await route.abort()
  })
  try {
    const response = await page.goto(origin + path)
    assert.ok(response?.ok(), market + ' HTTP ' + response?.status())
    assert.equal(new URL(page.url()).origin, origin)
    await check(page)
    assert.equal(starts, market === 'cn' ? 1 : 0)
    assert.deepEqual(errors, [])
    console.log(market + ' role checks passed. ' + starts + ' QA starts, no submissions.')
  } finally {
    await context.close()
  }
}

async function capture(page, name, anchor) {
  for (const [width, height] of [[320, 720], [390, 844], [1280, 920]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(async selector => {
      await document.fonts.ready
      await Promise.all(Array.from(document.images, image => image.decode()))
      if (selector) document.querySelector(selector).scrollIntoView({ block: 'start', behavior: 'instant' })
      for (const node of document.querySelectorAll('dialog[open], dialog[open] .modal-content')) node.scrollTop = 0
    }, anchor)
    const label = name + '-' + width
    await page.screenshot({ path: prefix + label + '.png', animations: 'disabled' })
    const bad = await page.evaluate(() => {
      const root = document.documentElement
      return [root, document.body, ...document.querySelectorAll('dialog[open], dialog[open] .modal-content')].flatMap(node => {
        const available = node === document.body ? root.clientWidth : node.clientWidth
        return node.scrollWidth > available + 1 ? [[node.className || node.tagName, node.scrollWidth, available]] : []
      })
    })
    if (bad.length) errors.push(label + ' overflow ' + JSON.stringify(bad))
  }
}

async function outline(page, selector, ids, cases) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator(selector).click()])
  assert.match(file.suggestedFilename(), /\.txt$/i)
  assert.equal(await file.failure(), null)
  const text = await readFile(await file.path(), 'utf8')
  assert.doesNotMatch(text, /(?:CN|US)-\d{4}/)
  for (const id of ids) {
    assert.ok(!text.includes(nameFor(id)), 'Unredacted name ' + id)
    assert.ok(text.includes(cases[id].probe), 'Missing interview question ' + id)
    assert.ok(!text.includes(cases[id].answer), 'Simulated answer in outline ' + id)
  }
  return text
}

async function checkCN(page) {
  const query = '顾客问一双鞋还有没有别的码，谁会在店里帮忙查还剩几双？'
  const buyer = cnTopics.find(t => t.key === 'buyer')
  assert.ok(buyer?.ids.length >= 2, 'Buyer fixtures are not loaded')
  const cards = page.locator('#results:not([aria-busy]) .persona[data-id]')
  const input = page.locator('#discovery input[type=search]')
  await cards.first().waitFor()
  await input.fill(query)
  const switchRole = page.locator('#results:not([aria-busy]) [data-action=switch-role][data-value=buyer]')
  await switchRole.waitFor()
  assert.equal(await cards.first().getAttribute('data-id'), 'CN-0036')
  assert.match(await cards.first().innerText(), /零售店员/)
  await capture(page, 'cn-staff', '#result-summary')
  await switchRole.click()
  await cards.first().waitFor()
  assert.equal(await input.inputValue(), buyer.query)
  const customer = await cards.first().getAttribute('data-id')
  assert.ok(buyer.ids.includes(customer), 'Unexpected buyer ' + customer)
  await capture(page, 'cn-buyer', '#result-summary')
  // Return to the exact typed query, then repeat the switch before comparing.
  await page.click('#results [data-action=role-back]')
  await switchRole.waitFor()
  assert.equal(await input.inputValue(), query)
  assert.equal(await cards.first().getAttribute('data-id'), 'CN-0036')
  await switchRole.click()
  await page.locator('#results:not([aria-busy]) [data-action=switch-role][data-value=retail]').waitFor()
  await page.locator('#results [data-action=role-compare]').click()
  const rows = page.locator('dialog[open] .field-comparison article')
  await rows.nth(1).waitFor()
  assert.equal(await rows.count(), 2)
  const ids = ['CN-0036', buyer.ids[0]]
  for (const [i, role] of ['retail', 'buyer'].entries()) {
    const text = await rows.filter({ has: page.locator('[data-role=' + role + ']') }).innerText()
    const id = ids[i]
    assert.ok(text.includes(nameFor(id)) && text.includes(cnCases[id].probe), 'Missing case ' + id)
  }
  await capture(page, 'cn-compare')
  const guide = await outline(page, 'dialog[open] [data-action=field-download]', ids, cnCases)
  assert.match(guide, /合成画像/)
  assert.ok(guide.includes('店员') && guide.includes('顾客'))
  await page.locator('dialog[open] [data-action=field-draft]').click()
  const members = page.locator('#research #group [data-action=remove-person]')
  await members.nth(1).waitFor()
  const selected = await members.evaluateAll(nodes => nodes.map(n => n.dataset.value))
  assert.deepEqual(selected.sort(), [...ids].sort())
  const question = await page.inputValue('#research textarea[name=question]')
  assert.match(question, /尺码/)
  assert.ok(guide.includes(question))
  assert.ok(await page.locator('#research [type=submit]').isEnabled())
  await capture(page, 'cn-draft')
}

async function checkUS(page) {
  const pickup = usTopics.find(t => t.key === 'pickup')
  const shopper = usTopics.find(t => t.key === 'shopper')
  const cards = page.locator('#profiles article')
  const ids = () => page.locator('#selection [data-remove]').evaluateAll(nodes => nodes.map(n => n.dataset.remove))
  const results = () => cards.locator('button[data-id]').evaluateAll(nodes => nodes.map(n => n.dataset.id))
  async function loaded() {
    await page.locator('#profiles[aria-busy=false]').waitFor({ state: 'attached' })
    assert.ok(await page.locator('#error').isHidden())
  }
  async function search(query) {
    await page.fill('#q', query)
    const [res] = await Promise.all([
      page.waitForResponse(r => {
        const url = new URL(r.url())
        return url.pathname === '/api/library' && url.searchParams.get('q') === query && url.searchParams.get('region') === 'us'
      }),
      page.click('#search'),
    ])
    assert.ok(res.ok(), 'Search HTTP ' + res.status())
    await loaded()
    assert.deepEqual(await results(), (await res.json()).items.map(p => p.id))
  }
  await loaded()
  assert.equal(await page.locator('#topics [data-topic]').count(), 6)
  const catalogue = usTopics.flatMap(topic => topic.ids)
  assert.deepEqual((await results()).sort(), [...catalogue].sort())
  assert.equal(await page.locator('#profiles article[data-perspective] .role-label').count(), catalogue.length)
  await page.click('#topics [data-topic=pickup]')
  await loaded()
  assert.deepEqual(await ids(), pickup.ids.slice(0, 2))
  assert.equal(await page.getAttribute('#switch-side', 'data-target'), 'shopper')
  assert.equal(await page.locator('#selection article[data-perspective=service]').count(), 2)

  // Typed descriptions and suggested corrections must keep the previously selected panel.
  await search('shoppers who got a ready-for-pickup text')
  const matches = await results()
  assert.ok(matches.length && matches.every(id => shopper.ids.includes(id)), 'Unexpected shoppers ' + matches.join(', '))
  assert.deepEqual(await ids(), pickup.ids.slice(0, 2))
  await capture(page, 'us-search', '#directory')
  await search('I want to pick up a replacement at the counter')
  assert.equal(await cards.count(), 0)
  for (const key of ['pickup', 'shopper']) assert.ok(await page.locator('#profiles [data-suggest=' + key + ']').isVisible())
  await capture(page, 'us-suggestions', '#directory')
  await page.click('#profiles [data-suggest=shopper]')
  await loaded()
  assert.equal(await page.inputValue('#q'), shopper.query)
  assert.ok(shopper.ids.includes((await results())[0]))
  assert.deepEqual(await ids(), pickup.ids.slice(0, 2))
  assert.equal(await page.inputValue('#question'), pickup.question)

  // The explicit role switch replaces both the panel and the interview question.
  await page.click('#switch-side')
  await loaded()
  assert.equal(await page.getAttribute('#switch-side', 'data-target'), 'pickup')
  assert.equal(await page.inputValue('#q'), shopper.query)
  assert.equal(await page.inputValue('#question'), shopper.question)
  assert.deepEqual(await ids(), shopper.ids.slice(0, 2))
  assert.equal(await page.locator('#selection article[data-perspective=customer]').count(), 2)
  await capture(page, 'us-shopper', '#comparison')

  await page.click('#compare-sides')
  const pair = [pickup.ids[0], shopper.ids[0]]
  assert.deepEqual(await ids(), pair)
  const sides = await page.locator('#selection article').evaluateAll(nodes => nodes.map(n => n.dataset.perspective))
  assert.deepEqual(sides, ['service', 'customer'])
  assert.equal(await page.getAttribute('#compare-sides', 'aria-pressed'), 'true')
  const question = await page.inputValue('#question')
  assert.match(question, /store team.*shopper/i)
  assert.ok(await page.locator('#try').isEnabled())
  await capture(page, 'us-compare', '#comparison')
  const guide = await outline(page, '#download', pair, usCases)
  assert.match(guide, /fictional/i)
  assert.ok(guide.includes(question) && guide.includes('Store team') && guide.includes('Shopper'))
  await page.click('#pair')
  assert.deepEqual(await ids(), shopper.ids.slice(0, 2))
  assert.equal(await page.inputValue('#question'), shopper.question)
}

try {
  if (!flags.has('--us-only')) await visit('cn', '/?src=qa#library', checkCN)
  if (!flags.has('--cn-only')) await visit('us', '/us/library/?src=qa', checkUS)
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
}
