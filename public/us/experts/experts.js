import { portrait } from '/portrait.js'
import { installQueryEditor } from '/long-query.js'
import { pilotPair } from './pairs.js'
import { fieldChoices, fieldNote, fieldRows, roundNote } from './field.js'

const $ = selector => document.querySelector(selector)
const requestSource = new URLSearchParams(location.search).get('src')
const source = ['qa','us-pilot'].includes(requestSource) ? requestSource : 'us-experts'
if (source === 'qa') {
  document.querySelectorAll('a[href^="/?src="]').forEach(link => { link.search = '?src=qa' })
  $('#pilot-link').search = '?src=qa'
}
const labels = { management: 'Management', innovation: 'Innovation' }
const exercise = pilotPair(location.hash)
const example = exercise?.ids || ['US-0243', 'US-0299']
const selected = new Set()
const completed = new Map()
const cards = new Map()
const search = $('#expert-search')
const resetEditor = installQueryEditor(search, $('#expert-query'), true)
let people = []
let matches = null
let pending = null
let searchFailed = false
let busy = false
let resultFile = ''
let panelAbove = false
let fieldPerson

function add(parent, tag, text = '', className = '') {
  const node = document.createElement(tag)
  node.textContent = text
  if (className) node.className = className
  parent.append(node)
  return node
}

function choosePair() {
  const preferred = example.map(id => people.find(p => p.id === id))
  if (preferred.every(Boolean) && preferred[0].expert.en.industry === preferred[1].expert.en.industry &&
      preferred[0].expert.track !== preferred[1].expert.track) return preferred
  for (const a of people) {
    const b = people.find(p => p.expert.track !== a.expert.track && p.expert.en.industry === a.expert.en.industry)
    if (b) return [a, b]
  }
  return people.slice(0, 2)
}

function reset() {
  const pair = choosePair()
  selected.clear()
  pair.forEach(person => selected.add(person.id))
  $('#question').value = pair.every(p => example.includes(p.id))
    ? exercise?.question || 'Should we automate delivery updates or fix dispatch handoffs first?'
    : 'Should we test automated handoffs with a single team for two weeks before expanding? What would make us stop?'
  clearSearch()
  updateSelection()
}

function updateControls() {
  const question = $('#question').value.trim()
  const invalid = !/[a-z]/i.test(question) || question.length > 460
  const previous = completed.has(signature())
  $('#question').setAttribute('aria-invalid', String(invalid))
  $('#question').disabled = busy
  $('#download').disabled = invalid || !selected.size
  $('#try').disabled = busy || invalid || !selected.size
  $('#try').textContent = busy ? 'Simulating…' : previous ? 'Show saved results · Free ↑' : 'Run simulation · 1 round →'
  $('#clear').disabled = busy || !selected.size
  $('#pair').disabled = busy || !people.length
  $('#notice').hidden = true
  if (invalid) notice('Enter your decision in English, up to 460 characters.')
}

function panel() {
  return [...selected].map(id => people.find(p => p.id === id))
}

function signature() {
  return JSON.stringify([$('#question').value.trim(), [...selected].sort()])
}

function selectField(person) {
  fieldPerson = person
  $('#follow-question').textContent = person?.expertFollow.question ?? ''
  $('#follow-status').textContent = ''
}

function updateFields(group) {
  const { options, active } = fieldChoices(group, fieldPerson?.id)
  $('#follow').hidden = $('#follow-link').hidden = !active
  const list = $('#follow-options')
  list.replaceChildren()
  for (const person of options) {
    const label = add(list, 'label')
    const radio = add(label, 'input')
    radio.type = 'radio'
    radio.name = 'field-case'
    radio.value = person.id
    radio.checked = person === active
    radio.addEventListener('change', () => selectField(person))
    add(label, 'span', person.expertFollow.when)
  }
  selectField(active)
}

async function copyField() {
  const person = fieldPerson
  if (!person) return
  const status = $('#follow-status')
  try {
    await navigator.clipboard.writeText(person.expertFollow.question)
    if (fieldPerson === person) status.textContent = 'Question copied.'
  } catch {
    if (fieldPerson !== person) return
    window.getSelection()?.selectAllChildren($('#follow-question'))
    status.textContent = 'Copy the selected question manually or download the TXT.'
  }
}

