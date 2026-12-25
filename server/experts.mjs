import { screeningById } from '../public/cn/screen/cases.js'
import { pilotById } from '../public/us/pilot/cases.js'

// 以下均为虚构实务视角。专长描述任务，不为人物虚构职级、认证或业绩。
const industries = {
  '制造业': 'Manufacturing',
  '软件与互联网': 'Software and internet',
  '零售与电商': 'Retail and e-commerce',
  '教育': 'Education',
  '物流与供应链': 'Logistics and supply chain',
  '餐饮与服务': 'Food and hospitality',
  '人力资源': 'Human resources',
  '建筑与设计': 'Architecture and design',
}

const cases = new Map()
function perspective(industry, [title, experience, method, probe, limit]) {
  return { industry, title, experience, method, probe, limit }
}

function define(id, age, occupation, track, industry, zh, en) {
  const expert = { track, ...perspective(industry, zh) }
  if (en) expert.en = perspective(industries[industry], en)
  cases.set(id, { age, occupation, expert })
}

// 中国。每个行业分别提供一次协作决策和一次小范围试验。
define('CN-0052', 40, '采购专员', 'management', '制造业', [
  '生产用料比价与复核',
  '我给车间比价时，一家按箱报螺钉，另一家按千枚报，采购和仓库算出的最低价不同。',
  '让采购列出每箱枚数和运费，仓库按到货单独立换算每千枚成本，标出排名反转的报价。',
  '上次两份报价排出了不同顺序，谁查了哪张单据才定下来？',
  '如果螺钉规格还没对齐，统一计量单位也不能决定买哪家。',
])
define('CN-0113', 41, '维修技师', 'innovation', '制造业', [
  '设备售后备件识别',
  '我上门修包装机，报修单只写了卡纸，同系列两代机器却用不同滚轮。',
  '拿同批模拟工单，分别只看文字和加看铭牌局部图选备件，对照零件表数错选次数和补问次数。',
  '上次带错备件时，出发前的工单缺了哪条信息？',
  '如果设备改装后仍用旧铭牌，照片不能替代现场核对。',
])
define('CN-0196', 36, '软件工程师', 'management', '软件与互联网', [
  '内部工具值班交接',
  '我维护的内部工具一次同步失败会连发多条提醒，换班时两个人可能在查同一件事。',
  '按同步任务编号归并提醒，让接班人标明谁在处理、何时复查，回看重复排查和无人接手的次数。',
  '上次交班后，有哪条提醒被两人同时接手或没人接手？',
  '如果不同故障共用任务编号，合并提醒会藏掉第二个故障。',
])
define('CN-0035', 49, '独立开发者', 'innovation', '软件与互联网', [
  '手机应用付费时机试验',
  '我的手机应用在第一次导出前提示升级，光看下载量分不清用户是不会导出还是嫌贵。',
  '把新用户随机分成两组，保持价格一致，分别在导出前和首次导出后展示升级选项，比较完成导出和实际付费的比例。',
  '上次你试用这类应用时，看到付费提示后做了什么？',
  '如果只是免费导出增加，付费人数占比没变，就不能据此提高收入预期。',
])
define('CN-0089', 33, '零售店员', 'management', '零售与电商', [
  '门店库存跨班核对',
  '我接待到店取货的顾客时，线上显示有货，上一班却把最后一件移到了留货区。',
  '挑出当天找不到的款号，交班人登记留货位置，接班人按款号实点，再对照线上可售数和白跑的取货单。',
  '上次线上有货、货架却空着时，最后在哪里找到那件商品？',
  '如果差异来自线上库存延迟，多填一张交班表也挡不住超卖。',
])
define('CN-0083', 40, '电商店主', 'innovation', '零售与电商', [
  '退货原因与商品页试验',
  '我独自经营网店，客服消息里的「偏小」有时指衣长，有时指肩宽，直接换供应商成本很高。',
  '按订单款号拆分退货原因，同批货随机展示普通尺码表或加肩宽示意图的版本，比较退货期满后的留存订单占比。',
  '上次退回一件尺寸不合的衣服时，你下单前看过哪些尺寸？',
  '如果新版页面同时劝退了大量买家，退货率降低也可能让最终成交更少。',
])
define('CN-0185', 44, '小学教师', 'management', '教育', [
  '年级组共用教案交接',
  '我和同年级老师合备课堂活动，教室电脑有时打开的是上次下载的旧任务卡。',
  '每次只指定一人发布，按主题标明日期和页数，请另一位老师在教室试开，记下找错版本和临场重排的次数。',
  '上次开课前发现任务卡不对，你怎样判断哪份才是定稿？',
  '如果同一份定稿只在某台电脑错位，先查显示兼容性，改发布人无济于事。',
])
define('CN-0054', 33, '小学教师', 'innovation', '教育', [
  '离线课堂活动试用',
  '我在家做好的配对游戏到了教室会丢动画，想知道一套可打印的卡片能否替代投屏。',
  '请同事用同一组虚构词条轮流试教投屏版和纸卡版，分别记下准备时间、漏掉的步骤和收拾时间。',
  '上次课堂活动无法按计划展示时，你临时改了哪一步？',
  '如果纸卡省下的开机时间全花在分发和回收上，就没有缩短准备过程。',
])
define('CN-0344', 48, '物流调度员', 'management', '物流与供应链', [
  '多线路改道交接',
  '我盯着几条配送线，临时绕行后调度表改了，到站同事还按原时间排卸货位。',
  '让当班调度以车次登记新到达时间，站点回填确认时间，对照实际进站记录查晚通知和空等的车位。',
  '上次车辆绕行后，哪个站点最晚知道新时间，当时从哪里得知？',
  '如果通知及时但卸货位已被占满，再催一次确认也不会减少排队。',
])
define('CN-0700', 54, '物流调度员', 'innovation', '物流与供应链', [
  '到站时间自动回填试验',
  '临时改道时，我得把同一车次的新时间抄进三张表，表里的站点简称还不一样。',
  '用虚构车次并行试跑手填和自动回填，把同名站点与追加停靠放进样本，逐站核对错填数和修正耗时。',
  '最近一次改道后，你在哪张表上又改了一遍时间，为什么？',
  '如果节省的录入时间少于纠正错站的时间，就不宜扩大自动回填范围。',
])
define('CN-0038', 52, '餐厅经营者', 'management', '餐饮与服务', [
  '午市排队与后厨协调',
  '午市门口排队时，我要判断该加一名带位员，还是先解决后厨积单。',
  '按同样桌型记录取号、入座、下单和第一道菜上桌的时间，分别看空桌等人和客人等菜各占多久。',
  '上个午市排队最长时，有几张空桌，前厅当时在等什么？',
  '如果大部分等待发生在下单后，加带位员可能只会把队伍搬到餐桌前。',
])
define('CN-0037', 37, '咖啡师', 'innovation', '餐饮与服务', [
  '跨班次新品配方复现',
  '我在早班试出一款新饮品，晚班沿用同名配方，却可能拿到前一批糖浆的用量。',
  '给两版配方编不同批号，请早晚班各自照卡试做，盲尝后核对配方版本、出杯耗时和剩料。',
  '上次复做新品味道不同时，你从试做记录里查到了什么？',
  '如果只有原作者能稳定复做，单次盲尝胜出也不足以支持全时段上架。',
])
define('CN-0030', 33, '招聘专员', 'management', '人力资源', [
  '面试改期通知协作',
  '我协调多人面试，临时换面试官后，旧日历邀请和群消息可能还指向两个时间。',
  '指定一人撤回旧邀请并发出新版，另一人只查未确认名单，对照日历版本找出漏通知和重复催问。',
  '上次面试临时改期，谁最后收到消息，你怎么知道对方收到了？',
  '如果面试官始终没有共同空档，统一通知人也缩短不了排期。',
])
define('CN-0031', 51, '招聘专员', 'innovation', '人力资源', [
  '候选人自选时段试验',
  '我每天协调面试，想试试候选人自选时间能否减少来回确认，又不让改期更麻烦。',
  '拿同一组虚构日历，分别用人工邀约和自选链接排面试，中途撤掉一个时段，记录重约用时和冲突数。',
  '上次你选好面试时间后又要改期，实际经过了哪些步骤？',
  '如果自选页面还展示已撤销的时段，首次约得快也可能增加重约工作。',
])
define('CN-0071', 39, '装修承包商', 'management', '建筑与设计', [
  '住宅翻新变更核价',
  '我带小团队做翻新，业主把柜门换成抽屉，木工报了新增费，却没人扣掉原柜门的费用。',
  '让工种负责人把新增项和取消项成对写进变更单，报价人对照原清单核净差额，再看结算时还有几项争议。',
  '上次临时改做法，谁核对了哪些原报价项目应该扣掉？',
  '如果原报价只有一个总数，变更单本身推不出单项扣款。',
])
define('CN-0209', 32, '建筑设计师', 'innovation', '建筑与设计', [
  '现场图纸局部标注试验',
  '我在工地用手机打开整套图纸很慢，想试试按楼层预存局部图能否加快问题回传。',
  '让同事用完整图和带版本号的局部图分别标出同一组模拟问题，计时到办公室能在总图准确定位为止。',
  '上次从现场发回一处标注，同事靠什么找到了总图上的位置？',
  '如果局部图丢了轴线或版本，手机打开更快也补不回办公室重新定位的时间。',
])

