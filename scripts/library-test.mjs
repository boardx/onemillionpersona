// node scripts/library-test.mjs [--live] [--cn-only | --us-only]
// Separate QA workspaces. Never submit a live study or allow calls to another origin.
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { personas } from '../server/personas.mjs'
import { cnCases, cnTopics } from '../server/library-cn.mjs'
import { usCases, usTopics } from '../server/library-us.mjs'

const flags = new Set(process.argv.slice(2))
for (const arg of flags) assert.ok(['--live', '--cn-only', '--us-only'].includes(arg), 'Unknown flag ' + arg)
assert.ok(!(flags.has('--cn-only') && flags.has('--us-only')))
const live = flags.has('--live')
const origin = live ? 'https://viewx.us' : 'http://127.0.0.1:8787'
const prefix = 'artifacts/growth/library-' + (live ? 'live-' : '')
const errors = []
const family = ['CN-0038', 'CN-0103', 'CN-0136']
const nameFor = id => personas.find(p => p.id === id).name
const delivery = usTopics.find(t => t.key === 'delivery')
const marketConfig = {
  cn: {
    path: '/?src=qa#library', ids: family, cases: cnCases, prefix: '【小组试访】',
    submit: '#research [type=submit]', answers: 'article.response > p',
  },
  us: {
    path: '/us/library/?src=qa', ids: delivery.ids.slice(0, 2), cases: usCases, prefix: '[Panel test]',
    submit: '#try', answers: '#answers article p',
  },
}
await mkdir('artifacts/growth', { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true })

function sameGroup(actual, ids) {
  return Array.isArray(actual) && actual.length === ids.length && ids.every(id => actual.includes(id))
}

async function capture(page, name, anchor = null) {
  for (const [width, height] of [[320, 720], [390, 844], [1280, 920]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(async selector => {
      await document.fonts.ready
      await Promise.all(Array.from(document.images, img=>img.decode()))
      if (selector) document.querySelector(selector).scrollIntoView({ block: 'start', behavior: 'instant' })
      else window.scrollTo({ top: 0, behavior: 'instant' })
      const dialog = document.querySelector('dialog[open]')
      if (dialog) {
        dialog.scrollTop = 0
        dialog.querySelector('.modal-content')?.scrollTo({ top: 0, behavior: 'instant' })
      }
    }, anchor)
    const label = name + '-' + width
    await page.screenshot({ path: prefix + label + '.png', animations: 'disabled' })
    const overflow = await page.evaluate(() => {
      const root = document.documentElement
      const nodes = [root, document.body, ...document.querySelectorAll('dialog[open], dialog[open] .modal-content, dialog[open] .field-comparison')]
      return nodes.flatMap(el => {
        const available = el === document.body ? root.clientWidth : el.clientWidth
        return available && el.scrollWidth > available + 1 ? [[el.className || el.tagName, el.scrollWidth, available]] : []
      })
    })
    if (overflow.length) errors.push(label + ' overflow ' + JSON.stringify(overflow))
  }
}

async function checkCN(page) {
  const topic = page.locator('[data-action=library-topic][data-value=family]')
  await topic.waitFor()
  const cards = page.locator('#results .persona[data-id]')
  await cards.nth(2).waitFor()
  await capture(page, 'cn-library')
  for(const i of [0,1])await cards.nth(i).locator('.pick').click()
  await page.locator('#tray [data-action=field-compare]').click()
  assert.equal(await page.locator('.field-comparison article').count(),2)
  await page.locator('dialog [data-action=close]').click()
  await page.locator('#tray [data-action=clear]').click()
  await topic.click()
  const compare = page.locator('[data-action=field-compare]')
  await compare.waitFor()
  await page.locator('#results:not([aria-busy]) .persona[data-id]').nth(2).waitFor()
  const hits = await cards.evaluateAll(nodes => nodes.slice(0, 3).map(n => n.dataset.id))
  assert.ok(sameGroup(hits, family), 'Family search returned ' + hits.join(', '))
  await compare.click()
  const panel = page.locator('dialog[open] .field-comparison')
  await panel.waitFor()
  const text = await panel.innerText()
  for (const id of family) assert.ok(text.includes(nameFor(id)), 'Missing comparison member ' + id)
  await capture(page, 'cn-compare')
  const [file] = await Promise.all([page.waitForEvent('download'),page.locator('dialog [data-action=field-download]').click()])
  const guide = await readFile(await file.path(),'utf8')
  assert.ok(guide.includes('合成画像'))
  for (const id of family) {
    assert.ok(guide.includes(cnCases[id].probe))
    assert.ok(!guide.includes(nameFor(id))&&!guide.includes(id))
  }
  await page.locator('dialog[open] [data-action=field-draft]').click()
  const participants = page.locator('#research #group [data-action=remove-person]')
  await participants.nth(2).waitFor()
  const selected = await participants.evaluateAll(nodes => nodes.map(n => n.dataset.value))
  assert.ok(sameGroup(selected, family), 'CN draft included ' + selected.join(', '))
  const question = (await page.locator('#research textarea[name=question]').inputValue()).trim()
  assert.ok(question.includes(cnTopics.find(t => t.key === 'family').question))
  assert.ok(await page.locator(marketConfig.cn.submit).isEnabled())
  return { question }
}

async function checkTextFile(page, selector, names, required) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator(selector).click()])
  assert.match(file.suggestedFilename(), /\.txt$/i)
  assert.equal(await file.failure(), null)
  const text = await readFile(await file.path(), 'utf8')
  assert.match(text, /fictional/i)
  assert.doesNotMatch(text, /US-\d{4}|@example\.invalid|\p{Script=Han}/iu)
  for (const name of names) assert.ok(!text.includes(name), 'Profile name in ' + selector)
  for (const item of required) assert.ok(text.includes(item), 'Missing text in ' + selector + ': ' + item)
  return text
}

