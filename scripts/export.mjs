import {cnPractice} from '../public/cn/change/cases.js'
import {usDrop} from '../public/us/drop/cases.js'
const practices={...cnPractice,...usDrop}
const practiceKeys=['role','task','clue','contrast','question','reply','check']
import {writeFileSync,mkdirSync} from 'node:fs'
import {caseFor} from '../server/scenarios.mjs'
import {personas,regions} from '../server/personas.mjs'
const fields={id:'编号',name:'姓名',gender:'性别',age:'年龄',region:'地区',country:'国家',city:'城市',occupation:'职业',tags:'人群标签',bio:'生活场景',goals:'目标',pains:'痛点',behaviors:'行为',signals:'场景线索',budget:'假设数字服务月预算',quote:'虚构引语'}
const cell=v=>'"'+String(Array.isArray(v)?v.join('；'):v).replaceAll('"','""')+'"'
const meeting={scene:'会议场景',alternative:'现有替代',payer:'付款人',objection:'购买顾虑',proof:'验证条件',question:'会议访谈追问'}
const speaking={scene:'英语口语场景',alternative:'口语练习替代方案',payer:'口语练习付款人',objection:'口语陪练顾虑',proof:'口语陪练验证条件'}
const expert={track:'专家方向',industry:'专家行业',title:'专家专长',experience:'专家合成经历',method:'专家方法',probe:'专家访谈追问',limit:'适用边界'}
const exercises={question:'现场追问',evidence:'核对依据',reject:'排除或暂停条件',answer:'合成案例回答'}
const study={topic:'试访主题',task:'试访任务',signal:'试访匹配依据',alternative:'试访替代方案',disconfirm:'试访反证条件',answer:'试访合成回答',probe:'试访真人追问'}
function extraFields(p){
  const kind=p.region==='cn'?'apparel':'video'
  const example=caseFor(kind,p.id)
  return example?[example.fieldStudy.task,example.preview.moment,example.fieldStudy.probe,example.screener.ask]:['','','','']
}
const studyHeader=[...Object.values(study),'预览合成经历','真人核实建议','反例追问','预写合成回答','追问核实动作','口述甄别题','主持人纳入依据','主持人分流建议','另一个独立任务','另一段合成经历','另一个真人追问','另一道甄别题','原任务产品决策假设','待核实的决策线索','合成本人动作','需另向谁核实','向合成专家提问','向一线人员核实','合成案例冲突信号','真人实地追问','本人行动短句','另一方经手的事','独立练习角色','独立练习任务','独立练习线索','独立练习反例','独立练习问题','独立练习合成回答','独立练习核实方法']
const studyColumns=p=>[...Object.keys(study).map(key=>p.fieldStudy?.[key]??''),p.preview?.moment??'',p.preview?.check??'',p.probeCase?.question??'',p.probeCase?.reply??'',p.probeCase?.verify??'',p.screener?.ask??'',p.screener?.pass??'',p.screener?.redirect??'',...extraFields(p),p.starting?.decision??'',p.starting?.flip??'',p.roleStep?.did??'',p.roleStep?.notKnown??'',p.expertCheck?.ask??'',p.expertCheck?.verify??'',p.expertFollow?.when??'',p.expertFollow?.question??'',p.roleClue?.clue??'',p.roleClue?.contrast??'',...practiceKeys.map(k=>practices[p.id]?.[k]??'')]
function fieldColumns(p) {
  const task=p.expert?.screening??p.expert?.pilot
  return Object.keys(exercises).map(key=>task?.[key]??'')
}
const keys=Object.keys(fields)
const header=[...Object.values(fields),...Object.values(expert),...Object.values(exercises),
  ...Object.values(meeting),'会议对照演练','会议反证条件',...Object.values(speaking),'使用限制',...studyHeader]
const row=p=>[...keys.map(k=>k==='region'?regions.find(r=>r.id===p.region).label:p[k]??''),
  ...Object.keys(expert).map(k=>k==='track'?({management:'管理',innovation:'创新'}[p.expert?.track]??''):p.expert?.[k]??''),
  ...fieldColumns(p),...Object.keys(meeting).map(k=>(p.notesStudy??p.meeting)?.[k]??''),p.fieldCheck?.task??'',p.fieldCheck?.disconfirm??'',...Object.keys(speaking).map(k=>p.speaking?.[k]??''),'合成场景，仅用于形成研究假设',
  ...studyColumns(p)]
function encode(values,width) {
  if (values.length!==width) throw Error('画像导出列数与表头不符')
  return values.map(cell).join(',')
}
const csv=[encode(header,header.length),...personas.map(p=>encode(row(p),header.length))].join('\r\n')
mkdirSync('data',{recursive:true})
writeFileSync('data/personas-10000.csv','\uFEFF'+csv+'\r\n')
console.log('Exported',personas.length,'synthetic personas.')

const experts=personas.filter(p=>p.expert)
const base=['id','name','region','country','city','age','occupation']
const en={industry:'Industry',title:'Specialty',experience:'Fictional case',method:'Method',probe:'Interview question',limit:'Limit'}
const rows=[
  [...base.map(k=>fields[k]),...Object.values(expert),...Object.values(en),...Object.values(exercises),'使用限制',...studyHeader],
  ...experts.map(p=>[
    ...base.map(k=>k==='region'?regions.find(r=>r.id===p.region).label:p[k]),
    ...Object.keys(expert).map(k=>k==='track'?({management:'管理',innovation:'创新'}[p.expert.track]):p.expert[k]),
    ...Object.keys(en).map(k=>p.expert.en?.[k]??''),
    ...fieldColumns(p),'虚构专家，仅用于准备研究假设和真人访谈。Synthetic profile for interview planning only.',
    ...studyColumns(p)
  ])
]
mkdirSync('artifacts',{recursive:true})
writeFileSync('artifacts/wanxiang-experts.csv','\uFEFF'+rows.map(r=>encode(r,rows[0].length)).join('\r\n')+'\r\n')
console.log('Exported',experts.length,'synthetic expert profiles.')
