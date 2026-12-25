import {cnRoleClues} from './role-clue-cn.mjs'
import {usRoleClues} from './role-clue-us.mjs'
import {cnFollow} from './follow-cn.mjs'
import {usFollow} from './follow-us.mjs'
import {cnExpertChecks} from './expert-check-cn.mjs'
import {usExpertChecks} from './expert-check-us.mjs'
import {cnRoleStep} from './rolestep-cn.mjs'
import {usRoleStep} from './rolestep-us.mjs'
import {cnStarting} from './starting-cn.mjs'
import {usStarting} from './starting-us.mjs'
import { cnScreeners } from './screener-cn.mjs'
import { usScreeners } from './screener-us.mjs'
import { cnProbes } from './probes-cn.mjs'
import { usProbes } from './probes-us.mjs'
import { cnPreviews } from './preview-cn.mjs'
import { usPreviews } from './preview-us.mjs'
import { attachExperts } from './experts.mjs'
import { cnCases, cnTopics } from './library.mjs'
import { usCases, usTopics } from './library.mjs'
import { expertFields } from './expert-match.mjs'
// Fictional scenarios for hypothesis generation. Counts are design quotas, not estimates.
export const regions = [
  { id: 'cn', label: '中国', count: 4000 },
  { id: 'us', label: '美国', count: 2000 },
  { id: 'eu', label: '欧洲', count: 1500 },
  { id: 'asia', label: '亚洲其他国家', count: 1500 },
  { id: 'other', label: '其他国家', count: 1000 },
]

export const tags = [
  '都市白领', '科技爱好者', '在校学生', '创业者', '职场父母', '自由职业者',
  '品质生活', '精打细算', '新市民', '小镇居民', '银发人群', '健康管理',
]

