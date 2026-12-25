// Expert reviews use authored cases only. Never quote the prompt, the user's
// context, or earlier answers. A recognised cue selects a bounded task and
// a condition that would disconfirm the recommendation.
const marker = /^(【专家评审】|\[Expert review\])/i
// Each language supplies a label, a management check and its counterexample,
// then an innovation test and its stop condition.
const topics = [
  {
    cue: /备件|采购规格|维修线|零件识别|spare parts?|parts identification|maintenance line/i,
    zh: ['备件识别与采购规格',
      '先让采购和维修人员用同一张样单核对型号、规格和计量单位，列出哪些情况必须人工确认。',
      '同一个编码若对应两种规格，就先处理清单歧义，暂缓自动下单。',
      '选一条线，用旧工单盲测备件推荐。把改装过的设备、模糊铭牌也放进样本。',
      '只要系统给不确定型号推荐了唯一备件，就暂停推广，复核误选和漏选。'],
    en: ['parts identification',
      'Ask purchasing and maintenance to reconcile part codes, specifications and units on one sample order.',
      'Keep a manual check if a code maps to different parts.',
      'Replay old tickets from one line, including retrofits and unreadable labels.',
      'Pause if the tool commits to one part when the model is unclear.'],
  },
  {
    cue: /教案|课堂活动|离线教学|lesson plan|classroom activit/i,
    zh: ['教案交接与断网演练',
      '两位老师各自打开上次共用的教案，核对任务顺序、所需材料和版本。',
      '若断网时拿到的任务卡版本不同，先修正交接。',
      '请两位老师分别用纸卡和离线版完成同一活动，换人再试一次，记录中断和重启。',
      '若只有制作者能顺利完成，先暂停扩班。'],
    en: ['offline lesson plans','Compare dates and materials in both teachers’ copies.',
      'Stop if their task cards are from different releases.',
      'Swap paper and offline copies between teachers. Log restarts.',
      'Pause if only the author can finish the activity.'],
  },
  {
    cue: /样板店|门店推广|促销影响|store rollout|pilot store/i,
    zh: ['新品门店试销',
      '把样板店与普通门店的客流、陈列和促销逐一对齐，按退货后的实际售出数量比较。',
      '如果离开店员推荐就卖不动，先算清推广需要的人手。',
      '选两家客流相近的门店，交替试卖，保持陈列一致，观察取消优惠后的再次购买。',
      '若顾客只在促销期尝试，暂停铺货。'],
    en: ['store rollout','Compare traffic, display, staffing and returns at similar stores.',
      'Pause if sales require one dedicated demonstrator.',
      'Alternate display periods and track repeat purchases without discounts.',
      'Stop if sales vanish when the promotion ends.'],
  },
  {
    cue: /午高峰|后厨|出品|午市|lunch rush|kitchen queue/i,
    zh: ['高峰出品与排队',
      '按班次记录从接单到出品的时长，把返工和其他菜品的等待时间一并记下。',
      '若新品出餐快了却拖慢常规订单，暂停扩量。',
      '先让不同班次用同一份配方独立复做，再选客流接近的两个午市小批量试卖。',
      '若跨班次仍需原开发者现场指导，先不扩大供应。'],
    en: ['lunch rush','Track wait times and remakes for new and existing orders.',
      'Pause if existing orders fall behind.',
      'Have two shifts independently reproduce the recipe before a limited lunch run.',
      'Stop if only the original cook can reproduce it.'],
  },
  {
    cue: /装修变更|图纸标注|翻新变更|drawing revision|renovation change/i,
    zh: ['图纸变更与核价',
      '抽一项已完成的虚构变更，核对批准版本、计量单位和报价单中的增减项。',
      '若同一处改动在不同版本记了两次，暂停按标注直接计费。',
      '同一份样例分别用口头说明和图纸标注交接，核对遗漏、误解和补问次数。',
      '如果标注只减少了补问却增加了漏项，保留复核步骤。'],
    en: ['drawing revisions','Reconcile the approved drawing with the estimate for one mock change.',
      'Stop if two revisions count the same item twice.',
      'Compare verbal instructions and marked drawings using the same example.',
      'Keep review if fewer questions hide more omissions.'],
  },
  {
    cue: /绩效|考核|激励|奖金|部门目标|\b(?:okrs?|kpis?|incentives?|team goals|performance reviews?)\b/i,
    zh: ['跨部门绩效目标',
      '让两个部门对同一批任务分别打分，再从客户收到结果的时点重新算一次。',
      '若两边分数都涨了，客户却等得更久，就暂停按新指标奖励。',
      '先用历史样例试算新指标，让同事寻找能提高分数又不改善交付的做法。',
      '若拆单或提前结案就能加分，暂停推广。'],
    en: ['cross-team incentives',
      'Have each team score the same jobs. Check those scores against delivery to customers.',
      'Pause if scores rise while customers wait longer.',
      'Rescore past cases and try to raise the score without improving delivery.',
      'Stop if splitting one job into two earns a better score.'],
  },
  {
    cue: /变革|决策权|授权|放权|拍板|审批|组织架构|delegat|approval|decision rights|organi[sz]ational change/i,
    zh: ['团队授权',
      '把可撤回的小改动交给项目组决定，遇到共享资源冲突仍交负责人协调。',
      '若等待来自资源短缺，暂停缩减审批，先核对排期。',
      '抽同类小改动试行团队自决，比较等候、返工和撤回的总耗时。',
      '若局部提速却让其他团队重复返工，暂停扩大授权。'],
    en: ['team decision rights',
      'Delegate reversible changes to one team. Escalate shared resource conflicts.',
      'If the wait is for resources, removing approvals may not help.',
      'Trial local decisions on matched tasks. Include waiting, reversals and rework.',
      'Stop if faster decisions cause more rework for other teams.'],
  },
  {
    cue: /设计思维|新品|用户需求|创新项目|产品创新|原型|产品创意|design thinking|new product|product discovery|prototype/i,
    zh: ['新品需求验证',
      '请一线同事还原最近一次临时绕过现有产品的操作，先找谁有权改变那一步。',
      '若关键障碍在审批权限，暂停追加界面功能。',
      '按同一个真实任务画两版纸面原型，观察哪一版能独立做完，再看下次主动选哪版。',
      '若口头偏好没有变成重复使用，暂停全面开发。'],
    en: ['product discovery',
      'Replay a workaround with the frontline user. Find who can change the blocking step.',
      'Pause new interface work if the issue is approval authority.',
      'Try two paper prototypes on one task. Watch which one people choose again unaided.',
      'Pause development if stated preferences do not lead to reuse.'],
  },
  {
    cue: /物流|配送|调度|改道|到站|运输|dispatch|shipment|deliver(?:y|ies)|freight|logistics/i,
    zh: ['配送通知与调度交接',
      '先对齐改道、派单、站点确认三个时间。派单就晚了，先修调度交接。',
      '若站点已及时确认却仍在排队，先查卸货能力。',
      '只有调度信息准确才试自动通知。让系统生成草稿，人工照常通知。',
      '若发错站点或更正更慢，暂停自动发送。'],
    en: ['delivery updates and dispatch handoffs',
      'Fix dispatch handoffs first if route changes reach the next shift late. Check the dock log.',
      'If docks knew in time, check capacity instead.',
      'Pilot automated updates only on confirmed dispatch data. Run drafts alongside manual notices.',
      'Pause if alerts reach the wrong depot or fixes erase time saved.'],
  },
  {
    cue: /跨部门|跨团队|协作|交接|交班|移交|扯皮|handoffs?|handovers?|collaborat|cross[- ](?:team|functional|department)/i,
    zh: ['跨部门协作',
      '发送方标明交付版本和负责人，接收方记录退回原因，核对等待时长。',
      '若版本一致仍频繁退回，暂停加审批，先核对验收要求。',
      '同样的交接任务分别用原流程和一页交接单，比较追问次数。',
      '若追问减少却让填写和等待的总时间变长，暂停推广。'],
    en: ['cross-team handoffs',
      'Ask senders to name a version and owner. Have receivers log rejected work and wait time.',
      'If versions match, check acceptance criteria before adding approvals.',
      'Compare the existing handoff with a one-page brief on matched tasks. Count clarifications.',
      'Stop if writing the brief adds more delay than it saves.'],
  },
  {
    cue: /招聘|候选人|面试|招人|recruit|hiring|candidate/i,
    zh: ['招聘安排',
      '让招聘负责人标记最新时段，核对面试双方收到的版本和确认时间。',
      '若通知一致但双方没有共同空档，暂停增加提醒。',
      '用虚构日历分别试排人工邀约和自选时段，中途插入一次改期。',
      '若改期后仍可选旧时段，暂停开放预约。'],
    en: ['interview scheduling',
      'Have the recruiter compare the last slot offered with the slot each side confirmed.',
      'If calendars never overlap, more reminders will not help.',
      'Compare manual and self-service booking on mock calendars. Withdraw a slot mid-test.',
      'Stop if anyone can still book the withdrawn slot.'],
  },
  {
    cue: /价格|付费|收费|定价|售价|订阅|续费|买单|商业模式|\b(?:pricing|price|pay|renewal|subscriptions?|business model)\b/i,
    zh: ['定价与付费',
      '分别问使用者和付款人上次替代了哪笔开销，核实预算归属与审批时点。',
      '若使用人认可但预算方无法采购，先暂停扩销。',
      '保持功能和试用条件一致，只改报价，记录付费后仍在使用的订单。',
      '若只有试用增加，扣除退款后收入没变，暂停调整价格。'],
    en: ['pricing and purchasing',
      'Ask users and budget owners separately which cost this replaces and who approves it.',
      'Pause if the buyer has no way to approve the purchase.',
      'Hold the trial and features fixed. Vary the quote and count retained paid orders.',
      'Stop if trials rise but receipts after refunds do not.'],
  },
  {
    cue: /会议|纪要|meeting notes?|meeting assistant|transcri/i,
    zh: ['会议纪要',
      '让主持人对照原始决定，逐条核对纪要中的负责人和期限。',
      '若出现未经确认的责任分配，暂停自动分发。',
      '用同一段虚构讨论分别手记和自动整理，计时到待办全部核准。',
      '若纠错抵消了节省的时间，暂停推广。'],
    en: ['meeting notes',
      'Have the chair match each task owner and deadline to the actual decision.',
      'Pause sharing if a task goes to an unconfirmed owner.',
      'Time manual and assisted notes from one mock meeting through final approval.',
      'Stop if corrections cancel the drafting time saved.'],
  },
  {
    cue: /\bAI\b|智能体|助手|大模型|人工智能|自动化|automation|automate|copilot|\bagent\b/i,
    pilotTasks: new Map([
      ['组织变革与团队授权', ['让 AI 把虚构变更单分成可自行决定和需升级两类，项目负责人独立复核。', '若涉及共用资源的改动被当成组内决定，暂停自动分派。']],
      ['跨部门目标与绩效', ['让 AI 汇总模拟订单，再由两组同事按原始订单核查拆单和退款。', '若汇总表只见部门达标却遗漏退货或延误，暂停用于考核。']],
      ['订阅与按次付费策略', ['给 AI 一组虚构的购买记录，请它区分新买家和从订阅转为按次的老用户。', '若用户降档被误报成新增收入，就暂停采用这份分析。']],
      ['设计思维与新品验证', ['给 AI 几段虚构的门店观察记录，要求分开列出店员说的需求与实际做法。', '若助手把口头需求直接当成已验证的购买理由，暂停使用。']],
      ['生产用料比价与复核', ['先让 AI 整理虚构报价，采购只看总价相同、计量不同的两单。', '只要运费或单位换算让报价排名出错，就暂停自动推荐。']],
      ['设备售后备件识别', ['给 AI 两代机型的模拟工单，比较有无铭牌图时列出的备件。', '若助手在机型不明时直接指定了零件，暂停使用。']],
      ['内部工具值班交接', ['让 AI 给接班人拟一份提醒清单，特意放入编号相同的两次故障。', '若被合并的故障无人接手，暂停自动归并。']],
      ['手机应用付费时机试验', ['让 AI 对照两版虚构的导出流程拟试验方案，请同事找出同时改动的变量。', '如果方案把更多免费导出当成付费增长，暂停使用。']],
      ['门店库存跨班核对', ['让 AI 起草库存交接单，加入一件有货却已经预留的商品。', '只要留货被算成可售库存，暂停自动更新。']],
      ['退货原因与商品页试验', ['让 AI 按衣长和肩宽给模拟退货留言分类，店主单独复核含糊的“偏小”。', '如果助手把没写明的原因硬分到某一类，就暂停用它改商品页。']],
      ['年级组共用教案交接', ['让 AI 按日期整理两份同名任务卡，请另一位老师只看清单试着打开定稿。', '若旧稿被当成定稿，暂停自动发布。']],
      ['离线课堂活动试用', ['让 AI 把一段模拟课堂活动改成可打印的纸卡，交给另一位老师试教。', '如果改卡和补写步骤比手工准备更久，就暂停试点。']],
      ['多线路改道交接', ['让 AI 为虚构车次起草改道通知，调度和站点分别核对车次与新时间。', '若站点仍按旧时间排车，暂停自动通知。']],
      ['到站时间自动回填试验', ['请 AI 给同名站点的模拟车次回填时间，再对照手填记录。', '若修正错站的时间多于录入节省的时间，暂停推广。']],
      ['午市排队与后厨协调', ['让 AI 根据一组模拟时间单指出等待最长的环节，前厅和后厨独立复核。', '若助手把等菜误作等位，暂停用它安排人手。']],
      ['跨班次新品配方复现', ['请 AI 把两版新品配方整理成晚班操作卡，交给没参与研发的人试做。', '如果批号和用量错配，暂停发卡。']],
      ['面试改期通知协作', ['用虚构日程让 AI 拟新版改期通知，请协调人核对旧邀请是否明确作废。', '只要新旧时段同时有效，就暂停自动发送。']],
      ['候选人自选时段试验', ['请 AI 用虚构日历安排面试，取消一个时段后再让同事改约。', '若撤销的时段仍能预约，暂停开放自选。']],
      ['住宅翻新变更核价', ['给 AI 一份虚构清单，要求改用抽屉，请报价人复核增减项。', '若只加抽屉费用却漏扣柜门，暂停生成报价。']],
      ['现场图纸局部标注试验', ['请 AI 把模拟现场标注整理成问题单，由办公室同事在总图定位。', '若缺少轴线或版本导致重新找图，暂停替换旧流程。']],
    ]),
    zh: ['AI 助手',
      '由负责人指定一项低风险任务，让 AI 只出草稿，交给原经办人逐项核对。',
      '若关键错误漏检或无人负责复核，暂停使用。',
      '用同一批虚构任务对照人工版和 AI 辅助版，计时到复核通过。',
      '若纠错吃掉了节省的工时，或质量下降，暂停扩大试点。'],
    en: ['AI assistant',
      'Keep the AI in draft mode for one low-risk task. Assign a reviewer for each output.',
      'Pause if a critical error passes review or nobody signs off.',
      'Compare manual and AI drafts on the same mock tasks. Time both through approval.',
      'Stop if fixes erase time saved or quality drops.'],
  },
]
const fallback = {
  zh: ['提议的改动',
    '由业务负责人选一次重复返工的任务，分别记录执行和等待时间。',
    '若瓶颈在下游排队，暂停给上游增加步骤。',
    '让同事用旧方案和简版原型完成同一任务，记录用时与求助次数。',
    '若离开演示者就无法独立完成，暂停推广。'],
  en: ['the proposed change',
    'Ask the process owner to time work and waiting separately on a repeated task.',
    'If the delay is downstream, stop adding steps upstream.',
    'Test a prototype against the current process on the same task. Count requests for help.',
    'Stop if only the demonstrator can finish the task alone.'],
}

