# 前端与后端测试方法

本文档汇总了当前项目的主要测试类型与执行方式，便于本地开发与 CI 环节快速对齐。

## 约定与准备

- 所有命令均在项目根目录运行。
- 默认使用 `pnpm`，确保已执行 `pnpm install`。
- 若需运行 Docker 相关依赖（例如 MongoDB 副本集），优先通过 `docker compose up -d` 启动。

## 单元与集成测试

- **通用单测（Vitest）**：`pnpm vitest run`
  - 覆盖前端组件、共享包与脚本。
  - `apps/web` 目录下的 React 测试自动使用 `jsdom` 环境。
- **API 模块测试（NestJS + Vitest）**：`pnpm nx run api:test`
  - 包含会话、审计等模块的集成测试。
  - 默认跳过耗时的导出脚本契约用例，如需执行请设置 `RUN_EXPORT_CONTRACT_TESTS=true`。

## 端到端与可访问性

- **Playwright 场景回归**：`pnpm playwright test`
  - 覆盖核心 H5 流程与关键交互。
- **Vitest a11y 快照**：收录于 `apps/web/tests/a11y`，随 `pnpm vitest run` 一并执行。

## 静态检查

- **Lint（ESLint）**：`pnpm nx run-many --target=lint --all`
  - 约束 TypeScript/React 与 NestJS 代码风格。
- **类型检查**：`pnpm tsc -b`
  - 利用项目根 `tsconfig.json`，对全量应用与包执行增量构建式类型校验。

## 合同与脚本测试

- **导出脚本契约测试**：
  - 快速失败场景：`pnpm vitest run --config vitest.config.mts scripts/__tests__/export_submissions.contract.spec.ts`
  - 完整 dry-run 场景：`RUN_EXPORT_CONTRACT_TESTS=true pnpm vitest run --config vitest.config.mts scripts/__tests__/export_submissions.contract.spec.ts`
  - 需要本地 MongoDB 副本集，默认指向 `mongodb://127.0.0.1:27020/assessments`。

## 常见问题

- `act(...) is not supported`：确认已使用 `NODE_ENV=test` 执行 Vitest（配置中已自动设置）。
- 合同测试超时：检查 `RUN_EXPORT_CONTRACT_TESTS` 是否开启及 MongoDB 是否连通。