const featured = [
  {
    name: '林知夏', gender: '女', age: 27, city: '上海', occupation: '品牌设计师',
    tags: ['都市白领', '品质生活', '科技爱好者'],
    bio: '在上海一家创意工作室做品牌设计，下班后常去看展，用手机收集灵感。',
    goals: ['把散落的灵感整理成提案', '在碎片时间完成素材归档'],
    pains: ['跨设备传图容易丢失备注', '订阅工具太多，费用难追踪'],
    behaviors: ['先用真实项目试用一周', '在设计师社群里找口碑'],
    quote: '我想把心思放在创意上，少花点时间找文件。', budget: '50–150 元/月',
    meeting: {
      scene: '每周和客户开改稿会', alternative: '腾讯会议逐字稿和画板批注',
      payer: '工具费我自己出', objection: '客户改口后，初稿意见容易混进定稿',
      proof: '按图稿页码列出最终改动，并附上客户原话',
    },
  },
  {
    name: '陈宇航', gender: '男', age: 28, city: '深圳', occupation: '软件工程师',
    tags: ['科技爱好者', '都市白领', '新市民'],
    bio: '刚搬到深圳，在一家硬件公司写代码，周末喜欢给家里的电器做自动化改造。',
    goals: ['减少每天重复的手动操作', '让家里的设备互相兼容'],
    pains: ['各家设备需要单独装应用', '停服后很难取回自己的数据'],
    behaviors: ['读完接口文档再动手试用', '优先选择能导出数据的产品'],
    quote: '换个设备就要从头配一遍，我肯定用不久。', budget: '100–200 元/月',
    meeting: {
      scene: '每周评审硬件研发排期', alternative: '公司配的飞书妙记和项目看板',
      payer: '我提申请，部门审批后公司付款', objection: '未发布的型号不能随纪要发给外部供应商',
      proof: '在发送前删掉内部讨论、核对收件人',
    },
  },
  {
    name: '许念', gender: '女', age: 21, city: '成都', occupation: '大学生',
    tags: ['在校学生', '精打细算'],
    bio: '在成都读大三，白天上课，晚上为校广播站剪播客，最近在为第一次实习面试练英语口语。',
    goals: ['在实习申请前整理好作品集', '控制每月会员支出'],
    pains: ['免费版导出有水印', '优惠到期后容易忘记关掉续费'],
    behaviors: ['先问同学有没有免费替代品', '按需购买单月会员'],
    quote: '我只在交作品的时候需要高级功能，能按次付钱吗？', budget: '0–30 元/月',
    speaking: {
      scene: '准备实习面试的英语口语环节，练习介绍播客作品',
      alternative: '免费面试题库和手机录音回听',
      payer: '练习费我自己出',
      objection: '背熟自我介绍，碰到临时追问还是会卡住',
      proof: '根据作品细节追问，再让我用自己的话重答',
    },
    meeting: {
      scene: '校广播站偶尔开播客选题会', alternative: '腾讯会议免费版和微信群分工表',
      payer: '这笔钱得我自付', objection: '没录节目的月份也要付钱',
      proof: '按场结算，不自动续费',
    },
  },
  {
    name: '周亦辰', gender: '男', age: 29, city: '杭州', occupation: '电商创业者',
    tags: ['创业者', '科技爱好者'],
    bio: '和朋友在杭州做家居电商，自己盯选品和投放，每周测试一款新品，也要和海外买手谈交期。',
    goals: ['小批量验证新品需求', '缩短客服反馈到选品决策的时间'],
    pains: ['退货原因散落在聊天记录里', '平台间的数据口径有出入'],
    behaviors: ['拿上周订单做小规模对照', '算清节省的工时再决定续费'],
    quote: '如果能在囤货前听懂买家犹豫什么，我愿意花钱。', budget: '200–500 元/月',
    speaking: {
      scene: '做跨境电商，寄样前练英语口语，准备和海外买手谈交期',
      alternative: '双语报价单和搭档互练',
      payer: '店铺出培训费，我能拍板',
      objection: '只纠正发音，听不出我把交货日期和数量说错了',
      proof: '模拟买手临时改量，指出我复述错的数字和日期',
    },
    meeting: {
      scene: '每周和客服复盘退货原因', alternative: '微信群和共享表格',
      payer: '我能拍板，从店铺经费里付', objection: '货号和负责人记串了还得逐条返工',
      proof: '把货号、负责人和截止日准确填回原表',
    },
  },
  {
    name: '王思敏', gender: '女', age: 34, city: '广州', occupation: '小学教师',
    tags: ['职场父母', '精打细算'],
    bio: '在广州教小学语文，下班后要接孩子，常在地铁里整理第二天的课堂活动。',
    goals: ['复用往年的教学材料', '把晚饭后的时间留给家人'],
    pains: ['手机改过的课件容易错版', '学校电脑不方便安装软件'],
    behaviors: ['先在手机浏览器试用', '请同年级老师帮忙看效果'],
    quote: '明天进教室能直接打开，我今晚就能少折腾半小时。', budget: '20–50 元/月',
  },
  {
    name: '刘博', gender: '男', age: 36, city: '北京', occupation: '产品经理',
    tags: ['都市白领', '职场父母', '健康管理'],
    bio: '在北京负责一款协作产品，新手爸爸，工作日午休时会去附近快走，每周和固定语伴练产品演示。',
    goals: ['让团队看见需求背后的证据', '给接孩子和锻炼留出时间'],
    pains: ['会议纪要里找不到决策依据', '临时会议总会打乱原定日程'],
    behaviors: ['和两位同事一起试用', '对比使用前后的会议时长'],
    quote: '少开一次重复的会，大家立刻就会感到差别。', budget: '100–300 元/月',
    speaking: {
      scene: '每周练习产品演示的英语口语问答',
      alternative: '每周固定语伴互练，轮流扮演客户',
      payer: '额外练习要我自费',
      objection: '语伴能听懂产品背景，照本宣科的问答没必要另买',
      proof: '针对演示里没讲清的功能提出语伴没问过的异议',
    },
  },
  {
    name: '沈悦', gender: '女', age: 31, city: '杭州', occupation: '自由摄影师',
    tags: ['自由职业者', '品质生活'],
    bio: '在杭州接人像和婚礼拍摄，常在高铁上选片，希望客户能用手机标注修改意见。淡季偶尔出境旅行。',
    goals: ['简化客户选片和确认流程', '按时收齐每个项目的尾款'],
    pains: ['来回发截图容易认错照片', '拍摄旺季顾不上催款'],
    behaviors: ['用一套样片测试交付流程', '挑可以淡季暂停的套餐'],
    quote: '客户不用注册也能选片，这一点就能省去好多沟通。', budget: '80–200 元/月',
    speaking: {
      scene: '只在淡季出境旅行前练几天英语口语，准备改订酒店',
      alternative: '手机翻译和收藏的旅行短句',
      payer: '旅行前的练习我自己付钱',
      objection: '出行频率低，回国后用不上长期订阅',
      proof: '短期练完改期和确认房费的对话，到期不续费',
    },
  },
  {
    name: '赵磊', gender: '男', age: 38, city: '重庆', occupation: '咖啡店主',
    tags: ['创业者', '品质生活'],
    bio: '在重庆经营一家社区咖啡店，早晨亲自出杯，打烊后按当天的销量安排备货。',
    goals: ['减少鲜奶和甜点损耗', '让熟客愿意尝试新口味'],
    pains: ['天气变化让客流难预测', '高峰期店员顾不上额外录入'],
    behaviors: ['先问附近店主的使用体验', '用两周的损耗变化衡量价值'],
    quote: '早上排队的时候，多点两下屏幕我都腾不出手。', budget: '100–200 元/月',
  },
  {
    name: '何静', gender: '女', age: 43, city: '武汉', occupation: '护士长',
    tags: ['职场父母', '健康管理'],
    bio: '在武汉一家医院负责轮班协调，和家人共用日历，休息日喜欢沿江散步。',
    goals: ['把换班及时同步给家人', '减少休息时的无关提醒'],
    pains: ['临时调班后日历常常没更新', '工作群消息容易盖过重要通知'],
    behaviors: ['先检查通知和隐私设置', '只在个人日历里记录上下班时间'],
    quote: '只要家里人知道我哪天休息就够了，工作细节不必分享。', budget: '30–80 元/月',
  },
  {
    name: '张海峰', gender: '男', age: 46, city: '苏州', occupation: '工厂主管',
    tags: ['职场父母', '科技爱好者'],
    bio: '在苏州管理两条生产线，常在车间巡检，周末陪孩子一起做模型。',
    goals: ['让夜班也能快速看懂交接记录', '保留每次设备维修的图文记录'],
    pains: ['车间部分位置网络不稳定', '纸质记录后续查找费时'],
    behaviors: ['断网测试能否保存记录', '先让一个班组试用'],
    quote: '戴着手套也能操作，大家才会愿意天天用。', budget: '50–150 元/月',
  },
  {
    name: '唐婉', gender: '女', age: 49, city: '西安', occupation: '民宿经营者',
    tags: ['创业者', '品质生活'],
    bio: '在西安经营几间院落客房，自己拍照上架，也会给第一次来的客人手绘路线。',
    goals: ['减少入住前反复确认路线的时间', '把不同平台的房态及时对齐'],
    pains: ['节假日同时回复多位客人容易漏消息', '临时退订后房间重新上架慢'],
    behaviors: ['用一间客房测试新工具', '保留电话作为备用联系方式'],
    quote: '半夜客人找不到门的时候，一张讲得清的图最有用。', budget: '100–300 元/月',
  },
  {
    name: '黄志远', gender: '男', age: 52, city: '昆明', occupation: '花农',
    tags: ['小镇居民', '创业者', '精打细算'],
    bio: '住在昆明近郊的小镇，和家人打理花棚，清晨剪花后用手机给老客户发当天的品种。',
    goals: ['及时匹配当天可发货的鲜花和订单', '减少包装和空运成本'],
    pains: ['在花棚里打字不方便', '订单变更后很难逐一核对数量'],
    behaviors: ['常用语音记录临时订单', '先试一批货再决定是否长期使用'],
    quote: '花不能等，最好说句话就能把这一单记清楚。', budget: '20–80 元/月',
  },
  {
    name: '徐丽华', gender: '女', age: 58, city: '南京', occupation: '退休会计',
    tags: ['银发人群', '精打细算', '品质生活'],
    bio: '在南京退休后加入合唱团，负责团里活动记账，每月都会把收支清单发给团员。',
    goals: ['让团员方便地核对费用', '把纸质票据和账单对应起来'],
    pains: ['群聊里容易错过付款截图', '共享表格被误改后难恢复'],
    behaviors: ['保留每个月的本地备份', '先检查能否导出表格'],
    quote: '一笔钱对应一张票，大家自己就能看明白。', budget: '10–50 元/月',
  },
  {
    name: '孙建国', gender: '男', age: 61, city: '青岛', occupation: '书店店主',
    tags: ['银发人群', '创业者'],
    bio: '在青岛开社区书店，每月举办一次读书会，习惯把熟客的找书需求写在柜台的小本上。',
    goals: ['在新书到店时及时通知读者', '让活动报名更省事'],
    pains: ['手写的预订记录容易翻漏', '有些老顾客不愿下载应用'],
    behaviors: ['先询问常来的读者', '偏好打开链接即可查看的服务'],
    quote: '别让读者为了一本书多填好几张表。', budget: '30–100 元/月',
  },
  {
    name: '罗秀兰', gender: '女', age: 66, city: '长沙', occupation: '退休教师',
    tags: ['银发人群', '健康管理', '品质生活'],
    bio: '住在长沙，和几位老同事轮流组织周末徒步，喜欢用照片和文字记录沿途的植物。',
    goals: ['提前看清每条路线的坡度和休息点', '把照片按出行日期整理好'],
    pains: ['户外阳光下小字看不清', '分享相册的链接经常过期'],
    behaviors: ['出门前下载离线资料', '先看朋友发来的实际样例'],
    quote: '能放大看清，走到山里没信号也能查，我就放心了。', budget: '20–60 元/月',
  },
  {
    name: '马文清', gender: '男', age: 72, city: '大连', occupation: '退休工程师',
    tags: ['银发人群', '科技爱好者'],
    bio: '退休后在大连参加社区志愿维修，喜欢拆解旧电器，把常见故障和解决办法整理成册。',
    goals: ['给维修记录建一个可搜索的目录', '把经验分享给新志愿者'],
    pains: ['相似的零件照片很难区分', '旧文档格式和新设备不兼容'],
    behaviors: ['先拿旧资料做导入测试', '偏好一次购买且能离线使用的工具'],
    quote: '我希望十年后还能打开今天整理好的东西。', budget: '30–80 元/月',
  },
]

