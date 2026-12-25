// Specialties are explicit, fictional perspectives. A job title or a mention
// of "管理" in someone's regular activities cannot turn them into an expert.
const tracks = {management:'管理专家', innovation:'创新专家'}
const industries = [
  ['制造业', /制造|工厂|工业生产|车间|\b(?:manufacturing|factory|(?:a |the |our )?plant (?:that makes|manager|floor|producing)|assembly line)\b/],
  ['软件与互联网', /软件|互联网|\b(?:software|internet|saas)\b/],
  ['零售与电商', /零售|电商|电子商务|网店|\b(?:retail|e-?commerce)\b/],
  ['教育', /教育|教学|学校|\b(?:education|teaching|tutoring|colleges?|universit(?:y|ies))\b/],
  ['物流与供应链', /仓储|城配|物流|供应链|配送|\b(?:logistics|supply chain|distribution cent(?:er|re)s?|warehouses?)\b/],
  ['餐饮与服务', /餐饮|餐厅|快餐|酒店|服务业|\b(?:food|restaurant|hospitality)\b/],
  ['人力资源', /人力资源|人事|招聘|\b(?:hr|human resources|recruiting|recruitment)\b/],
  ['建筑与设计', /建筑|装修|室内设计|\b(?:architecture|construction)\b/],
]
// Ground specialist terms in the cases that actually describe those methods.
// “组织变革” is different from merely handing a shift to a colleague.
const methods = [
  ['组织变革与团队授权', /组织变革|团队授权|授权边界|\b(?:organizational change|change management|delegation)\b/, /组织管理/],
  ['跨部门目标与绩效', /跨部门目标|绩效管理|绩效指标|目标管理|\b(?:performance management|cross-team goals|kpis?)\b/],
  ['订阅与按次付费策略', /订阅与按次付费|收费模式|定价策略|项目包.{0,10}订阅|\b(?:project pass(?:es)?.{0,25}subscriptions?|pricing strategy|pay-per-use strategy)\b/, /商业模式创新/],
  ['设计思维与新品验证', /设计思维|新品验证|\b(?:design thinking|product discovery)\b/, /产品创新|\bproduct innovation\b/],
]
export function expertFeatures(e) {
  const labels=['行业专家',tracks[e.track],e.industry+'专家']
  if(methods.some(([title])=>e.title===title))labels.push(e.title)
  return labels
}

export function expertFields(e) {
  if (!e) return []
  return [e.title,e.experience,e.method,e.probe,e.limit,e.industry,
    ...expertFeatures(e),e.industry+tracks[e.track],
    ...(e.en?[...Object.values(e.en), e.track+' experts']:[])]
}

