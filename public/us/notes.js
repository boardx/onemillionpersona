import { arrival } from '/entry.js'
import { portrait } from '/portrait.js'

const $ = selector => document.querySelector(selector)
const ids = ['US-0005', 'US-0004', 'US-0001', 'US-0011']
const situations = [
  ['Out of pocket', 'Tell me about the last work tool you bought with your own money. How did you decide?'],
  ['Paid by employer', 'Walk me through the last software request your organization approved or turned down.'],
  ['Infrequent use', 'How many meetings needed notes last month? Tell me about a month when that changed.'],
  ['Free alternative', 'When did your current free method last work well? When did it fall short, if ever?'],
]
const entry = arrival(location, document.referrer)
const source = entry === 'qa' || entry.startsWith('us-') ? entry : 'us-notes'
if (source === 'qa') document.querySelectorAll('a[href^="/?src="]').forEach(link => {link.search='?src=qa'})
let people = []
let busy = false
let previousPrice = ''
let report = ''

function element(tag, text, parent) {
  const el = document.createElement(tag)
  el.textContent = text
  parent.append(el)
  return el
}

function price() {
  const raw = $('#price').value.trim()
  if (!/^\d{1,4}(?:\.\d{1,2})?$/.test(raw) || Number(raw) < .01) return ''
  return Number(raw).toFixed(2).replace(/\.00$/, '')
}

function guide(p) {
  return [
    ['Get permission · 1 min', 'Can we talk about how you handle meeting notes? You can skip any question or stop at any time. Please leave out confidential details.'],
    ['Reconstruct one meeting · 4 min', 'Think of the last meeting where you needed a record. What happened from the end of the call to the next time you needed the notes?'],
    ['Identify the alternative · 3 min', 'What did you use? What worked, what got in the way, and how often did this come up in the last month?'],
    ['Trace the purchase · 4 min', 'Think about the last tool you considered for this task. What did you end up using, what did it cost, and who made the decision?'],
    ['Introduce the offer · 5 min', 'Imagine an AI tool that turns a meeting transcript into a summary and action items. It costs ' + (p ? '$' + p : '[monthly price]') + ' per person each month. What, if anything, would change about the way you handled that last meeting? What would you do next?'],
    ['Look for a counterexample · 3 min', 'When would you stick with your current method? What would you need to see before making a different choice?'],
  ]
}

function update() {
  const p = price()
  $('#invalid').hidden = !!p
  $('#price').setAttribute('aria-invalid', String(!p))
  $('#download').disabled = !p
  $('#try').disabled = busy || !p || !people.length || p === previousPrice
  $('#try').textContent = busy ? 'Running one round…' : p && p === previousPrice ?
    'Results ready below ↓' : 'Simulate all four · 1 round →'
  const list = $('#questions')
  list.replaceChildren()
  for (const [name, prompt] of guide(p)) {
    const li = element('li', '', list)
    element('h3', name, li)
    element('p', prompt, li)
  }
}

function download(filename, text) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

// The estimate is local. The only balance snapshot comes from a user-initiated simulation.
function estimate() {
  const fields = [$('#rounds'), $('#free-left'), $('#prepaid-left')]
  const output = $('#estimate')
  const invalid = fields.map(input => {
    const error = !/^\d+$/.test(input.value) || !input.validity.valid
    input.setAttribute('aria-invalid', String(error))
    return error
  })
  if (invalid.some(Boolean)) {
    output.textContent = [
      'Enter 1 to 999 whole rounds.',
      'Enter 0 to 8 whole free rounds.',
      'Enter 0 to 99,999 whole prepaid rounds.',
    ][invalid.indexOf(true)]
    return
  }
  const [wanted, free, prepaid] = fields.map(input => Number(input.value))
  const extra = Math.max(0, wanted - free - prepaid)
  const packs = Math.ceil(extra / 20)
  const prepaidLeft = prepaid + packs * 20 - Math.max(0, wanted - free)
  const unit = n => n === 1 ? 'round' : 'rounds'
  output.replaceChildren()
  element('strong', packs
    ? `US$${packs * 19} · ${packs} ${packs === 1 ? 'pack' : 'packs'}`
    : 'US$0 · No purchase needed', output)
  const remaining = `${prepaidLeft} prepaid ${unit(prepaidLeft)} would remain.`
  if (packs) {
    output.append(`You’d need ${extra} more ${unit(extra)} this month. ${remaining} You can also wait for the next free reset.`)
  } else if (free >= wanted) {
    output.append(`Your free allowance covers this plan. You’d have ${free - wanted} free ${unit(free - wanted)} left this month.`)
  } else {
    output.append(`You’d use ${free} free and ${wanted - free} prepaid ${unit(wanted - free)}. ${remaining}`)
  }
}

function updateBalance(before) {
  if (before.billing?.plan !== 'free' || !Number.isInteger(before.used) || !Number.isInteger(before.credits)) return
  // A successful round uses the free allowance first, then a prepaid round.
  const free = Math.max(0, 8 - before.used - 1)
  const prepaid = Math.max(0, before.credits - Number(before.used >= 8))
  $('#free-left').value = free
  $('#prepaid-left').value = prepaid
  $('#assumption').textContent = `Estimated after your last simulation here, with ${free} free and ${prepaid} prepaid rounds left. Adjust if you’ve used rounds elsewhere.`
  estimate()
}

function fieldCheck(check, article) {
  const fields = [['Try with a real participant', check?.task],
    ['Evidence against this prediction', check?.disconfirm]]
  const present = fields.filter(([, value]) => typeof value === 'string' && value.trim())
  if (!present.length) return ''
  const checks = element('dl', '', article)
  checks.className = 'field-check'
  for (const [label, value] of present) {
    element('dt', label, checks)
    element('dd', value, checks)
  }
  return '\n' + present.map(([label, value]) => label + '\n' + value).join('\n')
}

