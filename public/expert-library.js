// Field names are shared with the static interview workbook and the public API.
export const sectors=['制造业','软件与互联网','零售与电商','教育','物流与供应链','餐饮与服务','人力资源','建筑与设计']
export const labels={all:'全部方向',management:'管理',innovation:'创新'}
export const reviewQuestion='准备在一个团队试用 AI 助手，怎样安排两周试点，哪些结果说明应该暂停？'
export const isReview=text=>/^(?:【专家评审】|\[expert review\])/i.test(text?.trim()??'')
export const reviewPrefix='【专家评审】'
export function choosePair(rows) {
  const experts=rows.filter(p=>p.expert)
  for(const p of experts){
    const other=experts.find(q=>q.expert.track!==p.expert.track && q.expert.industry===p.expert.industry&&q.region===p.region)
    if(other)return [p,other].sort((a,b)=>b.expert.track.localeCompare(a.expert.track))
  }
  return []
}
export function expertFilters(filters){
  const industry=filters.industry
  return `<div class="expert-filters">
    <div class="directions" role="group" aria-label="专家方向">${Object.entries(labels).map(([key,label])=>`<button type="button" data-action="expert-track" data-value="${key}" aria-pressed="${filters.expert===key}">${label}</button>`).join('')}</div>
    <select aria-label="选择专家行业" name="industry"><option value="">全部行业</option>${sectors.map(s=>`<option ${industry===s?'selected':''}>${s}</option>`).join('')}</select>

  </div>`
}
export function reviewNotes(p,esc){
  if(!p.expert)return ''
  const e=p.expert
  return `<section class="brief-expert">
    <div class="domain"><b class="${e.track}">${labels[e.track]}专家</b>${esc(e.industry)} · 合成视角</div>
    <h3>${esc(e.title)}</h3>
    <p>${esc(e.experience)}</p>
    <dl>${Object.entries({method:'建议做法',probe:'问真人',limit:'适用边界'}).map(([key,label])=>`<dt>${label}</dt><dd>${esc(e[key])}</dd>`).join('')}</dl>
    ${e.screening?`<details class="screening-case"><summary>真人访谈前，先核实这段经历</summary><p>${esc(e.screening.question)}</p><p>核对依据 · ${esc(e.screening.evidence)}</p><p>不符合这项经历 · ${esc(e.screening.reject)}</p><a class="link" href="/cn/screen/?track=${e.track}#${sectors.indexOf(e.industry)}">生成该行业甄别题 →</a></details>`:''}
    ${e.pilot?'<p><a class="link" href="/us/pilot/" lang="en">Compare pilot outcomes →</a></p>':''}
    <small>经历与方法均为虚构设定，需由实际从业者核实。</small>
  </section>`
}

// The numbers are stable entry points for the eight printable scenarios.
export const cases = [
  ['制造业','CN-0052','CN-0113','车间要试用备件识别工具，先统一采购规格，还是先测一条维修线？'],
  ['软件与互联网','CN-0061','CN-0092','准备把内部工具改为按次付费，谁能批准小范围试点，怎样判断值得继续？'],
  ['零售与电商','CN-0033','CN-0162','新品在样板店很受欢迎，要不要推广到其他门店？怎样排除促销的影响？'],
  ['教育','CN-0185','CN-0054','两个班要试用同一套数字教案，谁来交接材料，怎么比较断网时的完成情况？'],
  ['物流与供应链','CN-0344','CN-0700','配送延误时，应该先理顺调度交接，还是先自动更新到站时间？'],
  ['餐饮与服务','CN-0038','CN-0037','新品准备在午高峰上架，怎样验证不同班次都能稳定出品，排队也不会更久？'],
  ['人力资源','CN-0030','CN-0031','面试改期经常漏通知，如何试点候选人自选时段并保留人工复核？'],
  ['建筑与设计','CN-0071','CN-0209','装修变更经常漏算成本，能不能用图纸标注替代口头交接，怎么测试？']
]
export function exampleCase(id) {
  return /^[0-7]$/.test(String(id))?cases[Number(id)]:null
}
