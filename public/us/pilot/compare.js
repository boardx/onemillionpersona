import { pilotById } from './cases.js'

export const pilots = {
  dispatch: { name:'Delivery updates', ids:['US-0243','US-0299'], unit:'reroute', issue:'A depot uses the wrong arrival time or misses the update.', trial:'Compare manual confirmation with automated alerts on similar routes.', counts:[20,4,0,20,2,0] },
  pickup: { name:'Store pickup', ids:['US-0048','US-0159'], unit:'pickup order', issue:'A pickup contains a wrong or missing item.', trial:'Compare the usual search with a pickup checklist on similar orders.', counts:[32,3,0,16,2,0] },
  hiring: { name:'Interview scheduling', ids:['US-0078','US-0140'], unit:'invitation', issue:'The local start time is wrong or absent.', trial:'Compare single-zone with dual-zone invites for similar time zones.', counts:[12,2,0,14,1,2] }
}
export const limits = 'These are descriptive counts. Different case mixes, small samples and timing can change the result. This check cannot establish cause or justify a rollout.'
export function compare(values, comparable, stop) {
  if(values.length!==6 || values.some(v => !/^\d{1,6}$/.test(String(v)))) return {error:'Fill all six fields with whole numbers from 0 to 999,999.'}
  const n=values.map(Number)
  const groups=[]
  for(const i of [0,3]){
    const [total,issues,missing]=n.slice(i,i+3)
    const title=i?'Pilot':'Current'
    if(total===0) return {error:title+' needs at least one case.'}
    if(issues+missing>total) return {error:title+' issues plus unchecked cases cannot exceed the total.'}
    const checked=total-missing
    const rate=checked ? 100*issues/checked:null
    groups.push({title,total,issues,missing,checked,rate})
  }
  const [a,b]=groups
  const diff=a.rate===null||b.rate===null ? null : b.rate-a.rate
  let decision, next
  if(stop){
    decision='Pause the pilot'
    next='A stop condition occurred. Keep the current process and review the affected case with its owner before resuming.'
  } else if(!comparable){
    decision='Match the cases first'
    next='Repeat with a similar mix of cases, observation periods and issue definitions. Keep the current process in place.'
  } else if(a.missing+b.missing){
    decision='Check missing outcomes'
    const pending=a.missing+b.missing
    next='Resolve '+pending+' unchecked '+(pending===1?'case':'cases')+' before comparing rates. An unknown outcome could change the result.'
  } else if(diff>0){
    decision='Pause and investigate'
    next='The observed issue rate rose. Revisit the last failure with the person doing the work before testing another change.'
  } else if(diff===0){
    decision='Revisit the change'
    next='The observed rates match. Check whether the new step adds effort and decide what to change before another trial.'
  } else {
    decision='Repeat on a small scale'
    next='The observed issue rate fell. Repeat with another comparable group and check for extra work before expanding.'
  }
  return {groups,diff,decision,next,comparable,stop}
}
export const pct = value => value===null?'No checks':(value>0 && value<0.1?'<0.1':value>99.9&&value<100?'>99.9':value.toFixed(1))+'%'
export function change(result) {
  if(!result.comparable || result.groups.some(g=>g.missing)) return 'Comparison on hold'
  if(result.diff===0) return 'No observed difference'
  const d=Math.abs(result.diff)
  return (d<0.1?'Under 0.1':d.toFixed(1))+' percentage points '+(result.diff<0?'lower':'higher')
}
export function brief(pilot,result,example) {
  if(result.error) throw new Error(result.error)
  return [
    'Wanxiang Persona | '+pilot.name+' | Pilot review',
    example?'Illustrative counts only. Replace these before making a decision.':'Worksheet inputs, unverified. No participant records included.',
    pilot.trial, 'One case = one '+pilot.unit+'. Count once if the following occurs. '+pilot.issue,
    ...result.groups.map(g=>g.title+' | '+g.total+' total, '+g.missing+' unchecked, '+g.issues+' with issues out of '+g.checked+' checked ('+pct(g.rate)+')'),
    'Comparable conditions? '+(result.comparable?'Yes':'No / unclear'),
    'Stop condition observed? '+(result.stop?'Yes':'None flagged'),
    change(result),result.decision+' — '+result.next,limits,
    'Anonymous follow-up guide | Ask real participants. Use fictional examples and omit identifying details.',
    ...pilot.ids.map((id,i)=>{
      const c=pilotById[id]
      return [i?'Innovation':'Management',c.question,c.evidence,c.reject,'Fictional response for rehearsal only',c.answer].join('\n')
    }),
    'What happened in the most recent case that contradicted our expectation?',
    'Observed behavior (no names) ____________________','Next check and responsible role ____________________',
    'https://viewx.us/us/pilot/'
  ].join('\n\n')
}
