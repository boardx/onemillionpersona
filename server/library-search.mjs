// Independent task vectors: only an attached rehearsal contributes a document
// dimension. Never infer a person's scenario from a generic occupation.
const tasks = [
  ['family', '接送孩子的家庭',
    /接(?:送)?(?:孩子|小孩|小朋友|娃|放学)|送娃|(?:孩子|小孩|小朋友|家长|父母|上下学|放学).{0,6}接送|接送.{0,4}(?:家长|父母|上下学)|放学.{0,6}(?:来接|去接|接回|接走)|\bschool (?:pick[ -]?ups?|run)\b|\bpick(?:ing)? up (?:the |my |their )?(?:kids?|children)\b/],
  ['student', '预算有限的学生',
    /学生|在校生|研究生|(?:学期|宿舍|校内|选课).{0,45}(?:教材|二手书|选了门课|材料费)|(?:教材|二手书).{0,40}(?:校内|宿舍|学期)|(?:学期|课件|课程|校园|作业|宿舍|课上|上课|课堂).{0,24}同学|同学.{0,24}(?:学期|课件|课程|校园|作业|宿舍|上课|课堂)|大专生|职校生|(?:念|读|上)(?:大学|大专|本科|研究生)|(?:本科|大学|大专)在读|(?:还在|正在|在读)大[一二三四]|\bstudents?\b/,
    /预算|省点?钱|精打细算|手头紧|生活费|饭钱|钱不够|少花钱|价格敏感|低价|吃土|囊中羞涩|\b(?:budget|afford|cost|saving money|save money|frugal|price[ -]sensitive)\b/],
  ['retail', '零售门店运营',
    /零售|门店|店员|店铺|货架|\b(?:store|shop|retail)\b/,
    /库存|备货|缺货|盘点|理货|补货|有货|现货|\b(?:stock|inventory|restocking)\b/],
  ['delivery', 'Delivery updates',
    /末端配送|最后一公里|(?:送货|物流|配送|到货|快递|送达).{0,8}(?:延迟|延误|晚点|超时|改道|通知|更新)|^deliver(?:y|ies)$|\b(?:last[ -]mile deliver(?:y|ies)|(?:late|delayed|missed) deliver(?:y|ies)|delivery (?:delays?|updates?|alerts?|eta|tracking|time)|rerout(?:e|ing))\b/],
  ['pickup', 'Store pickup',
    /到店自提|门店自提|店内自提|自提(?:商品|订单|缺货)|^pick[ -]?ups?$|\b(?:bopis|click and collect|(?:store|curbside|online|retail) pick[ -]?ups?|pick[ -]?up (?:items?|orders?|counter|in store))\b/],
  ['hiring', 'Interview scheduling',
    /面试.{0,8}(?:安排|排期|排程|改期|改时间|跨时区|调度|取消|预约)|(?:跨时区|安排|改约|预约|协调|调整|取消).{0,8}面试|^hiring$|\b(?:interviews?|hiring panel)\b.{0,32}\b(?:(?:re)?schedul\w*|time zones?|slots?|cancel\w*)\b|\b(?:(?:re)?schedul\w*|cancel\w*)\b.{0,32}\binterviews?\b/],
]

