import {meetingIds as panelIds} from './panels.js'
export {panelIds}
const angles=['自己付费','公司采购','低频使用','店主决策']
export function firstStudy(people,esc,icon,active=1){
  const panel=panelIds.map(id=>people.get(id))
  if(panel.some(p=>!p?.meeting))return ''
  const p=panel[active]
  return `<section class="launch" aria-label="定价研究示例">
    <button class="dismiss-launch" aria-label="收起示例" data-action="dismiss-panel">${icon('x',17)}</button>
    <div class="launch-pitch">
      <p class="topic">${icon('audio-lines',17)} 中国市场 · AI 会议助手</p>
      <h2>月费 39 元，谁愿意买？</h2>
      <p>先让 4 个合成画像说出顾虑，再带着追问去访谈真人。</p>
      <div class="launch-actions">
        <button class="primary" data-action="try-panel">试访这 4 人 ${icon('arrow-right',17)}</button>
        <a href="/cn/pricing/">换成我的产品 ${icon('arrow-up-right',15)}</a>
      </div>
      <small>每月免费 8 轮 · 无需绑卡　<a href="/examples/price/">先看示例报告</a></small>
    </div>
    <div class="launch-sample">
      <div class="lens-tabs" role="group" aria-label="查看不同购买顾虑">${panel.map((person,i)=>`<button aria-pressed="${active===i}" data-action="lens" data-value="${i}" aria-label="${esc(person.name)}，${angles[i]}"><img width="46" height="46" src="/assets/person-${person.avatar}.webp" alt=""><span>${angles[i]}</span></button>`).join('')}</div>
      <div aria-live="polite"><p class="lens-label">${esc(p.name)} · ${esc(p.occupation)} <span>模拟顾虑</span></p>
      <p class="lens-copy">${esc(p.meeting.objection)}。</p></div>
    </div>
  </section>`
}
export function meetingDetails(p,esc) {
  const cases=[[p?.notesStudy?'notesStudy':'meeting','会议工具'],['speaking','英语口语陪练']].filter(([key])=>p?.[key])
  if(p.match?.reasons?.some(k=>/口语|跨境|语伴|求职面试/.test(k)))cases.reverse()
  return cases.map(([field,title],i)=>`<details class="meeting-case" ${i===0?'open':''}><summary>${title}的购买场景 · 模拟</summary>`+
    Object.entries({scene:'使用场景',alternative:'现有替代',payer:'谁付款',objection:'主要顾虑',proof:'验证条件'}).map(([key,label])=>
      `<div class="attribute"><h3>${label}</h3><span>${esc(p[field][key])}</span></div>`).join('')+(p[field].question?`<div class="attribute"><h3>问真人</h3><span>${esc(p[field].question)}</span></div>`:'')+'</details>').join('')
}
export function experience(scored){
  if(scored)return '<p class="ux-thanks" role="status">已记录你的体验评分，谢谢。</p>'
  return `<form id="ux-score"><fieldset><legend>从提出问题到拿到这份报告，过程顺手吗？</legend>
    <div class="scale">${Array.from({length:10},(_,i)=>`<label><input type="radio" name="score" value="${i+1}" required><span>${i+1}</span></label>`).join('')}</div>
    <div class="scale-ends"><small>很费力</small><small>很顺手</small></div></fieldset>
    <div class="scale-send"><small>自愿匿名评分，每个工作区一次</small><button type="submit" class="outline">提交评分</button></div>
  </form>`
}