const twoWeeks = /两周|二周|2\s*周|14\s*天|\b(?:two|2)[- ]weeks?\b|fortnight/i
function intent(text, follow) {
  if (/问谁|追问谁|找谁|访谈|采访|受访|interview|who (?:else )?(?:to|should we) ask|talk to/i.test(text)) return 'interview'
  if (/谁负责|落地|负责人|分工|实施|执行|责任|who (?:owns|should|will)|accountab|responsibl|implement/i.test(text)) return 'team'
  if (twoWeeks.test(text)) return 'pilot'
  if (/推翻|反证|停止|暂停|叫停|放弃|不成立|disprov|falsif|refute|stop|pause|change your mind|wrong/i.test(text)) return 'stop'
  if (/验证|指标|效果|衡量|检查|证明|证据|对照|verify|test|measur|evidence|metrics?|validat/i.test(text)) return 'proof'
  if (/风险|隐患|问题出在|担心|顾虑|risk|fail|concern/i.test(text)) return 'risk'
  if (/试点|试验|试用|试跑|pilot|trial/i.test(text)) return 'pilot'
  if (/经历|案例|举例|例子|experience|example/i.test(text)) return 'example'
  return follow ? 'proof' : 'initial'
}

export function planExpertReview({ personas, question, context }, history) {
  const first = typeof history[0]?.question === 'string' ? history[0].question.trim() : ''
  const prefix = question.match(marker) || first.match(marker)
  if (!prefix || !personas.some(p => p.expert)) return
  const english = prefix[0].startsWith('[')
  // Field exercises are explicit. A normal review mentioning a pilot keeps its
  // existing topic. Only authored profile material enters the simulated answers.
  const field = english
    ? (/\bpilot evaluation\b/i.test(question+' '+first) ? 'pilot' : null)
    : (/专家甄别|甄别题|甄别访谈/.test(question+first) ? 'screening' : null)
  if (field) {
    const topic = english
      ? ['pilot evidence','Compare the same type of work over similar windows.', '',
         'Check missing outcomes and agree on a stop condition before expanding.', '']
      : ['真人访谈前的经历甄别','先听当事人按时间顺序讲清亲手做的步骤。','',
         '分开记录能核对的事实和未证实的说法，必要时另约直接参与者。','']
    return {english,field,topic,focus:first ? intent(question,true) : 'initial'}
  }
  const prior = marker.test(first) ? history.slice(-3).reverse().map(r => String(r?.question || '').slice(0, 500)) : []
  const texts = [question, ...prior, marker.test(first) ? first.slice(0, 500) : '', context]
  const match = texts.map(text => topics.find(t => t.cue.test(text))).find(Boolean)
  const topic = (match || fallback)[english ? 'en' : 'zh']
  const focus = intent(question.replace(marker, ''), prior.length > 0)
  const fortnight = twoWeeks.test(question)
  return { english, topic, focus, fortnight, generic: !match, pilotTasks: english ? undefined : match?.pilotTasks }
}