// Lists are fictional naming pools. Rotate markets and locations to make smaller cities discoverable.
const english = [
  'Avery Emma Zoe Maya Chloe Ella Naomi Vivian June Alice Leah Nina Hazel Isabel Grace Clara Olivia Charlotte Nora Ivy Rachel Stella Brianna Lily Simone Nancy Renee Paige Sandra Monica Kate Andrea Joyce Morgan Taylor Sydney Lauren Julia',
  'Adrian Ben Chris Daniel Elliot Frank George Henry Isaac James Kevin Leo Miles Noel Oliver Peter Quinn Ryan Steven Thomas Victor Owen Wyatt Zach Evan Phil Carl Jeremy Ethan Caleb David Nathan William Brian Liam Joshua Charles',
  'Carter Johnson Davis Cruz Lee Martin Brown Wilson Williams Kim Patel Garcia Rodriguez Torres Nelson King White Wang Morris Bennett Robinson Clark Baker Roberts Green Wood Young Scott Adams Rivera Ward Hamilton Taylor Harris Nguyen Wright Evans Jackson Cohen Miller Hall Moore Liu Anderson Lewis',
]
const markets = {
  cn: [
    ['中国', '北京 上海 广州 深圳 杭州 南京 武汉 成都 重庆 西安 苏州 昆明 长沙 沈阳 大连 青岛 天津 宁波 无锡 厦门 福州 济南 石家庄 郑州 海口 太原 呼和浩特 合肥 南昌 兰州 贵阳 南宁 哈尔滨 长春 西宁 银川 乌鲁木齐 拉萨 珠海 东莞 佛山 泉州 洛阳 绵阳 惠州 遵义 柳州 南通 绍兴 景德镇 宜昌 临沂 齐齐哈尔 桂林 大理 玉溪 威海 徐州 常州 温州'],
  ],
  us: [
    ['美国', '纽约 洛杉矶 芝加哥 波士顿 旧金山 西雅图 圣迭戈 丹佛 休斯敦 波特兰 奥斯汀 亚特兰大 迈阿密 费城 华盛顿 底特律 匹兹堡 盐湖城 纳什维尔 明尼阿波利斯 奥马哈 图森 博伊西 麦迪逊 克利夫兰 达拉斯 坦帕 夏洛特 凤凰城 堪萨斯城', ...english],
  ],
  eu: [
    ['英国', '伦敦 曼彻斯特 伯明翰 爱丁堡 布里斯托 谢菲尔德', ...english],
    ['法国', '巴黎 里昂 图卢兹 马赛 里尔 波尔多', 'Louise Camille Léa Emma Jeanne Inès Manon Lucie Julie Lise Sarah Alice', 'Alexandre Antoine Jules Louis Paul Arthur Simon Lucas Marc Mathis Hugo Thomas', 'Martin Laurent Moreau Petit Girard Dubois Durand Bernard Leroy Lefèvre Robert Roux'],
    ['德国', '柏林 慕尼黑 汉堡 科隆 莱比锡 波恩', 'Lena Emilia Anna Sophie Nele Hanna Frieda Laura Katharina Mia Johanna Ida', 'Felix Lukas Paul Leon Finn Jonas Moritz Julian Erik Thomas Karl David', 'Weber Wagner Schmidt Koch Schulz Müller Fischer Klein Becker Wolf Hoffmann Schneider'],
    ['意大利', '罗马 米兰 维罗纳 佛罗伦萨 都灵', 'Giulia Sofia Alessia Elena Anna Chiara Martina Alice Aurora Sara Lucia Irene', 'Luca Matteo Lorenzo Marco Andrea Davide Paolo Stefano Fabio Pietro Carlo Simone', 'Rossi Bianchi Romano Costa Ferri Rizzo Conti Colombo Bruno DeLuca Gallo Mancini'],
    ['西班牙', '马德里 巴塞罗那 瓦伦西亚 萨拉戈萨 塞维利亚', 'Lucía María Carla Elena Sara Ana Isabel Alba Eva Sofía Laura Marta', 'Carlos Miguel Juan David Lucas Álvaro Sergio Pablo Daniel Antonio José Hugo', 'García Sanz Sánchez Díaz López Moreno Ruiz Navarro Romero Ortiz Gómez Molina'],
    ['荷兰', '阿姆斯特丹 鹿特丹 海牙 乌得勒支', 'Eva Tess Emma Sophie Lotte Saar Mila Anna Julia Lisa Hanna Isa', 'Jan Daan Bram Lucas Noah Finn Luuk Thomas Lars Tim Jesse Ruben', 'Jansen Bakker Visser Smit Meijer Vries Mulder Bos Vos Peters Dekker Kuiper'],
    ['波兰', '华沙 克拉科夫 弗罗茨瓦夫 格但斯克', 'Anna Hanna Iga Alicja Maria Maja Zofia Julia Laura Lena Natalia Marta', 'Jan Adam Jakub Antoni Aleksander Michał Filip Piotr Marek Wojciech Tomasz Leon', 'Nowak Wójcik Mazur Krawczyk Zając Król Wróbel Wieczorek Sikora Baran Dudek Wilk'],
    ['瑞典', '斯德哥尔摩 哥德堡 马尔默 隆德', 'Astrid Elsa Alma Vera Alice Ella Saga Linnea Maja Sara Emma Julia', 'Erik Johan Carl Oscar Hugo Leo Anton Olle Gustav Elias Axel Lars', 'Nilsson Svensson Johansson Andersson Eriksson Karlsson Larsson Berg Lindberg Lundqvist Lindström Olsson'],
  ],
  asia: [
    ['日本', '东京 大阪 福冈 名古屋 札幌 仙台', '美咲 葵 阳菜 花 音羽 樱 明里 由美 结衣 千夏 香织 绫', '悠真 翔太 健太 拓也 大和 亮介 直树 秀一 和彦 佑太 智也 莲', '佐藤 铃木 小林 中村 山田 高桥 田中 松本 山本 渡边 林 加藤'],
    ['韩国', '首尔 釜山 仁川 大邱 大田', '智秀 允儿 恩智 秀敏 敏智 秀妍 瑞妍 智妍 恩熙 慧珍 佳恩 善美', '俊浩 民俊 志勋 东贤 成民 俊宇 振宇 秀贤 建宇 道允 智浩 泰勋', '金 李 崔 朴 韩 姜 吴 申 郑 尹 宋 林'],
    ['印度', '孟买 新德里 班加罗尔 浦那 海得拉巴 金奈', 'Ananya Asha Priya Diya Neha Riya Divya Meera Kavya Sneha Tara Nisha', 'Aditya Rahul Arjun Karan Ravi Aman Dev Rohan Raj Vivek Samir Yash', 'Shah Mehta Gupta Patel Joshi Singh Rao Verma Kumar Kapoor Sharma Das'],
    ['泰国', '曼谷 清迈 普吉 孔敬', 'Pim Mali Kanya Siriporn Kulap Ploy Anong Nisa Anya Chompoo Narin Dara', 'Somchai Anan Chai Kittisak Niran Prasert Arthit Saran Thanawat Preecha Anurak Suriya', 'Srisuk Wongsa Jaidee Sukjai Saetang Thongchai Chaiyaporn Boonmee Suksai Rattanakorn Kongsri Wongsawat'],
    ['印度尼西亚', '雅加达 万隆 泗水 棉兰 日惹', 'Ayu Sari Putri Dewi Rina Siti Indah Nia Fitri Ratna Nina Lestari', 'Budi Adi Agus Fajar Rudi Rio Rizky Arif Dimas Reza Wahyu Aditya', 'Wijaya Santoso Wibowo Kusuma Nugroho Saputra Hartono Setiawan Hidayat Pratama Kurniawan Utama'],
    ['越南', '河内 胡志明市 岘港 顺化', 'Linh Lan Mai Huong Hoa Anh Thu Trang Yen Ngoc Thi Thao', 'Minh Duc Khanh Huy Nam Dung Hai Tuan Hieu Hung Long Son', 'Nguyen Le Tran Pham Hoang Huynh Phan Vu Vo Dang Bui Do'],
    ['菲律宾', '马尼拉 宿务 达沃 奎松市', 'Maria Ana Sofia Joy Angelica Nicole Michelle Rose Grace Isabel Andrea Camille', 'Jose Juan Carlo Marco Luis John Miguel Paolo Daniel Angelo Mark Joel', 'Santos Reyes Cruz Ramos Mendoza Diaz Garcia Flores Rivera Bautista Aquino Castillo'],
    ['土耳其', '伊斯坦布尔 安卡拉 伊兹密尔 安塔利亚', 'Elif Ayşe Zeynep Ece Defne Selin Fatma İpek Aslı Deniz Nur Leyla', 'Emre Mehmet Mustafa Burak Ahmet Ali Murat Onur Can Kerem Ömer Hasan', 'Yılmaz Kaya Demir Yıldız Çelik Şahin Aydın Arslan Aksoy Yalçın Kılıç Kurt'],
  ],
  other: [
    ['加拿大', '多伦多 温哥华 蒙特利尔 卡尔加里 渥太华', ...english],
    ['澳大利亚', '悉尼 墨尔本 珀斯 阿德莱德 布里斯班', ...english],
    ['新西兰', '奥克兰 惠灵顿 基督城 汉密尔顿', ...english],
    ['巴西', '圣保罗 里约热内卢 巴西利亚 萨尔瓦多 库里蒂巴', 'Ana Luiza Mariana Gabriela Bruna Júlia Larissa Letícia Beatriz Camila', 'Pedro Gabriel Lucas João Rafael Guilherme Bruno Paulo Thiago Felipe', 'Silva Lima Santos Costa Souza Pereira Oliveira Rodrigues Almeida Lopes'],
    ['墨西哥', '墨西哥城 瓜达拉哈拉 蒙特雷 普埃布拉', 'Valeria Daniela Fernanda Carmen Sofía Teresa Lola Ana Luisa Renata', 'Luis Diego José Andrés Juan Carlos Javier Jorge Antonio Fernando', 'Hernández López Pérez Martínez Flores Sánchez Ramírez Díaz Reyes Ortiz'],
    ['阿根廷', '布宜诺斯艾利斯 科尔多瓦 罗萨里奥 门多萨', 'Camila Martina Sofía Valentina Elena Paula Victoria Rocío Abril Lucía', 'Mateo Agustín Martín Lucas Santiago Tomás Joaquín Manuel Facundo Pablo', 'Fernández Gómez Álvarez Torres Pérez Silva Romero Acosta Castro Herrera'],
    ['肯尼亚', '内罗毕 蒙巴萨 基苏木 纳库鲁', 'Mary Lucy Jane Faith Grace Mercy Ruth Esther Joy Irene', 'John James David George Joseph Peter Samuel Paul Daniel Kevin', 'Kamau Otieno Mwangi Kariuki Odhiambo Ochieng Kimani Wanjala Maina Kiptoo'],
    ['埃及', '开罗 亚历山大 吉萨 卢克索', 'Nour Sara Mariam Salma Hana Layla Dina Amira Yasmine Farah', 'Omar Karim Ahmed Mohamed Youssef Mahmoud Hassan Ali Khaled Tarek', 'Ibrahim Mahmoud Hassan Ali Mostafa Adel Samir Salah Farouk Nasser'],
  ],
}