// Some descriptions name neither the task nor a job. Combine separate cues
// for what happened and where, rather than matching a whole question.
const fitProblem=/跟脚|包脚|宽窄|松紧|试了?[一两二三几]双|(?:穿|试)(?:的|过的)(?:这|那)?个?码|挤脚|夹脚|磨脚|偏[大小]|不合脚|[大小换试]了?[半一两二三123]个?[号码]|穿(?:的|多大)号|上脚|(?:想|要|穿|合适|平时|合脚|自己|他|她|您|我)的码/
const delayedTransit=/\b(?:(?:fall(?:s|ing)?|fell|fallen|run(?:s|ning)?|ran|gets?|got|slipped) behind|behind schedule|(?:won't|wouldn't|can't|will not|would not|couldn't|cannot) (?:make it|be here|be there|reach|come|be delivered)|miss(?:es|ed|ing)? (?:the |its )?(?:window|deadline|drop[ -]?off))\b/
const readyNotice=/\b(?:ready[ -](?:e-?mail|text|message|notice|alert|notification)|(?:order|purchase|items?) (?:is |was |were |are )?(?:now )?ready|(?:e-?mail|text|notification|message).{0,30}\bready)\b/
const storeVisit=/\b(?:(?:dr(?:ive|ove|iven)|travel(?:ed)?|got|went|head(?:ed)?|arriv(?:e|ed)|show(?:ed)? up|turn(?:ed)? up) (?:all the way )?(?:to|at|into) (?:the |a |my )?(?:store|shop|counter)|(?:left|leave|returned|went home) empty[ -]handed)\b/
const collectsPurchase=/\b(?:pick(?:ing|ed)? up|collect(?:ing|ed)?|retrieve[ds]?)\s+(?:(?:an?|the|my|your|their|our|some|one|online)\s+){0,3}(?:something|items?|purchases?|goods?|product|things?)\s+(?:(?:that|which|i|we|they|you|she|he|had|have|has|just)\s+){0,4}(?:bought|ordered|purchased)(?: online| via (?:the|an) app)\b/
// Actions and surroundings must both be present. Delivery and pickup
// use separate actors even when they both see an order notification.
const routeAttempt=t=>/\b(?:boxes|package[s]?|parcels?|deliveries|drop[ -]?offs?)\b/.test(t)
  && /\b(?:on (?:their|my|the|our) route|next stop|delivery van|drivers?|couriers?)\b/.test(t)
  && /\b(?:buzzer|entry|locked|access|doorbell|gate|nobody|no one)\b/.test(t)
const wrongDoor=t=>/\b(?:orders?|packages?|parcels?|delivery|box)\b/.test(t)
  && /\b(?:photos?|pictures?|proof of delivery|dropped off)\b/.test(t)
  && /\b(?:porch|neighbou?rs?|wrong door|wrong building|another house|somebody else's|someone else's)\b/.test(t)
const curbHandler=t=>/\b(?:curbside|parking (?:bay|spot|space))\b/.test(t)&&/\b(?:orders?|bags?|items?)\b/.test(t)&&
  /\b(?:checking|check|loading|load|grab(?:bing)?|carrying|bringing|hand(?:ing)? over|handheld)\b/.test(t)
const showsCollectionCode=t=>readyNotice.test(t)&&/\b(?:barcode|bar code|qr code|pickup code|order number)\b/.test(t)
  && /\b(?:store|shop|counter|desk|curbside)\b/.test(t)
function collectionTrip(t) {
  if(showsCollectionCode(t))return true
  if(collectsPurchase.test(t)&&/\b(?:store|shop|counter|pickup|desk|curbside)\b/.test(t))return true
  return readyNotice.test(t)&&storeVisit.test(t)&&/\b(?:orders?|items?|purchase|collect|pick[ -]?up)\b/.test(t)
}
const counterWorker=/\b(?:behind|staff(?:ing|ed)?|run(?:s|ning)?|work(?:s|ed|ing)?(?: (?:at|on|behind))?|cover(?:ed|ing)?) (?:the |our |a )?(?:store |order )?pick[ -]?up (?:counter|desk)\b/
const coordinateAction=/\b(?:handles?|manages?|organizes?|coordinates?|is (?:in charge of|responsible for))\b.{0,30}\b(?:mov(?:e|es|ing)|rebook\w*|(?:re)?schedul\w*|chang\w*|shift\w*|rearrang\w*)\b/
// Evidence of being on shift or arranging for an employer is stronger
// than mentioning the customer or candidate who needed help.
const retailShift=/(?:鞋店|鞋柜|鞋城|专柜|门店|卖场)(?:里|内|里头)?(?:当班|上班|值班|工作|打工|做销售|卖鞋)|(?:替|帮|给)(?:忙|客户|顾客|客人|人家).{0,10}(?:找货|核实|查(?:过|一下|库存|鞋码|尺码))/
const employerScheduling=/\b(?:rebook\w*|(?:re)?schedul\w*|rearrang\w*|mov(?:e|ed|ing)|coordinat\w*)\b.{0,36}\binterviews?\b.{0,16}\b(?:on behalf of|for) (?:our|my|their|the) (?:employer|team|company|organization|hiring team)\b/
const nonHiringInterview=/\b(?:press|media|news|radio|podcast|customer|user|research|exit) interviews?\b/
const dispatchAction=/\b(?:dispatch(?:es|ing|ed)? (?:the )?(?:trucks?|shipments?|orders?|drivers?)|(?:warn(?:s|ed|ing)?|phone[ds]?|call(?:s|ed|ing)?|text(?:s|ed|ing)?) (?:the |our )?(?:recipients?|customers?))\b/

