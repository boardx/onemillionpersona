import { expertFeatures, expertFields } from './expert-match.mjs'
import { concepts } from './concepts.mjs'

// Match whole Latin words. Chinese terms can occur without spaces.
const groups = concepts.map(({ label, aliases }) => ({
  label, patterns: aliases.map(a => /^[a-z]+$/.test(a) ? new RegExp('\\b'+a+'\\b') : a)
}))
export function topics(text) {
  text=text.replace(/\b(?:out of pocket|pay for my own tools)\b/g,'out-of-pocket')
    .replace(/\b(?:company pays|manager has to approve)\b/g,'employer')
    .replace(/\ba few planning meetings a year\b/g,'infrequent meetings')
  return groups.filter(g=>g.patterns.some(a=>typeof a==='string'?text.includes(a):a.test(text))).map(g=>g.label)
}
export function fields(p) {
  return [p.occupation, ...p.tags, ...(p.signals||[]), ...p.behaviors, ...p.pains, ...p.goals,
    ...Object.values(p.meeting||{}), ...Object.values(p.notesStudy||{}), ...Object.values(p.speaking||{}), ...p.bio.split(/[。，]/).filter(Boolean), p.quote, ...expertFields(p.expert)]
}
// Binary features: a template repeating the same idea several times gets no extra votes.
export function vectorOf(p) {
  const dimensions = new Map()
  for (const key of topics(fields(p).join('\n').toLowerCase())) dimensions.set(key, 1)
  for (const key of p.tags) dimensions.set(key, 1.25)
  dimensions.set(p.occupation, 1.65)
  for (const key of [...p.behaviors,...p.pains,...p.goals]) dimensions.set(key,.42)
  if(p.expert) for(const label of expertFeatures(p.expert))dimensions.set(label,1.5)
  return dimensions
}
