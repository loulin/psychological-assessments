# 数据模型设计

## VerificationToken
- **描述**：一次性免密验证令牌，绑定单个 openid，对应 10 分钟有效期。
- **关键字段**：
  - `tokenId` (string, uuid)：主键。
  - `openid` (string)：微信用户标识；字段级加密。
  - `expiresAt` (Date)：生成时间 +10 分钟。
  - `consumedAt` (Date | null)：首次被验证时写入。
  - `channel` (enum: `keyword`, `subscribe`)：触发来源。
  - `redirectPath` (string)：验证成功后前端跳转路径（默认量表首页）。
- **约束**：
  - 未过期且 `consumedAt` 为空时才可用于验证。
  - 同一 openid 在有效期内最多存在 1 条未消费记录。
- **索引**：
  - `{ tokenId: 1 }` 唯一索引。
  - `{ openid: 1, consumedAt: 1 }` 支持查询回溯。
  - TTL 索引基于 `expiresAt`，自动清理过期记录。

## IdentityCache
- **描述**：缓存已验证 openid 的中长期认证状态，默认有效期 30 天。
- **关键字段**：
  - `openid` (string)：主键，字段级加密。
  - `verifiedAt` (Date)：最近一次成功验证时间。
  - `expiresAt` (Date)：`verifiedAt` +30 天。
  - `lastAccessedAt` (Date)：最近一次通过缓存进入量表的时间。
  - `revocationReason` (string | null)：缓存失效原因（手动撤销、过期等）。
- **约束**：
  - 任何访问必须在 `expiresAt` 之前。
  - 重新验证时应刷新 `verifiedAt`、`expiresAt` 与 `lastAccessedAt`。
- **索引**：
  - `{ openid: 1 }` 唯一索引。
  - `{ expiresAt: 1 }` 以便批量清理过期缓存。

## VerificationAudit (轻量可选)
- **描述**：记录关键操作的稀疏审计条目以支持指标统计。
- **关键字段**：
  - `eventId` (string, uuid)：主键。
  - `openid` (string, 加密)：关联用户。
  - `eventType` (enum: `token.generated`, `token.expired`, `token.consumed`, `cache.hit`, `cache.miss`)。
  - `timestamp` (Date)：事件发生时间。
  - `metadata` (object)：补充信息，如触发源、错误原因。
- **约束**：
  - 审计写入不影响业务流程，失败时需降级记录基础日志。
- **索引**：
  - `{ eventType: 1, timestamp: -1 }` 用于监控报表。
  - `{ openid: 1, timestamp: -1 }` 支持定位个体问题。

## 关系说明
- `VerificationToken.openid` → `IdentityCache.openid`（在消费令牌时刷新或创建缓存）。
- `VerificationAudit.openid` → `IdentityCache.openid`（非必需关系，便于追踪）。

## 数据生命周期
- 令牌在消费或过期后自动清理，最长保留 10 分钟。
- 缓存在 30 天后自动失效，可由运营手动撤销。
- 审计日志保留期由合规策略决定（建议 180 天，待数据治理策略确认）。