// 美国。中英两版对应同一个决策、证据和反例。
define('US-0243', 48, '物流调度员', 'management', '物流与供应链', [
  '配送时间交接与责任分工',
  '我调度多条配送线路，司机和仓库都可能改到站时间，但接班人不知道以哪次更新为准。',
  '每趟车只指定一名调度员发布新时间。对照两次交班前后的发布时间、仓库确认时间和误排的卸货位。',
  '上次两份到站时间不一致时，谁决定了仓库采用哪一份？',
  '如果司机传来的时间本来就不准，明确发布人也不会让到站预测更准。',
], [
  'Dispatch handoffs and ownership',
  'I coordinate several routes. Drivers and depots both change arrival times, so the next shift sees conflicting updates.',
  'Assign one dispatcher per route to post updates. Compare depot acknowledgment times and missed dock slots across shifts.',
  'The last time two arrival estimates disagreed, who decided which one the depot used?',
  'A single owner cannot improve an inaccurate estimate from the driver.',
])
define('US-0299', 36, '物流调度员', 'innovation', '物流与供应链', [
  '改道自动通知试验',
  '我改派车辆时得更新好几张表，想试试在到达时间变化时自动发通知，避免站点收到一串旧时间。',
  '用虚构改道记录回放人工通知和自动通知，统计发错站点、重复通知以及错过卸货时段的次数。',
  '上次收到的改道通知里，哪一条改变了你的安排？',
  '如果自动通知发得更早却让更多人按过期时间排车，就先保留人工确认。',
], [
  'Automated delivery alerts',
  'I update multiple sheets after a reroute. I want to test alerts without flooding a depot with outdated arrival times.',
  'Replay mock detours with manual and automated alerts. Count wrong recipients, duplicate alerts and missed dock slots.',
  'On the last reroute, which update, if any, changed your plans?',
  'Keep manual review if faster alerts cause more people to act on stale estimates.',
])
define('US-0066', 40, '采购专员', 'management', '制造业', [
  '制造采购与批量成本核算',
  '我比对工厂的包装材料报价，有的按卷卖，有的按裁好的一片卖，采购和生产各有偏好的供应商。',
  '和生产同事按同一批成品核算整卷起订量、裁切损耗及可用片数，对照每批总支出选供货方案。',
  '上次你们换算包装成本时，哪笔费用改变了供应商排名？',
  '如果剩下的半卷下批还能用，把它全算作损耗会低估整卷方案。',
], [
  'Manufacturing lot costs',
  'I compare packaging quotes by the roll and by the cut sheet. Purchasing and production favor different vendors.',
  'Price one production batch with the line team. Compare minimum order sizes, cutting waste and usable sheets per batch.',
  'Which cost, if any, changed the vendor ranking in your last packaging quote review?',
  'Charging a whole roll to one batch overstates costs if the next batch can use the remainder.',
])
define('US-0235', 53, '维修技师', 'innovation', '制造业', [
  '工厂设备备件包试验',
  '我去车间检修设备时，有时得为一个漏带的接头再跑一趟，但把所有备件带齐又很占地方。',
  '按设备系列重演模拟工单，比较通用工具包和按机型配好的备件包，记下缺件返程和多带零件的数量。',
  '上次为了一件零件折返时，出发前你是怎么选备件的？',
  '如果按机型配包只增加了负重却没减少折返，就先不推广。',
], [
  'Factory service kit trials',
  'On factory service calls I sometimes need a second trip for a missing fitting, but carrying every spare takes space.',
  'Replay mock service calls with standard and model-specific kits. Count return trips and unused parts in each kit.',
  'On your last trip back for a part, how had you picked the spares to bring?',
  'Skip the new kits if they add weight without cutting return trips.',
])
define('US-0166', 42, '软件工程师', 'management', '软件与互联网', [
  '工程团队轮值分工',
  '我和同事维护内部工具，零碎提醒打断所有人，团队在考虑是否轮流安排一人集中处理。',
  '在工作量相近的班次轮换全员响应与专人值班，比较首次响应时间、被打断的人数和积压工单。',
  '上次提醒打断工作时，谁放下了手头的事，谁最后解决了问题？',
  '如果值班人每次都得再找原作者，少发几条提醒也没有消除中断。',
], [
  'Engineering support rotations',
  'Our internal tool alerts interrupt the whole team. We are considering a rotating first responder.',
  'Alternate shared coverage and a designated responder on similar shifts. Compare response time, interruptions and backlog.',
  'On the last alert, who stopped work and who ultimately resolved it?',
  'A rotation still interrupts the team if the responder has to call the original developer every time.',
])
define('US-0071', 36, '独立开发者', 'innovation', '软件与互联网', [
  '应用首次使用路径试验',
  '我独立维护的手机应用有下载却少有人完成首个项目，想验证给一份样例能否帮助上手。',
  '让新用户随机从空白页或示例项目开始，比较两组独立完成第二个项目并付费的人数占比。',
  '上次尝试新应用，你在什么地方离开了示例，开始做自己的东西？',
  '如果更多人看完示例却没有独立做项目，不能把教程完成率当成付费需求。',
], [
  'First-use product experiments',
  'People download my app but rarely finish a first project. I want to test a sample project as a starting point.',
  'Randomly start users with a blank page or a sample. Compare the share who finish their own second project and pay.',
  'The last time you tried a new app, when did you leave the example and start your own work?',
  'Finishing a demo says little about paid demand if people never make a project of their own.',
])
define('US-0048', 40, '零售店员', 'management', '零售与电商', [
  '门店自提订单分工',
  '我既要接待顾客又要理货，遇到自提订单缺货时，前台和仓库经常重复找同一件商品。',
  '轮流试用自由找货和按区域分工，比较同类订单从接单到备好的时间，另记重复查找和漏找的件数。',
  '最近一次自提单缺货时，谁查了哪个位置，下一位同事怎么知道的？',
  '如果缺货源于进货数量录错，按区域找货再快也无法兑现订单。',
], [
  'Store pickup coordination',
  'I help shoppers and restock shelves. The desk and stockroom sometimes search for the same missing pickup item.',
  'Alternate open searches with assigned zones. Compare pickup times, duplicate searches and missed items on similar orders.',
  'On the last missing pickup order, who checked each location and how did the next person know?',
  'Zone assignments cannot fill an order if the store entered the wrong delivery quantity.',
])
define('US-0067', 49, '电商店主', 'innovation', '零售与电商', [
  '商品套装展示试验',
  '我独自经营网店，退货消息里有人以为展示图里的支架随商品附送，想试试拆开拍摄。',
  '同价随机展示场景图或包装清单图，按款号比较误购退货次数和每百次浏览最终保留的订单数。',
  '上次你拆开包裹时，实物跟你看图时预期的有什么差别？',
  '如果清单图减少了误购却丢掉更多有效订单，先别替换全部主图。',
], [
  'Product bundle photography',
  'I run a small online shop. Some returns mention a display stand that shoppers assumed came with the item.',
  'Randomize lifestyle and box-contents photos at one price. Compare mistaken returns and kept orders per 100 views by item.',
  'When you opened your last order, what differed from what you expected in the photo?',
  'Hold off on a rollout if the new photo cuts mistaken returns but loses even more completed sales.',
])
define('US-0031', 49, '小学教师', 'management', '教育', [
  '代课材料交接',
  '我准备课堂活动时，代课老师有时能打开课件，却找不到要分给各组的材料。',
  '请不熟悉教案的同事分别用主题文件夹和按上课顺序整理的清单模拟备课，记录找材料耗时和漏项。',
  '上次你临时代课，从接到教案到第一项活动开始，在哪里停了下来？',
  '如果代课老师没有文件权限，重排清单解决不了访问问题。',
], [
  'Substitute teacher handoffs',
  'I prepare classroom activities. A substitute may open the slides but still miss the handouts for each group.',
  'Ask colleagues to prep a mock lesson from topic folders or a lesson-order checklist. Compare search time and missing items.',
  'The last time you covered a class, where did you pause between getting the plan and starting the activity?',
  'A better checklist cannot grant access to a folder the substitute lacks permission to open.',
])
define('US-0050', 36, '小学教师', 'innovation', '教育', [
  '互动教具原型试教',
  '我在设计课堂小游戏，想知道让同事拖动屏幕上的图形，会不会比用磁贴更容易讲清规则。',
  '请教师轮换试教屏幕和磁贴两个原型，使用同一组图形，核对讲解次数、误放和重新摆放时间。',
  '上次示范这种活动时，哪一步需要再解释一次？',
  '如果试教只涉及熟悉规则的教师，操作流畅不能证明学生也能理解。',
], [
  'Classroom activity prototypes',
  'I design classroom games and want to compare dragging shapes on a screen with moving magnets on a board.',
  'Have teachers try both prototypes with the same shapes. Log repeated instructions, placement errors and reset time.',
  'The last time you demonstrated this activity, what did you need to explain again?',
  'A smooth rehearsal by teachers who know the rules does not establish that students will understand them.',
])

