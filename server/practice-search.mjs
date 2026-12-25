// Optional exercises are read-only. No study, occupation, or cross-case
// similarity changes when an ID is reused for an independent event.
import {cnPractice} from '../public/cn/change/cases.js'
import {usDrop} from '../public/us/drop/cases.js'
import {detailCosine} from './library-search.mjs'
const examples={...cnPractice,...usDrop}
const titles={courier:'Courier shift',recipient:'Recipient check',family:'临时代接',student:'课程开支'}
export function practiceRole(text,region){
  const t=text.replace(/[’‘]/g,"'")
  if(['cn','all',undefined].includes(region)){
    if(/教材|二手书|课程.{0,8}开支|材料费|打样费|打印费|复印费|彩印/.test(t)
      &&/学期|宿舍|课程|大学|学生|在读|校内|选课|读设计|开学/.test(t)
      &&/借|预算|买|生活费|贵|花钱|省钱|掏|支付|开销|价格|费用|比价/.test(t))return 'student'
    if(/接(?:娃|孩子|小孩)|接送|放学|幼儿园|暑托班/.test(t)
      &&/代接|换人|接送名单|(?:请|找|托).{0,12}(?:亲戚|家长|同事|亲属|长辈|家人).{0,16}(?:去接|接走|帮接|替.*接)/.test(t))return 'family'
  }
  if(!['us','all',undefined].includes(region))return
  if(!/\b(?:drop[ -]?off|packages?|parcels?|boxes|box|orders?|deliver(?:y|ed|ies)|shipment)\b/.test(t))return
  const location=/\b(?:gps|map pin|street number|wrong address|address|apartment|buzzers?|intercom|entry|access|locked|doorbell|gate)\b/.test(t)
  const route=/\b(?:on (?:their|my|the|our) (?:\w+ )?route|next stop|delivery van|depot|drivers?|couriers?|delivery shift|back to the hub)\b/.test(t)
  const receipt=/\b(?:porch|neighbou?rs?|wrong (?:door|house|address)|different (?:town|city|address)|somebody else's|someone else's|another (?:house|unit)|old address)\b/.test(t)
  const receiver=/\b(?:my|our|their) (?:own )?(?:order|box|package|parcel|delivery)|\b(?:recipient|receiver|shoppers?|customers?|ordered|placed|got|received|photo|picture|dropped off)\b/.test(t)
  if(receipt&&receiver&&!/\b(?:interview|find|talk to) (?:the |a )?(?:driver|courier)s?\b/.test(t))return 'recipient'
  if(location&&route&&!/\b(?:dispatcher|dispatchers|interview recipients|my parcel|my package|my order)\b/.test(t))return 'courier'
}
export function practiceMatches(role,query,byId,allowed,offset,limit,page){
  const similarity=detailCosine(query)
  const items=[]
  for(const [id,lab] of Object.entries(examples)){
    if(role!==lab.role)continue
    const person=byId.get(id)
    if(!allowed(person))continue
    const {task,clue,contrast}=lab
    const score=similarity({task,signal:clue,alternative:contrast,disconfirm:''})
    items.push({...person,match:{lab:{role,task,clue,contrast},evidence:clue,reasons:[titles[role]],score:+score.toFixed(6)}})
  }
  items.sort((a,b)=>b.match.score-a.match.score||a.id.localeCompare(b.id))
  return {kind:'vector',topics:[titles[role]],items:items.slice(offset,offset+limit),total:items.length,page,limit}
}