// Directional actions bind the actor to the object, even if the object
// names the other role. A bare calendar, job, message or school cannot
// activate one of these roles without the existing scenario-level evidence.
const outgoingNotice=/\b(?:send|sends|sent|sending|give|gave|gives|giving|pass(?:es|ed|ing)? on)\s+(?:(?:a|the|each|our|their|my|your)\s+)?(?:buyers?|customers?|recipients?|clients?|consignees?)\s+(?:(?:a|an|the|another|early|quick|delay|delivery|updated|new)\s+){0,4}(?:heads[ -]up|notice|notifications?|update|alert|warning|texts?|e-?mail|message|eta)\b/
const applicantAction=/\b(?:(?:appl(?:y|ied|ying)|put in an application) (?:for|to) (?:an? |the |this )?(?:\w+ ){0,3}(?:jobs?|positions?|roles?|internships?)|(?:ask(?:s|ed|ing)?|request(?:s|ed|ing)?) (?:for )?(?:a |an )?(?:new|different|another|later|earlier) (?:job )?interview (?:slot|time|date))\b/
const behalfOfCandidate=/\b(?:mov(?:e|ed|ing)|book\w*|rebook\w*|(?:re)?schedul\w*|arrang\w*|rearrang\w*|chang\w*)\s+(?:(?:an?|the|our|my|their|each|another|some)\s+)?(?:candidate|applicant|job seeker|interviewee)(?:'s|s'?) (?:job |next |panel )?interviews?\b/
const arrangeForPanel=/\b(?:check(?:ed|ing|s)?|compare[ds]?|align(?:ed|ing)?|coordinate[ds]?|match(?:ed|ing)?)\s+(?:the |our |my )?(?:panel|interviewers?|hiring manager|team)(?:'s|s')? (?:calendars?|schedules?|availability)\b/

// A different type of product or interview may only be an analogy. Mark
// these matches so neither the interface nor a downstream API implies a
// first-hand history outside the scope of the synthetic scenario.
const apparel=/[男女童]装|西裤|裤装|试衣|服装店|衣服|裤子|牛仔裤|半身裙|连衣裙|衬衫|外套|上衣|裤腰/
const fitting=/腰围|量体|上身试|选码|尺码表|试衣间|试衣服|试穿|试了.{0,6}(?:裤|裙|衫|衣)|(?:腰|肩|袖|裤腿|领口|衣摆|胸围|裤长).{0,5}(?:紧|松|短|长|勒|宽|窄|大|小)/
const routeReassignment=/\b(?:mov(?:e|ed|ing)|reassign\w*|divert\w*|switch\w*|rerout\w*|transfer\w*|chang\w*)\b.{0,74}\b(?:routes?|drivers?|stops?)\b/
const timeShift=/\b(?:due|coming|arriv\w*|scheduled|expected|moved|rescheduled)\b.{0,38}\b(?:instead of|rather than|now|later|earlier|tomorrow|tonight)\b/
const attendedInterview=/\b(?:did|had|finished|attended|completed|got (?:out of|off|back from)|took part in|sat through)\s+(?:(?:my|their|an?|the|first|second|final|phone|video|online|job|panel|last|virtual)\s+){0,5}interview\b/
const applicationContext=/\b(?:jobs?|appli(?:ed|cation)|employment|recruiters?|hiring|applicants?)\b/
const setUpInterview=/\b(?:set(?:ting)? up|book(?:ed|s|ing)?|arrang(?:e|ed|es|ing)|coordinat(?:e|ed|es|ing))\s+(?:(?:an?|the|one|their|new|first|second|final|job|panel|phone|onsite|video|technical)\s+){0,4}interviews?\b/
const jugglingCalendars=/\b(?:juggl(?:e|ing|ed)|sync(?:ed|ing)?|reconcil(?:e|ed|ing)|align(?:ed|ing)?)\b.{0,34}\b(?:calendars?|schedules?|availability)\b/
const isApplicant=t=>attendedInterview.test(t)&&applicationContext.test(t)
const apparelStaff=/(?:店员|导购|销售员|营业员).{0,32}(?:查|找|核|帮|给|没货|库存|接待)|(?:帮|给|替|为)顾客.{0,12}(?:量|核|找|查|拿|选|配|取)|(?:查|量|选|核|帮|拿).{0,32}(?:导购|店员|营业员)/
const garmentSize=/尺码|码数|合身|[中大小]码|[腰臀胸]围|裤长|断码|缺码|现货/
const digitalMedium=/\b(?:video|meet|zoom|teams|webcam|camera|virtual|online|remote)\b/
const remoteJob=t=>digitalMedium.test(t)&&/\binterview(?:s|ing|ed)?\b/.test(t)&&
  (applicationContext.test(t)||/\b(?:candidates?|recruiting|interviewers?|job seekers?|hiring|interviewees?)\b/.test(t))&&!nonHiringInterview.test(t)
