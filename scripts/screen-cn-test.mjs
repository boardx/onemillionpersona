import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import { cases } from '../public/expert-library.js'
import { screeningById } from '../public/cn/screen/cases.js'

const host = 'https://viewx.us'
const pageURL = host + '/cn/screen/'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({viewport:{ width:320, height: 800 }})
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  page.setDefaultTimeout(3500)
  await page.route('**/*', async route => {
    const { origin, pathname } = new URL(route.request().url())
    if (origin !== host) return route.abort()
    const path = pathname.endsWith('/') ? pathname + 'index.html' : pathname
    const body = await readFile(new URL('../public' + path, import.meta.url))
    return route.fulfill({body, contentType: path.endsWith('.js') ? 'text/javascript' : path.endsWith('.css') ? 'text/css' : 'text/html',
      headers: { 'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'" }})
  })
  const text = id => page.locator('#' + id).innerText()
  await page.goto(pageURL + '#4')
  assert.equal(await page.inputValue('#industry'), '4')
  for (const [i, row] of cases.entries()) {
    await page.selectOption('#industry', String(i))
    assert.equal(await page.getAttribute('#draft', 'href'), '/?src=cn-screen#screen/' + i)
    for (const [n, track] of ['management','innovation'].entries()) {
      await page.check('[value=' + track + ']')
      assert.equal(await text('question'), screeningById[row[n+1]].question)
      assert.equal(await page.inputValue('#role'), '')
      await page.selectOption('#role','direct')
      await page.selectOption('#proof','clear')
      assert.match(await text('verdict'),/可进入复核/)
      await page.selectOption('#proof','vague')
      assert.match(await text('verdict'),/暂缓/)
      await page.selectOption('#role','indirect')
      assert.match(await text('verdict'),/排除/)
      assert.equal(await page.isDisabled('#proof'),true)
      await page.selectOption('#role','blocked')
      assert.match(await text('verdict'),/停止/)
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    }
  }
  await page.goto(pageURL + '?src=qa#5')
  await page.check('[value=innovation]')
  assert.equal(await page.getAttribute('#draft','href'),'/?src=qa#screen/5')
  await page.selectOption('#role','direct')
  await page.selectOption('#proof','clear')
  await page.evaluate(()=>Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await page.click('#copy')
  const script = await page.inputValue('#manual')
  assert.ok(script.includes(screeningById['CN-0037'].question))
  assert.ok(!script.includes(screeningById['CN-0037'].answer))
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#download')])
  const html = await readFile(await download.path(),'utf8')
  const offline = await browser.newPage({ offline: true })
  offline.on('pageerror', e=>errors.push(e.message))
  await offline.setContent(html)
  assert.equal(await offline.inputValue('#role'), '')
  assert.equal(await offline.inputValue('#proof'), '')
  assert.equal(await offline.inputValue('#industry'), '5')
  assert.equal(await offline.innerText('#question'), screeningById['CN-0037'].question)
  await offline.selectOption('#industry','7')
  assert.equal(await offline.innerText('#question'), screeningById['CN-0209'].question)
  assert.equal(await offline.getAttribute('#draft','href'),host + '/?src=qa#screen/7')
  assert.deepEqual(errors,[])
  console.log('PASS • 16 scripts, 4 decisions, CSP, 320px, QA, manual copy, offline HTML')
} finally { await browser.close() }