function updateSelection() {
  for (const [id, card] of cards) {
    const button = card.querySelector('button')
    const active = selected.has(id)
    button.disabled = busy || (!active && selected.size >= 4)
    button.textContent = active ? '✓ Added' : '+ Add'
    button.setAttribute('aria-pressed', String(active))
  }
  const count = selected.size
  $('#picked').textContent = `${count} / 4`
  $('#return').textContent = `Review panel (${count}/4) ↑`
  $('#return').hidden = !count || !panelAbove
  $('#hint').textContent = count === 4 ? 'Panel full. Remove a profile to add another.' :
    'Choose up to four profiles. Filtering keeps your selection.'
  const list = $('#selection')
  list.replaceChildren()
  if (!count) add(list, 'small', 'Select at least one profile to build a review.')
  const group = panel()
  updateFields(group)
  for (const person of group) {
    const tag = add(list, 'div', '', 'member')
    add(tag, 'span', '', 'avatar').innerHTML = portrait(person)
    const text = add(tag, 'div')
    add(text, 'b', person.name)
    add(text, 'small', labels[person.expert.track] + ' · ' + person.expert.en.title)
    const remove = add(tag, 'button', '×')
    remove.type = 'button'
    remove.disabled = busy
    remove.setAttribute('aria-label', 'Remove ' + person.name)
    remove.addEventListener('click', () => {
      selected.delete(person.id)
      updateSelection()
      const next = list.querySelector('button') || $('#pair')
      next.focus({ preventScroll:true })
    })
  }
  updateControls()
}

function checks(p) {
  if (!p.expertCheck) return []
  return [
    ['ask', 'Ask the fictional expert', p.expertCheck.ask],
    ['verify', 'Check in a real interview', p.expertCheck.verify],
  ]
}

function profileCard(p) {
  const card = document.createElement('article')
  const facts = p.expert.en
  const header = add(card, 'div', '', 'row')
  add(header, 'span', '', 'avatar').innerHTML = portrait(p)
  const button = add(header, 'button')
  button.type = 'button'
  button.dataset.id = p.id
  button.setAttribute('aria-label', 'Include ' + p.name + ' in review')
  button.addEventListener('click', () => {
    if (busy) return
    if (selected.has(p.id)) selected.delete(p.id)
    else if (selected.size < 4) selected.add(p.id)
    updateSelection()
  })
  const item = add(card, 'div', '', 'identity')
  add(item, 'span', labels[p.expert.track], p.expert.track)
  add(item, 'small', facts.industry)
  add(card, 'h3', facts.title)
  add(card, 'small', `${p.name} · ${p.age}`)
  add(card, 'p', facts.experience)
  add(card, 'p', '', 'case-scope').hidden = true
  const details = add(card, 'details')
  add(details, 'summary', p.expertCheck ? 'Interview prompts, method & limits' : 'Method & limits')
  if (p.expertCheck) {
    details.className = 'expert-check'
    const prompts = add(details, 'div', '', 'prompts')
    for (const [key, title, text] of checks(p)) {
      add(prompts, 'b', title)
      add(prompts, 'p', text).dataset.check = key
    }
  }
  const dl = add(details, 'dl')
  for (const [title, text] of [['Method', facts.method], ['Ask a practitioner', facts.probe], ['Limit', facts.limit]]) {
    add(dl, 'dt', title)
    add(dl, 'dd', text)
  }
  if (p.expert.pilot) {
    add(dl, 'dt', 'Pilot stop condition')
    add(dl, 'dd', p.expert.pilot.reject)
  }
  return card
}

function showProfiles() {
  if (!matches || pending) for (const card of cards.values()) card.querySelector('.case-scope').hidden = true
  const grid = $('#profiles')
  grid.setAttribute('aria-busy', String(!!pending))
  if (pending || searchFailed) {
    grid.replaceChildren()
    $('#count').textContent = pending ? 'Searching…' : 'Unavailable'
    if (searchFailed) add(grid, 'p', 'Search failed. Try again or clear search and filters to browse all profiles.')
    return
  }
  const track = $('#track').value
  const industry = $('#industry').value
  const group = (matches ?? people).filter(p => (track === 'all' || track === p.expert.track) &&
    (industry === 'all' || industry === p.expert.en.industry))
  $('#count').textContent = `${group.length} of ${people.length}`
  grid.replaceChildren(...group.map(p => cards.get(p.id)))
  if (!group.length) add(grid, 'p', matches?.length === 0
    ? 'No matching profiles. Try a task like “store pickup” or clear search and filters.'
    : 'No matching profiles. Choose another industry or perspective.')
}

