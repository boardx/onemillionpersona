import { arrival } from '../../entry.js'
import { portrait } from '/portrait.js'
import { bothSides, interviewText, pairFor, perspective, previewFor, roleStepFor, scenarioFor, scenarios, screeningFields, screeningGuide, startingFields, studyBody, suggestions } from './deck.js'

import {installQueryEditor} from '../../long-query.js'
const $ = selector => document.querySelector(selector)
const resetSearchEditor = installQueryEditor($('#q'),$('#find'),true)
const params = new URLSearchParams(location.search)
const from = arrival(location, document.referrer)
const source = ['qa', 'techtools'].includes(from) ? from : 'us-library'
const demo = scenarios.find(s => s.service === params.get('demo'))
const showProbe = params.get('probe') === '1'
const showScreen = params.get('screen') === '1'
const screener = $('#screen-candidates')
$('#screen-guide').textContent = screeningGuide
if (source !== 'us-library') document.querySelectorAll('a[href^="/?src="]').forEach(a => { a.search = '?src=' + source })
if(source==='qa')$('#open-drop').search='?src=qa'
const catalogue = new Map()
const selection = new Map()
const saved = new Map()
const role = key => perspective(key, navigator.language)
let topics = []
let topic
let comparing = false
let busy = false
let sequence = 0
let resultText = ''
let lens = demo ? 'moment' : 'decision'

function add(parent, tag, text = '', className = '') {
  const node = document.createElement(tag)
  node.textContent = text
  if (className) node.className = className
  parent.append(node)
  return node
}

function button(parent, text, action) {
  const node = add(parent, 'button', text)
  node.type = 'button'
  node.addEventListener('click', action)
  return node
}

function jump(node) {
  node.focus({preventScroll:true})
  node.scrollIntoView({block:'start'})
}

function key() {
  return JSON.stringify([[...selection.keys()].sort(), $('#question').value.trim()])
}

function update() {
  const n = selection.size
  const invalid = !/[a-z]/i.test($('#question').value)
  const ready = n >= 2 && !invalid && !busy
  $('#question').disabled = busy || !topic
  $('#question').setAttribute('aria-invalid', String(!!topic && invalid))
  $('#try').disabled = !ready
  $('#try').textContent = busy ? 'Running one round…' :
    saved.has(key()) ? 'Show saved answers · Free ↑' : 'Simulate panel · 1 round →'
  $('#download').disabled = !ready
  $('#download-screen').disabled = !ready
  $('#download-screen').textContent = `Download guide for ${n} profiles · Free TXT`
  $('#preview-question').textContent = $('#question').value.trim() || 'Choose a role or add your research question.'
  $('#clear').disabled = !n || busy
  $('#pair').disabled = !topic || busy
  $('#picked').textContent = n + ' / 4'
  $('#return').textContent = `View panel (${n}/4) ↑`
  $('#hint').textContent = n === 4 ? 'Panel full. Remove a profile to add another.' : 'Choose two to four profiles. Searches keep your selection.'
  $('#notice').hidden = true
  if (topic && (invalid || n < 2)) notice(invalid ? 'Write your question in English.' : 'Add at least two profiles from the matches below.')
  for (const node of document.querySelectorAll('[data-id]')) {
    const active = selection.has(node.dataset.id)
    node.textContent = active ? '✓ Added' : '+ Add'
    node.setAttribute('aria-pressed',String(active))
    node.disabled = busy || (!active && n === 4)
  }
  for (const node of document.querySelectorAll('[data-topic], [data-remove], #switch-side, #compare-sides')) node.disabled = busy
  for (const node of document.querySelectorAll('[data-scan-cases]')) node.disabled = busy || !topic
  for (const node of document.querySelectorAll('[data-topic]')) {
    const active = node.dataset.topic === topic?.key || (comparing && node.dataset.topic === role(topic.key)?.opposite)
    node.setAttribute('aria-pressed', String(active))
  }
  $('#compare-sides').setAttribute('aria-pressed', String(comparing))
}

function notice(text) {
  $('#notice').textContent = text
  $('#notice').hidden = false
}

function identity(card, person) {
  const view = role(person.fieldStudy.topic)
  if (view) card.dataset.perspective = view.kind
  const row = add(card,'div','','person')
  add(row,'span','','avatar').innerHTML = portrait(person)
  const meta = add(row,'div')
  add(meta,'h3',person.name)
  add(meta,'small',`Age ${person.age}`)
  if (view) add(card, 'span', view.label, 'role-label')
  return row
}