// Profile strings are curated, not free-form input. Missing translations must
// never be filled with another persona's experience or a guessed profession.
function participant(person, english) {
  const { expert } = person
  const data = english ? expert?.en : expert
  if (!['management', 'innovation'].includes(expert?.track)) return
  if (!['method', 'limit', 'probe', 'experience', 'title'].every(key => {
    const value = data?.[key]
    return typeof value === 'string' && value.trim().length >= (key === 'probe' || key === 'limit' ? 4 : 1) && value.length <= 140 &&
      (english ? /[a-z]{2}/i.test(value) && !/\p{Script=Han}/u.test(value) : /\p{Script=Han}/u.test(value)) &&
      !/[<>@]|https?:|\d\s*[%％]|(?:\d[- ()]*){7,}|(?:sk-|Bearer\s+|(?:key|token|password|密码|密钥)\s*[:=])/i.test(value)
  })) return
  return data
}

function nonReviewer(person, english) {
  const missing = !!person.expert
  const [answer, concern, followUp] = english ? [
    missing ? 'This profile has no complete English case for review. Its position is unknown.'
      : 'I can only offer an ordinary user perspective. Let me try the task without coaching and show where I need help.',
    missing ? 'Missing case details.' : 'A walkthrough may hide difficulties during independent use.',
    'How did you complete the task last time, and when did you ask for help?',
  ] : [
    missing ? '这个画像缺少完整的中文实务资料，无法推断其专业判断。'
      : '我只能从普通用户的角度试用。让我独立做一遍日常任务，就能看到哪些地方还得找人帮忙。',
    missing ? '实务资料不足。' : '跟着演示操作可能掩盖独立使用的困难。',
    '上次独立完成这件事时，哪些步骤需要别人帮忙？',
  ]
  return { id: person.id, key: missing ? 'missing' : 'user', answer, concern, followUp }
}

