
# Implementation Plan: 微信心理量表测评平台

**Branch**: `[001-web-sas-sds]` | **Date**: 2025-09-23 | **Spec**: [/Users/loulin/Documents/Code/psychological-assessments/specs/001-web-sas-sds/spec.md]
**Input**: Feature specification from `/specs/001-web-sas-sds/spec.md`

## Execution Flow (/plan command scope)
```
1. Load feature spec from Input path
   → If not found: ERROR "No feature spec at {path}"
2. Fill Technical Context (scan for NEEDS CLARIFICATION)
   → Detect Project Type from context (web=frontend+backend, mobile=app+api)
   → Set Structure Decision based on project type
3. Fill the Constitution Check section using Constitution v1.0.0 safeguards.
   → Capture evidence for instrument validation, data governance, accessibility, scoring traceability, and monitoring
4. Evaluate Constitution Check section below
   → If violations exist: Document in Complexity Tracking
   → If no justification possible: ERROR "Simplify approach first"
   → Update Progress Tracking: Initial Constitution Check
5. Execute Phase 0 → research.md
   → If NEEDS CLARIFICATION remain: ERROR "Resolve unknowns"
6. Execute Phase 1 → contracts, data-model.md, quickstart.md, agent-specific template file (e.g., `CLAUDE.md` for Claude Code, `.github/copilot-instructions.md` for GitHub Copilot, `GEMINI.md` for Gemini CLI, `QWEN.md` for Qwen Code or `AGENTS.md` for opencode).
7. Re-evaluate Constitution Check section
   → If new violations: Refactor design, return to Phase 1
   → Update Progress Tracking: Post-Design Constitution Check
8. Plan Phase 2 → Describe task generation approach (DO NOT create tasks.md)
9. STOP - Ready for /tasks command
```

**IMPORTANT**: The /plan command STOPS at step 7. Phases 2-4 are executed by other commands:
- Phase 2: /tasks command creates tasks.md
- Phase 3-4: Implementation execution (manual or via tools)

## Summary
在微信公众号内提供 SAS、SDS、SCL-90 的匿名测评体验，后端负责存储原始答案、执行标准化评分，并通过受控脚本导出 30 天内的汇总数据。方案改用 TypeScript 技术栈：Next.js 14 (App Router) 提供 H5 前端与初级 API，NestJS 负责受控后台与批处理服务，MongoDB Atlas 承载数据并启用字段级加密；统一评分模块封装为共享 package，确保隐私、安全与可追溯性。

## Technical Context
**Language/Version**: TypeScript 5.x；前端 Next.js 14 (App Router)，后台 NestJS 10  
**Primary Dependencies**: Next.js, React 18, NestJS, Prisma (Mongo driver), Zod, Axios/Fetch, WeChat JS-SDK, ioredis (可选缓存)  
**Storage**: MongoDB Atlas (server-side field level encryption via mongodb-client-encryption)  
**Testing**: Vitest + Testing Library（前端）、Jest（NestJS 单元/集成）、schemathesis 或 Pactum（API 契约）、Playwright（H5 关键流程）  
**Target Platform**: Vercel（前端）+ 容器化 NestJS（Render/自托管），WeChat 公众号内嵌 H5 客户端
**Project Type**: multi-app（apps/web Next.js 前端 + apps/api NestJS 服务 + packages/shared scoring 库）  
**Performance Goals**: API p95 < 400ms；评分脚本处理 1k 份提交 < 90 秒；导出脚本 1 次运行 < 20s  
**Constraints**: 30 天数据保留并自动清理；静默登录成功后方可进入测评；敏感字段必须加密与传输 HTTPS；前端禁止展示得分  
**Scale/Scope**: 试点阶段预计 ≤5k 名用户，每日 ≤500 份答卷

## Constitution Check
*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Validated Instruments First**: 量表配置引用 SAS/SDS/SCL-90 中文常模，评分模块（packages/scoring）记录算法版本与参考文献，研究计划包含信度验证。
- **Ethical Data Stewardship**: H5 首屏展示知情同意；NestJS 层对 OpenID、档案信息采用 Mongo 字段级加密 + HMAC 哈希；30 天清理计划与导出审计纳入运维 runbook。
- **Participant Safety & Accessibility**: 量表题干使用简体中文，Next.js 客户端提供危机干预链接、夜间模式、字号切换；ARIA 标签满足读屏需求。
- **Transparent Scoring & Traceability**: 评分共享包暴露纯函数，Jest/Vitest 合约覆盖典型输入；ScoreReport 文档记录算法版本、时间戳、执行人，导出日志可追踪。
- **Continuous Validation & Quality Gates**: 覆盖单元 + 契约 + 集成测试；上线前执行 Cronbach α smoke 测试、导出脚本 dry-run；Log/metrics 监控 consent / scoring / anomaly 事件。

