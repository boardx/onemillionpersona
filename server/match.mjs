// Sparse, L2-normalized TF-IDF search. No inference or external storage at request time.
import { personas, tags, normalized, filterFor, pageNumber, searchPersonas, searchText } from './personas.mjs'
import { topics, vectorOf, fields } from './features.mjs'
import { concepts } from './concepts.mjs'
import { expertIntent, expertFeatures } from './expert-match.mjs'
import { fieldVector, taskCaveat, extraScenario, adjacentRetail, pairedTask, detailCosine, localizeCities, excludedRole } from './library-search.mjs'
import {caseFor} from './scenarios.mjs'
import { indexCases } from './expert-detail.mjs'
import { practiceRole, practiceMatches } from './practice-search.mjs'
import index from './vectors.generated.mjs'

const values = key => [...new Set(personas.map(p=>p[key]))].sort((a,b)=>b.length-a.length)
const cities=values('city'), countries=values('country'), jobs=values('occupation')
const dimensions=[...new Set([...jobs,...tags,...concepts.map(c=>c.label)])]
const byId=new Map(personas.map(p=>[p.id,p]))
const names=new Map(personas.map(p=>[normalized(p.name),p]))
const caseQuery=indexCases(personas)
const allTerms=Object.keys(index)
function project(text,tasks) {
  const vector=new Map(topics(text).map(key=>[key,1]))
  for(const key of allTerms) if(text.includes(key)) vector.set(key,jobs.includes(key)?1.55:1)
  // Carry colloquial task expressions through to the broader catalogue too.
  if(tasks?.has('family'))vector.set('接送孩子',1)
  if(tasks?.has('student'))vector.set('在校学生',1).set('精打细算',1)
  return vector
}
function accumulate(vector, scores, coverage) {
  const weights=[]
  for(const [key,tf] of vector) if(Object.hasOwn(index,key)){
    const [idf,encoded]=index[key]
    weights.push([tf*idf,encoded])
  }
  const norm=Math.hypot(...weights.map(([weight])=>weight))
  for(const [weight,encoded] of weights) {
    const bytes=atob(encoded), factor=weight/(norm*65535)
    for(let i=0;i<bytes.length;i+=4) {
      const row=bytes.charCodeAt(i)+256*bytes.charCodeAt(i+1)
      if(!coverage)scores[row]=-1
      else {
        if(scores)scores[row]+=factor*(bytes.charCodeAt(i+2)+256*bytes.charCodeAt(i+3))
        coverage[row]++
      }
    }
  }
}
function demographics(text) {
  const city=cities.find(x=>text.includes(x)), country=countries.find(x=>text.includes(x))
  const gender=/妈妈|宝妈|(?<!子)女(?!儿|装|款|鞋|裤|士(?:服|外套|上衣|西装|裙|裤|鞋|衬衫))/.test(text)?'女':
    /爸爸|宝爸|男(?!装|款|鞋|裤|士(?:服|外套|上衣|西装|裤|鞋|衬衫))/.test(text)?'男':undefined
  const range=/(\d{2})\s*岁?\s*[-—–~至到]\s*(\d{2})\s*岁?/.exec(text)
  const age=range||/(\d{2})\s*(?:岁(以上|以下|左右)?|([+]))/.exec(text)
  let min=0,max=Infinity
  if(range){min=+range[1];max=+range[2]}
  else if(age){
    const n=+age[1]
    if(age[2]==='以下')max=n
    else if(age[2]==='以上'||age[3])min=n
    else if(age[2]==='左右'){min=n-3;max=n+3}
    else min=max=n
  }
  const criteria=[country,city,age?.[0]?.trim(),gender].filter(Boolean)
  const eligible=p=>(!city||city===p.city)&&(!country||country===p.country)&&(!gender||gender===p.gender)&&p.age>=min&&p.age<=max
  let rest=text
  for(const token of [country,city,age?.[0]])if(token)rest=rest.replace(token,' ')
  rest=rest.replace(/女性|女士|女生|男性|男士|男生|女孩|男孩|[男女](?!装|款|鞋|裤)/g,' ')
  const scope={}
  if(city)scope.city=city
  if(gender)scope.gender=gender
  if(age)scope.age=(min===max?min:min+'-'+(max===Infinity?'':max))+' 岁'
  if(max===Infinity&&age)scope.age=min+'+ 岁'
  return {criteria,eligible,rest,scope}
}
function parse(text) {
  const exclusions=new Map(), omitted=[]
  // Resolve negation first so “接娃，不要上海” cannot set a positive city.
  const negation=/(?:排除|不要|不含|不包括|剔除|不找|(?:而)?不是|而非)\s*([^\s,，。;；、]+?)(?=\s|[,，。;；、]|只(?:找|要|看|想)|$)|\b(?:excluding|exclude|except|skip|no|instead of|rather than|without|not(?! only\b)(?: show)?)\s+([^,，。;；、]+?)(?=[,，。;；、]|\s+(?:only|just|but)\b|$)/g
  // Normalize explicit interviewer instructions without dropping failed actions
  // (e.g. a customer who did not buy anything). Restrict trailing clauses
  // to people, rather than treating every "not" as a new filter.
  const directed=text
    .replace(/(?:卖鞋的|门店的|当班的)?(店员|导购员?|售货员|顾客|买家|消费者)(?:这次)?(?:就)?(?:不用了|不需要了|先不考虑|不在这次范围内)(?=[，。！？,.!?\s]|$)/g,'排除$1')
    .replace(/(?:不采访|不访谈|不想问|不需要采访|不找)(?:来买鞋的|来购物的|试鞋的|进店的|卖鞋的|只是陪同的)?(店员|导购员?|顾客|买家|消费者)(?=[，。！？,.!?\s]|$)/g,'排除$1')
    .replace(/\b(?:not interviewing|leave out|do not interview|don't interview)\s+(?:anyone on |people on )?(?:the |any |our )?((?:recruiting|hiring) teams?|(?:store|retail|shop) (?:staff|employees?|workers?|associates?)|shoppers?|applicants?|candidates?|customers?|job seekers?|recruiters?)\b(?: (?:picking up|collecting) their own orders?)?(?=[,.;!?]|$)/g,'exclude $1')
  const positive=directed.replace(negation,(phrase,cn,en)=>{
    const term=(cn||en).trim()
    // A failure in the described event is not a request to exclude the event.
    if(en&&/^not (?:find|locate|collect|get|pick|receive|deliver|arrive|make|meet|attend|ready)\b/.test(phrase))return phrase
    const group=demographics(term)
    if(group.criteria.length&&!group.rest.replace(/[\s的市人]/g,'')){
      omitted.push(group)
      return ' '
    }
    // Role names refer to actors, not to everyone who mentions their field.
    // E.g. excluding dispatchers must not exclude all logistics customers.
    const role=excludedRole(group.rest)
    if(role){
      omitted.push({
        criteria:[...group.criteria,group.rest.trim().replace(/[.?!。？！]+$/,'')],
        eligible:p=>group.eligible(p)&&(role.topics.includes(p.fieldStudy?.topic)||p.occupation===role.occupation),
      })
      return ' '
    }
    if(en&&/^(?:skip|no) /.test(phrase))return phrase
    const tasks=fieldVector(group.rest)
    const skip=project(group.rest,tasks)
    if(!skip.size&&!tasks.size)return phrase
    if(tasks.size||group.criteria.length){
      // A compound exclusion applies to the intersection. Excluding budget
      // students must leave other budget-conscious people in the results.
      const counts=new Uint16Array(personas.length)
      if(skip.size)accumulate(skip,null,counts)
      omitted.push({
        criteria:[...group.criteria,...skip.keys(),...Array.from(tasks.values(),t=>t.label)],
        eligible:(p,i)=>group.eligible(p)&&(tasks.has(p.fieldStudy?.topic)||skip.size>0&&counts[i]===skip.size),
      })
    }else for(const key of skip.keys())exclusions.set(key,1)
    return ' '
  })
  const requested=demographics(positive)
  const eligible=(p,i)=>requested.eligible(p)&&!omitted.some(group=>group.eligible(p,i))
  return {...requested,eligible,exclusions,excludedCriteria:omitted.flatMap(group=>group.criteria)}
}
function explain(person,vector,criteria,keywords,seed) {
  const own=vectorOf(person)
  const shared=Array.from(vector.keys()).filter(k=>own.has(k)&&Object.hasOwn(index,k)).sort((a,b)=>vector.get(b)*own.get(b)*index[b][0]**2-vector.get(a)*own.get(a)*index[a][0]**2)
  const specialty=person.expert && expertFeatures(person.expert).some(k=>shared.includes(k))
  const badges=specialty?expertFeatures(person.expert).slice(1,3):[]
  const reasons=[...new Set([...badges,...shared,...criteria,...keywords])].slice(0,4)
  const clues=fields(person).slice(1+person.tags.length)
  const groups=shared.map(k=>concepts.find(c=>c.label===k)).filter(Boolean)
  // Prefer behavioural evidence over merely repeating the role shown on the card.
  const relevant=groups.filter(g=>!g.aliases.some(alias=>person.occupation.includes(alias)))
  const supports=groups=>line=>groups.some(g=>g.aliases.some(alias=>line.includes(alias)))
  const notes=p=>p.region==='us'&&p.notesStudy&&shared.includes('会议纪要')?p.notesStudy:null
  const study=notes(person)
  const focus=study && [study.payer,study.alternative,study.scene,study.proof].find(line=>{
    const found=topics(line.toLowerCase())
    return shared.some(k=>k!=='会议纪要'&&found.includes(k))
  })
  const evidence=(specialty&&person.expert.experience)||focus||clues.find(line=>shared.includes(line)||keywords.some(k=>line.includes(k)))||
    clues.find(supports(relevant))||clues.find(supports(groups))
  const missing=seed?[]:Array.from(vector.keys()).filter(k=>!own.has(k)&&dimensions.includes(k)).slice(0,3)
  return {reasons,evidence,missing}
}
export function matchPersonas(options={}) {
  const q=normalized(options.q)
  if(options.city)options={...options,city:localizeCities(normalized(options.city))}
  const fieldOnly=options.fieldOnly==='1'
  if(!q&&!options.similar&&!fieldOnly)return searchPersonas(options)
  const page=pageNumber(options.page,1), limit=Math.min(100,pageNumber(options.limit,12)), start=(page-1)*limit
  const empty={items:[],total:0,page,limit}
  const filter=filterFor(options)
  const accepts=p=>(!fieldOnly||!!p.fieldStudy)&&filter(p)
  if(!q&&!options.similar){
    const hits=personas.filter(accepts)
    return {...empty,total:hits.length,items:hits.slice(start,start+limit)}
  }
  const identity=byId.get(q.toUpperCase())||names.get(q)
  if(!options.similar&&identity) {
    const hits=personas.filter(p=>accepts(p)&&(p.id.toLowerCase()===q||p.name.toLowerCase()===q))
    return {...empty,items:hits.slice(start,start+limit).map(p=>({...p,match:{score:1,reasons:[p.name===identity.name&&p.id.toLowerCase()!==q?'姓名一致':'编号一致']}})),total:hits.length,kind:'exact'}
  }
  const near=/^(?:找|寻找)?(?:和|跟|与)(.+?)(?:类似|相似|相近|一样)(?:的.*)?$/.exec(q)
  const seed=options.similar?byId.get(options.similar):near&&names.get(near[1].trim())
  if(options.similar&&!seed)return empty
  const {criteria,eligible,rest,exclusions,excludedCriteria,scope}=parse(seed&&!options.similar?'':localizeCities(q))
  const tasks=fieldVector(rest)
  if(seed?.fieldStudy){
    const {topic}=seed.fieldStudy
    if(pairedTask(topic)&&!tasks.has(topic)&&[...tasks.values()].some(t=>t.directed))return empty
    tasks.clear()
    tasks.set(topic,{label:seed.region==='us'?'Similar task':'同类任务',weight:1,directed:pairedTask(topic)})
  }
  if(fieldOnly&&!seed&&!tasks.size&&adjacentRetail(rest))return empty
  const directed=[...tasks.values()].some(t=>t.directed)
  const directory=!!options.expert || !!options.industry && options.industry!=='all'
  const intent=!seed && expertIntent(rest,directory&&!directed)
  if(intent&&(!directed||intent.requested))tasks.clear()
  if(!seed&&!directory&&!intent){
    const role=practiceRole(rest,options.region)
    if(role){
      // Respect all explicit demographic and exclusion constraints, even
      // in the task-only library. Only the associated exercise is returned.
      const rejected=new Float64Array(personas.length)
      accumulate(exclusions,rejected)
      return practiceMatches(role,rest,byId,p=>{
        const i=personas.indexOf(p)
        return filter(p)&&eligible(p,i)&&rejected[i]>=0
      },start,limit,page)
    }
  }
  const detail=tasks.size&&detailCosine(seed?.fieldStudy?.task||rest)
  if(!seed)for(const [topic,task] of tasks)task.example=extraScenario(topic,rest)
  const taskFor=p=>tasks.get(p.fieldStudy?.topic)
  // For a consultation, score the actual case separately. Do not project
  // incidental words about the requester as family or buying preferences.
  const vector=seed?vectorOf(seed):intent?.requested?new Map():project(intent?intent.rest:rest,tasks)
  if(intent){
    // Free text and explicit filters intersect. Only use the inferred scope
    // for retaining filters when a user continues with a similar-person search.
    Object.assign(scope,intent.scope)
    for(const label of intent.labels)vector.set(label,1.5)
  }
  const keywords=[]
  if(!vector.size&&!tasks.size) {
    const words=rest.replace(/^(请帮我|我想|帮我|寻找|找|在)+/,'').replace(/[\s,，。的市人]+$/,'').trim()
    if(words&&!/^(?:所有|全部|画像|用户|本地|居民|人群|市民|职员)$/.test(words)) keywords.push(...words.split(/[\s,，。]+/).filter(Boolean))
    if(!keywords.length&&!criteria.length&&!exclusions.size&&!excludedCriteria.length)return empty
  }
  const scores=new Float64Array(personas.length)
  const coverage=new Uint16Array(personas.length)
  accumulate(vector,scores,coverage)
  accumulate(exclusions,scores)
  const hits=[]
  let top=0
  for(let i=0;i<personas.length;i++) {
    const p=personas[i]
    if(p===seed||!accepts(p)||!eligible(p,i)||scores[i]<0)continue
    if(intent&&!intent.accepts(p.expert))continue
    if(!taskFor(p)){
      if(tasks.size&&(fieldOnly||directed||!vector.size))continue
      if(vector.size&&scores[i]<=0)continue
    }
    if(keywords.length&&!keywords.every(k=>searchText[i].includes(k)||p.signals?.some(v=>v.includes(k))))continue
    // For text, prefer candidates who cover all the stated needs. For a seed
    // compare the two entire profile vectors directly.
    if(!vector.size)scores[i]=tasks.size?0:1
    else if(!seed)scores[i]*=(.35+.65*coverage[i]/vector.size)
    if(scores[i]>top)top=scores[i]
    hits.push(i)
  }
  // A single generic shared feature should not fill pages of unrelated neighbours.
  const cutoff=seed?Math.max(.12,top*.68):vector.size>1?top*.55:0
  const compareCase=intent?.requested && caseQuery(rest)
  const ranked=[]
  const literal=vector.size&&!seed?rest.trim():''
  const exact=new Set()
  for(const i of hits) {
    // Preserve precise phrase retrieval alongside concept expansion. Compute
    // the floor before this boost so one exact hit does not hide its neighbours.
    if(literal&&(searchText[i].includes(literal)||personas[i].signals?.some(s=>s.includes(literal)))){
      exact.add(i)
      scores[i]=.65+.35*scores[i]
    }
    // Fuse the task cosine only after computing the ordinary relevance floor.
    // A detailed rehearsal should not crowd out otherwise valid neighbours.
    const task=taskFor(personas[i])
    if(task){
      const example=task.example&&caseFor(task.example,personas[i].id)
      scores[i]=.8*task.weight+.1*detail(example?.fieldStudy??personas[i].fieldStudy,example?null:personas[i].roleClue?.clue)+.1*scores[i]
    }
    if(compareCase){
      // Keep alternatives in small industries. A generic work term must
      // not suppress another perspective with a stronger case overlap.
      const {cosine}=compareCase(personas[i].id)
      scores[i]=.35*scores[i]+.65*cosine
      ranked.push(i)
    }else if(task||scores[i]>=cutoff)ranked.push(i)
  }
  ranked.sort((i,j)=>scores[j]-scores[i]||i-j)
  const items=ranked.slice(start,start+limit).map(i=>{
    const p=personas[i]
    const match=explain(p,vector,criteria,keywords,seed)
    if(compareCase)match.caseTerms=compareCase(p.id).words
    if(exact.has(i)&&!intent){
      const evidence=fields(p).slice(1+p.tags.length).find(line=>line.includes(literal))
      if(evidence)match.evidence=evidence
    }
    const task=taskFor(p)
    if(task){
      const example=task.example&&caseFor(task.example,p.id)
      if(example)match.example={key:task.example,task:example.fieldStudy.task}
      match.fieldEvidence=(example??p).fieldStudy.signal
      const caveat=!seed&&taskCaveat(p.fieldStudy.topic,rest)
      if(caveat)match.caveat=caveat
      match.reasons=[...new Set([task.label,...match.reasons])].slice(0,4)
    }
    if(!match.reasons.length)match.reasons.push('符合排除条件')
    return {...p,match:{score:Math.min(1,+scores[i].toFixed(6)),...match}}
  })
  return {items,total:ranked.length,page,limit,kind:seed?'similar':vector.size||tasks.size?'vector':'literal',
    seed:seed?.id,criteria,scope,topics:seed?[]:[...vector.keys(),...Array.from(tasks.values(),t=>t.label)],
    excluded:[...new Set([...exclusions.keys(),...excludedCriteria])]}
}
