import {pricingPanel} from '../../panels.js'

const byId = id => document.getElementById(id)
const product = byId('product')
const price = byId('price')
const copy = byId('copy')
const download = byId('download')
const rehearse = byId('try')
const destination = rehearse.getAttribute('href')
const notice = byId('notice')
const manual = byId('manual')
const examples = document.querySelectorAll('[data-product]')
const seedKey = 'wx-pricing-seed'
const amount = fen => String(fen / 100)
let current

// Keep the example useful before the script loads. Each topic changes both the
// behavioral probe and a concrete counterexample, without a model request.
const meeting = Object.fromEntries(['first', 'third', 'counter'].map(key =>
  [key, document.querySelector('[data-slot="' + key + '"]').textContent]))
const topics = [
  [/会议|纪要|录音转写|meeting/i, meeting],
  [/口语|语言|英语|外语|背单词|英文|雅思|托福/, {
    first: '最近一次需要用外语交流是什么时候？在那之前，你是怎么练习的？',
    third: '上一次你想知道自己哪里说得不对时，找了谁或用了什么办法？得到的反馈有什么用？',
    counter: '如果每天都练习的人仍选择免费材料，追问最近一次得到有效纠正的过程。规律练习的人也可能有固定语伴。',
  }],
  [/设计|素材|图片|字体|插画|图库|剪辑|创意/, {
    first: '最近一次要为作品找素材是什么时候？从找素材到交付，你用了哪些办法？',
    third: '上一次挑好素材后，你怎么确认它符合项目要求？遇到不合适的素材时，后来换成了什么？',
    counter: '如果经常交稿的人仍按次买素材，追问上次如何确认授权范围。客户可能有自己的图库或指定的许可要求。',
  }],
  [/健身|运动|瑜伽|跑步|训练/, {
    first: '请回忆最近一次运动。你是如何安排时间、选择训练内容并完成练习的？',
    third: '上一次没能照计划练习时，是什么打乱了安排？你后来做了什么调整？',
    counter: '如果每周坚持锻炼的人不想订阅，问问上次训练计划从哪里来。固定的训练习惯可能已经满足需求。',
  }],
  [/笔记|日程|项目管理|协作|待办|办公|文档|云盘/, {
    first: '最近一次整理工作资料或安排任务是什么时候？你在哪些地方记录、查找和更新信息？',
    third: '上一次需要把这些信息交给别人时，最费时间的是哪一步？当时怎么处理的？',
    counter: '如果高频使用者仍不想换工具，问问上次迁移资料时遇到什么阻力。团队已有的工作流程可能比单人节省的时间更重要。',
  }],
  [/学习|课程|阅读|读书|知识|播客/, {
    first: '最近一次你想学会一件事时，最先去哪里找内容？后来实际看完或听完了哪些？',
    third: '上次学到的内容后来用在了什么地方？有没有买过却没继续看的内容，当时发生了什么？',
    counter: '如果经常学习的人只愿按次购买，问问上次选课时的目标。一个临时任务完成后，继续订阅的理由可能也随之消失。',
  }],
]

function readValues() {
  const name = product.value.replace(/\s+/g, ' ').trim()
  const raw = price.value.trim().normalize('NFKC')
  const problem = byId('problem')
  const invalidProduct = !name || name.length > 40 || /[<>@\u0000-\u001f]|https?:|(?:\d[\s-]*){7}/i.test(name)
  const fen = /^\d{1,6}(?:\.\d{1,2})?$/.test(raw) ? Math.round(Number(raw) * 100) : 0
  product.setAttribute('aria-invalid', String(invalidProduct))
  price.setAttribute('aria-invalid', String(!fen))
  problem.textContent = invalidProduct ? '请填写 1 至 40 字的产品名称，避免个人信息、网址或特殊标记。'
    : !fen ? '月费请填 0.01 至 999999.99 元，最多两位小数。' : ''
  problem.hidden = !problem.textContent
  return invalidProduct || !fen ? null : { product: name, price: fen / 100, fen }
}