const recruitingHelp=/\b(?:recruiting coordinators?|recruiters?|interviewers?|hiring managers?|panelists?)\b.{0,48}\b(?:support\w*|help\w*|assist\w*|walk\w*|guid\w*|host\w*|rejoin\w*)\b|\b(?:help\w*|walk\w*|assist\w*|guid\w*)\s+(?:(?:the|their|our|a|an|job)\s+){0,3}(?:candidates?|applicants?)\b/
const videoApplicant=/\b(?:interviewing for|applying for|interviewed for|job seekers?|interviewees?|job candidates?|applicants?)\b/
export function extraScenario(topic,t){
  if((topic==='buyer'||topic==='retail')&&apparel.test(t)&&!t.includes('鞋'))return 'apparel'
  if((topic==='applicant'||topic==='hiring')&&remoteJob(t)&&!/(?:reschedul|time zone|invite|calendar)/.test(t))return 'video'
}

// The rehearsal catalogue has no apparel scenarios outside retail.
// Keep general employer searches in the full persona directory.
export function adjacentRetail(text){
  return apparel.test(text)
}
export function taskCaveat(topic,t){
  if((topic==='buyer'||topic==='retail')&&apparel.test(t)&&!t.includes('鞋'))return '合成试衣案例以牛仔裤为例，具体款式和动作需另行核实。'
  if(extraScenario(topic,t)==='video')return 'Fictional video interview. Verify the exact device and issue separately.'
  if(topic==='applicant'&&isApplicant(t))return 'Related case · Covers scheduling. Check whether they attended the interview.'
  if(topic==='delivery'&&routeAttempt(t))return 'Nearby role only · These are dispatch cases. No first-hand doorstep delivery task in this set.'
  if(topic==='receiver'&&wrongDoor(t))return 'Related case · These recipients experienced delays. A delivery to the wrong door needs a separate check.'
  if(topic==='pickup'&&curbHandler(t))return 'Related case · Check who took the bags to the car. These cases cover in-store fulfillment.'
  if(topic==='shopper'&&showsCollectionCode(t))return 'Related case · Pickup notices are covered. Confirm whether the shopper showed a code.'
  if(topic==='student'&&/教材|二手书|材料费/.test(t))return '相近案例涉及学生预算，购买教材或材料的经历需要另外核实。'
  if(topic==='delivery'&&routeReassignment.test(t))return 'Related case · Covers delivery updates. Check who reassigned the route.'
  if(topic==='student'&&/食堂|饭钱|伙食费|餐费/.test(t))return '相近场景 · 案例为学生预算，餐费取舍待核实。'
}

