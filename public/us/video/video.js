const $ = selector => document.querySelector(selector)
const params = new URLSearchParams(location.search)
if (params.get('src') === 'qa') {
  for (const link of document.querySelectorAll('a[href^="/"]')) {
    const url = new URL(link.href)
    url.searchParams.set('src', 'qa')
    link.href = url.href
  }
}

// Compare one applicant and one host from different calls. Keep event text in the API.
const pairs = [
  ['US-0019', 'US-0054'],
  ['US-0277', 'US-0140'],
  ['US-0146', 'US-0078'],
]
const roles = { applicant: 'Candidate', hiring: 'Hiring team' }
const prompts = {
  'US-0019': {
    question: 'Who can confirm that the greeting came through after a mic change?',
    ask: 'hiring',
    reason: 'The candidate can see a mic meter move. The recruiter can say what came through.',
  },
  'US-0054': {
    question: 'Who can confirm whether the echo went away after the room audio changed?',
    ask: 'applicant',
    reason: 'The host knows which devices were on. The candidate heard the sound at the other end.',
  },
  'US-0277': {
    question: 'Who can pinpoint which words were missing?',
    ask: 'applicant',
    reason: 'The interviewer knows what they asked. Only the candidate can describe the gap they heard.',
  },
  'US-0140': {
    question: 'Who can tell you where each panelist lost the answer?',
    ask: 'hiring',
    reason: 'Ask each panelist separately. One person may have heard less than the others.',
  },
  'US-0146': {
    question: 'Who can confirm which photo the interviewer actually saw?',
    ask: 'hiring',
    reason: 'The candidate may open a new window while the recruiter still sees the first one.',
  },
  'US-0078': {
    question: 'Who can tell which question reached the candidate in full?',
    ask: 'applicant',
    reason: 'Each panelist knows what they said. The candidate can tell you which words they caught.',
  },
}

const options = document.querySelectorAll('[data-id]')
const answers = document.querySelectorAll('[data-role]')
let cases
let selected
let pair

function select(id) {
  selected = id
  const ids = pairs.find(group => group.includes(id))
  pair = [cases.get(id), cases.get(ids.find(other => other !== id))]
  for (const button of options) button.setAttribute('aria-pressed', String(button.dataset.id === id))
  for (const button of answers) button.setAttribute('aria-pressed', 'false')
  $('#speaker').textContent = 'Fictional call · ' + pair[0].role + ' · ' + pair[0].name
  $('#signal').textContent = pair[0].fieldStudy.signal
  $('#prompt').textContent = prompts[id].question
  $('#hint').hidden = false
  $('#feedback').hidden = true
  $('#review').hidden = true
  $('#cases').replaceChildren()
}

function card(person) {
  const article = document.createElement('article')
  article.dataset.caseId = person.id
  for (const [tag, text] of [
    ['h3', person.role + ' · ' + person.name],
    ['p', person.preview.moment],
    ['h4', 'Ask a real participant'],
    ['p', person.fieldStudy.probe],
  ]) {
    const el = document.createElement(tag)
    el.textContent = text
    article.append(el)
  }
  return article
}

function review(role) {
  for (const button of answers) button.setAttribute('aria-pressed', String(button.dataset.role === role))
  const { ask, reason } = prompts[selected]
  const lead = ask === role ? 'Yes. Ask the ' : 'For this detail, ask the '
  $('#feedback').textContent = lead + roles[ask].toLowerCase() + '. ' + reason
  $('#hint').hidden = true
  $('#feedback').hidden = false
  $('#cases').replaceChildren(...pair.map(card))
  $('#review').hidden = false
  $('#feedback').focus({ preventScroll: true })
  $('#feedback').scrollIntoView({ block: 'center' })
}

function download() {
  const text = [
    'Live video job interview debrief | Wanxiang Persona',
    'Ask permission before taking notes. Leave out names and private details.',
    'Ask about a recent call. Skip any question that does not fit their experience.',
    ...pair.map(person => [person.role, person.fieldStudy.probe, 'Notes ___________________________'].join('\n')),
  ].join('\n\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  link.download = 'video-interview-questions.txt'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

async function load() {
  $('#retry').hidden = true
  $('#status').textContent = 'Loading fictional calls…'
  try {
    const response = await fetch('/api/scenarios?case=video', { credentials: 'omit' })
    if (!response.ok) throw new Error('Unavailable')
    const { items } = await response.json()
    cases = new Map()
    for (const id of pairs.flat()) {
      const item = items.find(p => p.id === id)
      const role = roles[item?.fieldStudy?.topic]
      if (![role, item?.name, item?.fieldStudy?.signal, item?.preview?.moment, item?.fieldStudy?.probe]
        .every(value => typeof value === 'string' && value.trim())) throw new Error('Incomplete case')
      cases.set(id, { ...item, role })
    }
    const id = params.get('id')
    const unavailable = id && !cases.has(id)
    $('#status').textContent = unavailable ? 'That case is unavailable. Try the mic check below.' : ''
    $('#status').hidden = !unavailable
    select(cases.has(id) ? id : pairs[0][0])
    $('#practice').hidden = false
  } catch {
    $('#status').hidden = false
    $('#status').textContent = 'We couldn’t load the fictional calls. Check your connection and try again.'
    $('#retry').hidden = false
  }
}

for (const button of options) button.onclick = () => select(button.dataset.id)
for (const button of answers) button.onclick = () => review(button.dataset.role)
$('#download').onclick = download
$('#retry').onclick = load
load()