function clearMatches() {
  pending?.abort()
  pending = null
  matches = null
  searchFailed = false
  showProfiles()
}

function clearSearch() {
  search.value = ''
  resetEditor()
  $('#track').value = 'all'
  $('#industry').value = 'all'
  clearMatches()
}

async function findProfiles(event) {
  event.preventDefault()
  const q = search.value.trim()
  if (!q) return clearMatches()
  pending?.abort()
  const request = new AbortController()
  pending = request
  showProfiles()
  try {
    const params = new URLSearchParams({region:'us', mode:'vector', expert:'all', limit:'40', q})
    const response = await fetch('/api/personas?' + params, { signal: request.signal })
    if (!response.ok) throw Error()
    const { items } = await response.json()
    if (request.signal.aborted) return
    // Keep the server ranking, but only show cards from the original US directory.
    const roster = new Map(people.map(p => [p.id, p]))
    matches = items.map(p => roster.get(p.id)).filter(Boolean)
    for (const { id, match } of items) {
      const note = cards.get(id)?.querySelector('.case-scope')
      if (!note || !match?.caseTerms) continue
      note.hidden = false
      note.textContent = match.caseTerms.length
        ? 'Shared terms: ' + match.caseTerms.join(', ') + '. Check the task before adding.'
        : 'Matched by industry and perspective only. No specific task overlap found.'
    }
    searchFailed = false
  } catch {
    if (request.signal.aborted) return
    searchFailed = true
  }
  pending = null
  showProfiles()
}

async function load() {
  $('#retry').hidden = true
  $('#count').textContent = 'Loading…'
  try {
    const response = await fetch('/api/personas?region=us&expert=all&limit=40')
    if (!response.ok) throw Error()
    const { items } = await response.json()
    people = items.filter(p => p.expert?.en?.industry && Object.hasOwn(labels, p.expert.track))
    if (!people.length) throw Error()
    const pair = choosePair()
    people = [...pair, ...people.filter(p => !pair.includes(p))]
    const industries = [...new Set(people.map(p => p.expert.en.industry))].sort()
    $('#industry').replaceChildren(new Option('All industries', 'all'), ...industries.map(ind => new Option(ind, ind)))
    $('#industry').disabled = false
    $('#track').disabled = false
    search.disabled = false
    $('#expert-find').disabled = false
    $('#expert-clear').disabled = false
    for (const person of people) cards.set(person.id, profileCard(person))
    reset()
  } catch {
    $('#retry').hidden = false
    $('#count').textContent = 'Unavailable'
    $('#hint').textContent = 'Could not load the US profiles. Please try again.'
  }
}