// The same event can be described by either participant. Require both a
// relevant situation and an action or a role. A customer mentioned as the
// object of "who helps customers" does not make this a customer search.
const pairs=[
  {
    service:'retail', participant:'buyer', label:'进店找尺码的顾客',
    situation:t=>apparel.test(t)&&(fitting.test(t)||fitProblem.test(t)||garmentSize.test(t))||/鞋|试穿|导购|店员|门店|\b(?:shoes?|sneakers?|boots?|store clerks?)\b/.test(t)&&
      (fitProblem.test(t)||/尺码|鞋码|码数|几码|别的码|大小|[换断缺半没无]码|我的码|合脚|几双|试穿|试鞋|库存|有货|\b(?:sizes?|fit|stock|try on)\b/.test(t)),
    serviceActions:[retailShift,apparelStaff],
    participantAction:t=>apparel.test(t)&&fitting.test(t),
    serves:/帮(?:忙|顾客|客人|人|客户)?(?:找|查|确认|核对)|为顾客|(?:当|做|任职)(?:过|了|着)?(?:店员|导购|售货员)|(?:到|去|往)(?:后仓|库房|仓库).{0,6}(?:翻|查|拿|找|核)|(?:店员|导购|售货员).{0,12}(?:帮|核对|盘点)|(?:查|核对).{0,12}的(?:店员|导购)|\b(?:clerks?|sales associates?|shop assistants?|store staff|who helps?)\b/,
    experiences:/买鞋|试鞋|试了?[一两二三几]双|试穿|(?:想|要|试着)上脚|(?:自己|平时|我)穿的码|选鞋|挑鞋|逛鞋店|想买|自己的尺码|问店员|问导购|顾客|消费者|买家|\b(?:shoppers?|customers?|buyers?|my size|try on)\b/,
  },
  {
    service:'delivery', participant:'receiver', label:'Package recipients',
    situation:t=>routeAttempt(t)||wrongDoor(t)||/包裹|快递|收件人|收货人|\b(?:packages?|parcels?|orders?|deliver(?:y|ies)|shipments?)\b/.test(t)&&
      (delayedTransit.test(t)||routeReassignment.test(t)||timeShift.test(t)||/晚|延误|延迟|延期|推迟|未到|没到|没来|\b(?:late|delay\w*|overdue|missed|postponed|arriv\w*|expected|heads[ -]up|pushed back|(?:got|received|sent) (?:an? |the )?(?:alert|update|notice))\b/.test(t)),
    serviceActions:[dispatchAction,outgoingNotice],
    serviceAction:routeAttempt, participantAction:wrongDoor,
    serves:/调度员|通知收件人|快递员.{0,8}通知|\b(?:dispatchers?|couriers?|drivers?|(?:letting|let|lets) (?:the |our )?(?:customers?|recipients?) know|(?:alert(?:s|ing|ed)?|inform(?:s|ing|ed)?|notif(?:y|ied|ies|ying)|tell(?:s|ing)?|told) (?:the |our )?(?:customers?|recipients?)|who (?:sends?|handles?|notifies|alerts?))\b/,
    experiences:/收件人|收货人|等快递|等包裹|我的快递|我的包裹|收到.{0,8}通知|\b(?:recipients?|receivers?|customers?|wait(?:ing|ed)? (?:on|for)|expecting|(?:my|our|their|your) (?:package|parcel|order|delivery|shipment)|(?:got|gotten|received) (?:a |an )?(?:delay )?(?:heads[ -]up|notice|text|email|alert)|was notified)\b/,
  },
  {
    service:'pickup', participant:'shopper', label:'Pickup shoppers',
    situation:t=>curbHandler(t)||collectionTrip(t)||counterWorker.test(t)||(/\b(?:orders?|purchases?)\b/.test(t)&&/\bpick(?:ed|ing)? (?:it|them) up\b/.test(t))||
      /\b(?:for pick[ -]?up(?! trucks?)|pick[ -]?up (?:shoppers?|customers?|staff))\b/.test(t)||
      /到店(?:自提|取货)|(?:取货|自提)(?:通知|短信)|进店取货|\b(?:ready[ -]for[ -]pick[ -]?up|pick(?:ed|ing)? up (?:my|their|an?|the|online) (?:online )?orders?|collect(?:ed|ing)? (?:my|their|an?|the) orders?)\b/.test(t),
    serviceActions:[counterWorker], serviceAction:curbHandler,
    participantAction:collectionTrip,
    serves:/帮(?:助)?(?:顾客|客人|客户)|店员.{0,6}(?:帮|协助)|\b(?:who (?:helps?|assists?|supports?)|(?:help|assist)(?:s|ed|ing)? (?:the |our )?(?:shoppers?|customers?)|store associates?|pickup staff|clerks?)\b/,
    experiences:/顾客|购物者|买家|自提人|取货人|收到.{0,8}(?:短信|通知)|我的订单|\b(?:customers?|shoppers|shopper who|my order|their order|ready[ -]for[ -]pick[ -]?up|i (?:went|arrived|showed up))\b/,
  },
  {
    service:'hiring', participant:'applicant', label:'Job applicants',
    situation:t=>isApplicant(t)||remoteJob(t)||(/\binterviews?\b/.test(t)&&applicantAction.test(t))||setUpInterview.test(t)||/面试|\binterviews?\b/.test(t)&&
      (arrangeForPanel.test(t)||/时差|时区|改约|延期|改期|换时间|改时间|约时间|\b(?:move[ds]?|moving|postpone\w*|rebook\w*|time[ -]?zones?|hours? (?:ahead|behind)|time difference|(?:pacific|eastern|central|mountain) time)\b/.test(t)),
    serviceActions:[jugglingCalendars,recruitingHelp,coordinateAction,employerScheduling,behalfOfCandidate,arrangeForPanel],
    participantAction:t=>applicantAction.test(t)||isApplicant(t)||remoteJob(t)&&videoApplicant.test(t),
    serves:/招聘(?:专员|团队|人员)|(?:招聘方|面试官).{0,8}(?:安排|改约)|\b(?:recruiters? (?:who |to )?(?:coordinate|arrange|move|book|schedul\w*|reschedul\w*)|hiring managers?|interview coordinators?|who (?:schedules?|reschedules?))\b/,
    experiences:/求职者|候选人|应聘者|应聘人|面试者|我的面试|参加面试|\b(?:applicants?|candidates?|interviewees?|job[ -]?seekers?|my (?:job )?interview|had to (?:move|reschedule|rebook)|recruiter (?:was|is) .{0,20}(?:ahead|behind))\b/,
  },
]
export const pairedTask=topic=>pairs.some(p=>p.service===topic||p.participant===topic)