function advice({ english, topic, focus, fortnight, pilotTasks }, profile, innovation) {
  const trial = pilotTasks?.get(profile.title)
  const check = trial?.[0] || topic[innovation ? 3 : 1]
  const contrary = trial?.[1] || topic[innovation ? 4 : 2]
  const [pilot, team, interview, proof, stop, risk] = english ? (innovation ? [
    fortnight ? 'Week one, select matched cases. Week two, test one change.' : 'Test one change with one team.',
    'A pilot lead pairs tasks. A second user checks the results without coaching.',
    'Interview a repeat user and someone who abandoned the trial. Replay their last attempt.',
    'Repeat without the designer present. Compare errors and time to completion.',
    'Look for cases where the old method wins even after practice.',
    'A coached demo can hide the real cost of fixing errors.',
  ] : [
    fortnight ? 'Week one, log the baseline. Week two, assign one owner.' : 'Start with one team and a named owner.',
    'A team lead owns rollout. The receiving team checks rework against the prior process.',
    'Interview the sender and receiver separately. Trace the same failed handoff.',
    'Match tasks by difficulty and include time spent waiting for sign-off.',
    'Check whether the original bottleneck survives the new handoff.',
    'Faster work upstream can move the queue to the next team.',
  ]) : (innovation ? [
    fortnight ? '第一周选同等难度的样例，第二周只改一个步骤。' : '先在一个团队试点，每次只改一个步骤。',
    '试点负责人安排对照，换一位没看过演示的同事独立复做，记录求助和返工。',
    '分别访谈继续使用和中途退出的人，请两人重现上次停下来的那一步。',
    '让没参加设计的人独立复做，比较出错次数和完成总时长。',
    '我会主动找练习后仍用旧办法更快的反例，这能推翻试点收益的假设。',
    '我担心有人现场指导，掩盖了独立使用的纠错成本。',
  ] : [
    fortnight ? '第一周记录原流程的耗时和返工，第二周限定一个团队试用。' : '选一个团队，先明确负责人和恢复原流程的条件。',
    '团队负责人安排落地，接收方逐单核对，比较改动前后的返工和等待时间。',
    '分开访谈交付人和接收人，请他们各自还原同一次异常交接，核对说法分歧。',
    '挑难度相近的两批任务，连同等人确认的时间一起比较。',
    '先找足以推翻假设的反证。即使专人接手，原先的瓶颈是否还在？',
    '我担心上游提速只是把排队和复核挪给了下一个人。',
  ])
  const lead = { pilot, team, interview, proof, stop, risk, example: profile.experience }[focus]
  const lines = focus === 'stop' || focus === 'risk' ? [lead, contrary]
    : focus === 'initial' || focus === 'pilot' ? [lead, check, contrary] : [lead, check]
  const join = (...pieces) => pieces.filter(Boolean).join(english ? ' ' : '')
  if (trial) {
    if (focus === 'team' || focus === 'proof') return join(lead, profile.method, contrary)
    if (focus === 'interview') return join(lead, '我会从这件事问起。', profile.experience)
    return join(...lines)
  }
  const reference = english ? 'I would adapt a test from my field.' : '可参考我在“' + profile.title + '”里的做法。'
  const full = join(...lines, reference, profile.method)
  if (full.length <= 360) return full
  const short = join(...lines, profile.method)
  return short.length <= 360 ? short : join(lead, check, contrary)
}

