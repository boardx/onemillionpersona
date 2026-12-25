// node scripts/expert-follow-test.mjs [--live]
// Read-only public exercises. No workspace starts, study submissions or system clipboard writes.
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { cnFollow } from '../server/follow-cn.mjs'
import { usFollow } from '../server/follow-us.mjs'
import { cases } from '../public/expert-library.js'

const live = process.argv.includes('--live')
const origin = live ? 'https://viewx.us' : 'http://127.0.0.1:8787'
const prefix = 'artifacts/growth/017-' + (live ? 'live-' : '')
await mkdir('artifacts/growth', { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true })

async function visit(path, check) {
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } })
  const page = await context.newPage()
  page.setDefaultTimeout(22_000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', res => {
    if (res.status() >= 400) errors.push(res.status() + ' ' + res.url())
  })
  await page.addInitScript(() => {
    // Capture the exact text given to the clipboard API without replacing the user's clipboard.
    window.qaCopies = []
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async text => { window.qaCopies.push(text) } },
    })
  })
  await context.route('**/*', route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin === origin && request.method() === 'GET') return route.continue()
    errors.push('Blocked ' + request.method() + ' ' + url.pathname)
    return route.abort()
  })
  try {
    const res = await page.goto(origin + path)
    assert.ok(res?.ok(), path + ' HTTP ' + res?.status())
    assert.equal(new URL(page.url()).origin, origin)
    await check(page)
  } finally {
    await context.close()
  }
  assert.deepEqual(errors, [], path)
  console.log(path, 'passed, GET only')
}

async function capture(page, region, selector) {
  const panel = page.locator(selector)
  await panel.waitFor()
  for (const [width, height] of [[390, 844], [1280, 904]]) {
    const label = region + '-follow-' + width
    await page.setViewportSize({ width, height })
    await page.mouse.move(0, 0)
    const { overflow, top, needed } = await panel.evaluate(async (box, includeHeader) => {
      await document.fonts.ready
      const nodes = [document.documentElement, box, ...box.querySelectorAll('details, summary, label, p, button')]
      const overflow = nodes.filter(n => n.clientWidth && n.scrollWidth > n.clientWidth + 1)
        .map(n => [n.id || n.tagName, n.scrollWidth, n.clientWidth])
      const rect = box.getBoundingClientRect()
      const top = includeHeader ? 0 : Math.max(0, window.scrollY + rect.top - 12)
      return { overflow, top, needed: Math.ceil(window.scrollY + rect.bottom - top + 12) }
    }, region === 'us' || width === 1280)
    assert.deepEqual(overflow, [], label + ' horizontal overflow')
    await page.setViewportSize({ width, height: needed })
    await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), top)
    const box = await panel.boundingBox()
    assert.ok(box.y >= -1 && box.y + box.height <= page.viewportSize().height + 1, label + ' incomplete panel')
    await page.screenshot({ path: prefix + label + '.png', animations: 'disabled' })
  }
  await page.setViewportSize({ width: 390, height: 844 })
}

async function download(page, action) {
  const [file] = await Promise.all([page.waitForEvent('download'), action.click()])
  assert.match(file.suggestedFilename(), /\.txt$/i)
  const text = await readFile(await file.path(), 'utf8')
  assert.doesNotMatch(text, /(?:CN|US)-\d{4}/i)
  return text
}

function checkQuestions(text, data, ids) {
  for (const [id, { when, question }] of Object.entries(data)) {
    assert.equal(text.includes(question), ids.includes(id), id + ' follow-up in TXT')
    assert.equal(text.includes(when), ids.includes(id), id + ' scenario in TXT')
  }
}

