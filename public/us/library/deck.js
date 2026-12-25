// Role labels describe this case, never a person's occupation or background.
export const scenarios = [
  {
    title: 'Delivery updates', service: 'delivery', other: 'receiver',
    roles: ['Dispatch team', 'Recipient'], zh: ['调度团队', '收件人'],
    cues: /\b(?:deliver\w*|dispatch\w*|parcel\w*|packages?|track\w*|shipping|courier\w*|rerout\w*|recipients?|receivers?|logistics|depots?|eta)\b|配送|收件|包裹|快递|物流|派件|调度/i,
    question: 'When a delivery time changed, which update did the dispatch team send and which one did the recipient use?',
  },
  {
    title: 'Store pickup', service: 'pickup', other: 'shopper',
    roles: ['Store team', 'Shopper'], zh: ['门店团队', '自提顾客'],
    cues: /\b(?:pick[ -]?ups?|pick(?:ing)? up|shopp?\w*|stores?|shel(?:f|ves)|retail\w*|substitut\w*|curbside|bopis|stock\w*|inventory)\b|门店|自提|店员|货架|顾客|取货/i,
    question: 'When a pickup item was missing, what did the store team offer and what did the shopper decide to do?',
  },
  {
    title: 'Interview scheduling', service: 'hiring', other: 'applicant',
    roles: ['Hiring team', 'Candidate'], zh: ['招聘团队', '候选人'],
    cues: /\b(?:interview\w*|applicants?|candidates?|hiring|hired?|jobs?|recruit\w*|reschedul\w*|time zones?|calendar\w*)\b|招聘|求职|面试|候选人|应聘/i,
    question: 'After the interview moved, what did the hiring team confirm and what time did the candidate put on their calendar?',
  },
]

export function scenarioFor(key) {
  return scenarios.find(s => s.service === key || s.other === key)
}

export function perspective(key, language = 'en') {
  const scenario = scenarioFor(key)
  if (!scenario) return null
  const side = Number(scenario.other === key)
  const role = scenario.roles[side]
  return {
    kind: side === 0 ? 'service' : key === 'applicant' ? 'candidate' : 'customer',
    label: /^zh\b/i.test(language) ? role + ' · ' + scenario.zh[side] : role,
    opposite: side ? scenario.service : scenario.other,
  }
}

export function suggestions(query, activeKey) {
  const relevant = scenarios.filter(s => s.cues.test(query))
  const choices = relevant.length ? relevant : [scenarioFor(activeKey) || scenarios[0]]
  return choices.flatMap(s => [s.service, s.other])
}

export function bothSides(active, topics, catalogue) {
  const scenario = scenarioFor(active)
  if (!scenario) return []
  const pair = [scenario.service, scenario.other].map(key => {
    const topic = topics.find(t => t.key === key)
    return topic && pairFor(topic, catalogue)[0]
  })
  return pair.every(Boolean) && pair[0].id !== pair[1].id ? pair : []
}

export function pairFor(topic, catalogue) {
  const ids = [...new Set(topic.ids)].filter(id => catalogue.has(id))
  return ids.slice(0, 2).map(id => catalogue.get(id))
}

// A search can suggest a separate video call for the same person. Panels always use the original task.
export function startingFields({fieldStudy, starting}) {
  if (!scenarioFor(fieldStudy?.topic) || !starting?.decision || !starting.flip) return []
  return [
    {key:'decision', label:'Product decision', text:starting.decision},
    {key:'flip', label:'What could change it (hypothetical)', text:starting.flip},
  ]
}

