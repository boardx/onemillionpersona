// Optional, independent exercises. A profile ID may have multiple cases.
// Keep its original interview, study and history unchanged.
import {cnApparel} from './apparel-cn.mjs'
import {usVideo} from './video-us.mjs'
import {personas} from './personas.mjs'
const byId=new Map(personas.map(p=>[p.id,p]))
const rows=new Map()
const cases=new Map()
for(const [key,source] of [['apparel',cnApparel],['video',usVideo]]){
  const group=[]
  for(const [id,{preview,probeCase,screener,...fields}] of Object.entries(source)){
    const person=byId.get(id)
    if(!person?.fieldStudy)throw Error('Unknown scenario ID '+id)
    const entry={id,name:person.name,fieldStudy:{...fields,topic:person.fieldStudy.topic},preview,probeCase,screener}
    group.push(entry)
    cases.set(key+'/'+id,entry)
  }
  rows.set(key,group)
}
export function caseList(key){return rows.get(key)}
export function caseFor(key,id){return cases.get(key+'/'+id)}
