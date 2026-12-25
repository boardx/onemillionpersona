import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import {personas} from '../server/personas.mjs'
import {cases,labels} from '../public/expert-library.js'
const base='https://viewx.us'
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const title='管理与创新 · 8 份行业专家访谈提纲'
const caution='以下是合成的专家视角，无真人履历或资质认证。先向实际负责人核对经历，再用现场记录验证判断。'
const textUrl=text=>'data:text/plain;charset=utf-8,'+encodeURIComponent('\uFEFF'+text+'\n')
function followLines({expertFollow:{when,question}}){
  return ['假设出现　'+when,'再追问　'+question]
}
function followPanel(person){
  const {id,expert:e,expertCheck:check,expertFollow:follow}=person
  const subject=labels[e.track]+'视角 · '+e.title
  const note=[subject,caution,'',...followLines(person),'现场核实　'+check.verify,'','实际记录 ______','什么结果会改变决定 ______'].join('\n')
  return `<details class="expert-follow" data-id="${id}">
<summary>如果遇到这种情况<span data-follow="when">${esc(follow.when)}</span></summary>
<p data-follow="question">${esc(follow.question)}</p>
<a class="follow-download" download="万象-${esc(e.title)}-追问.txt" href="${textUrl(note)}" aria-label="下载这道追问 · ${esc(subject)}">下载这道追问 ↓</a>
</details>`
}
const rows=cases.map(([industry,a,b,question],i)=>{
  const people=[a,b].map(id=>personas.find(p=>p.id===id))
  assert.deepEqual(people.map(p=>p.expert?.track),['management','innovation'])
  assert.ok(people.every(p=>p.expert.industry===industry))
  const url='/?src=cn-experts#experts/pair/'+i
  const outline=[industry,question,caution,...people.map(person=>[
    labels[person.expert.track]+'视角 · '+person.expert.title,'适合问什么　'+person.expertCheck.ask,'还应找谁核实　'+person.expertCheck.verify,
    '问真人　'+person.expert.probe,...followLines(person),'怎么验证　'+person.expert.method,'适用边界　'+person.expert.limit
  ].join('\n')),'现场记录（不写个人资料）\n实际做法 ______\n谁批准 ______\n反对意见 ______\n什么结果会让你改变判断 ______',
  '在线预演　'+base+url].join('\n\n')
  return {industry,question,people,url,outline}
})
const [dispatch,automation]=rows.find(row=>row.industry==='物流与供应链').people
const practiceTitle='绕行的车少等了 20 分钟，该让它先卸货吗？'
const practice=[
  {
    choice:'stop',signal:'只知道甲车提前 20 分钟开卸。',
    answer:'先停下来补记录。问站点排班员，同一个卸货位上，乙、丙两车各在几点到站、几点开卸？只看甲车还算不出总等待时间。',
  },
  {
    choice:'management',signal:'三车同时到，一个卸货位。甲要卸 30 分钟，乙、丙各要 10 分钟。乙丙甲改排成甲乙丙。',
    answer:'先问管理。连续作业时，原来三车合计等 30 分钟（0＋10＋20），改后等 70 分钟（0＋30＋40）。若只求总等待最短，保留原排班。若甲另有开卸时限，再问下面这题。',
    question:dispatch.expertFollow.question,
  },
  {
    choice:'innovation',signal:'站点填对了，10:00 发的旧消息却覆盖了 10:05 发的新时间。',
    answer:'先问创新。请线路调度员核对两条消息的发送、接收、写表顺序。调整排班解决不了旧值覆盖。',
    question:automation.expertFollow.question,
  },
]
const pricing='假设本月还剩 8 轮免费额度，没有已购余额。每组两人，首问和追问各用 1 轮。做 4 组刚好免费。做 5 组共用 10 轮，若本月要完成，可花 19 美元一次购买 20 轮，用完这次还剩 18 轮，不自动续费。'
const practiceNote=[practiceTitle,'虚构排班练习。选出已有的记录，再决定要不要追问。',...practice.map(({signal,answer,question})=>[signal,answer,question].filter(Boolean).join('\n')),pricing].join('\n\n')
const folder='public/cn/experts/'
writeFileSync(folder+'outlines.txt','\uFEFF万象 Persona · '+title+'\n\n'+[...rows.map(r=>r.outline),practiceNote].join('\n\n────────────\n\n')+'\n')
writeFileSync(folder+'index.html',`<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} | 万象 Persona</title>
<meta name="description" content="对比管理和创新两种合成视角。用一道物流排班题练习何时追问、何时先查现场记录，免费保存 8 份中文访谈提纲。">
<link rel="canonical" href="${base}/cn/experts/"><link rel="icon" href="/mark.svg">
<link rel="stylesheet" href="guide.css"></head><body>
<header><a href="/" class="brand"><img src="/mark.svg" width="34" height="34" alt="">万象 Persona</a><a href="/us/experts/" lang="en">US experts ↗</a></header>
<main>
<section class="lead"><h1>同一个决定，<br>问问管理和创新专家。</h1><div><p>${caution}</p>
<div class="actions"><a class="button" href="outlines.txt" download="万象-管理和创新专家访谈提纲.txt">保存全部 8 份提纲 ↓</a><a href="/cn/screen/">制作甄别题 →</a><a href="/?src=cn-experts#experts">浏览专家库 →</a></div>
<small>下载免费 · 无需登录 · 不消耗研究轮次</small></div></section>
<nav aria-label="按行业选择">${rows.map(({industry},i)=>`<a href="#sector-${i}">${industry}</a>`).join('')}</nav>
<section id="follow-practice" aria-labelledby="practice-title">
<div class="head"><span>免费练习 · 虚构排班</span><a class="practice-download" download="万象-排班追问练习.txt" href="${textUrl(practiceNote)}">下载练习和答案 ↓</a></div>
<h2 id="practice-title">${esc(practiceTitle)}</h2>
<p>选一条你手里的线索，看该追问谁，还是先查记录。本页不读取现场数据，展开和下载都不消耗轮次。</p>
<div class="signals">${practice.map(({choice,signal,answer,question})=>`<details data-choice="${choice}">
<summary>${esc(signal)}</summary>
<p>${esc(answer)}</p>${question?`<p class="next-question">${esc(question)}</p>`:''}
</details>`).join('')}</div>
<aside id="follow-pricing"><h3>再问一轮，需要付费吗？</h3><p>${esc(pricing)}</p></aside>
</section>
<section id="choose-expert" aria-labelledby="choose-title">
<h2 id="choose-title">找管理还是创新专家？</h2>
<p>车改道了，卸货位还按老时间排。先想清楚你要查哪一步，再展开看怎么选人。</p>
<div class="cols">
<details><summary>站点已经确认，为什么没改班表？</summary>
<p><b>先看管理视角。</b>问经手排班的人，收到新时间后谁能改派卸货位。按同一车次对照回执和班表的更新时间。</p></details>
<details><summary>新时间要抄三遍，能让系统代填吗？</summary>
<p><b>先看创新视角。</b>请线路调度员用虚构车次试填。临时加一个同名站，按站点编号逐表核对，记下改错耗时。</p></details>
</div>
<p><b>反例</b>　如果回执、班表和站点都对，车却进不了场，先找门岗查进场记录和当时的排队情况。<a href="#sector-4">看物流双人提纲 ↓</a></p>
</section>
${rows.map(({industry,question,people,url},i)=>`<section class="case" id="sector-${i}">
<div class="head"><span>0${i+1}　/　${industry}</span><a href="${url}">试问这两位 →</a></div>
<h2>${esc(question)}</h2><div class="cols">${people.map(person=>`<article><h3>${labels[person.expert.track]}视角 · ${esc(person.expert.title)}</h3>
<p data-check="ask">${esc(person.expertCheck.ask)}</p>
<p data-check="verify">${esc(person.expertCheck.verify)}</p>
${followPanel(person)}
<details${i===1?' open':''}><summary>查看真人访谈问题、验证方法和适用边界</summary>
<p>${esc(person.expert.probe)}</p>
<p>${esc(person.expert.method)}</p><p>${esc(person.expert.limit)}</p></details></article>`).join('')}</div>${industry==='零售与电商'?'<p>想听听顾客和店员各自的经历？<a href="/cn/size/">下载门店缺码访谈卡 →</a></p>':''}</section>`).join('')}
</main>
<footer>点击试问只会打开可编辑的双人草稿，确认提交后使用 1 轮。专家评审采用规则模拟，不代表真人建议。每月免费 8 轮。</footer></body></html>\n`)