// [profession, audience, minimum age, maximum age, regular activity, goal, friction]
const roles = [
  ['大学生', '在校学生', 18, 25, '经常和同学一起准备课程展示', '赶在截止日前汇总小组作业', '多人修改同一份文件容易错版'],
  ['研究生', '在校学生', 22, 32, '在图书馆和实验室之间来回跑', '快速整理文献和实验记录', '不同工具里的笔记很难关联'],
  ['职业院校学生', '在校学生', 18, 24, '一半时间上课，一半时间在实训室', '把实训过程整理成求职作品', '手机里的过程照片难以分类'],
  ['实习生', '在校学生', 18, 24, '每周在学校和实习单位之间往返', '提前掌握工作中常用的技能', '零碎的学习时间不够上长课'],
  ['插画师', '自由职业者', 20, 66, '习惯用平板给客户演示草图', '让客户一次说清需要修改的地方', '语音反馈难以和画面一一对应'],
  ['译者', '自由职业者', 23, 72, '同时为好几家出版社翻译稿件', '统一各个章节里的专有名词', '历史译稿分散在几台设备里'],
  ['婚礼策划师', '自由职业者', 23, 59, '周末经常去不同场地跟进布置', '让现场所有人都看到最新的安排', '临时调整流程后容易漏通知'],
  ['视频剪辑师', '自由职业者', 19, 58, '在家接短视频剪辑的单子', '保留不同版本的修改记录', '客户标注的时间点不容易找'],
  ['健身教练', '健康管理', 22, 55, '按预约在不同场馆带课', '减少来回确认上课时间的麻烦', '临时取消的课很难再约满'],
  ['会计', '都市白领', 22, 59, '月底集中处理报销单据', '在出账之前找齐缺失的票据', '手工核对重复提交的费用耗时'],
  ['采购专员', '都市白领', 22, 58, '每天要对比好几家供应商的报价', '把不同规格的价格换算到一起', '报价附件里的计量单位各不相同'],
  ['项目经理', '都市白领', 27, 62, '需要协调好几个部门的工作', '提前发现可能延期的任务', '每周汇总进度要反复催问'],
  ['客户经理', '都市白领', 23, 60, '白天多在外面拜访客户', '在下次见面前回顾谈过的细节', '外出时不方便翻电脑里的文档'],
  ['招聘专员', '都市白领', 22, 55, '几乎每天都要协调面试时间', '一次敲定所有人都方便的时段', '日程临时变化后需要逐个通知'],
  ['软件工程师', '科技爱好者', 21, 64, '负责维护一套团队内部工具', '把每天的例行检查自动化', '零碎的故障提醒会打断专注工作'],
  ['数据分析师', '都市白领', 22, 60, '每周都要为团队准备经营分析', '让同事自己查到常用指标', '反复解释数据口径占用太多时间'],
  ['建筑设计师', '都市白领', 25, 63, '在办公室和施工现场之间往返', '把现场发现的问题标在图纸上', '手机上打开大图纸太慢'],
  ['电商店主', '创业者', 20, 66, '独自经营一家小网店', '从退货记录里找出选品问题', '客服反馈难和具体订单对应'],
  ['烘焙店主', '创业者', 23, 68, '清晨开店，下午安排第二天的原料', '让备货量更接近每天的需求', '临期原料很难及时处理'],
  ['装修承包商', '创业者', 27, 65, '和一支小团队承接住宅翻新', '在动工前把各项费用讲清楚', '项目中途改动后很难核准总价'],
  ['花店老板', '创业者', 24, 68, '负责花店的采购和配送', '让每一束花都能按时送达', '节日高峰容易漏掉特殊要求'],
  ['餐厅经营者', '创业者', 25, 68, '午市和晚市都要到店照应', '减少顾客排队时的等待', '繁忙时前厅和后厨的信息对不上'],
  ['独立开发者', '创业者', 20, 60, '自己开发和维护一款手机应用', '尽快验证用户是否愿意付费', '下载数字很难解释用户为何离开'],
  ['小学教师', '', 23, 59, '喜欢自己准备课堂小活动', '把备课材料按主题整理好', '在家做好的文件到教室容易变样'],
  ['护士', '健康管理', 22, 58, '工作时间跟着排班表走', '在轮班间隙安排好个人事务', '固定时段的服务很难配合排班'],
  ['物流调度员', '', 21, 58, '上班时盯着好几条配送线路', '在临时改道时及时更新到达时间', '几张不同的表格需要重复录入'],
  ['维修技师', '', 20, 65, '每天带着工具上门维修', '出发前就确认需要带哪些零件', '只看文字描述很难判断故障部位'],
  ['咖啡师', '', 18, 53, '每天轮流值早班和晚班', '用空闲时间打磨新品配方', '不同批次的试做记录容易弄混'],
  ['零售店员', '', 18, 61, '上班时负责理货和接待顾客', '快速查到顾客要找的款式', '线上库存和货架有时不一致'],
  ['厨师', '', 20, 65, '每天开餐前集中准备食材', '把多人份配方换算得更准确', '临时更换食材后用量需要重算'],
  ['网约车司机', '', 25, 60, '习惯在早晚高峰集中接单', '看清扣除各项成本后的实际收入', '平台账单和车辆支出分开记录'],
  ['社区志愿者', '', 45, 79, '常帮邻里组织社区活动', '让报名的人及时收到地点变更', '群聊里的接龙容易遗漏'],
  ['退休教师', '银发人群', 60, 79, '退休后每周参加读书会', '和朋友分享自己做的阅读笔记', '分享链接过期后还要重新发送'],
  ['退休工程师', '银发人群', 60, 79, '喜欢在家修复旧物', '把修理过程整理成图文教程', '旧设备里的文件格式不好转换'],
  ['退休职员', '银发人群', 60, 79, '退休后和朋友一起学摄影', '把不同旅行的照片分别存好', '手机空间经常被重复照片占满'],
  ['退休店主', '银发人群', 60, 79, '交接店铺后有了更多闲暇时间', '有条理地记录家庭日常开销', '纸质收据时间长了很难辨认'],
  ['手工艺人', '自由职业者', 24, 79, '按订单制作手工作品', '让购买者看懂材料和工时成本', '反复解释定制细节占用制作时间'],
]

