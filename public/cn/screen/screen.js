import { cases } from '../../expert-library.js'
import { screeningById } from './cases.js'

const prompts = [
  ['两家报的东西有哪里不一样？那会改变你的选择吗？','设备翻修过后，你还会依据什么来确认零件？'],
  ['能自己拍板后，哪次仍然等得很久？当时卡在哪里？','怎样看出次数包用户里有没有原先的订户？'],
  ['哪次两个部门都达标，顾客的问题却没解决？','如果操作步骤变少，补货还有可能在哪一步停下来？'],
  ['遇到同一版本在两台设备上显示不同，你怎样处理？','算上分发和收拾，换纸卡后哪一步反而更久？'],
  ['有过提前通知但仍没赶上卸货的情形吗？','回填后哪些记录仍得手工重查？耗时怎样？'],
  ['有没有已经入座却仍然等了很久的客人？','原作者不在场的班次，复做结果有什么不同？'],
  ['通知都收到了，面试为何还可能推迟？','临时取消的时段在自选页面上发生了什么变化？'],
  ['旧清单只有总价时，你会从哪一步补查？','如果同事在总图上找错位置，缺了哪个标记？'],
]

// This function also powers the standalone file. Its payload has only public
// examples, the selected topic and the QA flag. No assessment is serialized.
export function screen(data, offline) {
  const { panels, records, prompts, source } = data
  const el = id => document.getElementById(id)
  const base = offline ? 'https://viewx.us' : ''
  const url = hash => base + '/?src=' + source + '#' + hash
  const industry = el('industry'), role = el('role'), proof = el('proof')
  const selected = () => document.querySelector('input[name=track]:checked').value === 'innovation' ? 1 : 0
  const index = () => /^#[0-7]$/.test(location.hash) ? Number(location.hash[1]) : data.initial || 0
  panels.forEach(([name], i) => industry.add(new Option(name, i)))
  industry.value = index()
  document.querySelectorAll('input[name=track]')[data.track || 0].checked = true
  el('home').href = url('experts')
  el('guide').href = base + '/cn/experts/' + (source === 'qa' ? '?src=qa' : '')
  el('plans').href = url('billing')
  const put = (id, text) => { el(id).textContent = text }
  let script
  function update(clear = false) {
    if (clear) {
      role.value = proof.value = ''
      el('example').open = false
    }
    el('manual').hidden = true
    el('manual').value = ''
    put('status', '')
    const i = Number(industry.value), j = selected()
    const row = records[panels[i][1 + j]]
    const follow = j ? '当时你把什么作为对照？结果出来后改了哪一步？' : '哪一步由你负责？后来谁复核了这个决定，依据是什么？'
    const counter = prompts[i][j]
    const blocked = role.value === 'blocked'
    const indirect = role.value === 'indirect'
    proof.disabled = blocked || indirect
    if (proof.disabled) proof.value = ''
    const [decision, next] = blocked ? ['停止询问','感谢对方的时间。跳过不能谈的内容，不索取内部资料。']
      : indirect ? ['排除本轮一手样本','可另作背景参考。请改找实际参与操作或复核的人。']
      : !role.value ? ['待确认本人经历','先问上面的开放题，不提示核对要点。']
      : proof.value === 'clear' ? ['可进入复核','请另一位研究员核对经历和反例，再决定是否邀约。']
      : proof.value === 'vague' ? ['暂缓邀约','换一个能公开讨论的例子，从结果倒推每一步。若仍无法核实，暂不纳入。']
      : ['待核对案例','请对方按顺序讲完一次经历，允许用概括描述代替具体数据。']
    put('topic', panels[i][0] + '　/　' + (j ? '创新试验' : '管理决策'))
    for (const key of ['question','answer','evidence','reject']) put(key, row[key])
    put('follow', follow)
    put('counter', counter)
    put('verdict', decision)
    put('next', next)
    el('verdict').parentElement.dataset.tone = proof.disabled ? 'stop' : ''
    el('draft').href = url('screen/' + i)
    script = [
      '您好，想了解您亲自参与的一次经历。只谈可以公开讨论的过程，请省略人名、公司、金额和未公开资料。您可以跳过任何问题。方便聊几句吗？',
      row.question, follow, counter,
    ].join('\n\n')
  }
  el('copy').onclick = async () => {
    const text = script
    try {
      await navigator.clipboard.writeText(text)
      if (text === script) put('status','已复制开场白和 3 个问题，未附核对标准。')
    } catch {
      if (text !== script) return
      el('manual').value = text
      el('manual').hidden = false
      el('manual').select()
      put('status','已选中提问，请手动复制。')
    }
  }
  el('reset').onclick = () => update(true)
  role.onchange = proof.onchange = () => update()
  document.querySelectorAll('input[name=track]').forEach(input => { input.onchange = () => update(true) })
  industry.onchange = () => {
    location.hash = industry.value
    update(true)
  }
  window.addEventListener('hashchange', () => {
    if (Number(industry.value) !== index()) {
      industry.value = index()
      update(true)
    }
  })
  const button = el('download')
  // Take the blank worksheet before rendering a single assessment.
  const template = document.documentElement.cloneNode(true)
  if (offline) {
    const label = document.createElement('span')
    label.textContent = '离线版 · 打开草稿需联网'
    button.replaceWith(label)
  } else button.onclick = () => {
    const root = template.cloneNode(true)
    root.querySelectorAll('script, link, #industry option').forEach(node => node.remove())
    const css = document.createElement('style')
    css.textContent = Array.from(document.styleSheets[0].cssRules, rule => rule.cssText).join('\n')
    root.querySelector('head').append(css)
    const js = document.createElement('script')
    js.textContent = '(' + screen.toString() + ')(' + JSON.stringify({ ...data, initial: Number(industry.value), track: selected() }).replaceAll('<','\\u003c') + ',true)'
    root.querySelector('body').append(js)
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob(['<!doctype html>\n',root.outerHTML], {type: 'text/html;charset=utf-8'}))
    link.download = '万象-专家招募甄别工具.html'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  }
  // On a phone, show the question before asking how the participant answered.
  const narrow = window.matchMedia('(max-width:780px)')
  function orderInputs() {
    const checks = el('assessment')
    if (narrow.matches) el('verdict').parentElement.before(checks)
    else document.querySelector('.inputs').append(checks)
  }
  narrow.addEventListener('change',orderInputs)
  orderInputs()
  update(true)
}

const source = new URLSearchParams(location.search).get('src') === 'qa' ? 'qa' : 'cn-screen'
screen({ panels: cases.map(c => c.slice(0, 3)), records: screeningById, prompts, source, track: Number(new URLSearchParams(location.search).get("track")==="innovation") }, false)