function facts(parent, pairs) {
  const dl = add(parent,'dl')
  for (const [label, text] of pairs) {
    add(dl,'dt',label)
    add(dl,'dd',text)
  }
}

function renderScreener(people) {
  const holder = $('#screen-cases')
  holder.replaceChildren()
  const entries = people.map(screeningFields)
  screener.hidden = people.length !== 2 || !entries.every(fields => fields.length)
  if (screener.hidden) {
    screener.open = false
    return
  }
  people.forEach((person, i) => {
    const view = role(person.fieldStudy.topic)
    const panel = add(holder, 'section')
    panel.dataset.screenId = person.id
    panel.dataset.perspective = view?.kind || ''
    add(panel, 'h3', ['Case ' + String.fromCharCode(65 + i), view?.label, person.name].filter(Boolean).join(' · '))
    const dl = add(panel, 'dl')
    for (const [field, label, text] of entries[i]) {
      add(dl, 'dt', label)
      add(dl, 'dd', text).dataset.screenField = field
    }
  })
}

function renderPreview() {
  const open = !$('#preview-content').hidden
  $('#case-boundary').hidden = open || !comparing
  const people = [...selection.values()].slice(0,2)
  const enough = people.length === 2
  const canCompare = enough && people.every(person => startingFields(person).length)
  $('#preview-focus [data-lens=decision]').hidden = !canCompare
  if (enough && !canCompare && lens === 'decision') lens = 'moment'
  $('#preview-decision').textContent = canCompare ? people[0].starting.decision :
    enough ? 'Explore two fictional perspectives on your research question.' : 'Pick two profiles or reset the pair to compare decisions.'
  $('#preview-panel').disabled = !open && !enough
  $('#preview-panel').setAttribute('aria-expanded',String(open))
  $('#preview-action').textContent = open ? 'Hide free preview' : enough ? 'Preview two cases for free' : 'Pick two profiles to preview'
  const faces = $('#preview-faces')
  faces.replaceChildren()
  for (const person of people) add(faces,'span','','avatar').innerHTML = portrait(person)
  $('#preview-back').hidden = !open || !enough
  const holder = $('#preview-cases')
  holder.classList.toggle('followup-preview',lens==='probe')
  holder.replaceChildren()
  renderScreener(open ? people : [])
  if (!open) return
  $('#preview-focus').hidden = !enough
  if (!enough) {
    add(holder,'p','Add two profiles or use Reset pair to see your free preview.')
    return
  }
  for (const node of document.querySelectorAll('#preview-focus [data-lens]')) {
    node.setAttribute('aria-pressed',String(node.dataset.lens === lens))
  }
  for (const {id, fields} of previewFor(people, lens)) {
    const card = add(holder,'article')
    card.dataset.previewId = id
    identity(card, selection.get(id))
    const sample=selection.get(id).probeCase
    if(lens==='probe'&&sample){
      const box=add(card,'section','','probe-case')
      add(box,'p',sample.question)
      const detail=add(box,'details')
      detail.dataset.probe=id
      add(detail,'summary','Reveal fictional reply')
      add(detail,'strong','Prewritten example')
      add(detail,'p',sample.reply)
      add(detail,'strong','Check with a real participant')
      add(detail,'p',sample.verify)
      continue
    }
    const dl = add(card,'dl')
    for (const field of fields) {
      const line = add(dl, 'div')
      line.dataset.field = field.key
      add(line,'dt',field.label)
      add(line,'dd',field.text)
    }
  }
}

function setPreview(open, screen = false) {
  $('#preview-content').hidden = !open
  renderPreview()
  if (open && screen && !screener.hidden) {
    screener.open = true
    jump(screener.querySelector('summary'))
    return
  }
  jump(open ? $('#comparison') : $('#preview-panel'))
}

function showSelection() {
  if(lens==='probe')lens='moment'
  screener.open = false
  const active = role(topic?.key)
  const opposite = topics.find(t => t.key === active?.opposite)
  $('#sides').hidden = !opposite
  if (opposite) {
    $('#scenario-label').textContent = scenarioFor(topic.key).title
    $('#switch-side').textContent = 'Switch to ' + role(opposite.key).label
    $('#switch-side').dataset.target = opposite.key
  }
  const holder = $('#selection')
  holder.replaceChildren()
  if (!selection.size) add(holder,'p','Choose two profiles below to compare their cases.')
  for (const person of selection.values()) {
    const f = person.fieldStudy
    const article = add(holder,'article')
    const head = identity(article, person)
    const remove = button(head,'×', () => toggle(person))
    remove.setAttribute('aria-label','Remove ' + person.name)
    remove.dataset.remove = person.id
    add(article, 'p', f.task)
    facts(article, [['Signal to check',f.signal],['Approach to test',f.alternative],['Counterexample',f.disconfirm]])
  }
  renderPreview()
  update()
}