function showPanel(index) {
  const p = people[index]
  const study = p.notesStudy
  document.querySelectorAll('#profiles button').forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)))
  const detail = $('#detail')
  detail.replaceChildren()
  element('h3', p.name + ' · ' + p.age, detail)
  element('small', [study.job, study.city].join(' · '), detail)
  element('p', study.scene + ' ' + study.alternative, detail)
  const note = element('p', '', detail)
  element('strong', 'Who pays? ', note)
  note.append(study.payer)
  const probe = element('p', '', detail)
  element('strong', 'Ask a real user  ', probe)
  probe.append(study.question)
}

async function loadPanel() {
  try {
    const response = await fetch('/api/personas?ids=' + ids.join(','))
    if (!response.ok) throw Error()
    const { items } = await response.json()
    const group = ids.map(id => items.find(p => p.id === id))
    if (group.some(p => !p?.notesStudy?.question)) throw Error()
    for (const [i, p] of group.entries()) {
      const button = element('button', '', $('#profiles'))
      button.type = 'button'
      button.setAttribute('aria-label', p.name + ', ' + situations[i][0])
      const avatar = element('span', '', button)
      avatar.innerHTML = portrait(p)
      element('b', situations[i][0], button)
      button.addEventListener('click', () => showPanel(i))
    }
    people = group
    showPanel(0)
    update()
  } catch {
    $('#detail').textContent = 'Profiles could not load. Refresh to try again. The interview guide is still available.'
  }
}

async function post(endpoint, data) {
  const response = await fetch('/api/' + endpoint, {
    method:'POST', headers:{'content-type':'application/json','X-Persona-App':'1'}, body:JSON.stringify(data),
  })
  if (!response.ok) {
    const errors = {
      401:'This session has expired. Use your recovery key on the billing page to access purchased rounds.',
      402:'You have no rounds left. The guide is still free. See Plans & credits below.',
      409:'A round is already in progress. Wait for it to finish.',
      429:'Too many requests. Please wait a minute.',
    }
    throw new Error(errors[response.status] || 'Could not confirm the round. Check Saved studies before retrying.', { cause:'workspace' })
  }
  return response.json()
}

async function simulate() {
  const p = price()
  if (!p || p === previousPrice || busy || !people.length) return
  const question = `Would you pay $${p} per person per month for an AI meeting note taker? What do you use now and who pays?`
  const notice = $('#notice')
  busy = true
  $('#price').disabled = true
  notice.hidden = true
  update()
  try {
    const before = await post('start', {source})
    const study = await post('studies', { ids, question, context:'', localOnly:true })
    const responses = study.rounds[0].responses
    const answers = document.createDocumentFragment()
    const lines = ['AI meeting note taker | US pricing rehearsal', question,
      'Fictional, rule-based responses for hypothesis generation only. Validate these with real participants.']
    for (const [i, person] of people.entries()) {
      const response = responses.find(entry => entry.id === person.id)
      const article = element('article', '', answers)
      const heading = person.name + ' · ' + situations[i][0]
      element('h3', heading, article)
      element('p', response.answer, article)
      const prompt = 'Ask a real participant: ' + person.notesStudy.question
      element('small', prompt, article)
      const check = fieldCheck(person.fieldCheck ?? response.fieldCheck, article)
      lines.push(heading + '\n' + response.answer + '\n' + prompt + check)
    }
    $('#answers').replaceChildren(answers)
    previousPrice = p
    report = lines.join('\n\n')
    $('#result-title').textContent = `Four perspectives at $${p}/month`
    $('#asked').textContent = question
    updateBalance(before)
    $('#results').hidden = false
    $('#results').focus({preventScroll:true})
    $('#results').scrollIntoView({block:'start'})
  } catch (e) {
    notice.textContent = e.cause === 'workspace' ?
      e.message : 'We could not verify this round. Check Saved studies below before retrying.'
    notice.hidden = false
  } finally {
    busy = false
    $('#price').disabled = false
    update()
  }
}

$('#price').addEventListener('input', update)
$('#rounds').addEventListener('input', estimate)
for (const field of [$('#free-left'), $('#prepaid-left')]) {
  field.addEventListener('input', () => {
    $('#assumption').textContent = 'Using your own estimate of available rounds. Your workspace balance is unchanged.'
    estimate()
  })
}
$('#download').addEventListener('click', () => {
  const p = price()
  if (!p) return
  const lines = [`AI meeting note taker | $${p} per person per month | US interview guide`,
    '20 minutes. Ask about a real meeting first. Keep the proposed price private until question 5.',
    ...guide(p).map(([label, prompt], i) => `${i+1}. ${label}\n${prompt}`),
    'Optional probes by situation. Choose a prompt after hearing the participant’s own story.',
    ...situations.map(([name, prompt], i) => name + '\n' + prompt + (people[i] ? '\n' + people[i].notesStudy.question : '')),
    'Anonymous notes\nMeeting frequency ____\nCurrent method ____\nPayer ____\nReal expense ____\nReason to stay ____\nEvidence to check ____',
    'Recruit real people for each situation, including former customers. These scenarios are hypotheses, not evidence of demand.']
  download(`interview-guide-USD-${p}.txt`, lines.join('\n\n'))
})
$('#try').addEventListener('click', simulate)
$('#download-results').addEventListener('click', () => download(`synthetic-responses-USD-${previousPrice}.txt`, report))
update()
estimate()
loadPanel()
