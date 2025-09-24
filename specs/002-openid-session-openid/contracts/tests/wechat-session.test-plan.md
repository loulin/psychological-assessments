# Contract Test Plan — WeChat Session API

这些测试将在实现阶段转换为 Vitest/Nest e2e 套件，初始状态预期失败，直到接口功能完成。

## POST /wechat/official-account/events
1. **生成链接**：模拟 `text`=“测评”的消息，断言响应内容包含 10 分钟有效的链接提示。
2. **关注事件回执**：模拟 `event=subscribe`，断言响应提示用户回复“测评”。
3. **频率控制**：对同一 openid 在 10 分钟内多次请求，期望响应提示稍后再试。
4. **错误关键字**：输入其他文本，响应应返回纠正指引。

## POST /wechat/session/consume
1. **首次消费成功**：使用有效 token 调用，断言 200，返回缓存到期时间、跳转路径。
2. **重复消费**：在第一次成功后再次调用，预期 410。
3. **过期 token**：模拟过期记录，预期 401 并提示重新发送“测评”。
4. **锁定状态**：当 openid 被人工冻结时返回 423。

## GET /wechat/session/status
1. **缓存命中**：令牌对应 openid 仍在 30 天内，返回 `cacheValid=true`。
2. **缓存缺失**：无缓存时返回 `needsReverify=true`。
3. **缓存过期**：过期记录返回 401 并要求重新触发。

## 安全与稽核用例
- 所有响应均不包含明文 openid。
- 过期或重复请求仍记录 `token` 与 `openid` (加密) 的审计事件。

