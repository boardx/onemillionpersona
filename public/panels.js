// Public, fixed research examples. No draft contents are added to the URL.
export const meetingIds=['CN-0001','CN-0002','CN-0003','CN-0004']
export const speakingSeed={product:'英语口语陪练',price:59}
export const speakingIds=['CN-0003','CN-0004','CN-0007','CN-0006']
export function isSpeaking(product=''){
  return /(?:英语|英文)\s*(?:AI\s*)?(?:口语\s*)?(?:陪练|对练)|(?<![语文]\s*(?:AI\s*)?)口语\s*陪练|english speaking (?:practice|coach)/i.test(product)
}
export function pricingPanel(product=''){
  if(isSpeaking(product))return {
    ids:speakingIds,
    summary:'对照实习面试、跨境谈单、出境旅行和已有固定语伴四种情况，看看谁有持续练习的理由。',
    title:'口语练习的四种场景',
    labels:['实习面试','跨境谈单','出境旅行','固定语伴'],
    field:'speaking'
  }
  if(!product||/会议|纪要|录音转写|meeting/i.test(product))return {
    ids:meetingIds,
    summary:'对照个人付费、部门审批、偶尔使用和经营者采购，看看谁来决定购买。',
    title:'会议工具的四种购买场景',
    labels:['个人付费','部门审批','低频使用','经营者采购'],
    field:'meeting'
  }
  return {
    ids:meetingIds,
    summary:'先从设计师、工程师、学生和经营者试问。未针对这款产品筛选，可在工作台更换画像。',
    title:'通用小组 · 请核对是否适合你的产品',
    labels:['设计师','工程师','大学生','创业者']
  }
}

// Only public sample searches and an integer number of cents can cross from an offline file.
// No participant notes, questions, workspace credentials or arbitrary filters are accepted.
export const nextSamples = [
  ['manual','手填已经够快','共享表格'],
  ['free','免费版能完成','免费替代'],
  ['rare','不是每月都用','低频使用 按次付费'],
  ['handoff','还得核对货号','电商 订单管理']
]
export function sampleSearch(id) {
  return nextSamples.find(([key])=>id===key)?.[2] || ''
}
export function meetingQuote(value) {
  if(typeof value!=='string'||!(/^[1-9]\d{0,5}$/.test(value)))return null
  return {product:'AI 会议纪要助手',price:Number(value)/100}
}

export const retailInterview='当门店显示有货却找不到合适尺码时，你会怎么确认下一步？什么情况会让你放弃？'