define('US-0022', 38, '餐厅经营者', 'management', '餐饮与服务', [
  '堂食与外带排班',
  '我经营餐厅，午市外带单插进堂食出餐队列，前厅想安排一人专管取餐。',
  '在订单结构相近的午市轮换专人取餐和全员兼顾，比较外带错拿、堂食等餐时间和总工时。',
  '上次外带订单集中到达时，前厅临时调整了谁的工作？',
  '如果外带提速却让堂食客等得更久，不能只按取餐速度排班。',
], [
  'Dine-in and pickup staffing',
  'I run a restaurant where lunch pickup orders compete with dine-in service. The team wants a dedicated pickup person.',
  'Rotate dedicated and shared pickup coverage on similar lunch shifts. Compare order mix-ups, table waits and total hours.',
  'During the last pickup rush, whose duties changed on the floor?',
  'Do not staff by pickup speed alone if faster handoffs mean longer waits at the tables.',
])
define('US-0196', 44, '咖啡师', 'innovation', '餐饮与服务', [
  '季节饮品小批量试卖',
  '我轮值早晚班试做季节饮品，希望分清顾客喜欢的是新配方还是试饮免费的机会。',
  '相近班次轮换两个小批量配方，统一售价和试饮量，分批记录试饮后购买的比例、剩料和出杯时间。',
  '你上次试饮后点了什么，是什么让你做了那个选择？',
  '如果只有免费试饮更受欢迎，付费购买却没增加，就别据此扩大备料。',
], [
  'Seasonal drink pilots',
  'I test seasonal drinks across shifts and want to separate interest in a recipe from interest in a free sample.',
  'Rotate two small batches at the same price and sample size. Track paid orders per sample, leftovers and prep time.',
  'What did you order after your last tasting, and what shaped that choice?',
  'More free samples without more paid orders would not justify a larger batch.',
])
define('US-0078', 34, '招聘专员', 'management', '人力资源', [
  '面试小组时间分配',
  '我给不同岗位约面试，两个招聘组常同时要求同一位面试官参加最后一轮。',
  '试行各组预留时段、临近面试释放空档的办法，按组对照候选人等待天数、空置时段和取消次数。',
  '上一次两个团队争用同一个面试时段时，谁按什么规则做了取舍？',
  '如果一个组长期空置时段而另一个组排长队，平均等待时间会掩盖分配问题。',
], [
  'Interview panel capacity',
  'I schedule interviews for teams that often need the same person on their final panels.',
  'Reserve slots per team and release unused ones before interviews. Compare wait days, idle slots and cancellations by team.',
  'The last time two teams needed one interview slot, who decided and what rule did they use?',
  'Average wait time can hide a queue on one team while another leaves slots unused.',
])
define('US-0140', 33, '招聘专员', 'innovation', '人力资源', [
  '跨时区邀约原型',
  '我改动线上面试时间后，候选人和面试官读到的时区标签不同，想试试双时区邀请。',
  '用虚构日历对照单时区和双时区邀请，让同事各自填入本地开始时间，核对误读和追问次数。',
  '上次收到异地面试邀请时，你是怎么核对本地开始时间的？',
  '如果两行时间让收件人更容易选错日期，就保留单时区显示。',
], [
  'Time zone invitation prototypes',
  'I reschedule remote interviews and want to test invitations showing both the interviewer and candidate time zones.',
  'Show mock invites in one or two zones. Ask colleagues to enter their local start time and compare errors and questions.',
  'How did you check the local start time on your last out-of-town interview invitation?',
  'Keep a single local time if two lines make people choose the wrong date more often.',
])
define('US-0002', 43, '装修承包商', 'management', '建筑与设计', [
  '翻新项目工种衔接',
  '我带小团队翻新住宅，上道工序延期时，下一组到了现场才知道要改期，额外出工费容易引发争议。',
  '请交工方记录实际完成时间，由接手方确认后排班，对照临时改期、白跑次数和额外出工费。',
  '上次前一道工序延期时，谁通知了接手的师傅，费用是怎么核定的？',
  '如果延误来自材料未到，要求两组人多做一次确认也不会让现场提前开工。',
], [
  'Remodeling crew handoffs',
  'I run a small remodeling crew. A delay can trigger a wasted trip and a dispute over who pays for it.',
  'Log completion and ask the next crew to confirm before dispatch. Compare late changes, wasted trips and extra charges.',
  'When the last job ran late, who contacted the next crew and how were extra charges settled?',
  'An extra signoff cannot bring the start date forward when materials have yet to arrive.',
])
define('US-0096', 47, '建筑设计师', 'innovation', '建筑与设计', [
  '图纸修订对照原型',
  '我在现场核图时，手机上来回切换两张大图很慢，想试用只标出变化位置的叠图。',
  '让同事用并排图和叠图查找模拟修订，计时并记录漏看的变化和误报，另算制作叠图的工时。',
  '上次现场核对两版图纸时，哪一处改动花了你最多时间？',
  '如果两版图的基准点不同，叠图可能让没改过的线条看起来也移了位。',
], [
  'Drawing revision overlays',
  'On site I switch between large drawings on my phone. I want to test an overlay that highlights revisions.',
  'Compare side-by-side plans and overlays on mock revisions. Log missed edits, false alarms, search time and setup time.',
  'On your last site visit, which revision took the most time to confirm?',
  'Different reference points can make unchanged lines appear to move on an overlay.',
])

