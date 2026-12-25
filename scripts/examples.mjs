// node scripts/examples.mjs generates the public examples offline.
// node scripts/examples.mjs --check fails if a preset, profile or local answer has drifted.
import assert from 'node:assert/strict'
import { access, mkdir, readFile, writeFile } from 'node:fs/promises'
import { presets } from '../server/ops.mjs'
import { personas } from '../server/personas.mjs'
import { runResearch } from '../server/research.mjs'

const folder = new URL('../public/examples/', import.meta.url)
const check = process.argv.includes('--check')
const group = personas.filter(p => p.region === 'cn').slice(0, 4)
const examples = {
  price: {
    subject: 'AI 会议助手定价研究',
    description: '每月 39 元的 AI 会议助手，谁会考虑订阅？从品牌设计师、软件工程师和大学生的模拟访谈出发，设计对比按次购买与月付订阅的真人研究。',
    hypothesis: '经常整理复杂讨论的人，可能愿意花 39 元包月。偶尔才记录短会的人，可能更想按次付费。',
    participants: [1, 2, 3],
    study: '使用频率会影响付费选择吗？',
    test: [
      ['回顾最近一次会议', '邀请经常整理纪要的人和偶尔开会的人，各自回忆过去一个月的会议次数、类型和会后整理时间。'],
      ['比较两种报价', '用同一场虚构会议的纪要展示效果。给出月付 39 元、按次付费和继续使用现有工具三种选择，轮换展示顺序。'],
      ['寻找反例', '记录选择和理由。如果高频使用者仍偏好按次付费，追问准确率、复核时间或发送权限是否更重要。'],
    ],
  },
  purchase: {
    subject: '咖啡点单体验研究',
    description: '咖啡点单时，用户会先看价格、口味还是取餐门店？查看合成画像的购买决策模拟访谈，学习如何设计一项比较总价展示时机的原型测试。',
    hypothesis: '如果点单时就能看清换奶、配送和包装后的总价，顾客可能更少在结算时返回菜单修改订单。',
    participants: [3, 1, 2],
    study: '提前显示总价能减少结算时的犹豫吗？',
    test: [
      ['从真实订单开始', '邀请近期点过咖啡的人，回忆上次的配方、取餐方式和实付金额。先听完整的选择过程，再问当时有哪些意外。'],
      ['只改价格显示时机', '做两版菜单，商品和最终价格保持一致。一版随选择实时更新到手价，另一版在结算页汇总。让两组参与者各用一版还原订单。'],
      ['核对返回菜单的原因', '记录结算前的估价、返回次数和最终选择。如果顾客主要为了换门店或改口味而返回，就要重新评估价格假设。'],
    ],
  },
  onboarding: {
    subject: '健身 App 首次使用研究',
    description: '健身 App 新用户为什么在开练前离开？用三段模拟访谈定位课程难度、会员提示与训练安排的障碍，再通过可用性测试验证付费提示的影响。',
    hypothesis: '对还没看过课程的新用户，先演示一小段训练，再介绍会员方案，可能让更多人愿意开始第一节课。',
    participants: [1, 3, 4],
    study: '什么时候介绍会员才不打断第一次体验？',
    test: [
      ['还原使用条件', '邀请没用过这款 App 的人，描述昨天实际能用来运动的时间、空间和设备。让他们按这些条件选一节课。'],
      ['比较两条路径', '准备内容和价格相同的两版原型，分别在课程预览前后展示可跳过的会员提示。分组试用，允许随时停止。'],
      ['记录停下来的位置', '观察是否开始第一节课、在哪一步返回，并追问当时的想法。如果主要障碍是时间安排或看不懂示范，优先验证课程设计。'],
    ],
  },
}
const escape = value => String(value).replace(/[&<>"']/g, ch =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch])

function excerpt(person, response) {
  return `        <article>
          <img class="portrait" src="/assets/person-${person.avatar}.webp" alt="" width="764" height="508">
          <div class="copy">
            <h3>${escape(person.name)} <span>${escape(person.occupation)} · ${escape(person.city)} · ${person.age} 岁</span></h3>
            <blockquote>“${escape(response.answer)}”</blockquote>
            <p class="probe"><b>真人访谈追问</b>${escape(response.followUp)}</p>
          </div>
        </article>`
}

function render({ id, title, question }, report) {
  const page = examples[id]
  const headline = page.subject + ' · ' + title + '访谈模板 | 万象 Persona'
  const [lead, prompt] = question.split('，')
  assert.ok(lead && prompt && lead + '，' + prompt === question)
  const snippets = page.participants.map(n => {
    const person = group[n - 1]
    const response = report.responses.find(r => r.id === person.id)
    assert.ok(response?.answer && response.followUp && person.avatar)
    return excerpt(person, response)
  })
  const cta = `<a class="action" href="/?src=example#try/${id}">使用此模板<span aria-hidden="true">→</span></a>`
  const links = presets.map(p => `<a href="/examples/${p.id}/"${p.id === id ? ' aria-current="page"' : ''}>${escape(p.title)}</a>`)
  const more = presets.filter(p => p.id !== id).map(p =>
    `<a href="/examples/${p.id}/">${escape(examples[p.id].subject)}<span aria-hidden="true">↗</span></a>`)
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escape(headline)}</title>
  <meta name="description" content="${escape(page.description)}">
  <meta property="og:title" content="${escape(headline)}">
  <meta property="og:description" content="${escape(page.description)}">
  <meta property="og:locale" content="zh_CN">
  <meta property="og:type" content="article">
  <meta name="theme-color" content="#116b59">
  <link rel="icon" href="/mark.svg">
  <link rel="canonical" href="https://viewx.us/examples/${id}/">
  <link rel="stylesheet" href="/examples/examples.css">
</head>
<body>
  <header>
    <div class="wrap bar">
      <a class="brand" href="/"><img src="/mark.svg" alt="" width="35" height="35">万象 <span>Persona</span></a>
      <nav aria-label="切换研究示例">${links.join('')}</nav>
      ${cta}
    </div>
  </header>
  <main class="wrap">
    <section class="intro" aria-labelledby="question">
      <div>
        <p class="eyebrow">研究示例 · ${escape(title)}</p>
        <h1 id="question">${escape(lead)}，<wbr><span>${escape(prompt)}</span></h1>
      </div>
      <aside>
        <h2>待验证假设</h2>
        <p>${escape(page.hypothesis)}</p>
        <a href="#test">查看验证方法 <span aria-hidden="true">↓</span></a>
      </aside>
    </section>
    <section aria-labelledby="sample">
      <div class="section-head">
        <h2 id="sample">模拟访谈摘录</h2>
        <p>模拟 ${group.length} 个虚构画像，节选 ${snippets.length} 条回答，仅供提出假设。</p>
      </div>
      <div class="cards">
${snippets.join('\n')}
      </div>
    </section>
    <section id="test" aria-labelledby="test-heading">
      <div>
        <p class="eyebrow">真人研究计划</p>
        <h2 id="test-heading">${escape(page.study)}</h2>
      </div>
      <ol>
${page.test.map(([name, note]) => `        <li><h3>${escape(name)}</h3><p>${escape(note)}</p></li>`).join('\n')}
      </ol>
    </section>
    <section class="closing">
      <div>
        <h2>用你的产品试一轮</h2>
        <p>打开「${escape(title)}」模板，修改问题并选择想了解的画像。</p>
      </div>
      ${cta}
    </section>
  </main>
  <footer class="wrap">
    <nav aria-label="更多研究示例"><b>更多研究示例</b>${more.join('')}<a href="/cn/pricing/">定价访谈提纲生成器</a></nav>
    <p>万象 Persona · ${escape(report.limitations[0])}</p>
  </footer>
</body>
</html>
`
}

assert.deepEqual(presets.map(p => p.id).sort(), Object.keys(examples).sort())
assert.deepEqual(group.map(p => p.id), ['CN-0001', 'CN-0002', 'CN-0003', 'CN-0004'])
for (const person of group) await access(new URL('../assets/person-' + person.avatar + '.webp', folder))
await access(new URL('examples.css', folder))
for (const preset of presets) {
  const report = await runResearch({ question: preset.question, personas: group, env: {} })
  assert.equal(report.mode, 'local')
  const html = render(preset, report)
  const target = new URL(preset.id + '/', folder)
  const file = new URL('index.html', target)
  if (check) {
    assert.equal(await readFile(file, 'utf8'), html, 'Regenerate examples with node scripts/examples.mjs')
  } else {
    await mkdir(target, { recursive: true })
    await writeFile(file, html)
  }
  console.log(check ? 'Verified' : 'Wrote', '/examples/' + preset.id + '/')
}
