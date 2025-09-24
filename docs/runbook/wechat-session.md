# 运维手册：微信公众号免密会话

## 1. 功能概览
- 关键字或关注事件触发一次性验证链接。
- 链接 10 分钟有效，首次打开消费 token 并创建 30 天缓存。
- 命中缓存的用户直接跳转量表入口，仍可访问无障碍与危机提示。

## 2. 前置准备
- `.env` 中配置 `WECHAT_MESSAGE_TOKEN`、`WECHAT_ENCODING_AES_KEY`、`WECHAT_SESSION_REDIRECT_BASE`。
- WeChat 服务器回调地址指向 `https://<公开域名>/api/v1/wechat/official-account/events`。
- 使用 `ngrok http 4000` 或等效隧道将本地 API 暴露给微信平台。

## 3. 联调步骤
1. 启动服务：
   ```bash
   pnpm nx serve api
   pnpm nx serve web
   ```
2. 在微信后台校验服务器：输入 `Token=WECHAT_MESSAGE_TOKEN`、`EncodingAESKey=WECHAT_ENCODING_AES_KEY`。
3. 关注测试号并发送“测评”，确认回执包含一次性链接。
4. 打开链接：
   - 浏览器访问 `/wechat/session?token=...`，预计 2 次 API 调用（`status` → `consume`）。
   - 浏览器最终跳转 `/assessments?session=verified`。
5. 重复打开原链接，观察 `session=cache` 并跳过 consent。
6. 模拟异常：
   - 转发链接 → 页面提示无效，并在 `/metrics` 中看到 `wechat_session_errors_total{reason="token_not_found"}` 增长。
   - 手动将 MongoDB 中 `IdentityCache.revocationReason` 设置为 `locked_by_operator`，再次打开返回 423。

## 4. 指标与日志
- `wechat_session_tokens_generated_total{channel}`：生成率。
- `wechat_session_consume_outcome_total{outcome}`：消费成功/过期/锁定/重放。
- `wechat_session_status_outcome_total{outcome}`：缓存命中率与失效率。
- `wechat_session_errors_total{reason}`：错误分类（throttled、token_not_found、locked_by_operator...）。
- 结构化日志 `type=wechat-session` 携带 `eventType`、`severity`、`metadata`。

## 5. 运维操作
- **手动撤销缓存**：将 `IdentityCache.revocationReason` 设为 `manual_revoke`，用户需重新验证。
- **重新生成链接**：删除 `VerificationToken` 中的记录或等待 10 分钟 TTL。
- **清理脚本**：每日定时任务会清除过期 token / cache 并写入 `wechat-session` 事件。

## 6. 故障排查
| 现象 | 排查建议 |
| ---- | -------- |
| 微信回调 401 | 检查 `WECHAT_MESSAGE_TOKEN` 是否与微信后台一致，确认签名顺序。 |
| 验证页面停留在“正在验证” | 查看浏览器控制台网络面板，确认 `status`/`consume` 请求返回 200；检查 API 日志。 |
| 链接反复提示过期 | 核对服务器时间同步；确认 `WECHAT_SESSION_REDIRECT_BASE` 是否与前端实际域名一致。 |
| 缓存命中率低 | 通过 `/metrics` 检查 `cache.miss` 占比，确认是否存在频繁撤销或 TTL 配置异常。 |

## 7. 回滚
- 将微信服务器配置恢复为旧逻辑入口。
- 清理 MongoDB 中 `VerificationToken`、`IdentityCache`、`VerificationAudit` 新增集合。
- 撤除前端 `/wechat/session` 路由并恢复原 OAuth 逻辑（若必要）。