function toggle(person) {
  if (busy) return
  comparing = false
  if (selection.has(person.id)) selection.delete(person.id)
  else if (selection.size < 4) selection.set(person.id, person)
  showSelection()
}

function reset(next) {
  if (busy || !next) return
  const pair = pairFor(next, catalogue)
  if (pair.length < 2) return
  comparing = false
  topic = next
  selection.clear()
  pair.forEach(p => selection.set(p.id,p))
  $('#question').value = next.question
  showSelection()
}

function chooseTopic(next) {
  if (!next || busy) return
  $('#q').value = next.query
  reset(next)
  load({scenario:next})
}

function compare() {
  if (!topic || busy) return
  const pair = bothSides(topic.key, topics, catalogue)
  if (pair.length < 2) {
    notice('Choose Show all to load both sides of this scenario.')
    return
  }
  comparing = true
  const scenario = scenarioFor(topic.key)
  selection.clear()
  pair.forEach(person => selection.set(person.id, person))
  $('#question').value = scenario.question
  showScenario(scenario)
  showSelection()
}

// The practice links only change the list. Keep the panel, draft and selected topic intact.
function showScenario(scenario) {
  // Ignore any earlier search that returns after this local filter.
  sequence++
  $('#q').value = ''
  resetSearchEditor()
  $('#error').hidden = true
  const cases = [...catalogue.values()].filter(p => scenarioFor(p.fieldStudy.topic) === scenario)
  directory(cases, cases.length)
  $('#matches').textContent = scenario.title + ' · Both sides'
  $('#profiles').setAttribute('aria-busy', 'false')
}

function setView(view) {
  const grid = $('#profiles')
  grid.dataset.view = view
  for (const control of document.querySelectorAll('#view-controls button')) {
    control.setAttribute('aria-pressed', String(control.dataset.view === view))
  }
  const quick = view === 'quick'
  const scanning = quick && !!grid.querySelector('.has-clues')
  const exercise=!!grid.querySelector('[data-lab]')
  $('#case-guide').hidden = scanning||exercise
  $('#lab-guide').hidden = !exercise
  $('#view-controls').hidden = exercise
  $('#scan-guide').hidden = !scanning
  $('#pickup-guide').hidden = !scanning || !grid.querySelector('[data-scenario=pickup]')
  $('#dispatch-guide').hidden = !scanning || !grid.querySelector('[data-scenario=delivery]')
  $('#scan-fallback').hidden = exercise || !quick || !grid.querySelector('article:not(.has-clues)')
}

function emptyMatches(grid, query) {
  const box = add(grid, 'div', '', 'empty-matches')
  add(box, 'h3', 'No matching profiles')
  add(box, 'p', 'Try a broader search by role. Your current panel will stay in place.')
  const choices = add(box, 'div')
  for (const key of suggestions(query, topic?.key)) {
    const option = topics.find(t => t.key === key)
    if (!option) continue
    const shortcut = button(choices, role(key).label, () => {
      $('#q').value = option.query
      load()
    })
    shortcut.dataset.suggest = key
    shortcut.title = option.query
  }
}

