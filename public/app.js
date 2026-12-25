import {installEstimate} from './estimate.js'
import {installQueryEditor} from './long-query.js'
let resetQueryEditor
function initQueryEditor(){
  resetQueryEditor=installQueryEditor($('#discovery input'),$('.query-box'))
}
import {labels,expertFilters,reviewNotes,reviewQuestion,choosePair,isReview,reviewPrefix,sectors,exampleCase} from './expert-library.js'
import icons from './icons.js'
import {firstStudy,meetingDetails,panelIds,experience} from './first-study.js'
import {arrival,takeSeed,seedQuestion} from './entry.js'
import {retailInterview,pricingPanel,speakingSeed,sampleSearch,meetingQuote} from './panels.js'
import { portrait } from './portrait.js'

const $ = s=>document.querySelector(s)
const $$ = s=>[...document.querySelectorAll(s)]
const esc = (s='')=>String(s??'').replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]))
const icon = (key,size=18)=>`<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[key]}</svg>`
const act = (action,value='')=>`data-action="${action}" data-value="${esc(value)}"`
const ib = (name,label,action,value='',extra='')=>`<button type="button" class="ib ${extra}" title="${esc(label)}" aria-label="${esc(label)}" ${act(action,value)}>${icon(name)}</button>`
const num = n=>n.toLocaleString('en-US')
const date = t=>new Date(t).toLocaleString('zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})
const cover = p=>p.avatar ? `<img draggable="false" src="/assets/person-${p.avatar}.webp" alt="">` : portrait(p)
const face = p=>`<span class="face">${cover(p)}</span>`
const plans={free:'免费版',pro:'专业版',team:'团队版'}
const quotas={free:8,pro:150,team:600}
const root=$('#main'), dialog=$('#modal'), people=new Map()
const sectionNames={library:'用户画像库',saved:'我的收藏',projects:'研究项目',templates:'研究模板',agents:'Agent 中心',billing:'价格与用量',report:'模拟研究报告'}
let s, route, page=1, selected=[], view='grid', result, report, round, activeQuery=0, filterTimer, toastTimer, busy=false
const defaults=region=>({region,expert:'',industry:'',q:'',age:'',gender:'',tag:'',city:'',similar:''})
let quickScan=false
let filters=defaults('cn'), previousSearch=null
try { if(localStorage.getItem('wx-library-view')==='list')view='list' }catch{}
const filterLabels={age:'年龄',gender:'性别',city:'城市',tag:'人群标签'}
const activeFilters=()=>Object.keys(filterLabels).filter(key=>filters[key])
const qaVisit=new URLSearchParams(location.search).get('src')==='qa'
const seenStages=new Set()
function observeDiscovery(event){
  if(qaVisit||seenStages.has(event))return
  seenStages.add(event)
  api('growth',{event}).catch(()=>{})
}
const maxPeople=()=>s.billing.plan==='free'&&!s.credits?4:12
const toast=text=>{
  $('#toast').textContent=text
  $('#toast').classList.add('show')
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3200)
}
async function api(path,data) {
  const resp=await fetch('/api/'+path,data===undefined?{}:{
    method:'POST',headers:{'Content-Type':'application/json','X-Persona-App':'1'},body:JSON.stringify(data)
  })
  const value=await resp.json().catch(()=>null)
  if(!resp.ok||!value) throw Object.assign(Error(value?.error||'请求未完成，请稍后重试。'),{status:resp.status})
  return value
}
function problem(e) {
  const message=e instanceof TypeError?'网络连接中断，请稍后重试。':e.message
  if(dialog.open&&$('.form-error')) {
    $('.form-error').textContent=message
    $('.form-error').scrollIntoView({block:'center'})
  }
  else toast(message)
}
function remember(rows) {for(const {match,...p} of rows) people.set(p.id,p)}
async function ensure(ids) {
  const missing=[...new Set(ids)].filter(id=>!people.has(id))
  for(let i=0;i<missing.length;i+=80) remember((await api('personas?ids='+missing.slice(i,i+80).join(','))).items)
}
function openModal(title,content,kind='') {
  dialog.className=kind
  dialog.innerHTML=`<div class="modal-top"><h2 id="modal-title">${esc(title)}</h2>${ib('x','关闭','close')}</div>${content}`
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
  $('#toast').classList.remove('show')
}
function closeModal() { if(!busy) dialog.close() }
dialog.addEventListener('close',()=>{ if(!dialog.open) dialog.querySelector('#secret')?.replaceChildren() })
dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()})
dialog.addEventListener('click',e=>{if(e.target===dialog){
  const r=dialog.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeModal()
}})
const logo=`<a href="#library" class="brand"><img src="/mark.svg" alt="">万象<span>Persona</span></a>`
function sidebar() {
  const nav=(id,svg,end='')=>`<a href="#${id}" class="nav ${(route==='report'?'projects':route)===id?'active':''}">${icon(svg,19)}${sectionNames[id]}${end}</a>`
  const count=n=>n?`<span class="count">${n}</span>`:''
  const quota=quotas[s.billing.plan]
  $('#mobile').innerHTML=ib('menu','展开菜单','open-nav')+logo+(route==='library'?ib('circle-help','使用指南','guide'):ib('plus','新建研究','new'))
  $('#sidebar').innerHTML=`<div class="brandline">${logo}${ib('x','关闭菜单','close-nav')}</div>
  <nav>
    <div class="nav-label">工作空间</div>
    ${nav('library','users-round')}
    ${nav('saved','bookmark',count(s.favorites.length))}
    ${nav('projects','folder-closed',count(s.studies.length))}
    ${nav('templates','layout-template')}
    <a href="/us/" class="nav nav-tool" lang="en">${icon('arrow-up-right',19)}US guide · English</a>
    <a href="/cn/screen/" class="nav nav-tool">${icon('users-round',19)}专家甄别题</a>
    <a href="/cn/pricing/" class="nav nav-tool">${icon('notebook-pen',19)}定价访谈提纲</a>
    ${nav('billing','credit-card')}
    <div class="nav-label">自动化</div>
    ${nav('agents','bot',s.ops.ok?'<span class="online"></span>':'')}
  </nav>
  <div class="side-end">
    <button class="nav" ${act('guide')}>${icon('circle-help',19)}使用指南</button>
    <a class="quota" href="#billing">
      <div>${icon('sparkles',16)} <b>研究额度</b>${icon('arrow-up-right',16)}</div>
      <progress value="${Math.max(0,quota-s.used)}" max="${quota}"></progress>
      <small>本月剩余 <b>${Math.max(0,quota-s.used)} / ${quota}</b> 轮</small>
      ${s.credits?`<small>研究包余额 ${s.credits} 轮</small>`:''}
    </a>
  </div>`
}
function title(subtitle='',button=true) {
  return `<div class="page-title"><div><h1>${sectionNames[route]}</h1><p>${subtitle}</p></div>${button?`<button class="primary new" ${act('new')}>${icon('plus',19)}新建研究</button>`:''}</div>`
}
const blank=(svg,heading,hint,link='#library',cta='浏览画像库')=>`<div class="empty">${icon(svg,34)}<h2>${heading}</h2><p>${hint}</p><a href="${link}" class="outline">${cta}</a></div>`
function chips(p,all=false) {
  const tones=['green','blue','lilac','orange','rose','lilac','amber','green','blue','orange','green','rose']
  return `<div class="tags">${p.tags.slice(0,all?10:2).map(t=>`<span class="${tones[s.tags.indexOf(t)]||'gray'}">${esc(t)}</span>`).join('')}</div>`
}
function favorite(p) {
  const saved=s.favorites.includes(p.id)
  return ib('bookmark',saved?'取消收藏'+p.name:'收藏'+p.name,'favorite',p.id,'bookmark '+(saved?'saved':''))
}
function add(p,expert=false) {
  const on=selected.includes(p.id)
  if(expert)return `<button ${act('select',p.id)} class="pick ${on?'picked':''}" aria-pressed="${on}" aria-label="${on?'移除':'选择'}${esc(p.name)}">${icon(on?'check':'plus',16)}${on?'已加入':'加入小组'}</button>`
  return ib(on?'check':'plus',on?'移除'+p.name:'选择'+p.name+'参与研究','select',p.id,'pick '+(on?'picked':''))
}
function matchCaveat(match){
  if(match?.caseTerms)return '<span class="match-caveat">'+(match.caseTerms.length?'案例共同词 · '+match.caseTerms.map(esc).join('、')+'。请核对具体经历。':'仅按行业与方向推荐，未找到相同的任务线索。')+'</span>'
  return match?.fieldEvidence&&typeof match.caveat==='string'&&match.caveat.trim()
    ?`<span class="match-caveat">${esc(match.caveat)}</span>`:''
}
function caseLink(p) {
  const kind=p.match?.example?.key
  if(kind!=='apparel'&&kind!=='video')return ''
  const path=kind==='apparel'?'/cn/fit/':'/us/video/'
  const qa=new URLSearchParams(location.search).get('src')==='qa'
  const url=path+'?id='+encodeURIComponent(p.id)+(qa?'&src=qa':'')
  return `<a href="${esc(url)}" class="scenario-link">${kind==='apparel'?'看试衣案例':'看视频面试案例'} ${icon('arrow-right',14)}</a>`
}
function matchLabel(p) {
  const match=p.match
  if(!match)return ''
  const clue=match.fieldEvidence||match.evidence
  const step=match.fieldEvidence&&originalRoleStep(p)
  if(step)return `<div class="match-line">${icon('scan-face',15)}<strong data-role-field="did">${esc(step.did)}</strong></div>
    <details class="role-scope">
      <summary>还要问谁</summary>
      <span data-role-field="notKnown">${esc(step.notKnown)}</span>
      <span class="clue"><b>匹配任务</b> ${esc(p.fieldStudy.task)}</span>
      <span class="clue"><b>画像线索</b> ${esc(clue)}</span>
      ${p.preview?.check?`<span class="clue"><b>向真人核实</b> ${esc(p.preview.check)}</span>`:''}
    </details>`
  if(match.fieldEvidence&&p.fieldStudy)
    return `<div class="match-line">${icon('scan-face',15)}<strong>${esc(match.example?.task||p.fieldStudy.task)}</strong></div><span class="clue">${esc(clue)}</span>${caseLink(p)}`
  const why=match.reasons.filter(r=>r!==p.occupation&&r!==p.city)
  return `<div class="match-line">${icon('scan-face',15)}<strong>${(why.length?why:match.reasons).slice(0,2).map(esc).join(' · ')}</strong></div>
    ${clue?`<span class="clue">${esc(clue)}</span>`:''}`
}
function expertView(){
  // A city filter may leave one store clerk who also has an expert profile.
  return route==='library'&&!!(filters.expert||result?.scope?.expert||result?.items?.length&&result.items.every(p=>p.expert&&!p.match?.fieldEvidence))
}
function fieldPrompt(p){
  const f=p.expertFollow
  if(!f)return ''
  return `<div class="field-prompt" lang="${p.region==='us'?'en':'zh-CN'}"><b>假设出现这种情况</b><p>${esc(f.when)}</p>
    <b>带到现场核实</b><p>${esc(f.question)}</p></div>`
}
function expertCheck(p,expanded=false) {
  const check=p.expertCheck
  if(!p.expert||!check?.ask||!check?.verify)return ''
  const lang=p.region==='us'?'en':'zh-CN'
  return `<details class="expert-check"${expanded?' open':''}>
    <summary aria-label="适合问什么，还应找谁核实？${esc(p.name)}的合成视角">适合问什么，还应找谁核实？</summary>
    <p data-check="ask" lang="${lang}">${esc(check.ask)}</p>
    <p data-check="verify" lang="${lang}">${esc(check.verify)}</p>
    ${expanded?fieldPrompt(p):''}
    <small>合成视角，无真人履历或资质认证。</small>
  </details>`
}
function expertCard(p) {
  const e=p.expert
  return `<article class="persona expert-item ${selected.includes(p.id)?'selected':''}" data-id="${p.id}">
    <button class="open-specialist" ${act('profile',p.id)} aria-label="查看${esc(p.name)}的专家画像">
      <span class="expert-top">${face(p)}<span><span class="name">${esc(p.name)}</span>
        <span class="role">${esc(p.occupation)} · ${esc(p.city)}</span></span></span>
      <span class="expert-text"><span class="domain"><b class="${e.track}">${labels[e.track]}专家</b>${esc(e.industry)}</span>
        <strong class="specialty">${esc(e.title)}</strong>
        <span class="preview">${esc(e.experience)}</span>
        ${p.match?`<span class="match-line">${icon('scan-face',15)}${p.match.reasons.slice(0,3).map(esc).join(' · ')}</span>${matchCaveat(p.match)}`:''}
      </span></button>
    ${favorite(p)}
    ${expertCheck(p)}
    <div class="expert-foot"><button class="similar" ${act('similar',p.id)}>${icon('users-round',16)}找相似</button>${add(p,true)}</div>
  </article>`
}
function labLink(p){
  const lab=p.match?.lab
  if(!lab)return ''
  const url=(p.region==='cn'?'/cn/change/':'/us/drop/')+'?id='+encodeURIComponent(p.id)+(qaVisit?'&src=qa':'')
  return `<article class="practice-card" data-lab="${p.id}">
    <div>${face(p)}<strong>${esc(p.name)}</strong><span>${esc(p.occupation)} · ${esc(p.city)}</span></div>
    <b>${esc(lab.clue)}</b><p>${esc(lab.task)}</p>
    <a href="${esc(url)}">练习提问 ${icon('arrow-right',15)}</a>
  </article>`
}
function quickCard(p){
  const clue=p.match?.fieldEvidence&&originalRoleStep(p)&&p.roleClue
  const action=clue?.clue||p.match?.example?.task||p.match?.fieldEvidence||p.match?.evidence||p.goals[0]
  const other=clue?.contrast||(p.match?.example?p.match.fieldEvidence:p.pains?.[0]&&p.pains[0]!==action?'另一个难点 · '+p.pains[0]:'')
  return `<article class="persona ${selected.includes(p.id)?'selected':''}" data-id="${p.id}">
    <button class="open-card" ${act('profile',p.id)} aria-label="查看${esc(p.name)}的画像">
      <span class="scan-identity">${face(p)}<b>${esc(p.name)}</b><small>${esc(p.occupation)} · ${esc(p.city)}</small></span>
      <strong ${clue?'data-role-clue="clue"':''}>${esc(action)}</strong>
      ${other?`<span class="scan-other" ${clue?'data-role-clue="contrast"':''}>${esc(other)}</span>`:''}
      ${matchCaveat(p.match)}
    </button>
    ${caseLink(p)}${favorite(p)}${add(p)}
  </article>`
}
function card(p) {
  if(quickScan&&route==='library'&&!expertView())return quickCard(p)
  if(p.expert&&expertView())return expertCard(p)
  const ranked=route==='library'&&p.match
  return `<article class="persona ${selected.includes(p.id)?'selected':''}" data-id="${p.id}">
    <button class="open-card" ${act('profile',p.id)} aria-label="查看${esc(p.name)}的画像">
      <span class="cover">${cover(p)}</span>
      <span class="identity">
        <span class="person-name"><strong>${esc(p.name)}</strong><span>${p.age} 岁 · ${p.gender}</span></span>
        <span class="job">${esc(p.occupation)}<i></i>${icon('map-pin',14)}${esc(p.city)}</span>
      </span>
    </button>
    ${!ranked?`<p class="intent">${esc(p.fieldStudy?.task||p.goals[0])}</p>`:''}
    ${p.expert?`<span class="expert-stamp">${labels[p.expert.track]}专家 · ${esc(p.expert.industry)}</span>`:''}
    ${ranked?`<div class="card-reasons">${matchLabel(p)}${matchCaveat(p.match)}</div>`:''}
    <div class="card-tail">${chips(p)}
      <button class="similar" ${act('similar',p.id)} aria-label="找与${esc(p.name)}相似的画像">${icon('users-round',15)}找相似</button>
    </div>
    ${favorite(p)}${add(p)}
  </article>`
}
function refreshCards() {
  if(route==='library'&&result&&$('#result-summary'))$('#result-summary').innerHTML=summary(result)
  for(const el of $$('.persona')) {
    const p=people.get(el.dataset.id)
    el.classList.toggle('selected',selected.includes(p.id))
    el.querySelector('.pick').outerHTML=add(p,el.classList.contains('expert-item'))
    el.querySelector('.bookmark').outerHTML=favorite(p)
  }
  tray()
}
function tray(){
  $('#tray').innerHTML=!selected.length||!['library','saved'].includes(route)?'':`<div class="selection">
    <div class="faces">${selected.slice(0,4).map(id=>face(people.get(id))).join('')}</div>
    <b>已选 ${selected.length} 人</b><button ${act('clear')}>清空</button>
    ${selected.length>=2?`<button class="compare-picks" ${act('field-compare',selected.join(','))}>对比</button>`:''}
    <button class="primary" ${act('new')}>开始研究${icon('arrow-right',16)}</button></div>`
}
function select(id) {
  if(selected.includes(id)) selected=selected.filter(v=>v!==id)
  else if(selected.length>=maxPeople()) return toast('当前套餐每次最多可选 '+maxPeople()+' 人')
  else selected.push(id)
  refreshCards()
}
function regionMenu(){
  const regions=[...s.regions,{id:'all',label:'全球',count:10000}]
  const region=regions.find(r=>r.id===filters.region)
  return `<label class="market">${icon('globe',16)}<strong>${region.label}</strong>${icon('chevron-down',15)}
    <select aria-label="地区" name="region">${regions.map(r=>`<option value="${r.id}" ${filters.region===r.id?'selected':''}>${r.label} · ${num(r.count)}</option>`).join('')}</select></label>`
}
const sceneNames={family:'接送孩子',student:'学生预算',retail:'门店库存',buyer:'顾客选码'}
function sceneSuggestions(){
  if(!filters.expert&&filters.region==='cn'&&s.cnTopics?.length&&!activeFilters().length)
    return '<span>按场景找人</span>'+s.cnTopics.map(t=>`<button type="button" ${act('library-topic',t.key)} aria-pressed="${filters.q===t.query}">${esc(sceneNames[t.key]||t.label)}</button>`).join('')
  const examples=filters.expert?['组织变革','设计思维','供应链']:['预算有限的大学生','接娃的职场父母','电商店主']
  return `<span>试试</span>${examples.map(q=>`<button type="button" ${act('example',q)}>${q}</button>`).join('')}`
}
function suggestionRow(){
  return `${sceneSuggestions()}<button type="button" aria-label="匹配说明" ${act('how-match')}>${icon('info',14)}匹配说明</button>`
}
function browseForm(){
  return `<form role="search" id="discovery">
    <div class="query-box">${icon('search',21)}
      <input aria-label="搜索画像" type="search" enterkeyhint="search" autocomplete="off" maxlength="480" placeholder="${filters.expert?'搜专长、行业或姓名':'描述人群、需求，或搜姓名'}"  value="${esc(filters.q)}">
      ${ib('x','清空搜索','clear-query')}<button class="primary" type="submit">${icon('sparkles',16)}匹配</button>
    </div>
    <div class="suggestions">${suggestionRow()}</div>
  </form>`
}
function filterDialog(){
  const cities=filters.region==='all'?Object.values(s.cities).flat():s.cities[filters.region]
  const choices={age:['18-24 岁','25-34 岁','35-44 岁','45-54 岁','55+ 岁'],gender:['女','男'],city:[...new Set(cities)],tag:s.tags}
  if(filters.age&&!choices.age.includes(filters.age))choices.age.unshift(filters.age)
  openModal('筛选画像',`<form id="audience"><div class="modal-content">
    ${Object.entries(filterLabels).map(([key,label])=>`<label class="chooser">${label}
    <select aria-label="${label}" name="${key}"><option value="">全部${label}</option>
    ${choices[key].map(v=>`<option ${filters[key]===v?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`).join('')}
    </div><div class="modal-bottom"><button class="link" type="button" ${act('reset-filters')}>清空条件</button>
    <button type="submit" class="primary">应用筛选</button></div></form>`,'audience-modal')
}
function tools(){
  const active=activeFilters()
  return `${filters.expert?expertFilters(filters):''}<div class="tool-row">${regionMenu()}
    <button class="refine ${active.length?'on':''}" ${act('filters')}>${icon('sliders-horizontal',16)}筛选${active.length?` <span>${active.length}</span>`:''}</button>
    <div class="views">${ib('layout-grid','卡片视图','view','grid',view==='grid'?'current':'')}${ib('list','列表视图','view','list',view==='list'?'current':'')}</div></div>
    ${active.length?`<div class="applied-list">${active.map(k=>`<button ${act('drop-filter',k)} aria-label="移除${filterLabels[k]}筛选">${esc(filters[k])}${icon('x',14)}</button>`).join('')}</div>`:''}`
}
function howMatch(){
  openModal('怎样匹配画像？',`<div class="modal-content explanation"><h3>先确定范围</h3>
  <p>选择地区，用筛选指定年龄、性别、城市和标签。也能输入“上海 25–34 岁设计师”。明确的筛选条件会一直保留。</p>
  <h3>再描述场景</h3><p>试试“上海接娃的职场父母”。系统把职业、目标、痛点和行为转换成稀疏向量，根据余弦相似度和需求覆盖度排序。可用“排除自费”等简单短语排除特定线索。</p>
  <h3>分清同一场景中的不同人</h3><p>比如“店员帮忙找鞋码”和“想买鞋但没有合适尺码的顾客”。点击“店员与顾客对比”，看双方各自怎么判断问题是否解决。</p>
  <h3>快速浏览</h3><p>先看本人做过什么。比如接送安排变了，发消息的人能说明何时收到答复。实际几点出门，得找答应代接的人核实。合成线索仅供准备访谈。</p>
  <h3>对比候选人</h3><p>点场景可以直接比较几位画像的做法和顾虑。也可以点卡片上的加号，选两人或更多人后点“对比”。对比和下载提纲免费。</p>
  <h3>行业专家</h3><p>可搜“管理专家”或“零售创新专家”，按行业和方向缩小范围。专家是合成的专业视角，不代表专家本人或权威意见。</p>
  <h3>从一个人继续找</h3><p>点击“找相似”，可按这个人的职业与行为寻找其他人。打开详情能看到匹配线索。搜索和找相似都不消耗访谈额度。</p>
  <small>仅识别已有词库和资料中的线索，可能漏掉条件。画像全部为合成数据，匹配顺序不代表真实意愿。</small></div>`)
}
function paginate(total,limit){
  const pages=Math.ceil(total/limit)
  if(pages<2) return ''
  const nums=[...new Set([1,...[page-2,page-1,page,page+1,page+2].filter(x=>x>0&&x<=pages),pages])]
  return `<div class="pagination">${page>1?ib('chevron-left','上一页','page',page-1):''}${nums.map((x,i)=>
    (x-nums[i-1]>1?'<span>…</span>':'')+`<button class="${x===page?'current':''}" ${act('page',x)}>${x}</button>`).join('')}${page<pages?ib('chevron-right','下一页','page',page+1):''}</div>`
}
let roleReturn=null
const sides={retail:'店员',buyer:'顾客'}
function saleRole(p){
  return sides[p?.fieldStudy?.topic]||''
}
function fieldTopic(rows){
  if(rows.length>=2&&rows.every(saleRole)&&new Set(rows.map(saleRole)).size===2)
    return {label:'店员与顾客',question:retailInterview}
  return s.cnTopics?.find(t=>rows.length>=2&&rows.every(p=>p?.fieldStudy?.topic===t.key))
}
function roleOptions(topic,rows){
  if(!sides[topic.key]||filters.region!=='cn')return ''
  const next=topic.key==='buyer'?'retail':'buyer'
  const target=s.cnTopics.find(t=>t.key===next)
  if(!target)return ''
  const paired=rows.find(p=>p.id===topic.ids[0])
  const explicit=activeFilters().length||result?.criteria?.length||result?.excluded?.length
  const example=paired&&!explicit?[paired.id,target.ids[0]]:[]
  return `<div class="role-options">
    ${roleReturn?.target===topic.key&&topic.query===filters.q&&roleReturn.q!==target.query?`<button ${act('role-back')}>${icon('arrow-left',13)}原搜索</button>`:'<span>换个视角</span>'}
    <button ${act('switch-role',next)}>找${sides[next]} ${icon('arrow-right',14)}</button>
    ${example.length?`<button ${act('role-compare',example.join(','))}>${icon('users-round',15)}店员与顾客对比</button>`:''}
  </div>`
}
function suggestedPanel(items){
  if(filters.expert||filters.similar||!filters.q||page!==1)return ''
  const candidates=items.filter(p=>p.match?.fieldEvidence&&p.region==='cn')
  const rows=candidates.filter(p=>p.fieldStudy.topic===candidates[0].fieldStudy.topic).slice(0,3)
  if(rows[0]?.match.example?.key==='apparel')
    return `<section class="group-callout alternate-case"><div class="faces">${rows.map(face).join('')}</div>
    <div><b>试衣间里的取舍</b><span>先看顾客和店员各自做了什么，再下载提纲。原画像保留原来的门店任务。</span></div>
    ${caseLink(rows[0])}</section>`
  const topic=fieldTopic(rows)
  if(!topic)return ''
  const roles=roleOptions(topic,rows)
  return `${roles}<section class="group-callout"><div class="faces">${rows.map(face).join('')}</div>
    <div><b>${esc(topic.label)}</b><span>看看这 ${rows.length} 人的做法有什么不同</span></div>
    <button class="primary" ${act('field-compare',rows.map(p=>p.id).join(','))}>对比 ${rows.length} 人 ${icon('arrow-right',15)}</button></section>`
}
function comparisonFields(p){
  const f=p.fieldStudy
  if(f)return [['需要解决',f.task],['现在的做法',f.alternative],['可能的反例',f.disconfirm],['建议问真人',f.probe]]
  return [['目标',p.goals[0]],['行为偏好',p.behaviors[0]],['遇到的困难',p.pains[0]],['建议问真人','上次遇到这样的困难时，你实际采取了哪些办法？']]
}
function compareProfiles(ids){
  const rows=ids.map(id=>people.get(id))
  const topic=fieldTopic(rows)
  openModal(topic?topic.label+' · 对比':'对比所选画像',`<div class="modal-content field-comparison">
    <p>${topic?esc(topic.question):'比较目标、行为和困难，找出值得向真人核实的差异。'}</p>
    <div class="compare-columns">${rows.map(p=>`<article><header>${face(p)}<div><b>${esc(p.name)}${saleRole(p)?`<em class="role-mark" data-role="${p.fieldStudy.topic}">${saleRole(p)}</em>`:''}</b><small>${esc(p.occupation)} · ${esc(p.city)}</small></div></header>
      <dl>${comparisonFields(p).map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl></article>`).join('')}</div>
    <small>所有画像与场景均为虚构。对比和下载不消耗研究额度。</small></div>
    <div class="modal-bottom"><button class="link" ${act('field-download',ids.join(','))}>${icon('download',16)}下载提纲</button>
    ${topic&&rows.slice(0,2).every(p=>p.preview)?`<button class="demo-button" ${act('preview-open',ids.slice(0,2).join(','))}>${rows.length>2?'预览前两人':'免费预览'}</button>`:''}
    <button class="primary" ${act('field-draft',ids.join(','))}>${topic?'准备试访':'新建研究'}${icon('arrow-right',16)}</button></div>`,'field-modal')
}
const screenerNote='先核实经历。招募时只读第一问，允许回答“没做过”。追问时不能预设对方未提及的动作，也无需索取私人记录。'
const screenerLabels={ask:'第一问',pass:'亲历依据',redirect:'经历不符时'}
function screenerFields(p){
  const fields=Object.keys(screenerLabels).map(k=>[k,p.screener?.[k]])
  return fields.every(([,value])=>typeof value==='string'&&value.trim())?fields:[]
}
function previewScreener(rows,expanded){
  const cards=rows.map(p=>{
    const fields=screenerFields(p)
    if(!fields.length)return ''
    return `<section data-screener-id="${esc(p.id)}">
      <h4>${esc(saleRole(p)||p.occupation)} · ${esc(p.name)}</h4>
      <dl>${fields.map(([key,value])=>`<dt>${screenerLabels[key]}</dt><dd data-field="${key}">${esc(value)}</dd>`).join('')}</dl>
    </section>`
  }).join('')
  if(!cards)return ''
  return `<details class="screener"${expanded?' open':''}>
    <summary>甄别人选<small>问清谁亲自做过</small></summary>
    <p>${screenerNote}</p>
    <div class="screener-pair">${cards}</div>
  </details>`
}
function originalCase(p){
  // Search matches may point to a different exercise for the same ID.
  // remember() caches the base profile without those match details.
  if(p.region!=='cn'||p.match?.example)return false
  if(route==='library'&&result?.items.some(row=>row.match?.example&&
    (row.id===p.id||saleRole(p)&&row.match.example.key==='apparel')))return false
  return s.cnTopics.some(t=>t.key===p.fieldStudy?.topic&&t.ids.includes(p.id))
}
function originalDecision(p){
  if(p.starting?.decision&&p.starting.flip&&originalCase(p))return p.starting
}
function originalRoleStep(p){
  if(p.roleStep?.did&&p.roleStep.notKnown&&originalCase(p))return p.roleStep
}
function downloadOutline(rows){
  const decisions=rows.map(originalDecision)
  const steps=rows.map(originalRoleStep)
  const sections=rows.map((p,i)=>[
    '对象 '+(i+1)+' · '+(saleRole(p)||p.occupation),
    ...screenerFields(p).map(([key,value])=>screenerLabels[key]+'　'+value),
    ...(steps[i]?['主持人参考（仅为合成示例，请勿照读）','本人做了什么　'+steps[i].did,'还要问谁　'+steps[i].notKnown]:[]),
    ...(p.preview?['合成经历　'+p.preview.moment,'真人访谈核实建议　'+p.preview.check]:[]),
    ...comparisonFields(p).map(pair=>pair.join('　')),
    ...(p.probeCase?['反例追问　'+p.probeCase.question,'现场核实　'+p.probeCase.verify]:[]),
    ...(decisions[i]?['决策假设（主持人参考，请勿照读）　'+decisions[i].decision,'改变判断的条件（待真人核实）　'+decisions[i].flip]:[]),
  ].join('\n'))
  const text=['万象 Persona · 真人访谈提纲','以下内容来自合成画像，仅作假设。请向真人核实。',
    rows.some(p=>screenerFields(p).length)&&'甄别人选（主持人参考）　'+screenerNote,
    fieldTopic(rows)?.question,...sections].filter(Boolean).join('\n\n')
  const a=document.createElement('a')
  a.download='万象-访谈提纲.txt'
  a.href=URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/plain;charset=utf-8'}))
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
const previewLenses=[
  ['moment','最近经历','合成经历'],
  ['alternative','原有做法','假设中的替代做法'],
  ['check','如何核实','真人访谈要核对的事'],
  ['probe','试追问','反例追问'],
]
function previewPair(){
  const buyer=s.cnTopics.find(t=>t.key==='buyer')
  const staff=s.cnTopics.find(t=>t.key==='retail')
  return [buyer.ids[0],staff.ids[0]]
}
let startingTopic='retail'
function startingEntry(){
  const topics=s.cnTopics.filter(t=>t.starting?.decision&&t.ids.length>=2)
  const active=topics.find(t=>t.key===startingTopic)||topics[0]
  if(!active)return ''
  return `<section class="starting-entry" aria-label="从一个产品决策开始">
    <label><select name="starting-topic" aria-label="切换预演主题">${topics.map(t=>
      `<option value="${esc(t.key)}" ${t===active?'selected':''}>${esc(sceneNames[t.key]||t.label)}</option>`).join('')}</select>${icon('chevron-down',14)}</label>
    <small id="starting-note">免费双人预演 · 不扣额度</small>
    <button type="button" ${act('starting-open',active.ids.slice(0,2).join(','))} aria-describedby="starting-note" aria-haspopup="dialog">
      <b>${esc(active.starting.decision)}</b>${icon('arrow-right',16)}
    </button></section>`
}
function rehearsal(p){
  const sample=p.probeCase
  return `<div class="probe-case">
    <p class="probe-question">${esc(sample.question)}</p>
    <details data-probe="${p.id}">
      <summary>看合成回答与核实方法</summary>
      <b>预写的虚构回答</b><p>${esc(sample.reply)}</p>
      <b>向真人核实</b><p>${esc(sample.verify)}</p>
    </details></div>`
}
document.addEventListener('toggle',e=>{
  if(e.target.matches('details[data-probe][open]'))observeDiscovery('probed')
},true)
function previewDetails(rows,lens){
  const caption=previewLenses.find(([k])=>k===lens)[2]
  return rows.map(p=>{
    const f=p.fieldStudy
    const detail=lens==='alternative'?f.alternative:p.preview[lens]
    const start=originalDecision(p)
    return `<article data-preview-id="${p.id}"><header>${face(p)}<div><b>${esc(p.name)}</b>
      <small>${esc(saleRole(p)||p.occupation)} · ${esc(p.city)}</small></div></header>
      ${lens==='probe'?rehearsal(p):`<span>${caption}</span><p>${esc(detail)}</p>`}
      ${start?`<section class="demo-decision"><small>决策假设 · 待真人核实</small>
        <b data-field="decision">${esc(start.decision)}</b>
        <p data-field="flip">${esc(start.flip)}</p></section>`:''}</article>`
  }).join('')
}
async function openPreview(ids,lens='moment',showScreener=false){
  const seq=activeQuery
  const hash=location.hash
  const replacing=dialog.open
  await ensure(ids)
  if(seq!==activeQuery||location.hash!==hash||replacing!==dialog.open)return
  const rows=ids.map(id=>people.get(id))
  const topic=fieldTopic(rows)
  if(!topic||!rows.every(p=>p?.preview))return toast('本组暂无预览，可从画像库选择其他场景。')
  const retail=rows.every(saleRole)&&new Set(rows.map(saleRole)).size===2
  const key=ids.join(',')
  openModal('免费预览',`<div class="modal-content" id="preview-content">
    <div class="demo-intro"><span>合成案例 · 不扣额度</span>
    <h3>${retail?'门店显示有货，顾客为什么没买到合适的鞋？':esc(topic.question)}</h3></div>
    ${previewScreener(rows,showScreener)}
    <div class="demo-switch" role="group" aria-label="对比内容">${previewLenses.map(([k,label])=>`<button type="button" ${act('preview-lens',key)} data-lens="${k}" aria-pressed="${k===lens}">${label}</button>`).join('')}</div>
    <div class="demo-pair" aria-live="polite">${previewDetails(rows,lens)}</div>
    <p class="demo-note">两个案例均为虚构。提纲含追问和核实方法，可带到真人访谈中。拟题免费，确认提交后用 1 轮生成报告。</p>
    ${retail?`<a class="demo-sheet" href="/cn/size/${qaVisit?'?src=qa':''}">获取门店缺码访谈卡 ${icon('arrow-up-right',14)}</a>`:''}
    </div><div class="modal-bottom">
    <button class="link" ${act('field-download',key)}>${icon('download',15)}下载提纲</button>
    <button class="primary" ${act('preview-draft',key)}>用这两人拟题 ${icon('arrow-right',16)}</button></div>`,'demo-modal')
  observeDiscovery('previewed')
}
function summary(data) {
  if(route!=='library')return ''
  if(data.items[0]?.match?.lab)return `<div class="result-row matches"><span>找到 ${num(data.total)} 个独立合成案例 · ${esc(data.topics[0])}</span>
    <button class="link" ${act('reset')}>重置</button></div>
    <p class="expert-only">免费查看提问、合成回答与反例。这里的经历和原画像访谈分开，不会改变已选小组。</p>`
  const seed=people.get(filters.similar)
  const changed=filters.q.trim()||seed||activeFilters().length||filters.industry||filters.expert&&filters.expert!=='all'
  const experts=expertView()
  const pair=experts&&!filters.similar?choosePair(data.items):[]
  const method={vector:'按匹配度排序',similar:'按相似度排序',exact:'精确匹配',literal:'按条件匹配'}[data.kind]
  const count=Math.min(4,maxPeople()-selected.length,data.items.filter(p=>!selected.includes(p.id)).length)
  const recognized=[...(data.criteria||[]),...(data.topics||[]),...(data.excluded||[]).map(k=>'排除'+k)]
  return `${seed?`<div class="like">${face(seed)}<div>与 <b>${esc(seed.name)}</b> 相似</div><button ${act('return-search')}>${icon('arrow-left',15)}返回原列表</button></div>`:''}
    ${sampleQuote&&!draft?`<div class="field-return"><span>已带入会议助手假设报价 <b>每月 ${sampleQuote.price} 元</b>。选人后可修改问题。</span><button class="link" ${act('remove-quote')}>清除报价</button></div>`:''}
    <div class="result-row ${changed?'matches':''}">
    <span>${changed?'找到 ':''}<b>${num(data.total)}</b> 个合成${experts?'专家':'画像'}${method&&data.total?`<span class="ordering"> · ${method}</span>`:''}</span>
    ${changed?`<button class="link" ${act('reset')}>重置</button>`:''}
    ${changed&&count>0?`<button class="batch" ${act('batch')}>${icon('plus',15)}${selected.length?'再选':'选前'} ${count} 人</button>`:''}
    ${!experts&&!changed&&filters.region==='cn'?`<div class="demo-entry">
      ${!s.studies.length?`<button class="launch-link" ${act('show-panel')}>定价示例</button>`:''}
      <button class="demo-button" ${act('preview-open')}>${icon('play',13)}免费预览</button></div>`:''}</div>
    ${!experts&&!changed&&filters.region==='cn'&&page===1&&!s.studies.length?startingEntry():''}
    ${pair.length?`<div class="compare-experts"><div class="pair-faces">${pair.map(face).join('')}</div>
      <div class="paired-title"><h2>${esc(pair[0].expert.industry)} · 管理与创新对照</h2>
        ${pair.every(p=>p.expertCheck?.ask)
          ?`<p class="pair-topics">${pair.map(p=>`<span><b>${labels[p.expert.track]} · ${esc(p.name)}</b> ${esc(p.expert.title)}</span>`).join('')}</p>`
          :`<p>向 ${esc(pair[0].name)} 和 ${esc(pair[1].name)} 提同一个问题，比较执行风险与试点方法。均为虚构角色。</p>`}
      </div>
      <button class="primary" ${act('expert-pair',pair.map(p=>p.id).join(','))}>试问这两位 ${icon('arrow-right',15)}</button></div>`:experts&&data.total?'<p class="expert-only">以下为合成专家。点开查看建议做法、适用边界和真人访谈问题。</p>':''}
    ${!experts&&data.total&&(changed||quickScan)?`<div class="scan-switch"><button type="button" ${act('quick-scan')} aria-pressed="${quickScan}">${icon(quickScan?'layout-grid':'list',15)}${quickScan?'恢复完整画像':'快速浏览'}</button>
      <span>${quickScan?'轻点一行看详情，选人会保留。':'先看行动和核实对象'}</span></div>`:''}
    ${!experts&&filters.region==='cn'&&data.items[0]?.match?.fieldEvidence&&['family','student'].includes(data.items[0].fieldStudy?.topic)?`<a class="lab-entry" href="/cn/change/?id=${data.items[0].id}${qaVisit?'&amp;src=qa':''}">免费练习 · ${data.items[0].fieldStudy.topic==='family'?'临时换人接孩子，先问谁？':'买旧教材能省钱吗？'} ${icon('arrow-right',15)}</a>`:''}
    ${!quickScan||experts?suggestedPanel(data.items):''}
    ${recognized.length?`<div class="recognized">识别到${recognized.map(k=>`<span>${esc(k)}</span>`).join('')}</div>`:''}`
}
function output() {
  const {items,total,limit}=result
  const saved=route==='saved'
  const empty=saved ? blank('bookmark','暂未收藏画像','点击画像右上角的收藏图标，留待下次研究。') :
    `<div class="empty">${icon('search',30)}<h2>没有匹配的画像</h2><p>换一种说法，或放宽地区和筛选条件。</p>
    ${filters.region==='cn'&&!filters.expert&&/鞋|码|试穿|门店|缺货|现货|库存/.test(filters.q)?`<div class="role-options empty-roles"><span>想找哪一方？</span><button ${act('library-topic','retail')}>帮忙查款的店员</button><button ${act('library-topic','buyer')}>试穿找码的顾客</button></div>`:''}
    ${filters.region!=='all'?`<button class="outline" ${act('region','all')}>搜索全球</button> `:''}
    <button class="outline" ${act('reset')}>重置筛选</button></div>`
  if(!saved&&items[0]?.match?.lab){
    $('#results').innerHTML='<div id="result-summary">'+summary(result)+'</div><div class="practice-cards">'+items.map(labLink).join('')+'</div>'
    $('#results').removeAttribute('aria-busy')
    return
  }
  $('#results').innerHTML='<div id="result-summary">'+summary(result)+'</div>'+(total?`<div class="cards ${quickScan&&!saved&&!expertView()?'quick-scan':view}${expertView()?' expert-grid':''}">${items.map(card).join('')}</div>${paginate(total,limit)}`:empty)
  $('#results').removeAttribute('aria-busy')
}
async function loadCards() {
  clearTimeout(filterTimer)
  const seq=++activeQuery
  const limit=16
  let data
  $('#results')?.setAttribute('aria-busy','true')
  try {
    if(route==='saved'){
      page=Math.min(page,Math.max(1,Math.ceil(s.favorites.length/limit)))
      const batch=s.favorites.slice((page-1)*limit,page*limit)
      await ensure(batch)
      data={items:batch.map(id=>people.get(id)),total:s.favorites.length,limit}
    }else{
      data=await api('personas?'+new URLSearchParams({...filters,mode:'vector',page,limit}))
    }
    if(seq!==activeQuery || !$('#results'))return
    if(route==='library')remember(data.items)
    result=data
    output()
  }catch(e){
    if(seq!==activeQuery||!$('#results'))return
    $('#results').removeAttribute('aria-busy')
    $('#results').innerHTML=`<div class="empty"><p>未能获取画像，请检查网络。</p><button class="outline" ${act('retry')}>重新加载</button></div>`
    throw e
  }
}
function refreshFilters(targetPage=1){
  page=targetPage
  $('#discovery input').value=filters.q
  resetQueryEditor?.()
  $('.suggestions').innerHTML=suggestionRow()
  $('.discovery-tools').innerHTML=tools()
  return loadCards()
}
let activeLens=1
function showLanding(){
  if(dialog.open&&$('#launch')) $('#launch').innerHTML=firstStudy(people,esc,icon,activeLens)
}
function libraryHeading(){
  return `<div class="discovery-head"><h1>用户画像库</h1><button class="primary new" ${act('new')}>${icon('plus',18)}新建研究</button></div>
    <div class="collection" role="navigation" aria-label="画像类别">
      <a href="#library" ${!filters.expert?'aria-current="page"':''}>${icon('users-round',17)}全部画像</a>
      <a href="#experts" ${filters.expert?'aria-current="page"':''}>${icon('briefcase-business',17)}行业专家</a>
      <a class="english" href="${filters.expert?'/cn/experts/':'/us/library/'}">${filters.expert?'免费提纲':'US library'} ↗</a>
    </div>
    ${browseForm()}<div class="discovery-tools">${tools()}</div>`
}
async function library() {
  const saved=route==='saved'
  root.innerHTML=(saved?title('保存感兴趣的画像，随时组合成新的研究小组。'):libraryHeading())+`<section id="results" aria-live="polite"><div class="loading">正在载入画像…</div></section>`
  if(!saved)initQueryEditor()
  await loadCards()
}
function profile(id) {
  const canBrowse=route==='library'||route==='saved'
  const index=canBrowse?result.items.findIndex(row=>row.id===id):-1
  const p=index>=0?result.items[index]:people.get(id)
  const step=p.match?.fieldEvidence&&originalRoleStep(p)
  const list=(label,items)=>`<div class="attribute"><h3>${label}</h3><ul>${items.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></div>`
  openModal('画像详情',`<div class="modal-content profile">
    <div class="intro">${face(p)}<div><h2>${esc(p.name)}</h2><p>${p.age} 岁 · ${p.gender} · ${esc(p.occupation)} · ${esc(p.country)} / ${esc(p.city)}</p>${chips(p,true)}</div></div>
    <div class="profile-find"><button class="outline" ${act('similar',id)}>${icon('users-round',16)}找相似画像</button>
    ${route==='library'&&p.match?`<div><b>匹配依据</b>　${p.match.reasons.map(esc).join(' · ')}
    ${p.match.missing?.length?`<br><small>资料未体现　${p.match.missing.map(esc).join(' · ')}</small>`:''}
    ${matchCaveat(p.match)}</div>`:''}</div>
    ${step?`<div class="attribute"><h3>合成示例</h3><ul>
      <li>本人做了什么　<span data-role-field="did">${esc(step.did)}</span></li>
      <li>还要问谁　<span data-role-field="notKnown">${esc(step.notKnown)}</span></li>
    </ul></div>`:''}
    ${p.fieldStudy?list('任务与反例',comparisonFields(p).map(pair=>pair.join('　'))):''}
    ${p.preview?list('合成经历与核实建议',[p.preview.moment,p.preview.check]):''}
    ${expertCheck(p,true)}
    ${reviewNotes(p,esc)}
    <blockquote>“${esc(p.quote)}”</blockquote>
    <p>${esc(p.bio)}</p>
    ${p.signals?.length?list('场景线索',p.signals):''}
    ${meetingDetails(p,esc)}
    ${list('目标',p.goals)}${list('痛点',p.pains)}${list('行为偏好',p.behaviors)}
    <div class="attribute"><h3>服务预算</h3><span>${esc(p.budget)}（模拟数字服务预算）</span></div>
    <small>${p.id} · 人物、肖像与引语均为虚构，仅供研究假设使用。</small>
    <p class="form-error"></p></div>
    <div class="modal-bottom">${favorite(p)}<button class="outline" ${act('profile-pick',id)}>${selected.includes(id)?'从小组移除':'加入小组'}</button>
    <button class="primary" ${act('single',p.id)}>${icon('message-circle')}${p.expert?'试问专家':'单人访谈'}</button></div>`,'profile-modal')
  if(index>=0&&result.total>1){
    const n=(page-1)*result.limit+index+1
    const arrow=(step,label,svg,disabled)=>`<button class="ib" aria-label="${label}" title="${label}" ${act('step',step)} ${disabled?'disabled':''}>${icon(svg)}</button>`
    $('#modal-title').insertAdjacentHTML('afterend',`<div class="profile-nav" data-index="${index}">
      ${arrow(-1,'上一位','chevron-left',n===1)}<span aria-live="polite">${num(n)} / ${num(result.total)}</span>${arrow(1,'下一位','chevron-right',n===result.total)}</div>`)
  }
}
let stepping=false
async function stepProfile(step){
  const pager=$('dialog[open] .profile-nav')
  if(!pager||stepping||busy)return
  let index=Number(pager.dataset.index)+step
  const n=(page-1)*result.limit+index
  if(n<0||n>=result.total)return
  stepping=true
  try {
    if(index<0||index>=result.items.length){
      page+=step
      const currentRoute=route
      await loadCards()
      if(!dialog.open||!pager.isConnected||currentRoute!==route)return
      index=step<0?result.items.length-1:0
    }
    const id=result.items[index].id
    profile(id)
    const next=$('.profile-nav [data-value="'+step+'"]:enabled')||$('.profile-nav button:enabled')
    next?.focus({preventScroll:true})
    $('.persona[data-id="'+id+'"]')?.scrollIntoView({block:'nearest'})
  } finally {stepping=false}
}

let group=[]
const errorLine='<p class="form-error" role="alert"></p>'
const actionBar=(label,ico='arrow-right')=>`<div class="modal-bottom"><button type="button" class="outline" ${act('close')}>取消</button><button type="submit" class="primary">${icon(ico,17)}${label}</button></div>`
function groupUI() {
  $('#group').innerHTML=group.map(id=>`<button type="button" ${act('remove-person',id)}>${face(people.get(id))}${esc(people.get(id).name)}${icon('x',14)}</button>`).join('')+
    (!$('#research').hasAttribute('data-panel')&&group.length<maxPeople()?`<button type="button" class="more" ${act('choose')}>${icon('plus',16)}选人</button>`:'')
  $('#group-n').textContent=group.length+' / '+maxPeople()
}
let sampleQuote=null, draft=null
let localOnly=false
function modeControl(){
  if(!s.model)return ''
  return `<label class="mode"><input type="checkbox" name="localOnly" ${localOnly?'checked':''}> 本轮仅用规则模拟，不向模型发送内容</label>`
}
function panelPreview(seed) {
  const panel=pricingPanel(seed?.product)
  return `<div class="preflight panel-preview"><b>${esc(panel.title)}</b>
    <p>预选 4 位合成画像，可调整人选和问题。提交后用 1 轮额度。</p>
    <details><summary>查看人选和依据</summary>
    ${panel.ids.map((id,i)=>{
      const p=people.get(id)
      const detail=panel.field?p[panel.field]?.scene:p.bio
      return `<div>${face(p)}<div><strong>${esc(p.name)} · ${panel.labels[i]}</strong><span>${esc(detail)}</span></div></div>`
    }).join('')}</details></div>`
}
function setReviewState(){
  const checkbox=$('#research [name=expertReview]')
  if(!checkbox)return
  const on=checkbox.checked
  $('#research .standard-mode').hidden=on
  $('#research .expert-question').hidden=!on
  $('#research .samples').hidden=on
  $('#research .review-info').hidden=!on
  $('#research [name=question]').maxLength=on?490:500
  $('#research [type=submit]').lastChild.textContent=on?'开始模拟评审':'开始模拟访谈'
}
async function compose(preset='',target=null,seed=null,forceReview=false,exampleQuestion=reviewQuestion,panel=null,inquiry=null) {
  if(!inquiry&&!forceReview&&!draft&&!preset&&route==='library'&&sampleQuote)seed=sampleQuote
  const template=s.ops.templates.find(t=>t.id===preset)
  let source = target||selected
  if(!target&&!source.length) {
    const pool=(['library','saved'].includes(route)&&result?.items.length)?result.items:(await api('personas?region=cn&limit=4')).items
    remember(pool)
    source=pool.slice(0,4).map(p=>p.id)
  }
  group=[...source]
  const hasExperts=group.some(id=>people.get(id)?.expert)
  const review=!inquiry&&hasExperts&&(forceReview||!preset&&!seed&&(draft?draft.expertReview==='on':group.every(id=>people.get(id)?.expert)))
  const question=inquiry?inquiry.question:forceReview?exampleQuestion:seed?seedQuestion(seed):template?.question??draft?.question??(review?reviewQuestion:'')
  if(s.used>=quotas[s.billing.plan]&&!s.credits){
    openModal('本月研究额度已用完','<div class="modal-content"><p>免费额度将在下月 1 日按 UTC 重置。你可以继续查阅报告、使用画像库或查看研究包。</p></div><div class="modal-bottom"><a href="#billing" class="primary" data-action="close">价格与用量</a></div>');return
  }
  if(panel){
    openModal('小组试访',`<form id="research" data-panel><div class="modal-content">
      <label class="field">访谈提纲<textarea name="question" required rows="3" maxlength="485">${esc(panel.question)}</textarea></label>
      <h3>研究对象 <small id="group-n"></small></h3><div id="group"></div>
      <p class="hint">这是固定场景演练。修改提纲不会改变预写回答。仅使用规则模拟，提交后消耗 1 轮研究额度。请向真人核实结论。</p>
      ${errorLine}</div>${actionBar('开始试访 · 1 轮','play')}</form>`)
    groupUI()
    observeDiscovery('drafted')
    return
  }
  openModal('新建研究',`<form id="research"><div class="modal-content">
    ${inquiry?`<p class="demo-context">已带入两位合成画像，可自由修改问题。现在只拟题，提交后消耗 1 轮。</p>`:''}
    ${preset==='price'&&target?panelPreview(seed):''}
    ${hasExperts?`<label class="study-kind"><input type="checkbox" name="expertReview" ${review?'checked':''}><span><b>专家评审</b>
      <small>用合成专家的专业方法分析风险、试点和反例。取消勾选可切回用户访谈。</small></span></label>`:''}
    <label class="field">研究问题<textarea name="question" required rows="3" maxlength="500" placeholder="想了解目标用户在什么情境下会做出哪些选择？">${esc(question)}</textarea></label>
    <div class="expert-question" hidden>${[['团队协作','跨部门项目总是延期，怎么划分决策权和交接责任？'],['创新试点',reviewQuestion],['反面证据','如果不做这个新功能，会有哪些替代方案，怎么验证？']].map(([label,q])=>`<button type="button" ${act('expert-question',q)}>${label}</button>`).join('')}</div>
    <div class="samples">尝试模板 ${s.ops.templates.map(t=>`<button type="button" ${act('sample',t.id)}>${t.title}</button>`).join('')}</div>
    <label class="field">产品背景（选填）<textarea name="context" rows="2" maxlength="2000" placeholder="例如产品定位、功能或价格，请勿填写个人隐私或商业机密。">${esc(inquiry||seed||target&&preset?'':draft?.context)}</textarea></label>
    <h3>研究对象 <small id="group-n"></small></h3>
    <div id="group"></div>
    <p class="hint review-info" hidden>本次评审与追问均使用规则模拟，不调用模型。每轮扣 1 轮研究额度。普通画像仅作为用户对照，合成结果需由真人核实。</p>
    <div class="standard-mode">${modeControl()}
    <p class="hint">${!target&&!selected.length?'已按当前范围预选画像，可调整。':''}${s.model?'模型模式由 Cloudflare Workers AI 处理问题、背景、合成画像和近期问答。全站每日 20 次，超限自动使用规则模拟。':'当前使用规则模拟。'}每轮消耗 1 次额度，结果需用真实访谈验证。</p></div>
    ${errorLine}</div>${actionBar('开始模拟访谈','sparkles')}</form>`)
  groupUI()
  setReviewState()
  observeDiscovery('drafted')
}
function projects(){
  root.innerHTML=title('查看模拟访谈，继续追问或记录真人验证结果。')+
  (!s.studies.length?blank('folder-open','还没有研究项目','在画像库中挑选研究对象，开始第一轮模拟访谈。'):
    `<section class="stack">${s.studies.map(item=>`<a class="panel project" href="#report/${item.id}">
      <span class="tile">${icon('messages-square',22)}</span><span><h3>${esc(item.question)}</h3>
      <p>${item.ids.length} 个画像 · ${item.rounds} 轮访谈 · 最近更新于 ${date(item.updated)}</p></span>${icon('chevron-right')}</a>`).join('')}</section>`)
}
const suggestions={
  price:['audio-lines','识别愿意付费的场景，了解现有的替代方案。'],
  purchase:['coffee','梳理购买决策中的等待、价格与品质取舍。'],
  onboarding:['dumbbell','定位首次使用过程中的阻力和退出原因。']
}
function templates(){
  root.innerHTML=title('选择一个起点，按你的产品、场景和研究目标改写问题。',false)+
    `<section class="panels">${s.ops.templates.map(t=>`<article class="panel template"><span class="tile">${icon(suggestions[t.id][0],24)}</span><h2>${t.title}</h2><p>${suggestions[t.id][1]}</p>
      <blockquote>${esc(t.question)}</blockquote><a class="link" href="/examples/${t.id}/">阅读研究示例 ${icon('arrow-up-right',15)}</a><button class="outline" ${act('new',t.id)}>使用模板 ${icon('arrow-right',16)}</button></article>`).join('')}</section>
    <section class="panel subhead"><h3>真人访谈准备</h3>
      <p>需要找谁聊，怎样追问？按场景编写筛选题和访谈提纲，免费复制或下载。</p>
      <div class="prep-links"><a class="link" href="/cn/probes/">练习中立提问 ↗</a><a class="link" href="/cn/experts/">行业专家评审提纲 ↗</a><a class="link" href="/cn/meeting/field-sheet.pdf" download>会议访谈一页纸 · PDF ↓</a>
      <a class="link" href="/cn/meeting/">会议纪要离线提纲 ${icon('arrow-up-right',15)}</a>
      <a class="link" href="/us/">US pricing guide ${icon('arrow-up-right',15)}</a>
      <a class="link" href="/cn/speaking/">口语陪练招募筛选表 ${icon('arrow-up-right',15)}</a>
      <a class="link" href="/cn/pricing/">产品定价访谈提纲 ${icon('arrow-up-right',15)}</a></div></section>`
}
function agents(){
  const tasks=[
    ['scan-face','画像质检',s.ops.ok?'检查通过':'等待复核','每天检查 10,000 个合成画像，识别重复记录和缺失字段。'],
    ['message-circle','模拟访谈',s.model?'模型已启用':'规则模拟','依据画像设定、研究问题和前几轮对话生成模拟回答。'],
    ['layers','研究分析','按需执行','按顾虑归类回答，保留对应画像编号并建议真人验证方法。'],
    ['thumbs-up','模板优化','每日执行','参考近 30 天的报告评价调整模板顺序。证据不足时保留默认推荐。'],
    ['credit-card','订单核验',s.packMode==='live'?'已启用':s.packMode==='test'?'测试模式':'未启用','核对 Stripe 订单的金额、支付状态和工作区，确认成功后自动发放研究额度。']
  ]
  root.innerHTML=title('查看自动任务的执行方式，以及本工作区的研究活动。',false)+
  `<div class="stack">${tasks.map(([img,label,status,desc])=>`<div class="panel project"><span class="tile">${icon(img,22)}</span><span><h3>${label}</h3><p>${desc}</p></span><small class="pill">${status}</small></div>`).join('')}</div>
  <h2 class="subhead">最近活动</h2><div class="panel events">${[{time:s.ops.lastRun,desc:`画像库巡检${s.ops.ok?'完成':'待复核'}，当前优先推荐「${s.ops.templates[0].title}」。`},
    ...s.studies.map(i=>({time:i.created,desc:`为 ${i.ids.length} 个画像生成了「${esc(i.question)}」模拟研究报告。`}))].sort((a,b)=>b.time-a.time).slice(0,6).map(v=>`<p><time>${date(v.time)}</time>${v.desc}</p>`).join('')}</div>`
}
function packUI() {
  const enabled=['live','test'].includes(s.packMode)
  const trial=s.packMode==='test'
  return `<section class="panels pack-panels"><div class="panel price">
    <h2>免费体验</h2><h1>$0 <small>每月重置</small></h1>
    <p>每月 8 轮研究</p><p>每组最多 4 个画像</p><p>可追问、记笔记和导出报告</p>
    <a class="outline" href="#library">浏览用户画像</a></div>
    <div class="panel price paid">
    <h2>20 轮研究包 <small class="pill">一次付费</small></h2><h1>US$19 <small>不自动续费</small></h1>
    <p>每轮 0.95 美元，额度持续有效</p><p>有余额时每组最多 12 个画像</p><p>优先使用当月免费额度</p>
    ${s.previousSite?'<a class="primary" href="https://viewx.us/#billing">前往 viewx.us 购买</a>':enabled?`<button class="primary" ${act('pack')}>${icon('credit-card')}${trial?'测试结账':s.pending?'继续 Stripe 结账':'前往 Stripe 结账'}</button>`:'<button class="outline" disabled>暂未开放购买</button>'}
    </div></section>
    <section class="panel subhead" id="estimate"></section>
    <section class="panel subhead rules">
    <h3>购买前须知</h3>
    ${s.model?`<p>最近刷新时，全站今日剩余 ${s.ops.aiLeft} 次模型调用。购买研究包不会增加此上限。</p>`:''}
    <p>购买的是模拟研究轮次。全站共享每天 20 次 Workers AI 调用，按 UTC 日重置。用完或模型不可用时自动使用规则模拟，两种方式均计 1 轮。每项研究最多 8 轮。回答不代表真人意见。</p>
    <p>由 Stripe 处理付款。确认到账后自动发放额度，换设备时可用付款前保存的密钥找回。</p>
    ${trial?'<p>正在使用测试环境，不会收取实际款项。</p>':''}
    ${s.pending?`<button class="outline" ${act('verify-pack')}>${icon('refresh-cw',16)}核对付款</button>`:''}
    ${recovery()}
    </section>`
}
async function refreshPack(){
  const res=await api('pack/refresh',{})
  s=await api('start',{})
  sidebar()
  if(route==='billing')billing()
  toast(res.paid?'已到账 20 轮研究额度':s.pending?'尚未确认付款，请稍后再核对。':'已更新研究包余额，共 '+s.credits+' 轮。')
}

function billing(){
  if(route==='billing')api('growth',{event:'pricing'}).catch(()=>{})
  const b=s.billing
  if(!b.enabled){
    root.innerHTML=title(`本月已用 ${s.used} / 8 轮免费额度，研究包余额 ${s.credits||0} 轮。首次提问及每次追问各扣 1 轮。`,false)+packUI()
    const calculator=$('#estimate')
    installEstimate(calculator,{used:s.used,credits:s.credits||0})
    calculator.addEventListener('input',()=>observeDiscovery('estimated'),{once:true})
    return
  }
  root.innerHTML=title(`本月已使用 ${s.used} / ${quotas[b.plan]} 轮。每轮新问题或追问消耗 1 次额度，每月 1 日按 UTC 重置。`,false)+
    `<section class="panels">${Object.entries(plans).map(([id,name])=>`<div class="panel price"><h2>${name}</h2>
    <h1>$${({free:0,pro:149,team:499})[id]} <small>美元 / 月</small></h1>
    <p>每月 ${quotas[id]} 轮研究</p><p>每组最多 ${id==='free'?4:12} 人</p><p>多轮追问与研究报告导出</p>
    ${b.plan===id?'<button class="soft" disabled>当前方案</button>':id==='free'||b.plan!=='free'||!b.enabled?`<button class="outline" disabled>${b.enabled?'通过账单管理切换':'暂未开放'}</button>`:
      `<button class="primary" ${act('checkout',id)}>${b.mode==='test'?'测试结账':'前往结账'}</button>`}</div>`).join('')}</section>
    <section class="panel subhead"><h3>${b.enabled?b.mode==='test'?'测试环境，不会真实扣款':'按月自动续订':'试用期间不收取费用'}</h3>
      <p>${b.enabled?'按工作区计费。请先保管好恢复密钥，再前往 Stripe 确认月度订阅。可在账单管理中取消续订。':'付费订阅尚未开通，以上价格为拟定方案。'}团队版为单工作区高额度方案，暂不提供独立成员账号。</p>
      ${recovery()}
      ${b.canManage?`<button class="outline" ${act('portal')}>账单管理</button>`:''}
    </section>`
}
function guide(){
  openModal('使用指南',`<div class="modal-content guide">
    <h3>1　选择研究对象</h3><p>输入“预算有限的大学生”，或按地区、年龄、性别、城市和标签筛选。打开详情用左右箭头浏览，点「找相似」继续找人。点加号加入小组，点书签收藏。</p>
    <h3>2　提出具体问题</h3><p>点击「新建研究」，输入场景、价格与问题，或使用研究模板。当前工作区支持每组 1–${maxPeople()} 人，每项研究最多 8 轮。</p>
    <h3>3　验证假设</h3><p>阅读模拟回答、追问，导出报告。通过真人访谈或实际行为核对假设，将去标识化的结果写入验证笔记。</p>
    <h3>数据如何生成</h3><p>库中 10,000 个成年画像来自人工设定与程序组合，覆盖 ${s.countries} 个国家。画像、肖像和引语均属虚构，地域配额与预算仅为场景设定，无法代表人口结构或真实市场需求。</p>
    <h3>工作区与隐私</h3><p>研究记录保存在 Cloudflare 上的独立工作区。系统按日统计工作区创建、研究、追问及模型调用次数。中文工作台按工作区汇总首次预览、展开反例、拟题、生成报告和调整费用估算的次数。阶段计数不包含查询词、所选画像、估算数值或填写内容。请勿提交真实个人资料或商业机密。可在报告内删除研究。评价模板报告时只汇总评分、模板编号、匿名工作区和记录编号及时间。</p>
    <p>当前浏览器通过 Cookie 保存访问权限。清除浏览数据前，请先导出需要保留的报告。</p></div>`)
}
function recovery(){
  return `<details class="recovery">
    <summary>已有研究包？找回余额</summary>
    <form id="restore">
      <label class="field">输入购买时保存的密钥<input name="key" required autocomplete="off" type="password" spellcheck="false"></label>
      <p>恢复后会切换到原来的研究记录。请先导出当前浏览器中要保留的报告。</p>
      <button class="outline" type="submit">找回余额和报告</button>
      <p class="restore-error" role="alert"></p>
    </form>
  </details>`
}
function beforeCheckout(product='pack'){
  openModal('付款前保存恢复密钥',`<div class="modal-content guide">
    ${product==='pack'?'<h3>20 轮研究包 · US$19 · 一次性付款</h3>':''}
    <p>换设备或清除浏览数据后，用密钥找回余额和报告。</p>
    <p>密钥只显示一次。请存入密码管理器，不要分享给他人。</p>
    <button class="primary" ${act('backup',product)}>${icon('key-round')}生成恢复密钥</button>
    <div id="secret"></div>${errorLine}
  </div>`)
}
function showReport(){
  const r=report.rounds[round]
  const atEnd=report.rounds.length>=8
  const reviewing=isReview(report.question)
  const originalPair=report.question===retailInterview&&report.ids.every(id=>saleRole(people.get(id)))
  const sameCase=s.cnTopics?.some(t=>t.question===report.question&&report.ids.every(id=>t.ids.includes(id)))
  const panel=/^(?:【小组试访】|\[Panel test\])/i.test(report.question)
  root.innerHTML=`<div class="report">
    <div class="report-nav"><a href="#projects">${icon('arrow-left',16)}研究项目</a><div class="actions">
      <button class="outline" ${act('export')}>${icon('download',16)}导出报告</button>${ib('trash-2','删除研究','delete')}</div></div>
    <h1>${esc(report.question)}</h1>
    <p>${report.ids.length} 个合成画像 · ${report.rounds.length} 轮模拟访谈 · ${date(report.updated)}</p>
    ${report.context?`<details><summary>研究背景</summary><p>${esc(report.context)}</p></details>`:''}
    <div class="tabs">${report.rounds.map((_,i)=>`<button class="${round===i?'chosen':''}" ${act('round',i)}>第 ${i+1} 轮</button>`).join('')}</div>
    ${round?`<h2>${esc(r.question)}</h2>`:''}
    <section class="panel summary"><h3>${icon('sparkles')}本轮摘要 <small>${r.mode==='local'?'规则模拟':'模型模拟'}</small></h3>
      <p>${esc(r.summary)}</p>${r.themes.map(t=>`<div class="theme"><b>${esc(t.label)}</b><span>${esc(t.detail)}</span><small>${t.ids.map(id=>esc(people.get(id).name)).join('、')}</small></div>`).join('')}
    </section>
    <h2 class="subhead">模拟回答</h2><section class="stack">
    ${r.responses.map(a=>{
      const p=people.get(a.id)
      return `<article class="panel response"><button class="person-link" ${act('profile',a.id)}>${face(p)}<b>${esc(p.name)}</b> <small>${p.age} 岁 · ${esc(p.city)} · ${esc(p.occupation)}</small></button>
        ${reviewing&&p.expert?`<div class="domain"><b class="${p.expert.track}">${labels[p.expert.track]}专家</b>${esc(p.expert.title)}</div>`:''}
        <p>${esc(a.answer)}</p><small>主要顾虑　${esc(a.concern)}</small><div>真人访谈建议　${esc(a.followUp)}</div>
        ${!round&&reviewing&&p.expertFollow?`<details class="field-trial"><summary>现场核实问题 · 免费查看</summary>${fieldPrompt(p)}</details>`:''}
        ${!round&&p.probeCase&&p.region==='cn'&&(panel||(!report.context&&(originalPair||sameCase)))?`<section class="rehearse"><b>试追问 · 免费预演</b>${rehearsal(p)}</section>`:''}
        ${a.fieldCheck?`<details class="field-trial"><summary>对照演练与反例</summary><p>${esc(a.fieldCheck.task)}</p><p>${esc(a.fieldCheck.disconfirm)}</p></details>`:''}</article>`}).join('')}</section>
    ${atEnd?'<p>当前研究已达 8 轮上限。</p>':`<form id="follow" class="panel"><input required maxlength="500" name="question" aria-label="追问" placeholder="向同一组画像继续追问…"><button class="primary">${icon('send',16)}追问</button>${panel?'<small>仅从预写案例提取线索，每次追问使用 1 轮。</small>':reviewing?'<small>专家评审沿用规则模拟，每次追问使用 1 轮。</small>':modeControl()}</form>`}
    <section class="panel validation"><h3>下一步验证</h3><ol>${r.actions.map(a=>`<li>${esc(a)}</li>`).join('')}</ol>
      <form id="notes"><label class="field">真人验证笔记<textarea name="notes" rows="3" maxlength="2000" placeholder="记录与模拟结果一致或相悖的真实观察。不要填写可识别个人的信息。">${esc(report.notes)}</textarea></label><button class="outline">保存笔记</button></form>
      <div class="ratings">这份报告有帮助吗？ ${[1,-1].map(v=>ib(v===1?'thumbs-up':'thumbs-down',v===1?'有帮助':'没帮助','rate',v,v===report.rating?'current':'')).join('')}</div>
      ${experience(s.uxScored)}
    </section>
    <div class="next-study">${reviewing?'<a class="link" href="/cn/experts/">查看管理与创新评审提纲</a>':''}${r.responses.some(a=>a.fieldCheck&&a.id.startsWith('CN-'))?'<a href="/cn/meeting/field-sheet.pdf" class="link" download>下载会议核对表 · PDF</a>':''}
      <a class="link"  href="/cn/pricing/">${icon('notebook-pen',17)}生成真人定价访谈提纲</a>
      ${s.packMode==='live'&&!s.credits&&!s.billing.enabled?'<a class="outline" href="#billing">每组扩至 12 人 · US$19 / 20 轮</a>':''}
    </div>
    <div class="limitations">${r.limitations.map(esc).join(' ')}</div></div>`
}
function download() {
  const clean=t=>String(t??'').replace(/[\\\x60*_[\]{}()#+!<>&|~]/g,'\\$&').replace(/[\r\n]+/g,' ')
  const lines=['# 万象 Persona · 模拟研究报告','',clean(report.question),'',clean(report.context),'',
    '人物、肖像与回答均为合成。请用真实研究验证，不可推断市场占比。','']
  for(const [i,r] of report.rounds.entries()){
    lines.push('## 第 '+(i+1)+' 轮 · '+(r.mode==='model'?'模型模拟':'规则模拟'),clean(r.question),'',clean(r.summary),'')
    for(const t of r.themes) lines.push('- '+clean(t.label)+' · '+clean(t.detail)+'（'+t.ids.join('、')+'）')
    for(const a of r.responses) {
      const p=people.get(a.id)
      lines.push('','### '+[p.name,p.id,p.age+' 岁',p.city,p.occupation].map(clean).join(' · '),'',clean(a.answer),'',
        '主要顾虑　'+clean(a.concern),'','真人访谈建议　'+clean(a.followUp))
      if(!i&&isReview(report.question)&&p.expertFollow)lines.push('','假设出现这种情况　'+clean(p.expertFollow.when),'','带到现场核实　'+clean(p.expertFollow.question))
      if(a.fieldCheck)lines.push('','对照演练　'+clean(a.fieldCheck.task),'','什么会推翻假设　'+clean(a.fieldCheck.disconfirm))
    }
    lines.push('','### 下一步验证','',...r.actions.map(a=>'- '+clean(a)),'',...r.limitations.map(clean),'')
  }
  lines.push('## 真人验证笔记（由研究者填写）','',clean($('#notes textarea')?.value||report.notes))
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/markdown;charset=utf-8'}))
  a.download='万象研究-'+report.id.slice(0,8)+'.md'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}


function rememberStudy(doc){
  const {id,question,ids,created,updated,rating,rounds}=doc
  s.studies=[{id,question,ids,created,updated,rating,rounds:rounds.length,mode:rounds.at(-1).mode},...s.studies.filter(i=>i.id!==id)]
  report=doc
}
async function navigate(){
  ++activeQuery
  clearTimeout(filterTimer)
  document.body.classList.remove('nav-open')
  if(dialog.open&&!busy) dialog.close()
  const [key,id,amount]=location.hash.slice(1).split('/')
  const demo=(key==='demo'||key==='probe'||key==='screen')&&s.cnTopics.some(t=>t.key===id)
  const linked=(key==='scan'||key==='panel'||demo)&&s.cnTopics?.find(t=>t.key===id)
  if(linked){
    quickScan=key==='scan'
    filters={...defaults('cn'),q:linked.query}
    previousSearch=null;sampleQuote=null;page=1
    history.replaceState({},'','/#library')
  }
  if(key==='find'&&sampleSearch(id)){
    sampleQuote=meetingQuote(amount)
    filters={...defaults('cn'),q:sampleSearch(id)}
    previousSearch=null
    page=1
    history.replaceState({},'','/#library')
  }
  const screening=key==='screen'&&!demo&&exampleCase(id)
  const preview=screening||key==='experts'&&id==='pair'&&exampleCase(amount)
  if(key==='experts'||screening){
    sampleQuote=null
    const region=preview?'cn':filters.region
    const track=Object.hasOwn(labels,id)?id:'all'
    filters={...defaults(region),expert:track,industry:preview?preview[0]:/^([0-7])$/.test(amount)?sectors[amount]:''}
    page=1;previousSearch=null
  }else if((key==='library'||key==='try'||!key)&&filters.expert){
    filters=defaults(filters.region)
    page=1;previousSearch=null
  }
  const prev=route
  route=Object.hasOwn(sectionNames,key)?key:'library'
  if(route!==prev)page=1
  sidebar()
  tray()
  document.title=sectionNames[route]+' · 万象 Persona'
  window.scrollTo(0,0)
  if(route==='report'){
    root.innerHTML='<div class="loading">正在读取报告…</div>'
    const doc=report?.id===id?report:await api('studies/'+encodeURIComponent(id))
    await ensure(doc.ids)
    if(route!=='report')return
    report=doc
    round=doc.rounds.length-1
    showReport()
  }else {
    await ({library,saved:library,projects,templates,agents,billing})[route]()
    if(demo&&route==='library')await openPreview(id==='buyer'?previewPair():linked.ids.slice(0,2),key==='probe'?'probe':'moment',key==='screen')
    if(preview&&route==='library'){
      const [,a,b,q]=preview
      await ensure([a,b])
      if(route!=='library')return
      const prompt=screening?`专家甄别 · ${preview[0]}。请回忆你最近亲手处理的一次相关任务。你做了什么，遇到什么情况不能沿用这套做法？`:q
      await compose('',[a,b],null,true,prompt)
      history.replaceState({},'','/#experts')
    }
    if(key==='try'&&(id==='speaking'||s.ops.templates.some(t=>t.id===id))){
      const entrySource=new URLSearchParams(location.search).get('src')
      history.replaceState({},'','/#library')
      if(id==='price'||id==='speaking'){
        let seed=id==='speaking'?speakingSeed:null
        if(id==='price'&&['cn-notes','qa'].includes(entrySource))seed=meetingQuote(amount)
        if(id==='price'&&!seed&&['cn-price','cn-notes','qa'].includes(entrySource))try{seed=takeSeed(sessionStorage)}catch{}
        const {ids}=pricingPanel(seed?.product)
        await ensure(ids)
        if(route==='library')await compose('price',ids,seed)
      }else await compose(id)
    }
  }
}
async function go(){
  try {await navigate()}
  catch(e) {root.innerHTML=blank('circle-alert','暂时无法打开',esc(e.message),'#projects','返回研究项目')}
}
function updatedGroup(){ selected=[...group];refreshCards() }
async function action(el,cmd,v){
  if(busy)return
  switch(cmd){
    case 'open-nav': document.body.classList.add('nav-open');break
    case 'close-nav': document.body.classList.remove('nav-open');break
    case 'guide': guide();break
    case 'close': closeModal();break
    case 'expert-track':
      if(!Object.hasOwn(labels,v))break
      previousSearch=null
      filters.expert=v;filters.similar='';filters.q=''
      await refreshFilters();break
    case 'expert-pair':
      if($('#results')?.getAttribute('aria-busy')==='true')break
      {const ids=v.split(',')
       const chosen=sectors.indexOf(people.get(ids[0])?.expert?.industry)
       const scenario=exampleCase(chosen)
       const question=scenario&&scenario.slice(1,3).every(id=>ids.includes(id))?scenario[3]:reviewQuestion
       await compose('',ids,null,true,question)}
      break
    case 'expert-question':
      $('#research textarea').value=v;$('#research textarea').focus();break
    case 'remove-quote':sampleQuote=null;output();break
    case 'region':sampleQuote=null;filters.region=v;filters.city='';await refreshFilters();break
    case 'reset':quickScan=false;sampleQuote=null;previousSearch=null;filters={...defaults(filters.region),expert:location.hash.startsWith('#experts')?'all':''};await refreshFilters();break
    case 'retry':await loadCards();break
    case 'filters':filterDialog();break
    case 'reset-filters':for(const field of $$('#audience select'))field.value='';break
    case 'drop-filter':filters[v]='';await refreshFilters();break
    case 'how-match':howMatch();break
    case 'role-back':
      if(!roleReturn)break
      filters.q=roleReturn.q;roleReturn=null
      await refreshFilters();break
    case 'role-compare':{
      if(el.closest('#results[aria-busy]'))break
      const ids=v.split(',')
      const seq=activeQuery
      el.disabled=true
      try{
        await ensure(ids)
        if(el.isConnected&&seq===activeQuery)compareProfiles(ids)
      }finally{el.disabled=false}
      break
    }
    case 'switch-role':case 'library-topic':{
      const topic=s.cnTopics.find(t=>t.key===v)
      if(cmd==='switch-role')roleReturn={q:filters.q,target:topic.key}
      else roleReturn=null
      previousSearch=null;sampleQuote=null;filters.similar='';filters.q=topic.query
      await refreshFilters();break
    }
    case 'field-compare':
      if(el.closest('#results[aria-busy]'))break
      compareProfiles(v.split(','));break
    case 'field-download':downloadOutline(v.split(',').map(id=>people.get(id)));break
    case 'field-draft':{
      const ids=v.split(',')
      const panel=fieldTopic(ids.map(id=>people.get(id)))
      await compose('',ids,null,false,reviewQuestion,panel)
      break
    }
    case 'clear-query':case 'example':
      previousSearch=null;filters.similar='';filters.q=v
      if(cmd==='clear-query')$('#discovery input').focus()
      await refreshFilters();break
    case 'similar':{
      closeModal()
      if(!filters.similar)previousSearch={filters:{...filters},page,y:window.scrollY,from:route}
      if(route!=='library'){
        filters={...defaults(people.get(v).region),similar:v}
        location.hash='library'
      }else{
        // Carry structured parts of a typed description into visible,
        // removable filters, then compare against the selected persona.
        filters={...filters,q:'',similar:v}
        for(const [key,value] of Object.entries(result.scope||{})){
          if(!filters[key])filters[key]=value
        }
        window.scrollTo(0,0)
        await refreshFilters()
      }
      break
    }
    case 'return-search':{
      const prev=previousSearch
      previousSearch=null
      filters=prev?.filters||defaults(filters.region)
      if(prev?.from==='saved') {location.hash='saved';break}
      await refreshFilters(prev?.page||1)
      window.scrollTo(0,prev?.y||0)
      break
    }
    case 'batch':{
      const available=result.items.filter(p=>!selected.includes(p.id)).slice(0,Math.min(4,maxPeople()-selected.length))
      selected.push(...available.map(p=>p.id))
      refreshCards()
      break
    }
    case 'quick-scan':
      quickScan=!quickScan
      output()
      $('#result-summary [data-action=quick-scan]')?.focus({preventScroll:true})
      break
    case 'view':
      if(quickScan){quickScan=false;output()}
      view=v;$('.discovery-tools').innerHTML=tools()
      try{localStorage.setItem('wx-library-view',view)}catch{}
      if($('.cards'))$('.cards').className='cards '+view+(expertView()?' expert-grid':'')
      break
    case 'page': page=Number(v);await loadCards();window.scrollTo(0,0);break
    case 'favorite':{
      el.disabled=true
      try {
        s.favorites=(await api('favorite',{id:v})).favorites
        if(route==='saved')await loadCards()
        if(dialog.open&&dialog.querySelector('.bookmark'))dialog.querySelector('.bookmark').outerHTML=favorite(people.get(v))
        refreshCards()
        sidebar()
        if(!dialog.open)toast(s.favorites.includes(v)?'已加入我的收藏':'已取消收藏')
      } finally {el.disabled=false}
      break
    }
    case 'starting-open':case 'preview-open':
      if(el.closest('#results[aria-busy]'))break
      el.disabled=true
      try{await openPreview(v?v.split(','):previewPair())}finally{el.disabled=false}
      break
    case 'preview-lens':{
      const lens=el.dataset.lens
      for(const button of $$('.demo-switch [data-lens]'))button.setAttribute('aria-pressed',String(button===el))
      $('.demo-pair').innerHTML=previewDetails(v.split(',').map(id=>people.get(id)),lens)
      break
    }
    case 'preview-draft':{
      const ids=v.split(',')
      const topic=fieldTopic(ids.map(id=>people.get(id)))
      if(topic)await compose('',ids,null,false,reviewQuestion,null,topic)
      break
    }
    case 'show-panel':
      await ensure(panelIds)
      openModal('定价试访示例','<div id="launch"></div>','example-modal')
      showLanding();break
    case 'dismiss-panel':closeModal();break
    case 'lens':{
      activeLens=Number(v)
      showLanding()
      $('#launch [aria-pressed=true]')?.focus({preventScroll:true})
      break
    }
    case 'try-panel':await ensure(panelIds);await compose('price',panelIds);break
    case 'profile':profile(v);break
    case 'step':await stepProfile(Number(v));break
    case 'profile-pick':
      if(selected.length>=maxPeople()&&!selected.includes(v))return problem(Error('本组已满，请先移除其他画像。'))
      closeModal();select(v)
      if(!['library','saved'].includes(route)) location.hash='library'
      break
    case 'select': select(v);break
    case 'clear': selected=[];draft=null;refreshCards();break
    case 'new':
      if(route==='library'&&!selected.length&&(!result?.items.length||$('#results')?.getAttribute('aria-busy')==='true'))
        return toast('请先找到合适的画像，或重置筛选。')
      await compose(v);break
    case 'single':await compose('',[v],null,!!people.get(v)?.expert);break
    case 'choose':
      draft=Object.fromEntries(new FormData($('#research')))
      updatedGroup();closeModal()
      if(!['library','saved'].includes(route))location.hash='library'
      toast('点击画像上的加号选人，再点击新建研究继续。');break
    case 'remove-person': $('.panel-preview')?.remove();group=group.filter(i=>i!==v);groupUI();break
    case 'sample':$('.panel-preview')?.remove();$('#research textarea').value=s.ops.templates.find(t=>t.id===v).question;break
    case 'round':{
      const notes=$('#notes textarea').value
      round=Number(v);showReport()
      $('#notes textarea').value=notes
      break
    }
    case 'rate':
      rememberStudy(await api('studies/'+report.id,{rating:Number(v)}))
      $$('.ratings button').forEach(b=>b.classList.toggle('current',b.dataset.value===v))
      toast('已保存评价');break
    case 'export':download();break
    case 'delete':
      openModal('删除这项研究？',`<div class="modal-content"><p>所有访谈和验证笔记会一并删除，已使用的额度无法退回。</p>${errorLine}</div>
        <div class="modal-bottom"><button class="outline" ${act('close')}>取消</button><button class="danger" ${act('confirm-delete')}>删除研究</button></div>`);break
    case 'confirm-delete':
      await api('studies/'+report.id+'/remove',{})
      s.studies=s.studies.filter(r=>r.id!==report.id)
      report=null;closeModal();location.hash='projects';break
    case 'backup':{
      if(s.backedUp)return
      el.disabled=true
      let key
      busy=true
      try {({key}=await api('backup',{}))}
      catch(error){el.disabled=false;throw error}
      finally {busy=false}
      s.backedUp=true;sidebar()
      if(!el.isConnected||!dialog.open)return
      $('#secret').innerHTML=`<label class="field">请立即保存，仅显示一次<input type="text" readonly value="${esc(key)}"></label><button class="link" ${act('copy')}>复制密钥</button>`
      el.remove()
      if(v==='pack'){
        $('#secret').insertAdjacentHTML('afterend',`<div class="actions"><button class="primary" ${act('pack')}>${icon('credit-card')}已保存，去 Stripe 结账</button></div>`)
      }
      break
    }
    case 'copy':
      $('#secret input').select()
      await navigator.clipboard.writeText($('#secret input').value)
      el.textContent='已复制';break
    case 'restart':
      await api('logout',{})
      history.replaceState({},'','/')
      location.reload()
      break
    case 'verify-pack':
      el.disabled=true
      try{await refreshPack()}finally{el.disabled=false}
      break
    case 'pack':{
      if(!s.backedUp){beforeCheckout();return}
      el.disabled=true
      try {
        const session=await api('pack/start',{})
        if(session.paid)await refreshPack()
        else location.assign(session.url)
      } finally{el.disabled=false}
      break
    }
    case 'portal':case 'checkout':
      if(!s.backedUp){beforeCheckout('subscription');return}
      el.disabled=true
      try {location.assign((await api('billing/'+cmd,{plan:v})).url)}
      finally {el.disabled=false}
      break
  }
}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-action]')
  const summary=e.isTrusted&&!e.defaultPrevented&&e.target.closest('#preview-content details.screener:not([open]) > summary')
  if(summary){
    const details=summary.parentElement
    requestAnimationFrame(()=>{if(details.open)observeDiscovery('screened')})
  }
  if(e.target.closest('a[href^="#"]'))document.body.classList.remove('nav-open')
  if(el)action(el,el.dataset.action,el.dataset.value).catch(problem)
})
document.addEventListener('keydown',e=>{
  if(dialog.open&&$('.profile-nav')&&['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault()
    stepProfile(e.key==='ArrowLeft'?-1:1).catch(problem)
  }
  if(!dialog.open&&route==='library'&&e.key==='/'&&!e.target.closest('input,textarea,select')){
    e.preventDefault()
    $('#discovery input')?.focus()
  }
  if(e.key==='Escape')document.body.classList.remove('nav-open')
})
function queueSearch(input) {
  roleReturn=null
  filters.q=input.value;filters.similar='';previousSearch=null;page=1
  for(const el of $$('.suggestions [data-action=library-topic]'))el.setAttribute('aria-pressed',String(filters.q===s.cnTopics.find(t=>t.key===el.dataset.value)?.query))
  ++activeQuery
  clearTimeout(filterTimer)
  $('#results').setAttribute('aria-busy','true')
  filterTimer=setTimeout(()=>{if(route==='library')loadCards().catch(problem)},260)
}
document.addEventListener('compositionstart',e=>{
  if(e.target.type==='search'){clearTimeout(filterTimer);++activeQuery}
})
document.addEventListener('compositionend',e=>{
  if(e.target.type==='search')queueSearch(e.target)
})
document.addEventListener('input',e=>{
  if(e.target.type==='search'&&!e.isComposing)queueSearch(e.target)
})
document.addEventListener('change',e=>{
  if(e.target.name==='starting-topic'){
    const topic=s.cnTopics.find(t=>t.key===e.target.value)
    const button=$('.starting-entry [data-action=starting-open]')
    startingTopic=topic.key
    button.dataset.value=topic.ids.slice(0,2).join(',')
    button.querySelector('b').textContent=topic.starting.decision
  }
  if(e.target.name==='localOnly')localOnly=e.target.checked
  if(e.target.name==='industry'){
    previousSearch=null
    filters.industry=e.target.value;filters.similar='';filters.q=''
    refreshFilters().catch(problem)
  }
  if(e.target.name==='expertReview')setReviewState()
  if(e.target.name==='region')action(e.target,'region',e.target.value).catch(problem)
})
document.addEventListener('submit',async e=>{
  e.preventDefault()
  if(busy)return
  const form=e.target, body=Object.fromEntries(new FormData(form))
  if(form.id==='audience'){
    Object.assign(filters,body)
    closeModal()
    return refreshFilters().catch(problem)
  }
  if(form.id==='discovery'){
    const input=form.querySelector('input')
    if(input.value||!filters.similar)queueSearch(input)
    input.blur()
    return loadCards().catch(problem)
  }
  const originalRoute=location.hash
  const submit=e.submitter||form.querySelector('button[type="submit"]')
  const original=submit?.innerHTML
  try {
    busy=true
    if($('.form-error'))$('.form-error').textContent=''
    if(submit) {submit.disabled=true;submit.innerHTML='处理中…'}
    if(form.id==='ux-score'){
      const answer=await api('growth',{event:'score',score:Number(body.score)})
      s.uxScored=answer.uxScored
      form.outerHTML=experience(s.uxScored)
    }else if(form.id==='restore'){
      const error=form.querySelector('.restore-error')
      error.textContent=''
      try {await api('restore',{key:body.key.trim()})}
      catch(e){error.textContent=e.status===401?'密钥无效，请检查后重试。':e.message;return}
      form.reset()
      location.reload()
    }else if(form.id==='notes'){
      rememberStudy(await api('studies/'+report.id,body));toast('已保存验证笔记')
    }else if(form.id==='follow'||form.id==='research'){
      body.localOnly=body.localOnly==='on'
      if(!body.question.trim())throw Error('请填写研究问题。')
      if(form.id==='research'){
        if(!group.length)throw Error('请至少选择一个画像。')
        if(form.hasAttribute('data-panel')){
          body.question='【小组试访】'+body.question.trim()
          body.localOnly=true
        }else if(body.expertReview==='on'){
          if(!group.some(id=>people.get(id)?.expert))throw Error('请至少保留一位专家，或切回普通用户访谈。')
          if(!isReview(body.question))body.question=reviewPrefix+body.question.trim()
          body.localOnly=true
        }
        delete body.expertReview
        body.ids=group
      }else{
        body.id=report.id
        if(isReview(report.question)||/^(?:【小组试访】|\[Panel test\])/i.test(report.question))body.localOnly=true
      }
      if(submit)submit.innerHTML='正在访谈…'
      const study=await api('studies',body)
      if(s.model&&!body.localOnly)s.ops=(await api("start",{}).catch(()=>null))?.ops??s.ops
      rememberStudy(study)
      if(s.used<quotas[s.billing.plan])s.used++
      else s.credits=Math.max(0,s.credits-1)
      if(form.id==='follow'){
        if(originalRoute!==location.hash){sidebar();return toast('追问已完成，可在研究项目中查看。')}
        const pending=$('#notes textarea')?.value
        round=study.rounds.length-1
        showReport();sidebar()
        if(pending!==undefined)$('#notes textarea').value=pending
        window.scrollTo(0,0)
      } else {
        sampleQuote=null;draft=null;selected=[];dialog.close()
        location.hash='report/'+study.id
      }
    }
  }catch(e){problem(e)}
  finally{
    busy=false
    if(submit){submit.disabled=false;submit.innerHTML=original}
  }
})
async function start(){
  const billingResult=new URLSearchParams(location.search).get('billing')
  if(billingResult)history.replaceState({},'','/#billing')
  try {
    const first=(!location.hash||location.hash==='#library')?api('personas?region=cn&limit=16').catch(()=>null):Promise.resolve(null)
    s=await api('start',{source:arrival(location,document.referrer)})
    const data=await first
    if(data&&(!location.hash||location.hash==='#library')){
      route='library'
      result=data;remember(data.items);sidebar()
      root.innerHTML=libraryHeading()+`<section id="results" aria-live="polite"></section>`
      initQueryEditor()
      output();document.title='用户画像库 · 万象 Persona'
    }else await go()
    addEventListener('hashchange',go)
    if(billingResult==='pack'&&s.backedUp&&s.packMode!=='off')await refreshPack().catch(problem)
    else if(billingResult) toast(billingResult==='cancel'?'已取消结账':'已返回工作区，请核对当前额度。')
  }catch(e){
    if(e.status===401){
      root.innerHTML=`<section class="panel subhead"><h2>当前访问已过期</h2>
        <p>可以重新开始浏览，或使用购买时保存的密钥找回余额和报告。</p>
        <button class="outline" ${act('restart')}>重新开始浏览</button>${recovery()}</section>`
      return
    }
    root.innerHTML=`<div class="empty"><h2>暂时无法加载</h2><p>${esc(e.message)}</p><button class="outline">重新连接</button></div>`
    $('.empty button').addEventListener('click',()=>location.reload())
  }
}
start()
