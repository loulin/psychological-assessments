# Quickstart — 微信公众号免密会话验证

## 先决条件
- 已配置 WeChat 订阅号服务器回调 URL 指向 `api` 服务。
- 本地环境已安装 `pnpm`，完成 `pnpm install`。
- `.env` 已包含 WeChat 令牌、AppID、AppSecret、MongoDB 连接信息。

## 启动步骤
1. 启动后端：`pnpm nx serve api`，确保外网可通过隧道访问（例如 `ngrok`）。
2. 启动前端 H5：`pnpm nx serve web`，配置验证成功后的跳转路径。
3. 在 WeChat 后台把服务器配置的 `Token`、`EncodingAESKey` 更新为与 `.env` 匹配的值。

## 验证流程
1. 使用测试微信账号关注订阅号。
2. 发送关键字“测评”：
   - 观察本地日志，确认生成 10 分钟有效的验证链接。
   - 确认公众号返回的文本消息包含链接及有效期提示。
3. 在同一设备点击链接：
   - 前端打开验证页面，调用 `POST /wechat/session/consume` 并获得 200。
   - 浏览器跳转至新的「心理健康综合测评 (MHC)」，无需选择单独的量表。
   - 访问 `http://localhost:4000/metrics`，确认 `wechat_session_tokens_generated_total` 与 `wechat_session_consume_outcome_total{outcome="success"}` 计数增长。
4. 在 30 天有效期内重复打开原链接：
   - 验证 `GET /wechat/session/status` 返回缓存命中。
   - URL 将附带 `session=cache` 参数，跳过 consent 直接展示量表列表。
   - 可运行 `pnpm playwright test --grep "wechat-session-cache"` 验证自动化场景。
5. 将链接转发给另一测试账号：
   - 确认页面提示链接无效，需要对方自行发送“测评”。
   - `wechat_session_errors_total{reason="token_not_found"}` 计数增加。
6. 等待 10 分钟后再次打开旧链接：
   - 接口返回已过期，提示重新发送关键字。
   - 指标 `wechat_session_consume_outcome_total{outcome="expired"}` 增长。
7. 人工设置某 openid 为锁定状态：
   - 再次消费链接得到 423，验证风控逻辑生效。
   - 日志 `session.locked` 事件与 `wechat_session_errors_total{reason="locked_by_operator"}` 增长。

## 回滚与清理
- 删除 MongoDB 中的 `VerificationToken` 与 `IdentityCache` 测试记录。
- 在 WeChat 后台关闭服务器配置或恢复原始 URL。
