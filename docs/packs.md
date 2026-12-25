# 研究次数包

每包 19 美元，含 20 轮研究。用户在 Stripe 托管页确认一次银行卡支付，无订阅、自动续费或自动补充余额。这个模块只调用 [创建 Checkout Session](https://docs.stripe.com/api/checkout/sessions/create) 和 [读取 Checkout Session](https://docs.stripe.com/api/checkout/sessions/retrieve) 两个方法。无需准备 Price ID。商品名称和单价随订单提交。商户侧可能看到 Stripe 根据这些数据产生的商品或付款记录。

## 当前正式环境

当前 `APP_ORIGIN` 为 `https://viewx.us`。新订单成功回到 `/?billing=pack`，取消回到 `/?billing=cancel`。所有新订单从主站发起。已有订单可以继续核对，凭购买时保存的密钥在价格页找回余额。更改绑定后可用 `npm run test:workspace` 在无外部访问的模拟环境检查两种返回地址与跨域恢复。

研究包使用独立的 Stripe 受限密钥，仅授予 Checkout Sessions 写入权限。付款方式用 `allowed_payment_method_types` 限定为银行卡。

正式验收已打开 Stripe 托管的「万象用户研究 · 20 轮研究次数包」，确认显示 US$19.00。重复打开结账复用同一会话，主动核对未付款订单后余额保持 0 轮。验收未填写卡号或提交付款。成功付款、关页后发放、并发去重通过本地模拟验证，首笔真实入账及结算仍需以 Stripe 记录为准。

**运营者选择仅查询万象订单。** Stripe 端没有为本项目订阅全账户 Checkout 事件，研究包专用通知密钥也没有配置。用户回到站点会触发核验，关闭页面后由工作区定时器约 1 分钟后开始核验，每隔约 5 分钟重试，持续约 2 小时。超出窗口可在价格页点击「核对付款」。只查询本工作区在 Stripe 创建并保存的会话，不列出商户的其他账单。若网络故障跨越整个重试窗口，发放可能延迟。

代码中的 `/api/pack/webhook` 处理器预留给完成事件隔离的环境。未配置独立验签密钥时不处理事件。上线即时通知前需确认事件隔离或另行取得授权，独立配置 `STRIPE_PACK_WEBHOOK_SECRET`，验签并复核对应订单。当前禁止将共享商户账户的全部结账事件转发到本项目。扩展到延迟支付或订阅前应先完成对应的 Webhook 接入和验收。运行 `node scripts/pack-webhook-test.mjs` 可离线验证签名、项目过滤、延迟到账和通知重放。

## 配置与试运行

1. 在 Stripe 测试环境创建[受限密钥](https://docs.stripe.com/keys)，仅给 Checkout Sessions 写入权限，供创建和读取订单。按商户实际权限验证两项操作。程序只能识别密钥前缀，无法确认密钥是否持有多余权限。
2. 在服务端设置 `APP_ORIGIN` 为站点的 HTTPS 源，包含协议和域名，无路径、凭据或查询参数。测试模式允许本地 HTTP。将 `STRIPE_PACK_KEY` 作为 Worker Secret 注入。测试密钥以 `rk_test_` 开头，正式密钥以 `rk_live_` 开头。未配置时关闭次数包支付。不要将密钥放入网页、代码仓库或日志。
3. 在测试环境检查支付成功、取消、过期、网络中断、重复刷新、切换工作区和重启恢复。同一笔成功订单应只增加 20 轮。测试订单和权益必须与生产环境隔离。离线测试命令为 `node --test test/packs.test.mjs`，使用模拟网络响应，无法代替商户联调。

## 接口与记账

- `initPacks(env, client?)` 返回 `enabled`、`mode`、`create` 和 `check`。在测试中可传模拟 Stripe 客户端。应用只保存工作区 ID、随机订单号和核对所需的支付标识，避免传入登录凭据、联系方式或研究内容。
- 服务端生成随机订单号并存储创建时间。调用 `create(workspace, order, createdAtSeconds)` 返回 `{ id, url }`。首次请求失败后，10 秒内使用原订单号与时间重试，保持 [Stripe 幂等参数](https://docs.stripe.com/api/idempotent_requests)不变。若超过 10 秒还没有拿到会话，工作区没有向用户返回过链接，下次重试时会新建订单。已经发出链接的订单会始终复核原会话。Checkout 的过期时间为订单创建后 30 分钟加 10 秒，给 Stripe 的最短时限预留传输时间。
- `/?billing=pack` 与 `/?billing=cancel` 只是页面跳转。服务端用已保存的订单调用 `check(workspace, order, sessionId)`。它核对环境、单次付款模式、美元金额、订单号、项目及工作区。只有状态为 `complete` 且支付状态为 `paid` 时才返回 `{ status: 'paid' }`。其余返回 `expired` 或 `open`，未完成时可能附带可继续结账的网址。信息不匹配或查询失败均不可入账。
- 工作区负责定期查询未结清订单、按订单去重和原子增加余额。支付链接只交给对应工作区。关闭浏览器、刷新、重复查询或网络中断不应产生重复权益。

本模块不调用客户、商品、价格、退款、绑卡或 Webhook 接口。它无法自动识别支付完成后的退款和拒付。运营者需要在 Stripe 核对退款、拒付、手续费和税费，单独处理相应余额调整。收款总额不能直接作为利润。