// [audience, personal routine, goal, friction]
const routines = [
  ['科技爱好者', '平时会试用新出的智能设备', '让不同设备共享常用设置', '换设备后需要重新设置偏好'],
  ['科技爱好者', '喜欢给日常琐事写自动化指令', '把常用服务接入自己的工作流', '平台升级后旧的设置容易失效'],
  ['科技爱好者', '喜欢在社区里写应用测评', '快速比较同类产品的功能差异', '测评文章里很难看出真实限制'],
  ['品质生活', '周末常跟朋友去附近探店', '出发前确认门店的真实体验', '网上评价很难区分广告和真实分享'],
  ['品质生活', '空闲时爱用照片记录生活', '给每次出行留一份完整相册', '整理照片时要反复切换应用'],
  ['品质生活', '喜欢自己在家研究新菜式', '用冰箱里现成的材料安排餐食', '收藏的菜谱很难按食材检索'],
  ['品质生活', '常去看展览和小型演出', '不错过感兴趣的活动', '演出通知分散在不同渠道'],
  ['健康管理', '每天尽量留半小时散步', '让忙碌的日子也有活动时间', '固定提醒经常撞上其他安排'],
  ['健康管理', '习惯给自己记录作息', '找出适合自己的休息节奏', '每天手工填写的项目太多'],
  ['健康管理', '习惯在家跟着视频锻炼', '在有限的时间里完成一次练习', '课程中途被打断后很难接着练'],
  ['精打细算', '习惯每周整理一遍账单', '弄清小额支出的去向', '不同平台的账单很难汇总'],
  ['精打细算', '买大件前会花几天时间比价', '买之前看清所有额外费用', '结算时才发现有附加收费'],
  ['精打细算', '经常和邻居交换闲置物品', '减少家里低频用品的开销', '约好见面后对方有时会临时取消'],
  ['新市民', '刚搬来不久，正在熟悉周边生活', '找到附近靠谱的生活服务', '对新住处附近的商家缺少了解'],
  ['新市民', '最近换了住处，想多认识些朋友', '找到步行可达的兴趣小组', '公开的活动信息更新不及时'],
  ['小镇居民', '住在城外的小镇，每周集中采购一次', '在出发前确认店里的库存', '往返市区一趟要花不少时间'],
  ['小镇居民', '住在近郊小镇，日用品常常网购', '提前知道送货上门的时间', '配送范围和附加费写得不清楚'],
  ['职场父母', '和家人轮流接送孩子', '让家人提前知道日程变更', '临时加班时容易忘记同步消息'],
  ['职场父母', '每天晚上都留出亲子阅读时间', '在工作结束前安排好第二天的事', '休息时段还是会收到工作通知'],
  ['职场父母', '周末常陪孩子参加兴趣活动', '提前安排全家的周末行程', '各类活动的报名和提醒散落在群聊里'],
  ['银发人群', '每周会和老友商量一次短途旅行', '让同行的人方便地查看行程', '朋友的手机不一定能打开同一份文件'],
  ['银发人群', '定期参加社区里的兴趣班', '及时知道下次活动的时间和地点', '开课前的通知很容易被其他消息盖过'],
]

// [audience, first action, second action, synthetic first-person line, monthly budget range]
const decisions = [
  ['精打细算', '先把年费换算成每个月的开销', '优先试用免费基础版', '按年买确实便宜，可我下个月还会打开它吗？', '10–50'],
  ['品质生活', '先看同类使用者的实际体验', '愿意为稳定的售后多花一点', '有人愿意告诉我出了问题怎么处理，我才会放心买。', '80–200'],
  ['科技爱好者', '先研究授权范围', '习惯定期导出自己的数据', '我愿意尝鲜，也想随时把数据带走。', '50–150'],
  ['精打细算', '查清自动续费规则', '每月清理一次低频使用的工具', '我不想等看到账单，才发现自己又续了一年。', '20–60'],
  ['品质生活', '偏好能快速上手的服务', '先在最忙的时候试用', '如果最忙的那天也用得顺手，我就留下它。', '50–100'],
  ['科技爱好者', '在手机和电脑上同时试用', '用自己的文件测试同步速度', '在手机上做了一半的事，我想回家打开电脑就接着做。', '100–200'],
  ['精打细算', '先问熟人有没有替代品', '优先选择按次付费', '偶尔才用一次的东西，我更想用一次付一次。', '0–30'],
  ['品质生活', '优先尝试可定制的服务', '先关闭不必要的消息推送', '什么时候提醒，哪些功能放首页，我喜欢自己选。', '40–120'],
  ['科技爱好者', '先读使用说明和更新记录', '检查能否撤销关键操作', '可以先试，出错了也能回到原点，我就敢自己摸索。', '30–100'],
  ['精打细算', '对比不同套餐的使用限制', '购买前记录每周需要使用的次数', '我最常用的功能都在基础版里，就没必要升级了。', '15–50'],
  ['品质生活', '向朋友索要真实使用样例', '用自己熟悉的任务来验证效果', '宣传片剪得再好，也得让我自己做完一次才知道。', '60–150'],
  ['科技爱好者', '只在需要时开启设备权限', '注册前先看能否删除账号', '如果只是看看效果，为什么要我先交出通讯录？', '20–100'],
]

