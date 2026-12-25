import { usDrop } from './cases.js'

const $ = selector => document.querySelector(selector)
const params = new URLSearchParams(location.search)
if (params.get('src') === 'qa') {
  for (const link of document.querySelectorAll('a[href^="/"]')) {
    const url = new URL(link.href)
    url.searchParams.set('src', 'qa')
    link.href = url.pathname + url.search + url.hash
  }
}

const labels = { courier: 'Courier', recipient: 'Recipient' }
const ids = Object.keys(usDrop)
const roles = document.querySelectorAll('#roles [data-role]')
const lastPick = new Map()
let selected

function reveal(open) {
  $('#reveal').setAttribute('aria-expanded', String(open))
  $('#reveal').textContent = open ? 'Hide sample answer' : 'Show sample answer'
  $('#answer').hidden = !open
}

function select(id, updateUrl = true) {
  if (selected === id) return
  const item = usDrop[id]
  const { role } = item
  const group = ids.filter(key => usDrop[key].role === role)
  if (usDrop[selected]?.role !== role) {
    $('#practice').dataset.side = role
    for (const button of roles) button.setAttribute('aria-pressed', String(button.dataset.role === role))
    $('#choices').replaceChildren(...group.map((key, index) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.dataset.id = key
      button.setAttribute('aria-controls', 'sheet')
      const number = document.createElement('span')
      number.textContent = String(index + 1).padStart(2, '0')
      button.append(number, usDrop[key].clue)
      button.addEventListener('click', () => select(key))
      return button
    }))
  }
  selected = id
  lastPick.set(role, id)
  for (const button of document.querySelectorAll('#choices [data-id]')) {
    button.setAttribute('aria-pressed', String(button.dataset.id === id))
  }
  reveal(false)
  $('#speaker').textContent = labels[role] + ' ' + (group.indexOf(id) + 1) + ' · Fictional case'
  for (const field of ['task', 'question', 'reply', 'contrast', 'check']) {
    $('#' + field).textContent = item[field]
  }
  if (updateUrl) {
    $('#status').hidden = true
    const url = new URL(location.href)
    url.searchParams.set('id', id)
    history.replaceState(null, '', url)
  }
}

function download() {
  const item = usDrop[selected]
  const lines = [
    'Package delivery interview | Wanxiang Persona',
    labels[item.role] + ' interview',
    'Based on a fictional case. Ask about a recent delivery the participant handled personally.',
    'Ask permission to take notes. Omit names, addresses, tracking numbers, photos and access codes.',
    '',
    item.question,
    '',
    'Notes',
    '____________________________________________________________',
    '',
    '____________________________________________________________',
    '',
    'What needs a second account?',
    '____________________________________________________________',
    '',
  ]
  const link = document.createElement('a')
  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
  link.href = URL.createObjectURL(blob)
  link.download = 'delivery-' + item.role + '-question.txt'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

for (const button of roles) {
  const role = button.dataset.role
  button.addEventListener('click', () => select(lastPick.get(role) ?? ids.find(id => usDrop[id].role === role)))
}
$('#reveal').addEventListener('click', () => {
  const open = $('#answer').hidden
  reveal(open)
  if (open) $('#answer').scrollIntoView({ block: 'nearest' })
})
$('#download').addEventListener('click', download)

const requested = params.get('id')
const available = ids.includes(requested)
select(available ? requested : ids[0], false)
$('#status').hidden = !requested || available
$('#status').textContent = 'That delivery is unavailable. Showing the first courier instead.'
$('#practice').hidden = false
