# 运维手册：微信心理量表测评平台 MVP

## 1. 系统组件
- **Next.js 前端**：用户在微信内访问的 H5 量表页（默认端口 3000）。
- **NestJS API**：承载授权、量表查询、提交与审计逻辑（默认端口 4000）。
- **MongoDB**：存储参与者档案、提交记录、评分结果与审计日志（默认端口 27020，启用字段级加密）。
- **定时任务**：`CleanupExpiredDataJob` 每日清理超过 30 天的数据并记录审计。
- **导出脚本**：`scripts/export_submissions.ts` 可按时间段导出评分结果。

## 2. 启动与部署
### Docker 本地运行
```bash
docker compose up -d
```
- 前端：http://localhost:3000
- API：http://localhost:4000
- MongoDB：mongodb://root:example@localhost:27020/?authSource=admin

首次启动前可执行 `pnpm install` 以减少容器内安装时间。生产部署建议分别构建前后端产物，并使用云端 MongoDB 或托管 Atlas。

## 3. 环境变量
- 所有变量说明与默认值均可在仓库根目录的 `.env.example` 中查阅。
- 本地运行时推荐复制该文件为 `.env` 或 `.env.local`，仅覆盖当前环境所需的键值。
- 宿主机执行工具脚本可借助 `.env.local` 或直接在命令前注入临时变量，生产环境需通过密钥管理系统分发敏感配置。
- 生产部署时请显式设置 `MONGO_DATA_DIR`（例如 `/data/psych-mongo`）与 `MONGO_BACKUP_DIR`（例如 `/data/psych-mongo-backups`），确保挂载到受监控的磁盘并纳入主机备份策略。

## 4. 例行操作
### 4.1 导出 30 天内的评分结果
**容器内执行（推荐）**
```bash
docker compose exec api pnpm tsx scripts/export_submissions.ts \
  --start "2025-09-01T00:00:00Z" \
  --end "2025-09-30T23:59:59Z" \
  --format both \
  --output-dir ./exports
```

**宿主机执行**
```bash
MONGODB_URI="mongodb://localhost:27020/assessments?replicaSet=rs0&directConnection=true" \
pnpm tsx scripts/export_submissions.ts \
  --start "2025-09-01T00:00:00Z" \
  --end "2025-09-30T23:59:59Z" \
  --format both \
  --output-dir ./exports
```
- 宿主机方式需确认 Docker 映射 27020 端口，并确保当前用户对 `exports/` 目录拥有写权限。
- `--dry-run` 可预览记录数量与时间范围。
- 成功执行会在 `export_audit_logs` 中写入审计条目，同时输出 CSV/JSON 文件及对应校验和。

### 4.4 查询测评即时结果
- 前端提交后会立即展示文字解读，同时接口 `POST /assessments/:code/submissions` 的响应中包含相同结构的数据。
- 运营可通过 `GET /submissions/me`（携带 `wx_openid_token` Cookie）查看最近一次提交的所有维度解读，包含 `dimensionInterpretations` 字段。
- 导出脚本生成的 CSV/JSON 也新增 `维度解读` 列/字段，便于离线复核。

### 4.5 MongoDB 数据持久化与备份
- `docker compose` 默认将 Mongo 挂载到 `${MONGO_DATA_DIR}`；生产环境请将该变量指向宿主机的持久路径（如 `/data/psych-mongo`）。目录需具备读写权限并纳入磁盘监控。
- 备份容器 `mongo-backup` 会按 `${MONGO_BACKUP_INTERVAL_SECONDS}`（默认每日）执行 `mongodump --archive --gzip`，输出至 `${MONGO_BACKUP_DIR}`，并根据 `${MONGO_BACKUP_RETENTION_DAYS}` 自动清理过期备份。默认备份目录可设置为 `/data/backup/psych-mongo-backups`。
- 手动触发一次备份：`docker compose run --rm mongo-backup bash /scripts/run-backup.sh`；恢复时可通过 `mongorestore --gzip --archive=<file>` 在停机窗口导入数据。

### 4.2 清理过期数据
- 自动任务每日 01:00 运行，如需手动触发可执行：
```bash
pnpm nx start api   # 确保 API 与定时任务运行
```
- 日志中会输出删除的提交/评分数量，并写入 `export_audit_logs`，`notes` 标记为 `RETENTION_PURGE`。

### 4.3 监控与日志
- 结构化事件日志（consent/score/retention）通过 `EventsLogger` 输出，可接入集中式日志系统。
- Prometheus 指标暴露在 `/metrics`：主要包括请求时延、请求次数。

## 5. 故障排查
| 场景 | 处理步骤 |
| ---- | -------- |
| 前端提示“授权失败” | 检查 `/wechat/callback` 是否配置正确的重定向域名；验证 `WECHAT_*` 环境变量。 |
| API 返回 409 | 用户已提交，确认是否需要重置提交记录或等待清理任务执行。 |
| 导出脚本失败 | 核对 `MONGODB_URI`、`EXPORT_OPERATOR`、输出目录权限；查看脚本输出的 JSON 错误信息。 |
| FLE 相关报错 | 检查 `keys/master-key.bin` 是否存在且长度 96 字节；确保服务具备读取权限。 |
| Mongo 连接失败 | 确认数据库地址及认证信息，与容器网络配置是否一致。 |

## 6. 安全与合规
- 所有敏感字段均需通过 HTTPS 访问；生产部署必须配置 TLS。
- 评分结果仅用于匿名分析，不在前端展示分数；若需人工复核，通过导出脚本下载并使用受控环境查看。
- 30 天保留期严格执行，定期审查 `export_audit_logs` 确认清理流程正常。
- 危机干预信息需每季度校验一次，确保热线可达；若地区政策调整，及时更新文案。

## 7. 变更与发布
- 合并前需通过 `pnpm nx lint`、`pnpm vitest run`、`pnpm playwright test`（可指定 Playwright 测试目录）等质量门槛。
- 发布到生产前建议执行一次 `pnpm tsx scripts/export_submissions.ts --dry-run` 验证审计链路，并模拟导出/清理流程。
