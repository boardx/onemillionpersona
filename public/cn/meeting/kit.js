const $=s=>document.querySelector(s)
const samples=Array.from(document.querySelectorAll('.branches a'), link=>({link,base:link.hash}))
const people=[...document.querySelectorAll('#people button')]
const profiles=[...document.querySelectorAll('#detail article')]
people.forEach((button,i)=>button.addEventListener('click',()=>{
  people.forEach((b,j)=>{
    b.setAttribute('aria-pressed',String(i===j))
    profiles[j].hidden=i!==j
  })
}))
const money=cents=>String(cents/100)
const price=$('#price')
const save=$('#download')||$('#print')
function update(){
  const value=price.value.trim()
  const cents=/^\d{1,4}(?:\.\d{1,2})?$/.test(value)?Math.round(Number(value)*100):0
  $('#err').textContent='请输入 0.01 到 9999.99 元，最多两位小数。'
  $('#err').hidden=!!cents
  price.setAttribute('aria-invalid',String(!cents))
  save.disabled=!cents
  $('#try').setAttribute('aria-disabled',String(!cents))
  $('[data-month]').textContent=cents?money(cents):'___'
  $('[data-quarter]').textContent=cents?money(3*cents):'___'
  $('#try').hash=cents?'#try/price/'+cents:'#price'
  for(const {link,base} of samples)link.hash=base+(cents?'/'+cents:'')
  return cents
}
price.addEventListener('input',update)
if (new URLSearchParams(location.search).get('src')==='qa') {
  for(const link of document.querySelectorAll('a[href*="?src=cn-notes"]'))link.search='?src=qa'
}
$('#try').addEventListener('click',event=>{
  if(!update()){event.preventDefault();price.focus()}
})
save.addEventListener('click',async()=>{
  if(!$('#download'))return window.print()
  const cents=update()
  if(!cents)return
  save.disabled=true
  try{
    const response=await fetch('offline.txt')
    if(!response.ok)throw Error()
    const text=await response.text()
    if(!text.includes('id="print"'))throw Error()
    const html=text.replace('value="39"','value="'+money(cents)+'"')
      .replace('data-month>39<','data-month>'+money(cents)+'<')
      .replace('data-quarter>117<','data-quarter>'+money(cents*3)+'<')
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([html],{type:'text/html;charset=UTF-8'}))
    a.download='万象-会议纪要定价访谈-'+money(cents)+'元.html'
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }catch{
    $('#err').textContent='未能下载。请联网后重试，也可以用浏览器打印此页。'
    $('#err').hidden=false
  }finally{save.disabled=price.getAttribute('aria-invalid')==='true'}
})
update()