## Project Structure

### Documentation (this feature)
```
specs/001-web-sas-sds/
├── plan.md              # 本文件（/plan 输出）
├── research.md          # Phase 0 决策记录
├── data-model.md        # Phase 1 数据建模
├── quickstart.md        # Phase 1 快速上手指南
└── contracts/           # Phase 1 API & 脚本契约
```

### Source Code (repository root)
```
apps/
├── web/                 # Next.js H5 客户端与静默登录流程
├── api/                 # NestJS REST API、调度、命令
└── docs/                # （预留）宣传/帮助页面

packages/
├── scoring/             # 量表配置与纯函数评分模块
├── ui/                  # 共用 WeUI/Tailwind 组件
└── config/              # Schema、工具与常量

scripts/
├── export_submissions.ts
├── cleanup_expired_data.ts
└── bootstrap_instruments.ts

configs/
└── nx.json、tsconfig.*、eslint、playwright 等工程配置
```

**Structure Decision**: 采用 mono-repo，`apps/web` (Next.js) 与 `apps/api` (NestJS) 共用 `packages/`（评分、工具）；部署时前端托管到 Vercel，后端容器部署，scripts/ 保留导出与清理命令。

## Phase 0: Outline & Research
1. 梳理关键未知：微信静默登录、字段加密方案、评分模块实现、30 天清理、导出脚本、无障碍要求、测试框架。
2. 查阅微信开放平台及国家标准，确定 OAuth 流程、Mongo FLE 实施方式、评分配置化设计、Nest Schedule 清理策略、脚本审计要求。
3. 在 `research.md` 记录 Decision / Rationale / Alternatives，并列出后续行动：存档算法文献、确认出口 IP 白名单、合规审计报告模板。

**Output**: `research.md`（已生成）覆盖所有未知并给出待办。

## Phase 1: Design & Contracts
*Prerequisites: research.md complete*

1. 抽取实体并建模 → `data-model.md`（ParticipantProfile、AssessmentSubmission、ScoreReport、ExportAuditLog、InstrumentCatalog），明确约束与保留策略。
2. 依据用户操作生成契约 → `contracts/assessments.openapi.yaml`（列出量表、提交作答、查询状态）与 `contracts/export-script.md`（管理员脚本接口）。
3. 为评分与导出定义测试计划：Pactum/schemathesis 校验 OpenAPI，Jest/Vitest 覆盖评分纯函数与脚本；在计划中预留失败测试占位。
4. 结合用户故事撰写 `quickstart.md`，涵盖环境准备、导出脚本、清理脚本、无障碍检查。
5. 执行 `.specify/scripts/bash/update-agent-context.sh codex`，同步 AGENTS.md 技术栈信息。

**Output**: `data-model.md`、`contracts/`、`quickstart.md` 已生成，为后续实现提供约束。

## Phase 2: Task Planning Approach
*This section describes what the /tasks command will do - DO NOT execute during /plan*

**Task Generation Strategy**:
- 以 `.specify/templates/tasks-template.md` 为蓝本，分类为 Setup、Compliance & Safeguards、Tests、Core Implementation、Integration & Monitoring、Polish。
- 基于 `contracts/assessments.openapi.yaml` 生成契约测试与 API 实现任务；基于 `contracts/export-script.md` 生成评分脚本与审计记录任务；基于 `data-model.md` 规划 ORM、迁移与清理任务。
- 评分模块、导出脚本标记 [P] 以便与前端 H5 工作并行；合规任务优先在 Core 之前完成。

**Ordering Strategy**:
- 严格 TDD：先写评分函数单元测试、API 契约测试、导出脚本测试，再实现对应功能。
- 执行顺序：数据模型 → 评分模块 → API → H5 界面 → 清理脚本 → 监控与可观测性 → 抛光。
- 在任务表中显式标注合规与监控里程碑，确保 Constitution Check 可复核。

**Estimated Output**: 28±3 个任务，覆盖测试、实现、导出、清理与监控。

**IMPORTANT**: This phase is executed by the /tasks command, NOT by /plan

## Phase 3+: Future Implementation
*These phases are beyond the scope of the /plan command*

**Phase 3**: Task execution (/tasks command creates tasks.md)  
**Phase 4**: Implementation (execute tasks.md following constitutional principles)  
**Phase 5**: Validation (run tests, execute quickstart.md, performance validation)

## Complexity Tracking
*Fill ONLY if Constitution Check has violations that must be justified*

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| （无偏离） | — | — |


## Progress Tracking
*This checklist is updated during execution flow*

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
- [x] Complexity deviations documented (无偏离)

---
*Based on Constitution v1.0.0 - See `/memory/constitution.md`*