export function expertAnswer(person, plan) {
  const profile = participant(person, plan.english)
  if (!profile) return nonReviewer(person, plan.english)
  if (plan.field) {
    const facts = person.expert[plan.field]
    if (!facts) {
      const missing = nonReviewer(person,plan.english)
      missing.answer = plan.english ? 'There is no pilot exercise for this profile. Ask a participant who handled the actual trial.'
        : '这份画像没有对应的甄别案例，无法还原本人经历。请另找直接参与者核实。'
      missing.concern = plan.english ? 'Pilot evidence is missing.' : '缺少可核对的甄别案例。'
      return missing
    }
    const follow = plan.english
      ? {stop:facts.reject,risk:facts.reject,interview:facts.question,proof:facts.evidence,team:profile.method,pilot:profile.method}
      : {stop:'不符合这项经历的情况是，'+facts.reject,risk:'还需要排除这种情况。'+facts.reject,
         interview:'可以追问当事人。'+facts.question,proof:'我会核对这条线索。'+facts.evidence,team:profile.method,pilot:profile.method}
    return {id:person.id,key:person.expert.track,answer:follow[plan.focus] || facts.answer,
      concern:facts.reject,followUp:facts.question,fieldProof:facts.evidence}
  }
  const innovation = person.expert.track === 'innovation'
  return {
    id: person.id, key: person.expert.track,
    answer: advice(plan, profile, innovation),
    concern: profile.limit, followUp: profile.probe,
  }
}