function randomStream(seed) {
  let state = seed
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function namePool(country, given, surnames, random) {
  const result = []
  for (const family of surnames.split(' ')) {
    for (const first of given.split(' ')) {
      if (country === '中国' || country === '日本' || country === '韩国') result.push(family + first)
      else if (country === '越南') result.push(family + ' ' + first)
      else result.push(first + ' ' + family)
    }
  }
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const temp = result[i]
    result[i] = result[j]
    result[j] = temp
  }
  return result
}

function doubleNames(first, last) {
  return [...first].flatMap(a => [...last].map(b => a + b)).join(' ')
}

function locationPool([country, cities, female, male, family], random) {
  if (country === '中国') {
    family = [...'陈杨张李王郑刘黄周吴何朱赵徐孙胡郭马林罗高梁冯宋许韩曹曾彭肖蔡潘田董袁于蒋余杜叶程魏苏丁任沈姚卢姜钟崔顾邓邹夏范唐方陆石熊白阮秦贺谢'].join(' ')
    female = doubleNames('晨晓慧思佳子丽怡婉若文诗雨静雅', '萱敏宁欣华婷晴琳悦瑶彤然娜雯洁')
    male = doubleNames('明少宇建浩志家泽俊海宏云子博文', '强轩华军杰东航辰远峰阳涛宁博龙')
  }
  return {
    country, cities: cities.split(' '),
    names: { 女: namePool(country, female, family, random), 男: namePool(country, male, family, random) },
  }
}

// Use the same task or friction that a researcher can inspect on the card.
function makeQuote(n, [activity, goal, issue], decision, action) {
  switch (n) {
    case 0: return '我希望能' + goal + '。' + decision
    case 1: return '我一直想' + goal + '，可' + issue + '。'
    case 2: return issue + '，我得换个办法了。试新工具时，我会' + action + '。'
    case 3: return '我' + activity + '。要是能' + goal + '就好了。'
    case 4: return '要是能' + goal + '，我愿意试试。不过我会' + action + '。'
    default: return '我' + activity + '，最头疼的是' + issue + '。'
  }
}

function createPersonas() {
  const rows = []
  const names = new Set(featured.map(person => person.name))
  const bios = new Set(featured.map(person => person.bio))
  for (const [index, region] of regions.entries()) {
    const random = randomStream(112358 + index)
    const pick = array => array[Math.floor(random() * array.length)]
    const locations = markets[region.id].map(row => locationPool(row, random))
    const initial = region.id === 'cn' ? featured.length : 0
    for (let i = 0; i < region.count; i++) {
      const base = { id: region.id.toUpperCase() + '-' + String(i + 1).padStart(4, '0'), region: region.id }
      if (i < initial) {
        rows.push({ ...base, country: '中国', avatar: i + 1, ...featured[i] })
        continue
      }
      const n = i - initial
      const { country, cities, names: localNames } = locations[n % locations.length]
      const city = cities[Math.floor(n / locations.length) % cities.length]
      const gender = random() < 0.5 ? '女' : '男'
      let name
      do {
        name = localNames[gender].pop()
        if (!name) throw new Error('Insufficient fictional names for ' + country)
      } while (names.has(name))
      names.add(name)
      const age = 18 + Math.floor(random() * 62)
      const [occupation, roleTag, , , work, workGoal, workPain] = pick(roles.filter(
        ([, , min, max]) => age >= min && age <= max,
      ))
      const describe = routine => '在' + city + '生活，' + work + '。' + routine + '。'
      const [routineTag, routine, personalGoal, personalPain] = pick(routines.filter(([tag, text]) => {
        if (bios.has(describe(text))) return false
        if (tag === roleTag) return false
        if (tag === '职场父母') return age >= 27 && age <= 52 && roleTag !== '在校学生'
        if (tag === '银发人群') return age >= 60
        if (tag === '小镇居民') return roleTag !== '都市白领'
        return true
      }))
      const bio = describe(routine)
      bios.add(bio)
      const [style, first, second, decision, budget] = pick(decisions.filter(([tag]) => tag !== routineTag && tag !== roleTag))
      const scene = random() < 0.5 ? [work, workGoal, workPain] : [routine, personalGoal, personalPain]
      const quote = makeQuote(Math.floor(random() * 6), scene, decision, first)
      const labels = [roleTag, routineTag, style].filter(Boolean)
      if (age >= 60 && !labels.includes('银发人群')) labels.unshift('银发人群')
      rows.push({
        ...base, name, gender, age, city, country, occupation, tags: labels, bio,
        goals: [workGoal, personalGoal], pains: [workPain, personalPain], behaviors: [first, second],
        quote, budget: budget + ' 元/月', avatar: 0,
      })
    }
  }
  return rows
}

export const personas = createPersonas()
attachExperts(personas)
for(const p of personas)if(p.expert&&['cn','us'].includes(p.region)){
  p.expertFollow=cnFollow[p.id]??usFollow[p.id]
  if(!p.expertFollow)throw Error('Missing expert follow-up '+p.id)
  p.expertCheck=cnExpertChecks[p.id]??usExpertChecks[p.id]
  if(!p.expertCheck)throw Error('Missing expert review prompt '+p.id)
}
const screeners = {...cnScreeners, ...usScreeners}
const probes = { ...cnProbes, ...usProbes }
const previews = { ...cnPreviews, ...usPreviews }
const fieldCases = { ...cnCases, ...usCases }
for (const topic of [...cnTopics, ...usTopics]) {
  for (const id of topic.ids) {
    const p = personas.find(person => person.id === id)
    if (!p || !fieldCases[id] || p.fieldStudy) throw new Error('Invalid field case ' + id)
    p.fieldStudy = { ...fieldCases[id], topic: topic.key }
    p.preview = previews[id]
    p.probeCase = probes[id]
    p.screener = screeners[id]
    p.starting = cnStarting[id]??usStarting[id]
    p.roleClue = cnRoleClues[id]??usRoleClues[id]
    if (!p.roleClue)throw Error('Missing action clue '+id)
    p.roleStep = cnRoleStep[id]??usRoleStep[id]
    if (!p.preview || !p.probeCase || !p.screener || !p.starting || !p.roleStep) throw new Error('Missing rehearsal for ' + id)
  }
}