async function chinese(page) {
  const practice = page.locator('#follow-practice')
  const pricing = await practice.locator('#follow-pricing p').innerText()
  assert.match(pricing, /8\s*轮免费.*4\s*组.*5\s*组.*10\s*轮.*19\s*美元.*20\s*轮.*18\s*轮.*不自动续费/)
  const exercise = await download(page, practice.locator('a.practice-download[download]'))
  assert.ok(exercise.includes(pricing))
  for (const [choice, id] of [['stop'], ['management', 'CN-0344'], ['innovation', 'CN-0700']]) {
    const branch = practice.locator('details[data-choice=' + choice + ']')
    await branch.locator('summary').click()
    const answer = await branch.locator('p').first().innerText()
    assert.ok(exercise.includes(answer))
    if (id) {
      assert.equal(await branch.locator('.next-question').innerText(), cnFollow[id].question)
      assert.ok(exercise.includes(cnFollow[id].question), id + ' practice download')
    } else {
      assert.equal(await branch.locator('.next-question').count(), 0)
      assert.match(answer, /补记录/)
    }
    if (choice === 'management') {
      assert.match(answer, /30\s*分钟.*70\s*分钟/)
      await capture(page, 'cn', '#follow-practice')
    }
    await branch.locator('summary').click()
  }
  const ids = cases.flatMap(([, a, b]) => [a, b])
  assert.equal(ids.length, 16)
  const all = await download(page, page.locator('a[href="outlines.txt"]'))
  checkQuestions(all, cnFollow, ids)
  assert.ok(all.includes(pricing))
  for (const [i, [, a, b]] of cases.entries()) {
    const options = page.locator('#sector-' + i + ' details.expert-follow')
    assert.deepEqual(await options.evaluateAll(nodes => nodes.map(n => n.dataset.id)), [a, b])
    for (const id of [a, b]) {
      const item = options.nth(id === a ? 0 : 1)
      await item.locator('summary').click()
      for (const key of ['when', 'question']) {
        const line = item.locator('[data-follow=' + key + ']')
        assert.ok(await line.isVisible())
        assert.equal(await line.innerText(), cnFollow[id][key])
      }
      const single = await download(page, item.locator('a.follow-download[download]'))
      checkQuestions(single, cnFollow, [id])
    }
  }
}

async function english(page) {
  const panel = page.locator('#follow')
  await panel.waitFor()
  const roster = await page.locator('#profiles button[data-id]').evaluateAll(nodes => nodes.map(n => n.dataset.id))
  assert.deepEqual([...roster].sort(), Object.keys(usFollow).sort())
  const selected = () => page.locator('#profiles button[aria-pressed=true]').evaluateAll(nodes => nodes.map(n => n.dataset.id))
  const question = await page.inputValue('#question')
  const defaults = ['US-0243', 'US-0299']
  assert.deepEqual(await selected(), defaults)
  const groups = [defaults]
  for (let i = 2; i < roster.length; i += 4) groups.push(roster.slice(i, i + 4))
  const copies = []
  for (const ids of groups) {
    if (ids !== defaults) {
      await page.locator('#clear').click()
      assert.equal(await panel.isVisible(), false)
      for (const id of ids) await page.locator('#profiles button[data-id="' + id + '"]').click()
    }
    assert.equal(await page.locator('#follow-options input:checked').inputValue(), ids[0])
    assert.equal(await panel.locator('#follow-options input').count(), ids.length)
    for (const id of ids) {
      const { when, question: next } = usFollow[id]
      const option = panel.locator('#follow-options input[value="' + id + '"]')
      await option.check()
      assert.equal(await option.locator('..').innerText(), when)
      assert.equal(await page.innerText('#follow-question'), next)
      await page.locator('#copy-follow').click()
      copies.push(next)
      assert.deepEqual(await page.evaluate(() => window.qaCopies), copies)
      assert.match(await page.innerText('#follow-status'), /copied/i)
      const single = await download(page, page.locator('#download-follow'))
      checkQuestions(single, usFollow, [id])
      assert.match(single, /8 free rounds.*US\$19.*20 extra rounds/)
      assert.equal(await page.inputValue('#question'), question)
      assert.deepEqual(await selected(), ids)
    }
    if (ids === defaults) await capture(page, 'us', '#follow')
    const outline = await download(page, page.locator('#download'))
    checkQuestions(outline, usFollow, ids)
    assert.match(outline, /8 free rounds.*US\$19.*20 extra rounds/)
    assert.equal(await page.inputValue('#question'), question)
    assert.deepEqual(await selected(), ids)
  }
  // Verify the manual fallback without requesting any browser clipboard permissions.
  await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error('Unavailable') } })
  await page.locator('#copy-follow').click()
  assert.match(await page.innerText('#follow-status'), /manually/i)
  assert.equal(await page.evaluate(() => window.getSelection().toString()), usFollow[roster.at(-1)].question)
}

try {
  await visit('/cn/experts/?src=qa', chinese)
  await visit('/us/experts/?src=qa', english)
} finally {
  await browser.close()
}