async function checkUS(page) {
  const selection = page.locator('#selection [data-remove]')
  const chosen = () => selection.evaluateAll(nodes => nodes.map(node => node.dataset.remove))
  const cards = page.locator('#profiles article')
  const shown = () => cards.locator('button[data-id]').evaluateAll(nodes => nodes.map(node => node.dataset.id))
  const loaded = async () => {
    await page.locator('#profiles[aria-busy=false]').waitFor({ state: 'attached' })
    assert.ok(await page.locator('#error').isHidden())
  }
  const question = page.locator('#question')
  const expected = marketConfig.us.ids
  const names = Object.keys(usCases).map(nameFor)
  await selection.nth(1).waitFor()
  await cards.first().waitFor()
  assert.deepEqual(await chosen(), expected)
  await capture(page, 'us-library')

  // A typed search changes the directory while preserving the active panel.
  const pickup = usTopics.find(t => t.key === 'pickup')
  await page.fill('#q', pickup.query)
  await page.click('#search')
  await loaded()
  const matches = await shown()
  assert.ok(pickup.ids.includes(matches[0]))
  assert.ok(pickup.ids.slice(0, 2).every(id => matches.includes(id)))
  assert.deepEqual(await chosen(), expected)
  const seed = matches[0]
  await cards.first().locator('button[data-id]').click()
  assert.deepEqual(await chosen(), [...expected, seed])
  await page.locator('#selection [data-remove="' + seed + '"]').click()
  assert.deepEqual(await chosen(), expected)
  const [similar] = await Promise.all([
    page.waitForResponse(r => {
      const url = new URL(r.url())
      return url.pathname === '/api/library' && url.searchParams.get('similar') === seed
    }),
    cards.first().locator('button[data-similar]').click(),
  ])
  assert.ok(similar.ok())
  await loaded()
  const related = await shown()
  assert.ok(related.length && !related.includes(seed))
  assert.deepEqual(await chosen(), expected)

  for (const key of ['pickup', 'hiring', 'delivery']) {
    const topic = usTopics.find(t => t.key === key)
    await page.locator('#topics button[data-topic=' + key + ']').click()
    await loaded()
    assert.deepEqual(await chosen(), topic.ids.slice(0, 2))
    assert.ok(topic.ids.includes((await shown())[0]))
    assert.equal(await page.inputValue('#q'), topic.query)
    assert.equal(await question.inputValue(), topic.question)
  }
  await page.click('#clear')
  assert.equal(await selection.count(), 0)
  assert.ok(await page.locator('#try').isDisabled())
  await page.click('#pair')
  assert.deepEqual(await chosen(), expected)
  assert.ok(await page.locator('#try').isEnabled())
  const panel = await page.locator('#selection').innerText()
  for (const id of expected) {
    const item = usCases[id]
    for (const text of [nameFor(id), item.signal, item.alternative, item.disconfirm]) assert.ok(panel.includes(text))
  }
  await capture(page, 'us-compare', '#comparison')

  const prompts = expected.map(id => usCases[id].probe)
  const guide = await checkTextFile(page, '#download', names, [delivery.question, ...prompts])
  for (const id of expected) assert.ok(!guide.includes(usCases[id].answer))
  // Exercise scrubbing with a fictional identity, then restore the preset before the round.
  await question.fill('How would ' + nameFor(expected[0]) + ' (' + expected[0] + ') handle mail from sample@example.invalid?')
  await checkTextFile(page, '#download', names, prompts)
  await question.fill(delivery.question)
  assert.ok(await page.locator('#try').isEnabled())
  return { question: delivery.question, names }
}