export function expertReport({ english, topic, generic, field }, records) {
  const labels = english
    ? { management: 'Team ownership and handoffs', innovation: 'Pilot design and counterexamples', user: 'Ordinary user perspective', missing: 'Missing case details' }
    : { management: '管理分工与交接', innovation: '创新试点与反证', user: '普通用户视角', missing: '资料不足' }
  const themes = Object.keys(labels).flatMap(key => {
    const rows = records.filter(r => key === r.key)
    return rows.length ? [{
      label: labels[key], count: rows.length, ids: rows.map(r => r.id),
      detail: [...new Set(rows.map(r => r.concern))].slice(0, 2).join(english ? ' ' : ''),
    }] : []
  })
  const count = records.filter(r => r.key === 'management' || r.key === 'innovation').length
  const actions = []
  if(field) for(const record of records) if(record.fieldProof) actions.push(record.fieldProof)
  if (records.some(r => r.key === 'management')) actions.push(topic[1])
  if (records.some(r => r.key === 'innovation')) actions.push(topic[3])
  actions.push(english
    ? 'Ask a real participant for the last case that contradicted the proposal. Agree on a stop condition before expanding.'
    : '请真人回忆一次与预期相反的经历，核对当时的做法和结果，试点前写下暂停条件。')
  const summary = english
    ? 'Expert review of ' + topic[0] + '. We could simulate specialist input for ' + count + ' of ' + records.length + ' synthetic profiles. Check the assumptions against the current process.'
    : '围绕“' + topic[0] + '”，本轮 ' + records.length + ' 个合成画像中有 ' + count + ' 个可提供专家模拟视角。请对照现有流程核实验收标准和暂停条件。'
  const limitations = english ? [
    'Local rules generate synthetic hypotheses from fictional cases. This exercise cannot replace interviews or advice from real experts.',
    'A method from another industry may not transfer. Verify it with actual participants before any decision.',
  ] : [
    '本轮用本地规则模拟合成画像的实务视角。内容仅供提出假设，不能当作真人访谈或真实专家意见。',
    '跨行业的做法未必适用，须向实际参与者核实。画像计数不能推算市场需求或收入。',
  ]
  if (generic) limitations.push(english
    ? 'No specific task matched. This review uses a general process comparison.'
    : '未匹配具体任务，本轮按通用流程做对照推演。')
  const responses = records.map(({ id, answer, concern, followUp }) => ({ id, answer, concern, followUp }))
  return { mode: 'local', summary, responses, themes, actions, limitations }
}
