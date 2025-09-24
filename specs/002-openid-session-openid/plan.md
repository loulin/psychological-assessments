# Implementation Plan: 微信公众号免密会话认证

**Branch**: `002-openid-session-openid` | **Date**: 2025-09-24 | **Spec**: `/Users/loulin/Documents/Code/psychological-assessments/specs/002-openid-session-openid/spec.md`
**Input**: Feature specification from `/Users/loulin/Documents/Code/psychological-assessments/specs/002-openid-session-openid/spec.md`

## Summary
为订阅号用户提供一次性免密链接替代网页登录：用户关注公众号后回复“测评”获得 10 分钟有效的验证链接，首次打开即绑定 openid 并生成 30 天缓存，再次访问可直接进入量表。后端负责生成、校验令牌与缓存状态，前端在验证页面中完成 token 消费与跳转。

## Technical Context
**Language/Version**: TypeScript 5.x（NestJS 10 + Next.js 14）  
**Primary Dependencies**: NestJS 消息处理模块、WeChat 官方账号回调、Next.js App Router、mongodb-client-encryption  
**Storage**: MongoDB Atlas（字段级加密集合，用于令牌与缓存）  
**Testing**: `pnpm nx run api:test`、`pnpm vitest run`、`pnpm playwright test` 针对关键链路  
**Target Platform**: 微信内置浏览器 H5 + Node.js 后端（Nx mono-repo）  
**Project Type**: web（Next.js 前端 + NestJS 后端）  
**Performance Goals**: 99% 关键字请求在 2s 内响应；97% 验证链接首开成功；90% 用户在 30 天内无需重新验证  
**Constraints**: 订阅号接口频率限制、一次性令牌 10 分钟 TTL、缓存 30 天 TTL、不得暴露 openid  
**Scale/Scope**: 覆盖全部量表入口，预计每月 5k-10k 次验证请求，后续支持扩展至更多关键字触发

## Constitution Check
- **Validated Instruments First**: 量表内容与评分逻辑未变，仅替换身份验证入口；研究文档确认沿用现有验证证据与人口适用范围。
- **Ethical Data Stewardship**: 令牌与缓存存储在加密集合，保留期分别为 10 分钟与 30 天；响应中不透出 openid，遵循最小化原则。
- **Participant Safety & Accessibility**: 验证成功后仍展示原有同意信息、无障碍组件与危机提示；关键字引导采用简体中文说明并提供错误指引。
- **Transparent Scoring & Traceability**: 验证流程写入审计事件，后续量表得分沿用已有可追溯链路；合同测试覆盖令牌消费与缓存命中。
- **Continuous Validation & Quality Gates**: 通过单测/契约测试/Playwright 测试验证主要场景；监控指标记录链接生成率、首开成功率、错误率。

## Project Structure

### Documentation (this feature)
```
specs/002-openid-session-openid/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── wechat-session.yaml
│   └── tests/
│       └── wechat-session.test-plan.md
└── tasks.md   # 由 /tasks 命令生成，当前不存在
```

### Source Code (repository root)
```
apps/
├── api/      # NestJS 处理 WeChat 回调 + 令牌消费接口
└── web/      # Next.js 验证页面与量表入口
```

**Structure Decision**: 采用 Option 2（Web 应用：前后端分层）以匹配现有 Nx 结构。

## Phase 0: Outline & Research
- 调研订阅号支持的触发方式，确认以关注事件 + “测评”关键字组合替代带参数二维码。
- 评估令牌/缓存持久化方案，决定使用 MongoDB 加密集合并配置 TTL 索引。
- 制定链接安全策略（签名 token + 一次性消费）与指标体系（生成率、首开率、重试率）。
- 结果已整理至 `research.md`，不存在遗留的 NEEDS CLARIFICATION。

## Phase 1: Design & Contracts
- 定义 `VerificationToken`、`IdentityCache`、`VerificationAudit` 数据模型及生命周期（见 `data-model.md`）。
- 在 `contracts/wechat-session.yaml` 中描述 WeChat 事件回调、令牌消费、缓存查询三个接口。
- 在 `contracts/tests/wechat-session.test-plan.md` 中罗列将转化为 Vitest/Nest e2e 的契约测试场景。
- `quickstart.md` 提供本地联调步骤、串联全流程的人工验证脚本。
- 更新 `AGENTS.md` 记录新增的会话验证上下文（由 `.specify/scripts/bash/update-agent-context.sh codex` 执行）。

## Phase 2: Task Planning Approach
- 任务来源：数据模型字段、三个接口的契约与测试用例、Quickstart 场景。
- 生成顺序：
  1. 先创建契约测试与 e2e 场景；
  2. 实现 Mongo 集合与仓储；
  3. 实现 WeChat 事件处理与令牌接口；
  4. 实现 Next.js 验证页面与缓存检查；
  5. 补充监控指标与文档。
- 并行策略：数据层与前端页面可在契约测试完成后并行；监控与运营文案依赖核心接口完成。

## Complexity Tracking
*无偏离宪章的额外复杂度需求。*

## Progress Tracking

**Phase Status**:
- [x] Phase 0: Research complete (/plan command)
- [x] Phase 1: Design complete (/plan command)
- [x] Phase 2: Task planning complete (/plan command - describe approach only)
- [ ] Phase 3: Tasks generated (/tasks command)
- [ ] Phase 4: Implementation complete
- [ ] Phase 5: Validation passed

**Gate Status**:
- [x] Initial Constitution Check: PASS
- [x] Post-Design Constitution Check: PASS
- [x] All NEEDS CLARIFICATION resolved
- [x] Complexity deviations documented

---
*Based on Constitution v1.0.0 - See `/Users/loulin/Documents/Code/psychological-assessments/.specify/memory/constitution.md`*