async function simulate(page, market, permit) {
  assert.ok(!live && origin === 'http://127.0.0.1:8787')
  const { submit, ids, answers, cases } = marketConfig[market]
  const [response] = await Promise.all([
    page.waitForResponse(r => r.url() === origin + '/api/studies' && r.request().method() === 'POST'),
    page.locator(submit).click(),
  ])
  assert.ok(response.ok(), market + ' study HTTP ' + response.status())
  const body = response.request().postDataJSON()
  assert.equal(body.localOnly, true)
  assert.equal(body.question.trim(), permit.sent)
  assert.ok(sameGroup(body.ids, ids))
  const { rounds } = await response.json()
  assert.equal(rounds.length, 1)
  const { mode, responses } = rounds[0]
  assert.equal(mode, 'local')
  assert.ok(sameGroup(responses.map(r => r.id), ids))
  for (const { id, answer } of responses) assert.equal(answer, cases[id].answer, id)
  const shown = page.locator(answers)
  await shown.nth(ids.length - 1).waitFor()
  const expected = ids.map(id => cases[id].answer)
  assert.deepEqual((await shown.allTextContents()).sort(), [...expected].sort())
  await capture(page, market + '-results', market === 'us' ? '#answers' : 'article.response')
  return expected
}

async function visit(market) {
  const config = marketConfig[market]
  const context = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: true })
  const page = await context.newPage()
  page.setDefaultTimeout(15_000)
  page.on('pageerror', error => errors.push(market + ' ' + error.message))
  const starts = market === 'cn' || !live ? 1 : 0
  const permit = { starts: 0, sent: null, draft: null }
  await context.route('**/*', async route => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin === origin) {
      if (req.method() === 'GET') return route.continue()
      if (req.method() === 'POST' && !url.search) {
        const body = req.postDataJSON()
        if (url.pathname === '/api/start' && permit.starts < starts && body?.source === 'qa') {
          permit.starts++
          return route.continue()
        }
        const question = body?.question?.trim()
        if (!live && permit.starts && !permit.sent && permit.draft && url.pathname === '/api/studies' &&
            !body.id && body.localOnly === true && sameGroup(body.ids, config.ids) &&
            question?.startsWith(config.prefix) && question.slice(config.prefix.length).trim() === permit.draft) {
          permit.sent = question
          return route.continue()
        }
      }
    }
    errors.push(market + ' blocked ' + req.method() + ' ' + url.pathname)
    await route.abort()
  })
  try {
    const response = await page.goto(origin + config.path)
    assert.ok(response?.ok(), market + ' HTTP ' + response?.status())
    assert.equal(new URL(page.url()).origin, origin)
    const { question, names } = market === 'cn' ? await checkCN(page) : await checkUS(page)
    if (!live) {
      permit.draft = question.startsWith(config.prefix) ? question.slice(config.prefix.length).trim() : question
      assert.ok(permit.draft)
      const answers = await simulate(page, market, permit)
      if (market === 'us') await checkTextFile(page, '#download-results', names, [question, ...answers])
    }
    assert.equal(permit.starts, starts)
    assert.equal(Boolean(permit.sent), !live)
    console.log(market, 'library checks passed.', permit.starts, 'QA starts,', Number(Boolean(permit.sent)), 'rule-only rounds.')
  } finally {
    await context.close()
  }
}

try {
  if (!flags.has('--us-only')) await visit('cn')
  if (!flags.has('--cn-only')) await visit('us')
  assert.deepEqual(errors, [])
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
}