// A role is not a research topic by itself. Restrict these nouns to an
// explicit exclusion, or to disambiguating a situation already recognized.
const roles=[
  {names:/零售店员|店员|导购员?|售货员|门店员工|卖鞋的|\b(?:(?:store|retail|shop|pickup) (?:staff|employees?|workers?|associates?)|(?:store )?clerks?|sales associates?|shop assistants?)\b/,topics:['retail','pickup'],occupation:'零售店员'},
  {names:/顾客|消费者|买家|购物者|自提人|取货人|\b(?:shoppers?|buyers?|customers?)\b/,topics:['buyer','shopper']},
  {names:/物流调度员|调度员|快递员|派送员|\b(?:dispatchers?|couriers?|(?:delivery )?drivers?)\b/,topics:['delivery'],occupation:'物流调度员'},
  {names:/收件人|收货人|\b(?:(?:package|parcel) )?(?:recipients?|receivers?)\b/,topics:['receiver']},
  {names:/招聘专员|招聘方|招聘人员|招聘团队|面试官|\b(?:recruiters?|recruiting (?:teams?|coordinators?)|hiring managers?|interview coordinators?)\b/,topics:['hiring'],occupation:'招聘专员'},
  {names:/求职者|候选人|应聘人|应聘者|面试者|\b(?:applicants?|(?:job )?candidates?|interviewees?|job[ -]?seekers?)\b/,topics:['applicant']},
]
export function excludedRole(text) {
  const noun=text.trim().replace(/^(?:the |any |all |所有|全部|的)/,'').replace(/[.?!。？！]+$/,'')
  return roles.find(role=>role.names.exec(noun)?.[0]===noun)
}

function requestedRole(text,pair) {
  for(const {names,topics} of roles){
    const topic=topics.find(t=>t===pair.service||t===pair.participant)
    if(!topic)continue
    const match=names.exec(text)
    if(!match)continue
    const before=text.slice(0,match.index), after=text.slice(match.index+match[0].length)
    // “顾客请店员查” and “店员帮顾客查” both contain the staff action.
    if(/(?:只找|想找|访谈|寻找|只要|的)$/.test(before)&&/^(?:\s*[,，。？！?!]|\s*$)/.test(after))return topic
    if(/^(?:请|让|询问|求助)/.test(after))return topic
    if(/\b(?:only|looking for|find|need|talk to|interview|which)\s+$/.test(before))return topic
    if(/^\s+(?:who|whose|that)\b/.test(after)&&!/\b(?:(?:help|assist|alert)(?:s|ed|ing)?|notif(?:y|ies|ied|ying)|for|by|to)\s+(?:(?:a|an|the|my|our|some|their)\s+)?$/.test(before))return topic
  }
}