// 用两组同业案例讨论团队决策权、绩效目标、商业模式与新品探索。
define('CN-0061', 53, '项目经理', 'management', '软件与互联网', [
  '组织变革与团队授权',
  '我协调产品和研发交付，每周催进度时发现小改动也在排队等负责人拍板，团队想下放决定权。',
  '把决定按影响范围和能否撤回分类，只给项目组授权可撤回的局部改动，写明升级条件，用决策等待时间和事后返工对照原流程。',
  '上次团队等人拍板时，谁掌握了必要信息，谁承担了决定的后果？',
  '如果等待集中在跨部门资源冲突，单给项目组授权不会解除依赖，还可能让两个团队重复承诺。',
])
define('CN-0033', 54, '数据分析师', 'management', '零售与电商', [
  '跨部门目标与绩效',
  '我给零售团队做经营分析，销售看下单额，售后看结单速度，两边达标仍可能留下大批重复退货。',
  '请两个部门拿同批订单重算退货期后的净成交额，另看重复投诉和处理工时，找出按原指标奖励却损害整体结果的决策。',
  '上次两个部门都完成目标后，从哪些订单能看出顾客的问题是否真的解决了？',
  '如果不同品类的退货周期不同，未满观察期的业绩不能拿来跨组排名。',
])
define('CN-0092', 52, '独立开发者', 'innovation', '软件与互联网', [
  '订阅与按次付费策略',
  '我维护的手机应用有些人只在月底集中使用，想知道改卖次数包能否留住不愿持续订阅的人。',
  '按使用频率分组，在组内比较月订阅和次数包的实际选择与再次购买，扣除退款和服务成本后再看每位试用者带来的收入。',
  '上次你为一项偶尔用的功能付费时，比较了哪些买法，后来又用过几次？',
  '如果老订户只是换成更便宜的次数包，新增订单不一定带来更多净收入。',
])
define('CN-0162', 49, '客户经理', 'innovation', '零售与电商', [
  '设计思维与新品验证',
  '我走访零售客户时，店主说想要更多报表，现场补货却要反复拍货架、抄款号和打电话。',
  '先请店主重演最近一次补货，再让对方用报表和一张可勾选的补货单完成同一任务。比较漏项、耗时和下次主动选用哪一版。',
  '上次补货时，你从发现空货架到发出订单，中间做了什么？',
  '如果换成补货单仍得等供应商确认库存，先验证缺的是否是供货信息，别急着开发新界面。',
])
define('US-0061', 55, '项目经理', 'management', '软件与互联网', [
  '组织变革与团队授权',
  '我协调几个软件团队交付，共用一份审批清单，团队想让项目组自行决定能随时撤回的改动。',
  '约定团队能自主决定的范围和需要升级的例外，对照试行前后的等待时间、被撤回的决定和跨组返工。',
  '最近一次团队决定被推翻时，谁有权改主意，当时多了什么信息？',
  '如果项目组没有调配共用资源的权力，取消审批步骤也不能消除等待。',
], [
  'Delegation and organizational change',
  'I coordinate software teams that share an approval queue. Teams want authority over changes they can reverse.',
  'Set local decision rights and escalation rules. Compare time waiting, reversed decisions and rework across teams in a pilot.',
  'When a team decision was last reversed, who could overrule it and what new information came in?',
  'Removing approval steps cannot resolve a wait for shared resources the team does not control.',
])
define('US-0169', 51, '数据分析师', 'management', '零售与电商', [
  '跨部门目标与绩效',
  '我每周给零售团队做分析，销售按订单数考核，履约组按处理速度考核，拆单可能让两边都显得更好。',
  '按原始购物篮合并拆单，再算整单按时送达比例和配送成本，找出部门排名与顾客结果相反的情况。',
  '上次调整部门目标后，团队做了什么改变，顾客最终收到了什么？',
  '如果缺少原始购物篮编号，不能从包裹数推断顾客拿齐订单的时间。',
], [
  'Cross-team goals and incentives',
  'I report retail performance. Sales tracks orders and fulfillment tracks speed, so splitting orders can flatter both.',
  'Regroup shipments by original basket. Compare complete on-time orders and shipping costs against department rankings.',
  'After the last target change, what did each team do differently and what did the customer receive?',
  'Package counts alone cannot show when customers received a complete order without a link to the original basket.',
])
define('US-0026', 54, '独立开发者', 'innovation', '软件与互联网', [
  '订阅与按次付费策略',
  '我开发的应用有一批只在做项目时使用的客户，正在比较按项目购买和长期订阅两种模式。',
  '在使用频率相近的试用者中测试项目包和订阅，比较复购、退款及扣除支持成本后每位试用者的收入。',
  '上一个项目结束后，你怎么处理为它购买的应用订阅？',
  '如果新增的项目包收入抵不过原订户降档的损失，就不宜全面改价。',
], [
  'Subscriptions and pay-per-use strategy',
  'I build an app that some customers only need during a project. I am weighing project passes against subscriptions.',
  'Test passes and subscriptions at similar usage levels. Compare repeat purchases, refunds and revenue per trial after support costs.',
  'What happened to your app subscription when your last project ended?',
  'Avoid a full switch if new pass sales cannot offset lost revenue from subscribers who trade down.',
])
define('US-0159', 46, '客户经理', 'innovation', '零售与电商', [
  '设计思维与新品验证',
  '我拜访零售客户时听到有人想要商品目录应用，但店员找替代品时常直接翻拍货架发给同事。',
  '观察一次找替代品的过程，用纸做出可搜索的目录和替代品卡片，让店员各试一次，比较找到合适替代品前要问几个人。',
  '上次顾客要的款式缺货时，你怎么找到能让对方接受的替代品？',
  '如果决定权在买手，店员找得再快也未必能更早给顾客答复。',
], [
  'Design thinking and product discovery',
  'Retail clients ask me for a catalog app, but I see staff texting shelf photos to find substitutes.',
  'Observe a stockout. Try paper prototypes of a catalog and a substitute card. Count handoffs before staff find a match.',
  'The last time an item was unavailable, how did you find a substitute the shopper accepted?',
  'Faster search may not shorten a shopper’s wait if a buyer still has to approve each substitution.',
])

