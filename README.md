# 万象 Persona

[线上画像库](https://viewx.us/) · [顾客与店员对比](https://viewx.us/?src=cn-library#panel/buyer) · [中文接送场景](https://viewx.us/?src=cn-library#panel/family) · [英文画像对比](https://viewx.us/us/library/) · [价格与用量](https://viewx.us/#billing)

[口语产品招募筛选表](https://viewx.us/cn/speaking/) · [免费定价访谈提纲](https://viewx.us/cn/pricing/) · [中文离线提纲](https://viewx.us/cn/meeting/) · [美国英文试访](https://viewx.us/us/)

这个中文工作台帮助产品团队在访谈真人前发现值得验证的假设。10,000 个虚构成年画像来自 26 个国家，按中国、美国、欧洲、亚洲其他国家和其余地区的市场探索顺序设置配额。研究报告区分模型模拟、规则模拟和研究者填写的验证笔记。任何模拟结果均不能用于推断真实人群比例、实际消费行为或证明市场规模。

## 中国和美国研究入口

[中文甄别演练](https://viewx.us/?src=cn-library#screen/buyer)和[美国甄别演练](https://viewx.us/us/library/?demo=pickup&screen=1)提供甄别题、选择依据和改约建议。另可用[试衣走查](https://viewx.us/cn/fit/)与[视频面试练习](https://viewx.us/us/video/)准备真人访谈。

[中立提问练习](https://viewx.us/cn/probes/)与[英文问题检查器](https://viewx.us/us/probes/)可以免费使用。

[中文双人预览](https://viewx.us/?src=cn-library#demo/buyer)和[美国取货预览](https://viewx.us/us/library/?demo=pickup)展示两个独立的合成案例。查看经历、替代做法与核实方法不扣轮次。中文可进入双人拟题，英文可调整小组。提交后才生成报告。真人访谈可使用[门店缺码访谈卡](https://viewx.us/cn/size/)和[美国取货走查表](https://viewx.us/us/pickup/)，两页均可单独下载和打印。

中英文向量搜索最多支持 480 个字符，长句可展开编辑，粘贴超长文本时先在本地删减。开发服务运行后，用 `npm run test:editor`、`npm run test:preview`、`npm run test:retail`、`npm run test:discovery` 和 `node scripts/exclusions-smoke.mjs` 验证两地预览、下载、用量与双语检索。用量验证只允许本机。

中文[一页访谈核对表](public/cn/meeting/field-sheet.pdf)可直接打印。要改假设报价，请从[中文提纲](https://viewx.us/cn/meeting/)下载单文件，使用浏览器断网打开。HTML 支持改价和四类对照演练。联网后可把当前报价带回四人草稿，或点页面末尾「下一组该找谁」按观察结果去找其他画像。打开在线工作台才需要网络，挑选和预览不扣轮次。自定义报价会出现在下载文件和打开草稿的链接片段中，无需录入个人或公司信息。

[美国英语试访](https://viewx.us/us/)可下载英文六问、做规则试访、导出反例。可用[费用估算](https://viewx.us/us/#plans)填写本月预计用量与可用余额，计算还需购买的研究包。会前和会后已有的额度会影响结果，实际以中文工作台为准。假设报价由研究者设定，真实购买 20 轮研究包仍为 19 美元。下载提纲不会创建工作区。

`npm run examples` 会同时刷新离线文件。更新核对表内容或会议演练数据后可用 `npm run build:field-sheet` 重新生成 A4 PDF，要求本地 Chrome、Playwright 和 Poppler。启动本地服务后可运行 `npm run test:dual`，使用 `node scripts/dual-test.mjs --live` 只读核验已部署的双市场页面。

## 行业专家

[进入行业专家库](https://viewx.us/?src=cn-experts#experts) · [同业双人评审草稿](https://viewx.us/?src=cn-experts#experts/pair/1) · [八份中文提纲](https://viewx.us/cn/experts/) · [美国英文版](https://viewx.us/us/experts/)

第 006 轮在原有 10,000 份合成画像中选出 52 份，补充管理与创新两种视角，各 26 份。中国与美国各 20 份，另三个区域各 4 份。可按地区、行业和方向浏览，亦可直接搜“组织变革”“设计思维”或“物流创新专家”。打开卡片可看虚构案例、方法、适用边界和留给真人的追问。职业相似不代表具备该专长。

从同业双人草稿开始，修改问题后再提交。浏览、下载提纲与预览草稿免费。专家评审和每次追问各用 1 轮研究额度，使用规则模拟，不调用模型。结果只能帮助准备真人访谈。美国页面支持英文草稿、模拟及 TXT 下载。

运行 `npm run export` 生成全量 CSV 和单独的 `artifacts/wanxiang-experts.csv`。后者保留美国画像的英文原文。启动本地服务后用 `npm run test:experts` 验证评审和追问，用 `node scripts/expert-test.mjs --live` 核对线上页面和草稿，线上不提交模拟。

## 约访与试点准备

[专家招募甄别题](https://viewx.us/cn/screen/)覆盖八个行业、16 个合成案例。点「复制提问」可以取走开场白和三道题，研究员的排除条件不在复制内容内。下载 HTML 可离线切换行业。需要在现场对照不同角色时，联网打开双人草稿。

[英文试点比较表](https://viewx.us/us/pilot/)适合对比配送、门店取货和面试排期。选择同一口径，把未核实的结果单列，检查何时该暂停。输入的计数只在浏览器处理，不会带入模拟。两种工具均可免费使用，确认运行评审才计轮次。

`npm run test:field` 在本地核对两条路径的草稿、模拟与导出。线上以 `node scripts/field-test.mjs --live` 检查下载及跳转，不提交研究。

## 选人和找相似

在画像库里描述人群，例如“上海接娃的职场父母”或者“在深圳做硬件开发、自己不能拍板买工具的人”。点「筛选」限定年龄、性别、城市或标签，打开详情后用左右键翻看。点「找相似」会排除起点本人，保留筛选，并可返回原页。点「选前 4 人」后可以增删小组成员，提交模拟访谈才消耗研究额度。

检索在本站 Worker 内用预建的稀疏 TF-IDF 索引计算，按余弦相似度和需求覆盖度排序，对原文命中加权。不调用 Workers AI。第 002 轮的词库有 96 组概念，683 个短语。仅能识别已有概念和部分中文表达，复杂否定、多地并列和新领域可能漏识别。先看「识别到」和卡片，结合原始资料复核，切勿输入个人隐私或商业秘密。

## 完成一次研究

1. 打开[定价研究示例](https://viewx.us/examples/price/)，点「使用此模板」。也可以按地区、职业、标签与年龄筛选，点击加号组建自己的小组。
2. 修改价格、场景或问题，避免填写个人隐私和商业机密。发起访谈后查看每个画像的顾虑和适合问真人的问题。每项研究最多 8 轮，可下载 Markdown 报告。选择本轮仅用规则模拟时不调用模型。若后续启用模型，近期问答可能作为研究历史传入。
3. 通过真人访谈验证，写入去标识化笔记。评价模板研究会帮助系统选择推荐顺序。报告可在右上角删除，已用额度不会恢复。
4. 浏览和试访无需操作密钥。清除浏览数据前，请先导出想要保留的报告。购买研究包时请妥善保存恢复密钥。需要找回余额时，到[价格与用量](https://viewx.us/#billing)展开「已有研究包？找回余额」。

还有[咖啡购买决策](https://viewx.us/examples/purchase/)和[健身应用首次体验](https://viewx.us/examples/onboarding/)两个入口。示例用本地规则生成，浏览示例不消耗 AI 调用。

## 自动执行的任务

| 运行位置 | 当前能力 | 边界 |
| --- | --- | --- |
| Cloudflare Worker | 画像检索、访问控制和每分钟请求限制 | 访客工作区不等于唯一自然人 |
| Workspace 对象 | 独立 SQLite、已验证的工作区、额度、研究笔记与报告 | 不向公共统计库复制报告正文和笔记 |
| 访谈 Agent | 规划、按角色模拟、主题归纳、输出校验 | 线上 Workers AI 每天 UTC 全站最多 20 次。调用失败也计入。超限或校验不通过使用本地规则，报告注明模式 |
| Catalog 对象 | 质检、评价去重、按阈值调整推荐和回退、按日汇总 | 每天 00:19 UTC 定时运行，也可由当天首次打开工作区触发。不会擅自改价、发广告或提交代码 |
| Stripe 研究包 | 启用受限密钥后可以发起结账。付款返回或定时核对，确认支付后幂等发放 20 轮 | 商户核对退款和争议。没有真实订单时不会计入营收 |
| Ledger 对象 | 可选的 Pro 和 Team 月订阅接口，独立记录收退款 | 首发未启用，待验证复购后再决定是否试点 |

首发定价为免费每月 8 轮，另购研究包每 20 轮 19 美元，一次付清。购买的是模拟轮次，不保证每轮都由大模型生成。研究包余额不失效，先扣免费额度。正式 Stripe 结账已启用，已验证金额、订单复用与未支付不发放。未执行真实扣款。按运营者选择，只主动核验万象订单，未开通跨项目通知。[查看验收结果与核验周期](docs/packs.md)。

## 开发与测试

使用 Node 22.18 以上版本与 npm。锁文件固定运行和测试依赖。

```sh
npm ci
npm run dev
```

打开 http://127.0.0.1:8787 。开发配置不绑定线上模型或生产数据库。仅当开发者主动配置本机的 .dev.vars 时才启用可选集成。开发期间避免填写正式支付密钥。

```sh
npm run index:vectors
npm test
npm run test:limits
npm run test:workspace
node scripts/workspace-test.mjs --alarm
node scripts/pack-webhook-test.mjs
npm run test:e2e
node scripts/vector-smoke.mjs
npm run export
npm run examples
npm run check
```

- 单元测试使用离线数据和模拟服务。限额、工作区和订单集成测试通过独立的 Miniflare 临时端口运行。带 --alarm 的测试会多等待约一分钟，验证买家没有返回网站时的到账行为。
- 端到端测试需要本机运行开发服务和安装 Google Chrome。它只应针对本地站点运行。脚本 scripts/check-site.mjs 用于线上页面核验，不会提交研究或创建订单。
- 导出文件 data/personas-10000.csv 带 UTF-8 BOM，适合在表格工具打开。复制对外资料时只选择需要的单个文件，禁止分享整个 data 目录。data/owner.json 是私有运营令牌，仅限本机使用。
- 生产配置由 scripts/production.mjs 基于 wrangler.jsonc 生成，加入线上源和 Workers AI。变更站点名称、域名或迁移到其他账户时，核对配置、站点地图、运营脚本和 Stripe 回跳地址。部署命令 npm run deploy 保留既有 Worker Secrets。

## 运营者

公开仓库包含检索测试样例。运行 `scripts/rounds.mjs` 需要本地迭代记录，运行 `scripts/growth-snapshot.mjs` 需要运营权限。开发和单元测试无需这些记录或权限。

- 在原部署环境执行 `npm run ops`，使用受保护的接口查看 10,000 份画像的质检、模板评分、过往日志、站点计数和支付汇总。测试记录与正式研究包订单分开。工作区、新研究和调用计数包含上线验证与访客重建，不等于去重客户或市场需求。
- 接入[一次性收款](docs/packs.md)需要专用受限密钥。可用 `npx wrangler secret put STRIPE_PACK_KEY --config wrangler.production.json` 安全设置。禁止将正式密钥写入仓库、日志、命令参数或工作区笔记。每次配置后核对项目、模式、金额与返回流程。
- 工作区会在创建结账后启动核验闹钟，支付确认与新增额度在同一事务中完成。核验中断后可在「价格与用量」手动复核。以 Stripe 的实收、退款、费用及真实运营成本复盘。不能将收款总额直接计为利润。
- 没有自动花钱获客、无人处理争议或自主决定商业条款的机制。

## 方法与配置

[画像库](docs/personas.md) · [图片来源与完整提示词](docs/portraits.md) · [访谈推演](docs/research.md) · [工作区](docs/workspaces.md) · [运营规则](docs/operations.md) · [可选月订阅](docs/billing.md)

前 16 张虚构肖像由内置 imagegen 生成并按格拆分，其他头像为本地组合的 SVG 插画。图标使用 Lucide，许可证见 public/lucide-license.txt。
