# 自助订阅与收款核对

默认关闭收款。代码里没有商户密钥、支付卡号或真实订单。接入后，登录用户主动确认订阅，Stripe 按月扣款，服务端依据签名事件更新工作区权限。当前仅支持美元银行卡订阅，未接入微信支付、支付宝或人民币收单。中国市场的实际支付转化需要单独验证。

## 先在测试环境打通

1. 在 Stripe 测试环境创建两项按月定价，Pro 为 149 美元、Team 为 499 美元。选择固定单价、单件、USD、每月一次。程序会在结账前核对 [Stripe Price](https://docs.stripe.com/api/prices/object)，配置错误会停止结账。
2. 为同一环境启用 [Customer Portal](https://docs.stripe.com/customer-management/configure-portal)，只允许这两档方案。启用更新付款方式和取消订阅。升档应即时开票，降档可选择下周期生效。交付前实际验证欠费、按比例调整和取消规则。
3. 配置[签名回调](https://docs.stripe.com/webhooks)，选择本账户的 Snapshot 事件，地址为 `https://你的域名/api/billing/webhook`。本地联调可用 Stripe CLI 的 `stripe listen --forward-to http://localhost:端口/api/billing/webhook`，使用这次监听输出的签名密钥。监听的事件如下。

   - `checkout.session.completed`
   - `customer.subscription.created`、`customer.subscription.updated`、`customer.subscription.deleted`、`customer.subscription.paused`、`customer.subscription.resumed`
   - `invoice.paid`、`invoice.payment_failed`
   - `charge.succeeded`、`charge.captured`、`charge.refunded`
   - `refund.created`、`refund.updated`、`refund.failed`

4. 向服务端进程注入以下环境变量并重启。所有变量应来自同一环境和账户。只使用密钥管理系统或本地、未纳入版本控制的环境文件。浏览器不需要这些密钥。

| 变量 | 取值 |
| --- | --- |
| `APP_ORIGIN` | 用户访问的 HTTPS 源，包含协议和必要端口，无路径、查询或片段。测试可用本地 HTTP |
| `STRIPE_SECRET_KEY` | 测试使用 `sk_test_` 开头的服务端密钥。正式收款需替换成生产密钥 |
| `STRIPE_WEBHOOK_SECRET` | 对应回调端点的 `whsec_` 签名密钥 |
| `STRIPE_PRICE_PRO` | Pro 的 `price_` 定价 ID |
| `STRIPE_PRICE_TEAM` | Team 的 `price_` 定价 ID |

5. 用两个独立测试账号实测[结账](https://docs.stripe.com/api/checkout/sessions/create)、返回、刷新权限、[账单管理](https://docs.stripe.com/api/customer_portal/sessions/create)、续费失败、恢复、取消和退款。在 Stripe 重发同一事件并核对账本没有重复记录。正式环境需独立数据库、可恢复的账号、HTTPS、持续运行的服务器、定期备份和回调失败告警。

## 事件与权限

- 仅允许服务端从已登录会话取得工作区 ID。每个工作区独享一个 Stripe Customer，先在 SQLite 保存绑定，再创建 Checkout。重复点击会复用同一档的待支付链接。切换档位时旧链接失效。已有订阅须从门户操作。
- 支付返回页的 `?billing=success` 仅供提示。原始请求体与 `Stripe-Signature` 交给官方 SDK 校验。来自其他环境、Connect 子账户或未知 Customer 的事件不能开通权益。
- 按工作区串行处理，重新读取 [Stripe 当前订阅](https://docs.stripe.com/billing/subscriptions/webhooks)，同一事务写入结果和事件 ID。只在有效期内为单一许可、价格匹配、状态为 active 且最近发票已支付的订阅开通权益。暂停、欠费或过期会回落到免费版。仅退款不会自动取消续订，需要在门户或商户侧取消。
- Cloudflare Workers 通过原生 Fetch 和 Web Crypto 访问 Stripe 和验证回调签名，在同一 SQLite Durable Object 中通过 [transactionSync](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/#transactionsync) 原子写入。部署时通过 [Worker Secrets](https://developers.cloudflare.com/workers/configuration/secrets/) 注入密钥。本地 Node 版本可用单进程和持久化 SQLite。Stripe 拉取失败时返回错误以便重试。若回调长期中断，应在恢复后重放缺失事件并与 Stripe 账单核对。公开运营前应验证恢复流程。

## 经营数据口径

`metrics()` 只汇总本库收到的生产事件。按 [Charge](https://docs.stripe.com/api/charges/object) ID 去重，累计成功捕获的美元和已成功的退款，以美分存储。测试事件与经营数据分开。工作区对应的 Customer 应仅用于本项目，其他用途的美元扣款也会被统计。累计收款减退款仍未计入税费、通道费、拒付、获客和模型成本，不能直接当作年利润。对账时以支付平台及财务记录为准。

运行 `node --test test/billing.test.mjs` 可离线验证签名、乱序、重放、订阅变更、失败重试和收款口径。测试使用模拟网络响应，不向 Stripe 发起请求，未验证真实商户配置。
