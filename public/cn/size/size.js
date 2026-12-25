'use strict'

const $ = selector => document.querySelector(selector)
const all = selector => [...document.querySelectorAll(selector)]
const textList = selector => all(selector).map(el => el.textContent.trim())
const sceneButtons = all('[data-scene]')
const boxes = all('#tasks input')
const sheets = {
  fit: {
    buyer: textList('#buyer li'),
    staff: textList('#staff li'),
    tasks: textList('#tasks span'),
    counter: $('#counter').textContent,
  },
  transfer: {
    buyer: [
      '上次想买的鞋在另一家店有你的码，你当时是怎么知道的？',
      '你问了哪些细节才决定是否过去？当时对方怎么答复？',
      '之后你有去分店试穿吗？能说说当时的考虑吗？',
    ],
    staff: [
      '上次本店缺码时，你怎样找到有现货的分店？',
      '哪一步确认了那双鞋能留到什么时候？当时怎么告诉顾客的？',
      '顾客离开后，你怎么知道那双鞋最后有没有交到对方手里？',
    ],
    tasks: [
      '用模拟调货单核对分店、颜色和鞋码，区分可售、已留和在途。',
      '分别记下分店确认留货的时点和顾客理解的保留期限。',
      '对照最后的选择，核实是转店试穿、寄到家、改买别款还是离开。',
    ],
    counter: '分店显示有货，但没确认能为顾客留到几点。顾客担心白跑，取消了绕路试穿的打算。',
  },
  return: {
    buyer: [
      '上次没机会试到合适的鞋码，你在付款前还想确认什么？',
      '当时你是怎么弄清换码地点、期限和费用的？哪一项仍不确定？',
      '后来你怎么决定买不买？如果实际换过码，当时又经历了哪些步骤？',
    ],
    staff: [
      '上次顾客担心调来的鞋不合脚，你向对方说明了哪些事？',
      '遇到异店调货或折扣款，你从哪里核实能否换码、补差价和运费？',
      '那一次顾客最后做了什么？你怎样核对实际处理方式和先前说法？',
    ],
    tasks: [
      '准备一张虚构的折扣鞋调货单，请店员演示怎样查换码条件。',
      '请顾客独立复述能去哪家店换、何时截止，对照店员的说明。',
      '按同一张模拟单分别算换码后的差价和往返运费，标出未知项目。',
    ],
    counter: '顾客已经找到合适鞋码，也接受调货时间，却担心换码后失去折扣。只缩短配送时间可能没用。',
  },
}

if (new URLSearchParams(location.search).get('src') === 'qa') {
  all('a[href^="/?src="]').forEach(link => link.setAttribute('href', '/?src=qa' + link.hash))
}

let active = 'fit'
const progress = new Map()
function refreshCount() {
  const count = boxes.filter(box => box.checked).length
  $('#progress').textContent = '已核对 ' + count + ' / ' + boxes.length
  $('#reset').disabled = count === 0
}

function selectScene(button) {
  progress.set(active, boxes.map(box => box.checked))
  active = button.dataset.scene
  const sheet = sheets[active]
  sceneButtons.forEach(el => el.setAttribute('aria-pressed', String(el === button)))
  $('#stage').textContent = button.textContent
  for (const role of ['buyer', 'staff']) {
    all('#' + role + ' li').forEach((li, i) => { li.textContent = sheet[role][i] })
  }
  all('#tasks span').forEach((span, i) => {
    span.textContent = sheet.tasks[i]
    boxes[i].checked = !!progress.get(active)?.[i]
  })
  $('#counter').textContent = sheet.counter
  $('#status').textContent = ''
  $('#manual').hidden = true
  $('#manual').value = ''
  refreshCount()
}
sceneButtons.forEach(button => button.addEventListener('click', () => selectScene(button)))
boxes.forEach(box => {
  box.checked = false
  box.addEventListener('change', refreshCount)
})
$('#reset').addEventListener('click', () => {
  boxes.forEach(box => { box.checked = false })
  refreshCount()
})
refreshCount()

const numbering = list => list.map((q, i) => (i + 1) + '. ' + q).join('\n')
const intro = '想请您回忆最近一次找鞋码的经历，方便聊几句吗？只说经过即可，请省略身份和订单信息。任何问题都可以跳过。'
all('[data-copy]').forEach(button => button.addEventListener('click', async () => {
  const role = button.dataset.copy
  const scene = active
  const text = intro + '\n\n' + numbering(sheets[scene][role])
  const area = $('#manual')
  area.hidden = true
  try {
    await navigator.clipboard.writeText(text)
    if (scene === active) $('#status').textContent = role === 'buyer' ? '已复制顾客开场白和 3 问。' : '已复制店员开场白和 3 问。'
  } catch {
    if (scene !== active) return
    area.hidden = false
    area.value = text
    area.select()
    $('#status').textContent = '已选中问题，请手动复制。'
  }
}))

$('#print').addEventListener('click', () => window.print())
$('#download').addEventListener('click', () => {
  const sheet = sheets[active]
  const title = '万象 Persona · 鞋码双向访谈卡 · ' + $('#stage').textContent
  const lines = [
    title, $('h1').textContent, '',
    '研究员用。以下为合成演练，不能证明真实需求或购买意愿。',
    '只提问，不把另一方的答复或下方反例读给受访者。', '',
    '开场白', intro, '',
    '问顾客', numbering(sheet.buyer), '',
    '问店员', numbering(sheet.staff), '',
    '现场行动清单　' + $('#progress').textContent,
    ...sheet.tasks.map((task, i) => (boxes[i].checked ? '[x] ' : '[ ] ') + task),
    '', '留意反例', sheet.counter, '',
    '双方说法的差异 __________________________________________',
    '还需要核实的事 __________________________________________', '',
    'https://viewx.us/cn/size/',
  ]
  const file = new Blob(['\uFEFF', lines.join('\n').replaceAll('\n', '\r\n')], {type:'text/plain;charset=utf-8'})
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = title.replaceAll(' · ', '-') + '.txt'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
})