function update() {
  current = readValues()
  notice.textContent = ''
  manual.hidden = true
  manual.value = ''
  byId('sheet').hidden = !current
  byId('waiting').hidden = Boolean(current)
  copy.disabled = download.disabled = !current
  let chosen = false
  for (const sample of examples) {
    const active = current?.product === sample.dataset.product && current.price === Number(sample.dataset.price)
    sample.setAttribute('aria-pressed', String(active))
    chosen ||= active
  }
  byId('state').textContent = !current ? '待填写' : chosen ? '示例提纲' : '你的提纲'
  if (!current) {
    rehearse.removeAttribute('href')
    rehearse.setAttribute('aria-disabled', 'true')
    return
  }
  rehearse.setAttribute('href', destination)
  rehearse.removeAttribute('aria-disabled')
  const name = current.product
  const panel=pricingPanel(name)
  byId('panel-description').textContent=panel.summary
  document.querySelectorAll('#try img').forEach((img,i)=>{
    const next='/assets/person-'+Number(panel.ids[i].split('-')[1])+'.webp'
    if(img.getAttribute('src')!==next)img.setAttribute('src',next)
  })
  const topic = topics.find(([pattern]) => pattern.test(name))?.[1] || {
    first: '说到「' + name + '」要解决的问题，最近一次你遇到类似需求是什么时候？当时是怎么做的？',
    third: '最近一次比较不同方案时，你排除了哪些选择？最后让你做决定的是什么？',
    counter: '如果经常遇到这个问题的人仍不愿订阅「' + name + '」，追问上次为什么沿用原来的办法。已有服务可能覆盖了最重要的一步。',
  }
  const values = { ...topic, product: name, price: amount(current.fen), total: amount(current.fen * 3) }
  for (const slot of document.querySelectorAll('[data-slot]')) slot.textContent = values[slot.dataset.slot]
}

// Export the same wording shown on the page, including all probes and notes.
function transcript() {
  const lines = []
  for (const el of document.querySelectorAll('#sheet h2, #sheet p, #sheet h3, #sheet li')) {
    let text = el.textContent.trim()
    if (el.matches('li')) {
      const list = el.parentElement
      text = (list.start + Array.from(list.children).indexOf(el)) + '. ' + text
    }
    if (el.matches('h3')) text = '\n' + text
    lines.push(text)
  }
  return lines.join('\n')
}

for (const input of [product, price]) input.addEventListener('input', update)
for (const sample of examples) sample.addEventListener('click', () => {
  product.value = sample.dataset.product
  price.value = sample.dataset.price
  update()
})

copy.addEventListener('click', async () => {
  if (!current) return
  const before = current
  const text = transcript()
  try {
    await navigator.clipboard.writeText(text)
    if (before === current) notice.textContent = '已复制完整提纲，包含反例和记录栏。'
  } catch {
    if (before !== current) return
    notice.textContent = '浏览器未允许自动复制，请复制下方选中的文字。'
    manual.value = text
    manual.hidden = false
    manual.focus()
    manual.select()
  }
})

download.addEventListener('click', () => {
  if (!current) return
  const file = new Blob(['\uFEFF', transcript().replaceAll('\n', '\r\n')], { type: 'text/plain;charset=utf-8' })
  const href = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = href
  link.download = '万象-产品定价访谈提纲.txt'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(href), 30000)
  notice.textContent = '已请求下载 TXT 文件。'
})

rehearse.addEventListener('click', event => {
  if (!current) {
    event.preventDefault()
    return
  }
  try {
    sessionStorage.setItem(seedKey, JSON.stringify({ product: current.product, price: current.price }))
  } catch {
    // Browser privacy settings may block storage. Never add inputs to a URL.
    if (!window.confirm('浏览器不允许暂存产品和月费。要打开默认试访示例吗？')) event.preventDefault()
  }
})

update()
document.querySelector('.controls').hidden = false
document.querySelector('.tools').hidden = false
