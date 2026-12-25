import { cnTopics } from './library.mjs'
import { usTopics } from './library.mjs'

import { retailInterview } from '../public/panels.js'

// Match only the unedited initial question with its original roles. Any change
// of subject or context goes through the ordinary research path.
export function previewQuestion({personas, question, context, rounds}) {
  if(context || rounds.length || personas.length<2 ||
     !personas.every(p=>p.region==='cn' && p.preview && p.fieldStudy && cnTopics.some(t=>t.key===p.fieldStudy.topic && t.ids.includes(p.id)))) return false
  const roles = new Set(personas.map(p=>p.fieldStudy.topic))
  if(roles.size===2 && roles.has('retail') && roles.has('buyer'))return question===retailInterview
  return roles.size===1 && cnTopics.some(t=>roles.has(t.key) && t.question===question)
}

const panelMarker = /^(?:【小组试访】|\[Panel test\])/i
const fields = ['task', 'signal', 'alternative', 'disconfirm', 'answer', 'probe']

// Follow-ups select a field from the same authored case. Never include the
// question, context, profile name or earlier response text in the report.
function followUp(question, f, english, preview) {
  if (preview?.check && /核实|如何核对|核对什么|怎么核对|验证步骤|怎么验证|\b(?:how (?:can|would|should) (?:i|we|a researcher) (?:check|verify)|what to verify|verification steps?)\b/i.test(question)) {
    return (english ? 'What to verify in a real interview. ' : '真人访谈核实建议。') + preview.check
  }
  if (preview?.moment && /最近一次|上一次|上次|近期经历|最近.{0,6}经历|\b(?:last time|most recent|recent example|recent experience|what happened)\b/i.test(question)) {
    return (english ? 'Synthetic example. ' : '合成经历。') + preview.moment
  }
  if (/反例|反证|不成立|推翻|失效|失败|风险|没用|无效|帮不上|顾虑|\b(?:fail\w*|risk\w*|counter[- ]?examples?|disprove|disconfirm\w*|wrong|stop|concerns?)\b/i.test(question)) {
    return (english ? 'I would check what could go wrong. ' : '我会先核对这个反例。') + f.disconfirm
  }
  if (/替代|现有|办法|做法|怎么做|目前|平时|\b(?:alternatives?|instead|current\w*|workaround\w*|usually|today|use now)\b/i.test(question)) {
    return english ? 'I would compare this option with the current process. ' + f.alternative : '我会试着' + f.alternative + '。'
  }
  if (/怎么问|追问|访谈|问谁|\b(?:ask|probe|follow[- ]?up)\b/i.test(question)) {
    return (english ? 'I would ask someone who handled the task. ' : '我会请实际经手的人回忆。') + f.probe
  }
  if (/为什么|依据|线索|验证|证据|如何判断|怎么判断|\b(?:why|signal\w*|verify|evidence|check|test|how do you know)\b/i.test(question)) {
    return (english ? 'I would verify this detail first. ' : '我会先核实这条线索。') + f.signal
  }
  return english
    ? 'I have no additional evidence for that question. My fictional case covers this task. ' + f.task
    : '这段预演没有足够资料回答新的问题。我的场景只涉及' + f.task + '。'
}

export function libraryReview({ personas, question }, history) {
  const first = typeof history[0]?.question === 'string' ? history[0].question.trim() : ''
  const initial = question.match(panelMarker)
  const previous = first.match(panelMarker)
  const prefix = initial || previous
  if (!prefix || /^(?:【专家评审】|\[Expert review\])/i.test(question)) return null

  const english = prefix[0].startsWith('[')
  const topics = english ? usTopics : cnTopics
  const groups = new Map()
  for (const p of personas) {
    const f = p.fieldStudy
    if (p.region !== (english ? 'us' : 'cn') || !f ||
        !fields.every(k => typeof f[k] === 'string' && f[k].trim())) return null
    const topic = topics.find(t => t.ids.includes(p.id) && (!f.topic || t.key === f.topic))
    if (!topic) return null
    if (!groups.has(topic)) groups.set(topic, [])
    groups.get(topic).push(p)
  }
  const responses = personas.map(({ id, fieldStudy: f, preview }) => ({
    id,
    answer: previous ? followUp(question.replace(panelMarker, ''), f, english, preview) : f.answer,
    concern: f.disconfirm,
    followUp: f.probe,
  }))
  const themes = Array.from(groups, ([topic, members]) => ({
    label: topic.label, count: members.length, ids: members.map(p => p.id),
    detail: members.map(p => p.fieldStudy.signal).join(english ? ' ' : '。'),
  }))
  const actions = responses.map(r => r.followUp).slice(0, 3)
  const summary = english
    ? 'Panel rehearsal with ' + personas.length + ' fictional profiles. Compare the alternatives and check each counterexample with real participants.'
    : '小组试访使用 ' + personas.length + ' 个合成画像做场景预演。请对照现有做法，再请实际经手的人核实反例。'
  const limitations = english ? [
    'These fictional scenarios are prewritten. Editing the question does not generate new answers. Follow-ups use only existing case details.',
    'No real participants were interviewed. These examples cannot establish demand or purchase intent.',
  ] : [
    '回答来自预先编写的虚构场景。编辑问题不会生成新回答，追问仅从已有场景材料中选择线索。',
    '本轮没有访谈真人。场景数量不能推算市场比例、实际需求或付费意愿。',
  ]
  if (groups.size > 1) limitations.push(english
    ? 'The panel spans different tasks. Check each case separately before drawing comparisons.'
    : '所选画像涉及不同任务，请分别核对各自的场景，避免直接合并结论。')
  return { mode: 'local', summary, responses, themes, actions, limitations }
}
