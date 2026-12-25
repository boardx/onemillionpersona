const $ = selector => document.querySelector(selector)
const scenes = [...document.querySelectorAll('[data-scene]')]
const roles = [...document.querySelectorAll('[data-role]')]
const pairs = {
  fit: { buyer: 'CN-0009', staff: 'CN-0036' },
  stock: { buyer: 'CN-0020', staff: 'CN-0089' },
  return: { buyer: 'CN-0032', staff: 'CN-0120' },
}
const labels = { buyer: '顾客', staff: '导购' }
const params = new URLSearchParams(location.search)
if (params.get('src') === 'qa') {
  for (const link of document.links) link.search = '?src=qa'
}

const people = new Map()
let scene = 'fit'
let role = 'buyer'

function readPair(items) {
  for (const group of Object.values(pairs)) {
    for (const [key, id] of Object.entries(group)) {
      const item = items.find(person => person.id === id)
      const { name, preview, fieldStudy, probeCase, screener } = item
      const fields = [name, preview.moment, fieldStudy.probe, probeCase.question, probeCase.reply,
        probeCase.verify, screener.ask, screener.pass, screener.redirect]
      if (fieldStudy.topic !== (key === 'buyer' ? 'buyer' : 'retail') ||
          fields.some(text => typeof text !== 'string' || !text.trim())) {
        throw new Error('案例信息不完整')
      }
      people.set(id, item)
    }
  }
}

function reveal(show) {
  $('#reply').hidden = !show
  $('#reveal').setAttribute('aria-expanded', String(show))
  $('#reveal').textContent = show ? '收起合成回答' : '查看合成回答'
}

function select(nextScene, nextRole, updateUrl = true) {
  scene = nextScene
  role = nextRole
  const pair = pairs[scene]
  const current = people.get(pair[role])
  for (const button of scenes) {
    button.setAttribute('aria-pressed', String(button.dataset.scene === scene))
  }
  for (const button of roles) {
    const key = button.dataset.role
    const person = people.get(pair[key])
    const selected = key === role
    button.dataset.id = person.id
    button.setAttribute('aria-pressed', String(selected))
    button.querySelector('.name').textContent = person.name
    button.querySelector('.selection').textContent = selected ? '已选' : '选这位'
    button.querySelector('.moment').textContent = '“' + person.preview.moment + '”'
  }
  reveal(false)
  $('#turn').textContent = '追问' + labels[role] + ' · ' + current.name
  $('#question').textContent = current.probeCase.question
  $('#answer').textContent = current.probeCase.reply
  $('#verify').textContent = current.probeCase.verify
  $('#guide').textContent = labels[role] + '访谈提纲'
  $('#ask').textContent = current.screener.ask
  $('#probe').textContent = current.fieldStudy.probe
  $('#screen').open = false
  $('#pass').textContent = current.screener.pass
  $('#redirect').textContent = current.screener.redirect
  $('#status').textContent = ''
  if (updateUrl) {
    const url = new URL(location.href)
    url.searchParams.set('id', current.id)
    history.replaceState(null, '', url)
  }
}

async function load() {
  $('#loading').hidden = false
  $('#message').textContent = '正在准备试衣案例…'
  $('#retry').hidden = true
  try {
    const response = await fetch('/api/scenarios?case=apparel', {
      credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(12000),
    })
    if (!response.ok) throw new Error('暂时无法加载')
    readPair((await response.json()).items)
  } catch {
    $('#message').textContent = '试衣案例暂时无法加载，请稍后重试。'
    $('#retry').hidden = false
    return
  }
  const id = params.get('id')
  const key = Object.keys(pairs).find(key => Object.values(pairs[key]).includes(id))
  select(key || 'fit', key && pairs[key].staff === id ? 'staff' : 'buyer', false)
  if (id && !key) $('#status').textContent = '本页没有这个编号，已显示第一组试衣案例。'
  $('#loading').hidden = true
  $('#tool').hidden = false
}

function download() {
  const title = scenes.find(button => button.dataset.scene === scene).textContent
  const lines = [
    '万象 Persona · 牛仔裤试穿访谈提纲 · ' + title, '',
    '由合成练习整理，供准备真人访谈。请分别访谈顾客和导购。',
    '先征得同意，允许跳题。只问亲身经历，不记录身份、身材数据和订单信息。',
    '第 2 问只在对方提及相应情境时使用。', '',
  ]
  // 只选中立问题，避免把合成经历、预设答案或筛选条件带到现场。
  for (const [key, id] of Object.entries(pairs[scene])) {
    const { screener, fieldStudy } = people.get(id)
    lines.push('问' + labels[key], '1. ' + screener.ask, '2. ' + fieldStudy.probe,
      '', '实际经过 __________________________________________',
      '还需核实 __________________________________________', '')
  }
  const file = new Blob(['\uFEFF', lines.join('\r\n')], { type: 'text/plain;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = '万象-牛仔裤试穿-' + title + '-访谈提纲.txt'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  $('#status').textContent = '已生成「' + title + '」顾客和导购提纲，不含示例回答。'
}

for (const button of scenes) button.onclick = () => select(button.dataset.scene, role)
for (const button of roles) button.onclick = () => select(scene, button.dataset.role)
$('#reveal').onclick = () => reveal($('#reply').hidden)
$('#download').onclick = download
$('#retry').onclick = load
load()