// Only show a two-case sample. Older API responses can supply a task and a probe.
export function previewFor(group, focus = 'moment') {
  if (group.length < 2) return []
  return group.slice(0,2).map(person => {
    const {id, preview, fieldStudy} = person
    const moment = preview?.moment?.trim()
    const check = preview?.check?.trim()
    const verify = {key:'check', label:check ? 'How to verify' : 'Ask a real participant', text:check || fieldStudy.probe}
    if (focus === 'decision') {
      const decisions = startingFields(person)
      if (decisions.length) return {id, fields:[...decisions, verify]}
    }
    const fields = [
      {key:'moment', label:moment ? 'Fictional recent event' : 'Fictional task', text:moment || fieldStudy.task},
      {key:'alternative', label:'Alternative to test', text:fieldStudy.alternative},
      verify,
    ]
    return {id, fields:fields.sort((a,b) => Number(b.key===focus) - Number(a.key===focus))}
  })
}

export function studyBody(group, raw) {
  const question = raw.trim()
  const ids = group.map(p => p.id)
  if (ids.length < 2 || ids.length > 4 || new Set(ids).size !== ids.length ||
      !/[a-z]/i.test(question) || question.length > 460) return null
  return { ids, question:'[Panel test] ' + question, context:'', localOnly:true }
}

export const screeningGuide = 'First confirm what the person did in a real situation. Read only the opening question aloud. Skip any follow-up that assumes an action they haven’t mentioned.'

export function screeningFields({screener}) {
  const fields = [
    ['ask', 'Ask first', screener?.ask],
    ['pass', 'Listen for', screener?.pass],
    ['redirect', 'If the role doesn’t fit', screener?.redirect],
  ]
  return fields.every(([, , text]) => typeof text === 'string' && text.trim()) ? fields : []
}

// A matching ID may also have an independent exercise, such as a live video interview.
export function roleStepFor({fieldStudy, match, roleStep}) {
  if (match?.example || !scenarioFor(fieldStudy?.topic)) return null
  return [roleStep?.did, roleStep?.notKnown].every(text => typeof text === 'string' && text.trim()) ? roleStep : null
}

export function interviewText(group, question, responses, catalogue = group) {
  const lines = [
    responses ? 'US profile comparison | Simulated answers' : 'US profile comparison | Interview questions',
    'Fictional scenarios only. Check the assumptions in real interviews before making a decision.',
    ...(responses ? ['Each response is prewritten for its case and stays the same if you edit the question.'] : []),
    'Research question\n' + question.trim(),
    'Start with a recent example. Ask permission before taking notes. Leave out names and private details.',
    ...(!responses && group.some(p => screeningFields(p).length) ? ['Screen candidates\n' + screeningGuide] : []),
  ]
  group.forEach((person, i) => {
    const f = person.fieldStudy
    const answer = responses?.find(a => a.id === person.id)?.answer
    const step = !responses && roleStepFor(person)
    lines.push([
      ['Case ' + String.fromCharCode(65 + i), perspective(f.topic)?.label, f.task].filter(Boolean).join(' · '),
      ...startingFields(person).flatMap(({label, text}) => [label, text]),
      ...(answer ? ['Simulated answer', answer] : []),
      ...(responses ? [] : screeningFields(person).flatMap(([, label, text]) => [label, text])),
      'Ask a real participant', f.probe,
      ...(person.probeCase?['Follow-up',person.probeCase.question,'Check in the field',person.probeCase.verify]:[]),
      'What to check', f.signal,
      'Approach to test', f.alternative,
      'Possible counterexample', f.disconfirm,
      ...(step ? [
        'Moderator notes · Fictional example only. Do not read aloud.',
        step.did,
        'Who else to ask', step.notKnown,
      ] : []),
      'Observed behavior ____   Evidence against the assumption ____',
    ].join('\n'))
  })
  lines.push('Compare the cases. Which decision would you test first? What would change your mind?')
  let text = lines.join('\n\n')
  for (const person of catalogue) {
    const name = person.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    text = text.replace(new RegExp(name, 'gi'), '[profile]').replaceAll(person.id, '[profile]')
  }
  return text.replace(/\bUS-\d{4}\b/gi, '[profile]').replace(/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/gi, '[email]')
}
