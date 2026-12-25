import { cnPractice } from './cases.js'

const byId = id => document.getElementById(id)
const params = new URLSearchParams(location.search)
const source = params.get('src') === 'qa' ? 'qa' : 'cn-library'
const people = {
  'CN-0038': '请人代接的餐厅经营者',
  'CN-0103': '临时接手的插画师',
  'CN-0136': '刚下早班的咖啡师',
  'CN-0003': '挑二手书的大学生',
  'CN-0060': '负责印讲义的组员',
  'CN-0081': '单买教材的研究生',
}
const tabs = document.querySelectorAll('[data-role]')
const choices = byId('choices')
const previous = new Map()
let active

function disclose(open) {
  byId('answer').hidden = !open
  byId('reveal').setAttribute('aria-expanded', String(open))
  byId('toggle-label').textContent = open ? '收起合成回答' : '免费查看合成回答'
}

function showChoices(role) {
  choices.replaceChildren()
  for (const [id, row] of Object.entries(cnPractice)) {
    if (row.role !== role) continue
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.id = id
    const title = document.createElement('strong')
    const clue = document.createElement('span')
    title.textContent = people[id]
    clue.textContent = row.clue
    button.append(title, clue)
    button.addEventListener('click', () => select(id))
    choices.append(button)
  }
}

function select(id) {
  if (id === active) return
  const row = cnPractice[id]
  if (cnPractice[active]?.role !== row.role) showChoices(row.role)
  active = id
  previous.set(row.role, id)
  for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.role === row.role))
  for (const button of choices.children) button.setAttribute('aria-pressed', String(button.dataset.id === id))
  disclose(false)
  byId('speaker').textContent = '问' + people[id]
  byId('case-id').textContent = id
  for (const key of ['task', 'question', 'reply', 'contrast', 'check']) byId(key).textContent = row[key]
  for (const link of document.querySelectorAll('a[href^="/?src="]')) {
    link.href = '/?src=' + source + '#scan/' + row.role
  }
  params.set('id', id)
  history.replaceState(null, '', '?' + params)
}

for (const tab of tabs) {
  const role = tab.dataset.role
  tab.addEventListener('click', () => {
    select(previous.get(role) ?? Object.keys(cnPractice).find(id => cnPractice[id].role === role))
  })
}

byId('reveal').addEventListener('click', () => {
  const answer = byId('answer')
  disclose(answer.hidden)
  if (!answer.hidden) answer.scrollIntoView({ block: 'nearest' })
})

byId('download').addEventListener('click', () => {
  const row = cnPractice[active]
  const topic = row.role === 'family' ? '临时代接' : '课程开支'
  const blank = '________________________________________'
  const lines = [
    '万象 Persona · ' + topic + '访谈提纲 · ' + active,
    '练习对象　' + people[active] + '（合成角色）',
    '准备访谈时先征得同意，确认对方做过这件事。可以跳过问题，不记身份、地址和订单信息。',
    '', '访谈问题', row.question, '',
    '现场笔记', '本人做过哪一步', blank, '',
    '影响选择的条件', blank, '',
    '还需要另找谁确认', blank, '',
    '研究员参考 · 以下为合成练习，请勿读给受访者或作为真人证言。',
    '情境　' + row.task, '反例　' + row.contrast, '核实方法　' + row.check, '',
    '复核笔记', blank, '',
  ]
  const file = new Blob(['\uFEFF', lines.join('\r\n')], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = '万象-' + topic + '-访谈提纲-' + active + '.txt'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
})

const initial = params.get('id')
select(Object.hasOwn(cnPractice, initial) ? initial : 'CN-0038')
byId('exercise').hidden = false