function download(filename, lines) {
  // Omit handles and profile identifiers even if a response mentions them.
  let text = lines.join('\n\n')
  for (const person of people) {
    text = text.replaceAll(person.id, '[profile]').replaceAll(person.name, '[profile]')
  }
  text = text.replace(/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/gi, '[email]')
  const link = add(document.body, 'a')
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  link.download = filename
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

function heading(p, i) {
  return `${String.fromCharCode(65 + i)} · ${labels[p.expert.track]} · ${p.expert.en.industry}\n${p.expert.en.title}`
}

const warning = 'Fictional profiles for rehearsal only. Validate these hypotheses with real practitioners before making a decision.'
function outline() {
  const lines = ['Product decision | US review outline', warning, roundNote, $('#question').value.trim(),
    'Ask someone who handled a similar decision to reconstruct the last time it came up. Ask for permission before taking notes. Leave out names and confidential details.']
  for (const [i, person] of panel().entries()) {
    const facts = person.expert.en
    const field = person.expert.pilot
    lines.push([heading(person, i), ...checks(person).flatMap(([, title, text]) => [title, text]),
      'Question for the interview', facts.probe, 'Exercise', facts.method,
      'Where it may fail', facts.limit, ...(field ? ['Pilot evidence',field.evidence,field.reject,field.question] : []),
      ...fieldRows(person).flatMap(([, title, text]) => [title, text]),
      'What happened ____   Contradictory evidence ____'].join('\n'))
  }
  lines.push('Compare the accounts. What would change your decision? Which assumption should you test first?')
  download('us-review-outline.txt', lines)
}

async function post(path, body) {
  const response = await fetch('/api/' + path, {
    method: 'POST', headers: { 'content-type':'application/json', 'X-Persona-App':'1' },
    body: JSON.stringify(body),
  })
  if (!response.ok) throw Object.assign(new Error(), { status: response.status })
  return response.json()
}

function notice(message) {
  $('#notice').textContent = message
  $('#notice').hidden = false
}

function renderReview({ group, question, responses, unmatched }) {
  const fragment = document.createDocumentFragment()
  const lines = ['Simulated US review', warning, roundNote, question]
  if (unmatched) lines.push(unmatched)
  for (const [i, person] of group.entries()) {
    const response = responses.find(a => a.id === person.id)
    if (!response?.answer) throw Error()
    const article = add(fragment, 'article')
    add(article, 'small', person.name + ' · ' + labels[person.expert.track])
    add(article, 'h3', person.expert.en.title)
    add(article, 'p', response.answer)
    const dl = add(article, 'dl')
    const parts = [heading(person, i), response.answer, ...checks(person).flatMap(([, title, text]) => [title, text])]
    for (const [label, text] of [['Check the limitation', response.concern], ['Ask a practitioner', response.followUp]]) {
      add(dl, 'dt', label)
      add(dl, 'dd', text)
      parts.push(label, text)
    }
    for (const [key, label, text] of fieldRows(person)) {
      add(dl, 'dt', label)
      add(dl, 'dd', text).dataset.follow = key
      parts.push(label, text)
    }
    lines.push(parts.join('\n'))
  }
  resultFile = lines
  $('#answers').replaceChildren(fragment)
  $('#asked').textContent = question
  $('#results .rounds-note').textContent = roundNote
  $('#limits').hidden = !unmatched
  $('#limits').textContent = unmatched ?? ''
  $('#results').hidden = false
  $('#results').focus({ preventScroll: true })
  $('#results').scrollIntoView({ block:'start' })
}

async function run() {
  if (busy || $('#try').disabled) return
  const key = signature()
  if (completed.has(key)) return renderReview(completed.get(key))
  const question = $('#question').value.trim()
  const group = panel()
  busy = true
  updateSelection()
  let error
  try {
    await post('start', { source })
    const result = await post('studies', {
      question: '[Expert review] ' + question, ids: group.map(p => p.id), localOnly: true, context: '',
    })
    const { responses, limitations } = result.rounds[0]
    const unmatched = limitations?.find(text => text.startsWith('No specific task matched'))
    const review = { group, question, responses, unmatched }
    renderReview(review)
    completed.set(key, review)
  } catch (e) {
    error = ({
      401:'Your session has expired. Use your recovery key on the billing page to access purchased rounds.',
      402:'You have no rounds left. You can still download the outline for free.',
      409:'A request is already in progress. Please wait.',
      429:'Too many requests. Wait a minute before trying again.',
    })[e.status] || 'Could not confirm this review. Check Saved studies before retrying.'
  } finally {
    busy = false
    updateSelection()
    if (error) notice(error)
  }
}

$('#expert-query').addEventListener('submit', findProfiles)
$('#expert-clear').addEventListener('click', () => { clearSearch(); search.focus() })
search.addEventListener('input', () => {
  if (pending || matches || searchFailed) clearMatches()
})
$('#track').addEventListener('change', showProfiles)
$('#industry').addEventListener('change', showProfiles)
$('#question').addEventListener('input', updateControls)
$('#retry').addEventListener('click', load)
$('#clear').addEventListener('click', () => { selected.clear(); updateSelection() })
$('#pair').addEventListener('click', reset)
$('#download').addEventListener('click', outline)
$('#copy-follow').addEventListener('click', copyField)
$('#download-follow').addEventListener('click', () => {
  if (fieldPerson) download('us-field-question.txt', fieldNote(fieldPerson))
})
$('#try').addEventListener('click', run)
$('#download-results').addEventListener('click', () => download('us-review-results.txt', resultFile))
new IntersectionObserver(([entry]) => {
  panelAbove = !entry.isIntersecting && entry.boundingClientRect.bottom <= 0
  $('#return').hidden = !panelAbove || !selected.size
}).observe($('#review'))
load()