const marker = /(?:行业|领域|业内|各行各业的?)?(?:专家|顾问)|\b(?:industry )?(?:experts?|specialists?|consultants?)\b/g
const trackOnly = /^(?:管理|创新|management|innovation)(?:[、，,与或及和/\s]*(?:and |or )?(?:管理|创新|management|innovation))?$/
// Exercise availability is a hard constraint on an explicit request. Do not
// add dimensions to the index or infer availability from mentions in a bio.
const exercises = [
  ['screening', /专家\s*甄别(?:题|问题|标准|条件)?|甄别(?:题|问题|标准|条件|专家)|招募条件/],
  ['pilot', /试点(?:评估|复盘)|\b(?:u\.?s\.?\s+)?pilot[ -](?:evaluation|assessment|review)\b|\bu\.?s\.?\s+pilot(?=\s+experts?\b)/],
]
// A first-line role is not in itself an expert request. Require a
// request to consult someone plus an industry and leadership or pilot work.
const leadership=/(?:厂长|校长|店长|总监|负责人|主管|管过|管理过|带过团队|教学管理|运营管理)|\b(?:leads?|leaders?|(?:restaurant|hotel|warehouse) operators?|principals?|directors?|managers?|heads? of|(?:managed|ran|run|led) (?:an? |the )?(?:team|department|studio|distribution cent(?:er|re)|warehouse|design studio))\b/
const experiments=/新(?:产品|服务|业务|模式|功能).{0,8}(?:试点|验证|实验|试验)|产品创新|体验创新|创新试点|做过.{0,14}试点|第一次试用|做过.{0,12}创新|\b(?:piloted|pilot(?:ing)? (?:an? |the )?(?:new|first)|(?:set up|run|design|evaluate|launch) (?:a |an? initial |a small )?(?:trial|pilot|experiment)|tr(?:ied|ying) new ways|test(?:s|ed|ing)? (?:new |an? |the |our )?(?:ideas?|prototypes?)|innovation|new product discovery)\b/
const consultation=/请教|请一位|(?:想找|请问|找一位).{0,20}(?:做过|用过|试过|负责过).{0,22}(?:同行|设计师|工程师|负责人|主管)|\b(?:talk to|speak (?:to|with)|hear from|ask) (?:an? |the )?(?:(?:[a-z]+ ){0,3}(?:leader|director|operator|principal|head|manager|engineer)|someone who)\b|模拟.{0,10}(?:采访|访谈|聊聊)|(?:聊聊|采访|访谈).{0,10}(?:一位|一名|做过|当过)|找(?:个|名|位|一位).{0,24}(?:负责人|厂长|校长|主管)|\b(?:(?:mock|practice|role[ -]play an?) interview|interview (?:an? |the )?(?:simulated |fictional )?(?:[a-z]+ ){0,3}(?:lead|leader|principal|director|head|manager))\b/
// If a named leader appears only as a counterpart, do not promote
// an applicant, associate or shopper to the expert directory.
const frontlineTarget=/(?:采访|访谈|请教|找|问问)\s*(?:一位|一个|一名|几位|当班的|进店的|当时的)?(?:店员|顾客|导购|消费者|求职者|应聘者|候选人|收件人|快递员|学生|家长)|\b(?:interview(?:ing)?(?: with)?|talk to|speak with|find|hear from|ask|speak to)\s+(?:(?:an?|the|some|our|store|job|college|university|retail|simulated|fictional)\s+){0,4}(?:applicants?|associates?|customers?|shoppers?|candidates?|job seekers?|clerks?|recipients?|drivers?|couriers?|students?)\b/
export function expertIntent(text, inDirectory=false) {
  let rest=text
  const required=[]
  for(const [field,pattern] of exercises){
    if(!pattern.test(rest))continue
    required.push(field)
    rest=rest.replace(pattern,' ')
  }
  rest=rest.replace(marker,' ')
  const method=methods.find(([,pattern])=>pattern.test(rest))?.[0]
  const experiment=experiments.test(rest)
  const manager=leadership.test(rest)
  const requested=consultation.test(rest)&&!frontlineTarget.test(rest)&&(experiment||manager)&&industries.some(([,p])=>p.test(rest))
  const explicit=rest!==text || trackOnly.test(text.trim()) || !!method || requested
  if(!explicit && !inDirectory) return null
  const management=/管理|\bmanagement\b/.test(rest) && !/创新管理|管理创新|\binnovation management\b/.test(rest)
  const innovation=/创新|\binnovation\b/.test(rest)
  const track=requested?(experiment?'innovation':'management'):management===innovation?'all':management?'management':'innovation'
  const sectors=industries.filter(([,pattern])=>pattern.test(rest)).map(([name])=>name)
  if(!explicit && !sectors.length) return null
  const labels=[tracks[track]??'行业专家',...sectors.map(sector=>sector+'专家')]
  const preferred=methods.find(([, ,related])=>related?.test(rest))?.[0]
  if(method||preferred)labels.push(method||preferred)
  const scope={expert:track}
  if(sectors.length===1)scope.industry=sectors[0]
  // An unrecognized specialty (e.g. “量子专家”) must not match every
  // expert simply because their role labels all include the word “专家”.
  const qualifier=sectors.length||method?'':rest
    .replace(/(?:团队|组织|企业|经营|项目|运营)?管理|(?:业务|商业模式|商业|产品|技术)?创新|行业|领域|画像|方向|类型|比如|例如|帮我|我想|我需要|找一位|寻找|找个|一个|一些|一位|擅长|专长|全部|所有|各类|各行各业|(?:\b(?:management|innovation|business|product|organizational|team|and|or|in|for|find|an?|all)\b)/g,' ')
    .replace(/[，。？、,./和与或的类及找\s]+/g,' ').trim()
  function accepts(e){
    if(!e || (track!=='all' && e.track!==track)) return false
    if(required.some(field=>!e[field])) return false
    if(method && e.title!==method) return false
    if(sectors.length) return sectors.includes(e.industry)
    if(!qualifier) return true
    const profile=expertFields(e).join(' ').toLowerCase()
    return qualifier.split(' ').every(word=>profile.includes(word))
  }
  return {labels,scope,accepts,requested,rest:rest.trim()}
}
