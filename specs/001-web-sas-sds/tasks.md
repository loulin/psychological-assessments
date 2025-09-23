# Tasks: 微信心理量表测评平台

**分支**: `001-web-sas-sds`  
**依据**: specs/001-web-sas-sds/spec.md、plan.md、research.md、data-model.md、contracts/、quickstart.md

## 阶段 3.1：基础搭建
- [X] T001 在仓库根目录初始化 Nx 工作区，创建 `apps/web` (Next.js) 与 `apps/api` (NestJS) 以及 `packages` 骨架，生成 `nx.json`、`workspace.json`、`package.json`。
- [X] T002 配置 pnpm workspace，安装 Next.js 14、NestJS 10、Prisma Mongo 驱动、Vitest、Jest、Playwright 等基础依赖，并更新 `pnpm-workspace.yaml`。
- [X] T003 编写通用 TypeScript/ESLint/Prettier 配置（`tsconfig.base.json`、`.eslintrc.js`、`.prettierrc`），同步到 Nx lint/format target。
- [X] T004 补充环境变量样例（`.env.example`）与 `packages/config/env.schema.ts`，覆盖 WECHAT、MONGODB、ENCRYPTION_KEY_PATH、EXPORT_OPERATOR 等键。

## 阶段 3.2：合规与安全防护
- [X] T005 在 `apps/web/content/consent.md` 撰写知情同意与隐私文案，并在微信入口页渲染。
- [X] T006 新建 `apps/web/app/(assessment)/crisis-resources.json` 与危机横幅组件，确保提供热线/求助链接。
- [X] T007 在 `packages/config/encryption.ts` 实现 Mongo FLE 密钥加载与 OpenID HMAC 工具，并接入 NestJS Config 模块。
- [X] T008 在 `packages/config/retention.ts` 定义 30 天数据保留常量与辅助函数，供清理任务调用。

## 阶段 3.3：测试优先 (TDD)
- [X] T009 [P] 在 `packages/scoring/__tests__/sas-sds.spec.ts` 编写 SAS/SDS 评分单元测试（含反向计分、标准分指数）。
- [X] T010 [P] 在 `packages/scoring/__tests__/scl90.spec.ts` 编写 SCL-90 九大因子、GSI/PST/PSDI 测试。
- [X] T011 [P] 使用 Pactum 为 `GET /assessments` 编写契约测试（`apps/api/test/contract/assessments.get.spec.ts`）。
- [X] T012 [P] 为 `GET /submissions/me` 编写契约测试（`apps/api/test/contract/submissions.me.get.spec.ts`）。
- [X] T013 [P] 为 `POST /assessments/{code}/submissions` 编写契约测试（`apps/api/test/contract/assessments.post.spec.ts`）。
- [X] T014 [P] 在 `scripts/__tests__/export_submissions.contract.spec.ts` 编写导出脚本契约测试，校验 CLI 参数与审计写入。
- [X] T015 [P] 在 `tests/e2e/assessment-first-run.spec.ts` 使用 Playwright 覆盖首次作答流程（无分数展示、提示后台处理）。
- [X] T016 [P] 在 `tests/e2e/assessment-repeat-blocked.spec.ts` 覆盖重复进入被阻止并引导求助的流程。
- [X] T017 [P] 在 `apps/web/tests/a11y/crisis-banner.a11y.spec.ts` 添加危机横幅无障碍检查（ARIA、对比度、键盘导航）。

