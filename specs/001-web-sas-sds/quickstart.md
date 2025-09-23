# Quickstart: 微信心理量表测评平台 MVP

## 1. 环境准备
1. 安装 Node.js 20 LTS、pnpm、MongoDB Shell；准备 MongoDB Atlas 项目（启用 FLE 客户端加密）。
2. 克隆仓库并切换至 `001-web-sas-sds` 分支：
   ```bash
   git checkout 001-web-sas-sds
   ```
3. 安装依赖：
   ```bash
   pnpm install
   ```
4. 复制环境变量模板：
   ```bash
   cp .env.example .env
   ```
   - 设置 `WECHAT_APP_ID`、`WECHAT_APP_SECRET`
   - 设置 `MONGODB_URI` 与 FLE 需要的 `ENCRYPTION_KEY_PATH`
   - 设置 `EXPORT_OPERATOR`（审计账号标识）

## 2. 初始化数据与配置
```bash
pnpm nx run tools:bootstrap-instruments
```
- 该脚本会将 `packages/scoring/config/*.yaml` 与数据库 `instrument_catalog` 同步。
- 确认 MongoDB 已启用 `mongodb-client-encryption` 所需的 KMS key。

## 3. 启动开发服务
```bash
pnpm nx serve web   # Next.js H5 前端
pnpm nx serve api   # NestJS 后端
```
- 默认访问地址：前端 `http://localhost:3000`，API `http://localhost:4000`
- 使用脚本模拟静默登录：
  ```bash
  pnpm ts-node scripts/mock-wechat-login.ts
  ```

## 4. 运行评分与导出脚本（MVP 测试）
```bash
pnpm ts-node scripts/export_submissions.ts --dry-run --output-dir ./exports
```
- 检查命令输出与 `export_audit_logs` 集合记录。
- 核对生成的 CSV/JSON 样例是否包含标准分、维度分与算法版本。

## 5. 测试套件
```bash
pnpm vitest run
pnpm nx run api:test
pnpm nx run api:contract-test   # schemathesis / pactum
pnpm playwright test
```
- 评分模块、导出脚本需有独立的单元测试与契约测试。
- Playwright 用例覆盖“首次作答”“重复访问受阻”“危机提示展示”场景。

## 6. 数据保留与清理验证
```bash
pnpm ts-node scripts/cleanup_expired_data.ts --dry-run
```
- 确保仅标记并删除超过 30 天的记录，同时更新审计日志。

## 7. 无障碍与危机干预检查
- 检查 `apps/web/app/(assessment)/crisis-banner.tsx` 是否包含热线与求助链接。
- 运行无障碍审查：
  ```bash
  pnpm nx run web:a11y-check
  ```

完成上述步骤后，即可进入 `/tasks` 阶段生成任务清单。
