// Run from the project root with Node, Playwright, local Chrome and Poppler.
// The editable, self-contained sheet below is printed without any network access.
import { strict as assert } from 'node:assert'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { personas } from '../server/personas.mjs'

const origin = 'https://viewx.us/cn/meeting/'
const publicFile = 'public/cn/meeting/field-sheet.pdf'
const stem = 'artifacts/wanxiang-field-sheet'
const mark = readFileSync('public/mark.svg', 'utf8')
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
// When both clauses fit, break after the comma to keep quoted phrases intact.
const cell = text => {
  const breakAt = text.indexOf('，') + 1
  if (!breakAt || Math.max(breakAt, text.length - breakAt) > 19) return escape(text)
  return escape(text.slice(0, breakAt)) + '<br>' + escape(text.slice(breakAt))
}
const roles = ['个人自付', '部门审批', '偶尔使用', '店铺采购']
const profiles = roles.map((role, i) => {
  const id = 'CN-000' + (i + 1)
  const p = personas.find(person => person.id === id)
  assert(p?.fieldCheck?.task?.trim() && p.fieldCheck.disconfirm?.trim(), 'Missing field check for ' + id)
  return { role, job: p.occupation, ...p.fieldCheck }
})
const questions = [
  ['上次会议', '上次散会后，谁需要什么结果？你是怎样整理并发出去的？'],
  ['现有办法', '过去 30 天做了几次纪要？用了什么工具？遇到额度限制时怎么办？'],
  ['权限与风险', '哪一处最需要核对？谁有权录音？谁能批准把内容交给另一款工具？'],
  ['实际选择', '回到刚才的会议，你会继续用原来的办法、换工具，还是不做纪要？为什么？'],
  ['谁来付款', '上次加购工作软件，谁批准、谁先付、最后报销了多少？这次有何不同？'],
  ['是否续费', '三个月共 117 元。最闲的月份会用几次？上次项目结束后怎么处理订阅？'],
]
const row = ([label, copy], index) => `
  <li><i></i><b><span>0${index + 1}</span>${label}</b><p>${copy}</p></li>`

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>AI 会议纪要定价访谈核对表 · 万象 Persona</title>
<style>
  @page { size: A4; margin: 0 }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact }
  :root { --ink:#172e29; --jade:#116b59; --muted:#4d635c; --rule:#cbd9d2; --mist:#edf5f0 }
  body, h1, h2, p, ul { margin: 0; padding: 0 }
  body {
    color: var(--ink); background: white;
    font: 10pt/1.5 Arial, "Heiti SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif;
    line-break: strict; font-variant-numeric: tabular-nums;
  }
  main { display:flex; flex-direction:column; width:210mm; height:296.5mm; padding:11mm 13mm 10.5mm }
  main > * { flex-shrink:0 }
  header, .brand, .title, .offer, .pair, footer { display:flex; align-items:center; justify-content:space-between }
  header { border-bottom:.45mm solid var(--jade); padding-bottom:3mm; color:var(--jade); font-size:9pt; font-weight:550 }
  .brand { gap:1.8mm; font-size:12pt; color:var(--ink); font-weight:650; letter-spacing:-.16pt }
  .brand svg { width:7mm; height:7mm }
  h1, h2, b, strong { font-weight:620 }
  h1 { font-size:23pt; line-height:1.28; letter-spacing:-.6pt; margin:4mm 0 1.2mm }
  h1 strong { color:var(--jade) }
  .consent, .title p, footer { color:var(--muted); font-size:9pt }
  .title { margin:5mm 0 1.5mm; gap:3mm }
  h2 { font-size:12.5pt; letter-spacing:-.12pt }
  ul { list-style:none }
  li { min-height:9.6mm; border-bottom:.2mm solid var(--rule); display:grid; align-items:center; grid-template-columns:6mm 31mm 1fr; padding:1.3mm 0 }
  li i { display:block; width:3.5mm; height:3.5mm; border:.3mm solid #6d8880; border-radius:.55mm }
  li b span { font:600 9pt Arial,sans-serif; margin-right:2.6mm; color:var(--jade) }
  li p { font-size:10.1pt }
  .offer { margin:3.3mm 0 .3mm; padding:2.25mm 4mm; background:var(--mist); border-left:1.1mm solid var(--jade) }
  .offer b { font-size:10pt }
  .offer p { font-size:8.8pt; margin-top:.25mm; color:var(--muted) }
  .price { font-weight:590; color:var(--jade); font-size:10pt }
  .price strong { font:600 20pt/1 Arial,sans-serif; margin-right:1.2mm; letter-spacing:-.5pt }
  table { border-collapse:collapse; width:100%; table-layout:fixed; font-size:10.1pt; line-height:1.5 }
  col:first-child { width:27mm }
  col:nth-child(2) { width:81mm }
  th,td { padding:1.85mm 2.6mm; border-bottom:.2mm solid var(--rule); text-align:left; vertical-align:middle }
  th { color:var(--jade); font-weight:600; background:var(--mist); font-size:8.8pt; padding-block:1.5mm }
  td:first-child b { display:block; font-size:9.6pt }
  td:first-child small { color:var(--muted); font-size:8.5pt; white-space:nowrap }
  td+td { text-wrap:balance; border-left:.2mm solid var(--rule) }
  .notes { display:flex; flex-direction:column; flex:1 0 auto; min-height:39mm }
  .notes .title { margin-bottom:0 }
  .pair { gap:6mm; flex:auto; min-height:8.6mm; align-items:stretch }
  .pair p { flex:1; display:flex; align-items:center; gap:2mm; font-size:9.4pt }
  .pair p::after { content:''; border-bottom:.23mm solid #94a59e; flex:1; margin-top:3mm }
  footer { margin-top:5mm; padding-top:2.5mm; border-top:.4mm solid var(--jade); font-size:8.7pt }
  footer a { color:var(--jade); font:500 9pt Arial,sans-serif; text-decoration:none }
</style>
</head>
<body>
<main>
  <header><div class="brand">${mark}万象 Persona</div><div>中国市场　/　定价访谈核对表　/　约 15 分钟</div></header>
  <h1>AI 会议纪要，<strong>谁来买单？</strong></h1>
  <p class="consent">先说明目的并征得同意，受访者可跳题或随时结束。只做匿名笔记，不录音，不收集姓名、发票或公司机密。</p>

  <div class="title"><h2>真人访谈六问</h2><p>前 3 问不报价格，先听对方讲实际经历。</p></div>
  <ul>${questions.slice(0, 3).map(row).join('')}</ul>
  <div class="offer">
    <div><b>第 4 问再读出假设报价</b><p>工具会把转写稿整理成摘要和待办。此报价与万象研究包定价无关。</p></div>
    <div class="price"><strong>39</strong>元 / 人 / 月</div>
  </div>
  <ul>${questions.slice(3).map((q, i) => row(q, i + 3)).join('')}</ul>

  <div class="title"><h2>挑一个场景做对照</h2><p>以下为合成场景。用虚构材料演练，记录真实操作。</p></div>
  <table>
    <colgroup><col><col><col></colgroup>
    <thead><tr><th>场景</th><th>请对方动手验证</th><th>什么结果支持不买？</th></tr></thead>
    <tbody>${profiles.map(({ role, job, task, disconfirm }) => `
      <tr><td><b>${role}</b><small>${escape(job)}</small></td><td>${cell(task)}</td><td>${cell(disconfirm)}</td></tr>`).join('')}
    </tbody>
  </table>

  <section class="notes">
    <div class="title"><h2>匿名记录</h2><p>分开记录实际支出和购买意向，只写角色，不写姓名。</p></div>
    <div class="pair"><p>近 30 天使用次数</p><p>现有工具与实付金额</p></div>
    <div class="pair"><p>审批及付款角色</p><p>核对时间与错漏</p></div>
    <div class="pair"><p>支持或反对购买的实际证据</p></div>
  </section>
  <footer><b>万象官网 · 访谈原页</b><a href="${origin}">${origin}</a></footer>
</main>
</body>
</html>`

const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true })
let pdf
try {
  const context = await browser.newContext({ offline: true, viewport: { width: 794, height: 1123 } })
  const page = await context.newPage()
  await page.emulateMedia({ media: 'print' })
  await page.setContent(html)
  const size = await page.evaluate(async () => {
    await document.fonts.ready
    const box = selector => document.querySelector(selector).getBoundingClientRect()
    return {
      bottomMargin: (box('main').bottom - box('footer').bottom) * 25.4 / 96,
      notesHeight: box('.notes').height * 25.4 / 96,
      clipped: [...document.querySelectorAll('li, th, td, p, a')].some(el => el.scrollWidth > el.clientWidth + 1),
    }
  })
  console.log(size)
  assert(!size.clipped && size.bottomMargin >= 9 && size.notesHeight >= 38, 'Sheet exceeds the printable area')
  pdf = await page.pdf({ format: 'A4', preferCSSPageSize: true, printBackground: true, tagged: true })
} finally {
  await browser.close()
}
const info = execFileSync('pdfinfo', ['-'], { input: pdf, encoding: 'utf8' })
assert.match(info, /^Pages:\s+1\s*$/m)
assert.match(info, /^Page size:.*A4/m)
assert(pdf.includes(Buffer.from(origin)), 'Missing PDF source link')
mkdirSync('artifacts', { recursive: true })
mkdirSync('public/cn/meeting', { recursive: true })
execFileSync('pdftoppm', ['-png', '-singlefile', '-r', '144', '-', stem], { input: pdf })
writeFileSync(publicFile, pdf)
writeFileSync(stem + '.pdf', pdf)
console.log('One A4 page, ' + pdf.byteLength + ' bytes. Preview at ' + stem + '.png')