function directory(items, total, similar, query) {
  const grid = $('#profiles')
  grid.replaceChildren()
  $('#matches').textContent = similar ? 'Similar to ' + similar.name : 'English profiles'
  $('#count').textContent = `${items.length} of ${total}`
  if (!items.length) emptyMatches(grid, query)
  for (const p of items) {
    if(p.match?.lab){
      const lab=p.match.lab
      const card=add(grid,'article')
      card.dataset.lab=p.id
      const title=add(card,'div','','person')
      add(title,'span','','avatar').innerHTML=portrait(p)
      add(title,'h3',p.name)
      add(card,'small',lab.role==='courier'?'Courier shift · separate from rideshare work':'Package recipient')
      add(card,'strong',lab.clue)
      add(card,'p',lab.task)
      const link=add(card,'a','Practice the question →','scenario-link')
      link.href='/us/drop/?id='+encodeURIComponent(p.id)+(source==='qa'?'&src=qa':'')
      continue
    }
    const f = p.fieldStudy
    const article = add(grid,'article')
    const head = identity(article,p)
    const pick = button(head,'+ Add',()=>toggle(p))
    pick.dataset.id = p.id
    pick.setAttribute('aria-label','Include ' + p.name + ' in panel')
    const extra = query !== undefined && p.match?.example?.key === 'video'
    const step = roleStepFor(p)
    // A profile may also represent an unrelated exercise, such as a video call.
    // Keep the original case out of that exercise, even when the ID matches.
    if (step && p.roleClue?.clue?.trim() && p.roleClue?.contrast?.trim()) {
      article.classList.add('has-clues')
      article.dataset.scenario = scenarioFor(f.topic).service
      const brief = add(article, 'div', '', 'role-clues')
      for (const field of ['clue', 'contrast']) {
        add(brief, 'p', p.roleClue[field]).dataset.roleClue = field
      }
    }
    if (step) add(article, 'p', step.did).dataset.roleField = 'did'
    add(article,'p',extra ? p.match.example.task : f.task)
    if (extra) {
      const link = add(article,'a','Explore the video call →','scenario-link')
      link.href='/us/video/?id='+encodeURIComponent(p.id)+(source==='qa'?'&src=qa':'')
      add(article,'small','Adding this profile to a panel uses the separate scheduling case.')
    }
    // Local role comparisons reuse the catalogue without the previous search context.
    const caveat = p.match?.caveat
    if (query !== undefined && typeof caveat === 'string' && caveat.trim()) {
      add(article, 'p', caveat, 'match-caveat')
    }
    if (step) {
      const scope = add(article, 'details', '', 'role-scope')
      add(scope, 'summary', 'Who else to ask')
      add(scope, 'p', step.notKnown).dataset.roleField = 'notKnown'
    }
    const details = add(article,'details')
    add(details,'summary',extra ? 'Scheduling case notes' : 'Case notes')
    facts(details,[['Signal to check',f.signal],['Approach to test',f.alternative],['Counterexample',f.disconfirm],['Interview question',f.probe]])
    const near = button(article,'Find similar →',() => {
      $('#q').value = ''
      load({similar:p})
    })
    near.dataset.similar = p.id
    near.setAttribute('aria-label','Find profiles similar to ' + p.name)
  }
  setView(grid.dataset.view)
}

function setTopics(next) {
  topics = next
  const bar = $('#topics')
  bar.replaceChildren()
  for (const scenario of scenarios) {
    const choices = [scenario.service, scenario.other].map(key=>topics.find(t=>t.key===key)).filter(Boolean)
    if (!choices.length) continue
    const group = add(bar, 'div', '', 'topic-group')
    add(group, 'strong', scenario.title)
    for (const option of choices) {
      const view = role(option.key)
      const node = button(group, view.label, () => chooseTopic(option))
      node.dataset.topic = option.key
      node.dataset.perspective = view.kind
      node.title = [option.starting?.decision, option.query].filter(Boolean).join('\n')
    }
  }
}

async function load({similar,scenario,initial = false} = {}) {
  resetSearchEditor()
  const request = ++sequence
  $('#error').hidden = true
  $('#count').textContent = 'Loading…'
  $('#profiles').setAttribute('aria-busy','true')
  try {
    const params = new URLSearchParams({region:'us'})
    if (similar) params.set('similar',similar.id)
    else params.set('q',$('#q').value.trim())
    const response = await fetch('/api/library?' + params)
    if (!response.ok) throw Error()
    const data = await response.json()
    if (request !== sequence) return
    const items = data.items.filter(p => p.fieldStudy || p.match?.lab)
    // Keep the search-specific example out of default role comparisons.
    for (const {match, ...person} of items) if(!match?.lab)catalogue.set(person.id, person)
    if (!topics.length) setTopics(data.topics)
    if (initial && demo && bothSides(demo.service,topics,catalogue).length === 2) {
      topic = topics.find(t => t.key === demo.service)
      compare()
      if(showProbe)lens='probe';else if(params.get('decision')==='1')lens='decision'
      setPreview(true, showScreen)
      return
    }
    if (scenario && topic?.key !== scenario.key) reset(scenario)
    if (!topic) reset(topics.find(t=>t.key==='delivery') || topics[0])
    if (!topic && !initial && items.length >= 2) reset(topics.find(t=>t.ids.includes(items[0].id)))
    directory(items, data.total, similar, params.get('q') || similar?.fieldStudy.task || '')
    if (initial && location.hash === '#role-practice') jump($('#role-practice'))
    if (!initial && !scenario) jump($('#directory'))
  } catch {
    if (request !== sequence) return
    $('#error').hidden = false
    $('#error').textContent = 'Could not load these profiles. Check your connection and try Search again.'
    $('#count').textContent = 'Unavailable'
    $('#profiles').replaceChildren()
    setView($('#profiles').dataset.view)
    if (!topic) $('#selection').textContent = 'No case notes available.'
  } finally {
    if (request === sequence) {
      $('#profiles').setAttribute('aria-busy','false')
      update()
    }
  }
}

