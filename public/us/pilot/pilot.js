import { pilotById } from './cases.js'
import { pilots, compare, brief, pct, change, limits } from './compare.js'
const $=id=>document.getElementById(id)
function add(parent,tag,text){
  const el=document.createElement(tag)
  if(text) el.textContent=text
  parent.append(el)
  return el
}
const source=new URLSearchParams(location.search).get('src')==='qa'?'qa':'us-pilot'
const boxes=[]
for(const [r,name] of ['Total cases','With issues','Unchecked'].entries()){
  const tr=add($('counts'),'tr')
  add(tr,'th',name).scope='row'
  for(const [i,label] of ['Current','Pilot'].entries()){
    const input=add(add(tr,'td'),'input')
    input.type='text'
    input.inputMode='numeric'
    input.id=['current','pilot'][i]+'-'+['total','issues','missing'][r]
    input.setAttribute('aria-label',label+' '+name.toLowerCase())
    input.autocomplete='off'
    input.addEventListener('input',()=>{ example=false; update() })
    boxes[3*i+r]=input
  }
}
let pilot,example=true
function result(){
  return compare(boxes.map(el=>el.value.trim()),$('comparable').checked,$('stop').checked)
}
function update(){
  const data=result()
  $('mode').textContent=example?'Illustrative counts':'Worksheet counts · verify all fields'
  $('decision').textContent=data.decision||'Check your counts'
  $('error').hidden=!data.error
  $('error').textContent=data.error||''
  $('download').disabled=!!data.error
  $('chart').replaceChildren()
  $('difference').textContent=data.error?'':change(data)
  $('next').textContent=data.next||''
  for(const g of data.groups||[]){
    const row=add($('chart'),'div')
    row.className='row'
    add(row,'span',g.title+' · '+g.issues+' of '+g.checked+' checked')
    add(row,'strong',pct(g.rate))
    const bar=add($('chart'),'progress')
    bar.max=100
    bar.value=g.rate||0
    bar.hidden=g.rate===null
    bar.setAttribute('aria-label',g.title+' issue rate')
  }
}
function setup(clear=false){
  const key=$('scenario').value
  const anchor={dispatch:'logistics',pickup:'retail',hiring:'hiring'}[key]
  $('experts').href=$('top').href='/us/experts/?src='+source+'#pilot/'+anchor
  pilot=pilots[key]
  example=!clear
  $('trial').textContent=pilot.trial
  $('unit').textContent='Per '+pilot.unit
  $('issue').textContent='Issue · '+pilot.issue
  $('limits').replaceChildren()
  $('cards').replaceChildren()
  for(const [i,id] of pilot.ids.entries()){
    const c=pilotById[id]
    add($('limits'),'li',c.reject)
    const card=add($('cards'),'article')
    add(card,'h3',i?'Innovation':'Management')
    add(card,'h4',c.question)
    add(card,'p',c.evidence)
    const details=add(card,'details')
    add(details,'summary','Fictional counterexample')
    add(details,'p',c.answer)
  }
  boxes.forEach((el,i)=>el.value=clear?'':pilot.counts[i])
  $('comparable').checked=!clear
  $('stop').checked=false
  update()
  if(clear) boxes[0].focus()
}
$('caution').textContent=limits
$('scenario').onchange=()=>setup()
$('example').onclick=()=>setup()
$('clear').onclick=()=>setup(true)
$('stop').onchange=$('comparable').onchange=update
$('download').onclick=()=>{
  const data=result()
  if(data.error) return update()
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([brief(pilot,data,example)],{type:'text/plain;charset=utf-8'}))
  link.download='pilot-review-'+$('scenario').value+'.txt'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
setup()
