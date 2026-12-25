// Keep short queries compact, offer a wrapped editor when a role or exclusion
// could be clipped. Overlong pastes stay in the editor until the user shortens them.
export function installQueryEditor(input, box, english=false){
  const max=input.maxLength
  const root=document.createElement('div')
  root.className='long-query'
  box.after(root)
  const add=(tag,label)=>{
    const node=document.createElement(tag)
    if(tag==='button')node.type='button'
    if(label)node.textContent=label
    root.append(node)
    return node
  }
  const expand=add('button')
  const area=add('textarea')
  area.rows=4
  area.setAttribute('aria-label',english?'Edit search description':'编辑人群描述')
  area.setAttribute('aria-describedby','query-count')
  const count=add('span')
  count.id='query-count'
  const cancel=add('button',english?'Cancel':'取消')
  const apply=add('button',english?'Search':'匹配')
  apply.className='apply-query'
  function reset(){
    box.classList.remove('editing-query')
    root.classList.remove('expanded')
    root.hidden=input.value.length<(english?32:17)
    expand.textContent=(english?'Edit full search':'展开编辑')+' · '+input.value.length+' / '+max
    area.value=''
  }
  function value(){return area.value.replace(/[\r\n]+/g,' ').trim()}
  function check(){
    const length=value().length
    count.textContent=length>max ? (english?'Shorten by '+(length-max):'请删减 '+(length-max)+' 字符') : length+' / '+max
    area.setAttribute('aria-invalid',String(length>max))
    apply.disabled=length>max||!length
  }
  function edit(text){
    area.value=text
    check()
    root.hidden=false
    root.classList.add('expanded')
    box.classList.add('editing-query')
    area.focus()
  }
  input.addEventListener('input',reset)
  input.addEventListener('paste',e=>{
    const text=e.clipboardData?.getData('text/plain')
    if(!text)return
    const candidate=input.value.slice(0,input.selectionStart)+text+input.value.slice(input.selectionEnd)
    if(candidate.length>max || /[\r\n]/.test(text)){
      e.preventDefault()
      edit(candidate)
    }
  })
  expand.onclick=()=>edit(input.value)
  area.oninput=check
  cancel.onclick=()=>{reset();input.focus()}
  apply.onclick=()=>{
    input.value=value()
    reset()
    input.form.requestSubmit()
  }
  area.onkeydown=e=>{
    if(e.isComposing)return
    if(e.key==='Escape'){e.preventDefault();cancel.click()}
    if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();apply.click()}
  }
  reset()
  return reset
}
