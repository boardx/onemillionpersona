import {inspectQuestion,examples} from './wording.js'
const $=id=>document.getElementById(id)
const question=$('question')
if(new URLSearchParams(location.search).get('src')==='qa'){
  for(const a of document.querySelectorAll('a')){const u=new URL(a.href);u.searchParams.set('src','qa');a.href=u.href}
}
let edition=0
function check(){
  edition++
  $('count').textContent=question.value.length+' / 600'
  const {flags,alternative}=inspectQuestion(question.value)
  for(const button of document.querySelectorAll('[data-example]'))button.setAttribute('aria-pressed',String(examples[button.dataset.example]===question.value))
  $('flags').replaceChildren()
  $('result').textContent=!alternative?'Enter a question in English':flags.length?flags.length+' wording '+(flags.length===1?'cue':'cues')+' to review':'No listed cues found'
  for (const [label,tip] of flags){
    const item=document.createElement('li')
    const title=document.createElement('strong')
    title.textContent=label
    item.append(title,tip)
    $('flags').append(item)
  }
  $('feedback').textContent=''
  $('revision').hidden=!alternative
  $('use').hidden=!flags.length
  $('alternative').textContent=alternative
  $('revision').querySelector('h3').textContent=flags.length?'A starting point':'One possible follow-up'
}
function fill(s){question.value=s;check();question.focus()}
// Only an explicit example choice changes the links. Never put typed text in a URL.
const demos={
  pickup:['pickup','Compare a store employee and a shopper in two fictional pickup cases.'],
  delay:['delivery','Compare a dispatcher and a recipient in two fictional delivery cases.'],
  hiring:['hiring','Compare a hiring coordinator and a job applicant in two fictional scheduling cases.'],
}
for(const button of document.querySelectorAll('[data-example]'))button.onclick=()=>{
  const key=button.dataset.example
  const [demo,description]=demos[key]
  $('demo-description').textContent=description
  for(const link of [$('try'),$('screen')]){
    const url=new URL(link.href)
    url.searchParams.set('demo',demo)
    link.setAttribute('href',url.pathname+url.search)
  }
  fill(examples[key])
}
$('clear').onclick=()=>fill('')
$('use').onclick=()=>fill($('alternative').textContent)
$('copy').onclick=async()=>{
  const current=edition
  try{await navigator.clipboard.writeText($('alternative').textContent);if(current===edition)$('feedback').textContent='Example copied.'}
  catch{if(current===edition)$('feedback').textContent='Select the example text to copy it manually.'}
}
question.oninput=check
check()

if(new URLSearchParams(location.search).get('src')==='qa'){
 const link=document.getElementById('role-rehearsal')
 const url=new URL(link.href)
 url.searchParams.set('src','qa')
 link.href=url.pathname+url.search+url.hash
}