// 中美会议纪要专题的虚构情境。付款主体只针对本次研究，和口语练习分别记录。
const notesStudies = new Map([
  ['CN-0001', {
    scene: '我每周跟客户开改稿会，一页稿子有时要改几轮。',
    alternative: '我用腾讯会议逐字稿对照画板批注，先看免费额度够不够。',
    payer: '如果另买工具，费用我自己出。',
    objection: '客户临时改口，我怕摘要把已经撤回的修改也算进去。',
    proof: '我会挑一页改过两次的稿子，看看最终意见能不能对回客户原话。',
    question: '上次客户改口之后，你怎么核对每页图稿最后要改什么？',
  }],
  ['CN-0002', {
    scene: '我每周参加硬件研发排期会，之后要把交期发给供应商。',
    alternative: '我用公司配的飞书妙记和项目看板，团队不用再买一套工具。',
    payer: '我只能提申请，部门审批后由公司付款。',
    objection: '如果自动发出整份纪要，供应商可能看到还没发布的型号。',
    proof: '我会在样例里删掉内部型号，检查供应商实际能打开哪个版本。',
    question: '上次把排期发给供应商前，你们核对了什么？如果要买新工具，谁能批准？',
  }],
  ['CN-0003', {
    scene: '校广播站偶尔开播客选题会，我要把选题分给同学。',
    alternative: '我先用腾讯会议免费版，散会后在微信群发分工表。',
    payer: '要是免费额度不够，额外费用得我自付。',
    objection: '有的月份没有节目要录，我不想一直交月费。',
    proof: '我会拿一场选题会试试，比较免费版和按场付费各要补几处分工。',
    question: '上个月你整理了几场选题会的分工？当时用了什么办法，花了多少钱？',
  }],
  ['CN-0004', {
    scene: '我每周跟客服复盘退货，散会后要把问题分到具体货号和负责人。',
    alternative: '我把微信群里的反馈填进共享表格，现有办法不用另付软件费。',
    payer: '我能决定是否从店铺经费里买工具。',
    objection: '同款不同色的货号要是记串了，还得找客服逐条核对。',
    proof: '我会用两款相似货号试填原表，算上核对负责人和截止日的时间再比较。',
    question: '上次退货复盘结束后，谁把结论填进表里，又是怎样核对的？',
  }],
  ['US-0005', {
    job: 'Illustrator', city: 'San Francisco',
    scene: 'I walk clients through sketches on my tablet during design review meetings.',
    alternative: 'I mark up each sketch by hand and email the client a recap.',
    payer: 'I pay for my own tools and prefer to pay per project.',
    objection: 'A transcript still leaves me guessing which sketch the client meant.',
    proof: 'I would check whether the notes link each final change to the right sketch.',
    question: 'After your last client call, how did you match each comment to a sketch?',
  }],
  ['US-0004', {
    job: 'Recruiter', city: 'Boston',
    scene: 'I coordinate interviews and collect next steps during hiring team debrief meetings.',
    alternative: 'I enter feedback in our recruiting system and send calendar updates myself.',
    payer: 'My manager has to approve a new tool before the company pays for it.',
    objection: 'I cannot send private interview feedback with a scheduling update.',
    proof: 'I would test a mock debrief and check exactly what the candidate receives.',
    question: 'After the last interview debrief, how did you decide which notes to share and with whom?',
  }],
  ['US-0001', {
    job: 'Community volunteer', city: 'New York',
    scene: 'I help organize neighborhood events, but we only hold a few planning meetings a year.',
    alternative: 'I keep a signup list and post location changes in the group chat.',
    payer: 'I would have to pay out of pocket for a subscription.',
    objection: 'Most months I would pay for a tool we never use.',
    proof: 'I would try it for one event and check whether everyone gets the latest address.',
    question: 'Think about your last neighborhood event. How did people find out where to meet?',
  }],
  ['US-0011', {
    job: 'Software engineer', city: 'Austin',
    scene: 'I maintain internal tools and take meeting notes when we review an outage.',
    alternative: 'We already use a free shared document and copy follow-ups into our issue tracker.',
    payer: 'My team would need to budget for a paid plan.',
    objection: 'If I still have to retype every action item, the free document works fine.',
    proof: 'I would compare the time it takes to create and verify tickets with the right owners.',
    question: 'After your last outage review, how did a follow-up make its way into the issue tracker?',
  }],
])

// 主持人用虚构材料做对照。反例是待观察的条件，不是已发生的访谈结果。
const fieldChecks = new Map([
  ['CN-0001', {
    task: '用虚构对话「换蓝底」「还是白底」，对照画板批注与新工具的结论。',
    disconfirm: '如果只有新工具仍要求换蓝底，它反而会增加返工。',
  }],
  ['CN-0002', {
    task: '用含内部型号的虚构排期表，对照看板和新工具的供应商视图。',
    disconfirm: '如果只有新工具向供应商显示内部型号，就不能直接分享排期。',
  }],
  ['CN-0003', {
    task: '用一场虚构选题会，计时比较免费版和新工具整理分工的速度。',
    disconfirm: '如果免费版没漏掉负责人且用时更短，买月卡也省不了时间。',
  }],
  ['CN-0004', {
    task: '用两个相似货号的虚构退货单，对比手填与新工具填表及纠错的总耗时。',
    disconfirm: '如果新工具记反了两个货号的负责人，纠错后比手填更慢，就没省工。',
  }],
  ['US-0005', {
    task: 'Give the artist two mock sketches and a color change for sketch B, then compare a hand-marked recap with an AI recap.',
    disconfirm: 'If only the hand-marked recap identifies sketch B, the artist still has to match the AI notes to the artwork.',
  }],
  ['US-0004', {
    task: 'Use a fictional debrief with a private rating and a new interview time to compare manual and AI drafts of a candidate invite.',
    disconfirm: 'If only the AI invite reveals the private rating, the recruiter cannot use it as drafted.',
  }],
  ['US-0001', {
    task: 'For a fictional event moved from Hall A to Hall B, time how long it takes to draft a group chat update by hand and with AI.',
    disconfirm: 'If both drafts direct volunteers to Hall B and typing is faster, the subscription saves no time for this event.',
  }],
  ['US-0011', {
    task: 'Time how long it takes to file two mock outage tickets and verify the owners using a free shared document, then AI notes.',
    disconfirm: 'If the engineer has to retype both owners and takes as long as with the free document, the team saves no time.',
  }],
])
for (const p of personas) {
  const study = notesStudies.get(p.id)
  if (study) {
    p.notesStudy = { job: p.occupation, city: p.city, ...study }
    p.fieldCheck = fieldChecks.get(p.id)
  }
}

