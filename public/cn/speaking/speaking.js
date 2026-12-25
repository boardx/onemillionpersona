const scenes = {
  interview: {
    title:'实习面试', task:'参加过实习岗位面试，或收到过面试安排',
    ask:'最近一次面试中，哪些环节可能需要用英语回答？你是从哪里知道的？',
    fit:'能指出具体英语环节，如岗位说明中的英文自我介绍，或实际遇到的英文追问',
    probe:'如果当时只准备了一份英文稿，遇到临场追问时你怎么处理？',
    alternative:'只看面经、写答案或直接参加面试',
  },
  trade: {
    title:'跨境电商', task:'就跨境订单与买家、平台或供应商沟通过',
    ask:'最近一次订单沟通用了什么语言和渠道？中间有没有换过沟通方式？',
    fit:'实际有过英语通话、语音往来，或收到过英语通话请求，即使最后只发了文字',
    probe:'对方临时要求通话时，你是怎么决定自己接听、改发消息或请同事处理的？',
    alternative:'用翻译工具打字、请同事代接或改发邮件',
  },
  travel: {
    title:'旅行沟通', task:'进行过需要跨语言沟通的旅行，或确认过这样的行程',
    ask:'最近一次旅行中，哪件事涉及和当地人沟通？实际用了或准备使用什么语言和方式？',
    fit:'能说出具体需要英语口头沟通的旅行任务，如入住或改签，即使最后靠其他方式完成',
    probe:'回想办这件事的前后，你提前准备了什么？到现场哪些准备派上了用场？',
    alternative:'用翻译软件、展示截图或请同行者沟通',
  },
  partner: {
    title:'固定语伴', task:'尝试寻找、约定或继续与同一位语伴练习英语口语',
    ask:'最近一次约练是怎样开始的？约好后发生了什么，后来还有下一次吗？',
    fit:'能复述找人、约时间或实际约练的具体经过，未约成或未赴约也保留',
    probe:'两个人的时间不一致时，你上一次是怎么处理的？这之后还有没有继续约？',
    alternative:'只浏览语伴资料、约好后取消或放弃练习',
  },
}

const $ = selector => document.querySelector(selector)
let sheetText = ''
let filename = ''

function render() {
  const scene = scenes[$('input[name=scene]:checked').value]
  const size = Number($('#size').value)
  const each = size / 3
  const heading = `${scene.title} · 招募 ${size} 人`
  const blocks = [
    ['公开招募文案', [
      `过去 90 天，你是否${scene.task}？我们想了解你当时的经历，做过准备或没做准备都欢迎。面向年满 18 岁的参与者，先用约 3 分钟做初筛，入选后可参加 25 分钟中文访谈。无需展示英语水平，可随时退出。`,
      '发布前请补齐访谈方式、时间、酬谢安排、资料用途和报名渠道。以下筛选规则只给研究团队看。',
    ]],
    ['初筛问题与去留', [
      'Q1　你已满 18 岁，并愿意在了解研究用途后自愿参加吗？｜否或不确定，结束。',
      `Q2　过去 90 天是否${scene.task}？最近一次大约是什么时候？｜没有、仅有模糊意向或超出时限，结束。`,
      `Q3　${scene.ask}｜保留${scene.fit}的参与者。其余礼貌结束。`,
      'Q4　围绕刚才那件事，你在过去 30 天做了哪些准备？其中有几天实际开口练过英语？｜先听经过，再记 0 天、1–3 天或 4 天及以上。实际办事时说英语不算专门练习。',
      'Q5　你上次用了什么办法？结果怎样？还有哪些办法当时没用上？｜记录替代方案，不按是否付费筛人。',
      'Q6　你是否愿意再用 25 分钟聊聊这段经历？｜愿意且对应组有名额则邀请。满额时征求候补意愿，不愿意则结束。',
    ]],
    ['分组与反例', [
      `A　持续练习 · ${each} 人　过去 30 天开口练习至少 4 天。`,
      `B　偶尔练习 · ${each} 人　过去 30 天练习 1–3 天。`,
      `C　没有练习 · ${each} 人　过去 30 天练习 0 天。主动寻找反例，例如${scene.alternative}的人。`,
      '按同一任务的练习天数分组，每人只计一次。各组至少从两处渠道寻找人选，避免只在付费用户群招募。配额用于比较经历，不能推算市场比例。',
    ]],
    ['访谈开场与收尾', [
      '入选时可以这样说　“谢谢分享，我们想进一步了解当时的选择。你可以跳过任何问题，未经另行同意我们不会录音。”',
      `先问　“请从头讲讲最近一次的经过，哪一步最费时间？” 再按实际经历追问　“${scene.probe}”`,
      '不入选时可以这样说　“谢谢你的时间。这次我们需要覆盖几类特定经历，本轮就先聊到这里。”',
      '内部记录　匿名编号 ____　组别 ____　最近任务 ____　练习天数 ____　替代方案 ____　邀请 / 候补 / 结束 ____',
      '无需收集姓名、证件、订单号或原始聊天记录。如需联络，请通过原报名渠道另行征得同意。',
    ]],
  ]
  $('#subject').textContent = heading
  $('#sheet').replaceChildren(...blocks.map(([name, paragraphs], index) => {
    const section = document.createElement('section')
    const h = document.createElement('h3')
    h.textContent = `0${index + 1}　${name}`
    section.append(h)
    for (const text of paragraphs) {
      const p = document.createElement('p')
      p.textContent = text
      section.append(p)
    }
    return section
  }))
  const title = '英语口语陪练用户访谈招募筛选表'
  filename = `${title}-${scene.title}-${size}人.txt`
  sheetText = [title, heading, ...blocks.map(([name, paragraphs], i) =>
    [`0${i + 1}　${name}`, ...paragraphs].join('\r\n'))].join('\r\n\r\n')
  $('#manual').hidden = true
  $('#status').textContent = '本地生成，免登录，无需上传或填写个人信息。'
}

document.querySelectorAll('input[name=scene], #size').forEach(control => control.addEventListener('change', render))
$('#download').addEventListener('click', () => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\uFEFF', sheetText], { type:'text/plain;charset=utf-8' }))
  a.download = filename
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  $('#status').textContent = '已请求下载，可在浏览器下载列表中查看。'
})
$('#copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(sheetText)
    $('#status').textContent = '已复制完整招募筛选表。'
  } catch {
    const box = $('#manual')
    box.value = sheetText
    box.hidden = false
    box.focus()
    box.select()
    $('#status').textContent = '浏览器未允许自动复制，请复制下方已选中的文字。'
  }
})
render()