export function fieldVector(text) {
  text=text.trim().replace(/[‐‑–—]/g,'-').replace(/[’‘]/g,"'")
  const active=new Map()
  for(const [key,label,...patterns] of tasks)if(patterns.every(re=>re.test(text)))active.set(key,{label})
  const collecting=active.has('pickup')||collectionTrip(text)||counterWorker.test(text)
  for(const pair of pairs) {
    if(!active.has(pair.service)&&!pair.situation(text))continue
    // A notification about a pickup is not itself evidence of a delivery.
    if(pair.service==='delivery'&&collecting&&!active.has('delivery')&&!/\b(?:packages?|parcels?|shipments?|delivery)\b/.test(text))continue
    if(pair.service==='hiring'&&nonHiringInterview.test(text)){
      active.delete(pair.service)
      continue
    }
    const focus=requestedRole(text,pair)
    const serves=focus?focus===pair.service:pair.serves.test(text)||pair.serviceAction?.(text)||pair.serviceActions.some(re=>re.test(text))
    const experiences=focus?focus===pair.participant:pair.experiences.test(text)||pair.participantAction?.(text)
    if(experiences&&!serves) {
      active.delete(pair.service)
      active.set(pair.participant,{label:pair.label,directed:true})
    }else if(serves){
      active.set(pair.service,{label:tasks.find(([key])=>key===pair.service)[1],directed:true})
    }
  }
  const directed=[...active.values()].some(t=>t.directed)
  if(directed)for(const [key,t] of active)if(!t.directed)active.delete(key)
  for(const t of active.values())t.weight=1/Math.sqrt(active.size)
  return active
}

// Break task ties by overlap with the scenario itself. Do not index the
// generated interview answer as evidence of an observed action.
function details(text) {
  const tokens=new Set()
  for(const [word] of text.toLowerCase().matchAll(/[a-z]{3,}|\p{Script=Han}{2,}/gu)) {
    if(/^[a-z]/.test(word)) {
      if(!/^(?:the|and|with|are|who|what|when|after|from|how|for|does|that|have|can|would|could|their|they)$/.test(word))
        tokens.add(word.replace(/s$/, ''))
    } else for(let i=1;i<word.length;i++)tokens.add(word.slice(i-1,i+1))
  }
  return tokens
}
export function detailCosine(text) {
  const query=details(text)
  return ({task,signal,alternative,disconfirm},clue)=>{
    const doc=details([task,signal,alternative,disconfirm,clue||''].join(' '))
    let overlap=0
    for(const token of query)if(doc.has(token))overlap++
    return overlap/Math.sqrt(query.size*doc.size||1)
  }
}

const cityNames = {
  'new york':'纽约','los angeles':'洛杉矶',chicago:'芝加哥',boston:'波士顿','san francisco':'旧金山',seattle:'西雅图',
  'san diego':'圣迭戈',denver:'丹佛',houston:'休斯敦',portland:'波特兰',austin:'奥斯汀',atlanta:'亚特兰大',
  miami:'迈阿密',philadelphia:'费城','washington dc':'华盛顿',washington:'华盛顿',detroit:'底特律',pittsburgh:'匹兹堡',
  'salt lake city':'盐湖城',nashville:'纳什维尔',minneapolis:'明尼阿波利斯',omaha:'奥马哈',tucson:'图森',
  boise:'博伊西',madison:'麦迪逊',cleveland:'克利夫兰',dallas:'达拉斯',tampa:'坦帕',charlotte:'夏洛特',
  phoenix:'凤凰城','kansas city':'堪萨斯城',
}
const cityPattern = new RegExp('\\b(?:'+Object.keys(cityNames).join('|')+')\\b','g')
export const localizeCities = text => text.replace(cityPattern, city => cityNames[city])