## 阶段 3.4：核心实现
- [X] T018 [P] 在 `packages/scoring/src/sas.ts` 实现 SAS 配置与纯函数评分（读取 YAML）。
- [X] T019 [P] 在 `packages/scoring/src/sds.ts` 实现 SDS 配置与纯函数评分。
- [X] T020 [P] 在 `packages/scoring/src/scl90.ts` 实现 SCL-90 配置与纯函数评分。
- [X] T021 整理评分入口 `packages/scoring/src/index.ts`，导出统一 API 与算法元数据。
- [X] T022 [P] 编写 `scripts/bootstrap_instruments.ts`，将 YAML 配置同步至 Mongo `instrument_catalog` 集合。
- [X] T023 实现 NestJS 数据库模块 `apps/api/src/database/database.module.ts`，集成 Prisma Mongo 与 FLE 钩子。
- [X] T024 [P] 在 `apps/api/src/modules/participants/participants.repository.ts` 创建参与者仓储与 Zod 校验。
- [X] T025 [P] 在 `apps/api/src/modules/submissions/submissions.repository.ts` 创建作答仓储与校验。
- [X] T026 [P] 在 `apps/api/src/modules/scores/scores.repository.ts` 创建评分结果仓储与映射。
- [X] T027 [P] 在 `apps/api/src/modules/exports/export-audit.repository.ts` 创建导出审计仓储。
- [X] T028 组装 NestJS 应用模块（`apps/api/src/app.module.ts`、`assessments.module.ts`），引入 scoring 包。
- [X] T029 实现 `GET /assessments` 控制器与 DTO（`assessments.controller.ts`）。
- [X] T030 实现 `GET /submissions/me` 控制器，包含重复作答拦截逻辑。
- [X] T031 实现 `POST /assessments/{code}/submissions` 控制器，串联评分、审计、返回提交结果。
- [X] T032 实现导出 CLI `scripts/export_submissions.ts`（过滤、评分复用、文件输出、审计写入）。
- [X] T033 在 `apps/web/app/api/wechat/callback/route.ts` 落地微信 OAuth 回调，保存 OpenID 会话。
- [X] T034 在 `apps/web/app/(assessment)/page.tsx` 搭建量表选择页，展示 consent 与量表列表。
- [X] T035 在 `apps/web/app/(assessment)/[code]/page.tsx` 实现答题界面（进度、自动保存、表单校验）。
- [X] T036 在 `apps/web/app/(assessment)/complete/page.tsx` 实现完成页面与重复访问拦截提示。

## 阶段 3.5：集成、监控与合规运营
- [X] T037 新建清理任务 `apps/api/src/jobs/cleanup-expired-data.job.ts`，删除 30 天前数据并记录审计。
- [X] T038 在 `apps/api/src/telemetry/events.logger.ts` 输出 consent/score/retention 结构化日志。
- [X] T039 在 `apps/api/src/telemetry/metrics.module.ts` 集成监控与请求日志（覆盖 consent、scoring、导出）。
- [X] T040 在 `apps/web/app/(assessment)/hooks/useAccessibilityPrefs.ts` 同步危机资源与无障碍偏好存储。

## 阶段 3.6：收尾与文档
- [X] T041 [P] 扩展前端单测 `apps/web/components/__tests__/assessment-flow.spec.tsx`，覆盖异常分支与危机提示。
- [X] T042 [P] 扩展 Jest 单测 `apps/api/src/modules/exports/__tests__/export-audit.service.spec.ts`，验证审计写入及异常处理。
- [X] T043 [P] 编写性能基准 `scripts/__tests__/scoring-performance.bench.ts`，验证 1k 份提交处理 < 90 秒。
- [X] T044 [P] 整理运维手册 `docs/runbook/assessments-mvp.md`（部署、导出、清理流程）。

## 依赖关系
- 基础搭建 T001-T004 完成后方可进入后续阶段。
- 合规任务 T005-T008 需在核心实现前就绪，确保设计符合宪章要求。
- 测试任务 T009-T017 必须在相关实现之前完成，以维持 TDD 节奏。
- 核心实现 T018-T036 遵循“仓储 → 控制器 → 前端/脚本”的顺序。
- 集成与监控 T037-T040 依赖核心功能可运行。
- 收尾与文档 T041-T044 最后执行，确保整体质量与运营准备。

## 并行执行示例
```bash
task-agent run T009 T010 T011 T012  # 并行编写评分与契约测试

task-agent run T024 T025 T026       # 并行实现各仓储层（不同文件）

task-agent run T041 T042 T043       # 收尾阶段测试与基准并行
```