// 欧洲、亚洲其他地区及其他市场。每例只针对个人工作场景，不推断当地市场特征。
define('EU-0001', 42, '采购专员', 'management', '制造业', [
  '生产物料双供应商分配',
  '我比对生产用纸箱的报价时，成本组偏向单一低价供应商，排产同事担心临时加单时断供。',
  '拿同一份模拟排产表重算集中采购和拆单采购，加入一次交付延误，核对起订量、额外运费和缺料天数。',
  '上次供应商交货延误时，谁决定要不要临时换一家，依据是什么？',
  '如果两家供应商依靠同一条供货线，拆单未必能分散延误风险。',
])
define('EU-0043', 50, '电商店主', 'innovation', '零售与电商', [
  '商品颜色展示试验',
  '我经营网店，退货留言里的色差有时来自商品批次，有时来自室内拍摄光线。',
  '对同批商品轮换展示棚拍图和附自然光对照的图片，按款号比较颜色相关退货和每次浏览后的成交。',
  '上次你觉得收到的颜色跟页面不一样时，拿什么做了比较？',
  '如果退货集中在新到的一批货，换图片不能替代批次核对。',
])
define('EU-0127', 46, '物流调度员', 'management', '物流与供应链', [
  '多线路运力分配',
  '我盯着几条配送线，其中一条临时绕行时，各站都想优先调走同一辆备用车。',
  '用同一份车次记录推演先申请先调和优先保住即将错过的交接时段，按线路比较逾期单和额外空驶。',
  '上次两条线路同时缺车，谁拿到了备用车，另一条线后来怎样安排？',
  '如果只看总逾期单数，偏远站点连续被延后也可能看不出来。',
])
define('EU-0013', 42, '建筑设计师', 'innovation', '建筑与设计', [
  '现场照片与图纸关联',
  '我从施工现场带回一组相似走廊的照片，办公室同事很难把每处问题对应到正确楼层。',
  '比较手写照片编号与图纸定位标记，让未到过现场的同事在模拟平面图上还原问题位置，记录错层和追问次数。',
  '上次同事从照片找不到现场位置时，你补充了什么才说清楚？',
  '如果上下层使用同一套房间编号，定位标记缺少楼层也会误导同事。',
])
define('ASIA-0017', 47, '软件工程师', 'management', '软件与互联网', [
  '内部工具维护优先级',
  '我维护团队内部工具，每周都要在消除频繁提醒和改进例行检查之间争取有限的开发时间。',
  '把一周的提醒按根因归组，估算各组消耗的处理工时与影响范围，再请使用团队核对最值得先解决的中断。',
  '上次你们推迟一项维护工作时，谁受到了影响，团队当时怎么权衡？',
  '如果一次少见故障就会阻断整组工作，按提醒频率排优先级会低估它。',
])
define('ASIA-0011', 51, '小学教师', 'innovation', '教育', [
  '跨主题教学材料复用',
  '我给不同主题的课堂活动做卡片，换个主题常得重新排版，想试试只替换内容的通用模板。',
  '请同事用固定模板和空白页各做两套模拟活动，记录第二次准备的时间、打印错位和临时改动。',
  '上次复用旧活动时，哪些部分能直接留下，哪些地方必须重做？',
  '如果换一个主题就要改动整个版面，第一次制作省时也说明不了复用价值。',
])
define('ASIA-0010', 37, '餐厅经营者', 'management', '餐饮与服务', [
  '餐厅等位与桌型调配',
  '我在午市看到几张小桌闲着，大桌的等位名单却很长，前厅在讨论要不要临时拼桌。',
  '拿同一份虚构等位名单推演固定桌型和按需拼桌，按人数分别计算入座等待、空桌分钟和超过预定等候时间的桌数。',
  '最近一次决定拼桌时，排在前后的客人分别等了多久？',
  '如果只看平均等位时间，少数大桌提早入座可能掩盖许多小桌被推迟。',
])
define('ASIA-0006', 38, '招聘专员', 'innovation', '人力资源', [
  '面试候补时段试验',
  '我安排面试时偶尔遇到临时取消，想试试让有意提前的人自愿登记候补时间。',
  '用虚构面试日程模拟一次取消，比较逐一询问和候补名单两种办法，记录补位用时、通知人数及新冲突。',
  '上次临时多出一个面试空档，你如何决定联系谁？',
  '如果补位只是让另一个时段空出来，局部排满不能说明整体等待缩短。',
])
define('OTHER-0004', 45, '招聘专员', 'management', '人力资源', [
  '招聘团队负荷分配',
  '我们按岗位数分派招聘工作，但一个多轮面试岗位可能比几个单轮岗位更占协调时间。',
  '用同一周的模拟安排，分别按岗位数和协调工时排班，比较每个人的改期次数、加班时长和候选人等待。',
  '上次组里重分招聘任务时，哪些没写在岗位表上的工作最占时间？',
  '如果只用既往耗时分工，刚接新岗位的人可能因为还在熟悉流程而被长期低估。',
])
define('OTHER-0045', 49, '维修技师', 'innovation', '制造业', [
  '制造售后工单原型',
  '我去客户现场维修小型生产设备，报修人只写了「不转」，很难预先判断要带哪一套零件。',
  '把同一批虚构故障做成自由描述和带位置示意图的两种工单，请同事独立选择备件，比较选错和追加询问次数。',
  '上次你描述设备故障时，对方追问了哪些内容才决定带什么？',
  '如果报修人无法辨认图中部件，强制选图可能比保留文字描述更容易误导备件选择。',
])
define('OTHER-0049', 48, '装修承包商', 'management', '建筑与设计', [
  '装修项目范围与预算',
  '我协调住宅翻新的小团队，业主在开工后追加需求时，几个工种分别报价容易把同一段拆除工作算两遍。',
  '先按房间列出变更项，再给每个工种明确计价范围。让另一人从最终报价倒查原始任务，标出重计和漏计。',
  '上次追加工程时，你们怎样确定哪些费用已经含在原先的报价里？',
  '如果不同房间共用一项准备工作，逐间分摊后仍要回到项目总额核对。',
])
define('OTHER-0277', 44, '咖啡师', 'innovation', '餐饮与服务', [
  '饮品定制菜单试验',
  '我轮值早晚班时，发现同一款新品有多种甜度和配料，点单备注常被当成另一版配方。',
  '请同事用自由备注和固定选项录入一批虚构订单，另一班照单复做，核对点单时间、错配和无法表达的要求。',
  '最近一次客人提出菜单外的搭配时，你怎么把要求传给下一班？',
  '如果固定选项只是把特殊要求赶到了口头交接，备注变少不能证明错误变少。',
])

// 只给原先选中的成年人补充场景，避免生成规则变化后把案例套到同一编号的另一种职业。
export function attachExperts(personas) {
  for (const p of personas) {
    const c = cases.get(p.id)
    if (!c || c.occupation !== p.occupation || c.age !== p.age || p.age < 18) continue
    if (p.meeting || p.speaking || p.notesStudy) continue
    p.expert = { ...c.expert }
    if (screeningById[p.id]) p.expert.screening = { ...screeningById[p.id] }
    if (pilotById[p.id]) p.expert.pilot = { ...pilotById[p.id] }
    if (c.expert.en) p.expert.en = { ...c.expert.en }
  }
  return personas
}