// 画像检索、详情和模拟访谈共用。用已有字段原文做键，资料缺失或变更时不自动补全。
const signalByField = new Map([
  ['每周和客户开改稿会', '客户评审后逐页核对最终改稿意见'],
  ['把散落的灵感整理成提案', '整理灵感素材制作设计提案'],
  ['跨设备传图容易丢失备注', '跨设备传图要保留批注'],
  ['每周评审硬件研发排期', '研发排期会后审核对外纪要'],
  ['减少每天重复的手动操作', '希望把日常重复操作自动化'],
  ['优先选择能导出数据的产品', '换工具时重视数据迁移'],
  ['先问同学有没有免费替代品', '找同学推荐免费替代工具'],
  ['控制每月会员支出', '会员预算有限，控制订阅开销'],
  ['校广播站偶尔开播客选题会', '校园播客选题与小组分工'],
  ['按需购买单月会员', '只在需要时购买单月会员'],
  ['每周和客服复盘退货原因', '电商售后复盘与退货原因分析'],
  ['小批量验证新品需求', '创业选品时先小批量测试需求'],
  ['算清节省的工时再决定续费', '按节省工时决定是否续订'],
  ['把换班及时同步给家人', '轮班时间与家庭日历同步'],
  ['给接孩子和锻炼留出时间', '协调工作会议和接孩子的时间'],
  ['手机改过的课件容易错版', '移动备课时需要同步课件版本'],
  ['简化客户选片和确认流程', '客户远程选片和确认修改意见'],
  ['减少鲜奶和甜点损耗', '咖啡店控制易耗食材库存'],
  ['让夜班也能快速看懂交接记录', '工厂夜班交接与设备维修记录'],
  ['把不同平台的房态及时对齐', '民宿多平台房态同步'],
  ['常用语音记录临时订单', '忙碌时用语音录单'],
  ['让团员方便地核对费用', '社团收支对账与票据核对'],
  ['偏好打开链接即可查看的服务', '希望顾客免安装查看活动信息'],
  ['户外阳光下小字看不清', '户外阅读需要放大字号'],
  ['先拿旧资料做导入测试', '检查旧文档迁移兼容性'],

  ['赶在截止日前汇总小组作业', '大学生小组作业协作与版本管理'],
  ['快速整理文献和实验记录', '科研文献和实验笔记归档'],
  ['把实训过程整理成求职作品', '整理手机照片制作求职作品集'],
  ['提前掌握工作中常用的技能', '实习期间利用碎片时间学习'],
  ['从退货记录里找出选品问题', '网店售后订单与选品分析'],
  ['让备货量更接近每天的需求', '烘焙店按需求规划备货'],
  ['在动工前把各项费用讲清楚', '小团队装修报价和变更核算'],
  ['让每一束花都能按时送达', '花店节日订单与配送管理'],
  ['减少顾客排队时的等待', '餐厅高峰期前厅后厨协调'],
  ['尽快验证用户是否愿意付费', '独立开发者验证应用付费意愿'],
  ['临时加班时容易忘记同步消息', '协调上下班时间与孩子接送'],
  ['让家人提前知道日程变更', '和家人轮流接送孩子，临时加班需通知'],
  ['休息时段还是会收到工作通知', '希望亲子阅读不受工作消息打扰'],
  ['提前安排全家的周末行程', '协调孩子兴趣活动和周末出行'],
  ['手机空间经常被重复照片占满', '智能手机相册整理与重复照片清理'],
  ['朋友的手机不一定能打开同一份文件', '旅行行程文件在不同手机上的兼容性'],
  ['和朋友分享自己做的阅读笔记', '读书会笔记分享与链接有效期'],
  ['把修理过程整理成图文教程', '旧物维修经验整理为图文教程'],
  ['有条理地记录家庭日常开销', '退休后家庭日常记账和收据整理'],
  ['及时知道下次活动的时间和地点', '社区兴趣班活动通知提醒'],
  ['找到附近靠谱的生活服务', '新搬家后寻找本地生活服务'],
  ['提前知道送货上门的时间', '近郊网购关注运费与配送时效'],
  ['不同平台的账单很难汇总', '多平台小额消费账单整合'],
  ['买之前看清所有额外费用', '大件购物比价时核对额外收费'],
  ['找到步行可达的兴趣小组', '新住处周边兴趣社交'],
  ['课程中途被打断后很难接着练', '居家跟练视频需要暂停续播'],

  ['优先试用免费基础版', '付费前先试免费版并比较年费'],
  ['习惯定期导出自己的数据', '定期导出数据并检查授权范围'],
  ['查清自动续费规则', '留意自动续费和闲置订阅'],
  ['在手机和电脑上同时试用', '测试智能手机和电脑跨端文件同步'],
  ['先问熟人有没有替代品', '找熟人推荐替代方案，偏好按次付费'],
  ['先关闭不必要的消息推送', '管理通知减少消息打扰'],
  ['检查能否撤销关键操作', '试用前确认误操作能否撤销'],
  ['对比不同套餐的使用限制', '按使用频次比较订阅套餐'],
  ['注册前先看能否删除账号', '注册前关注账号注销与权限控制'],
])
for (const p of personas) {
  const evidence = [p.meeting?.scene, ...p.goals, ...p.pains, ...p.behaviors]
  const signals = evidence.map(text => signalByField.get(text)).filter(Boolean)
  if (p.bio.includes('常在地铁里整理')) signals.unshift('地铁通勤途中备课，下班接孩子')
  if (signals.length) p.signals = signals.slice(0, 4)
}

export const normalized = value => String(value ?? '').normalize('NFKC').trim().toLowerCase()
export const searchText = personas.map(person => normalized([
  person.id, person.name, person.country, person.city, person.age + '岁', person.gender,
  person.occupation, ...person.tags, person.bio, ...person.goals, ...person.pains,
  ...person.behaviors, person.quote, ...expertFields(person.expert), ...Object.values(person.meeting ?? {}), ...Object.values(person.speaking ?? {}),
].join(' ')))

export function ageBounds(input) {
  if (!input || input === 'all') return [0, Infinity]
  const parts = /^(\d{1,3})(?:[-–~至](\d{1,3})|(\+))?$/.exec(input.replace(/[岁\s]/g, ''))
  if (!parts) return [Infinity, 0]
  return [Number(parts[1]), parts[3] ? Infinity : Number(parts[2] ?? parts[1])]
}

export function pageNumber(input, fallback) {
  const number = Number(input)
  return Number.isSafeInteger(number) && number > 0 ? number : fallback
}

// Lead unranked browsing with cross-functional cases. Search scores keep their own order.
const overview = new Map(['CN-0061','CN-0092','CN-0162','CN-0033','US-0061','US-0026','US-0159','US-0169'].map((id,i)=>[id,i]))
export function searchPersonas(options = {}) {
  const { q, page, limit } = options
  const size = Math.min(100, pageNumber(limit, 12))
  const current = pageNumber(page, 1)
  const terms = normalized(q).split(/\s+/).filter(Boolean)
  const matches = filterFor(options)
  const hits = personas.filter((person, index) => {
    if(!matches(person)) return false
    return terms.every(term => searchText[index].includes(term))
  })
  if(options.expert&&!terms.length)hits.sort((a,b)=>(overview.get(a.id)??99)-(overview.get(b.id)??99))
  const start = (current - 1) * size
  return { items: hits.slice(start, start + size), total: hits.length, page: current, limit: size }
}

export function filterFor({region,gender,age,city,tag,expert,industry}) {
  const [min, max] = ageBounds(normalized(age))
  const location = normalized(city)
  return person => {
    if (region && region !== 'all' && person.region !== region) return false
    if (expert && (!person.expert || (expert !== 'all' && person.expert.track !== expert))) return false
    if (industry && industry !== 'all' && person.expert?.industry !== industry) return false
    if (gender && gender !== 'all' && person.gender !== gender) return false
    if (tag && tag !== 'all' && !person.tags.includes(tag)) return false
    if (location && location !== 'all' && person.city !== location && person.city + '市' !== location) return false
    if (person.age < min || person.age > max) return false
    return true
  }
}