function download(name, text) {
  const link = add(document.body,'a')
  link.href = URL.createObjectURL(new Blob([text], {type:'text/plain;charset=utf-8'}))
  link.download = name
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href),30000)
}

function results({people, question, responses}) {
  const answers = document.createDocumentFragment()
  for (const p of people) {
    const response = responses.find(r => r.id === p.id)
    if (!response?.answer) throw Error()
    const article = add(answers,'article')
    identity(article,p)
    add(article,'p',response.answer)
    facts(article,[['Ask a real participant',p.fieldStudy.probe],['Watch for',p.fieldStudy.disconfirm]])
  }
  resultText = interviewText(people,question,responses,catalogue.values())
  $('#asked').textContent = question
  $('#answers').replaceChildren(answers)
  $('#results').hidden = false
  jump($('#results'))
}

async function post(path,body) {
  const response = await fetch('/api/'+path, {
    method:'POST', headers:{'content-type':'application/json','X-Persona-App':'1'}, body:JSON.stringify(body),
  })
  if (!response.ok) throw Object.assign(new Error(),{status:response.status})
  return response.json()
}

async function simulate() {
  const people = [...selection.values()]
  const question = $('#question').value.trim()
  const body = studyBody(people,question)
  if (!body || busy) return
  const signature = key()
  if (saved.has(signature)) return results(saved.get(signature))
  busy = true
  update()
  let message
  try {
    await post('start',{source})
    const report = await post('studies',body)
    const record = { people, question, responses:report.rounds[0].responses }
    results(record)
    saved.set(signature,record)
  } catch (e) {
    message = ({
      401:'Your session has expired. Restore your workspace from Saved studies below.',
      402:'You have no rounds left. You can still download interview questions for free.',
      409:'Another request is in progress. Please wait.',
      429:'Too many requests. Try again in a minute.',
    })[e.status] || 'Could not confirm this round. Check Saved studies below before retrying.'
  } finally {
    busy = false
    update()
    if (message) notice(message)
  }
}

$('#find').addEventListener('submit', event => {event.preventDefault(); load()})
for (const node of document.querySelectorAll('#view-controls button')) {
  node.addEventListener('click', () => setView(node.dataset.view))
}
$('#quick-entry').addEventListener('click', () => {
  setView('quick')
  jump($('#directory'))
})
for (const node of document.querySelectorAll('[data-scan-cases]')) {
  node.addEventListener('click', () => {
    showScenario(scenarioFor(node.dataset.scanCases))
    setView('quick')
    update()
    jump($('#directory'))
  })
}
$('#all').addEventListener('click', () => {$('#q').value = ''; load()})
$('#clear').addEventListener('click', () => {comparing = false;selection.clear();showSelection()})
$('#pair').addEventListener('click', () => reset(topic))
$('#switch-side').addEventListener('click', () => chooseTopic(topics.find(t=>t.key === role(topic?.key)?.opposite)))
$('#compare-sides').addEventListener('click', compare)
$('#preview-panel').addEventListener('click', () => setPreview($('#preview-content').hidden))
$('#close-preview').addEventListener('click', () => setPreview(false))
for (const node of document.querySelectorAll('#preview-focus [data-lens]')) {
  node.addEventListener('click', () => {
    lens = node.dataset.lens
    renderPreview()
  })
}
$('#question').addEventListener('input',update)
for (const node of [$('#download'), $('#download-screen')]) {
  node.addEventListener('click', () => download('us-interview-questions.txt',
    interviewText([...selection.values()],$('#question').value,undefined,catalogue.values())))
}
$('#try').addEventListener('click',simulate)
$('#download-results').addEventListener('click',() => download('us-panel-answers.txt',resultText))
load({initial:true})
