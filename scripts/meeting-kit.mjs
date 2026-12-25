import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {personas} from '../server/personas.mjs'
import {meetingIds,nextSamples} from '../public/panels.js'

const dir='public/cn/meeting/'
const domain='https://viewx.us'
const roles=['个人自付','部门审批','偶尔使用','店铺采购']
const panel=meetingIds.map(id=>personas.find(p=>p.id===id))
const esc=v=>v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const questions=[
  ['还原上次会议','上次散会后，谁需要看到什么结果？能带我从散会走到发出结果那一步吗？'],
  ['看现有替代','过去 30 天有几次需要纪要？当时用的什么工具或公司账号？遇到额度限制时怎么处理？'],
  ['找出权限和风险','哪一处最需要核对？哪些人有权录音，谁能同意把内容交给另一款工具？'],
  ['再展示报价','假设一款工具能把转写稿整理为摘要和待办，每人每月 <b data-month>39</b> 元。回到刚才的会议，你会怎么处理？为什么？'],
  ['追踪实际支出','上一次加购工作软件，谁批准、谁先付、最后报销了多少？这次哪一步可能不同？'],
  ['核对续费理由','三个月共 <b data-quarter>117</b> 元。最清闲的那个月，你会用几次？上个项目结束后，类似订阅是怎么处理的？']
]
function page(offline){
  const asset=path=>offline?'data:image/'+(path.endsWith('svg')?'svg+xml':'webp')+';base64,'+readFileSync('public'+path).toString('base64'):path
  const root=offline?domain:''
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="会议纪要工具如何做定价访谈？修改月费，对照自费、部门审批、低频和店铺采购四种合成画像。免费下载离线访谈提纲。">
<title>AI 会议纪要定价访谈提纲 · 万象 Persona</title>
${offline?'<style>'+readFileSync(dir+'kit.css','utf8')+'</style>':`<link rel="canonical" href="${domain}/cn/meeting/">
<link rel="icon" href="/mark.svg">
<link rel="stylesheet" href="kit.css">
<script defer src="kit.js"></script>`}
</head>
<body>
<header><nav><a href="${root}/" class="brand"><img alt="" width="32" height="32" src="${asset('/mark.svg')}">万象 Persona</a><a href="${root}/us/" lang="en">US guide ↗</a></nav></header>
<main>
<section class="intro">
<div class="prompt">
<p class="kicker">中国市场　/　定价访谈</p>
<h1>AI 会议纪要，<br><em>谁来买单？</em></h1>
<p>先问上一次会议怎么做，再问谁能批准采购。用 4 个虚构场景预演，带着 6 个问题去访谈真人。</p>
<label for="price">假设报价</label>
<div class="money"><span>¥</span><input id="price" inputmode="decimal" type="text" value="39" maxlength="7" autocomplete="off" aria-describedby="unit err"><span id="unit">元 / 人 / 月</span></div>
<p id="err" role="alert" hidden>请输入 0.01 到 9999.99 元，最多两位小数。</p>
<div class="actions"><button class="primary" id="${offline?'print':'download'}">${offline?'打印提纲':'下载离线提纲'} <span aria-hidden="true">${offline?'↗':'↓'}</span></button><a href="#guide">查看六问 ↓</a></div>
<small>${offline?'离线版 · 浏览器内改价，可打印留存':'HTML 单文件 · 含自定义价格，提前保存后可断网使用'}</small>
<a class="paper-copy" href="${root}/cn/meeting/field-sheet.pdf" ${offline?'':'download'}>一页纸访谈表 ↓ <span>PDF · 39 元示例 · ${offline?'联网获取':'适合打印'}</span></a>
</div>
<section class="panel">
<h2>换个角色看顾虑</h2>
<div id="people" role="group" aria-label="切换合成画像">${panel.map((p,i)=>`<button aria-pressed="${!i}" aria-label="${p.name}，${roles[i]}"><img width="56" height="56" src="${asset('/assets/person-'+p.avatar+'.webp')}" alt="">${roles[i]}</button>`).join('')}</div>
<div id="detail" aria-live="polite">${panel.map(({name,notesStudy:s,fieldCheck:f},i)=>`<article ${i?'hidden':''}><h3>${esc(name)} <span>· ${esc(s.city)} · ${esc(s.job)}</span></h3>
<p>${esc(s.scene)}${esc(s.alternative)}</p>
<p><strong>谁付钱</strong>　${esc(s.payer)}</p>
<p><strong>顾虑</strong>　${esc(s.objection)}</p>
<aside><b>问真人</b><p>${esc(s.question)}</p></aside>
<details class="field-trial"><summary>对照演练与反例</summary><p>${esc(f.task)}</p><p>${esc(f.disconfirm)}</p></details></article>`).join('')}</div>
<a id="try" class="next" href="${root}/?src=cn-notes#try/price">在线试访这 4 人 →</a>
<small>${offline?'联网后打开草稿，带入当前报价。':'打开可编辑的草稿，确认提交后使用 1 轮。'}合成回答仅供形成假设。</small>
</section></section>
<section id="guide"><div><p class="kicker">真人访谈　/　15 分钟</p><h2>前 3 问，先不提价格</h2><p>先说明访谈目的，征得同意。可以跳过任何问题，不要收集姓名、录音、发票或公司机密。</p><p>记录对方做过的事。把“准备申请”和“实际报销”分开记。</p></div>
<ol id="questions">${questions.map(([title,body])=>`<li><h3>${title}</h3><p>${body}</p></li>`).join('')}</ol></section>
<section id="recruit">
<div><p class="kicker">访谈结束后</p><h2>下一组该找谁？</h2><p>按刚才的观察，去中国画像库找一组人对照。匹配的是行为线索，还需要核实他们是否开会。</p>
<small>联网打开向量搜索，可沿用有效报价。不会上传笔记或消耗轮次。</small></div>
<div class="branches">${nextSamples.map(([key,label,query])=>`<a href="${root}/?src=cn-notes#find/${key}"><span>${esc(label)}<small>查找「${esc(query)}」</small></span>→</a>`).join('')}</div>
</section>
</main>
<footer><p>万象 Persona · 合成画像不代表真实用户或市场比例</p><a href="${root}/?src=cn-notes#billing">研究包 US$19 / 20 轮 ↗</a></footer>
${offline?'<script>'+readFileSync(dir+'kit.js','utf8')+'</script>':''}
</body></html>\n`
}
mkdirSync('artifacts',{recursive:true})
writeFileSync(dir+'index.html',page(false))
const file=page(true)
writeFileSync(dir+'offline.txt',file)
writeFileSync('artifacts/wanxiang-cn-offline.html',file)
